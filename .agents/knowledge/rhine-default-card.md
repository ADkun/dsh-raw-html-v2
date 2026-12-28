---
kind: decision
status: confirmed
topic: rhine-default-style
sources: 用户 2026-12-28 确认莱茵默认、2026-12-29 指示 {字体} 保留占位符，并先后反馈「用色过于克制」「逻辑上认可克制、审美上更喜欢积极用色」；提交 25cedeb、8d35621、179ff77、fb03d25；三组提示词 × 两场景真实子模型盲测（`_tmp/rhine-color-bakeoff/summary.json` 与 `index.html`）；lib/index.js buildRhineDefaultText；assets/vendor/vcp-engine-v1.js boostTextImportant；styles/rhine-lab.md；tests/rhine-default.test.mjs（160 断言）
updated: 2026-12-29
---

**结论**：dsh-raw-html-v2 默认卡片风格为莱茵生命 `rhine-lab`，双极线与 A/B 双档容器自 8d35621 落地；用色在 179ff77 由「单主强调」放宽为 2~4 类语义辅色后，用户进一步表态「逻辑认可克制，审美偏好更积极用色」，最终在 fb03d25 定为「主色统领与积极语义辅色」（鼓励多维内容同屏 3~6 种角色色、彩色 KPI/表格列/顶边条、15%~20% 淡底芯片与 10%~12% 淡底重点面板，同时保留长句正文墨色与同类角色同色护栏）。

- **用色与线条**：橙管结论与行动，蓝管数据/重点读数/链接，紫管分类/模块，琥珀管参数/阈值/待定，绿红管真实状态与正负趋势；多维内容积极同屏用 3~6 种角色色（同色含义须全卡一致），KPI 读数、表格状态/参数/数值列、3px 顶条/左边条主动上色，小标签用 15%~20% `color-mix` 淡底芯片，允许一块 10%~12% 淡底重点面板。护栏：长句正文墨色（句中点亮 2~4 词）、同类角色同色、浅亮实色填充仅用 `--vcp-orange-fill`/`--vcp-lime-fill` 配 `#0A0908` 字。盲测依据（6 张真模型卡实测）：积极引导组 V1 彩色文字节点最多（26/19 个）、0 个 `content:` 违规、CSS 类均 9 个；完全自由组 V2 反而更素（彩色文字节点 12/6 个）且 2/2 用了会被渲染器剥离的 `content:` 伪元素。内细线 `--vcp-line`（暗 `#353432` / 亮 `#E1DFDA`），外框 `--vcp-border`（`#4A4946` / `#C9C7C2`），行内代码底 `--vcp-chip`。教训：引擎 `boostTextImportant` 给 `<style>` 内 `color` 自动加 `!important`，类规则若写了 `color`（旧 `.num`），同元素普通行内改色会被压掉；骨架 `.num` 已去掉 `color` 改继承根字色，Chrome 实测蓝色读数在暗色为 rgb(124,199,238)、亮色为 rgb(11,94,130)。
- **双档容器与元信息**：A 标准卡（外框 + 可选四角 `<i>` 定位标）为主默认；B 短答轻刊头卡用于一两句问答，根显式写 `border:0;background:transparent`（不写会被引擎基座补默认框）配 48px 橙条刊头。C 的小反白墨标、阈值标尺、点引导线只作可选借件，不整栏反白。提示词明令不编造 `FILE NO.` 假编号、状态诚实（不挂假 RUNNING）。骨架规范见 `styles/rhine-lab.md`（A 类选择器 12 个、CSS 25 行，无 `content:`、无空行）。
- **亮色模式与引擎契约**：根行内背景写 `background:var(--vcp-base,#1F1F1E)`（亮色对话加 `data-vcp-mode="light"`，兜底 hex 同步换亮，严禁写死 hex）。`applyColorVars` 仍删 `dataset.vcpPreset`（代码高亮靠残留 `--vcp-accent-lime` 识别莱茵色板），但保留 `data-vcp-mode` 供卡内属性选择器使用。`generateRhineLab` 的 `map` 值必须全是 hex（`hexToOklch` 遍历全表），改 `VCPColorEngine.js` 后必须 bump `lib/client.js` 的 `VCP_COLOR_ENGINE_URL` 版本串（现为 `?v=2026-12-29`）。
- **表格 guard 契约**：`guardChildren` 对 table 缺省补 `display:table` + `width/maxWidth:100%`，不在 table 上加默认 `overflow-x`；`td/th` 默认 `overflowWrap:anywhere`，nowrap/pre 补 `overflow:hidden` + `maxWidth:40em`，均不覆盖显式内联。教训（Chrome 隔离 iframe 实测）：table 用 `display:block` 会让匿名表盒收缩行宽；给 `thead,tbody` 设 `display:table` 会让表头与表体各自成表导致列错位（实测偏 71.1px），不可再用该写法。
- **注入与测试约定**：默认协议段由 `buildRhineDefaultText` 拼入 `buildStructuralText`（不依赖 `aesthetic`）；`{字体}` 占位符按用户要求继续原样保留。两个测试文件在 `require('react')` 前设 `process.env.NODE_ENV = 'production'`（与 `card-chrome` 同约定），否则 React 开发构建冻结 `props` 使引擎原地补 `style` 失败。`tests/engine-smoke.test.mjs` 已修复「断言失败仍 exit 0」的假绿，按 `failCount` 非零退出。
- **复核方式**：`node --check lib/client.js`；全部 19 套 `tests/*.test.mjs` exit 0（`rhine-default` 159 通过、`engine-smoke` 23 通过且 0 `✗`）；`node tools/check-docs.mjs .` ERROR 0（注意不要在 _tmp 留下提交导出副本，否则 check-docs 会扫描 _tmp 里的 .md 报 LINKGITIGNORE，且管道 tail 会吞掉非零退出码）；真 Chrome 实测截图在 `_tmp/rhine-aesthetic/shots/prod-*.png`。
- **原型与落地边界**：原型 `_tmp/rhine-aesthetic/index.html` 与截图属 `_tmp/` 过程件，清理不影响生产。已于 2026-12-29 按用户「推送」指示推到 ADkun 仓库（git push fork master，远端 188bd22..a5ce3fd 更新且与本地 HEAD 一致）。推送只认地址，按 git remote -v 查到的目标名推 `https://github.com/ADkun/dsh-raw-html-v2`，推送前以 `git remote -v` 查当前远端名。已开会话需刷新页面重载插件脚本与新提示词后才用新风格。
