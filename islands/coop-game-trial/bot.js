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
    if (!p.ground) { if (!pitAhead(p, d > 0 ? 1 : -1, 0.2)) press(p, d > 0 ? BTN.R : BTN.L); return false; }   // 1/1：被撞得飛起來（不是自己要跳）：前面是水溝就不往那邊飄
    const dir = d > 0 ? 1 : -1;
    if (pitAhead(p, dir)) {
      if (!cross) return false;
      { const g = G.gust, Wd = G.L.def.wind; if (g && Wd && cx(p) >= Wd.x0 - 2 && cx(p) <= Wd.x1 && (g.warn || g.on || g.until < 0.9)) return false; }   // 12/31 風要來了：不跳水溝（跳到一半被吹回水裡）
      const L = landing(p, dir); if (!L) return false;
      if (Math.abs(tx - cx(p)) < Math.abs(L.tx - cx(p)) - 0.6) return false;   // 目標在水溝這邊：不用跳
      const busy = (t) => G.players.some((q) => q !== p && ((Math.abs(cx(q) - t) < 0.9 && feet(q) > L.r - 3 && feet(q) < L.r + 0.5) || (q.bot && M(q).air && Math.abs(M(q).air.tx - t) < 0.9)));   // 落點有人（或有人正跳過去）
      const t = L.txs.find((x) => !busy(x)); if (t == null) return false;   // 落點都有人站著：等他走開
      if (G.players.some((q) => q !== p && !q.bot && !q.ground && Math.abs(cx(q) - cx(p)) < 2.6)) return false;   // 1/1：你正跳在水溝上方：等你落地再跳（不會在半空撞到你，害你掉下去）
      if (G.players.some((q) => q !== p && Math.abs(cx(q) - cx(p)) < 0.85 && feet(q) <= p.y + 0.3 && feet(q) > p.y - 2.5 && (!q.ground || (q.ground.kind === 'player' && q.ground.ref === p)))) return false;   // 12/27 頭上有人（正要落下來、或站在它頭上）：先等，不然一跳就被壓回水溝
      m.air = { tx: t, j: L.rise > 0.5 ? 0.4 : 0.2 }; m.airT = 0; press(p, BTN.J | (dir > 0 ? BTN.R : BTN.L)); return false;
    }
    press(p, dir > 0 ? BTN.R : BTN.L);
    if (Math.abs(p.x - m.lastX) < 0.002) m.stuck += 1 / 60; else m.stuck = 0;
    if (m.stuck > 0.12 && climb) {
      const blocker = G.players.find((q) => q !== p && Math.abs(feet(q) - feet(p)) < 0.3 && (dir > 0 ? Math.abs(q.x - (p.x + p.w)) < 0.06 : Math.abs(q.x + q.w - p.x) < 0.06));
      if (blocker && !overPlayers) return false;   // 擋在前面的是人：推著走（一起推石頭），不跳到他頭上
      const h = wallAhead(p, dir);
      if (blocker || (h > 0 && h <= jumpH(p) - 0.15) || (m.stuck > 0.3 && p.ground && p.ground.kind === 'player')) { m.air = { tx: cx(p) + dir * 1.1, j: 0.4 }; m.airT = 0; m.stuck = 0; press(p, BTN.J); }   // 12/31 疊在夥伴頭上、前面差一點點高走不過去：跳一下
    }
    return false;
  }

  function leaderOf(b) { const hs = humans(); if (!hs.length) return null; const id = M(b).lead || (last && last.from); return hs.find((h) => h.id === id) || [...hs].sort((a, c) => Math.abs(cx(a) - cx(b)) - Math.abs(cx(c) - cx(b)))[0]; }
  const within = (a, b2) => Math.hypot(a.x - b2.x, a.y - b2.y) <= PHYS.reach;

  function follow(b, h) {
    { const L = G.L; if (G.doorOpen && L.doorX > 0 && cx(h) > L.doorX + 1 && b.x < L.doorX + 1.02 && cx(b) > L.doorX - 6) { nav(b, L.doorX + 1.5, { tol: 0.1, overPlayers: true }); if (b.x < L.doorX + 1.02 && b.ground && cx(b) > L.doorX + 0.6) press(b, BTN.R | BTN.J); return; } }   // 12/27 門開了、你進門了：它也整隻走進門裡（人多擠不下就跳到夥伴頭上）
    if (h.ground && h.ground.kind === 'player' && h.ground.ref === b) return;   // 你站在它頭上：不動
    if (b.ground && b.ground.kind === 'player' && cx(b) > cx(h) && cx(b) - cx(h) < 2.5 && (h.btn & BTN.R) && feet(h) > feet(b) + 0.4) { press(b, BTN.R | BTN.J); return; }   // 1/1：它疊在夥伴頭上、擋在你前面（你拿著燈跳不過兩個人高）：往前跳下去讓路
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
    // 12/27 有夥伴在下面等你拉：在上面的電腦站到你另一邊，不擠在邊邊（你才走得過去拉它）
    const req = bots().find((q) => q !== b && M(q).reqT && G.t - M(q).reqT < 1.5 && feet(q) > feet(h) + 1 && Math.abs(cx(q) - cx(h)) < 5);
    if (req && Math.abs(feet(b) - feet(h)) < 1.3) { const away = cx(h) >= cx(req) ? 1 : -1; nav(b, cx(h) + away * (1.9 + 0.95 * bots().filter((q) => q !== b && q !== req && Math.abs(feet(q) - feet(h)) < 1.3 && (cx(q) - cx(h)) * away > 0 && Math.abs(cx(q) - cx(h)) < Math.abs(cx(b) - cx(h))).length), { tol: 0.3, overPlayers: true }); return; }
    const across = Math.abs(feet(h) - feet(b)) < 3.5 && (side > 0 ? cx(h) > cx(b) + 1.6 : cx(h) < cx(b) - 1.6);
    nav(b, tx, { tol: 0.25, cross: across, overPlayers: feet(h) < feet(b) - 1 && b !== lead1 });   // 12/27 你在高處、它不是主要幫忙的那隻：可以踩夥伴的頭自己爬上去（不用你一隻一隻拉）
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
    say(b, pt && pt.q === b ? '按「動作」拉我上來！' : up ? '到邊邊按「動作」拉我上來' : '等等我，我過不去', up ? 1.2 : 3);
    m.callT = up ? 1 : 7;   // 要你拉它：一直講到你拉（不然你走遠就忘了）
    if (up) m.reqT = G.t;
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
  /* ───── 12/27 主動合作 ─────
     Steven 12/27：「電腦很笨無法合作耶」。沒按指揮鍵（「跟我來」）的時候，它看你在做什麼，自己做它那一半：
     你走到跳不上去的牆前：它走到牆腳當墊腳；拿著燈跳不上去：叫你把燈給它，你上去後它把燈傳上來；
     關著的壓板門前有壓板：它去踩，你過門後它叫你踩門後的壓板，它再過來；繩梯：它去踩壓板放繩梯；
     天秤：你站一邊它站另一邊；你沒事、燈在它手上：燈還你。按「站這裡」「接燈」就照指揮做，按「跟我來」又回到主動。 */
  const stuckRock = (q) => q.inPit || G.solidAt(Math.floor(q.x + q.w + 0.05), Math.floor(q.y + q.h - 0.5)) || G.solidAt(Math.floor(q.x - 0.05), Math.floor(q.y + q.h - 0.5));
  const wallCell = (c, r) => G.solidAt(c, r) || G.L.boulders.some((q) => stuckRock(q) && c + 0.5 > q.x && c + 0.5 < q.x + q.w && r + 0.5 > q.y && r + 0.5 < q.y + q.h);
  function wallFor(p, look = 2) {   // 你往右走（門在右邊），前面最近一面擋路的牆：哪一欄、比你腳高幾格（水溝、往下的台階就不算）
    const fr = Math.round(feet(p)), c0 = Math.floor(p.x + p.w + 0.05);
    for (let c = c0; c <= c0 + look; c++) {
      let h = 0; while (h < 6 && wallCell(c, fr - 1 - h)) h++;
      if (h > 0) return { c, h };
      if (!wallCell(c, fr)) return null;
    }
    return null;
  }
  const onZone = (q, zs, tol = 0.6) => (zs || []).some((z) => cx(q) >= z.x + (tol < 0.3 ? 0.2 : 0) && cx(q) <= z.x + (tol < 0.3 ? 0.8 : 1) && Math.abs(feet(q) - (z.y + 1)) < tol);   // 壓板（tol 小）：要站在正中間才踩得到
  const ask = (x, y, t) => { G.botAsk = { x, y, t }; };
  const W0 = (p) => wallFor(p, 2);
  let lead1 = null;   // 這一拍由哪一隻電腦主動幫忙（有事在做的、拿著燈的、離你最近的）；其他隻照樣跟著你
  function primary(h) {
    const fs = bots().filter((q) => M(q).mode === 'follow' && !q.pull); if (!fs.length) return null;
    const L = G.L; if (L.panL.length && !G.gateOpen && !L.def.panNeed) { const px = Math.min(...L.panL.map((z) => z.x)) + 2; return [...fs].sort((a, c) => Math.abs(cx(a) - px) - Math.abs(cx(c) - px))[0]; }   // 天秤：離左邊秤盤最近的那隻去站
    const byNear = [...fs].sort((a, c) => Math.hypot(cx(a) - cx(h), a.y - h.y) - Math.hypot(cx(c) - cx(h), c.y - h.y));
    if (L.ladderPlate.length && !G.ladderOn && fs.length > 1 && !fs.some((q) => M(q).job && M(q).job.k !== 'step') && h.ground && h.ground.kind !== 'player' && Math.abs(feet(h) - (L.ladderPlate[0].y + 1)) < 0.4 && cx(h) > L.ladderPlate[0].x - 1) return byNear.find((q) => !q.lamp) || byNear[0];   // 繩梯：讓沒拿燈的那隻去踩壓板（拿燈的跟著你上去把燈給你）
    return fs.find((q) => M(q).job && M(q).job.k !== 'step') || fs.find((q) => M(q).job) || fs.find((q) => q.lamp) || [...fs].sort((a, c) => Math.hypot(cx(a) - cx(h), a.y - h.y) - Math.hypot(cx(c) - cx(h), c.y - h.y))[0];
  }
  /* 12/27 協調者：配 2 隻以上電腦、壓板門要好幾個人分工（第四關第三扇門 4 人要兩塊壓板）：
     先看門後面的人能不能踩門後的壓板，不夠才叫門前的電腦踩門前的壓板讓其他人先過；
     門前踩著的那隻，要等門後同一種壓板有人踩住了才過門（不然門一關就有人被關在後面） */
  let crew = null;
  function crewPlan(h) {
    const L = G.L; if (bots().length < 2 || !L.pgates.length || L.def.gateHold) return null;
    for (const [gk, need] of Object.entries(L.gateNeed || {})) {
      const gs = L.pgates.filter((g) => g.k === gk); if (!gs.length) continue;
      const gc = Math.min(...gs.map((g) => g.c)), kinds = [...need];
      const far = cx(h) >= gc + 12 && G.players.some((q) => q.bot && cx(q) < gc && cx(q) > gc - 9);   // 1/1：你已經走遠了、還有電腦關在門這邊：門後面的電腦回頭踩壓板
      const behind = G.players.filter((q) => cx(q) < gc && cx(q) > gc - 9 && !q.pull), across = G.players.filter((q) => cx(q) > gc + 1.05 && cx(q) < gc + (far ? 60 : 12) && !q.pull && !(far && !q.bot));
      if (!behind.length) continue;
      if (!(cx(h) > gc - 7 && (cx(h) < gc + 12 || far))) continue;
      if (G.players.some((q) => cx(q) < gc - 9)) continue;   // 還有人落在很後面：先等大家到門前
      const plate = (k, far) => L.plates.filter((z) => z.k === k && (far ? z.x > gc : z.x < gc && z.x > gc - 8)).sort((a, c) => (far ? a.x - c.x : c.x - a.x))[0];
      const roles = new Map(); let humanAsk = null;
      const pressedAcross = (k) => { const z = plate(k, true); return z && across.some((q) => onZone(q, [z], 0.2)); };
      const free = (arr) => arr.filter((q) => q.bot && !roles.has(q));
      const nearest = (arr, z) => [...arr].sort((a, c) => Math.abs(cx(a) - z.x - 0.5) - Math.abs(cx(c) - z.x - 0.5))[0];
      const done = new Set();
      for (const k of kinds) {   // 門前已經踩著、門後還沒人接手：繼續踩
        const z = plate(k, false); if (!z || pressedAcross(k)) continue;
        const q = free(behind).find((p) => onZone(p, [z], 0.2)); if (q) { roles.set(q, { act: 'press', z, near: true, k }); }
      }
      for (const k of kinds) {   // 門後的人先踩門後的壓板
        const z = plate(k, true); if (!z) continue;
        const q = nearest(free(across), z); if (q) { roles.set(q, { act: 'press', z, k }); done.add(k); continue; }
        if (!humanAsk && across.includes(h)) { humanAsk = { z, k }; done.add(k); }
      }
      for (const k of kinds) {   // 不夠的：門前的電腦踩門前的壓板（要留人過門）
        if (done.has(k) || [...roles.values()].some((r) => r.k === k)) continue;
        const z = plate(k, false); if (!z) continue;
        const pressers = [...roles.values()].filter((r) => r.near).length;
        if (behind.length - pressers <= 1 && !across.length) { if (behind.length - pressers < 1) continue; }
        const q = nearest(free(behind), z); if (q && behind.length - pressers - 1 >= 1) roles.set(q, { act: 'press', z, near: true, k });
      }
      for (const q of free(behind)) roles.set(q, { act: 'cross' });
      return { gk, gc, roles, humanAsk };
    }
    return null;
  }
  function crewSpeaker() {   // 要叫你站壓板時由誰開口：門前踩著壓板、離門最近的那隻；沒有就是最近門的那隻
    const ps = [...crew.roles].filter(([, r]) => r.act === 'press' && r.near).map(([q]) => q), all = [...crew.roles.keys()];
    const pick = (arr) => [...arr].sort((a, c) => cx(c) - cx(a))[0];
    return ps.length ? pick(ps) : pick(all.filter((q) => cx(q) < crew.gc));
  }
  function crewDo(b, h) {
    if (!crew) return false;
    const r = crew.roles.get(b); if (!r) return false;
    const { gk, gc } = crew;
    if (r.act === 'press') {
      M(b).job = null;
      if (!onZone(b, [r.z], 0.2)) { nav(b, r.z.x + 0.5, { tol: 0.12, overPlayers: true }); return true; }
      if (crew.humanAsk && r.near) { ask(crew.humanAsk.z.x + 0.5, crew.humanAsk.z.y, '站這裡'); if (crewSpeaker() === b) say(b, '你站那塊壓板，我就過去', 1); else say(b, '', 0); return true; }   // 只有一隻開口叫你（不然好幾個泡泡疊在一起）
      if (crew.humanAsk) ask(crew.humanAsk.z.x + 0.5, crew.humanAsk.z.y, '站這裡');
      say(b, r.near ? (cx(h) < gc ? '我踩著，你先過門' : '我踩著，門開了！') : '我踩著，你們過來', 1);
      return true;
    }
    if (r.act === 'cross') {
      if (crew.humanAsk) ask(crew.humanAsk.z.x + 0.5, crew.humanAsk.z.y, '站這裡');
      if (G.pg[gk]) { nav(b, gc + 1.6, { tol: 0.3, overPlayers: true }); say(b, '', 0); return true; }   // 跳過踩著壓板的夥伴
      if (crew.humanAsk) { if (crewSpeaker() === b) say(b, '你站那塊壓板，我就過去', 1); else say(b, '', 0); nav(b, gc - 0.6, { tol: 0.4 }); return true; }
      return false;
    }
    return false;
  }
  /* 燈在它手上：傳上去給你、還你、或叫你回來拿（不是主要幫忙的那隻也會做，燈才不會卡在它手上） */
  function lampUp(b, h, m) {
    { const L = G.L; if (b.lamp && !G.doorOpen && L.doorX > 0 && cx(h) > L.doorX - 2.5 && cx(b) > L.doorX - 8 && Math.abs(feet(b) - feet(h)) < 1.5) { nav(b, L.doorX + 0.5, { tol: 0.2, overPlayers: true }); say(b, '我拿燈去開門', 1); return true; } }   // 12/27 你到門口了、燈在它手上：它自己拿燈去碰門
    // 燈在它手上、你在上面：走過去傳上去（傳是 auto() 做的）
    if (b.lamp && feet(h) < feet(b) - 0.6 && h.ground && h.ground.kind !== 'player') {
      if (!within(b, h) && feet(b) - feet(h) > PHYS.reach - 0.4 && b.ground && Math.abs(b.x - m.lastX) < 0.004) { say(b, '燈在我這裡，回來拿燈', 1); ask(cx(b), feet(b) - 1, '燈在這裡'); return false; }   // 12/27 你在太高的地方、它拿著燈上不去：叫你下來一點拿燈
      if (!within(b, h)) { const st0 = Math.abs(b.x - m.lastX) < 0.004 && b.ground; nav(b, cx(h) - 0.6, { tol: 0.3 }); say(b, st0 ? '走到邊邊，我把燈傳上去' : '我把燈傳上去', 1); return true; }
      say(b, '燈傳給你', 0.6); return true;
    }
    // 燈在它手上、你就在旁邊、前面沒有要它幫忙的牆：燈還你
    if (b.lamp && !h.lamp && within(b, h) && h.ground && b.ground && h.idle > 0.8 && feet(h) > feet(b) - 0.6) {
      const W = wallFor(h, 2); if (!W || W.h <= PHYS.lampJumpH - 0.15) { tapA(b, h.id); say(b, '燈還你', 1); return true; }
    }
    // 燈在它手上、它跟不上你：叫你回來拿燈（不然你到門口也開不了門）
    if (b.lamp && !h.lamp && !within(b, h) && b.ground && (m.waitT || 0) > 1.2) { say(b, '燈在我這裡，回來拿燈', 1); ask(cx(b), b.y + b.h - 1, '燈在這裡'); return false; }
    return null;
  }
  /* ───── 12/31 新關卡（第五～十一關）的分工 ─────
     天秤（木箱）：算兩邊各差幾份重量，電腦去站、不夠就推木箱或請你站；吊台：你站上去它也上去，你跳它跟著跳，你不跳它數 3、2、1；
     同心船：浮木來了喊「一起跳！」，低橋喊「不要跳」，船開著就站好不亂動；風口：風要來了走到拿燈的人前面擋風；
     暗夜：跟緊燈；薪火：燈熄了去找點亮的人，你沒點亮就過來幫你點。 */
  const panNear = (h) => { const L = G.L; if (!L.def.panNeed || !L.panL.length || G.gateOpen) return false; const x0 = Math.min(...L.panL.map((z) => z.x)), gc = L.gate.length ? Math.min(...L.gate.map((g) => g.c)) : x0 + 14; return cx(h) > x0 - 9 && cx(h) < gc + 0.5 && Math.abs(feet(h) - (L.panL[0].y + 1)) < 2.6; };
  let pan = null;
  function panPlan(h) {
    if (!panNear(h)) return null;
    const L = G.L, n = G.players.length, K = L.def.panNeed(n), zy = L.panL[0].y + 1;
    const cells = (zs) => zs.map((z) => z.x).sort((a, c) => a - c);
    const inZ = (zs, x, yb) => zs.some((z) => x >= z.x && x <= z.x + 1 && Math.abs(yb - zy) < 0.15);
    const boxes = L.boulders.filter((q) => q.box && Math.abs(q.y + q.h - zy) < 0.2);
    const bL = boxes.filter((q) => inZ(L.panL, q.x + 0.5, q.y + 1)).length, bR = boxes.filter((q) => inZ(L.panR, q.x + 0.5, q.y + 1)).length;
    const base = (q, d = 0) => (d < 8 && q.ground && q.ground.kind === 'player' ? base(q.ground.ref, d + 1) : q), onZ = (zs, q) => { const r = base(q); return !!r.ground && inZ(zs, cx(r), feet(r)); };   // 疊在別人頭上也算站在那一邊
    const over = (zs, q) => zs.some((z) => cx(q) >= z.x && cx(q) <= z.x + 1) && feet(q) <= zy + 0.15 && feet(q) > zy - 3;   // 真人在秤盤正上方（跳起來、被擠了一下）也先算在那一邊，才不會一下叫他站這、一下叫電腦站那
    const hs = humans(), hOn = (zs) => hs.filter((q) => onZ(zs, q) || over(zs, q)).length;
    const bs = bots().filter((q) => M(q).mode === 'follow' && !q.pull);
    let wL = bL + hOn(L.panL), wR = bR + hOn(L.panR);
    const T = Math.max(K, wL, wR); let needL = T - wL, needR = T - wR;
    const roles = new Map(); let ask = null;
    // 空的位置：秤盤上沒有木箱、沒有真人的格子；你站的那邊從靠近你的格子開始
    const occ = (x) => boxes.some((q) => Math.abs(q.x + 0.5 - x) < 0.6) || hs.some((q) => Math.abs(cx(q) - x) < 0.7 && Math.abs(feet(q) - zy) < 0.3);
    const slots = (zs) => cells(zs).map((c) => c + 0.5).filter((x) => !occ(x));
    const sL = slots(L.panL), sR = slots(L.panR);
    if (needL + needR > bs.length) {
      const offBox = boxes.filter((q) => !inZ(L.panL, q.x + 0.5, q.y + 1) && !inZ(L.panR, q.x + 0.5, q.y + 1) && q.x < Math.min(...L.panR.map((z) => z.x)));
      const hFree = hs.find((q) => !onZ(L.panL, q) && !onZ(L.panR, q) && !over(L.panL, q) && !over(L.panR, q));
      if (offBox.length && bs.length) {   // 木箱還沒上秤盤：一隻去推最左邊那個（前面的木箱會一起被推上右邊的秤盤，頂到盤邊的石頭就停）
        const bx = offBox.sort((a, c) => a.x - c.x)[0], q = [...bs].sort((a, c) => Math.abs(cx(a) - bx.x) - Math.abs(cx(c) - bx.x))[0];
        roles.set(q, { act: 'push', box: bx }); if (needR > 0) needR--; else if (needL > 0) needL--;
      }
      if (hFree && needL + needR > bs.length - roles.size) { const side = needL >= needR ? sL : sR; const x = side.length ? side.sort((a, c) => Math.abs(a - cx(hFree)) - Math.abs(c - cx(hFree)))[0] : null; if (x != null) { ask = { x, y: zy - 1 }; if (side === sL) { needL--; sL.splice(sL.indexOf(x), 1); } else { needR--; sR.splice(sR.indexOf(x), 1); } } }
    }
    const free = bs.filter((q) => !roles.has(q));
    const take = (arr, need, side) => { for (let k = 0; k < need && arr.length; k++) { const carry = (p) => (G.players.some((o) => o.ground && o.ground.ref === p) ? 30 : 0);   // 頭上有人的別叫他走遠
      const key = (p) => (side === 'R' ? -cx(p) : cx(p)) + carry(p);   // 右邊的秤盤找最右邊的電腦、左邊找最左邊的（大家不用互相穿過去）
      const q = [...free].filter((p) => !roles.has(p)).sort((a, c) => key(a) - key(c))[0]; if (!q) return; const x = [...arr].sort((a, c) => Math.abs(a - cx(q)) - Math.abs(c - cx(q)))[0]; arr.splice(arr.indexOf(x), 1); roles.set(q, { act: 'pan', x, side }); } };
    take(needL >= needR ? sL : sR, needL >= needR ? needL : needR, needL >= needR ? 'L' : 'R'); take(needL >= needR ? sR : sL, needL >= needR ? needR : needL, needL >= needR ? 'R' : 'L');
    const mid = (Math.max(...L.panL.map((z) => z.x)) + 1 + Math.min(...L.panR.map((z) => z.x))) / 2;
    for (const q of free) if (!roles.has(q)) roles.set(q, { act: 'wait', x: mid });
    return { roles, ask, K, wL, wR };
  }
  function panDo(b, h) {
    if (!pan) return false; const r = pan.roles.get(b); if (!r) return false;
    const m = M(b); m.job = null;
    const speak = [...pan.roles.keys()].sort((a, c) => Math.abs(cx(a) - cx(h)) - Math.abs(cx(c) - cx(h)))[0] === b;
    if (pan.ask) { ask(pan.ask.x, pan.ask.y, '站這裡'); if (speak) say(b, `秤盤一邊要 ${pan.K} 份重：你站那裡`, 1); }
    if (r.act === 'push') {
      const bx = r.box; if (cx(b) > bx.x + 0.2 || feet(b) < bx.y + bx.h - 0.3) { nav(b, bx.x - (feet(b) < bx.y + bx.h - 0.3 && cx(b) < bx.x ? 0.42 : 0.55), { tol: feet(b) < bx.y + bx.h - 0.3 && cx(b) < bx.x ? 0.04 : 0.15, overPlayers: true }); return true; }   // 在高處：走到箱子左邊那一格的正上方，掉下去
      if (b.ground && Math.abs(feet(b) - (bx.y + bx.h)) < 0.3 && bx.x - (b.x + b.w) < 0.4) press(b, BTN.R); else nav(b, bx.x - 0.45, { tol: 0.1 });   // 1/1：離木箱還遠（中間可能有水溝）就照路走過去，貼著了才推
      if (speak && !pan.ask) say(b, '我把木箱推上秤盤', 1);
      return true;
    }
    if (r.act === 'pan') {
      const u = b.ground && b.ground.kind === 'player' ? b.ground.ref : null, ur = u && pan.roles.get(u);
      if (ur && ur.x != null && Math.abs(cx(u) - ur.x) > 0.8) { nav(b, cx(b) + (ur.x > cx(u) ? -1.2 : 1.2), { tol: 0.1 }); return true; }   // 站在要走去別處的夥伴頭上：先下來，讓他走
      const at = nav(b, r.x, { tol: 0.14, overPlayers: true }); if (at && speak && !pan.ask) say(b, G.balT > 0 ? '站穩別動' : '我站這邊', 1); return true; }
    if (r.act === 'wait') { if (Math.abs(cx(b) - r.x) > 0.4) nav(b, r.x, { tol: 0.3, overPlayers: true }); return true; }
    return false;
  }
  /* 吊台 */
  const riderOf = (q) => G.L.lifts.find((f) => cx(q) >= f.x && cx(q) <= f.x + f.w && feet(q) <= f.y + 0.1 && feet(q) >= f.y - 3.8 && !(q.ground && q.ground.kind === 'tile' && Math.abs(feet(q) - f.y) > 0.15)) || null;
  const liftZone = (q, fs0) => { const fs = fs0 || G.L.lifts; if (!fs.length) return false; if (riderOf(q)) return true; const x0 = Math.min(...fs.map((f) => f.x)), x1 = Math.max(...fs.map((f) => f.x + f.w)), y0 = Math.max(...fs.map((f) => f.y0)); return cx(q) > x0 - 5 && cx(q) < x1 + 0.6 && feet(q) > y0 - 4.5; };
  const liftJ = new Map();   // 每座吊台：這一拍大家要不要一起跳、上一次跳的時間、倒數
  function liftPlan(h) {
    const L = G.L; if (!L.lifts.length) return;
    for (const f of L.lifts) {
      const s = liftJ.get(f) || { last: -9, cnt: 0, go: false }; liftJ.set(f, s); s.go = false;
      const rs = G.players.filter((q) => riderOf(q) === f && (!q.bot || M(q).liftF === f)), hr = rs.filter((q) => !q.bot), br = rs.filter((q) => q.bot);   // 只是走過去的電腦不算
      if (!br.length || f.top) { s.cnt = 0; continue; }
      const allDown = rs.every((q) => q.ground);
      let pending = bots().some((q) => M(q).liftF === f && riderOf(q) !== f && Math.abs(cx(q) - f.x - f.w / 2) < 6);   // 還有電腦正要走上來：先等它（不開始數）
      s.pendT = pending ? (s.pendT || 0) + 1 / 60 : 0; if (s.pendT > 2.5) pending = false;   // 等了 2.5 秒它還上不來（被擋住）：先走，吊台等一下會降下來接它
      if (hr.length) {   // 你在這座吊台上：你一跳它就跟著跳；你站著不動，它數 3、2、1
        const hj = hr.some((q) => (q.btn & BTN.J) && !(q.prev & BTN.J) && q.ground) || hr.some((q) => !q.ground && q.vy < -5);
        if (hj && br.some((q) => q.ground)) { s.go = true; s.last = G.t; s.cnt = 0; continue; }
        if (allDown && !pending && G.t - s.last > 0.6) { s.cnt += 1 / 60; if (s.cnt >= 0.9) { s.go = true; s.last = G.t; s.cnt = 0; s.cue = G.t; } } else if (!allDown) s.cnt = 0;
      } else if (allDown && !pending && G.t - s.last > 0.5 && feet(h) <= f.y1 + 0.05 && cx(h) > f.x - 1) { s.go = true; s.last = G.t; }   // 你已經上去了、只有電腦在上面：自己一起跳（你還在下面就等你）
    }
  }
  function liftDo(b, h) {
    const L0 = G.L; if (!L0.lifts.length) return false;
    const LS = L0.lifts.filter((f) => [b, h].some((q) => cx(q) > f.x - 6 && cx(q) < f.x + f.w + 2.5 && feet(q) <= f.y0 + 0.3 && feet(q) >= f.y1 - 0.3));   // 1/1：一關有好幾座吊台、分在不同地方：只看你們附近的那幾座
    if (!LS.length) { M(b).liftF = null; return false; }
    const L = { lifts: LS };
    const m = M(b), top = Math.min(...L.lifts.map((f) => f.y1)), atTop = (q) => feet(q) <= top + 0.05 && cx(q) > Math.min(...L.lifts.map((f) => f.x)) - 1 && !(riderOf(q) && !riderOf(q).top);
    if (m.ljt > 0) { m.ljt -= 1 / 60; press(b, BTN.J); return true; }   // 跳的時候按住跳鍵（跳滿）
    { const on = riderOf(b); if (on && on.top && !atTop(h) && liftZone(h, LS) && b.ground) { nav(b, on.x + on.w + 1.2, { tol: 0.3 }); say(b, '我下吊台，讓它降下去接你', 1); return true; } }   // 你還在下面、它在升到頂的吊台上：走下吊台，吊台才會降下去
    if (atTop(b) || !liftZone(b, LS)) { m.liftF = null; return false; }
    const mine = riderOf(b), down = (f) => Math.abs(f.y - f.y0) < 0.3, cnt = (f) => G.players.filter((q) => q !== b && riderOf(q) === f).length;
    let f = null, hl = null;
    if (atTop(h)) f = mine && !mine.top && (m.liftF === mine || !down(mine)) ? mine : L.lifts.filter(down).sort((a, c) => Math.abs(cx(b) - a.x - a.w / 2) - Math.abs(cx(b) - c.x - c.w / 2))[0] || null;   // 你已經上去了：自己找一座在下面的吊台坐上去
    else if (liftZone(h, LS)) {
      const best = L.lifts.filter(down).sort((a, c) => c.x - a.x)[0], hr = riderOf(h);   // 你和燈坐最裡面那座（貼著高台的那座，上去就走得到門口）
      const hs = liftJ.get('h') || { f: null, t: 0 }; liftJ.set('h', hs); if (hr !== hs.f) { hs.f = hr; hs.t = G.t; } const settled = hr && h.ground && G.t - hs.t > 2.5;   // 你在另一座吊台上站了 2.5 秒：就照你站的那座來，不一直叫你換
      hl = hr && (!best || hr === best || !down(hr) || cnt(best) >= best.w || settled) ? hr : (L.lifts.some((q) => cx(h) > q.x - 3 && down(q)) ? best : null);
      if (!hl) { m.liftF = null; return false; }
      f = m.liftF && mine === m.liftF && !mine.top ? mine : cnt(hl) < hl.w ? hl : L.lifts.find((q) => q !== hl && cnt(q) < q.w && down(q)) || hl;
    } else { m.liftF = null; return false; }
    if (f && mine === f && down(f) && b.ground && b.ground.kind === 'player') {   // 疊在別人頭上：跳起來大家就亂了。換一座有空位的，沒有就先下去
      const o = L.lifts.find((q) => q !== f && down(q) && cnt(q) < q.w); if (o) f = o; else { nav(b, f.x - 1.2, { tol: 0.3 }); return true; }
    }
    if (!f) {   // 沒有在下面的吊台：站在不會被吊台壓到的地方等
      liftAside(b, LS); return true;
    }
    m.liftF = f;
    if (mine === f && b.ground && !f.top) {   // 在要坐的吊台上：站好，大家一起跳
      const s = liftJ.get(f), hOn = riderOf(h) === f;
      if (s && s.go) { m.ljt = 0.32; press(b, BTN.J); if (hOn && s.cue && G.t - s.cue < 0.1) say(b, '一起跳！', 0.8); return true; }
      if (down(f) && G.players.some((q) => q !== b && q.ground && q.ground.kind === 'player' && q.ground.ref === b)) {   // 有人站在它頭上：往旁邊挪一格，讓他站到吊台上（疊著跳不起來）
        const free = (d) => { const x = cx(b) + d * 0.98; return x > f.x + 0.35 && x < f.x + f.w - 0.35 && !G.players.some((q) => q !== b && Math.abs(cx(q) - x) < 0.8 && Math.abs(feet(q) - feet(b)) < 0.5); };
        if (free(1)) { press(b, BTN.R); return true; } if (free(-1)) { press(b, BTN.L); return true; }
        nav(b, f.x - 1.0, { tol: 0.3 }); return true;
      }
      if (down(f)) {   // 吊台還在地上：往裡面挪，讓後面的夥伴站得上來
        const room = cx(b) + 0.98 <= f.x + f.w - 0.4 + 1e-6 && !G.players.some((q) => q !== b && q.x > b.x && q.x < b.x + b.w + 0.98 && Math.abs(feet(q) - feet(b)) < 0.5) && !(f === hl && !hOn && cx(b) + 0.98 > f.x + f.w - 1);
        if (room && G.players.some((q) => q !== b && M(q).liftF === f && riderOf(q) !== f)) { press(b, BTN.R); return true; }
      }
      if (hOn && s && s.cnt > 0) { const k = 3 - Math.floor(s.cnt / 0.3); if (speakLift(b, f)) say(b, `準備一起跳：${k}`, 0.6); }
      else if (hOn && speakLift(b, f) && !(m.sayT > 0)) say(b, '大家同時跳，吊台才會升', 1.2);
      if (f === hl && speakLift(b, f) && hOn && cx(h) < f.x + f.w - 0.9 && G.players.filter((q) => riderOf(q) === f).length < f.w + 1 && cnt(f) >= 1) { ask(f.x + f.w - 0.5, f.y - 1, '站這裡'); }
      return true;
    }
    if (!down(f) && mine !== f) {   // 吊台在上面：在旁邊等它下來（不站在吊台底下）
      if (f !== hl) say(b, '等吊台下來', 1);
      liftAside(b, LS); return true;
    }
    const used = G.players.filter((q) => q !== b && riderOf(q) === f).map((q) => cx(q));
    let slot = null; for (let k = f.w - 1; k >= 0; k--) { const x = f.x + 0.5 + k; if (f === hl && k === f.w - 1 && riderOf(h) !== f) continue; if (!used.some((u) => Math.abs(u - x) < 0.75)) { slot = x; break; } }   // 從裡面往外站（最裡面那格留給你），後面來的才不會被前面的擋住
    if (slot == null) slot = f.x + f.w / 2;
    nav(b, slot, { tol: 0.15, overPlayers: false, climb: !G.players.some((q) => q !== b && !q.bot && Math.abs(feet(q) - feet(b)) < 0.3 && Math.abs(cx(q) - cx(b)) < 1.2) });   // 不跳到你頭上（疊在吊台上就跳不起來）
    if (f === hl && speakLift(b, f) && (riderOf(h) !== f || cx(h) < f.x + f.w - 0.9)) { ask(f.x + f.w - 0.5, f.y - 1, '站這裡'); say(b, riderOf(h) && riderOf(h) !== f ? '站到裡面那座吊台' : '站上吊台，我們一起跳', 1); }   // 請你站到吊台最裡面，大家才站得下
    return true;
  }
  function liftAside(b, LS) {   // 站到不會被吊台壓到、腳下有地、不是牆的地方等
    const L = { lifts: LS || G.L.lifts }, fr = Math.round(feet(b)), under = (x) => L.lifts.some((q) => x > q.x - 0.45 && x < q.x + q.w + 0.45);
    if (!under(cx(b))) return;
    const lo = Math.min(...L.lifts.map((q) => q.x)), hi = Math.max(...L.lifts.map((q) => q.x + q.w));
    const xs = []; for (let c = Math.floor(Math.min(...L.lifts.map((q) => q.x))) - 3; c <= Math.max(...L.lifts.map((q) => q.x + q.w)) + 1; c++) if (!under(c + 0.5) && G.solidAt(c, fr) && !G.solidAt(c, fr - 1) && !(c + 0.5 > lo && c + 0.5 < hi)) xs.push(c + 0.5);   // 兩座吊台中間那一格不站（會擋住要換吊台的人）
    const x = xs.sort((a, c) => Math.abs(a - cx(b)) - Math.abs(c - cx(b)))[0]; if (x != null) nav(b, x, { tol: 0.2 });
  }
  const speakLift = (b, f) => bots().filter((q) => riderOf(q) === f || (Math.abs(cx(q) - f.x - f.w / 2) < 4))[0] === b;
  /* 同心船：浮木、低橋 */
  function boatDo(b, h) {
    const L = G.L, B = L.boat; if (!B || !L.def.hazards) return false;
    if (!(b.wasAboard && (B.moving || B.pauseT > 0 || (B.all && B.x < B.x1)) && B.x < B.x1)) return false;
    const m = M(b), c = G.boatCue, speaker = bots().filter((q) => q.wasAboard)[0] === b;
    if (m.bjt > 0) { m.bjt -= 1 / 60; press(b, BTN.J); return true; }
    if (c && c.k === 'log' && c.t < 0.27 && c.t > 0.02 && b.ground) { m.bjt = 0.32; press(b, BTN.J); if (speaker) say(b, '一起跳！', 0.7); return true; }
    if (speaker && c) say(b, c.k === 'log' ? (c.t < 1.6 ? '浮木！聽我喊跳' : '前面有浮木') : '低橋！大家都不要跳', 0.4);
    return true;   // 船開著：站好不動
  }
  /* 風口：拿燈的人（第十一關：點亮的你）前面要有人擋 */
  function windDo(b, h) {
    const L = G.L, Wd = L.def.wind; if (!Wd) return false;
    if (!b.ground && M(b).air) { nav(b, M(b).air.tx, { tol: 0.06 }); return true; }   // 1/1：跳到一半（跳過水溝）：照原本的落點跳完，不會停在半空掉下去
    const P = L.def.ownLamps ? (h.lit ? h : null) : (G.players.find((q) => q.lamp) || null), g0 = G.gust || {};
    if (!P || P === b) { if (g0.on && cx(b) >= Wd.x0 - 1 && cx(b) <= Wd.x1 && !G.isSheltered(b) && b.ground) { if (!pitAhead(b, 1, 0.35)) press(b, BTN.R); return true; } return false; }   // 沒有要護的燈：風吹的時候頂著風站好
    if (cx(P) < Wd.x0 - 3 || cx(P) > Wd.x1 + 0.5 || Math.abs(feet(P) - feet(b)) > 2) return false;
    const g = G.gust || {}, soon = g.warn || g.on || (g.until != null && g.until < 1.0);
    if (M(b).job && M(b).job.k === 'plate') return false;   // 1/1 風口的壓板門：踩著壓板的那隻照壓板門的分工（壓板旁邊有石頭擋風）
    if (!soon && L.pgates.some((q) => Math.abs(cx(P) - q.c) < 7 && Math.abs(feet(P) - (q.r + 1)) < 3)) return false;   // 沒風、你在壓板門旁邊：先照壓板門的分工
    const team = bots().filter((q) => q !== P && Math.abs(feet(q) - feet(P)) < 1.5 && cx(q) > cx(P) - 6 && cx(q) < cx(P) + 5 && (!L.def.ownLamps || q.lit));
    const rockSafe = (() => { const r0 = Math.floor(P.y + 0.2), r1 = Math.floor(P.y + P.h - 0.2), c0 = Math.floor(P.x + P.w + 0.02), c1 = Math.floor(P.x + P.w + 0.95); for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if (G.solidAt(c, r)) return true; return false; })();
    const shield = rockSafe ? null : [...team].sort((a, c) => Math.abs(cx(a) - cx(P) - 0.95) - Math.abs(cx(c) - cx(P) - 0.95))[0];
    const behind = team.filter((q) => q !== shield).sort((a, c) => cx(c) - cx(a));   // 其他隻排在你後面（被你擋著，自己也不會被吹）
    if (b === shield) {
      const tx = cx(P) + 0.95;
      if (soon) { if (Math.abs(cx(b) - tx) > 0.08) nav(b, tx, { tol: 0.06, overPlayers: true }); const inFront = cx(b) > cx(P) && cx(b) - cx(P) < 1.4; say(b, inFront ? (g.on ? '我擋著，別動' : '風要來了，躲在我後面') : '風要來了，躲到石頭後面', 0.6); return true; }
      if (cx(b) < cx(P) && Math.abs(cx(b) - cx(P)) < 1.5 && P.idle < 0.3) { nav(b, tx, { tol: 0.2, overPlayers: true }); return true; }   // 沒風：走在你前面一點點，風一來就擋得住
      const d = tx - cx(b); if (d > 0.25 || (d < -0.6 && P.idle > 0.5)) { nav(b, tx, { tol: 0.25, overPlayers: true }); return true; }
      if (P.btn & BTN.R) { if (pitAhead(b, 1, 0.3)) nav(b, cx(b) + 3, { tol: 0.2 }); else press(b, BTN.R); }   // 1/1：跟著你往前走，前面是水溝就跳過去（不會直接走下水）
      return true;
    }
    const k = behind.indexOf(b);
    if (k >= 0 && soon) {
      let tx = cx(P) - 0.95 * (k + 1); while (tx > cx(P) - 8 && (() => { const c = Math.floor(tx), fr = Math.round(feet(P)); for (let r = fr; r < G.L.H; r++) if (G.solidAt(c, r)) return false; return true; })()) tx -= 0.95;   // 那一格是水溝：再往後一格
      if (rockSafe && b === behind[0] && !(b.sayT > 0)) say(b, '石頭擋著，別動', 0.6);
      if (Math.abs(cx(b) - tx) > 0.1) nav(b, tx, { tol: 0.08, overPlayers: false }); else if (g.on && !G.isSheltered(b) && !pitAhead(b, 1, 0.35)) press(b, BTN.R);
      if (g.on && b.ground && !G.isSheltered(b) && pitAhead(b, -1, 0.35) && !pitAhead(b, 1, 0.35)) press(b, BTN.R);   // 1/1：隔著水溝、背後就是水：風吹的時候頂著風（不會被吹下水）
      return true;
    }
    if (g.on && cx(b) >= Wd.x0 - 1 && cx(b) <= Wd.x1 && !G.isSheltered(b) && b.ground) { if (!pitAhead(b, 1, 0.35)) press(b, BTN.R); else if (pitAhead(b, -1, 0.3)) press(b, BTN.R); return true; }   // 風吹的時候頂著風站好（不跳、不被吹進後面的水溝）
    return false;
  }
  function darkDo(b, h) {   // 暗夜：前面的木板燈照不到，不要跳過去；叫拿燈的人等一下
    const L = G.L; if (!L.def.dark || !L.planks.length) return false;
    if (!b.ground || M(b).air) return false;
    const dir = cx(h) > cx(b) ? 1 : -1, c = Math.floor(dir > 0 ? b.x + b.w + 0.2 : b.x - 0.2), r = Math.round(feet(b));
    if (!L.plankSet.has(c * 1000 + r) || G.solidAt(c, r)) return false;
    say(b, L.def.ownLamps ? '等等我，前面太暗了' : '燈走慢一點，等我', 1); M(b).darkT = G.t; return true;
  }
  function fireDo(b, h) {
    const L = G.L; if (!L.def.ownLamps) return false;
    const lights = [...G.players.filter((q) => q !== b && q.lit).map((q) => ({ x: cx(q), y: feet(q), q })), ...[...L.fires.map((f) => ({ x: f.x + 0.5, y: f.y + 1 })), ...L.checks.filter((c) => c.lit).map((c) => ({ x: c.x + 0.5, y: c.y + 1 }))].filter((t) => Math.abs(t.x - cx(b)) < 3 || !G.players.some((q) => q !== b && q.lit))];   // 有點亮的夥伴就去找夥伴（不要往回走去找很遠的路燈）
    if (!b.lit) {
      const t = lights.sort((a, c) => Math.abs(a.x - cx(b)) + Math.abs(a.y - feet(b)) * 2 - Math.abs(c.x - cx(b)) - Math.abs(c.y - feet(b)) * 2)[0];
      if (!t) return false;
      { const g = G.gust, Wd = L.def.wind, d = t.x > cx(b) ? 1 : -1; if (g && Wd && (g.warn || g.on || g.until < 0.9) && cx(b) >= Wd.x0 - 2 && cx(b) <= Wd.x1 && pitAhead(b, d, 0.6)) { if (g.on && b.ground && !G.isSheltered(b) && !pitAhead(b, 1, 0.35)) press(b, BTN.R); return true; } }   // 1/1：燈熄了要回去點，可是風要來了、前面是水溝：先站好等風過
      nav(b, t.x, { tol: 0.3, overPlayers: true }); const st0 = b.ground && Math.abs(b.x - M(b).lastX) < 0.004; M(b).fwT = st0 ? (M(b).fwT || 0) + 1 / 60 : 0;
      if (t.q && !t.q.bot && Math.abs(t.x - cx(b)) > 2) say(b, M(b).fwT > 0.8 ? '我的燈熄了，回來幫我點' : '我的燈熄了，等我一下', 1); return true;
    }
    if (!h.lit) { nav(b, cx(h), { tol: 0.3, overPlayers: true }); say(b, '我來幫你點燈', 1); return true; }
    return false;
  }
  function assist(b, h) {
    { const g = G.gust, Wd = G.L.def.wind; if (g && g.on && Wd && b.ground && cx(b) >= Wd.x0 - 1 && cx(b) <= Wd.x1 && !G.isSheltered(b) && pitAhead(b, -1, 0.35) && !pitAhead(b, 1, 0.35)) { press(b, BTN.R); return true; } }   // 1/1：風吹的時候背後就是水溝：先頂著風站好（不管在忙什麼，都不會被吹下水）
    if (fireDo(b, h)) return true;
    if (darkDo(b, h)) return true;
    if (boatDo(b, h)) return true;
    if (liftDo(b, h)) return true;
    if (panDo(b, h)) return true;
    if (windDo(b, h)) return true;
    if (crew && crew.roles.has(b) && b.lamp && !h.lamp) { const r = lampUp(b, h, M(b)); if (r) return true; }   // 分工中燈在它手上：先把燈傳給你
    if (crewDo(b, h)) return true;
    if (b !== lead1) {   // 不是主要幫忙的那隻：不站秤盤（人數才會平）、不搶壓板和墊腳
      const L = G.L; M(b).job = null;
      if (L.panL.length && !G.gateOpen && !L.def.panNeed && cx(h) > Math.min(...L.panL.map((z) => z.x)) - 1) { const mid = (Math.max(...L.panL.map((z) => z.x)) + 1 + Math.min(...L.panR.map((z) => z.x))) / 2; nav(b, mid, { tol: 0.3, overPlayers: true }); say(b, '', 0); return true; }   // 天秤：多出來的電腦站在兩個秤盤中間，不站上去
      if (b.lamp && !h.lamp) { const r = lampUp(b, h, M(b)); if (r !== null) return r; }
      return false;
    }
    const m = M(b), L = G.L, def = L.def, sameLv = Math.abs(feet(b) - feet(h)) < 0.35, J = m.job;
    // 正在當墊腳：你在它頭上、或剛從它頭上跳起來，它不動
    if (J && J.k === 'step') {
      if (h.ground && h.ground.kind === 'player' && h.ground.ref === b) { J.t = 0.9; say(b, '跳！', 0.6); return true; }
      if (!h.ground && Math.abs(cx(h) - cx(b)) < 1.8 && feet(h) < feet(b) + 0.2) { J.t = Math.max(J.t, 0.4); return true; }   // 你跳起來了（要踩上來、或從它頭上跳走）：站好不動
      if (J.t > 0) { J.t -= 1 / 60; return true; }
    }
    // 天秤：你站一邊，它站另一邊；你還沒站上去，它先站左邊（你走過來的那邊），指給你右邊
    if (L.panL.length && !G.gateOpen && !def.panNeed && cx(h) < L.gate.reduce((a, g) => Math.min(a, g.c), 99)) {
      const zone = (zs) => ({ x: zs.reduce((a, z) => a + z.x, 0) / zs.length + 0.5, y: zs[0].y });
      const hL = onZone(h, L.panL, 1.2), hR = onZone(h, L.panR, 1.2);
      const cntL = G.players.filter((q) => q !== b && onZone(q, L.panL, 1.2)).length, cntR = G.players.filter((q) => q !== b && onZone(q, L.panR, 1.2)).length;
      if (cntL !== cntR || (!hL && !hR) || cntL + cntR === 0) {
        const goR = cntR < cntL, side = goR ? L.panR : L.panL, Z = zone(side), other = zone(goR ? L.panL : L.panR);
        if (cntL === cntR && cntL > 0) { m.job = null; return false; }   // 已經平了（多出來的電腦不站上去）
        m.job = { k: 'pan' }; nav(b, Z.x, { tol: 0.3, overPlayers: true });
        if (onZone(b, side, 1.2)) { if (!hL && !hR) { say(b, '你站另一邊的秤盤', 1); ask(other.x, other.y, '站這裡'); } else say(b, '我站這邊', 1); }
        return true;
      }
      if (onZone(b, L.panL, 1.2) || onZone(b, L.panR, 1.2)) { say(b, '站穩別動', 1); return true; }
    }
    // 壓板門
    for (const [gk, need] of Object.entries(L.gateNeed || {})) {
      if (crew && crew.gk === gk) continue;   // 好幾隻分工中：照上面的分工
      const gs = L.pgates.filter((g) => g.k === gk); if (!gs.length) continue;
      const gc = Math.min(...gs.map((g) => g.c)), gRows = gs.map((g) => g.r), gTop = Math.min(...gRows);
      const kinds = [...need], plates = L.plates.filter((z) => kinds.includes(z.k));
      const near = plates.filter((z) => z.x < gc).sort((a, c) => c.x - a.x)[0], far = plates.filter((z) => z.x > gc).sort((a, c) => a.x - c.x)[0];
      // 你過了門、它還在門這邊（例如你踩它的頭翻過門）：叫你踩門後的壓板，門開了它就過來
      if (far && cx(b) < gc && cx(h) > gc + 1.05 && Math.abs(feet(h) - (far.y + 1)) < 0.5 && !(m.job && m.job.k === 'plate' && m.job.gk === gk && !m.job.cross) && Math.abs(feet(b) - (far.y + 1)) < 1.5) {
        if (G.pg[gk]) { nav(b, gc + 1.6, { tol: 0.3 }); say(b, '站著別走，我過去了', 1); if (G.players.some((q) => q !== b && onZone(q, [far], 0.2))) ask(far.x + 0.5, far.y, '站著別走'); return true; }
        if (cx(b) > gc - 3) { say(b, '你踩門後面的壓板，我就過去', 1); ask(far.x + 0.5, far.y, '踩這裡'); nav(b, gc - 0.6, { tol: 0.3 }); return true; }
      }
      if (!near) continue;
      const onNear = onZone(b, [near], 0.2);
      if (m.job && m.job.k === 'plate' && m.job.gk === gk) {
        const past = cx(h) > gc + 1.05, farBy = far && G.players.some((q) => q !== b && onZone(q, [far], 0.2));
        const rockGo = def.gateHold && h.pushing && h.pushing.kind === 'boulder' && G.pg[gk] && Math.abs(cx(h) - gc) < 5;   // 門放開後還開幾秒的關（第二關）：你去推石頭，它就離開壓板來一起推
        if (rockGo || cx(h) < Math.min(near.x - 3, gc - 7.5)) { m.job = null; m.jobDone = gk; return false; }   // 你走回壓板後面很遠：不踩了（12/31：壓板離門很近時，接下工作那一刻就會被取消）
        if (m.job.cross || (past && (farBy || def.gateHold))) {   // 你踩著門後的壓板：它過門；過完之前叫你別走
          m.job.cross = true;
          if (cx(b) > gc + 1.05) { m.job = null; m.jobDone = gk; return false; }
          if (far && !def.gateHold) { say(b, '站著別走，我過去了', 1); ask(far.x + 0.5, far.y, '站著別走'); }
          nav(b, gc + 1.6, { tol: 0.3 }); return true;
        }
        if (!onNear) { nav(b, near.x + 0.5, { tol: 0.12 }); return true; }
        if (past && far) { say(b, '你踩門後面的壓板，我就過去', 1); ask(far.x + 0.5, far.y, '踩這裡'); }
        else say(b, def.gateHold ? '我踩著，門開了！' : '我踩著，你先過門', 1);
        return true;
      }
      if (!G.pg[gk] && m.jobDone !== gk && cx(h) < gc && gc - cx(h) < 7 && cx(h) > near.x - 6 && Math.abs(feet(h) - (near.y + 1)) < 1.5 && Math.abs(feet(b) - (near.y + 1)) < 2.5) {
        if (gRows.length >= 1 && Math.max(...gRows) >= Math.round(feet(h)) - 1) { m.job = { k: 'plate', gk }; nav(b, near.x + 0.5, { tol: 0.12 }); return true; }
      }
    }
    if (m.jobDone && !L.pgates.some((g) => g.k === m.jobDone && cx(h) < g.c + 2)) m.jobDone = null;
    if (m.jobDone && m.jobDone === m.jdK && G.t - m.jdT > 4) m.jobDone = null;   // 1/1：你走回頭又回來（猶豫的新手）：過 4 秒它又會幫你踩壓板
    if (m.jobDone !== m.jdK) { m.jdK = m.jobDone; m.jdT = G.t; }
    // 繩梯：你在繩梯旁邊、繩梯還沒放下來：它去踩壓板；你爬上去之後它才離開
    if (L.ladderPlate.length) {
      const z = L.ladderPlate[0], top = Math.min(...L.ladder.map((q) => q.r));
      if (m.job && m.job.k === 'ladder') {
        const climbing = bots().some((q) => q !== b && feet(q) > top + 0.4 && feet(q) < z.y + 1.5 && cx(q) > z.x - 1.5 && M(q).mode === 'follow');   // 其他電腦還沒爬上去：繼續踩著
        if ((feet(h) <= top + 0.4 && !climbing) || cx(h) < z.x - 4) { m.job = null; m.ladderDone = true; return false; }
        if (feet(h) <= top + 0.4) { say(b, '等它們爬上去', 1); return true; }
        if (!onZone(b, [z], 0.2)) { nav(b, z.x + 0.5, { tol: 0.12 }); return true; }
        say(b, '我踩著，繩梯放下來了', 1); return true;
      }
      if (!G.ladderOn && !m.ladderDone && Math.abs(feet(h) - (z.y + 1)) < 0.4 && cx(h) > z.x + 0.6 && cx(h) - z.x < 8 && sameLv) { m.job = { k: 'ladder' }; nav(b, z.x + 0.5, { tol: 0.12 }); return true; }
      if (feet(h) > z.y + 1.5) m.ladderDone = false;
    }
    // 牆：你跳不上去
    if (h.ground && h.ground.kind !== 'player' && sameLv) {
      const W = wallFor(h, 2);
      if (W) {
        const self = jumpH(h) - 0.15, viaHead = jumpH(h) + 0.8 - 0.15, free = PHYS.jumpH - 0.15, freeHead = PHYS.jumpH + 0.8 - 0.15;
        if (W.h > self && W.h <= viaHead) {   // 踩它的頭就上得去
          const tx = W.c - 0.45; m.job = { k: 'step', t: 0 };
          if (Math.abs(cx(b) - tx) > 0.15) { if (Math.abs(cx(h) - tx) < 0.8 && Math.abs(cx(b) - tx) < 1.6) say(b, '讓我站到牆邊', 0.8); nav(b, tx, { tol: 0.12 }); return true; }
          say(b, '踩我的頭跳上去', 1); return true;
        }
        if (h.lamp && W.h > self && W.h <= freeHead) {   // 拿著燈跳不上去：燈先給它
          m.hand = { c: W.c, y: Math.round(feet(h)) - W.h, h: W.h, t: G.t };
          if (!within(b, h) || Math.abs(cx(b) - cx(h)) > 1.6) { nav(b, cx(h) - 1.0, { tol: 0.3 }); return true; }
          say(b, W.h <= free ? '燈給我，你先跳上去' : '燈給我，你先上去', 1); return true;
        }
      }
    }
    // 燈剛交給它：指給你站到牆頂上等它傳燈（不要一路跳過去，它拿著燈跳不過來）
    if (m.hand && Math.abs(feet(b) - (m.hand.y + m.hand.h)) > 0.4 && b.ground) m.hand = null;   // 它已經不在交燈的那一層（例如跟著你下去了）：不再指你站牆頂
    if (b.lamp && !h.lamp && m.hand && m.hand.h <= PHYS.jumpH - 0.15 && G.t - m.hand.t < 20 && feet(h) > m.hand.y + 0.4 && cx(h) < m.hand.c + 3) {   // 你自己跳得上去的牆才指（太高的牆下面那段會當墊腳）
      say(b, '你跳上去站著，我把燈傳給你', 1); ask(m.hand.c + 0.5, m.hand.y - 1, '站這裡'); return true;
    }
    if (m.hand && (h.lamp || G.t - m.hand.t > 20)) m.hand = null;
    { const r = lampUp(b, h, m); if (r !== null) return r; }
    if (m.job && m.job.k === 'step' && !(h.ground && h.ground.kind === 'player')) { m.job = null; m.stepT = G.t; }
    // 剛當完墊腳、你上去了：馬上叫你拉它（不要等你走遠）
    if (m.stepT && G.t - m.stepT < 8 && feet(b) - feet(h) > jumpH(b) - 0.15 && h.ground && !b.lamp) {
      const others = bots().filter((q) => q !== b && feet(q) - feet(h) > 0.6 && Math.abs(cx(q) - cx(b)) < 2.5);   // 其他電腦還在下面：先讓它們踩你的頭爬上去
      if (others.length) { say(b, '我讓它們踩著上去', 1); return true; }
      const pt = G.pullTargetOf(h); say(b, pt && pt.q === b ? '按「動作」拉我上來！' : '到邊邊按「動作」拉我上來', 1); m.callT = 3; m.reqT = G.t; return true;
    }
    if (m.stepT && G.t - m.stepT >= 8) m.stepT = 0;
    return false;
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
      for (const b of bots()) { const m = M(b); m.job = null; }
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
      out = new Map(); G.botAsk = null;
      if (!G.hints) G.hints = {};
      for (const h of humans()) { if (h.vy < -6) leaderJ.set(h.id, 0.8); else leaderJ.set(h.id, Math.max(0, (leaderJ.get(h.id) || 0) - dt)); }
      const bs = bots(); if (!bs.length || !G.L || G.phase !== 'play') { for (const b of bs) G.setInput(b.id, 0); return; }
      { const h0 = humans()[0]; lead1 = h0 ? primary(h0) : null; crew = h0 ? crewPlan(h0) : null; pan = h0 ? panPlan(h0) : null; if (h0) liftPlan(h0); }
      for (const b of bs) {
        const m = M(b); m.aT -= dt; if (m.nudgeT > 0) m.nudgeT -= dt; if (m.sayT > 0) { m.sayT -= dt; if (m.sayT <= 0) G.hints[b.id] = ''; }
        if (b.pull) { const by = G.players.find((q) => q.id === b.pull.by); if (by && !by.bot && m.mode !== 'follow') { m.mode = 'follow'; m.lead = by.id; G.events.push({ k: 'cmd', mode: 'follow', from: by.id, auto: true }); } continue; }   // 12/26 你把它拉上來：它就跟著你（不會走回原來站的地方）
        const h = leaderOf(b); if (!h) continue;
        if (auto(b, h)) continue;
        if (m.mode === 'stay') stay(b, h); else if (m.mode === 'catch') catchLamp(b, h); else if (!assist(b, h)) follow(b, h);
      }
      for (const b of bs) { G.setInput(b.id, out.get(b.id) || 0); const m = M(b); m.lastX = b.x; }
    },
    forget(id) { mem.delete(id); if (G.hints) delete G.hints[id]; },
    reset() { for (const m of mem.values()) { m.mode = 'follow'; m.air = null; m.job = null; m.jobDone = null; m.ladderDone = false; } last = null; G.botAsk = null; },
  };
}
