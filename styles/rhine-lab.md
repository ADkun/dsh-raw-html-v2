# 莱茵生命 · RHINE LAB（rhine-lab）

> 默认风格：当用户未指定其他风格时，VCP 卡片默认采用本风格（默认暗色，可切亮色）。本风格与「单一强调色」路线刻意相反——用六色相分工表达不同信息角色，同时守住墨色正文与高对比代码可读性。

> 继承【审美底线·公约】（见 styles/_BASELINE.md），以下只写差异化准则。

> 元信息：
> - 主义/流派：功能主义 / 工业档案与实验仪器（Rhine Lab 莱茵生命视觉体系）
> - 适用场景：技术分析、代码与工程审查、实验记录、数据仪表、进度与状态汇报、系统诊断、结构化总结——也是未指定风格时的通用默认
> - 标签：莱茵生命, 工业, 档案编号, 直角, 发丝线, 暖黑, 石灰纸面, 多色语义, 仪器感
> - 色板（暗色默认 · 亮色可选）：#1F1F1E #262625 #DFDDD8 #FF9A3D #B4E83A #7CC7EE #C3A6FF #FF7A6E
> - 字体：标题：Lanxi-HeiTiBold / RL Montserrat；副标题：RL Montserrat / Lanxi-HeiTi；正文：RL Inter / Lanxi-HeiTi；装饰：JetBrains Mono

## 这是什么（不是模板，是思路）

莱茵生命的视觉气质来自「实验室档案纸面 + 工业仪器读数」：暖黑或石灰纸底、近乎零圆角的直角几何、1px 发丝分隔线、档案编号与小方块状态标、克制的 ∞ 莫比乌斯符号，以及高辨识度的功能色。它的核心不是把整张卡涂成橙色，而是**让颜色承担语义分工**：橙色负责「需要注意的关键点」，荧光绿负责「活着/正常/通过」，冰蓝负责「数据与链接」，紫负责「分类与标签」，珊瑚红负责「错误与风险」，琥珀黄负责「参数与待定」。正文、标题、解释文字依然用中性墨色——多色只落在标签、数值、关键词、细线与色块上，因此既不单调，也不伤可读性。

## 明暗两套色板（全部文字角色对比度 ≥ 4.5:1）

根容器声明 `data-vcp-preset="rhine-lab"` 即由 `VCPColorEngine` 注入以下 `--vcp-*` 变量（暗色默认；加 `data-vcp-mode="light"` 切亮色）。子元素推荐写 `var(--vcp-xxx, 兜底hex)`，引擎未就绪时也能稳定成卡。

| 角色 | CSS 变量 | 暗色（默认） | 亮色 | 用途 |
| --- | --- | --- | --- | --- |
| 纸底 base | `--vcp-base` | `#1F1F1E` | `#F6F5F2` | 根容器背景（纸上一档 · 与 DSH 页底分开） |
| 卡面 sheet | `--vcp-surface` | `#262625` | `#FFFFFF` | 面板、信息块、表头衬底 |
| 次卡面 | `--vcp-surface-alt` | `#1A1A19` | `#EFEDE9` | 次级分区、交替行 |
| 代码底 | `--vcp-code-bg` | `#141413` | `#ECEAE4` | `pre` 背景（代码高亮按它选明暗） |
| 细线 | `--vcp-border` | `#62615D` | `#9A9893` | 1px 分隔线、表格线、卡片外框 |
| 强线 | `--vcp-border-strong` | `#8F8D88` | `#5F605D` | 强调分隔、选中框线 |
| 主墨 | `--vcp-text-primary` | `#DFDDD8` | `#0A0908` | 标题与正文（对比度 > 12） |
| 次墨 | `--vcp-text-secondary` | `#BDBBB6` | `#3A3936` | 说明段、次级正文（> 7） |
| 弱墨 | `--vcp-text-muted` | `#8F8D88` | `#5F605D` | 注释、编号、来源行（≥ 4.9） |

## 六色语义分工（重点不单调的核心规则）

同一张卡里按内容角色同时出现 3~5 种语义色是**正常且推荐**的；克制体现在「面积小、只染重点」，而不是「全卡一色」。

| 语义色 | CSS 变量（暗 / 亮 hex） | 分配给它什么 | 不要给它什么 |
| --- | --- | --- | --- |
| 莱茵橙 | `--vcp-accent-primary`（`#FF9A3D` / `#964600`） | 核心结论、关键警示、待办行动、标题前的小方标 | 整段正文、全部标题 |
| 荧光绿 | `--vcp-accent-lime`（`#B4E83A` / `#4E6A06`） | 运行正常、测试通过、在线状态、增长指标、字符串 | 普通正文 |
| 仪器蓝 | `--vcp-accent-blue`（`#7CC7EE` / `#0B5E82`） | 数据指标、数值读数、引用与链接、信息提示 | 报错信息 |
| 档案紫 | `--vcp-accent-violet`（`#C3A6FF` / `#5B3FA8`） | 分类 chip、模块/分组标签、版本或元数据标记 | 错误与警告 |
| 珊瑚红 | `--vcp-accent-coral`（`#FF7A6E` / `#B42318`） | 失败、异常、负数/下降、危险操作（与 `--vcp-danger` 同色） | 普通强调 |
| 琥珀黄 | `--vcp-accent-amber`（`#E8C547` / `#7A5200`） | 参数名、常量、待确认状态、中间态提示 | 已通过状态 |

- **实色填充纪律**：实心色块只用 `var(--vcp-orange-fill)`（暗 `#FF8A1F` / 亮 `#FF7B01`）或 `var(--vcp-lime-fill)`（暗 `#B4E83A` / 亮 `#A6DB24`），其上文字一律 `#0A0908`（近黑，对比度 > 8）；其余彩色只作「文字色 / 1px 线色 / 小方块色」，不要拿彩色字压彩色底。
- **墨色承载 85% 文本**：段落、列表解释句用 `--vcp-text-primary` 或 `--vcp-text-secondary`，彩色只标关键词或数值，确保一眼扫读不累。

## 字体与几何母题

- **字体**：标题 `Lanxi-HeiTiBold`（内置自动注册，英文大标题可叠 "RL Montserrat"）；正文 "RL Inter", Lanxi-HeiTi, "Noto Sans SC", "Microsoft YaHei UI", sans-serif；编号/标签/代码 "JetBrains Mono", monospace。数字加 `font-variant-numeric: tabular-nums`。注意："RL Montserrat" / "RL Inter" 由莱茵生命皮肤提供（未装该皮肤时自动回退到后方的 Lanxi 与系统字体，版式不崩）。
- **直角与发丝线**：根容器与面板 `border-radius: 0`（声明 `data-vcp-preset="rhine-lab"` 后引擎基座默认就是 `0px`），外框 `1px solid var(--vcp-border)`，分区靠 1px 横线与 8/12/16px 留白，不叠阴影。
- **档案顶栏**：卡顶一行小字：小方块元素 + `RHINE LAB` + `FILE NO. RL-XXXX` + 右侧状态词（用对应语义色），下方 1px 线。
- **∞ 标识**：小尺寸内联 SVG 作标识（必须带 `width`/`height`/`viewBox`）：

```html
<svg width="34" height="16" viewBox="60 70 970 455" aria-hidden="true"><path fill="currentColor" d="M527.5 297L656.3 176A166 166 0 1 1 656.3 418L398.7 176A166 166 0 1 0 398.7 418Z"/></svg>
```

- **斜纹点缀（可选）**：警示/实验标签底可用 `repeating-linear-gradient(-45deg,var(--vcp-hatch,transparent) 0 4px,transparent 4px 8px)`；面积限一小块。
- **装饰禁令**：不要用 `content:` 伪元素画方块或角标——渲染层安全过滤器会删除所有 `content:` 声明，装饰直接消失。一律写真实 `<span>` 或 `<i>` 方块元素（设 `display:inline-block;width:6px;height:6px`），也不写 emoji（用内联 SVG 或小色块）。

## 代码高亮规则（自动，不手写 span）

- 直接写 `<pre style="background:var(--vcp-code-bg,#141413);color:var(--vcp-code-text,#DFDDD8);border:1px solid var(--vcp-border,#62615D);padding:12px 14px;overflow:auto;font-family:monospace;font-size:12.5px;line-height:1.65"><code class="language-js">…</code></pre>`。亮色把兜底 hex 换成 `#ECEAE4` / `#0A0908`。
- **必须**满足：外层是 `pre`、内层 `code` 带 `class="language-x"`（支持 js/ts/python/rust/go/cpp/bash/sql/json/yaml 等）、`code` 内不预包 `span`、尖括号转义为 `&lt;` `&gt;`。
- 渲染层识别到卡片带 `data-vcp-preset="rhine-lab"`（含挂载后残留的 `--vcp-accent-lime` 变量）或 `data-vcp-code="rhine"` 时，自动使用莱茵六色 token 色板（暗：注释 `#8F8D88`、字符串 `#B4E83A`、数字 `#7CC7EE`、关键字 `#FF9A3D`、类型 `#C3A6FF`、字面量 `#FF7A6E`、预处理 `#E8C547`；亮：对应深一档 `#5F605D/#4E6A06/#0B5E82/#964600/#5B3FA8/#B42318/#7A5200`）。底色按真实合成亮度自动选亮/暗套，深底上不会落亮色低对比 token。

## 最小可复用骨架（暗色默认）

```html
<div id="vcp-root" data-vcp-preset="rhine-lab" style="background:#1F1F1E;color:#DFDDD8;font-family:'JetBrains Maple Mono',sans-serif;font-size:14px;line-height:1.7;padding:24px 26px;box-sizing:border-box;border:1px solid #62615D">
<style>
#vcp-root{font-family:"RL Inter",Lanxi-HeiTi,"Noto Sans SC","Microsoft YaHei UI",sans-serif;border-radius:0}
#vcp-root .bar{display:flex;justify-content:space-between;align-items:center;font-family:"JetBrains Mono",monospace;font-size:11px;letter-spacing:1px;color:var(--vcp-text-muted,#8F8D88);border-bottom:1px solid var(--vcp-border,#62615D);padding-bottom:10px;margin-bottom:16px}
#vcp-root .sq{display:inline-block;width:7px;height:7px;background:var(--vcp-accent-lime,#B4E83A);margin-right:8px;vertical-align:middle}
#vcp-root h2{margin:0 0 6px;font-family:Lanxi-HeiTiBold,"RL Montserrat",sans-serif;font-size:21px;line-height:1.3;color:var(--vcp-text-primary,#DFDDD8)}
#vcp-root p{margin:0 0 12px;color:var(--vcp-text-secondary,#BDBBB6)}
#vcp-root .tag{font-size:11px;padding:2px 7px;border:1px solid currentColor;margin-right:6px}
#vcp-root .grid{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--vcp-border,#62615D);margin-bottom:14px}
#vcp-root .cell{padding:10px 12px;border-right:1px solid var(--vcp-border,#62615D)}
#vcp-root .cell:last-child{border-right:none}
#vcp-root .num{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}
#vcp-root pre{margin:0;background:var(--vcp-code-bg,#141413);border:1px solid var(--vcp-border,#62615D);padding:12px 14px;overflow:auto;font-size:12.5px;line-height:1.6}
</style>
<div class="bar"><span><i class="sq"></i>FILE NO. RL-0427 · RHINE LAB</span><span style="color:var(--vcp-accent-lime,#B4E83A)">RUNNING</span></div>
<h2>单元同步率稳定，核心回路待校准</h2>
<p>本轮采样全部通过；<span style="color:var(--vcp-accent-coral,#FF7A6E)">冷却支路压差偏高</span>，建议下一周期调整阈值参数。</p>
<div class="grid"><div class="cell"><div style="font-size:11px;color:var(--vcp-text-muted,#8F8D88)">SYNC</div><div class="num" style="color:var(--vcp-accent-blue,#7CC7EE)">98.4%</div></div><div class="cell"><div style="font-size:11px;color:var(--vcp-text-muted,#8F8D88)">TESTS</div><div class="num" style="color:var(--vcp-accent-lime,#B4E83A)">42/42</div></div><div class="cell"><div style="font-size:11px;color:var(--vcp-text-muted,#8F8D88)">RISK</div><div class="num" style="color:var(--vcp-accent-coral,#FF7A6E)">+3.2%</div></div></div>
<div style="margin-bottom:12px"><span class="tag" style="color:var(--vcp-accent-violet,#C3A6FF)">MODULE-A</span><span class="tag" style="color:var(--vcp-accent-amber,#E8C547)">阈值 0.85</span></div>
<pre><code class="language-ts">export function calibrate(threshold: number = 0.85): boolean { // 校准入口
  return threshold &lt; 1 &amp;&amp; checkLoop(threshold)
}</code></pre>
</div>
```

亮色版本只需三处改动：根容器改为 `data-vcp-preset="rhine-lab" data-vcp-mode="light"`，根 style 背景/字色改为 `#F6F5F2` / `#0A0908`、边框 `#9A9893`；`<pre>` 兜底背景改 `#ECEAE4`。其余 `var(--vcp-*)` 自动切换为亮色高对比值。