// 英雄榜規則測試（不用開伺服器）：node zhili-worker/test/rules.test.mjs
import { judge, checkName, order, SEEDS, COUNTDOWN } from '../src/rules.js';
import { play } from '../../islands/zhili-game/tests/run.mjs';
import { unpackLog, packLog, HZ } from '../../islands/zhili-game/sim.js';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✅ ' : '❌ ') + m); };
const seed = SEEDS[0], g = play({ ch: 7, hint: 0, seed, gender: 'qian' }), T0 = 1e12, end = T0 + COUNTDOWN + g.ms + 300, b = { seed, gender: 'qian', log: g.log, lost: 0, t0: T0, now: end };
ok(g.perfect, `機器人滿分走完 ${(g.ms / 1000).toFixed(3)} 秒`);
let j = judge(b); ok(j.perfect && j.ms === g.ms, '伺服器重跑：滿分、毫秒數和手機一樣'); ok(judge({ ...b, lost: 5000, now: end + 5000 }).ms === g.ms + 5000, '切到背景 5 秒：時間照算');
ok(judge({ ...b, now: T0 + g.ms * .8 }).err === 'fast', '比真實時間還快：拒收'); ok(judge({ ...b, now: end + 60e3 }).err === 'slow', '放慢來玩、沒有途中報到：拒收');
const beats = [.2, .4, .6, .8, .95].map((k) => { const t = Math.round(g.S.t * k); return [t, T0 + COUNTDOWN + t * 1000 / HZ + 200]; }); ok(judge({ ...b, beats, now: end + 60e3 }).perfect, '途中都準時、最後一分鐘才有網路：照收'); ok(judge({ ...b, beats: beats.map(([t, a]) => [t, T0 + (a - T0) * 1.3]), now: T0 + (end - T0) * 1.3 }).err === 'slow', '全程放慢 1.3 倍：拒收'); ok(judge({ ...b, beats, now: end + 20 * 60e3 }).err === 'late', '晚 20 分鐘才送：拒收');
ok(judge({ ...b, log: 'x!!' }).err === 'log' && judge({ ...b, log: '' }).err === 'log' && judge({ ...b, log: '1zzzzz9B' }).err === 'log', '亂寫的紀錄：拒收'); const L = unpackLog(g.log), k = L.length >> 1; L[k] = [L[k][0] + 9, L[k][1]]; const m = judge({ ...b, log: packLog(L), now: end + 90e3, beats }); ok(m.err || !m.perfect || m.ms !== g.ms, '改過一個按鍵：重跑結果就不同'); const o = judge({ ...b, seed: SEEDS[1] }); ok(o.err || !o.perfect, '拿別題的紀錄來交：不會滿分');
ok(checkName(' 小明 ').name === '小明' && checkName('').err === 'name' && checkName('一二三四五六七八九').err === 'name', '名字長度'); ok(['明明上帝', '活佛師尊', '彌勒', '月慧菩薩1'].every((n) => checkName(n).err === 'holy'), '名號不能當榜上名字'); ok(checkName('fuck').err === 'bad' && checkName('<b>a').name === 'ba', '擋不雅字、去掉標籤符號');
ok([{ ms: 5, at: 9 }, { ms: 5, at: 3 }, { ms: 4, at: 99 }].sort(order).map((x) => x.at).join() === '99,3,9', '同毫秒：先完成的在前');
console.log(`${pass} 過，${fail} 沒過`); process.exitCode = fail ? 1 : 0;
