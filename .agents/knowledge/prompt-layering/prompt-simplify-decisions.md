---
kind: decision
status: confirmed
topic: prompt-layering
sources: 用户 2026-12-28 对精简方案第 1、2 轮问答的回答与 Q14 追加；实现验收 2026-12-28
updated: 2026-12-28
---

**结论**：2026-12-28 用户批准两轮精简方案（Q1–Q14）并追加段末结句；方案已执行：buildStructuralText 只删 3 处重复并改【VCP风格选择】，buildAestheticText 改为「额外风格」指针索引，审美底线·公约移入 styles/_BASELINE.md，六篇美学文档各自去重去史，删 CHANGELOG 与 docs-work，机检全绿。

## 第 1 轮（Q1–Q8）

- Q1 判准：删掉它读到的人不会少做对一件事；同一规则多处只留一处，过期引用与无判据形容全删，不设字数配额。
- Q2 常驻提示词：buildStructuralText 冻结（3,577 字，含莱茵 1,580），只删 3 处重复句。
- Q3 开关：复用面板「美学注入」（state.aesthetic），面板文案改为「额外风格」，不新增开关。
- Q4 渐进披露：buildAestheticText 改成只指路的检索索引（styles/_INDEX.md → 风格文档 → _FONTS.md / EDITORIAL.md / BREATH.md / FRAMING.md），规则正文留文档。
- Q5 单一出处：提示词 = 最小必读集，文档 = 它指到的深库。
- Q6 代码范围：只清 3 个死参（designPath / contentPath / fontsRoot）与悬空文案，不改行为，不碰 lib/client.js。
- Q7 历史：删 CHANGELOG.md 与 docs-work/，README 压成「安装 / 使用 / 目录」，docs/ 三篇留。
- Q8 验收：node --check、18 套 tests、check-docs 全绿 + 新增重复机检 + 字数前后对比（3,577 / 5,031）。

## 第 2 轮（Q9–Q13）

- Q9 是：六篇美学文档（DESIGN / EDITORIAL / BREATH / FRAMING / CONTENT / VCP-INTERACTIONS）各守一题、保留独立，不合并、不新建总索引。
- Q10 是：只在 buildAestheticText 的【审美底线·公约】11 条移到 styles/_BASELINE.md 顶部；12 篇风格文档、styles/_INDEX.md 与 buildStyleMd 模板引用改指它；提示词不再带。
- Q11 纠正：默认只用莱茵生命风格；开启「额外风格」后才允许按内容在美学库里挑，也允许自由发挥主题；提示词进行渐进式披露。常驻【VCP风格选择】里「除非用户明确表示要换种风格时…自由发挥，风格不被唯一限制」要按此改写。
- Q12：不留日期、事故、评审代号、来源锚；确实有用的内容固定成一条事实或决策。
- Q13 是：留 docs/showcase、styles/_inbox/README.md、docs/roadmap.md 的两条待决策；docs-work 与 CHANGELOG 删。

## 追加（Q14 与执行）

- 用户答 Q14 是，并追加：在插件注入的系统提示词最后面加 `\n\n> 你必须始终遵循《VCP视觉协议》`。只在 render 开启的注入段末（结构段 + 可选额外风格 + 可选风格锁定之后）加；DISABLED_TEXT 不加。
- 已执行：18/18 测试通过（node --check lib/client.js；node tools/check-docs.mjs . ERROR 0）；新增 check-docs 的 DUPLICATE 机检（顶层六文重复句 + buildStructuralText 三重复短语）。
- 复核（2026-12-28）：两枚零上下文子代理 + 本机 apply 探针复验全过；修正 stylesDir 连接（552 字）、回填 C0 输出纪律、补 rhine 公约继承、删假字体脚本引用、清 CHANGELOG 孤儿 dk 卡；dk.check 一致。
- 复核补（2026-12-28）：精简删掉的 DESIGN §0.0 26 行字体别名表是 parseFontAliasMap 的运行时数据源（被删会让 list-fonts 的 aliasMap 为空，Lanxi-* 无法自动注册）——已恢复原表并加 26 条真实表断言。
