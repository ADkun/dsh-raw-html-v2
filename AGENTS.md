<!-- dk:begin -->
本仓库有 dk 索引（一行一文件：职责 / 关系 / 契约 / 约束）。
· 找该读的文件：dk_map {task} 按任务查，已知路径就 dk_get {paths}；别搜完才动手。
· 改某个文件前：先 dk_get 看 R（连带要看的文件）与新鲜度；卡 stale 就先重读源码再改。
· 改完：dk_put 写回你改过的文件（F、R 必写；A、S 没有就省）。
<!-- dk:end -->

# dsh-raw-html-v2 — 治理域入口

VCP 视觉通感协议插件 v2：把 AI 正文里的裸 `<div id="vcp-root">` HTML 渲染成按消息作用域化的视觉卡片（复用 v1 引擎，已迁入本仓维护），并提供协议注入与字体/资源服务。本文件只放入口与红线；真相见下列文档。

## 命令
```sh
node --check lib/client.js                     # 语法校验（手写 bundle，无 JSX）
node tests/scope-selfcheck.test.mjs            # 作用域自检回归
for f in tests/*.test.mjs; do node "$f" || exit 1; done   # 全部回归套件
node tools/check-docs.mjs .                    # 文档机检
```

## 关键红线
1. 卡内「容器 id 数字必须等于 `<style>` 作用域 uid 数字」，一律先用 `vcpScopeOk()` 判定。
2. `assets/vendor/vcp-engine-v1.js` 归本仓维护，可改；改后必须 `node tests/engine-smoke.test.mjs` 全绿 + 真机（出卡会话）不回归。
3. 改 `lib/client.js` 必须 `node --check` 通过 —— 语法错误会使 slot 崩溃、整条消息退回源码。
4. 文档引用一律用「文件 + 符号名」作锚，禁止写行号 —— 行号是派生坐标，一改就静默指错。
5. **推送只认地址：`https://github.com/ADkun/dsh-raw-html-v2`**（远端名可能变动，先用 `git remote -v` 查该地址当前对应的远端名，不要默认叫 `origin`）。`git remote -v` 里没有这个地址就不要推；`plolpl789/dsh-raw-html-v2` 属原作者，无写权限。

## Quality Gates
| 检查项 | 载体 | 期望结果 |
|---|---|---|
| 作用域一致性回归 | [机检] | `node tests/scope-selfcheck.test.mjs` → exit 0 |
| JS 语法 | [机检] | `node --check lib/client.js` → exit 0 |
| 全部回归套件 | [机检] | 命令区 for 循环 → 全 exit 0 |
| 文档机检 | [机检] | `node tools/check-docs.mjs .` → exit 0 |
| 红线与理由抽查 | [评] | 对抗评审子智能体 → 无 FAIL |

## 阅读主线（阅读顺序，非施工步骤）
1. [docs/design.md](docs/design.md) —— 当前真相：职责/依赖/作用域卡与 settle 缓存的不变量/红线。
2. [docs/testing-guide.md](docs/testing-guide.md) —— 用例总表、其他回归套件、消费方契约、人工 review 项。
3. [docs/roadmap.md](docs/roadmap.md) —— 未来意图：已定待做/待决策/明确不做。

**能力的边界**：机检证明不了文档与代码语义一致；每条红线须能追到对应测试或评审。

> 工作记录（认知 / 发现 / 开放问题）在 `.agents/AGENTS.md`，一行一主题。
