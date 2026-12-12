// engine-adapter.test.mjs — vcpEngine adapter 真实单测（2026-12-12 深化·候选1）
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");
function extractAdapter(src) {
  const a = src.indexOf("var vcpEngine = ");
  if (a < 0) throw new Error("vcpEngine not found");
  let i = src.indexOf("{", a), depth = 0, j = i;
  for (; j < src.length; j++) { const c = src[j]; if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { j++; break; } } }
  return src.slice(i, j);
}
function makeAdapter(win) { return new Function("window", "return (" + extractAdapter(client) + ")")(win); }
let pass = 0, fail = 0;
function ok(c, l) { if (c) pass++; else { fail++; console.log("  FAIL: " + l); } }

{ const o = makeAdapter({}); ok(typeof o.render === "function" && typeof o.ready === "function", "抽取到真实 vcpEngine adapter"); }
{ ok(makeAdapter({}).ready() === false, "ready：无引擎 → false");
  ok(makeAdapter({ __vcpStable: { render: function () {} } }).ready() === true, "ready：有 render → true"); }
{ let got = null; const w = { __vcpStable: { render: function (h, s) { got = [h, s]; return "EL"; } } }; const o = makeAdapter(w);
  ok(o.render("<b>x</b>", true) === "EL" && got[0] === "<b>x</b>" && got[1] === true, "render 转发 html + streaming=true");
  o.render("<i>y</i>"); ok(got[1] === false, "render 缺省 streaming 归一为 false"); }
{ const o = makeAdapter({}); ok(o.fixBlank("x") === "x", "fixBlank：无引擎 → 原样返回");
  ok(makeAdapter({ __vcpStable: { fixBlank: function (h) { return "FB:" + h; } } }).fixBlank("x") === "FB:x", "fixBlank：有引擎 → 走引擎"); }
{ const calls = []; const w = { __vcpStable: { _test: { enforceFontChain: function () { calls.push("fc"); }, healSvgAnimation: function () { calls.push("svg"); } } } };
  makeAdapter(w).healFonts({}); ok(calls.join(",") === "fc,svg", "healFonts 调 enforceFontChain+healSvgAnimation");
  makeAdapter({}).healFonts({}); ok(true, "healFonts：无 _test 不抛"); }
{ let hit = 0; makeAdapter({ __vcpMath: { processMath: function () { hit++; } } }).processMath({});
  ok(hit === 1, "processMath 转发"); makeAdapter({}).processMath({}); ok(true, "processMath：无引擎不抛"); }
{ ok(makeAdapter({}).canRenderMermaid() === false, "canRenderMermaid：无 → false");
  let host = null; const o = makeAdapter({ __vcpMath: { renderMermaidInContent: function (h) { host = h; } } });
  ok(o.canRenderMermaid() === true, "canRenderMermaid：有 → true");
  ok(o.renderMermaidInContent({ tag: "x" }) === true && host && host.tag === "x", "renderMermaidInContent：调用并返回 true");
  ok(makeAdapter({}).renderMermaidInContent({}) === false, "renderMermaidInContent：无引擎 → false"); }
{ let w2 = 0; makeAdapter({ __vcpMath: { warmupMermaid: function () { w2++; } } }).warmupMermaid();
  ok(w2 === 1, "warmupMermaid 转发"); makeAdapter({}).warmupMermaid(); ok(true, "warmupMermaid：无引擎不抛"); }
console.log("\nengine-adapter 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);