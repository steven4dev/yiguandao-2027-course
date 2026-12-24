/* 同心島・薪火相傳｜關卡模擬測試（不用瀏覽器）
   執行：node islands/coop-game/tests/levels.test.mjs
   每一關、1～6 個人，用簡單的電腦小燈靈照「合作」的方法玩，檢查每關都過得去、
   也檢查一個人自己不能偷吃步（第一關沒繩梯跳不上牆、第三關拿燈跳不上兩格、第四關天秤不平門不開⋯） */
import assert from 'node:assert/strict';
import { createGame, LEVELS, BTN, MAXP, needToPush, BAL_HOLD } from '../coop.js';
import { NEW } from './strat.mjs';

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
  a.x = 12.5; a.y = 11.2; b.x = 11; b.y = 11.2;
  for (let t = 0; t < 300; t++) { G.setInput(0, BTN.R | ((t % 40) < 20 ? BTN.J : 0)); G.step(DT); }
  G.setInput(0, 0); for (let t = 0; t < 60; t++) G.step(DT);
  assert.ok(a.y > 10, '一個人不該跳上 3 格高的平台：' + a.x.toFixed(2) + ',' + a.y.toFixed(2));
  G.setInput(0, 0); a.x = 14.0; a.y = 11.2; b.x = 15.1; b.y = 8.2; for (let t = 0; t < 30; t++) G.step(DT);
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
check('第三關：心燈在同一個人手上 15 秒會熄、全隊回路燈；傳出去就重新算', () => {
  const G = newGame(2, 2), [a, b] = G.players;
  a.lamp = true; G.lamp.holder = a.id; G.lamp.taken = true;
  for (let t = 0; t < 14 / DT; t++) G.step(DT);
  assert.equal(G.lampOuts, 0, '14 秒還沒熄');
  b.x = a.x + 1; b.y = a.y; G.setInput(0, BTN.A); G.step(DT); G.setInput(0, 0);
  assert.equal(b.lamp, true);
  for (let t = 0; t < 10 / DT; t++) G.step(DT); assert.equal(G.lampOuts, 0, '傳出去後重新算');
  for (let t = 0; t < 6 / DT; t++) G.step(DT); assert.equal(G.lampOuts, 1, '超過 15 秒要熄');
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
check(`第五關：天秤不平門不開；平了站 ${BAL_HOLD} 秒才開`, () => {
  const G = newGame(3, 4), [a, b, c] = G.players;
  a.x = 6.5; b.x = 7.5; c.x = 13.5;   // 左 2 右 1
  for (let t = 0; t < 200; t++) G.step(DT);
  assert.equal(G.gateOpen, false);
  b.x = 11.2; for (let t = 0; t < Math.round(BAL_HOLD / DT) - 10; t++) G.step(DT); assert.equal(G.gateOpen, false, '還沒滿 ' + BAL_HOLD + ' 秒');   // 左 1 右 1，b 站在中間不算
  for (let t = 0; t < 40; t++) G.step(DT); assert.equal(G.gateOpen, true);
});
check('第六關：有人沒上船，船不開；有人掉下水被拉回船上，船停一下再走', () => {
  const G = newGame(2, 5), bt = G.L.boat, [a, b] = G.players;
  a.x = bt.x + 1; a.y = bt.y - a.h; for (let t = 0; t < 120; t++) G.step(DT);
  assert.equal(bt.x, bt.x0, '只有一個人上船不該開');
  b.x = bt.x + 3; b.y = bt.y - b.h; for (let t = 0; t < 120; t++) G.step(DT);
  assert.equal(bt.x, bt.x0, '心燈還在岸上不該開');
  b.lamp = true; G.lamp.holder = b.id; for (let t = 0; t < 120; t++) G.step(DT);
  assert.ok(bt.x > bt.x0, '兩個人和心燈都上船就開');
  const x1 = bt.x; a.y = 30; G.step(DT);
  assert.ok(G.events.some((e) => e.k === 'fall' && e.rescue), '要有「拉回船上」');
  assert.ok(a.x >= bt.x - 0.1 && a.x <= bt.x + bt.w, '掉下去的人回到船的上方');
  for (let t = 0; t < 30; t++) G.step(DT); assert.ok(bt.x - x1 < 0.2, '船先停一下');
  for (let t = 0; t < 150; t++) G.step(DT); assert.ok(bt.x > x1 + 0.5, '站穩了船繼續走'); assert.ok(Math.abs(b.x - G.L.check.x) > 2, '另一個人不用回路燈');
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
check('六關都過完：最後出現「全部過關」', () => {
  const G = newGame(2, 5); G.doorOpen = true;
  G.players.forEach((p, i) => { p.x = G.L.doorX + 1.05 + i * 0.85; p.y = 11.2; }); G.camX = G.L.W - G.viewW / 2;
  G.step(DT); assert.equal(G.phase, 'clear');
  for (let t = 0; t < 4 / DT; t++) G.step(DT);
  assert.equal(G.phase, 'done'); assert.ok(G.events.some((e) => e.k === 'alldone'));
});

console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
}
