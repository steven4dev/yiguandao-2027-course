// 挑終章題庫。node tests/pool.mjs <從> <到> <輸出.json> [秒]：量每個種子；node tests/pool.mjs pick a.json b.json …：挑出時間最集中的 2.4 秒範圍
import fs from 'fs'; import { buildCourse, newState, step, HZ } from '../sim.js'; import { createBot } from '../bot.js';
const [a, b, out, sec] = process.argv.slice(2);
if (a === 'pick') {
  const R = process.argv.slice(3).flatMap((f) => JSON.parse(fs.readFileSync(f))).filter((r) => r[1] > 0 && !r[3] && !r[4]).sort((x, y) => x[1] - y[1]); let best = [];
  for (const r of R) { const s = R.filter((q) => q[1] >= r[1] && q[1] <= r[1] + 2.4); if (s.length > best.length) best = s; }
  console.log(`${R.length} 個可用，挑 ${best.length} 個，題目段 ${best[0][1]}–${best.at(-1)[1]} 秒`); console.log(best.map((r) => r[0]).sort((x, y) => x - y).join(', '));
} else {
  const R = [], t0 = Date.now();
  for (let seed = +a; seed < +b && Date.now() - t0 < (+sec || 480) * 1000; seed++) {
    const C = buildCourse({ ch: 7, hint: 0, seed, gender: 'qian' }), S = newState(C), B = createBot(C), at = []; while (S.fin < 0 && S.t < HZ * 420) { step(C, S, B(S)); for (const e of S.ev) if (e[0] === 'seg') at[e[1]] = S.t; S.ev.length = 0; }
    if (S.fin < 0) { R.push([seed, -1]); continue; } let ar = 0, co = 0; C.segs.forEach((s, i) => { const d = (at[i + 1] || S.t) - at[i]; if (s.arena) ar += d; else co += d; }); R.push([seed, +(ar / HZ).toFixed(2), +(co / HZ).toFixed(2), S.falls, S.hits]);
  }
  fs.writeFileSync(out, JSON.stringify(R)); console.log(R.length);
}
