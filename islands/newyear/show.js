/* 全真群島・新年煙火秀的總指揮
   Steven 12/31：「任何時刻進來……讓他暗下來，然後進行倒數，畫面正中間要一個 10 9 8 7 的倒數，類似跨年晚會的大螢幕……時間到以後各島就會開始釋放煙火」
                「連續這幾天只要在整點時刻的時候有表演秀就好了」「我希望有無人機表演秀，也有煙火秀」
                「不用設置略過，倒是可以在煙火結束後……設計一個引導玩家跟引導報名」
   一場＝天色暗下來（約 2 秒）→ 大大的數字倒數 10 秒 → 照配樂演完整首（Steven：「以配樂時間為主」；節目表在 fireworks.js 的 script）→ 天色慢慢亮回來 → 開場那一次，最後跳出引導小卡。約 3 分鐘。
   開場：打開頁面、畫面順了就演；從小遊戲或走走看回來、按上一頁、從分享連結直接去某座島的人不演（在 index.html 的頁首決定，window.__nyOpen）。
   整點：頁面一直開著的人，整點再看一場；正在寫信、看資訊卡、搭乘或搜尋時不打擾；4 分鐘內剛看過也不重演。
   日期：台灣時間 2026/12/31 00:00 到 2027/1/3 24:00；過了就什麼都不做。
   網址（測試用）：?ny=1 不看日期｜?ny=hour 不演開場，打開 25 秒後當成整點｜?ny=0 整個關掉。 */
import { createFireworks, VER } from './fireworks.js?v=v270101.1';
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
     數字是一根彎出來的霓虹燈管：中間亮白、外圍有色光暈，每跳一個數字柔柔地亮一下、換一個顏色。燈管先畫好放著，每一格只貼圖 ---------- */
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
  let led = null, dust = [];
  function fit() {
    const W = innerWidth, H = innerHeight, tall = H > W, cd = Math.min(devicePixelRatio || 1, 1.6), h = Math.round(tall ? Math.min(W * 0.72, H * 0.4) : H * (H < 500 ? 0.56 : 0.5)), cy = H / 2 + (H < 500 ? 12 : 0);
    cv.width = W * cd; cv.height = H * cd; cv.style.width = W + 'px'; cv.style.height = H + 'px'; top.style.top = Math.max(10, cy - h / 2 - (H < 500 ? 52 : 84)) + 'px'; ui.style.setProperty('--ny-low', cy + h / 4 + (H < 500 ? 22 : 34) + 'px'); dust = [];
    led = { cd, W: W * cd, h: h * cd, cx: (W * cd) / 2, cy: cy * cd, txt: '', on: [], spark: {} };
  }
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const spark = (col) => led.spark[col] || (led.spark[col] = (() => { const s = Math.ceil(led.h * 0.075), c = canvas(s, s), x = c.getContext('2d'), r = s / 2, gr = x.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.16, '#ffffff'); gr.addColorStop(0.3, col); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, s, s); return c; })());
  function glyph(txt) {
    const long = txt.length > 2, n = txt.length, cw = (c) => (c === '1' && !long ? 0.42 : 0.6), col = long ? '#ffb020' : NEON[(+txt - 1 + 10) % 10]; let h = led.h * (long ? 0.5 : 1); const gap = 0.3, wide = (hh) => [...txt].reduce((s, c) => s + cw(c) * hh, 0) + gap * hh * (n - 1); h = Math.min(h, (h * led.W * 0.84) / wide(h));
    const tw = h * (long ? 0.105 : 0.085), pad = tw * 4.6, w = wide(h) + pad * 2, H = h + pad * 2, path = new Path2D(); let x0 = pad; for (const c of txt) { const p = new Path2D(); TUBE[c](p); path.addPath(p, new DOMMatrix([cw(c) * h, 0, 0, h, x0, pad])); x0 += cw(c) * h + gap * h; }
    const lay = (f) => { const c = canvas(w, H), x = c.getContext('2d'); x.lineCap = x.lineJoin = 'round'; f(x); return c; }, st = (x, c, k, blur = 0, sc = c) => { x.strokeStyle = c; x.lineWidth = tw * k; x.shadowBlur = blur * tw; x.shadowColor = sc; x.stroke(path); };
    led.glow = lay((x) => { st(x, col, 1.1, 4.4); st(x, col, 0.9, 2.2); }); led.tube = lay((x) => { st(x, 'rgba(6,8,26,0.5)', 1.7, 0.9, 'rgba(6,8,26,0.9)'); st(x, col, 1.06, 1.3); st(x, '#ffffff', 0.62, 0.55, col); st(x, '#ffffff', 0.4); });   // 深色墊底：白天剛變暗時也看得清楚
    led.col = col; led.gw = w; led.gh = H;
    // 消散用的光點：沿著燈管撒
    const q = 7 * led.cd, m = canvas(w / q, H / q), mx = m.getContext('2d', { willReadFrequently: true }); mx.scale(1 / q, 1 / q); mx.lineCap = mx.lineJoin = 'round'; mx.lineWidth = tw * 1.05; mx.strokeStyle = '#fff'; mx.stroke(path); const d = mx.getImageData(0, 0, m.width, m.height).data; led.on = []; for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) if (d[(y * m.width + x) * 4 + 3] > 90) for (let k = 0; k < 2; k++) led.on.push([(x + Math.random()) * q - w / 2, (y + Math.random()) * q - H / 2, Math.random() * 6.3]);
  }
  /* u：這個數字出現多久（0～1）。換下一個時，燈管碎成一顆一顆的光點往四面八方飛散：先衝開、再像灰燼一樣慢慢飄、越來越小（Steven 12/31：「每一個數字消散可以在消散的更散的感覺」） */
  function draw(txt, u, dt = 0.016) {
    if (!led) fit(); const { cx, cy } = led, unit = Math.min(cv.width, cv.height * 0.7);
    if (led.txt !== txt) { if (led.txt && !soft) for (const [x, y, r] of led.on) { const a = Math.atan2(y, x) + Math.sin(r * 5) * 0.9, v = unit * (0.35 + 2.3 * Math.pow((r * 13.7) % 1, 1.5)); dust.push([x + cx, y + cy, Math.cos(a) * v, Math.sin(a) * v - unit * 0.05, 0, 0.9 + ((r * 7.3) % 1) * 1.3, r, spark(led.col)]); } led.txt = txt; if (txt) glyph(txt); }
    g.clearRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
    dust = dust.filter((d) => { d[4] += dt; const k = d[4] / d[5]; if (k >= 1) return false; const f = Math.exp(-dt * 2.6); d[2] *= f; d[3] = d[3] * f + unit * 0.05 * dt; d[0] += d[2] * dt + Math.sin(d[6] * 9 + d[4] * 3.1) * unit * 0.035 * dt; d[1] += d[3] * dt + Math.cos(d[6] * 7 + d[4] * 2.7) * unit * 0.035 * dt; const w = (d[7].width / 2) * (1.05 - 0.6 * k); g.globalAlpha = (1 - k) * (1 - k); g.drawImage(d[7], d[0] - w, d[1] - w, w * 2, w * 2); return true; });
    if (txt) {   // 亮起來用 0.2 秒、再慢慢回到平常的亮度，不會一閃一閃
      const inn = soft ? 1 : 1 - Math.pow(1 - Math.min(1, u / 0.2), 3), pulse = soft ? 0.4 : Math.min(1, u / 0.16) * Math.exp(-Math.max(0, u - 0.16) * 3.2), z = 0.92 + 0.08 * inn, w = led.gw * z, h = led.gh * z, x = cx - w / 2, y = cy - h / 2;
      g.globalAlpha = inn * (0.55 + 0.45 * pulse); g.drawImage(led.glow, x, y, w, h); if (pulse > 0.05) { const k = 1 + pulse * 0.05; g.globalAlpha = inn * pulse * 0.8; g.drawImage(led.glow, cx - (w * k) / 2, cy - (h * k) / 2, w * k, h * k); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = inn; g.drawImage(led.tube, x, y, w, h);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  addEventListener('resize', () => { led = null; S.n = -1; });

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
    if (S.on && S.phase !== 'out') return; S.on = true; S.first = first; S.phase = 'dim'; S.pre = false; S.lead = false; guide.hide(); S.t = 0; S.drag = -1e9; S.skip = false; S.q = []; S.n = -1; S.dimFor = zeroIn ? Math.max(0.6, zeroIn - COUNT) : K.night() > 0.7 ? 1 : 2.2; S.dark = true; S.home = K.pose(); led = null;
    if (first) { S.k = 1; S.lead = true; S.dimFor = F.LEAD - COUNT + ZERO; if (K.dusk) K.dusk(); }   // 開場那一次：天色在載入畫面裡就慢慢暗好了，收起來的時候直接是晚上，不閃白天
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
    if (m >= 60.7 && m < 84.3) { const I = K.islands.stage; return { id: 'stage', dur: 3.2, t: V(I.x, tall ? 13 : 8.2, I.z), az: 13 - (m - 60.7) * 1.15, el: tall ? 9 : 7, d: fit(27, 27) }; }   // 高度要裝得下煙花架（pyro.js）和往上噴的火花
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
    S.phase = 'go'; S.t = 0; top.textContent = S.eve ? '新年快樂' : '歡迎來到新的一年'; say.textContent = '煙火秀開始'; S.n = '2027'; S.nAt = 0; wall.classList.add('party');
    S.end = F.script(at); at(2.6, () => wall.classList.add('gone')); at(4.3, () => wall.classList.add('off'));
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
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ny]'); if (!b) return; const a = b.dataset.ny; hide(); if (a === 'join') K.join(); if (a === 'play') K.play(); if (a === 'again') start(); });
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
    F, S, K, start, stop, guide, get on() { return S.on && S.phase !== 'out'; }, get dark() { return S.dark; }, get slow() { return S.on; }, get opening() { return opening; }, inDates, scene,
    frame(raw) {
      if (opening) waitSmooth(raw); else checkHour();
      F.decor(inDates(Date.now()));
      if (S.on) {
        const dt = cap(raw); S.t += dt;
        if (S.phase === 'dim') { if (S.zeroAt ? performance.now() >= S.zeroAt - COUNT * 1000 : S.t >= S.dimFor) { S.phase = 'count'; S.t = 0; wall.classList.add('in'); } }
        if (S.phase === 'count') { if (S.zeroAt) S.t = COUNT - (S.zeroAt - performance.now()) / 1000; const n = Math.max(1, Math.min(10, Math.ceil((COUNT - S.t) / STEP))), u = S.t / STEP - (10 - n);
          if (n !== S.n) { S.n = n; S.nAt = 0; }
          if (!S.pre && S.t >= COUNT - 1.6) { S.pre = true; F.prelude(); }
          if (S.t >= COUNT) { S.zeroAt = 0; zero(); } else draw(!soft && u > 0.66 ? '' : String(n), u, dt);   /* 每個數字停三分之二，剩下的時間留給飛散的光點 */ }
        if (S.phase === 'go') { if (S.t < 4.4) draw(S.t < 2.3 ? '2027' : '', S.t, dt); for (let i = 0; i < S.q.length; i++) if (S.q[i][0] <= S.t) { const f = S.q[i][1]; S.q.splice(i--, 1); f(); } if (S.t >= S.end) stop(false); }
        if (S.phase === 'out' && S.t > 6) { S.on = false; F.clear(); }
      }
      /* 整場以配樂的時間為主：m＝配樂第幾秒（還沒開始是負的）；有在放音樂時，畫面的時鐘跟著音樂走 */
      const song = () => (S.phase === 'go' ? S.t + ZERO : S.phase === 'count' ? S.t - COUNT + ZERO : S.phase === 'dim' && S.lead ? S.t - S.dimFor - COUNT + ZERO : -9), pos = F.sound.pos; let m = song();
      if (pos !== null && (S.phase === 'go' || ((S.phase === 'count' || (S.phase === 'dim' && S.lead)) && !S.zeroAt))) { const d = pos - m; if (d > -0.6 && d < 8) { S.t += Math.abs(d) < 0.2 ? d * Math.min(1, raw * 3) : d; m = song(); } }   // 手機忙不過來、畫面慢了，就跳到音樂那一刻；音樂慢太多（剛載入）才去調音樂
      if (S.on && S.phase !== 'out') direct(S.phase === 'dim' ? ZERO - COUNT - 0.01 : m, cap(raw));
      F.music = m > 0 ? m : S.phase === 'out' ? F.DUR : -1; F.sound.sync(S.phase === 'out' ? (S.on && !S.cut ? 1e3 : null) : S.on ? m : null);
      hint();
      S.k += ((S.dark ? 1 : 0) - S.k) * (1 - Math.exp(-raw * 2.4)); if (!S.dark && S.k < 0.004) S.k = 0;
      if (S.phase === 'go' && S.on) {   // 瞭望氣球會飄到鏡頭前面：看舞台、環景繞到牠後面這兩段，氣球先升高讓開（牠自己每一格都會回到原位，這裡只是加高）
        const e = (a, b) => { const x = clamp((m - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }; K.movers[0][0].position.y += 78 * (e(50, 60) - e(88, 98) + e(126, 135) - e(148, 158)); }
      if (S.on || S.k > 0 || wasOn) F.frame(raw, S.k); wasOn = S.on || S.k > 0;   // 最後多叫一次，把霧和移軸還原
    },
  };
}
