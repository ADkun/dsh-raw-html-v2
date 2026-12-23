---
kind: decision
status: confirmed
topic: repo-workflow
sources: 用户 2026-12-24 指示「以后本仓库只推送到 ADkun 的仓库」
updated: 2026-12-24
---

**结论**：本仓库的推送只到 `fork` 远端（`git@github.com:ADkun/dsh-raw-html-v2.git`）；`origin`（`plolpl789/dsh-raw-html-v2`）只读，用于追上游。

**为什么**：`origin` 属原作者，本机账号 ADkun 无写权限（2026-12-24 实际 push 被 GitHub 拒绝 `Permission to plolpl789/... denied to ADkun`）；用户明确要求此后只推 ADkun 的 fork。

**如何落到结构上（而非靠记忆）**：`git branch --set-upstream-to=fork/master master` + `git config remote.pushDefault fork`——此后 `git push` 默认即发往 `fork/master`，`git status` 也只对比 `fork/master`。origin 仍可 fetch 追上游更新，但不会被误推。
