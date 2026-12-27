# dsh-raw-html-v2（VCP 视觉通感协议插件）

让 AI 在 DSH 对话正文中直接输出裸 HTML，渲染成视觉卡片（卡片 / KaTeX / Mermaid / SVG / 内置字体）。前端走官方 `conversation.chat.node` / `assistant-step` 槽位，渲染复用 `assets/vendor/vcp-engine-v1.js`。

## 安装

```bash
# 本地目录（开发/本机）
dsh plugin --profile web add <本包路径>
# 或打包 tarball 后安装
npm pack
dsh plugin --profile web add dsh-raw-html-v2-<version>.tgz
```

安装后重启 dsh web，并刷新页面。marketplace / npm 发布后：`dsh plugin --profile web add <npm 包名或 owner/repo>`。

内置字体随 `assets/fonts` 分发（26 款，`/fonts-v2/` 服务，离线可用）。外置字体可在 DSH 设置 `raw-html-v2` 的 `fontsRoot` / `fontRoots` 配置。

## 使用

1. 点输入框旁「</>」，开启「渲染 HTML」。
2. AI 按注入的《VCP 视觉协议》在正文直接输出 `<div id="vcp-root">…</div>`，渲染器边流式输出边渲染。
3. 卡片内 `onclick="input('...')"`、KaTeX、Mermaid 均可用；卡片 hover 可「⤓ 下载 HTML」。
4. 右下角「可信模式」开启后，卡片可放行 `<script>` 与自定义 onclick；关闭时只走原生 details/radio。
5. 「额外风格」开关（仅渲染开启时可用）会注入按需检索的风格库索引；默认只走莱茵生命主题。
6. 「渲染 VCP 卡（DOM 后处理）」默认开：Bot / 子代理界面把整段 vcp-root 卡渲染成卡片；可在设置面板关闭。
7. 会话很长时，只有可视区 + 两屏预取范围内的卡全量渲染，远处历史卡为占位，滚动进入自动升级。

## 目录

```
lib/index.js       Host 端：systemPrompt 注入 + 字体/vendor 服务 + loopback RPC
lib/client.js      浏览器端：开关 + input() 桥 + 可信模式 + assistant-step 接入
assets/vendor/     v1 渲染引擎与 VCPColorEngine；assets/fonts 内置字体
styles/            美学风格库（styles/_INDEX.md 入口）
tests/             回归套件
DESIGN.md          视觉设计系统参考
```

许可证：MIT。内置字体为开源授权（OFL 等）或作者自备字库子集，分发前请核对 `assets/fonts` 内条款。
