/* 同心島・薪火相傳｜電腦燈靈（電腦補位）
   12/25 關卡檢討會：電腦夥伴不再自己解題，改成「聽指揮」。一個人玩時要自己動腦指揮它：
   - 跟我來：跟在你後面，你跳過水溝它也跳；你在高處它走到牆下等你拉；它拿著燈時，你比它高就把燈傳給你
   - 站這裡：走到你按下去那時站的地方，站著不動（當墊腳、踩壓板、站秤盤）
   - 接燈：你拿著燈，它走到你旁邊（能爬就爬到比你高的地方）等你傳；它拿著燈，就走過來把燈交給你
   另外它會自己做兩件小事：你在它下面跳著想上來，它會拉你一把；燈快熄了，它會把燈傳給你。
   用法：const H = createHelpers(G)；每拍 H.step(dt) 之後再 G.step(dt)。指揮：H.command('follow'|'stay'|'catch', 真人 id)。
   玩家物件 p.bot = true 的才由電腦控制。 */
import { BTN, PHYS } from './coop.js';

const cx = (p) => p.x + p.w / 2;
const feet = (p) => p.y + p.h;
export const CMDS = { follow: '跟我來', stay: '站這裡', catch: '接燈' };
const ACK = { follow: '好，跟著你', stay: '我站在這裡', catch: '我來接燈' };

export function createHelpers(G) {
  const mem = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, aT: 0, mode: 'follow', air: null, sayT: 0 }); return mem.get(p.id); };
  let out = new Map(), last = null;
  const leaderJ = new Map();
  const press = (p, b) => out.set(p.id, (out.get(p.id) || 0) | b);
  const tapA = (p, to) => { const m = M(p); p.passPref = to != null ? to : null; if (m.aT <= 0) { press(p, BTN.A); m.aT = 0.3; } };
  const bots = () => G.players.filter((p) => p.bot);
  const humans = () => G.players.filter((p) => !p.bot);
  const say = (p, t, sec = 2.5) => { const m = M(p); G.hints[p.id] = t; m.sayT = t ? sec : 0; };
  const solid = (c, r) => G.solidAt(c, r) || G.L.boulders.some((b) => c + 0.5 > b.x && c + 0.5 < b.x + b.w && r + 0.5 > b.y && r + 0.5 < b.y + b.h) || (G.L.boat && r === Math.floor(G.L.boat.y + 0.01) && c + 0.5 > G.L.boat.x && c + 0.5 < G.L.boat.x + G.L.boat.w);   // 石頭、同心船也踩得上去
  const jumpH = (p) => (p.lamp ? PHYS.lampJumpH : PHYS.jumpH);

  /* 地形：前面是不是水溝；牆有多高；跳過去要落在哪一格 */
  const rockAhead = (p, dir) => G.L.boulders.some((b) => Math.abs(feet(p) - (b.y + b.h)) < 0.3 && (dir > 0 ? Math.abs(b.x - (p.x + p.w)) < 0.08 : Math.abs(b.x + b.w - p.x) < 0.08));   // 貼著石頭推
  const safeAhead = (p, dir) => rockAhead(p, dir) || !pitAhead(p, dir);
  function pitAhead(p, dir, look = 0.15) {
    const c = Math.floor(dir > 0 ? p.x + p.w + look : p.x - look), r0 = Math.floor(feet(p) + 0.05);
    for (let r = r0; r < G.L.H; r++) if (solid(c, r)) return false;
    return true;
  }
  function wallAhead(p, dir) {   // 前面那一格的牆比腳高幾格（0 = 沒有牆）
    const c = Math.floor(dir > 0 ? p.x + p.w + 0.05 : p.x - 0.05), fr = Math.round(feet(p));
    let h = 0; while (h < 6 && solid(c, fr - 1 - h)) h++;
    return h;
  }
  function landing(p, dir) {   // 跳過水溝：往前 1～5 格內第一個站得上去的地方（比腳高不超過能跳的高度）
    const fr = Math.round(feet(p)), maxUp = Math.floor(jumpH(p) - 0.2);
    for (let k = 1; k <= 5; k++) {
      const c = Math.floor(cx(p) + dir * (k + 0.4));
      for (let r = fr - maxUp; r <= fr + 3; r++) if (r >= 1 && r < G.L.H && solid(c, r) && !solid(c, r - 1)) {
        let w = 1; while (w < 4 && solid(c + dir * w, r) && !solid(c + dir * w, r - 1)) w++;
        const txs = w === 1 ? [c + 0.5] : [0.4, 1.3, 2.2].filter((o) => o < w - 0.3).map((o) => c + 0.5 + dir * o);   // 寬的地方有好幾個落點可以選
        return { c, r, rise: fr - r, tx: txs[0], txs };
      }
    }
    return null;
  }
  /* 走到 tx：牆不高就跳上去，前面是水溝就（可以的話）跳過去；cross=false 時遇到水溝就停 */
  function nav(p, tx, { tol = 0.2, cross = true, climb = true, overPlayers = false } = {}) {
    const m = M(p);
    if (m.air) {   // 跳在空中：對準起跳時選的落點
      if (p.ground && m.airT > 0.05) m.air = null;
      else { m.airT += 1 / 60; if (m.air.j > 0) { press(p, BTN.J); m.air.j -= 1 / 60; } const d = m.air.tx - cx(p); if (d > 0.08) press(p, BTN.R); else if (d < -0.08) press(p, BTN.L); return false; }
    }
    const d = tx - cx(p); if (Math.abs(d) <= tol) { m.stuck = 0; return true; }
    if (!p.ground) { press(p, d > 0 ? BTN.R : BTN.L); return false; }
    const dir = d > 0 ? 1 : -1;
    if (pitAhead(p, dir)) {
      if (!cross) return false;
      const L = landing(p, dir); if (!L) return false;
      if (Math.abs(tx - cx(p)) < Math.abs(L.tx - cx(p)) - 0.6) return false;   // 目標在水溝這邊：不用跳
      const busy = (t) => G.players.some((q) => q !== p && ((Math.abs(cx(q) - t) < 0.9 && feet(q) > L.r - 3 && feet(q) < L.r + 0.5) || (q.bot && M(q).air && Math.abs(M(q).air.tx - t) < 0.9)));   // 落點有人（或有人正跳過去）
      const t = L.txs.find((x) => !busy(x)); if (t == null) return false;   // 落點都有人站著：等他走開
      m.air = { tx: t, j: L.rise > 0.5 ? 0.4 : 0.2 }; m.airT = 0; press(p, BTN.J | (dir > 0 ? BTN.R : BTN.L)); return false;
    }
    press(p, dir > 0 ? BTN.R : BTN.L);
    if (Math.abs(p.x - m.lastX) < 0.002) m.stuck += 1 / 60; else m.stuck = 0;
    if (m.stuck > 0.12 && climb) {
      const blocker = G.players.find((q) => q !== p && Math.abs(feet(q) - feet(p)) < 0.3 && (dir > 0 ? Math.abs(q.x - (p.x + p.w)) < 0.06 : Math.abs(q.x + q.w - p.x) < 0.06));
      if (blocker && !overPlayers) return false;   // 擋在前面的是人：推著走（一起推石頭），不跳到他頭上
      const h = wallAhead(p, dir);
      if (blocker || (h > 0 && h <= jumpH(p) - 0.15)) { m.air = { tx: cx(p) + dir * 1.1, j: 0.4 }; m.airT = 0; m.stuck = 0; press(p, BTN.J); }
    }
    return false;
  }

  function leaderOf(b) { const hs = humans(); if (!hs.length) return null; const id = M(b).lead || (last && last.from); return hs.find((h) => h.id === id) || [...hs].sort((a, c) => Math.abs(cx(a) - cx(b)) - Math.abs(cx(c) - cx(b)))[0]; }
  const within = (a, b2) => Math.hypot(a.x - b2.x, a.y - b2.y) <= PHYS.reach;

  function follow(b, h) {
    if (h.ground && h.ground.kind === 'player' && h.ground.ref === b) return;   // 你站在它頭上：不動
    { // 它擋在你要走的路上：前面能走就往前讓，不能走（水溝、牆）就跳過你，退到你後面
      const m = M(b), f = h.face || 1, ahead = (cx(b) - cx(h)) * f > 0, dx = Math.abs(cx(b) - cx(h));
      if (!m.air && ahead && dx < 1.25 && h.idle < 0.2 && h.ground && b.ground && Math.abs(feet(h) - feet(b)) < 0.3 && h.btn & (f > 0 ? BTN.R : BTN.L)) {
        if (pitAhead(b, f) || wallAhead(b, f) > 0 || G.players.some((q) => q !== b && q !== h && Math.abs(cx(q) - cx(b) - f * 0.9) < 0.5 && Math.abs(feet(q) - feet(b)) < 0.3)) { m.air = { tx: cx(h) - f * 1.3, j: 0.45 }; m.airT = 0; press(b, BTN.J); return; }
        press(b, f > 0 ? BTN.R : BTN.L); return;
      }
    }
    const side = cx(h) >= cx(b) ? 1 : -1, rank = bots().filter((q) => q !== b && M(q).mode === 'follow' && (cx(h) - cx(q)) * side > 0 && Math.abs(cx(h) - cx(q)) < Math.abs(cx(h) - cx(b))).length, tx = cx(h) - side * (1.0 + 0.95 * rank);   // 好幾隻跟著你：排成一列
    // 你在推石頭：它在你後面一起推（貼著你往同一邊推，才算一起出力）
    if (h.pushDir && h.pushing && h.pushing.kind === 'boulder' && side === h.pushDir && safeAhead(b, h.pushDir) && Math.abs(feet(h) - feet(b)) < 0.3 && Math.abs(cx(h) - cx(b)) < 3) { press(b, h.pushDir > 0 ? BTN.R : BTN.L); return; }
    if (h.pushDir && h.pushing && h.pushing.ref === b && safeAhead(b, h.pushDir)) { press(b, h.pushDir > 0 ? BTN.R : BTN.L); return; }   // 你推著它往前走：它也往那邊走（前面是石頭就一起推）
    const chain = G.players.find((q) => q !== b && q.pushDir && q.pushing && Math.abs(feet(q) - feet(b)) < 0.3 && Math.abs(cx(q) - cx(b)) < 1.2 && (cx(q) - cx(b)) * q.pushDir > 0);
    if (chain && side === chain.pushDir && safeAhead(b, chain.pushDir)) { press(b, chain.pushDir > 0 ? BTN.R : BTN.L); return; }
    const across = Math.abs(feet(h) - feet(b)) < 3.5 && (side > 0 ? cx(h) > cx(b) + 1.6 : cx(h) < cx(b) - 1.6);
    nav(b, tx, { tol: 0.25, cross: across });
    waitCall(b, h);
  }
  /* 12/26 它跟不上（你在它跳不上去的高處、中間有關著的門或太寬的水）：停在原地超過 1.2 秒，就喊一聲讓你知道，不要默默留在後面 */
  function waitCall(b, h, near) {
    const m = M(b), far = near || Math.abs(cx(h) - cx(b)) > 2.3 || feet(b) - feet(h) > 0.6;
    if (!far || !b.ground || m.air || b.pull) { m.waitT = 0; return; }
    if (Math.abs(b.x - m.lastX) < 0.004) m.waitT = (m.waitT || 0) + 1 / 60; else m.waitT = Math.max(0, (m.waitT || 0) - 2 / 60);
    m.callT = (m.callT || 0) - 1 / 60;
    if (m.waitT < 1.2 || m.callT > 0) return;
    const up = feet(b) - feet(h) > jumpH(b) - 0.15, pt = up && G.pullTargetOf(h);
    say(b, pt && pt.q === b ? '按「動作」拉我上來！' : up ? '到邊邊按「動作」拉我上來' : '等等我，我過不去', 3);
    m.callT = 7;
  }
  function stay(b, h) { const m = M(b); nav(b, m.x, { tol: 0.12, cross: true, climb: true }); if (h) stayCall(b, h); }
  /* 12/26 它在幫什麼忙：頭上有人、踩著壓板、站在秤盤上（門還沒開）、拿著燈 */
  function helping(b) {
    const L = G.L, fx = cx(b), ft = feet(b), onZ = (zs) => (zs || []).some((z) => fx >= z.x && fx <= z.x + 1 && Math.abs(ft - (z.y + 1)) < 0.6);
    if (G.players.some((q) => q !== b && q.ground && q.ground.kind === 'player' && q.ground.ref === b)) return 'head';
    if (b.lamp) return 'lamp';
    if (onZ(L.plates) || onZ(L.ladderPlate)) return 'plate';
    if (!G.gateOpen && (onZ(L.panL) || onZ(L.panR))) return 'pan';
    return '';
  }
  /* 12/26 「站這裡」之後你走開了：它沒在幫忙就喊你按「跟我來」（你在它上不去的地方就叫你拉它）；它在踩壓板、站秤盤就說它在幫你，讓你知道它不是卡住 */
  function stayCall(b, h) {
    const m = M(b), far = Math.abs(cx(h) - cx(b)) > 2.3 || feet(b) - feet(h) > 0.6;
    if (!far || !b.ground || m.air || b.pull || Math.abs(b.x - m.lastX) > 0.004) { m.waitT = 0; return; }
    m.waitT = (m.waitT || 0) + 1 / 60; m.callT = (m.callT || 0) - 1 / 60;
    if (m.waitT < 1.5 || m.callT > 0) return;
    const job = helping(b);
    if (job === 'plate') { say(b, '我踩著壓板，門才開著', 3); m.callT = 12; return; }
    if (job === 'pan') { say(b, '我站在秤盤上等你', 3); m.callT = 12; return; }
    if (job) return;
    const up = feet(b) - feet(h) > jumpH(b) - 0.15, pt = up && G.pullTargetOf(h), dir = cx(h) > cx(b) ? 1 : -1, wh = up ? (() => { const c = Math.floor(cx(b) + dir * 0.95), fr = Math.round(feet(b)); let k = 0; while (k < 6 && solid(c, fr - 1 - k)) k++; return k; })() : 0;   // 它前面不到一格的那面牆有多高
    if (pt && pt.q === b) { say(b, '按「動作」拉我上來！', 3); m.callT = 7; return; }
    if (wh > 0 && Math.abs(feet(b) - wh - feet(h)) < 0.35) { say(b, '到邊邊按「動作」拉我上來', 3); m.callT = 7; return; }   // 它就在你那層的牆腳下：走回邊邊拉它就好
    say(b, '按「跟我來」我就跟上', 3); m.nudgeT = 3; m.callT = 7;
  }
  function catchLamp(b, h) {
    const m = M(b), l = G.lamp;
    if (l.gone) { m.mode = 'follow'; return; }
    if (b.lamp) { if (within(b, h) && b.ground) { tapA(b, h.id); return; } follow(b, h); return; }   // 它拿著燈：走過去交給你
    if (l.holder == null) { if (nav(b, l.x + l.w / 2, { tol: 0.4 }) && b.ground) tapA(b); else lampCall(b, l); return; }   // 燈在地上：去撿
    if (!h.lamp) { m.mode = 'follow'; return; }
    // 你拿著燈：在你前面找一個比你高、伸手接得到的地方；沒有就站在你旁邊
    const dir = h.face || 1, fr = Math.round(feet(h));
    let spot = null;
    for (let k = 1; k <= 3 && spot == null; k++) { const c = Math.floor(cx(h) + dir * k); for (let up = 2; up >= 1; up--) if (solid(c, fr - up) && !solid(c, fr - up - 1) && !solid(c, fr - up - 2)) { spot = c + 0.5; break; } }
    if (within(b, h) && b.ground && (b.y < h.y - 0.5 || spot == null)) { say(b, '傳給我！', 0.5); return; }
    nav(b, spot != null ? spot : cx(h) + dir * 1.0, { tol: 0.3 });
    if (!within(b, h)) waitCall(b, h, true);
  }

  function lampCall(b, l) {   // 12/26「接燈」：地上的燈它走不到，喊一聲
    const m = M(b);
    if (!b.ground || m.air || Math.abs(b.x - m.lastX) > 0.004) { m.waitT = 0; return; }
    m.waitT = (m.waitT || 0) + 1 / 60; m.callT = (m.callT || 0) - 1 / 60;
    if (m.waitT < 1.2 || m.callT > 0) return;
    say(b, '那盞燈我走不過去', 3); m.callT = 7;
  }
  function auto(b, h) {   // 自己做的小事：拉你一把、把燈傳給比它高的你、燈快熄了傳給你
    if (b.lamp && within(b, h) && b.ground) {
      const L = G.L.def, danger = L.lampHand && G.lamp.handT > L.lampHand - 4;
      const onLedge = h.ground && h.ground.kind !== 'player' && h.idle > 0.25;   // 你站在它頭上的時候不傳（你頭上拿著燈就跳不上去了）；你站好不動才傳
      if ((h.y < b.y - 0.5 && onLedge) || danger) { tapA(b, h.id); return true; }
    }
    const pt = b.ground && G.pullTargetOf(b);
    if (pt && pt.q === h && (leaderJ.get(h.id) || 0) > 0) { tapA(b); say(b, '拉你一把！', 1.2); return true; }
    return false;
  }

  return {
    command(mode, fromId) {   // 真人按了指揮鍵
      if (!CMDS[mode]) return;
      const h = G.players.find((p) => p.id === fromId) || humans()[0]; if (!h) return;
      last = { mode, from: h.id, t: G.t };
      const bs = bots(); if (!bs.length) return;
      const near = [...bs].sort((a, c) => Math.hypot(cx(a) - cx(h), a.y - h.y) - Math.hypot(cx(c) - cx(h), c.y - h.y));
      if (mode === 'follow') for (const b of bs) { const m = M(b); m.mode = 'follow'; m.lead = h.id; say(b, b === near[0] ? ACK.follow : ''); }
      else {
        const b = mode === 'stay' ? (near.find((q) => M(q).mode !== 'stay') || near[0]) : near[0], m = M(b);
        m.mode = mode; m.lead = h.id; m.x = cx(h); m.air = null; say(b, ACK[mode]);
      }
      G.events.push({ k: 'cmd', mode, from: h.id });
    },
    nudge() { return bots().some((b) => M(b).nudgeT > 0); },   // 12/26 它在叫你按「跟我來」：主畫面讓那顆鍵閃一下
    modeOf(id) { const p = G.players.find((q) => q.id === id); return p ? M(p).mode : null; },
    step(dt) {
      out = new Map();
      if (!G.hints) G.hints = {};
      for (const h of humans()) { if (h.vy < -6) leaderJ.set(h.id, 0.8); else leaderJ.set(h.id, Math.max(0, (leaderJ.get(h.id) || 0) - dt)); }
      const bs = bots(); if (!bs.length || !G.L || G.phase !== 'play') { for (const b of bs) G.setInput(b.id, 0); return; }
      for (const b of bs) {
        const m = M(b); m.aT -= dt; if (m.nudgeT > 0) m.nudgeT -= dt; if (m.sayT > 0) { m.sayT -= dt; if (m.sayT <= 0) G.hints[b.id] = ''; }
        if (b.pull) { const by = G.players.find((q) => q.id === b.pull.by); if (by && !by.bot && m.mode !== 'follow') { m.mode = 'follow'; m.lead = by.id; G.events.push({ k: 'cmd', mode: 'follow', from: by.id, auto: true }); } continue; }   // 12/26 你把它拉上來：它就跟著你（不會走回原來站的地方）
        const h = leaderOf(b); if (!h) continue;
        if (auto(b, h)) continue;
        if (m.mode === 'stay') stay(b, h); else if (m.mode === 'catch') catchLamp(b, h); else follow(b, h);
      }
      for (const b of bs) { G.setInput(b.id, out.get(b.id) || 0); const m = M(b); m.lastX = b.x; }
    },
    forget(id) { mem.delete(id); if (G.hints) delete G.hints[id]; },
    reset() { for (const m of mem.values()) { m.mode = 'follow'; m.air = null; } last = null; },
  };
}
