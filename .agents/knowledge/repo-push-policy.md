---
kind: decision
status: confirmed
topic: repo-workflow
sources: 用户 2026-12-24 指示「以后本仓库只推送到 ADkun 的仓库」；本机 `git remote -v` 与 `git config --get branch.master.remote`（2026-12-28 复核）
updated: 2026-12-28
---

**结论**：本仓库的推送目标是 `ADkun/dsh-raw-html-v2`。当前仓库只有一个远端 `origin` = https://github.com/ADkun/dsh-raw-html-v2（就是那个 fork），`git push origin master` 即命中；`fork` 远端与 `remote.pushDefault` 目前都不存在，`branch.master.remote = origin`。

**为什么**：另一个远端 `plolpl789/dsh-raw-html-v2` 属原作者，本机账号 ADkun 无写权限（2026-12-24 实际 push 被 GitHub 拒绝 `Permission to plolpl789/... denied to ADkun`）；用户明确要求此后只推 ADkun 的仓库。

**如何判定**：不认远端名字，认地址。`git remote -v | grep ADkun/dsh-raw-html-v2` 有输出，那个名字就是推送目标；名字在过去叫 `fork`、现在叫 `origin`，2026-12-28 推送 `bb7cad4..64b89d9` 走的就是 `origin master`。
