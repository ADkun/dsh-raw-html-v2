// dsh-raw-html-v2 · 卡片作用域自检回归测试（2026-12-12）
// 复现并锁定「发消息后旧卡退化、刷新才恢复」根因与修复：
//   根因：v1 引擎流式增量帧偶发把「容器 id(vcp-msg-N)」与「卡内 <style> 作用域
//   uid(#vcp-msg-N)」渲染成不同的 N（跨帧复用旧 open 状态）→ 样式选择器匹配不到
//   容器 → 整卡掉格式；坏帧又被 vcpSettleMemo 冻结复用，故只有刷新（清缓存 + 单次
//   fullRender）才恢复。修复（lib/client.js）：① vcpScopeOk(el) 作用域一致性自检；
//   ② memo 命中仅当 vcpScopeOk(hit.el) 才复用；③ 流式产物失配则整串 fullRender 重建。
// 运行：node tests/scope-selfcheck.test.mjs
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

// ---- 1. 从 client.js 提取真实实现（vcpScopeOk / vcpFontUrlCompat / vc / hp）----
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
    if (c === "'" || c === '"' || c === '\`') { str = c; continue }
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
const vcpScopeOkSrc = extractFn(client, 'vcpScopeOk')
const fontCompatSrc = extractFn(client, 'vcpFontUrlCompat')
const vcpScopeOk = new Function(vcpScopeOkSrc + '\nreturn vcpScopeOk')()
const vcpFontUrlCompat = new Function(fontCompatSrc + '\nreturn vcpFontUrlCompat')()

// vc/hp 与浏览器一致（引擎经 new Function('vc','hp','f',engineSrc) 注入）
const engineSrc = readFileSync(path.join(ROOT, 'assets/vendor/vcp-engine-v1.js'), 'utf8')
const vcSrc = extractFn(client, 'vcpVcShim'), hpSrc = extractFn(client, 'vcpHpShim')
const filterSrc = extractFn(client, 'vcpFilterStyle'), allowHrefSrc = extractFn(client, 'vcpAllowHref'), allowSrcSrc = extractFn(client, 'vcpAllowSrc')
const vc = new Function('createElement', 'window', filterSrc + '\n' + allowHrefSrc + '\n' + allowSrcSrc + '\n' + hpSrc + '\n' + vcSrc + '\nreturn vcpVcShim')(React.createElement, domWindow)
const hp = new Function(hpSrc + '\nreturn vcpHpShim')()
const f = { Fragment: React.Fragment, jsx: React.createElement }

function loadEngine() {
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
  vm.runInNewContext(engineSrc, sb)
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
const h = React.createElement

console.log('[1] vcpScopeOk 单元（合成元素树）')
ok(vcpScopeOk(h('div', { id: 'vcp-msg-3' }, h('style', null, '#vcp-msg-3 .a{color:red}'), h('p', null, 'x'))) === true, '容器#3 + 样式#3 → 一致(true)')
ok(vcpScopeOk(h('div', { id: 'vcp-msg-3' }, h('style', null, '#vcp-msg-5 .a{color:red}'))) === false, '容器#3 + 样式#5 → 失配(false)')
ok(vcpScopeOk(h('div', { id: 'vcp-msg-3' }, h('p', null, 'x'))) === true, '仅容器无样式 → 一致(true)')
ok(vcpScopeOk(h('div', {}, h('style', null, '#vcp-msg-5{}'))) === true, '仅样式无容器 → 一致(true)')
ok(vcpScopeOk(h('div', { id: 'vcp-msg-2' }, h('section', {}, h('style', null, '#vcp-msg-9{x}')))) === false, '深层嵌套样式失配 → false')
ok(vcpScopeOk(h('div', { id: 'vcp-msg-2' }, h('style', { dangerouslySetInnerHTML: { __html: '#vcp-msg-7{x}' } }))) === false, 'dangerouslySetInnerHTML 样式失配 → false')
ok(vcpScopeOk(null) === true, 'null → 一致(true)')

console.log('[2] 真实引擎：跨消息流式帧作用域一致（引擎守卫修复后）+ fullRender 自愈')
const X = '<div id="vcp-root"><style>#vcp-root .art{font-family:serif;font-size:40px}#vcp-root{background:#0a2540;color:#fff;padding:20px}</style><div class="art">标题X</div><p>正文X</p></div>'
const Y = '<div id="vcp-root"><style>#vcp-root .h{color:red}#vcp-root{background:#210;padding:10px}</style><div class="h">卡片Y</div></div>'
const fr = (s, n) => s.slice(0, Math.min(s.length, n))
{
  const st = loadEngine()
  st.render(Y, false)                 // 复位全局状态
  st.render(fr(X, 25), true)          // X 首帧
  st.render(fr(Y, 40), true)          // 外来卡 Y 搅动引擎状态
  const eDesync = st.render(fr(X, 55), true) // X 次帧：期望失配
  const sc = scopeOf(eDesync)
  // 2026-12-12 引擎守卫修复后：跨消息交错流式帧不再产生「容器 id≠style uid」错位。
  // 原断言（判否）锁定的是修复前的 bug；现断言引擎产出作用域一致（不再错位）。
  ok(vcpScopeOk(eDesync) === true,
    '引擎修复后跨消息流式帧作用域一致（cid=' + sc.cid + ' suid=' + sc.suid + '）')
  const healed = st.render(X, false)  // 非流式整串 fullRender
  const hs = scopeOf(healed)
  ok(vcpScopeOk(healed) === true && hs.cid === hs.suid,
    'fullRender 自愈产物一致（cid=suid=' + hs.cid + '）')
}

// ---- 模拟 client.js 的 memo+heal 决策（结构镜像 vcpEngineRender 的三段补丁）----
function makeRenderer(engine, heal, guard) {
  const memo = new Map()
  return function (html, streaming, key) {
    const mk = String(key)
    let rawHtml = vcpFontUrlCompat(String(html || ''))
    if (streaming !== true && mk) {
      const hit = memo.get(mk)
      if (hit) {
        const reusable = hit.html === rawHtml && hit.el != null && (!guard || vcpScopeOk(hit.el))
        if (reusable) return { el: hit.el, reused: true }
        memo.delete(mk)
      }
    }
    let raw = rawHtml
    try { if (engine.fixBlank) raw = engine.fixBlank(raw) } catch (e) {}
    let el = engine.render(raw, streaming === true)
    if (el == null) return { el: null }
    if (heal && streaming === true && !vcpScopeOk(el)) {
      try { const h2 = engine.render(raw, false); if (h2 != null) el = h2 } catch (e) {}
    }
    if (mk) memo.set(mk, { html: rawHtml, el })
    return { el }
  }
}
const P = '<div id="vcp-root"><style>#vcp-root .art{font-family:Georgia,serif;font-size:40px;color:#ffd479}#vcp-root{background:#0a2540;color:#fff;padding:20px}</style><div class="art">标题P</div><p>正文P</p></div>'
const Z = '<div id="vcp-root"><style>#vcp-root{background:#210;color:#eee}#vcp-root .z{color:#f88}</style><div class="z">干扰卡Z</div></div>'
const partial = fr(P, 110)
function churn(r) {
  for (const n of [25, 60, 110]) { r(fr(P, n), true, 'k0'); r(fr(Z, 30 + (n % 100)), true, 'kZ') }
}

console.log('[3] 修复管线（guard + heal）：settle 与多次重渲恒定一致')
{
  const r = makeRenderer(loadEngine(), true, true)
  churn(r)
  const s1 = r(partial, false, 'k0')
  ok(vcpScopeOk(s1.el) === true, 'settle 一致')
  const c1 = r(partial, false, 'k0')
  const c2 = r(partial, false, 'k0')
  ok(vcpScopeOk(c1.el) === true && vcpScopeOk(c2.el) === true, '多次重渲（发消息/切会话）保持一致')
}

console.log('[4] 仅 memo 守卫（无 heal）：坏帧在 settle 被拒并纠正')
{
  const r = makeRenderer(loadEngine(), false, true)
  churn(r)
  const s = r(partial, false, 'k0')
  ok(vcpScopeOk(s.el) === true, 'memo 命中失配 → 丢弃并重渲为一致')
}

console.log('[5] 阴性对照（原始逻辑：无 heal 无守卫）——引擎修复后即使不加客户端补丁也不再退化')
{
  const r = makeRenderer(loadEngine(), false, false)
  churn(r)
  const s = r(partial, false, 'k0')
  // 2026-12-12 引擎守卫源码修复后：坏帧在引擎层已不再产生，故即便还原到原始 client
  // 逻辑（无 memo 守卫、无 heal）也保持作用域一致 —— 证明根因已在引擎根治、客户端补丁降为纵深防御。
  ok(vcpScopeOk(s.el) === true, '引擎修复后原始逻辑亦不退化 → 一致(true)：根因已在引擎根治')
}

console.log('[6] 源码接线：确认修复三段均已落到 client.js')
ok(/function vcpScopeOk\s*\(/.test(client), '定义了 vcpScopeOk')
ok(/if \(hit && hit\.html === rawHtml && hit\.el !== null && vcpScopeOk\(hit\.el\)\)/.test(client), 'memo 命中分支由 vcpScopeOk 守卫')
ok(/if \(streaming === true && !vcpScopeOk\(el\)\)/.test(client), '流式产物失配触发 fullRender 自愈')
{
  const iFix = client.indexOf('rawHtml = vcpEngine.fixBlank(rawHtml)')
  const iMemoGet = client.indexOf('settleCache.get(memoKey)')
  ok(iFix >= 0 && iMemoGet >= 0 && iFix < iMemoGet, 'fixBlank 归一在 memo 比对之前（比对与落库同一份串，对抗评审 F3）')
  ok(client.split('rawHtml = vcpEngine.fixBlank(rawHtml)').length === 2, 'fixBlank 归一恰好一处（防叠加双重归一）')
}

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败')
process.exit(fail ? 1 : 0)
