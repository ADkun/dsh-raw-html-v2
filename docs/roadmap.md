---
title: dsh-raw-html-v2 治理域 roadmap
owner: dsh-plugins
status: current
last_reviewed: 2026-12-28
---

# roadmap（未来意图的唯一受控出口）

只写「要成真什么、怎么算成真」，不写怎么做、不写进度。

## 在办
无。

## 已定待做
| 目标 | 验收判据 | 状态 | 关联 |
|---|---|---|---|
| 补真实 vcpEngineRender 集成断言 | 改真实 memo/heal 逻辑（保留源码正则）后测试仍能变红；当前结构镜像之外，至少一条源码正则直绑真实代码 | approved | [testing-guide.md](testing-guide.md) |

## 待决策
| 目标 | 验收判据 | 状态 | 关联 |
|---|---|---|---|
| 流式自愈路径的脚本副作用 | 自愈调 render(rawHtml,false) 会走 flushTrustedScripts（流式 parseFrag 本已 flush 且去重）；确认可信模式含 script 的卡在自愈路径是否需抑制脚本执行 | needs-decision | [design.md](design.md) |
| 拆分 client.js 巨型闭包 | 已拆 createSafeDomPost / createCardDownload / createAestheticViewer；余下 dock 与 refreshButton/onChange 共享样式常量，须一并搬迁才可切 | needs-decision | [design.md](design.md) |

## 明确不做
| 目标 | 理由 |
|---|---|
| 无 | — |
