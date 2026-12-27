---
kind: decision
status: confirmed
topic: rhine-default-style
sources: 用户 2026-12-27 /prototype 需求 → 2026-12-28 确认按推荐修复「参考莱茵生命皮肤设计默认 VCP 卡片样式，暗色默认、亮色可选，不要所有重点色单调一致，保留代码高亮」；用户 2026-12-28 指示（raw-html 系统提示词加【面向用户的回复】两条）；styles/rhine-lab.md；lib/index.js buildRhineDefaultText / buildStructuralText；assets/vendor/VCPColorEngine.js generateRhineLab；tests/rhine-default.test.mjs
updated: 2026-12-28
---

**结论**：dsh-raw-html-v2 默认卡片风格定为莱茵生命 `rhine-lab`（暗色 `--vcp-base #1F1F1E` 默认、`data-vcp-mode="light"` 亮色 `#F6F5F2` 可选；2026-12-28 色阶整体顺延一档，卡底不再等于 DSH 页底 `--rl-paper`），采用六色语义分工（橙/荧光绿/蓝/紫/珊瑚/琥珀）而非单一强调色，并配套专属代码高亮。用户明确指定其他风格或锁定 preferredStyle 时从其指定。

- **注入路径**：默认协议段由 `buildRhineDefaultText(cardTheme)` 拼入 `buildStructuralText`——`render` 开启即注入，不依赖 `aesthetic` 开关（本机 aesthetic=false）。配置 `raw-html-v2.cardTheme`（默认 dark）只改协议默认提示，对话中用户当次指定优先。
- **色彩与代码**：`VCPColorEngine.generate({movement:"rhine-lab",mode})` 返回策展固定 hex（`generateRhineLab`），`vcp-engine-v1` 给 rhine 默认 `borderRadius:0px` 与 RL Inter 字体栈。`vcpHealCardCode` 靠根/祖先的 `data-vcp-preset="rhine-lab"`、`data-vcp-code="rhine"` 或内联 `--vcp-accent-lime` 选用 `vcpCodePalette(theme,"rhine")`——必须认内联 `--vcp-accent-lime`，因为 `applyColorVars` 注入后会删掉 `dataset.vcpPreset`。
- **装饰铁律**：莱茵母题（小方块、角标）必须用真实元素或内联 SVG，禁 `content:`（渲染器剥离）。
- **色阶与缓存（2026-12-28 已修）**：`generateRhineLab` 的 base/surface/border 顺延 `--rl-sheet` 一档（暗 #1F1F1E / #262625 / #62615D，亮 #F6F5F2 / #FFFFFF / #9A9893；borderStrong #8F8D88 / #5F605D）；`VCPColorEngine.js` 与 `vcp-engine-v1.js` 同走 `VENDOR_NO_STORE`，`ensureColorEngine` URL 带 `?v=2026-12-27`，未知 preset 打 `audit.unknownPreset` 并 console.warn。
- **回复规范（2026-12-28）**：`buildStructuralText` 新增【面向用户的回复】段——「回复时将所有的文字整理成一张精致美观的RHINE LAB VCP卡片。」「如要插入本地图片用src="/api/file?path=<URL编码的绝对路径>"」；【何时用视觉】末句「只有一句两句能说清的小事，才维持纯文字」改为「即使只有一句两句，也用一张简洁的 RHINE LAB VCP 卡片承载」。
- **复核方式**：`node tests/rhine-default.test.mjs`（133 断言）+ 全量 18 套 `tests/*.test.mjs` 全绿 + `node tools/check-docs.mjs .` ERROR 0。