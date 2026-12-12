// download-helpers.test.mjs — 下载子系统深 module 纯助手单测（2026-12-12 深化·候选5 第一刀）
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");
function extractFn(name) {
  const sig = "function " + name + "("; const i = client.indexOf(sig); if (i < 0) throw new Error("not found: " + name);
  let j = client.indexOf("{", i), depth = 0, k = j;
  for (; k < client.length; k++) { const c = client[k]; if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { k++; break; } } }
  return client.slice(i, k);
}
const mod = new Function(extractFn("escapeHtml") + "\n" + extractFn("extractCardTitle") + "\nreturn { escapeHtml: escapeHtml, extractCardTitle: extractCardTitle }")();
const { escapeHtml, extractCardTitle } = mod;
let pass = 0, fail = 0; function ok(c, l) { if (c) pass++; else { fail++; console.log("  FAIL: " + l); } }

ok(escapeHtml("a<b>&c") === "a&lt;b&gt;&amp;c", "escapeHtml 转义 & < >");
ok(escapeHtml("plain") === "plain", "escapeHtml 普通文本不变");
{ const card = { querySelector: function (sel) { return sel.indexOf("h1") >= 0 ? { textContent: "  My  Card / Title: " } : null; } };
  const t = extractCardTitle(card);
  ok(t.indexOf("My Card") >= 0 && t.indexOf("Title") >= 0, "extractCardTitle 取标题");
  ok(t.indexOf("/") === -1 && t.indexOf(":") === -1, "extractCardTitle 剔除非法文件名字符"); }
{ const card = { querySelector: function () { return null; } };
  ok(/^vcp-card-/.test(extractCardTitle(card)), "extractCardTitle 无标题 → vcp-card- 兜底"); }

// 源码接线：下载子系统已收进 createCardDownload 工厂（对外仅 init）
ok(/function createCardDownload\s*\(/.test(client), "定义 createCardDownload 工厂");
ok(client.indexOf("var cardDownload = createCardDownload()") >= 0, "实例化 cardDownload");
ok(client.indexOf("cardDownload.init()") >= 0, "apply 经 cardDownload.init() 装配");
ok(!/^\s{4}var dlBtn = null/m.test(client), "下载私有状态已移出顶层（收进工厂）");
console.log("\ndownload-helpers 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);