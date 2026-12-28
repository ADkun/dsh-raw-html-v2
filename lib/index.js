//#region lib/index.js
/**
 * dsh-raw-html-v2 —— VCP 视觉通感协议规范插件（Host 端）。
 *
 * 设计目标：可分发、可安装到任意 DSH 环境（其他电脑/其他 agent）：
 * 安装本插件 + 打开浏览器「</>」开关 → 浏览器渲染 HTML + agent 按规范输出。
 *
 * 职责：
 * 1. 维护两个独立开关状态（默认关闭，**持久化到磁盘**，服务重启后恢复）：
 *    - render：消息 HTML 渲染（驱动浏览器 localStorage['dsh.rawHtmlV2']）；
 *    - aesthetic：美学协议注入（仅 render 开启时有效，关闭则强制关闭）。
 *    浏览器半侧（lib/client.js）在「</>」按钮的设置面板里切换，通过
 *    loopback RPC 上报，Host 侧据此组装系统提示词。
 * 2. 开关开启时，向 systemPrompt 注入 VCP 协议说明段：模型据此知道当前可
 *    渲染 HTML，回复可用 #vcp-root 视觉容器，并遵循设计原则/中文排版/字体
 *    搭配等规范；开关关闭时撤回并提示模型维持普通 Markdown（自动降级）。
 * 3. 知识层共享：协议文本动态附带本机插件 DESIGN.md 的路径，任何 agent
 *    需要更精细的规范细节时可主动读取该文件——同一份设计库全 agent 共享。
 * 4. 提供 /fonts-v2 字体服务：把「字体根目录」（**可配置**，settings 命名空间
 *    raw-html-v2.fontsRoot，默认 I:\字体）映射为 HTTP 资源，前端 #vcp-root
 *    容器可通过 @font-face 引用任意字体。
 *
 * 浏览器侧的渲染能力由官方 Slot API（conversation.chat.node 的 assistant-step
 * 替换渲染器，见 lib/client.js）提供——AI 正文输出裸 <div id="vcp-root"> HTML，
 * 渲染器在消息流式/终态时把它渲染成卡片；开关同时以 localStorage['dsh.rawHtmlV2']
 * 驱动（无需经 Host）。机制不依赖前端 bundle 补丁，rc 与 alpha 全版本线可用。
 */

import { spawn } from 'node:child_process'
import { promises as fs, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** 稳定 Cordis 插件名。 */
const name = 'dsh-raw-html-v2'
/** 依赖的宿主服务。 */
const inject = ['settings', 'systemPrompt', 'webServer']
/** 与浏览器半侧共享的 loopback RPC 通道。 */
const RPC_CHANNEL = '/dsh-raw-html-v2'
/** 字体服务路由前缀。 */
const FONTS_ROUTE = '/fonts-v2'
/** KaTeX 等前端资源服务路由前缀（随插件分发的 assets/vendor）。 */
const VENDOR_ROUTE = '/vendor-v2'

/** 插件目录（lib/ 的上级含 DESIGN.md）。 */
const PLUGIN_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** 设计库文档（知识层共享）。 */
const DESIGN_MD = path.join(PLUGIN_DIR, 'DESIGN.md')
/** 故事装帧手册（SVG 顶栏封面 · 轻提示，教方法不写死设计）。 */
const FRAMING_MD = path.join(PLUGIN_DIR, 'FRAMING.md')
/** 编辑美学规范（Lieflat 迁移：四色系/四件套/视觉词汇库/非图表迁移）。 */
const EDITORIAL_MD = path.join(PLUGIN_DIR, 'EDITORIAL.md')
/** 灵魂手册（呼吸法：先感受材质/光/心绪，再动手——规则是底噪，不是旋律）。 */
const BREATH_MD = path.join(PLUGIN_DIR, 'BREATH.md')
/** 内容呈现规范（按需 read）。 */
const CONTENT_MD = path.join(PLUGIN_DIR, 'CONTENT.md')
/** VCP 交互元素手册（按需 read）。 */
const VCP_INTERACTIONS_MD = path.join(PLUGIN_DIR, 'VCP-INTERACTIONS.md')
/** 美学风格知识库目录（按风格/主义分文档存放；agent 检索命中文档后按文档语法输出，可持续扩充）。 */
const STYLES_DIR = path.join(PLUGIN_DIR, 'styles')
/** 风格索引（一行一个风格：slug — 中文名 · 场景 · 标签；检索第一步 read 它）。 */
const STYLES_INDEX = path.join(STYLES_DIR, '_INDEX.md')
/** 开关状态持久化文件（~/.dsh 下，与 DSH 其他用户数据同域）。 */
const STATE_FILE = path.join(os.homedir(), '.dsh', 'dsh-raw-html-v2-state.json')
/** 插件内置精选字体目录（随插件分发，任何电脑装上即有；由 tools/subset_fonts.py 生成）。 */
const BUILTIN_FONTS = path.join(PLUGIN_DIR, 'assets', 'fonts')
/** 插件内置前端资源目录（KaTeX 三件套 + 字体，随插件分发；自 VCPChat vendor 抽取）。 */
const BUILTIN_VENDOR = path.join(PLUGIN_DIR, 'assets', 'vendor')

/** 插件配置命名空间（可在 设置→插件 中修改）。 */
const NS = 'raw-html-v2'
/** fontsRoot 默认值（配置 schema 不可用时的降级值，亦作为 schema 默认值）。 */
const DEFAULT_FONTS_ROOT = 'I:\\字体'

/** 尝试加载配置 schema（零静态依赖）。
 *  schemastery 缺失时返回 null → 跳过配置注册、fontsRoot 恒用默认值，
 *  插件其余功能不受影响。根治「启动扫描报模块找不到」类故障：
 *  静态 import 链只剩 node: 内置模块，任何依赖残缺的分发形态都能正常加载。 */
async function tryLoadConfigSchema() {
  try {
    const mod = await import('@deepseek-ai/schemastery')
    const z = mod && mod.default ? mod.default : mod
    return z.object({
      fontsRoot: z.string().default(DEFAULT_FONTS_ROOT),
      fontRoots: z
        .array(z.string())
        .default([])
        .description('外置字体库路径列表：粘贴文件夹绝对路径（如 G:\\AI\\H3MINI\\美学包），把字体文件放进去后刷新即用。可视化风格库/色板/字体绿勾查看器：聊天输入框旁「</>」按钮 → 美学系统 ▸'),
      cardTheme: z
        .union(['dark', 'light'])
        .default('dark')
        .description('默认卡片主题：dark 暗色（默认）或 light 亮色；用户在对话中指定亮/暗色时优先按用户当次指定'),
    })
  } catch {
    return null
  }
}

/** 字体文件扩展名 → Content-Type。 */
const FONT_MIME = {
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttc': 'font/collection',
}

/** 前端资源扩展名 → Content-Type（KaTeX 静态资源服务用）。 */
const VENDOR_MIME = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
}

/** 引擎 JS 一律 no-store（改完刷新即生效）：v1 渲染引擎 + VCP 色彩引擎。 */
const VENDOR_NO_STORE = new Set(['vcp-engine-v1.js', 'VCPColorEngine.js'])

/** RPC 结果信封（与宿主约定一致）。 */
function okResult(value) {
  return { ok: true, value }
}

function failResult(code, message) {
  return { ok: false, error: { code, message } }
}

/** 在系统文件管理器中定位并选中一个文件（跨平台：Windows/macOS/Linux）。 */
function openInFileManager(filePath) {
  const dir = path.dirname(filePath)
  const plat = process.platform
  const cmd = plat === 'win32' ? 'explorer' : plat === 'darwin' ? 'open' : 'xdg-open'
  const args = plat === 'win32'
    ? ['/select,', filePath]
    : plat === 'darwin'
      ? ['-R', filePath]
      : [dir]
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' })
    const timer = setTimeout(() => { try { child.kill() } catch {}; resolve() }, 3000)
    child.on('error', (err) => { clearTimeout(timer); reject(err) })
    child.on('exit', () => { clearTimeout(timer); resolve() })
  })
}

function buildRhineDefaultText(cardTheme = 'dark') {
  const light = cardTheme === 'light'
  return `【默认卡片风格 · 莱茵生命 RHINE LAB】（用户未指定其他风格时的默认视觉风格；用户明确指定风格、主题氛围或锁定风格时从其指定）
- 明暗与根底：当前默认模式为${light ? '亮色，根容器写 <div id="vcp-root" data-vcp-preset="rhine-lab" data-vcp-mode="light" style="background:var(--vcp-base,#F6F5F2);color:var(--vcp-text-primary,#0A0908)">' : '暗色，根容器写 <div id="vcp-root" data-vcp-preset="rhine-lab" style="background:var(--vcp-base,#1F1F1E);color:var(--vcp-text-primary,#DFDDD8)">（不写 mode）'}；用户当次要求切换明暗时用对应 data-vcp-mode（亮色加 mode="light"，暗色不写 mode），行内背景必须写 var(--vcp-base,兜底色)，严禁行内写死 hex 背景（行内样式优先级高于引擎变量）。
- 色彩变量与双极线：--vcp-base / --vcp-surface / --vcp-surface-alt / --vcp-code-bg / --vcp-line（内线发丝，暗 #353432 / 亮 #E1DFDA）/ --vcp-border（外框与中粗线，暗 #4A4946 / 亮 #C9C7C2）/ --vcp-chip（行内 code 底）与墨色三级 --vcp-text-primary / --vcp-text-secondary / --vcp-text-muted；子元素用 var(--vcp-*,兜底hex)。
- 主色统领与积极语义辅色：鼓励大胆用色建立仪器面板层次。橙 var(--vcp-accent-primary) 给核心结论、关键行动与主提示带；蓝 var(--vcp-accent-blue) 给数据指标与重点读数；紫 var(--vcp-accent-violet) 给分类标签、模块归属与分组标题；琥珀 var(--vcp-accent-amber) 给参数阈值、注意提示与待确认项；绿 var(--vcp-accent-lime) 与红 var(--vcp-accent-coral) 给真实通过/失败、正常/异常与正负向趋势。内容有多个维度时积极同时用上 3~6 种角色色，只要同一颜色在全卡含义一致。
  积极用色手法：KPI 与关键读数主动染角色色（大号 tabular-nums）；标签与状态徽标用「15%~20% 淡色底 + 同色文字」芯片（background:var(--vcp-chip);background:color-mix(in srgb,var(--vcp-accent-violet) 18%,transparent);color:var(--vcp-accent-violet)）；模块卡片或表格行可用 3px 彩色顶条/左边条分组；表格的状态列、参数列、关键数值列主动上色；提示带可按橙/蓝/琥珀区分结论、信息与警告；进度条、对比条、图例主动用多色。允许一块重点区域使用 10%~12% 角色色淡底面板（color-mix 混入 var(--vcp-surface)，面板内长句正文仍用墨色）。
  可读性与防乱纪律：长句正文保持墨色三级，句中可点亮 2~4 个关键词或数值；同类角色复用同色，不为凑色给无意义装饰染色。彩色文字直接用上述六个强调变量即可满足对比度 ≥4.5:1；浅亮实色填充只用 var(--vcp-orange-fill) / var(--vcp-lime-fill) 且字色 #0A0908，不用彩色字压高饱和大色块。注意引擎给 <style> 的 color 加 !important，给读数改色用不设 color 的类、内层 <span style="color:..."> 或专属颜色类。
- A 标准卡（默认）：直角 border-radius:0，根外框 border:1px solid var(--vcp-border)、内部隔线 1px solid var(--vcp-line)；可选四角定位标（4 个真实 <i> 绝对定位，9px 边长、2px 边色 var(--vcp-border-strong)，禁 content:）与可选微弱网格眉带。
- B 轻刊头卡（短问答、两三句话或纯文字说明时用）：根仍 data-vcp-preset="rhine-lab"，但必须显式写 border:0;background:transparent（否则引擎基座会补默认外框与底色），顶部用「48px 宽 3px 橙条 + 1px var(--vcp-line) 细线」刊头接标题正文，不加档案框。
- 诚实元信息：档案眉条可选，不编造档案编号（不要写虚构的 FILE NO. RL-XXXX）；状态词只写真实状态（真在跑才写 RUNNING，已完成写真实的 PASS 或 通过 结果，不要写假 RUNNING）。
- 行内 code 与表格：行内 code 芯片（<code> 配等宽、font-size:.88em;padding:1px 5px;background:var(--vcp-chip)）；表格外层套 <div style="overflow-x:auto">，table 写 display:table;width:100%;border-collapse:collapse;border-top:2px solid var(--vcp-text-primary);border-bottom:1px solid var(--vcp-line)（无竖线）。
  th 写 padding:7px 10px;font-weight:400;color:var(--vcp-text-muted);border-bottom:1px solid var(--vcp-line)，td 写 padding:8px 10px;border-bottom:1px solid var(--vcp-line)，数值列右对齐 tabular-nums。
- 提示带/链接/按钮：提示带 border-left:2px solid var(--vcp-accent-primary);background:var(--vcp-surface-alt);padding:9px 12px；链接 color:var(--vcp-accent-blue);text-decoration:underline;text-underline-offset:3px；主按钮 background:var(--vcp-orange-fill);color:#0A0908 或次按钮透明底 1px solid var(--vcp-border)，卡内配 :hover 与 :focus-visible{outline:2px solid var(--vcp-accent-primary);outline-offset:2px}。
- 可选借件（非必用）：一枚小型反白墨标（background:var(--vcp-text-primary);color:var(--vcp-base);padding:2px 7px;font-size:10px;font-weight:700，禁整栏白块）、阈值标尺 SVG（带 <pattern> 斜纹安全区，id 加独有前缀）或规格行点引导线（flex:1;border-bottom:1px dotted var(--vcp-border-strong)）。
- 代码块：普通 <pre><code class="language-...">（如 language-js）不手包 span，pre 底色给 var(--vcp-code-bg) 或明暗兜底 hex，渲染层自动下发莱茵代码色；推荐外套 1px solid var(--vcp-line) 边框并加顶部文件名眉条（background:var(--vcp-surface-alt)）。
- 完整色板、骨架示例与细节准则见 ${path.join(STYLES_DIR, 'rhine-lab.md')}。`
}

/** 渲染层协议：render 开启时必注入（与美学解耦）。
 *  语义：让 AI 主动做视觉通感表达，并给出「怎么画才不崩、才安全、才流式稳定」的结构铁律。
 *  自检后置（琉璃五步修剪术）：动笔时只问三问，落盘后一次性勾选，不自审税占据思路主干。 */
function buildStructuralText(cardTheme = 'dark') {
  return `## VCP 视觉协议
请**主动**运用 HTML5/CSS3/SVG/Canvas 作为画笔，根据当前对话的情绪、主题与语境，动态构建最契合的视觉界面；不要等用户点名要求，在合适的时机主动用视觉承载内容。

【面向用户的回复】
- 回复时将所有文字整理成一张精致美观的莱茵生命主题VCP卡片。
- 如要插入本地图片用src="/api/file?path=<URL编码的绝对路径>"

【如何用VCP】
- 汇总/列表/对比/排名/进度等 → 卡片、表格、色块层级、SVG 图表
- 文学/故事/情感/散文等 → 纸质纹理、衬线体、SVG 装帧封面
- 数理/推导/量化/公式等 → KaTeX 公式、SVG 图表、Mermaid 流程图
- 理性分析/代码/终端等 → 极简终端风、等宽、深底
- 警告/错误/系统状态等 → 高对比警示色
- 内容有结构、有情绪、有数据、有美感诉求的，就主动给它一个视觉容器；短答案（一句两句或纯文字说明）用莱茵轻刊头卡（border:0，不加档案框），结构化内容用标准莱茵卡。
以上仅为参考，你可以自由扩展发挥。

【VCP风格选择】
默认采用【莱茵生命 RHINE LAB】主题；用户明确指定其他风格时从其指定。

【VCP输出规范】
- 一切视觉内容（卡片/图表/装帧/界面）必须**直接输出裸 HTML 到回复正文**，由 GUI 自动渲染——这是 VCP 的唯一交付方式；**严禁用 \`\`\`html 代码围栏包裹、严禁缩进成代码块、严禁加语言标记**（渲染器只识别正文里的裸 HTML，包了围栏会显示为源码）。
- 字体声明铁律：{字体}
- 根容器必须是 <div id="vcp-root">（id 而非 class——渲染层只认 id 做消息级样式作用域化 #vcp-msg-N；class="vcp-root" 不锁定样式，离开页面重挂载会整卡掉格式）。
- 开标签只放短关键值：背景色/字色/字体族/字号（font-family 必须内联，否则渲染层兜底成系统字体）；长样式（多层渐变、圆角、内边距、行高、字距、布局）全部进 <style> 的 #vcp-root 规则——开标签过长会致流式空白或显示源码。
- 样式选择器一律以 #vcp-root 前缀书写（渲染层自动替换为 #vcp-msg-N，样式锁定本消息、隔离后卡污染、特异性 (1,1,0) 压过皮肤覆盖）；禁止只用自定义根类名（如 .rain-card）当唯一样式锚。
- vcp-root 内无空行（\\n\\n）；<style> 内无空行。
- 无 backdrop-filter；交互只用 onclick="input('...')"；不写 <script>/外链脚本。
- 禁 flex-wrap:wrap 与 margin:0 auto（流式防抖）；SVG 必带 width/height+viewBox；SVG transform 动画配 transform-box:fill-box。
- 入场动画只用 opacity 淡入，禁用 transform 位移与 animation-delay 错峰；流式卡片尽量不带动画，让内容「安静地长出来」。
- CSS 总量 ≤ 约 200 行、类选择器 ≤ 12 个；用过的类必须定义；能用简写不拆长串。
- HTML 语境中的表情/图片用 <img src="...">，不用 Markdown ![]() 语法（HTML 容器里不解析 Markdown）。
- 根容器与设宽容器 box-sizing:border-box；<style> 写在根容器开标签后、内容之前；深色容器内无白块亮块抢戏。
- 卡内代码块必须带语言类名（<pre><code class="language-cpp">）；底色内联或写进 <style> 都行（渲染层按真实渲染色上色），漏标则保持单色。

【VCP能力速览】
- 数学（$$...$$）、图表（language-mermaid）、交互（details/选项卡/轮播/onclick）、图片（<img>）、SVG（仅作 vcp-root 子元素）均可用。
- 代码展示用 <pre><code>...</code></pre> 结构，代码块背景与字色成对设置；代码内的尖括号必须转义——< 写 &lt;、> 写 &gt;（代码里写裸 <div> 会被当标签解析致布局错乱，必须转义）。

${buildRhineDefaultText(cardTheme)}`
}

/** 额外风格层：aesthetic 开启时附加的渐进式检索索引；规则都在文档里。 */
function buildAestheticText(editorialPath, breathPath, framingPath, contentPath, interactionsPath, stylesIndex, stylesDir) {
  return `【额外风格】
有美感诉求的内容默认配视觉容器；拿不准就做，不写论证。
1. read ${stylesIndex} → 按场景/标签命中 1 个 → read ${path.join(stylesDir, '<slug>.md')}
2. 未指定 / 未命中 → read ${path.join(STYLES_DIR, 'rhine-lab.md')}
3. 选字体 → read ${path.join(STYLES_DIR, '_FONTS.md')}
4. 细则按需：${editorialPath} 编辑美学 · ${breathPath} 灵魂手册 · ${framingPath} 故事装帧 · ${contentPath} 内容呈现 · ${interactionsPath} 交互`
}



/** 开关关闭时注入的降级说明。 */
/** 递归列出目录下的字体文件（相对路径）。用于字体检测与清单。 */
async function walkFonts(root, prefix = '') {
  const out = []
  let entries
  try {
    entries = await fs.readdir(root, { withFileTypes: true })
  } catch {
    return out
  }
  for (const ent of entries) {
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name
    const full = path.join(root, ent.name)
    if (ent.isDirectory()) out.push(...(await walkFonts(full, rel)))
    else if (FONT_MIME[path.extname(ent.name).toLowerCase()]) out.push(rel)
  }
  return out
}

/** 扫描全部字体根（外置 → 额外挂载 → 内置），返回带来源标记的字体清单。 */
async function scanFonts(extraRoots, fontsRoot) {
  const roots = [
    { label: 'external', root: fontsRoot },
    ...extraRoots.map((r) => ({ label: 'extra', root: r })),
    { label: 'builtin', root: BUILTIN_FONTS },
  ]
  const out = []
  for (const { label, root } of roots) {
    const rels = await walkFonts(root)
    for (const rel of rels) out.push({ rel, root: label, name: path.basename(rel) })
  }
  return out
}

/** 解析字体分类字符串（如「标题：A / B；副标题：C」）成结构化数组。 */
function parseFontCats(fontsStr) {
  const out = { title: [], subtitle: [], body: [], deco: [] }
  const keyMap = { '标题': 'title', '副标题': 'subtitle', '正文': 'body', '装饰': 'deco' }
  const sections = String(fontsStr || '').split(/[；;]/)
  for (const sec of sections) {
    const m = sec.match(/^\s*(标题|副标题|正文|装饰)\s*[：:]\s*(.+)$/)
    if (!m) continue
    const key = keyMap[m[1]]
    if (!key) continue
    out[key] = m[2].split(/[/、]/).map((x) => x.trim()).filter(Boolean).slice(0, 6)
  }
  return out
}

/** 解析一个风格文档的元信息（标题/场景/标签/色板/字体 + 抽取色值 + 结构化字体分类）。 */
function parseStyleMeta(file, raw) {
  const slug = file.replace(/\.md$/, '')
  const title = (raw.match(/^#\s+(.+)$/m) || [])[1] || slug
  const name = (title.match(/^(.+?)\s*[（(]/) || [])[1] || title
  const scene = (raw.match(/适用场景[：:]\s*(.+)/) || [])[1] || ''
  const tags = (raw.match(/标签[：:]\s*(.+)/) || [])[1] || ''
  const palette = (raw.match(/色板[^）]*[)）]\s*(.+)/) || [])[1] || ''
  const colors = (raw.match(/#[0-9a-fA-F]{3,8}\b/g) || []).slice(0, 8)
  const fonts = (raw.match(/字体[：:]\s*(.+)/) || [])[1] || ''
  // 解析「核心思路 / 判断准则」：## 这是什么 到 下一个 ## 之间的正文
  let desc = ''
  const whatM = raw.match(/##\s*这是什么[^\n]*\n+([\s\S]*?)(?=\n##\s|$)/)
  if (whatM) desc = whatM[1].trim()
  if (!desc) {
    const jM = raw.match(/##\s*判断准则[^\n]*\n+([\s\S]*?)(?=\n##\s|$)/)
    if (jM) desc = jM[1].trim()
  }
  // 提取全部 section（## 二级标题 → 正文），供详情弹层完整展示
  const sections = []
  const secRe = /##\s*([^\n]+)\n+([\s\S]*?)(?=\n##\s|$)/g
  let sm
  while ((sm = secRe.exec(raw))) {
    const title = sm[1].trim().replace(/[（(].*?[)）]/g, '').trim()
    const body = sm[2].trim()
    if (title && body) sections.push({ title, body })
  }
  return { slug, name, scene, tags, palette, colors, fonts, fontCats: parseFontCats(fonts), desc, sections }
}

/** 扫描 styles/ 全部风格文档（跳过 _ 开头索引/工具文件）。 */
async function scanStyles() {
  let files
  try {
    files = await fs.readdir(STYLES_DIR)
  } catch {
    return []
  }
  const out = []
  for (const f of files) {
    if (!f.endsWith('.md') || f.startsWith('_')) continue
    try {
      const raw = await fs.readFile(path.join(STYLES_DIR, f), 'utf8')
      out.push(parseStyleMeta(f, raw))
    } catch {
      // 单个文档解析失败不阻断整体。
    }
  }
  return out.sort((a, b) => a.slug.localeCompare(b.slug))
}

/** 解析 DESIGN.md 字体表（§0.0/0.1），构建 别名→（/fonts-v2 之后的）相对路径 映射。 */
function parseFontAliasMap(designRaw) {
  const map = {}
  // 路径后缀大小写不敏感（外置多为大写 .TTF）；别名/路径允许中文与连字符。
  const re = /^\|\s*[^|]*\s*\|\s*`?(Lanxi-[^`|]+)`?\s*\|\s*`?([^|`]+?\.(?:ttf|otf|woff2?))`?\s*\|/gim
  let m
  while ((m = re.exec(designRaw))) map[m[1]] = m[2].trim()
  // 特殊行兜底：鱼尾行书繁 路径后带说明文字（`…ttf`（说明））——标准正则失配，单独补。
  if (!map['Lanxi-鱼尾行书繁']) {
    const line = designRaw.split('\n').find((l) => l.includes('Lanxi-鱼尾行书繁'))
    if (line) {
      const mm = /`?([^|`]+?\.(?:ttf|otf|woff2?))`?\s*（/.exec(line)
      if (mm) map['Lanxi-鱼尾行书繁'] = mm[1].trim()
    }
  }
  return map
}

/** 从前端提交的 fonts 分类对象 + 兼容旧 font 字段，生成「标题：A / B；正文：C」字体行。 */
function fontLineFromFonts(pfonts, safeFont) {
  const catNames = { title: '标题', subtitle: '副标题', body: '正文', deco: '装饰' }
  const fontCats = Object.keys(catNames).map((key) => {
    const list = Array.isArray(pfonts && pfonts[key])
      ? pfonts[key].filter((x) => typeof x === 'string' && x && !x.includes('/') && !x.includes('\\'))
      : []
    return list.length ? catNames[key] + '：' + list.join(' / ') : ''
  }).filter(Boolean)
  return fontCats.length ? fontCats.join('；') : (safeFont || '正文系统无衬线')
}

/** 生成风格文档 md（create/update 共用）。desc 留空时规则兜底。 */
function buildStyleMd(o) {
  const name = o.name
  const slug = o.slug
  const scene = o.scene || ''
  const tags = o.tags || ''
  const desc = String(o.desc || '').trim() || [
    name ? '本风格的核心命题：' + name + '——用统一的视觉语言把内容装进一种「' + (scene || '独特') + '」的气质里。' : '',
    scene ? '适用场景：' + scene + '；元素布置围绕这一场景的阅读习惯展开。' : '',
    tags ? '关键词锚点：' + tags + '——色板、材质、字体的选择都向这些关键词靠拢。' : '',
    '判断准则：删掉装饰内容仍成立（装饰服务内容）；全卡一个视觉焦点；强调色稀缺即重量；底色/字体气质与主题匹配。',
  ].filter(Boolean).join('\n')
  const colorStr = o.colorStr
  const fontLine = o.fontLine
  const date = new Date().toISOString().slice(0, 10)
  return [
    '# ' + name + '（' + slug + '）',
    '',
    '> 继承【审美底线·公约】（见 styles/_BASELINE.md），以下只写差异化准则。',
    '> 元信息：',
    '> - 主义/流派：用户自定义',
    scene ? '> - 适用场景：' + scene : '> - 适用场景：（待补充）',
    tags ? '> - 标签：' + tags : '> - 标签：自定义',
    '> - 色板（示例基调，随语境调）：' + colorStr,
    '> - 字体：' + fontLine,
    '> - 可混配：（待补充）',
    '',
    '## 这是什么（不是模板，是思路）',
    '',
    desc,
    '',
    '## 判断准则（可迁移的决策逻辑）',
    '',
    '1. （待提炼：第一张被点赞成品后回填）',
    '',
    '## 示例素材（落地样例 · 可替换）',
    '',
    '- 色板：' + colorStr,
    '- 骨架：（待回填）',
    '- 字体：' + fontLine,
    '',
    '## 点睛技法',
    '',
    '1. （待回填：从被点赞成品提炼）',
    '',
    '## 参考',
    '',
    '- 用户自定义风格 · ' + date,
    '',
  ].join('\n')
}

/** 检查字体相对路径在任意字体根下是否存在（=已安装）。
 *  坑（2026-08-27 · puppeteer 实测「已装 0/39」）：本文件 `import { promises as fs }`
 *  只有 promise API——`fs.statSync` 是 undefined，调用即 TypeError 被 catch 吞掉 → 永远
 *  判定「文件不存在」→ 所有字体显示未装 → ensureGlobalFonts 注入 0 条 → Lanxi-* 全黑体。
 *  与 create-style 当年 `fs.existsSync is not a function` 同款坑。修复：从 node:fs 同步
 *  导入 statSync 专用，不依赖 promises 命名空间。 */
function fontExists(rel, extraFonts, fontsRoot) {
  const roots = [...extraFonts, fontsRoot, BUILTIN_FONTS]
  for (const root of roots) {
    try {
      const base = path.resolve(root)
      const file = path.resolve(path.join(base, rel))
      if (file.startsWith(base) && statSync(file).isFile()) return true
    } catch {
      // 根不存在/路径越界/文件缺失 → 尝试下一个根。
    }
  }
  return false
}

// ---- styleRepo / promptBuilder 深 module（2026-12-12 深化·候选6）：把 index.js 散落的
//      style/font 域纯函数与 prompt 组装收成两个语义 interface，handleInner 退化为薄路由。----
const styleRepo = {
  parseFontCats, parseStyleMeta, scanStyles, parseFontAliasMap,
  fontLineFromFonts, buildStyleMd, fontExists, scanFonts, walkFonts,
}
const promptBuilder = { structural: buildStructuralText, aesthetic: buildAestheticText }


/** 解析 LLM 输出的 JSON（容忍 ```json 围栏、前后噪声、缺失字段）。 */
/** 解析 LLM 输出的 JSON：遍历所有 { 起点，逐个试平衡块，取第一个「能解析且含风格关键字段」的。
 *  容忍 ```json 围栏、前后噪声、思考残留（伪 JSON 不含 name/colors/fonts 会被跳过）。 */
function parseAiJson(text) {
  const t = String(text || '').replace(/```(?:json)?/gi, '').trim()
  // 枚举每个 { 作为候选起点
  for (let s = 0; s < t.length; s++) {
    if (t[s] !== '{') continue
    let depth = 0
    for (let i = s; i < t.length; i++) {
      if (t[i] === '{') depth++
      else if (t[i] === '}') {
        depth--
        if (depth === 0) {
          const slice = t.slice(s, i + 1)
          try {
            const obj = JSON.parse(slice)
            // 风格 JSON 必须含至少一个关键字段
            if (obj && typeof obj === 'object' && (obj.name || obj.colors || obj.fonts || obj.desc || obj.scene || obj.tags)) {
              return obj
            }
          } catch {
            // 这个平衡块解析失败，试下一个
          }
          break // 该起点失败，试下一个 {
        }
      }
    }
  }
  return null
}

/** 从 LLM 流式输出收集完整文本。 */
/** 从 LLM 流式输出收集完整文本。
 *  StreamChunk 是带类型的判别联合（@deepseek-ai/dsh-llm）：
 *  - { type:'text-delta', text }   → 正文增量（唯一要收集的正文）
 *  - { type:'reasoning-delta', text } → 模型思考（跳过，不混入正文）
 *  - { type:'block-end', block }   → 完整内容块（兜底：块是 text 时取其 text）
 *  - { type:'finish', reason }     → 停止原因（stop/max-tokens/error）——诊断关键
 *  关键：一直收集到 finish 才停；思考一概不管；记录 finish reason 与块类型便于诊断。 */
async function collectStream(iterable) {
  let out = ''
  let stats = {}
  let finishReason = null
  let blockTypes = {}
  for await (const chunk of iterable) {
    if (!chunk || typeof chunk !== 'object') continue
    const t = chunk.type || 'raw-text'
    stats[t] = (stats[t] || 0) + 1
    if (t === 'finish') {
      finishReason = (chunk.reason && (chunk.reason.kind || chunk.reason)) || 'unknown'
      break
    }
    if (t === 'text-delta' && typeof chunk.text === 'string') {
      out += chunk.text
    } else if (t === 'block-end' && chunk.block) {
      const b = chunk.block
      blockTypes[b.type || 'unknown'] = (blockTypes[b.type || 'unknown'] || 0) + 1
      // 收集 text 块正文；若 block 本身就是完整文本也尝试（部分 adapter 把结果放 block）
      if (typeof b.text === 'string') out += b.text
    } else if (t === 'raw-text' && typeof chunk.text === 'string') {
      out += chunk.text
    }
    // reasoning-delta / usage / tool-call-delta 忽略
  }
  return { text: out, stats, finishReason, blockTypes }
}

const DISABLED_TEXT = `（VCP 视觉通感渲染开关当前关闭：消息中的 HTML 将显示为源码。回复请使用普通 Markdown，不要输出 <div> 等 HTML 容器。）`

function apply(ctx) {
  const systemPrompt = ctx.get('systemPrompt')
  const webServer = ctx.get('webServer')
  const settings = ctx.get('settings')
  // DSH 已连接的大模型服务（@deepseek-ai/dsh-llm 在 Context 声明 llm）——
  // 插件直接复用 DSH 后台/凭据调用模型，无需任何 key；不可用时 ai-generate 降级规则引擎。
  const llm = ctx.get('llm')
  if (systemPrompt === undefined || webServer === undefined || settings === undefined) return

  /** 插件配置 scope（fontsRoot 可配置；schema 加载失败时降级为默认值、不注册）。 */
  let fontsRoot = DEFAULT_FONTS_ROOT
  /** 额外字体根（面板/配置挂载的文件夹，/fonts-v2 一并服务）。 */
  let extraFonts = []
  /** 用户锁定的风格 slug（美学系统面板选择，注入协议优先提示）。 */
  let preferredStyle = ''
  let cardTheme = 'dark'
  /** 配置 scope 引用（STATE 加载后并入配置里已有的字体根，防重启丢失）。 */
  let settingsScope = null
  void (async () => {
    const schema = await tryLoadConfigSchema()
    if (schema === null) return
    try {
      const scope = settings.register(NS, schema)
      settingsScope = scope
      fontsRoot = scope.get().fontsRoot
      extraFonts = (scope.get().fontRoots || []).slice()
      cardTheme = scope.get().cardTheme
      scope.watch(() => {
        fontsRoot = scope.get().fontsRoot
        extraFonts = (scope.get().fontRoots || []).slice()
        cardTheme = scope.get().cardTheme
      })
    } catch {
      // 配置注册失败不阻断运行（fontsRoot 保持默认值）。
    }
  })()

  /** 当前开关状态：render（渲染）、aesthetic（额外风格），默认关闭；subagentInject（子代理注入）默认开启，持久化恢复。 */
  let render = false
  let aesthetic = false
  let subagentInject = true // 子代理注入开关：默认开启（保持旧行为）；关闭后子代理（origin==='subagent'）的系统提示词不带 VCP 段
  void (async () => {
    try {
      const raw = await fs.readFile(STATE_FILE, 'utf8')
      const st = JSON.parse(raw)
      if (typeof st.render === 'boolean') {
        render = st.render
        aesthetic = st.aesthetic === true
      } else if (st.enabled === true) {
        // 旧版单开关迁移：曾开启即视为「渲染 + 美学」都开（仅一次）
        render = true
        aesthetic = true
      }
      if (typeof st.subagentInject === 'boolean') subagentInject = st.subagentInject
      if (Array.isArray(st.fontRoots)) extraFonts = st.fontRoots
      // 竞态修复：面板挂载的字体根优先持久化在 state 文件；若 state 为空但配置里有
      // fontRoots（老版本写进配置的），也并入——保证重启后挂载不丢。
      if (settingsScope) {
        const cfg = settingsScope.get()
        for (const r of (cfg.fontRoots || [])) if (!extraFonts.includes(r)) extraFonts.push(r)
      }
      if (typeof st.style === 'string') preferredStyle = st.style
    } catch {
      // 无状态文件或损坏：保持默认关闭。
    }
  })()

  /** 持久化当前全部状态（开关 + 额外字体根）到磁盘。 */
  async function persistState() {
    try {
      await fs.mkdir(path.dirname(STATE_FILE), { recursive: true })
      await fs.writeFile(STATE_FILE, JSON.stringify({ render, aesthetic, subagentInject, fontRoots: extraFonts, style: preferredStyle }), 'utf8')
    } catch {
      // 写盘失败不阻断运行（内存状态仍有效）。
    }
  }

  /** 更新开关状态并落盘（渲染关闭时美学强制关闭；subagentInject 独立于渲染状态）。 */
  async function setState(r, aes, sub) {
    render = Boolean(r)
    aesthetic = render && Boolean(aes)
    if (typeof sub === 'boolean') subagentInject = sub
    await persistState()
  }

  /** 挂载一个额外字体根目录（幂等；路径 resolved 后去重）。 */
  async function addFontsRoot(p) {
    const resolved = path.resolve(String(p || '').trim())
    if (resolved && !extraFonts.includes(resolved)) extraFonts.push(resolved)
    await persistState()
    return extraFonts.slice()
  }

  /** 移除一个额外字体根目录。 */
  async function removeFontsRoot(p) {
    extraFonts = extraFonts.filter((r) => r !== p)
    await persistState()
    return extraFonts.slice()
  }

  ctx.effect(() => {
    const disposers = []
    disposers.push(
      systemPrompt.section({
        name: 'raw-html-v2:vcp',
        order: 200,
        text: (context) => {
          // 子代理注入开关关闭时：子代理（origin === 'subagent'）不注入 VCP 段（返回空串 → 组装时被丢弃）
          if (!subagentInject) {
            const agent = context && context.agent
            const header = agent && agent.session && agent.session.header
            if (header && header.origin === 'subagent') return ''
          }
          if (!render) return DISABLED_TEXT
          let text = promptBuilder.structural(cardTheme)
          if (aesthetic) {
            text += '\n\n' + promptBuilder.aesthetic(EDITORIAL_MD, BREATH_MD, FRAMING_MD, CONTENT_MD, VCP_INTERACTIONS_MD, STYLES_INDEX, STYLES_DIR)
            if (preferredStyle) text += `\n\n【风格锁定】用户已锁定风格：${preferredStyle}——锁定即持续：本会话所有视觉输出一律以该风格为主，无论主题是文学、数据、工程审查还是其他，都 read styles/${preferredStyle}.md 并按它的色板/骨架/字体/技法组织每一张视觉卡；不得因「主题不匹配」「任务偏理性」等观感自行回退或更换风格，也不得降级成通用排版。仅当用户明确要求改用其他风格时才解锁更换。`
          }
          return text + '\n\n> 你必须始终遵循《VCP视觉协议》'
        },
      }),
    )

    // --- 字体服务：/fonts-v2/<相对路径> → 字体根目录下的字体文件 -----------------
    disposers.push(
      webServer.register({
        kind: 'prefix',
        path: FONTS_ROUTE,
        handler: async (req, res) => {
          const rawUrl = (req.url ?? '').split('?')[0]
          const prefix = `${FONTS_ROUTE}/`
          if (!rawUrl.startsWith(prefix)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('not found')
            return
          }
          let rel
          try {
            rel = decodeURIComponent(rawUrl.slice(prefix.length))
          } catch {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('bad request')
            return
          }
          if (rel.length === 0 || rel.includes('..')) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('forbidden')
            return
          }
          // 双根解析：先外置大库（可配置），再内置精选（随插件分发）。
          const roots = [...extraFonts, fontsRoot, BUILTIN_FONTS]
          for (const root of roots) {
            const resolvedRoot = path.resolve(root)
            const file = path.resolve(path.join(resolvedRoot, rel))
            if (!file.startsWith(resolvedRoot)) {
              res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
              res.end('forbidden')
              return
            }
            const ext = path.extname(file).toLowerCase()
            if (FONT_MIME[ext] === undefined) break
            try {
              const data = await fs.readFile(file)
              res.writeHead(200, {
                'Content-Type': FONT_MIME[ext],
                'Content-Length': data.byteLength,
                'Cache-Control': 'public, max-age=86400',
              })
              res.end(data)
              return
            } catch {
              // 当前根未命中，继续尝试下一个根。
            }
          }
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
          res.end('font not found')
        },
      }),
    )

    // --- 前端资源服务：/vendor/<相对路径> → 插件内置 assets/vendor -----------------
    // 服务 KaTeX（katex.min.js/css + 字体），随插件分发、离线可用；只读内置目录，
    // 相对路径含 '..' 一律拒绝（路径穿越防护）。
    disposers.push(
      webServer.register({
        kind: 'prefix',
        path: VENDOR_ROUTE,
        handler: async (req, res) => {
          const rawUrl = (req.url ?? '').split('?')[0]
          const prefix = `${VENDOR_ROUTE}/`
          if (!rawUrl.startsWith(prefix)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('not found')
            return
          }
          let rel
          try {
            rel = decodeURIComponent(rawUrl.slice(prefix.length))
          } catch {
            res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('bad request')
            return
          }
          if (rel.length === 0 || rel.includes('..')) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('forbidden')
            return
          }
          const root = path.resolve(BUILTIN_VENDOR)
          const file = path.resolve(path.join(root, rel))
          if (!file.startsWith(root)) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('forbidden')
            return
          }
          const ext = path.extname(file).toLowerCase()
          if (VENDOR_MIME[ext] === undefined) {
            res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('forbidden')
            return
          }
          try {
            const data = await fs.readFile(file)
            // 引擎 JS 改动须让用户「刷新即生效」：max-age=86400 会让普通刷新在 24h 内
            // 仍命中旧引擎（2026-12-12 根因修复后的发布教训；2026-12-27 VCPColorEngine.js
            // 因不在名单里重蹈：旧引擎不认 rhine-lab → 通用色板 → 字色发白）。
            const isEngine = VENDOR_NO_STORE.has(path.basename(file))
            res.writeHead(200, {
              'Content-Type': VENDOR_MIME[ext],
              'Content-Length': data.byteLength,
              'Cache-Control': isEngine ? 'no-store, no-cache, must-revalidate' : 'public, max-age=86400',
            })
            res.end(data)
          } catch {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('vendor file not found')
          }
        },
      }),
    )

    return () => {
      for (const dispose of disposers) {
        try {
          dispose()
        } catch {
          // 资源释放失败不阻断其余清理。
        }
      }
    }
  })

  // --- loopback RPC：浏览器半侧的「</>」开关按钮上报状态 ---------------------
  // 【v0.8.0 修复 · issue #5】DSH 0.2.x 下专属 channel 一律 405 的根因与对策——
  //   官方 HostConnectionService.register 的实现是
  //     return owner.effect(() => owner.webServer.register(route), …)
  //   而 owner 是 connection 插件自身的 Context：0.1.x 它的 inject 为
  //   ['webServer', 'credentials']，owner.webServer 可解析；0.2.x 退化成
  //   ['credentials']，取不到 webServer → 抛 "cannot get property webServer
  //   without inject" → 路由从未挂载 → 请求落进前端静态兜底层（只服务 GET/HEAD）
  //   → 本 channel 的 POST 全部 405（401 才是「已注册但缺认证」，405 = 根本没注册；
  //   官方 Discussion #6111）。卡片渲染走 Client 侧 Slot、不经此通道，所以受害的只有
  //   美学面板与状态持久化。
  //   对策：官方路径优先（0.1.x 行为零变化）；仅当探测到该前缀路由确实没挂上时，用本
  //   插件已注入的 webServer 直注册同前缀路由，并自行实现 connection 的 wire 信封——
  //   请求 {type:'client-request', rpcId, method, payload}、响应
  //   {type:'server-response', rpcId, result}，rpcId 必须原样回显，否则 connection 层
  //   报 "rpcId mismatch"。两条路径共用同一个 handler 与同一套来源校验，谁生效都不改变
  //   行为与安全边界。
  //   ⚠️ webServer.register 对重复 (kind, path) 会抛错，两条路径必须互斥、绝不能同时
  //   注册（这就是不能无脑双注册的原因）。
  /** 专属 channel 的 handler（endpoint, payload → {ok, value} 信封）。 */
  const rpcHandler = async (endpoint, payload) => {
        // 统一信封：handler 内部返回的 {ok:true,value} / {ok:false,error} 都转成
        // {ok:true,value:{...}}，错误放 value.error——保证前端总能拿到完整对象，
        // 不会被 connection RPC 层当 reject 处理（否则前端拿到 null → 「未知错误」）。
        try {
          const inner = await handleInner(endpoint, payload)
          if (inner && inner.ok === false) {
            return okResult({ error: inner.error })
          }
          return inner
        } catch (e) {
          return okResult({ error: { code: 'internal', message: ((e && e.message) || String(e)) } })
        }
        async function handleInner(endpoint, payload) {
        switch (endpoint) {
          case 'get-state':
            return okResult({ render, aesthetic, subagentInject, fontsRoot, extraFonts, preferredStyle })
          case 'set-state':
            await setState(payload && payload.render, payload && payload.aesthetic, payload && payload.subagentInject)
            return okResult({ render, aesthetic, subagentInject, fontsRoot, extraFonts })
          case 'list-styles':
            return okResult({ styles: await styleRepo.scanStyles() })
          case 'list-fonts': {
            const aliasMap = styleRepo.parseFontAliasMap(await fs.readFile(DESIGN_MD, 'utf8'))
            const installed = {}
            for (const a in aliasMap) installed[a] = styleRepo.fontExists(aliasMap[a], extraFonts, fontsRoot)
            return okResult({ fonts: await styleRepo.scanFonts(extraFonts, fontsRoot), extraFonts, aliasMap, installed })
          }
          case 'set-style':
            if (payload && typeof payload.style === 'string') {
              preferredStyle = payload.style
              await persistState()
              return okResult({ preferredStyle })
            }
            return failResult('bad-request', 'style required')
          case 'open-style-folder': {
            const slug = String(payload && payload.slug || '').trim()
            if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..') || slug.length > 60) return failResult('bad-request', 'bad slug')
            const target = path.join(STYLES_DIR, slug + '.md')
            if (!target.startsWith(path.resolve(STYLES_DIR) + path.sep)) return failResult('bad-request', 'bad slug')
            try {
              await fs.access(target)
            } catch {
              return failResult('not-found', 'style not found: ' + slug)
            }
            try {
              await openInFileManager(target)
              return okResult({ opened: target })
            } catch (e) {
              return failResult('open-failed', '无法打开文件管理器：' + ((e && e.message) || e))
            }
          }
          case 'delete-style': {
            const slug = String(payload && payload.slug || '').trim()
            // 只允许删除用户创建的自定义风格（文件非内置），且防路径穿越
            if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..')) return failResult('bad-request', 'bad slug')
            const target = path.join(STYLES_DIR, slug + '.md')
            if (!target.startsWith(path.resolve(STYLES_DIR) + path.sep)) return failResult('bad-request', 'bad slug')
            try {
              // 保护：内置风格文档（作者提供）不允许删除
              const raw = await fs.readFile(target, 'utf8')
              if (raw.includes('用户自定义风格') || raw.includes('用户自定义')) {
                await fs.unlink(target)
                // 从 _INDEX.md 移除对应行
                try {
                  const idxPath = path.join(STYLES_DIR, '_INDEX.md')
                  const idx = await fs.readFile(idxPath, 'utf8')
                  const lines = idx.split('\n').filter((l) => !l.trim().startsWith('- ' + slug + ' —'))
                  await fs.writeFile(idxPath, lines.join('\n'), 'utf8')
                } catch {}
                // 若锁定了该风格则解锁
                if (preferredStyle === slug) { preferredStyle = ''; await persistState() }
                return okResult({ deleted: slug })
              }
              return failResult('forbidden', 'builtin style cannot be deleted')
            } catch {
              return failResult('not-found', 'style not found: ' + slug)
            }
          }
          case 'update-style': {
            const p = payload || {}
            const slug = String(p.slug || '').trim()
            // slug 是风格标识（文件名/检索键），不可改；防路径穿越
            if (!slug || slug.includes('/') || slug.includes('\\') || slug.includes('..') || slug.length > 60) return failResult('bad-request', 'bad slug')
            const target = path.join(STYLES_DIR, slug + '.md')
            if (!target.startsWith(path.resolve(STYLES_DIR) + path.sep)) return failResult('bad-request', 'bad slug')
            // 确认存在（可编辑内置或自定义风格——用户本机接管后即可改）
            try {
              await fs.access(target)
            } catch {
              return failResult('not-found', 'style not found: ' + slug)
            }
            const name = String(p.name || '').trim()
            if (!name) return failResult('bad-request', 'name required')
            const colors = Array.isArray(p.colors)
              ? p.colors.filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 12)
              : []
            const font = String(p.font || '').trim()
            const safeFont = font && !font.includes('/') && !font.includes('\\') && !font.includes('..') ? font : ''
            const pfonts = p.fonts && typeof p.fonts === 'object' ? p.fonts : {}
            const fontLine = fontLineFromFonts(pfonts, safeFont)
            const scene = String(p.scene || '').trim()
            const tags = String(p.tags || '').trim()
            const desc = String(p.desc || '').trim()
            const colorStr = colors.length ? colors.map((c) => '`' + c + '`').join(' / ') : '（待补充）'
            const md = styleRepo.buildStyleMd({ name, slug, scene, tags, desc, colorStr, fontLine })
            try {
              await fs.writeFile(target, md, 'utf8')
            } catch (e) {
              return failResult('write-failed', '无法写入风格文件：' + ((e && e.message) || e) + '（请检查插件目录写权限）')
            }
            // 更新 _INDEX.md 对应行（替换以 '- slug —' 开头的行）
            try {
              const idxPath = path.join(STYLES_DIR, '_INDEX.md')
              const idx = await fs.readFile(idxPath, 'utf8')
              const line = '- ' + slug + ' — ' + name + (scene ? ' · ' + scene.split(/[；;，,]/)[0] : '') + (tags ? '（' + tags.split(/[,，]/).slice(0, 3).join('/') + '）' : '')
              const lines = idx.split('\n').map((l) => (l.startsWith('- ' + slug + ' —') ? line : l))
              await fs.writeFile(idxPath, lines.join('\n'), 'utf8')
            } catch {}
            return okResult({ slug })
          }
          case 'ai-generate': {
            const idea = String(payload && payload.idea || '').trim()
            if (!idea) return failResult('bad-request', 'idea required')
            // 只走 DSH 已连的大模型，不做规则枚举。handler 内动态获取 llm（apply 时可能未就绪）
            const llmNow = ctx.get('llm') || ctx.llm
            if (!llmNow) return failResult('unavailable', 'AI 服务不可用：DSH 未加载 LLM 服务（请确认 dsh-llm 已启用且配置了模型）')
            try {
              const aliasMap = styleRepo.parseFontAliasMap(await fs.readFile(DESIGN_MD, 'utf8'))
              // 枚举 provider（取第一个活跃的）
              let provider = null
              try { const ps = llmNow.listProviders(); if (ps && ps.length) provider = ps[0].id || ps[0] } catch {}
              if (!provider) {
                try { const cps = llmNow.listConfigurableProviders(); if (cps && cps.length) provider = cps[0].id || cps[0] } catch {}
              }
              if (!provider) return failResult('unavailable', 'AI 服务不可用：未找到可用的模型提供方')
              let model = null
              try { const ms = await llmNow.listModels(provider); if (ms && ms.length) model = ms[0].id || ms[0] } catch {}
              const system = '你是资深美学风格设计师。用户会给你一句关于视觉风格的想法（可能很模糊）。请把它扩展成一份完整、可执行的美学风格定义，只输出一个 JSON 对象，不要任何解释或围栏。JSON 结构严格为：{"name":"风格中文名","slug":"英文小写连字符标识（可空让系统生成）","scene":"适用场景，斜杠分隔","tags":"逗号分隔关键词","desc":"核心命题与可迁移判断准则，2-4句，写明材质/光/心绪","colors":["#RRGGBB",...4-6个，含底色/墨色/强调色","fonts":{"title":["字体别名..."]或[],"subtitle":[],"body":[],"deco":[]}}。字体别名必须从下面提供的候选里挑，不认识的返回空数组。候选字体：' + JSON.stringify(Object.keys(aliasMap)) + '。色板要克制高级，遵守60-30-10法则。'
              // 构造符合 DSH 消息协议的用户消息：
              // content 必须是 ContentBlock[]（TextBlock），并带 source/id（createUserMessage 自动生成 id）。
              // 优先用官方 createUserMessage；不可用则手写兼容结构。
              let userMsg
              try {
                const llmMod = await import('@deepseek-ai/dsh-llm')
                const makeMsg = llmMod.createUserMessage || (llmMod.default && llmMod.default.createUserMessage)
                if (typeof makeMsg === 'function') {
                  userMsg = makeMsg({ content: [{ type: 'text', text: idea }], source: { kind: 'user' } })
                }
              } catch {}
              if (!userMsg) {
                userMsg = {
                  role: 'user',
                  content: [{ type: 'text', text: idea }],
                  source: { kind: 'user' },
                  id: 'aes-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
                }
              }
              // 用官方 prepareCall 路径（路由解析+适配器准备），再 stream——比直接 llm.stream 更可靠
              let gen
              try {
                if (typeof llmNow.prepareCall === 'function') {
                  const prepared = await llmNow.prepareCall({ provider, model: model || undefined }, undefined)
                  gen = prepared.stream({
                    provider,
                    model: model || undefined,
                    system,
                    messages: [userMsg],
                    temperature: 0.7,
                    // 不设 maxTokens：模型可能先输出大量思考，限制会被思考吃光导致正文未输出
                  })
                }
              } catch {}
              if (!gen) {
                // prepareCall 不可用则直接 llm.stream
                gen = llmNow.stream({
                  provider,
                  model: model || undefined,
                  system,
                  messages: [userMsg],
                  temperature: 0.7,
                  // 不设 maxTokens：避免思考占满 token 导致正文被截断
                })
              }
              const rawObj = await collectStream(gen)
              const raw = rawObj.text
              const parsed = parseAiJson(raw)
              if (!parsed) {
                // 诊断：chunk 分布 + finish 原因 + 块类型 + AI 原始返回（截断）
                const snippet = String(raw || '').slice(0, 800)
                const st = JSON.stringify(rawObj.stats || {})
                const fr = rawObj.finishReason || 'unknown'
                const bt = JSON.stringify(rawObj.blockTypes || {})
                return failResult('parse-error', 'AI 返回无法解析。分布:' + st + '。停止原因:' + fr + '。块类型:' + bt + '。AI 返回：' + (snippet || '（空，可能思考占满无正文）'))
              }
              // 清洗字段
              const pf = parsed.fonts || {}
              const genName = String(parsed.name || '').trim() || undefined
              // slug：模型给了就用，没给/为空则按名称自动生成（前端展示，创建时仍可改）
              let genSlug = String(parsed.slug || '').trim()
              if (!genSlug && genName) {
                genSlug = genName.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 40)
              }
              return okResult({
                name: genName,
                slug: genSlug || '',
                scene: String(parsed.scene || '').trim() || '',
                tags: String(parsed.tags || '').trim() || '',
                desc: String(parsed.desc || '').trim() || '',
                colors: Array.isArray(parsed.colors) ? parsed.colors.filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 12) : [],
                fonts: {
                  title: Array.isArray(pf.title) ? pf.title.filter((x) => typeof x === 'string' && aliasMap[x]).slice(0, 6) : [],
                  subtitle: Array.isArray(pf.subtitle) ? pf.subtitle.filter((x) => typeof x === 'string' && aliasMap[x]).slice(0, 6) : [],
                  body: Array.isArray(pf.body) ? pf.body.filter((x) => typeof x === 'string' && aliasMap[x]).slice(0, 6) : [],
                  deco: Array.isArray(pf.deco) ? pf.deco.filter((x) => typeof x === 'string' && aliasMap[x]).slice(0, 6) : [],
                },
              })
            } catch (e) {
              return failResult('llm-error', 'AI 调用失败：' + ((e && e.message) || e))
            }
          }
          case 'create-style': {
            const p = payload || {}
            const name = String(p.name || '').trim()
            if (!name) return failResult('bad-request', 'name required')
            let slug = String(p.slug || '').trim()
            if (!slug) {
              slug = name.replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || ('user-style-' + Date.now().toString().slice(-6))
            }
            // 双重安全：去掉路径分隔符/危险字符，杜绝路径穿越
            slug = slug.replace(/[\\/:*?"<>|]+/g, '-').replace(/^[-.]+|[-.]+$/g, '')
            if (!slug || slug === '.' || slug === '..' || slug.length > 60) return failResult('bad-request', 'bad slug')
            const target = path.join(STYLES_DIR, slug + '.md')
            if (!target.startsWith(path.resolve(STYLES_DIR) + path.sep)) return failResult('bad-request', 'bad slug')
            // fs 是 promises API（无 existsSync），用 fs.access 检测存在性
            try {
              await fs.access(target)
              return failResult('conflict', 'style exists: ' + slug)
            } catch {
              // 文件不存在，可继续创建
            }
            const colors = Array.isArray(p.colors)
              ? p.colors.filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c)).slice(0, 12)
              : []
            const font = String(p.font || '').trim()
            const safeFont = font && !font.includes('/') && !font.includes('\\') && !font.includes('..') ? font : ''
            const pfonts = p.fonts && typeof p.fonts === 'object' ? p.fonts : {}
            const fontLine = fontLineFromFonts(pfonts, safeFont)
            const scene = String(p.scene || '').trim()
            const tags = String(p.tags || '').trim()
            const desc = String(p.desc || '').trim()
            const colorStr = colors.length ? colors.map((c) => '`' + c + '`').join(' / ') : '（待补充）'
            const md = styleRepo.buildStyleMd({ name, slug, scene, tags, desc, colorStr, fontLine })
            try {
              await fs.writeFile(target, md, 'utf8')
            } catch (e) {
              return failResult('write-failed', '无法写入风格文件：' + ((e && e.message) || e) + '（请检查插件目录写权限）')
            }
            // 自动登记 _INDEX.md（幂等：已含同 slug 行则跳过）
            try {
              const idx = await fs.readFile(path.join(STYLES_DIR, '_INDEX.md'), 'utf8')
              const line = '- ' + slug + ' — ' + name + (scene ? ' · ' + scene.split(/[；;，,]/)[0] : '') + (tags ? '（' + tags.split(/[,，]/).slice(0, 3).join('/') + '）' : '')
              if (!idx.includes('- ' + slug + ' —')) await fs.writeFile(path.join(STYLES_DIR, '_INDEX.md'), idx.trimEnd() + '\n' + line + '\n', 'utf8')
            } catch {
              // _INDEX 登记失败不阻断创建。
            }
            return okResult({ slug })
          }
          case 'add-fonts-root':
            if (payload && typeof payload.path === 'string' && payload.path.trim()) {
              const roots = await addFontsRoot(payload.path)
              return okResult({ extraFonts: roots })
            }
            return failResult('bad-request', 'path required')
          case 'remove-fonts-root':
            if (payload && typeof payload.path === 'string') {
              const roots = await removeFontsRoot(payload.path)
              return okResult({ extraFonts: roots })
            }
            return failResult('bad-request', 'path required')
          default:
            return failResult('not-found', `unknown endpoint ${JSON.stringify(endpoint)}`)
        }
        }
  }

  ctx.inject(['connection'], (connectionCtx) => {
    const connection = connectionCtx.connection
    if (connection !== undefined && connection.rpc !== undefined && typeof connection.rpc.handle === 'function') {
      try {
        connection.rpc.handle(RPC_CHANNEL, rpcHandler, { authority: 'loopback' })
      } catch (e) {
        // 0.2.x 预期内分支：上游 connection.inject 缺 webServer，官方路径取不到 owner.webServer → 抛错。
        // 这不是故障——下方 400ms 探测会转用兜底路由接管；真故障由「兜底注册失败」或「无法确认」处告警。
        // 默认静默（仅排障时置 DSH_RAW_HTML_DEBUG=1 查看）。
        if (process.env.DSH_RAW_HTML_DEBUG) console.debug('[dsh-raw-html-v2] connection.rpc.handle 交由兜底分支：', (e && e.message) || e)
      }
    }
    // 三态探测：true=官方路由确实挂上了（0.1.x）/ false=确认没挂上（0.2.x，走兜底）/
    // null=无法探测（跨版本字段变动，保守不动、只告警——重复注册会抛错崩插件）。
    // ⚠️ 不能在 handle 返回后立即定性「未挂载」：cordis effect 的 setup 可能异步落地，
    // 抢注会与官方注册撞车（同 (kind,path) 重复注册抛错）。故延后一拍复核，给同步/微任务
    // 注册留出时间——0.1.x 结果为 true 时完全不动，行为零变化。
    setTimeout(() => {
      const probed = rpcPrefixRouteRegistered()
      if (probed === false) {
        registerFallbackRpcRoute(connection)
      } else if (probed === null) {
        console.warn('[dsh-raw-html-v2] 无法确认 RPC 前缀路由注册状态；若美学面板显示「共 0 个风格」，请附 DSH 版本反馈')
      }
    }, 400)
  })

  /** 探测专属 channel 的前缀路由是否真的挂上了 webServer。
   *  webServer 的 prefixes 是 Map<path, route>——同一 (kind, path) 重复注册会抛错，
   *  所以只能「查表」，不能试着再注册一次来试探。返回 true/false，无法探测时 null。 */
  function rpcPrefixRouteRegistered() {
    try {
      const table = webServer.prefixes
      if (table !== undefined && table !== null && typeof table.has === 'function') return table.has(RPC_CHANNEL)
    } catch {
      // 字段变动 → 交给调用方走保守分支。
    }
    return null
  }

  /** 来源校验（与官方 route handler 同源，只收窄、绝不放开）：优先复用
   *  connection.requestRejection（Host/Origin fence + 浏览器会话认证，产生 401/403）；
   *  该接口跨版本变动时退回「本机来源」白名单兜底。 */
  function rpcRequestRejection(connection, req) {
    if (connection !== undefined && typeof connection.requestRejection === 'function') {
      try {
        return connection.requestRejection(req)
      } catch {
        // 接口变动 → 走下面的本机白名单。
      }
    }
    const addr = (req && req.socket && req.socket.remoteAddress) || ''
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1' ? undefined : 403
  }

  /** 兜底通道（DSH 0.2.x）：直接用本插件已注入的 webServer 注册 channel 前缀路由，
   *  并自行实现 connection 的 wire 信封。契约与官方 rpcFetchHandler 对齐：
   *    · 非 POST / endpoint 不合法 → 404 not found
   *    · Content-Type 非 application/json → 415
   *    · body 非 JSON → 400
   *    · 信封不合法 / method 与 endpoint 不符 → 200 + gateway/bad-request
   *    · 正常 → 200 {type:'server-response', rpcId, result}
   *  浏览器侧代码完全不变（仍走 connection.rpc.call 打到同一 URL），对使用者透明。 */
  function registerFallbackRpcRoute(connection) {
    try {
      webServer.register({
        kind: 'prefix',
        path: RPC_CHANNEL,
        handler: async (req, res) => {
          const rejection = rpcRequestRejection(connection, req)
          if (rejection !== undefined) {
            res.writeHead(rejection, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end(rejection === 401 ? 'unauthorized' : 'forbidden')
            return
          }
          const sendText = (status, text) => {
            res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end(text)
          }
          const sendJson = (body) => {
            const text = JSON.stringify(body)
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) })
            res.end(text)
          }
          const reject = (rpcId, message) =>
            sendJson({ type: 'server-response', rpcId: rpcId === undefined || rpcId === null ? null : rpcId, result: failResult('gateway/bad-request', message) })
          let pathname = ''
          try {
            pathname = new URL(req.url ?? '/', 'http://x').pathname
          } catch {
            pathname = ''
          }
          let endpoint = pathname.startsWith(RPC_CHANNEL + '/') ? pathname.slice(RPC_CHANNEL.length + 1) : ''
          try {
            endpoint = decodeURIComponent(endpoint)
          } catch {
            endpoint = ''
          }
          // 与官方 endpointFromPath 同契约：分段非空、非 . / ..，且只含 [A-Za-z0-9_$.-]
          // （官方允许 a/b 这类多段 endpoint，逐段校验即可，不是禁止出现 /）
          const badEndpoint = !endpoint || endpoint.split('/').some((seg) => seg === '' || seg === '.' || seg === '..' || !/^[A-Za-z0-9_$.-]+$/.test(seg))
          if (req.method !== 'POST' || badEndpoint) {
            sendText(404, 'not found')
            return
          }
          const ctype = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
          if (ctype !== 'application/json') {
            sendText(415, 'content type must be application/json')
            return
          }
          let body = null
          try {
            const chunks = []
            await new Promise((resolve) => {
              req.on('data', (c) => chunks.push(c))
              req.on('end', resolve)
              req.on('error', resolve)
            })
            body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          } catch {
            sendText(400, 'body is not JSON')
            return
          }
          if (body === null || typeof body !== 'object' || body.type !== 'client-request' || typeof body.method !== 'string') {
            reject(body === null || typeof body !== 'object' ? undefined : body.rpcId, 'invalid client-request message')
            return
          }
          if (body.method !== endpoint) {
            reject(body.rpcId, 'method ' + JSON.stringify(body.method) + ' does not match endpoint ' + JSON.stringify(endpoint))
            return
          }
          try {
            const result = await rpcHandler(endpoint, body.payload)
            sendJson({ type: 'server-response', rpcId: body.rpcId === undefined ? null : body.rpcId, result })
          } catch (e) {
            sendText(500, 'handler failure: ' + String(e))
          }
        },
      })
    } catch (e) {
      console.warn('[dsh-raw-html-v2] RPC 兜底路由注册失败（美学面板可能不可用）：', (e && e.message) || e)
    }
  }
}
//#endregion
export { apply, inject, name }
