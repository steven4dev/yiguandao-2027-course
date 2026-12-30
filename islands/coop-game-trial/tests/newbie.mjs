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
export function newbie(G, B, h, st) {
  const bs = G.players.filter((p) => p.bot), b = [...bs].sort((a, c) => Math.hypot(cx(a) - cx(h), a.y - h.y) - Math.hypot(cx(c) - cx(h), c.y - h.y))[0];
  const said = bs.map((q) => G.hints[q.id] || '').join(' '), near = (q) => Math.hypot(q.x - h.x, q.y - h.y) < PHYS.reach - 0.1;
  const l = G.lamp;
  if (l.holder == null && !l.gone && Math.abs(feet(h) - (l.y + l.h)) < 1.2) { st.act = 'lamp'; const d = l.x + l.w / 2 - cx(h); if (Math.abs(d) < 0.5 && h.ground) B.tapA(h); else smart(G, B, h, d > 0 ? 1 : -1); return; }
  // 12/31 新關卡：新手看畫面上的提示照做（跳的時候按住跳鍵）
  if (st.jt > 0) { st.jt -= DT; B.press(h, BTN.J); return; }
  const L = G.L;
  if (L.def.ownLamps && !h.lit) {   // 自己的燈熄了（或還沒點）：走向最近的火（火盆、點亮的夥伴、點亮的路燈）
    const ls = [...bs.filter((q) => q.lit).map((q) => cx(q)), ...L.fires.map((f) => f.x + 0.5), ...L.checks.filter((c) => c.lit).map((c) => c.x + 0.5)].sort((a, c) => Math.abs(a - cx(h)) - Math.abs(c - cx(h)));
    if (ls.length) { st.act = 'relight'; if (Math.abs(ls[0] - cx(h)) > 0.6) smart(G, B, h, ls[0] > cx(h) ? 1 : -1); return; }
  }
  if (L.def.ownLamps && h.lit && (/回來幫我點/.test(said) || (!G.doorOpen && cx(h) > L.doorX - 12)) && bs.some((q) => !q.lit)) {   // 夥伴的燈熄了（或門開不了）：回頭去幫他點
    const q = bs.filter((p) => !p.lit).sort((a, c) => Math.abs(cx(a) - cx(h)) - Math.abs(cx(c) - cx(h)))[0]; st.act = 'help'; if (Math.abs(cx(q) - cx(h)) > 0.6) smart(G, B, h, cx(q) > cx(h) ? 1 : -1); return;
  }
  if (L.boat && L.def.hazards && h.wasAboard && L.boat.x < L.boat.x1 && (L.boat.moving || L.boat.pauseT > 0)) { st.act = 'boat'; const c = G.boatCue; if ((/一起跳！/.test(said) || (c && c.k === 'log' && c.t < 0.25 && c.t > 0.02)) && h.ground) { st.jt = 0.32; B.press(h, BTN.J); } return; }   // 船開著：站好，畫面喊「跳」才跳
  const onLift = (f) => cx(h) >= f.x && cx(h) <= f.x + f.w && feet(h) <= f.y + 0.1 && feet(h) >= f.y - 3.8 && !(h.ground && h.ground.kind === 'tile' && Math.abs(feet(h) - f.y) > 0.15);
  const lf = L.lifts.find(onLift);
  const blockedL = h.ground && Math.abs(h.x - B.M(h).lastX) < 0.002; if (lf && !lf.top) st.onLT = (st.onLT || 0) + DT; else st.onLT = 0;
  if (lf && !lf.top && lf.y < lf.y0 - 0.2 && h.ground) {   // 吊台升到一半，旁邊的高台已經一步跳得上去：直接走上去（真人看得到）
    const c = lf.x + lf.w; let r = 1; while (r < L.H && !G.solidAt(c, r)) r++;
    if (r < L.H && r >= feet(h) - 1.2 && r <= feet(h) + 0.3 && !G.solidAt(c, r - 1)) { st.act = 'offlift'; smart(G, B, h, 1); return; }
  }
  if (lf && !lf.top && (blockedL || st.onLT > 1.5 || lf.y < lf.y0 - 0.2 || /一起跳|站到裡面/.test(said) || G.botAsk)) {   // 站在吊台上（走到底了）：聽口令一起跳；只有自己在上面就自己跳
    st.act = 'lift';
    if (G.botAsk && L.lifts.some((f) => G.botAsk.x >= f.x && G.botAsk.x <= f.x + f.w) && Math.abs(G.botAsk.x - cx(h)) > 0.3 && h.ground) { walk(G, B, h, G.botAsk.x, 0.25); return; }   // 它指吊台上的位置：走過去站
    if (/一起跳！/.test(said) && h.ground) { st.jt = 0.32; B.press(h, BTN.J); return; }
    const others = G.players.some((q) => q !== h && cx(q) >= lf.x && cx(q) <= lf.x + lf.w && Math.abs(feet(q) - lf.y) < 3.8);
    const coming = bs.some((q) => Math.abs(cx(q) - (lf.x + lf.w / 2)) < 5 && feet(q) > lf.y0 - 0.5 && !(cx(q) >= lf.x && cx(q) <= lf.x + lf.w)) && /站上吊台/.test(said);   // 夥伴正要上來：等它
    if (h.ground) { st.lw = (st.lw || 0) + DT; if (st.lw > (others ? 2.6 : coming ? 3 : 0.5)) { st.lw = 0; st.jt = 0.32; B.press(h, BTN.J); } }
    return;
  }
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
  // 12/31 風口：風要來了，拿燈的人有石頭或夥伴擋著就停下來
  if (L.def.wind && G.gust && (G.gust.warn || G.gust.on) && cx(h) >= L.def.wind.x0 - 2 && cx(h) <= L.def.wind.x1 && (L.def.ownLamps ? h.lit : h.lamp)) {
    const front = bs.some((q) => cx(q) > cx(h) && cx(q) - cx(h) < 1.4 && Math.abs(feet(q) - feet(h)) < 0.5);
    if (G.isSheltered(h) || (front && /躲在我後面|我擋著|別動/.test(said))) { st.act = 'shelter'; return; }
    // 沒人擋：跑到最近的石頭後面（看得到石頭的真人會這樣做）
    const fr = Math.round(feet(h)) - 1; let best = null;
    for (const r of [fr, fr + 1]) for (let c = Math.floor(cx(h)) - 6; c <= Math.floor(cx(h)) + 7; c++) if (G.solidAt(c, r) && !G.solidAt(c, r - 1) && !G.solidAt(c - 1, r) && G.solidAt(c - 1, r + 1)) { const x = c - 0.45, a0 = Math.min(x, cx(h)), a1 = Math.max(x, cx(h)); let gap = false; for (let k = Math.floor(a0); k <= Math.floor(a1); k++) { let s = false; for (let rr = Math.round(feet(h)); rr < L.H; rr++) if (G.solidAt(k, rr)) s = true; if (!s) gap = true; } if (gap) continue; if (best == null || Math.abs(x - cx(h)) < Math.abs(best - cx(h))) best = x; }   // 1/1：隔著水溝的石頭不算（不會為了躲風走下水）   // 站在石頭上也算沒擋：下來躲在石頭左邊
    if (best != null) { st.act = 'torock'; if (Math.abs(best - cx(h)) > 0.12) { walk(G, B, h, best, 0.1); if (h.ground && Math.abs(h.x - B.M(h).lastX) < 0.002 && Math.abs(best - cx(h)) > 0.5) B.press(h, BTN.J); } return; }   // 1/1：被石頭擋住就跳過去
    st.act = 'shelter'; return;
  }
  // 1/1 風口加長：風快來了，前面是水溝就先別跳（看得到風線的真人會等風過）
  if (L.def.wind && G.gust && h.ground && cx(h) >= L.def.wind.x0 - 2 && cx(h) <= L.def.wind.x1 && (G.gust.warn || G.gust.on || G.gust.until < 0.9)) {
    const fr = Math.round(feet(h)); let pit = false; for (let c = Math.floor(cx(h)); c <= Math.floor(cx(h)) + 2; c++) if (!G.solidAt(c, fr) && !G.solidAt(c, fr + 1)) pit = true;
    if (pit) { st.act = 'windwait'; return; }
  }
  { const fr = Math.round(feet(h)), deep = (c) => { for (let r = fr; r < L.H; r++) if (G.solidAt(c, r)) return false; return true; }, c1 = Math.floor(h.x + h.w + 0.3);   // 1/1：前面是水溝、有人正跳在水溝上方：等他落地再跳（真人看得到）
    if (!L.boat && h.ground && deep(c1) && G.players.some((q) => q !== h && !q.ground && !q.pull && cx(q) > cx(h) - 0.3 && cx(q) - cx(h) < 3.2 && feet(q) < fr + 1)) { st.act = 'pitwait'; return; } }
  if (L.def.dark && /燈走慢一點|前面太暗了/.test(said) && (h.lamp || h.lit) && h.ground) { st.act = 'darkwait'; const q = bs.find((p) => /燈走慢一點|前面太暗了/.test(G.hints[p.id] || '')); if (q && Math.abs(cx(q) - cx(h)) > 3) smart(G, B, h, cx(q) > cx(h) ? 1 : -1); return; }   // 夥伴說看不到路：拿燈的人等他（離太遠就走回去一點）
  // 12/31 暗夜：沒拿燈的人不走到燈照不到的地方
  if (L.def.dark && !L.def.ownLamps && !h.lamp && !l.gone && h.ground && cx(h) > l.x + l.w / 2 + 2.4) { st.act = 'dark'; return; }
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
    const windNow = G.L.def.wind && G.gust && (G.gust.warn || G.gust.on);   // 1/1：躲風站著是在等風過，不算在等電腦
    if (!windNow && (['waitlamp', 'give'].includes(st.act) || (['walk', 'ask'].includes(st.act) && Math.abs(h.x - B.M(h).lastX) < 0.002 && h.ground))) waitBot += DT;   // 12/31：照著「站這裡」走過去的時候不算在等電腦（站著不動才算）
    if (cx(h) > maxX + 0.5) { maxX = cx(h); lastProg = t; } else if ((t - lastProg) * DT > 6) { stuck++; lastProg = t; }
    if (trace && (t === 0 || t % (process.env.EVERY ? +process.env.EVERY : 30) === 0)) trace(G, t, st);
    if (G.phase !== 'play') return { ok: true, sec: t * DT, stuck, waitBot, deaths: G.deaths, fails: G.deaths + (G.lampOuts || 0) + (G.bells || 0) };   // 1/1：失誤＝掉下去＋燈熄＋鐘響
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
