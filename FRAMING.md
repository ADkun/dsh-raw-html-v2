# 故事装帧 · SVG 顶栏封面（FRAMING.md）

有叙事感的回复，可在 `vcp-root` 内第一个元素放一张内联 SVG 小顶栏封面：宽满卡片、高约 140-200px，让开篇像杂志封面一样有仪式感。只讲怎么实现，不规定长什么样；封面由你的人格和故事决定。

## 什么时候用

用在故事、小说、散文、书信、诗歌、游记、梦境、回忆，以及纪念日、生日信等重要告白。短回复、技术说明、数据、代码、命令、问答不用。删掉封面，正文语义必须完整成立。

长文（小说、散文、长篇叙事）见 `styles/header-framing.md`：SVG 融字头页、双区背景、长文字号法则。

## 先排正文，再画封面

正文自然段必须 `text-indent: 2em`；段距用 margin，不用空行；引文/强调框不缩进。正文排版先过关，封面只是加分项。

## 技术要点

- 位置：`vcp-root` 内第一个元素。
- 尺寸：`<svg viewBox="0 0 920 170" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;border-radius:12px;box-shadow:0 10px 26px rgba(0,0,0,.35);">`。viewBox 定比例，宽度撑满、高度自适应。
- 底与渐变：`<defs><linearGradient id="cover-xx" x1="0" y1="0" x2="0" y2="1">…</linearGradient></defs>` + `<rect width="920" height="170" fill="url(#cover-xx)"/>`。渐变 id 加 `cover-` 前缀。
- 插画：用 `<path>` / `<circle>` / `<rect>` / `<polygon>` 拼剪影，两三笔、低透明度当背景纹理。
- 标题：`<text x="460" y="…" text-anchor="middle">`；英文花体 `font-family:'Lanxi-GreatVibes'`，中文用衬线或 Lanxi 书法体；副题加大字距。底深用浅金/月白，底浅用深墨。
- 克制：SVG 视觉元素 ≤40 行，整帖视觉层 ≤200 行；不加 `<animate>`。
- 安全：SVG 内不嵌 `<image>` 外链、`<script>`、`<foreignObject>`，不引用外部资源。
- `vcp-root` 内禁空行；SVG 开标签尽量单行。

## 实现骨架（配色与元素要换成你的）

```html
<svg viewBox="0 0 920 170" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;border-radius:12px;box-shadow:0 10px 26px rgba(0,0,0,.35);">
<defs><linearGradient id="cover-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c3d33"/><stop offset="1" stop-color="#0d211c"/></linearGradient></defs>
<rect width="920" height="170" fill="url(#cover-a)"/>
<path d="M60 150 q 40 -8 80 0 t 80 0" fill="none" stroke="#d8c9a3" stroke-opacity="0.3" stroke-width="1.5"/>
<circle cx="460" cy="60" r="26" fill="none" stroke="#efd9a2" stroke-opacity="0.5" stroke-width="1.2"/>
<text x="460" y="98" text-anchor="middle" font-family="'Lanxi-GreatVibes',cursive" font-size="54" fill="#efd9a2">Your Title</text>
<text x="460" y="128" text-anchor="middle" font-family="Georgia,serif" font-size="11" letter-spacing="6" fill="#abc0ae">A SUBTITLE · 你的副题</text>
<line x1="40" y1="152" x2="880" y2="152" stroke="#efd9a2" stroke-opacity="0.35" stroke-width="1"/>
</svg>
```

思考时只构思方向与结构，不写出代码或原文。落笔后不再逐条自查，只确认按系统提示词不会崩。
