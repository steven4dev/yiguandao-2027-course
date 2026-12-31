/* 同心島・薪火相傳｜從第一關連續玩到最後一關（不用瀏覽器）
   執行：node islands/coop-game/tests/flow.test.mjs
   12/24：startLevel 裡「重設 phase、clearT、t」那一句接在註解後面被吃掉，過完第一關會每一格都再跳一關、3 秒內「全部過關」。
   其他測試都是每關各開一局，所以抓不到。這裡同一局從第一關玩到第五關，每次換關都檢查有沒有重設、有沒有停在新的一關；
   也檢查「這關重來」和玩完後「再玩一次」。 */
import assert from 'node:assert/strict';
process.env.COOP_NOAUTO = '1';
const { LEVELS, MAXP } = await import('../coop.js');
const { newGame, bot, STRAT } = await import('./levels.test.mjs');
const DT = 1 / 60;
let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.message || e).split('\n').slice(0, 3).join('\n  ')); } };
const fresh = (G, lv, what) => {
  assert.equal(G.level, lv, `${what}：應該在第 ${lv + 1} 關，結果在第 ${G.level + 1} 關`);
  assert.equal(G.phase, 'play', `${what}：phase 應該是 play，結果是 ${G.phase}`);
  assert.ok(G.clearT === 0, `${what}：clearT 應該歸零，結果是 ${G.clearT}`);
  assert.ok(G.t < 0.05, `${what}：t 應該從 0 開始，結果是 ${G.t.toFixed(2)}`);
};
// 在這一關照合作的方法玩，直到過關
function clearLevel(G, maxSec = 150) { const B = bot(G), strat = STRAT[LEVELS[G.level].key]; for (let k = 0; k < maxSec / DT; k++) { B.begin(); strat(G, B); B.end(); G.step(DT); if (G.phase !== 'play') return true; } return false; }
const idle = (G, sec) => { for (let k = 0; k < sec / DT; k++) { for (const p of G.players) G.setInput(p.id, 0); G.step(DT); } };

export function playThrough(n, hook) {
  const G = newGame(n, 0); if (hook) hook(G);
  const log = [];
  fresh(G, 0, '開局');
  for (let lv = 0; lv < LEVELS.length; lv++) {
    const ok = clearLevel(G); assert.ok(ok, `${n} 人第 ${lv + 1} 關沒過`);
    assert.equal(G.phase, 'clear', `${n} 人第 ${lv + 1} 關過關後應該是 clear`);
    log.push(G.t);
    // 過關畫面 3.2 秒，接著換下一關（或全部過關）
    let k = 0; while (G.phase === 'clear' && k++ < 10 / DT) G.step(DT);
    if (lv < LEVELS.length - 1) {
      fresh(G, lv + 1, `${n} 人第 ${lv + 1} 關過完、換關`);
      idle(G, 1.5);   // 沒人動：應該停在新的一關照常玩，不會自己再跳關
      assert.equal(G.level, lv + 1, `${n} 人換到第 ${lv + 2} 關後，1.5 秒內又跳到第 ${G.level + 1} 關`);
      assert.equal(G.phase, 'play', `${n} 人第 ${lv + 2} 關開始 1.5 秒後 phase 變成 ${G.phase}`);
    } else {
      assert.equal(G.phase, 'done'); assert.equal(G.events.filter((e) => e.k === 'alldone').length, 1, '「全部過關」應該只出現一次');
    }
  }
  return { G, log };
}

if (!process.env.FLOW_NOAUTO) {
  for (let n = 1; n <= MAXP; n++) check(`${n} 人：同一局從第一關連續玩到第 ${LEVELS.length} 關，每次換關都重新開始、不會自己跳關`, () => { playThrough(n); });
  check('過關後 3.2 秒才換下一關，不會更早', () => {
    const G = newGame(2, 0); assert.ok(clearLevel(G));
    let s = 0; while (G.phase === 'clear') { G.step(DT); s += DT; } assert.ok(s > 3.1 && s < 3.4, `過關畫面 ${s.toFixed(2)} 秒`); fresh(G, 1, '換關');
  });
  check('「這關重來」：玩到一半重來，回到這關起點、t 歸零', () => {
    const G = newGame(3, 1); const B = bot(G), strat = STRAT[LEVELS[1].key];
    for (let k = 0; k < 4 / DT; k++) { B.begin(); strat(G, B); B.end(); G.step(DT); }
    const x0 = G.L.spawn.x; G.startLevel(G.level); fresh(G, 1, '重來');
    assert.ok(G.players.every((p) => Math.abs(p.x - x0) < 4), '大家回到起點附近'); assert.equal(G.doorOpen, false);
  });
  check('「這關重來」在過關畫面按也不會亂跳關', () => {
    const G = newGame(2, 2); assert.ok(clearLevel(G)); G.startLevel(G.level); fresh(G, 2, '過關畫面時重來'); idle(G, 4); assert.equal(G.level, 2);
  });
  check('玩完全部關卡後「再玩一次」：回到第一關而且動得了（不會卡在全部過關）', () => {
    const { G } = playThrough(2); assert.equal(G.phase, 'done');
    G.done = false; G.startLevel(0); fresh(G, 0, '再玩一次');
    const p = G.players[0], x0 = p.x; for (let k = 0; k < 60; k++) { G.setInput(p.id, 2); G.step(DT); } assert.ok(p.x > x0 + 0.5, `按右鍵應該會走（${x0.toFixed(1)} → ${p.x.toFixed(1)}）`);
    const r = playThrough(2); assert.equal(r.G.phase, 'done');
  });
  console.log(fails ? `\n${fails} 項失敗` : '\n全部通過'); process.exitCode = fails ? 1 : 0;
}
