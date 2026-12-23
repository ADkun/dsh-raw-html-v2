// hot-window.test.mjs — createHotWindow 深 module 真实单测（2026-12-24）
// 治「滚到历史卡偶尔仍占位、需刷新」：从 lib/client.js 源码抽取真实 createHotWindow（防复制漂移），
// 用可编程的假 IntersectionObserver / 假元素 / 假定时器 驱动，断言其对外可观察行为：
//   [1] 远处元素→建观察者、不升级；IO 报相交→升级(onHot)
//   [2] ensure 时已在预取窗口内→同步 onHot（首屏零占位 / IO 首采丢失兜底）
//   [3] 离开→demoteDelay 后 onCold；流式(isStreaming)时不降级
//   [4] 核心自愈回归：ensure 隔到新节点→旧观察者 disconnect、新观察者 observe 新节点（旧版永绑旧节点）
//   [5] 幂等：同一节点重复 ensure 不重建观察者
//   [6] dispose 断开；之后 ensure 重建
//   [7] 隐藏 / 未落版元素不做同步几何升级（交给 IO）
//   [8] 有 scroller 时 root/rootMargin 正确
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const __dirname = dirname(fileURLToPath(import.meta.url));
const client = readFileSync(join(__dirname, "..", "lib", "client.js"), "utf8");

// 引号/注释感知的花括号抽取（createHotWindow 含字符串/注释，裸计数不可靠）
function extractFn(src, name) {
  const sig = "function " + name + "(";
  const i = src.indexOf(sig);
  if (i < 0) throw new Error("not found: " + name);
  let j = src.indexOf("{", i);
  let depth = 0, str = null;
  for (let k = j; k < src.length; k++) {
    const c = src[k];
    if (str) { if (c === "\\") { k++; continue; } if (c === str) str = null; continue; }
    if (c === "'" || c === '"' || c === "\`") { str = c; continue; }
    if (c === "/" && src[k + 1] === "/") { while (k < src.length && src[k] !== "\n") k++; continue; }
    if (c === "/" && src[k + 1] === "*") { k += 2; while (k < src.length && !(src[k] === "*" && src[k + 1] === "/")) k++; k++; continue; }
    if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) return src.slice(i, k + 1); }
  }
  throw new Error("unbalanced: " + name);
}

const R = 1600, DEMOTE = 800;
let pass = 0, fail = 0;
function ok(cond, label) { if (cond) { pass++; } else { fail++; console.log("  FAIL: " + label); } }

const src = extractFn(client, "createHotWindow");
const createHotWindow = new Function("return (" + src + ")")();

function mkEnv(opts) {
  opts = opts || {};
  const ios = [];
  const timers = new Map();
  let tid = 0;
  const calls = { hot: 0, cold: 0 };
  const env = {
    ios, timers, calls,
    io(cb, o) { const inst = { cb: cb, opts: o, targets: [], disconnected: false, observe(t) { this.targets.push(t); }, disconnect() { this.disconnected = true; } }; ios.push(inst); return inst; },
    setTimeout(fn) { const k = ++tid; timers.set(k, fn); return k; },
    clearTimeout(k) { timers.delete(k); },
    fireTimers() { const fns = [...timers.values()]; timers.clear(); fns.forEach(f => f()); },
  };
  const hw = createHotWindow({
    radius: R, demoteDelay: DEMOTE,
    io: env.io,
    setTimeout: env.setTimeout, clearTimeout: env.clearTimeout,
    isStreaming: function () { return opts.streaming === true; },
    onHot: function () { calls.hot++; env.hotNow = true; },
    onCold: function () { calls.cold++; env.hotNow = false; },
  });
  env.hw = hw;
  return env;
}
const VPORT = { top: 0, bottom: 800, height: 800 };
function mkEl(o) {
  o = o || {};
  return {
    _k: o.k,
    closest(sel) {
      if (sel === "[data-conversation-scroll]") return o.scroller || null;
      if (sel === "[hidden]") return o.hidden ? {} : null;
      return null;
    },
    getBoundingClientRect() { return o.rect || { top: 0, bottom: 0, height: 0 }; },
    ownerDocument: { documentElement: { getBoundingClientRect() { return VPORT; } } },
  };
}
function scroller() { return { getBoundingClientRect() { return VPORT; } }; }

// [1] 远处元素：建观察者、不升级；IO 相交→升级
{
  const env = mkEnv();
  const el = mkEl({ k: "far", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  ok(env.ios.length === 1 && env.ios[0].targets[0] === el, "[1] 远处元素建观察者并 observe 该节点");
  ok(env.calls.hot === 0, "[1] 远处 ensure 不立即升级");
  env.ios[0].cb([{ isIntersecting: true }]);
  ok(env.calls.hot === 1, "[1] IO 报相交→onHot 升级");
}

// [2] ensure 时已在预取窗口内→同步 onHot
{
  const env = mkEnv();
  const el = mkEl({ k: "near", rect: { top: 100, bottom: 214, height: 114 } });
  env.hw.ensure(el);
  ok(env.calls.hot === 1, "[2] 预取窗口内 ensure→同步 onHot（不等 IO 首采）");
}

// [3] 降级：离开→demoteDelay 后 onCold；流式不降级
{
  const env = mkEnv({ streaming: false });
  const el = mkEl({ k: "d", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  env.ios[0].cb([{ isIntersecting: false }]);
  ok(env.timers.size === 1 && env.calls.cold === 0, "[3] 离开时排降级定时器、尚未降级");
  env.fireTimers();
  ok(env.calls.cold === 1, "[3] demoteDelay 后 onCold 降级");
}
{
  const env = mkEnv({ streaming: true });
  const el = mkEl({ k: "s", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  env.ios[0].cb([{ isIntersecting: false }]);
  ok(env.timers.size === 0, "[3] 流式消息离开不排降级");
}
// 相交会取消已排的降级
{
  const env = mkEnv({ streaming: false });
  const el = mkEl({ k: "c", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  env.ios[0].cb([{ isIntersecting: false }]);
  env.ios[0].cb([{ isIntersecting: true }]);
  env.fireTimers();
  ok(env.calls.cold === 0 && env.calls.hot >= 1, "[3] 相交取消已排降级，不误降级");
}

// [4] 核心自愈回归：节点被替换→旧观察者断开、新观察者 observe 新节点
{
  const env = mkEnv();
  const a = mkEl({ k: "A", rect: { top: 5000, bottom: 5114, height: 114 } });
  const b = mkEl({ k: "B", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(a);
  ok(env.ios.length === 1 && !env.ios[0].disconnected && env.ios[0].targets[0] === a, "[4] 先 observe A");
  env.hw.ensure(b);
  ok(env.ios.length === 2, "[4] 换节点后新建观察者");
  ok(env.ios[0].disconnected === true, "[4] 旧观察者已断开（旧版永不断开=漏洞根因）");
  ok(env.ios[1].targets[0] === b, "[4] 新观察者 observe 新节点 B");
  env.ios[1].cb([{ isIntersecting: true }]);
  ok(env.calls.hot === 1, "[4] 新节点相交仍能升级（自愈成功）");
}

// [5] 幂等：同节点重复 ensure 不重建
{
  const env = mkEnv();
  const el = mkEl({ k: "same", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el); env.hw.ensure(el); env.hw.ensure(el);
  ok(env.ios.length === 1 && env.ios[0].targets.length === 1, "[5] 同节点重复 ensure 只建一个观察者、observe 一次");
}

// [6] dispose
{
  const env = mkEnv();
  const el = mkEl({ k: "x", rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  env.hw.dispose();
  ok(env.ios[0].disconnected === true, "[6] dispose 断开观察者");
  env.hw.ensure(el);
  ok(env.ios.length === 2, "[6] dispose 后 ensure 重建观察者");
}

// [7] 隐藏 / 未落版不几何升级
{
  const env = mkEnv();
  const hid = mkEl({ k: "hid", hidden: true, rect: { top: 100, bottom: 214, height: 114 } });
  env.hw.ensure(hid);
  ok(env.calls.hot === 0, "[7] 隐藏元素坐标虽在窗口内也不做几何升级");
  env.ios[0].cb([{ isIntersecting: true }]);
  ok(env.calls.hot === 1, "[7] 隐藏元素揭示后 IO 相交仍升级");
}
{
  const env = mkEnv();
  const zero = mkEl({ k: "z", rect: { top: 100, bottom: 100, height: 0 } });
  env.hw.ensure(zero);
  ok(env.calls.hot === 0, "[7] 高为 0（未落版）不做几何升级");
}

// [8] 有 scroller：root=scroller、rootMargin 含半径
{
  const env = mkEnv();
  const sc = scroller();
  const el = mkEl({ k: "sc", scroller: sc, rect: { top: 5000, bottom: 5114, height: 114 } });
  env.hw.ensure(el);
  ok(env.ios[0].opts.root === sc, "[8] IO root 指向 data-conversation-scroll");
  ok(String(env.ios[0].opts.rootMargin).indexOf(String(R) + "px") !== -1, "[8] rootMargin 含预取半径");
}

console.log("\nhot-window 结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);
