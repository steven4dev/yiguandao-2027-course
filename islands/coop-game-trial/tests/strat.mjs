/* 同心島・12/25 打樣關卡（第一～四關）的「會玩的」模擬玩家
   levels.test.mjs 的 STRAT 用這裡的新關卡玩法；照合作的方法玩，用來確認 1～6 個人都過得去、量過關時間。
   小工具：smart 往右走（擋住就跳、前面是水溝就跳）、relay 一路往右傳燈。 */
import { BTN, PHYS } from '../coop.js';

const DT = 1 / 60;
export const cx = (p) => p.x + p.w / 2;
const feet = (p) => p.y + p.h;
/* 像真人的模擬玩家手會慢半拍（humans.mjs 設 G.__lead）；真人會看著畫面「提早」按，所以用預測的位置來決定什麼時候跳、什麼時候停 */
const lead = (p) => (p.__lead || 0);
const px = (p) => cx(p) + (p.vx || 0) * lead(p);

/* 腳前面是不是水溝（往下一直到最底都沒有地） */
export function pitAhead(G, p, dir = 1, look = 0.35) {
  const o = (p.vx || 0) * lead(p), c = Math.floor(dir > 0 ? p.x + o + p.w + look : p.x + o - look), r0 = Math.floor(feet(p) + 0.05);
  for (let r = r0; r < G.L.H; r++) if (G.solidAt(c, r)) return false;
  return true;
}
/* 往右走：被擋住就跳、前面是水溝就在邊緣起跳；跳的時候一直按著跳 */
export function smart(G, B, p, dir = 1) {
  const m = B.M(p); B.press(p, dir > 0 ? BTN.R : BTN.L);
  if (m.jt > 0) { B.press(p, BTN.J); m.jt -= DT; m.stuck = 0; return; }
  if (p.ground && pitAhead(G, p, dir, 0.12)) { m.jt = 0.4; return; }
  if (p.ground && Math.abs(p.x - m.lastX) < 0.002) m.stuck += DT; else m.stuck = 0;
  if (m.stuck > 0.08) { m.jt = 0.35; m.stuck = 0; }
}
export function go(G, B, p, x, tol = 0.15) {   // 走到 x（往右時會跳水溝、跳台階；往左一樣）
  const d = x - px(p); if (Math.abs(x - cx(p)) <= tol || Math.abs(d) <= tol) return Math.abs(x - cx(p)) <= tol + 0.05;
  smart(G, B, p, d > 0 ? 1 : -1); return false;
}
/* 跳到某一根石柱上：在地上就起跳，空中對準目標（過頭就往回拉），jh 秒按住跳（短跳、長跳） */
export function hop(G, B, p, tx, jh = 0.3) {
  const m = B.M(p);
  if (p.ground) { if (Math.abs(cx(p) - tx) < 0.3) { m.hopJ = 0; m.hopTx = null; return true; } if (!m.hopping) { m.hopping = true; m.hopW = 0; m.hopJ = jh; m.hopTx = tx; B.press(p, BTN.J | (tx > cx(p) ? BTN.R : BTN.L)); return false; } m.hopW = (m.hopW || 0) + DT; if (m.hopW < 0.12 + (p.__lead || 0)) { B.press(p, BTN.J | (tx > cx(p) ? BTN.R : BTN.L)); return false; } m.hopping = false; m.hopTx = null; return false; }   // 手慢半拍的人：按住等跳起來，不要一按一放
  m.hopping = true; if (m.hopTx != null) tx = m.hopTx; if (m.hopJ > 0) { B.press(p, BTN.J); m.hopJ -= DT; }
  const d = tx - px(p); if (d > 0.1) B.press(p, BTN.R); else if (d < -0.1) B.press(p, BTN.L);
  return false;
}
export function walk(G, B, p, x, tol = 0.15) {   // 只走不跳（當墊腳、站壓板的人）
  const d = x - px(p); if (Math.abs(x - cx(p)) <= tol || Math.abs(d) <= tol) return Math.abs(x - cx(p)) <= tol + 0.05; B.press(p, d > 0 ? BTN.R : BTN.L); return false;
}
export function getLamp(G, B) {
  const l = G.lamp; if (l.holder != null || l.gone) return null;
  const p = [...G.players].sort((a, b) => Math.hypot(cx(a) - l.x, a.y - l.y) - Math.hypot(cx(b) - l.x, b.y - l.y))[0];
  if (go(G, B, p, l.x + l.w / 2, 0.4) && p.ground) B.tapA(p);
  return p;
}
const holderOf = (G) => G.players.find((p) => p.lamp) || null;
/* 排隊跳水溝：一次一個人跳（前一個人跳過去了下一個才跳），沒輪到的人在 waitX 左邊排隊；拿燈的人最後跳 */
export function crossPit(G, B, list, waitX, doneX) {
  const todo = list.filter((p) => cx(p) < doneX).sort((a, b) => b.x - a.x);
  todo.forEach((p, i) => { if (i === 0) smart(G, B, p); else go(G, B, p, waitX - 0.9 * i - 0.5, 0.2); });   // 排第一個的人直接跑過去跳（之前先停在溝邊，手慢的人會走過頭又退回來、倒退著起跳）
  return todo.length;
}

/* 一路往右傳燈：拿燈的人被擋住、上面有人就傳；沒拿燈的人比拿燈的人高一階就停下來等著接；被叫回去接燈就回去 */
export function relay(G, B, list = G.players, stopX = 1e9) {
  const h = holderOf(G);
  for (const p of list) {
    const m = B.M(p);
    if (p.lamp) {
      const up = G.players.some((q) => q !== p && q.y < p.y - 1 && Math.hypot(q.x - p.x, q.y - p.y) < PHYS.reach - 0.1);
      if (up && p.ground && m.stuck > 0.05) { B.tapA(p); continue; }
      m.stuckLong = p.ground && Math.abs(p.x - m.lastX) < 0.01 ? (m.stuckLong || 0) + DT : 0;
      if (m.stuckLong > 2.5 && !G.call) { B.tapA(p); m.stuckLong = 0; continue; }
      if (cx(p) >= stopX) continue;
      smart(G, B, p); continue;
    }
    if (G.call && G.call.to === p.id && h) { if (p.y > h.y - 0.5) smart(G, B, p); else go(G, B, p, cx(h) + 1.2, 0.3); continue; }
    const hy = h ? (h.ground ? h.y : (m.gyH ?? h.y)) : 0; if (h && h.ground) m.gyH = h.y;
    if (h && p.ground && p.y < hy - 1.5 && cx(p) > cx(h) && cx(p) - cx(h) < 3) continue;   // 已經比拿燈的人高一階：站著等接燈
    if (cx(p) >= stopX) continue;
    if (h && cx(p) - cx(h) > 3.2 && p.ground) { go(G, B, p, cx(h) + 1.6, 0.4); continue; }   // 跑太前面了：回來等拿燈的人（真人看到燈沒跟上來會回頭）
    smart(G, B, p);
  }
}
/* 拉一把：上面的人走到邊上，對下面的人按「動作」 */
function puller(G, B, p, target, edgeX, side = -1) {
  const t = p.ground && G.pullTargetOf(p); if (t && t.q === target) { B.tapA(p); return; }   // 拉得到就拉（手慢的人不用站到剛剛好的位置）
  go(G, B, p, edgeX, 0.12 + (p.__lead || 0) * 0.5);
}

export const NEW = {
  /* 第一關：水溝 → 3 格高平台（踩頭上去、燈傳上去、最後一人被拉上去）→ 壓板放繩梯 → 繩梯上頂層（踩壓板的人被拉上去）→ 門 */
  ladder(G, B) {
    if (getLamp(G, B)) return;
    const n = G.players.length; if (n === 1) { relay(G, B); return; }
    if (G.players.some((p) => cx(p) < 10.2)) { const left = crossPit(G, B, G.players, 7.3, 10.2); for (const p of G.players) if (cx(p) >= 10.2) go(G, B, p, 11.5 + G.players.indexOf(p) * 0.9, 0.4); if (left) return; }
    const below = G.players.filter((p) => feet(p) > 9.5 && cx(p) < 17.2), mid = G.players.filter((p) => feet(p) <= 9.5 && feet(p) > 6.5), top = G.players.filter((p) => feet(p) <= 6.5);
    const h = holderOf(G);
    if (below.length) {   // 第一段：上平台（踩墊腳的頭上去、燈傳上去、最後一人被拉上去）
      const bh = below.find((p) => p.lamp);
      const mm = B.mem || (B.mem = {});
      if (!mm.base || !below.includes(mm.base) || (bh && mm.base !== bh) || (mm.base.ground && mm.base.ground.kind === 'player')) mm.base = bh || [...below].sort((a, b) => (!!(a.ground && a.ground.kind === 'player') - !!(b.ground && b.ground.kind === 'player')) || (b.x - a.x))[0];
      const base = mm.base;   // 墊腳的人選定就不換
      const atWall = walk(G, B, base, 16.6, 0.12);
      const onHead = below.some((q) => q.ground && q.ground.kind === 'player' && q.ground.ref === base);
      const recv = mid.filter((q) => !q.lamp && q.ground && q.ground.kind === 'tile').sort((a, b) => a.x - b.x)[0];
      const crowd = below.some((q) => q !== base && Math.hypot(q.x - base.x, q.y - base.y) <= PHYS.reach && q.y < base.y - 0.3);
      if (bh && recv && !onHead && !crowd && Math.hypot(recv.x - base.x, recv.y - base.y) <= PHYS.reach && base.ground) B.tapA(base);
      for (const q of mid) {
        if (bh && q === recv) go(G, B, q, 17.45, 0.1);
        else if (below.length === 1 && !bh && q === (recv || mid[0])) puller(G, B, q, base, 17.45);
        else go(G, B, q, 19.5 + mid.indexOf(q) * 0.9, 0.3);
      }
      const climbers = below.filter((q) => q !== base);
      const busy = climbers.find((q) => !q.ground || q.ground.kind === 'player');
      climbers.forEach((q, i) => {
        if (busy && q !== busy) { go(G, B, q, 14.6 - i * 0.6, 0.3); return; }
        if (!atWall) { go(G, B, q, 14.4, 0.3); return; }
        if (q.ground && q.ground.kind === 'player') { smart(G, B, q); return; }
        if (cx(q) < 15.3) go(G, B, q, 15.4, 0.1); else smart(G, B, q);
      });
      return;
    }
    if (mid.length) {   // 第二段：壓板、繩梯
      const keeper = mid.length === 1 && !mid[0].lamp ? mid[0] : (mid.filter((p) => !p.lamp).sort((a, b) => a.x - b.x)[0] || null);
      const others = G.players.filter((p) => p !== keeper);
      if (keeper && others.every((q) => feet(q) <= 6.5)) {   // 大家都上去了：踩壓板的人走到牆邊，上面的人拉他
        go(G, B, keeper, 27.4, 0.1 + (keeper.__lead || 0) * 0.4);
        const pu = [...top].sort((a, b) => a.x - b.x)[0];
        if (Math.abs(cx(keeper) - 27.4) < 0.3 + (keeper.__lead || 0) && keeper.ground) puller(G, B, pu, keeper, 28.45); else go(G, B, pu, 29.5, 0.3);   // 手慢的人站不到剛剛好的位置：差不多就拉
        for (const q of top) if (q !== pu) go(G, B, q, 32 + top.indexOf(q), 0.3);
        return;
      }
      if (keeper) walk(G, B, keeper, 21.5, 0.1);
      for (const q of others) { if (feet(q) <= 6.5) { go(G, B, q, 31 + others.indexOf(q) * 0.9, 0.3); continue; } if (G.ladderOn) smart(G, B, q); else go(G, B, q, 23.5 - others.indexOf(q) * 0.5, 0.3); }
      return;
    }
    relay(G, B);
  },

  /* 第二關：大家把第一顆石頭推進水溝 → 跳過剩下的兩格水 → 踩壓板開門 5 秒，一起把第二顆石頭推出去、推到高牆邊 → 燈一階一階傳上去 */
  boulder(G, B) {
    if (getLamp(G, B)) return;
    const n = G.players.length; if (n === 1) { relay(G, B); return; }
    const [b1, b2] = G.L.boulders;
    if (!b1.inPit) {
      for (const p of G.players) { if (cx(p) > b1.x) go(G, B, p, b1.x - 2.5); else B.press(p, BTN.R); }
      return;
    }
    const left = G.players.filter((p) => cx(p) < 16.5);
    if (left.length) { for (const p of G.players) { if (cx(p) < 16.5) smart(G, B, p); else go(G, B, p, 18 + G.players.indexOf(p) * 0.3, 0.6); } return; }
    if (b2.x < 26) {
      const m = B.mem || (B.mem = {});
      if (!G.pg.X) {   // 先有人踩一下壓板，大家排到石頭左邊
        const st = [...G.players].sort((a, b) => a.x - b.x)[0];
        go(G, B, st, 18.5, 0.15);
        for (const p of G.players) if (p !== st) go(G, B, p, 20.5 - G.players.indexOf(p) * 0.85, 0.3);
        return;
      }
      for (const p of G.players) { if (cx(p) > b2.x + 1) { go(G, B, p, b2.x + 4, 0.5); continue; } B.press(p, BTN.R); }   // 門開著：一起推
      return;
    }
    if (b2.x < 27.9) { for (const p of G.players) { if (cx(p) > b2.x + 1) { if (cx(p) < b2.x + 3) go(G, B, p, b2.x - 1); continue; } B.press(p, BTN.R); } return; }   // 推到牆邊
    // 石頭在牆邊了：門關著也沒關係（人跳得過），拿燈的人還在門左邊就傳過去
    const h = holderOf(G);
    if (h && cx(h) < 24.5) {
      const q = G.players.filter((p) => p !== h).sort((a, b) => a.x - b.x)[0];
      if (cx(q) < 25.2) { go(G, B, q, 25.6, 0.2); } else go(G, B, q, 25.4, 0.3);
      go(G, B, h, 23.2, 0.15); if (Math.hypot(q.x - h.x, q.y - h.y) < PHYS.reach - 0.1 && h.ground && !G.pg.X) B.tapA(h);
      for (const p of G.players) if (p !== h && p !== q) go(G, B, p, 26 + G.players.indexOf(p) * 0.4, 0.4);
      if (G.pg.X) smart(G, B, h);
      return;
    }
    relay(G, B);
  },

  /* 第三關：一階一階傳上去（燈在同一人手上 10 秒會熄），過水裡的石柱時在第一根柱子上把燈傳給第二根柱子上的人 */
  relay(G, B) {
    if (getLamp(G, B)) return;
    const n = G.players.length; if (n === 1) { relay(G, B); return; }
    const h = holderOf(G), mm = B.mem || (B.mem = {});
    const onHi = (p) => cx(p) > 38.7 && cx(p) < 39.9 && feet(p) < 9.3 && p.ground;    // 高石柱（37 欄，頂 9）
    const onLo = (p) => cx(p) > 36.8 && cx(p) < 39.0 && feet(p) < 11.3 && feet(p) > 10.7 && p.ground;   // 水裡的石台（37、38 欄，頂 11）
    const across = (p) => cx(p) > 42.6 || (cx(p) > 41.8 && feet(p) > 11.5);
    const onTop = (p) => feet(p) <= 4.1;
    // 一個人過水：岸邊 → 矮石柱 → 高石柱 → 對岸（空中照起跳時定的目標）
    const water = (p, stopHi = false) => {
      const m = B.M(p); if (!p.ground && m.hopTx != null) return hop(G, B, p, m.hopTx);
      if (across(p)) return true; if (onHi(p)) return stopHi ? true : hop(G, B, p, 43.2, 0.2); if (onLo(p)) return hop(G, B, p, 39.45, 0.4);
      smart(G, B, p); return false;   // 12/25：石台前那格不是水了，走過去跳一階就上石台
    };
    if (G.respawned !== mm.seenDeaths) { mm.seenDeaths = G.respawned; mm.ws = 0; }
    if (!mm.ws && h && (cx(h) > 20.5 && onTop(h) || cx(h) > 24.5) && cx(h) < 36) { mm.ws = 1; mm.H = h; mm.C = G.players.filter((p) => p !== h).sort((a, b) => b.x - a.x)[0]; }
    if (mm.ws === 1) {   // 一個人先跳到高石柱等；拿燈的人在岸上等
      const { H, C } = mm, rest = G.players.filter((p) => p !== H && p !== C);
      water(C, true);
      const hh = G.players.find((p) => p.lamp) || H; mm.H = hh;   // 等的時候燈可能傳給旁邊的人
      if (cx(hh) < 33.8) go(G, B, hh, 33.8, 0.3);
      if (G.lamp.handT > 15) { const q = rest.find((p) => p !== hh && Math.hypot(p.x - hh.x, p.y - hh.y) < PHYS.reach - 0.1); if (q) B.tapA(hh); }
      rest.forEach((p, i) => { if (p === hh) return; if (cx(p) < 31) go(G, B, p, 32.6 - i * 0.9, 0.3); else walk(G, B, p, 32.6 - i * 0.9, 0.2); });
      if (onHi(C)) mm.ws = 2;
      return;
    }
    if (mm.ws === 2) {   // 拿燈的人跳到矮石柱，把燈傳給高石柱上的人
      const { C } = mm, H = G.players.find((p) => p.lamp) || mm.H; mm.H = H;
      const rest = G.players.filter((p) => p !== H && p !== C);
      if (C.lamp) { mm.ws = 3; return; }
      if (onLo(H)) B.tapA(H); else water(H);
      rest.forEach((p, i) => { if (cx(p) < 31) go(G, B, p, 32.6 - i * 0.9, 0.3); else walk(G, B, p, 32.6 - i * 0.9, 0.2); });
      return;
    }
    if (mm.ws === 3) {   // 燈過水了：拿燈的人跳到對岸等，其他人一個一個跳過去
      const left = G.players.filter((p) => !across(p)).sort((a, b) => (b.lamp - a.lamp) || (b.x - a.x));
      if (!left.length) { mm.ws = 4; return; }
      const busyHi = G.players.some((q) => onHi(q) || (!q.ground && B.M(q).hopTx === 39.45)), busyLo = G.players.some((q) => onLo(q) || (!q.ground && B.M(q).hopTx === 37.5));
      left.forEach((p, i) => {
        const m = B.M(p);
        if (i === 0 || (!p.ground && m.hopTx != null)) { water(p); return; }
        if (onHi(p)) { water(p); return; }
        if (onLo(p)) { if (!busyHi) water(p); return; }
        if (onTop(p) || cx(p) < 31) { relay(G, B, [p], 32); return; }
        if (!busyLo && left.filter((q) => cx(q) > cx(p) && cx(q) < 36).length === 0) water(p); else walk(G, B, p, 34.4 - i * 0.9, 0.2);
      });
      for (const p of G.players) if (across(p)) { if (G.doorOpen && p.x >= G.L.doorX + 1) walk(G, B, p, G.L.doorX + 1.6 + G.players.indexOf(p) * 0.4, 0.2); else if (p.lamp || G.doorOpen) smart(G, B, p); else walk(G, B, p, 45 + G.players.indexOf(p) * 0.7, 0.3); }
      return;
    }
    if (h && G.lamp.handT > 16) {   // 快熄了：傳給旁邊的人
      const q = G.players.filter((p) => p !== h).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0];
      if (q && Math.hypot(q.x - h.x, q.y - h.y) < PHYS.reach - 0.1) { B.tapA(h); return; }
      if (q) go(G, B, q, cx(h) + 0.9, 0.3);
    }
    relay(G, B);
  },

  /* 第四關：門一（兩邊都有壓板）→ 水溝 → 門二（壓板在門後：疊人翻過去踩）→ 門三（4 人以上兩塊壓板同時踩）→ 門 */
  plates(G, B) {
    if (getLamp(G, B)) return;
    const n = G.players.length; if (n === 1) { relay(G, B); return; }
    const P = G.players, h = holderOf(G), m = B.mem || (B.mem = {});
    const lane = (p) => (cx(p) < 12 ? 0 : cx(p) < 33 ? 1 : cx(p) < 46 ? 2 : 3);
    const minLane = Math.min(...P.map(lane));
    if (minLane === 0) {   // 門一：留一個沒拿燈的人踩近的壓板，其他人過門；第一個過去的人踩遠的壓板
      const keeper = P.filter((p) => lane(p) === 0 && !p.lamp).sort((a, b) => a.x - b.x)[0] || P.find((p) => lane(p) === 0);
      const crossed = P.filter((p) => lane(p) >= 1);
      if (P.filter((p) => lane(p) === 0).length === 1 && crossed.length) {   // 只剩踩壓板的人：遠的壓板有人站，他就走過來
        const far = crossed.sort((a, b) => a.x - b.x)[0]; go(G, B, far, 16.5, 0.12);
        for (const q of crossed) if (q !== far) go(G, B, q, 18 + crossed.indexOf(q) * 0.5, 0.3);
        if (G.pg.X) smart(G, B, keeper); else go(G, B, keeper, 10, 0.3);
        return;
      }
      go(G, B, keeper, 8.5, 0.12);
      for (const q of P) if (q !== keeper) { if (lane(q) === 0 && !G.pg.X) go(G, B, q, 10.5, 0.4); else go(G, B, q, 18.5 - P.indexOf(q) * 0.3, 0.4); }
      return;
    }
    if (minLane === 1) {   // 水溝、門二
      const all = P.filter((p) => cx(p) < 22.5);
      if (all.length) { for (const p of P) { if (cx(p) < 22.5) smart(G, B, p); else go(G, B, p, 26 + P.indexOf(p) * 0.6, 0.3); } return; }
      const beyond = P.filter((p) => cx(p) > 34);
      if (!beyond.length && !G.pg.Y) {   // 疊人：一個人站在門邊當墊腳，另一個人（沒拿燈）踩頭翻過去
        const mm2 = B.mem2 || (B.mem2 = {});
        if (!mm2.base || cx(mm2.base) > 33.2) { const byX = [...P].sort((a, b) => b.x - a.x); mm2.base = byX[0].lamp || byX.length < 2 ? byX[0] : (byX.find((p) => p.lamp) && byX[0] !== byX.find((p) => p.lamp) ? byX[0] : byX[0]); mm2.climber = byX.filter((p) => p !== mm2.base && !p.lamp)[0] || byX[1]; }
        const base = mm2.base, climber = mm2.climber;   // 最前面的人當墊腳（不跳），第二前面、沒拿燈的人翻過去
        const atWall = walk(G, B, base, 32.6, 0.12);
        { let k = 0; for (const q of P) if (q !== base && q !== climber) go(G, B, q, 27.5 - (k++) * 0.85, 0.3); }
        if (!atWall) { go(G, B, climber, 30, 0.3); return; }
        if (climber.ground && climber.ground.kind === 'player') { smart(G, B, climber); return; }
        if (!climber.ground && feet(climber) < 9.8) { B.press(climber, BTN.R | BTN.J); return; }
        if (cx(climber) < 31.3) go(G, B, climber, 31.4, 0.1); else smart(G, B, climber);
        return;
      }
      if (beyond.length) {
        const st = beyond.sort((a, b) => a.x - b.x)[0]; go(G, B, st, 37.5, 0.12);
        const rest = P.filter((p) => cx(p) < 34);
        for (const q of rest) if (G.pg.Y) smart(G, B, q); else go(G, B, q, 31.5, 0.4);
        for (const q of beyond) if (q !== st) go(G, B, q, 39 + beyond.indexOf(q) * 0.5, 0.3);
        if (!rest.length) for (const q of P) go(G, B, q, 39 + P.indexOf(q) * 0.5, 0.4);
        return;
      }
      for (const p of P) smart(G, B, p);
      return;
    }
    if (minLane === 2) {   // 門三：需要的壓板都要有人站
      const need = [...(G.L.gateNeed.Z || 'z')], plateX = { z: 41.5, w: 43.5 }, farX = { z: 49.5, w: 51.5 };
      const here = P.filter((p) => lane(p) === 2), crossed = P.filter((p) => lane(p) === 3);
      const keepers = here.filter((p) => !p.lamp).sort((a, b) => a.x - b.x).slice(0, need.length);
      if (keepers.length < need.length) keepers.push(...here.filter((p) => p.lamp));
      if (here.length === keepers.length && crossed.length >= need.length) {   // 只剩踩壓板的人：過去的人站遠的壓板
        crossed.sort((a, b) => a.x - b.x).forEach((q, i) => { if (i < need.length) go(G, B, q, farX[need[i]], 0.12); else go(G, B, q, 53.2, 0.3); });
        for (const k of keepers) { if (G.pg.Z) smart(G, B, k); else go(G, B, k, 44.5, 0.4); }
        return;
      }
      keepers.forEach((k, i) => go(G, B, k, plateX[need[i]], 0.12));
      for (const q of here) if (!keepers.includes(q)) { if (G.pg.Z) smart(G, B, q); else go(G, B, q, 45, 0.4); }
      for (const q of crossed) go(G, B, q, 47.2 + crossed.indexOf(q) * 0.4, 0.2);
      return;
    }
    relay(G, B);
  },
};

