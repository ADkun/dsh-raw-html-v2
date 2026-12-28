---
kind: decision
status: confirmed
topic: repo-workflow
sources: 用户 2026-12-24 指示「以后本仓库只推送到 ADkun 的仓库」；本机 `git remote -v` 与 `git config --list --local`（2026-12-29 复核）
updated: 2026-12-29
---

**结论**：本仓库的推送目标是 `https://github.com/ADkun/dsh-raw-html-v2`。2026-12-29 实测当前远端名又换回 `fork`（`git@github.com:ADkun/dsh-raw-html-v2.git`），而 `origin` 指向原作者 `plolpl789/dsh-raw-html-v2`；`branch.master.remote=fork`、`remote.pushDefault=fork`。远端名已多次互换，不可把名字写死进肌肉记忆或脚本。

**为什么**：另一个远端 `plolpl789/dsh-raw-html-v2` 属原作者，本机账号 ADkun 无写权限（2026-12-24 实际 push 被 GitHub 拒绝 `Permission to plolpl789/... denied to ADkun`）；用户明确要求此后只推 ADkun 的仓库。

**如何判定**：不认远端名字，认地址。推送前跑 `git remote -v | grep ADkun/dsh-raw-html-v2` 取当下远端名，或直接推完整地址 `git push https://github.com/ADkun/dsh-raw-html-v2 master`，绝不盲推 `origin`（当前 `origin` 是原作者仓库）。根 AGENTS.md 红线第 5 条的远端名括号注释已于 2026-12-29 同步改为按地址动态查名。
