// dsh-raw-html-v2 · 引擎 open-tag 状态延续守卫 · 反证回归（2026-12-13）
// 目的：把「引擎修复是承重墙」固化成可复用 CI 断言，防止 open-tag 守卫被悄悄回退：
//   (a) 源码级 revert 检测：真引擎必须含新守卫、且不含旧短路守卫（比对时忽略空白/格式化，防良性排版误报）；
//   (b) 变异反证：用空白容忍的定位把新守卫还原为旧 `F.src !== '' &&` 版本后，同一「双卡交错
//       流式帧」场景必须重新产生「容器 id≠style uid」错位（vcpScopeOk===false），而真引擎必须
//       一致（true）——证明守卫承重、回退即可被测出。
// 自包含：不依赖 engine.before.js 等历史产物，旧引擎由当前源码字符串变异得到。
// 运行：node tests/engine-guard-regression.test.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import vm from 'node:vm'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom')
const React = require('react')
const dom = new JSDOM('<!doctype html><html><body></body></html>')
const { window: domWindow, DOMParser, Node } = dom.window

// ---- 从 client.js 提取真实实现（vcpScopeOk / vc / hp），与浏览器注入一致 ----
const client = readFileSync(path.join(ROOT, 'lib/client.js'), 'utf8')
function extractFn(src, name) {
  const anchor = new RegExp('^[ \\t]*function ' + name + '\\s*\\(', 'm')
  const am = anchor.exec(src)
  if (!am) throw new Error('未找到 ' + name)
  let i = src.indexOf('{', am.index)
  if (i === -1) throw new Error(name + ' 无函数体')
  let depth = 0, str = null
  const RE = '(=,:,[!&|?{};+-*%^~<>'
  for (; i < src.length; i++) {
    const c = src[i]
    if (str) { if (c === '\\') { i++; continue } if (c === str) str = null; continue }
    if (c === "'" || c === '"' || c === '`') { str = c; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue }
    if (c === '/' && src[i + 1] !== '/' && src[i + 1] !== '*') {
      let prev = i - 1
      while (prev >= 0 && /\s/.test(src[prev])) prev--
      if (prev < 0 || RE.indexOf(src[prev]) !== -1) {
        let j = i + 1, inCls = false
        for (; j < src.length; j++) {
          const rc = src[j]
          if (rc === '\\') { j++; continue }
          if (rc === '[') inCls = true
          else if (rc === ']') inCls = false
          else if (rc === '/' && !inCls) break
        }
        i = j; continue
      }
    }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return src.slice(am.index, i + 1) }
  }
  throw new Error(name + ' 括号不闭合')
}
const vcpScopeOk = new Function(extractFn(client, 'vcpScopeOk') + '\nreturn vcpScopeOk')()
const vc = new Function('createElement', 'window',
  extractFn(client, 'vcpFilterStyle') + '\n' +
  extractFn(client, 'vcpAllowHref') + '\n' +
  extractFn(client, 'vcpAllowSrc') + '\n' +
  extractFn(client, 'vcpHpShim') + '\n' +
  extractFn(client, 'vcpVcShim') + '\nreturn vcpVcShim')(React.createElement, domWindow)
const hp = new Function(extractFn(client, 'vcpHpShim') + '\nreturn vcpHpShim')()
const f = { Fragment: React.Fragment, jsx: React.createElement }

// ---- 真引擎源码 + 由它派生的「旧守卫」变异源码（不依赖任何历史产物）----
const engineSrc = readFileSync(path.join(ROOT, 'assets/vendor/vcp-engine-v1.js'), 'utf8')
// 比对前剥掉全部空白：良性格式化（缩进/换行/括号前空格）不应误报，只认语义等价
const strip = (s) => s.replace(/\s+/g, '')
const countSub = (hay, needle) => {
  const H = strip(hay), N = strip(needle)
  if (!N) return 0
  let n = 0, i = 0
  while ((i = H.indexOf(N, i)) !== -1) { n++; i += N.length }
  return n
}
const NEW_GUARD = "if (!v.startsWith((F.open ? F.open.raw : '') + F.src)) {"
const OLD_GUARD = "if (F.src !== '' && !v.startsWith((F.open ? F.open.raw : '') + F.src)) {"
const GUARD_EXPR = "v.startsWith((F.open ? F.open.raw : '') + F.src)"
// 空白/换行容忍地定位守卫语句，用于构造旧版（写死格式不耦合）
const GUARD_RE = /if\s*\(\s*!\s*v\.startsWith\(\s*\(F\.open\s*\?\s*F\.open\.raw\s*:\s*(?:''|"")\s*\)\s*\+\s*F\.src\s*\)\s*\)\s*\{/

function loadEngineFrom(src) {
  const sandboxWindow = {}
  const sb = {
    window: sandboxWindow, DOMParser, Node, document: domWindow.document,
    localStorage: { getItem: () => null, setItem: () => {} },
    performance: { now: () => Date.now() },
    console: { debug() {}, log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, queueMicrotask,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    vc, hp, f,
  }
  vm.runInNewContext(src, sb)
  const stable = sandboxWindow.__vcpStable
  if (!stable || typeof stable.render !== 'function') throw new Error('引擎未挂载 __vcpStable')
  return stable
}

// ---- 断言框架 ----
let pass = 0, fail = 0
function ok(cond, label) { if (cond) { pass++; console.log('  ✓ ' + label) } else { fail++; console.error('  ✗ ' + label) } }
// 仅用于报告 cid/suid（断言一律以真实 vcpScopeOk 为准）
function scopeOf(el) {
  let cid = null, suid = null
  ;(function w(n) {
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) { n.forEach(w); return }
    const t = n.type || n.tag, p = n.props || {}
    if (cid === null && typeof p.id === 'string' && /^vcp-msg-\d+$/.test(p.id)) cid = p.id.slice(8)
    if (suid === null && t === 'style') {
      const txt = typeof p.children === 'string' ? p.children : (Array.isArray(p.children) ? p.children.join('') : '')
      if (txt) { const m = /#vcp-msg-(\d+)/.exec(txt); if (m) suid = m[1] }
    }
    const ch = p.children !== undefined ? p.children : n.children
    if (ch !== undefined) w(ch)
  })(el)
  return { cid, suid }
}

// ---- 双卡交错流式帧（复用 scope-selfcheck [2] 的场景与序列）----
const X = '<div id="vcp-root"><style>#vcp-root .art{font-family:serif;font-size:40px}#vcp-root{background:#0a2540;color:#fff;padding:20px}</style><div class="art">标题X</div><p>正文X</p></div>'
const Y = '<div id="vcp-root"><style>#vcp-root .h{color:red}#vcp-root{background:#210;padding:10px}</style><div class="h">卡片Y</div></div>'
const fr = (s, n) => s.slice(0, Math.min(s.length, n))
function desyncFrame(st) {
  st.render(Y, false)                          // 复位全局状态
  st.render(fr(X, 25), true)                   // X 首帧
  st.render(fr(Y, 40), true)                   // 外来卡 Y 搅动引擎状态
  return st.render(fr(X, 55), true)            // X 次帧：旧引擎此处错位
}

console.log('[1] 源码级 revert 检测：真引擎守卫形态（忽略空白/格式化）')
ok(countSub(engineSrc, NEW_GUARD) === 1, '真引擎恰含一处新守卫（空 F.src 也做前缀比对）')
ok(countSub(engineSrc, OLD_GUARD) === 0, '真引擎不含旧短路守卫（F.src !== \'\' &&）')
ok(countSub(engineSrc, GUARD_EXPR) === 1, '守卫前缀比对表达式唯一')

console.log('[2] 变异反证：把新守卫还原为旧版，须能重现错位（证明守卫承重）')
const gm = GUARD_RE.exec(engineSrc)
ok(gm !== null, '能在源码中定位守卫语句以构造旧版（若失败：守卫写法已变，请同步更新本测试）')
let oldSrc = engineSrc
if (gm) {
  const oldStmt = gm[0].replace(/!\s*v\.startsWith/, "F.src !== '' && !v.startsWith")
  oldSrc = engineSrc.slice(0, gm.index) + oldStmt + engineSrc.slice(gm.index + gm[0].length)
}
ok(gm !== null && oldSrc !== engineSrc && countSub(oldSrc, OLD_GUARD) === 1 && countSub(oldSrc, NEW_GUARD) === 0,
  '旧引擎变异忠实（新守卫→旧短路守卫，恰好一处）')
{
  const real = desyncFrame(loadEngineFrom(engineSrc))
  const realSc = scopeOf(real)
  ok(vcpScopeOk(real) === true,
    '真引擎：跨消息交错流式帧作用域一致（vcpScopeOk=true；cid=' + realSc.cid + ' suid=' + realSc.suid + '）')
  const buggy = desyncFrame(loadEngineFrom(oldSrc))
  const buggySc = scopeOf(buggy)
  ok(vcpScopeOk(buggy) === false,
    '旧引擎：同一序列重现「容器 id≠style uid」错位（cid=' + buggySc.cid + ' suid=' + buggySc.suid + '）——守卫承重，回退即被测出')
}

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败')
process.exit(fail ? 1 : 0)
