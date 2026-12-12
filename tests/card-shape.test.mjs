// card-shape.test.mjs — cardShape 单一来源谓词单测（2026-12-12 深化·候选2）
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");
function extractFn(name) {
  const sig = "function " + name + "(";
  const i = client.indexOf(sig);
  if (i < 0) throw new Error("not found: " + name);
  let j = client.indexOf("{", i), depth = 0, k = j;
  for (; k < client.length; k++) { const c = client[k]; if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { k++; break; } } }
  return client.slice(i, k);
}
const names = ["vcpCardTailOnly", "vcpCardOpenAtStart", "vcpSpanHasElementTag", "scanVcpDiv", "asCardHtml"];
const mod = new Function(names.map(extractFn).join("\n\n") + "\nreturn { " + names.join(",") + " }")();
const { vcpCardTailOnly, vcpCardOpenAtStart, vcpSpanHasElementTag, asCardHtml } = mod;
let pass = 0, fail = 0;
function ok(c, l) { if (c) pass++; else { fail++; console.log("  FAIL: " + l); } }
const CARD = '<div id="vcp-root"><div>x</div></div>';

// tailOnly
ok(vcpCardTailOnly("") === true, "tailOnly 空串 → true");
ok(vcpCardTailOnly("   \n ") === true, "tailOnly 纯空白 → true");
ok(vcpCardTailOnly("<style>a{}</style>") === true, "tailOnly style → true");
ok(vcpCardTailOnly("<script>s</script>\n<link rel=x>") === true, "tailOnly script+link → true");
ok(vcpCardTailOnly(" 尾随散文") === false, "tailOnly 尾随散文 → false");
ok(vcpCardTailOnly("<div>") === false, "tailOnly 非空白非尾块 → false");

// openAtStart
{ const o = vcpCardOpenAtStart('<div id="vcp-root"><div>x</div>'); ok(o && o.openEnd === '<div id="vcp-root">'.length, "openAtStart 行首卡 → openEnd 正确"); }
{ const o = vcpCardOpenAtStart('  <div id="vcp-root">'); ok(o && o.openEnd === '  <div id="vcp-root">'.length, "openAtStart 前导空白纳入 openEnd"); }
ok(vcpCardOpenAtStart('说一句：<div id="vcp-root">') === null, "openAtStart 前有散文 → null");
ok(vcpCardOpenAtStart("普通文本") === null, "openAtStart 无卡 → null");

// spanHasElementTag
ok(vcpSpanHasElementTag('<div id="vcp-root"><span>x</span></div>') === true, "spanHasElementTag 含真实元素 → true");
ok(vcpSpanHasElementTag("纯文字演示") === false, "spanHasElementTag 纯文字 → false");
ok(vcpSpanHasElementTag("</div>") === false, "spanHasElementTag 仅结束标签 → false");

// asCardHtml 走共享 tail 谓词，行为不变
ok(asCardHtml(CARD) !== null, "asCardHtml 纯卡 → 命中");
ok(asCardHtml(CARD + '\n<style>x{}</style>') !== null, "asCardHtml 卡+尾 style → 命中");
ok(asCardHtml(CARD + " 尾随散文") === null, "asCardHtml 卡+散文 → null");

// 源码接线：单一来源（旧内联 def 已移除，新谓词存在且被两处引用）
ok(/function vcpCardTailOnly\s*\(/.test(client), "定义 vcpCardTailOnly");
ok(/function vcpCardOpenAtStart\s*\(/.test(client), "定义 vcpCardOpenAtStart");
ok(/function vcpSpanHasElementTag\s*\(/.test(client), "定义 vcpSpanHasElementTag");
ok(!/function onlyCardTail\s*\(/.test(client), "旧 onlyCardTail def 已移除（去重）");
ok(!/function cardOpenAtStart\s*\(/.test(client), "旧 cardOpenAtStart def 已移除（去重）");
ok(!/function spanHasElementTag\s*\(/.test(client), "旧 spanHasElementTag def 已移除（去重）");
ok(client.split("vcpCardTailOnly").length >= 3, "vcpCardTailOnly 被定义+两处引用（asCardHtml 与 DOM 后处理）");
console.log("\ncard-shape 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);