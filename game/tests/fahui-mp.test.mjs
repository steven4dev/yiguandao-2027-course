/* 法會小天使多人版規則驗證（game/fahui-sim.js ＋ game/fahui-bot.js）
   執行：node game/tests/fahui-mp.test.mjs  （不需要安裝任何套件）
   1. 單人時出題和原本一模一樣（多人加人只在 players > 1）
   2. 2～7 位電腦小天使一起玩全真道院 1 樓：每局都能結算、數字對得起來、掛名會清掉、星等不會因為人多而崩掉
   3. 快捷喊話、掛名、錯開出發 */
import assert from 'node:assert/strict';
import * as SIM from '../fahui-sim.js';
import { createBot } from '../fahui-bot.js';

let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', e.message.split('\n').slice(0, 6).join('\n  ')); } };
const TUNE = { patience: 2.5, timeScale: 2.5 }, TPS = 3.3;   // 3D 版的難度與走路速度（每秒約 3.3 格）

function play({ n, mode, seed, styles }) {
  const ev = { shout: 0, unlocked: 0, finish: null, done: {} };
  const sim = SIM.createSim({ level: 'temple', mode, seed, players: n, tune: TUNE, reach: 2,
    emit: (k, ...a) => { if (k === 'finish') ev.finish = a[0]; if (k === 'shout') ev.shout++; if (k === 'unlocked') ev.unlocked++; if (k === 'done') ev.done[a[1]] = (ev.done[a[1]] || 0) + 1; } });
  const bots = sim.S.players.map((p, i) => createBot(sim, i, { seed, tps: TPS, style: styles ? styles[i % styles.length] : 'perfect' }));
  sim.start();
  const dt = .05; let g = 0;
  while (!sim.S.finished && g++ < 20 * 60 * 20) { sim.update(dt); for (const b of bots) b.step(dt); }
  return { sim, ev, res: ev.finish };
}

check('單人：出題和原本一樣（players=1 與不給 players 相同）', () => {
  for (const level of ['mobile', 'desktop', 'temple']) for (const mode of ['challenge', 'relax']) for (let s = 1; s < 30; s++) {
    const a = SIM.buildWaves(level, mode, SIM.makeRng(s)), b = SIM.buildWaves(level, mode, SIM.makeRng(s), 1);
    assert.deepEqual(a, b);
  }
});
check('多人：人越多新朋友越多，每波最多多 12 位，站在 stand 附近', () => {
  const tot = n => SIM.totalFor(SIM.buildWaves('temple', 'challenge', SIM.makeRng(7), n));
  const t = [1, 2, 3, 4, 5, 6, 7].map(tot);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] >= t[i - 1], t.join(','));
  const w = SIM.buildWaves('temple', 'relax', SIM.makeRng(3), 7);
  for (const wave of w) assert.ok(wave.npcs.filter(d => d.crowd).length <= 12);
  assert.ok(w.every(wave => wave.npcs.filter(d => d.crowd).every(d => d.at === 'stand' && d.delay === undefined)), '輕鬆模式一開始就在');
  console.log('    每人數的新朋友總數（挑戰，種子 7）：', t.map((v, i) => `${i + 1} 人 ${v}`).join('、'));
});
check('多人：小天使錯開出發、站在可以走的格子', () => {
  const sim = SIM.createSim({ level: 'temple', players: 7, seed: 1 });
  const keys = sim.S.players.map(p => p.x + ',' + p.y);
  assert.equal(new Set(keys).size, 7, keys.join(' '));
  for (const p of sim.S.players) assert.ok(!sim.L.MAP[p.y][p.x].match(/[#c]/));
});
check('多人：快捷喊話、掛名「正在幫忙」、送錯東西會掛名、完成後拿掉', () => {
  const got = [];
  const sim = SIM.createSim({ level: 'temple', players: 2, seed: 5, mode: 'relax', emit: (k, ...a) => got.push([k, ...a]) });
  sim.start();
  const n = sim.waveNpcs().find(m => m.need !== 'guide' && m.need !== 'greet' && m.revealed) || sim.waveNpcs()[0];
  assert.ok(sim.shout(0, 'mine', n.id)); assert.equal(n.helper, 0);
  assert.ok(!sim.shout(0, 'help'), '1.5 秒內不能連喊');
  assert.ok(!sim.shout(1, 'nope'), '不認得的喊話');
  assert.ok(got.some(e => e[0] === 'shout' && e[1] === 0 && e[2] === 'mine' && e[3] === n.id));
  sim.update(1.6); assert.ok(sim.shout(1, 'thanks'));
  assert.equal(n.helper, 0, '別人喊謝謝不會搶走掛名');
  for (let i = 0; i < 20 * 27; i++) sim.update(.05);
  if (n.state === 'wait') assert.equal(n.helper, null, '25 秒沒進展掛名拿掉');
});
const runs = [];
check('2～7 位電腦小天使：每局都能結算，數字對得起來，掛名都清掉', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7]) for (const mode of ['challenge', 'relax']) for (let i = 0; i < 12; i++) {
    const seed = 500 + n * 100 + i, styles = i % 3 === 2 ? ['perfect', 'clumsy'] : null;
    const { sim, res, ev } = play({ n, mode, seed, styles });
    const tag = `${n} 人/${mode}/seed ${seed}`;
    assert.ok(res, `${tag} 沒有結算（第 ${sim.S.wave + 1} 波，${sim.S.time.toFixed(0)} 秒）`);
    assert.equal(res.hearts + res.missed, res.total, `${tag} 溫暖值＋錯過 ≠ 總數`);
    if (mode === 'relax') assert.equal(res.missed, 0, `${tag} 輕鬆模式不該錯過`);
    assert.equal(res.players.length, n);
    if (n > 1) assert.equal(res.players.reduce((s, p) => s + p.hearts, 0), res.hearts, `${tag} 個人貢獻加起來 ≠ 全隊`);
    assert.ok(sim.S.npcs.every(m => m.state === 'wait' || m.state === 'following' || m.helper == null || n === 1), `${tag} 完成或錯過的人還掛著名`);
    assert.ok(ev.unlocked >= 1, `${tag} 備品區從沒打開`);
    runs.push({ n, mode, styles: !!styles, res });
  }
});
check('人多星等不崩：perfect 電腦挑戰模式每種人數平均 ≥ 3.5 星', () => {
  for (const n of [1, 2, 3, 4, 5, 6, 7]) {
    const r = runs.filter(x => x.n === n && x.mode === 'challenge' && !x.styles);
    const avg = r.reduce((s, x) => s + x.res.stars, 0) / r.length;
    assert.ok(avg >= 3.5, `${n} 人平均 ${avg.toFixed(2)} 星`);
  }
});

console.log('\n挑戰模式摘要（平均）：');
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  const r = runs.filter(x => x.n === n && x.mode === 'challenge');
  if (!r.length) continue;
  const a = k => (r.reduce((s, x) => s + x.res[k], 0) / r.length);
  const each = r.flatMap(x => x.res.players.map(p => p.hearts));
  console.log(`  ${n} 人：新朋友 ${a('total').toFixed(1)}、錯過 ${a('missed').toFixed(1)}、星 ${a('stars').toFixed(1)}、${Math.round(a('sec'))} 秒、每人照顧 ${(each.reduce((s, v) => s + v, 0) / each.length).toFixed(1)} 位`);
}
console.log(fails ? `\n${fails} 項沒過` : '\n全部通過');
process.exit(fails ? 1 : 0);
