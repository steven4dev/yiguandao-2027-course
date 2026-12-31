/* 同心島・薪火相傳｜關卡模擬測試（不用瀏覽器）
   執行：node islands/coop-game/tests/levels.test.mjs
   每一關、1～6 個人，用簡單的電腦小燈靈照「合作」的方法玩，檢查每關都過得去、
   也檢查一個人自己不能偷吃步（第一關沒繩梯跳不上牆、第三關拿燈跳不上兩格、第四關天秤不平門不開⋯） */
import assert from 'node:assert/strict';
import { createGame, LEVELS, BTN, MAXP, needToPush, BAL_HOLD } from '../coop.js';
import { NEW } from './strat.mjs';
import './crew.mjs';   // 12/31 第五～十一關：新手＋電腦夥伴

let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.stack || e).split('\n').slice(0, 4).join('\n  ')); } };
const DT = 1 / 60;

export function newGame(n, level) {
  const G = createGame({ viewW: 24.9 });
  for (let i = 0; i < n; i++) G.addPlayer(i, '#fff', 'P' + i);
  G.startLevel(level); G.events.length = 0; if (globalThis.__coopHook) globalThis.__coopHook(G); return G;
}
const cx = (p) => p.x + p.w / 2;

/* 電腦小燈靈的小動作 */
export function bot(G) {
  const mem = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, jt: 0, aT: 0 }); return mem.get(p.id); };
  const out = new Map();
  const press = (p, b) => out.set(p.id, (out.get(p.id) || 0) | b);
  const walkTo = (p, x, tol = 0.15) => { const d = x - cx(p); if (d > tol) press(p, BTN.R); else if (d < -tol) press(p, BTN.L); return Math.abs(d) <= tol; };
  // 往右走，被擋住就跳（爬台階、跳上別人的頭）
  const climbRight = (p) => {
    const m = M(p); press(p, BTN.R);
    if (m.jt > 0) { press(p, BTN.J); m.jt -= DT; m.stuck = 0; return; }   // 跳的時候按住跳鍵
    if (p.ground && Math.abs(p.x - m.lastX) < 0.002) m.stuck += DT; else m.stuck = 0;
    if (m.stuck > 0.08) { m.jt = 0.35; m.stuck = 0; }   // 下一拍才按（中間放開一拍，才算新的一次跳）
  };
  const tapA = (p) => { const m = M(p); if (m.aT <= 0) { press(p, BTN.A); m.aT = 0.25; } };
  return {
    out, M, press, walkTo, climbRight, tapA,
    begin() { out.clear(); for (const p of G.players) { const m = M(p); m.aT -= DT; } },
    end() { for (const p of G.players) { G.setInput(p.id, out.get(p.id) || 0); const m = M(p); m.lastX = p.x; if (p.ground) m.gy = p.y; } },
  };
}

/* 拿心燈：最靠近心燈、還沒拿的人去拿 */
function fetchLamp(G, B) {
  const l = G.lamp; if (l.holder != null || l.gone) return null;
  const p = [...G.players].sort((a, b) => Math.abs(cx(a) - l.x) - Math.abs(cx(b) - l.x))[0];
  if (B.walkTo(p, l.x + l.w / 2, 0.4) && p.ground) B.tapA(p);
  return p;
}
/* 接力往右：拿燈的人被擋住就把燈傳給上面的夥伴；沒拿燈的人最多比拿燈的人高一階就等著接 */
function relayRight(G, B) {
  const holder = G.players.find((p) => p.lamp);
  for (const p of G.players) {
    if (p.lamp) {
      const m = B.M(p);
      const up = G.players.filter((q) => q !== p && q.y < p.y - 1 && Math.hypot(q.x - p.x, q.y - p.y) < 3.1);
      if (up.length && p.ground && m.stuck > 0.05) { B.tapA(p); continue; }
      m.stuckLong = p.ground && Math.abs(p.x - m.lastX) < 0.01 ? (m.stuckLong || 0) + DT : 0;
      if (m.stuckLong > 2.5 && !G.call) { B.tapA(p); m.stuckLong = 0; continue; }   // 卡住了：按「拿燈傳燈」叫人回來
      B.climbRight(p); continue;
    }
    if (G.call && G.call.to === p.id && holder) { if (p.y > holder.y - 0.5) B.climbRight(p); else B.walkTo(p, cx(holder) + 1.2, 0.3); continue; }   // 被叫了：比拿燈的人低就往上爬，高就走回去接燈
    const hy = holder ? (holder.ground ? holder.y : (B.M(holder).gy ?? holder.y)) : 0;
    if (holder && p.ground && p.y < hy - 1.5 && cx(p) > cx(holder)) { B.walkTo(p, cx(p)); continue; }   // 已經比拿燈的人高一階：站著等接燈
    B.climbRight(p);
  }
}

export const STRAT = {
  ladder(G, B) {
    if (fetchLamp(G, B)) return;
    const n = G.players.length;
    if (n > 1 && !G.ladderOn) {
      const base = G.players.find((p) => p.lamp) || G.players[0];
      const climber = G.players.filter((p) => p !== base).sort((a, b) => b.x - a.x)[0];
      const atWall = B.walkTo(base, 21.5, 0.12);
      for (const q of G.players) if (q !== base && q !== climber) B.walkTo(q, 8 + G.players.indexOf(q) * 0.9);
      if (climber.ground && climber.y < 9) { B.walkTo(climber, 25.6, 0.2); return; }   // 上到牆頂：去踩開關
      if (!climber.ground && climber.y < 10.3) { B.press(climber, BTN.R | BTN.J); return; }   // 空中：按住跳、往牆頂靠
      if (!atWall) { B.walkTo(climber, 17); return; }
      if (climber.ground && climber.ground.kind === 'player') { B.climbRight(climber); return; }
      if (cx(climber) < 19.4) { B.walkTo(climber, 19.6); return; }
      B.press(climber, BTN.R | BTN.J); return;
    }
    relayRight(G, B);
  },
  boulder(G, B) {
    if (fetchLamp(G, B)) return;
    const b = G.L.boulders[0], n = G.players.length;
    if (n > 1 && b.x < 20.95) {   // 大家到石頭左邊一起推
      const xs = [...G.players].sort((p, q) => q.x - p.x);
      for (const p of xs) { if (cx(p) > b.x) { B.walkTo(p, b.x - 3); continue; } B.press(p, BTN.R); }
      return;
    }
    relayRight(G, B);
  },
  relay(G, B) { if (fetchLamp(G, B)) return; relayRight(G, B); },
  balance(G, B) {
    if (fetchLamp(G, B)) return;
    if (!G.gateOpen) {
      // 12/24 起畫面和手機會告訴每個人該站哪邊（「還要 1 人」「你這邊太重」），模擬玩家照提示：一開始各自認定一邊，被擠開或亂跑了會回到自己那邊
      const L = G.L, n = G.players.length, m = B.mem || (B.mem = { goal: {}, slot: {} });
      const lx = L.panL[0].x, rx = L.panR[0].x;
      const l = G.balL || 0, r = G.balR || 0, even = l === r && l > 0;
      if (!m.init || (!even && G.t - m.at > 3)) {   // 照現在站的位置分左右；不平就每 3 秒重新看一次提示、重新分（人會看畫面調整，不會一直換）
        m.init = true; m.at = G.t; const k = n === 1 ? 1 : Math.floor(n / 2), sorted = [...G.players].sort((a, b) => a.x - b.x);
        let li = 0, ri = 0, mi = 0;
        sorted.forEach((p, i) => { const g = i < k ? 'L' : i >= n - k ? 'R' : 'M'; m.goal[p.id] = g; m.slot[p.id] = g === 'L' ? li++ : g === 'R' ? ri++ : mi++; });
      }
      for (const p of G.players) {
        const g = m.goal[p.id], i = m.slot[p.id] || 0;
        if (g === 'L') B.walkTo(p, lx + 3.3 - i * 0.95, 0.12);
        else if (g === 'R') B.walkTo(p, rx + 0.5 + i * 0.95, 0.12);
        else B.walkTo(p, (lx + L.panL.length + rx) / 2 + i * 0.9, 0.12);
      }
      return;
    }
    relayRight(G, B);
  },
  boat(G, B) {
    if (fetchLamp(G, B)) return;
    const bt = G.L.boat;
    if (bt.x < bt.x1) {
      const ps = [...G.players].sort((p, q) => q.x - p.x);
      ps.forEach((p, i) => {
        if (i < 5) B.walkTo(p, bt.x + bt.w - 0.5 - i * 0.95, 0.12);
        else { // 第 6 位站到第 1 位頭上
          const top = ps[0];
          if (p.ground && p.ground.kind === 'player') { B.walkTo(p, cx(top), 0.1); return; }
          if (B.walkTo(p, cx(ps[4]) - 1.1, 0.2)) B.press(p, BTN.J | BTN.R);
        }
      });
      return;
    }
    relayRight(G, B);
  },
};

Object.assign(STRAT, NEW);   // 12/25 打樣：第一～四關換成新關卡

export function play(n, level, maxSec = 150, trace) {
  const G = newGame(n, level), B = bot(G), strat = STRAT[LEVELS[level].key];
  for (let t = 0; t < maxSec / DT; t++) {
    B.begin(); strat(G, B); B.end(); G.step(DT);
    if (trace && t % (+process.env.EVERY || 30) === 0) trace(G, t);
    if (G.phase !== 'play') return { G, ok: true, sec: t * DT };
  }
  return { G, ok: false, sec: maxSec };
}

if (process.env.COOP_NOAUTO) { /* 給預覽圖程式借用 play() */ } else if (process.env.COOP_TRACE) {   // 除錯：COOP_TRACE=關卡,人數 只跑一場並印出位置
  const [lv, n] = process.env.COOP_TRACE.split(',').map(Number);
  const r = play(n, lv, 60, (G, t) => console.log((t * DT).toFixed(1), G.players.map((p) => `(${p.x.toFixed(2)},${p.y.toFixed(1)}${p.lamp ? "燈" : ""}${p.ground ? p.ground.kind[0] : "-"} b${p.btn} c${p.coyote.toFixed(2)})`).join(' '), 'cam', G.camX.toFixed(1)));
  console.log(r.ok, r.sec); process.exit(0);
}
if (!process.env.COOP_NOAUTO) {
for (let lv = 0; lv < LEVELS.length; lv++) {
  check(`${LEVELS[lv].name}：1～${MAXP} 人都過得去`, () => {
    const res = [];
    for (let n = 1; n <= MAXP; n++) {
      const r = play(n, lv); res.push(`${n}人 ${r.ok ? r.sec.toFixed(0) + '秒' : '沒過'}`);
      if (!r.ok) { const G = r.G; throw new Error(`${n} 人沒過：${res.join('、')}｜位置 ${G.players.map((p) => `(${p.x.toFixed(1)},${p.y.toFixed(1)}${p.lamp ? '燈' : ''})`).join(' ')} 門${G.doorOpen ? '開' : '關'} 燈(${G.lamp.x.toFixed(1)},${G.lamp.y.toFixed(1)}) 摔${G.deaths}`); }
    }
    console.log('   ', res.join('、'));
  });
}

check('過關時頒小獎：第二關有人推石頭', () => {
  const r = play(4, 1, 150), e = r.G.events.find((x) => x.k === 'clear');
  assert.ok(r.ok && e, '要過關'); const t = (e.awards || []).map((a) => a.title);
  assert.ok(t.includes('大力士'), '小獎：' + t.join('、'));
});
check('第一關：3 格高的平台一個人跳不上去；站在上面的人按「動作」可以拉他上來', () => {
  const G = newGame(2, 0), [a, b] = G.players;
  a.x = 14.5; a.y = 11.2; b.x = 13; b.y = 11.2;
  for (let t = 0; t < 300; t++) { G.setInput(0, BTN.R | ((t % 40) < 20 ? BTN.J : 0)); G.step(DT); }
  G.setInput(0, 0); for (let t = 0; t < 60; t++) G.step(DT);
  assert.ok(a.y > 10, '一個人不該跳上 3 格高的平台：' + a.x.toFixed(2) + ',' + a.y.toFixed(2));
  G.setInput(0, 0); a.x = 16.0; a.y = 11.2; b.x = 17.1; b.y = 8.2; for (let t = 0; t < 30; t++) G.step(DT);
  assert.equal(G.actionOf(b), 'pull', '上面的人動作鍵要變成「拉一把」');
  G.setInput(1, BTN.A); G.step(DT); G.setInput(1, 0); for (let t = 0; t < 40; t++) G.step(DT);
  assert.ok(a.y + a.h < 9.1 && a.ground, '被拉上平台：' + a.x.toFixed(2) + ',' + a.y.toFixed(2));
  assert.ok(G.events.some((e) => e.k === 'pull'));
});
check('第一關：有人站在壓板上繩梯才放下；人一走就收起來', () => {
  const G = newGame(2, 0), [a, b] = G.players;
  a.x = 21.1; a.y = 8.2; b.x = 17; b.y = 8.2; for (let t = 0; t < 20; t++) G.step(DT);
  assert.equal(G.ladderOn, true, '站上壓板要放下繩梯');
  a.x = 18.2; for (let t = 0; t < 20; t++) G.step(DT);
  assert.equal(G.ladderOn, false, '離開壓板繩梯要收起來');
});
check('拿燈的人掉進水裡：全隊回到上一盞點亮的路燈；沒拿燈的人掉下去自己回路燈（第二關）', () => {
  const G = newGame(3, 1), [a, b, c] = G.players, C = G.L.checks[0];
  a.x = 16.5; a.y = 11.2; b.x = 16; b.y = 11.2; c.x = 20; c.y = 11.2; c.lamp = true; G.lamp.holder = c.id; G.lamp.taken = true; G.step(DT);
  assert.ok(C.lit, '拿燈的人走過路燈要點亮');
  b.x = 13; b.y = 16; G.step(DT); G.step(DT);
  assert.ok(G.events.some((e) => e.k === 'fall' && e.alone), '沒拿燈的人自己回路燈'); assert.ok(Math.abs(b.x - C.x) < 3 && Math.abs(c.x - 20) < 0.5, '其他人不動');
  c.x = 13; c.y = 16; G.step(DT); G.step(DT);
  assert.ok(G.events.some((e) => e.k === 'fall' && e.all), '拿燈的人掉下去要全隊重來');
  for (const p of G.players) assert.ok(Math.abs(p.x - C.x) < 3, '每個人都在路燈旁邊：' + p.x.toFixed(1));
  assert.equal(G.deaths, 2);
});
check('第三關：心燈在同一個人手上 20 秒會熄、全隊回路燈；傳出去就重新算', () => {
  const G = newGame(2, 2), [a, b] = G.players;
  a.lamp = true; G.lamp.holder = a.id; G.lamp.taken = true;
  for (let t = 0; t < 19 / DT; t++) G.step(DT);
  assert.equal(G.lampOuts, 0, '19 秒還沒熄');
  b.x = a.x + 1; b.y = a.y; G.setInput(0, BTN.A); G.step(DT); G.setInput(0, 0);
  assert.equal(b.lamp, true);
  for (let t = 0; t < 15 / DT; t++) G.step(DT); assert.equal(G.lampOuts, 0, '傳出去後重新算');
  for (let t = 0; t < 6 / DT; t++) G.step(DT); assert.equal(G.lampOuts, 1, '超過 20 秒要熄');
  assert.ok(G.events.some((e) => e.k === 'lampout'));
});
check('第四關：壓板門有人站才開，人一走就關；4 人以上第三扇門要兩塊壓板同時有人站', () => {
  const G = newGame(2, 3), [a, b] = G.players;
  a.x = 8.1; a.y = 11.2; b.x = 3; for (let t = 0; t < 10; t++) G.step(DT);
  assert.equal(G.pg.X, true, '站上壓板門要開');
  a.x = 6; for (let t = 0; t < 10; t++) G.step(DT); assert.equal(G.pg.X, false, '離開壓板門要關');
  const G4 = newGame(4, 3); assert.equal(G4.L.gateNeed.Z, 'zw');
  const [p, q, r2, s2] = G4.players; r2.x = 44.6; r2.y = 11.2; s2.x = 37.5; s2.y = 11.2; G4.camX = 42; p.x = 41.1; p.y = 11.2; for (let t = 0; t < 10; t++) G4.step(DT); assert.equal(G4.pg.Z, false, '只站一塊不開');
  q.x = 43.1; q.y = 11.2; for (let t = 0; t < 10; t++) G4.step(DT); assert.equal(G4.pg.Z, true, '兩塊都站才開');
});
check('第二關：踩過壓板後門還開 5 秒', () => {
  const G = newGame(2, 1), [a] = G.players;
  a.x = 18.1; a.y = 11.2; for (let t = 0; t < 10; t++) G.step(DT); assert.equal(G.pg.X, true);
  a.x = 16.5; for (let t = 0; t < 4.5 / DT; t++) G.step(DT); assert.equal(G.pg.X, true, '4.5 秒還開著');
  for (let t = 0; t < 1 / DT; t++) G.step(DT); assert.equal(G.pg.X, false, '5 秒後關');
});
check('提示：卡住 40 秒才出現，有進展就收起來；關掉提示就不出', () => {
  const G = newGame(2, 0);
  for (let t = 0; t < 39 / DT; t++) G.step(DT); assert.equal(G.hint, null, '40 秒前沒有提示');
  for (let t = 0; t < 2 / DT; t++) G.step(DT); assert.ok(G.hint && /心燈/.test(G.hint.text), '40 秒後提示：' + (G.hint && G.hint.text));
  const p = G.players[0]; p.x = G.lamp.x - 0.1; p.y = 11.2; G.setInput(0, BTN.A); G.step(DT); G.setInput(0, 0); assert.equal(G.hint, null, '拿起燈提示收起來');
  const H = newGame(2, 0); H.hintsOn = false; for (let t = 0; t < 50 / DT; t++) H.step(DT); assert.equal(H.hint, null);
});
check('同心印：過關時有三個（時間內、沒人掉下去、找到蓮花）', () => {
  const r = play(2, 0, 150), e = r.G.events.find((x) => x.k === 'clear');
  assert.ok(r.ok && e && e.seals.length === 3, '要過關、有三個印');
  assert.equal(e.seals[0].ok, true, '模擬玩家很快，時間印要拿到'); assert.equal(e.seals[2].ok, false, '沒去拿蓮花');
  const G = newGame(2, 0), l = G.L.lotus, p = G.players[0]; p.x = l.x; p.y = l.y; G.step(DT); assert.equal(l.got, true, '碰到蓮花就拿到');
});
check('第二關：石頭一個人推不動（2 人以上要 2 人以上一起推）', () => {
  for (const n of [2, 4, 6]) {
    const G = newGame(n, 1), b = G.L.boulders[0], x0 = b.x;
    G.players.forEach((p, i) => { p.x = 1.5 + i * 0.9; });
    G.players[0].x = b.x - G.players[0].w;   // 一個人貼著石頭推
    for (let t = 0; t < 120; t++) { G.setInput(0, BTN.R); G.step(DT); }
    assert.ok(Math.abs(b.x - x0) < 0.01, `${n} 人時一個人推得動`); assert.equal(b.need, needToPush(n));
  }
});
check('第三關：拿著心燈跳不上兩格高的台階', () => {
  const G = newGame(2, 2), p = G.players[0];
  p.x = 7.4; p.y = 11.2; p.lamp = true; G.lamp.holder = p.id;
  for (let t = 0; t < 300; t++) { G.setInput(0, BTN.R | ((t % 30) < 15 ? BTN.J : 0)); G.step(DT); }
  assert.ok(p.x + p.w <= 9.01, '拿燈不該跳上 2 格');
  p.lamp = false; G.lamp.holder = null;
  for (let t = 0; t < 300; t++) { G.setInput(0, BTN.R | ((t % 30) < 15 ? BTN.J : 0)); G.step(DT); }
  assert.ok(p.x > 9.5, '沒拿燈跳得上 2 格');
});
const LV = (k) => LEVELS.findIndex((d) => d.key === k);
const run = (G, sec, fn) => { for (let t = 0; t < sec / DT; t++) { if (fn) fn(t); G.step(DT); } };
const stand = (p, x, feetY) => { p.x = x - p.w / 2; p.y = feetY - p.h; p.vx = 0; p.vy = 0; };
check(`第五關（12/31 木箱）：兩邊一樣重、每邊夠重，站 ${BAL_HOLD} 秒門才開；木箱算一份、只推得動往前`, () => {
  const G = newGame(2, LV('balance')), [a, b] = G.players, L = G.L, [w1, w2] = L.boulders;
  assert.equal(L.def.panNeed(2), 2); assert.ok(w1.box && w2.box, '兩個木箱');
  stand(a, 13.5, 12); stand(b, 20.5, 12); run(G, 2); assert.equal(G.gateOpen, false, '1 比 1：每邊不夠 2 份，門不開');
  w1.x = 21; w2.x = 22; stand(b, 14.5, 12); run(G, BAL_HOLD - 0.3); assert.equal(G.gateOpen, false, '還沒滿 ' + BAL_HOLD + ' 秒');
  run(G, 0.5); assert.equal(G.gateOpen, true, '兩人站左盤、兩個木箱在右盤：開');
  const G2 = newGame(1, LV('balance')), p = G2.players[0], bx = G2.L.boulders[1]; stand(p, bx.x + 1.6, 12); const x0 = bx.x;
  run(G2, 1, () => G2.setInput(p.id, BTN.L)); assert.ok(Math.abs(bx.x - x0) < 0.01, '木箱推不回去（不會卡在牆邊）');
  stand(p, G2.L.boulders[0].x - 0.45, 12); run(G2, 1, () => G2.setInput(p.id, BTN.R)); assert.ok(G2.L.boulders[1].x > x0 + 0.5, '推第一個木箱，前面的木箱一起被推走');
});
check('第六關（12/31 暗夜）：木板橋只有心燈照得到才在；站在上面的那塊不會消失', () => {
  const G = newGame(1, LV('dark')), p = G.players[0], L = G.L;
  run(G, 0.2); assert.ok(!G.solidAt(16, 12), '燈在出發點：遠處的木板看不見、踩不到');
  stand(p, 11.5, 12); p.lamp = true; G.lamp.holder = p.id; G.lamp.taken = true; run(G, 0.2); assert.ok(G.solidAt(12, 12) && G.solidAt(14, 12), '拿著燈站在橋上：附近的木板都在');
  assert.equal(p.ground && p.ground.kind, 'tile');
  p.lamp = false; G.lamp.holder = null; G.lamp.x = 3; G.lamp.y = 11; run(G, 2); assert.ok(p.y < 12, '燈拿走了，腳下那塊還在（人不會掉下去）');
});
check('第七關（12/31 吊台）：站著不動吊台不動；上面的人全部同時跳，吊台才往上升；沒人 2.5 秒後降回地面', () => {
  const G = newGame(2, LV('lift')), [a, b] = G.players, f = [...G.L.lifts].sort((p, q) => p.x - q.x)[0];   // 1/1：第一座吊台（最左邊那座）
  stand(a, f.x + 2.5, 12); stand(b, f.x + 3.5, 12); run(G, 0.3); const y0 = f.y; run(G, 1); assert.equal(f.y, y0, '站著：不動'); assert.ok(f.y0 - y0 < 0.15, '站上去那一下最多動一點點');
  run(G, 0.5, () => { G.setInput(a.id, BTN.J); G.setInput(b.id, 0); }); assert.ok(f.y > y0 - 0.05, '只有一個人跳：不升');
  run(G, 0.8, () => { G.setInput(a.id, 0); G.setInput(b.id, 0); });
  run(G, 0.6, (t) => { const j = t < 20 ? BTN.J : 0; G.setInput(a.id, j); G.setInput(b.id, j); }); assert.ok(f.y < y0 - 0.8, '兩個人一起跳：升上去 ' + (y0 - f.y).toFixed(2) + ' 格');
  const y1 = f.y; stand(a, 5, 12); stand(b, 6, 12); run(G, 2); assert.equal(f.y, y1, '剛下來 2 秒內不動'); run(G, 3); assert.ok(f.y > y1 + 1, '沒人 2.5 秒後降回去');
});
check('第八關（12/31 同心船）：大家和心燈都上船才開；浮木撞上來時站著的人被撞下水、全船回岸邊重來；一起跳就沒事', () => {
  const G = newGame(2, LV('boat')), bt = G.L.boat, [a, b] = G.players;
  stand(a, bt.x + 1, bt.y); run(G, 1); assert.equal(bt.x, bt.x0, '只有一個人上船不該開');
  stand(b, bt.x + 3, bt.y); run(G, 1); assert.equal(bt.x, bt.x0, '心燈還在岸上不該開');
  b.lamp = true; G.lamp.holder = b.id; G.lamp.taken = true; run(G, 1); assert.ok(bt.x > bt.x0, '兩個人和心燈都上船就開');
  let knocked = false; run(G, 8, () => { if (G.events.some((e) => e.k === 'knock')) knocked = true; });
  assert.ok(knocked, '站著不跳：浮木把人撞下水'); assert.ok(G.respawned >= 1 && bt.x < bt.x0 + 3, '全船回岸邊');
  const G2 = newGame(2, LV('boat')), B2 = G2.L.boat, [c, d] = G2.players; stand(c, B2.x + 1, B2.y); stand(d, B2.x + 3, B2.y); d.lamp = true; G2.lamp.holder = d.id; G2.lamp.taken = true;
  const jt = {}; run(G2, 7.5, () => { const q = G2.boatCue; for (const p of [c, d]) { if (q && q.k === 'log' && q.t < 0.25 && q.t > 0.02 && p.ground) jt[p.id] = 0.3; G2.setInput(p.id, jt[p.id] > 0 ? BTN.J : 0); jt[p.id] = (jt[p.id] || 0) - DT; } });
  assert.ok(!G2.events.some((e) => e.k === 'knock') && B2.x > 25, '浮木來的時候一起跳：沒人被撞下去 ' + B2.x.toFixed(1));
  const G3 = newGame(1, LV('boat')), B3 = G3.L.boat, e = G3.players[0]; e.lamp = true; G3.lamp.holder = e.id; G3.lamp.taken = true; B3.x = 28; G3.L.hazards[0].done = true; stand(e, B3.x + B3.w - 1.2, B3.y); G3.camX = B3.x + 4;
  run(G3, 2.2, (t) => G3.setInput(e.id, t % 40 < 20 ? BTN.J : 0)); assert.ok(G3.events.some((q) => q.k === 'knock' && q.why === 'bridge'), '經過低橋還在跳：撞到橋');
});
check('第九關（12/31 風口）：大風吹到沒被擋住的心燈就熄、全隊回路燈；前面有人或石頭擋著就沒事', () => {
  const WD = LEVELS[LV('wind')].wind, GS = WD.period - WD.gust;   // 1/1：風口加長（風的週期 5.5 秒）
  const G = newGame(1, LV('wind')), p = G.players[0]; stand(p, 17, 12); p.lamp = true; G.lamp.holder = p.id; G.lamp.taken = true; G.windT = GS;
  run(G, 1.4); assert.ok(G.events.some((e) => e.k === 'lampout'), '沒人擋：燈熄了');
  const G2 = newGame(2, LV('wind')), [a, b] = G2.players; stand(a, 17, 12); stand(b, 17.95, 12); a.lamp = true; G2.lamp.holder = a.id; G2.lamp.taken = true; G2.windT = GS;
  run(G2, 1.4); assert.ok(!G2.events.some((e) => e.k === 'lampout'), '前面有人擋：燈沒事'); assert.ok(b.x < 17.6, '擋風的人被吹得往後退一點');
  const G3 = newGame(1, LV('wind')), q = G3.players[0]; stand(q, 13.6, 12); q.lamp = true; G3.lamp.holder = q.id; G3.lamp.taken = true; G3.windT = GS;
  run(G3, 1.4); assert.ok(!G3.events.some((e) => e.k === 'lampout'), '躲在石頭後面：燈沒事');
});
check('第十關（12/31 鐘樓）：鐘響以前要點亮下一盞路燈；鐘響了回到上一盞路燈', () => {
  const G = newGame(1, LV('bell')), p = G.players[0]; stand(p, 8, 12); const T = G.L.def.bell;
  run(G, T - 1); assert.equal(G.respawned || 0, 0); run(G, 2); assert.ok(G.respawned >= 1 && G.events.some((e) => e.k === 'bellrang'), '鐘響了：回路燈');
  assert.ok(G.bellT > T - 3, '鐘重新計時');
});
check('第十一關（12/31 薪火相傳）：碰火盆點亮自己的燈；點亮的人碰到沒點亮的人就幫他點；全員點亮門才開', () => {
  const G = newGame(2, LV('fire')), [a, b] = G.players, L = G.L;
  stand(a, 3, 12); stand(b, 9, 12); run(G, 0.3); assert.ok(!a.lit && !b.lit, '還沒點');
  stand(a, L.fires[0].x + 0.5, 12); run(G, 0.1); assert.ok(a.lit, '碰火盆：點亮'); stand(b, a.x + a.w / 2 + 1.0, 12); run(G, 0.1); assert.ok(b.lit, '點亮的人碰到他：幫他點亮');
  b.lit = false; G.camX = L.W - G.viewW / 2; const fy = Math.max(...L.doorRows) + 1; stand(a, L.doorX - 0.3, fy); stand(b, L.doorX - 3, fy); run(G, 0.3); assert.equal(G.doorOpen, false, '還有人沒點亮：門不開');
  b.lit = true; run(G, 0.1); assert.equal(G.doorOpen, true, '全員點亮：門開');
  const G2 = newGame(1, LV('fire')), q = G2.players[0]; stand(q, 46, 12); q.lit = true; G2.windT = 3.9; run(G2, 1.8); assert.equal(q.lit, false, '風吹到沒擋著的燈：熄了（不用全隊重來）'); assert.equal(G2.respawned || 0, 0);
});
check('傳燈：3 格內傳給夥伴；附近沒人時燈留在手上', () => {
  const G = newGame(2, 2), [a, b] = G.players;
  a.lamp = true; G.lamp.holder = 0;
  G.setInput(0, BTN.A); G.step(DT); G.setInput(0, 0);
  assert.equal(b.lamp, true); assert.equal(a.lamp, false);
  b.x = 30; b.y = 3; G.step(DT);
  G.setInput(1, BTN.A); G.step(DT); G.setInput(1, 0);
  assert.equal(b.lamp, true, '附近沒人，燈不會掉'); assert.equal(G.lamp.holder, 1); assert.ok(G.events.some((e) => e.k === 'nopass'));
});
check(`${LEVELS.length} 關都過完：最後出現「全部過關」`, () => {
  const G = newGame(2, LEVELS.length - 1); G.doorOpen = true;
  G.players.forEach((p, i) => { p.x = G.L.doorX + 1.05 + i * 0.85; p.y = 11.2; }); G.camX = G.L.W - G.viewW / 2;
  G.step(DT); assert.equal(G.phase, 'clear');
  for (let t = 0; t < 4 / DT; t++) G.step(DT);
  assert.equal(G.phase, 'done'); assert.ok(G.events.some((e) => e.k === 'alldone'));
});

console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
}
