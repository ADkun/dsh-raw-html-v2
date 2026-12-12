// card-renderer.test.mjs — cardRenderer 统一渲染/善后 单测（2026-12-12 深化·候选4）
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");
function extractFn(name) {
  const sig = "function " + name + "(";
  const i = client.indexOf(sig); if (i < 0) throw new Error("not found: " + name);
  let j = client.indexOf("{", i), depth = 0, k = j;
  for (; k < client.length; k++) { const c = client[k]; if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { k++; break; } } }
  return client.slice(i, k);
}
let pass = 0, fail = 0; function ok(c, l) { if (c) pass++; else { fail++; console.log("  FAIL: " + l); } }

// vcpHealCardRoot：注入 stub vcpEngine，验证 style touch + processMath + healFonts
const src = extractFn("vcpHealCardRoot");
const calls = [];
const stubEngine = { processMath: function (el) { calls.push("pm"); }, healFonts: function (el) { calls.push("hf"); } };
const heal = new Function("vcpEngine", "return (" + src + ")")(stubEngine);
let touched = 0; const styleObj = { _v: "A", get textContent() { return this._v; }, set textContent(v) { this._v = v; touched++; } };
const root = { querySelectorAll: function (sel) { return sel === "style" ? [styleObj] : []; } };
heal(root);
ok(calls.join(",") === "pm,hf", "heal 调 processMath + healFonts");
ok(touched >= 1 && styleObj._v === "A", "heal 触发 style textContent touch（同值）");
heal(null); ok(true, "heal(null) 不抛");
heal({ querySelectorAll: function () { return []; } }); ok(calls.length === 4, "heal 空根仍调 processMath+healFonts");

// 源码接线：cardRenderer = { render, heal }，两条路径都走它
ok(/var cardRenderer = \{ render: vcpEngineRender, heal: vcpHealCardRoot \}/.test(client), "定义 cardRenderer = { render, heal }");
ok(client.indexOf("cardRenderer.heal(el)") >= 0, "React slot effect 走 cardRenderer.heal(el)");
ok(client.indexOf("cardRenderer.render(html, false") >= 0, "DOM 后处理走 cardRenderer.render");
ok(client.indexOf("cardRenderer.heal(host)") >= 0, "DOM 后处理挂载后也 cardRenderer.heal(host)（保真对齐）");

console.log("\ncard-renderer 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);