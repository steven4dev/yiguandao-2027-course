// 會看答案的機器人：用來檢查每一場都走得完、每個種子的時間差不多，也負責首頁示範。
// 做法：把遊戲狀態複製一份往前試跑幾種按法，選結果最好的。
import { step, cloneState, lampPos, segClockOf, BTN, gateOpen } from './sim.js';
const { L, R, J } = BTN;

export function target(C, S) {   // 現在該去哪裡：{x, lamp}
  const s = C.segs[S.si], A = s.arena, p = S.p; if (!A) return { x: s.x1 + 40 };
  const st = S.A[A.i]; if (st.done || p.x > A.x1 - .1) return { x: A.x1 + 40 };
  let want = -1;
  if (A.kind === 'count') { const left = A.need - st.count; if (left <= 0) return { x: A.x1 + 40 }; want = A.lamps.findIndex((l) => l.id === (left >= 10 ? 'ten' : 'one')); }
  else if (A.kind === 'period') { if (st.ans || A.steps[0].want === 'none') return { x: A.x1 + 40, avoid: 1 }; want = A.lamps.findIndex((l) => l.id === A.steps[0].want); }
  else want = A.lamps.findIndex((l) => l.id === A.steps[st.step].want);
  const c = segClockOf(S, S.si), q = lampPos(A, st, want, c); return { x: q.x, y: q.y, lamp: want, on: q.on, A };
}
function value(C, S, S0, g, dt) {
  let v = 0; for (const e of S.log) { if (e[0] === 'fall') v -= 400; else if (e[0] === 'hit') v -= 60; else if (e[0] === 'wrong') v -= 5000; else if (e[0] === 'miss' || e[0] === 'retry') v += 4; else if (e[0] === 'ans' && e[2] !== g.lamp) v -= 5000; else if (e[0] === 'right' || e[0] === 'ans') v += 60 - e.at * .25; else if (e[0] === 'count') v += e[3] > C.arenas[e[1]].need ? -5000 : 14 - e.at * .12; else if (e[0] === 'pass' || e[0] === 'done') v += 20 - e.at * .1; }
  const p = S.p; if (p.fall) v -= 400;
  if (g.lamp !== undefined && S.log.every((e) => e[0] !== 'right' && e[0] !== 'ans')) { const q = lampPos(g.A, S.A[g.A.i], g.lamp, segClockOf(S, S.si)); let d = Math.abs(p.x - q.x); if (g.A.mode === 'flow' && !q.on) d = Math.abs(p.x - (g.A.x1 - 1.6)); v -= Math.max(0, d - .15) * 1.0; if (!p.on) v -= .15; }
  else v += (p.x - S0.p.x) * (g.x > S0.p.x ? 1 : -1);
  if (!p.on && p.y < -.3) v -= 60; if (p.cr >= 0) v -= .2;
  return v;
}
const run = (C, S, bits, hold, n) => { for (let k = 0; k < n; k++) { const t0 = S.t; step(C, S, k < hold ? bits : bits & ~J); if (S.ev.length) { for (const e of S.ev) { e.at = S.t - S.at0; S.log.push(e); } S.ev = []; } if (S.fin >= 0 || S.t === t0) break; } return S; };
const MAC = []; for (const d of [R, 0, L]) for (const h of [0, 5, 16, 40]) MAC.push([d | (h ? J : 0), h]);
const fork = (S) => { const c = cloneState(S); c.log = (S.log || []).slice(); c.at0 = S.at0 ?? S.t; return c; };

export function createBot(C, o = {}) {
  let plan = 0, left = 0, rel = 0; const N1 = o.n1 || 44, N2 = o.n2 || 40, EVERY = o.every || 8;
  return (S) => {
    const A0 = C.segs[S.si].arena, p = S.p;
    if (A0 && A0.kind === 'count' && !S.A[A0.i].done) {   // 叩首燈：站到燈下，一下一下跳
      const g = target(C, S);
      if (g.lamp !== undefined && p.x > A0.x0 + .3) { left = 0; const d = g.x - p.x, stop = p.vx * p.vx / 140; if (Math.abs(d) > .12 && Math.abs(d) > stop + .05 && (p.on || Math.abs(d) > .4)) return d > 0 ? R : L; return p.on && !p.jh && Math.abs(p.vx) < 1.5 ? J : !p.on && p.vy > 0 ? J : 0; }
    }
    if (left > 0) { left--; const b = rel > 0 ? plan : plan & ~J; if (rel > 0) rel--; return b; }
    const g = target(C, S);
    const base = fork(S); base.at0 = S.t; base.log = [];
    let best = -1e9, bm = MAC[0];
    for (const m of MAC) {
      if (m[1] && base.p.jh && 0) continue;
      const a = run(C, fork(base), m[0], m[1], N1); let bv = -1e9;
      if (a.log.some((e) => e[0] === 'wrong' || (e[0] === 'ans' && e[2] !== g.lamp))) { bv = -5000; }
      else for (const m2 of MAC) { if (m2[1] === 5) continue; const z = run(C, fork(a), m2[0], m2[1], N2); const v = value(C, z, S, g); if (v > bv) bv = v; }
      bv += value(C, a, S, g) * .3; if (m[1]) bv -= .05;
      if (bv > best) { best = bv; bm = m; }
    }
    plan = bm[0]; rel = bm[1]; left = Math.max(EVERY, bm[1] ? Math.min(bm[1], 12) : 0) - 1; const b = plan; if (rel > 0) rel--; return b;
  };
}
