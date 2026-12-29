// rhine-default.test.mjs — 莱茵生命默认卡片风格（rhine-lab）回归测试
// 覆盖：明暗固定色板与多角色对比度 ≥4.5、真实引擎变量下发到代码高亮衔接、Host apply 配置到注入提示词行为。
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'
import vm from 'node:vm'

// 与浏览器生产 bundle 一致加载 React（开发构建会 freeze element.props，导致引擎原地补 style 静默失败；同 card-chrome 测试约定）
process.env.NODE_ENV = 'production'
const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const require = createRequire(import.meta.url)
const { JSDOM } = require('jsdom')
await import(pathToFileURL(join(ROOT, 'assets/vendor/VCPColorEngine.js')).href)
const VCPColorEngine = globalThis.VCPColorEngine || globalThis.__vcpColor

let pass = 0
let fail = 0
function ok(cond, label) {
  if (cond) { pass++; return }
  fail++
  console.log('  FAIL: ' + label)
}

const extractFn = (src, name) => {
  const m = new RegExp('^[ \\t]*function ' + name + '\\s*\\(', 'm').exec(src)
  if (!m) throw new Error('extract signature ' + name)
  let i = src.indexOf('{', m.index), depth = 0, str = null
  const RE_START_PREV = '(=,:,[!&|?{};+-*%^~<>'
  for (; i < src.length; i++) {
    const c = src[i]
    if (str) { if (c === '\\') { i++; continue } if (c === str) str = null; continue }
    if (c === "'" || c === '"' || c === '`') { str = c; continue }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue }
    if (c === '/' && src[i + 1] !== '/' && src[i + 1] !== '*') {
      let prev = i - 1
      while (prev >= 0 && /\s/.test(src[prev])) prev--
      if (prev < 0 || RE_START_PREV.indexOf(src[prev]) !== -1) {
        let j = i + 1, inCls = false
        for (; j < src.length; j++) {
          const rc = src[j]
          if (rc === '\\') { j++; continue }
          if (rc === '[') inCls = true
          else if (rc === ']') inCls = false
          else if (rc === '/' && !inCls) break
        }
        i = j
        continue
      }
    }
    if (c === '{') depth++
    else if (c === '}') { depth--; if (depth === 0) return src.slice(m.index, i + 1) }
  }
  throw new Error('extract body ' + name)
}

const darkPal = VCPColorEngine.generate({ movement: 'rhine-lab' })
const lightPal = VCPColorEngine.generate({ movement: 'rhine-lab', mode: 'light' })
const darkPalByPreset = VCPColorEngine.generate({ preset: 'rhine-lab' })
ok(darkPal.hex.base === '#1F1F1E' && darkPal.physics.darkNative === true && darkPal.movement === 'rhine-lab', 'rhine-lab 默认暗色 base 取 sheet 一档 #1F1F1E')
ok(darkPalByPreset.hex.base === '#1F1F1E', 'preset 别名同样命中 rhine-lab')
ok(lightPal.hex.base === '#F6F5F2' && lightPal.physics.darkNative === false, 'rhine-lab mode=light 亮色 base 取 sheet 一档 #F6F5F2')
ok(darkPal.audit.allPass === true && lightPal.audit.allPass === true, '引擎自审 allPass=true（明暗两套）')

const roles = ['accentPrimary', 'accentLime', 'accentBlue', 'accentViolet', 'accentCoral', 'accentAmber', 'textPrimary', 'textSecondary', 'textMuted']
const accentRoles = ['accentPrimary', 'accentLime', 'accentBlue', 'accentViolet', 'accentCoral', 'accentAmber']
for (const [tag, pal] of [['dark', darkPal], ['light', lightPal]]) {
  for (const fg of roles) {
    for (const bg of ['base', 'surface', 'codeBg']) {
      const r = VCPColorEngine.contrastRatio(pal.hex[fg], pal.hex[bg])
      ok(r >= 4.5, tag + ' ' + fg + ' on ' + bg + ' >= 4.5 (实得 ' + r.toFixed(2) + ')')
    }
  }
  const distinct = new Set(accentRoles.map((k) => pal.hex[k]))
  ok(distinct.size === 6, tag + ' 六个语义强调色互不相同（非单调单色强调）')
}
ok(darkPal.cssOklch && darkPal.toCSS().indexOf('--vcp-accent-lime: #B4E83A;') !== -1, 'toCSS 含 --vcp-accent-lime 变量')
ok(darkPal.hex.line === '#353432' && darkPal.hex.border === '#4A4946' && darkPal.hex.chip === '#2C2B29', '暗色双极线 --vcp-line / --vcp-border 与芯片底 --vcp-chip 色值')
ok(lightPal.hex.line === '#E1DFDA' && lightPal.hex.border === '#C9C7C2' && lightPal.hex.chip === '#E7E5DF', '亮色双极线 --vcp-line / --vcp-border 与芯片底 --vcp-chip 色值')
ok(darkPal.toCSS().indexOf('--vcp-line:') !== -1 && darkPal.toCSS().indexOf('--vcp-chip:') !== -1 && lightPal.toCSS().indexOf('--vcp-line:') !== -1 && lightPal.toCSS().indexOf('--vcp-chip:') !== -1, 'toCSS 输出 --vcp-line 与 --vcp-chip 变量')
ok(VCPColorEngine.generate({ movement: 'editorial' }).hex.accentPrimary !== darkPal.hex.accentPrimary, '其他预设不受 rhine-lab 影响')
const typoPal = VCPColorEngine.generate({ movement: 'rhine-lab-typo' })
ok(typoPal.audit.unknownPreset === true, '未知 movement 打 unknownPreset 标记，不再静默当通用色板')
ok(darkPal.audit.unknownPreset === false && lightPal.audit.unknownPreset === false, '已知 rhine-lab 的 unknownPreset 为 false')

const client = readFileSync(join(ROOT, 'lib/client.js'), 'utf8')
ok(client.indexOf('VCPColorEngine.js?v=2026-12-29') !== -1, 'VCPColorEngine script URL 带版本串（绕过旧 URL 的 24h 缓存）')
const START = '    // ---- 卡片内代码高亮（v0.9.0'
const END = '    // vc：DOM 节点 → React 元素'
const i0 = client.indexOf(START)
const i1 = client.indexOf(END)
ok(i0 > 0 && i1 > i0, '在 client.js 找到代码高亮区块')
const dom = new JSDOM('<!doctype html><html><body></body></html>')
const document = dom.window.document
const api = new Function(
  'document', 'window', 'createElement',
  client.slice(i0, i1) + '\nreturn { vcpCodePalette, vcpHealCardCode }'
)(document, dom.window, function () { return null })

const ghDark = api.vcpCodePalette('dark')
const ghLight = api.vcpCodePalette('light')
ok(ghDark.keyword === '#ff7b72' && ghDark.string === '#a5d6ff', '默认暗色代码配色仍为 GitHub Dark')
ok(ghLight.keyword === '#cf222e' && ghLight.string === '#0a3069', '默认亮色代码配色仍为 GitHub Light')

for (const th of ['dark', 'light']) {
  const p = api.vcpCodePalette(th, 'rhine')
  const bgs = th === 'dark' ? ['#141413', '#262625'] : ['#ECEAE4', '#FFFFFF']
  for (const k of Object.keys(p)) {
    for (const bg of bgs) {
      ok(VCPColorEngine.contrastRatio(p[k], bg) >= 4.5, 'rhine 代码色 ' + th + '.' + k + ' 在 ' + bg + ' 对比度 >= 4.5')
    }
  }
}

function mountCard(cardAttrs, rootInlineVars, preBg) {
  const host = document.createElement('div')
  host.innerHTML = '<div ' + cardAttrs + ' style="' + (rootInlineVars || '') + '"><pre style="background:' + preBg + '"><code class="language-js" data-vcp-tk="1">const a = 1</code></pre></div>'
  document.body.appendChild(host)
  api.vcpHealCardCode(host)
  const code = host.querySelector('code')
  const val = code.style.getPropertyValue('--vcp-tk-keyword')
  document.body.removeChild(host)
  return val
}
ok(mountCard('data-vcp-preset="rhine-lab"', '', '#141413') === '#FF9A3D', 'data-vcp-preset=rhine-lab 暗色代码走莱茵色板（橙关键字）')
ok(mountCard('', '--vcp-accent-lime:#B4E83A', '#1F1F1E') === '#FF9A3D', 'data-vcp-preset 被清理后凭 --vcp-accent-lime 仍走莱茵暗色板')
ok(mountCard('', '--vcp-accent-lime:#4E6A06', '#ECEAE4') === '#964600', '亮色卡面（--vcp-accent-lime 存在）走莱茵亮色板（深橙关键字）')
ok(mountCard('data-vcp-code="rhine"', '', '#ECEAE4') === '#964600', 'data-vcp-code=rhine 显式声明同样触发莱茵亮色板')
ok(mountCard('', '', '#0d1117') === ghDark.keyword, '非莱茵暗卡仍走 GitHub Dark 配色')
ok(mountCard('', '', '#ffffff') === ghLight.keyword, '非莱茵亮卡仍走 GitHub Light 配色')

const engineSrc = readFileSync(join(ROOT, 'assets/vendor/vcp-engine-v1.js'), 'utf8')
const rhineFontDecl = engineSrc.match(/var RHINE_FONT = [^\n]+\n/)[0]
const applyColorVars = new Function('window', 'F', rhineFontDecl + extractFn(engineSrc, 'vcpWarnUnknownPreset') + extractFn(engineSrc, 'applyColorVars') + '\nreturn applyColorVars')(
  { __vcpColor: VCPColorEngine, getComputedStyle: (el) => dom.window.getComputedStyle(el) },
  { colored: new Set() }
)
function mountViaEngine(presetAttrs, preBg) {
  const host = document.createElement('div')
  host.innerHTML = '<div ' + presetAttrs + '><pre style="background:' + preBg + '"><code class="language-js" data-vcp-tk="1">const a = 1</code></pre></div>'
  const card = host.firstChild
  document.body.appendChild(host)
  applyColorVars(card)
  api.vcpHealCardCode(host)
  const radius = card.style.getPropertyValue('border-radius')
  const font = card.style.getPropertyValue('font-family')
  const limeVar = card.style.getPropertyValue('--vcp-accent-lime')
  const lineVar = card.style.getPropertyValue('--vcp-line')
  const presetLeft = card.getAttribute('data-vcp-preset')
  const modeLeft = card.getAttribute('data-vcp-mode')
  const inlineBg = card.style.getPropertyValue('background')
  const kw = host.querySelector('code').style.getPropertyValue('--vcp-tk-keyword')
  document.body.removeChild(host)
  return { radius, limeVar, lineVar, presetLeft, modeLeft, inlineBg, kw, font }
}
const eRhineDark = mountViaEngine('data-vcp-preset="rhine-lab"', '#141413')
ok(eRhineDark.font.includes('RL Inter') && eRhineDark.radius === '0px' && eRhineDark.limeVar === '#B4E83A' && eRhineDark.presetLeft === null, 'applyColorVars: rhine 暗色下发直角、字体与变量并清理 dataset')
ok(eRhineDark.kw === '#FF9A3D', 'applyColorVars 清理 dataset 后 vcpHealCardCode 仍给暗色代码莱茵色')
const eRhineLight = mountViaEngine('data-vcp-preset="rhine-lab" data-vcp-mode="light"', '#ECEAE4')
ok(eRhineLight.radius === '0px' && eRhineLight.limeVar === '#4E6A06' && eRhineLight.kw === '#964600' && eRhineLight.modeLeft === 'light' && eRhineLight.presetLeft === null, 'applyColorVars: rhine 亮色下发并联动亮色代码色、保留 data-vcp-mode')
ok(eRhineDark.lineVar === '#353432' && eRhineLight.lineVar === '#E1DFDA', 'applyColorVars: 明暗下发双极线 --vcp-line 变量')
{
  const lightEl = document.createElement('div')
  lightEl.setAttribute('data-vcp-preset', 'rhine-lab')
  lightEl.setAttribute('data-vcp-mode', 'light')
  lightEl.setAttribute('style', 'background:var(--vcp-base,#1F1F1E);color:var(--vcp-text-primary,#DFDDD8)')
  document.body.appendChild(lightEl)
  applyColorVars(lightEl)
  const bgVal = lightEl.style.getPropertyValue('background')
  ok(lightEl.getAttribute('data-vcp-mode') === 'light' && lightEl.style.getPropertyValue('--vcp-base') === '#F6F5F2' && bgVal.indexOf('var(--vcp-base') !== -1 && bgVal.trim() !== '#1F1F1E', 'applyColorVars 保留 data-vcp-mode=light、--vcp-base 切亮且行内背景仍走 var(--vcp-base)')
  document.body.removeChild(lightEl)
}
const eEd = mountViaEngine('data-vcp-preset="editorial"', '#0d1117')
ok(eEd.radius === '16px' && eEd.limeVar === '' && eEd.kw === ghDark.keyword, 'applyColorVars: editorial 基座 16px 不变且代码仍走 GitHub 色板')

const chromeForProps = new Function('window', rhineFontDecl + extractFn(engineSrc, 'vcpWarnUnknownPreset') + extractFn(engineSrc, 'chromeForProps') + '\nreturn chromeForProps')({ __vcpColor: VCPColorEngine })
const chRhine = chromeForProps({ 'data-vcp-preset': 'rhine-lab' })
const chLight = chromeForProps({ 'data-vcp-preset': 'rhine-lab', 'data-vcp-mode': 'light' })
const chEd = chromeForProps({ 'data-vcp-preset': 'editorial' })
const savedWarn = console.warn
const warnMsgs = []
console.warn = (...a) => warnMsgs.push(a.join(' '))
try { chromeForProps({ 'data-vcp-preset': 'no-such-preset' }) } finally { console.warn = savedWarn }
ok(warnMsgs.some((w) => w.indexOf('no-such-preset') !== -1), '未知 data-vcp-preset 会 console.warn，不静默落通用色板')
const chInline = chromeForProps({ 'data-vcp-preset': 'rhine-lab', style: { borderRadius: '4px', fontFamily: 'monospace' } })
ok(chRhine && chRhine.base.borderRadius === '0px' && chRhine.base.fontFamily.indexOf('RL Inter') !== -1, 'chromeForProps: rhine 预设默认直角 0px 与 RL Inter 字体栈')
ok(chRhine.vars['--vcp-accent-lime'] === '#B4E83A' && chRhine.vars['--vcp-accent-blue'] === '#7CC7EE' && chRhine.vars['--vcp-accent-violet'] === '#C3A6FF', 'chromeForProps: 下发六色语义变量')
ok(chLight.base.borderRadius === '0px' && chLight.vars['--vcp-base'] === '#F6F5F2' && chLight.vars['--vcp-accent-primary'] === '#964600', 'chromeForProps: data-vcp-mode=light 下发亮色莱茵变量')
ok(chEd && chEd.base.borderRadius === '16px' && chEd.vars['--vcp-accent-lime'] === undefined, 'chromeForProps: 其他预设基座保持 16px 与原变量集')
ok(chInline.base.borderRadius === undefined && chInline.base.fontFamily === undefined, 'chromeForProps: 模型内联指定的圆角与字体不被覆盖（基座不补对应项）')

const srcIdx = readFileSync(join(ROOT, 'lib/index.js'), 'utf8')
const pathMod = require('node:path')
const builders = new Function('path', 'STYLES_DIR', extractFn(srcIdx, 'buildRhineDefaultText') + '\n' + extractFn(srcIdx, 'buildStructuralText') + '\n' + extractFn(srcIdx, 'buildAestheticText') + '\nreturn { buildStructuralText, buildAestheticText }')(pathMod, join(ROOT, 'styles'))
const sDark = builders.buildStructuralText('dark')
const sLight = builders.buildStructuralText('light')
ok(sDark.indexOf('rhine-lab') !== -1 && sDark.indexOf('默认卡片风格') !== -1, '结构协议默认包含莱茵生命默认风格段（无需 aesthetic）')
ok(sDark.indexOf('回复时将所有文字整理成一张精致美观的莱茵生命主题VCP卡片。') !== -1, '结构协议要求所有回复文字整理为精致美观的莱茵生命主题 VCP 卡片')
ok(sDark.indexOf('如要插入本地图片用src="/api/file?path=<URL编码的绝对路径>"') !== -1, '结构协议给出本地图片的 /api/file src 写法')
ok(sDark.indexOf('才维持纯文字') === -1, '旧的「小事才维持纯文字」与所有回复成卡冲突已删')
ok(sDark.indexOf('当前默认模式为暗色') !== -1 && sDark.indexOf('data-vcp-mode="light"') === -1, '默认提示暗色骨架不写 data-vcp-mode=light')
ok(sLight.indexOf('当前默认模式为亮色') !== -1 && sLight.indexOf('data-vcp-mode="light"') !== -1 && sLight.indexOf('#F6F5F2') !== -1, 'cardTheme=light 时提示默认亮色 data-vcp-mode 与亮色兜底')
for (const v of ['--vcp-accent-primary', '--vcp-accent-lime', '--vcp-accent-blue', '--vcp-accent-violet', '--vcp-accent-coral', '--vcp-accent-amber']) {
  ok(sDark.indexOf(v) !== -1, '提示词包含语义色变量 ' + v)
}
ok(sDark.indexOf('禁止全卡所有重点只用同一种颜色') === -1, '提示词不再强迫多色齐用')
ok(sDark.indexOf('数字不整排染蓝') === -1 && sDark.indexOf('数值不染色') === -1, '提示词已解除数值与辅色的过度禁色（允许蓝标关键指标）')
ok(sDark.indexOf('同屏 2~4 类') === -1 && sDark.indexOf('3~6 种角色色') !== -1, '积极配色提示词放开 2~4 类上限、鼓励 3~6 种角色色')
for (const token of ['--vcp-line', '--vcp-chip', 'var(--vcp-base,#1F1F1E)', 'border:0', '不编造', '主色统领与积极语义辅色', 'color-mix(in srgb,var(--vcp-accent-violet)', '同类角色复用同色']) {
  ok(sDark.indexOf(token) !== -1, '暗色提示词包含新规则要素 ' + token)
}
ok(sLight.indexOf('var(--vcp-base,#F6F5F2)') !== -1, '亮色提示词根背景使用 var(--vcp-base,#F6F5F2)')
ok(sDark.indexOf('极简终端风') === -1 && sDark.indexOf('理性分析/代码/终端等 → 莱茵仪器面板（彩色分节、模块色卡与深色代码框）') !== -1, '结构协议理性分析不再导向极简终端风而导向莱茵仪器面板')
ok(['长文与纯文字场景积极配色', '观点卡', '淡底同色小芯片', '2~3 列小面板'].every((t) => sDark.indexOf(t) !== -1), '默认提示词包含长文与纯文字积极配色工具箱')
ok(sDark.indexOf('rhine-lab.md') === -1 && !existsSync(join(ROOT, 'styles', 'rhine-lab.md')), 'rhine-lab.md 已删除且默认提示词不再引用外部文件路径')
ok(['#FF7A6E', '#5B3FA8', 'M527.5 297L', 'max-width:40em', 'orange-fill', '【骨架 A 开始】', '【骨架 B 开始】'].every((t) => sDark.indexOf(t) !== -1), '内联提示词保留原文件关键色值、母题与 A/B 骨架')
for (const p of ['卡内代码块必须带语言类名', 'HTML 容器里不解析 Markdown', '用过的类必须定义']) { ok(sDark.split(p).length - 1 === 1, '结构协议只保留一处「' + p + '」') }
ok(sDark.indexOf('【VCP风格选择】\n默认采用【莱茵生命 RHINE LAB】主题；用户明确指定其他风格时从其指定。') !== -1 && sDark.indexOf('除非用户明确表示') === -1, 'VCP风格选择只保留默认主题与用户指定')
const sAes = builders.buildAestheticText(join(ROOT, 'EDITORIAL.md'), join(ROOT, 'BREATH.md'), join(ROOT, 'FRAMING.md'), join(ROOT, 'CONTENT.md'), join(ROOT, 'VCP-INTERACTIONS.md'), join(ROOT, 'styles', '_INDEX.md'), join(ROOT, 'styles'))
ok(sAes.indexOf('【额外风格】') === 0 && sAes.indexOf('【审美底线·公约】') === -1, '额外风格只给渐进式检索索引，不重复公约')
ok(sAes.indexOf('1. read ' + join(ROOT, 'styles', '_INDEX.md')) !== -1 && sAes.indexOf(pathMod.join(ROOT, 'styles', '<slug>.md')) !== -1 && sAes.indexOf('VCP-INTERACTIONS.md') !== -1, '额外风格索引指向风格、字体与五份细则（真实路径）')
ok(sAes.length < 600, '额外风格索引保持精短（' + sAes.length + ' 字符）')
ok(sAes.indexOf('rhine-lab.md') === -1 && sAes.indexOf('常驻提示词内联') !== -1, '额外风格索引未命中回退走内联默认莱茵而不读已删文件')

const tmpHome = mkdtempSync(join(ROOT, '.rhine-test-home-'))
const savedUserProfile = process.env.USERPROFILE
const savedHome = process.env.HOME
const disposers = []
try {
  mkdirSync(join(tmpHome, '.dsh'), { recursive: true })
  writeFileSync(join(tmpHome, '.dsh', 'dsh-raw-html-v2-state.json'), JSON.stringify({ render: true, aesthetic: false }), 'utf8')
  process.env.USERPROFILE = tmpHome
  process.env.HOME = tmpHome
  const idx = await import(pathToFileURL(join(ROOT, 'lib/index.js')).href + '?rhine-test=' + Date.now())
  ok(typeof idx.apply === 'function' && !('buildRhineDefaultText' in idx), '公开导出仍仅 apply/inject/name，测试经 apply 观察行为')
  let cfg = { fontsRoot: join(ROOT, 'assets/fonts'), fontRoots: [], cardTheme: 'light' }
  let capturedSchema = null
  let watcher = null
  let sectionSpec = null
  const systemPrompt = { section: (s) => { sectionSpec = s; return () => {} } }
  const routes = []
  const webServer = { register: (def) => { routes.push(def); return () => {} } }
  const settings = {
    register: (ns, schema) => {
      capturedSchema = schema
      return { get: () => cfg, watch: (cb) => { watcher = cb; return () => {} } }
    }
  }
  const ctx = {
    get: (name) => ({ systemPrompt, webServer, settings }[name]),
    effect: (fn) => { const cleanup = fn(); if (typeof cleanup === 'function') disposers.push(cleanup) },
    inject: () => {},
  }
  idx.apply(ctx)
  for (let i = 0; i < 100 && (!watcher || !sectionSpec || sectionSpec.text({}) === undefined || sectionSpec.text({}).indexOf('rhine-lab') === -1); i++) {
    await new Promise((r) => setTimeout(r, 20))
  }
  ok(!!capturedSchema, 'apply 经 settings.register 注册配置 schema')
  let schemaRejectsBad = false
  try { capturedSchema({ cardTheme: 'neon' }) } catch { schemaRejectsBad = true }
  ok(capturedSchema && capturedSchema({}).cardTheme === 'dark' && capturedSchema({ cardTheme: 'light' }).cardTheme === 'light' && schemaRejectsBad, 'cardTheme schema 在边界默认 dark、接受 light、拒绝非法值')
  ok(!!sectionSpec && sectionSpec.text({}).indexOf('当前默认模式为亮色') !== -1, 'apply 配置 cardTheme=light 时注入默认亮色提示词')
  cfg = { ...cfg, cardTheme: 'dark' }
  watcher()
  ok(sectionSpec.text({}).indexOf('当前默认模式为暗色') !== -1, 'scope.watch 回调后注入提示词切换为暗色默认')
  ok(sectionSpec.text({}).endsWith('\n\n> 你必须始终遵循《VCP视觉协议》'), '注入段最末追加《VCP视觉协议》结句')
  ok(sectionSpec.text({}).indexOf('【额外风格】') === -1, '默认不注入额外风格索引（aesthetic=false）')
  const vendorRoute = routes.find((r) => r.path === '/vendor-v2')
  let vendorHit = null
  await vendorRoute.handler({ url: '/vendor-v2/VCPColorEngine.js' }, { writeHead: (code, headers) => { vendorHit = { code, headers } }, end: () => {} })
  ok(vendorHit && vendorHit.code === 200 && String(vendorHit.headers['Cache-Control']).indexOf('no-store') !== -1, 'VCPColorEngine.js 走 no-store（防旧引擎 24h 缓存）')
} finally {
  for (const d of disposers) { try { d() } catch {} }
  if (savedUserProfile === undefined) delete process.env.USERPROFILE; else process.env.USERPROFILE = savedUserProfile
  if (savedHome === undefined) delete process.env.HOME; else process.env.HOME = savedHome
  rmSync(tmpHome, { recursive: true, force: true })
}

const React = require('react')
const vc = new Function('createElement', 'window', ['vcpFilterStyle', 'vcpAllowHref', 'vcpAllowSrc', 'vcpHpShim', 'vcpVcShim'].map((n) => extractFn(client, n)).join('\n') + '\nreturn vcpVcShim')(React.createElement, dom.window)
const hp = new Function(extractFn(client, 'vcpHpShim') + '\nreturn vcpHpShim')()
const sbWin = { VCPColorEngine, __vcpColor: VCPColorEngine }
const sb = { window: sbWin, DOMParser: dom.window.DOMParser, Node: dom.window.Node, document, localStorage: { getItem: () => null, setItem: () => {} }, performance: { now: () => Date.now() }, console, setTimeout, clearTimeout, queueMicrotask, vc, hp, f: { Fragment: React.Fragment, jsx: React.createElement } }
vm.runInNewContext(readFileSync(join(ROOT, 'assets/vendor/vcp-engine-v1.js'), 'utf8'), sb)
const stable = sbWin.__vcpStable
ok(stable && typeof stable.render === 'function', 'vcp-engine-v1 在 vm 中正常引导')
sbWin.__vcpColor = VCPColorEngine
{
  const tableRaw = '<div id="vcp-root" data-vcp-preset="rhine-lab"><table><thead><tr><th>参数</th><th>值</th></tr></thead><tbody><tr><td>a</td><td>1</td></tr></tbody></table></div>'
  const rendered = stable.render(tableRaw, false)
  const found = []
  const walkTree = (n) => {
    if (!n || typeof n !== 'object') return
    const tagName = (typeof n.type === 'string' ? n.type : '') || n.tag || ''
    if (tagName === 'table' || tagName === 'td' || tagName === 'th') found.push({ tagName, style: (n.props && n.props.style) || {} })
    const ch = n.children || (n.props && n.props.children)
    if (Array.isArray(ch)) ch.forEach(walkTree)
    else if (ch && typeof ch === 'object') walkTree(ch)
  }
  walkTree(rendered)
  const tEl = found.find((x) => x.tagName === 'table')
  const dEl = found.find((x) => x.tagName === 'td')
  ok(tEl && tEl.style.display === 'table' && dEl && dEl.style.overflowWrap === 'anywhere', '端到端 render：莱茵表格 display=table 且 td overflowWrap=anywhere')

  const skA = (sDark.match(/【骨架 A 开始】\r?\n([\s\S]*?)\r?\n【骨架 A 结束】/) || [])[1] || ''
  const skB = (sDark.match(/【骨架 B 开始】\r?\n([\s\S]*?)\r?\n【骨架 B 结束】/) || [])[1] || ''
  const styleCss = (skA.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || ''
  const selPart = styleCss.split('}').map((b) => b.split('{')[0]).join(' ')
  const clsSet = new Set([...selPart.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g)].map((m) => m[1]))
  const colored = []
  const walkColor = (n) => {
    if (!n || typeof n !== 'object') return
    const st = (n.props && n.props.style) || {}
    if (typeof st.color === 'string' && st.color.indexOf('--vcp-accent-blue') !== -1) colored.push(st.color)
    const ch = n.children || (n.props && n.props.children)
    if (Array.isArray(ch)) ch.forEach(walkColor)
    else if (ch && typeof ch === 'object') walkColor(ch)
  }
  walkColor(stable.render(skA, false))
  ok(clsSet.size <= 12 && colored.length >= 1 && skA.indexOf('color-mix(in srgb,var(--vcp-accent-violet)') !== -1 && !/#vcp-root \.num\{[^}]*color:/.test(styleCss) && !/\n\s*\n/.test(skA), 'A 骨架演示语义辅色与淡底芯片，.num 类不锁 color 以便行内改色生效且类选择器 ≤12、无空行（实测类数 ' + clsSet.size + '）')
  const bRootTag = (skB.match(/<div[^>]*>/) || [''])[0]
  const skALight = (sLight.match(/【骨架 A 开始】\r?\n([\s\S]*?)\r?\n【骨架 A 结束】/) || [])[1] || ''
  const skALightTag = (skALight.match(/<div[^>]*>/) || [''])[0]
  ok(skALightTag.indexOf('data-vcp-mode="light"') !== -1 && skALightTag.indexOf('var(--vcp-base,#F6F5F2)') !== -1 && skALight.indexOf('#FF9A3D') === -1, 'cardTheme=light 时内联 A 骨架直接给出亮色根属性与亮色兜底 hex（非暗骨架凑数）')
  ok(skB !== '' && bRootTag.indexOf('border:0;background:transparent') !== -1 && stable.render(skB, false) !== null && !/\n\s*\n/.test(skB) && skB.indexOf('```') === -1, 'B 轻刊头骨架内联在默认提示词中且透明无框、可渲染、无空行与代码围栏')
}

console.log('rhine-default: ' + pass + ' passed, ' + fail + ' failed')
process.exit(fail ? 1 : 0)
