/* 同心島試玩版・12/27「不按任何指揮鍵的新手」模擬（協調者驗收要的）
   新手只會：往右走、遇到水溝和矮台階就跳、看到燈就撿、拿著燈碰門；看電腦夥伴頭上的話照做：
   「燈給我」就按動作把燈給它、「拉我上來」就走過去按動作、「踩我的頭」就照樣往前跳、畫面上「踩這裡／站這裡」就走過去站著。
   上面有燈要傳給你的時候會站著等。不按「跟我來／站這裡／接燈」。
   用法：node tests/newbie.mjs [關卡編號] [電腦隻數]，印出每關過了沒、幾秒、卡住幾次、等電腦幾秒。 */
import { createGame, LEVELS, BTN, PHYS } from '../coop.js';
import { createHelpers } from '../bot.js';
import { smart, walk, cx } from './strat.mjs';

const DT = 1 / 60, feet = (p) => p.y + p.h;
function mini(G, id) {
  const mem = new Map(), out = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, jt: 0, aT: 0 }); return mem.get(p.id); };
  return { out, M, press: (p, b) => out.set(p.id, (out.get(p.id) || 0) | b), tapA(p) { const m = M(p); if (m.aT <= 0) { this.press(p, BTN.A); m.aT = 0.35; } },
    begin() { out.clear(); for (const p of G.players) if (p.id === id) M(p).aT -= DT; }, end() { for (const p of G.players) if (p.id === id) { G.setInput(p.id, out.get(p.id) || 0); M(p).lastX = p.x; } } };
}
function newbie(G, B, h, st) {
  const bs = G.players.filter((p) => p.bot), b = [...bs].sort((a, c) => Math.hypot(cx(a) - cx(h), a.y - h.y) - Math.hypot(cx(c) - cx(h), c.y - h.y))[0];
  const said = bs.map((q) => G.hints[q.id] || '').join(' '), near = (q) => Math.hypot(q.x - h.x, q.y - h.y) < PHYS.reach - 0.1;
  const l = G.lamp;
  if (l.holder == null && !l.gone && Math.abs(feet(h) - (l.y + l.h)) < 1.2) { st.act = 'lamp'; const d = l.x + l.w / 2 - cx(h); if (Math.abs(d) < 0.5 && h.ground) B.tapA(h); else smart(G, B, h, d > 0 ? 1 : -1); return; }
  if (/燈給我/.test(said) && h.lamp) { st.act = 'give'; const q = bs.find((p) => near(p)); if (q && h.ground) { B.tapA(h); st.gave = 1; } return; }
  if (h.lamp) st.gave = 0;
  if (/回來拿燈/.test(said) && !h.lamp) { const q = bs.find((p) => p.lamp); if (q && !near(q)) { st.act = 'getlamp'; smart(G, B, h, cx(q) > cx(h) ? 1 : -1); return; } if (q) { st.act = 'waitlamp'; return; } }
  if (/走到邊邊，我把燈/.test(said) && h.ground) { st.act = 'toedge'; const q = bs.find((p) => /走到邊邊/.test(G.hints[p.id] || '')); walk(G, B, h, cx(q) + (cx(h) > cx(q) ? 0.9 : -0.9), 0.3); return; }
  if (/拉我上來/.test(said)) { const pt = G.pullTargetOf(h); const q = bs.filter((p) => /拉我上來/.test(G.hints[p.id] || '')).sort((a, c) => Math.abs(cx(a) - cx(h)) - Math.abs(cx(c) - cx(h)))[0]; if (pt && pt.q.bot) { st.act = 'pull'; B.tapA(h); return; } if (q) { st.act = 'toedge'; const tx = cx(q) + (cx(h) > cx(q) ? 0.9 : -0.9), d = tx > cx(h) ? 1 : -1; if (Math.abs(cx(h) - tx) > 0.3) { const c = Math.floor(cx(h) + d * 0.7), fr = Math.round(feet(h)); if (h.ground && h.ground.kind === 'tile' && !G.solidAt(c, fr) && feet(q) > feet(h) + 0.5) return; smart(G, B, h, d); } return; } }   // 走到邊邊就停（不要走下去）   // 走回去（被夥伴擋到就跳過它）
  if (G.botAsk) { st.target = G.botAsk.x; st.ty = G.botAsk.y + 1; st.tT = 3; }   // 它指了一個地方：走過去（指示一下下不見了也照樣走到）
  if (st.target != null && st.tT > 0) {
    st.tT -= DT; st.act = 'ask';
    if (Math.abs(cx(h) - st.target) > 0.25 || !h.ground) { if (!h.ground && Math.abs(cx(h) - st.target) <= 0.25) { B.out.set(h.id, 0); return; } smart(G, B, h, st.target > cx(h) ? 1 : -1); if (Math.abs(st.target - cx(h)) < 0.6 && Math.abs(feet(h) - st.ty) < 0.4) B.out.set(h.id, (B.out.get(h.id) || 0) & ~BTN.J); return; }
    st.hold = 4; st.target = null;
  }
  if (st.gave && !h.lamp && h.ground && h.ground.kind !== 'player' && bs.some((q) => q.lamp && feet(h) < feet(q) - 0.6)) { st.act = 'waitlamp'; return; }   // 燈剛給它、自己爬上來了：站著等它傳上來
  if (st.hold > 0 && (/站著別走|站穩|別動|我站這邊/.test(said) || G.botAsk)) { st.hold -= DT; st.act = 'ask'; return; }   // 走到它指的地方了：站著等
  if (bs.some((q) => q.lamp && feet(h) < feet(q) - 0.6) && !h.lamp && h.ground && h.ground.kind !== 'player') { st.act = 'waitlamp'; return; }   // 燈要傳上來：站著等
  if (st.gave && !h.lamp && h.ground && h.ground.kind !== 'player' && bs.some((q) => q.lamp)) {   // 燈剛給它：不要先往下跳走（它拿著燈跳不過來）
    const c = Math.floor(h.x + h.w + 0.3), fr = Math.round(feet(h)); if (!G.solidAt(c, fr)) { st.act = 'waitlamp'; return; }
  }
  if (/讓我站到牆邊/.test(said) && !st.back) st.back = 1;
  if (st.back) { const q = bs.find((p) => /讓我站到牆邊|踩我的頭/.test(G.hints[p.id] || '')) || b; if (cx(h) > cx(q) - 0.7 || !h.ground) { st.act = 'back'; smart(G, B, h, -1); return; } st.back = 0; }   // 它要站到牆邊：退到它後面（擋到就跳過它）
  if (/踩著，你先過門|門開了|繩梯放下來了|踩我的頭|跳！/.test(said)) { st.act = 'go'; smart(G, B, h); return; }
  // 推石頭：貼著石頭就一直推，不跳
  const rock = G.L.boulders.find((q) => Math.abs(feet(q) - feet(h)) < 0.3 && Math.abs(q.x - (h.x + h.w)) < 0.1 && !q.inPit);
  if (rock) { if (st.rock !== rock) { st.rock = rock; st.rx = rock.x; st.rt = 0; } st.rt += DT; if (st.rt > 1.2) { if (Math.abs(rock.x - st.rx) < 0.05) st.rockStuck = rock; st.rx = rock.x; st.rt = 0; } }
  if (rock && h.ground && st.rockStuck !== rock) { st.act = 'push'; B.press(h, BTN.R); return; }   // 推不動了（頂到牆）就當台階跳上去
  st.act = 'walk'; smart(G, B, h);
}
const B0 = (G) => { const b = G.players[1]; return 'bg' + (b.ground ? b.ground.kind[0] : '-'); };
/* 12/27 協調者：「猶豫的新手」：每 1～5 秒換一次狀態，約七成照上面的新手走，其他是發呆、往左走、亂跳（各 0.4～2 秒）。固定種子 */
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function hesitant(G, B, h, st, R) {
  if ((st.hT = (st.hT || 0) - DT) <= 0) {
    if (st.mood && st.mood !== 'ok') { st.mood = 'ok'; st.hT = 1 + R() * 4; }
    else { const u = R(); st.mood = u < 0.7 ? 'ok' : u < 0.8 ? 'idle' : u < 0.9 ? 'left' : 'jump'; st.hT = st.mood === 'ok' ? 1 + R() * 4 : 0.4 + R() * 1.6; }
  }
  if (st.mood === 'idle') { st.act = 'idle'; return; }
  if (st.mood === 'left') { st.act = 'left'; B.press(h, BTN.L); return; }
  if (st.mood === 'jump') { st.act = 'jumpy'; B.press(h, (R() < 0.5 ? BTN.J : 0) | (R() < 0.5 ? BTN.R : BTN.L)); return; }
  newbie(G, B, h, st);
}
export function runNewbie(level, nb = 1, maxSec = 240, trace, seed = 0) {
  const R = seed ? rng(seed) : null;
  const G = createGame({ viewW: 24.9 }), botsFirst = !!process.env.BOTSFIRST;   // 主畫面上電腦夥伴先加入、你最後（BOTSFIRST=1 照這個順序跑）
  if (!botsFirst) G.addPlayer('h1', '#fff');
  for (let i = 0; i < nb; i++) { const p = G.addPlayer('b' + (i + 1), '#fff'); p.bot = true; }
  if (botsFirst) G.addPlayer('h1', '#fff');
  G.startLevel(level); G.hints = {}; const H = createHelpers(G), B = mini(G, 'h1'), st = {};
  let maxX = 0, lastProg = 0, stuck = 0, waitBot = 0;
  for (let t = 0; t < maxSec / DT; t++) {
    const h = G.players.find((p) => p.id === 'h1');
    B.begin(); if (R) hesitant(G, B, h, st, R); else newbie(G, B, h, st); B.end(); H.step(DT); G.step(DT);
    if (['waitlamp', 'ask', 'give'].includes(st.act) || (st.act === 'walk' && Math.abs(h.x - B.M(h).lastX) < 0.002 && h.ground)) waitBot += DT;
    if (cx(h) > maxX + 0.5) { maxX = cx(h); lastProg = t; } else if ((t - lastProg) * DT > 6) { stuck++; lastProg = t; }
    if (trace && (t === 0 || t % (process.env.EVERY ? +process.env.EVERY : 30) === 0)) trace(G, t, st);
    if (G.phase !== 'play') return { ok: true, sec: t * DT, stuck, waitBot, deaths: G.deaths };
  }
  return { ok: false, sec: maxSec, stuck, waitBot, deaths: G.deaths, G };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const lvs = process.argv[2] != null && process.argv[2] !== 'all' ? [+process.argv[2]] : LEVELS.map((_, i) => i), nb = +(process.argv[3] || 1);
  if (process.env.SEEDS) { const ns = +process.env.SEEDS; for (const lv of lvs) { const rs = []; for (let k = 1; k <= ns; k++) { const r = runNewbie(lv, nb, 240, null, k * 7919); rs.push(r.ok ? Math.round(r.sec) : 'X'); } console.log(`${LEVELS[lv].name} 猶豫的新手：${rs.join(' ')}`); } process.exit(0); }
  for (const lv of lvs) {
    const r = runNewbie(lv, nb, 240, process.env.TRACE ? (G, t, st) => { const h = G.players[0], b = G.players[1]; if (t * DT >= +(process.env.T0 || 0) && t * DT <= +(process.env.T1 || 1e9)) console.log((t * DT).toFixed(2), st.act, h.ground ? h.ground.kind[0] : '-', B0(G), G.players.slice(2).map((q) => (q.x + q.w / 2).toFixed(1) + '/' + (q.y + q.h).toFixed(1) + (q.lamp ? 'L' : '') + JSON.stringify(G.hints[q.id] || '')).join(' '), 'h', cx(h).toFixed(1), feet(h).toFixed(1), h.lamp ? 'L' : '', 'b', cx(b).toFixed(1), feet(b).toFixed(1), b.lamp ? 'L' : '', JSON.stringify(G.hints[b.id] || ''), G.botAsk ? 'ask' + G.botAsk.x : ''); } : null, process.env.SEED ? +process.env.SEED * 7919 : undefined);
    console.log(`${LEVELS[lv].name}：${r.ok ? '過關' : '沒過'} ${r.sec.toFixed(0)} 秒、卡住 ${r.stuck} 次、等電腦 ${r.waitBot.toFixed(0)} 秒、掉下去 ${r.deaths} 次`);
  }
}
