/* 同心島・雲端模擬試玩紀錄（不用瀏覽器）
   執行：node islands/coop-game/tests/playtest.mjs [輸出資料夾]（存畫面要 @napi-rs/canvas，可用 CANVAS=路徑/index.js 指定）
   1. 各種螢幕當主畫面時：一格幾像素、畫面看得到幾格、人偶多大
   2. 照「真人」程式（照提示玩）＋電腦燈靈，各種人數跑完五關：花幾秒、掉下去幾次、燈掉幾次、卡住多久
   3. 有資料夾參數時，存每關中段的畫面（手機橫放、平板、投影） */
process.env.COOP_NOAUTO = '1';
const { createGame, LEVELS, COLORS } = await import('../coop.js');
const { createRenderer } = await import('../render.js');
const { play } = await import('./levels.test.mjs');
const { run } = await import('./bots.test.mjs');
const OUT = process.argv[2];
const DT = 1 / 60;

// ── 1. 螢幕 ──
const SCREENS = [['投影 1920×1080', 1920, 1080], ['平板橫放 1180×820', 1180, 820], ['手機橫放 844×390', 844, 390], ['手機直放 390×844', 390, 844]];
const fakeCx = new Proxy({}, { get: (o, k) => k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} }), set: () => true });
console.log('## 螢幕（4 個人站在第一關起點時）');
for (const [nm, w, h] of SCREENS) {
  const G = createGame({ viewW: 24 }); for (let i = 0; i < 4; i++) G.addPlayer(i, COLORS[i]); G.startLevel(0);
  const r = createRenderer(fakeCx, G); r.resize(w, h); for (let i = 0; i < 200; i++) r.draw(i / 60, 'play');
  const ts = r.TS, view = r.view ? r.view() : { w: G.viewW };
  console.log(`- ${nm}：一格 ${ts.toFixed(0)}px、看得到 ${view.w.toFixed(1)} 格、人偶約 ${(ts * 0.8 * (r.doll || 1)).toFixed(0)}px 高、名字 ${Math.max(13, ts * (r.nameK || 0.26)).toFixed(0)}px`);
}

// ── 2. 試玩 ──
function stats(G0, events) {
  const c = (k) => events.filter((e) => e.k === k).length;
  return { falls: c('fall'), drops: c('drop'), passes: c('pass'), jumps: c('jump'), stacks: c('stack') };
}
function tracked(fn) {
  // 包一層：把 G.events 都收起來（遊戲每拍不清，跑完一次拿）
  const r = fn(); return { ...r, ...stats(r.G, r.G.events) };
}
console.log('\n## 試玩（照提示玩的「真人」＋電腦燈靈；秒數是過關時間）');
const rows = [];
for (const [label, fn] of [
  ['1 人（簡化版，沒電腦）', (lv) => play(1, lv, 150)],
  ['1 人＋1 電腦', (lv) => run(lv, 1, 1, true, 150)],
  ['2 人＋1 電腦', (lv) => run(lv, 2, 1, false, 150)],
  ['4 人', (lv) => play(4, lv, 150)],
  ['6 人', (lv) => play(6, lv, 150)],
]) {
  const cells = [];
  for (let lv = 0; lv < LEVELS.length; lv++) { const r = tracked(() => fn(lv)); cells.push(r); }
  const tot = cells.reduce((s, r) => s + r.sec, 0);
  console.log(`- ${label}：` + cells.map((r, i) => `${LEVELS[i].word} ${r.ok ? r.sec.toFixed(0) + '秒' : '沒過'}${r.falls ? '・掉' + r.falls : ''}${r.drops ? '・燈掉' + r.drops : ''}`).join('｜') + `｜合計 ${(tot / 60).toFixed(1)} 分`);
  rows.push({ label, cells });
}

// ── 3. 畫面 ──
if (OUT) {
  const { createCanvas, GlobalFonts } = await import(process.env.CANVAS || '@napi-rs/canvas');
  const fs = await import('node:fs');
  try { GlobalFonts.registerFromPath('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', 'sans-serif'); } catch (e) {}
  fs.mkdirSync(OUT, { recursive: true });
  const NAMES = ['小紅', '小藍', '小黃', '電腦 1', '小紫', '小粉'];
  process.env.EVERY = '1';
  for (const [lv, n, sec] of [[0, 4, 5], [1, 6, 6], [2, 4, 4.5], [3, 6, 4], [4, 6, 9]]) {
    let snapG = null; play(n, lv, sec, (G, t) => { if (t >= Math.round(sec / DT) - 1) snapG = G; });
    const G = snapG; if (!G) continue;
    for (const [nm, w, h] of SCREENS.slice(0, 4)) {
      const cv = createCanvas(w, h), cx = cv.getContext('2d');
      const r = createRenderer(cx, G, { nameOf: (id) => NAMES[id] || '', colorOf: (id) => COLORS[id % COLORS.length] });
      const vw = G.viewW; r.resize(w, h); r.draw(sec, 'play'); G.viewW = vw;
      fs.writeFileSync(`${OUT}/L${lv + 1}_${n}人_${w}x${h}.png`, cv.toBuffer('image/png'));
    }
  }
  console.log('\n畫面存到', OUT);
}
