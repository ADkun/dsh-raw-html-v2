---
kind: knowledge
status: confirmed
topic: prompt-layering
sources: lib/index.js buildStructuralText / buildAestheticText；node _tmp/prompt-measure/compare.mjs 实测 2026-12-28
updated: 2026-12-28
---

**结论**：精简后（dark，真实绝对路径）：buildStructuralText 3418 字、buildAestheticText 552 字；实际注入 render 开 aesthetic 关 3438 字（含段末结句 18 字与前导换行 2 字），aesthetic 开 3992 字。精简前同口径为 3577 / 1475 / 5052；buildRhineDefaultText 1580 字不变。