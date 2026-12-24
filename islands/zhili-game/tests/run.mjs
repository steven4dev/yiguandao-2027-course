// 機器人跑一場：node tests/run.mjs <章> <種子> [gender]
import { buildCourse, newState, step, score, HZ, packLog, replay } from '../sim.js';
import { createBot } from '../bot.js';
export function play(opts, { max = 20 * 60 * HZ, bot } = {}) {
  const C = buildCourse(opts), S = newState(C), B = (bot || createBot)(C), log = []; let last = -1, lt = 0; const segAt = [], notes = [];
  while (S.fin < 0 && S.t < max) { const b = B(S); if (b !== last) { log.push([S.t - lt, b]); lt = S.t; last = b; } step(C, S, b); for (const e of S.ev) { if (e[0] === 'seg') segAt[e[1]] = S.t; if (['fall', 'hit', 'wrong', 'miss', 'retry'].includes(e[0])) notes.push([e[0], S.si, +(S.p.x - C.segs[S.si].x0).toFixed(1)]); } S.ev.length = 0; }
  return { C, S, log: packLog(log), segAt, notes, ...score(S), ms: S.fin };
}
if (process.argv[1] && process.argv[1].endsWith('run.mjs')) {
  const ch = +process.argv[2] || 1, seed = +process.argv[3] || 1, t = Date.now(), o = { ch, seed, hint: ch === 7 ? 0 : +(process.argv[5] || 0), gender: process.argv[4] || 'qian' }, r = play(o);
  console.log(`ch${ch} seed${seed} fin=${r.ms} ${r.ok}/${r.n} falls=${r.S.falls} hits=${r.S.hits} at seg ${r.S.si}/${r.C.segs.length} x=${r.S.p.x.toFixed(1)} log=${r.log.length}B cpu=${Date.now() - t}ms`, JSON.stringify(r.notes));
  if (r.ms >= 0) { const q = replay(o, r.log); console.log('replay', q.fin === r.ms && q.ok === r.ok ? 'same' : 'DIFF ' + JSON.stringify([q.fin, q.ok])); console.log(r.segAt.map((a, i) => `${i}:${r.C.segs[i].kind}${r.C.segs[i].arena ? '-' + r.C.segs[i].arena.kind + '-' + r.C.segs[i].arena.mode : ''}=${(((r.segAt[i + 1] || r.S.t) - a) / HZ).toFixed(1)}`).join(' ')); }
}
