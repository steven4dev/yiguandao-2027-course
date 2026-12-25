// 像真人的模擬玩家：反應慢半拍、偶爾手滑、有些題會記錯。node tests/humans.mjs [章,章…] [每種幾場]
import { buildCourse, newState, step, score, HZ, lampPos, segClockOf } from '../sim.js';
import { createBot, target } from '../bot.js';
import { rng } from '../sim.js';
// 三種人：熟手（直播主）、一般人、新手；lag＝按鍵誤差（步）、slip＝手滑機率、forget＝記錯機率
export const WHO = { 熟手: { lag: 4, slip: .01, forget: .01, every: 8, think: 6 }, 一般人: { lag: 11, slip: .05, forget: .1, every: 12, think: 70 }, 新手: { lag: 18, slip: .12, forget: .3, every: 18, think: 150 }, 第一次玩: { lag: 24, slip: .14, forget: .35, every: 20, think: 330 } };
export function human(C, w, seed) {
  const r = rng(seed), B = createBot(C, { every: w.every, n1: 40, n2: 34 }), q = []; let cur = 0, seen = -1, wait = 0;
  return (S) => {
    const A = C.segs[S.si].arena, st = A && S.A[A.i], key = A && !st.done ? A.i * 100 + st.step : -1; if (key !== seen) { seen = key; if (key >= 0 && A.kind !== 'count') wait = Math.round(w.think * (.5 + r())); }
    let b = B(S); if (wait > 0 && S.p.on) {   // 站在踏板、石板上一樣要停下來想（以前漏掉這個，才沒發現石板關太難）
      wait--; b = 0; } if (b !== (q.length ? q[q.length - 1][1] : cur) && !(r() < w.slip)) q.push([S.t + Math.floor(r() * w.lag), b]); while (q.length && q[0][0] <= S.t) cur = q.shift()[1]; return cur;
  };
}
if (process.argv[1] && process.argv[1].endsWith('humans.mjs')) {
  const chs = (process.argv[2] || '1,2,3,4,5,6').split(',').map(Number), N = +(process.argv[3] || 2), only = process.argv[4], hint = +(process.argv[5] || 0);
  for (const ch of chs) for (const [n, w] of Object.entries(WHO)) { if (only && only !== n) continue; let T = 0, fa = 0, hi = 0, done = 0; const at = {}; for (let k = 0; k < N; k++) { const C = buildCourse({ ch, seed: 11 + k, hint }), S = newState(C), H = human(C, w, 77 + k * 13); const lim = HZ * (ch === 7 ? 1500 : 420); while (S.fin < 0 && S.t < lim) { step(C, S, H(S)); for (const e of S.ev) if (e[0] === 'fall' || e[0] === 'hit') { const s = C.segs[S.si], id = `${S.si}${s.arena ? 'A' : ''}${e[0][0]}`; at[id] = (at[id] || 0) + 1; } S.ev.length = 0; } if (S.fin >= 0) done++; T += S.t / HZ; fa += S.falls; hi += S.hits; }
    console.log(`第${ch}章${['自己來', '看口訣', '跟著唸'][hint]} ${n}：走完 ${done}/${N}，平均 ${(T / N).toFixed(0)} 秒，掉落 ${(fa / N).toFixed(1)}，絆到 ${(hi / N).toFixed(1)}`, JSON.stringify(at)); }
}
