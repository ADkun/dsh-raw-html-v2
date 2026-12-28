// dsh-raw-html-v2 · 卡片基座/色板注入（injectRootChrome）· 流式 outer 路径回归（2026-12-28）
// 复现并锁定「最后一条回复结束后卡片变黑白、刷新才恢复」根因：
//   引擎 render() 流式增量路径在「F.open 为空 + 卡已完整」时，把整卡当顶层闭合块走
//   parseFrag 直出（F.outer）→ 不经 injectRootChrome → 根容器没有 --vcp-* 色板变量、
//   也没有 applyRootGuard 版心（max-width:920px）。这张「裸根」被客户端 settle 复用
//   缓存冻结（settle 帧内容一致 → 直接复用上帧元素），React 对同一 DOM 节点做 style
//   diff 时把首帧写过的内联 --vcp-* 变量删掉 → 卡片在回复收尾瞬间变黑白，只有刷新
//   （整串 fullRender 重走 injectRootChrome）才恢复。
// 运行：node tests/card-chrome.test.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import vm from 'node:vm'

// ⚠️ React 开发构建会 Object.freeze(element.props) → 引擎 injectRootChrome 的
//    `el.props.style = Object.assign(...)` 静默失败（实测：本文件首版因此全红）。
//    这里按生产构建加载 React，与浏览器 bundle 行为一致。
process.env.NODE_ENV = 'production'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom')
const React = require('react')
const dom = new JSDOM('<!doctype html><html><body></body></html>')
const { window: domWindow, DOMParser, Node } = dom.window

// ---- 从 client.js 提取 vc / hp 真实实现（与浏览器注入一致）----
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
const vc = new Function('createElement', 'window',
  extractFn(client, 'vcpFilterStyle') + '\n' + extractFn(client, 'vcpAllowHref') + '\n' +
  extractFn(client, 'vcpAllowSrc') + '\n' + extractFn(client, 'vcpHpShim') + '\n' +
  extractFn(client, 'vcpVcShim') + '\nreturn vcpVcShim')(React.createElement, domWindow)
const hp = new Function(extractFn(client, 'vcpHpShim') + '\nreturn vcpHpShim')()
const f = { Fragment: React.Fragment, jsx: React.createElement }

const engineSrc = readFileSync(path.join(ROOT, 'assets/vendor/vcp-engine-v1.js'), 'utf8')
const colorSrc = readFileSync(path.join(ROOT, 'assets/vendor/VCPColorEngine.js'), 'utf8')

/** 载入真引擎 + 真色彩引擎（沙箱 window 上挂 VCPColorEngine，chromeForProps 才拿得到色板）。 */
function loadEngine() {
  const sandboxWindow = {}
  vm.runInNewContext(colorSrc, sandboxWindow)
  const sb = {
    window: sandboxWindow, DOMParser, Node, document: domWindow.document,
    localStorage: { getItem: () => '1', setItem: () => {} },
    performance: { now: () => Date.now() },
    console: { debug() {}, log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, queueMicrotask,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    vc, hp, f,
  }
  vm.runInNewContext(engineSrc, sb)
  const st = sandboxWindow.__vcpStable
  if (!st || typeof st.render !== 'function') throw new Error('引擎未挂载 __vcpStable')
  return st
}

/** 取 React 元素树里 vcp 根容器的 props（卡根 = id 形如 vcp-msg-N）。 */
function rootProps(el) {
  let root = null
  ;(function walk(n) {
    if (!n || typeof n !== 'object' || root) return
    if (Array.isArray(n)) { n.forEach(walk); return }
    const p = n.props || {}
    if (root === null && typeof p.id === 'string' && /^vcp-msg-\d+$/.test(p.id)) root = n
    const ch = p.children !== undefined ? p.children : n.children
    if (ch !== undefined) walk(ch)
  })(el)
  return root ? root.props : null
}
const CARD = '<div id="vcp-root" data-vcp-preset="rhine-lab" style="background:#1F1F1E;color:#DFDDD8"><style>#vcp-root .hl{color:var(--vcp-accent-primary)}</style><div class="hl">x</div></div>'
const CARD_TAIL = '<div id="vcp-root" data-vcp-preset="rhine-lab" style="background:#1F1F1E;color:#DFDDD8"><div class="hl">x</div></div><style>#vcp-root .hl{color:var(--vcp-accent-primary)}</style>'
const OTHER = '<div id="vcp-root"><style>#vcp-root{color:#fff}</style><p>other</p></div>'
const partial = (s, n) => s.slice(0, n)

/** 载入被变异的引擎源码（反证用；其余同 loadEngine）。 */
function loadMutated(src) {
  const sandboxWindow = {}
  vm.runInNewContext(colorSrc, sandboxWindow)
  const sb = {
    window: sandboxWindow, DOMParser, Node, document: domWindow.document,
    localStorage: { getItem: () => '1', setItem: () => {} },
    performance: { now: () => Date.now() },
    console: { debug() {}, log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout, queueMicrotask,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    vc, hp, f,
  }
  vm.runInNewContext(src, sb)
  return sandboxWindow.__vcpStable
}

let pass = 0, fail = 0
function ok(cond, label) { if (cond) { pass++; console.log('  ✓ ' + label) } else { fail++; console.error('  ✗ ' + label) } }
function hasChrome(el) {
  const p = rootProps(el)
  const st = (p && p.style) || {}
  return st['--vcp-base'] === '#1F1F1E' && st['--vcp-accent-primary'] === '#FF9A3D' && st.maxWidth === '920px'
}

console.log('[1] 对照：非流式 fullRender（历史消息/刷新路径）带色板与版心')
ok(hasChrome(loadEngine().render(CARD, false)), 'fullRender → --vcp-base/--vcp-accent-primary + max-width:920px')

console.log('[2] 对照：流式半截 → 闭合帧（一路 fullRender）带色板')
{ const st = loadEngine()
  st.render(partial(CARD, 120), true)
  ok(hasChrome(st.render(CARD, true)), '闭合帧（F.open 命中 → fullRender）→ 带色板') }

console.log('[3] 核心回归：引擎状态为空时，完整卡以 streaming 渲染（顶层闭合块 outer 路径）')
{ const st = loadEngine()
  const el = st.render(CARD, true)
  ok(rootProps(el) !== null, '产出了卡根容器（id=vcp-msg-N）')
  ok(hasChrome(el), '顺带闭合的流式帧 → 卡根仍带色板与版心（不经 fullRender 也不能漏 injectRootChrome）') }

console.log('[4] 核心回归：双消息交错（另一张卡的非流式渲染重置引擎 F）后，本卡下一流式帧')
{ const st = loadEngine()
  st.render(partial(CARD, 120), true)
  st.render(CARD, true)         // 闭合帧 → fullRender（resetF：F.open/F.src/F.c 全清）
  st.render(OTHER, false)       // 另一条消息的卡（memo 失配/逐出时）→ 再 resetF
  const el = st.render(CARD, true) // 本卡下一帧：F.open 为空 → outer 路径
  ok(hasChrome(el), '交错后下一流式帧 → 带色板（与 [3] 同源，防交错复现）') }

console.log('[5] 核心回归：尾随 <style> 兄弟卡（卡尾 style）流式闭合后的下一帧')
{ const st = loadEngine()
  st.render(partial(CARD_TAIL, 120), true)
  st.render(CARD_TAIL, true)
  ok(hasChrome(st.render(CARD_TAIL, true)), '卡尾 style 兄弟 → 根容器仍带色板') }

console.log('[6] 源码接线：流式顶层闭合块提交后注入根容器基座')
ok(/injectRootChrome\(F\.outer\[/.test(engineSrc), 'render() 的 outer 提交路径调用 injectRootChrome')


console.log('[7] 变异反证：去掉 outer 注入 → 同一场景重新丢色板（证明这条修复承重）')
{ const mutated = engineSrc.replace(/injectRootChrome\(F\.outer\[[^\]]+\]\.el\)/, 'void 0')
  ok(mutated !== engineSrc, '变异命中：outer 注入语句被改掉')
  const st = loadMutated(mutated)
  const el = st.render(CARD, true)
  ok(!hasChrome(el), '变异后完整卡以 streaming 渲染 → 卡根丢色板（红）') }

console.log('\n结果: ' + pass + ' 通过, ' + fail + ' 失败')
process.exit(fail ? 1 : 0)