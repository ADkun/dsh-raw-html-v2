---
title: dsh-raw-html-v2 测试指南
owner: dsh-plugins
status: current
last_reviewed: 2026-12-28
---

# dsh-raw-html-v2 测试指南

## 用例总表
作用域不变量（I1–I5）：I1–I4 落在 `tests/scope-selfcheck.test.mjs`，I5（memo 键消息级唯一）落在 `tests/settle-cache.test.mjs`。
热窗不变量（I6 自愈绑定 / I7 同步首屏）：落在 `tests/hot-window.test.mjs`。
卡根基座注入（I8 所有返回卡根的路径都经 injectRootChrome）：落在 `tests/card-chrome.test.mjs`。

| 用例ID | 对象 | 断言内容 | 对应不变量 | 载体 |
|---|---|---|---|---|
| T1 | vcpScopeOk | 容器#N + 样式#N → 一致(true) | I1 | [机检] |
| T2 | vcpScopeOk | 容器#N + 样式#M(N≠M) → 失配(false) | I1 | [机检] |
| T3 | vcpScopeOk | 仅容器无样式 → 一致(true) | I1 | [机检] |
| T4 | vcpScopeOk | 仅样式无容器 → 一致(true) | I1 | [机检] |
| T5 | vcpScopeOk | 深层嵌套样式失配 → false | I1 | [机检] |
| T6 | vcpScopeOk | dangerouslySetInnerHTML 样式失配 → false | I1 | [机检] |
| T7 | vcpScopeOk | null → 一致(true) | I1 | [机检] |
| T8 | v1 引擎 | 跨消息交错流式帧作用域一致（引擎守卫后 cid 与 style uid 同源） | I1 | [机检] |
| T9 | v1 引擎 | 非流式整串 fullRender 自愈产物一致（cid=suid） | I1 | [机检] |
| T10 | 修复管线 | guard+heal：settle 帧一致 | I3,I4 | [机检] |
| T11 | 修复管线 | 多次重渲（发消息/切会话）保持一致 | I3,I4 | [机检] |
| T12 | memo 守卫 | 仅守卫（无 heal）时坏帧在 settle 被拒并纠正 | I3 | [机检] |
| T13 | 阴性对照 | 引擎守卫后即便原始逻辑（无守卫无 heal）也不产生坏帧 → 一致(true) | I3 | [机检] |
| T14 | 源码接线 | 定义了 vcpScopeOk | I2 | [机检] |
| T15 | 源码接线 | memo 命中分支由 vcpScopeOk 守卫 | I3 | [机检] |
| T16 | 源码接线 | 流式产物失配触发 fullRender 自愈 | I4 | [机检] |
| S1 | createSettleCache | set/get/drop/clear/size + LRU 逐出 + 消息级键不别名 | I5 | [机检] |
| HW1 | 热窗 | 远处元素建观察者、不立即升级；IO 相交→onHot | I6 | [机检] |
| HW2 | 热窗 | ensure 时已在预取窗口内→同步 onHot（不等 IO 首采） | I7 | [机检] |
| HW3 | 热窗 | 离开→demoteDelay 后 onCold；流式不降级；相交取消已排降级 | I6 | [机检] |
| HW4 | 热窗 | 换节点→旧观察者 disconnect、新观察者 observe 新节点（自愈核心回归） | I6 | [机检] |
| HW5 | 热窗 | 同节点重复 ensure 幂等、不重建 | I6 | [机检] |
| HW6 | 热窗 | dispose 断开；dispose 后 ensure 重建 | I6 | [机检] |
| HW7 | 热窗 | 隐藏 / 未落版（高 0）不做几何升级，交 IO | I7 | [机检] |
| HW8 | 热窗 | 有 scroller 时 root 指向它、rootMargin 含半径 | I6 | [机检] |
| CC1 | 对照 | 非流式 fullRender → 卡根带 --vcp-base/--vcp-accent-primary + max-width:920px | I8 | [机检] |
| CC2 | 对照 | 流式半截→闭合帧（F.open 命中 fullRender）→ 卡根带色板 | I8 | [机检] |
| CC3 | v1 引擎 | 引擎 F 为空时完整卡以 streaming 渲染（顶层闭合块 outer 路径）→ 卡根仍带色板与版心 | I8 | [机检] |
| CC4 | v1 引擎 | 双消息交错（他卡非流式渲染重置 F）后本卡下一流式帧 → 带色板 | I8 | [机检] |
| CC5 | v1 引擎 | 尾随 `<style>` 兄弟卡流式闭合后的下一帧 → 卡根带色板 | I8 | [机检] |
| CC6 | 源码接线 | render() 的 outer 提交路径调用 injectRootChrome | I8 | [机检] |
| CC7 | 变异反证 | 去掉 outer 注入后同一场景重新丢色板（修复承重） | I8 | [机检] |

## 其他回归套件
| 套件 | 断言对象 | 命令 |
|---|---|---|
| engine-smoke | v1 引擎半截→闭合流式帧、uid 作用域化、跨帧 ref 复用 | `node tests/engine-smoke.test.mjs` |
| engine-guard-regression | 引擎 open-tag 守卫承重反证：源码含新守卫/不含旧短路 + 变异回退后重现 uid 错位（vcpScopeOk false） | `node tests/engine-guard-regression.test.mjs` |
| card-chrome | 卡根基座/色板注入：流式顶层闭合块（outer）路径补 injectRootChrome——空状态完整卡流式帧 / 双消息交错 / 卡尾 style 兄弟卡 / 源码接线 / 变异反证（去掉注入即丢色板） | `node tests/card-chrome.test.mjs` |
| group-part | assistant-step 分组：groupPart=reasoning/response/缺失三种过滤与 running 跟随 | `node tests/group-part.test.mjs` |
| rpc-fallback | Host RPC 兜底：探测三态、wire 信封、状态码、来源校验 | `node tests/rpc-fallback.test.mjs` |
| safe-dom-post | Bot DOM 后处理：非卡零改动/卡替换/原子回退、跨节点缝合、B1/B2 误判 0 渲染 | `node tests/safe-dom-post.test.mjs` |
| scan-blank-skip | `vcp-root` 开标签后换行不被误归 tail | `node tests/scan-blank-skip.test.mjs` |
| slot-split | 接入层切段函数 splitVcpText/scanVcpDiv/scopePageCss 等 | `node tests/slot-split.test.mjs` |
| settle-cache | createSettleCache 深 module：存储 / LRU 逐出 / 消息级键不别名 | `node tests/settle-cache.test.mjs` |
| hot-window | createHotWindow 深 module：自愈绑定（换节点重挂）/ 同步首屏升级 / 降级与流式不降级 / 幂等 / dispose / 隐藏未落版不升级 / root 与 rootMargin | `node tests/hot-window.test.mjs` |
| engine-adapter | vcpEngine adapter：ready/render/fixBlank/healFonts/processMath/renderMermaid/warmup 转发 | `node tests/engine-adapter.test.mjs` |
| card-shape | cardShape 单一来源谓词：tailOnly/openAtStart/hasElementTag + asCardHtml 复用 + 去重接线 | `node tests/card-shape.test.mjs` |
| card-renderer | cardRenderer 统一渲染/善后：heal 触发 style touch + processMath + healFonts；两条路径同走 | `node tests/card-renderer.test.mjs` |
| download-helpers | 下载子系统 createCardDownload 工厂：escapeHtml/extractCardTitle + 工厂接线 | `node tests/download-helpers.test.mjs` |
| code-highlight | 分词器六类 token、两套配色在 4 种底色上对比度 ≥4.5、四条触发条件、实体还原、挂载后按真实合成底色下发（含 `<style>` 底色 / 半透明叠色 / 判不出撤变量）、源码接线 | `node tests/code-highlight.test.mjs` |
| code-highlight-render | 真实 vc 通道：token 走 `var(--vcp-tk-*)`、`data-vcp-tk` 标记、pre 样式保留、无语言与模型自有 span 保持文本 | `node tests/code-highlight-render.test.mjs` |
| index-style-repo | styleRepo 纯函数：parseFontCats/parseStyleMeta/parseFontAliasMap/buildStyleMd | `node tests/index-style-repo.test.mjs` |
| rhine-default | rhine-lab 明暗固定色板与三种底色上文字/六色对比度 ≥4.5、代码色板对比度、真实 `applyColorVars` 下发变量清理 dataset 后 `vcpHealCardCode` 莱茵上色与非莱茵回落 GitHub 色板、`chromeForProps` 直角与字体内联不覆盖、公开 `apply(ctx)` 下 `cardTheme` schema 边界校验及配置变更实时切换默认亮暗提示词、VCPColorEngine.js no-store 缓存头与 URL 版本串、未知 preset 的 unknownPreset 告警、buildStructuralText 的【面向用户的回复】两条、默认提示词内联 A/B 骨架可渲染且 A 类选择器 ≤12 / B 透明无框、rhine-lab.md 已删除且提示词与额外风格索引均不引用它、长文配色工具箱与无极简终端风冲突断言 | `node tests/rhine-default.test.mjs` |

## 迁移矩阵
本模块核心对象为不可变值对象（作用域卡）与缓存（createSettleCache）、热窗控制器（createHotWindow），无状态机，故无迁移矩阵；其恒真条件由 I1–I7 用例覆盖。

## 消费方契约测试
- 引擎契约 `window.__vcpStable.render(html, streaming)` 与 `fixBlank` 的语义（流式半截不崩、非流式整串重建）由 engine-smoke 与 scope-selfcheck 的 T8/T9 共同守护；契约变更先跑这两套。
- DSH 槽 `assistant-step` 的 `props.groupPart` 契约由 group-part 守护；契约变更先跑 group-part。

## 人工 review 项
- [机检] v1 引擎 open-tag 守卫：`F.src` 为空时也做前缀比对、失配即 fullRender；由 `tests/engine-smoke.test.mjs`、`tests/scope-selfcheck.test.mjs` T8/T13 与 `tests/engine-guard-regression.test.mjs` 守护。
- [人] 真机持久退化复现：构造「一回合输出两张卡并被中断/末卡未闭合」后发下一条消息，旧卡保持样式即通过（闭合卡结算即被 fullRender 纠正，不能用于复现持久症状）。决策人：仓库 owner。
- [人] 美学系统查看器（createAestheticViewer）：无单测，改内部逻辑须真机 open 确认渲染。决策人：仓库 owner。
