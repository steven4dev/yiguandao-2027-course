var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// wrangler-config:config:middleware/patch-console-prefix
var prefix = "[zhili-board]";

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/middleware-patch-console-prefix.ts
["log", "debug", "info"].forEach((method) => {
  globalThis.console[method] = new Proxy(globalThis.console[method], {
    apply(target, thisArg, argumentsList) {
      return target.apply(thisArg, [prefix, ...argumentsList]);
    }
  });
});

// src/index.js
import { DurableObject } from "cloudflare:workers";

// ../islands/zhili-game/data.js
var T = {
  // 換段口令
  qi: "\u8D77",
  zuoyi: "\u4F5C\u63D6",
  gui: "\u8DEA",
  kouqiu: "\u53E9\u6C42",
  zaikouqiu: "\u518D\u53E9\u6C42",
  guidu: "\u8DEA\u8B80\u613F\u61FA\u6587",
  jugong: "\u97A0\u8EAC",
  zao_end: "\u65E9\u737B\u9999\u79AE\u7562",
  wu_end: "\u5348\u737B\u9999\u79AE\u7562",
  wan_end: "\u665A\u737B\u9999\u79AE\u7562",
  // 第 1 段
  mmsd: "\u660E\u660E\u4E0A\u5E1D",
  // 第 2 段 五叩首 9 位
  tian: "[\u5929]\u5730\u541B\u89AA\u5E2B",
  zhu: "[\u8AF8]\u5929\u795E\u8056",
  mi: "[\u5F4C]\u52D2\u7956\u5E2B",
  nan: "[\u5357]\u6D77\u53E4\u4F5B",
  wu: "[\u4E94]\u6559\u8056\u4EBA",
  huo: "[\u6D3B]\u4F5B\u5E2B\u5C0A",
  yue: "[\u6708]\u6167\u83E9\u85A9",
  fa: "\u5404\u4F4D[\u6CD5]\u5F8B\u4E3B",
  chang: "[\u9577]\u751F\u5927\u5E1D",
  // 三叩首 7 位
  zaojun: "[\u7076]\u541B",
  shizun: "[\u5E2B]\u5C0A",
  shimu: "[\u5E2B]\u6BCD",
  yuan: "\u93AE\u6BBF[\u5143]\u5E25",
  jiang: "\u93AE\u6BBF[\u5C07]\u8ECD",
  jiao: "[\u6559]\u5316\u83E9\u85A9",
  xian: "\u5404\u4F4D\u5927[\u4ED9]",
  // 一叩首 5 位
  dao: "[\u9053]\u9577",
  qian: "[\u524D]\u4EBA",
  dian: "[\u9EDE]\u50B3\u5E2B",
  yin: "[\u5F15]\u4FDD\u5E2B",
  zu: "\u81EA\u5DF1[\u7956]\u5148",
  // 第 3 段 愿懺文（拆成小段；○○○ 是自己的名字）
  v1qian: "\u9918\u860A\u25CB\u25CB\u25CB",
  v1kun: "\u4FE1\u58EB\u25CB\u25CB\u25CB",
  v1b: "\u8654\u5FC3\u8DEA\u5728",
  v1c: "\u660E\u660E\u4E0A\u5E1D\u84EE\u4E0B",
  v1d: "\u5E78[\u53D7\u771F\u50B3]",
  v2a: "\u5F4C\u52D2\u7956\u5E2B",
  v2b: "\u5999\u6CD5\u7121\u908A",
  v2c: "\u8B77\u5E87\u773E\u751F",
  v2d: "\u61FA\u6094\u4F5B\u524D",
  v2e: "[\u6539\u904E]\u81EA\u65B0",
  v2f: "\u540C\u8A3B\u5929\u76E4",
  v3a: "\u51E1\u4FC2\u4F5B\u5802",
  v3b: "\u985B\u5012\u932F\u4E82",
  v3c: "\u671B\u7948\u7956\u5E2B",
  v3d: "[\u8D66\u7F6A]\u5BB9\u5BEC",
  v4a: "\u5357\u7121\u963F\u5F4C",
  v4b: "[\u5341\u4F5B]",
  v4c: "\u5929\u5143",
  v4x: "\u9640\u4F5B",
  // 第 4 段
  lz: "\u8001\u4E2D\u5927\u6148\u5927\u60B2",
  mianjie: "\u773E\u751F\u514D\u52AB",
  jin: "[\u91D1]\u516C\u7956\u5E2B",
  ran: "[\u5929]\u7136\u53E4\u4F5B",
  zhong: "[\u4E2D]\u83EF\u8056\u6BCD",
  kao: "[\u8003]\u8A66\u9662\u9577",
  li: "\u6148[\u96E2]\u5927\u4ED9",
  hua: "\u6148[\u5316]\u771F\u541B",
  you: "\u6148[\u4F51]\u5E1D\u541B",
  zheng: "\u6148[\u6B63]\u5929\u541B",
  zhang: "[\u5F35]\u8001\u524D\u4EBA",
  yuanq: "[\u8881]\u524D\u4EBA",
  // 第 5 段
  cdqian: "\u6210\u9053[\u524D]\u4EBA",
  cddian: "\u6210\u9053[\u9EDE]\u50B3\u5E2B",
  // 第 6 段
  xiaomo: "[\u6D88\u9B54\u606F\u8003]",
  zhenxin: "[\u771F\u5FC3\u61FA\u6094]",
  // 配對用的稱呼
  t_dx: "\u5927\u4ED9",
  t_zj: "\u771F\u541B",
  t_dj: "\u5E1D\u541B",
  t_tj: "\u5929\u541B",
  k5: "\u4E94\u53E9\u9996",
  k3: "\u4E09\u53E9\u9996",
  k1: "\u4E00\u53E9\u9996"
};
var text = /* @__PURE__ */ __name((id) => (T[id] || id).replace(/[[\]]/g, ""), "text");
var ids = Object.keys(T);
var G5 = ["tian", "zhu", "mi", "nan", "wu", "huo", "yue", "fa", "chang"];
var G1 = ["dao", "qian", "dian", "yin", "zu"];
var Q5 = ["jin", "ran", "zhong"];

// ../islands/zhili-game/sim.js
var HZ = 120;
var DT = 1 / HZ;
var SIM_VER = 1;
var PH = 1.2;
var PW = 0.56;
var LAMP_UP = 2.5;
var AW = 10.4;
var RUN = 6.8;
var ACC = 62;
var AIR = 44;
var FRI = 74;
var JV = 13.2;
var GUP = 36;
var GDN = 46;
var CUT = 5;
var VMAX = 19;
var COY = 11;
var BUF = 14;
var STUN = 54;
var INV = 130;
var FALL = 96;
var STOMP = 9.5;
var SPRING = 17.6;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
__name(rng, "rng");
var shuffle = /* @__PURE__ */ __name((a, r) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const x = a[i];
    a[i] = a[j];
    a[j] = x;
  }
  return a;
}, "shuffle");
var tri = /* @__PURE__ */ __name((t, per) => {
  const m = (t % per + per) % per / per;
  return m < 0.5 ? m * 2 : 2 - m * 2;
}, "tri");
var mod = /* @__PURE__ */ __name((a, n) => (a % n + n) % n, "mod");
var pathCost = /* @__PURE__ */ __name((order2, xs, w) => {
  let c = 0, x = 0;
  for (const i of order2) {
    c += Math.abs(xs[i] - x);
    x = xs[i];
  }
  return c + (w - x);
}, "pathCost");
function fairSlots(k, n, xs, w, r) {
  const byCost = /* @__PURE__ */ new Map();
  const rec = /* @__PURE__ */ __name((cur, used) => {
    if (cur.length === k) {
      const c = Math.round(pathCost(cur, xs, w) * 10);
      if (!byCost.has(c)) byCost.set(c, []);
      byCost.get(c).push(cur);
      return;
    }
    for (let i = 0; i < n; i++) if (!(used & 1 << i)) rec([...cur, i], used | 1 << i);
  }, "rec");
  rec([], 0);
  let best = null, bc = 0;
  for (const [c, l] of byCost) if (!best || l.length > best.length || l.length === best.length && c < bc) {
    best = l;
    bc = c;
  }
  return best[Math.floor(r() * best.length)];
}
__name(fairSlots, "fairSlots");
function flowCost(place, n, w, v) {
  const loop = Math.max(n * 2.15, w + 1.2), off = /* @__PURE__ */ __name((i) => i * loop / n + 1.5, "off");
  let t = 0, x = 0;
  for (const i of place) {
    for (let k = 0; k < 900; k++) {
      const d = mod(off(i) - v * t, loop), lx = d - 0.6;
      if (d > 1.8 && d < w - 0.5 && Math.abs(lx - x) <= 0.3 + RUN * k / 30) {
        x = lx;
        break;
      }
      t += 1 / 30;
    }
    t += 0.4;
  }
  return t + (w - x) / RUN;
}
__name(flowCost, "flowCost");
function fairFlow(k, n, w, v, r) {
  const base = rng(90001 + k * 31 + n * 7), all = Array.from({ length: n }, (_, i) => i), c = [];
  for (let i = 0; i < 81; i++) c.push(flowCost(shuffle(all, base).slice(0, k), n, w, v));
  c.sort((a, b) => a - b);
  const T2 = c[34];
  let best = null, bd = 9;
  for (let i = 0; i < 60; i++) {
    const p = shuffle(all, r).slice(0, k), d = Math.abs(flowCost(p, n, w, v) - T2);
    if (d < bd) {
      bd = d;
      best = p;
    }
    if (d < 0.12) break;
  }
  return best;
}
__name(fairFlow, "fairFlow");
var COR = {
  1: [
    [["f", 8], ["u", 0.8], ["f", 2.4], ["u", -0.8], ["f", 3], ["g", 1.8], ["f", 5], ["e", 3.4, 1.1], ["f", 2]],
    [["f", 2.4], ["u", 0.8], ["f", 1.8], ["u", 0.8], ["f", 2.4], ["g", 2.2], ["u", -0.8], ["f", 2], ["u", -0.8], ["f", 3.6], ["e", 2.4, 1.3], ["f", 1.6]],
    [["f", 3], ["g", 2.2], ["f", 2.2], ["g", 2.4], ["f", 4]]
  ],
  2: [
    [["f", 2], ["u", 0.8], ["f", 1.6], ["u", 0.8], ["f", 1.6], ["u", 0.8], ["f", 5], ["e", 3.6, 1.9], ["E", 3.6, 2.6], ["g", 2.8], ["u", -1.6], ["f", 2.4], ["u", -0.8], ["f", 2.4]],
    [["f", 2.4], ["g", 6.6], ["mh", 1.9, 0.4, 4.3, 300, 0.1], ["f", 5], ["e", 3.6, 2.1], ["A", 3, 1.6, 2.2, 1.6], ["f", 1.6]],
    [["f", 1.8], ["g", 7.4], ["o", 1.4, 1.2, 0.9], ["o", 1.4, 4.6, 1.7], ["f", 1.8], ["u", 0.8], ["f", 5.2], ["e", 3.8, 2.4], ["E", 3.8, 1.6], ["u", -0.8], ["f", 2]],
    [["f", 2], ["u", 0.9], ["f", 1.6], ["g", 5.8], ["mv", 1.9, 1.95, 2, 260, -0.6], ["u", -0.9], ["f", 4.6], ["e", 3.4, 2.2], ["f", 1.4]],
    [["f", 2], ["g", 5.6], ["c", 2, 1.5, 0.5, 0.6, 0.2], ["f", 5.6], ["e", 4, 2.4], ["e", 4, 1.6], ["f", 1.4]]
  ],
  3: [
    [["f", 2], ["g", 10.6], ["o", 1.5, 1.5, 0.5], ["o", 1.5, 4.7, 1.2], ["o", 1.5, 7.8, 0.4], ["a", 3.1, 2.2, 1.6, 1.5], ["f", 3.4]],
    [["f", 2], ["g", 6.2], ["mv", 1.7, 2.25, 1.8, 230, -0.4], ["f", 4.6], ["e", 3.4, 2.4], ["A", 2.6, 1.7, 2.3, 1.2], ["u", 0.9], ["f", 2], ["u", -0.9], ["f", 1.6]],
    [["f", 1.8], ["g", 9.4], ["c", 3, 1.4, 1.7, 0.9, 0.2], ["f", 4.8], ["a", 2.4, 1.2, 2.6, 1.4], ["f", 1.6]],
    [["f", 2], ["s", 1.2], ["g", 6.4], ["o", 2.4, 2, 3.1], ["f", 5], ["e", 3.4, 2.6], ["E", 3.4, 1.9], ["f", 1.4]]
  ],
  4: [
    [["f", 2.2], ["g", 8.4], ["mh", 1.9, 0.4, 6, 330, 0.2], ["a", 4.2, 3, 1.2, 1.4], ["f", 2.6], ["w", 5, -20], ["f", 5], ["g", 2.2], ["f", 2.4]],
    [["f", 1.8], ["s", 1.2], ["g", 9.8], ["mh", 2.1, 2.4, 5.6, 300, 2.5], ["f", 5.2], ["e", 3.8, 2.8], ["A", 3, 1.8, 2.1, 1.8], ["f", 1.4]],
    [["f", 2], ["g", 10.4], ["c", 2, 1.4, 1.4, 0.9, 0.3], ["mv", 1.8, 6.7, 2.2, 220, -0.3], ["f", 5], ["e", 3.6, 2.6], ["f", 1.4]],
    [["f", 2], ["w", 8.4, -16], ["g", 8.4], ["o", 1.6, 1.4, 0.5], ["o", 1.6, 4.9, 0.9], ["f", 5], ["e", 3.6, 3], ["E", 3.6, 2.2], ["f", 1.4]],
    [["f", 2], ["u", 0.9], ["f", 1.6], ["g", 7.6], ["mh", 1.8, 0.4, 5.3, 250, 0.6], ["u", -0.9], ["f", 5], ["e", 3.4, 2.8], ["f", 1.4]]
  ],
  5: [
    [["f", 2], ["g", 12.6], ["c", 5, 1.5, 1.05, 0.5, 0.1], ["A", 5.6, 2, 2.3, 2.6], ["f", 3]],
    [["f", 2], ["g", 11.4], ["c", 2, 1.4, 1.5, 0.8, 0.2], ["mh", 1.7, 6.2, 9.2, 230, 0.6], ["a", 3.6, 1.8, 2.4, 1.6], ["f", 3]],
    [["f", 2], ["g", 13], ["c", 2, 1.4, 1.6, 0.9, 0.3], ["mv", 1.6, 6.8, 2, 200, -0.2], ["c", 1, 1.5, 0, 9.9, 0.4], ["f", 4.8], ["e", 3.4, 2.8], ["A", 2.6, 1.8, 2.2, 1.4], ["f", 1.4]]
  ],
  6: [
    [["f", 2], ["u", 0.8], ["f", 1.4], ["u", 0.8], ["f", 4.6], ["e", 3.4, 2.8], ["g", 7.2], ["mh", 1.8, 0.4, 5, 260, 1.4], ["u", -1.6], ["f", 3]],
    [["f", 1.8], ["s", 1.2], ["g", 8.6], ["c", 2, 1.5, 1.4, 2.8, 2.4], ["w", 6, 14], ["f", 6], ["e", 4.4, 2.8], ["E", 4.4, 2], ["f", 1.6]],
    [["f", 2], ["g", 8.2], ["o", 1.4, 1.3, 0.6], ["mv", 1.7, 4.9, 2.1, 210, -0.2], ["f", 4.6], ["e", 3.4, 3], ["f", 1.4]],
    [["f", 2.4], ["g", 2.6], ["f", 4.6], ["e", 3.2, 2.4], ["f", 1.4]],
    [["f", 6]]
  ]
};
function buildCourse({ ch = 1, hint = 0, seed = 1, gender = "qian" }) {
  const hard = hint === 0 ? 1 : 0, r = rng(seed * 7919 + ch * 131 + 17), L = { ch, hint, hard, crFall: hard ? CR_HARD : CR_FALL, seed, gender, segs: [], items: [], arenas: [], nFoe: 0, nCr: 0, goal: 0 };
  let X = 0, sect = 1, corN = 0;
  const seg = /* @__PURE__ */ __name((o) => {
    const s = { i: L.segs.length, x0: X, x1: X, biome: sect, solids: [], movers: [], foes: [], crs: [], springs: [], winds: [], arena: null, ...o };
    L.segs.push(s);
    return s;
  }, "seg");
  const item = /* @__PURE__ */ __name((label, kind) => {
    L.items.push({ sect, label, kind });
    return L.items.length - 1;
  }, "item");
  function cor(k) {
    const list = COR[sect], ops = list[(k ?? corN++) % list.length], s = seg({ kind: "cor" });
    let x = X, h = 0, lastF = null, gx = 0, gw = 0;
    for (const o of ops) {
      if (o[0] === "E" || o[0] === "A") {
        if (!hard) continue;
        o0(o);
        continue;
      }
      o0(o);
    }
    function o0(o) {
      const [op0, a, b, c, d, e2] = o, op = op0.toLowerCase(), sp = hard ? 1.35 : 1;
      if (op === "f") {
        if (lastF && lastF.x1 === x && lastF.y1 === h) {
          lastF.x1 += a;
        } else {
          lastF = { x0: x, x1: x + a, y1: h, t: "g" };
          s.solids.push(lastF);
        }
        x += a;
      } else if (op === "u") h = Math.round((h + a) * 100) / 100;
      else if (op === "g") {
        gx = x;
        gw = a;
        x += a;
        lastF = null;
        (s.gaps ||= []).push({ x0: gx, x1: x });
      } else if (op === "mh") s.movers.push({ ax: "x", x: gx + b, w: a - hard * 0.25, y: e2, amp: c - b, per: Math.round(d / (hard ? 1.15 : 1)) });
      else if (op === "mv") s.movers.push({ ax: "y", x: gx + b, w: a - hard * 0.2, y: e2, amp: c, per: Math.round(d / (hard ? 1.15 : 1)) });
      else if (op === "c") {
        for (let i = 0; i < a; i++) s.crs.push({ id: L.nCr++, x0: gx + d + i * (b + c), x1: gx + d + i * (b + c) + b, y1: e2 });
      } else if (op === "o") s.solids.push({ x0: gx + b, x1: gx + b + a, y1: c, t: "o" });
      else if (op === "e") {
        const n = s.foes.filter((f) => f.on === lastF).length;
        s.foes.push({ id: L.nFoe++, on: lastF, x0: x - a - 0.3, amp: a, y: h, per: Math.round(2 * a / (b * sp) * HZ), ph: n ? 0.5 : 0 });
      } else if (op === "a") {
        const bx = gw && x === gx + gw ? gx : x - 4;
        s.foes.push({ id: L.nFoe++, x0: bx + a, amp: d, y: c, per: Math.round(2 * d / (b * sp) * HZ), ph: op0 === "A" ? 0.5 : 0, air: 1 });
      } else if (op === "s") {
        s.springs.push({ x0: x - a - 0.1, x1: x - 0.1, y: h });
      } else if (op === "w") s.winds.push({ x0: x, x1: x + a, ax: b * (hard ? 1.25 : 1), per: hard ? 260 : 0 });
    }
    __name(o0, "o0");
    s.x1 = X = x;
    return s;
  }
  __name(cor, "cor");
  function arena(o) {
    const pv = L.segs[L.segs.length - 1];
    if (pv && pv.kind === "arena") {
      const g = seg({ kind: "cor" });
      g.solids.push({ x0: X, x1: X + 3, y1: 0, t: "g" });
      g.x1 = X = X + 3;
    }
    const w = o.w || AW, s = seg({ kind: "arena" }), A = { i: L.arenas.length, seg: s.i, x0: X, x1: X + w, w, mode: "static", lamps: [], steps: [], ...o };
    s.arena = A;
    L.arenas.push(A);
    const n = A.lamps.length, h = o.hs || [];
    const slot = /* @__PURE__ */ __name((i) => n === 1 ? w / 2 : 1.3 + i * (w - 2.6) / (n - 1), "slot");
    if (A.mode === "crumble") {
      s.solids.push({ x0: X, x1: X + 0.55, y1: 0, t: "g" }, { x0: X + w - 0.55, x1: X + w, y1: 0, t: "g" });
      (s.gaps ||= []).push({ x0: X + 0.55, x1: X + w - 0.55 });
      for (let i = 0; i < n; i++) s.crs.push({ id: L.nCr++, x0: X + slot(i) - 0.74, x1: X + slot(i) + 0.74, y1: 0 });
    } else if (o.hs) {
      const sp = (w - 2.6) / (n - 1);
      let x = X;
      for (let i = 0; i < n; i++) {
        const e2 = i === n - 1 ? X + w : X + slot(i) + sp / 2;
        const last = s.solids[s.solids.length - 1];
        if (last && last.y1 === h[i]) last.x1 = e2;
        else s.solids.push({ x0: x, x1: e2, y1: h[i], t: "g" });
        x = e2;
      }
    } else s.solids.push({ x0: X, x1: X + w, y1: 0, t: "g" });
    A.lamps.forEach((l, i) => {
      l.dx = slot(i);
      l.y = (h[i] || 0) + LAMP_UP;
    });
    if (A.mode === "lift") {
      A.lamps.forEach((l, i) => {
        l.y = 4.2;
        s.movers.push({ ax: "y", x: X + l.dx - 0.75, w: 1.5, y: 0.15, amp: 1.55, per: 300, ph: i * 3 % 5 / 5 });
      });
    }
    if (A.mode === "flow") {
      A.loop = Math.max(n * 2.15, w + 1.2);
      A.v = o.v || 1.7;
      A.lamps.forEach((l, i) => {
        l.dx = i * A.loop / n + 1.5;
      });
    }
    if (hard && !o.foe && !o.hs && !o.cmd && (A.mode === "flow" || A.kind === "sort" || A.kind === "pair" || A.kind === "period")) o.foe = [2.2, w - 4, 2 + sect * 0.1];
    if (o.foe) s.foes.push({ id: L.nFoe++, x0: X + o.foe[0], amp: o.foe[1], y: o.foe[3] || 0, per: Math.round(2 * o.foe[1] / o.foe[2] * HZ), ph: 0, air: o.foe[3] ? 1 : 0 });
    s.x1 = X = X + w;
    return A;
  }
  __name(arena, "arena");
  function pick(want, extra, o = {}) {
    const all = want.length + extra.length, w = o.w || AW, xs = [];
    for (let i = 0; i < all; i++) xs.push(all === 1 ? w / 2 : 1.3 + i * (w - 2.6) / (all - 1));
    const place = o.mode === "flow" ? fairFlow(want.length, all, w, o.v || 1.7, r) : fairSlots(want.length, all, xs, w, r);
    const lamps2 = new Array(all).fill(null), ex = shuffle(extra, r);
    place.forEach((p, k) => {
      lamps2[p] = { id: want[k] };
    });
    let e2 = 0;
    for (let i = 0; i < all; i++) if (!lamps2[i]) lamps2[i] = { id: ex[e2++] };
    const A = arena({ kind: "pick", lamps: lamps2, steps: want.map((id) => ({ want: id, item: item(text(id), o.cat || "name") })), ...o });
    if (A.mode === "shuffle") {
      let sw, best = null, bd = 99;
      const mid = xs.map((x) => x), goal = (all === 4 ? 2.6 : 2) * (mid[1] - mid[0]);
      for (let tryN = 0; tryN < 40; tryN++) {
        const q = [], pos = lamps2.map((_, i) => i);
        let lst = "";
        for (let k = 0; k < (o.swaps || 4); k++) {
          let i, j, key;
          do {
            i = Math.floor(r() * all);
            j = Math.floor(r() * all);
            key = Math.min(i, j) + "-" + Math.max(i, j);
          } while (i === j || key === lst);
          lst = key;
          const li = pos.indexOf(i), lj = pos.indexOf(j);
          pos[li] = j;
          pos[lj] = i;
          q.push([li, lj]);
        }
        const at = want.map((id) => xs[pos[lamps2.findIndex((l) => l.id === id)]]);
        let c = 0;
        for (let k = 1; k < at.length; k++) c += Math.abs(at[k] - at[k - 1]);
        c += (w - at[at.length - 1]) * 0.5;
        const d = Math.abs(c - goal * (want.length - 1) * 0.75 - w * 0.25);
        if (d < bd) {
          bd = d;
          best = q;
        }
        if (d < 0.9) break;
      }
      sw = best;
      A.swaps = sw;
      A.tShow = 210 + all * 30;
      A.tRoll = 48;
      A.tSwap = o.tSwap || 66;
      A.tOpen = A.tShow + A.tRoll + A.tSwap * sw.length;
    }
    return A;
  }
  __name(pick, "pick");
  const count = /* @__PURE__ */ __name((n, ask, key) => arena({ kind: "count", w: 9.2, lamps: [{ id: "one" }, { id: "ten" }], need: n, ask, steps: [{ want: n, item: item(`${ask}\uFF1A${cn(n)}\u53E9\u9996`, "count") }], key }), "count");
  const cmd = /* @__PURE__ */ __name((want, extra) => pick(want, extra, { cat: "cmd", cmd: 1 }), "cmd");
  const quiz = /* @__PURE__ */ __name((kind, qs, lampIds, banner) => {
    const ls = shuffle(lampIds, r);
    return arena({ kind, reuse: 1, lamps: ls.map((id) => ({ id })), steps: qs.map(([show, want, label]) => ({ show, want, item: item(label, kind) })), banner });
  }, "quiz");
  const S1 = [0, 0.8, 0, 0.8, 0], S2 = [0, 0.8, 1.6, 0.8, 0], S3 = [0.8, 0, 0.8, 1.6, 0.8], rest = /* @__PURE__ */ __name((list, not) => list.filter((x) => !not.includes(x)), "rest");
  const some = /* @__PURE__ */ __name((list, k) => shuffle(list, r).slice(0, k), "some");
  const C = {
    1() {
      cor(0);
      cmd(["zuoyi", "gui"], ["qi", "kouqiu"]);
      cor(1);
      pick(["mmsd"], ["mi", "tian", "nan"], { hs: [0, 0.8, 0.8, 0] });
      count(10, "\u660E\u660E\u4E0A\u5E1D", "mmsd");
      cor(2);
    },
    2() {
      cor(0);
      cmd(["qi", "zuoyi", "gui"], ["kouqiu", "guidu"]);
      const w = [G5.slice(0, 3), G5.slice(3, 6), G5.slice(6)];
      pick(w[0], some([...w[1], ...w[2]], 2), { hs: S1 });
      cor(1);
      pick(w[1], some([...w[0].slice(1), ...w[2]], 2), { hs: S2 });
      cor(2);
      pick(w[2], some([...w[0], ...w[1].slice(1)], 2), { hs: S3 });
      count(5, "\u9019\u4E5D\u4F4D", "g5");
      cor(3);
      pick(["zaojun", "shizun", "shimu"], ["huo", "jiao"], { mode: "lift" });
      pick(["yuan", "jiang", "jiao", "xian"], [some(["zaojun", "qian", "nan"], 1)[0]], { mode: "lift" });
      count(3, "\u9019\u4E03\u4F4D", "g3");
      cor(4);
      pick(G1, [], { mode: "crumble" });
      count(1, "\u9019\u4E94\u4F4D", "g1");
    },
    3() {
      cor(0);
      cmd(["guidu"], ["qi", "zuoyi", "kouqiu"]);
      const me = gender === "kun" ? "v1kun" : "v1qian", ot = gender === "kun" ? "v1qian" : "v1kun", F = { mode: "flow", cat: "vow" };
      pick([me, "v1b", "v1c", "v1d"], [ot], F);
      count(3, "\u7B2C\u4E00\u53E5", "v1");
      cor(1);
      pick(["v2a", "v2b", "v2c", "v2d", "v2e", "v2f"], [], { ...F, v: 1.9 });
      count(3, "\u7B2C\u4E8C\u53E5", "v2");
      cor(2);
      pick(["v3a", "v3b", "v3c", "v3d"], ["v2d"], { ...F, v: 2.1 });
      count(10, "\u7B2C\u4E09\u53E5", "v3");
      cor(3);
      pick(["v4a", "v4b", "v4c"], ["v4x", "v1c"], { ...F, v: 2.3 });
      count(10, "\u7B2C\u56DB\u53E5", "v4");
    },
    4(final) {
      cor(0);
      cmd(["qi", "zuoyi", "gui", "kouqiu"], ["zaikouqiu"]);
      pick(["lz", "mianjie"], ["xiaomo", "zhenxin"], { hs: [0, 0.8, 0.8, 0], cat: "vow" });
      count(100, "\u773E\u751F\u514D\u52AB", "q100");
      cor(1);
      pick(Q5, ["nan"], { mode: "shuffle", swaps: 4, foe: [2, 6, 1.6] });
      count(5, "\u9019\u4E09\u4F4D", "q5");
      cor(2);
      pick(["kao", "li", "hua", "you"], [], { mode: "shuffle", swaps: 4, tSwap: 60 });
      cor(3);
      pick(["zheng", "zhang", "yuanq"], ["qian"], { mode: "shuffle", swaps: 5, tSwap: 54, foe: [2, 6, 2] });
      if (!final) quiz("pair", [["\u6148\u96E2", "t_dx", "\u6148\u96E2\u5927\u4ED9"], ["\u6148\u5316", "t_zj", "\u6148\u5316\u771F\u541B"], ["\u6148\u4F51", "t_dj", "\u6148\u4F51\u5E1D\u541B"], ["\u6148\u6B63", "t_tj", "\u6148\u6B63\u5929\u541B"]], ["t_dx", "t_zj", "t_dj", "t_tj"]);
      count(3, "\u9019\u4E03\u4F4D", "q3");
      cor(4);
    },
    5(final) {
      cor(0);
      if (!final) {
        const five = some(["huo", "chang", "ran", "zhong", "nan"], 2), three = ["shizun", some(["kao", "zaojun", "zhang", "yuanq", "shimu"], 1)[0]], one = some(["qian", "cdqian", "dian", "dao"], 2);
        const q = shuffle([...five.map((i) => [text(i), "k5", `${text(i)}\uFF1A\u4E94\u53E9\u9996`]), ...three.map((i) => [text(i), "k3", `${text(i)}\uFF1A\u4E09\u53E9\u9996`]), ...one.map((i) => [text(i), "k1", `${text(i)}\uFF1A\u4E00\u53E9\u9996`])], r);
        quiz("sort", q.slice(0, 3), ["k5", "k3", "k1"]);
        cor(1);
        quiz("sort", q.slice(3), ["k5", "k3", "k1"]);
        cor(2);
      }
      cmd(["qi", "zuoyi", "gui"], ["kouqiu", "zaikouqiu"]);
      if (final) cor(1);
      pick(["cdqian", "cddian"], ["qian", "dian", "zhang"], { mode: "crumble" });
      count(1, "\u9019\u5169\u4F4D", "s5");
    },
    6() {
      cor(0);
      cmd(["qi", "zuoyi", "gui", "zaikouqiu"], ["kouqiu"]);
      const per = shuffle(["zao", "wu", "wan"], r), P = { zao: ["\u65E9", "xiaomo"], wu: ["\u5348", "none"], wan: ["\u665A", "zhenxin"] };
      per.forEach((p, i) => {
        cor(i + 1);
        arena({ kind: "period", per: p, open: 1, lamps: shuffle(["xiaomo", "zhenxin", "mianjie"], r).map((id) => ({ id })), steps: [{ want: P[p][1], item: item(`${P[p][0]}\uFF1A${p === "wu" ? "\u4E0D\u62DC\u9019\u4E00\u767E\u53E9\u9996" : text(P[p][1])}`, "period") }] });
        if (p !== "wu") count(100, p === "zao" ? "\u6D88\u9B54\u606F\u8003" : "\u771F\u5FC3\u61FA\u6094", "q100");
      });
      const last = per[2] + "_end";
      L.last = per[2];
      pick(["qi", "zuoyi", last, "jugong"], [rest(["zao_end", "wu_end", "wan_end"], [last])[Math.floor(r() * 2)]], { cat: "cmd", cmd: 1, endPer: per[2] });
    }
  };
  if (ch >= 1 && ch <= 6) {
    sect = ch;
    if (ch > 1) {
      const g = seg({ kind: "cor" });
      g.solids.push({ x0: X, x1: X + 4, y1: 0, t: "g" });
      g.x1 = X = X + 4;
    }
    C[ch](false);
  } else for (sect = 1; sect <= 6; sect++) {
    corN = 0;
    C[sect](true);
  }
  sect = Math.min(sect, 6);
  const e = seg({ kind: "end" });
  e.solids.push({ x0: X, x1: X + 14, y1: 0, t: "g" });
  L.goal = X + 6.5;
  e.x1 = X = X + 14;
  L.len = X;
  return L;
}
__name(buildCourse, "buildCourse");
var cn = /* @__PURE__ */ __name((n) => ({ 1: "\u4E00", 3: "\u4E09", 5: "\u4E94", 10: "\u5341", 100: "\u4E00\u767E" })[n] || String(n), "cn");
function newState(L) {
  return { t: 0, p: { x: 2.2, y: 0, vx: 0, vy: 0, on: 1, face: 1, coy: 0, buf: 0, jh: 0, stun: 0, inv: 0, fall: 0, sx: 2.2, sy: 0, mv: -1, drop: 0, cr: -1 }, si: 0, segT: L.segs.map(() => -1), foe: new Array(L.nFoe).fill(0), cr: new Array(L.nCr).fill(0), A: L.arenas.map(() => ({ step: 0, count: 0, lit: 0, ans: "", done: 0, lock: 0 })), res: new Array(L.items.length).fill(0), minX: 0, fin: -1, falls: 0, hits: 0, ev: [] };
}
__name(newState, "newState");
var segClock = /* @__PURE__ */ __name((S, i) => S.segT[i] < 0 ? 0 : S.t - S.segT[i], "segClock");
function moverPos(m, c, o = { x: 0, y: 0 }) {
  const k = tri(c + (m.ph || 0) * m.per, m.per);
  o.x = m.ax === "x" ? m.x + m.amp * k : m.x;
  o.y = m.ax === "y" ? m.y + m.amp * k : m.y;
  return o;
}
__name(moverPos, "moverPos");
function foePos(f, c, o = { x: 0, y: 0 }) {
  const u = c + f.ph * f.per;
  o.x = f.x0 + f.amp * tri(u, f.per);
  o.y = f.y + (f.air ? 0.5 * tri(u, 150) : 0);
  o.dir = mod(u, f.per) / f.per < 0.5 ? 1 : -1;
  return o;
}
__name(foePos, "foePos");
function lampPos(A, a, i, c) {
  const l = A.lamps[i];
  if (A.mode === "flow") {
    const d = mod(l.dx - A.v * c * DT, A.loop);
    return { x: A.x0 - 0.6 + d, y: l.y, on: d > 1.5 && d < A.w - 0.3, d };
  }
  if (A.mode === "shuffle") {
    let sx = l.dx, sz = 0;
    const base = A.tShow + A.tRoll, k = c - base, pos = A.lamps.map((_, j) => j);
    if (k >= 0) {
      const n = Math.floor(k / A.tSwap);
      for (let q = 0; q < Math.min(n, A.swaps.length); q++) {
        const [u, v] = A.swaps[q];
        const w = pos[u];
        pos[u] = pos[v];
        pos[v] = w;
      }
      sx = A.lamps[pos[i]].dx;
      if (n < A.swaps.length) {
        const [u, v] = A.swaps[n];
        if (i === u || i === v) {
          const f = (k - n * A.tSwap) / A.tSwap, e = f * f * (3 - 2 * f), to = A.lamps[pos[i === u ? v : u]].dx;
          sx += (to - sx) * e;
          sz = (i === u ? 1 : -1) * 4 * f * (1 - f);
        }
      }
    }
    return { x: A.x0 + sx, y: l.y, on: c >= A.tOpen, z: sz };
  }
  return { x: A.x0 + l.dx, y: l.y, on: true };
}
__name(lampPos, "lampPos");
var CR_FALL = 120;
var CR_HARD = 82;
var CR_BACK = 330;
var gusting = /* @__PURE__ */ __name((w, c) => !w.per || c % w.per < w.per * 0.55, "gusting");
var _m = { x: 0, y: 0 };
var _m2 = { x: 0, y: 0 };
var _f = { x: 0, y: 0 };
function step(L, S, inp) {
  if (S.fin >= 0) return S;
  const p = S.p, H = PW / 2, ev = S.ev;
  S.t++;
  let si = S.si;
  while (si < L.segs.length - 1 && p.x >= L.segs[si].x1) si++;
  while (si > 0 && p.x < L.segs[si].x0) si--;
  S.si = si;
  if (S.segT[si] < 0) {
    S.segT[si] = S.t;
    ev.push(["seg", si]);
  }
  const a = Math.max(0, si - 1), b = Math.min(L.segs.length - 1, si + 1);
  for (let i = a; i <= b; i++) for (const c of L.segs[i].crs) {
    const v = S.cr[c.id];
    if (v > 0) {
      S.cr[c.id] = v + 1;
      if (v + 1 >= CR_BACK) S.cr[c.id] = 0;
      else if (v + 1 === L.crFall) ev.push(["crumble", c.id]);
    }
  }
  const press = inp & 4 && !p.jh;
  p.jh = inp & 4 ? 1 : 0;
  if (p.fall > 0) {
    p.fall--;
    p.vx = p.vy = 0;
    if (p.fall === 0) {
      p.x = p.sx;
      p.y = p.sy;
      p.on = 1;
      p.inv = 60;
      p.mv = p.cr = -1;
      ev.push(["back"]);
    }
    p.buf = 0;
    return S;
  }
  if (p.on && p.mv >= 0) {
    const s = L.segs[p.mvs], m = s.movers[p.mv], c = segClock(S, p.mvs);
    moverPos(m, c, _m);
    moverPos(m, Math.max(0, c - 1), _m2);
    p.x += _m.x - _m2.x;
    p.y = _m.y;
  }
  if (p.buf > 0) p.buf--;
  if (press) p.buf = BUF;
  if (p.coy > 0) p.coy--;
  if (p.inv > 0) p.inv--;
  if (p.drop > 0) p.drop--;
  let dir = (inp & 2 ? 1 : 0) - (inp & 1 ? 1 : 0);
  if (p.stun > 0) {
    p.stun--;
    dir = 0;
  }
  let wind = 0;
  for (let i = a; i <= b; i++) for (const w of L.segs[i].winds) if (p.x > w.x0 && p.x < w.x1 && gusting(w, segClock(S, i))) wind += w.ax;
  if (dir) {
    p.face = dir;
    const ac = p.on ? ACC : AIR;
    const t = dir * RUN;
    if (p.vx * dir < RUN) {
      p.vx += dir * ac * DT * (p.on && p.vx * dir < 0 ? 1.7 : 1);
      if (p.vx * dir > RUN) p.vx = t;
    }
  } else {
    const f = (p.on ? FRI : AIR * 0.55) * DT * (p.stun > 0 ? 0.35 : 1);
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - (p.vx > 0 ? f : -f);
  }
  if (wind) {
    p.vx += wind * DT * (p.on ? 0.55 : 1);
    if (p.vx < -RUN * 1.15) p.vx = -RUN * 1.15;
    if (p.vx > RUN * 1.3) p.vx = RUN * 1.3;
  } else if (Math.abs(p.vx) > RUN && !p.stun) p.vx -= (p.vx > 0 ? 1 : -1) * AIR * DT * 0.5;
  if (p.buf > 0 && !p.stun && (p.on || p.coy > 0)) {
    if (inp & 8 && p.on && p.ow) {
      p.drop = 24;
      p.on = 0;
      p.coy = 0;
      p.buf = 0;
      p.vy = -2;
      p.mv = p.cr = -1;
    } else {
      p.vy = JV;
      p.on = 0;
      p.coy = 0;
      p.buf = 0;
      p.mv = p.cr = -1;
      p.up = 1;
      ev.push(["jump"]);
    }
  }
  if (!p.on) {
    if (p.up && p.vy > CUT && !(inp & 4)) {
      p.vy = CUT;
      p.up = 0;
    }
    p.vy -= (p.vy > 0 ? GUP : GDN) * DT;
    if (p.vy < -VMAX) p.vy = -VMAX;
    if (p.vy <= 0) p.up = 0;
  }
  const px = p.x;
  let nx = p.x + p.vx * DT;
  if (nx < S.minX + H) {
    nx = S.minX + H;
    if (p.vx < 0) p.vx = 0;
  }
  for (let i = a; i <= b; i++) for (const s of L.segs[i].solids) if (s.t === "g" && s.y1 > p.y + 0.06) {
    if (px + H <= s.x0 + 1e-6 && nx + H > s.x0) {
      nx = s.x0 - H;
      if (p.vx > 0) p.vx = 0;
    } else if (px - H >= s.x1 - 1e-6 && nx - H < s.x1) {
      nx = s.x1 + H;
      if (p.vx < 0) p.vx = 0;
    }
  }
  for (let i = a; i <= si; i++) {
    const A2 = L.segs[i].arena;
    if (!A2) continue;
    const st = S.A[A2.i];
    if (px < A2.x1 && nx + H > A2.x1 && !gateOpen(A2, st)) {
      nx = A2.x1 - H;
      if (p.vx > 0) p.vx = 0;
      ev.push(["gate", A2.i]);
    }
  }
  p.x = nx;
  const py = p.y;
  let ny = p.on ? p.y : p.y + p.vy * DT, land = null, lm = -1, lms = -1, lc = -1, ow = 0;
  const over = /* @__PURE__ */ __name((x0, x1) => p.x + H > x0 + 0.02 && p.x - H < x1 - 0.02, "over");
  const tryTop = /* @__PURE__ */ __name((y1, one) => (p.vy <= 0 || p.on) && py >= y1 - 0.02 - (one ? 0.06 : 0) && ny <= y1 + (p.on ? 0.05 : 0) && (land === null || y1 > land) && !(one && p.drop > 0), "tryTop");
  for (let i = a; i <= b; i++) {
    const s = L.segs[i];
    for (const o of s.solids) if (over(o.x0, o.x1)) {
      if (tryTop(o.y1, o.t === "o")) {
        land = o.y1;
        lm = lc = -1;
        ow = o.t === "o" ? 1 : 0;
        if (o.t === "g") p.safe = o;
      }
    }
    for (const c of s.crs) if (S.cr[c.id] < L.crFall && over(c.x0, c.x1) && tryTop(c.y1, 1)) {
      land = c.y1;
      lc = c.id;
      lm = -1;
      ow = 0;
      p.safe = null;
    }
    for (let j = 0; j < s.movers.length; j++) {
      const m = s.movers[j], c = segClock(S, i);
      moverPos(m, c, _m);
      moverPos(m, Math.max(0, c - 1), _m2);
      if (!over(_m.x, _m.x + m.w) || p.drop > 0) continue;
      if ((p.vy <= _m.y - _m2.y + 1e-3 || p.on) && py >= _m2.y - 0.08 && ny <= _m.y + (p.on ? 0.05 : 0) && (land === null || _m.y > land)) {
        land = _m.y;
        lm = j;
        lms = i;
        lc = -1;
        ow = 1;
        p.safe = null;
      }
    }
  }
  if (land !== null) {
    if (!p.on) ev.push(["land", p.vy]);
    p.y = land;
    p.vy = 0;
    p.on = 1;
    p.mv = lm;
    p.mvs = lms;
    p.cr = lc;
    p.ow = ow;
    if (lc >= 0 && S.cr[lc] === 0) {
      S.cr[lc] = 1;
      ev.push(["shake", lc]);
    }
    const o = p.safe;
    if (o && lm < 0 && lc < 0 && p.x > o.x0 + 0.5 && p.x < o.x1 - 0.5) {
      p.sx = p.x;
      p.sy = p.y;
    }
  } else {
    if (p.on) {
      p.coy = COY;
      p.on = 0;
      p.vy = 0;
      p.mv = p.cr = -1;
    }
    p.y = ny;
  }
  if (p.y < -4.2) {
    p.fall = FALL;
    p.vx = p.vy = 0;
    S.falls++;
    p.on = 0;
    ev.push(["fall"]);
    return S;
  }
  if (p.vy <= 0) {
    for (let i = a; i <= b; i++) for (const s of L.segs[i].springs) if (p.on && p.x > s.x0 && p.x < s.x1 && Math.abs(p.y - s.y) < 0.1 && (inp & 4 || py > s.y + 0.02)) {
      p.vy = SPRING;
      p.on = 0;
      p.up = 0;
      p.buf = 0;
      ev.push(["spring", s.x0]);
    }
  }
  for (let i = a; i <= b; i++) {
    const c = segClock(S, i);
    for (const f of L.segs[i].foes) {
      if (S.foe[f.id]) continue;
      foePos(f, c, _f);
      const dx = p.x - _f.x, dy = p.y - _f.y;
      if (Math.abs(dx) < 0.62 && dy > -PH + 0.1 && dy < 0.8) {
        if (p.vy < 0 && py > _f.y + 0.3) {
          S.foe[f.id] = S.t;
          p.vy = STOMP;
          p.on = 0;
          p.up = 0;
          ev.push(["puff", f.id, _f.x, _f.y]);
        } else if (!p.inv) {
          p.stun = STUN;
          p.inv = INV;
          p.vx = (dx >= 0 ? 1 : -1) * 5;
          p.vy = 6;
          p.on = 0;
          p.up = 0;
          p.mv = p.cr = -1;
          S.hits++;
          ev.push(["hit", f.id]);
        }
      }
    }
  }
  const A = L.segs[si].arena;
  if (A) lamps(L, S, A, S.A[A.i], segClock(S, si), py);
  for (let i = a; i <= si; i++) {
    const A2 = L.segs[i].arena;
    if (A2 && px + H <= A2.x1 && p.x + H > A2.x1 && S.minX < A2.x1 - H * 2 - 0.02) submit(L, S, A2, S.A[A2.i]);
  }
  for (let i = a; i <= si; i++) {
    const A2 = L.segs[i].arena;
    if (A2 && S.A[A2.i].done && p.x - H > A2.x1) S.minX = Math.max(S.minX, A2.x1);
  }
  if (p.x >= L.goal) {
    const f = p.x > px ? (L.goal - px) / (p.x - px) : 1;
    S.fin = Math.round((S.t - 1 + Math.max(0, Math.min(1, f))) * 1e3 / HZ);
    ev.push(["fin", S.fin]);
  }
  return S;
}
__name(step, "step");
var gateOpen = /* @__PURE__ */ __name((A, st) => st.done || A.open || A.kind === "count" && st.count > 0, "gateOpen");
var mark = /* @__PURE__ */ __name((S, it, ok) => {
  if (S.res[it] === 0) S.res[it] = ok ? 1 : 2;
}, "mark");
function lamps(L, S, A, st, c, py) {
  const p = S.p;
  if (st.lock > 0) st.lock--;
  if (st.done || p.vy <= 0) return;
  const h0 = py + PH, h1 = p.y + PH;
  for (let i = 0; i < A.lamps.length; i++) {
    if (!A.reuse && A.kind !== "count" && st.lit & 1 << i) continue;
    const q = lampPos(A, st, i, c);
    if (!q.on || Math.abs(p.x - q.x) > 0.62 || h1 < q.y || h0 > q.y + 0.12) continue;
    p.vy = -1.5;
    p.up = 0;
    const id = A.lamps[i].id;
    if (A.kind === "count") {
      const add = id === "ten" ? 10 : 1;
      st.count = Math.min(200, st.count + add);
      S.ev.push(["count", A.i, i, st.count]);
      return;
    }
    if (A.kind === "period") {
      if (!st.ans) {
        st.ans = id;
        st.lit = 1 << i;
        S.ev.push(["ans", A.i, i]);
      }
      return;
    }
    const w = A.steps[st.step];
    if (id === w.want) {
      mark(S, w.item, true);
      st.lit = A.reuse ? 1 << i : st.lit | 1 << i;
      st.step++;
      S.ev.push(["right", A.i, i, w.item]);
      if (st.step >= A.steps.length) {
        st.done = 1;
        S.ev.push(["done", A.i]);
      }
    } else if (!st.lock) {
      mark(S, w.item, false);
      st.lock = 40;
      S.ev.push(["wrong", A.i, i, w.item]);
    }
    return;
  }
}
__name(lamps, "lamps");
function submit(L, S, A, st) {
  if (st.done) return;
  const w = A.steps[0];
  const ok = A.kind === "count" ? st.count === w.want : A.kind === "period" ? (st.ans || "none") === w.want : true;
  if (A.kind === "pick" || A.reuse) return;
  mark(S, w.item, ok);
  if (!ok && L.hint > 0) {
    const p = S.p;
    p.x = A.x1 - 0.9;
    p.vx = -4;
    p.vy = 5;
    p.on = 0;
    p.stun = 30;
    p.mv = p.cr = -1;
    st.count = 0;
    st.ans = "";
    st.lit = 0;
    S.ev.push(["retry", A.i, w.item]);
    return;
  }
  st.done = 1;
  S.ev.push([ok ? "pass" : "miss", A.i, w.item]);
}
__name(submit, "submit");
function score(S) {
  const n = S.res.length, ok = S.res.filter((x) => x === 1).length;
  return { ok, n, pts: ok === n ? 100 : Math.min(99, Math.floor(ok * 100 / n)), perfect: ok === n };
}
__name(score, "score");
function unpackLog(s) {
  const o = [], re = /([0-9a-z]+)([A-P])/g;
  let m, n = 0;
  if (typeof s !== "string") return null;
  while (m = re.exec(s)) {
    if (m.index !== n) return null;
    n = re.lastIndex;
    o.push([parseInt(m[1], 36), m[2].charCodeAt(0) - 65]);
  }
  return n === s.length ? o : null;
}
__name(unpackLog, "unpackLog");
function replay(opts, packed, maxT = 45 * 60 * HZ) {
  const log = unpackLog(packed);
  if (!log || !log.length) return null;
  const L = buildCourse(opts), S = newState(L);
  let b = 0, i = 0, next = log[0][0], lim = 0;
  for (const [d] of log) lim += d;
  lim = Math.min(maxT, lim + 60 * HZ);
  while (S.fin < 0 && S.t < lim) {
    while (i < log.length && S.t >= next) {
      b = log[i++][1];
      if (i < log.length) next += log[i][0];
    }
    step(L, S, b);
    S.ev.length = 0;
  }
  return { fin: S.fin, ticks: S.t, falls: S.falls, hits: S.hits, res: S.res.slice(), ...score(S) };
}
__name(replay, "replay");

// ../islands/zhili-game/seeds.js
var SEEDS = [1e3, 1004, 1007, 1012, 1013, 1015, 2001, 2006, 2009, 2010, 2011, 2012, 2017, 2018, 3001, 3004, 3009, 3010, 3012, 3014, 3019, 4e3, 4002, 4008, 4010, 4012, 4013, 5e3, 5001, 5005, 5006, 5011, 5012, 5013, 5014, 5015, 6002, 6003, 6004, 6009, 6010, 6012, 6013];

// src/rules.js
var COURSE = "s1";
var COUNTDOWN = 3200;
var SLACK = 6e3;
var LATE = 10 * 6e4;
var KEEP = 36e5;
var MAXLOG = 2e5;
function judge({ seed, gender, log, lost, t0, now, beats = [] }) {
  const r = replay({ ch: 7, hint: 0, seed, gender }, log, 40 * 60 * HZ);
  if (!r || r.fin < 0) return { err: "log" };
  lost = Math.max(0, Math.min(36e5, Math.round(Number(lost) || 0)));
  const real = now - t0, need = COUNTDOWN * 0.9 + r.fin;
  if (real < need - 400) return { err: "fast" };
  const gap = real - need - lost;
  if (gap > LATE) return { err: "late" };
  let drift = 0;
  for (const [t, at] of beats) drift = Math.max(drift, at - t0 - COUNTDOWN * 0.9 - t * 1e3 / HZ - lost);
  if (drift > SLACK) return { err: "slow" };
  if (gap > SLACK && !beats.length) return { err: "slow" };
  return { ms: r.fin + lost, perfect: r.perfect, ok: r.ok, n: r.n, falls: r.falls };
}
__name(judge, "judge");
var HOLY = [.../* @__PURE__ */ new Set([...ids.filter((i) => !/^(t_|k\d|v|qi|zuoyi|gui|kouqiu|zaikouqiu|guidu|jugong|zao_|wu_|wan_|lz|mianjie|xiaomo|zhenxin)/.test(i)).map(text), "\u8001\u4E2D", "\u8001\u6BCD", "\u4E0A\u5E1D", "\u5F4C\u52D2", "\u6FDF\u516C", "\u6D3B\u4F5B", "\u83E9\u85A9", "\u89C0\u97F3", "\u4F5B\u7956", "\u5E2B\u5C0A", "\u5E2B\u6BCD", "\u95DC\u516C", "\u5442\u7956", "\u4ED9\u4F5B"])];
var BAD = ["\u5E79", "\u9760\u5317", "\u767D\u7661", "\u667A\u969C", "\u5783\u573E", "\u53BB\u6B7B", "\u5A4A", "\u5C4C", "\u96DE\u63B0", "\u6A5F\u63B0", "\u64CD\u4F60", "\u738B\u516B", "\u4F4E\u80FD", "fuck", "shit", "bitch", "sex", "\u8272\u60C5"];
function checkName(n) {
  const s = String(n || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, "").replace(/\s+/g, " ").trim();
  const len = [...s].length;
  if (len < 1 || len > 8) return { err: "name" };
  const q = s.toLowerCase().replace(/[\s._\-・．]/g, "");
  if (!q || /https?|www|\.com/.test(q)) return { err: "bad" };
  if (HOLY.some((h) => q.includes(h.toLowerCase()))) return { err: "holy" };
  if (BAD.some((b) => q.includes(b))) return { err: "bad" };
  return { name: s };
}
__name(checkName, "checkName");
var order = /* @__PURE__ */ __name((a, b) => a.ms - b.ms || a.at - b.at, "order");

// src/index.js
var origins = /* @__PURE__ */ __name((env) => (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean), "origins");
var rand = /* @__PURE__ */ __name((n = 18) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]), "rand");
async function whois(env, t) {
  if (typeof t !== "string" || !t || t.length > 2e3) return "";
  try {
    const r = await env.ACCOUNT.fetch("https://islands-account/api/whoami", { method: "POST", body: JSON.stringify({ t }) });
    if (!r.ok) return "";
    const j = await r.json();
    return typeof j.who === "string" ? j.who.slice(0, 40) : "";
  } catch (e) {
    return "";
  }
}
__name(whois, "whois");
var src_default = {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, o = req.headers.get("Origin"), okO = o && origins(env).includes(o);
    const H = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...okO ? { "Access-Control-Allow-Origin": o, Vary: "Origin" } : {} }, send = /* @__PURE__ */ __name((x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: H }), "send");
    if (p === "/health") return send({ ok: true, sim: SIM_VER, course: COURSE, seeds: SEEDS.length, account: !!env.ACCOUNT });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...H, "Access-Control-Allow-Methods": "POST", "Access-Control-Max-Age": "86400" } });
    if (req.method !== "POST") return send({ error: "method" }, 405);
    if (!okO) return send({ error: "origin" }, 403);
    const raw = await req.text();
    if (raw.length > MAXLOG + 4096) return send({ error: "big" }, 413);
    let b;
    try {
      b = JSON.parse(raw);
    } catch (e) {
      return send({ error: "json" }, 400);
    }
    if (!b || typeof b !== "object") return send({ error: "json" }, 400);
    const board = env.BOARD.get(env.BOARD.idFromName(COURSE)), run = /* @__PURE__ */ __name(() => /^[\w-]{20,40}$/.test(b.id || "") ? env.RUNS.get(env.RUNS.idFromName(b.id)) : null, "run");
    if (p === "/api/start") {
      if (b.sim !== SIM_VER) return send({ error: "version" }, 409);
      const ip = req.headers.get("CF-Connecting-IP") || "local";
      if (!await env.RATE.get(env.RATE.idFromName(ip)).hit()) return send({ error: "rate" }, 429);
      const id = rand(), k = rand(), seed = SEEDS[crypto.getRandomValues(new Uint32Array(1))[0] % SEEDS.length];
      await env.RUNS.get(env.RUNS.idFromName(id)).open({ k, seed, gender: b.gender === "kun" ? "kun" : "qian" });
      return send({ id, k, seed });
    }
    if (p === "/api/beat") {
      const r = run();
      if (!r) return send({ error: "gone" }, 404);
      return send(await r.beat(b.k, b.t | 0));
    }
    if (p === "/api/finish") {
      const r = run();
      if (!r) return send({ error: "gone" }, 404);
      if (typeof b.log !== "string" || b.log.length > MAXLOG) return send({ error: "log" }, 400);
      const j = await r.finish(b.k, b.log, b.lost);
      if (j.error) return send(j, 409);
      if (j.perfect) j.rank = await board.rankOf(j.ms, Date.now());
      return send(j);
    }
    if (p === "/api/claim") {
      const who = await whois(env, b.t);
      if (!who) return send({ error: "auth" }, 401);
      const n = checkName(b.name);
      if (n.err) return send({ error: n.err }, 400);
      const r = run();
      if (!r) return send({ error: "gone" }, 404);
      const j = await r.take(b.k, who);
      if (j.error) return send(j, 409);
      return send(await board.put(who, n.name, j.ms, j.at));
    }
    if (p === "/api/board") {
      const who = b.t ? await whois(env, b.t) : "";
      return send(await board.list(who, (env.HIDE || "").split(",").map((s) => s.trim()).filter(Boolean)));
    }
    if (p === "/api/name") {
      const who = await whois(env, b.t);
      if (!who) return send({ error: "auth" }, 401);
      const n = checkName(b.name);
      if (n.err) return send({ error: n.err }, 400);
      return send(await board.rename(who, n.name));
    }
    if (p === "/api/leave") {
      const who = await whois(env, b.t);
      if (!who) return send({ error: "auth" }, 401);
      return send(await board.leave(who));
    }
    return send({ error: "path" }, 404);
  }
};
var Run = class extends DurableObject {
  static {
    __name(this, "Run");
  }
  async open(o) {
    await this.ctx.storage.put("r", { ...o, t0: Date.now(), beats: [] });
    await this.ctx.storage.setAlarm(Date.now() + 2 * KEEP);
  }
  async beat(k, t) {
    const r = await this.ctx.storage.get("r");
    if (!r || r.k !== k || r.res) return { ok: false };
    if (r.beats.length < 12 && t > 0 && (!r.beats.length || t > r.beats.at(-1)[0])) {
      r.beats.push([t, Date.now()]);
      await this.ctx.storage.put("r", r);
    }
    return { ok: true };
  }
  async finish(k, log, lost) {
    const now = Date.now(), r = await this.ctx.storage.get("r");
    if (!r || r.k !== k) return { error: "gone" };
    if (r.res) return r.log === log ? r.res : { error: "used" };
    const j = judge({ seed: r.seed, gender: r.gender, log, lost, t0: r.t0, now, beats: r.beats });
    if (j.err) return { error: j.err };
    r.res = j;
    r.at = now;
    r.log = log.length < 1e5 ? log : "";
    await this.ctx.storage.put("r", r);
    return j;
  }
  async take(k, who) {
    const r = await this.ctx.storage.get("r");
    if (!r || r.k !== k || !r.res || !r.res.perfect) return { error: "gone" };
    if (r.by && r.by !== who) return { error: "used" };
    r.by = who;
    await this.ctx.storage.put("r", r);
    return { ms: r.res.ms, at: r.at };
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
};
var Board = class extends DurableObject {
  static {
    __name(this, "Board");
  }
  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS b (who TEXT PRIMARY KEY, pid TEXT, name TEXT, ms INTEGER, at INTEGER)");
    ctx.storage.sql.exec("CREATE INDEX IF NOT EXISTS bi ON b (ms, at)");
  }
  one(who) {
    return this.ctx.storage.sql.exec("SELECT * FROM b WHERE who = ?", who).toArray()[0];
  }
  rankOf(ms, at) {
    return this.ctx.storage.sql.exec("SELECT COUNT(*) AS n FROM b WHERE ms < ? OR (ms = ? AND at < ?)", ms, ms, at).one().n + 1;
  }
  put(who, name, ms, at) {
    const c = this.one(who);
    if (!c) this.ctx.storage.sql.exec("INSERT INTO b VALUES (?, ?, ?, ?, ?)", who, rand(6), name, ms, at);
    else if (order({ ms, at }, c) < 0) this.ctx.storage.sql.exec("UPDATE b SET name = ?, ms = ?, at = ? WHERE who = ?", name, ms, at, who);
    else this.ctx.storage.sql.exec("UPDATE b SET name = ? WHERE who = ?", name, who);
    const n = this.one(who);
    return { ok: true, ms: n.ms, rank: this.rankOf(n.ms, n.at) };
  }
  rename(who, name) {
    this.ctx.storage.sql.exec("UPDATE b SET name = ? WHERE who = ?", name, who);
    return { ok: true };
  }
  leave(who) {
    this.ctx.storage.sql.exec("DELETE FROM b WHERE who = ?", who);
    return { ok: true };
  }
  list(who, hide) {
    const all = this.ctx.storage.sql.exec("SELECT * FROM b ORDER BY ms, at LIMIT 80").toArray().filter((r) => !hide.includes(r.pid)).slice(0, 50), m = who && this.one(who);
    return { top: all.map((r) => ({ n: r.name, ms: r.ms, p: r.pid, me: r.who === who || void 0 })), me: m && !hide.includes(m.pid) ? { n: m.name, ms: m.ms, rank: this.rankOf(m.ms, m.at) } : null };
  }
};
var Rate = class extends DurableObject {
  static {
    __name(this, "Rate");
  }
  n = 0;
  t = 0;
  hit() {
    const now = Date.now();
    if (now - this.t > 6e5) {
      this.t = now;
      this.n = 0;
    }
    return ++this.n <= 40;
  }
};

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-oAqaFy/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../../../tmp/w/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-oAqaFy/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  Board,
  Rate,
  Run,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
