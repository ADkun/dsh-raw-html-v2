// settle-cache.test.mjs — createSettleCache 深 module 真实单测（2026-12-12 深化·候选3）
// 从 lib/client.js 源码抽取真实 createSettleCache（防复制漂移），验证存储/LRU/消息级键接口。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");

function extractFn(src, name) {
  const sig = "function " + name + "(";
  const i = src.indexOf(sig);
  if (i < 0) throw new Error("not found: " + name);
  let j = src.indexOf("{", i), depth = 0, k = j;
  for (; k < src.length; k++) {
    const c = src[k];
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) { k++; break; } }
  }
  return src.slice(i, k);
}

let pass = 0, fail = 0;
function ok(cond, label) { if (cond) { pass++; } else { fail++; console.log("  FAIL: " + label); } }

const src = extractFn(client, "createSettleCache");
const createSettleCache = new Function("return (" + src + ")")();
ok(typeof createSettleCache === "function", "从源码抽取到真实 createSettleCache");

// [1] set/get 往返
{
  const c = createSettleCache(16);
  const el = { tag: "div" };
  c.set("k0", "<div>a</div>", el);
  const hit = c.get("k0");
  ok(hit && hit.html === "<div>a</div>" && hit.el === el, "set 后 get 返回 {html, el}");
  ok(c.get("nope") === null, "get 未命中返回 null");
}

// [2] 同键覆盖取最新
{
  const c = createSettleCache(16);
  c.set("k", "old", { n: 1 });
  c.set("k", "new", { n: 2 });
  ok(c.get("k").html === "new" && c.get("k").el.n === 2, "同键覆盖取最新值");
}

// [3] drop / clear / size
{
  const c = createSettleCache(16);
  c.set("a", "1", {}); c.set("b", "2", {});
  ok(c.size() === 2, "size() 计数正确");
  c.drop("a");
  ok(c.get("a") === null && c.size() === 1, "drop 删除单条");
  c.clear();
  ok(c.size() === 0 && c.get("b") === null, "clear 清空");
}

// [4] 上限 LRU 逐出最旧
{
  const c = createSettleCache(2);
  c.set("k1", "1", {}); c.set("k2", "2", {}); c.set("k3", "3", {});
  ok(c.size() === 2, "超过上限后 size 收敛到 max");
  ok(c.get("k1") === null, "最旧 k1 被逐出");
  ok(c.get("k3") && c.get("k3").html === "3", "最新 k3 保留");
}

// [5] 消息级键：不同 scope 前缀的同序号键互不别名（候选3 核心修复）
{
  const c = createSettleCache(16);
  c.set("m1:k0", "cardA", { m: 1 });
  c.set("m2:k0", "cardB", { m: 2 });
  ok(c.size() === 2, "不同消息 scope 的 k0 键各自独立存储");
  ok(c.get("m1:k0").html === "cardA" && c.get("m2:k0").html === "cardB", "消息级键不跨消息别名");
}

console.log("\nsettle-cache 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);