/* 同心島・「像真人」的模擬玩家（不用瀏覽器）
   之前的模擬玩家太完美（每關 6～12 秒就過）。這裡在按鍵上加「人的毛病」：反應慢、跳的時機差、偶爾亂跑、手滑按到拿燈傳燈、
   搗蛋鬼拿到燈不肯傳。策略照舊（levels.test.mjs 的合作玩法、bots.test.mjs 照提示玩的真人＋電腦），只是手沒那麼準。
   執行：node islands/coop-game/tests/humans.mjs   （COOP_RUNS=次數，預設每組每關 12 次） */
process.env.COOP_NOAUTO = '1';
const { LEVELS, BTN } = await import('../coop.js');
const { play, newGame, bot, STRAT } = await import('./levels.test.mjs');
const { run } = await import('./bots.test.mjs');
const DT = 1 / 60;

// 人的毛病：delay 反應慢幾秒、missJ 跳沒按到的機率、wander 每秒開始亂跑的機率、misA 每秒手滑按到動作鍵的機率、hog 拿到燈幾秒不肯傳
export const PERSONA = {
  新手: { delay: 0.35, missJ: 0.25, wander: 0.08, misA: 0.03, hog: 0 },
  手遊玩家: { delay: 0.15, missJ: 0.05, wander: 0.04, misA: 0.01, hog: 0 },
  長輩: { delay: 0.6, missJ: 0.35, wander: 0.05, misA: 0.05, hog: 0 },
  搗蛋鬼: { delay: 0.2, missJ: 0.1, wander: 0.15, misA: 0.08, hog: 6 },
  一般: { delay: 0.25, missJ: 0.12, wander: 0.05, misA: 0.02, hog: 0 },
};
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// 把 G.setInput 包一層：照每個人的毛病改掉按鍵
export function humanize(G, who, seed) {
  const R = rng(seed), raw = G.setInput.bind(G), st = new Map();
  const S = (id) => st.get(id) || (st.set(id, { q: [], prev: 0, wanderT: 0, wDir: 0, jMiss: 0, hogT: 0, hadLamp: false }), st.get(id));
  for (const [id, P] of Object.entries(who)) { const p = G.players.find((q) => String(q.id) === String(id)); if (p) p.__lead = P.delay; }   // 手慢半拍的人會提早按（模擬玩家用預測的位置）
  G.setInput = (id, bits) => {
    const P = who[id]; if (!P) return raw(id, bits);
    const s = S(id), p = G.players.find((q) => q.id === id);
    s.q.push(bits); const lag = Math.round(P.delay / DT); let b = s.q.length > lag ? s.q.shift() : 0;
    // 跳：新按下去的那一下，有機率沒按到（這一下整個不算）
    if ((b & BTN.J) && !(s.rawPrev & BTN.J) && s.jMiss <= 0 && R() < P.missJ) s.jMiss = 0.25;   // 12/25：用「想按的」判斷新按下去（之前沒按到的那一下又被當成新的一下，連續好幾秒都跳不起來）
    s.rawPrev = b;
    if (s.jMiss > 0) { s.jMiss -= DT; b &= ~BTN.J; }
    // 亂跑：一陣子往隨便一邊跑
    if (s.wanderT <= 0 && R() < P.wander * DT) { s.wanderT = 0.4 + R() * 1.2; s.wDir = R() < 0.5 ? BTN.L : BTN.R; }
    if (s.wanderT > 0) { s.wanderT -= DT; b = (b & ~(BTN.L | BTN.R)) | s.wDir; }
    // 手滑按到動作鍵
    if (R() < P.misA * DT) b |= BTN.A;
    // 搗蛋鬼：拿到燈先抱著不傳
    if (p && p.lamp && !s.hadLamp) s.hogT = P.hog; s.hadLamp = !!(p && p.lamp);
    if (s.hogT > 0) { s.hogT -= DT; b &= ~BTN.A; }
    s.prev = b; raw(id, b);
  };
}

export const GROUPS = [
  { name: '第一次玩的兩個人', who: ['新手', '新手'] },
  { name: '一個人＋電腦', who: ['新手'], bots: 1 },
  { name: '4 人混合小隊', who: ['手遊玩家', '新手', '新手', '搗蛋鬼'] },
  { name: '6 人青年班', who: ['新手', '新手', '新手', '一般', '一般', '長輩'] },
];

// 跑一組一關：回傳每次的結果
export function playGroup(g, lv, runs, maxSec = 180) {
  const out = [];
  for (let k = 0; k < runs; k++) {
    const seed = 1000 * lv + 37 * k + g.who.length;
    let r;
    if (g.bots) {
      // 真人用 solo.mjs 的指揮法，電腦用 bot.js（只聽指揮）；只有真人的手有毛病
      const orig = globalThis.__coopHook; globalThis.__coopHook = (G) => humanize(G, { h1: PERSONA[g.who[0]] }, seed);
      r = run(lv, 1, g.bots, k % 2 === 0, maxSec); globalThis.__coopHook = orig;
    } else {
      const who = Object.fromEntries(g.who.map((nm, i) => [i, PERSONA[nm]]));
      globalThis.__coopHook = (G) => humanize(G, who, seed);
      r = play(g.who.length, lv, maxSec); globalThis.__coopHook = null;
    }
    const ev = r.G.events, c = (k2) => ev.filter((e) => e.k === k2).length;
    out.push({ ok: r.ok, sec: r.sec, falls: c('fall'), drops: c('drop'), retries: 0 });
  }
  return out;
}
export function summary(rs) {
  const ok = rs.filter((r) => r.ok), t = ok.map((r) => r.sec).sort((a, b) => a - b);
  const med = t.length ? t[Math.floor(t.length / 2)] : null, avg = (k) => rs.reduce((s, r) => s + r[k], 0) / rs.length;
  return { rate: ok.length / rs.length, med, falls: avg('falls'), drops: avg('drops') };
}
if (process.argv[1] && process.argv[1].endsWith('humans.mjs')) {
  const RUNS = +process.env.COOP_RUNS || 12;
  for (const g of GROUPS) {
    console.log(`## ${g.name}（${g.who.join('、')}${g.bots ? '＋電腦' : ''}）`);
    for (let lv = 0; lv < LEVELS.length; lv++) {
      const s = summary(playGroup(g, lv, RUNS));
      console.log(`- ${LEVELS[lv].name}：過關 ${Math.round(s.rate * 100)}%、${s.med == null ? '—' : '中位 ' + s.med.toFixed(0) + ' 秒'}、平均掉下去 ${s.falls.toFixed(1)} 次、燈掉 ${s.drops.toFixed(1)} 次`);
    }
  }
  // 12/24：上面是每關各開一局；這裡同一局從第一關連續玩到第五關（換關有沒有重設、會不會自己跳關）
  console.log('## 整場連續玩（同一局第一關到第五關）');
  for (const g of GROUPS.filter((x) => !x.bots)) {
    const runs = []; let bad = 0;
    for (let k = 0; k < Math.max(4, RUNS / 2); k++) {
      const seed = 7000 + 37 * k + g.who.length, who = Object.fromEntries(g.who.map((nm, i) => [i, PERSONA[nm]]));
      globalThis.__coopHook = (G) => humanize(G, who, seed);
      const r = playFlow(g.who.length); globalThis.__coopHook = null; runs.push(r); if (r.skip) bad++;
    }
    const done = runs.filter((r) => r.done), t = done.map((r) => r.sec).sort((a, b) => a - b), med = t.length ? t[Math.floor(t.length / 2)] : null;
    console.log(`- ${g.name}：五關全部過完 ${done.length}/${runs.length} 局、${med == null ? '—' : '中位 ' + (med / 60).toFixed(1) + ' 分鐘'}、換關沒重設或自己跳關 ${bad} 次`);
  }
}
export function playFlow(n, maxSec = 180) {
  const G = newGame(n, 0); let sec = 0, skip = false;
  for (let lv = 0; lv < LEVELS.length; lv++) {
    if (G.level !== lv || G.phase !== 'play' || G.clearT !== 0 || G.t > 0.05) { skip = true; break; }
    const B = bot(G), strat = STRAT[LEVELS[lv].key]; let ok = false;
    for (let k = 0; k < maxSec / DT; k++) { B.begin(); strat(G, B); B.end(); G.step(DT); sec += DT; if (G.phase !== 'play') { ok = true; break; } }
    if (!ok) return { done: false, sec, skip, at: lv };
    while (G.phase === 'clear') { G.step(DT); sec += DT; }
  }
  return { done: G.phase === 'done' && !skip, sec, skip };
}
