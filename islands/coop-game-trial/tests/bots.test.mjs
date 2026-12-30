/* 同心島・電腦補位測試（不用瀏覽器）
   執行：node islands/coop-game/tests/bots.test.mjs
   12/25 起電腦夥伴只聽指揮（跟我來／站這裡／接燈），不會自己解題。
   「真人」用 solo.mjs 的指揮法玩：給燈、叫它站好當墊腳或踩壓板、叫它跟上來。
   檢查 1 個真人＋1 隻、2 隻電腦，十一關都過得去；也檢查三個指揮鍵各自做對的事。 */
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
check('你站著不動：它待在你旁邊，不會自己跑走', () => {
  const { G, H, b } = setup(0); tick(G, H, 600);
  assert.equal(G.ladderOn, false); assert.ok(b.x < 9, '它不會自己跑去過水溝：' + b.x.toFixed(1));
});
/* 12/27 Steven：「電腦很笨無法合作耶」。協調者：用「一個不按任何指揮鍵的新手」每一關逐關走完 */
const { runNewbie } = await import('./newbie.mjs');
for (const nb of [1, 2, 3]) check(`12/27 不按指揮鍵的新手＋${nb} 隻電腦：每一關都過，卡住不超過 2 次、等電腦不超過 10 秒、不掉下去`, () => {
  const res = [];
  for (let lv = 0; lv < LEVELS.length; lv++) {
    const r = runNewbie(lv, nb, 120); res.push(`${lv + 1}關 ${r.ok ? Math.round(r.sec) + '秒' : '沒過'} 卡${r.stuck} 等${Math.round(r.waitBot)}秒`);
    assert.ok(r.ok, LEVELS[lv].name + ' 要過關'); assert.ok(r.stuck <= 2, LEVELS[lv].name + ' 卡住 ' + r.stuck + ' 次'); assert.ok(r.waitBot <= 10, LEVELS[lv].name + ' 等電腦 ' + r.waitBot.toFixed(1) + ' 秒'); assert.equal(r.deaths, 0, LEVELS[lv].name + ' 掉下去');
  }
  console.log('   ', res.join('、'));
});
/* 12/27 協調者：「猶豫的新手」（每 1～5 秒換狀態：七成照新手走，其他發呆、往左走、亂跳），配 1、2、3 隻，每關 6 個固定種子都要過 */
for (const nb of [1, 2, 3]) check(`12/27 猶豫的新手＋${nb} 隻電腦：每一關 × 6 個種子都過（240 秒內）`, () => {
  const res = [];
  for (let lv = 0; lv < LEVELS.length; lv++) {
    const ts = [];
    for (let k = 1; k <= 6; k++) { const r = runNewbie(lv, nb, 240, null, k * 7919); assert.ok(r.ok, `${LEVELS[lv].name} 種子 ${k} 要過關`); ts.push(Math.round(r.sec)); }
    res.push(`${lv + 1}關 ${Math.min(...ts)}～${Math.max(...ts)}秒`);
  }
  console.log('   ', res.join('、'));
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
check('12/26 跟不上會喊：你站上它跳不上去的高處，它喊你拉它；你走開它喊等等我', () => {
  const { G, H, h, b } = setup(0, (G, h, b) => { h.x = 17.2; h.y = 8.2; b.x = 10; G.camX = 16; });
  tick(G, H, 240); assert.equal(G.hints.b1, '按「動作」拉我上來！', '你站在邊邊：要叫你按動作拉它：' + G.hints.b1);
  G.setInput('h1', BTN.A); H.step(DT); G.step(DT); G.setInput('h1', 0); tick(G, H, 40);
  assert.ok(b.y + b.h < 9.1, '你按動作就把它拉上來：' + b.y.toFixed(2));
  const s2 = setup(0, (G, h, b) => { h.x = 19.6; h.y = 8.2; b.x = 10; G.camX = 16; });
  tick(s2.G, s2.H, 240); assert.equal(s2.G.hints.b1, '到邊邊按「動作」拉我上來', '你離邊邊太遠：要叫你走過來：' + s2.G.hints.b1);
});
check('12/26 跟得上就不喊：你在平地上走走停停（13 走到 19 格），它一路跟著不出聲', () => {
  const { G, H, h, b } = setup(3, (G, h, b) => { h.x = 13; b.x = 12; G.camX = 16; });   // 第四關第一扇門後面那段平地（13～19 格），沒有機關
  let said = 0, maxGap = 0; for (let t = 0; t < 900; t++) { G.setInput('h1', t % 120 < 40 && h.x < 18.5 ? BTN.R : 0); H.step(DT); G.step(DT); if (G.hints.b1 && /等等|拉我|跟我來/.test(G.hints.b1)) said++; if (t % 120 === 119) maxGap = Math.max(maxGap, Math.abs(cx(b) - cx(h))); }
  assert.ok(h.x > 18 && G.deaths === 0, '你要真的走到 19 格：' + h.x.toFixed(2) + ' 摔' + G.deaths);
  assert.equal(said, 0, '跟得上的時候不要喊'); assert.ok(maxGap < 2.4, '每次你停下來它都在你旁邊：最遠 ' + maxGap.toFixed(2));
});
/* 12/26 協調者驗收：「站這裡」當墊腳，你爬上去走開，它一句話也不說。每一關都跑一次「先站這裡、再走開」 */
const STAY = [   // 每關：它站的位置、你走開去的位置（x, 腳下那一格的 y）
  [0, 16.2, [21.6, 9]], [1, 4.2, [10.6, 12]], [2, 6.2, [24.6, 4]], [3, 5.2, [16.6, 12]], [4, 3.2, [12.6, 12]], [5, 5.2, [8.6, 12]],
];
for (const [lv, sx, [hx, hr]] of STAY) check(`12/26 ${LEVELS[lv].name}：「站這裡」之後你走開，它會叫你（沒在幫忙才叫你按「跟我來」）`, () => {
  const { G, H, h, b } = setup(lv, (G, h, b) => { h.x = sx; b.x = sx - 2; G.camX = sx + 4; });
  tick(G, H, 90); H.command('stay', 'h1'); tick(G, H, 120);
  h.x = hx - 0.4; h.y = hr - 0.8; h.vy = 0; let hint = '';
  for (let t = 0; t < 300 && !/跟我來|拉我上來|壓板|秤盤/.test(hint); t++) { G.setInput('h1', 0); H.step(DT); G.step(DT); hint = G.hints.b1 || ''; }
  assert.match(hint, /跟我來|拉我上來|壓板|秤盤/, '5 秒內要叫你：「' + hint + '」');
  const before = cx(b); H.command('follow', 'h1'); let ok = false;
  for (let t = 0; t < 480 && !ok; t++) { G.setInput('h1', 0); H.step(DT); G.step(DT); ok = (Math.abs(cx(b) - cx(h)) < 2.4 && Math.abs(b.y - h.y) < 2.6) || /拉我上來|過不去|秤盤|壓板|墊腳|踩我/.test(G.hints.b1 || ''); }   // 12/27 起它會先去幫忙（站秤盤、踩壓板、當墊腳），也算
  assert.ok(ok, '按「跟我來」它要跟上來，或告訴你為什麼跟不上：它在 ' + cx(b).toFixed(1) + '（原本 ' + before.toFixed(1) + '），你在 ' + cx(h).toFixed(1));
});
check('12/26 「站這裡」踩著壓板：你走過門、走遠了，它說它在幫你開門，一直站著不走', () => {
  const { G, H, h, b } = setup(3, (G, h, b) => { h.x = 8.1; b.x = 6; G.camX = 10; });
  tick(G, H, 60); H.command('stay', 'h1'); tick(G, H, 240);
  h.x = 16.6; h.y = 11.2; let hint = '', px = null;   // 你一走開，它就站上你剛剛站的那格（壓板）
  for (let t = 0; t < 720; t++) { G.setInput('h1', 0); H.step(DT); G.step(DT); if (G.hints.b1) hint = G.hints.b1; if (t === 90) { assert.ok(G.L.plates.some((z) => z.on), '它要站在壓板上'); px = cx(b); } }
  assert.match(hint, /壓板/, '要說它在踩壓板：「' + hint + '」'); assert.ok(Math.abs(cx(b) - px) < 0.2, '不能自己走掉：' + cx(b).toFixed(2));
});
check('12/26 「站這裡」當墊腳，你爬上去拉它一把：它就改成跟著你，不會走回原本站的地方', () => {
  const { G, H, h, b } = setup(0, (G, h, b) => { h.x = 16.2; b.x = 10; G.camX = 16; });
  tick(G, H, 120); H.command('stay', 'h1'); tick(G, H, 120);
  h.x = 17.2; h.y = 8.2; h.vy = 0; tick(G, H, 150);
  assert.equal(G.hints.b1, '按「動作」拉我上來！', '要叫你拉它：' + G.hints.b1);
  G.setInput('h1', BTN.A); H.step(DT); G.step(DT); tick(G, H, 30); h.x = 20; tick(G, H, 240);
  assert.equal(H.modeOf('b1'), 'follow'); assert.ok(b.y + b.h < 9.1 && cx(b) > 18, '它要在上面跟著你：' + cx(b).toFixed(1) + ',' + (b.y + b.h).toFixed(1));
});
check('12/26 「接燈」：地上的燈它走不過去，它會說', () => {
  const { G, H, h, b } = setup(0, (G, h, b) => { h.x = 12; b.x = 14; G.lamp.x = 20; G.lamp.y = 8.3; G.lamp.taken = true; G.camX = 16; });
  tick(G, H, 30); H.command('catch', 'h1'); let hint = '';
  for (let t = 0; t < 360 && !hint.includes('燈'); t++) { G.setInput('h1', 0); G.lamp.groundT = 0; H.step(DT); G.step(DT); hint = G.hints.b1 && !/接燈/.test(G.hints.b1) ? G.hints.b1 : hint; }
  assert.match(hint, /燈我走不過去/, '要說燈拿不到：「' + hint + '」');
});
console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
}
