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
      if (G.players.some((q) => q !== p && Math.abs(cx(q) - cx(p)) < 0.85 && feet(q) <= p.y + 0.3 && feet(q) > p.y - 2.5 && (!q.ground || (q.ground.kind === 'player' && q.ground.ref === p)))) return false;   // 12/27 頭上有人（正要落下來、或站在它頭上）：先等，不然一跳就被壓回水溝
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
    { const L = G.L; if (G.doorOpen && L.doorX > 0 && cx(h) > L.doorX + 1 && b.x < L.doorX + 1.02 && cx(b) > L.doorX - 6) { nav(b, L.doorX + 1.5, { tol: 0.1, overPlayers: true }); if (b.x < L.doorX + 1.02 && b.ground && cx(b) > L.doorX + 0.6) press(b, BTN.R | BTN.J); return; } }   // 12/27 門開了、你進門了：它也整隻走進門裡（人多擠不下就跳到夥伴頭上）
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
    const L = G.L; if (L.panL.length && !G.gateOpen) { const px = Math.min(...L.panL.map((z) => z.x)) + 2; return [...fs].sort((a, c) => Math.abs(cx(a) - px) - Math.abs(cx(c) - px))[0]; }   // 天秤：離左邊秤盤最近的那隻去站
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
      const behind = G.players.filter((q) => cx(q) < gc && cx(q) > gc - 9 && !q.pull), across = G.players.filter((q) => cx(q) > gc + 1.05 && cx(q) < gc + 12 && !q.pull);
      if (!behind.length) continue;
      if (!(cx(h) > gc - 7 && cx(h) < gc + 12)) continue;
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
  function assist(b, h) {
    if (crew && crew.roles.has(b) && b.lamp && !h.lamp) { const r = lampUp(b, h, M(b)); if (r) return true; }   // 分工中燈在它手上：先把燈傳給你
    if (crewDo(b, h)) return true;
    if (b !== lead1) {   // 不是主要幫忙的那隻：不站秤盤（人數才會平）、不搶壓板和墊腳
      const L = G.L; M(b).job = null;
      if (L.panL.length && !G.gateOpen && cx(h) > Math.min(...L.panL.map((z) => z.x)) - 1) { const mid = (Math.max(...L.panL.map((z) => z.x)) + 1 + Math.min(...L.panR.map((z) => z.x))) / 2; nav(b, mid, { tol: 0.3, overPlayers: true }); say(b, '', 0); return true; }   // 天秤：多出來的電腦站在兩個秤盤中間，不站上去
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
    if (L.panL.length && !G.gateOpen && cx(h) < L.gate.reduce((a, g) => Math.min(a, g.c), 99)) {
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
        if (rockGo || cx(h) < near.x - 3) { m.job = null; m.jobDone = gk; return false; }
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
      { const h0 = humans()[0]; lead1 = h0 ? primary(h0) : null; crew = h0 ? crewPlan(h0) : null; }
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
