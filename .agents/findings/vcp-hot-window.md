---
kind: finding
status: confirmed
topic: vcp-hot-window
sources: lib/client.js createHotWindow + MyAssistantView（2026-12-24）；tests/hot-window.test.mjs；真机 127.0.0.1:3080 滚动验收
updated: 2026-12-24
---

**结论**：滚到历史 VCP 卡仍停在「▦ VCP 视觉卡片 滚动到附近自动渲染」占位等价于 `hot` 恒为 false（历史消息 `isFull = streaming || hot || settleKeep`，settleKeep 恒 false）。`hot` 只由 IntersectionObserver 驱动，故根因是观察者生命周期：旧实现一次性 `useEffect([streaming])`，首跑若 `rootRef`/引擎段未就绪即永久 return，或节点后被替换（renderErr 恢复 / 上游 re-key / 历史重投影）仍绑已脱离文档的旧节点 → `onHot` 永真不了 → 永久占位、只有刷新（重挂重跑 effect）恢复。

**修复**：抽出 `createHotWindow` 深 module，`ensure(el)` 幂等自愈——每次保证观察者绑当前节点（变则 disconnect 旧再 observe 新、无根则 dispose），并在建观察者前做同步几何自检（预取窗口 `VCP_HOT_RADIUS` 内已落版立即 `onHot`，覆盖 IO 首采延迟/丢失、消除首屏占位帧）。`MyAssistantView` 以无依赖 `useEffect` 每 commit `ensure`、`[]` `useEffect` 卸载 `dispose`、`streaming` 走 ref。

**证据**：tests/hot-window.test.mjs（21 断言，含「换节点→旧观察者断开、新观察者 observe 新节点」核心回归；已反证旧一次性语义在此用例失败）；真机滚动历史卡即时展开、远处卡仍占位（性能不变）。设计真相见 docs/design.md「热窗控制器」I6/I7。
