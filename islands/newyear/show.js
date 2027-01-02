/* 全真群島・新年煙火秀的總指揮
   Steven 12/31：「任何時刻進來……讓他暗下來，然後進行倒數，畫面正中間要一個 10 9 8 7 的倒數，類似跨年晚會的大螢幕……時間到以後各島就會開始釋放煙火」
                「連續這幾天只要在整點時刻的時候有表演秀就好了」「我希望有無人機表演秀，也有煙火秀」
                「不用設置略過，倒是可以在煙火結束後……設計一個引導玩家跟引導報名」
   一場＝天色暗下來（約 2 秒）→ 大大的數字倒數 10 秒 → 照配樂演完整首（Steven：「以配樂時間為主」；節目表在 fireworks.js 的 script）→ 天色慢慢亮回來 → 開場那一次，最後跳出引導小卡。約 3 分鐘。
   開場：打開頁面、畫面順了就演；從小遊戲或走走看回來、按上一頁、從分享連結直接去某座島的人不演（在 index.html 的頁首決定，window.__nyOpen）。
   整點：頁面一直開著的人，整點再看一場；正在寫信、看資訊卡、搭乘或搜尋時不打擾；4 分鐘內剛看過也不重演。
   日期：台灣時間 2026/12/31 00:00 到 2027/1/3 24:00；過了就什麼都不做。
   網址（測試用）：?ny=1 不看日期｜?ny=hour 不演開場，打開 25 秒後當成整點｜?ny=0 整個關掉。 */
import { createFireworks, VER } from './fireworks.js?v=v270102.1';
export { VER };
const FROM = Date.UTC(2026, 11, 30, 16), TO = Date.UTC(2027, 0, 3, 16);   // 台灣時間換成 UTC
const NEWYEAR = Date.UTC(2026, 11, 31, 16), GAP = 4 * 60000;

export function createShow(K) {
  const { camera, target, reduceMotion: soft, SND, ping } = K, $ = (id) => document.getElementById(id), root = document.documentElement;
  const q = new URLSearchParams(location.search).get('ny'), forced = q === '1' || q === 'hour';
  const inDates = (ms) => q !== '0' && (forced || (ms >= FROM && ms < TO));
  const F = createFireworks({ ...K, soft, watching: () => S.on && idle() }), ZERO = F.ZERO, STEP = F.STEP, COUNT = STEP * 10;   // ZERO：歸零是配樂的第幾秒；STEP：一個數字幾秒（配樂的兩拍，0.975 秒），數字跟著拍子換；COUNT：數完 10 個要幾秒
  const S = { on: false, phase: '', t: 0, dark: false, k: 0, zeroAt: 0, last: -1e12, drag: -1e9, skip: false, n: -1, q: [], end: 0 };
  let opening = !!window.__nyOpen && inDates(Date.now()), hourAt = q === 'hour' ? performance.now() + 25000 : 0, lastHour = 0;

  /* ---------- 倒數：大大的數字直接浮在夜空裡，沒有外框（Steven 12/31：「倒數不要有外框，感覺很像一個視窗」「倒數的數字再螢光燈效果一些」）。
     數字用空拍機的光點排出來，每一拍換一個數字、換一個顏色（1/1 起；之前是霓虹燈管） ---------- */
  const ui = document.createElement('div'); ui.id = 'nyShow';
  ui.innerHTML = '<div class="ny-wall" aria-hidden="true"><canvas></canvas><p class="ny-top"></p></div><p class="ny-say" role="status" aria-live="polite"></p>';
  document.body.appendChild(ui);
  const wall = ui.querySelector('.ny-wall'), cv = ui.querySelector('canvas'), top = ui.querySelector('.ny-top'), say = ui.querySelector('.ny-say'), g = cv.getContext('2d');
  const NEON = ['#ffb020', '#ff5a4a', '#ff4fa0', '#c65cff', '#6a7bff', '#2fb4ff', '#1fe0c8', '#5cf07a', '#ffd21f', '#ff7a2a'];
  // 每個字一筆或兩筆的走法，寬 0～1、高 0～1
  const TUBE = { 0: (p) => p.ellipse(0.5, 0.5, 0.5, 0.5, 0, 0, 6.2832), 1: (p) => { p.moveTo(0.2, 0.2); p.lineTo(0.58, 0); p.lineTo(0.58, 1); }, 2: (p) => { p.moveTo(0.02, 0.27); p.bezierCurveTo(0.04, -0.09, 0.98, -0.1, 0.98, 0.28); p.bezierCurveTo(0.98, 0.54, 0.3, 0.72, 0.02, 1); p.lineTo(1, 1); },
    3: (p) => { p.moveTo(0.04, 0.15); p.bezierCurveTo(0.26, -0.08, 0.94, -0.06, 0.94, 0.24); p.bezierCurveTo(0.94, 0.42, 0.7, 0.47, 0.4, 0.47); p.bezierCurveTo(0.74, 0.47, 1, 0.55, 1, 0.74); p.bezierCurveTo(1, 1.08, 0.2, 1.08, 0, 0.84); }, 4: (p) => { p.moveTo(0.74, 1); p.lineTo(0.74, 0); p.lineTo(0, 0.69); p.lineTo(1, 0.69); },
    5: (p) => { p.moveTo(0.92, 0); p.lineTo(0.14, 0); p.lineTo(0.07, 0.45); p.bezierCurveTo(0.34, 0.31, 1, 0.33, 1, 0.68); p.bezierCurveTo(1, 1.08, 0.22, 1.08, 0, 0.86); }, 6: (p) => { p.moveTo(0.84, 0); p.bezierCurveTo(0.34, 0.14, 0, 0.42, 0, 0.7); p.bezierCurveTo(0, 1.1, 1, 1.1, 1, 0.69); p.bezierCurveTo(1, 0.33, 0.18, 0.31, 0.02, 0.62); },
    7: (p) => { p.moveTo(0, 0); p.lineTo(1, 0); p.lineTo(0.36, 1); }, 8: (p) => { p.ellipse(0.5, 0.235, 0.4, 0.235, 0, 1.5708, 7.854); p.ellipse(0.5, 0.735, 0.5, 0.265, 0, -1.5708, 4.7124); }, 9: (p) => { p.moveTo(0.16, 1); p.bezierCurveTo(0.66, 0.86, 1, 0.58, 1, 0.3); p.bezierCurveTo(1, -0.1, 0, -0.1, 0, 0.31); p.bezierCurveTo(0, 0.67, 0.82, 0.69, 0.98, 0.38); } };
  let led = null;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  function fit() {
    const W = innerWidth, H = innerHeight, tall = H > W, cd = Math.min(devicePixelRatio || 1, 2), h = Math.round(tall ? Math.min(W * 0.76, H * 0.42) : H * (H < 500 ? 0.58 : 0.52)), cy = H / 2 + (H < 500 ? 12 : 0);
    cv.width = W * cd; cv.height = H * cd; cv.style.width = W + 'px'; cv.style.height = H + 'px'; top.style.top = Math.max(10, cy - h / 2 - (H < 500 ? 52 : 84)) + 'px';
    led = { cd, W: W * cd, H: H * cd, h: h * cd, cx: (W * cd) / 2, cy: cy * cd, low: H * (tall ? 0.05 : 0.1) * cd, form: {}, spark: {} };
  }
  // 一架空拍機＝一顆光點：中間亮白，外圍是燈的顏色，跟後面無人機表演同一個樣子
  const spark = (col) => led.spark[col] || (led.spark[col] = (() => { const s = Math.ceil(led.h * 0.1), c = canvas(s, s), x = c.getContext('2d'), r = s / 2, gr = x.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.13, '#ffffff'); gr.addColorStop(0.2, col); gr.addColorStop(0.3, col + 'c0'); gr.addColorStop(0.42, col + '40'); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, s, s); return c; })());
  /* ---------- 空拍機倒數（Steven 1/1：「前面倒數的部分可不可以用空拍機來組成那些阿拉伯數字的方式來呈現」）----------
     先從海上的煙火台起飛，歸位成 10；之後每一拍換一個數字：拍子到的前 0.36 秒起飛，拍子一到剛好排好，停半秒多讓人看清楚。歸零排成 Happy New Year，再往四面八方散開。
     用不到的空拍機把燈調暗，停在旁邊的夜空裡，像星星。位置只看「現在是第幾秒」（now，倒數開始＝0），跟配樂、整點對時都不會跑掉。 */
  const FLY = 0.36, NUM = 480, D = [], R = Array.from({ length: NUM }, (_, i) => [0, 1, 2, 3].map((k) => { const x = Math.sin((i + 1) * (12.9898 + k * 37.719)) * 43758.5453; return x - Math.floor(x); }));
  const trace = (f) => { const L = []; let x = 0, y = 0; const to = (a, b) => { L.at(-1).push([(x = a), (y = b)]); }; f({ moveTo(a, b) { L.push([[(x = a), (y = b)]]); }, lineTo: to, bezierCurveTo(a, b, c, d, e, g) { const X = x, Y = y; for (let i = 1; i <= 24; i++) { const t = i / 24, u = 1 - t; to(u * u * u * X + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * e, u * u * u * Y + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * g); } }, ellipse(cx, cy, rx, ry, rot, a0, a1) { L.push([]); for (let i = 0; i <= 48; i++) { const a = a0 + ((a1 - a0) * i) / 48; to(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); } } }); return L; };
  // 一個隊形：每個數字畫成兩條線，照同樣的間距排上空拍機；回傳 [x, y, 顏色]，以畫面中心為準
  function formation(txt) {   // 排不下 NUM 架就把間距放寬一點再排
    if (led.form[txt]) return led.form[txt]; let P; for (let k = 1; k < 2; k += 0.04) { P = txt === WISH ? wish(k) : arrange(txt, k); if (P.length <= NUM) break; } return (led.form[txt] = P);
  }
  function arrange(txt, loose) {
    const n = txt.length, cw = (c) => (c === '1' ? 0.34 : 0.62), gap = 0.32, wide = [...txt].reduce((s, c) => s + cw(c), 0) + gap * (n - 1), h = Math.min(led.h, (led.W * 0.8) / wide), lane = h * 0.078, P = []; let x0 = -wide / 2, gapPx = h * 0.036 * loose;
    [...txt].forEach((c) => { const col = NEON[(+txt - 1 + 10) % 10], mine = [];
      for (const q of trace(TUBE[c])) { const pts = q.map(([x, y]) => [(x0 + x * cw(c)) * h, (y - 0.5) * h]), shut = Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 1;
        for (const side of [-0.5, 0.5]) { const o = pts.map(([x, y], i) => { const a = pts[i ? i - 1 : shut ? pts.length - 2 : 0], b = pts[i < pts.length - 1 ? i + 1 : shut ? 1 : i], u = [x - a[0], y - a[1]], v = [b[0] - x, b[1] - y], lu = Math.hypot(...u) || 0, lv = Math.hypot(...v) || 0, A = lu ? [u[0] / lu, u[1] / lu] : [v[0] / lv, v[1] / lv], B = lv ? [v[0] / lv, v[1] / lv] : A, nx = -(A[1] + B[1]), ny = A[0] + B[0], l = Math.hypot(nx, ny) || 1, m = Math.min(1.5, 1 / Math.max(0.5, l / 2)); return [x + (nx / l) * lane * side * m, y + (ny / l) * lane * side * m]; });
          let L = 0; const acc = o.map((p, i) => (i ? (L += Math.hypot(p[0] - o[i - 1][0], p[1] - o[i - 1][1])) : 0)), N = Math.max(1, Math.round(L / gapPx)); for (let i = 0, j = 1; i < N + (shut ? 0 : 1); i++) { const w = (i / N) * L; while (j < o.length - 1 && acc[j] < w) j++; const f = (w - acc[j - 1]) / (acc[j] - acc[j - 1] || 1), p = [o[j - 1][0] + (o[j][0] - o[j - 1][0]) * f, o[j - 1][1] + (o[j][1] - o[j - 1][1]) * f, col]; if (!mine.some((z) => Math.hypot(z[0] - p[0], z[1] - p[1]) < gapPx * 0.72)) mine.push(p); } } }   // 筆畫交叉的地方不擠在一起
      P.push(...mine); x0 += cw(c) + gap; });
    P.dot = 1; return P;
  }
  /* 歸零之後（Steven 1/1：「改成 Happy New Year 空拍機來組成這些字，動作的順序就是倒數的阿拉伯數字，最後再組成 Happy New Year，如果一橫排太長可以考慮組成兩排」）：直拿兩排、橫的一排 */
  const WISH = 'Happy New Year', ABC = { H: [0.62, (p) => { p.moveTo(0, 0); p.lineTo(0, 1); p.moveTo(0.62, 0); p.lineTo(0.62, 1); p.moveTo(0, 0.5); p.lineTo(0.62, 0.5); }], a: [0.5, (p) => { p.ellipse(0.25, 0.69, 0.25, 0.31, 0, 0, 6.2832); p.moveTo(0.5, 0.38); p.lineTo(0.5, 1); }], p: [0.5, (p) => { p.moveTo(0, 0.38); p.lineTo(0, 1.36); p.ellipse(0.25, 0.69, 0.25, 0.31, 0, 0, 6.2832); }], y: [0.5, (p) => { p.moveTo(0, 0.38); p.lineTo(0.27, 0.99); p.moveTo(0.52, 0.38); p.lineTo(0.13, 1.36); }],
    N: [0.64, (p) => { p.moveTo(0, 1); p.lineTo(0, 0); p.lineTo(0.64, 1); p.lineTo(0.64, 0); }], e: [0.52, (p) => { p.moveTo(0.02, 0.68); p.lineTo(0.52, 0.68); p.ellipse(0.26, 0.69, 0.26, 0.31, 0, 0, -5.5); }], w: [0.78, (p) => { p.moveTo(0, 0.38); p.lineTo(0.2, 1); p.lineTo(0.39, 0.42); p.lineTo(0.58, 1); p.lineTo(0.78, 0.38); }], Y: [0.64, (p) => { p.moveTo(0, 0); p.lineTo(0.32, 0.5); p.lineTo(0.64, 0); p.moveTo(0.32, 0.5); p.lineTo(0.32, 1); }], r: [0.32, (p) => { p.moveTo(0, 0.38); p.lineTo(0, 1); p.moveTo(0, 0.66); p.bezierCurveTo(0.03, 0.42, 0.18, 0.36, 0.32, 0.4); }] };
  function wish(loose) {
    const rows = led.H > led.W ? ['Happy', 'New Year'] : [WISH], gap = 0.19, sp = 0.42, w1 = (r) => [...r].reduce((s, c, i) => s + (c === ' ' ? sp - gap : ABC[c][0] + (i ? gap : 0)), 0), hs = rows.map((r) => Math.min((led.W * 0.86) / w1(r), led.H * 0.25) * (rows.length > 1 && r === 'Happy' ? 0.9 : 1)), d = hs.at(-1) * 0.072 * loose, P = [], tops = [0]; hs.forEach((h, k) => tops.push(tops[k] + h * (k === hs.length - 1 ? 1.18 : 1.36) + hs.at(-1) * 0.22)); const y0 = -tops[hs.length] / 2 + led.low; let word = 0;
    rows.forEach((r, k) => { const h = hs[k]; let x0 = (-w1(r) / 2) * h; [...r].forEach((c, i) => { if (c === ' ') { x0 += (sp - gap) * h; word++; return; } if (i) x0 += gap * h; const mine = [], col = word === 1 ? '#ff4a38' : '#ffb42e';
        for (const q of trace(ABC[c][1])) { const o = q.map(([x, y]) => [x0 + x * h, y0 + tops[k] + y * h]); let L = 0; const acc = o.map((p, j) => (j ? (L += Math.hypot(p[0] - o[j - 1][0], p[1] - o[j - 1][1])) : 0)), n = Math.max(1, Math.round(L / d)); for (let a = 0, j = 1; a <= n; a++) { const w = (a / n) * L; while (j < o.length - 1 && acc[j] < w) j++; const f = (w - acc[j - 1]) / (acc[j] - acc[j - 1] || 1), p = [o[j - 1][0] + (o[j][0] - o[j - 1][0]) * f, o[j - 1][1] + (o[j][1] - o[j - 1][1]) * f, col]; if (!mine.some((z) => Math.hypot(z[0] - p[0], z[1] - p[1]) < d * 0.7)) mine.push(p); } }
        P.push(...mine); x0 += ABC[c][0] * h; }); word++; });
    P.dot = Math.min(1.3, (d / led.h) * 36); P.pad = d * 1.7; return P;
  }
  // 沒排進數字的：散在數字外圍的夜空，燈很暗
  const spare = (i) => { const [a, b, c] = R[i], t = a * 6.2832, r = 0.72 + 0.5 * b; return [Math.cos(t) * led.W * 0.5 * r, Math.sin(t) * Math.min(led.H * 0.5, led.h * 1.05) * r - led.h * 0.05 * c]; };
  const PLAN = [...Array(10).keys()].map((k) => [String(10 - k), k * STEP]).concat([[WISH, COUNT]]), LAND = 0.45, OFF = COUNT + 5, GONE = COUNT + 7.2; let step = -1;
  const pos = (d, now) => { const k = clamp01((now - d.t0) / (d.t1 - d.t0)), e = k * k * (3 - 2 * k), m = Math.sin(e * Math.PI); return [d.x0 + (d.x1 - d.x0) * e + d.bx * m, d.y0 + (d.y1 - d.y0) * e + d.by * m, m, e]; }, clamp01 = (x) => Math.max(0, Math.min(1, x));
  function fly(txt, t0, t1, now) {   // 每一個位置找最近的那一架飛過去，飛的距離短、不會亂成一團
    const F2 = formation(txt), left = new Set(D.keys()), set = (i, x, y, col, a, dot) => { const d = D[i], [X, Y] = pos(d, now), L = Math.hypot(x - X, y - Y), lag = R[i][0] * 0.22 * (t1 - t0); Object.assign(d, { x0: X, y0: Y, x1: x, y1: y, c0: d.c1, c1: col, a0: d.a1, a1: a, s0: d.s1, s1: dot, t0: t0 + lag, t1: t1 - (0.22 * (t1 - t0) - lag) * 0.5, bx: (R[i][1] - 0.5) * L * 0.5, by: (R[i][2] - 0.7) * L * 0.4 }); };
    const order = F2.map((_, i) => i).sort((a, b) => R[a][3] - R[b][3]), now2 = D.map((d) => pos(d, now)); for (const j of order) { const p = F2[j]; let best = -1, bd = 1e18; for (const i of left) { const q = now2[i], d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (D[i].a1 < 0.5 ? led.h * led.h * 0.02 : 0); if (d < bd) { bd = d; best = i; } } left.delete(best); set(best, p[0], p[1], p[2], 1, F2.dot); }
    for (const i of left) { const [x, y] = spare(i); set(i, x, y, F2[0][2], 0.3, 0.7); }
  }
  function swarm(now) {
    if (!led) { const was = step; fit(); if (was >= 0) { D.length = 0; } step = -1; }
    if (!D.length) {   // 起飛：從海上的三座煙火台（看不到就從畫面下緣）
      const from = F.pads().map((v) => { const p = v.project(camera); return Math.abs(p.x) < 1.1 && p.z < 1 ? [p.x * led.W / 2, clamp01((1 - p.y) / 2) * led.H - led.cy] : null; }).filter(Boolean); if (!from.length) from.push([-led.W * 0.3, led.H * 0.56], [0, led.H * 0.56], [led.W * 0.3, led.H * 0.56]);
      for (let i = 0; i < NUM; i++) { const p = from[i % from.length], x = p[0] + (R[i][1] - 0.5) * led.h * 0.12, y = p[1] + (R[i][2] - 0.5) * led.h * 0.05; D.push({ x0: x, y0: y, x1: x, y1: y, t0: now - 1, t1: now, bx: 0, by: 0, c0: NEON[9], c1: NEON[9], a0: 0, a1: 0, s0: 0.6, s1: 0.6 }); }
      if (now < 0) { step = 0; fly('10', now, 0, now); } else { step = PLAN.findLastIndex(([, t]) => now >= t); fly(PLAN[step][0], now - 0.02, now - 0.01, now - 0.02); }   // 轉了手機、半路才開始：直接排好現在這個數字
    }
    while (step < PLAN.length - 1 && now >= PLAN[step + 1][1] - (soft ? 0 : FLY)) { step++; fly(PLAN[step][0], PLAN[step][1] - FLY, PLAN[step][1] + (step === 10 ? LAND : 0), Math.min(now, PLAN[step][1] - FLY + 0.001)); }
    g.clearRect(0, 0, cv.width, cv.height); F.wash.c = step === 10 ? '#ff9a3a' : NEON[(10 - step - 1 + 10) % 10]; F.wash.a = now >= GONE ? 0 : 0.42 * clamp01((now + 1) / 1.2) * (1 - clamp01((now - OFF) / 1.2)); if (now >= GONE) return; 
    const yaw = soft ? 0 : Math.sin(now * 0.8) * 0.2, cs = Math.cos(yaw), sn = Math.sin(yaw), far = led.h * 3.4, k0 = soft ? clamp01((now - PLAN[step][1]) / 0.25) : 1, out = soft ? 0 : clamp01((now - OFF) / (GONE - OFF)), fade = soft ? 1 - clamp01((now - OFF) / 1.2) : 1;
    if (step === 10 && !out) { const W2 = formation(WISH), q = led.dim || (led.dim = (() => { const r = Math.ceil(W2.pad * 1.9), c = canvas(r * 2, r * 2), x = c.getContext('2d'), gr = x.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, 'rgba(6,8,26,0.3)'); gr.addColorStop(0.5, 'rgba(6,8,26,0.16)'); gr.addColorStop(1, 'rgba(6,8,26,0)'); x.fillStyle = gr; x.fillRect(0, 0, r * 2, r * 2); return c; })()); g.globalAlpha = clamp01((now - COUNT) / LAND) * fade; for (const p of W2) { const f = far / (far - p[0] * sn); g.drawImage(q, led.cx + p[0] * cs * f - q.width / 2, led.cy + p[1] * f - q.width / 2); } }   // 字的後面就是煙火：光點底下墊一層暗，才讀得到
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NUM; i++) { const d = D[i], r = R[i], put = (t, al, big) => { let [x, y, m, e] = soft ? [d.x1, d.y1, 0, 1] : pos(d, t);
        if (out > 0) { const q = 1 - Math.pow(1 - out, 2.2), a = Math.atan2(y, x) + (r[1] - 0.5) * 1.4; x += Math.cos(a) * led.h * (0.5 + 1.5 * r[0]) * q; y += Math.sin(a) * led.h * (0.5 + 1.1 * r[2]) * q - led.h * 0.35 * q * q; }
        if (!soft) { x += Math.sin(now * 1.7 + r[1] * 6.3) * led.h * 0.0026; y += Math.cos(now * 2.1 + r[2] * 6.3) * led.h * 0.0026; }
        const z = x * sn + m * led.h * (r[3] - 0.5) * 0.7, f = far / (far - z), a = (d.a0 + (d.a1 - d.a0) * e) * al * (1 - out) * fade * k0 * (d.a1 < 0.5 ? 0.75 + 0.25 * Math.sin(now * 3 + r[0] * 6.3) : 1), s = spark(e < 0.5 ? d.c0 : d.c1), w = s.width * (d.s0 + (d.s1 - d.s0) * e) * f * big; if (a < 0.01) return; g.globalAlpha = Math.min(1, a); g.drawImage(s, led.cx + x * cs * f - w / 2, led.cy + y * f - w / 2, w, w); };
      if (!soft && now > d.t0 && now < d.t1) { put(now - 0.045, 0.22, 0.7); put(now - 0.022, 0.4, 0.85); } put(now, 1, 1); }   // 飛的時候拖一小段尾巴
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  addEventListener('resize', () => { led = null; });

  /* 演出中還沒有聲音：提示放大、寫清楚（剛切回來、系統不讓自動播時也會出現）；演完還給群島原本那一句 */
  const tip = $('soundHint'), tipWas = tip ? tip.textContent : ''; let tipOn = '';
  function hint() {
    if (!tip) return; const v = !(S.on && S.phase !== 'out') ? '' : F.sound.A.plays ? '🔊 點一下，配樂繼續' : '🔊 點一下，打開配樂'; if (v) { const need = F.sound.needTap; if (tip.classList.contains('on') !== need) tip.classList.toggle('on', need); }
    if (v !== tipOn) { tipOn = v; tip.textContent = v || tipWas; if (!v) K.syncHint(); }
  }
  /* ---------- 會不會打擾到人 ---------- */
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const busy = () => K.busy() || [...document.querySelectorAll('[role=dialog]:not([hidden])')].some((e) => !ui.contains(e) && shown(e)) || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');

  function start(zeroIn = 0, first = false) {   // zeroIn：整點那場，幾秒後要剛好數到零
    if (S.on && S.phase !== 'out') return; S.on = true; S.first = first; S.phase = 'dim'; S.pre = false; guide.hide(); S.t = 0; S.drag = -1e9; S.skip = false; S.q = []; S.n = -1; S.dimFor = zeroIn ? Math.max(0.6, zeroIn - COUNT) : F.LEAD - COUNT + ZERO;   // 每一場的配樂都從檔案最前面放起，畫面跟著它走
     S.dark = true; S.home = K.pose(); led = null; D.length = 0; step = -1;
    if (first) { S.k = 1; if (K.dusk) K.dusk(); }   // 開場那一次：天色在載入畫面裡就慢慢暗好了，收起來的時候直接是晚上，不閃白天
    root.classList.add('ny-show'); ui.className = 'on'; wall.className = 'ny-wall'; S.eve = Date.now() < NEWYEAR; top.textContent = S.eve ? '一起倒數，迎接 2027' : '一起倒數，新年快樂';   /* 開演那一刻還在 12/31，就說迎接 2027 */ say.textContent = '新年煙火秀，倒數 10 秒'; K.quiet(); K.updateSky(); K.measureFree(); if (!first) F.sound.load();
    cam.id = ''; if (first) { cam.id = 'open'; cam.k = 1; } F.begin();
  }
  /* ---------- 運鏡 ----------
     Steven 12/31 晚上：「視角可以對著全真島，周圍不要留白太多……可以看到中間的全真島，還有周圍的幾個群島都在施放。等到水舞的時候再運鏡到水舞區，燈光秀的時候再運鏡到燈光區，適當時機再運鏡回來全真群島做環景拍攝」
     每一段寫成「第 m 秒看哪裡、從哪個方位、多高、多遠」，每一格照配樂的時間算，換段時用幾秒鐘順順地接過去。
       開場～27.3  對著全真島慢慢靠近、微微繞著走　27.3～60.7 繞著希望島看水舞　60.7～84.3 青春舞台島燈光秀
       84.3～168   回到全真島，繞一整圈環景，最後停在正面收尾（1/2 讀經會考當天，84.3～93.5 先停在迎賓島的充氣拱門前面） */
  const V = (x, y, z) => K.home.target.clone().set(x, y, z), RAD = Math.PI / 180, H0 = Math.atan2(K.home.pos.x - K.home.target.x, K.home.pos.z - K.home.target.z) / RAD, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function scene(m) {
    const asp = innerWidth / innerHeight, tall = asp < 1, w = 2 * Math.tan((camera.fov * Math.PI) / 360), fit = (wide, high) => Math.max(wide / (w * asp), high / w), T = K.islands.temple;
    if (m >= 27.3 && m < 60.7) { const I = K.islands.hope; return { id: 'hope', dur: 3.4, t: V(I.x, tall ? 9 : 5, I.z), az: 2 + (m - 27.3) * 3, el: tall ? 22 : 17, d: fit(32, 36) }; }
    if (m >= 60.7 && m < 84.3) { const I = K.islands.stage; return { id: 'stage', dur: 3.2, t: V(I.x, tall ? 13 : 6.4, I.z), az: 13 - (m - 60.7) * 1.15, el: tall ? 9 : 8, d: fit(27, tall ? 27 : 31) }; }   // 高度要裝得下煙花架（pyro.js）和往上噴的火花；下面留一截海面，看得到倒影
    if (m >= 84.3 && m < 93.5 && K.exam && K.exam()) { const I = K.islands.g3; return { id: 'exam', dur: 3.2, t: V(I.x, tall ? 8.5 : 6.2, I.z), az: -7 + (m - 84.3) * 1.6, el: tall ? 7 : 6, d: fit(11.5, 15) }; }   // 讀經會考當天（2027/1/2）：先到門口看充氣拱門，再接環景（Steven 1/1：「上架，加運鏡」）
    const d = fit(52, 72), y = tall ? 21 : 19, el = tall ? 17 : 15;
    if (m < 27.3) { const k = clamp((m + 8) / 12, 0, 1); return { id: 'open', dur: 2.6, t: V(T.x, y, T.z), az: H0 - 14 + Math.max(0, m + 6) * 1.7, el, d: d * (1.14 - 0.14 * k * k * (3 - 2 * k)) }; }
    const u = clamp((m - 84.3) / 83, 0, 1), last = clamp((m - 150) / 14, 0, 1); return { id: 'round', dur: 3.8, t: V(T.x, y, T.z), az: H0 - 360 * (1 - u), el: el + 3 * Math.sin(u * Math.PI), d: d * (1 + 0.1 * last * last * (3 - 2 * last)) };
  }
  const cam = { id: '', from: null, k: 1, dur: 1 };
  /* Steven 12/31 用手機看「在水舞的時候不會運鏡到水舞區」——手機要點一下才有配樂，那一下以前被當成自己轉過畫面，後面的運鏡就全停了。
     現在點一下不算；真的拖曳、縮放、滾輪才讓開，手停下來 4 秒後鏡頭再接回去 */
  const idle = () => performance.now() - S.drag > 4000;
  function direct(m, dt) {
    if (soft || S.skip) return; if (!idle()) { cam.id = ''; return; }
    const q = scene(m); if (q.id !== cam.id) { const r = camera.position.clone().sub(target), d = r.length(); cam.from = { t: target.clone(), az: Math.atan2(r.x, r.z) / RAD, el: Math.asin(r.y / d) / RAD, d }; cam.from.az += Math.round((q.az - cam.from.az) / 360) * 360; cam.dur = cam.id ? q.dur : 3; cam.id = q.id; cam.k = 0; }
    if (cam.k < 1) { cam.k = Math.min(1, cam.k + dt / cam.dur); const f = cam.from, k = cam.k * cam.k * cam.k * (cam.k * (6 * cam.k - 15) + 10), up = Math.sin(Math.PI * k) * Math.min(1, f.t.distanceTo(q.t) / 30); q.t.lerpVectors(f.t, q.t, k); q.az = f.az + (q.az - f.az) * k; q.el = f.el + (q.el - f.el) * k + up * 7; q.d = f.d * Math.pow(q.d / f.d, k) * (1 + up * 0.18); }   // 換地方時鏡頭先升高一點再落下，不從島上擦過去
    const c = Math.cos(q.el * RAD) * q.d, p = q.t.clone(); p.x += Math.sin(q.az * RAD) * c; p.z += Math.cos(q.az * RAD) * c; p.y += Math.sin(q.el * RAD) * q.d; K.cam(q.t, p);
  }
  { const P = new Map(), hold = () => { if (S.on && S.phase !== 'out') S.drag = performance.now(); }, out = (e) => { P.delete(e.pointerId); };
    addEventListener('pointerdown', (e) => { if (e.isPrimary) P.clear(); if (!ui.contains(e.target)) P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size > 1) hold(); }, true);
    addEventListener('pointermove', (e) => { const a = P.get(e.pointerId); if (a && (e.buttons || e.pointerType === 'touch') && Math.hypot(e.clientX - a[0], e.clientY - a[1]) > 14) hold(); }, true);
    addEventListener('pointerup', out, true); addEventListener('pointercancel', out, true); addEventListener('wheel', hold, { capture: true, passive: true }); }
  const at = (t, f) => S.q.push([t, f]);
  function zero() {
    S.phase = 'go'; S.t = 0; say.textContent = 'Happy New Year，煙火秀開始'; S.n = WISH; S.nAt = 0; wall.classList.add('party');
    S.end = F.script(at); at(5, () => wall.classList.add('gone')); at(7.2, () => wall.classList.add('off'));
  }
  function stop(fast) {   // fast：頁面切走、有別的事要忙，提早收掉
    if (!S.on || S.phase === 'out') return; S.phase = 'out'; S.cut = !!fast; S.t = 0; S.q = []; S.dark = false; F.finish(fast); wall.classList.add('off'); ui.classList.remove('on'); root.classList.remove('ny-show'); window.__nyOpen = false; K.updateSky(); K.measureFree(); S.last = Date.now();
    if (!soft && !S.skip && idle()) { const h = S.home; K.flyTo(h.t, h.p, fast ? 1.4 : 2.4, () => { if (h.spin) K.spin(); }); }
    if (S.first && !fast) { window.__nyQ = []; guide.show(); return; }   // 引導小卡已經把第一次的操作說明合在一起，不再跳第二張
    const L = window.__nyQ || []; window.__nyQ = []; setTimeout(() => L.forEach((f) => { try { f(); } catch (e) {} }), 700);
  }
  addEventListener('keydown', (e) => { if (!S.on || S.phase === 'out') return; if (/^Arrow|^Escape$/.test(e.key)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.on && S.zeroAt && S.phase !== 'go') stop(true); });

  /* ---------- 引導小卡：煙火演完，一起去玩、也可以報名。已經報過名的人（有「登島成功」徽章）就不再催，改成引導去玩 ---------- */
  const guide = (() => {
    const el = document.createElement('div'); el.id = 'nyGuide'; el.className = 'card'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '接下來去哪裡'); document.body.appendChild(el);
    const G = { on: false }, hide = () => { if (!G.on) return; el.classList.remove('on'); root.classList.remove('ny-guide'); G.on = false; K.refresh(); setTimeout(() => { if (!G.on) el.hidden = true; }, 350); K.seen(); };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ny]'); if (!b) return; const a = b.dataset.ny; hide(); if (a === 'join') K.join(); if (a === 'play') K.play(); if (a === 'again') { if (SND.music) F.sound.go(); start(); } });   // 跟第一次按啟動球一樣：按下去那一刻就從頭放，畫面跟著音樂
    new MutationObserver(() => { if (!K.panel.hidden) hide(); }).observe(K.panel, { attributes: true, attributeFilter: ['hidden'] });   // 點了島、資訊卡打開，小卡就收掉
    const boat = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5h18l-2.2 4H5.2z"/><path d="M12 16.5V4l6 8.5h-6"/></svg>';
    return { el, hide, get on() { return G.on; }, show() {
      const mine = K.joined(), walk = `<a class="ny-b${mine ? ' main' : ''}" href="walk/anime/" data-ny="walk">${mine ? boat + '搭船走走看' : '先逛逛'}</a>`;
      el.innerHTML = `<button type="button" class="icon sm ny-x" data-ny="x" aria-label="關閉"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <b>${mine ? '新年快樂，歡迎回島上' : '新年快樂，一起登島吧'}</b><p>${mine ? '今年也攜手同行，先去島上玩一圈' : '2027 每月一天，我們攜手同行'}</p>
        <div class="ny-btns">${mine ? walk + '<button type="button" class="ny-b" data-ny="play">玩小遊戲</button>' : `<button type="button" class="ny-b main" data-ny="join">${boat}我要登島</button>` + walk}</div>
        <div class="ny-foot"><small>${K.touch ? '一指旋轉，兩指縮放，點島看介紹' : '拖曳旋轉，滾輪縮放，點島看介紹'}</small><button type="button" data-ny="again">再看一次 ›</button></div>`;
      G.on = true; K.refresh(); el.hidden = false; root.classList.add('ny-guide');   // 品牌卡先收成小膠囊，小卡關掉就照原本的規則打開
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    } };
  })();

  /* 打開頁面後，等畫面順了才開始：連續 12 格都不太慢；最多等 3 秒（這段時間載入畫面還蓋著） */
  let ok = 0, age = 0; const track = opening && SND.music ? F.sound.ready() : Promise.resolve(false);   // 配樂先下載好（後面會等它，最多等 12 秒）
  /* 瀏覽器規定：網頁要被點過一次才准發出聲音，iPhone 沒有例外。Steven 12/31：「有些人可能會忘記再按一次就完全聽不到聲音」→ 不能自己出聲的時候，載入畫面停在一顆大按鈕，
     按下去才開始倒數，聲音同時出來，不會有人漏掉。已經准許出聲的瀏覽器（部分電腦）、把輕音樂關掉的人，照樣自動開演。先用一小段沒有聲音的檔案試試看准不准 */
  let loud = null, asked = false; const QUIET = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
  if (opening) { try { const a = new Audio(QUIET), p = a.play(); if (p && p.then) p.then(() => { loud = true; a.pause(); }, () => { loud = false; }); } catch (e) { loud = false; } }
  const soon = (p, sec, v) => Promise.race([p, new Promise((r) => setTimeout(() => r(v), sec * 1000))]);
  let drawn = 0;
  function waitSmooth(raw) {
    if (asked) return; age += Math.min(raw, 0.5); drawn++; ok = raw < 0.09 ? ok + 1 : 0;
    if (busy() && age > 0.8) { opening = false; window.__nyOpen = true; S.on = true; S.home = K.pose(); S.skip = true; stop(true); S.skip = false; return; }
    if (!SND.music || !K.ask) { if ((age > 0.8 && ok >= 12) || age > 3) { opening = false; start(0, true); } return; }
    if (loud === null ? age < 1 : drawn < 4) return;   // 准不准出聲馬上就知道；要停下來等人按的話，不用等畫面順
    asked = opening = true; const c = K.composer, draw3 = c.render; c.render = () => {};   // 等配樂、等人按的時候，後面的 3D 先不畫：手機不發燙，啟動球的電弧也才順
    const begin = () => { c.render = draw3; asked = opening = false; start(0, true); }, ask = () => K.ask(() => { F.sound.go(); begin(); }, soon(track, 12, false));   // 配樂好了球才亮起來可以按；12 秒還沒好就先讓人按，邊載邊播
    if (!loud) return ask();
    soon(track, 8, false).then(() => soon(F.sound.go(), 2.5, false)).then((yes) => { if (yes) return begin(); F.sound.A.hold = true; F.sound.A.el.pause(); ask(); });   // 可能准：直接播播看，真的有聲音才自動開演，不然一樣停在啟動球
  }
  function checkHour() {
    const now = Date.now(); let left;
    if (hourAt) { left = (hourAt - performance.now()) / 1000; if (left < -1) hourAt = 0; } else { const next = Math.ceil(now / 3600000) * 3600000; left = (next - now) / 1000; if (next === lastHour || !inDates(next)) return; if (left < 12.4) lastHour = next; }
    if (left > 12.4 || left < COUNT + 0.6 || S.on || document.hidden || now - S.last < GAP || busy()) return; hourAt = 0; S.zeroAt = performance.now() + left * 1000; start(left);
  }

  let wasOn = false;
  const cap = (raw) => Math.min(raw, 0.25);   // 卡一下就等一下，數字不會跳過去
  return {
    F, S, K, start, stop, guide, get on() { return S.on && S.phase !== 'out'; }, get dark() { return S.dark; }, get slow() { return S.on; }, get opening() { return opening; }, inDates, scene, hour(sec) { hourAt = performance.now() + sec * 1000; S.last = 0; },   // hour：測試用，假裝幾秒後就是整點
   
    frame(raw) {
      if (opening) waitSmooth(raw); else checkHour();
      F.decor(inDates(Date.now()));
      if (S.on) {
        const dt = cap(raw); S.t += dt;
        if (S.phase === 'dim') { if (S.zeroAt ? performance.now() >= S.zeroAt - COUNT * 1000 : S.t >= S.dimFor) { S.phase = 'count'; S.t = 0; wall.classList.add('in'); } else { const left = S.zeroAt ? (S.zeroAt - performance.now()) / 1000 - COUNT : S.dimFor - S.t; if (left < 2) { wall.classList.add('in'); swarm(-Math.max(0.001, left)); } } }
        if (S.phase === 'count') { if (S.zeroAt) S.t = COUNT - (S.zeroAt - performance.now()) / 1000; 
          if (!S.pre && S.t >= COUNT - 1.6) { S.pre = true; F.prelude(); }
          if (S.t >= COUNT) { S.zeroAt = 0; zero(); } else swarm(S.t); }
        if (S.phase === 'go') { if (S.t < 7.4) swarm(COUNT + S.t); for (let i = 0; i < S.q.length; i++) if (S.q[i][0] <= S.t) { const f = S.q[i][1]; S.q.splice(i--, 1); f(); } if (S.t >= S.end) stop(false); }
        if (S.phase === 'out' && S.t > 6) { S.on = false; F.clear(); }
      }
      /* 整場以配樂的時間為主：m＝配樂第幾秒（還沒開始是負的）；有在放音樂時，畫面的時鐘跟著音樂走 */
      const song = () => (S.phase === 'go' ? S.t + ZERO : S.phase === 'count' ? S.t - COUNT + ZERO : S.phase === 'dim' ? (S.zeroAt ? ZERO - (S.zeroAt - performance.now()) / 1000 : S.t - S.dimFor - COUNT + ZERO) : -9), pos = F.sound.pos; let m = song();
      if (pos !== null && (S.phase === 'go' || ((S.phase === 'count' || S.phase === 'dim') && !S.zeroAt))) { const d = pos - m; if (d > -F.WAIT - 0.5 && d < 60) { S.t += Math.abs(d) < 0.2 ? d * Math.min(1, raw * 3) : Math.max(d, -cap(raw)); m = song(); } }   // 手機忙不過來、畫面慢了，就跳到音樂那一刻；音樂慢了，畫面停著等它（不倒退），不去動音樂
      if (S.on && S.phase !== 'out') direct(S.phase === 'dim' ? ZERO - COUNT - 0.01 : m, cap(raw));
      F.music = m > 0 ? m : S.phase === 'out' ? F.DUR : -1; F.sound.sync(S.phase === 'out' ? (S.on && !S.cut ? 1e3 : null) : S.on ? m : null, !!S.zeroAt);
      hint();
      S.k += ((S.dark ? 1 : 0) - S.k) * (1 - Math.exp(-raw * 2.4)); if (!S.dark && S.k < 0.004) S.k = 0;
      if (S.phase === 'go' && S.on) {   // 瞭望氣球會飄到鏡頭前面：看舞台、環景繞到牠後面這兩段，氣球先升高讓開（牠自己每一格都會回到原位，這裡只是加高）
        const e = (a, b) => { const x = clamp((m - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }; K.movers[0][0].position.y += 78 * (e(50, 60) - e(88, 98) + e(126, 135) - e(148, 158)); }
      if (S.on || S.k > 0 || wasOn) F.frame(raw, S.k); wasOn = S.on || S.k > 0;   // 最後多叫一次，把霧和移軸還原
    },
  };
}
