/* 同心島・第五～十一關的模擬玩法（12/31）
   一個真人（照畫面提示玩的新手，tests/newbie.mjs）＋其他人都是電腦夥伴（bot.js）。
   levels.test 的「1～6 人都過得去」用這個玩：等於驗收「1 個人帶 0～5 隻電腦」每關都過得去。 */
import { newbie } from './newbie.mjs';
import { createHelpers } from '../bot.js';
import { NEW } from './strat.mjs';
export function crew(G, B) {
  const m = B.crew || (B.crew = {});
  if (m.G !== G || m.level !== G.level || m.n !== G.players.length) {
    m.G = G; m.level = G.level; m.n = G.players.length; m.st = {};
    G.players.forEach((p, i) => { p.bot = i > 0; }); G.hints = {}; G.botAsk = null;   // 換了一組新的電腦夥伴：上一關留下的話先清掉
    G.startLevel(G.level); G.events.length = 0;   // 主畫面上電腦夥伴是加入時就標好的：出發點電腦排在後面、你在前面
    m.H = createHelpers(G);
  }
  if ((G.respawned || 0) !== m.seen) { m.seen = G.respawned || 0; }
  const h = G.players[0];
  newbie(G, B, h, m.st); G.setInput(h.id, B.out.get(h.id) || 0);   // 真人的按鍵先送出去，電腦夥伴才看得到你這一拍按了跳
  m.H.step(1 / 60);
  for (const p of G.players) if (p.bot) B.out.set(p.id, p.btn);
}
for (const k of ['balance', 'dark', 'lift', 'boat', 'wind', 'bell', 'fire']) NEW[k] = crew;
