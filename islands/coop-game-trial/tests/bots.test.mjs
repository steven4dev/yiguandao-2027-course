/* 同心島・電腦補位測試（不用瀏覽器）
   執行：node islands/coop-game/tests/bots.test.mjs
   12/25 起電腦夥伴只聽指揮（跟我來／站這裡／接燈），不會自己解題。
   「真人」用 solo.mjs 的指揮法玩：給燈、叫它站好當墊腳或踩壓板、叫它跟上來。
   檢查 1 個真人＋1 隻、2 隻電腦，六關都過得去；也檢查三個指揮鍵各自做對的事。 */
import assert from 'node:assert/strict';
import { createGame, LEVELS, BTN } from '../coop.js';
import { createHelpers } from '../bot.js';
import { runSolo } from './solo.mjs';

let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.stack || e).split('\n').slice(0, 4).join('\n  ')); } };
const DT = 1 / 60, cx = (p) => p.x + p.w / 2;
const where = (G) => G.players.map((p) => `${p.id}(${p.x.toFixed(1)},${p.y.toFixed(1)}${p.lamp ? '燈' : ''})`).join(' ') + ` 門${G.doorOpen ? '開' : '關'} 燈(${G.lamp.x.toFixed(1)},${G.lamp.y.toFixed(1)})`;
export const run = (level, nh, nb, grab, maxSec = 240) => runSolo(level, nb, maxSec);   // 給 humans.mjs、playtest.mjs 用

if (!process.env.COOP_NOAUTO) {
for (let lv = 0; lv < LEVELS.length; lv++) {
  check(`${LEVELS[lv].name}：一個人指揮電腦夥伴過得去`, () => {
    const res = [];
    for (const nb of [1, 2]) {
      const r = runSolo(lv, nb);
      res.push(`1真人+${nb}電腦 ${r.ok ? r.sec.toFixed(0) + '秒' : '沒過'}`);
      if (!r.ok) throw new Error(res.join('、') + '｜' + where(r.G) + ' 進度' + JSON.stringify(r.st));
    }
    console.log('   ', res.join('、'));
  });
}
function setup(level, place) {
  const G = createGame({ viewW: 24.9 }); const h = G.addPlayer('h1', '#fff'), b = G.addPlayer('b1', '#fff'); b.bot = true; G.startLevel(level);
  const H = createHelpers(G); if (place) place(G, h, b); return { G, h, b, H };
}
const tick = (G, H, n, hb = 0) => { for (let t = 0; t < n; t++) { G.setInput('h1', hb); H.step(DT); G.step(DT); } };
check('電腦夥伴不會自己解題：沒指揮它就只跟著你', () => {
  const { G, H, b } = setup(0); tick(G, H, 600);
  assert.equal(G.ladderOn, false); assert.ok(b.x < 9, '它不會自己跑去過水溝：' + b.x.toFixed(1));
});
check('「站這裡」：走到你按的位置站著不動', () => {
  const { G, H, h, b } = setup(4, (G, h, b) => { h.x = 14; b.x = 3; });
  tick(G, H, 5); H.command('stay', 'h1'); assert.match(G.hints.b1 || '', /站在這裡/, '它要回一句話'); h.x = 18; tick(G, H, 240);
  assert.ok(Math.abs(cx(b) - 14.4) < 0.3, '它要站到 14.4：' + cx(b).toFixed(2));
});
check('「跟我來」：你跳過水溝，它也跳過來', () => {
  const { G, H, h, b } = setup(0, (G, h, b) => { h.x = 11.5; b.x = 6; G.camX = 13; });
  tick(G, H, 300); assert.ok(cx(b) > 10.2 && G.deaths === 0, '它要跳過水溝：' + cx(b).toFixed(2) + ' 摔' + G.deaths);
});
check('「接燈」：它拿著燈就走過來交給你；你拿著燈它就過來等你傳', () => {
  const { G, H, h, b } = setup(4, (G, h, b) => { h.x = 10; b.x = 4; b.lamp = true; G.lamp.holder = 'b1'; G.lamp.taken = true; });
  tick(G, H, 5); H.command('catch', 'h1'); tick(G, H, 240);
  assert.equal(h.lamp, true, '燈要交到你手上');
  H.command('catch', 'h1'); tick(G, H, 180);
  assert.ok(Math.hypot(b.x - h.x, b.y - h.y) < 3.2, '它要走到伸手接得到的地方');
  G.setInput('h1', BTN.A); H.step(DT); G.step(DT); assert.equal(b.lamp, true, '你按傳燈它接得到');
});
check('你在它下面跳，它會拉你一把', () => {
  const { G, H, h, b } = setup(0, (G, h, b) => { b.x = 17.1; b.y = 8.2; h.x = 16.0; h.y = 11.2; G.camX = 16; });
  for (let t = 0; t < 120; t++) { G.setInput('h1', (t % 30) < 10 ? BTN.J : 0); H.step(DT); G.step(DT); }
  assert.ok(h.y + h.h < 9.1, '要被拉上平台：' + h.y.toFixed(2));
});
console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
}
