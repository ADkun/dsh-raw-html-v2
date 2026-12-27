// index-style-repo.test.mjs — styleRepo 纯函数单测（2026-12-12 深化·候选6）
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(__dirname, "..", "lib", "index.js"), "utf8");
function extractFn(name) {
  const sig = "function " + name + "("; const i = src.indexOf(sig); if (i < 0) throw new Error("not found: " + name);
  let j = src.indexOf("{", i), depth = 0, k = j;
  for (; k < src.length; k++) { const c = src[k]; if (c === "{") depth++; else if (c === "}") { depth--; if (depth === 0) { k++; break; } } }
  return src.slice(i, k);
}
const names = ["parseFontCats", "parseStyleMeta", "parseFontAliasMap", "buildStyleMd"];
const mod = new Function(names.map(extractFn).join("\n\n") + "\nreturn { " + names.join(",") + " }")();
const { parseFontCats, parseStyleMeta, parseFontAliasMap, buildStyleMd } = mod;
let pass = 0, fail = 0; function ok(c, l) { if (c) pass++; else { fail++; console.log("  FAIL: " + l); } }

// parseFontCats
{ const c = parseFontCats("标题：A / B；正文：C");
  ok(JSON.stringify(c.title) === JSON.stringify(["A", "B"]), "parseFontCats 标题分类");
  ok(JSON.stringify(c.body) === JSON.stringify(["C"]), "parseFontCats 正文分类");
  ok(c.subtitle.length === 0 && c.deco.length === 0, "parseFontCats 缺省分类为空"); }
{ const c = parseFontCats(""); ok(c.title.length === 0 && c.body.length === 0, "parseFontCats 空串 → 空分类"); }

// parseFontAliasMap
{ const d = "| 序号 | 别名 | 路径 |\n|---|---|---|\n| 1 | `Lanxi-Hei` | `Lanxi-Hei.ttf` |\n| 2 | `Lanxi-Song` | `sub/Lanxi-Song.woff2` |";
  const m = parseFontAliasMap(d);
  ok(m["Lanxi-Hei"] === "Lanxi-Hei.ttf", "parseFontAliasMap 解析 Lanxi-Hei");
  ok(m["Lanxi-Song"] === "sub/Lanxi-Song.woff2", "parseFontAliasMap 解析 Lanxi-Song"); }
{ const real = readFileSync(join(__dirname, "..", "DESIGN.md"), "utf8");
  const m = parseFontAliasMap(real);
  ok(Object.keys(m).length === 26, "DESIGN.md 字体别名表有 26 条（parseFontAliasMap 真实数据源）");
  ok(m["Lanxi-HeiTiBold"] === "Lanxi-HeiTiBold.woff2", "真实表含 Lanxi-HeiTiBold 路径");
  ok(m["Lanxi-狂派手书"] === "新增-2026-08-28/Aa狂派手书.woff2", "真实表含狂派手书特殊路径"); }

// buildStyleMd
{ const md = buildStyleMd({ name: "测试风格", slug: "test", scene: "散文", tags: "标签甲", colorStr: "#fff", fontLine: "正文：A" });
  ok(md.indexOf("# 测试风格（test）") >= 0, "buildStyleMd 含一级标题 name（slug）");
  ok(md.indexOf("适用场景：散文") >= 0 && md.indexOf("标签：标签甲") >= 0, "buildStyleMd 含场景/标签"); }

// parseStyleMeta
{ const raw = "# 优雅（elegant）\n\n> 适用场景：散文\n> 标签：测试标签\n> 字体：标题：Lanxi-Hei / Lanxi-Song\n\n## 这是什么\n\n温柔叙事";
  const m = parseStyleMeta("foo-bar.md", raw);
  ok(m.slug === "foo-bar" && m.name === "优雅", "parseStyleMeta slug/name");
  ok(m.scene === "散文" && m.tags === "测试标签", "parseStyleMeta scene/tags");
  ok(JSON.stringify(m.fontCats.title) === JSON.stringify(["Lanxi-Hei", "Lanxi-Song"]), "parseStyleMeta 字体分类");
  ok(m.desc.indexOf("温柔叙事") >= 0, "parseStyleMeta desc 抽取"); }

console.log("\nindex-style-repo 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);