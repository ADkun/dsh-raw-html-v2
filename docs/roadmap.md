---
title: dsh-raw-html-v2 治理域 roadmap
owner: dsh-plugins
status: current
last_reviewed: 2026-12-12
---

# roadmap（未来意图的唯一受控出口）

只写「要成真什么、怎么算成真」，不写怎么做、不写进度。

## 在办
无。

## 已定待做
| 目标 | 验收判据 | 状态 | 关联 |
|---|---|---|---|
| 补真实 vcpEngineRender 集成断言 | 改真实 memo/heal 逻辑（保留源码正则）后测试仍能变红；现 [3][4][5] 为结构镜像 makeRenderer，仅 [6] 源码正则绑真实代码（对抗评审 F2） | approved | [testing-guide.md](testing-guide.md) |
| 深化·候选1 引擎 adapter（封 __vcpStable 5 处魔法串泄漏） | 对外只留语义 interface renderCard/healFonts/processMath/renderMermaid/warmup；源码不再出现裸 __vcpStable/_test/__vcpMath；有 stub 单测 | approved | [design.md](design.md) |
| 深化·候选2 cardShape 深 module（合并 7 处卡片形状判定、去重 asCardHtml/onlyCardTail 正则） | 切段与 DOM 后处理共用同一谓词 interface；删重复正则；有单测 | approved | [design.md](design.md) |

## 待决策
| 目标 | 验收判据 | 状态 | 关联 |
|---|---|---|---|
| 上游 v1 引擎 open-tag 复用守卫修正 | 先确认上游 v1 源渠道；引擎层修守卫后，多消息交错流式帧不再产生容器 id 与样式 uid 错位（复现脚本不再失配），或明确不修（客户端 vcpScopeOk 自检已兜底） | needs-decision | [design.md](design.md) |
| 流式自愈路径的脚本副作用 | 自愈调 render(rawHtml,false) 会走 flushTrustedScripts（流式 parseFrag 本已 flush 且去重）；需确认可信模式含 script 的卡在自愈路径是否需抑制脚本执行（对抗评审 F7） | needs-decision | [design.md](design.md) |
| 深化·候选4 cardRenderer 统一 slot 与后处理两条渲染路径 | 两条路径共用同一 interface，guard/修复在 implementation 内；后处理路径也受 font guard（依赖候选1 打底） | needs-decision | [design.md](design.md) |
| 深化·候选5 拆分 client.js 巨型闭包为深 module（先切 createSafeDomPost） | createSafeDomPost 可独立装载单测；apply 只做装配 | needs-decision | [design.md](design.md) |
| 深化·候选6 index.js 分层 styleRepo + promptBuilder | handleInner 退化为薄路由；repo/prompt 可单测 | needs-decision | [design.md](design.md) |

## 明确不做
| 目标 | 理由 |
|---|---|
| 直接手改 vendored v1 引擎状态机 | 第三方引擎，手改随上游更新复发且不可维护；客户端作用域自检对成因鲁棒，无需改引擎 |
