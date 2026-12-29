---
title: dsh-raw-html-v2 插件设计
owner: dsh-plugins
status: current
last_reviewed: 2026-12-28
---

# dsh-raw-html-v2 插件设计

把 AI 正文里的裸 `<div id="vcp-root">` HTML 渲染成按消息作用域化的视觉卡片：复用 v1 渲染引擎（归本仓维护），配 Host 侧协议注入与字体/资源服务。本文件只写当前真相与不变量；未来意图见 [roadmap.md](roadmap.md)，用例见 [testing-guide.md](testing-guide.md)。

## 职责与边界
负责：正文裸 HTML → 卡片（切段、作用域化、流式渲染、字体锁、防闪复用、IO 热窗）；Host 侧 VCP 协议提示词注入、`/fonts-v2`、`/vendor-v2`、loopback RPC 开关。
不负责：不解析模型语义、不生成卡内容；不改 `window.__vcpStable` 的对外签名（引擎内部可改，改后须 `engine-smoke` + 真机回归）；不做消息持久化。

## 依赖关系
- 依赖：`assets/vendor/vcp-engine-v1.js`；浏览器经 `vcpEngine` adapter 访问（转 `window.__vcpStable.render(html, streaming)` / `fixBlank` / `_test`、`__vcpMath`，注入 `vc` / `hp` React 适配层）；Host 服务 `settings` / `systemPrompt` / `webServer`。
- 被依赖：DSH 前端 `conversation.chat.node` 槽的 `assistant-step`（priority -10）与 Bot/子代理界面的 DOM 后处理。

## 核心数据模型

### 作用域卡（不可变值对象）
合法卡 = 引擎一次非流式整串 `render` 的产物：根容器 `id="vcp-msg-N"` 与卡内 `<style>` 的 `#vcp-msg-N` 同源、数字相等。流式增量帧可能错位，须由 `vcpScopeOk()` 检出并整串 fullRender 重建。
- 属性：容器 id 的数字 `N`；`<style>` 作用域选择器的数字 `M`。
- I1：一张卡内 N == M；容器或样式其一不存在时视为一致。
- I2：作用域 uid 只由引擎 `scopeVcp` 分配；客户端禁止改写或伪造 uid。

### 卡根基座注入（injectRootChrome）
卡根的 `--vcp-*` 色板变量（`chromeForProps`）与版心/基座兜底（`applyRootGuard`）由引擎 `injectRootChrome` 注入到根元素的 `props.style`。色板只由它这一条路下发（模型只写 `data-vcp-preset` 声明，不写 hex）。
- I8：任何返回卡根元素的引擎路径都经 `injectRootChrome`——`fullRender`、流式 `F.open` 分支、以及流式顶层闭合块（`F.outer`）提交处。缺任一路 → 该帧卡根是「裸根」（无色板、无 920px 版心），被客户端 settle 复用缓存冻结后整卡变黑白，只有刷新（fullRender）恢复。

### settle 复用缓存（createSettleCache 深 module）
`createSettleCache(max)`：get / set / drop / clear / size；`key → { html, el }`，上限 `VCP_SETTLE_MEMO_MAX`（16），LRU。
- I3：仅当 `hit.html === rawHtml && el 非空 && vcpScopeOk(el)` 才复用；否则 drop 并全新渲染。
- I4：流式帧若 `vcpScopeOk(el)` 为假，丢弃增量产物，转非流式整串 fullRender 重建。
- I5：memo 键消息级唯一：`m<scope>:k<seq>`；`scope` 由 MyAssistantView 每次挂载自增，挂载内恒定。

### 热窗控制器（createHotWindow 深 module）
`createHotWindow(deps)` → `{ ensure(el), dispose() }`。可视 + 预取半径 `VCP_HOT_RADIUS` → `onHot`（全量渲染）；离开 `VCP_DEMOTE_DELAY` → `onCold`（VcpLite 占位）。deps 全注入（io / setTimeout / clearTimeout / radius / demoteDelay / isStreaming / onHot / onCold）；`isFull = streaming || hot || settleKeep`。
- I6：`ensure(el)` 每次把观察者绑在当前 el（先 disconnect 旧的再 observe 新的；el 空则 dispose）。`MyAssistantView` 用无依赖 useEffect 每 commit 调 ensure，streaming 用 ref 读。
- I7：ensure 建观察者前做同步几何自检：元素已落版且落在预取窗口内立即 onHot。

### 卡内代码高亮
`pre > code` 的文本在 vc 通道切成 `<vcp-tk>` 元素。四条同时成立才染：code 是 pre 唯一元素子节点；code 内无既存元素；有语言类名；文本 ≤ `VCP_CODE_MAX`（20000）。只染六类 token：注释 / 字符串 / 数字 / 关键字 / 类型 / 预处理。
挂载后 `vcpHealCardCode` 读真实合成底色，选明/暗两套配色，把 `--vcp-tk-*` 写到 code 上；判不出底色就不下发变量，token 继承模型字色（宁可单色）。莱茵卡（`data-vcp-preset="rhine-lab"` / `data-vcp-code="rhine"` / 有 `--vcp-accent-lime`）走莱茵六色板。

### 默认卡片风格：莱茵生命（rhine-lab）
未指定其他风格时默认莱茵生命，暗色默认；亮色由对话指定或配置 `raw-html-v2.cardTheme=light`，对话指定优先。
- `lib/index.js` 的 `buildRhineDefaultText(cardTheme)` 拼进 `buildStructuralText`：render 开启即常驻，不依赖 aesthetic。提示词规定主色统领与积极语义辅色（橙 `--vcp-accent-primary` 管结论与行动，蓝管数据/读数、紫管分类、琥珀管参数/阈值、绿红管真实状态与趋势；多维度内容鼓励同屏 3~6 种角色色，KPI 读数、彩色顶条/边条、状态/参数列主动上色，小标签用 15%~20% `color-mix` 淡底芯片、重点面板可用 10%~12% 淡底，长句正文保持墨色且同类角色同色；长文/纯文字另配观点卡、序号标签、多列彩色顶条小面板与术语芯片配色工具箱，且【如何用VCP】理性分析默认走莱茵仪器面板而非极简终端风）、行内根背景写 `var(--vcp-base,兜底色)` 不写死 hex、不编造档案编号与假状态。
- 双档容器：A 标准卡（默认，外框 `--vcp-border` + 内线 `--vcp-line`）与 B 短答轻刊头卡（短答用，根显式 `border:0;background:transparent` 抵消引擎基座默认外框与底色，顶部 48px 橙条刊头）。可选借件：小型反白墨标、阈值标尺 SVG、规格行点引导线。
- `VCPColorEngine.PRESETS['rhine-lab']` 与 `generateRhineLab(dark)`（`assets/vendor/VCPColorEngine.js`）是策展固定色板，流式重建逐字节恒定；发 `--vcp-*` 与六色强调变量，含双极线 `--vcp-line`（内线发丝，暗 `#353432` / 亮 `#E1DFDA`）/ `--vcp-border`（外框，暗 `#4A4946` / 亮 `#C9C7C2`）与 `--vcp-chip`（行内 code 底），文字在 base / surface / codeBg 上对比度 ≥4.5。
- `chromeForProps`（`assets/vendor/vcp-engine-v1.js`）对 rhine-lab 默认直角 0px 与 RL Inter 字族栈；非 rhine-lab 预设保持 16px 圆角不变。
- `applyColorVars`（`assets/vendor/vcp-engine-v1.js`）挂载后清理 `data-vcp-preset` 等声明（代码高亮兜底与测试依赖 `data-vcp-preset` 移除），但保留 `data-vcp-mode` 供卡内 `[data-vcp-mode=...]` 选择器与状态检查使用。
- `guardChildren`（`assets/vendor/vcp-engine-v1.js`）表格分支：table 保持 `display:table`（缺失才补）共享列网格、`width:100%` + `max-width:100%`，不默认加 `overflow-x`（横向滚动由外层 `overflow-x:auto` 容器承担；display:block 会产生匿名 shrink-wrap 表盒导致行缩宽）；td/th 默认补 `overflow-wrap:anywhere`，nowrap/pre 单元格补 `overflow:hidden` 与 `maxWidth:40em`，均不覆盖显式内联样式。
- 引擎缓存约定：`VCPColorEngine.js` 改动后必须同步 bump `lib/client.js` 的 `VCP_COLOR_ENGINE_URL` 查询串（如 `?v=2026-12-29`），避免浏览器沿用旧版本脚本。
- 完整色板 hex 兜底、字体与几何母题、组件配方、代码自动高亮色值与 A/B 骨架 HTML 已全部精简内联进 `buildRhineDefaultText(cardTheme)`（A/B 骨架用纯文本起止标记包裹、不加代码围栏；亮色配置时内部 modeHtml 会把骨架根属性与 var 兜底 hex 一并换成亮色版，B 卡始终保持透明无框）；原 `styles/rhine-lab.md` 已删除。额外风格索引 `buildAestheticText` 与 `styles/_INDEX.md` 的未命中回退也改为直接用常驻默认莱茵规范，不再 `read` 默认风格文件（_INDEX 只列非默认风格 slug）。

## 对外接口
浏览器侧：`window.__vcpStable`（引擎句柄）、`window.__dshInput`（交互桥）、`window.__vcpPost`（DOM 后处理）、`window.__vcpTrusted`。Host 侧：`/fonts-v2`、`/vendor-v2`、`/dsh-raw-html-v2` loopback RPC。`createCardDownload()` 与 `createAestheticViewer()` 是工厂：对外只有 init() / open()。`styleRepo` 管 style/font 纯函数，`promptBuilder` 管 prompt 组装。

## 非功能红线
- [机检] 作用域一致性 I1 必须成立，判定只用 `vcpScopeOk()`；载体 T1–T16。
- [机检] 改 `assets/vendor/vcp-engine-v1.js` 后必须 `node tests/engine-smoke.test.mjs` 全绿 + 真机不回归；先读 `window.__vcpStable` 契约。
- [机检] 业务代码只经 `vcpEngine` adapter 访问引擎；不得直接用 `window.__vcpStable` / `_test` / `__vcpMath`。
- [机检] 卡片文本形态谓词单一来源 `cardShape`（vcpCardTailOnly / vcpCardOpenAtStart / vcpSpanHasElementTag），切段与 DOM 后处理共用。
- [机检] 两条渲染路径（React slot / DOM 后处理）统一经 `cardRenderer.{render,heal}`。
- [机检] 卡内代码上色只在 vc 通道切 token（`var(--vcp-tk-*)`），调色板挂载后按真实合成底色下发；判不出即回落后单色。
- [机检] 改 `lib/client.js` 后 `node --check lib/client.js` 必须通过。
- [评] settle 复用只在作用域一致时发生；缓存 16 条 LRU；memo 键消息级唯一。
- [评] IO 热窗只对可视 + 预取半径内的卡片全量渲染；流式与完成保活窗口内全量。
- [机检] 热窗观察者自愈（I6/I7）：每次绑当前节点、首屏窗口内同步升级。
- [评] 幂等：`VcpRootFontGuard` 每帧 commit 幂等重设根字体 !important。
- [评] 数据安全：可信模式才放行 `<script>` 与自定义 onclick；DOM 后处理只认完整 vcp-root 卡，非卡消息逐字节不变。

## For Agents
动手前读 [testing-guide.md](testing-guide.md) 与 `DESIGN.md`。改引擎前读 `window.__vcpStable` 契约，改后跑 `engine-smoke` + 真机回归。判断作用域一律用 `vcpScopeOk()`，不要另造。

## 测试与验证
见 [testing-guide.md](testing-guide.md)。
