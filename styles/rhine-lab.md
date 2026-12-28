# 莱茵生命 · RHINE LAB（rhine-lab）

> 默认风格：当用户未指定其他风格时，VCP 卡片默认采用本风格（默认暗色，可切亮色）。全卡奉行**主色统领与积极语义辅色**（橙管结论与行动，蓝/紫/琥珀/绿红积极承担数据、分类、参数与真实状态，多维度内容鼓励同屏 3~6 种角色色），同时守住墨色正文与高对比代码可读性。

> 继承【审美底线·公约】（见 styles/_BASELINE.md），以下只写差异化准则（外框/圆角按本风格直角双极线体系执行）。

> 元信息：
> - 主义/流派：功能主义 / 工业档案与实验仪器（Rhine Lab 莱茵生命视觉体系）
> - 适用场景：技术分析、代码与工程审查、实验记录、数据仪表、进度与状态汇报、系统诊断、结构化总结与短问答——也是未指定风格时的通用默认
> - 标签：莱茵生命, 工业, 档案感, 直角, 双极发丝线, 暖黑, 石灰纸面, 主色统领, 语义辅色, 仪器感
> - 色板（暗色默认 · 亮色可选）：#1F1F1E #262625 #DFDDD8 #4A4946 #353432 #FF9A3D
> - 字体：标题：Lanxi-HeiTiBold / RL Montserrat；副标题：RL Montserrat / Lanxi-HeiTi；正文：RL Inter / Lanxi-HeiTi；装饰与数值：JetBrains Mono

## 这是什么（不是模板，是思路）

莱茵生命的视觉气质来自「实验室档案纸面 + 工业仪器读数」：暖黑或石灰纸底、零圆角的直角几何、双极发丝线（外框中粗、内线极细）、诚实的元信息与小方块状态标、克制的 ∞ 莫比乌斯符号。它的用色核心是**橙色定调、辅色积极各司其职**：橙色建立叙事焦点，蓝、紫、琥珀、绿红分别在数据、分类、参数和真实状态上主动上色。在灰度复盘、压测报表、代码评审这类多维内容上，鼓励同屏出现 3~6 种角色色，用彩色 KPI 读数、淡底标签芯片、彩色顶条/边条和淡色面板让信息像仪器面板一样可扫读；长句正文与次要注释仍靠墨色三级保持安静。

## 明暗两套色板（全部文字角色对比度 ≥ 4.5:1）

根容器声明 `data-vcp-preset="rhine-lab"` 即由 `VCPColorEngine` 注入以下 `--vcp-*` 变量（暗色默认；加 `data-vcp-mode="light"` 切亮色，引擎下发后保留 `data-vcp-mode` 在 DOM 上，`data-vcp-preset` 用完会清理，所以卡内样式锚一律用 `#vcp-root` 前缀）。根容器行内背景写 `var(--vcp-base,兜底色)`，不要写死 hex，否则切亮色时行内死值会压过引擎变量。子元素写 `var(--vcp-xxx, 兜底hex)`。

| 角色 | CSS 变量 | 暗色（默认） | 亮色 | 用途 |
| --- | --- | --- | --- | --- |
| 纸底 base | `--vcp-base` | `#1F1F1E` | `#F6F5F2` | 根容器背景（纸上一档 · 与 DSH 页底分开） |
| 卡面 sheet | `--vcp-surface` | `#262625` | `#FFFFFF` | 面板、信息块衬底 |
| 次卡面 | `--vcp-surface-alt` | `#1A1A19` | `#EFEDE9` | 提示带底、代码文件名眉条 |
| 代码底 | `--vcp-code-bg` | `#141413` | `#ECEAE4` | `pre` 背景（代码高亮按它选明暗） |
| 内线发丝 | `--vcp-line` | `#353432` | `#E1DFDA` | 内部 1px 分隔、表格行线、代码块外框 |
| 外框线 | `--vcp-border` | `#4A4946` | `#C9C7C2` | 卡片外框、中粗分隔线 |
| 强线 | `--vcp-border-strong` | `#8F8D88` | `#5F605D` | 四角定位标、点引导线、强调分隔 |
| 芯片底 | `--vcp-chip` | `#2C2B29` | `#E7E5DF` | 行内 code 芯片底色 |
| 主墨 | `--vcp-text-primary` | `#DFDDD8` | `#0A0908` | 标题与正文、表格 2px 顶线（对比度 > 12） |
| 次墨 | `--vcp-text-secondary` | `#BDBBB6` | `#3A3936` | 说明段、次级正文（> 7） |
| 弱墨 | `--vcp-text-muted` | `#8F8D88` | `#5F605D` | 表头、注释、眉条（≥ 4.9） |

## 主色统领与积极语义辅色纪律

- **橙作叙事主色，辅色大胆跟上**：橙管结论与行动，蓝管数据读数与链接，紫管分类/模块，琥珀管参数/阈值/待定，绿红管真实状态与正负趋势。内容维度多的时候积极同时用上 3~6 种角色色，前提是同一颜色在全卡含义一致。
- **彩色落在哪**：KPI 与关键读数直接染角色色并配 `tabular-nums`（常规次要数字仍可墨色）；表格状态列、参数列、关键数值列主动上色；模块卡或表格行用 3px 彩色顶条/左边条分组；进度条、对比条、图例多用几色；提示带可按橙（结论）/蓝（信息）/琥珀（警告）换左条色。允许一块重点面板用 10%~12% 角色色淡底（`color-mix` 混入 `var(--vcp-surface)`），面板内长句正文仍用墨色三级。
- **防乱三条**：长句正文保持墨色三级（句中可点亮 2~4 个关键词或数值）；同类角色复用同色，不逐行轮换，不为凑色染无意义装饰；浅亮实色填充仍只用 `--vcp-orange-fill` / `--vcp-lime-fill` 且字色 `#0A0908`，不用彩色字压高饱和大色块。
- **淡色底芯片配方**：`background:var(--vcp-chip);background:color-mix(in srgb,var(--vcp-accent-violet) 18%,transparent);color:var(--vcp-accent-violet);padding:1px 7px;font-size:11px;font-weight:600`（15%~20% 淡底均可；把两处 violet 同步换成当前角色变量，`--vcp-chip` 作回退底）。
- **改色别撞 `!important`**：引擎会给 `<style>` 里的 `color` 自动追加 `!important`（用来压皮肤全局样式），若类规则（如 `.num`）已写 `color`，同元素上的普通行内 `style="color:..."` 会失效。给读数改色请用不设 `color` 的类（继承根字色兜底），或在内层 `<span style="color:var(--vcp-accent-blue,#7CC7EE)">98.4%</span>` 上直接上色。

| 变量 | 暗 / 亮 hex | 语义角色（积极使用，同屏 3~6 种角色色亦可） |
| --- | --- | --- |
| `--vcp-accent-primary` | `#FF9A3D` / `#964600` | 叙事主色：核心结论、关键行动、提示带左条、标题方标 |
| `--vcp-accent-blue` | `#7CC7EE` / `#0B5E82` | 数据指标、关键读数/重点数值、带下划线链接与信息强调 |
| `--vcp-accent-violet` | `#C3A6FF` / `#5B3FA8` | 分类标签、模块归属、分组标记（淡色底小芯片最稳） |
| `--vcp-accent-amber` | `#E8C547` / `#7A5200` | 参数阈值、注意提示、待确认/待定项与警告标记 |
| `--vcp-accent-lime` | `#B4E83A` / `#4E6A06` | 真实的通过、正常、在线与正向趋势（代码字符串高亮另算） |
| `--vcp-accent-coral` | `#FF7A6E` / `#B42318` | 真实的失败、异常、风险、负向趋势与超标读数（与 `--vcp-danger` 同色） |

- **实色填充纪律**：实心填充块只用 `var(--vcp-orange-fill)`（暗 `#FF8A1F` / 亮 `#FF7B01`）或 `var(--vcp-lime-fill)`（暗 `#B4E83A` / 亮 `#A6DB24`），其上文字一律 `#0A0908`；其余彩色只作文字色或小细线，不拿彩色字压彩色底。

## 字体与几何母题

- **字体**：标题 `Lanxi-HeiTiBold`（内置自动注册，英文大标题可叠 "RL Montserrat"）；正文 "RL Inter", Lanxi-HeiTi, "Noto Sans SC", "Microsoft YaHei UI", sans-serif；编号/标签/代码/数字 "JetBrains Mono", monospace。数字加 `font-variant-numeric: tabular-nums`。
- **直角与双极线**：根容器与面板 `border-radius:0`（引擎对 rhine-lab 默认 0px），外框用 `1px solid var(--vcp-border)`，内部 1px 分隔用更细的 `var(--vcp-line)`，两档线宽同宽、明度分强弱，不叠阴影。
- **四角定位标（可选）**：标准卡可在根容器（`position:relative`）四角放 4 个真实 `<i>` 元素绝对定位：9px 边长、2px 边色 `var(--vcp-border-strong)`。不要用 CSS 伪元素画角标——渲染层安全过滤器会剥离伪元素内容声明，装饰直接消失；也不写 emoji。
- **双档容器**：
  - **A 标准卡（默认）**：外框 `1px solid var(--vcp-border)` + 内部 `var(--vcp-line)` 分隔，适合结构化数据、对比、代码与多模块内容，可配微弱网格眉带。
  - **B 轻刊头卡**：短问答、两三句话或纯文字说明时用。根仍写 `data-vcp-preset="rhine-lab"`，但内联必须显式写 `border:0;background:transparent`（否则引擎基座会补默认外框与纸底），顶部用「48px 宽 3px 橙条 + 1px `var(--vcp-line)` 细线」刊头接标题正文，不加档案框。
- **诚实元信息**：档案眉条可选，不编造档案编号（不写虚构的 `FILE NO. RL-XXXX`，需要标识时写真实模块名/主题词）；状态词只写真实状态——真在跑才写 `RUNNING`，已完成写真实的 `PASS` / `通过` 或 `FAIL` 结果，不要写假 `RUNNING`。
- **∞ 标识（可选）**：小尺寸内联 SVG 作标识（必须带 `width`/`height`/`viewBox`）：

```html
<svg width="34" height="16" viewBox="60 70 970 455" aria-hidden="true"><path fill="currentColor" d="M527.5 297L656.3 176A166 166 0 1 1 656.3 418L398.7 176A166 166 0 1 0 398.7 418Z"/></svg>
```

- **斜纹点缀（可选）**：警示/实验标签小底纹可用 `repeating-linear-gradient(-45deg,var(--vcp-hatch,transparent) 0 4px,transparent 4px 8px)`，面积限一小块。

## 基础组件规范

- **行内 code 芯片**：`<code>` 配 `font-family:"JetBrains Mono",monospace;font-size:.88em;padding:1px 5px;background:var(--vcp-chip)`，字色继承墨色（不写彩色字底）。
- **横线表（无竖线）**：外层套 `<div style="overflow-x:auto">` 负责横向滚动；`table` 写 `display:table;width:100%;border-collapse:collapse;border-top:2px solid var(--vcp-text-primary);border-bottom:1px solid var(--vcp-line)`（引擎 guard 默认补 `display:table`、限宽与单元格 `overflow-wrap:anywhere`，模型显式写更稳妥）；`th` 写 `padding:7px 10px;font-weight:400;color:var(--vcp-text-muted);border-bottom:1px solid var(--vcp-line)`，`td` 写 `padding:8px 10px;border-bottom:1px solid var(--vcp-line)`，数值列右对齐 + `tabular-nums`。确需不换行的短编号列可给该 `td` 写 `white-space:nowrap`（引擎会补 `max-width:40em` 与裁剪）。
- **提示带**：`border-left:2px solid var(--vcp-accent-primary);background:var(--vcp-surface-alt);padding:9px 12px`，内部文字用 `--vcp-text-primary` / `--vcp-text-secondary`。
- **链接**：`color:var(--vcp-accent-blue);text-decoration:underline;text-underline-offset:3px`。
- **按钮**：主按钮 `background:var(--vcp-orange-fill);color:#0A0908;border:1px solid transparent;padding:6px 14px`，次按钮透明底 `background:transparent;color:var(--vcp-text-primary);border:1px solid var(--vcp-border);padding:6px 14px`；卡内 `<style>` 写 `:hover` 与 `:focus-visible{outline:2px solid var(--vcp-accent-primary);outline-offset:2px}`（选择器一律带 `#vcp-root` 前缀），交互只走 `onclick="input('...')"`。
- **代码文件名眉条**：`pre` 外可套一个 `1px solid var(--vcp-line)` 边框容器，顶部放一行文件名眉条（`background:var(--vcp-surface-alt);font-family:monospace;font-size:11px;padding:5px 12px;border-bottom:1px solid var(--vcp-line)`），文件名写真实文件名或语言名，不编造。
- **可选借件（非必用，一卡最多挑一两样）**：
  - 一枚小型反白墨标：`background:var(--vcp-text-primary);color:var(--vcp-base);padding:2px 7px;font-size:10px;font-weight:700`（只做小标签，禁整栏白块）。
  - 阈值标尺 SVG：带 `<pattern>` 斜纹安全区的内联标尺（`<pattern>` 的 `id` 加本卡独有前缀避免跨卡撞 id，`pattern` 不被禁用，避开伪元素声明即可）。
  - 规格行点引导线：标签与数值之间放 `<span style="flex:1;border-bottom:1px dotted var(--vcp-border-strong)"></span>`（父行用 flex 但不加 `flex-wrap:wrap`）。

## 代码高亮规则（自动，不手写 span）

- 直接写 `<pre style="background:var(--vcp-code-bg,#141413);color:var(--vcp-code-text,#DFDDD8);border:1px solid var(--vcp-line,#353432);padding:12px 14px;overflow:auto;font-family:monospace;font-size:12.5px;line-height:1.65"><code class="language-js">…</code></pre>`（外层推荐 1px `var(--vcp-line)` 边框，兜底可用 `#4A4946`）。亮色把兜底 hex 换成 `#ECEAE4` / `#0A0908`。
- **必须**满足：外层是 `pre`、内层 `code` 带 `class="language-x"`（支持 js/ts/python/rust/go/cpp/bash/sql/json/yaml 等）、`code` 内不预包 `span`、尖括号转义为 `&lt;` `&gt;`。
- 渲染层识别到卡片带 `data-vcp-preset="rhine-lab"` 或挂载后残留的 `--vcp-accent-lime` 变量或 `data-vcp-code="rhine"` 时，自动使用莱茵六色 token 色板（暗：注释 `#8F8D88`、字符串 `#B4E83A`、数字 `#7CC7EE`、关键字 `#FF9A3D`、类型 `#C3A6FF`、字面量 `#FF7A6E`、预处理 `#E8C547`；亮：对应深一档 `#5F605D/#4E6A06/#0B5E82/#964600/#5B3FA8/#B42318/#7A5200`）。底色按真实合成亮度自动选亮/暗套，深底上不会落亮色低对比 token。

## 骨架示例（可直接复制改内容）

### A 标准卡骨架（暗色默认）

```html
<div id="vcp-root" data-vcp-preset="rhine-lab" style="position:relative;background:var(--vcp-base,#1F1F1E);color:var(--vcp-text-primary,#DFDDD8);font-family:RL Inter,Lanxi-HeiTi,sans-serif;font-size:14px;line-height:1.65;padding:22px 24px;box-sizing:border-box">
<style>
#vcp-root{border:1px solid var(--vcp-border,#4A4946);border-radius:0}
#vcp-root .hd{display:flex;justify-content:space-between;align-items:center;font-family:"JetBrains Mono",monospace;font-size:11px;letter-spacing:1px;color:var(--vcp-text-muted,#8F8D88);border-bottom:1px solid var(--vcp-line,#353432);padding-bottom:9px;margin-bottom:14px}
#vcp-root h2{margin:0 0 8px;font-family:Lanxi-HeiTiBold,sans-serif;font-size:20px;line-height:1.3;color:var(--vcp-text-primary,#DFDDD8)}
#vcp-root p{margin:0 0 12px;color:var(--vcp-text-secondary,#BDBBB6)}
#vcp-root .metrics{display:flex;border-top:1px solid var(--vcp-line,#353432);border-bottom:1px solid var(--vcp-line,#353432);margin-bottom:14px}
#vcp-root .m{flex:1;padding:10px 12px;border-right:1px solid var(--vcp-line,#353432)}
#vcp-root .m:last-child{border-right:0}
#vcp-root .num{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}
#vcp-root .callout{border-left:2px solid var(--vcp-accent-primary,#FF9A3D);background:var(--vcp-surface-alt,#1A1A19);padding:9px 12px;margin-bottom:14px}
#vcp-root .tbl{width:100%;border-collapse:collapse;border-top:2px solid var(--vcp-text-primary,#DFDDD8);border-bottom:1px solid var(--vcp-line,#353432);margin-bottom:14px}
#vcp-root .tbl th{padding:7px 10px;font-weight:400;text-align:left;color:var(--vcp-text-muted,#8F8D88);border-bottom:1px solid var(--vcp-line,#353432)}
#vcp-root .tbl td{padding:8px 10px;border-bottom:1px solid var(--vcp-line,#353432)}
#vcp-root .r{text-align:right;font-variant-numeric:tabular-nums}
#vcp-root .codebox{border:1px solid var(--vcp-line,#353432);margin-bottom:14px}
#vcp-root .fname{background:var(--vcp-surface-alt,#1A1A19);font-family:monospace;font-size:11px;padding:5px 12px;border-bottom:1px solid var(--vcp-line,#353432);color:var(--vcp-text-muted,#8F8D88)}
#vcp-root pre{margin:0;background:var(--vcp-code-bg,#141413);color:var(--vcp-text-primary,#DFDDD8);padding:12px 14px;overflow:auto;font-size:12.5px;line-height:1.6}
#vcp-root p code{font-family:"JetBrains Mono",monospace;font-size:.88em;padding:1px 5px;background:var(--vcp-chip,#2C2B29)}
#vcp-root .btn{font:inherit;font-size:13px;padding:6px 14px;cursor:pointer;border-radius:0;margin-right:8px}
#vcp-root .pri{background:var(--vcp-orange-fill,#FF8A1F);color:#0A0908;border:1px solid transparent}
#vcp-root .pri:hover{background:var(--vcp-accent-primary,#FF9A3D)}
#vcp-root .sec{background:transparent;color:var(--vcp-text-primary,#DFDDD8);border:1px solid var(--vcp-border,#4A4946)}
#vcp-root .sec:hover{background:var(--vcp-surface-alt,#1A1A19)}
#vcp-root .btn:focus-visible{outline:2px solid var(--vcp-accent-primary,#FF9A3D);outline-offset:2px}
</style>
<i style="position:absolute;top:0;left:0;width:9px;height:9px;border-top:2px solid var(--vcp-border-strong,#8F8D88);border-left:2px solid var(--vcp-border-strong,#8F8D88)"></i>
<i style="position:absolute;top:0;right:0;width:9px;height:9px;border-top:2px solid var(--vcp-border-strong,#8F8D88);border-right:2px solid var(--vcp-border-strong,#8F8D88)"></i>
<i style="position:absolute;bottom:0;left:0;width:9px;height:9px;border-bottom:2px solid var(--vcp-border-strong,#8F8D88);border-left:2px solid var(--vcp-border-strong,#8F8D88)"></i>
<i style="position:absolute;bottom:0;right:0;width:9px;height:9px;border-bottom:2px solid var(--vcp-border-strong,#8F8D88);border-right:2px solid var(--vcp-border-strong,#8F8D88)"></i>
<div class="hd"><span>RHINE LAB · 回路校准</span><span style="padding:1px 7px;font-size:11px;font-weight:600;background:var(--vcp-chip,#2C2B29);background:color-mix(in srgb,var(--vcp-accent-violet) 15%,transparent);color:var(--vcp-accent-violet,#C3A6FF)">回路 A</span></div>
<h2>主回路已校准，冷却支路待复测</h2>
<p>校准脚本 <code>calibrate.ts</code> 跑完主回路，支路压差结果如下，明细见下表。</p>
<div class="metrics"><div class="m"><div style="font-size:11px;color:var(--vcp-text-muted,#8F8D88)">同步率</div><div class="num" style="color:var(--vcp-accent-blue,#7CC7EE)">98.4%</div></div><div class="m"><div style="font-size:11px;color:var(--vcp-text-muted,#8F8D88)">通过项</div><div class="num">42/42</div><span style="color:var(--vcp-accent-lime,#B4E83A);font-size:12px">通过</span></div></div>
<div class="callout"><span style="color:var(--vcp-accent-primary,#FF9A3D);font-weight:600">核心结论</span>：主回路达标，下一步只需复测<span style="color:var(--vcp-accent-amber,#E8C547);font-weight:600">冷却支路</span>。</div>
<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>参数</th><th class="r">阈值</th><th class="r">实测</th></tr></thead><tbody><tr><td>主回路同步率</td><td class="r">≥ 95%</td><td class="r">98.4%</td></tr><tr><td>支路压差 kPa</td><td class="r">≤ 12.0</td><td class="r">11.8</td></tr></tbody></table></div>
<div class="codebox"><div class="fname">calibrate.ts</div><pre><code class="language-ts">export function calibrate(threshold: number = 0.85): boolean {
  return threshold &lt; 1
}</code></pre></div>
<div><button class="btn pri" onclick="input('复测冷却支路')">复测支路</button><button class="btn sec" onclick="input('导出校准报告')">导出报告</button></div>
</div>
```

### B 短答轻刊头骨架（短问答 / 两三句话）

```html
<div id="vcp-root" data-vcp-preset="rhine-lab" style="border:0;background:transparent;color:var(--vcp-text-primary,#DFDDD8);font-family:RL Inter,Lanxi-HeiTi,sans-serif;font-size:14px;line-height:1.65;padding:4px 2px 10px;box-sizing:border-box">
<style>
#vcp-root{border-radius:0}
#vcp-root .mast{display:flex;align-items:center;gap:10px;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--vcp-line,#353432)}
#vcp-root .bar48{width:48px;height:3px;background:var(--vcp-accent-primary,#FF9A3D);flex:none}
#vcp-root h2{margin:0;font-family:Lanxi-HeiTiBold,sans-serif;font-size:17px;line-height:1.3;color:var(--vcp-text-primary,#DFDDD8)}
#vcp-root p{margin:0 0 10px;color:var(--vcp-text-primary,#DFDDD8)}
#vcp-root code{font-family:"JetBrains Mono",monospace;font-size:.88em;padding:1px 5px;background:var(--vcp-chip,#2C2B29)}
#vcp-root .more{color:var(--vcp-accent-blue,#7CC7EE);text-decoration:underline;text-underline-offset:3px;background:transparent;border:0;padding:0;font:inherit;cursor:pointer}
#vcp-root .more:focus-visible{outline:2px solid var(--vcp-accent-primary,#FF9A3D);outline-offset:2px}
</style>
<div class="mast"><span class="bar48"></span><h2>结论</h2></div>
<p>直接运行 <code>npm run build</code> 即可产出产物，无需额外改配置。完整步骤可继续展开。</p>
<button class="more" onclick="input('展开完整构建步骤')">查看完整步骤</button>
</div>
```

## 亮色切换说明

亮色版本只需改根容器：加 `data-vcp-mode="light"`，根行内背景写 `background:var(--vcp-base,#F6F5F2)`、字色写 `color:var(--vcp-text-primary,#0A0908)`（不要写死 `#1F1F1E` 之类固定 hex，否则行内样式会压过引擎亮色变量）；`<pre>` 兜底背景用 `#ECEAE4`。其余 `var(--vcp-*)`（含 `--vcp-line` / `--vcp-border` / `--vcp-chip` / `--vcp-border-strong`）自动切换为亮色值，`data-vcp-mode` 属性由引擎保留在 DOM 上，卡内需要覆盖细节时可用 `#vcp-root[data-vcp-mode="light"]` 前缀选择器（轻刊头卡保持 `border:0;background:transparent` 不变）。
