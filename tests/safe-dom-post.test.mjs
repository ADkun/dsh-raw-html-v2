// 安全版 Bot 模式 DOM 后处理回归测试
// jsdom 模拟真实 ds-bot bubble DOM：.bt-bubble > div.markdown > [<p>指南, "\n", 裸文本卡, "\n", <p>后文]
// 断言：非卡消息逐字节不变；引导语/后文保留、只替换卡文本节点；无卡 no-op；异常原子回退。
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom')
const CLIENT = path.resolve(HERE, '../lib/client.js')
const src = readFileSync(CLIENT, 'utf8')

const TARGETS = ['scanVcpDiv', 'vcpCardTailOnly', 'vcpCardOpenAtStart', 'vcpSpanHasElementTag', 'asCardHtml', 'createSafeDomPost']
function extractFn(name) {
  const anchor = new RegExp('^[ \\t]*function ' + name + '\\s*\\(', 'm')
  const am = anchor.exec(src)
  if (!am) throw new Error('未找到函数 ' + name)
  let i = src.indexOf('{', am.index)
  let depth = 0, str = null
  const PREV = '(=,:,[!&|?{};+-*%^~<>'
  for (; i < src.length; i++) {
    const c = src[i]
    if (str) { if (c === '\\') { i++; continue } if (c === str) str = null; continue }
    if (c === "'" || c === '"' || c === '`') { str = c; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue }
    if (c === '/' && src[i + 1] !== '/' && src[i + 1] !== '*') {
      let prev = i - 1; while (prev >= 0 && /\s/.test(src[prev])) prev--
      if (prev < 0 || PREV.indexOf(src[prev]) !== -1) {
        let j = i + 1, inCls = false
        for (; j < src.length; j++) { const rc = src[j]; if (rc === '\\') { j++; continue } if (rc === '[') inCls = true; else if (rc === ']') inCls = false; else if (rc === '/' && !inCls) break }
        i = j; continue
      }
    }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return src.slice(am.index, i + 1) }
  }
  throw new Error(name + ' 括号不闭合')
}
const mod = new Function(TARGETS.map(extractFn).join('\n\n') + '\n\nreturn { ' + TARGETS.join(', ') + ' }')()
const { asCardHtml, createSafeDomPost } = mod

let pass = 0, fail = 0
function ok(l, c, x) { if (c) { pass++; console.log('  ✓ ' + l) } else { fail++; console.log('  ✗ ' + l + (x ? '\n    ' + x : '')) } }
function eq(l, a, b) { const A = JSON.stringify(a), B = JSON.stringify(b); ok(l, A === B, '期望 ' + B + '\n    实际 ' + A) }

const CARD = '<div id="vcp-root">\n<div class="rain">雨夜</div>\n<style>#vcp-root .rain{color:#9cf}</style>\n</div>'

console.log('asCardHtml（外科手术式判定）')
eq('纯卡 → 命中', asCardHtml(CARD) !== null, true)
eq('卡 + 尾随 style → 命中', asCardHtml(CARD + '\n<style>x{}</style>') !== null, true)
eq('卡 + 尾随散文 → null', asCardHtml(CARD + ' 放在消息里'), null)
eq('引导语 + 卡（同段）→ null（绝不切分）', asCardHtml('说一句：' + CARD), null)
eq('未闭合 → null', asCardHtml('<div id="vcp-root"><div>x</div>'), null)
eq('行内提及（无闭合）→ null', asCardHtml('没有包 <div id="vcp-root"> 这种写法'), null)
eq('普通文字 → null', asCardHtml('今天天气不错'), null)
eq('非 vcp 的 div → null', asCardHtml('<div class="x">hi</div>'), null)

function mk(blocks) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const doc = dom.window.document
  const bubble = doc.createElement('div'); bubble.className = 'bt-bubble'
  const md = doc.createElement('div'); md.className = 'markdown compact'
  bubble.appendChild(md); doc.body.appendChild(bubble)
  for (const b of blocks) {
    if (b.bare != null) md.appendChild(doc.createTextNode(b.bare))
    else { const el = doc.createElement(b.tag || 'p'); el.textContent = b.text; md.appendChild(el) }
  }
  return { dom, doc, bubble, md }
}
function cardNodeOf(doc, root) {
  let n; const w = doc.createTreeWalker(root, 4, null)
  while ((n = w.nextNode())) if (n.nodeValue.trim().startsWith('<div id="vcp-root"')) return n
  return null
}
function mkPost(dom, opt) {
  const o = opt || {}
  const calls = []; let n = 0
  const post = createSafeDomPost({
    doc: dom.window.document, win: dom.window,
    isEnabled: () => o.enabled !== false,
    asCardHtml: asCardHtml,
    renderCard: (host, html) => {
      n++
      if (o.throwRender) throw new Error('boom')
      if (o.failRender) return false
      host.setAttribute('data-rendered', '1'); calls.push(html); return true
    },
    clearInto: (host) => { host.__cleared = true },
    hostSelector: '.bt-bubble', attr: 'data-vcp-safe-card', minInterval: 0,
  })
  return { post, calls, count: () => n }
}

console.log('')
console.log('非卡消息：完全不被触碰（逐字节不变）')
{
  const f = mk([{ text: '普通一段话。' }, { bare: '\n' }, { text: '第二段。' }])
  const before = f.md.innerHTML
  const { post, count } = mkPost(f.dom)
  post._test.handleBubble(f.bubble)
  eq('不渲染', count(), 0)
  eq('无宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
  eq('DOM 逐字节不变', f.md.innerHTML, before)
  eq('无接管记录', post._test.hosts.length, 0)
}

console.log('')
console.log('真卡：引导语保留、只替换卡文本节点、后文保留')
{
  const f = mk([{ text: '先说结论：' }, { bare: '\n' }, { bare: CARD }, { bare: '\n' }, { text: '以上。' }])
  const guideBefore = f.md.querySelectorAll('p')[0].outerHTML
  const tailBefore = f.md.querySelectorAll('p')[1].outerHTML
  const { post, calls } = mkPost(f.dom)
  const cardNode = cardNodeOf(f.doc, f.bubble)
  post._test.handleBubble(f.bubble)
  eq('渲染 1 次', calls.length, 1)
  const host = f.doc.querySelector('[data-vcp-safe-card]')
  ok('插入卡片宿主', !!host)
  eq('宿主紧跟卡文本节点之后', cardNode.nextSibling === host, true)
  eq('卡文本节点被清空（隐藏源码）', cardNode.nodeValue, '')
  eq('引导语 <p> 原样', f.md.querySelectorAll('p')[0].outerHTML, guideBefore)
  eq('后文 <p> 原样', f.md.querySelectorAll('p')[1].outerHTML, tailBefore)
  eq('仅 1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  ok('.markdown 未被 display:none', !/display:\s*none/.test(f.md.getAttribute('style') || ''))
  post._test.handleBubble(f.bubble)
  eq('二次处理仍 1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
}

console.log('')
console.log('无卡整条 → no-op')
{
  const f = mk([{ text: '今天 18 度。' }])
  const before = f.md.innerHTML
  const { post, count } = mkPost(f.dom)
  post._test.handleBubble(f.bubble)
  eq('不渲染', count(), 0)
  eq('不变', f.md.innerHTML, before)
}

console.log('')
console.log('渲染失败 / 抛异常 → 原子回退（不改任何节点）')
for (const mode of ['failRender', 'throwRender']) {
  const f = mk([{ bare: CARD }])
  const before = f.md.innerHTML
  const opt = {}; opt[mode] = true
  const { post } = mkPost(f.dom, opt)
  post._test.handleBubble(f.bubble)
  eq(mode + '：无宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
  eq(mode + '：卡文本保留', f.md.textContent.indexOf('<div id="vcp-root"') !== -1, true)
  eq(mode + '：DOM 不变', f.md.innerHTML, before)
}

console.log('')
console.log('同段混合（引导语+卡）→ 不切分、不处理')
{
  const f = mk([{ text: '说一句：' + CARD }])
  const before = f.md.innerHTML
  const { post, count } = mkPost(f.dom)
  post._test.handleBubble(f.bubble)
  eq('不渲染', count(), 0)
  eq('不变', f.md.innerHTML, before)
}

console.log('')
console.log('正文内联完整示例（句子中间）→ 不误判')
{
  const f = mk([{ text: '你可以这样写：' + CARD + ' 放在消息里。' }])
  const { post, count } = mkPost(f.dom)
  post._test.handleBubble(f.bubble)
  eq('不渲染', count(), 0)
  eq('无宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
}

console.log('')
console.log('disable/stop 还原：文本恢复、宿主移除')
{
  const f = mk([{ bare: CARD }])
  const { post } = mkPost(f.dom)
  const cardNode = cardNodeOf(f.doc, f.bubble)
  post._test.handleBubble(f.bubble)
  eq('先有宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  post._test.cleanupEntry(cardNode)
  eq('宿主已移除', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
  eq('文本已还原', f.md.textContent.indexOf('<div id="vcp-root"') !== -1, true)
}

console.log('')
console.log('React 改写卡文本节点（流式）→ reap 清理旧宿主')
{
  const f = mk([{ bare: CARD }])
  const { post } = mkPost(f.dom)
  const cardNode = cardNodeOf(f.doc, f.bubble)
  post._test.handleBubble(f.bubble)
  eq('先有宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  cardNode.nodeValue = '新的流式文本'
  post._test.reap()
  eq('宿主被清掉', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
  eq('保留 React 新值', cardNode.nodeValue, '新的流式文本')
}

console.log('')
console.log('真实启动路径 enable() → start()（不桩 start，真跑 MutationObserver）')
{
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const doc = dom.window.document
  function mkB(card) {
    const b = doc.createElement('div'); b.className = 'bt-bubble'
    const md = doc.createElement('div'); md.className = 'markdown'; b.appendChild(md)
    md.appendChild(doc.createTextNode(card)); return b
  }
  doc.body.appendChild(mkB(CARD))
  let rendered = 0
  const post = createSafeDomPost({
    doc, win: dom.window,
    isEnabled: () => true, ready: () => true, asCardHtml: asCardHtml,
    renderCard: (h) => { rendered++; h.setAttribute('data-rendered', '1'); return true },
    clearInto: () => {}, hostSelector: '.bt-bubble', attr: 'data-vcp-safe-card', minInterval: 0,
  })
  let threw = null, ret = null
  try { ret = post.enable() } catch (e) { threw = e }
  ok('enable() 不抛异常（曾经 pause is not defined）', !threw, threw && (threw.stack || threw.message))
  eq("enable() 返回 'on'", ret, 'on')
  eq('started=true', post._test.isStarted(), true)
  ok('MutationObserver 真的被创建', post._test.getMo() instanceof dom.window.MutationObserver)
  eq('启动即扫描并渲染首条卡', doc.querySelectorAll('[data-vcp-safe-card]').length >= 1, true)
  eq('未处于 paused 卡死态', post._test.isPaused(), false)
  // observer 真观察：新增一条含卡消息，应被自动扫描渲染
  doc.body.appendChild(mkB(CARD))
  await new Promise((r) => setTimeout(r, 80))
  eq('observer 观察到新消息并渲染（≥2 卡）', doc.querySelectorAll('[data-vcp-safe-card]').length >= 2, true)
  const dret = post.disable()
  eq("disable() 返回 'off'", dret, 'off')
  eq('disable 后 started=false', post._test.isStarted(), false)
}
console.log('')
console.log('默认开（持久化开关）：不带 key → 开；setDomPostEnabled 写 localStorage 并跨读保持')
{
  const km = /var DOMPOST_KEY = '([^']+)'/.exec(src)
  ok('源码含 DOMPOST_KEY 常量', !!km)
  const KEY = km ? km[1] : 'raw-html-v2.domPost'
  const STORE = {}
  const fakeWin = { localStorage: { getItem: (k) => (k in STORE ? STORE[k] : null), setItem: (k, v) => { STORE[k] = String(v) }, removeItem: (k) => { delete STORE[k] } } }
  const pm = new Function('window', "var DOMPOST_KEY='" + KEY + "';\n" + extractFn('isDomPostEnabled') + "\n" + extractFn('setDomPostEnabled') + "\nreturn { isDomPostEnabled: isDomPostEnabled, setDomPostEnabled: setDomPostEnabled }")(fakeWin)
  eq('无记录默认开', pm.isDomPostEnabled(), true)
  pm.setDomPostEnabled(false)
  eq('关闭后 localStorage 写 0', STORE[KEY], '0')
  eq('关闭后读到 false', pm.isDomPostEnabled(), false)
  pm.setDomPostEnabled(true)
  eq('开启后 localStorage 写 1', STORE[KEY], '1')
  eq('开启后读到 true', pm.isDomPostEnabled(), true)
  STORE[KEY] = '0'
  eq('模拟刷新：key=0 仍为关（持久化）', pm.isDomPostEnabled(), false)
  delete STORE[KEY]
  eq('模拟刷新：key 清除回到默认开', pm.isDomPostEnabled(), true)
  global.__pm = pm
}

console.log('')
console.log('默认开启 · 冷启动扫一堆普通消息：逐字节不变、零宿主、零渲染')
{
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const doc = dom.window.document
  const bubbles = [], befores = []
  for (let i = 0; i < 20; i++) {
    const b = doc.createElement('div'); b.className = 'bt-bubble'
    const md = doc.createElement('div'); md.className = 'markdown compact'; b.appendChild(md)
    const p1 = doc.createElement('p'); p1.textContent = '普通消息 ' + i + ' 第一段'
    const p2 = doc.createElement('p'); p2.textContent = '第二段 ' + i
    md.appendChild(p1); md.appendChild(doc.createTextNode('\n')); md.appendChild(p2)
    doc.body.appendChild(b); bubbles.push(b); befores.push(md.innerHTML)
  }
  let rendered = 0
  const post = createSafeDomPost({
    doc, win: dom.window, isEnabled: () => global.__pm.isDomPostEnabled(),
    asCardHtml: asCardHtml,
    renderCard: (h) => { rendered++; h.setAttribute('data-rendered', '1'); return true },
    clearInto: () => {}, hostSelector: '.bt-bubble', attr: 'data-vcp-safe-card', minInterval: 0,
  })
  post.start()
  let allSame = true
  for (let i = 0; i < bubbles.length; i++) if (bubbles[i].querySelector('.markdown').innerHTML !== befores[i]) { allSame = false; break }
  eq('20 条普通消息 innerHTML 全部逐字节不变', allSame, true)
  eq('零渲染调用', rendered, 0)
  eq('零卡片宿主', doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
  eq('零接管记录', post._test.hosts.length, 0)
  const nb = doc.createElement('div'); nb.className = 'bt-bubble'
  const nmd = doc.createElement('div'); nmd.className = 'markdown'; nb.appendChild(nmd)
  nmd.appendChild(doc.createTextNode('后来的一条普通消息，无卡片。'))
  const nbefore = nmd.innerHTML
  doc.body.appendChild(nb)
  await new Promise((r) => setTimeout(r, 60))
  eq('observer 新增普通消息仍逐字节不变', nmd.innerHTML, nbefore)
  eq('仍零渲染', rendered, 0)
  const cb = doc.createElement('div'); cb.className = 'bt-bubble'
  const cmd = doc.createElement('div'); cmd.className = 'markdown'; cb.appendChild(cmd)
  cmd.appendChild(doc.createTextNode(CARD))
  doc.body.appendChild(cb)
  await new Promise((r) => setTimeout(r, 60))
  eq('新增含卡消息被自动渲染（1 卡）', doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  post.disable()
}

console.log('')
console.log('源码接线：默认开 + 设置面板开关存在')
{
  ok('面板含「渲染 VCP 卡（DOM 后处理）」开关行', src.indexOf("'渲染 VCP 卡（DOM 后处理）'") !== -1)
  ok('开关 getter/setter = isDomPostEnabled/setDomPostEnabled', src.indexOf('isDomPostEnabled,') !== -1 && src.indexOf('setDomPostEnabled,') !== -1)
  ok('模块加载即默认启用后处理', src.indexOf('if (flag()) { try { post.enable() } catch (e) {} }') !== -1)
  ok('flag 读持久化 isDomPostEnabled', src.indexOf('if (v === undefined || v === null) return isDomPostEnabled()') !== -1)
}

console.log('')
console.log('Part B：被 markdown 空行拆成多兄弟节点的卡 → 缝合后仍渲染')
{
  const CARD2 = '<div id="vcp-root">\n<div class="a">雨夜</div>\n\n<div class="b">第二段</div>\n</div>'
  const parts2 = CARD2.split(/\n\n/)
  eq('前提：空行确实把它切成 2 段', parts2.length, 2)

  // 2 段：渲染成功 + 源码消失 + cleanup 逐字节还原
  {
    const f = mk(parts2.map((text) => ({ text })))
    const before = f.md.innerHTML
    const first = cardNodeOf(f.doc, f.bubble)
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('2 段卡渲染 1 次', calls.length, 1)
    eq('渲染 html 含两段内容', calls[0].indexOf('雨夜') !== -1 && calls[0].indexOf('第二段') !== -1, true)
    eq('2 段卡：1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
    eq('2 段卡：源码文本不再显示', f.md.textContent.indexOf('<div id="vcp-root"') === -1, true)
    post._test.reap()
    eq('reap 不误清多节点缝合的宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
    post._test.cleanupEntry(first)
    eq('cleanup 后宿主清零', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
    eq('cleanup 后 DOM 逐字节还原', f.md.innerHTML, before)
    eq('cleanup 后接管记录清零', post._test.hosts.length, 0)
  }

  // 2 段但直接是裸文本节点（无 <p> 包裹，模拟另一类 markdown 输出）
  {
    const f = mk([{ bare: parts2[0] }, { bare: '\n' }, { bare: parts2[1] }])
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('裸文本 2 段也渲染 1 次', calls.length, 1)
    eq('裸文本 2 段：1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  }

  // 2 段之间只有一个 <br> 承载（无 <p>）
  {
    const f = mk([{ bare: parts2[0] }, { bare: parts2[1] }])
    const br = f.doc.createElement('br')
    f.md.insertBefore(br, f.md.childNodes[1])
    const before = f.md.innerHTML
    const first = cardNodeOf(f.doc, f.bubble)
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('<br> 分隔 2 段也渲染 1 次', calls.length, 1)
    eq('<br> 被随卡移除', f.md.querySelectorAll('br').length, 0)
    post._test.cleanupEntry(first)
    eq('<br> cleanup 后逐字节还原', f.md.innerHTML, before)
  }

  // 3 段：多个空行
  {
    const CARD3 = '<div id="vcp-root">\n<div class="a">一</div>\n\n<div class="b">二</div>\n\n<div class="c">三</div>\n</div>'
    const parts3 = CARD3.split(/\n\n/)
    eq('前提：切成 3 段', parts3.length, 3)
    const f = mk(parts3.map((text) => ({ text })))
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('3 段卡渲染 1 次', calls.length, 1)
    eq('3 段内容都在', ['一', '二', '三'].every((x) => calls[0].indexOf(x) !== -1), true)
    eq('3 段卡：1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
  }

  // 中间段是纯文字（无标签）：仍应视为卡内内容
  {
    const CARD_MIX = '<div id="vcp-root">\n<div class="top">开</div>\n\n中间一句纯文字\n\n<div class="bottom">合</div>\n</div>'
    const p = CARD_MIX.split(/\n\n/)
    eq('前提：混合卡切成 3 段', p.length, 3)
    const f = mk([{ text: '前言。' }, { text: p[0] }, { text: p[1] }, { text: p[2] }, { text: '后记。' }])
    const ps = f.md.querySelectorAll('p')
    const guideBefore = ps[0].outerHTML
    const tailBefore = ps[4].outerHTML
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('纯文字中段卡渲染 1 次', calls.length, 1)
    eq('开/纯文字/合三部分都在', ['开', '中间一句纯文字', '合'].every((x) => calls[0].indexOf(x) !== -1), true)
    eq('引导语原样', f.md.querySelectorAll('p')[0].outerHTML, guideBefore)
    eq('结尾原样', f.md.querySelectorAll('p')[1].outerHTML, tailBefore)
    eq('只留引导/结尾两个 p', f.md.querySelectorAll('p').length, 2)
  }

  // 引导语 + 空行 + 卡 + 空行 + 结尾
  {
    const f = mk([{ text: '先说结论：' }, { text: parts2[0] }, { text: parts2[1] }, { text: '以上。' }])
    const ps = f.md.querySelectorAll('p')
    const guideBefore = ps[0].outerHTML
    const tailBefore = ps[3].outerHTML
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('前后文夹卡：渲染 1 次', calls.length, 1)
    eq('引导语原样', f.md.querySelectorAll('p')[0].outerHTML, guideBefore)
    eq('结尾原样', f.md.querySelectorAll('p')[1].outerHTML, tailBefore)
    eq('只留引导/结尾两个 p', f.md.querySelectorAll('p').length, 2)
  }
}

console.log('')
console.log('Part B：边界与安全（不误切、两卡各渲染、流式未闭合不误伤）')
{
  // 行内/段落提及，无真实配平卡
  {
    const f = mk([{ text: '示例：<div id="vcp-root"> 这种写法没有闭合' }, { text: '后面是普通正文。' }])
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('行内提及不渲染', count(), 0)
    eq('行内提及 DOM 不变', f.md.innerHTML, before)
  }
  // 一张消息两张卡，卡间有空行
  {
    const CARD_A = '<div id="vcp-root">\n<div class="a">A1</div>\n\n<div class="a2">A2</div>\n</div>'
    const CARD_B = '<div id="vcp-root">\n<div class="b">B1</div>\n\n<div class="b2">B2</div>\n</div>'
    const blocks = []
    for (const part of CARD_A.split(/\n\n/)) blocks.push({ text: part })
    blocks.push({ bare: '\n' })
    for (const part of CARD_B.split(/\n\n/)) blocks.push({ text: part })
    const f = mk(blocks)
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('两卡各渲染一次', calls.length, 2)
    eq('两卡两个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 2)
    eq('两卡内容都在', calls[0].indexOf('A1') !== -1 && calls[1].indexOf('B1') !== -1, true)
  }
  // L1：<li> 内被空行拆开的卡也能缝合（承载块与白名单对齐）
  {
    const CARD_LI = '<div id="vcp-root">\n<div class="a">甲</div>\n\n<div class="b">乙</div>\n</div>'
    const lp = CARD_LI.split(/\n\n/)
    const f = mk([])
    const ul = f.doc.createElement('ul')
    const li = f.doc.createElement('li')
    ul.appendChild(li); f.md.appendChild(ul)
    li.appendChild(f.doc.createTextNode(lp[0]))
    li.appendChild(f.doc.createTextNode(lp[1]))
    const before = f.md.innerHTML
    const first = cardNodeOf(f.doc, f.bubble)
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('<li> 内拆卡渲染 1 次', calls.length, 1)
    eq('<li> 内拆卡：1 个宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 1)
    post._test.cleanupEntry(first)
    eq('<li> cleanup 后逐字节还原', f.md.innerHTML, before)
  }
  // 流式/未闭合：不报错、不渲染、DOM 不变
  {
    const f = mk([{ text: '<div id="vcp-root">' }, { text: '<div class="rain">雨还在下' }])
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    let threw = null
    try { post._test.handleBubble(f.bubble) } catch (e) { threw = e }
    eq('流式未闭合不抛异常', !threw, true)
    eq('流式未闭合不渲染', count(), 0)
    eq('流式未闭合 DOM 不变', f.md.innerHTML, before)
  }
}



console.log('')
console.log('Part C：B1/B2 误判守卫（纯文字演示/引用不得当卡缝合）')
{
  // B1：三段 = <div id="vcp-root"> / 纯文字 / </div>（跨度内没有任何嵌套元素标签）
  {
    const DEMO = '<div id="vcp-root">\n\n这是一段演示文字\n\n</div>'
    const parts = DEMO.split(/\n\n/)
    eq('前提：B1 切成 3 段', parts.length, 3)
    const f = mk(parts.map((text) => ({ text })))
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('B1 纯文字演示：不渲染', count(), 0)
    eq('B1 纯文字演示：无宿主', f.doc.querySelectorAll('[data-vcp-safe-card]').length, 0)
    eq('B1 纯文字演示：DOM 逐字节不变', f.md.innerHTML, before)
  }
  // B2：前有「下面演示标签：」引导、中间纯文字演示、后有「以上。」结尾
  {
    const DEMO = '<div id="vcp-root">\n\n这个卡只有一个 div 和一段说明文字\n\n</div>'
    const parts = DEMO.split(/\n\n/)
    eq('前提：B2 切成 3 段', parts.length, 3)
    const f = mk([{ text: '下面演示标签：' }, ...parts.map((text) => ({ text })), { text: '以上。' }])
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('B2 引文演示：不渲染', count(), 0)
    eq('B2 引文演示：DOM 逐字节不变', f.md.innerHTML, before)
    eq('B2 引文演示：引导/结尾等 5 个 p 全保留', f.md.querySelectorAll('p').length, 5)
  }
  // 对照：含真实子元素的纯文字中段卡（M2）仍必须渲染，守卫不得误伤
  {
    const CARD_MIX = '<div id="vcp-root">\n<div class="top">开</div>\n\n中间一句纯文字\n\n<div class="bottom">合</div>\n</div>'
    const p = CARD_MIX.split(/\n\n/)
    const f = mk([{ text: p[0] }, { text: p[1] }, { text: p[2] }])
    const { post, calls } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('守卫不误伤：含子元素的纯文字中段卡仍渲染 1 次', calls.length, 1)
    eq('守卫不误伤：内容齐全', ['开', '中间一句纯文字', '合'].every((x) => calls[0].indexOf(x) !== -1), true)
  }
}

console.log('')
console.log('Part C：代码围栏/行内代码里的 vcp-root 演示 → 不渲染、原样')
{
  // <pre><code> 内整段卡（单节点 applyCard 路径）
  {
    const f = mk([])
    const pre = f.doc.createElement('pre')
    const code = f.doc.createElement('code')
    code.appendChild(f.doc.createTextNode(CARD))
    pre.appendChild(code)
    f.md.appendChild(pre)
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('<pre><code> 整卡：不渲染', count(), 0)
    eq('<pre><code> 整卡：DOM 逐字节不变', f.md.innerHTML, before)
  }
  // 行内 <code> 内整段卡
  {
    const f = mk([])
    const p = f.doc.createElement('p')
    p.appendChild(f.doc.createTextNode('示例：'))
    const code = f.doc.createElement('code')
    code.appendChild(f.doc.createTextNode(CARD))
    p.appendChild(code)
    f.md.appendChild(p)
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('<code> 内整卡：不渲染', count(), 0)
    eq('<code> 内整卡：DOM 逐字节不变', f.md.innerHTML, before)
  }
  // <pre><code> 内被空行拆开（走 stitch 路径）也不缝合
  {
    const CARD2 = '<div id="vcp-root">\n<div class="a">雨夜</div>\n\n<div class="b">第二段</div>\n</div>'
    const parts2 = CARD2.split(/\n\n/)
    const f = mk([])
    const pre = f.doc.createElement('pre')
    const code = f.doc.createElement('code')
    code.appendChild(f.doc.createTextNode(parts2[0]))
    code.appendChild(f.doc.createTextNode('\n'))
    code.appendChild(f.doc.createTextNode(parts2[1]))
    pre.appendChild(code)
    f.md.appendChild(pre)
    const before = f.md.innerHTML
    const { post, count } = mkPost(f.dom)
    post._test.handleBubble(f.bubble)
    eq('<pre><code> 拆段卡：不缝合', count(), 0)
    eq('<pre><code> 拆段卡：DOM 逐字节不变', f.md.innerHTML, before)
  }
}


console.log('')
console.log((fail === 0 ? '全部通过' : '有失败') + '：' + pass + ' passed, ' + fail + ' failed')
process.exit(fail === 0 ? 0 : 1)
