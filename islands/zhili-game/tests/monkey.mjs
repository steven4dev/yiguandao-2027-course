// 亂按測試：node tests/monkey.mjs <章> <種子起> <種子訖>
// 1. 恭敬：不管怎麼按，腳永遠低於名號捲軸，頭也碰不到　2. 不會卡關：亂按 25 秒以後，機器人都還能接手走完　3. 數值不會壞掉
import { buildCourse, newState, step, HZ, SCROLL_Y, PH, LAMP_UP, rng } from '../sim.js';
import { createBot } from '../bot.js';
const [ch, a, b] = process.argv.slice(2).map(Number); let bad = 0, top = 0, wrong = 0; const t0 = Date.now();
for (let seed = a; seed <= b; seed++) {
  const hint = ch === 7 ? 0 : seed % 3, C = buildCourse({ ch, hint, seed, gender: seed % 2 ? 'qian' : 'kun', chain: +(process.env.CHAIN || 0) }), S = newState(C), r = rng(seed * 31 + 5); let inp = 0;
  const watch = () => { const s = C.segs[S.si]; if (s.arena) top = Math.max(top, S.p.y + PH); if (!Number.isFinite(S.p.x + S.p.y + S.p.vx + S.p.vy)) throw new Error('NaN'); for (const e of S.ev) if (e[0] === 'wrong' || e[0] === 'miss' || e[0] === 'retry') wrong++; S.ev.length = 0; };
  while (S.t < HZ * (process.env.CHAIN ? 300 : ch === 7 ? 90 : 40) && S.fin < 0) { if (S.t % 10 === 0) { const u = r(); inp = (u < .62 ? 2 : u < .8 ? 1 : 0) | (r() < .6 ? 4 : 0) | (r() < .05 ? 8 : 0); } step(C, S, inp); watch(); }
  const at = S.si, B = createBot(C), lim = S.t + HZ * (process.env.CHAIN ? 3000 : 420); while (S.fin < 0 && S.t < lim) { step(C, S, B(S)); watch(); }
  if (S.fin < 0) { bad++; console.log(`❌ 第 ${ch} 章 種子 ${seed} 難度 ${hint}：從第 ${at} 段接手，停在第 ${S.si} 段 x=${(S.p.x - C.segs[S.si].x0).toFixed(1)}`); }
}
const ok = top < SCROLL_Y; if (!ok) bad++;
console.log(`${bad ? '❌' : '✅'} 第 ${ch} 章 種子 ${a}–${b}：亂按後都走得完；頭最高 ${top.toFixed(2)}，名號底 ${SCROLL_Y}；亂按答錯 ${wrong} 次；${((Date.now() - t0) / 1000).toFixed(0)} 秒`); process.exitCode = bad ? 1 : 0;
