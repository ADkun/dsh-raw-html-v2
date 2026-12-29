# 蓝汐 · 视觉设计系统（DESIGN.md）

> 写卡规则看系统提示词《VCP 视觉协议》。本文只放它之外的参考资料：字体资产、色板、中文排版、渲染边界与排查。

## 0. 字体资产

- 插件内置 26 款 Lanxi 字体，随包分发，`/fonts-v2/` 服务 `assets/fonts`。场景选型见 `styles/_FONTS.md`。
- 字族名直接写 `font-family:'Lanxi-…'`；子元素字体写在 `#vcp-root` 前缀的 class 规则里，不写行内 `font-family`。不要自建 `@font-face`。
- 内置字体已做子集（GB2312 一级 + 标点），无需本地生成。
- 授权：开源款遵循各自 OFL；`Lanxi-狂派手书` 为商用字体子集，商用分发先确认授权。
- 外置字体：`raw-html-v2.fontsRoot`（默认值见 `lib/index.js` 的 `DEFAULT_FONTS_ROOT`）与 `fontRoots`。模型不主动引用外置字体。

### 0.0 字体别名表（`parseFontAliasMap` 的运行时数据源）

| 领域 | font-family 名 | /fonts-v2/ 路径 | 体积 |
|---|---|---|---|
| 楷书 | `Lanxi-WenKai` | Lanxi-WenKai.woff2 | 883KB |
| 楷书·细 | `Lanxi-WenKaiLight` | Lanxi-WenKaiLight.woff2 | 921KB |
| 手写楷 | `Lanxi-MaShanZheng` | Lanxi-MaShanZheng.woff2 | 1.7MB |
| 黑体 | `Lanxi-HeiTi` | Lanxi-HeiTi.woff2 | 1.3MB |
| 黑体·细 | `Lanxi-HeiTiLight` | Lanxi-HeiTiLight.woff2 | 1.3MB |
| 黑体·粗 | `Lanxi-HeiTiBold` | Lanxi-HeiTiBold.woff2 | 1.4MB |
| 英文花体 | `Lanxi-GreatVibes` | Lanxi-GreatVibes.woff2 | 44KB |
| 宋体·正文（warm-minimal） | `Lanxi-可宋` | Lanxi-可宋.woff2 | 2.79MB |
| 宋体·标题 | `Lanxi-朗宋` | Lanxi-朗宋.woff2 | 2.05MB |
| 宋体·副题 | `Lanxi-品宋` | Lanxi-品宋.woff2 | 2.53MB |
| 宋体·颜韵 | `Lanxi-颜宋` | Lanxi-颜宋.woff2 | 2.37MB |
| 极细·空灵 | `Lanxi-静黑超细` | Lanxi-静黑超细.woff2 | 1.39MB |
| 黑体·几何 | `Lanxi-点黑` | Lanxi-点黑.woff2 | 1.92MB |
| 冲击·超粗 | `Lanxi-超粗黑` | Lanxi-超粗黑.woff2 | 0.73MB |
| 可爱·卡通 | `Lanxi-卡通` | Lanxi-卡通.woff2 | 1.17MB |
| 可爱·手绘 | `Lanxi-叮叮` | Lanxi-叮叮.woff2 | 4.21MB |
| 可爱·萌系 | `Lanxi-喵喵` | Lanxi-喵喵.woff2 | 2.88MB |
| 手写·文人 | `Lanxi-春兰茅坤` | Lanxi-春兰茅坤.woff2 | 1.73MB |
| 书法·行书（刊头首选） | `Lanxi-鱼尾行书` | Lanxi-鱼尾行书.woff2 | 3.70MB |
| 书法·江湖 | `Lanxi-狂侠体` | Lanxi-狂侠体.woff2 | 3.57MB |
| 少女·手写日记（仅手账场景） | `Lanxi-暗恋初夏` | Lanxi-暗恋初夏.woff2 | 3.25MB |
| 少女·标题俏皮（仅手账场景） | `Lanxi-秀英体` | Lanxi-秀英体.woff2 | 1.82MB |
| 少女·软萌（仅手账场景） | `Lanxi-初心少女` | Lanxi-初心少女.woff2 | 1.46MB |
| 少女·童趣（仅手账场景） | `Lanxi-丫丫体` | Lanxi-丫丫体.woff2 | 1.65MB |
| 繁体·行书（须配繁体内容） | `Lanxi-鱼尾行书繁` | Lanxi-鱼尾行书繁.woff2 | 7.64MB |
| 书法·狂草 | `Lanxi-狂派手书` | 新增-2026-08-28/Aa狂派手书.woff2 | 10.2MB |

## 1. 色板与声明式配色

- 四色系、选色与明度契约见 `EDITORIAL.md` §1；莱茵生命完整色板与骨架已内联于 `lib/index.js` 的 `buildRhineDefaultText` 常驻提示词。
- 根容器声明 `data-vcp-preset`，`VCPColorEngine` 自动生成整套 `--vcp-*` 变量和卡片基座（对比度闭环 ≥4.5:1）。常用变量：`--vcp-base` / `--vcp-surface` / `--vcp-border` / `--vcp-text-primary` / `--vcp-text-muted` / `--vcp-accent-primary` / `--vcp-code-bg` / `--vcp-danger`。
- 预设：`rhine-lab`（默认卡片风格）/ `editorial` / `chiaroscuro` / `fauvism` / `cyberpunk` / `wabi_sabi`；人格 `cyber-hacker` / `jiangnan-scholar` / `void-prophet`。
- 自定义属性：`data-vcp-mode="dark|light"`、`data-vcp-soul="色温,愉悦,激惹,熵"`、`data-vcp-accent="#hex|角度"`。引擎未就绪时根容器自带内联 style 兜底。
- `rhine-lab` 另发 `--vcp-surface-alt` / `--vcp-line` / `--vcp-chip` / `--vcp-border-strong` / `--vcp-text-secondary` 与六色强调变量（主色统领与积极语义辅色纪律、全量 hex 兜底与 A/B 骨架均内联在 `buildRhineDefaultText`）；实色块用 `--vcp-orange-fill` / `--vcp-lime-fill`（字色 `#0A0908`）。原 `styles/rhine-lab.md` 已并入常驻提示词并删除。

## 2. 中文排版

- 首行缩进：正文自然段 `text-indent: 2em`；段间靠缩进不靠空行。
- 字号阶梯：正文 14-15px；小标题 18-20px；大标题 22-24px。
- 字级区分度：主标题 > 副标题 > 正文 > 后记 > 装饰，逐级递减；主/副/正文三大类要有字体区分，标题用楷书/衬线/艺术字，正文用系统无衬线，数字 `tabular-nums`。
- 行距：正文 1.6-1.8；标题 1.2-1.35。对齐：正文两端对齐，中文正文不居中（标题/诗歌除外）。
- 标点：全角中文标点，弯引号「」『』优先。字距：正文不加，标题可加 0.5-2px。
- 背题孤行：小标题与后段同块；正文避免孤行。中西混排：英文/数字半角，中西文间加空格。

## 3. 动笔三问

动笔三问见 `BREATH.md`。

## 4. 安全铁律与边界

常驻硬规则以系统提示词为准；这里补排查细节：

- 输出纪律（最高优先级）：视觉直接输出 HTML 到正文——唯一交付方式；禁止写 .html 文件丢路径（用户明确要求存档除外，正文仍须同步呈现核心内容）。
- vcp-root 内禁空行（`\n\n`）；卡前必空行，否则「文字 + 开标签」会被并进同一段当文本吐出。
- 根容器 `display:block;width:100%;box-sizing:border-box;overflow:hidden`。`<style>` 每条规则独立一行，行间无空行，禁超长单行。
- 开标签不要写平色 background 再在 style 写渐变：内联平色会压住 style 渐变。渐变要么全内联，要么全进 style。
- 流式三规则：开标签后紧贴首元素；style 在开标签后、内容前；子块少换行。
- 深容器内 code/徽章/按钮也走深色，禁白块抢戏。
- 皮肤会给全局字体/字号注入 `!important`。类选择器一律 `#vcp-root` 前缀；仍被压时改内联 `style` 或 `transform:scale`+`transform-origin:left center`。没写 font-size 的 span 只有继承值，渲染层会按属性把未声明的字族/字号/字重/行高/字距锁为 inherit。
- style 写完若样式未收录、公式/Mermaid 未渲染，渲染层在结束时自动补跑（style touch → processMath → 字体链/SVG 自愈 → 健康自检）。console 的 `F8` / `F8b` 警告是自愈信号。

## 5. 交互元素

见 `VCP-INTERACTIONS.md`。

## 6. 故事装帧

见 `FRAMING.md`。

## 7. 引擎与渲染层边界

- `assets/vendor/vcp-engine-v1.js` 由前端运行时 XHR 加载，改动刷新即生效；`lib/client.js`、`lib/index.js` 改动需重启 dsh web。
- 同屏多条消息各自作用域化（`vcp-msg-N`）；全局函数用 `closest('[id^="vcp-msg-"]')` 隔离，可安全同名。
- 结算复用缓存 `vcpSettleMemo` 会在无感固化时复用上帧元素；健康自检异常时清缓存并全量重渲。
