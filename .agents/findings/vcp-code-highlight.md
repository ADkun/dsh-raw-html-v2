---
kind: finding
status: confirmed
topic: vcp-code-highlight
sources: lib/client.js v0.9.0（vcpHealCardCode / vcpHealCardRoot 的 useEffect 依赖）；2026-12-20 用户刷新复现 + 真机滚动验证
updated: 2026-12-20
---

**结论**：卡片代码高亮的调色板变量只在「热窗升级成真卡」后才会写——heal 的 useEffect 原只依赖 [streaming]：历史消息挂载先是 VcpLite 占位（无卡 DOM），IO 命中 setHot(true) 换真卡后 effect 不再跑 → `--vcp-tk-*` 变量没写 → token 继承字色，代码块仍是单色。修：依赖改 `[streaming, hot]`。

证据：真机 127.0.0.1:3080，滚动到该消息后 `code[data-vcp-tk]` 的 style 出现 7 个 `--vcp-tk-*` 变量；首个 token computed color = rgb(210,168,255)。机检：tests/code-highlight.test.mjs 断言源码含 `}, [streaming, hot])`。
