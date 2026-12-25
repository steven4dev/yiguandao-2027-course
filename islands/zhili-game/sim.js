// 執禮之路・遊戲規則（手機、伺服器、測試共用同一份）
// 只用加減乘除、開根號和整數運算，不用 Math.sin 和真實時間：同一個種子＋同一串按鍵，在哪台機器跑結果都一模一樣，
// 所以伺服器可以把整場重跑一次來驗證成績。
import { text, G5, G3, G1, Q5, Q3 } from './data.js';

export const HZ = 120, DT = 1 / HZ, SIM_VER = 2;
export const BTN = { L: 1, R: 2, J: 4, D: 8 };
export const PH = 1.46, PW = .84;              // 人偶碰撞高、寬：跟畫出來的人偶一樣大，看起來才不會穿進東西
export const LAMP_UP = 2.7;                    // 心燈底部離腳下多高
export const SCROLL_Y = 5.3, BEAM_Y = 7.95;    // 名號捲軸底、橫樑高（恭敬規則：腳永遠到不了 SCROLL_Y）
// 要從燈的正下方頂到才算點：站定或慢慢跳，人和燈的中心差半格以內；跑著跳過去要對得更準才算。擦到只會把燈推開，不算
export const HITW = .5, HITRUN = .24, SIDE = .34, FAST = 3.4;
export const BREAK = 108;                      // 點錯：燈散成光點，這麼多步以後聚回來（0.9 秒），這段時間碰不到
export const FS = 2.5;                         // 接句子：燈和燈的間隔
// 題目場地寬度：燈愈多場地愈寬，燈和燈至少隔 2.4（手機直拿也看得到整個場地）；mg＝頭尾的燈離柱子多遠
const roomy = (n, mode) => (mode === 'crumble' ? 12.2 : mode === 'flow' ? 11.4 : n >= 5 ? 11.7 : 10.4), mgOf = (mode) => (mode === 'crumble' ? 1.3 : 1.05);
const RUN = 6.8, ACC = 62, AIR = 44, FRI = 74, JV = 13.2, GUP = 36, GDN = 46, CUT = 5, VMAX = 19;
const COLUP = .3, LEDGE = .24, COY = 11, BUF = 14, STUN = 54, INV = 130, FALL = 96, STOMP = 9.5, SPRING = 17.6;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
// 三角波：0→1→0，週期 per（步）
export const tri = (t, per) => { const m = ((t % per) + per) % per / per; return m < 0.5 ? m * 2 : 2 - m * 2; };
const mod = (a, n) => ((a % n) + n) % n;

// 位置排列的總路程（從左邊走進來，照順序走完，再走到右邊出口）
const pathCost = (order, xs, w) => { let c = 0, x = 0; for (const i of order) { c += Math.abs(xs[i] - x); x = xs[i]; } return c + (w - x); };
// 公平：要點的 k 盞燈放在 n 個位置，只從「總路程最常見的那一種長度」裡面抽
function fairSlots(k, n, xs, w, r) {
  const byCost = new Map();
  const rec = (cur, used) => { if (cur.length === k) { const c = Math.round(pathCost(cur, xs, w) * 10); if (!byCost.has(c)) byCost.set(c, []); byCost.get(c).push(cur); return; } for (let i = 0; i < n; i++) if (!(used & (1 << i))) rec([...cur, i], used | (1 << i)); };
  rec([], 0);
  let best = null, bc = 0; for (const [c, l] of byCost) if (!best || l.length > best.length || (l.length === best.length && c < bc)) { best = l; bc = c; }
  return best[Math.floor(r() * best.length)];
}

// 接句子（燈會飄）：算一個跑者照順序全部點到要幾秒，只留跟固定基準差不多的排列
function flowCost(place, n, w, v) {
  const loop = Math.max(n * FS, w + 1.2), off = (i) => i * loop / n + 1.5; let t = 0, x = 0;
  for (const i of place) { for (let k = 0; k < 900; k++) { const d = mod(off(i) - v * t, loop), lx = d - .6; if (d > 1.8 && d < w - .5 && Math.abs(lx - x) <= .3 + RUN * k / 30) { x = lx; break; } t += 1 / 30; } t += .4; }
  return t + (w - x) / RUN;
}
function fairFlow(k, n, w, v, r) {
  const base = rng(90001 + k * 31 + n * 7), all = Array.from({ length: n }, (_, i) => i), c = []; for (let i = 0; i < 81; i++) c.push(flowCost(shuffle(all, base).slice(0, k), n, w, v)); c.sort((a, b) => a - b); const T = c[34];
  let best = null, bd = 9; for (let i = 0; i < 60; i++) { const p = shuffle(all, r).slice(0, k), d = Math.abs(flowCost(p, n, w, v) - T); if (d < bd) { bd = d; best = p; } if (d < .12) break; } return best;
}

// ───────── 關卡 ─────────
// 走廊的寫法：f 平地、u 升降、g 缺口、mh 左右移動的踏板、mv 上下移動的踏板、c 會沉下去的石板、o 單向平台、e 地上的雜念、a 空中的雜念、s 彈起的荷葉、w 風
const COR = {
  1: [
    [['f', 8], ['u', .8], ['f', 2.4], ['u', -.8], ['f', 3], ['g', 1.8], ['f', 5], ['e', 3.4, 1.1], ['f', 2]],
    [['f', 2.4], ['u', .8], ['f', 1.8], ['u', .8], ['f', 2.4], ['g', 2.2], ['u', -.8], ['f', 2], ['u', -.8], ['f', 3.6], ['e', 2.4, 1.3], ['f', 1.6]],
    [['f', 3], ['g', 2.2], ['f', 2.2], ['g', 2.4], ['f', 4]],
  ],
  2: [
    [['f', 2], ['u', .8], ['f', 1.6], ['u', .8], ['f', 1.6], ['u', .8], ['f', 5], ['e', 3.6, 1.9], ['E', 3.6, 2.6], ['g', 2.8], ['u', -1.6], ['f', 2.4], ['u', -.8], ['f', 2.4]],
    [['f', 2.4], ['g', 6.6], ['mh', 1.9, .4, 4.3, 300, .1], ['f', 5], ['e', 3.6, 2.1], ['A', 3, 1.6, 2.2, 1.6], ['f', 1.6]],
    [['f', 1.8], ['g', 7.4], ['o', 1.4, 1.2, .9], ['o', 1.4, 4.6, 1.7], ['f', 1.8], ['u', .8], ['f', 5.2], ['e', 3.8, 2.4], ['E', 3.8, 1.6], ['u', -.8], ['f', 2]],
    [['f', 2], ['u', .9], ['f', 1.6], ['g', 5.8], ['mv', 1.9, 1.95, 2, 260, -.6], ['u', -.9], ['f', 4.6], ['e', 3.4, 2.2], ['f', 1.4]],
    [['f', 2], ['g', 5.6], ['c', 2, 1.5, .5, .6, .2], ['f', 5.6], ['e', 4, 2.4], ['e', 4, 1.6], ['f', 1.4]],
  ],
  3: [
    [['f', 2], ['g', 10.6], ['o', 1.5, 1.5, .5], ['o', 1.5, 4.7, 1.2], ['o', 1.5, 7.8, .4], ['a', 3.1, 2.2, 1.6, 1.5], ['f', 3.4]],
    [['f', 2], ['g', 6.2], ['mv', 1.7, 2.25, 1.8, 230, -.4], ['f', 4.6], ['e', 3.4, 2.4], ['A', 2.6, 1.7, 2.3, 1.2], ['u', .9], ['f', 2], ['u', -.9], ['f', 1.6]],
    [['f', 1.8], ['g', 9.4], ['c', 3, 1.7, 1.35, .8, .2], ['f', 4.8], ['a', 2.4, 1.2, 2.6, 1.4], ['f', 1.6]],
    [['f', 2], ['s', 1.2], ['g', 6.4], ['o', 2.4, 2, 3.1], ['f', 5], ['e', 3.4, 2.6], ['E', 3.4, 1.9], ['f', 1.4]],
  ],
  4: [
    [['f', 2.2], ['g', 8.4], ['mh', 1.9, .4, 6, 330, .2], ['a', 4.2, 3.0, 1.2, 1.4], ['f', 2.6], ['w', 5, -20], ['f', 5], ['g', 2.2], ['f', 2.4]],
    [['f', 1.8], ['s', 1.2], ['g', 9.4], ['mh', 2.6, 1.9, 5.4, 320, 1.7], ['f', 5.2], ['e', 3.8, 2.8], ['A', 3, 1.8, 2.1, 1.8], ['f', 1.4]],
    [['f', 2], ['g', 10.4], ['c', 2, 1.4, 1.4, .9, .3], ['mv', 2.2, 6.5, 2.2, 230, -.3], ['f', 5], ['e', 3.6, 2.6], ['f', 1.4]],
    [['f', 2], ['w', 8.4, -16], ['g', 8.4], ['o', 1.6, 1.4, .5], ['o', 1.6, 4.9, .9], ['f', 5], ['e', 3.6, 3], ['E', 3.6, 2.2], ['f', 1.4]],
    [['f', 2], ['u', .9], ['f', 1.6], ['g', 7.6], ['mh', 2.2, .6, 4.9, 270, .6], ['u', -.9], ['f', 5], ['e', 3.4, 2.8], ['f', 1.4]],
  ],
  5: [
    [['f', 2], ['g', 12.6], ['c', 5, 1.5, 1.05, .5, .1], ['A', 5.6, 2, 2.3, 2.6], ['f', 3]],
    [['f', 2], ['g', 11.4], ['c', 2, 1.4, 1.5, .8, .2], ['mh', 1.7, 6.2, 9.2, 230, .6], ['a', 3.6, 1.8, 2.4, 1.6], ['f', 3]],
    [['f', 2], ['g', 13], ['c', 2, 1.4, 1.6, .9, .3], ['mv', 1.6, 6.8, 2, 200, -.2], ['c', 1, 1.5, 0, 9.9, .4], ['f', 4.8], ['e', 3.4, 2.8], ['A', 2.6, 1.8, 2.2, 1.4], ['f', 1.4]],
  ],
  6: [
    [['f', 2], ['u', .8], ['f', 1.4], ['u', .8], ['f', 4.6], ['e', 3.4, 2.8], ['g', 7.2], ['mh', 2.2, .6, 4.5, 280, 1.4], ['u', -1.6], ['f', 3]],
    [['f', 1.8], ['s', 1.2], ['g', 8.6], ['c', 2, 1.5, 1.4, 2.8, 2.4], ['w', 6, 14], ['f', 6], ['e', 4.4, 2.8], ['E', 4.4, 2], ['f', 1.6]],
    [['f', 2], ['g', 8.2], ['o', 1.4, 1.3, .6], ['mv', 1.7, 4.9, 2.1, 210, -.2], ['f', 4.6], ['e', 3.4, 3], ['f', 1.4]],
    [['f', 2.4], ['g', 2.6], ['f', 4.6], ['e', 3.2, 2.4], ['f', 1.4]],
    [['f', 6]],
  ],
};

export function buildCourse({ ch = 1, hint = 0, seed = 1, gender = 'qian' }) {
  // hard：「自己來」和終章的地形比較兇：雜念更快更多、石板沉得快、風一陣一陣
  const hard = hint === 0 ? 1 : 0, r = rng(seed * 7919 + ch * 131 + 17), L = { ch, hint, hard, crFall: CR_FALL[hint], seed, gender, segs: [], items: [], arenas: [], nFoe: 0, nCr: 0, goal: 0 };
  let X = 0, sect = 1, corN = 0;
  const seg = (o) => { const s = { i: L.segs.length, x0: X, x1: X, biome: sect, solids: [], movers: [], foes: [], crs: [], springs: [], winds: [], arena: null, ...o }; L.segs.push(s); return s; };
  const item = (label, kind) => { L.items.push({ sect, label, kind }); return L.items.length - 1; };
  function cor(k) {
    const list = COR[sect], ops = list[(k ?? corN++) % list.length], s = seg({ kind: 'cor' }); let x = X, h = 0, lastF = null, gx = 0, gw = 0;
    for (const o of ops) {
      if (o[0] === 'E' || o[0] === 'A') { if (!hard) continue; o0(o); continue; }
      o0(o);
    }
    function o0(o) {
      const [op0, a, b, c, d, e] = o, op = op0.toLowerCase(), sp = hard ? 1.35 : 1, wd = [0, .7, 1.1][hint], slow = [.94, 1.1, 1.25][hint];   // 練習時踏板比較寬、走得比較慢
      if (op === 'f') { if (lastF && lastF.x1 === x && lastF.y1 === h) { lastF.x1 += a; } else { lastF = { x0: x, x1: x + a, y1: h, t: 'g' }; s.solids.push(lastF); } x += a; }
      else if (op === 'u') h = Math.round((h + a) * 100) / 100;
      else if (op === 'g') { gx = x; gw = a; x += a; lastF = null; (s.gaps ||= []).push({ x0: gx, x1: x }); }
      else if (op === 'mh') { const x0 = Math.max(.88, b), x1 = Math.min(gw - .88 - a - wd, c); s.movers.push({ ax: 'x', x: gx + x0, w: a + wd, y: e, amp: x1 - x0, per: Math.round(d * slow) }); }
      else if (op === 'mv') s.movers.push({ ax: 'y', x: gx + b - wd / 2, w: a + wd, y: e, amp: c, per: Math.round(d * slow) });
      else if (op === 'c') { for (let i = 0; i < a; i++) s.crs.push({ id: L.nCr++, ft: L.crFall, x0: gx + d + i * (b + c) - wd * .2, x1: gx + d + i * (b + c) + b + wd * .2, y1: e }); }
      else if (op === 'o') s.solids.push({ x0: gx + b - wd * .3, x1: gx + b + a + wd * .3, y1: c, t: 'o' });
      else if (op === 'e') { const n = s.foes.filter((f) => f.on === lastF).length; s.foes.push({ id: L.nFoe++, on: lastF, x0: x - a - .3, amp: a, y: h, per: Math.round(2 * a / (b * sp) * HZ), ph: n ? .5 : 0 }); }
      else if (op === 'a') { const bx = gw && x === gx + gw ? gx : x - 4; s.foes.push({ id: L.nFoe++, x0: bx + a, amp: d, y: c, per: Math.round(2 * d / (b * sp) * HZ), ph: op0 === 'A' ? .5 : 0, air: 1 }); }
      else if (op === 's') { s.springs.push({ x0: x - a - .1, x1: x - .1, y: h }); }
      else if (op === 'w') s.winds.push({ x0: x, x1: x + a, ax: b * (hard ? 1.25 : 1), per: hard ? 260 : 0 });
    }
    s.x1 = X = x; return s;
  }
  // 題目場地
  function arena(o) {
    const pv = L.segs[L.segs.length - 1]; if (pv && pv.kind === 'arena') { const g = seg({ kind: 'cor' }); g.solids.push({ x0: X, x1: X + 3, y1: 0, t: 'g' }); g.x1 = X = X + 3; }   // 兩座燈架中間空一小段路
    const w = o.w || roomy(o.lamps.length, o.mode), mg = mgOf(o.mode), s = seg({ kind: 'arena' }), A = { i: L.arenas.length, seg: s.i, x0: X, x1: X + w, w, mode: 'static', lamps: [], steps: [], ...o }; s.arena = A; L.arenas.push(A);
    const n = A.lamps.length, h = o.hs || [];
    const slot = (i) => n === 1 ? w / 2 : mg + i * (w - 2 * mg) / (n - 1);
    if (A.mode === 'crumble') {
      s.solids.push({ x0: X, x1: X + .34, y1: 0, t: 'g' }, { x0: X + w - .34, x1: X + w, y1: 0, t: 'g' }); (s.gaps ||= []).push({ x0: X + .34, x1: X + w - .34 });
      for (let i = 0; i < n; i++) s.crs.push({ id: L.nCr++, ft: hard ? CR_ARENA : 0, x0: X + slot(i) - .95, x1: X + slot(i) + .95, y1: 0 });
    } else if (o.hs) {
      const sp = (w - 2 * mg) / (n - 1); let x = X; for (let i = 0; i < n; i++) { const e = i === n - 1 ? X + w : X + slot(i) + sp / 2; const last = s.solids[s.solids.length - 1]; if (last && last.y1 === h[i]) last.x1 = e; else s.solids.push({ x0: x, x1: e, y1: h[i], t: 'g' }); x = e; }
    } else s.solids.push({ x0: X, x1: X + w, y1: 0, t: 'g' });
    A.lamps.forEach((l, i) => { l.dx = slot(i); l.y = (h[i] || 0) + LAMP_UP; });
    if (A.mode === 'lift') { A.lamps.forEach((l, i) => { l.y = 4.2; s.movers.push({ ax: 'y', x: X + l.dx - .75, w: 1.5, y: .15, amp: 1.2, per: 300, col: 1, ph: (i * 3 % 5) / 5 }); }); }
    if (A.mode === 'flow') { A.loop = Math.max(n * FS, w + 1.2); A.v = o.v || 1.7; A.lamps.forEach((l, i) => { l.dx = i * A.loop / n + 1.5; }); }
    if (hard && !o.foe && !o.hs && !o.cmd && (A.mode === 'flow' || A.kind === 'sort' || A.kind === 'pair' || A.kind === 'period')) o.foe = [2.2, w - 4, 2 + sect * .1];
    if (o.foe) s.foes.push({ id: L.nFoe++, x0: X + o.foe[0], amp: o.foe[1], y: o.foe[3] || 0, per: Math.round(2 * o.foe[1] / o.foe[2] * HZ), ph: 0, air: o.foe[3] ? 1 : 0 });
    s.x1 = X = X + w; return A;
  }
  // 照順序點：want＝要點的（順序），extra＝干擾；燈的位置隨機但路程相同
  function pick(want, extra, o = {}) {
    const all = want.length + extra.length, w = o.w || roomy(all, o.mode), mg = mgOf(o.mode), xs = []; for (let i = 0; i < all; i++) xs.push(all === 1 ? w / 2 : mg + i * (w - 2 * mg) / (all - 1));
    const place = (o.mode === 'flow') ? fairFlow(want.length, all, w, o.v || 1.7, r) : fairSlots(want.length, all, xs, w, r);
    const lamps = new Array(all).fill(null), ex = shuffle(extra, r); place.forEach((p, k) => { lamps[p] = { id: want[k] }; }); let e = 0; for (let i = 0; i < all; i++) if (!lamps[i]) lamps[i] = { id: ex[e++] };
    const A = arena({ kind: 'pick', lamps, steps: want.map((id) => ({ want: id, item: item(text(id), o.cat || 'name') })), ...o });
    if (A.mode === 'shuffle') {   // 先亮出來、收捲軸、交換：交換次數固定
      let sw, best = null, bd = 99; const mid = xs.map((x) => x), goal = (all === 4 ? 2.6 : 2) * (mid[1] - mid[0]);   // 換完以後的總路程也要差不多
      for (let tryN = 0; tryN < 40; tryN++) { const q = [], pos = lamps.map((_, i) => i); let lst = ''; for (let k = 0; k < (o.swaps || 4); k++) { let i, j, key; do { i = Math.floor(r() * all); j = Math.floor(r() * all); key = Math.min(i, j) + '-' + Math.max(i, j); } while (i === j || key === lst); lst = key; const li = pos.indexOf(i), lj = pos.indexOf(j); pos[li] = j; pos[lj] = i; q.push([li, lj]); } const at = want.map((id) => xs[pos[lamps.findIndex((l) => l.id === id)]]); let c = 0; for (let k = 1; k < at.length; k++) c += Math.abs(at[k] - at[k - 1]); c += (w - at[at.length - 1]) * .5; const d = Math.abs(c - goal * (want.length - 1) * .75 - w * .25); if (d < bd) { bd = d; best = q; } if (d < .9) break; }
      sw = best;
      A.swaps = sw; A.tShow = 210 + all * 30; A.tRoll = 48; A.tSwap = o.tSwap || 66; A.tOpen = A.tShow + A.tRoll + A.tSwap * sw.length;
    }
    return A;
  }
  const count = (n, ask, key) => arena({ kind: 'count', w: 9.2, lamps: [{ id: 'one' }, { id: 'ten' }], need: n, ask, steps: [{ want: n, item: item(`${ask}：${cn(n)}叩首`, 'count') }], key });
  const cmd = (want, extra) => pick(want, extra, { cat: 'cmd', cmd: 1 });
  const quiz = (kind, qs, lampIds, banner) => { const ls = shuffle(lampIds, r); return arena({ kind, reuse: 1, lamps: ls.map((id) => ({ id })), steps: qs.map(([show, want, label]) => ({ show, want, item: item(label, kind) })), banner }); };
  const S1 = [0, .6, 0, .6, 0], S2 = [0, .6, 1.2, .6, 0], S3 = [.6, 0, .6, 1.2, .6], rest = (list, not) => list.filter((x) => !not.includes(x));
  const some = (list, k) => shuffle(list, r).slice(0, k);

  const C = {
    1() {
      cor(0); cmd(['zuoyi', 'gui'], ['qi', 'kouqiu']); cor(1);
      pick(['mmsd'], ['mi', 'tian', 'nan'], { hs: [0, .6, .6, 0] }); count(10, '明明上帝', 'mmsd'); cor(2);
    },
    2() {
      cor(0); cmd(['qi', 'zuoyi', 'gui'], ['kouqiu', 'guidu']);
      const w = [G5.slice(0, 3), G5.slice(3, 6), G5.slice(6)];
      pick(w[0], some([...w[1], ...w[2]], 2), { hs: S1 }); cor(1); pick(w[1], some([...w[0].slice(1), ...w[2]], 2), { hs: S2 }); cor(2); pick(w[2], some([...w[0], ...w[1].slice(1)], 2), { hs: S3 }); count(5, '這九位', 'g5');
      cor(3); pick(['zaojun', 'shizun', 'shimu'], ['huo', 'jiao'], { mode: 'lift' }); pick(['yuan', 'jiang', 'jiao', 'xian'], [some(['zaojun', 'qian', 'nan'], 1)[0]], { mode: 'lift' }); count(3, '這七位', 'g3');
      cor(4); pick(G1, [], { mode: 'crumble' }); count(1, '這五位', 'g1');
    },
    3() {
      cor(0); cmd(['guidu'], ['qi', 'zuoyi', 'kouqiu']);
      const me = gender === 'kun' ? 'v1kun' : 'v1qian', ot = gender === 'kun' ? 'v1qian' : 'v1kun', F = { mode: 'flow', cat: 'vow' };
      pick([me, 'v1b', 'v1c', 'v1d'], [ot], F); count(3, '第一句', 'v1'); cor(1);
      pick(['v2a', 'v2b', 'v2c', 'v2d', 'v2e', 'v2f'], [], { ...F, v: 1.9 }); count(3, '第二句', 'v2'); cor(2);
      pick(['v3a', 'v3b', 'v3c', 'v3d'], ['v2d'], { ...F, v: 2.1 }); count(10, '第三句', 'v3'); cor(3);
      pick(['v4a', 'v4b', 'v4c'], ['v4x', 'v1c'], { ...F, v: 2.3 }); count(10, '第四句', 'v4');
    },
    4(final) {
      cor(0); cmd(['qi', 'zuoyi', 'gui', 'kouqiu'], ['zaikouqiu']);
      pick(['lz', 'mianjie'], ['xiaomo', 'zhenxin'], { hs: [0, .6, .6, 0], cat: 'vow' }); count(100, '眾生免劫', 'q100'); cor(1);
      pick(Q5, ['nan'], { mode: 'shuffle', swaps: 4, foe: [2, 6, 1.6] }); count(5, '這三位', 'q5'); cor(2);
      pick(['kao', 'li', 'hua', 'you'], [], { mode: 'shuffle', swaps: 4, tSwap: 60 }); cor(3);
      pick(['zheng', 'zhang', 'yuanq'], ['qian'], { mode: 'shuffle', swaps: 5, tSwap: 54, foe: [2, 6, 2] });
      if (!final) quiz('pair', [['慈離', 't_dx', '慈離大仙'], ['慈化', 't_zj', '慈化真君'], ['慈佑', 't_dj', '慈佑帝君'], ['慈正', 't_tj', '慈正天君']], ['t_dx', 't_zj', 't_dj', 't_tj']);
      count(3, '這七位', 'q3'); cor(4);
    },
    5(final) {
      cor(0);
      if (!final) {   // 分辨題：兩題五叩、兩題三叩、兩題一叩，固定組成
        const five = some(['huo', 'chang', 'ran', 'zhong', 'nan'], 2), three = ['shizun', some(['kao', 'zaojun', 'zhang', 'yuanq', 'shimu'], 1)[0]], one = some(['qian', 'cdqian', 'dian', 'dao'], 2);
        const q = shuffle([...five.map((i) => [text(i), 'k5', `${text(i)}：五叩首`]), ...three.map((i) => [text(i), 'k3', `${text(i)}：三叩首`]), ...one.map((i) => [text(i), 'k1', `${text(i)}：一叩首`])], r);
        quiz('sort', q.slice(0, 3), ['k5', 'k3', 'k1']); cor(1); quiz('sort', q.slice(3), ['k5', 'k3', 'k1']); cor(2);
      }
      cmd(['qi', 'zuoyi', 'gui'], ['kouqiu', 'zaikouqiu']); if (final) cor(1);
      pick(['cdqian', 'cddian'], ['qian', 'dian', 'zhang'], { mode: 'crumble' }); count(1, '這兩位', 's5');
    },
    6() {
      cor(0); cmd(['qi', 'zuoyi', 'gui', 'zaikouqiu'], ['kouqiu']);
      const per = shuffle(['zao', 'wu', 'wan'], r), P = { zao: ['早', 'xiaomo'], wu: ['午', 'none'], wan: ['晚', 'zhenxin'] };
      per.forEach((p, i) => {
        cor(i + 1);
        arena({ kind: 'period', per: p, open: 1, lamps: shuffle(['xiaomo', 'zhenxin', 'mianjie'], r).map((id) => ({ id })), steps: [{ want: P[p][1], item: item(`${P[p][0]}：${p === 'wu' ? '不拜這一百叩首' : text(P[p][1])}`, 'period') }] });
        if (p !== 'wu') count(100, p === 'zao' ? '消魔息考' : '真心懺悔', 'q100');
      });
      const last = per[2] + '_end'; L.last = per[2];
      pick(['qi', 'zuoyi', last, 'jugong'], [rest(['zao_end', 'wu_end', 'wan_end'], [last])[Math.floor(r() * 2)]], { cat: 'cmd', cmd: 1, endPer: per[2] });
    },
  };
  if (ch >= 1 && ch <= 6) { sect = ch; if (ch > 1) { const g = seg({ kind: 'cor' }); g.solids.push({ x0: X, x1: X + 4, y1: 0, t: 'g' }); g.x1 = X = X + 4; } C[ch](false); }   // 起點先站在一小段平地上
  else for (sect = 1; sect <= 6; sect++) { corN = 0; C[sect](true); }
  sect = Math.min(sect, 6); const e = seg({ kind: 'end' }); e.solids.push({ x0: X, x1: X + 14, y1: 0, t: 'g' }); L.goal = X + 6.5; e.x1 = X = X + 14; L.len = X;
  return L;
}
// 首頁用：一小段平地，照章節換景色
export function homeCourse(ch) { const x = 26, sg = (i, x0, x1, kind) => ({ i, x0, x1, biome: Math.min(ch, 6), kind, home: 1, solids: [{ x0, x1, y1: 0, t: 'g' }], movers: [], foes: [], crs: [], springs: [], winds: [], arena: null }); return { ch, hint: 0, seed: 1, gender: 'qian', segs: [sg(0, 0, x, 'cor')], items: [], arenas: [], nFoe: 0, nCr: 0, goal: 1e9, len: x }; }
export const cn = (n) => ({ 1: '一', 3: '三', 5: '五', 10: '十', 100: '一百' }[n] || String(n));

// ───────── 狀態 ─────────
export function newState(L) {
  return { t: 0, p: { x: 2.2, y: 0, vx: 0, vy: 0, on: 1, face: 1, coy: 0, buf: 0, jh: 0, stun: 0, inv: 0, fall: 0, sx: 2.2, sy: 0, mv: -1, drop: 0, cr: -1 }, si: 0, segT: L.segs.map(() => -1), foe: new Array(L.nFoe).fill(0), cr: new Array(L.nCr).fill(0), A: L.arenas.map((a) => ({ step: 0, count: 0, lit: 0, ans: '', done: 0, bk: a.lamps.map(() => 0) })), res: new Array(L.items.length).fill(0), minX: 0, fin: -1, falls: 0, hits: 0, ev: [] };
}
export const cloneState = (s) => ({ ...s, p: { ...s.p }, segT: s.segT.slice(), foe: s.foe.slice(), cr: s.cr.slice(), A: s.A.map((a) => ({ ...a, bk: a.bk.slice() })), res: s.res.slice(), ev: [] });

// 移動踏板、雜念、心燈：位置只看「走進這一段之後過了幾步」，每個人遇到的節奏都一樣
export const segClockOf = (S, i) => (S.segT[i] < 0 ? 0 : S.t - S.segT[i]);
const segClock = (S, i) => (S.segT[i] < 0 ? 0 : S.t - S.segT[i]);
export function moverPos(m, c, o = { x: 0, y: 0 }) { const k = tri(c + (m.ph || 0) * m.per, m.per); o.x = m.ax === 'x' ? m.x + m.amp * k : m.x; o.y = m.ax === 'y' ? m.y + m.amp * k : m.y; return o; }
export function foePos(f, c, o = { x: 0, y: 0 }) { const u = c + f.ph * f.per; o.x = f.x0 + f.amp * tri(u, f.per); o.y = f.y + (f.air ? .5 * tri(u, 150) : 0); o.dir = mod(u, f.per) / f.per < .5 ? 1 : -1; return o; }
// 心燈位置與狀態：{x, y, on(可以點), slot}
export function lampPos(A, a, i, c) {
  const l = A.lamps[i];
  if (A.mode === 'flow') { const d = mod(l.dx - A.v * c * DT, A.loop); return { x: A.x0 - .6 + d, y: l.y, on: d > 1.5 && d < A.w - .3, d }; }
  if (A.mode === 'shuffle') {
    let sx = l.dx, sz = 0; const base = A.tShow + A.tRoll, k = c - base, pos = A.lamps.map((_, j) => j);
    if (k >= 0) { const n = Math.floor(k / A.tSwap); for (let q = 0; q < Math.min(n, A.swaps.length); q++) { const [u, v] = A.swaps[q]; const w = pos[u]; pos[u] = pos[v]; pos[v] = w; }
      sx = A.lamps[pos[i]].dx; if (n < A.swaps.length) { const [u, v] = A.swaps[n]; if (i === u || i === v) { const f = (k - n * A.tSwap) / A.tSwap, e = f * f * (3 - 2 * f), to = A.lamps[pos[i === u ? v : u]].dx; sx += (to - sx) * e; sz = (i === u ? 1 : -1) * 4 * f * (1 - f); } } }
    return { x: A.x0 + sx, y: l.y, on: c >= A.tOpen, z: sz };
  }
  return { x: A.x0 + l.dx, y: l.y, on: true };
}
// 石板踩上去幾步會沉（自己來、看口訣、跟著唸）；題目場地的石板：練習時不會沉，自己來和終章連續站五秒才沉，離開就慢慢浮回來
export const CR_FALL = [100, 150, 220], CR_ARENA = 600, CR_GONE = 200;
export const gusting = (w, c) => !w.per || c % w.per < w.per * .55;   // 一陣一陣的風   // 石板計時：0 沒踩、1.. 晃、CR_FALL 起沉下去、CR_BACK 回來

const _m = { x: 0, y: 0 }, _m2 = { x: 0, y: 0 }, _f = { x: 0, y: 0 };
// 所有會擋人的東西：地面、踏板、石板、移動踏板、升降柱，都是實心的方塊（人不能穿過模型）
export const TH = { o: .34, c: .58, m: .62 };   // 踏板的厚度：木板、石板、移動踏板
export function boxes(L, S, a, b, f) {
  for (let i = a; i <= b; i++) { const s = L.segs[i], c = segClock(S, i);
    for (const o of s.solids) f(o.x0, o.x1, o.y1 - (o.t === 'o' ? TH.o : 60), o.y1, o.x0, o.y1 - (o.t === 'o' ? TH.o : 60), 'g');
    for (const q of s.crs) if (!q.ft || S.cr[q.id] < q.ft) f(q.x0, q.x1, q.y1 - TH.c, q.y1, q.x0, q.y1 - TH.c, 'c');
    for (const m of s.movers) { moverPos(m, c, _b); const x = _b.x, y = _b.y, h = m.col ? 60 : TH.m; moverPos(m, Math.max(0, c - 1), _b); f(x, x + m.w, y - h, y, _b.x, _b.y - h, m.col ? 'k' : 'm'); } }
}
const _b = { x: 0, y: 0 };
// 走進去了就推出來：從哪一邊來，就回到哪一邊
function pushOut(L, S, a, b, px, py) {
  const p = S.p, H = PW / 2;
  for (let n = 0; n < 2; n++) boxes(L, S, a, b, (x0, x1, y0, y1, ox, oy0) => {
    if (p.x + H <= x0 + 1e-6 || p.x - H >= x1 - 1e-6 || p.y >= y1 - 1e-6 || p.y + PH <= y0 + 1e-6) return;
    if (y1 - p.y <= LEDGE && p.vy <= 2 && p.x + H > x0 + .021 && p.x - H < x1 - .021) { p.y = y1; if (p.vy < 0) p.vy = 0; return; }
    if (py + PH <= oy0 + .03) { p.y = y0 - PH; if (p.vy > 0) { S.ev.push(['bonk', p.vy]); p.vy = 0; } p.up = 0; return; }
    const l = p.x + H - x0, r = x1 - p.x + H, left = px + H <= ox + .03 ? 1 : px - H >= ox + x1 - x0 - .03 ? 0 : l < r;
    if (left) { p.x = x0 - H; if (p.vx > 0) p.vx = 0; } else { p.x = x1 + H; if (p.vx < 0) p.vx = 0; }
  });
}
export function step(L, S, inp) {
  if (S.fin >= 0) return S;
  const p = S.p, H = PW / 2, ev = S.ev; S.t++;
  // 這一段和前後各一段
  let si = S.si; while (si < L.segs.length - 1 && p.x >= L.segs[si].x1) si++; while (si > 0 && p.x < L.segs[si].x0) si--; S.si = si;
  if (S.segT[si] < 0) { S.segT[si] = S.t; ev.push(['seg', si]); }
  const a = Math.max(0, si - 1), b = Math.min(L.segs.length - 1, si + 1);
  // 會沉的石板計時
  for (let i = a; i <= b; i++) for (const c of L.segs[i].crs) { const v = S.cr[c.id]; if (v > 0) { if (!c.ft) { S.cr[c.id] = p.on && p.cr === c.id ? 1 : 0; continue; } const BK = c.ft + CR_GONE; if (v >= BK - 41 && p.x + H > c.x0 - .1 && p.x - H < c.x1 + .1 && p.y > -5 && p.y < c.y1 + .6) { S.cr[c.id] = BK - 41; continue; } if (v < c.ft && !(p.on && p.cr === c.id)) { S.cr[c.id] = Math.max(0, v - 3); continue; } S.cr[c.id] = v + 1; if (v + 1 >= BK) S.cr[c.id] = 0; else if (v + 1 === c.ft) ev.push(['crumble', c.id]); } }
  const press = (inp & 4) && !p.jh; p.jh = (inp & 4) ? 1 : 0;
  if (p.fall > 0) {   // 掉下去：雲把人送回最後站穩的地方
    p.fall--; p.vx = p.vy = 0; if (p.fall === 0) { p.x = p.sx; p.y = p.sy; p.on = 1; p.inv = 60; p.mv = p.cr = -1; pushOut(L, S, a, b, p.x, p.y); ev.push(['back']); } p.buf = 0; return S;
  }
  // 踩在移動踏板上：跟著走
  if (p.on && p.mv >= 0) { const s = L.segs[p.mvs], m = s.movers[p.mv], c = segClock(S, p.mvs); moverPos(m, c, _m); moverPos(m, Math.max(0, c - 1), _m2); p.x += _m.x - _m2.x; p.y = _m.y; }
  if (p.buf > 0) p.buf--; if (press) p.buf = BUF;
  if (p.coy > 0) p.coy--; if (p.inv > 0) p.inv--; if (p.drop > 0) p.drop--;
  let dir = ((inp & 2) ? 1 : 0) - ((inp & 1) ? 1 : 0);
  if (p.stun > 0) { p.stun--; dir = 0; }
  let wind = 0; for (let i = a; i <= b; i++) for (const w of L.segs[i].winds) if (p.x > w.x0 && p.x < w.x1 && gusting(w, segClock(S, i))) wind += w.ax;
  if (dir) { p.face = dir; const ac = p.on ? ACC : AIR; const t = dir * RUN; if (p.vx * dir < RUN) { p.vx += dir * ac * DT * (p.on && p.vx * dir < 0 ? 1.7 : 1); if (p.vx * dir > RUN) p.vx = t; } }
  else { const f = (p.on ? FRI : AIR * .55) * DT * (p.stun > 0 ? .35 : 1); p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - (p.vx > 0 ? f : -f); }
  if (wind) { p.vx += wind * DT * (p.on ? .55 : 1); if (p.vx < -RUN * 1.15) p.vx = -RUN * 1.15; if (p.vx > RUN * 1.3) p.vx = RUN * 1.3; } else if (Math.abs(p.vx) > RUN && !p.stun) p.vx -= (p.vx > 0 ? 1 : -1) * AIR * DT * .5;
  // 跳
  if (p.buf > 0 && !p.stun && (p.on || p.coy > 0)) {
    p.vy = JV; p.on = 0; p.coy = 0; p.buf = 0; p.mv = p.cr = -1; p.up = 1; ev.push(['jump']);
  }
  if (!p.on) { if (p.up && p.vy > CUT && !(inp & 4)) { p.vy = CUT; p.up = 0; } p.vy -= (p.vy > 0 ? GUP : GDN) * DT; if (p.vy < -VMAX) p.vy = -VMAX; if (p.vy <= 0) p.up = 0; }
  // 左右移動＋撞牆
  const px = p.x; let nx = p.x + p.vx * DT;
  if (nx < S.minX + H) { nx = S.minX + H; if (p.vx < 0) p.vx = 0; }
  for (let i = a; i <= b; i++) for (const s of L.segs[i].solids) if (s.t === 'g' && s.y1 > p.y + .06) { if (px + H <= s.x0 + 1e-6 && nx + H > s.x0) { nx = s.x0 - H; if (p.vx > 0) p.vx = 0; } else if (px - H >= s.x1 - 1e-6 && nx - H < s.x1) { nx = s.x1 + H; if (p.vx < 0) p.vx = 0; } }
  // 升降柱是實心的，從地面長出來：比腳高就是一面牆，人走不進底下
  for (let i = a; i <= b; i++) for (const m of L.segs[i].movers) if (m.col) { moverPos(m, segClock(S, i), _m); if (_m.y <= p.y + COLUP) continue; const x1 = m.x + m.w; if (px + H <= m.x + .021 && nx + H > m.x) { nx = Math.min(px, m.x - H); if (p.vx > 0) p.vx = 0; } else if (px - H >= x1 - .021 && nx - H < x1) { nx = Math.max(px, x1 + H); if (p.vx < 0) p.vx = 0; } }
  // 題目場地右邊的光門：答完才開
  for (let i = a; i <= si; i++) { const A = L.segs[i].arena; if (!A) continue; const st = S.A[A.i]; if (px < A.x1 && nx + H > A.x1 && !gateOpen(A, st)) { nx = A.x1 - H; if (p.vx > 0) p.vx = 0; ev.push(['gate', A.i]); } }
  p.x = nx;
  // 上下移動＋落地
  const py = p.y; let ny = p.on ? p.y : p.y + p.vy * DT, land = null, lm = -1, lms = -1, lc = -1, ow = 0;
  const over = (x0, x1) => p.x + H > x0 + .02 && p.x - H < x1 - .02;
  const tryTop = (y1, one) => (p.vy <= 0 || p.on) && py >= y1 - .02 - (one ? .06 : 0) && ny <= y1 + (p.on ? .05 : 0) && (land === null || y1 > land) && !(one && p.drop > 0);
  for (let i = a; i <= b; i++) {
    const s = L.segs[i];
    for (const o of s.solids) if (over(o.x0, o.x1)) { if (tryTop(o.y1, o.t === 'o')) { land = o.y1; lm = lc = -1; ow = o.t === 'o' ? 1 : 0; if (o.t === 'g') p.safe = o; } }
    for (const c of s.crs) if ((!c.ft || S.cr[c.id] < c.ft) && over(c.x0, c.x1) && tryTop(c.y1, 1)) { land = c.y1; lc = c.id; lm = -1; ow = 0; p.safe = null; }
    for (let j = 0; j < s.movers.length; j++) { const m = s.movers[j], c = segClock(S, i); moverPos(m, c, _m); moverPos(m, Math.max(0, c - 1), _m2); if (!over(_m.x, _m.x + m.w) || p.drop > 0 && !m.col) continue; if (m.col && p.vy <= 1.3 && py <= _m.y && py >= _m.y - COLUP - .05 && (land === null || _m.y > land)) { land = _m.y; lm = j; lms = i; lc = -1; ow = 0; p.safe = null; continue; } if ((p.vy <= _m.y - _m2.y + .001 || p.on) && py >= _m2.y - .08 && ny <= _m.y + (p.on ? .05 : 0) && (land === null || _m.y > land)) { land = _m.y; lm = j; lms = i; lc = -1; ow = 1; p.safe = null; } }
  }
  if (land !== null) { if (!p.on) ev.push(['land', p.vy]); p.y = land; p.vy = 0; p.on = 1; p.mv = lm; p.mvs = lms; p.cr = lc; p.ow = ow; if (lc >= 0 && S.cr[lc] === 0) { S.cr[lc] = 1; ev.push(['shake', lc]); }
    const o = p.safe; if (o && lm < 0 && lc < 0 && p.x > o.x0 + .5 && p.x < o.x1 - .5) { p.sx = p.x; p.sy = p.y; } }
  else { if (p.on) { p.coy = COY; p.on = 0; p.vy = 0; p.mv = p.cr = -1; } p.y = ny; }
  pushOut(L, S, a, b, px, py);
  if (p.y < -4.2) { p.fall = FALL; p.vx = p.vy = 0; S.falls++; p.on = 0; ev.push(['fall']); return S; }
  // 彈起的荷葉：走上去就會彈（以前要按跳才彈，走過頭就過不去）
  if (p.vy <= 0) for (let i = a; i <= b; i++) for (const s of L.segs[i].springs) if (p.on && p.x > s.x0 && p.x < s.x1 && Math.abs(p.y - s.y) < .1) { p.vy = SPRING; p.on = 0; p.up = 0; p.buf = 0; ev.push(['spring', s.x0]); }
  // 雜念：踩散，或被絆一下
  for (let i = a; i <= b; i++) { const c = segClock(S, i); for (const f of L.segs[i].foes) { if (S.foe[f.id]) continue; foePos(f, c, _f); const dx = p.x - _f.x, dy = p.y - _f.y; if (Math.abs(dx) < .82 && dy > -PH + .06 && dy < .74) { if (p.vy < 0 && py > _f.y + .3) { S.foe[f.id] = S.t; p.vy = STOMP; p.on = 0; p.up = 0; ev.push(['puff', f.id, _f.x, _f.y]); } else if (!p.inv) { p.stun = STUN; p.inv = INV; p.vx = (dx >= 0 ? 1 : -1) * 5; p.vy = 6; p.on = 0; p.up = 0; p.mv = p.cr = -1; S.hits++; S.foe[f.id] = S.t; ev.push(['hit', f.id, _f.x, _f.y]); } else S.foe[f.id] = S.t; } } }
  // 題目
  const A = L.segs[si].arena;
  if (A) { lamps(L, S, A, S.A[A.i], segClock(S, si), py); pushOut(L, S, a, b, p.x, py); }
  // 走過光門＝交卷
  for (let i = a; i <= si; i++) { const A2 = L.segs[i].arena; if (A2 && px + H <= A2.x1 && p.x + H > A2.x1 && S.minX < A2.x1 - H * 2 - .02) submit(L, S, A2, S.A[A2.i]); }
  for (let i = a; i <= si; i++) { const A2 = L.segs[i].arena; if (A2 && S.A[A2.i].done && p.x - H > A2.x1) S.minX = Math.max(S.minX, A2.x1); }
  // 終點：同一步裡面用位置比例算到毫秒
  if (p.x >= L.goal) { const f = p.x > px ? (L.goal - px) / (p.x - px) : 1; S.fin = Math.round((S.t - 1 + Math.max(0, Math.min(1, f))) * 1000 / HZ); ev.push(['fin', S.fin]); }
  return S;
}
export const gateOpen = (A, st) => st.done || A.open || (A.kind === 'count' && st.count > 0);
const mark = (S, it, ok) => { if (S.res[it] === 0) S.res[it] = ok ? 1 : 2; };

function lamps(L, S, A, st, c, py) {
  const p = S.p;
  // 燈和繩子是實心的：人從旁邊碰到，燈會被推開一點，人也被擋下來，不會從燈中間穿過去
  for (let i = 0; i < A.lamps.length; i++) { const l = A.lamps[i]; if (py + PH <= l.y + .12 || Math.abs(p.x - (A.x0 + l.dx)) > 30 || st.bk[i] > S.t || A.mode === 'flow' && (st.lit & (1 << i))) continue; const q = lampPos(A, st, i, c), dx = p.x - q.x; if (A.mode === 'flow' && !q.on || dx >= SIDE || dx <= -SIDE) continue; p.x = q.x + (dx >= 0 ? SIDE : -SIDE); if (p.vx * dx < 0) p.vx *= -.15; }
  if (p.vy <= 0) return;
  const h0 = py + PH, h1 = p.y + PH;
  for (let i = 0; i < A.lamps.length; i++) {
    const lit = !A.reuse && A.kind !== 'count' && (st.lit & (1 << i)); if (st.bk[i] > S.t || lit && A.mode === 'flow') continue;
    const q = lampPos(A, st, i, c); if (!q.on && A.mode !== 'shuffle' || Math.abs(p.x - q.x) > (Math.abs(p.vx) > FAST ? HITRUN : HITW) || h1 < q.y || h0 > q.y + .12) continue;
    p.y = q.y - PH; p.vy = -1.5; p.up = 0; if (st.done || lit || !q.on) { S.ev.push(['bump', A.i, i]); return; } const id = A.lamps[i].id;
    if (A.kind === 'count') { const add = id === 'ten' ? 10 : 1; st.count = Math.min(200, st.count + add); S.ev.push(['count', A.i, i, st.count]); return; }
    if (A.kind === 'period') { if (!st.ans) { st.ans = id; st.lit = 1 << i; S.ev.push(['ans', A.i, i]); } return; }
    const w = A.steps[st.step];
    if (id === w.want) { mark(S, w.item, true); st.lit = A.reuse ? 1 << i : st.lit | (1 << i); st.step++; S.ev.push(['right', A.i, i, w.item]); if (st.step >= A.steps.length) { st.done = 1; S.ev.push(['done', A.i]); } }
    else { mark(S, w.item, false); st.bk[i] = S.t + BREAK; p.vy = -4; S.ev.push(['wrong', A.i, i, w.item]); }
    return;
  }
}
function submit(L, S, A, st) {
  if (st.done) return; const w = A.steps[0];
  const ok = A.kind === 'count' ? st.count === w.want : A.kind === 'period' ? (st.ans || 'none') === w.want : true;
  if (A.kind === 'pick' || A.reuse) return;
  mark(S, w.item, ok);
  if (!ok && L.hint > 0) { const p = S.p; p.x = A.x1 - .9; p.vx = -4; p.vy = 5; p.on = 0; p.stun = 30; p.mv = p.cr = -1; const li = A.lamps.findIndex((l) => l.id === st.ans); st.count = 0; st.ans = ''; st.lit = 0; S.ev.push(['retry', A.i, w.item, li]); return; }
  st.done = 1; S.ev.push([ok ? 'pass' : 'miss', A.i, w.item, A.lamps.findIndex((l) => l.id === st.ans)]);
}

export function score(S) { const n = S.res.length, ok = S.res.filter((x) => x === 1).length; return { ok, n, pts: ok === n ? 100 : Math.min(99, Math.floor(ok * 100 / n)), perfect: ok === n }; }

// ───────── 按鍵紀錄：[[過了幾步, 按鍵], …] 壓成字串，伺服器重跑 ─────────
export function packLog(log) { let s = ''; for (const [d, b] of log) s += d.toString(36) + String.fromCharCode(65 + b); return s; }
export function unpackLog(s) { const o = [], re = /([0-9a-z]+)([A-P])/g; let m, n = 0; if (typeof s !== 'string') return null; while ((m = re.exec(s))) { if (m.index !== n) return null; n = re.lastIndex; o.push([parseInt(m[1], 36), m[2].charCodeAt(0) - 65]); } return n === s.length ? o : null; }
// 重跑一整場，回傳成績；最後一次按鍵後最多再跑一分鐘
export function replay(opts, packed, maxT = 45 * 60 * HZ) {
  const log = unpackLog(packed); if (!log || !log.length) return null;
  const L = buildCourse(opts), S = newState(L); let b = 0, i = 0, next = log[0][0], lim = 0; for (const [d] of log) lim += d; lim = Math.min(maxT, lim + 60 * HZ);
  while (S.fin < 0 && S.t < lim) { while (i < log.length && S.t >= next) { b = log[i++][1]; if (i < log.length) next += log[i][0]; } step(L, S, b); S.ev.length = 0; }
  return { fin: S.fin, ticks: S.t, falls: S.falls, hits: S.hits, res: S.res.slice(), ...score(S) };
}
