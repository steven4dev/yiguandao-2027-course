/* 同心島・一個人玩（真人＋電腦夥伴）的模擬：真人照每關的玩法玩，電腦夥伴只聽指揮（bot.js）
   12/25 起電腦夥伴不會自己解題，所以這裡的「真人」要會指揮：給燈、叫它站好當墊腳或踩壓板、叫它跟上來。 */
import { createGame, LEVELS, BTN, PHYS } from '../coop.js';
import { createHelpers } from '../bot.js';
import { smart, go, walk, hop, cx } from './strat.mjs';

const DT = 1 / 60;
const feet = (p) => p.y + p.h;


function mini(G, ids) {   // 跟 levels.test 的 bot() 一樣的小工具，但只控制真人
  const mem = new Map(), out = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, jt: 0, aT: 0 }); return mem.get(p.id); };
  return {
    out, M, mem: null,
    press: (p, b) => out.set(p.id, (out.get(p.id) || 0) | b),
    tapA(p) { const m = M(p); if (m.aT <= 0) { this.press(p, BTN.A); m.aT = 0.3; } },
    begin() { out.clear(); for (const p of G.players) if (ids.includes(p.id)) M(p).aT -= DT; },
    end() { for (const p of G.players) if (ids.includes(p.id)) { G.setInput(p.id, out.get(p.id) || 0); const m = M(p); m.lastX = p.x; } },
  };
}

/* 每關的指揮法：s 是這關的進度（存在 st 裡），回傳要不要換下一步 */
const SOLO = {
  ladder(G, B, H, h, b, st, bs) {
    const S = st.s || 0;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    if (S === 1) { if (cx(h) < 7.3) { walk(G, B, h, 7.4, 0.1); return; } if (cx(h) < 10.4 || !h.ground) { smart(G, B, h); return; } if (bs.some((q) => cx(q) < 9.3)) { walk(G, B, h, 12.5, 0.3); return; } st.s = 2; return; }
    if (S === 2) {   // 把燈給它，叫它站在牆邊
      if (h.lamp) { if (Math.hypot(b.x - h.x, b.y - h.y) < PHYS.reach - 0.1) B.tapA(h); return; }
      if (!st.cmd2) { if (walk(G, B, h, 16.6, 0.1)) { H.command('stay', h.id); st.cmd2 = 1; } return; }
      go(G, B, h, 14.4, 0.2); if (bs.some((q) => Math.abs(cx(q) - 16.6) < 0.2 && q.ground)) st.s = 3; return;   // 往回走（被它擋住就跳過它），讓它走到牆邊
    }
    if (S === 3) { if (!h.lamp && b && b.lamp && feet(b) <= 9.3 && !st.c3) { H.command('catch', h.id); st.c3 = 1; } if (feet(h) > 9.3 || !h.ground) { if (cx(h) < 15.4 && h.ground && feet(h) > 11.5) { walk(G, B, h, 15.5, 0.1); return; } smart(G, B, h); return; } if (!h.lamp) { walk(G, B, h, 17.5, 0.15); return; } H.command('follow', h.id); st.s = 4; return; }
    if (S === 4) { walk(G, B, h, 17.45, 0.1); if (bs.some((q) => feet(q) > 9.3)) { const pt = G.pullTargetOf(h); if (pt && pt.q.bot) B.tapA(h); return; } st.s = 5; return; }
    if (S === 5) { if (!st.cmd5) { if (walk(G, B, h, 21.5, 0.1)) { H.command('stay', h.id); st.cmd5 = 1; } return; } if (!G.ladderOn) { go(G, B, h, 23.4, 0.3); return; } if (feet(h) > 6.3 || !h.ground) { smart(G, B, h); return; } st.s = 6; return; }
    if (S === 6) { if (!st.cmd6) { if (walk(G, B, h, 28.45, 0.1)) { H.command('follow', h.id); st.cmd6 = 1; } return; } walk(G, B, h, 28.45, 0.1); if (bs.some((q) => feet(q) > 6.3)) { const pt = G.pullTargetOf(h); if (pt && pt.q.bot) B.tapA(h); return; } st.s = 7; return; }
    smart(G, B, h);
  },
  boulder(G, B, H, h, b, st, bs) {
    const S = st.s || 0, [b1, b2] = G.L.boulders;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    if (S === 1) { if (!b1.inPit) { if (cx(h) > b1.x) { walk(G, B, h, b1.x - 2, 0.3); return; } B.press(h, BTN.R); return; } st.s = 2; return; }
    if (S === 2) { if (cx(h) < 16.6 || !h.ground) { smart(G, B, h); return; } if (bs.some((q) => cx(q) < 16.4)) { walk(G, B, h, 19, 0.3); return; } st.s = 3; return; }
    if (S === 3) { if (!G.pg.X) { walk(G, B, h, 18.5, 0.12); return; } st.s = 4; return; }
    if (S === 4) { if (b2.x < 27.9) { if (cx(h) > b2.x + 1) { st.s = 3; return; } B.press(h, BTN.R); if (!G.pg.X && b2.x < 22.5) st.s = 3; return; } st.s = 5; return; }
    if (S === 5) {   // 燈給它 → 自己跳上石頭 → 燈又回到手上就再給它 → 跳上高牆 → 它把燈傳上來
      const nearB = (q) => Math.hypot(q.x - h.x, q.y - h.y) < PHYS.reach - 0.1, onFloor = feet(h) > 11.5, onRock = !onFloor && feet(h) > 9.5;
      if (!h.ground) { smart(G, B, h); return; }
      if (onFloor) { if (h.lamp) { walk(G, B, h, 27.2, 0.2); if (nearB(b) && b.ground) B.tapA(h); return; } if (cx(h) > 27.6) { walk(G, B, h, 27.4, 0.1); return; } smart(G, B, h); return; }
      if (onRock) {
        if (h.lamp) { const q = bs.find((p) => feet(p) <= 10.1 && feet(p) > 9.5 && p.ground && nearB(p)); walk(G, B, h, 29.2, 0.2); if (q) B.tapA(h); return; }
        if (b.lamp && feet(b) > 11.5) { walk(G, B, h, 28.6, 0.15); const pt = G.pullTargetOf(h); if (pt && pt.q === b) B.tapA(h); return; }
        if (b.lamp) { smart(G, B, h); return; }
        return;
      }
      if (!h.lamp) { walk(G, B, h, 30.6, 0.2); return; }
      st.s = 6; return;
    }
    smart(G, B, h);
  },
  relay(G, B, H, h, b, st, bs) {
    const S = st.s || 0, near = Math.hypot(b.x - h.x, b.y - h.y) < PHYS.reach - 0.1;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    if (S === 1) {   // 一階一階：被台階擋住就把燈給它，自己先上去，它再把燈傳上來
      if (cx(h) > 33.4 && feet(h) > 11.5) { st.s = 2; return; }
      const c = Math.floor(h.x + h.w + 0.3), fr = Math.round(feet(h)), wall2 = G.solidAt(c, fr - 1) && G.solidAt(c, fr - 2);
      if (h.lamp && h.ground && wall2) { walk(G, B, h, c - 0.45, 0.1); if (near && b.ground && Math.abs(feet(b) - feet(h)) < 0.3) B.tapA(h); return; }   // 台階太高：把燈給在旁邊的它
      if (!h.lamp && b.lamp && feet(h) < feet(b) - 0.5 && h.ground && h.ground.kind !== 'player') { if (!near) walk(G, B, h, cx(b) + 0.9, 0.3); return; }   // 站上台階了：等它把燈傳上來
      if (!h.lamp && !b.lamp && G.lamp.holder == null) return;
      if (!h.lamp && h.ground && feet(b) > feet(h) + 1.5) return;   // 等它爬上來
      smart(G, B, h); return;
    }
    if (S === 2) { if (h.lamp) { walk(G, B, h, 34.4, 0.2); if (near) B.tapA(h); return; } if (!b.lamp) return; st.s = 3; return; }
    if (S === 3) {   // 自己跳到高石柱
      const m = B.M(h); if (!h.ground && m.hopTx != null) { hop(G, B, h, m.hopTx); return; }
      const onLo = cx(h) > 36.8 && cx(h) < 39.0 && feet(h) < 11.3, onHi = cx(h) > 38.7 && cx(h) < 39.9 && feet(h) < 9.3;
      if (onHi) { if (h.lamp) { st.s = 4; return; } return; }
      if (onLo) { hop(G, B, h, 39.45, 0.4); return; }
      if (cx(h) < 35.3) { walk(G, B, h, 35.5, 0.1); return; } hop(G, B, h, 37.5, 0.18); return;
    }
    if (S === 4) { const m = B.M(h); if (!h.ground && m.hopTx != null) { hop(G, B, h, m.hopTx); return; } if (cx(h) < 42.5) { hop(G, B, h, 43.2, 0.2); return; } if (bs.some((q) => cx(q) < 41.8)) { walk(G, B, h, 46, 0.3); return; } st.s = 5; return; }
    smart(G, B, h);
  },
  plates(G, B, H, h, b, st, bs) {
    const S = st.s || 0, near = Math.hypot(b.x - h.x, b.y - h.y) < PHYS.reach - 0.1;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    const gate = (gx, plateX, farX, nx) => {   // 叫它站近的壓板 → 自己過門站遠的壓板 → 叫它跟上來
      if (!st.g1) { if (walk(G, B, h, plateX, 0.12)) { H.command('stay', h.id); st.g1 = 1; } return false; }
      if (!st.g2) { if (cx(h) < gx + 0.5 && !G.pg[nx]) { go(G, B, h, plateX + 1.8, 0.3); return false; } if (go(G, B, h, farX, 0.12)) { H.command('follow', h.id); st.g2 = 1; } return false; }
      walk(G, B, h, farX, 0.12); if (bs.some((q) => cx(q) < gx + 1.05)) return false;
      st.g1 = st.g2 = 0; return true;
    };
    if (S === 1) { if (gate(12, 8.5, 16.5, 'X')) st.s = 2; return; }
    if (S === 2) { const m = B.M(h); if (!h.ground && m.hopTx != null) { hop(G, B, h, m.hopTx); return; } if (cx(h) < 19.3) { walk(G, B, h, 19.5, 0.1); return; } if (cx(h) < 21.8) { hop(G, B, h, 23.0, 0.25); return; } if (bs.some((q) => cx(q) < 22.3)) { walk(G, B, h, 27.5, 0.3); return; } st.s = 3; return; }
    if (S === 3) {   // 第二扇門：燈給它、叫它站在門邊、踩它的頭翻過門、踩門後的壓板、叫它跟上來、叫它把燈交回來
      if (h.lamp && !st.y1) { walk(G, B, h, 30.5, 0.3); if (near) B.tapA(h); return; }
      st.y1 = 1;
      if (!st.y2) { if (walk(G, B, h, 32.6, 0.1)) { H.command('stay', h.id); st.y2 = 1; } return; }
      if (cx(h) < 33.5) { if (Math.abs(cx(b) - 32.6) > 0.2 && !(h.ground && h.ground.kind === 'player')) { go(G, B, h, 30.8, 0.2); return; } if (cx(h) < 31.3 && h.ground && feet(h) > 11.5) { walk(G, B, h, 31.4, 0.1); return; } smart(G, B, h); return; }
      if (!st.y3) { if (walk(G, B, h, 37.5, 0.12)) { H.command('follow', h.id); st.y3 = 1; } return; }
      walk(G, B, h, 37.5, 0.12); if (bs.some((q) => cx(q) < 34.6)) return;
      if (!st.y4) { H.command('catch', h.id); st.y4 = 1; return; }
      if (!h.lamp) return;
      st.s = 4; return;
    }
    if (S === 4) { if (gate(46, 41.5, 49.5, 'Z')) st.s = 5; return; }
    smart(G, B, h);
  },
  balance(G, B, H, h, b, st, bs) {
    const S = st.s || 0;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    if (S === 1) { if (walk(G, B, h, 14.5, 0.12)) { H.command('stay', h.id); st.s = bs.length > 1 ? 11 : 2; } return; }
    if (S === 11) { if (go(G, B, h, 11.3, 0.12)) { H.command('stay', h.id); st.s = 2; } return; }   // 兩隻電腦：另一隻站中間（不站秤盤）
    if (S === 2) { go(G, B, h, 7.5, 0.12); if (G.gateOpen) { H.command('follow', h.id); st.s = 3; } return; }
    smart(G, B, h);
  },
  boat(G, B, H, h, b, st, bs) {
    const S = st.s || 0, bt = G.L.boat;
    if (S === 0) { if (lampFirst(G, B, h)) return; st.s = 1; return; }
    if (S === 1) { if (bt.x < bt.x1) { walk(G, B, h, bt.x + bt.w - 0.6, 0.15); return; } st.s = 2; return; }
    smart(G, B, h);
  },
};
function lampFirst(G, B, h) {
  const l = G.lamp; if (l.gone || l.holder != null) return false;
  if (go(G, B, h, l.x + l.w / 2, 0.4) && h.ground) B.tapA(h);
  return true;
}

const { newbie } = await import('./newbie.mjs'); const NEWB = (G, B, H, h, b, st) => { if (!G.hints) G.hints = {}; newbie(G, B, h, st); }, NEWK = new Set(['balance', 'dark', 'lift', 'boat', 'wind', 'bell', 'fire']);   // 12/31 改過、新做的關卡
export function runSolo(level, nb = 1, maxSec = 240, trace) {
  const G = createGame({ viewW: 24.9 });
  G.addPlayer('h1', '#fff');
  for (let i = 0; i < nb; i++) { const p = G.addPlayer('b' + (i + 1), '#fff'); p.bot = true; }
  G.startLevel(level); G.events.length = 0; if (globalThis.__coopHook) globalThis.__coopHook(G);
  const H = createHelpers(G), B = mini(G, ['h1']), st = {}, key = LEVELS[level].key;
  let seen = G.respawned || 0;
  for (let t = 0; t < maxSec / DT; t++) {
    const h = G.players.find((p) => p.id === 'h1'), bs = G.players.filter((p) => p.bot), b = bs.find((p) => p.lamp) || [...bs].sort((a, c) => Math.abs(cx(a) - cx(h)) - Math.abs(cx(c) - cx(h)))[0];   // b：拿著燈的電腦，不然就是最近的
    if ((G.respawned || 0) !== seen) { seen = G.respawned; for (const k of Object.keys(st)) delete st[k]; H.command('follow', 'h1'); }   // 全隊重來：從這一段重新開始
    B.begin(); (NEWK.has(key) ? NEWB : SOLO[key])(G, B, H, h, b, st, bs); B.end(); H.step(DT); G.step(DT);   // 12/31 第五～十一關：電腦夥伴自己合作，真人照畫面提示玩（tests/newbie.mjs）
    if (trace && t % 30 === 0) trace(G, t, st);
    if (G.phase !== 'play') return { ok: true, sec: t * DT, G };
  }
  return { ok: false, sec: maxSec, G, st };
}
