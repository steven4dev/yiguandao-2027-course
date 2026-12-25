// 起點測試：每一章開始時，人要穩穩站在平地上，左右各有一點空間，沒有卡在地裡
import { buildCourse, newState, step, HZ, PW } from '../sim.js';
let bad = 0; for (let ch = 1; ch <= 7; ch++) for (const hint of [0, 2]) { const C = buildCourse({ ch, hint: ch === 7 ? 0 : hint, seed: 1000 }), S = newState(C), x = S.p.x, H = PW / 2, on = C.segs[0].solids.some((s) => s.y1 === 0 && s.x0 <= x - H - .5 && s.x1 >= x + H + .5), inside = C.segs.slice(0, 2).some((g) => g.solids.some((s) => s.y1 > .01 && s.x0 < x + H && s.x1 > x - H)); for (let i = 0; i < HZ; i++) step(C, S, 0); if (!on || inside || Math.abs(S.p.y) > .01 || !S.p.on) { bad++; console.log(`❌ 第 ${ch} 章起點不對`); } }
console.log(bad ? '❌' : '✅ 七章起點都站在平地上'); process.exitCode = bad ? 1 : 0;

// 換版時，網頁上每個檔案的版本編號都要跟 VER 一樣，免得手機新舊檔混用、整頁打不開
{ const fs = await import('fs'), D = new URL('../', import.meta.url), h = fs.readFileSync(new URL('index.html', D), 'utf8'), v = /VER = 'v([\d.]+)'/.exec(fs.readFileSync(new URL('main.js', D), 'utf8'))[1], q = [...h.matchAll(/\?v=([\d.]+)/g)].map((m) => m[1]); const good = q.length === 8 && q.every((x) => x === v); console.log((good ? '✅' : '❌') + ` 網頁檔案版本編號一致：${v}（${q.length} 個）`); if (!good) process.exitCode = 1; }
