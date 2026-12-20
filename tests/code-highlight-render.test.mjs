// code-highlight-render.test.mjs — 真实 vc 通道端到端（v0.9.0）
// 不测「函数返回值」，测「vc() 把一段卡片 HTML 变成了什么 React 元素」：
//   code 的子节点必须是 span（带 color），pre 的样式原样保留，未标注语言的块保持文本。
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom')

const client = readFileSync(join(ROOT, 'lib/client.js'), 'utf8')

function extractFn(name) {
  const anchor = new RegExp('^[ \t]*function ' + name + '\\s*\\(', 'm')
  const am = anchor.exec(client)
  if (!am) throw new Error('未找到 ' + name)
  let i = client.indexOf('{', am.index)
  let depth = 0, str = null
  const RE = '(=,:,[!&|?{};+-*%^~<>'
  for (; i < client.length; i++) {
    const c = client[i]
    if (str) { if (c === '\\') { i++; continue } if (c === str) str = null; continue }
    if (c === "'" || c === '"' || c === String.fromCharCode(96)) { str = c; continue }
    if (c === '/' && client[i + 1] === '/') { while (i < client.length && client[i] !== '\n') i++; continue }
    if (c === '/' && client[i + 1] === '*') { i += 2; while (i < client.length && !(client[i] === '*' && client[i + 1] === '/')) i++; i++; continue }
    if (c === '/' && client[i + 1] !== '/' && client[i + 1] !== '*') {
      let prev = i - 1
      while (prev >= 0 && /\s/.test(client[prev])) prev--
      if (prev < 0 || RE.indexOf(client[prev]) !== -1) {
        let j = i + 1, inCls = false
        for (; j < client.length; j++) {
          const rc = client[j]
          if (rc === '\\') { j++; continue }
          if (rc === '[') inCls = true
          else if (rc === ']') inCls = false
          else if (rc === '/' && !inCls) break
        }
        i = j; continue
      }
    }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return client.slice(am.index, i + 1) }
  }
  throw new Error(name + ' 括号不闭合')
}

const START = '    // ---- 卡片内代码高亮（v0.9.0'
const END = '    // vc：DOM 节点 → React 元素'
const block = client.slice(client.indexOf(START), client.indexOf(END))
assert.ok(block.length > 500, '代码高亮区块存在')

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const document = dom.window.document
const window = dom.window
window.__vcpTrusted = function () { return false }

const sandbox = new Function(
  'document', 'window', 'createElement',
  [
    extractFn('vcpFilterStyle'),
    extractFn('vcpHpShim'),
    extractFn('vcpAllowHref'),
    extractFn('vcpAllowSrc'),
    block,
    extractFn('vcpVcShim'),
    'return vcpVcShim'
  ].join('\n')
)(document, window, function (type, props, kids) { return { type: type, props: props || {}, children: kids } })

function renderCard(html) {
  const box = document.createElement('div')
  box.innerHTML = html
  return sandbox(box.firstElementChild, 0)
}

function find(node, tag) {
  if (!node || typeof node !== 'object') return null
  if (node.type === tag) return node
  const kids = node.children
  if (Array.isArray(kids)) {
    for (const k of kids) {
      const hit = find(k, tag)
      if (hit) return hit
    }
  } else if (kids && typeof kids === 'object') {
    return find(kids, tag)
  }
  return null
}

let pass = 0
let fail = 0
const ok = (c, l) => { if (c) pass++; else { fail++; console.log('  FAIL: ' + l) } }

// 1. 有语言 + 深底 → code 内出现带颜色的 span
const darkEl = renderCard('<div style="background:#0d1117;color:#e6edf3;padding:16px"><div class="hd">示例</div><pre style="background:#161b22;border-radius:8px;padding:10px"><code class="language-cpp">int main() { return 0; } // done</code></pre></div>')
const darkCode = find(darkEl, 'code')
ok(darkCode && Array.isArray(darkCode.children), 'code 被重建为子节点数组')
ok(darkCode && darkCode.props['data-vcp-tk'] === '1', 'code 带 data-vcp-tk 标记（供挂载后下发调色板）')
const colored = (darkCode ? darkCode.children : []).filter((k) => k && k.type === 'vcp-tk' && k.props.style && k.props.style.color)
ok(colored.length >= 4, 'code 内出现多个带 color 的 token 元素（实得 ' + colored.length + '）')
const colors = colored.map((k) => k.props.style.color)
ok(colors.every((c) => c.indexOf('var(--vcp-tk-') === 0), 'token 色一律走 CSS 变量（挂载后可换色）')
ok(colors.indexOf('var(--vcp-tk-keyword)') !== -1, '关键字用 keyword 变量')
ok(colors.indexOf('var(--vcp-tk-type)') !== -1, '类型用 type 变量')
ok(colors.indexOf('var(--vcp-tk-comment)') !== -1, '注释用 comment 变量')
ok((darkCode ? darkCode.children : []).map((k) => (typeof k === 'string' ? k : k.children || '')).join('').indexOf('return 0') !== -1, '文本内容不丢')

const pre = find(darkEl, 'pre')
ok(pre && pre.props.style && pre.props.style.background === '#161b22', 'pre 自己的背景样式保留')
ok(pre && pre.props.style && pre.props.style.borderRadius === '8px', 'pre 自己的圆角保留')

// 2. 浅色卡片 → 亮色 token
const lightEl = renderCard('<div style="background:#fff;color:#1f2328"><pre style="background:#f6f8fa"><code class="language-js">const a = 1</code></pre></div>')
const lightCode = find(lightEl, 'code')
const lightColors = (lightCode ? lightCode.children : []).filter((k) => k && k.props && k.props.style).map((k) => k.props.style.color)
ok(lightColors.indexOf('var(--vcp-tk-keyword)') !== -1, '任何底色都用同一套变量名（亮暗在挂载后切换）')

// 3. 无语言 → 全部是文本，不产生 span
const plainEl = renderCard('<div><pre><code>let a = 1</code></pre></div>')
const plainCode = find(plainEl, 'code')
ok(plainCode && (plainCode.children || []).every((k) => typeof k === 'string'), '无语言的代码块保持纯文本')

// 4. 模型已写 span → 不动
const ownEl = renderCard('<div><pre><code class="language-js"><span style="color:#f00">x</span> = 1</code></pre></div>')
const ownCode = find(ownEl, 'code')
const ownSpans = (ownCode ? ownCode.children : []).filter((k) => k && k.type === 'span')
ok(ownSpans.length === 1 && ownSpans[0].props.style.color === '#f00', '模型自己的 span 原样保留')

// 5. 普通文本节点不受影响
const textEl = renderCard('<div style="color:#fff"><p>普通段落 a &lt; b</p></div>')
const p = find(textEl, 'p')
ok(p && p.children[0] === '普通段落 a < b', '正文文本仍是字符串（转义由 React 负责）')

console.log('\ncode-highlight-render 结果: ' + pass + ' 通过, ' + fail + ' 失败')
process.exit(fail ? 1 : 0)
