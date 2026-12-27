---
title: dsh-raw-html-v2 插件设计
owner: dsh-plugins
status: current
last_reviewed: 2026-12-27
---

# dsh-raw-html-v2 插件设计

把 AI 正文里的裸 `<div id="vcp-root">` HTML 渲染成「按消息作用域化」的视觉卡片：复用 v1 渲染引擎（原作者 `dsh-raw-html-v1` 停更后迁入本仓、由本仓维护），配合 Host 侧协议注入与字体/资源服务。本文件只写当前真相与不变量；未来意图见 [roadmap.md](roadmap.md)，用例与判据见 [testing-guide.md](testing-guide.md)。

## 职责与边界
负责：正文裸 HTML → 卡片（切段、作用域化、流式/终态渲染、字体锁、防闪复用、IO 热窗性能）；Host 侧 VCP 协议提示词注入、`/fonts-v2` 与 `/vendor-v2` 静态资源、loopback RPC 开关。
不负责：不解析模型语义、不生成卡内容（内容由模型按协议输出）；不改写引擎对外契约 `window.__vcpStable` 的签名（引擎内部实现可在本仓修改，但改后须跑 `engine-smoke` + 真机回归，见非功能红线）；不做消息数据持久化。

## 依赖关系
- 依赖：v1 渲染引擎 `assets/vendor/vcp-engine-v1.js`；浏览器侧统一经 `vcpEngine` adapter 访问（adapter 内部转 `window.__vcpStable.render(html, streaming)` / `fixBlank` / `_test` 与 `__vcpMath`），并注入 `vc` / `hp` React 适配层；Host 服务 `settings` / `systemPrompt` / `webServer`。
- 被依赖：DSH 前端 `conversation.chat.node` 槽（`assistant-step`，priority -10）消费本渲染器；Bot/子代理界面的 DOM 后处理。
- 跨模块改动路由：动到卡渲染、作用域化或 settle 复用语义时，先读本文件与 [testing-guide.md](testing-guide.md)；动到引擎内部语义先读它的对外契约 `window.__vcpStable`。

## 核心数据模型

### 作用域卡（不可变值对象）
一张合法卡 = 引擎一次非流式整串 `render`（fullRender）产物：根容器 `id="vcp-msg-N"` 与卡内 `<style>` 里的 `#vcp-msg-N` 同源、数字必须相等（见 I1）。这是值对象的定义与判据——流式增量帧可能违反（跨帧复用旧 open 状态，容器沿用旧帧 uid、style 获当前帧 uid），须由 `vcpScopeOk()` 检出并整串 fullRender 重建纠正。（2026-12-12：引擎 open-tag 状态延续守卫已源码修复——`F.src` 为空时也做前缀比对、失配即 fullRender，堵住跨消息复用 stale `F.open`；`vcpScopeOk` 保留为纵深防御，覆盖 settle 缓存等残余成因。）
- 属性：容器 id 的数字 `N`；`<style>` 作用域选择器的数字 `M`。
- 不变量：
  - I1：一张卡内 `N` 必须等于 `M`；容器或样式其一不存在时视为一致（无 CSS 卡 / 整页程序页）。
  - I2：作用域 uid 只由引擎 `scopeVcp` 分配（同一消息跨帧复用、多消息切换换号）；客户端**禁止**改写或伪造 uid。

### settle 复用缓存（createSettleCache 深 module）
`createSettleCache(max)` 返回单一 interface：`get(key) / set(key, rawHtml, el) / drop(key) / clear() / size()`；内部按 `key → { html, el }` 存储、上限 `VCP_SETTLE_MEMO_MAX`（16）LRU 逐出最旧。用途：settle 帧复用上帧元素、消除「全部渲染完又闪一下」。作用域一致性判定不属于缓存（缓存不感知 React 树），留在调用方 `vcpEngineRender`。
- 不变量：
  - I3：仅当 `hit.html === rawHtml && el 非空 && vcpScopeOk(el)` 为真才复用缓存元素；否则 `drop` 该条、走全新渲染。
  - I4：流式帧渲染出的元素若 `vcpScopeOk(el)` 为假（作用域错位），必须丢弃增量产物、改用非流式整串 `fullRender` 重建，并记录重建元素。
  - I5：memo 键必须消息级唯一 —— 键 = `m<scope>:k<seq>`，`scope` 由 `MyAssistantView` 每次挂载自增、挂载内恒定；不同消息不得共享同一缓存条目（消除旧 `k<seq>` 跨消息 aliasing）。载体：`tests/settle-cache.test.mjs`。

### 热窗控制器（createHotWindow 深 module）
`createHotWindow(deps)` 返回 `{ ensure(el), dispose() }`：保证一个 IntersectionObserver 恒绑在「当前」消息根节点上，可视 + 预取半径（`VCP_HOT_RADIUS`）内 `onHot`（全量渲染），离开 `VCP_DEMOTE_DELAY` 后 `onCold`（降级 VcpLite 占位）。deps 全注入（`io`/`setTimeout`/`clearTimeout`/`radius`/`demoteDelay`/`isStreaming`/`onHot`/`onCold`）以便直接单测。降级由 `hot` 状态驱动 `isFull = streaming || hot || settleKeep`。
- 不变量：
  - I6（自愈绑定）：`ensure(el)` 每次调用都必须让观察者绑在当前 `el` 上——`el` 变了先 `disconnect` 旧观察者再 `observe` 新 `el`；`el` 为空则 `dispose`。`MyAssistantView` 以「无依赖 `useEffect` 每 commit 调 `ensure(hasEngineRef.current ? rootRef.current : null)`」实现，`streaming` 交给 `isStreaming()` 用 ref 读最新值。根因：旧实现是一次性 `useEffect([streaming])`，首跑时若 root/引擎段未就绪即永久 return（无观察者），或节点后被替换仍绑旧节点 → `hot` 永真不了 → 卡永久占位、只有刷新（重挂）恢复（2026-12-24 修「滚到历史卡偶尔仍占位、需刷新」）。
  - I7（同步首屏）：`ensure` 建观察者前做一次同步几何自检——元素已落版（非 `[hidden]`、高 > 0）且落在预取窗口内即立即 `onHot`，不等 IO 异步首采（覆盖首采延迟/丢失，消除首屏占位帧）。
- 载体：`tests/hot-window.test.mjs`（从源码抽取真实 `createHotWindow`，假 IO/假元素/假定时器驱动，含换节点自愈、幂等、dispose、隐藏/未落版不升级、流式不降级、相交取消降级等）。

卡内 <pre><code class="language-x"> 的文本在 `vc` 通道被切成 token 元素（`<vcp-tk>`——用自定义标签而不是 `span`，避开卡片里常见的 `#vcp-root span{…}` 芯片样式把 token 套成圆角块），卡片自己的底色/圆角/语言标签/留白一律不动。四条触发条件同时成立才染：① 结构是 `pre > code`（code 是 pre 的唯一元素子节点）；② code 内没有既有元素（模型自己写了 `span` 的块一律不碰）；③ 有语言类名（`language-x` / `lang-x` / `data-lang`），没有则只对「明显是 JSON」的块兜底；④ 文本长度 ≤ `VCP_CODE_MAX`（20000 字符）。只染六类 token：注释 / 字符串 / 数字 / 关键字 / 类型 / 预处理指令，其余保持模型给的字色。

明暗判定在**挂载后**做：token 的 `color` 一律写成 `var(--vcp-tk-*)`，由 `vcpHealCardCode`（挂在 `vcpHealCardRoot` 内，React slot 与 DOM 后处理两条路径共用）在真实 DOM 上把从 `code` 向上各层的 `background-color` 按 alpha 合成到不透明，用最终底色的亮度选「亮/暗」两套配色，再把 7 个变量写到该 `code` 元素上。**为什么必须等到挂载后**：协议允许把长样式写进 `<style>`（`#vcp-root pre{background:…}`），挂载前的 DOM 读不到层叠结果；按内联色判会判反——深卡 + 浅代码块会让暗色板落在浅底上（实测对比度 1.4:1，2026-12-20 对抗评审 P1）。**兜底**：判不出底色（全透明）就不下发变量，token 继承模型字色——宁可单色，绝不反向。

默认配色（GitHub Dark/Light 系）在 #0d1117 / #161b22（暗）与 #ffffff / #f6f8fa（亮）上对比度 ≥ 4.5，由 `tests/code-highlight.test.mjs` 机检。若卡片属于莱茵生命风格（挂载根带 `data-vcp-preset="rhine-lab"`、`data-vcp-code="rhine"`，或根计算样式含非空 `--vcp-accent-lime` 变量——覆盖引擎注入后清除 `data-vcp-preset` 的 DOM 路径），`vcpHealCardCode` 改用莱茵六色代码色板（橙关键字 / 绿字符串 / 蓝数字 / 紫类型 / 珊瑚字面量 / 琥珀预处理，明暗两套各 token 在 #141413 / #262625 与 #ECEAE4 / #FFFFFF 上对比度 ≥ 4.5），载体 `tests/rhine-default.test.mjs`。

### 默认卡片风格：莱茵生命（rhine-lab）
用户未指定其他风格时，默认卡片风格为莱茵生命（Rhine Lab），支持暗色与亮色两种模式（**暗色默认**，亮色由用户在对话中指定或在插件配置 `raw-html-v2.cardTheme = light` 中设定；对话中用户当次指定优先于配置）。
- **注入路径**：莱茵默认协议段由 `buildRhineDefaultText(cardTheme)` 产出并拼进 `buildStructuralText`——只要 `render` 开启就常驻注入，不依赖 `aesthetic`（美学开关）开启；美学开启时的检索兜底与风格索引首项同样指向 `styles/rhine-lab.md`，用户锁定 `preferredStyle` 时锁定提示继续生效。
- **回复规范**：`buildStructuralText` 的【面向用户的回复】段常驻注入——回复时将所有的文字整理成一张精致美观的 RHINE LAB VCP 卡片；本地图片用 `src="/api/file?path=<URL编码的绝对路径>"`（绝对路径做 URL 编码）。【何时用视觉】底句同改为「即使只有一句两句，也用一张简洁的 RHINE LAB VCP 卡片承载」。
- **色板来源**：`VCPColorEngine.PRESETS['rhine-lab']` 走策展固定色板 `generateRhineLab(dark)`（不经随机灵魂先验，流式重建逐字节恒定），输出标准 `--vcp-*` 变量外另发 `surfaceAlt` / `borderStrong` / `textSecondary` 与六色语义强调变量（橙/绿/蓝/紫/珊瑚/琥珀）及实色填充变量；所有文字角色在 base / surface / codeBg 三种底色上对比度 ≥ 4.5。
- **卡底分档**：`--vcp-base` 取皮肤 `--rl-sheet` 一档（暗 `#1F1F1E` / 亮 `#F6F5F2`），不再与 DSH 页底 `--rl-paper` 同值（原 `#151514` / `#E8E6E2` 对比度 1.00，卡片融进页底）；`--vcp-surface`、`--vcp-border`、`--vcp-border-strong` 同步顺延一档，`--vcp-surface-alt` / `--vcp-code-bg` 不动，明暗两套文字对比度仍 ≥ 4.5。来源：2026-12-27 用户反馈（基准 `dsh-arknights-skins` 的 `--rl-paper`）。
- **色彩引擎缓存**：`/vendor-v2/VCPColorEngine.js` 与 `vcp-engine-v1.js` 同走 `VENDOR_NO_STORE`（no-store），客户端 `ensureColorEngine` 的脚本 URL 带 `?v=2026-12-27` 版本串，绕过已经落进浏览器缓存的旧 URL；未知 preset 带 `audit.unknownPreset` 标记并 console.warn，不再静默回落通用色板（旧引擎不认 rhine-lab → 通用色板 → 六色变量全缺失 → 字色发白）。
- **引擎基座**：`chromeForProps` 与 `applyColorVars` 对 rhine 预设默认 `borderRadius: '0px'` 与 `RL Inter` 回退字体栈（模型内联指定时不覆盖）；其余预设基座不变。
- **多色语义而非单色强调**：强调色按内容角色分工（橙=关键/警示、绿=正常/通过、蓝=数据/链接、紫=标签/元信息、珊瑚=错误/风险、琥珀=参数/待定），正文与标题保持墨色，兼顾色彩变化与可读性。

**为什么不自造一套 Shiki 调用**：`@deepseek-ai/dsh-client-ui-primitives` 只导出 `useCodeHighlighter`（React hook），没有字符串接口；把官方 `CodeBlock` 塞进卡片会整块覆盖模型的设计（灰底 + 顶栏），与「容器内同一明度域」的红线冲突——来源：2026-12-20 设计访谈（用户只看卡片，Q8 选「保留卡片设计、只上色」）。**边界**：正文围栏与自绘 `VcpCodeBlock` 完全不受影响；分词器不追语法精度，只染保守子集。

## 对外接口
浏览器侧暴露 `window.__vcpStable`（引擎句柄）、`window.__dshInput`（交互桥）、`window.__vcpPost`（DOM 后处理）、`window.__vcpTrusted`；Host 侧暴露 `/fonts-v2`、`/vendor-v2` 静态路由与 `/dsh-raw-html-v2` loopback RPC。下载子系统封装为 `createCardDownload()` 工厂（对外仅 `init()`），纯助手 `escapeHtml`/`extractCardTitle` 留在模块级可单测。Host 侧 style/font 域纯函数经 `styleRepo`、prompt 组装经 `promptBuilder`（`lib/index.js`），`handleInner` 退化为薄路由。美学系统查看器封装为 `createAestheticViewer()` 工厂（对外 `open()`）；右下角胶囊 dock 与设置面板 `refreshButton`/`onChange` 共享 `HALF_*`/`TRUST_*` 样式常量，暂留顶层。完整签名以 `lib/client.js` 与 `lib/index.js` 的导出为准，此处只给语义。

## 非功能红线
- [机检] 卡内「容器 id 数字 == `<style>` 作用域 uid 数字」（I1）必须成立 —— 来源：2026-12-12 线上事故「发消息后旧卡退化、刷新才恢复」。流式增量帧错位会把坏帧冻结进 settle 缓存，只有刷新（清缓存 + 单次 fullRender）才恢复。持久退化需「多卡流式且结算时至少一张卡未闭合/pending」——闭合卡结算即被纠正（作用域一致则复用、否则 fullRender），故真机复现须构造该场景（对抗评审 F1）。载体：[testing-guide.md](testing-guide.md) 的 T1–T16。
- [机检] 改 `assets/vendor/vcp-engine-v1.js` 后必须 `node tests/engine-smoke.test.mjs` 全绿且真机（127.0.0.1:3080 出卡会话）不回归 —— 来源：2026-12-12 确认引擎系原作者 `dsh-raw-html-v1` 停更后迁入本仓、归本仓维护、可改（推翻旧「禁止手改 vendored」红线）；改前先读 `window.__vcpStable` 契约。载体：`tests/engine-smoke.test.mjs` + `tests/scope-selfcheck.test.mjs` [2]。
- [机检] 业务代码一律经 `vcpEngine` adapter 访问引擎（禁止直接使用 `window.__vcpStable` / `_test` / `__vcpMath`）—— 来源：2026-12-12 深化·候选1（封 5 处魔法串泄漏）。载体：`tests/engine-adapter.test.mjs`。
- [机检] 卡片文本形态谓词单一来源 `cardShape`（`vcpCardTailOnly` / `vcpCardOpenAtStart` / `vcpSpanHasElementTag`），切段与 DOM 后处理共用，禁各自重写正则 —— 来源：2026-12-12 深化·候选2。载体：`tests/card-shape.test.mjs`。
- [机检] 两条渲染路径（React slot / DOM 后处理）统一经 `cardRenderer.{render,heal}`，善后（style touch + processMath + healFonts）在 implementation 内 —— 来源：2026-12-12 深化·候选4。载体：`tests/card-renderer.test.mjs`。
- [机检] 卡内代码上色只在 `vc` 通道切 token（`color: var(--vcp-tk-*)`），调色板必须由挂载后的 `vcpHealCardCode` 按**真实合成底色**下发；判不出底色必须撤变量回落后单色——禁止在挂载前按内联色判定（会把暗色板落到 `<style>` 定义的浅底上，实测 1.4:1）—— 来源：2026-12-20 对抗评审 P1/P2。载体：`tests/code-highlight.test.mjs`（含 `<style>` 底色与半透明叠色用例）+ `tests/code-highlight-render.test.mjs`。
- [机检] 改 `lib/client.js` 后必须 `node --check lib/client.js` 通过 —— 来源：手写 bundle 无 JSX，语法错误会使 slot 崩溃、整条消息退回源码。载体：根 `AGENTS.md` Quality Gates。
- [评] 一致性纪律：settle 复用只在作用域一致时发生，且缓存 16 条 LRU 上限、且 memo 键消息级唯一 —— 来源：事故最小化「坏帧感染面」+ 跨消息别名修复。载体：T10–T13、`tests/settle-cache.test.mjs`。
- [评] 性能预算：IO 热窗只对「可视 + 预取半径」内的卡片全量渲染、远离降级占位，流式与完成保活窗口（`VCP_SETTLE_KEEP_MS`）内强制全量 —— 来源：历史卡累积卡顿压测。载体：对抗评审（滚动历史会话无明显掉帧）。
- [机检] 热窗观察者必须自愈（I6/I7）：`createHotWindow.ensure` 每次绑当前节点、节点变了重挂旧观察者并 observe 新节点、首屏在窗口内同步升级 —— 来源：2026-12-24「滚到历史卡偶尔仍占位、需刷新」根因（旧一次性 `useEffect([streaming])` 首跑落空或绑旧节点，`hot` 永真不了）。载体：`tests/hot-window.test.mjs`。
- [评] 幂等：`VcpRootFontGuard` 每帧 commit 幂等重设根字体 `!important`，settle 后的 F7 补跑为同值/幂等操作（零重渲）—— 来源：字体回退与样式表未收录事故。
- [评] 数据安全：可信模式才放行 `<script>` 与自定义 `onclick`；DOM 后处理只认完整配平的 `vcp-root` 卡，非卡消息逐字节不变 —— 来源：Bot 渲染安全评审。

## For Agents
动手前读 [testing-guide.md](testing-guide.md) 与 `DESIGN.md`；改 `assets/vendor/vcp-engine-v1.js` 前先读 `window.__vcpStable` 契约，改后必须跑 `engine-smoke` + 真机回归（引擎已归本仓维护，不再有「禁止手改」限制）；判断作用域是否一致一律用 `vcpScopeOk()`，不要另造判定；拿不准引擎/缓存语义就停下升级人类。

## 测试与验证
见 [testing-guide.md](testing-guide.md)。
