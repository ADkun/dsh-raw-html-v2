// code-highlight.test.mjs — 卡片内代码高亮（v0.9.0 · 2026-12-20）
// 锁三件事：
//   ① 分词器把注释/字符串/数字/关键字/类型认得准，且对残缺输入绝不抛错；
//   ② 明暗两套配色与语义绑定：深底给暗色 token、浅底给亮色 token，且都过对比度门槛；
//   ③ 触发条件克制：只 pre>code、无既有内联标记、有语言（或明显 JSON）、不超长。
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
const START = '    // ---- 卡片内代码高亮（v0.9.0'
const END = '    // vc：DOM 节点 → React 元素'
const i0 = client.indexOf(START)
const i1 = client.indexOf(END)
assert.ok(i0 > 0 && i1 > i0, '在 client.js 里找不到代码高亮区块')

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const document = dom.window.document
const window = dom.window
const api = new Function(
  'document', 'window', 'createElement',
  client.slice(i0, i1) + '\nreturn { vcpCodeCtxFor, vcpCodeTokenize, vcpCodeLum, vcpCodeLangOf, vcpCodeSpec, vcpCodePalette, vcpHealCardCode }'
)(document, window, function () { return null })

const el = (html) => {
  const box = document.createElement('div')
  box.innerHTML = html
  return box.firstElementChild
}
const has = (tokens, kind, value) => tokens.some((t) => t.t === kind && t.v === value)

let pass = 0
let fail = 0
function ok(cond, label) {
  if (cond) { pass++; return }
  fail++
  console.log('  FAIL: ' + label)
}

// ---- ① 分词器 ----
const cpp = api.vcpCodeTokenize('#include <vector>\nint main() { return 0; } // note', 'cpp')
ok(has(cpp, 'meta', '#include <vector>'), 'C++ 预处理指令 → meta')
ok(has(cpp, 'type', 'int'), 'C++ 内建类型 → type')
ok(has(cpp, 'number', '0'), '数字 → number')
ok(has(cpp, 'comment', '// note'), '行注释 → comment')

const js = api.vcpCodeTokenize('const s = "a<b"; let n = 42;', 'js')
ok(has(js, 'keyword', 'const'), 'JS 关键字')
ok(has(js, 'string', '"a<b"'), 'JS 字符串含 < 不误判成标签')
ok(has(js, 'number', '42'), 'JS 数字')

const py = api.vcpCodeTokenize('s = """a\nb\n"""\n# c\n', 'python')
ok(py.some((t) => t.t === 'string' && t.v.indexOf('a\nb') !== -1), 'Python 三引号整段是一个字符串')

const sh = api.vcpCodeTokenize('echo "# not comment" # yes', 'bash')
ok(sh.filter((t) => t.t === 'comment').length === 1, 'bash: 引号里的 # 不算注释')
ok(has(sh, 'string', '"# not comment"'), 'bash: 字符串识别')
ok(has(api.vcpCodeTokenize('echo $HOME', 'bash'), 'type', '$HOME'), 'bash: 变量 → type')

const yml = api.vcpCodeTokenize('name: vcp\nversion: 2 # tag', 'yaml')
ok(has(yml, 'type', 'name'), 'YAML 键 → type')
ok(has(yml, 'number', '2'), 'YAML 数字')
ok(has(yml, 'comment', '# tag'), 'YAML 注释')

const sql = api.vcpCodeTokenize('SELECT * FROM t WHERE a = 1', 'sql')
ok(has(sql, 'keyword', 'SELECT'), 'SQL 关键字大小写不敏感')

ok(api.vcpCodeSpec('c++') && api.vcpCodeSpec('c++').preproc, '语言别名 c++ → cpp')
ok(api.vcpCodeSpec('brainfuck') === null, '未知语言 → null（不染色）')
ok(api.vcpCodeTokenize('const s = "abc', 'js').length > 0, '未闭合字符串不抛错')
ok(api.vcpCodeTokenize('', 'js').length === 0, '空串返回空 token')
ok(api.vcpCodeTokenize('\u0060x\u0060', 'js').length > 0, '反引号字符串不抛错'.replace('\u0060', ''))

// ---- ② 配色与明暗 ----
const dark = api.vcpCodePalette('dark')
const light = api.vcpCodePalette('light')
for (const k of ['comment', 'string', 'number', 'keyword', 'type', 'literal', 'meta']) {
  ok(dark[k] && light[k], '配色齐备: ' + k)
}
ok(dark.keyword !== light.keyword && dark.comment !== light.comment, '明暗两套颜色确实不同')

function relLum(hex) {
  const h = hex.replace('#', '')
  const ch = [0, 2, 4].map((n) => parseInt(h.slice(n, n + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
}
function ratio(a, b) {
  const la = relLum(a), lb = relLum(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
for (const k of Object.keys(dark)) for (const bg of ['#0d1117', '#161b22']) ok(ratio(dark[k], bg) >= 4.5, '暗色 token 对比度 ≥4.5: ' + k + ' 在 ' + bg + ' = ' + ratio(dark[k], bg).toFixed(2))
for (const k of Object.keys(light)) for (const bg of ['#ffffff', '#f6f8fa']) ok(ratio(light[k], bg) >= 4.5, '亮色 token 对比度 ≥4.5: ' + k + ' 在 ' + bg + ' = ' + ratio(light[k], bg).toFixed(2))

ok(api.vcpCodeLum('#0d1117') < 0.2, '深色亮度 < 0.2')
ok(api.vcpCodeLum('#ffffff') > 0.9, '白色亮度 > 0.9')
ok(api.vcpCodeLum('rgba(0,0,0,0)') === null, '全透明 → null')
ok(api.vcpCodeLum('not-a-color') === null, '认不出 → null')
ok(api.vcpCodeLum('rgb(13, 17, 23)') !== null, 'rgb() 可解析')

// ---- ③ 触发条件 ----
const darkCard = el('<div style="background:#0d1117;color:#e6edf3"><pre style="background:#161b22"><code class="language-cpp">int x = 1; // hi</code></pre></div>')
const dctx = api.vcpCodeCtxFor(darkCard.querySelector('pre'))
ok(dctx && dctx.lang === 'cpp', '识别 language-cpp')
ok(dctx && dctx.tokens.some((t) => t.t === 'comment'), 'token 含注释')

const lightCard = el('<div style="background:#ffffff;color:#1f2328"><pre style="background:#f6f8fa"><code class="language-js">let a = 1</code></pre></div>')
ok(api.vcpCodeCtxFor(lightCard.querySelector('pre')) !== null, '浅色卡片同样进入染色流程（明暗在挂载后按真实底色决定）')

ok(api.vcpCodeCtxFor(el('<div><pre><code>let a = 1</code></pre></div>').querySelector('pre')) === null, '无语言且非 JSON → 不染')
const jctx = api.vcpCodeCtxFor(el('<div><pre><code>{"a": 1}</code></pre></div>').querySelector('pre'))
ok(jctx && jctx.lang === 'json', '无语言但明显 JSON → 按 json 染')

ok(api.vcpCodeCtxFor(el('<div><pre><code class="language-js"><span style="color:red">x</span></code></pre></div>').querySelector('pre')) === null, '已有内联 span → 不碰')
ok(api.vcpCodeCtxFor(el('<div><pre><code class="language-brainfuck">+++</code></pre></div>').querySelector('pre')) === null, '未知语言 → 不染')
ok(api.vcpCodeCtxFor(el('<div><pre class="language-js">let a = 1</pre></div>').querySelector('pre')) === null, 'pre 直接放文本（无 code）→ 不染')
ok(api.vcpCodeCtxFor(el('<div><pre><code class="language-js">   </code></pre></div>').querySelector('pre')) === null, '空白代码 → 不染')

const huge = 'x'.repeat(20001)
ok(api.vcpCodeCtxFor(el('<div><pre><code class="language-js">' + huge + '</code></pre></div>').querySelector('pre')) === null, '超长块 → 跳过')

const ent = el('<div><pre><code class="language-cpp">if (a &lt; b) {}</code></pre></div>').querySelector('pre')
const ectx = api.vcpCodeCtxFor(ent)
ok(ectx && ectx.tokens.map((t) => t.v).join('').indexOf('a < b') !== -1, '实体 &lt; 还原成文本')

// ---- ④ 挂载后按真实底色下发（底色写在 <style> 里也认得出）----
function mount(styleText, inner) {
  const host = document.createElement('div')
  host.innerHTML = '<style>' + styleText + '</style><div id="vcp-root">' + inner + '</div>'
  document.body.appendChild(host)
  return host
}
const codeHtml = '<pre><code data-vcp-tk="1"><span style="color:var(--vcp-tk-keyword)">const</span> a = 1</code></pre>'

const noneHost = mount('', '<pre><code data-vcp-tk="1"><span>const</span></code></pre>')
api.vcpHealCardCode(noneHost)
ok(noneHost.querySelector('code').style.getPropertyValue('--vcp-tk-keyword') === '', '判不出底色 → 撤掉变量（token 继承字色，单色不反向）')
noneHost.remove()

const lightHost = mount('#vcp-root pre{background:#f6f8fa}', codeHtml)
api.vcpHealCardCode(lightHost)
const lightCode = lightHost.querySelector('code')
ok(lightCode.style.getPropertyValue('--vcp-tk-keyword') === api.vcpCodePalette('light').keyword, '底色写在 <style> 的浅底 → 下发亮色板')
ok(lightCode.style.getPropertyValue('--vcp-tk-comment') === api.vcpCodePalette('light').comment, '注释色同步下发')
lightHost.remove()

const darkHost = mount('#vcp-root pre{background:#161b22}', codeHtml)
api.vcpHealCardCode(darkHost)
ok(darkHost.querySelector('code').style.getPropertyValue('--vcp-tk-keyword') === api.vcpCodePalette('dark').keyword, '深底 → 下发暗色板')
darkHost.remove()

const alphaHost = mount('#vcp-root{background:#ffffff}#vcp-root pre{background:rgba(0,0,0,.08)}', codeHtml)
api.vcpHealCardCode(alphaHost)
ok(alphaHost.querySelector('code').style.getPropertyValue('--vcp-tk-keyword') === api.vcpCodePalette('light').keyword, '半透明叠浅底 → 仍判为亮色')
alphaHost.remove()

// ---- 接线 ----
ok(client.indexOf("tag === 'code' && vcpCodeCtx") !== -1, 'vc 里有 code 染色分支')
ok(client.indexOf("if (tag === 'pre' && typeof vcpCodeCtxFor === 'function') vcpKidCtx = vcpCodeCtxFor(node)") !== -1, 'vc 在 pre 上准备上下文')
ok(client.indexOf('vcpVcShim(node.childNodes[j], j, vcpKidCtx)') !== -1, 'vc 把上下文传给 code 子节点')
ok(client.indexOf('}, [streaming, hot])') !== -1, 'heal effect 依赖含 hot：热窗升级成真卡后要重跑 vcpHealCardCode')

console.log('\ncode-highlight 结果: ' + pass + ' 通过, ' + fail + ' 失败')
process.exit(fail ? 1 : 0)