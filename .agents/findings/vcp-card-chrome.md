---
kind: finding
status: confirmed
topic: vcp-card-chrome
sources: assets/vendor/vcp-engine-v1.js render() 的 else 分支（F.outer 提交处，2026-12-28 修复）；tests/card-chrome.test.mjs；用户 2026-12-28 截图（末条回复卡变黑白）+ 会话日志中该卡原文；docs/design.md I8
updated: 2026-12-28
---

**结论**：回复结束后整卡变黑白、刷新（或切会话）才恢复，根因在引擎流式增量路径漏掉卡根基座注入：`render()` 在 `F.open` 为空且卡已完整时把整卡当「顶层闭合块」走 `parseFrag` 直出（`F.outer`），不经 `injectRootChrome`，卡根元素没有 `--vcp-*` 色板变量、也没有 `applyRootGuard` 的 `max-width:920px` 版心；该「裸根」又被客户端 settle 复用缓存（`settleCache`）当成可复用上帧元素冻结，React 对同一 DOM 做 style diff 时把首帧写过的内联 `--vcp-*` 删掉 → 卡色瞬间消失。.

**证据链**：
- 截图逐像素：坏卡（页面底部、末条回复）背景是 `#1F1F1E`（根内联兜底），但整幅无 `#FF9A3D` 橙、无 `#62615D` 描边、卡宽 956px（> 920px 版心）；同屏上一张卡描边 `#62615D`、宽 920px、有语义色 → 坏的是「色板变量 + 版心」缺失，不是 `<style>` 没生效（`.bar` 的字距/字号仍在）。
- 该卡原文（会话日志）：根容器只有 `data-vcp-preset="rhine-lab"` + 内联 background/color，色板全靠引擎注入，子元素写 `var(--vcp-*)` 无兜底 hex。
- 复现：tests/card-chrome.test.mjs 场景 [3]（空引擎状态 + 完整卡 + streaming=true）与 [4]（他卡非流式渲染重置引擎 F 后本卡下一流式帧）修复前卡根 `--vcp-base` 缺失、无 maxWidth。

**为什么偶现**：只在「该流式帧到达时引擎 F 为空 + 卡已完整」时触发——另一条消息的卡渲染（memo 失配/LRU 逐出）、闭合帧自身 `fullRender` 后的下一帧、或首帧就是整卡。命中后 `settleCache` 把裸根当有效缓存复用，settle 帧内容一致即冻结，直到刷新（整串 fullRender）或换会话（新 scope 键、memo 未命中）才重走 `injectRootChrome`。

**修复**：`render()` 的 else 分支在 `commit(r.outer, F.outer)` 之后对新增的顶层闭合块逐个 `injectRootChrome(el)`（与 fullRender / 流式 open 分支同源）。

**复核方式**：`node tests/card-chrome.test.mjs`（9 断言：对照 2 + 核心回归 3 + 源码接线 + 变异反证——把 outer 注入行去掉即重新丢色板）；全量 `tests/*.test.mjs` 19 套全绿；`node tools/check-docs.mjs .` ERROR 0。