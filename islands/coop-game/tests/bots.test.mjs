/* 同心島・電腦補位測試（不用瀏覽器）
   執行：node islands/coop-game/tests/bots.test.mjs
   「真人」用簡單的程式照電腦燈靈頭上的提示玩（墊腳就踩上去、該推就推、站左邊的秤盤、上船），
   電腦燈靈用 bot.js；檢查 1 個真人＋1～3 隻電腦、2 個真人＋1 隻電腦，五關都過得去，
   也檢查真人自己拿燈或不拿燈都行 */
import assert from 'node:assert/strict';
import { createGame, LEVELS, BTN } from '../coop.js';
import { createHelpers } from '../bot.js';

let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.stack || e).split('\n').slice(0, 4).join('\n  ')); } };
const DT = 1 / 60, cx = (p) => p.x + p.w / 2;

function human(G) {
  const mem = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, jt: 0, aT: 0, gy: p.y }); return mem.get(p.id); };
  return (p, bits, grab) => {
    const m = M(p); m.aT -= DT; let b = 0;
    const R = () => { b |= BTN.R; }, walk = (x, tol = 0.15) => { const d = x - cx(p); if (d > tol) b |= BTN.R; else if (d < -tol) b |= BTN.L; return Math.abs(d) <= tol; };
    const climb = () => { R(); if (m.jt > 0) { b |= BTN.J; m.jt -= DT; m.stuck = 0; return; } if (p.ground && Math.abs(p.x - m.lastX) < 0.002) m.stuck += DT; else m.stuck = 0; if (m.stuck > 0.1) { m.jt = 0.35; m.stuck = 0; } };
    const A = () => { if (m.aT <= 0) { b |= BTN.A; m.aT = 0.3; } };
    const key = LEVELS[G.level].key, l = G.lamp, others = G.players.filter((q) => q !== p);
    const h = G.players.find((q) => q.lamp);
    const done = () => { G.setInput(p.id, b); m.lastX = p.x; if (p.ground) m.gy = p.y; };
    if (grab && l.holder == null && !l.gone) { if (walk(l.x + l.w / 2, 0.4) && p.ground) A(); return done(); }
    if (key === 'ladder' && !G.ladderOn) {
      const base = others.find((q) => q.bot);
      if (p.lamp) { if (Math.hypot(base.x - p.x, base.y - p.y) < 2.5) A(); else walk(cx(base) - 1); return done(); }
      if (p.ground && p.y < 9) { walk(25.6, 0.2); return done(); }
      if (!p.ground && p.y < 10.3) { b |= BTN.R | BTN.J; return done(); }
      if (p.ground && p.ground.kind === 'player') { climb(); return done(); }
      if (Math.abs(cx(base) - 21.5) > 0.25) { walk(17); return done(); }
      if (cx(p) < 19.4) { walk(19.6); return done(); }
      b |= BTN.R | BTN.J; return done();
    }
    if (key === 'boulder' && G.L.boulders[0] && G.L.boulders[0].x < 20.95 && cx(p) < G.L.boulders[0].x) { R(); return done(); }
    if (key === 'balance' && !G.gateOpen) { const hint = Object.values(G.hints || {}).join(''); walk(p.id === 'h2' && /到右邊/.test(hint + (m.right ? '到右邊' : '')) ? (m.right = 1, 14.5) : 6.6, 0.12); return done(); }   // 第二位照提示走到右邊
    if (key === 'boat' && G.L.boat.x < G.L.boat.x1) { walk(G.L.boat.x + 0.5 + (p.id === 'h2' ? 0.95 : 0), 0.1); return done(); }
    if (G.call && G.call.to === p.id && h) { if (p.y > h.y - 0.5) climb(); else walk(cx(h) + 1.2, 0.3); return done(); }   // 被叫了：比拿燈的人低就往上爬，高就走回去接燈
    if (p.lamp) { const up = others.some((q) => q.y < p.y - 1 && Math.hypot(q.x - p.x, q.y - p.y) < 3.1); if (up && p.ground && m.stuck > 0.06) A(); else climb(); return done(); }
    if (h && h.bot && cx(p) - cx(h) > 2.2 && p.y < h.y && /回來接燈/.test(G.hints[h.id] || '')) { walk(cx(h) + 1.6, 0.3); return done(); }   // 照提示回來接燈
    if (h && h !== p && p.ground && p.y < (h.ground ? h.y : h.y) - 1.5 && cx(p) > cx(h) && Math.hypot(h.x - p.x, h.y - p.y) < 3.4) return done();   // 照提示站著等接燈
    climb(); return done();
  };
}

export function run(level, nh, nb, grab, maxSec = 180) {
  const G = createGame({ viewW: 24.9 });
  for (let i = 0; i < nh; i++) G.addPlayer('h' + (i + 1), '#fff');
  for (let i = 0; i < nb; i++) { const p = G.addPlayer('b' + (i + 1), '#fff'); p.bot = true; }
  G.startLevel(level); G.events.length = 0; if (globalThis.__coopHook) globalThis.__coopHook(G);
  const H = createHelpers(G), hu = human(G);
  for (let t = 0; t < maxSec / DT; t++) {
    for (const p of G.players) if (!p.bot) hu(p, 0, grab && p.id === 'h1');
    H.step(DT); G.step(DT);
    if (G.phase !== 'play') return { ok: true, sec: t * DT, G };
  }
  return { ok: false, sec: maxSec, G };
}
const where = (G) => G.players.map((p) => `${p.id}(${p.x.toFixed(1)},${p.y.toFixed(1)}${p.lamp ? '燈' : ''})`).join(' ') + ` 門${G.doorOpen ? '開' : '關'} 梯${G.ladderOn ? '下' : '上'} 燈(${G.lamp.x.toFixed(1)},${G.lamp.y.toFixed(1)}) 提示「${Object.values(G.hints || {}).filter(Boolean).join('／')}」`;

if (process.env.COOP_NOAUTO) { /* 給試玩紀錄程式借用 run() */ } else if (process.env.COOP_TRACE) {
  const [lv, nh, nb, g] = process.env.COOP_TRACE.split(',').map(Number);
  const r = run(lv, nh, nb, !!g, 60); console.log(r.ok, r.sec.toFixed(1), where(r.G)); process.exit(0);
}
if (!process.env.COOP_NOAUTO) {
for (let lv = 0; lv < LEVELS.length; lv++) {
  check(`${LEVELS[lv].name}：真人＋電腦補位都過得去`, () => {
    const res = [];
    for (const [nh, nb] of [[1, 1], [1, 2], [1, 3], [2, 1]]) for (const grab of [true, false]) {
      const r = run(lv, nh, nb, grab);
      res.push(`${nh}真人+${nb}電腦${grab ? '(真人拿燈)' : ''} ${r.ok ? r.sec.toFixed(0) + '秒' : '沒過'}`);
      if (!r.ok) throw new Error(res.join('、') + '｜' + where(r.G));
    }
    console.log('   ', res.join('、'));
  });
}
check('電腦燈靈頭上有提示（第一關當墊腳時）', () => {
  const G = createGame({ viewW: 24.9 }); G.addPlayer('h1', '#fff'); const b = G.addPlayer('b1', '#fff'); b.bot = true; G.startLevel(0);
  const H = createHelpers(G); for (let t = 0; t < 600; t++) { H.step(DT); G.step(DT); }
  assert.match(G.hints.b1 || '', /頭上|跳上牆/);
});
// 12/24：同一局從第一關連續玩到第五關（主畫面也是一局用同一組電腦燈靈；原本每關各開一局抓不到換關的錯）
for (const [nh, nb] of [[1, 1], [1, 2], [1, 3], [2, 1]]) check(`${nh} 真人＋${nb} 電腦：同一局連續玩完五關，每次換關都重新開始`, () => {
  const G = createGame({ viewW: 24.9 });
  for (let i = 0; i < nh; i++) G.addPlayer('h' + (i + 1), '#fff');
  for (let i = 0; i < nb; i++) { const p = G.addPlayer('b' + (i + 1), '#fff'); p.bot = true; }
  G.startLevel(0); const H = createHelpers(G), hu = human(G);
  for (let lv = 0; lv < LEVELS.length; lv++) {
    assert.ok(G.level === lv && G.phase === 'play' && G.clearT === 0 && G.t < 0.05, `第 ${lv + 1} 關開始時：level ${G.level + 1}、phase ${G.phase}、clearT ${G.clearT.toFixed(2)}、t ${G.t.toFixed(2)}`);
    let ok = false; for (let t = 0; t < 180 / DT; t++) { for (const p of G.players) if (!p.bot) hu(p, 0, false); H.step(DT); G.step(DT); if (G.phase !== 'play') { ok = true; break; } }
    assert.ok(ok, `第 ${lv + 1} 關沒過｜${where(G)}`);
    while (G.phase === 'clear') G.step(DT);
  }
  assert.equal(G.phase, 'done');
});
console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
}
