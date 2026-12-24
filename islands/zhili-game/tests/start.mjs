// 起點測試：每一章開始時，人要穩穩站在平地上，左右各有一點空間，沒有卡在地裡
import { buildCourse, newState, step, HZ, PW } from '../sim.js';
let bad = 0; for (let ch = 1; ch <= 7; ch++) for (const hint of [0, 2]) { const C = buildCourse({ ch, hint: ch === 7 ? 0 : hint, seed: 1000 }), S = newState(C), x = S.p.x, H = PW / 2, on = C.segs[0].solids.some((s) => s.y1 === 0 && s.x0 <= x - H - .5 && s.x1 >= x + H + .5), inside = C.segs.slice(0, 2).some((g) => g.solids.some((s) => s.y1 > .01 && s.x0 < x + H && s.x1 > x - H)); for (let i = 0; i < HZ; i++) step(C, S, 0); if (!on || inside || Math.abs(S.p.y) > .01 || !S.p.on) { bad++; console.log(`❌ 第 ${ch} 章起點不對`); } }
console.log(bad ? '❌' : '✅ 七章起點都站在平地上'); process.exitCode = bad ? 1 : 0;
