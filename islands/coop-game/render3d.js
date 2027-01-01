/* 同心島・薪火相傳｜3D 畫面（打樣，12/24）
   Steven：「建築物和場景看起來沒有3D感，是因為不是用3D見模式嗎?可以改善?」
   只換畫面那一層：玩法、碰撞、關卡照舊在 coop.js；這裡每格讀 G 的狀態，用 three.js 畫真的立體場景。
   - 一格＝1 公尺。x 往右、y 往上（第 r 列的地面在 y = -r）、z 往鏡頭。人和機關站在 z = 0。
   - 鏡頭從側面看、往下俯一點點（約 11°），透視很淡：可以站的邊緣、高低一眼看得懂，房子的側面和厚度也看得到。
   - 石牆、台階合併成幾個大網格；街屋、山城、燈塔一次建好；人偶用群島同一條豆子輪廓（PERSON_PROFILE）。
   - 名字、提示用一張 2D 畫布疊在上面（字才清楚）。
   createRenderer3D(THREE, glCanvas, overlayCtx, G, opts) → { resize, draw, stats }。舊手機或開不了 WebGL 時 index.html 退回 2D（render.js）。 */
import * as S from './scene.js';

const PERSON_PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]];
const Z_FRONT = 0.75, Z_BACK = -1.9, WATER_Y = -12.42, DOOR_TURN = 0.42;   // 水面高度跟 2D 版一樣（船身一半泡在水裡）   // 台階前緣、後緣（人站在 z=0，頂面中間偏前）

export function createRenderer3D(THREE, canvas, ov, G, { nameOf = () => '', colorOf = () => null, isOff = () => false, low = false, makeCanvas = null, renderer = null, view = () => ({}) } = {}) {
  const R = renderer || new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' });
  R.setPixelRatio(low ? 1 : Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1));
  R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFShadowMap;   // 配 shadow.radius 讓影子邊緣柔一點
  if ('outputColorSpace' in R) R.outputColorSpace = THREE.SRGBColorSpace;
  const newCanvas = makeCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 400);
  let W = 1, H = 1, built = null, mood = S.MOODS[0];
  const mats = {}, M = (col, o = {}) => { const k = col + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: col, ...o })); };
  const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const tex = (w, h, paint, rep = null) => { const c = newCanvas(w, h), g = c.getContext('2d'); paint(g, w, h); const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; allTex.push(t); return t; };
  const allTex = []; let baseTex = null;   // baseTex：一開始就做好、每關共用的貼圖，換關時不丟

  // ── 貼圖：砌石（2×2 格一張、可以接）、頂面石板、天空 ──
  const stoneTex = tex(1024, 2048, (g, w, h) => {   // 一張蓋 4×8 公尺：上下兩半是不同的石塊；牆面再切成一段一段、各自錯開，裂縫青苔不會排成一列
    const R2 = S.rng(11), cols = ['#d9bd92', '#cfb084', '#dcc39b', '#c9a879', '#d4b78b', '#d0b48a'];
    g.fillStyle = '#c2a57e'; g.fillRect(0, 0, w, h);   // 灰縫用暖色，不要像髒掉
    const rows = 20, rh = h / rows;
    for (let r = 0; r < rows; r++) { let x = -R2() * 60; while (x < w) { const sw = 70 + R2() * 90, c = cols[Math.floor(R2() * cols.length)];
      const pad = 5, x0 = x + pad, y0 = r * rh + pad, ww = sw - pad * 2, hh = rh - pad * 2;
      for (const ox of [-w, 0, w]) { g.fillStyle = S.shade(c, 0.78); rr(g, x0 + ox + 3, y0 + 3, ww, hh, 10); g.fill(); g.fillStyle = S.mix(c, '#fff6e0', 0.35); rr(g, x0 + ox - 1, y0 - 1, ww, hh, 10); g.fill(); g.fillStyle = c; rr(g, x0 + ox + 1, y0 + 1, ww - 2, hh - 2, 10); g.fill();
        if (R2() < 0.12) { g.strokeStyle = 'rgba(90,65,40,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + ox + ww * 0.4, y0); g.lineTo(x0 + ox + ww * 0.48, y0 + hh * 0.5); g.lineTo(x0 + ox + ww * 0.42, y0 + hh); g.stroke(); }
        if (R2() < 0.14) { g.fillStyle = 'rgba(96,128,60,0.38)'; g.beginPath(); g.ellipse(x0 + ox + ww * (0.2 + R2() * 0.6), y0 + hh - 4, ww * 0.25, 7, 0, 0, 7); g.fill(); }   // 石縫底的青苔
        if (R2() < 0.08) { g.fillStyle = 'rgba(255,248,230,0.35)'; rr(g, x0 + ox + ww * 0.6, y0 + 2, ww * 0.35, hh * 0.3, 6); g.fill(); } }   // 缺角（露出較淺的石芯）
      x += sw; } }
  }, true);
  const paverTex = tex(256, 256, (g, w, h) => {
    const R2 = S.rng(21); g.fillStyle = '#b8996e'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 4; c++) { const x = c * 64 + (r % 2) * 32, y = r * 64, col = S.mix(['#e3cfa6', '#dcc49a', '#e8d6b0', '#d6bd92'][Math.floor(R2() * 4)], '#f2e6c8', 0.2);
      const crack = R2() < 0.12, moss = R2() < 0.25, worn = R2() < 0.3;
      for (const ox of [-w, 0, w]) { g.fillStyle = col; rr(g, x + ox + 3, y + 3, 58, 58, 6); g.fill(); g.fillStyle = 'rgba(255,250,235,0.35)'; g.fillRect(x + ox + 6, y + 5, 50, 4);
        if (worn) { g.fillStyle = 'rgba(255,250,235,0.22)'; g.beginPath(); g.ellipse(x + ox + 32, y + 34, 18, 14, 0, 0, 7); g.fill(); }   // 常踩的地方磨得亮一點
        if (crack) { g.strokeStyle = 'rgba(100,75,50,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + ox + 8, y + 20); g.lineTo(x + ox + 30, y + 30); g.lineTo(x + ox + 52, y + 50); g.stroke(); }
        if (moss) { g.fillStyle = 'rgba(96,128,60,0.45)'; g.fillRect(x + ox + 3, y + 59, 58, 4); } } }   // 磚縫長青苔
  }, true);
  stoneTex.repeat.set(0.25, 0.125); paverTex.repeat.set(1, 1);
  // 第二輪貼圖：筒瓦、灰泥牆、垂藤葉子、布旗、柔光、接觸陰影
  const tileTex = tex(512, 512, (g, w, h) => {   // 10×8 片瓦一張（重複得比較不明顯）；偶爾有新補的瓦（偏亮偏橘）、長青苔的舊瓦、缺一片露出底下木板
    g.fillStyle = '#b9a996'; g.fillRect(0, 0, w, h); const rows = 8, cols = 10, rh = h / rows, cw = w / cols, R3 = S.rng(41);
    for (let r = 0; r < rows; r++) for (let c = 0; c <= cols; c++) { const x = c * cw + (r % 2) * cw / 2 - cw / 2, y = r * rh, k = 0.88 + R3() * 0.18, kind = R3();
      if (kind < 0.025) { for (const ox of [-w, 0, w]) { g.fillStyle = '#5a4030'; rr(g, x + ox + 2, y, cw - 4, rh - 4, cw * 0.3); g.fill(); } continue; }
      const tint = kind < 0.08 ? [1.08, 0.92, 0.78] : kind < 0.15 ? [0.8, 0.9, 0.72] : [1, 1, 1];
      const cc = (r0, g0, b0) => `rgba(${Math.min(255, r0 * k * tint[0]) | 0},${Math.min(255, g0 * k * tint[1]) | 0},${Math.min(255, b0 * k * tint[2]) | 0},1)`;
      const gr = g.createLinearGradient(x, 0, x + cw, 0); gr.addColorStop(0, cc(170, 158, 144)); gr.addColorStop(0.35, cc(255, 248, 236)); gr.addColorStop(1, cc(150, 138, 124));
      for (const ox of [-w, 0, w]) { g.fillStyle = 'rgba(60,40,25,0.35)'; rr(g, x + ox + 3, y + 6, cw - 4, rh, cw * 0.4); g.fill(); g.fillStyle = gr; g.save(); g.translate(ox, 0); rr(g, x + 2, y, cw - 4, rh - 4, cw * 0.4); g.fill(); g.restore(); }
      if (kind > 0.15 && kind < 0.19) for (const ox of [-w, 0, w]) { g.fillStyle = 'rgba(255,250,240,0.5)'; g.beginPath(); g.moveTo(x + ox + cw - 6, y + rh - 4); g.lineTo(x + ox + cw - 16, y + rh - 4); g.lineTo(x + ox + cw - 6, y + rh - 16); g.closePath(); g.fill(); } }   // 缺角
  }, true);
  const plasterOld = [0, 1, 2, 3].map((v) => tex(512, 512, (g, w, h) => {   // 舊灰泥（整面一張不重複）：簷下雨水痕、牆腳返潮和青苔、一兩塊剝落露出紅磚、細裂縫；四種不同
    const R3 = S.rng(301 + v * 17); g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const x = R3() * w, y = R3() * h, rad = 2 + R3() * 8; g.fillStyle = R3() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(150,120,90,0.03)'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    for (let i = 0; i < 7 + v * 2; i++) { const x = R3() * w, len = 60 + R3() * 140, wd = 6 + R3() * 16, gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(120,100,80,0.16)'); gr.addColorStop(1, 'rgba(120,100,80,0)'); g.fillStyle = gr; g.fillRect(x, 0, wd, len); }
    const damp = g.createLinearGradient(0, h * 0.8, 0, h); damp.addColorStop(0, 'rgba(140,120,80,0)'); damp.addColorStop(0.6, 'rgba(130,120,80,0.16)'); damp.addColorStop(1, 'rgba(90,120,60,0.32)'); g.fillStyle = damp; g.fillRect(0, h * 0.8, w, h * 0.2);
    for (let p = 0; p < 1 + (v % 2); p++) { const px = (R3() < 0.5 ? 0.08 : 0.62) * w + R3() * w * 0.18, py = (0.45 + R3() * 0.35) * h, pw = 60 + R3() * 70, ph = 40 + R3() * 50;
      g.save(); g.beginPath(); for (let a = 0; a < 7; a += 0.35) { const rr2 = 1 + (R3() - 0.5) * 0.5; g.lineTo(px + Math.cos(a) * pw / 2 * rr2, py + Math.sin(a) * ph / 2 * rr2); } g.closePath(); g.clip();
      g.fillStyle = '#b5644a'; g.fillRect(px - pw, py - ph, pw * 2, ph * 2); g.fillStyle = '#d8c7a8'; for (let yy = py - ph; yy < py + ph; yy += 14) { g.fillRect(px - pw, yy, pw * 2, 3); for (let xx = px - pw + ((yy / 14) % 2) * 15; xx < px + pw; xx += 30) g.fillRect(xx, yy, 3, 14); } g.restore();
      g.strokeStyle = 'rgba(120,95,70,0.4)'; g.lineWidth = 2; g.beginPath(); for (let a = 0; a < 7; a += 0.35) { const rr2 = 1.06 + (R3() - 0.5) * 0.4; g.lineTo(px + Math.cos(a) * pw / 2 * rr2, py + Math.sin(a) * ph / 2 * rr2); } g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(120,95,70,0.25)'; g.lineWidth = 1.2; for (let i = 0; i < 3; i++) { let x = R3() * w, y = R3() * h * 0.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R3() - 0.5) * 18; y += 8 + R3() * 10; g.lineTo(x, y); } g.stroke(); }
  }));
  const plasterTex = tex(256, 256, (g, w, h) => {   // 灰泥只要淡淡的手抹痕，太花會像髒掉
    const R3 = S.rng(51); g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { const x = R3() * w, y = R3() * h, rad = 2 + R3() * 7; g.fillStyle = R3() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(150,120,90,0.03)'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(120,95,70,0.18)'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { let x = R3() * w, y = R3() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R3() - 0.5) * 14; y += 6 + R3() * 8; g.lineTo(x, y); } g.stroke(); }
  }, true);
  const vineTex = tex(64, 256, (g, w, h) => {
    const R3 = S.rng(61); g.clearRect(0, 0, w, h); g.strokeStyle = '#4a7a30'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(w / 2, 0); for (let y = 0; y < h; y += 8) g.lineTo(w / 2 + Math.sin(y * 0.05) * 6, y); g.stroke();
    for (let y = 4; y < h - 6; y += 7) { const t = 1 - y / h, x = w / 2 + Math.sin(y * 0.05) * 6, s = 5 + 9 * t; for (const sd of [-1, 1]) { if (R3() < 0.25) continue; g.fillStyle = R3() < 0.5 ? '#5f9a3e' : '#78b04e'; g.beginPath(); g.ellipse(x + sd * s * 0.8, y, s, s * 0.55, sd * 0.5, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,220,0.25)'; g.beginPath(); g.ellipse(x + sd * s * 0.7, y - 1.5, s * 0.5, s * 0.2, sd * 0.5, 0, 7); g.fill(); } }
  });
  const bannerTex = ['#c0473a', '#3b7fa8', '#d69a2e'].map((col) => tex(64, 256, (g, w, h) => {   // 貼圖邊長用 2 的次方（64×192 在舊顯示卡上整張畫不出來，只剩旗桿）
    g.clearRect(0, 0, w, h); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 26); g.lineTo(0, h); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w * 0.78, 0, w * 0.22, h); g.strokeStyle = '#f6e7c8'; g.lineWidth = 4; for (const rad of [18, 9]) { g.beginPath(); g.arc(w / 2, h * 0.42, rad, 0, 7); g.stroke(); } g.fillStyle = '#f6e7c8'; g.fillRect(0, 12, w, 5); }));
  const glowTex = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const blobTex = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const blobGeo = new THREE.PlaneGeometry(1, 1);
  const stripTex = tex(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const stripMat = new THREE.MeshBasicMaterial({ map: stripTex, color: '#5a3c20', transparent: true, opacity: 0.4, depthWrite: false });
  const blobMats = {};
  const woodTex = tex(256, 256, (g, w, h) => {   // 木板：一條一條、有木紋和節眼
    const R3 = S.rng(71); g.fillStyle = '#6a4428'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { const x = i * w / 6, k = 0.85 + R3() * 0.25; g.fillStyle = `rgb(${200 * k | 0},${150 * k | 0},${100 * k | 0})`; g.fillRect(x + 2, 0, w / 6 - 4, h);
      g.strokeStyle = 'rgba(90,55,30,0.35)'; g.lineWidth = 1.2; for (let j = 0; j < 4; j++) { g.beginPath(); const xx = x + 6 + R3() * (w / 6 - 12); g.moveTo(xx, 0); for (let y = 0; y < h; y += 16) g.lineTo(xx + Math.sin(y * 0.05 + j) * 2, y); g.stroke(); }
      if (R3() < 0.5) { g.fillStyle = 'rgba(80,45,25,0.6)'; g.beginPath(); g.ellipse(x + w / 12, R3() * h, 3, 5, 0, 0, 7); g.fill(); } }
  }, true);
  const rockTex = tex(256, 256, (g, w, h) => { const R3 = S.rng(81); g.fillStyle = '#b4ab9c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 150 + R3() * 70 | 0; g.fillStyle = `rgba(${v},${v - 6},${v - 14},0.5)`; g.beginPath(); g.arc(R3() * w, R3() * h, 1 + R3() * 5, 0, 7); g.fill(); } g.strokeStyle = 'rgba(70,60,50,0.4)'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { let x = R3() * w, y = R3() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R3() - 0.5) * 30; y += (R3() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } }, true);
  const waterFrontTex = tex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(110,190,196,0.92)'); gr.addColorStop(0.35, 'rgba(60,140,150,0.95)'); gr.addColorStop(1, 'rgba(30,90,105,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.18)'; for (let y = 10; y < h; y += 22) g.fillRect(0, y, w, 2); });
  const rippleTex = tex(256, 256, (g, w, h) => {   // 水波紋：橫向長短不一的亮紋、暗紋（白底，乘上水色）
    const R2 = S.rng(57); g.fillStyle = '#e9eef0'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) { const x = R2() * w, y = R2() * h, lw = 10 + R2() * 46, lh = 1.5 + R2() * 2.5, bright = R2() < 0.55;
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.fillStyle = bright ? 'rgba(255,255,255,0.75)' : 'rgba(150,170,180,0.45)'; g.beginPath(); g.ellipse(x + ox, y + oy, lw, lh, 0, 0, 7); g.fill(); } }
  }, true);
  const waterNear = () => (mood.night ? '#0e2236' : S.mix('#2f8796', mood.sky[3] || mood.sky[2], 0.12 + mood.dusk * 0.12)), waterFar = () => (mood.night ? '#16304a' : S.mix(S.mix('#5fb4c2', mood.sky[2], 0.45), '#ffffff', 0.08));   // 1/1：夜裡的水是深藍色
  const waterTexs = [], chimneys = [];
  const glowStrip = tex(64, 128, (g, w, h) => { const id = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ax = Math.exp(-(((x / w - 0.5) / 0.2) ** 2)), v = y / h, ay = Math.min(1, v / 0.25) * Math.min(1, (1 - v) / 0.2), a = Math.round(255 * ax * ay), k = (y * w + x) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = a; id.data[k + 3] = 255; } g.putImageData(id, 0, 0); });   // 中間亮、四邊慢慢淡掉的遮罩（不會有硬邊）
  const flagTex = () => tex(128, 64, (g, w, h) => { g.fillStyle = '#d8463a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6c45a'; g.fillRect(0, 0, w, 6); g.fillRect(0, h - 6, w, 6); g.fillStyle = '#fff4dc'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('心', w * 0.68, h / 2 + 2); });   // 船旗：紅底、金邊、一個「心」字，字放在靠桅桿那半邊（窄的那頭不會切到字）
  const nameTex = (txt) => tex(256, 64, (g, w, h) => { g.fillStyle = '#5a3a22'; rr(g, 2, 2, w - 4, h - 4, 10); g.fill(); g.strokeStyle = '#d8b880'; g.lineWidth = 3; rr(g, 6, 6, w - 12, h - 12, 8); g.stroke(); g.fillStyle = '#fff1d6'; g.font = 'bold 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); });
  function addGlow(parent, x, y, z, s, a) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffd28a', transparent: true, opacity: a, depthWrite: false })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); parent.add(sp); return sp; }

  // ── 小零件 ──
  function box(w, h, d, mat, x, y, z, parent, cast = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
  function gableRoof(w, d, h, mat) {   // 人字屋頂（沿 x 方向），屋簷出挑
    const s = new THREE.Shape(); s.moveTo(-d / 2 - 0.25, 0); s.lineTo(0, h); s.lineTo(d / 2 + 0.25, 0); s.lineTo(d / 2 + 0.1, -0.08); s.lineTo(0, h - 0.12); s.lineTo(-d / 2 - 0.1, -0.08); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w + 0.4, bevelEnabled: false }); g.translate(0, 0, -(w + 0.4) / 2); g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
  }
  function lantern(parent, x, y, z, s = 1, lit = true) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    box(0.06 * s, 0.9 * s, 0.06 * s, M('#2f2a26'), 0, -0.45 * s, 0, g);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.09 * s, 0.24 * s, 6), new THREE.MeshBasicMaterial({ color: lit ? '#ffe2a0' : '#c9b48a' })); glass.position.y = 0.1 * s; g.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17 * s, 0.14 * s, 6), M('#2f2a26')); cap.position.y = 0.28 * s; g.add(cap);
    return g;
  }

  // ── 建一關 ──
  function build(L, lv) {
    solids = [];
    if (!baseTex) baseTex = new Set(allTex);
    waterTexs.length = 0;
    if (built) { scene.remove(built.root); built.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }   // 太陽的陰影貼圖每關一張，不丟會一直累積（重玩幾輪就吃掉幾百 MB）
      const ms = o.material ? [].concat(o.material) : []; for (const m of ms) if (m.map && !baseTex.has(m.map)) m.map.dispose(); }); if (scene.background && scene.background.dispose) scene.background.dispose(); }   // 換關：舊網格和貼圖都還給顯示卡（共用的貼圖下次用到會自己重新上傳）
    mood = L.def.dark ? S.NIGHT : S.MOODS[((lv % S.MOODS.length) + S.MOODS.length) % S.MOODS.length];   // 1/1：暗夜的關卡是夜景
    const root = new THREE.Group(); scene.add(root);
    const at = (c, r) => r >= 1 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];
    // 天空（漸層貼在背景）、霧
    scene.background = tex(mood.night ? 512 : 64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); mood.sky.forEach((c, i) => gr.addColorStop([0, 0.45, 0.78, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (mood.night) { const R = S.rng(97); for (let i = 0; i < 260; i++) { const x = R() * w, y = Math.pow(R(), 1.6) * h * 0.72, r = R() < 0.08 ? 1.4 : 0.6 + R() * 0.5; g.fillStyle = `rgba(255,250,235,${(0.35 + R() * 0.6) * (1 - y / h)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } } });   // 夜景：天上一點一點的星星
    scene.fog = new THREE.Fog(new THREE.Color(S.mix(mood.haze, mood.sky[2], 0.4)), 26, 90);
    // 光：天光＋太陽（有影子）
    const dusk = mood.dusk, NT = mood.night, hemi = new THREE.HemisphereLight(new THREE.Color(NT ? '#5a6fae' : S.mix(S.mix(mood.sky[1], '#fff1dc', 0.55), mood.sky[0], dusk * 0.35)), new THREE.Color(NT ? '#2a2a3a' : S.mix('#e2c290', '#b88a78', dusk)), NT ? 0.75 : 2.1 * (1 - 0.32 * dusk)); root.add(hemi);   // 夜裡：天光很暗、偏藍   // 時段：傍晚天光偏紫、比較暗   // 暖色環境光：影子帶一點暖，不會灰灰髒髒
    const sun = new THREE.DirectionalLight(new THREE.Color(NT ? '#9fb2ff' : S.mix(mood.sun[2], dusk > 0.5 ? '#ffb070' : '#fff0d6', 0.3 + dusk * 0.3)), NT ? 0.55 : 2.4 * (1 - 0.4 * dusk)); sun.position.set(-14, 22, 18);   // 夜裡是淡淡的月光
    sunOff = [(mood.sun[0] - 0.5) * 40, 5 + (1 - Math.min(1, mood.sun[1] * 1.7)) * 18, 16];   // 太陽方向跟著時段：清晨從左邊低低照、正午高、黃昏傍晚從右邊斜斜照，影子變長
    sun.castShadow = !low;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0008; sun.shadow.radius = 4; sun.shadow.normalBias = 0.02;
    root.add(sun); root.add(sun.target);
    // 地形：正面（每一列連續的一段一塊）、頂面、左右側面，各合併成一個網格
    const front = [], top = [], side = [], RW = S.rng(71 + lv);
    const quad = (arr, a, b, c, d, uv) => arr.push([a, b, c, d, uv]);
    for (let r = 1; r < L.H; r++) { let c = 0; while (c < L.W) { if (!at(c, r)) { c++; continue; } let e = c; while (e + 1 < L.W && at(e + 1, r)) e++;
      const y0 = -r - 1, y1 = -r;
      const ov = Math.floor(RW() * 20) * 0.4; let u = RW() * 8, dir = RW() < 0.5 ? 1 : -1;   // 每一列從石塊圖不同的一排開始（灰縫照樣對齊）
      for (let a = c; a < e + 1;) { const b = Math.min(e + 1, a + 1.5 + RW() * 2.5), u2 = u + dir * (b - a);   // 每 1.5～4 公尺換方向讀石塊圖：接縫兩邊石塊是連著的（鏡射），整面牆不會有固定週期
        quad(front, [a, y0, Z_FRONT], [b, y0, Z_FRONT], [b, y1, Z_FRONT], [a, y1, Z_FRONT], [u, y0 + ov, u2, y1 + ov]); u = u2; dir = -dir; a = b; }
      c = e + 1; } }
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) {
      if (!at(c, r)) continue; const y = -r;
      if (!at(c, r - 1)) quad(top, [c, y, Z_FRONT], [c + 1, y, Z_FRONT], [c + 1, y, Z_BACK], [c, y, Z_BACK], [c, Z_BACK, c + 1, Z_FRONT]);
      if (!at(c + 1, r)) quad(side, [c + 1, y - 1, Z_FRONT], [c + 1, y - 1, Z_BACK], [c + 1, y, Z_BACK], [c + 1, y, Z_FRONT], [Z_BACK, y - 1, Z_FRONT, y]);
      if (!at(c - 1, r)) quad(side, [c, y - 1, Z_BACK], [c, y - 1, Z_FRONT], [c, y, Z_FRONT], [c, y, Z_BACK], [Z_BACK, y - 1, Z_FRONT, y]);
    }
    // 12/25 驗收：關卡兩端外面再接一段地面和石牆，鏡頭拉到邊上時不會看到場景外的空白
    for (const [a, b] of [[-16, 0], [L.W, L.W + 16]]) { for (let r = 12; r < 18; r++) quad(front, [a, -r - 1, Z_FRONT], [b, -r - 1, Z_FRONT], [b, -r, Z_FRONT], [a, -r, Z_FRONT], [a, -r - 1, b, -r]);
      quad(top, [a, -12, Z_FRONT], [b, -12, Z_FRONT], [b, -12, Z_BACK], [a, -12, Z_BACK], [a, Z_BACK, b, Z_FRONT]); }
    for (let r = 14; r < 18; r++) quad(front, [0, -r - 1, Z_FRONT], [L.W, -r - 1, Z_FRONT], [L.W, -r, Z_FRONT], [0, -r, Z_FRONT], [0, -r - 1, L.W, -r]);
    const mk = (qs, map, uvAxis) => {
      const pos = [], uv = [], idx = []; let n = 0;
      for (const [a, b, c, d, u] of qs) { pos.push(...a, ...b, ...c, ...d); const [u0, v0, u1, v1] = u; uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, color: '#ffffff' })); m.receiveShadow = true; m.castShadow = true; root.add(m); return m;
    };
    if (front.length) mk(front, stoneTex); if (top.length) mk(top, paverTex); if (side.length) { const m = mk(side, stoneTex); m.material = new THREE.MeshLambertMaterial({ map: stoneTex, color: '#d9c7a8' }); }
    // 台階頂的前緣：壓頂石＋一條草邊＋垂藤（合併）
    const trims = [], grass = [], vines = [], parapet = [];
    const RV = S.rng(5 + L.W);
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) if (at(c, r) && !at(c, r - 1)) {
      trims.push([c + 0.5, -r - 0.06, Z_FRONT + 0.04, 1.02, 0.14, 0.16]);
      grass.push([c + 0.5, -r + 0.03, Z_FRONT - 0.04, 1.0, 0.07, 0.14]);
      if (r < 12 && !(L.doorX === c || L.doorX === c + 1)) parapet.push([c + 0.5, -r + 0.17, Z_BACK + 0.09, 1.0, 0.34, 0.18]);   // 高台後緣的矮牆：一看就知道台子到這裡
    }
    const merged = (list, geoFn, mat, cast = true) => { if (!list.length) return; const geos = list.map((a) => { const g = geoFn(a); return g; }); const g = mergeGeos(THREE, geos); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); };
    merged(trims, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#e8d6b0'));
    merged(parapet, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#dcc49a'));
    merged(grass, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#8fbf55'), false);
    // 後排街屋（在台階後面、地面那一列上；一棟一棟不一樣）＋山坡上的山城＋燈塔
    let canal = null; if (L.boat) { let c0 = L.W, c1 = -1; for (let c = 0; c < L.W; c++) if (!at(c, 12)) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); } if (c1 >= 0) canal = { c0, c1 }; }
    const town = new THREE.Group(); root.add(town); buildTown(town, L, lv, canal); bake(town); wallFeatures(root, L, at);
    // 生活感（吉卜力式動畫美術的建議）：幾根煙囪冒炊煙、天上有幾隻鳥慢慢繞
    const smoke = [], smokeM = new THREE.SpriteMaterial({ map: glowTex, color: mood.dusk > 0.5 ? '#a8989a' : '#b9b4ae', transparent: true, opacity: 0.6, depthWrite: false, fog: false });
    chimneys.slice(0, 12).forEach(([x, y, z], i) => { for (let k = 0; k < 4; k++) { const sp = new THREE.Sprite(smokeM.clone()); sp.userData = { x, y, z, ph: k / 4 + i * 0.37 }; root.add(sp); smoke.push(sp); } });
    const birds = [], birdM = new THREE.LineBasicMaterial({ color: mood.dusk > 0.5 ? '#3a2a30' : '#4a4a58' });
    for (let k = 0; k < 4; k++) { const bg = new THREE.Group(); const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.35, 0.12, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.35, 0.12, 0)]); bg.add(new THREE.Line(geo, birdM)); bg.userData = { cx: L.W * (0.2 + k * 0.2), cy: -12 + 9 + (k % 2) * 1.5, cz: -16 - k * 3, r: 4 + k, sp: 0.12 + k * 0.03, ph: k * 1.7 }; root.add(bg); birds.push(bg); }   // 街屋、山城、燈塔都不會動：同一種材質併成一個網格，繪製次數少很多
    // 機關
    const props = buildProps(root, L, at, canal);
    // 草叢、小花（頂面後半，合併）：放在機關後面算，碰到天秤柱、門樓、開關、木箱、巨石路線的就不種
    const bushes = [], flowers = [];
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) if (at(c, r) && !at(c, r - 1) && RV() < 0.28) { const x = c + 0.2 + RV() * 0.6, z = Z_BACK + 0.25 + RV() * 0.35, s = 0.16 + RV() * 0.1; const bb = new THREE.Box3(new THREE.Vector3(x - s * 1.3, -r, z - s), new THREE.Vector3(x + s * 1.3, -r + s * 1.2, z + s)); if (solids.some((q) => q.b.intersectsBox(bb))) continue; solids.push({ tag: '草叢', b: bb }); bushes.push([x, -r + s * 0.6, z, s]); if (RV() < 0.6) for (let q = 0; q < 3; q++) flowers.push([x + (RV() - 0.5) * s * 1.4, -r + s * 1.05 + RV() * 0.05, z + s * 0.5]); }
    merged(bushes, ([x, y, z, s]) => new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.8, 1).translate(x, y, z), M('#6fa743', { flatShading: true }), true);
    merged(flowers, ([x, y, z]) => new THREE.IcosahedronGeometry(0.035, 0).translate(x, y, z), M(['#ffffff', '#ffd24a', '#ff8fb8'][lv % 3]), false);
    // 人偶
    const dolls = new Map();
    root.updateMatrixWorld(true);
    built = { root, L, lv, sun, props, dolls, at, smoke, birds, overlaps: overlaps() };
    return built;
  }

  // ── 街屋零件（12/24 第二輪：瓦片、窗框窗格、門框門把、簷口、牆角石；每棟不同）──
  const scaleUV = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
  function tiledRoof(g, w, d, rh, roofCol, wallMat, y0) {   // 人字屋頂：兩片有瓦片貼圖的斜面＋屋脊瓦＋山牆三角＋簷口木條
    const over = 0.24, half = d / 2 + over, len = Math.hypot(half, rh), ang = Math.atan2(rh, half), th = 0.09, W2 = w + 0.36;
    const tm = new THREE.MeshLambertMaterial({ map: tileTex, color: roofCol });
    const key = 'tile' + roofCol; const mat = mats[key] || (mats[key] = tm);
    for (const s of [1, -1]) { const geo = scaleUV(new THREE.BoxGeometry(W2, th, len), W2 / 1.24, len / 1.0); const uv = geo.attributes.uv, ou = Math.random() * 0 + (w * 7.3 % 1), ov = (d * 3.1 % 1); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + ou, uv.getY(i) + ov);   // 每棟瓦片從不同位置開始，不會一模一樣
      const m = new THREE.Mesh(geo, mat); m.position.set(0, y0 + rh / 2 + th * 0.5, s * half / 2); m.rotation.x = s * ang; m.rotation.z = ((w * 13.7) % 1 - 0.5) * 0.02;   // 老屋頂微微不平
      m.castShadow = true; m.receiveShadow = true; g.add(m);
      box(W2, 0.07, 0.07, M('#6b4a32'), 0, y0 - 0.02, s * (half - 0.02), g);   // 簷口木條
    }
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, W2 + 0.04, 8), M(S.shade(roofCol, 0.8))); ridge.rotation.z = Math.PI / 2; ridge.position.set(0, y0 + rh + 0.06, 0); ridge.castShadow = true; g.add(ridge);
    const ye = rh * (over / half), sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(d / 2, ye); sh.lineTo(0, rh); sh.lineTo(-d / 2, ye); sh.closePath();
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), wallMat); m.rotation.y = sx * Math.PI / 2;   /* 12/24 Steven：左邊那片山牆原本背對外面、被剔除，看進去是屋頂底面；改成各自朝外 */ m.position.set(sx * w / 2 * 1.0005, y0, 0); g.add(m); }
  }
  function windowAt(g, x, y, z, ww, wh, o) {   // 窗：凸出的窗框、十字窗格、玻璃、窗台、上方楣石；可選百葉窗、花箱
    const fr = M(o.frame), t = 0.06;
    box(ww, wh, 0.02, o.glass, x, y, z + 0.005, g, false);
    box(ww + t * 2, t, 0.07, fr, x, y + wh / 2 + t / 2, z + 0.035, g, false); box(ww + t * 2, t, 0.07, fr, x, y - wh / 2 - t / 2, z + 0.035, g, false);
    box(t, wh, 0.07, fr, x - ww / 2 - t / 2, y, z + 0.035, g, false); box(t, wh, 0.07, fr, x + ww / 2 + t / 2, y, z + 0.035, g, false);
    box(0.025, wh, 0.03, fr, x, y, z + 0.02, g, false); box(ww, 0.025, 0.03, fr, x, y + wh * 0.12, z + 0.02, g, false);
    box(ww + 0.2, 0.06, 0.14, M('#d8c39a'), x, y - wh / 2 - t - 0.03, z + 0.07, g, false);   // 窗台
    box(ww + 0.16, 0.08, 0.06, M('#d8c39a'), x, y + wh / 2 + t + 0.04, z + 0.03, g, false);   // 楣石
    if (o.shutter) for (const sx of [-1, 1]) { const sm = box(ww * 0.5, wh + 0.04, 0.035, M(o.shutter), x + sx * (ww / 2 + t + ww * 0.25), y, z + 0.03, g, false); sm.rotation.y = sx * -0.35; sm.position.z += 0.05; sm.position.x += sx * 0.02; if (o.askew && sx === 1) { sm.rotation.z = -0.12; sm.position.y -= 0.03; }   // 一片百葉窗鉸鏈鬆了，歪歪的
      for (let q = -2; q <= 2; q++) box(ww * 0.46, 0.012, 0.012, M(S.shade(o.shutter, 0.8)), 0, q * wh * 0.17, 0.02, sm, false); }
    if (o.flower) { box(ww + 0.1, 0.12, 0.14, M('#8a5a3a'), x, y - wh / 2 - t - 0.12, z + 0.11, g, false); for (let q = 0; q < 5; q++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), M(q % 2 ? '#5f9a3e' : o.flower)); f.position.set(x - ww / 2 + 0.05 + q * (ww / 4), y - wh / 2 - t - 0.02, z + 0.12); g.add(f); } }
  }
  function doorAt(g, x, z, dw, dh, o) {   // 門：石門框、兩片門板的凹槽、黃銅門把、門上氣窗、石階
    const fr = M('#d8c39a');
    box(dw, dh, 0.04, M(o.wood), x, dh / 2 + 0.12, z + 0.01, g, false);
    for (const k of [-1, 1]) box(dw * 0.36, dh * 0.34, 0.02, M(S.shade(o.wood, 0.82)), x + k * dw * 0.22, 0.12 + dh * 0.28, z + 0.035, g, false), box(dw * 0.36, dh * 0.3, 0.02, M(S.shade(o.wood, 0.82)), x + k * dw * 0.22, 0.12 + dh * 0.7, z + 0.035, g, false);
    const tp = o.transom ? 0.22 : 0;   // 有氣窗時門框往上加高，氣窗夾在門板和門楣之間（以前氣窗浮在門楣上面）
    box(0.09, dh + 0.1 + tp, 0.09, fr, x - dw / 2 - 0.045, (dh + tp) / 2 + 0.14, z + 0.04, g, false); box(0.09, dh + 0.1 + tp, 0.09, fr, x + dw / 2 + 0.045, (dh + tp) / 2 + 0.14, z + 0.04, g, false);
    box(dw + 0.3, 0.1, 0.1, fr, x, dh + 0.24 + tp, z + 0.05, g, false);
    if (o.transom) { box(dw, 0.16, 0.02, o.glass, x, dh + 0.24, z + 0.01, g, false); box(dw, 0.04, 0.05, fr, x, dh + 0.14, z + 0.03, g, false); box(0.03, 0.16, 0.04, fr, x, dh + 0.24, z + 0.025, g, false); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M('#d9a441')); knob.position.set(x + dw * 0.32, 0.12 + dh * 0.5, z + 0.07); g.add(knob);
    box(dw + 0.4, 0.12, 0.3, M('#c9a879'), x, 0.06, z + 0.15, g);   // 石階
  }

  // 擺設重疊檢查（Steven：樹和房子重疊不合理）：每樣實心的擺設登記一個外框，蓋好後兩兩比對
  let solids = [];
  const solid = (tag, x0, x1, y0, y1, z0, z1) => solids.push({ tag, b: new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)) });
  const solidObj = (tag, o) => { const b = new THREE.Box3().setFromObject(o); solids.push({ tag, b, o }); };
  const OK_PAIRS = new Set(['雨棚|街道物件', '陽台|街道物件', '雨棚|街屋', '陽台|街屋']);   // 刻意相接：雨棚、陽台本來就掛在牆上；雨棚下的矮東西不算撞到
  function overlaps() { const out = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const A = solids[i], B = solids[j]; if (OK_PAIRS.has(A.tag + '|' + B.tag) || OK_PAIRS.has(B.tag + '|' + A.tag)) continue;
      const near = A.tag === '街屋' && B.tag === '街屋', I = (near ? A.b.clone().expandByVector(new THREE.Vector3(0.25, 0, 0)) : A.b.clone()).intersect(B.b); if (I.isEmpty()) continue;   /* 街屋之間：屋簷外再留 0.25 才算沒碰到（屋頂檢討會） */ const sz = I.getSize(new THREE.Vector3()); if (sz.x > 0.02 && sz.y > 0.02 && sz.z > 0.02) out.push(A.tag + '×' + B.tag + ' @x' + I.getCenter(new THREE.Vector3()).x.toFixed(1)); } return out; }

  function buildTown(root, L, lv, canal) {
    const RT = S.rng(31 + lv), wallCols = ['#f4ead8', '#efe0c4', '#f6eedf', '#e8d6b8', '#f3dcc0', '#eadfca'], roofCols = ['#c4583f', '#b54d3c', '#cf6a48', '#a9493a', '#b8603f'], shutter = ['#5d8aa8', '#6f9a6a', '#8c6a4a', '#5f7f9a', '#9a5a4a'], woods = ['#7a4f2e', '#6b3f28', '#8a5a3a', '#4f6f5a'];
    const ground = -12, zb = Z_BACK - 4.2;
    const dusk = mood.dusk > 0.8, glass = new THREE.MeshLambertMaterial({ color: dusk ? '#ffd98a' : '#4f6478', emissive: dusk ? '#ffb64a' : '#203040', emissiveIntensity: dusk ? 0.6 : 0.25 });
    /* 屋頂檢討會（12/24，建築與物理顧問主導）定的 3D 街屋規則：每棟都是獨棟、兩邊有巷子。
       ① 窄巷兩側的房子對齊同一條建築線（正面同一個深度），屋簷才不會從斜前方看起來插進隔壁的屋頂；只有隔著空地才前後錯開
       ② 窄巷寬度 = 兩邊出簷（各 0.18）＋至少 0.5 的通道，兩棟屋簷之間一定留空，所以沒有兩片斜面相接的谷、也不用天溝
       ③ 每棟左右兩面山牆三角都朝外、看得到，屋簷底面、屋脊兩端收頭完整 */
    const fronts = []; let pvLast = 0, lineFz = null; chimneys.length = 0;
    for (let x = -12; x < L.W + 12;) {
      const w = 1.9 + RT() * 1.7, d = 1.8 + RT() * 1.0, floors = RT() < 0.45 ? 2 : 1, FH = 1.55, h = floors * FH + 0.3, zr = RT(), fz = lineFz != null ? lineFz : zb - zr * 1.4, z = fz - d / 2;
      if (canal && x + w > canal.c0 - 0.6 && x < canal.c1 + 1.6) { x = canal.c1 + 1.6; lineFz = null; continue; }   // 運河上不蓋房子：那裡接到港口和海
      const g = new THREE.Group(); g.position.set(x + w / 2, ground, z); root.add(g);
      pvLast = (pvLast + 1 + Math.floor(RT() * 3)) % 4; const wcol = wallCols[Math.floor(RT() * 4)], pv = pvLast,   // 隔壁兩棟不用同一種舊牆
      wkey = 'po' + pv + wcol; const wallM = mats[wkey] || (mats[wkey] = new THREE.MeshLambertMaterial({ map: plasterOld[pv], color: wcol }));   // 舊灰泥四種，一面牆一張
      const fade = RT() * 0.35, faded = (c) => S.mix(c, '#c8bfae', fade);   // 木門木窗日曬褪色，每棟不同
      const bodyM = box(w, h, d, wallM, 0, h / 2, 0, g); if (RT() < 0.5) { const uv = bodyM.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }   // 一半左右翻過來，剝落的位置不重複
      box(w + 0.08, 0.3, d + 0.08, M('#c9a879'), 0, 0.15, 0, g);   // 石砌牆腳
      for (const sx of [-1, 1]) for (let q = 0; q * 0.3 + 0.3 < h - 0.1; q++) box(q % 2 ? 0.16 : 0.26, 0.26, q % 2 ? 0.16 : 0.26, M('#dcc49a'), sx * (w / 2 - (q % 2 ? 0.06 : 0.1) + 0.02), 0.45 + q * 0.3, d / 2 - (q % 2 ? 0.06 : 0.1) + 0.03, g, false);   // 牆角石（長短交錯）
      if (floors === 2) box(w + 0.1, 0.09, 0.1, M('#dcc49a'), 0, FH + 0.12, d / 2 + 0.03, g, false);   // 樓層腰線
      box(w + 0.14, 0.12, 0.14, M('#d6bf96'), 0, h - 0.04, d / 2 + 0.04, g, false);   // 簷口線腳
      tiledRoof(g, w, d, (d / 2 + 0.1) * Math.tan((22 + RT() * 8) * Math.PI / 180),   /* 建築師會勘：筒瓦屋頂常見坡度約 6:12（27°），原本 28～53° 太陡、瓦會滑；改 22～30° */ roofCols[Math.floor(RT() * roofCols.length)], wallM, h);
      if (RT() < 0.7) { const cx = (RT() - 0.5) * w * 0.6; box(0.28, 1.0, 0.28, M('#a2553f'), cx, h + 0.7, -d * 0.15, g); box(0.36, 0.08, 0.36, M('#8a4636'), cx, h + 1.2, -d * 0.15, g); chimneys.push([x + w / 2 + cx, ground + h + 1.3, z - d * 0.15]); }
      const shut = RT() < 0.6 ? faded(shutter[Math.floor(RT() * shutter.length)]) : null, askew = RT() < 0.35, flower = RT() < 0.6 ? ['#e86a8a', '#ffd24a', '#ffffff', '#ff8f4a'][Math.floor(RT() * 4)] : null, frame = RT() < 0.5 ? '#f2e8d4' : '#6b4a32';
      const nk = Math.max(1, Math.floor(w / 1.1)), xs = Array.from({ length: nk }, (_, k) => (nk === 1 ? 0 : -w / 2 + 0.55 + k * ((w - 1.1) / (nk - 1))));
      const doorK = Math.floor(RT() * nk), shop = floors === 1 && RT() < 0.35;
      for (let f = 0; f < floors; f++) xs.forEach((wx, k) => {
        if (f === 0 && k === doorK) { doorAt(g, wx, d / 2, 0.5, 0.95, { wood: faded(woods[Math.floor(RT() * woods.length)]), glass, transom: RT() < 0.5 });
          if (RT() < 0.4) { const sg = new THREE.Group(); sg.position.set(wx + 0.42, 1.55, d / 2); g.add(sg); box(0.04, 0.04, 0.34, M('#2f2a26'), 0, 0, 0.17, sg, false); const bd = box(0.04, 0.26, 0.3, M(faded('#8a5a3a')), 0, -0.17, 0.24, sg, false); bd.rotation.x = 0.05; bd.rotation.z = 0.08 + RT() * 0.08; box(0.045, 0.14, 0.2, M(['#e8b04a', '#c0473a', '#3b7fa8'][k % 3]), 0, -0.17, 0.24, sg, false); }   // 掛在門邊的木招牌，有點歪
          return; }
        if (f === 0 && shop) { windowAt(g, wx, 0.64, d / 2, 0.55, 0.62, { frame: '#6b4a32', glass }); return; }
        windowAt(g, wx, 0.71 + f * FH, d / 2, 0.36, 0.48,   /* 建築師：窗頂跟門頂對齊，窗台離地約 1 公尺（原本 1.3） */ { frame: faded(frame), glass, shutter: shut, askew: askew && k === 0 && f === floors - 1, flower: f > 0 || RT() < 0.4 ? flower : null });
      });
      if (shop || RT() < 0.25) { const col = ['#c0473a', '#3b7fa8', '#4f8a4a'][Math.floor(RT() * 3)], aw = new THREE.Group(); aw.position.set(0, 1.5, d / 2 + 0.02); g.add(aw);   // 條紋雨棚（兩色布條）
        for (let q = 0; q < 6; q++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8 / 6, 0.035, 0.6), M(q % 2 ? S.mix('#f4ead8', '#d8ccb4', fade) : faded(col))); s.position.set(-w * 0.4 + (q + 0.5) * w * 0.8 / 6, -0.1, 0.27); s.rotation.x = 0.38; s.castShadow = true; aw.add(s); }
        solid('雨棚', x + w / 2 - w * 0.4, x + w / 2 + w * 0.4, ground + 1.18, ground + 1.55, fz, fz + 0.62); }
      if (floors === 2 && RT() < 0.3) { box(w * 0.5, 0.07, 0.4, M('#d8c39a'), 0, FH + 0.12, d / 2 + 0.2, g); for (let q = 0; q <= 6; q++) box(0.025, 0.32, 0.025, M('#3a2f28'), -w * 0.25 + q * w * 0.5 / 6, FH + 0.32, d / 2 + 0.38, g, false); box(w * 0.5, 0.03, 0.03, M('#3a2f28'), 0, FH + 0.48, d / 2 + 0.38, g, false); solid('陽台', x + w / 4, x + w * 0.75, ground + FH + 0.08, ground + FH + 0.5, fz, fz + 0.42); }   // 小陽台
      solid('街屋', x - 0.18, x + w + 0.18, ground, ground + h + 1.3, z - d / 2 - 0.26, fz + 0.3);   // 牆、屋頂出挑、門階
      fronts.push({ x0: x, x1: x + w, fz });
      const open = RT() < 0.4, gap = open ? 1.9 + RT() * 0.7 : (floors === 2 ? 1.3 : 0.9) + RT() * 0.3;   /* 兩層樓旁邊的巷子再寬一點：從斜前方看，高屋的屋簷才不會蓋到隔壁的屋頂 */ x += w + gap; lineFz = open ? null : fz;   // 有時留一塊小空地（種樹、擺圍籬），其他就是窄巷
    }
    // 樹：只種在兩棟之間夠寬的空地，種在立面前面，樹冠不碰屋頂和牆（以前會插進屋頂）
    const trunkM = M('#7a5434'), crownM = M(S.mix('#7fae4a', mood.hill[0], 0.3)), crown2 = M(S.mix('#5f9438', mood.hill[0], 0.3));   // 樹冠改圓滑、不規則的幾團葉子（原本稜角分明的球）
    const gaps = [];
    for (let i = 0; i + 1 < fronts.length; i++) { const a = fronts[i], b = fronts[i + 1], gap = b.x0 - a.x1; if (gap < 1.6 || (canal && a.x1 < canal.c1 + 1 && b.x0 > canal.c0)) continue; gaps.push({ a, b, gap, x0: a.x1 + 0.18, x1: b.x0 - 0.18, fz: Math.min(a.fz, b.fz) }); }
    for (const G2 of gaps) { if (RT() < 0.3) { G2.free = true; continue; }   // 這塊空地留給圍籬或路燈
      const room = G2.x1 - G2.x0, cr = Math.min(0.55, (room / 2 - 0.3) / 1.25);   if (cr < 0.3) { G2.free = true; continue; }   // 樹冠離兩邊屋簷至少 0.3 公尺，看得出空隙
      const tx = (G2.x0 + G2.x1) / 2, tz = G2.fz - 0.2, tr = new THREE.Group(); tr.position.set(tx, ground, tz); root.add(tr);   // 樹冠整個在兩棟中間（扣掉屋簷出挑），往巷子裡退一點
      solid('樹', tx - cr * 1.25, tx + cr * 1.25, ground, ground + 1.45 + cr, tz - cr, tz + cr * 1.1);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.15, 7), trunkM); trunk.position.y = 0.57; trunk.castShadow = true; tr.add(trunk); for (const [bx, by] of [[-0.12, 0.95], [0.1, 1.05]]) { const br = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.4, 5), trunkM); br.position.set(bx, by, 0); br.rotation.z = -bx * 4; tr.add(br); }
      const seedT = Math.floor(tx * 7.13); for (let q = 0; q < 4; q++) { const a = q * 1.7 + seedT, rr2 = cr * (q ? 0.62 : 0.85), bl = new THREE.Mesh(leafBlob(rr2, seedT + q), q % 2 ? crown2 : crownM); bl.position.set(q ? Math.cos(a) * cr * 0.42 : 0, 1.4 + (q ? Math.sin(a * 1.3) * cr * 0.25 + cr * 0.1 : 0), q ? Math.sin(a) * cr * 0.3 : 0); bl.castShadow = true; tr.add(bl); }
      blob(root, tx, ground + 0.012, tz, cr * 2.2, 0.5); }
    // 街道物件：沿著街屋門口擺（木桶、木箱、花台、長椅、盆栽、路燈），離走道遠，不擋人偶、不像能站的台子
    for (const f of fronts) { const n = RT() < 0.7 ? 1 + Math.floor(RT() * 2) : 0; for (let q = 0; q < n; q++) { const px = f.x0 + 0.3 + RT() * (f.x1 - f.x0 - 0.6), pz = f.fz + 0.55 + RT() * 0.4, kind = Math.floor(RT() * 5), pg = new THREE.Group(); pg.position.set(px, ground, pz); root.add(pg);
      if (kind === 0) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 10), M('#8a5a3a')); b.position.y = 0.21; b.castShadow = true; pg.add(b); for (const yy of [0.08, 0.34]) { const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 10), M('#3a3330')); hoop.position.y = yy; pg.add(hoop); } }
      else if (kind === 1) { box(0.36, 0.3, 0.3, M('#a87a4a'), 0, 0.15, 0, pg); box(0.28, 0.24, 0.26, M('#b8895a'), 0.06, 0.42, -0.02, pg); }
      else if (kind === 2) { box(0.7, 0.26, 0.28, M('#c9a879'), 0, 0.13, 0, pg); const bs = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1).scale(1.6, 0.7, 0.7), M('#6fa743', { flatShading: true })); bs.position.y = 0.33; pg.add(bs); for (let k = 0; k < 4; k++) { const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), M(['#ff8fb8', '#ffd24a', '#ffffff'][(k + lv) % 3])); fl.position.set(-0.24 + k * 0.16, 0.44, 0.05); pg.add(fl); } }
      else if (kind === 3) { box(0.8, 0.05, 0.26, M('#8a5a3a'), 0, 0.21, 0, pg); box(0.8, 0.2, 0.04, M('#8a5a3a'), 0, 0.37, -0.12, pg); for (const k of [-0.34, 0.34]) box(0.05, 0.21, 0.24, M('#3a3330'), k, 0.105, 0, pg); }   // 長椅：座面離地約 45 公分、椅背高出座面約 40 公分（原本座面 64 公分太高）
      else if (kind === 4) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.24, 10), M('#c4643f')); p.position.y = 0.12; pg.add(p); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), M('#5f9a3e', { flatShading: true })); pl.position.y = 0.38; pl.castShadow = true; pg.add(pl); }
      else { box(0.06, 1.6, 0.06, M('#2f2a26'), 0, 0.8, 0, pg); box(0.3, 0.04, 0.04, M('#2f2a26'), 0.12, 1.55, 0, pg); const gl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); gl2.position.set(0.24, 1.42, 0); pg.add(gl2); }
      pg.updateMatrixWorld(true); const pb = new THREE.Box3().setFromObject(pg).expandByScalar(0.05); if (solids.some((q) => q.tag !== '雨棚' && q.tag !== '陽台' && q.b.intersectsBox(pb))) { root.remove(pg); continue; }   // 會碰到別的擺設就不擺
      solidObj('街道物件', pg); pg.userData.shadow = blob(root, px, ground + 0.012, pz, 0.7, 0.45); } }
    for (const G2 of gaps) if (G2.free) { const fz2 = G2.fz + 0.35, fg = new THREE.Group(); fg.position.set((G2.x0 + G2.x1) / 2, ground, fz2); root.add(fg); const span = G2.x1 - G2.x0 - 0.2, n = Math.floor(span / 0.22);   // 小空地前的舊木圍籬：一根歪掉、一根不見了
      box(span, 0.05, 0.04, M(S.mix('#8a5a3a', '#b8ab96', 0.3)), 0, 0.42, 0, fg); box(span, 0.05, 0.04, M(S.mix('#8a5a3a', '#b8ab96', 0.3)), 0, 0.2, 0, fg);
      for (let q = 0; q < n; q++) { if (q === 2) continue; const pk = box(0.07, 0.56 + (q % 3) * 0.03, 0.035, M(S.mix('#9a6a42', '#b8ab96', (q % 4) * 0.1)), -span / 2 + 0.11 + q * 0.22, 0.28, 0.03, fg); if (q === n - 2) pk.rotation.z = 0.16; }
      fg.updateMatrixWorld(true); solidObj('圍籬', fg);
      const lp = new THREE.Group(); lp.position.set(G2.x0 + 0.15, ground, fz2 - 0.35); root.add(lp); box(0.06, 1.6, 0.06, M('#2f2a26'), 0, 0.8, 0, lp); box(0.3, 0.04, 0.04, M('#2f2a26'), 0.12, 1.55, 0, lp); const gl3 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); gl3.position.set(0.24, 1.42, 0); lp.add(gl3); lp.updateMatrixWorld(true); solidObj('路燈', lp); }
    for (const f of fronts) contactStrip(root, (f.x0 + f.x1) / 2, ground + 0.011, f.fz + 0.16, f.x1 - f.x0 + 0.1);   // 牆腳的接觸陰影
    // 每關自己的街景：五關不要長得一樣（清晨修房子、正午採石場、午後傳燈的燈串、黃昏市集、傍晚港口）
    const keepX = [];   // 天秤柱、吊繩、柵門、門樓、開關正後方不擺主題擺設（從前面看會被柱子切成兩半）
    if (L.panL.length && L.panR.length) { const lx = L.panL[0].x + L.panL.length / 2, rx = L.panR[0].x + L.panR.length / 2; keepX.push([(lx + rx) / 2, 1.0], [lx, 0.45], [rx, 0.45]); }
    if (L.gate.length) keepX.push([L.gate[0].c + 0.5, 0.9]); if (L.doorX >= 0) keepX.push([L.doorX + 0.5, 1.4]); if (L.lever) keepX.push([L.lever.x + 0.5, 0.7]);
    const tryPut = (tag, g, bump) => { g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g).expandByScalar(0.04);
      if (keepX.some(([kx, hw]) => bb.max.x > kx - hw && bb.min.x < kx + hw)) { root.remove(g); return false; }
      if (bump === 'x') for (let i = solids.length - 1; i >= 0; i--) { const q = solids[i]; if (q.tag === '街道物件' && q.o && q.b.max.x > bb.min.x - 0.3 && q.b.min.x < bb.max.x + 0.3) { q.o.parent.remove(q.o); if (q.o.userData.shadow) root.remove(q.o.userData.shadow); solids.splice(i, 1); } }   // 從前面看會疊在一起的小東西也搬走（不只真的碰到的）
      if (bump) for (let i = solids.length - 1; i >= 0; i--) { const q = solids[i]; if (q.tag === '街道物件' && q.o && q.b.intersectsBox(bb)) { q.o.parent.remove(q.o); if (q.o.userData.shadow) root.remove(q.o.userData.shadow); solids.splice(i, 1); } }   // 主題擺設比一般木箱盆栽重要：擋到就把小東西搬走
      if (solids.some((q) => q.b.intersectsBox(bb))) { root.remove(g); return false; } solidObj(tag, g); return true; };
    const grp = (x, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, ground, z); g.rotation.y = ry; root.add(g); return g; };
    const wood = (c = '#8a5a3a') => M(S.mix(c, '#b8ab96', 0.25)), stoneB = M('#cdb994'), stoneD = M('#b29c78');
    const mid = (f) => (f.x0 + f.x1) / 2, streetZ = (k) => Z_BACK - 1.0 - k;   // streetZ：台階後面那條街的深度
    const inCanal = (x0, x1) => canal && x1 > canal.c0 - 0.3 && x0 < canal.c1 + 1.3;
    if (lv % 5 === 0) {   // 清晨：一棟在修的房子（鷹架、靠牆的梯子、水泥桶）＋兩棟樓之間的曬衣繩
      for (const f of fronts.filter((q) => mid(q) > 7 && mid(q) < 18 && q.x1 - q.x0 > 2.2)) { const sg = grp(mid(f), f.fz + 0.75); const sw = Math.min(2.2, f.x1 - f.x0 - 0.3), sh = 2.6;
        for (const sx of [-1, 1]) for (const zz of [0, 0.5]) box(0.05, sh, 0.05, wood('#9a7048'), sx * sw / 2, sh / 2, zz, sg);
        for (const yy of [1.2, 2.4]) { box(sw + 0.1, 0.05, 0.56, wood('#a77a4c'), 0, yy, 0.25, sg); box(sw, 0.03, 0.03, wood(), 0, yy + 0.45, 0.5, sg, false); }
        const br = box(0.03, Math.hypot(sw, 1.2), 0.03, wood(), 0, 0.6 + 0.6, 0.5, sg, false); br.rotation.z = Math.atan2(sw, 1.2);
        const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.22, 10), M('#8a8f94')); bk.position.set(sw / 2 - 0.25, 1.36, 0.3); sg.add(bk);
        if (tryPut('鷹架', sg, true)) break; }
      for (let i = 0; i + 1 < fronts.length; i++) { const a = fronts[i], b = fronts[i + 1]; if (b.x0 - a.x1 > 1.2 || b.x0 - a.x1 < 0.4 || i % 2) continue;   // 窄巷上空的曬衣繩
        const lg = grp((a.x1 + b.x0) / 2, Math.max(a.fz, b.fz) - 0.35), span = b.x0 - a.x1 + 0.3; box(span, 0.015, 0.015, M('#efe6d4'), 0, 2.4, 0, lg, false);
        ['#f4f1ea', '#9fc4e0', '#f2b6b6', '#f6dc8a'].forEach((c, k) => { if (k * 0.34 + 0.3 > span) return; box(0.28, k % 2 ? 0.4 : 0.32, 0.012, M(c, { side: THREE.DoubleSide }), -span / 2 + 0.25 + k * 0.34, k % 2 ? 2.2 : 2.24, 0, lg, false); }); }
    } else if (lv % 5 === 1) {   // 正午：採石場邊的街，切好的石塊堆、木頭吊架、裝石頭的推車、碎石
      const xs = fronts.slice(0, -1).map((f, i) => ({ x: (f.x1 + fronts[i + 1].x0) / 2, z: Z_BACK - 0.75, room: fronts[i + 1].x0 - f.x1 })).filter((p) => !inCanal(p.x, p.x)), RQ = S.rng(5);   // 採石場的東西擺在巷口（不擋窗台和門口的盆栽）
      xs.forEach((p, i) => { if (i % 2 === 0) { const sg = grp(p.x + (RQ() - 0.5) * 0.6, p.z, (RQ() - 0.5) * 0.3);   // 石塊堆：下兩塊上一塊，有切痕
          box(0.7, 0.4, 0.5, stoneB, -0.36, 0.2, 0, sg); box(0.64, 0.38, 0.5, stoneD, 0.34, 0.19, 0.03, sg); box(0.62, 0.32, 0.46, M('#d6c4a0'), 0.0, 0.56, -0.02, sg).rotation.y = 0.12;
          if (!tryPut('石塊', sg, 'x')) return; blob(root, sg.position.x, ground + 0.012, sg.position.z, 1.4, 0.4); }
        else if (i % 4 === 1) { const cg = grp(p.x, p.z - 0.1);   // 推車
          box(0.62, 0.05, 0.44, wood('#8a5a3a'), 0, 0.34, 0, cg); for (const sx of [-1, 1]) box(0.62, 0.12, 0.03, wood('#9a6a42'), 0, 0.42, sx * 0.21, cg); for (const sx of [-1, 1]) box(0.03, 0.12, 0.44, wood('#9a6a42'), sx * 0.3, 0.42, 0, cg);   // 板車（車輛木工會勘）：車斗約 1.3×0.9 公尺、兩輪在車斗兩側，輪徑約 1.3 公尺、12 根輪輻、鐵箍
          for (const sz of [-1, 1]) { const wg = new THREE.Group(); wg.position.set(0, 0.3, sz * 0.27); cg.add(wg); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 20), M('#3a3330')); wg.add(rim); const fel = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.02, 5, 20), wood('#6b4a32')); wg.add(fel);
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), wood('#5a3f28')); hub.rotation.x = Math.PI / 2; wg.add(hub); for (let k = 0; k < 12; k++) { const sp = box(0.012, 0.24, 0.012, wood('#7a5434'), 0, 0, 0, wg, false); sp.rotation.z = k * Math.PI / 6; sp.position.set(Math.sin(-k * Math.PI / 6) * 0.13, Math.cos(k * Math.PI / 6) * 0.13, 0); } }
          box(0.05, 0.05, 0.62, wood('#5a3f28'), 0, 0.3, 0, cg, false);   // 車軸
          for (const sz of [-1, 1]) { const sh = box(0.95, 0.035, 0.035, wood(), 0.72, 0.3, sz * 0.17, cg, false); sh.rotation.z = -0.15; }   // 兩根車把（約 2 公尺），放下時斜斜靠地
          for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + (k % 2) * 0.03, 0), M(k % 2 ? '#bda983' : '#a8956f', { flatShading: true })); r.position.set(-0.18 + k * 0.12, 0.45 + (k % 2) * 0.04, (k % 3 - 1) * 0.08); cg.add(r); }
          tryPut('推車', cg, 'x'); }
        else { const kg = grp(p.x, p.z - 0.6);   // 木頭三腳吊架＋吊著一塊石頭
          const apex = new THREE.Vector3(0, 2.45, 0); for (const [fx, fz] of [[-0.6, 0.35], [0.6, 0.35], [0, -0.55]]) { const foot = new THREE.Vector3(fx, 0, fz), dir = apex.clone().sub(foot), len = dir.length(), leg = box(0.06, len + 0.1, 0.06, wood('#8a6440'), (fx + apex.x) / 2, apex.y / 2, (fz + apex.z) / 2, kg); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); }   // 三支腳從地上斜斜收到頂點（以前各自轉，看起來像散掉的棍子）
          box(0.14, 0.1, 0.14, wood('#5a3f28'), 0, 2.45, 0, kg); const blk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), M('#3a3330')); blk.rotation.x = Math.PI / 2; blk.position.set(0, 2.32, 0); kg.add(blk);   // 機械會勘：頂點掛滑輪，繩子一頭吊石、一頭拉到腳邊的絞盤
          box(0.012, 0.95, 0.012, M('#6a5a48'), 0, 1.83, 0, kg, false); box(0.34, 0.26, 0.3, stoneB, 0, 1.22, 0, kg); for (const sx of [-1, 1]) box(0.012, 0.012, 0.3, M('#6a5a48'), sx * 0.12, 1.36, 0, kg, false);
          { const a = new THREE.Vector3(0.05, 2.32, 0), b = new THREE.Vector3(0.62, 0.42, 0.42), dv = b.clone().sub(a), fl = box(0.012, dv.length(), 0.012, M('#6a5a48'), (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, kg, false); fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); }
          { const wl = new THREE.Group(); wl.position.set(0.66, 0, 0.42); kg.add(wl); for (const sz of [-0.12, 0.12]) box(0.05, 0.42, 0.05, wood('#7a5434'), 0, 0.21, sz, wl); const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10), wood('#8a6440')); dr.rotation.x = Math.PI / 2; dr.position.y = 0.42; wl.add(dr); box(0.02, 0.18, 0.02, wood('#5a3f28'), 0.08, 0.5, 0.15, wl, false); }   // 絞盤
          tryPut('吊架', kg, 'x'); } });
      for (let k = 0; k < 14; k++) { const x = -4 + RQ() * (L.W + 8), z = streetZ(0.4 + RQ() * 2.4); if (inCanal(x, x)) continue; const r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + RQ() * 0.06, 0), M('#b8a580', { flatShading: true })); r.position.set(x, ground + 0.03, z); root.add(r); }   // 碎石
    } else if (lv % 5 === 2) {   // 午後：傳燈。屋子之間拉一串一串的紅燈籠，路邊有燈籠架
      const lanternM = M('#d8463a', { emissive: '#ff6a3a', emissiveIntensity: 0.25 + mood.dusk * 0.5 }), capM = M('#3a2a1c'), ropeM = M('#4a3a2c');
      for (let i = 0; i + 1 < fronts.length; i++) { const a = fronts[i], b = fronts[i + 1]; if (inCanal(a.x0, b.x1)) continue;   // 從這棟二樓拉到下一棟，兩條繩一高一低交錯
        const x0 = mid(a), x1 = mid(b), z0 = a.fz + 0.05, z1 = b.fz + 0.05, y0 = 2.45 + (i % 2) * 0.2, n = Math.max(3, Math.round((x1 - x0) / 0.55)), lg = new THREE.Group(); root.add(lg);
        let px = x0, py = y0, pz = z0;
        for (let k = 1; k <= n; k++) { const u = k / n, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u, y = ground + y0 - Math.sin(u * Math.PI) * 0.45;
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 4), ropeM), dx = x - px, dy = y - (k === 1 ? ground + y0 : py), dz = z - pz, len = Math.hypot(dx, dy, dz);
          seg.scale.y = len; seg.position.set((x + px) / 2, (y + (k === 1 ? ground + y0 : py)) / 2, (z + pz) / 2); seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()); lg.add(seg);
          if (k < n) { const ln = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternM); ln.scale.y = 1.25; ln.position.set(x, y - 0.17, z); lg.add(ln); box(0.1, 0.03, 0.1, capM, x, y - 0.03, z, lg, false); box(0.08, 0.03, 0.08, capM, x, y - 0.31, z, lg, false); }
          px = x; py = y; pz = z; } }
      fronts.forEach((f, i) => { if (i % 3 !== 1 || inCanal(f.x0, f.x1)) return; const sg = grp(f.x1 - 0.2, f.fz + 1.3);   // 燈籠架
        box(0.07, 1.5, 0.07, wood('#6b4a32'), 0, 0.75, 0, sg); box(0.4, 0.05, 0.05, wood('#6b4a32'), 0.16, 1.45, 0, sg); const ln = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lanternM); ln.scale.y = 1.3; ln.position.set(0.3, 1.2, 0); sg.add(ln);
        box(0.14, 0.04, 0.14, capM, 0.3, 1.41, 0, sg, false); box(0.3, 0.06, 0.3, stoneD, 0, 0.03, 0, sg); tryPut('燈籠架', sg, 'x'); });
    } else if (lv % 5 === 3) {   // 黃昏：市集。帆布攤子、成箱的水果、一具老秤
      const cloth = ['#c0473a', '#3b7fa8', '#d9a23a', '#4f8a4a'], fruit = ['#e8553c', '#f0b020', '#7fbf4a', '#b04a7a'];
      let lastStall = -9; fronts.forEach((f, i) => { if (i - lastStall < 2 || inCanal(f.x0, f.x1)) return; const sg = grp(mid(f) + 0.2, f.fz + 1.5), c = cloth[i % 4];
        for (const sx of [-0.65, 0.65]) for (const sz of [-0.3, 0.3]) box(0.05, 1.2, 0.05, wood('#7a5434'), sx, 0.6, sz, sg);   // 攤子：檯面約 90 公分高（原本 1.5 公尺），布棚 2.5 公尺
        const roof = box(1.5, 0.04, 0.85, M(S.mix(c, '#d8ccb4', 0.2)), 0, 1.24, 0, sg); roof.rotation.x = -0.12; for (let k = 0; k < 4; k++) box(1.5 / 4 - 0.02, 0.15, 0.01, M(k % 2 ? '#f4ead8' : S.mix(c, '#d8ccb4', 0.2)), -0.56 + k * 0.375, 1.12, 0.44, sg, false);
        box(1.3, 0.06, 0.6, wood('#9a6a42'), 0, 0.42, 0.02, sg); box(1.3, 0.38, 0.04, wood('#8a5a3a'), 0, 0.21, 0.3, sg);
        for (let k = 0; k < 3; k++) { box(0.36, 0.14, 0.3, wood('#b8895a'), -0.42 + k * 0.42, 0.52, 0.05, sg); for (let q = 0; q < 4; q++) { const fr = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), M(fruit[(i + k) % 4])); fr.position.set(-0.52 + k * 0.42 + (q % 2) * 0.12, 0.62, (q < 2 ? -0.04 : 0.1)); sg.add(fr); } }
        if (i % 4 === 0) { const sc = new THREE.Group(); sc.position.set(0.5, 0.45, -0.15); sg.add(sc); box(0.04, 0.4, 0.04, M('#8a6a3a'), 0, 0.2, 0, sc, false); box(0.5, 0.025, 0.025, M('#8a6a3a'), 0, 0.4, 0, sc, false);   // 老秤（呼應天秤）
          for (const sx of [-1, 1]) { const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.03, 10), M('#c9a24a')); pan.position.set(sx * 0.22, 0.26, 0); sc.add(pan); } }
        if (tryPut('攤子', sg, 'x')) { lastStall = i; blob(root, sg.position.x, ground + 0.012, sg.position.z, 1.9, 0.38); } });   // 攤子不擺在相鄰兩棟前面；被天秤擋住的那棟換下一棟
    } else if (canal) {   // 傍晚：港口。運河兩岸是石砌碼頭，後面接到海；岸邊有繫船柱、漁網、木箱、停著的小船，海上有帆船
      const qz0 = Z_BACK - 0.02, qz1 = Z_BACK - 16.4, qx0 = canal.c0, qx1 = canal.c1 + 1;
      for (const [qx, dir] of [[qx0, -1], [qx1, 1]]) { const qg = grp(qx + dir * 0.3, (qz0 + qz1) / 2); box(0.6, 0.42, qz0 - qz1, stoneB, 0, -0.21, 0, qg); box(0.64, 0.06, qz0 - qz1, M('#d9c8a4'), 0, 0.03, 0, qg);   // 碼頭邊的石岸
        for (let k = 0; k < 7; k++) { const z = qz0 - 1.2 - k * 2.2, bl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 10), M('#3a3330')); bl.position.set(qx + dir * 0.1, ground + 0.15, z); root.add(bl); const cp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M('#3a3330')); cp.position.set(qx + dir * 0.1, ground + 0.3, z); root.add(cp); } }
      const boatAt = (x, z, len, col, sail) => { const bg = grp(x, z, 0); bg.position.y = WATER_Y + 0.06;   // 浮在水面上（原本壓太低，加上水面半透明，看起來像沉在水裡）
        const hs = new THREE.Shape(); hs.moveTo(-len / 2, 0.32); hs.lineTo(len / 2 + 0.15, 0.32); hs.quadraticCurveTo(len / 2, 0, len / 2 - 0.4, -0.05); hs.lineTo(-len / 2 + 0.25, -0.05); hs.quadraticCurveTo(-len / 2, 0.05, -len / 2, 0.32);
        const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hs, { depth: len * 0.4, bevelEnabled: false }), M(col)); hull.position.z = -len * 0.2; bg.add(hull); box(len * 0.85, 0.04, len * 0.38, wood('#a77a4c'), 0.05, 0.22, 0, bg, false); box(len * 0.98, 0.05, 0.012, M('#f4ead8'), 0.05, 0.24, len * 0.205, bg, false); for (const k of [-0.2, 0.15]) box(0.05, 0.03, len * 0.38, wood('#8a6440'), k * len, 0.27, 0, bg, false);   // 造船師：小划船長寬比約 2.5（3.7×1.5 公尺），加兩道坐板   // 船身一條白邊
        if (sail) { box(0.06, len * 1.1, 0.06, wood('#6b4a32'), 0, 0.3 + len * 0.55, 0, bg); const sl = new THREE.Shape(); sl.moveTo(0.05, 0.45); sl.lineTo(0.05, 0.35 + len * 1.05); sl.lineTo(len * 0.5, 0.45); const sm = new THREE.Mesh(new THREE.ShapeGeometry(sl), M('#f4ead8', { side: THREE.DoubleSide })); bg.add(sm); }
        return bg; };
      const RB = S.rng(41); [[qx0 + 2.5, Z_BACK - 1.6, 1.6, '#3f8fc0'], [qx1 - 3, Z_BACK - 3.2, 1.8, '#c2553f'], [qx0 + 7, Z_BACK - 6.5, 1.5, '#f0e2c4']].forEach(([x, z, l, c]) => { const bg = boatAt(x, z, l, c, false); bg.rotation.y = (RB() - 0.5) * 0.5; tryPut('停的小船', bg); });
      [[qx0 + 5, -22, 2.6], [qx1 + 8, -30, 3.2], [qx0 - 14, -27, 2.4]].forEach(([x, z, l], k) => boatAt(x, z, l, ['#a9493a', '#4f7f9a', '#6b4a32'][k], true));   // 海上的帆船
      const sideStuff = [[qx0 - 1.2, Z_BACK - 1.4], [qx1 + 1.4, Z_BACK - 2.2], [qx0 - 2.2, Z_BACK - 2.6]];
      sideStuff.forEach(([x, z], k) => { const sg = grp(x, z, k * 0.4); if (k === 1) { for (let q = 0; q < 3; q++) box(0.4, 0.3, 0.34, wood(q % 2 ? '#a87a4a' : '#8a5a3a'), (q - 1) * 0.42, 0.15, 0, sg); box(0.4, 0.3, 0.34, wood('#9a6a42'), -0.2, 0.45, 0, sg); }
        else { const net = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M('#8f8a6a', { wireframe: false })); net.scale.y = 0.45; sg.add(net); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M('#e8553c')); fl.position.set(0.3, 0.12, 0.1); sg.add(fl); const bl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 10), M('#7a5434')); bl.position.set(-0.55, 0.21, 0); sg.add(bl); }
        tryPut('港邊雜物', sg); });
    }
    // 街道（台階後面的石板路，一路到街屋門口）、街屋後面的草地
    const pieces = canal ? [[-30, canal.c0], [canal.c1 + 1, L.W + 30]] : [[-30, L.W + 30]];   // 有運河就分成左右兩段，中間露出水和海
    const lawnM = M(S.mix(mood.hill[0], '#9fc06a', 0.4));
    for (const [a, b] of pieces) { const sd = canal ? 15.4 : 9, sw = b - a, street = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), new THREE.MeshLambertMaterial({ map: paverTex.clone(), color: '#efe3c8' })); street.material.map.repeat.set(sw / 1.6, sd / 1.6); street.material.map.needsUpdate = true;
      street.rotation.x = -Math.PI / 2; street.position.set((a + b) / 2, ground - 0.01, Z_BACK - sd / 2); street.receiveShadow = true; root.add(street);   // 港口那關：碼頭石板一路鋪到海邊（原本後面是一塊深綠草地）
      if (canal) continue;
      const lw = L.W + 140, ld = 60, lawn = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), lawnM); lawn.rotation.x = -Math.PI / 2; lawn.position.set(L.W / 2, ground - 0.03, Z_BACK - 9 - ld / 2 + 0.5); root.add(lawn); }
    if (canal) { const st2 = rippleTex.clone(); st2.repeat.set((L.W + 200) / 8, 90 / 8); st2.needsUpdate = true; waterTexs.push(st2); const sea = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 200, 90), new THREE.MeshPhongMaterial({ map: st2, color: waterFar(), specular: mood.dusk > 0.5 ? '#ffcf96' : '#fff4d8', shininess: 22, emissive: new THREE.Color(waterNear()), emissiveIntensity: 0.22 + mood.dusk * 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.set(L.W / 2, WATER_Y - 0.08, Z_BACK - 16 - 45); sea.userData.noRecv = true; root.add(sea);   // 草地後面是海，山變成海上的島
      const sx2 = -20 + mood.sun[0] * (L.W + 40), refl = new THREE.Mesh(new THREE.PlaneGeometry(9, 70), new THREE.MeshBasicMaterial({ map: glowTex, color: mood.dusk > 0.5 ? '#ffb46a' : '#fff0c8', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));   // 海面上太陽的倒影：一條亮帶
      refl.rotation.x = -Math.PI / 2; refl.position.set(sx2, WATER_Y + 0.02, Z_BACK - 17 - 30); root.add(refl);
      for (const [a, b] of [[-100, canal.c0 - 0.6], [canal.c1 + 1.6, L.W + 100]]) { const beach = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.4), M('#e6d3a8')); beach.rotation.x = -0.35; beach.position.set((a + b) / 2, ground - 0.25, Z_BACK - 17.05); root.add(beach); } }   // 草地到海邊是一條斜沙灘
    // 山坡和山城：圓潤的坡（不再是硬三角），房子一叢一叢聚成小村
    const hillMat = M(mood.hill[0]), hill2 = M(mood.hill[1]);
    const hills = [];
    for (let i = -1; i < 4; i++) { const R0 = 22 + (i % 2 ? 6 : 0), hl = { x: i * 26 + 4, y: ground - 1, z: -50 - (i % 2 ? 8 : 0), rx: R0, ry: R0 * 0.27, rz: R0 * 0.6 }; hills.push(hl);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? hill2 : hillMat); hm.scale.set(hl.rx, hl.ry, hl.rz); hm.position.set(hl.x, hl.y, hl.z); root.add(hm); }
    const hillY = (x, z) => { let y = ground; for (const h of hills) { const q = 1 - ((x - h.x) / h.rx) ** 2 - ((z - h.z) / h.rz) ** 2; if (q > 0) y = Math.max(y, h.y + h.ry * Math.sqrt(q)); } return y; };
    const RH = S.rng(77), villages = [[-4, -41], [12, -44], [26, -40], [44, -43], [58, -41]];
    const placed = [];   /* 12/24 協調者驗收：山坡小屋互相穿進去、屋頂尖角從隔壁牆面刺出來 → 每棟記下佔地（含屋簷出挑），跟已經放的重疊就不放；樹也避開 */
    for (const [vx, vz] of villages) for (let k = 0, n = 0; k < 24 && n < 8; k++) { const hx = vx + (RH() - 0.5) * 9, hz = vz + (RH() - 0.5) * 4, hy = hillY(hx, hz), hw = 1.0 + RH() * 0.6, hh = 0.9 + RH() * 0.6; if (hy < ground + 0.6) continue;
      const fr = Math.hypot(hw / 2 + 0.3, 0.5 + 0.3); if (placed.some((p) => Math.hypot(p.x - hx, p.z - hz) < p.r + fr + 0.15)) continue; placed.push({ x: hx, z: hz, r: fr }); n++;
      const hg = new THREE.Group(); hg.position.set(hx, hy - 0.35, hz); hg.rotation.y = (RH() - 0.5) * 0.4; root.add(hg); const wm = M(wallCols[k % 6]), front = RH() < 0.5, rh = 0.42; box(hw, hh, 1.0, wm, 0, hh / 2, 0, hg, false);
      /* 12/24 Steven：屋頂不要只做一邊。原本矮矮的人字頂從前面只看得到一片、兩端山牆是空的：改成一半山牆朝前（看得到兩片斜面），兩端補上山牆三角 */
      const span = front ? hw : 1.0, len = front ? 1.0 : hw, rf = gableRoof(len, span, rh, M(roofCols[k % 5])); rf.position.y = hh; rf.castShadow = false; if (front) rf.rotation.y = Math.PI / 2; hg.add(rf);
      const tri = new THREE.Shape(); tri.moveTo(-span / 2, 0); tri.lineTo(span / 2, 0); tri.lineTo(0, rh - 0.1); tri.closePath(); const tg = new THREE.ShapeGeometry(tri);
      for (const sd of [-1, 1]) { const t = new THREE.Mesh(tg, wm); t.position.y = hh; if (front) t.position.z = sd * 0.5; else { t.rotation.y = Math.PI / 2; t.position.x = sd * hw / 2; } if (sd < 0) t.rotation.y += Math.PI; hg.add(t); } }
    for (let k = 0; k < 26; k++) { const tx = -10 + RH() * 76, tz = -36 - RH() * 10, ty = hillY(tx, tz); if (ty < ground + 0.4 || placed.some((p) => Math.hypot(p.x - tx, p.z - tz) < p.r + 0.9)) continue; const cy = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 6), M(S.mix('#4f7f3a', mood.haze, 0.25))); cy.position.set(tx, ty + 0.6, tz); root.add(cy); }   // 柏樹
    // 山頂燈塔（地標，薪火相傳）
    const lx = L.W * 0.42, lz = -42, lhY = hillY(lx, lz);
    const lh = new THREE.Group(); lh.position.set(lx, lhY - 0.2, lz); lh.scale.setScalar(0.75); root.add(lh);
    box(2.4, 0.5, 2.4, M('#c9a879'), 0, 0.25, 0, lh, false);
    for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - i * 0.07, 0.8 - i * 0.07, 1.2, 14), M(i % 2 ? '#c0473a' : '#f4ead8')); seg.position.y = 1.1 + i * 1.2; lh.add(seg); }
    box(1.5, 0.12, 1.5, M('#3a3330'), 0, 6.45, 0, lh, false); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; box(0.04, 0.4, 0.04, M('#3a3330'), Math.cos(a) * 0.7, 6.7, Math.sin(a) * 0.7, lh, false); } const rail = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.025, 4, 24), M('#3a3330')); rail.rotation.x = Math.PI / 2; rail.position.y = 6.9; lh.add(rail);   // 港口燈塔會勘：燈室外一圈欄杆和走道
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 10), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); lamp.position.y = 6.8; lh.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 10), M('#8f3c30')); cap.position.y = 7.45; lh.add(cap);
    const lglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffe7b0', transparent: true, opacity: 0.6, depthWrite: false })); lglow.scale.set(3.2, 3.2, 1); lglow.position.y = 6.8; lh.add(lglow);
    // 雲（圓潤、底部淡一點）和太陽（柔和光暈，放在山脊上方的天空，不再卡在山尖後面）
    const RC = S.rng(9 + lv), puffs = [];
    for (let k = 0; k < 9; k++) { const cx = -30 + k * 14 + RC() * 10, cy = ground + 8 + RC() * 7, cz = -76 - RC() * 16, sz = 0.55 + RC() * 0.7, np = 3 + Math.floor(RC() * 5); for (let q = 0; q < np; q++) { const t = q / Math.max(1, np - 1); puffs.push([cx + (q - np / 2) * 1.4 * sz + RC(), cy + Math.sin(t * Math.PI) * 1.2 * sz, cz, (1.0 + Math.sin(t * Math.PI) * 1.1) * sz]); } }   // 雲大小、高低、遠近都不同，不排成一列
    const cg = mergeGeos(THREE, puffs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 2).scale(1.35, 0.8, 0.6).translate(x, y, z)));
    root.add(new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: mood.night ? '#2c3556' : '#ffffff', emissive: mood.night ? '#151b33' : '#e8eef4', emissiveIntensity: mood.night ? 0.5 : 0.6, fog: false })));   // 夜裡的雲是深藍色
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: mood.night ? '#c8d4ff' : mood.dusk > 0.3 ? '#ffc890' : '#fff3d0', transparent: true, depthWrite: false, fog: false, opacity: mood.night ? 0.55 : 1 })); sun.scale.set(mood.night ? 9 : 26 + mood.dusk * 14, mood.night ? 9 : 26 + mood.dusk * 14, 1); sun.position.set(-20 + mood.sun[0] * (L.W + 40), ground + 20 - mood.sun[1] * 22, -100); root.add(sun);   // 太陽在天空的位置跟 2D 版同一個時段   // 夜裡是小小的月亮
    // 遠山：三層起伏的山脊剪影，越遠越淡越藍（空氣感），不再是三角錐
    const ridge = (z, base, amp, col, seed, step) => { const R4 = S.rng(seed), sh = new THREE.Shape(), x0 = -90, x1 = L.W + 90; sh.moveTo(x0, base - 30); let ph = R4() * 6;
      for (let x = x0; x <= x1; x += step) { const y = base + amp * (0.55 * Math.sin(x * 0.045 + ph) + 0.3 * Math.sin(x * 0.11 + ph * 2) + 0.15 * Math.sin(x * 0.27 + ph * 3)); sh.lineTo(x, y); }
      sh.lineTo(x1, base - 30); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, fog: false })); m.position.z = z; root.add(m); };
    ridge(-118, ground + 9, 4.5, S.mix(S.mix(mood.hill[1], mood.night ? '#2a3656' : '#7f9fb8', 0.5), mood.sky[1], 0.62), 3, 3);   // 越遠越偏天空的藍（空氣感），不要灰
    ridge(-104, ground + 6, 3.5, S.mix(S.mix(mood.hill[1], mood.night ? '#2a3656' : '#7f9fb8', 0.35), mood.sky[1], 0.42), 5, 2.5);
    ridge(-92, ground + 3.5, 2.5, S.mix(mood.hill[1], mood.sky[1], 0.25), 8, 2);
  }

  // 柔和的地面陰影（接觸陰影）：放射漸層貼圖，不參與光照
  function leafBlob(r, seed) {   // 一團葉子：圓球表面用雜訊推出凹凸，看起來像很多葉片聚在一起（用有索引的球，法線才會平滑，不會一面一面）
    const g = new THREE.SphereGeometry(r, 16, 12), p = g.attributes.position, R4 = S.rng(seed * 13 + 7), ph = [R4() * 6, R4() * 6, R4() * 6];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1, n = 1 + 0.13 * Math.sin(x / r * 5 + ph[0]) * Math.sin(y / r * 4 + ph[1]) + 0.08 * Math.sin(z / r * 7 + ph[2]); p.setXYZ(i, x / l * r * n, y / l * r * n * 0.88, z / l * r * n); }
    g.computeVertexNormals(); return g;
  }
  function blob(parent, x, y, z, s, a = 0.4) { const k = a.toFixed(2), bm = blobMats[k] || (blobMats[k] = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: a, depthWrite: false, color: '#5a3c20' })); const m = new THREE.Mesh(blobGeo.clone(), bm); m.rotation.x = -Math.PI / 2; m.scale.set(s, s, 1); m.position.set(x, y, z); m.userData.blob = true; parent.add(m); return m; }
  function contactStrip(parent, x, y, z, w) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), stripMat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); parent.add(m); }

  // 大石牆的立體細節（照 2D 版 v261224.3：壁柱、腰線石、小窗、壁龕、壁燈、排水口、布旗、垂藤）
  function wallFeatures(root, L, at) {
    const depth = (c, r) => { let d = 0; while (r - d - 1 >= 0 && at(c, r - d - 1)) d++; return d; };
    const inner = (c, r) => at(c, r) && at(c - 1, r) && at(c + 1, r);
    const used = new Set(), mark = (c, r) => used.add(c + ',' + r), free = (c, r) => !used.has(c + ',' + r);
    const g = new THREE.Group(); root.add(g); const zf = Z_FRONT, stone = M('#dcc49a'), stoneD = M('#c9ad82');
    // 壁柱：每 6 格一根，從牆頂往下到底，有柱頭和柱腳
    for (let c = 3; c < L.W - 3; c += 6) for (let r = 2; r < L.H; r++) { if (!(inner(c, r) && depth(c, r) === 1)) continue;
      let e = r; while (e + 1 < L.H && inner(c, e + 1)) e++; const y0 = -r - 0.12, y1 = -e - 1, hh = y0 - y1;
      box(0.44, hh, 0.12, stone, c + 0.5, y1 + hh / 2, zf + 0.06, g); box(0.56, 0.1, 0.18, stoneD, c + 0.5, y0 - 0.05, zf + 0.08, g); box(0.54, 0.12, 0.17, stoneD, c + 0.5, y1 + 0.06, zf + 0.08, g);
      for (let q = r; q <= e; q++) mark(c, q); break; }
    // 腰線石：牆頂往下第二層，一條連續的突出石帶
    for (let r = 2; r < L.H; r++) { let c = 0; while (c < L.W) { if (!(at(c, r) && depth(c, r) === 2)) { c++; continue; } let e = c; while (e + 1 < L.W && at(e + 1, r) && depth(e + 1, r) === 2) e++; if (e - c >= 3) box(e - c + 1, 0.1, 0.12, stoneD, (c + e + 1) / 2, -r - 0.06, zf + 0.06, g); c = e + 1; } }
    const R2 = S.rng(91 + L.W * 7 + L.H), dark = M('#4a3528'), glow = new THREE.MeshBasicMaterial({ color: '#ffcf80' }), iron = M('#2f2a26');
    const arch = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return s; };
    const feat = (c, r, kind) => { const x = c + 0.5, yb = -r - 1;
      if (kind === 0) {   // 有鐵條的小窗：石框凸出、裡面暗、下半透暖光、窗台
        const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(0.6, 0.72), { depth: 0.05, bevelEnabled: false }), stone); fr.position.set(x, yb + 0.16, zf); g.add(fr);
        const hole = new THREE.Mesh(new THREE.ShapeGeometry(arch(0.44, 0.6)), dark); hole.position.set(x, yb + 0.22, zf + 0.055); g.add(hole);
        box(0.34, 0.2, 0.01, glow, x, yb + 0.34, zf + 0.06, g, false); for (const k of [-0.08, 0.08]) box(0.025, 0.56, 0.03, iron, x + k, yb + 0.5, zf + 0.075, g, false);
        box(0.66, 0.07, 0.14, stoneD, x, yb + 0.14, zf + 0.07, g); }
      else if (kind === 1) {   // 壁龕：拱形凹槽＋陶盆花
        const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(arch(0.66, 0.8), { depth: 0.05, bevelEnabled: false }), stone); fr.position.set(x, yb + 0.1, zf); g.add(fr);
        const hole = new THREE.Mesh(new THREE.ShapeGeometry(arch(0.52, 0.7)), M('#9c7a55')); hole.position.set(x, yb + 0.14, zf + 0.055); g.add(hole);
        box(0.56, 0.05, 0.16, stoneD, x, yb + 0.16, zf + 0.08, g);
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.16, 10), M('#c4643f')); pot.position.set(x, yb + 0.27, zf + 0.1); g.add(pot);
        const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 1), M('#5f9a3e', { flatShading: true })); pl.position.set(x, yb + 0.43, zf + 0.1); g.add(pl);
        for (const [ox, oy] of [[-0.06, 0.5], [0.07, 0.47], [0, 0.54]]) { const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), M(['#ff8fb8', '#ffd24a', '#ffffff'][c % 3])); fl.position.set(x + ox, yb + oy, zf + 0.18); g.add(fl); } }
      else if (kind === 2) {   // 鐵架壁燈＋一圈暖光
        if (G.level % 5 === 2) { box(0.04, 0.04, 0.36, iron, x, yb + 0.86, zf + 0.18, g, false); const rl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), M('#d8463a', { emissive: '#ff6a3a', emissiveIntensity: 0.35 })); rl.scale.y = 1.3; rl.position.set(x, yb + 0.62, zf + 0.34); g.add(rl); box(0.12, 0.04, 0.12, iron, x, yb + 0.8, zf + 0.34, g, false); box(0.1, 0.04, 0.1, iron, x, yb + 0.44, zf + 0.34, g, false); return; }   // 傳燈這關：牆上掛的是紅燈籠
        box(0.06, 0.24, 0.04, iron, x - 0.18, yb + 0.72, zf + 0.02, g, false); box(0.22, 0.03, 0.03, iron, x - 0.08, yb + 0.82, zf + 0.1, g, false);
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.2, 6), glow); lg.position.set(x, yb + 0.68, zf + 0.12); g.add(lg); const lc = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), iron); lc.position.set(x, yb + 0.82, zf + 0.12); g.add(lc);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffd28a', transparent: true, opacity: 0.55, depthWrite: false })); halo.position.set(x, yb + 0.66, zf + 0.03); g.add(halo); }
      else if (kind === 3) {   // 石雕排水口＋往下的水痕
        box(0.26, 0.12, 0.22, stoneD, x, yb + 0.8, zf + 0.1, g); const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.4), new THREE.MeshBasicMaterial({ color: '#4f6a5a', transparent: true, opacity: 0.16, depthWrite: false })); st.position.set(x, yb + 0.05, zf + 0.012); g.add(st); }
      else {   // 長布旗（同心圓紋，原創）
        box(0.56, 0.04, 0.04, M('#5a4030'), x, yb + 0.98, zf + 0.15, g, false); box(0.04, 0.04, 0.15, M('#5a4030'), x, yb + 0.98, zf + 0.075, g, false); const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.25), new THREE.MeshLambertMaterial({ map: bannerTex[(c + r) % 3], side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 })); bn.position.set(x, yb + 0.34, zf + 0.15);   // 掛在腰線石前面
        g.add(bn); } };
    for (let r = 2; r < L.H; r++) for (let c = 1; c < L.W - 1; c++) { if (!inner(c, r) || !free(c, r)) continue; const d = depth(c, r); if (d < 1 || d > 6) continue; if ((c * 7 + r * 13) % 3 !== 0 || R2() < 0.3) continue;
      const kind = Math.floor(R2() * 5); if (kind === 4 && !(at(c, r + 1) && free(c, r + 1))) continue; feat(c, r, kind); mark(c, r); mark(c - 1, r); mark(c + 1, r); if (kind === 4) mark(c, r + 1); }
    // 垂藤：從台階頂垂下來的葉子帶（貼圖、透空），長短不一
    const vm = new THREE.MeshLambertMaterial({ map: vineTex, transparent: true, alphaTest: 0.45, side: THREE.DoubleSide }), vg = [];
    const RV2 = S.rng(17 + L.W);
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) if (at(c, r) && !at(c, r - 1) && free(c, r + 1) && RV2() < 0.2) { const len = 0.5 + RV2() * 1.1, wv = 0.3 + RV2() * 0.18, x = c + 0.15 + RV2() * 0.7; const pg = new THREE.PlaneGeometry(wv, len); scaleUV(pg, 1, len / 1.2); vg.push(pg.translate(x, -r - 0.08 - len / 2, Z_FRONT + 0.085)); }
    if (vg.length) g.add(new THREE.Mesh(mergeGeos(THREE, vg), vm));
    bake(g);
  }

  const vcMats = {};
  function bake(group) {
    group.updateMatrixWorld(true); const bins = new Map(), old = [], keep = [];
    group.traverse((o) => { if (o.isSprite) { const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); o.matrixWorld.decompose(p, q, sc); keep.push([o, p, sc]); return; } if (!o.isMesh) return;
      const mt = o.material, plain = mt.isMeshLambertMaterial && !mt.map && !mt.transparent && mt.side === THREE.FrontSide && mt.fog !== false && (!mt.emissive || mt.emissive.getHex() === 0);
      // 沒貼圖的純色材質全部併成一個（顏色存進頂點），不然一種顏色就是一次繪製
      const k = (plain ? 'vc' + (mt.flatShading ? 'f' : '') + (o.castShadow ? 's' : '') : mt.uuid + (o.castShadow ? 's' : '')) + (o.userData.noRecv ? 'n' : '');
      if (!bins.has(k)) bins.set(k, { mat: plain ? (vcMats[k] || (vcMats[k] = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!mt.flatShading }))) : mt, cast: o.castShadow, noRecv: !!o.userData.noRecv, geos: [] });
      let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (plain) { const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = mt.color.r; col[i * 3 + 1] = mt.color.g; col[i * 3 + 2] = mt.color.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      bins.get(k).geos.push(g); old.push(o); });
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    group.clear();
    for (const b of bins.values()) { const m = new THREE.Mesh(mergeGeos(THREE, b.geos), b.mat); m.castShadow = b.cast; m.receiveShadow = !b.noRecv; group.add(m); }
    for (const [o, p, sc] of keep) { o.position.copy(p); o.scale.copy(sc); group.add(o); }   // 光暈、太陽是 Sprite，不併
  }

  function buildProps(root, L, at, canal) {
    const P = {};
    const archShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return s; };
    // 終點：一欄寬、一路砌到最上面的城牆＋拱門＋木門（木板紋、鐵箍、門釘、門環、拱心石、門檻）＋筒瓦小雨簷＋燈籠
    if (L.doorX >= 0) {
      const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows), base = -r1 - 1, x = L.doorX;
      const g = new THREE.Group(); root.add(g);
      const lob = L.def && L.def.key === 'lobby', wallH = lob ? 3.5 : (r1 + 1) + 2;   // 大廳：門樓只砌到門上方一點、加屋頂（不要一根磚柱把畫面切成兩半）
      // 12/31 Steven：「門面向位置不對門的寬度也不夠」→ 門樓改成橫跨整條街的城門：拱門通道沿著大家走的方向（x）穿過去，門扇在面向走過來的那一面（-x），門寬是整條街
      const wm = new THREE.MeshLambertMaterial({ map: stoneTex, color: '#efe0c4' });
      const zF = Z_FRONT - 0.15, zB = Z_BACK + 0.05, a0 = Z_BACK + 0.35, a1 = Z_FRONT - 0.4, aw = a1 - a0, ac = (a0 + a1) / 2, rr = aw / 2;   // 整座城門再往鏡頭轉一點（DOOR_TURN），從鏡頭也看得到門洞；前後都不超出台階
      const dh = Math.max(rr + 0.9, Math.min(2.3, r1 - r0 + 0.8)), sp = dh - rr;
      { const sh = new THREE.Shape(); sh.moveTo(-zF, 0); sh.lineTo(-a1, 0); sh.lineTo(-a1, sp); sh.absarc(-ac, sp, rr, Math.PI, 0, true); sh.lineTo(-a0, 0); sh.lineTo(-zB, 0); sh.lineTo(-zB, wallH); sh.lineTo(-zF, wallH); sh.closePath();   // 形狀的 x＝負的 z，轉 90° 後沿 x 擠出 1 格
        const geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 20 }); geo.rotateY(Math.PI / 2);
        const wall = new THREE.Mesh(geo, wm); wall.position.set(x, base, 0); wall.castShadow = true; wall.receiveShadow = true; g.add(wall); }
      { const R0 = rr + 0.1, fs2 = new THREE.Shape(); fs2.moveTo(-R0, 0); fs2.lineTo(-R0, sp); fs2.absarc(0, sp, R0, Math.PI, 0, true); fs2.lineTo(R0, 0); fs2.lineTo(rr, 0); fs2.lineTo(rr, sp); fs2.absarc(0, sp, rr, 0, Math.PI, false); fs2.lineTo(-rr, 0); fs2.closePath();   // 拱門外框（淺色石）
        const fg = new THREE.ExtrudeGeometry(fs2, { depth: 0.06, bevelEnabled: false, curveSegments: 20 }); fg.rotateY(-Math.PI / 2); const frame = new THREE.Mesh(fg, M('#e6d3ab')); frame.position.set(x, base, ac); g.add(frame); }
      box(0.16, 0.2, 0.18, M('#d8c39a'), x - 0.04, base + dh + 0.08, ac, g);   // 拱心石
      // 門裡面（門開了才看得到）：拱形通道往裡走，兩邊牆由亮到暗、地上石板往遠處縮、盡頭透出暖光
      const inTex = tex(256, 512, (c, w, h) => { const vx = w / 2, vy = h * 0.62, fw = w * 0.34, fh = h * 0.44;
        c.fillStyle = '#2e1e14'; c.fillRect(0, 0, w, h);
        const wall = (sx) => { const gr = c.createLinearGradient(sx < 0 ? 0 : w, 0, vx + sx * fw / 2, 0); gr.addColorStop(0, '#5a3e2a'); gr.addColorStop(1, '#a8784a'); c.fillStyle = gr; c.beginPath(); c.moveTo(sx < 0 ? 0 : w, 0); c.lineTo(vx + sx * fw / 2, vy - fh); c.lineTo(vx + sx * fw / 2, vy); c.lineTo(sx < 0 ? 0 : w, h); c.closePath(); c.fill(); };
        wall(-1); wall(1);
        const fl = c.createLinearGradient(0, h, 0, vy); fl.addColorStop(0, '#6b4a30'); fl.addColorStop(1, '#d9a866'); c.fillStyle = fl; c.beginPath(); c.moveTo(0, h); c.lineTo(vx - fw / 2, vy); c.lineTo(vx + fw / 2, vy); c.lineTo(w, h); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(40,24,14,0.35)'; c.lineWidth = 2; for (let k = 1; k < 7; k++) { const f = Math.pow(k / 7, 1.6), y = h - (h - vy) * f, hx = (w / 2) * (1 - f) + (fw / 2) * f; c.beginPath(); c.moveTo(vx - hx, y); c.lineTo(vx + hx, y); c.stroke(); }
        const ce = c.createLinearGradient(0, 0, 0, vy - fh); ce.addColorStop(0, '#3a281a'); ce.addColorStop(1, '#8a6040'); c.fillStyle = ce; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(vx + fw / 2, vy - fh); c.lineTo(vx - fw / 2, vy - fh); c.closePath(); c.fill();
        const gl = c.createRadialGradient(vx, vy - fh * 0.45, 4, vx, vy - fh * 0.45, fh * 0.9); gl.addColorStop(0, '#fff6dc'); gl.addColorStop(0.45, '#ffd98a'); gl.addColorStop(1, 'rgba(255,200,110,0)');
        c.fillStyle = '#ffe2a2'; c.beginPath(); c.moveTo(vx - fw / 2, vy); c.lineTo(vx - fw / 2, vy - fh + fw / 2); c.arc(vx, vy - fh + fw / 2, fw / 2, Math.PI, 0); c.lineTo(vx + fw / 2, vy); c.closePath(); c.fill();
        c.fillStyle = gl; c.fillRect(0, 0, w, h); });
      const ig = new THREE.ShapeGeometry(archShape(aw, dh), 16); { const pa = ig.attributes.position, uv = ig.attributes.uv; for (let k = 0; k < pa.count; k++) uv.setXY(k, (pa.getX(k) + aw / 2) / aw, pa.getY(k) / dh); } ig.rotateY(-Math.PI / 2);
      const glowIn = new THREE.Group(); glowIn.visible = false; g.add(glowIn);
      const inner = new THREE.Mesh(ig, new THREE.MeshBasicMaterial({ map: inTex })); inner.position.set(x + 0.97, base, ac); glowIn.add(inner);   // 通道盡頭透出的暖光
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.7, aw + 0.2), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffc870', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));   // 門裡的光灑到門前石板
      spill.rotation.x = -Math.PI / 2; spill.position.set(x - 0.7, base + 0.02, ac); glowIn.add(spill);
      // 兩扇木門：鉸鏈在拱門前後兩邊，往通道裡面開（開了還看得到門扇）
      const wt = woodTex.clone(); wt.repeat.set(1.6, 0.55); wt.needsUpdate = true; const leafM = new THREE.MeshLambertMaterial({ map: wt, color: '#a07048', side: THREE.DoubleSide });
      const leaves = [[a1, -1, Math.PI / 2], [a0, 1, -Math.PI / 2]].map(([zh, sx, th0]) => { const hg = new THREE.Group(); hg.position.set(x + 0.03, base, zh); g.add(hg); const lf = new THREE.Group(); lf.rotation.y = th0; hg.add(lf);
        const ls = new THREE.Shape(); ls.moveTo(0, 0); ls.lineTo(0, sp); ls.absarc(rr, sp, rr, Math.PI, Math.PI / 2, true); ls.lineTo(rr, 0); ls.closePath(); lf.add(new THREE.Mesh(new THREE.ShapeGeometry(ls, 12), leafM));
        for (const zz of [-0.02, 0.02]) { for (const yy of [0.32, dh * 0.5]) { box(rr - 0.06, 0.06, 0.02, M('#3a3330'), rr / 2, yy, zz, lf, false); for (const sx2 of [0.16, rr - 0.2]) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), M('#5a5450')); st.position.set(sx2, yy, zz * 1.8); lf.add(st); } }
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 14), M('#c9a14a')); ring.position.set(rr - 0.1, dh * 0.42, zz * 2.2); lf.add(ring); }
        hg.userData.sx = sx; return hg; });
      const leaf = { set visible(v) { for (const l of leaves) l.userData.shut = v; } }; leaves.forEach((l) => { l.userData.shut = true; l.userData.ang = 0; });
      box(0.34, 0.08, aw + 0.3, M('#c9a879'), x + 0.1, base + 0.04, ac, g);   // 門檻石
      const cg = new THREE.Group(); cg.position.set(x - 0.12, base + dh + 0.2, ac); cg.rotation.y = -Math.PI / 2; g.add(cg); tiledRoof(cg, aw + 0.3, 0.36, 0.22, '#b54d3c', M('#d8c39a'), 0);   // 門上的筒瓦小雨簷（面向走過來的人）
      const ln = lantern(g, x - 0.1, base + dh + 0.05, a1 + 0.16, 0.8, true);
      if (mood.dusk > 0.3) addGlow(ln, 0, 0.1, 0, 1.4, 0.6);
      if (lob) { const rg = new THREE.Group(); rg.position.set(x + 0.5, base + wallH, (Z_FRONT + Z_BACK) / 2); g.add(rg); tiledRoof(rg, 1.7, Z_FRONT - Z_BACK + 0.7, 0.7, '#b54d3c', M('#d8c39a'), 0); }
      { const cx = x + 0.5, cz = (zF + zB) / 2; for (const ch of g.children) { ch.position.x -= cx; ch.position.z -= cz; } g.position.set(cx, 0, cz); g.rotation.y = DOOR_TURN; }   // 以城門中心轉：門洞朝走過來的方向、微微朝鏡頭
      g.updateMatrixWorld(true); solidObj('門樓', g);
      P.door = { g, leaf, leaves, glowIn, base, dh };
    }
    if (L.lever) {   // 開關：石座＋黃銅拉桿，踩下去拉桿倒向另一邊、座上的小燈亮起來
      const g = new THREE.Group(); g.position.set(L.lever.x + 0.5, -L.lever.y - 1, 0); root.add(g);
      box(0.7, 0.28, 0.6, M('#b8996e'), 0, 0.14, 0, g); box(0.74, 0.05, 0.64, M('#d8c09a'), 0, 0.29, 0, g);
      const arm = new THREE.Group(); arm.position.y = 0.3; g.add(arm); box(0.06, 0.6, 0.06, M('#c9a14a'), 0, 0.3, 0, arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M('#e8453c')); knob.position.y = 0.62; arm.add(knob);
      const bulbOff = M('#c9b08a'), bulbOn = new THREE.MeshBasicMaterial({ color: '#ffd27a' }); const bulb = box(0.24, 0.12, 0.2, bulbOff, 0, 0.36, 0.22, g, false);
      const halo = addGlow(g, 0, 0.4, 0.25, 1.6, 0.7); halo.visible = false;
      g.updateMatrixWorld(true); solidObj('開關', g);
      P.lever = { g, arm, bulb, bulbOn, bulbOff, halo };
    }
    P.checks = [];
    if (L.def.allRespawn) for (const ck of L.checks) { const lt = new THREE.Group(); lt.position.set(ck.x + 0.5, -ck.y - 1, -0.6); root.add(lt);   // 存檔點：鐵製路燈；拿燈的人走過去才亮（12/25：一關可以有好幾盞）
      box(0.24, 0.16, 0.24, M('#3e3328'), 0, 0.08, 0, lt); box(0.07, 1.8, 0.07, M('#3e3328'), 0, 0.98, 0, lt); const onM = new THREE.MeshBasicMaterial({ color: '#ffd27a' }), offM = M('#7d7466'); const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 6), offM); gl.position.y = 2.05; lt.add(gl); const cp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 6), M('#3e3328')); cp.position.y = 2.32; lt.add(cp);
      const halo = addGlow(lt, 0, 2.05, 0.05, 2.2, 0.65); halo.visible = false; lt.updateMatrixWorld(true); solidObj('存檔路燈', lt); P.checks.push({ ck, gl, onM, offM, halo }); }
    // 壓板：彩色石板（顏色跟門上的圓牌一樣），沒人踩時凸起來，踩下去沉下去、亮起來
    const PCOL = { x: '#e8453c', y: '#3a7fb8', z: '#3aa76d', w: '#9a5ec0', v: '#c98a3a' };
    P.plates = [...L.plates.map((z) => ({ z, k: z.k })), ...L.ladderPlate.map((z) => ({ z, k: 'v' }))].map(({ z, k }) => {
      const g = new THREE.Group(); g.position.set(z.x + 0.5, -z.y - 1, -0.05); root.add(g);
      box(0.96, 0.05, 0.86, M('#5a4a3c'), 0, 0.025, 0, g, false);
      const mat = new THREE.MeshLambertMaterial({ color: PCOL[k], emissive: new THREE.Color(PCOL[k]), emissiveIntensity: 0.15 });
      const slab = box(0.84, 1, 0.76, mat, 0, 0.5, 0, g, false); slab.scale.y = 0.2; slab.position.y = 0.05 + 0.1;
      const halo = addGlow(g, 0, 0.25, 0.3, 1.5, 0.55); halo.material = halo.material.clone(); halo.material.color = new THREE.Color(PCOL[k]); halo.visible = false;
      return { z, k, slab, mat, halo };
    });
    // 壓板門：石柱＋木門（鐵條、跟壓板同色的圓牌），打開時沉進地裡
    P.pgates = [];
    { const groups = {}; for (const q of L.pgates) (groups[q.c + ':' + q.k] ||= { c: q.c, k: q.k, rs: [] }).rs.push(q.r);
      for (const gr of Object.values(groups)) {
        const r0 = Math.min(...gr.rs), r1 = Math.max(...gr.rs), hh = r1 - r0 + 1, base = -r1 - 1, c = gr.c, dep = Z_FRONT - Z_BACK;
        // 12/31 Steven：「門面向位置不對門的寬度也不夠」→ 壓板門改成橫跨整條街：前後兩根石柱，木門板跟大家走的方向垂直、寬度是整條街；圓牌掛在前面那根石柱上，從鏡頭看得到
        const posts = new THREE.Group(); root.add(posts); const sm = new THREE.MeshLambertMaterial({ map: stoneTex, color: '#e8d8bc' }), ph = hh + 0.22, zA = Z_FRONT - 0.12, zZ = Z_BACK + 0.12;
        for (const zz of [zA, zZ]) { box(0.32, ph, 0.24, sm, c + 0.5, base + ph / 2, zz, posts); box(0.4, 0.1, 0.32, M('#d8c39a'), c + 0.5, base + ph + 0.05, zz, posts); }
        const g = new THREE.Group(); root.add(g);
        const wt = woodTex.clone(); wt.repeat.set(1.4, hh / 2); wt.needsUpdate = true; const wdm = new THREE.MeshLambertMaterial({ map: wt, color: '#9a6a3e' });
        const z0 = zZ + 0.12, z1 = zA - 0.12, zl = z1 - z0, zm = (z0 + z1) / 2;
        for (const [za, zb] of [[z0, zm - 0.01], [zm + 0.01, z1]]) box(0.14, hh - 0.04, zb - za, wdm, c + 0.5, base + (hh - 0.04) / 2, (za + zb) / 2, g);   // 兩扇門板，中間一條縫
        for (const sx of [-0.08, 0.08]) for (let yy = 0.3; yy < hh - 0.1; yy += 0.9) box(0.02, 0.07, zl - 0.1, M('#3a3330'), c + 0.5 + sx, base + yy, zm, g, false);   // 鐵條（兩面都有）
        const need = (L.gateNeed && L.gateNeed[gr.k]) || gr.k.toLowerCase(), cols = [...need].map((k) => PCOL[k] || '#c98a3a'), my = Math.min(base + hh - 0.35, hh >= 4 ? base + 1.5 : base + hh / 2);
        const disc = (cx, yy, zz, rot, col) => { const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), M('#fff8ea')); const dot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 20), new THREE.MeshBasicMaterial({ color: col }));
          for (const m of [rim, dot]) { if (rot === 'z') m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2; g.add(m); } rim.position.set(cx, yy, zz); dot.position.set(cx + (rot === 'x' ? -0.006 : 0), yy, zz + (rot === 'z' ? 0.006 : 0)); };
        cols.forEach((col, i) => { const yy = my + (i - (cols.length - 1) / 2) * 0.45;
          disc(c + 0.5, yy, zA + 0.14, 'z', col);   // 前面石柱上：鏡頭看得到
          for (const sx of [-1, 1]) disc(c + 0.5 + sx * 0.09, yy, zm, 'x', col); });   // 門板兩面：走過來的人看得到
        posts.updateMatrixWorld(true); P.pgates.push({ k: gr.k, g, hh, y: 0 });
      } }
    // 同心印：一朵蓮花（花瓣、蓮葉、花心），慢慢轉；拿到就不見
    if (L.lotus) { const g = new THREE.Group(); g.position.set(L.lotus.x + 0.5, -L.lotus.y - 0.75, 0); root.add(g);
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 18), M('#4f9a5a')); g.add(leaf);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, pe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), M(i % 2 ? '#f2a2bf' : '#f7b8cf')); pe.scale.set(0.8, 1.7, 0.55); pe.position.set(Math.cos(a) * 0.14, 0.17, Math.sin(a) * 0.14); pe.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); g.add(pe); }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd36a' })); core.position.y = 0.2; g.add(core);
      const halo = addGlow(g, 0, 0.2, 0.2, 1.4, 0.6); halo.material = halo.material.clone(); halo.material.color = new THREE.Color('#ffc6dc');
      P.lotus = { g }; }
    // 水溝：一般關卡的水溝裡也有水（溝壁、水面、前面看得到的水體）
    if (!L.boat) { const runs = []; for (let c = 0; c < L.W; c++) if (!at(c, 12)) { const r = runs[runs.length - 1]; if (r && r[1] === c - 1) r[1] = c; else runs.push([c, c]); }
      for (const [a, b] of runs) { const w = b - a + 1, dep = Z_FRONT - Z_BACK, mx = a + w / 2;
        box(w, 0.7, 0.06, new THREE.MeshLambertMaterial({ map: stoneTex, color: '#a8957a' }), mx, -12.35, Z_BACK + 0.03, root, false);   // 後面的溝壁（石牆，比路面暗一點）
        const wt = rippleTex.clone(); wt.repeat.set(w / 3, dep / 3); wt.needsUpdate = true; waterTexs.push(wt);
        const wm = new THREE.MeshPhongMaterial({ map: wt, color: waterNear(), specular: '#fff4d8', shininess: 28, emissive: new THREE.Color(waterNear()), emissiveIntensity: 0.25 });
        box(w, 1.38, dep - 0.03, wm, mx, -12.62 - 0.69, (Z_FRONT - 0.03 + Z_BACK) / 2, root, false);   // 12/31：水只到溝底（下面是石牆），前面退一點，不跟石牆疊在同一面
      } }

    if (L.ladder.length) {   // 繩梯：還沒放下時收在牆頂的木箱裡、地上淡淡虛線框；放下來變成木箱台階（跟 2D 一樣）
      const g = new THREE.Group(); root.add(g); P.ladder = { g, crates: [], ghosts: [] };
      const xs = L.ladder.map((q) => q.c), cx = Math.max(...xs), cw = cx + 1; let topR = 1; while (topR < L.H && !at(cw, topR)) topR++;
      const roll = new THREE.Group(); g.add(roll); box(0.6, 0.36, 0.5, M('#8a5a3a'), cw + 0.45, -topR + 0.18, -0.9, roll); box(0.5, 0.14, 0.14, M('#c9a879'), cw + 0.45, -topR + 0.43, -0.9, roll); blob(roll, cw + 0.45, -topR + 0.012, -0.9, 0.9, 0.35); P.ladder.roll = roll; roll.updateMatrixWorld(true); solidObj('木箱梯', roll);
      const ct = woodTex.clone(); ct.repeat.set(1, 1); ct.needsUpdate = true; const cm = new THREE.MeshLambertMaterial({ map: ct, color: '#e0a868' }), gm = new THREE.LineBasicMaterial({ color: '#a87445', transparent: true, opacity: 0.75 });
      const dz = Z_FRONT - Z_BACK;
      for (const q of L.ladder) { const c = box(0.98, 0.98, dz, cm, q.c + 0.5, -q.r - 0.5, (Z_FRONT + Z_BACK) / 2, g); c.visible = false; for (const yy of [-0.17, 0.17]) { const b2 = box(0.98, 0.04, 0.02, M('#8a5a2a'), 0, yy, dz / 2 + 0.01, c, false); b2.castShadow = false; } P.ladder.crates.push(c);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.9, 0.05)), gm); e.position.set(q.c + 0.5, -q.r - 0.5, Z_FRONT + 0.02); g.add(e); P.ladder.ghosts.push(e); }
    }
    P.boulders = L.boulders.map((b, i) => {   // 大石頭：不規則的圓石＋頂上一片青苔，推的時候會滾
      if (b.box) {   // 12/31 木箱：木板箱、四邊框、正面一條斜撐；推的時候不滾
        const gg = new THREE.Group(); root.add(gg); const wt = woodTex.clone(); wt.repeat.set(1, 1); wt.needsUpdate = true;
        box(0.94, 0.94, 0.94, new THREE.MeshLambertMaterial({ map: wt, color: '#d4a06a' }), 0, 0, 0, gg); const fm = M('#7a4a26');
        for (const sz of [0.475, -0.475]) { for (const sy of [-0.43, 0.43]) box(0.98, 0.12, 0.04, fm, 0, sy, sz, gg, false); for (const sx of [-0.43, 0.43]) box(0.12, 0.98, 0.04, fm, sx, 0, sz, gg, false); }
        const dg = box(1.08, 0.1, 0.04, fm, 0, 0, 0.48, gg, false); dg.rotation.z = 0.78;
        for (const sx of [-0.475, 0.475]) for (const sy of [-0.43, 0.43]) box(0.04, 0.12, 0.98, fm, sx, sy, 0, gg, false);
        blob(gg, 0, -0.5 + 0.012, 0, 1.25, 0.4); const xr = L.panR.length ? Math.max(...L.panR.map((z) => z.x)) + 1 : b.x + 6; solid('木箱', b.x - 0.1, xr + 0.1, -b.y - b.h, -b.y, -0.5, 0.5); return { gg, rock: null };
      }
      const gg = new THREE.Group(); root.add(gg); const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, R4 = S.rng(91 + i);
      const ph = [R4() * 6, R4() * 6, R4() * 6]; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), q = Math.pow(x ** 4 + y ** 4 + z ** 4, -0.25), n = q * (0.93 + 0.035 * Math.sin(x * 3 + ph[0]) * Math.sin(y * 2.6 + ph[1]) + 0.025 * Math.sin(z * 5 + ph[2])); p.setXYZ(k, x * n, y * n, z * n); } geo.computeVertexNormals();   // 12/31：方一點的圓石（頂面平，掉進水溝當橋時人站在上面不會浮在半空），凹凸只往裡縮，不會凸出它占的格子
      const rock = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: rockTex, color: '#d8d0c4' })); rock.scale.set(b.w * 0.5, b.h * 0.5, 0.74); rock.position.z = -0.1; /* 前緣在台階前緣後面，不會穿出石牆 */ rock.castShadow = true; rock.receiveShadow = true; gg.add(rock);
      const moss = new THREE.Mesh(leafBlob(0.5, 33 + i), M('#7fae5e')); moss.scale.set(b.w * 0.55, 0.22, 0.9); moss.position.y = b.h * 0.42; rock.add(moss); moss.scale.divide(rock.scale);
      blob(gg, 0, -b.h / 2 + 0.012, 0, b.w * 1.3, 0.45); solid('巨石', b.x - 0.2, b.x + b.w + 8, -b.y - b.h, -b.y + 0.1, -0.98, 0.98); return { gg, rock };   // 巨石會往右滾：整條路線都算
    });
    // 12/31 暗夜木板橋：每塊木板一個材質，燈照得到才看得清楚
    P.planks = L.planks.map((k) => { const g = new THREE.Group(); g.position.set(k.c + 0.5, -k.r, 0); root.add(g); const mat = new THREE.MeshLambertMaterial({ map: woodTex, color: '#c99a62', transparent: true, opacity: 1 });
      box(1.0, 0.16, 1.6, mat, 0, -0.08, -0.25, g, false); const rm = new THREE.MeshLambertMaterial({ color: '#6a4426', transparent: true, opacity: 1 }); for (const z of [0.5, -1.0]) box(1.02, 0.05, 0.06, rm, 0, -0.19, z, g, false);
      return { k, key: k.c * 1000 + k.r, g, mats: [mat, rm], a: 1 }; });
    // 12/31 吊台：木板台、四條繩子拉到上面的橫梁和滑輪
    P.lifts = L.lifts.map((f) => { const g = new THREE.Group(); root.add(g); const wt = woodTex.clone(); wt.repeat.set(f.w / 1.2, 1); wt.needsUpdate = true;
      box(f.w - 0.04, 0.4, 1.5, new THREE.MeshLambertMaterial({ map: wt, color: '#d9a86c' }), f.w / 2, -0.2, -0.05, g); const fm = M('#6e4424'); box(f.w + 0.04, 0.08, 0.08, fm, f.w / 2, -0.36, 0.72, g, false); box(f.w + 0.04, 0.08, 0.08, fm, f.w / 2, -0.04, 0.72, g, false);
      const topY = -f.y1 + 1.6, zr = -0.75, beam = new THREE.Group(); root.add(beam); box(f.w + 0.6, 0.22, 0.22, M('#7a4a24'), f.x + f.w / 2, topY, zr, beam); for (const sx of [0.25, f.w - 0.25]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14), M('#8a8f98')); wh.rotation.x = Math.PI / 2; wh.position.set(f.x + sx, topY - 0.28, zr + 0.16); beam.add(wh); }
      for (const sx of [-0.3, f.w + 0.3]) box(0.12, 12 + topY, 0.12, M('#8a5a32'), f.x + sx, (topY - 12) / 2, zr, beam);
      solid('吊台', f.x - 0.4, f.x + f.w + 0.4, -12, topY + 0.2, zr - 0.2, 0.75);
      const ropeM = M('#d8c39a'), ropes = [0.25, f.w - 0.25].map((sx) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5), ropeM); m.userData.sx = sx; root.add(m); return m; });
      return { f, g, ropes, topY, zr }; });
    // 12/31 火盆：銅盆、三隻腳、火焰
    P.fires = L.fires.map((F) => { const g = new THREE.Group(); g.position.set(F.x + 0.5, -F.y - 1, -0.55); root.add(g); const bz = new THREE.MeshPhongMaterial({ color: '#b8742e', specular: '#ffd090', shininess: 30 });
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.3, 14, 1, true), bz); bowl.position.y = 0.85; g.add(bowl); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 18), bz); rim.rotation.x = Math.PI / 2; rim.position.y = 1.0; g.add(rim);
      for (let k = 0; k < 3; k++) { const a = k * 2.1, l = box(0.05, 0.8, 0.05, bz, Math.cos(a) * 0.22, 0.4, Math.sin(a) * 0.22, g, false); l.rotation.z = Math.cos(a) * 0.25; l.rotation.x = -Math.sin(a) * 0.25; }
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 10), new THREE.MeshBasicMaterial({ color: '#ffb23a' })); fl.position.y = 1.25; g.add(fl); const fl2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 8), new THREE.MeshBasicMaterial({ color: '#fff0a0' })); fl2.position.y = 1.18; g.add(fl2);
      addGlow(g, 0, 1.2, 0.1, 2.6, 0.7); const pl = new THREE.PointLight('#ffb05a', low ? 0 : 2.2, 6, 2); pl.position.y = 1.3; g.add(pl);
      g.updateMatrixWorld(true); solidObj('火盆', g); return { g, fl, fl2 }; });
    if (L.boat) {   // 同心船：船身木板、甲板、船緣、船頭桅杆和紅旗（到岸前擋著）、船尾欄杆（開船才升起）、船名牌
      const B = L.boat, g = new THREE.Group(); root.add(g);
      const hullS = new THREE.Shape(); hullS.moveTo(0.35, -0.72); hullS.lineTo(B.w - 0.35, -0.72); hullS.quadraticCurveTo(B.w + 0.15, -0.6, B.w + 0.28, 0); hullS.lineTo(-0.28, 0); hullS.quadraticCurveTo(-0.15, -0.6, 0.35, -0.72);
      const hg = new THREE.ExtrudeGeometry(hullS, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }); hg.translate(0, 0, -0.75);
      const hm = new THREE.Mesh(hg, M('#8a5a3a')); hm.castShadow = true; hm.receiveShadow = true; g.add(hm);
      for (const yy of [-0.2, -0.42]) box(B.w + 0.35, 0.03, 0.02, M('#5e3a22'), B.w / 2, yy, 0.81, g, false);   // 船身木板縫
      box(B.w + 0.56, 0.07, 0.08, M('#c4945e'), B.w / 2, 0.02, 0.78, g); box(B.w + 0.56, 0.07, 0.08, M('#c4945e'), B.w / 2, 0.02, -0.78, g);   // 船緣
      const dt = woodTex.clone(); dt.repeat.set(B.w / 1.2, 1); dt.needsUpdate = true; box(B.w + 0.5, 0.05, 1.5, new THREE.MeshLambertMaterial({ map: dt, color: '#e2b67e' }), B.w / 2, 0.0, 0, g);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.24), new THREE.MeshBasicMaterial({ map: nameTex('同心船'), transparent: true })); plate.position.set(B.w / 2, -0.3, 0.83); g.add(plate);
      const mast = new THREE.Group(); g.add(mast); box(0.08, 1.75, 0.08, M('#7a4a24'), B.w - 0.1, 0.87, 0, mast);   /* 造船師會勘：甲板上會站人，桅杆不能立在中間（人偶會穿過去），改成船頭的旗桿（jackstaff），高約 3.7 公尺 */ const fgeo = new THREE.PlaneGeometry(0.7, 0.44, 6, 1); { const fp = fgeo.attributes.position; for (let i = 0; i < fp.count; i++) { const u = (fp.getX(i) + 0.35) / 0.7; fp.setY(i, fp.getY(i) * (1 - (1 - u) * 0.45)); } }   // 船旗：靠桅桿那頭寬、往外越窄（桅桿在右邊，旗子往左飄）
      const flag = new THREE.Mesh(fgeo, new THREE.MeshLambertMaterial({ map: flagTex(), side: THREE.DoubleSide })); flag.position.set(B.w - 0.1 - 0.37, 1.5, 0.01);   // 不翻面：從前面看「心」字是正的
        mast.add(flag);
      const stern = new THREE.Group(); g.add(stern); box(0.1, 0.9, 0.1, M('#7a4a24'), 0.05, 0.45, 0, stern); box(0.5, 0.06, 0.06, M('#7a4a24'), 0.2, 0.75, 0, stern);
      P.hz = L.hazards.map((z, i) => {   // 12/31 浮木、低橋
        const g = new THREE.Group(); root.add(g);
        if (z.k === 'log') { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 1.9, 12), new THREE.MeshLambertMaterial({ map: woodTex, color: '#8a6040' })); lg.rotation.x = Math.PI / 2; g.add(lg); for (const sz of [-0.95, 0.95]) { const end = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), M('#d8b07a')); end.position.z = sz; end.rotation.y = sz > 0 ? 0 : Math.PI; g.add(end); }
          g.position.set(z.x + 0.32, WATER_Y + 0.12, 0); }
        else {   // 低橋：橫過運河的木頭便橋（從前面看是一條橋面、兩邊欄杆，船從底下鑽過去）
          const yb = -B.y + 1.25, x0 = z.x + 0.6, z0 = -3.6, z1 = 2.6, zl = z1 - z0, zc = (z0 + z1) / 2, wt = woodTex.clone(); wt.repeat.set(1, zl / 1.2); wt.needsUpdate = true;
          box(1.3, 0.2, zl, new THREE.MeshLambertMaterial({ map: wt, color: '#c08a52' }), x0, yb + 0.1, zc, g); const rm = M('#7a4a26');
          for (const sx of [-0.6, 0.6]) { box(0.07, 0.07, zl, rm, x0 + sx, yb + 0.62, zc, g, false); for (let zz = z0 + 0.3; zz <= z1 - 0.2; zz += 0.9) box(0.07, 0.42, 0.07, rm, x0 + sx, yb + 0.41, zz, g, false); }
          for (const zz of [z0 + 0.4, z1 - 0.4]) for (const sx of [-0.45, 0.45]) box(0.16, yb - WATER_Y + 0.3, 0.16, M('#5e3a22'), x0 + sx, (yb + WATER_Y) / 2 - 0.15, zz, g);   // 木樁（在船走的那條水道外面）
        }
        return { z, g, k: z.k, t0: null }; });
      P.boat = { g, mast, flag, stern }; solid('同心船', B.x0 - 0.4, B.x1 + B.w + 0.4, WATER_Y - 0.8, -B.y + 3.2, -0.85, 0.85);
      // 水：運河水面（會起伏、有反光）＋前面看得到的水體；有船的關卡後面接到港口和海
      const c0 = canal.c0, c1 = canal.c1 + 1, ww = c1 - c0;
      const ZN = Z_FRONT + 8, wl0 = Z_FRONT + 0.6 - (Z_BACK - 16.3), wl = ZN - (Z_BACK - 16.3), sg = new THREE.PlaneGeometry(ww, wl, Math.ceil(ww * 3), 20); sg.rotateX(-Math.PI / 2); sg.translate((c0 + c1) / 2, WATER_Y, ZN - wl / 2);   // 水面一路鋪到鏡頭前面，畫面下緣不再接一塊平的色帶   // 運河水面只鋪到碼頭盡頭，後面接海面（兩片疊在一起會互相閃爍）
      { const pa = sg.attributes.position, col = new Float32Array(pa.count * 3), near = new THREE.Color(waterNear()), far = new THREE.Color(waterFar()), tmp = new THREE.Color();   // 近的地方深藍綠、越遠越映出天空
        const sxc = Math.max(c0 + 3, Math.min(-20 + mood.sun[0] * (L.W + 40), c1 - 3)), warm = new THREE.Color(mood.dusk > 0.5 ? '#f0a864' : '#fff1c8');   // 太陽那一側的水面映出暖色夕照
        for (let i = 0; i < pa.count; i++) { const f = Math.min(1, Math.max(0, (Z_FRONT + 0.6 - pa.getZ(i)) / wl0)); tmp.copy(near).lerp(far, Math.pow(f, 0.7)); const sunK = Math.exp(-(((pa.getX(i) - sxc) / 7) ** 2)) * (0.2 + 0.45 * mood.dusk) * (0.35 + 0.65 * f); tmp.lerp(warm, sunK); col.set([tmp.r, tmp.g, tmp.b], i * 3); } sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      const wt = rippleTex.clone(); wt.repeat.set(ww / 6, wl / 6); wt.needsUpdate = true; waterTexs.push(wt);
      const surf = new THREE.Mesh(sg, new THREE.MeshPhongMaterial({ map: wt, vertexColors: true, specular: mood.dusk > 0.5 ? '#ffcf96' : '#fff4d8', shininess: 28, emissive: new THREE.Color(waterNear()), emissiveIntensity: 0.22 + mood.dusk * 0.2 })); surf.receiveShadow = false; root.add(surf);   // 水面不接影子（夕陽很低，船的影子會拉成好長的深色斜條）
      const gl2 = rippleTex.clone(); gl2.repeat.set(1, wl / 4); gl2.needsUpdate = true; waterTexs.push(gl2);   // 夕陽在水上的碎金：一條亮紋帶，跟著波紋漂
      const glit = new THREE.Mesh(new THREE.PlaneGeometry(4.5, wl), new THREE.MeshBasicMaterial({ map: gl2, alphaMap: glowStrip, color: mood.dusk > 0.5 ? '#d8884a' : '#d8cfa8', transparent: true, opacity: 0.22 + mood.dusk * 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
      glit.rotation.x = -Math.PI / 2; glit.position.set(Math.max(c0 + 3, Math.min(-20 + mood.sun[0] * (L.W + 40), c1 - 3)), WATER_Y + 0.05, ZN - wl / 2); root.add(glit);
      // 原本前面一片直立的水體在畫面下緣接出一條硬邊；水面已經鋪到鏡頭前面，看不到水體的切面，拿掉
      { // 12/25 檢討會：水面底下、運河兩側是空的，鏡頭到兩岸時從畫面下角看得到場景外 → 水面底下加一塊深色水體，兩側是石砌岸壁
        const dep = ZN - (Z_BACK - 16.3), deep = new THREE.Color(waterNear()).multiplyScalar(0.55), st = stoneTex.clone(); st.repeat.set(dep / 4, 1.6); st.needsUpdate = true;
        const bank = new THREE.MeshLambertMaterial({ map: st, color: '#cdbb9c', side: THREE.DoubleSide }), wm2 = new THREE.MeshBasicMaterial({ color: deep });
        const body = new THREE.Mesh(new THREE.BoxGeometry(ww, 7, dep), [bank, bank, wm2, wm2, wm2, wm2]); body.position.set((c0 + c1) / 2, WATER_Y - 0.04 - 3.5, ZN - dep / 2); root.add(body); }
      P.water = { surf, base: Float32Array.from(sg.attributes.position.array) };
    }
    if (L.gate.length) {   // 柵門：一整排石柱，最下面是兩扇木門；天秤平了整排沉下去
      const c = L.gate[0].c, r0 = Math.min(...L.gate.map((q) => q.r)), r1 = Math.max(...L.gate.map((q) => q.r)), hh = r1 - r0 + 1, g = new THREE.Group(); root.add(g);
      const tt = stoneTex.clone(); tt.repeat.set(0.25, hh / 8); tt.needsUpdate = true;
      box(0.82, hh, Z_FRONT - Z_BACK, new THREE.MeshLambertMaterial({ map: tt, color: '#f0e2c6' }), c + 0.5, -r1 - 1 + hh / 2, (Z_FRONT + Z_BACK) / 2, g);
      const dz = Z_FRONT + 0.02, wt = woodTex.clone(); wt.repeat.set(1.2, 0.8); wt.needsUpdate = true; box(0.6, 1.9, 0.06, new THREE.MeshLambertMaterial({ map: wt, color: '#9a6a40' }), c + 0.5, -r1 - 1 + 0.95, dz, g);
      for (const yy of [0.5, 1.45]) box(0.62, 0.07, 0.03, M('#3a3330'), c + 0.5, -r1 - 1 + yy, dz + 0.04, g, false); box(0.02, 1.8, 0.03, M('#4a3020'), c + 0.5, -r1 - 1 + 0.92, dz + 0.035, g, false);
      box(0.92, 0.16, Z_FRONT - Z_BACK + 0.1, M('#e3cfa6'), c + 0.5, -r0 + 0.08, (Z_FRONT + Z_BACK) / 2, g);
      g.updateMatrixWorld(true); solidObj('柵門', g); P.gate = { g, y: 0 };
    }
    if (L.panL.length && L.panR.length) {   // 天秤：兩個銅秤盤、中間木柱、會依兩邊人數傾斜的橫桿、垂到秤盤的繩
      const pm = new THREE.MeshPhongMaterial({ color: '#e8b04a', specular: '#fff0c0', shininess: 40 });
      const rimM = new THREE.MeshPhongMaterial({ color: '#b9852e', specular: '#ffe6a0', shininess: 30 }), dd = Z_FRONT - Z_BACK - 0.2, zc = (Z_FRONT + Z_BACK) / 2, ringM = new THREE.MeshBasicMaterial({ color: '#b9852e' }), pg = new THREE.Group(); root.add(pg);
      for (const zone of [L.panL, L.panR]) { const x0 = zone[0].x, wz = zone.length, yy = -zone[0].y - 1, cxp = x0 + wz / 2;   // 一整塊銅秤盤：盤面＋四邊翻起的盤緣＋中間刻兩圈
        box(wz - 0.04, 0.06, dd, pm, cxp, yy + 0.005, zc, pg, false);
        for (const sz of [-1, 1]) box(wz, 0.1, 0.06, rimM, cxp, yy + 0.04, zc + sz * (dd / 2 - 0.03), pg, false);
        for (const sx of [-1, 1]) box(0.06, 0.1, dd, rimM, cxp + sx * (wz / 2 - 0.03), yy + 0.04, zc, pg, false);
        for (const k of [0.32, 0.62]) { const ring = new THREE.Mesh(new THREE.RingGeometry(k * Math.min(wz, dd) / 2 - 0.02, k * Math.min(wz, dd) / 2, 32), ringM); ring.rotation.x = -Math.PI / 2; ring.scale.x = wz / dd; ring.position.set(cxp, yy + 0.04, zc); pg.add(ring); }
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), rimM); hook.position.set(cxp, yy + 0.16, Z_BACK + 0.5); pg.add(hook);
        const sw = Math.min(wz - 0.3, 1.6); box(sw, 0.05, 0.05, rimM, cxp, yy + 0.24, Z_BACK + 0.5, pg, false); for (const sx of [-1, 1]) { const ch = box(0.025, 0.22, 0.025, rimM, cxp + sx * (sw / 2), yy + 0.13, Z_BACK + 0.32, pg, false); ch.rotation.x = 0.7; }   // 結構會勘：繩子吊在一根橫擔上，兩條鏈子拉到秤盤後緣兩角（單點吊在邊上會翻）
      }   // 繩子掛在盤後緣的銅環上
      bake(pg);   // 秤盤十幾塊併成三個網格
      const lx = L.panL[0].x + L.panL.length / 2, rx = L.panR[0].x + L.panR.length / 2, mx = (lx + rx) / 2, my = -7.2, zb = Z_BACK + 0.35;
      const post = box(0.2, -my - 12, 0.2, M('#8a5a2a'), mx, (my - 12) / 2, zb, root); box(0.6, 0.12, 0.5, M('#6a4422'), mx, -11.94, zb, root); solid('天秤柱', mx - 0.3, mx + 0.3, -12, my + 0.1, zb - 0.25, zb + 0.25);
      const beam = new THREE.Group(); beam.position.set(mx, my, zb + 0.15); root.add(beam); box(rx - lx + 0.2, 0.12, 0.12, M('#c98a3a'), 0, 0, 0, beam); const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 16), pm); hub.rotation.x = Math.PI / 2; hub.position.z = 0.08; beam.add(hub);
      const ropeM = M('#d8c39a'), ropes = [lx, rx].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5), ropeM); root.add(m); return m; });
      P.scale = { beam, ropes, lx, rx, mx, my, zb: zb + 0.15 }; void post;
    }
    // 心燈
    const lamp = new THREE.Group(); root.add(lamp); box(0.05, 0.12, 0.05, M('#5a3f28'), 0, 0.55, 0, lamp, false);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 12), new THREE.MeshLambertMaterial({ color: '#e8453c', emissive: '#a02010', emissiveIntensity: 0.35 })); body.position.y = 0.28; body.castShadow = true; lamp.add(body);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); core.position.set(0, 0.28, 0.12); lamp.add(core);
    for (const y of [0.06, 0.5]) box(0.36, 0.05, 0.36, M('#5a3f28'), 0, y, 0, lamp, false);
    addGlow(lamp, 0, 0.28, 0.1, 1.6, 0.55);
    const glow = new THREE.PointLight('#ffc870', low ? 0 : 1.2 + mood.dusk * 1.6, 4.5, 2); glow.position.y = 0.3; lamp.add(glow);
    P.lamp = lamp;
    return P;
  }

  // ── 人偶：群島的豆子人偶（同一條輪廓）＋座位色頭帶＋描邊；表情和動作照 2D 版 ──
  const personGeo = new THREE.LatheGeometry(PERSON_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const limbGeo = new THREE.CapsuleGeometry(0.075, 0.18, 4, 8), legGeo = new THREE.CapsuleGeometry(0.09, 0.08, 4, 8), dotGeo = new THREE.SphereGeometry(1, 10, 8);
  const smileGeo = new THREE.TorusGeometry(0.1, 0.018, 6, 12, Math.PI), bigSmileGeo = new THREE.TorusGeometry(0.13, 0.02, 6, 12, Math.PI), arcGeo = new THREE.TorusGeometry(0.06, 0.016, 5, 10, Math.PI * 0.8), oGeo = new THREE.TorusGeometry(0.055, 0.018, 6, 12), bandGeo = new THREE.TorusGeometry(0.47, 0.055, 6, 28);
  const barGeo = new THREE.BoxGeometry(0.09, 0.022, 0.02), ribbonGeo = new THREE.CapsuleGeometry(0.03, 0.22, 3, 6), sweatGeo = new THREE.SphereGeometry(0.05, 8, 6).scale(0.8, 1.2, 0.5);
  const ink = new THREE.MeshBasicMaterial({ color: '#1f1a1a' }), blush = new THREE.MeshBasicMaterial({ color: '#f4a9b5' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), sweatM = new THREE.MeshBasicMaterial({ color: '#9fd8f2' });
  function makeDoll(col) {
    const root = new THREE.Group(), tilt = new THREE.Group(), g = new THREE.Group(); root.add(tilt); tilt.add(g); const k = 0.8 / 1.42; g.scale.setScalar(k);
    const body = new THREE.MeshToonMaterial({ color: new THREE.Color(S.mix(col, '#ffffff', 0.42)), gradientMap: toonGrad, emissive: new THREE.Color(col), emissiveIntensity: 0.1 + mood.dusk * 0.32 });   // 暗的時段人偶自己帶一點座位色的光：顏色還認得出來
    const m = (geo, mat, x, y, z, p = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); p.add(o); return o; };
    m(personGeo, body, 0, 0, 0).castShadow = true;
    const ol = m(personGeo, new THREE.MeshBasicMaterial({ color: S.shade(col, 0.5), side: THREE.BackSide }), 0, -0.01, 0); ol.scale.set(1.06, 1.03, 1.06);
    const shine = m(dotGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }), -0.22, 1.27, 0.25); shine.scale.set(0.1, 0.05, 0.06);   // 頭頂反光
    const legs = [-1, 1].map((sx) => { const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.2, 0.02); g.add(hip); m(legGeo, new THREE.MeshToonMaterial({ color: S.shade(col, 0.85), gradientMap: toonGrad, emissive: new THREE.Color(col), emissiveIntensity: 0.08 + mood.dusk * 0.25 }), 0, -0.1, 0, hip); return hip; });
    const arms = [-1, 1].map((sx) => { const sh = new THREE.Group(); sh.position.set(sx * 0.33, 0.6, 0); sh.rotation.z = sx * 0.5; g.add(sh); m(limbGeo, body, 0, -0.14, 0, sh); return sh; });
    const face = new THREE.Group(); g.add(face);
    // 臉上成對的東西（眼睛、反光、開心眼、用力眼、腮紅）各併成一個網格：每個人偶少畫好幾次
    const pair = (fn, mat, y, z) => { const o = new THREE.Mesh(mergeGeos(THREE, [-1, 1].flatMap((sx) => fn(sx))), mat); o.position.set(0, y, z); face.add(o); return o; };
    const eyeM = pair((sx) => [dotGeo.clone().scale(0.055, 1, 0.03).translate(sx * 0.15, 0, 0)], ink, 0.99, 0.47); eyeM.scale.y = 0.08;
    const eyes = [eyeM], glints = [pair((sx) => [dotGeo.clone().scale(0.02, 0.02, 0.01).translate(sx * 0.15 - 0.02, 0, 0)], white, 1.03, 0.5)];
    const happyEyes = [pair((sx) => [arcGeo.clone().rotateZ(Math.PI * 0.1).translate(sx * 0.15, 0, 0)], ink, 0.99, 0.48)];
    const strainEyes = [pair((sx) => [1, -1].map((s2) => barGeo.clone().rotateZ(s2 * sx * 0.55).translate(sx * 0.15, s2 * 0.025, 0)), ink, 0.99, 0.48)];
    pair((sx) => [dotGeo.clone().scale(0.065, 0.04, 0.02).translate(sx * 0.3, 0, 0)], blush, 0.87, 0.41);
    const smile = m(smileGeo, ink, 0, 0.9, 0.49, face); smile.rotation.z = Math.PI;
    const bigSmile = m(bigSmileGeo, ink, 0, 0.9, 0.49, face); bigSmile.rotation.z = Math.PI;
    const oMouth = m(oGeo, ink, 0, 0.88, 0.49, face), line = m(barGeo, ink, 0, 0.91, 0.49, face); line.scale.x = 1.8;
    const sweat = m(sweatGeo, sweatM, -0.42, 1.12, 0.3);
    const bandM = new THREE.MeshToonMaterial({ color: col, gradientMap: toonGrad, emissive: new THREE.Color(col), emissiveIntensity: 0.15 + mood.dusk * 0.4 });
    const band = m(bandGeo, bandM, 0, 1.14, 0); band.rotation.x = Math.PI / 2; band.scale.set(1, 1, 0.9);
    const ribbons = [0, 1].map((o) => { const rb = new THREE.Group(); rb.position.set(-0.4, 1.12, -0.2); g.add(rb); m(ribbonGeo, bandM, -0.12, -0.04 - o * 0.05, 0, rb).rotation.z = 1.2 + o * 0.25; return rb; });   // 頭帶後面兩條飄帶
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; root.add(ring); blob(root, 0, 0.012, 0.02, 0.7, 0.3);   // 腳下柔和的接觸陰影
    const dust = [0, 1].map(() => { const d2 = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: '#efe2c8', transparent: true, opacity: 0 })); d2.scale.setScalar(0.07); root.add(d2); return d2; });
    root.userData = { g, tilt, legs, arms, ring, eyes, glints, happyEyes, strainEyes, smile, bigSmile, oMouth, line, sweat, ribbons, dust, st: { air: false, vy: 0, landAt: -9, lampAt: -9, hadLamp: false, carry: 0, lastT: 0 } };
    return root;
  }
  function poseDoll(d, p, t) {   // 動作和表情：跟 2D 版同一套規則
    const u = d.userData, s2 = u.st, dt2 = Math.min(0.1, Math.max(0, t - s2.lastT)); s2.lastT = t;
    if (s2.air && p.ground && s2.vy > 5) s2.landAt = t; s2.air = !p.ground; s2.vy = p.vy || 0;
    if (p.lamp && !s2.hadLamp) s2.lampAt = t; s2.hadLamp = p.lamp;
    const onMe = G.players.some((q) => q !== p && q.ground && q.ground.ref === p); s2.carry = onMe ? s2.carry + dt2 : 0;
    const land = Math.max(0, 1 - (t - s2.landAt) / 0.18), air = !p.ground, onHead = p.ground && p.ground.kind === 'player', moving = Math.abs(p.dx || 0) > 0.001 && p.ground;
    const push = p.pushing && p.pushing.kind === 'boulder', cheer = G.phase === 'clear', falling = air && (p.vy || 0) > 7, happy = cheer || (p.lamp && t - s2.lampAt < 0.8), strain = push || (onMe && s2.carry > 1.5);
    let sy = 1; if (land > 0) sy -= 0.14 * land; if (air && (p.vy || 0) < -2) sy += 0.06; if (onMe) sy -= 0.05; const sxk = 1 / Math.sqrt(sy);
    u.g.scale.set(0.8 / 1.42 * sxk, 0.8 / 1.42 * sy, 0.8 / 1.42 * sxk);
    u.tilt.rotation.z = -(push ? (p.pushDir || 0) * 0.14 : moving ? (p.face || 1) * 0.06 : onHead ? Math.sin(t * 5 + p.id) * 0.05 : 0);
    const sw = moving ? Math.sin(t * 14) : 0, tuck = air ? 0.4 : 0;
    u.legs[0].rotation.x = sw * 0.7 - tuck; u.legs[1].rotation.x = -sw * 0.7 - tuck;
    u.arms.forEach((a, i) => { const s = i ? 1 : -1; let rz = s * 0.5 + (moving ? 0 : 0);
      if (p.lamp) rz = s * 2.6; else if (onMe) rz = s * 2.3; else if (onHead) rz = s * (1.55 + Math.sin(t * 5 + p.id) * 0.2); else if (falling) rz = s * (2.4 + Math.sin(t * 20) * 0.3); else if (push) rz = (s === (p.pushDir || 1) ? s * 1.5 : -s * 0.3); else if (cheer) rz = s * (2.2 + Math.sin(t * 10 + s) * 0.4);
      a.rotation.z = rz; a.rotation.x = moving && !p.lamp && !onMe ? -s * sw * 0.6 : 0; });
    u.g.position.y = moving ? Math.abs(Math.cos(t * 14)) * 0.03 / (0.8 / 1.42) : 0;
    const blink = (t + p.x) % 4 < 0.12, normal = !strain && !happy;
    u.eyes.forEach((e) => { e.visible = normal; e.scale.y = blink ? 0.012 : 0.08; }); u.glints.forEach((e) => (e.visible = normal && !blink));
    u.happyEyes.forEach((e) => (e.visible = happy && !strain)); u.strainEyes.forEach((e) => (e.visible = strain));
    u.oMouth.visible = falling; u.line.visible = !falling && push; u.bigSmile.visible = !falling && !push && happy; u.smile.visible = !falling && !push && !happy;
    u.sweat.visible = strain; u.ribbons.forEach((rb, i) => { const fl = moving || air ? 1 : 0.4; rb.rotation.z = Math.sin(t * 9 + p.id + i) * 0.25 * fl - (fl - 0.4) * 0.5; });
    u.dust.forEach((d2, i) => { d2.material.opacity = land > 0.3 ? land * 0.7 : 0; d2.position.set((i ? 1 : -1) * (0.3 + (1 - land) * 0.25), 0.05, 0.1); });
  }

  // ── 鏡頭：跟 2D 版同一套取景（大家在一起時拉近；散開才拉遠，最遠 9 格高；目標在附近就一起框進來；拿燈的人一定在畫面裡）──
  const NEAR_H = 5.8, FAR_H = 9, PITCH = 0.15;   // 俯角約 9°
  let cam = { x: 10, y: -10, h: NEAR_H, set: false }, locked = null, sunOff = [-12, 20, 16];   // locked：檢查用，把鏡頭釘在某處
  let offscreen = [], BUBS = [];
  function frame(L) {
    const ps = G.players.length ? G.players : [{ x: G.camX, w: 0, y: 8, h: 0.8 }];
    let lo = Infinity, hi = -Infinity, ylo = Infinity, yhi = -Infinity;
    for (const p of ps) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x + (p.w || 0)); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y + (p.h || 0.8)); }
    const lamp = G.lamp; if (lamp && !lamp.gone && lamp.holder == null) { lo = Math.min(lo, lamp.x); hi = Math.max(hi, lamp.x + 1); }
    const goal = L.lever && !L.lever.on && !G.ladderOn ? L.lever.x + 1.5 : !G.doorOpen && L.doorX >= 0 ? L.doorX + 1.5 : null;
    if (goal != null && goal - hi < 5 && goal > lo - 5) { hi = Math.max(hi, goal); lo = Math.min(lo, goal - 1); }
    const GO = view() || {}, K0 = GO.keys;
    if (K0) {   // 12/31 協調者：手機橫拿時右手按鍵會蓋住壓板門、天秤門、推的石頭：附近的機關也一起框進按鍵左邊
      const ahead = (x0, x1) => x1 > lo - 1.5 && x0 < hi + 4.5;
      for (const q of L.pgates) if (!(G.pg && G.pg[q.k]) && ahead(q.c, q.c + 1)) hi = Math.max(hi, q.c + 1.3);
      if (!G.gateOpen && L.gate.length && ahead(L.gate[0].c, L.gate[0].c + 1)) hi = Math.max(hi, L.gate[0].c + 1.3);
      if (L.doorX >= 0 && ahead(L.doorX, L.doorX + 1)) hi = Math.max(hi, L.doorX + 1.6);   // 門開了也算（大家要走進去）
      for (const b of L.boulders) if (b.x + b.w > hi - 0.5 && ahead(b.x, b.x + b.w)) hi = Math.max(hi, b.x + b.w + 0.3); }   /* 只框前面（右邊）的石頭和木箱：身後的不用讓按鍵，框進來只會把鏡頭拉遠 */
    const asp = W / H, avail = K0 ? Math.max(0.45, (K0.l - (GO.safeL || 0)) / W - 0.04) : 1, base = Math.max(NEAR_H, Math.min(FAR_H, Math.max((hi - lo + 4) / asp, yhi - ylo + 3.4))), wantH = K0 ? Math.min(FAR_H, Math.max(base, Math.min(base * 1.2, (hi - lo + 2.4) / (asp * avail * (GO.zoom || 1))))) : base;   // 有按鍵時：要框的東西放得進按鍵左邊那一段，不夠就拉遠一點
    const avg = ps.reduce((a, p) => a + p.x + (p.w || 0) / 2, 0) / ps.length;
    // 手機橫拿自己玩（12/24）：鏡頭稍微拉遠、把人偶抬到按鍵上方（lift），兩側瀏海和動態島那段不算畫面（safeL、safeR）
    const wantH2 = wantH * (GO.zoom || 1);
    let cx = (hi - lo) <= wantH2 * asp - 1 ? (lo + hi) / 2 : avg;
    const holder = lamp && lamp.holder != null ? G.players.find((q) => q.id === lamp.holder) : null;
    if (holder) { const hx = holder.x + holder.w / 2, vw = wantH * asp; cx = Math.max(hx - vw / 2 + 1.2, Math.min(hx + vw / 2 - 1.2, cx)); }
    { const hum = G.players.filter((q) => !String(q.id).startsWith('c'));   // 人跟電腦夥伴離太遠時（電腦拿著燈先走也一樣），先顧真人：真人一定留在畫面裡（也不躲進瀏海、動態島那段）
      if (hum.length) { const vw = wantH2 * asp, mL = (GO.safeL || 0) / W * vw + 1.0, mR = (GO.safeR || 0) / W * vw + 1.0;
        const hl = Math.min(...hum.map((q) => q.x)), hh = Math.max(...hum.map((q) => q.x + (q.w || 0)));
        if (hh - hl < vw - mL - mR) cx = Math.max(hh - vw / 2 + mR, Math.min(hl + vw / 2 - mL, cx)); } }
    { const K = GO.keys; if (K && G.players.length) { const vw = wantH2 * asp, kR = (W - K.l) / W * vw + 0.6, hum = G.players.filter((q) => !String(q.id).startsWith('c')), mL = (GO.safeL || 0) / W * vw + 1.0;   // 手機橫拿：右手按鍵蓋住畫面右下，大家（含電腦夥伴）盡量站在按鍵左邊；做不到時真人優先
      const want = hi - vw / 2 + kR, lim = hum.length ? Math.min(...hum.map((q) => q.x)) + vw / 2 - mL : Infinity; if (cx < want) cx = Math.min(want, lim); } }
    const cy = -((ylo + yhi) / 2 - 0.6) - (GO.lift || 0) * wantH2;
    if (!cam.set) { cam = { x: cx, y: cy, h: wantH2, set: true }; }
    if (locked) Object.assign(cam, locked); else { cam.x += (cx - cam.x) * 0.08; cam.y += (cy - cam.y) * 0.08; cam.h += (wantH2 - cam.h) * 0.05; }
    const vw = cam.h * asp; if (!locked) { const sl = GO.safeL ? (GO.safeL + 70) / W * vw : 0, sr = (GO.safeR ? (GO.safeR + 70) / W * vw : 0) + (GO.keys ? (W - GO.keys.l) / W * vw : 0);   /* 有按鍵時鏡頭可以往右多走一段，終點的門才讓得出按鍵 */ cam.x = Math.max(vw / 2 - 0.5 - sl, Math.min(L.W - vw / 2 + 0.5 + sr, cam.x)); cam.y = Math.max(-L.H + cam.h / 2 - (GO.lift || 0) * cam.h, Math.min(-cam.h / 2 + 0.2, cam.y)); }
    const fov = camera.fov * Math.PI / 180, d = cam.h / 2 / Math.tan(fov / 2);
    camera.position.set(cam.x, cam.y + Math.sin(PITCH) * d + 0.4, Math.cos(PITCH) * d);
    camera.lookAt(cam.x, cam.y + 0.4, 0); camera.updateMatrixWorld();
    if (built) { built.sun.position.set(cam.x + sunOff[0], cam.y + sunOff[1], sunOff[2]); built.sun.target.position.set(cam.x, cam.y, 0); }
    BUBS = []; offscreen = G.players.filter((p) => { if (p.inDoor) return false; const [x, y] = toScreen(p.x + p.w / 2, -p.y - p.h / 2, 0); return x < 0 || x > W || y < 0 || y > H; });
  }

  const proj = new THREE.Vector3();
  function toScreen(x, y, z = 0) { proj.set(x, y, z).project(camera); return [(proj.x + 1) / 2 * W, (1 - proj.y) / 2 * H]; }

  function draw(t, phase) {
    const L = G.L;
    if (!L) { if (ov) ov.clearRect(0, 0, W, H); R.setClearColor('#bfe3f2'); R.clear(); return; }
    if (!built || built.L !== L) { build(L, G.level); cam.set = false; }   // 換關（含從大廳進第一關）：鏡頭直接跳到大家身上，不要從大廳的位置慢慢滑過來
    frame(L);
    const P = built.props;
    // 機關狀態
    if (P.door) { P.door.leaf.visible = !G.doorOpen; P.door.glowIn.visible = !!G.doorOpen; swing(P.door); }
    if (P.lever) { const on = L.lever.on; P.lever.arm.rotation.z = on ? -0.7 : 0.7; P.lever.bulb.material = on ? P.lever.bulbOn : P.lever.bulbOff; P.lever.halo.visible = on; }
    for (const c of P.checks || []) { c.gl.material = c.ck.lit ? c.onM : c.offM; c.halo.visible = !!c.ck.lit; }
    for (const pl of P.plates || []) { const on = pl.k === 'v' ? G.ladderOn : pl.z.on, h = on ? 0.06 : 0.2; pl.slab.scale.y += (h - pl.slab.scale.y) * 0.3; pl.slab.position.y = 0.05 + pl.slab.scale.y / 2; pl.mat.emissiveIntensity = on ? 0.6 : 0.15 + 0.08 * Math.sin(t * 3); pl.halo.visible = on; }
    for (const pg of P.pgates || []) { const tgt = G.pg && G.pg[pg.k] ? -(pg.hh + 0.1) : 0; pg.y += (tgt - pg.y) * 0.15; pg.g.position.y = pg.y; pg.g.visible = pg.y > -0.35; }   // 門板一沉下去就整個收起來（門板上的圓牌不會透出地面）
    if (P.lotus) { P.lotus.g.visible = !L.lotus.got; P.lotus.g.rotation.y = t * 0.6; P.lotus.g.position.y = -L.lotus.y - 0.75 + Math.sin(t * 2.2) * 0.05; }
    if (P.ladder) { const on = G.ladderOn; P.ladder.crates.forEach((m) => (m.visible = on)); P.ladder.ghosts.forEach((m) => (m.visible = !on)); P.ladder.roll.visible = !on; }
    P.boulders.forEach((o, i) => { const b = L.boulders[i]; o.gg.position.set(b.x + b.w / 2, -b.y - b.h / 2, 0); if (o.rock) o.rock.rotation.z = -0.07 * Math.sin((b.x - b.x0) * Math.PI); });   // 12/31：推的時候前後晃，不整顆滾（滾的時候角會穿進地面和水溝壁）
    for (const pk of P.planks || []) { const on = L.plankOn && L.plankOn.has(pk.key), tg = on ? 1 : 0.06; pk.a += (tg - pk.a) * 0.2; pk.mats.forEach((m) => { m.opacity = pk.a; m.depthWrite = pk.a > 0.5; }); pk.g.visible = pk.a > 0.02; }
    for (const lf of P.lifts || []) { const f = lf.f; lf.g.position.set(f.x, -f.y, 0); for (const rp of lf.ropes) { const y0 = -f.y - 0.05, len = lf.topY - 0.3 - y0; rp.scale.y = Math.max(0.01, len); rp.position.set(f.x + rp.userData.sx, y0 + len / 2, lf.zr + 0.16); } }
    for (const fr of P.fires || []) { const k = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06; fr.fl.scale.set(1, k, 1); fr.fl2.scale.set(1, 2 - k, 1); }
    for (const h of P.hz || []) { if (h.k !== 'log') continue; const z = h.z; if (z.t >= 0 || z.done) { if (h.t0 == null) h.t0 = t; const e = Math.min(1, (t - h.t0) / 0.8); h.g.position.set(z.x + 0.32 + e * 0.6, WATER_Y + 0.12 - e * 0.1, e * 2.6); h.g.rotation.y = e * 0.5; } else { h.t0 = null; h.g.position.set(z.x + 0.32, WATER_Y + 0.12 + Math.sin(t * 2 + z.x) * 0.03, 0); h.g.rotation.y = 0; } }
    if (P.boat) { const B = L.boat; P.boat.g.position.set(B.x, -B.y, 0); P.boat.mast.visible = B.x < B.x1; P.boat.stern.visible = (B.moving || B.pauseT > 0) && B.x < B.x1;
      { const bow = B.x + B.w, nb = (P.hz || []).some((h) => h.k === 'bridge' && !h.z.done && bow > h.z.x - 2.2 && B.x < h.z.x + 1.4), k0 = P.boat.mast.scale.y, k = k0 + ((nb ? 0.52 : 1) - k0) * 0.15; P.boat.mast.scale.y = k; P.boat.flag.scale.y = 1 / k; }   // 12/31 快到低橋：船頭旗桿收短（旗子不會穿過橋）
      const fp = P.boat.flag.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i); fp.setZ(i, Math.sin(t * 6 + x * 5) * 0.06 * (0.35 - x)); } fp.needsUpdate = true; }
    if (P.water) { const pa = P.water.surf.geometry.attributes.position, b0 = P.water.base; for (let i = 0; i < pa.count; i++) pa.setY(i, b0[i * 3 + 1] + Math.sin(t * 2 + b0[i * 3] * 1.3) * 0.025 + Math.sin(t * 1.3 + b0[i * 3 + 2] * 0.9) * 0.015); pa.needsUpdate = true; }
    for (const wt of waterTexs) { wt.offset.x = (t * 0.012) % 1; wt.offset.y = (t * 0.03) % 1; }   // 波紋慢慢往前漂
    ambient(t);
    if (P.gate) { const tgt = G.gateOpen ? -12 : 0; P.gate.y += (tgt - P.gate.y) * 0.08; P.gate.g.position.y = P.gate.y; P.gate.g.visible = P.gate.y > -11.5; }
    if (P.scale) { const S2 = P.scale, diff = (G.balL || 0) - (G.balR || 0), ang = G.gateOpen ? 0 : Math.max(-0.35, Math.min(0.35, diff * 0.12)); S2.ang = (S2.ang || 0) + (ang - (S2.ang || 0)) * 0.12; S2.beam.rotation.z = -S2.ang;
      [S2.lx, S2.rx].forEach((x, i) => { const dx = x - S2.mx, ex = S2.mx + dx * Math.cos(S2.ang), ey = S2.my + dx * Math.sin(-S2.ang), len = ey + 11.78; const rp = S2.ropes[i]; rp.scale.y = Math.max(0.01, len); rp.position.set(ex, -11.78 + len / 2, S2.zb); }); }
    // 人偶
    const seen = new Set();
    for (const p of G.players) {
      seen.add(p.id); let d = built.dolls.get(p.id);
      if (!d) { d = makeDoll(colorOf(p.id) || p.color || '#e8453c'); built.root.add(d); built.dolls.set(p.id, d); }
      d.position.set(p.x + p.w / 2, -(p.y + p.h), 0); d.rotation.y = (p.face || 1) * 0.35;
      poseDoll(d, p, t); d.userData.ring.visible = !!p.ground;
      const off = isOff(p.id); if (d.userData.off !== off) { d.userData.off = off; d.traverse((o) => { if (o.material && 'opacity' in o.material && o !== d.userData.ring && !o.userData.blob && !d.userData.dust.includes(o)) { o.material.transparent = off; o.material.opacity = off ? 0.45 : 1; } }); }   // 只在換狀態時改（腳下陰影是共用材質，不能跟著改）
      d.visible = !p.inDoor;
    }
    for (const [id, d] of built.dolls) if (!seen.has(id)) { built.root.remove(d); built.dolls.delete(id); }
    const lp = G.lamp; if (lp) { const h = lp.holder != null ? G.players.find((q) => q.id === lp.holder) : null; P.lamp.visible = !lp.gone;
      if (h) { const d = built.dolls.get(h.id), hx = d ? d.position.x : h.x + h.w / 2, hy = d ? d.position.y + h.h : -h.y; P.lamp.position.set(hx, hy + 0.12 + Math.sin(t * 4) * 0.03, 0.05); } else P.lamp.position.set(lp.x + lp.w / 2, -lp.y - lp.h + Math.sin(t * 3) * 0.04, 0); }   // 拿在手上：跟著人偶畫出來的位置（同一格畫面），不會落在旁邊
    R.render(scene, camera);
    if (ov) drawOverlay(t, L);
  }

  // ── 疊在 3D 上面的 2D 提示：名字、電腦夥伴的提示泡泡、叫人接燈、目標箭頭、推石人數、上船人數、天秤人數、畫面外的人 ──
  function drawOverlay(t, L) {
    ov.clearRect(0, 0, W, H);
    const SG = view() || {}, sL = SG.safeL || 0, sR = SG.safeR || 0;   // 手機橫拿：兩側瀏海、動態島那段不放提示
    const fs = Math.max(13, H / 8 * 0.34), u = H / cam.h;   // u：一格約幾像素
    if (L.def.dark && !G.doorOpen) {   // 12/31 暗夜：整個畫面暗下來，只有心燈（第十一關：點亮的人、火盆、點亮的路燈）照得到的地方看得見
      const src = []; const lp = G.lamp, dl = (id) => built.dolls.get(id);
      if (L.def.ownLamps) { for (const p of G.players) if (p.lit && !p.inDoor) { const d = dl(p.id); src.push([d ? d.position.x : p.x + p.w / 2, (d ? d.position.y : -(p.y + p.h)) + 0.6, 1]); } for (const F of L.fires) src.push([F.x + 0.5, -F.y - 0.2, 1.1]); for (const c of L.checks) if (c.lit) src.push([c.x + 0.5, -c.y - 0.2, 0.8]); }
      else if (lp && !lp.gone) { const pp = built.props.lamp.position; src.push([pp.x, pp.y + 0.3, 1]); }
      ov.save(); ov.fillStyle = 'rgba(12,14,34,0.86)'; ov.fillRect(0, 0, W, H); ov.globalCompositeOperation = 'destination-out';
      for (const [x, y, k] of src) { const [sx, sy] = toScreen(x, y, 0), r = L.def.dark * u * k * (1 + Math.sin(t * 9 + x) * 0.015), gr = ov.createRadialGradient(sx, sy, r * 0.25, sx, sy, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ov.fillStyle = gr; ov.beginPath(); ov.arc(sx, sy, r, 0, 7); ov.fill(); }
      ov.globalCompositeOperation = 'source-over';   // 1/1：燈照到的地方（地面、房子、人）染上暖暖的燈光
      for (const [x, y, k] of src) { const [sx, sy] = toScreen(x, y, 0), r = L.def.dark * u * k * 0.95, gr = ov.createRadialGradient(sx, sy, 0, sx, sy, r); gr.addColorStop(0, 'rgba(255,184,96,0.26)'); gr.addColorStop(0.55, 'rgba(255,160,80,0.14)'); gr.addColorStop(1, 'rgba(255,150,70,0)'); ov.fillStyle = gr; ov.beginPath(); ov.arc(sx, sy, r, 0, 7); ov.fill(); }
      ov.restore(); }
    if (L.def.wind && G.gust) {   // 12/31 風口：風來的時候一條條風線從右邊吹過來；要來之前先說
      const Wd = L.def.wind, [x0] = toScreen(Wd.x0, -6, 0), [x1] = toScreen(Wd.x1, -6, 0), on = G.gust.on, n = on ? 46 : G.gust.warn ? 12 : 0;
      ov.save(); ov.lineCap = 'round'; for (let i = 0; i < n; i++) { const yy = H * (0.18 + ((i * 0.618) % 1) * 0.66), sp = on ? 1.6 : 0.6, len = (on ? 0.16 : 0.08) * W, xx = W + len - ((t * sp * W * 0.9 + i * 97.3) % (W + len * 2)); if (xx + len < x0 || xx > x1) continue; ov.strokeStyle = `rgba(255,255,255,${on ? 0.55 : 0.3})`; ov.lineWidth = on ? 3 : 2; ov.beginPath(); ov.moveTo(xx, yy); ov.quadraticCurveTo(xx + len * 0.5, yy - fs * 0.3, xx + len, yy); ov.stroke(); }
      ov.restore(); }
    const font = (w, s) => { ov.font = `${w} ${s}px sans-serif`; };
    const stopY = (x0, x1) => { let y = Infinity; const S = SG.stick, K = SG.keys; if (S && x1 > S.l && x0 < S.r) y = Math.min(y, S.t); if (K && x1 > K.l - 6) y = Math.min(y, K.t - 6); return y; };   /* 12/31 協調者：手機橫拿時說明字不被左手搖桿、右手按鍵蓋住：碰到就往上移到它們上面 */
    const pill = (x, y, txt, bg, fg, s = fs) => { font(800, s); const w = ov.measureText(txt).width + s * 0.9, h = s * 1.45; y = Math.min(y, stopY(x - w / 2, x + w / 2) - 4); ov.fillStyle = bg; rr(ov, x - w / 2, y - h, w, h, h / 2); ov.fill(); ov.fillStyle = fg; ov.textAlign = 'center'; ov.textBaseline = 'middle'; ov.fillText(txt, x, y - h / 2 + 1); return w; };
    // 12/31 第十一關：點亮的人手上一支小火把（畫在名字牌底下）；門前說還有幾個人沒點亮
    if (L.def.ownLamps) { for (const p of G.players) { if (!p.lit || p.inDoor) continue; const d = built.dolls.get(p.id), [x, y] = toScreen((d ? d.position.x : p.x + p.w / 2) + (p.face || 1) * 0.42, (d ? d.position.y : -(p.y + p.h)) + 0.62, 0.3), r = u * 0.19, k = 1 + Math.sin(t * 14 + p.id) * 0.1;
        ov.strokeStyle = '#7a4a26'; ov.lineWidth = Math.max(2, r * 0.45); ov.beginPath(); ov.moveTo(x, y + r * 0.4); ov.lineTo(x - (p.face || 1) * r * 0.5, y + r * 3.2); ov.stroke(); ov.fillStyle = '#ff9a2a'; ov.beginPath(); ov.moveTo(x, y - r * 2.4 * k); ov.quadraticCurveTo(x + r * 1.3, y - r * 0.6, x, y + r * 0.5); ov.quadraticCurveTo(x - r * 1.3, y - r * 0.6, x, y - r * 2.4 * k); ov.fill(); ov.fillStyle = '#fff2a8'; ov.beginPath(); ov.ellipse(x, y - r * 0.3, r * 0.4, r * 0.8, 0, 0, 7); ov.fill(); }
      const lit = G.players.filter((p) => p.lit).length, n = G.players.length; if (!G.doorOpen && L.doorX >= 0 && n) { const r0 = Math.max(...L.doorRows), [x, y] = toScreen(L.doorX + 0.5, -r0 - 1 + 2.9, Z_FRONT); if (x > fs * 4 && x < W - fs * 4) pill(x, Math.max(fs * 2.6, y), lit >= n ? '大家都點亮了：碰門' : `${lit}／${n} 人點亮`, lit >= n ? '#3aa76d' : '#fff8eae6', lit >= n ? '#fff' : '#3a2a1c'); } }
    let bellR = null; if (L.def.bell && G.phase === 'play' && G.players.length) { font(800, fs); const tw = ov.measureText(`🔔 ${Math.max(0, Math.ceil(G.bellT))} 秒內點亮下一盞路燈`).width + fs * 0.9, hb = (SG.hud || { l: sL + 74, b: 38 }); bellR = { x0: hb.l, x1: hb.l + tw, y0: hb.b + 8, y1: hb.b + 8 + fs * 1.45 }; }
    const cueBig = !!(G.boatCue && L.boat && L.boat.moving && G.boatCue.t < 1.6);
    // 名字
    const labels = [];
    for (const p of G.players) { if (p.inDoor || offscreen.includes(p)) continue; const nm = nameOf(p.id); if (!nm) continue;   /* 跑到畫面外的人：名字和泡泡改畫在邊緣頭像旁邊 */
      const carry = G.players.some((q) => q !== p && q.ground && q.ground.ref === p);   // 有人站在我頭上：名字移到我旁邊，不要蓋住上面那個人
      if (carry) { const [x, y] = toScreen(p.x + p.w / 2, -(p.y + p.h) - 0.08, Z_FRONT); labels.push({ p, nm, x, y, col: colorOf(p.id) || p.color || '#e8453c', below: true }); continue; }   // 被踩在下面的人：名字放腳下（台子前緣），不會跑到隔壁人偶頭上
      const [x, y] = toScreen(p.x + p.w / 2, -p.y + (p.lamp ? 0.75 : 0.2), 0); labels.push({ p, nm, x, y, col: colorOf(p.id) || p.color || '#e8453c' }); }
    const PB = built.props.boat; if (PB && PB.mast.visible) { const fb = new THREE.Box3().setFromObject(PB.flag), c = [[fb.min.x, fb.max.y], [fb.max.x, fb.max.y], [fb.min.x, fb.min.y], [fb.max.x, fb.min.y]].map(([x, y]) => toScreen(x, y, fb.max.z));   // 船頭旗子：名字牌碰到旗子就放腳下（船緣前面），不蓋住「心」字
      const fx0 = Math.min(...c.map((q) => q[0])), fx1 = Math.max(...c.map((q) => q[0])), fy0 = Math.min(...c.map((q) => q[1])), fy1 = Math.max(...c.map((q) => q[1]));
      font(800, fs); for (const l of labels) { if (l.below) continue; const w = ov.measureText(l.nm).width + fs * 0.9, h = fs * 1.45; if (l.x + w / 2 > fx0 - 4 && l.x - w / 2 < fx1 + 4 && l.y > fy0 - 4 && l.y - h < fy1 + 4) { const p = l.p, [x, y] = toScreen(p.x + p.w / 2, -(p.y + p.h) - 0.08, Z_FRONT); l.x = x; l.y = y; l.below = true; } } }
    labels.sort((a, b) => b.y - a.y); for (let i = 1; i < labels.length; i++) { const b = labels[i]; if (b.below) continue; for (let k = 0; k < 6 && labels.slice(0, i).some((a) => Math.abs(a.x - b.x) < fs * 3.2 && Math.abs(a.y - b.y) < fs * 1.4); k++) b.y -= fs * 1.5; }   // 名字牌互相錯開：跟前面每一個比，不只隔壁
    font(800, fs); ov.textAlign = 'center'; ov.textBaseline = 'middle';
    for (const l of labels) { const w = ov.measureText(l.nm).width + fs * 0.9, h = fs * 1.45; if (l.below) l.y += h; l.x = Math.max(w / 2 + 4 + sL, Math.min(W - w / 2 - 4 - sR, l.x));   /* 名字牌不切到畫面外（人偶站在邊邊也看得到是誰） */ ov.fillStyle = '#ffffffee'; rr(ov, l.x - w / 2, l.y - h, w, h, h / 2); ov.fill(); ov.lineWidth = Math.max(2, fs * 0.14); ov.strokeStyle = l.col; ov.stroke(); ov.fillStyle = '#3a2a1c'; ov.fillText(l.nm, l.x, l.y - h / 2 + 1);
      if (isOff(l.p.id)) { ov.font = `${fs}px sans-serif`; ov.fillText('💤', l.x + w / 2 + fs * 0.5, l.y - h); font(800, fs); }
      // 電腦夥伴的提示泡泡；拿燈的人叫夥伴回來接燈
      const call = G.call && G.call.from === l.p.id ? nameOf(G.call.to) + '，回來接燈！' : '', hint0 = call || (G.hints && G.hints[l.p.id]), hint = cueBig && hint0 && /浮木|低橋|一起跳/.test(hint0) ? '' : hint0;   // 畫面中間已經有大字：同一句不再冒泡泡
      if (hint) { font(700, fs); const tw = ov.measureText(hint).width + fs * 1.2, bh = fs * 1.6; let bx = Math.max(4 + sL, Math.min(W - tw - 4 - sR, l.x - tw / 2)); let by = Math.max(58, l.y - h - fs * 0.6 - bh); const K = SG.keys; if (K && bx + tw > K.l && by + bh > K.t) { if (K.l - tw - 8 >= 4 + sL) bx = K.l - tw - 8; else by = K.t - bh - 8; }   // 手機橫拿：泡泡不鑽到右手按鍵底下
        if (bellR && bx < bellR.x1 + 4 && bx + tw > bellR.x0 - 4 && by < bellR.y1 + 4) by = bellR.y1 + 6;   // 不蓋住左上角的鐘樓倒數
        { const BN = SG.banner; if (BN && bx < BN.x1 + 4 && bx + tw > BN.x0 - 4 && by < BN.y1 + 4 && by + bh > BN.y0 - 4) { by = BN.y1 + 6; if (by + bh > l.y - h - 2) by = -1e4; } }   // 1/1：上方的通知出現時：泡泡移到通知底下；放不下就等通知收起來再出現
        for (const o of labels) { if (o === l) continue; const ow = ov.measureText(o.nm).width + fs * 1.1, oh = fs * 1.45; if (bx < o.x + ow / 2 + 4 && bx + tw > o.x - ow / 2 - 4 && by < o.y + 2 && by + bh > o.y - oh - 2) by = Math.max(58, o.y - oh - bh - fs * 0.5); }   // 12/31：泡泡不蓋住旁邊夥伴的名字牌
        if (by < -1e3) continue;   // 等上方的通知收起來
        ov.fillStyle = '#fffdf6'; ov.strokeStyle = S.shade(l.col, 0.6); ov.lineWidth = 2; rr(ov, bx, by, tw, bh, bh / 2); ov.fill(); ov.stroke(); ov.beginPath(); ov.moveTo(l.x - fs * 0.25, by + bh); ov.lineTo(l.x, by + bh + fs * 0.4); ov.lineTo(l.x + fs * 0.25, by + bh); ov.fill();
        ov.fillStyle = '#2c2f62'; ov.fillText(hint, bx + tw / 2, by + bh / 2 + 1); font(800, fs); BUBS.push({ x: bx, y: by, w: tw, h: bh }); } }
    // 箭頭
    const b = Math.sin(t * 5) * fs * 0.3;
    const point = (sx2, sy2, txt, col) => { ov.fillStyle = col; ov.beginPath(); ov.moveTo(sx2 - fs * 0.7, sy2 - fs * 1.4 + b); ov.lineTo(sx2 + fs * 0.7, sy2 - fs * 1.4 + b); ov.lineTo(sx2, sy2 - fs * 0.3 + b); ov.closePath(); ov.fill(); ov.lineWidth = 3; ov.strokeStyle = '#fff'; ov.stroke(); if (!txt) return; font(800, fs); ov.textAlign = 'center'; ov.lineWidth = Math.max(3, fs * 0.25); ov.strokeText(txt, sx2, sy2 - fs * 2 + b); ov.fillText(txt, sx2, sy2 - fs * 2 + b); };
    const edge = (wx, wy, txt, dy = 0) => { const [lx] = toScreen(wx, wy, Z_FRONT); const right = lx > W, ex = right ? W - fs * 1.2 - sR : fs * 1.2 + sL; let ey = Math.max(H * 0.16, 96) + dy; { font(800, fs); const tw2 = ov.measureText(txt).width + fs * 1.6, ax0 = right ? ex - tw2 : ex - fs, ax1 = right ? ex + fs : ex + tw2; for (const u of BUBS) if (u.x < ax1 && u.x + u.w > ax0 && u.y < ey + fs && u.y + u.h > ey - fs) { const up = u.y - fs * 1.1; ey = up >= 58 + fs ? up : u.y + u.h + fs * 3.4; } }   /* 箭頭碰到電腦夥伴的提示泡泡：先往上讓到泡泡上面（不碰右上的按鈕），沒位置才讓到泡泡和名字牌下面 */ ov.fillStyle = '#e8453c'; ov.beginPath(); ov.moveTo(ex + (right ? fs : -fs), ey); ov.lineTo(ex, ey - fs * 0.8); ov.lineTo(ex, ey + fs * 0.8); ov.closePath(); ov.fill(); ov.lineWidth = Math.max(3, fs * 0.22); ov.strokeStyle = '#fff'; font(800, fs); ov.textAlign = right ? 'right' : 'left'; ov.textBaseline = 'middle'; ov.strokeText(txt, ex + (right ? -fs * 0.4 : fs * 0.4), ey); ov.fillText(txt, ex + (right ? -fs * 0.4 : fs * 0.4), ey); ov.textAlign = 'center'; };
    const inView = (wx, wy) => { const [x] = toScreen(wx, wy, Z_FRONT); return x >= fs && x <= W - fs; };
    if (G.call) { const q = G.players.find((r) => r.id === G.call.to); if (q) { const [x, y] = toScreen(q.x + q.w / 2, -q.y + 0.9, 0); point(x, y, '', '#e8a93a'); } }
    const leverTodo = L.lever && !L.lever.on && !G.ladderOn;
    if (G.botAsk) { const A = G.botAsk, there = G.players.some((q) => !q.bot && q.ground && Math.abs(q.x + q.w / 2 - A.x) < 0.5 && Math.abs(q.y + q.h - (A.y + 1)) < 0.4);   // 1/1 協調者驗收：你已經站到它指的位置：箭頭收起來
      if (!there) { if (inView(A.x, -A.y)) { let [x, y] = toScreen(A.x, -A.y - 0.2, Z_FRONT); font(800, fs); const hw = Math.max(fs * 0.8, ov.measureText(A.t || '').width / 2 + fs * 0.3);
          const hit = (yy) => { const x0 = x - hw, x1 = x + hw, y0 = yy - fs * 2.7 - Math.abs(b), y1 = yy - fs * 0.2 + Math.abs(b); if (labels.some((o) => { const ow = ov.measureText(o.nm).width / 2 + fs * 0.5, oh = fs * 1.45; return x0 < o.x + ow && x1 > o.x - ow && y0 < o.y + 2 && y1 > o.y - oh - 2; })) return true; return BUBS.some((q) => x0 < q.x + q.w && x1 > q.x && y0 < q.y + q.h && y1 > q.y); };
          for (let k = 0; k < 8 && hit(y); k++) y -= fs * 0.9;   // 沒站到：箭頭和字往上挪，不蓋住名字牌和對話框
          point(x, y, A.t, '#e8a93a'); } else edge(A.x, -A.y, A.t, fs * 2.6); } }   // 12/27（畫面外：箭頭放在「門在前面」下面，不疊在一起） 電腦夥伴指給你看：站這裡、踩這裡
    if (leverTodo) { if (inView(L.lever.x + 0.5, -L.lever.y)) { const [x, y] = toScreen(L.lever.x + 0.5, -L.lever.y - 0.2, Z_FRONT); point(x, y, '踩這裡', '#e8453c'); } else edge(L.lever.x + 0.5, -L.lever.y, '開關在前面'); }
    else if (!G.doorOpen && L.doorX >= 0 && !(L.boat && L.boat.x < L.boat.x1) && !inView(L.doorX + 0.5, -Math.max(...L.doorRows))) edge(L.doorX + 0.5, -Math.max(...L.doorRows), '門在前面');
    const lp = G.lamp, r1 = L.doorX >= 0 ? Math.max(...L.doorRows) : 0;
    if (!G.doorOpen && L.doorX >= 0 && lp && lp.holder != null && !lp.gone && P_door()) { const [x, y] = toScreen(L.doorX - 0.3, -r1 - 1 + built.props.door.dh + 0.7, 0); point(x, Math.max(fs * 3.4, y), '燈帶來這裡', '#e8a93a'); }   // 12/31：標在門洞上方；字不切到畫面上緣
    if (G.doorOpen && L.doorX >= 0) { const [x, y] = toScreen(L.doorX - 0.3, -r1 - 1 + built.props.door.dh + 0.7, 0); point(x, Math.max(fs * 3.4, y), '大家都進來', '#3aa76d'); }   // 12/31：標在門洞上方（門洞朝走過來的方向）
    { const l = G.lamp, D = L.def; let k = 0; if (l && !l.gone && !L.solo) { if (l.holder != null && D.lampHand) k = l.handT / D.lampHand; else if (l.holder == null && l.taken && D.lampGround) k = l.groundT / D.lampGround; }   // 第三關：燈在手上（或地上）的時間，燈外面一圈，快熄時閃
      if (k > 0) { const lpos = built.props.lamp.position, [x, y] = toScreen(lpos.x, lpos.y + 0.15, lpos.z), r = u * 0.48, warn = k > 0.75;
        ov.lineWidth = Math.max(3, u * 0.08); ov.strokeStyle = 'rgba(40,30,20,0.35)'; ov.beginPath(); ov.arc(x, y, r, 0, 7); ov.stroke();
        if (!warn || Math.sin(t * 16) > -0.2) { ov.strokeStyle = warn ? '#e8453c' : '#ffd27a'; ov.beginPath(); ov.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, k))); ov.stroke(); } } }
    // 推石頭：幾個人一起推
    for (const bd of L.boulders) { if (bd.box) continue; const [x, y] = toScreen(bd.x + bd.w / 2, -bd.y + 0.25, Z_FRONT); const ok = bd.pushers >= bd.need; pill(x, y, `${Math.min(bd.pushers, bd.need)}／${bd.need} 人推`, ok ? '#3aa76d' : '#fff8eae6', ok ? '#fff' : '#3a2a1c'); }
    // 同心船：幾個人上船了
    const B = L.boat; if (B && G.players.length && B.x < B.x1 && !B.moving) { const n = G.players.length, a = B.aboard || 0, full = a >= Math.floor(B.w) && a < n, noLamp = a >= n && !B.lampOn;
      const txt = noLamp ? '心燈還在岸上：帶上船才開' : full ? `船站滿了！還有 ${n - a} 人：疊到夥伴頭上` : `${a}／${n} 人上船`; const [x, y0] = toScreen(B.x + B.w / 2, -B.y + 3.2, 0), y = Math.max(y0, H * 0.16 + fs * 2.4);   // 不跟「門在前面」箭頭、右上按鈕疊在一起
      if (x > 0 && x < W) pill(Math.max(fs * 6 + sL, Math.min(W - fs * 6 - sR, x)), y, txt, noLamp || full ? '#e8a93a' : a >= n ? '#3aa76d' : '#fff8eae6', '#3a2410'); }
    // 天秤：秤盤上的人數、還要幾個人、站穩的進度
    if (L.panL.length && L.panR.length) { const l = G.balL || 0, r = G.balR || 0, n = G.players.length, K = SG.keys;
      const pos = (zone) => { const [x0, y] = toScreen(zone[0].x + zone.length / 2, -12.6, Z_FRONT); return [Math.max(fs * 4 + sL, Math.min(W - fs * 4 - sR, x0)), Math.min(y, H - fs * 1.4 - fs * 1.7 - 8)]; };   // 12/25 驗收：兩行字都留在畫面內，也不壓到右下角的版本字
      const hid = ([x, y]) => K && x + fs * 4 > K.l && y + fs * 2.8 > K.t, PL = pos(L.panL), PR = pos(L.panR);
      const KK = L.def.panNeed ? (G.panK || 1) : 0, U2 = KK ? '份' : '人', T2 = Math.max(KK, l, r);   // 12/31 木箱也算一份重：每邊要 K 份、兩邊一樣重
      const hintOf = (me, other) => n <= 1 ? (me + other === 0 ? '站上一個秤盤' : '') : KK ? (me < T2 ? `還要 ${T2 - me} 份` : '剛好！') : me === 0 && other === 0 ? '站上來' : me < other ? `還要 ${other - me} 人` : me > other ? `多 ${me - other} 人` : '剛好！';
      const colOf = (me, other) => KK ? (me < T2 ? '#e8a93a' : '#3aa76d') : me < other || (me === 0 && other === 0) ? '#e8a93a' : me > other ? '#d9534f' : '#3aa76d';
      const rawX = (zone) => toScreen(zone[0].x + zone.length / 2, -12.6, Z_FRONT)[0], seeL = rawX(L.panL) > 0 && rawX(L.panL) < W, seeR = rawX(L.panR) > 0 && rawX(L.panR) < W;
      const near = Math.abs(PL[0] - PR[0]) < fs * 9;   // 12/25 檢討會：兩個秤盤都在畫面外時，字被擠到同一個邊邊疊在一起
      if (!seeL && !seeR) { /* 12/31：兩個秤盤都還在畫面外：先不說 */ } else if (hid(PR) || hid(PL) || near) {   // 手機橫拿：有一邊秤盤被右手按鍵蓋住，兩邊的人數合在看得到的那一邊說
        const [x0, y] = hid(PL) ? PR : PL; let x = Math.max(fs * 6.5 + sL, Math.min(W - fs * 6.5 - sR, x0)); if (K && x + fs * 6.5 > K.l && y + fs * 2.8 > K.t) x = Math.max(fs * 6.5 + sL, K.l - fs * 6.5 - 8); const y2 = Math.min(y, stopY(x - fs * 6.5, x + fs * 6.5) - fs * 1.4 - 4); pill(x, y2, `左邊 ${l} ${U2}・右邊 ${r} ${U2}`, '#fff8eae6', '#3a2a1c');   // 合併的字比較長：離左右邊緣再多留一點，不切到
        if (!G.gateOpen) { const txt = n <= 1 ? (l + r === 0 ? '站上一個秤盤' : '') : KK ? (l < T2 ? `左邊還要 ${T2 - l} 份` : r < T2 ? `右邊還要 ${T2 - r} 份` : '剛好！') : l + r === 0 ? '站上秤盤' : l < r ? `左邊還要 ${r - l} 人` : l > r ? `右邊還要 ${l - r} 人` : '剛好！'; if (txt) pill(x, y2 + fs * 1.4, txt, l === r && l > 0 ? '#3aa76d' : '#e8a93a', '#fff'); }
      } else for (const [[x, y0], me, other] of [[PL, l, r], [PR, r, l]]) { const y = Math.min(y0, stopY(x - fs * 4.5, x + fs * 4.5) - fs * 1.4 - 4);
        pill(x, y, KK ? `秤盤上 ${me}／${T2} 份` : `秤盤上 ${me} 人`, '#fff8eae6', '#3a2a1c');   // 人數放在秤盤前緣，不壓在人偶臉上；秤盤在畫面邊邊也不切掉字
        if (G.gateOpen) continue; const txt = hintOf(me, other); if (txt) pill(x, y + fs * 1.4, txt, colOf(me, other), '#fff'); }
      if (!G.gateOpen && G.balT > 0) { const S2 = built.props.scale, [x, y0] = toScreen(S2.mx, -12.6, Z_FRONT), y = y0 - fs * 0.5, w = u * 2, h = Math.max(10, u * 0.22); pill(x, y - h * 0.4, '站穩…', '#fff8eae6', '#3a2a1c');   // 站穩的進度條放在兩個秤盤中間的牆面上（橫桿在畫面上方看不到）
        ov.fillStyle = '#fff8ea'; rr(ov, x - w / 2, y, w, h, h / 2); ov.fill(); ov.fillStyle = '#e8a93a'; rr(ov, x - w / 2, y, w * Math.min(1, G.balT / 1), h, h / 2); ov.fill(); } }
    // 12/31 同心船：浮木、低橋快到的時候，畫面中間大字
    if (G.boatCue && L.boat && L.boat.moving) { const q = G.boatCue; if (q.t < 1.6) { const jump = q.k === 'log', now = jump && q.t < 0.35, txt = jump ? (now ? '跳！' : '浮木來了，準備一起跳') : '低橋！大家都不要跳', s2 = now ? fs * 2.6 : fs * 1.5;
        font(900, s2); ov.textAlign = 'center'; ov.textBaseline = 'middle'; ov.lineWidth = Math.max(4, s2 * 0.18); ov.strokeStyle = '#3a2410'; const yy = H * 0.3; ov.strokeText(txt, W / 2, yy); ov.fillStyle = jump ? (now ? '#ffd23a' : '#fff4d0') : '#ff8a6a'; ov.fillText(txt, W / 2, yy); } }
    // 12/31 風口：風要來了
    if (L.def.wind && G.gust && G.gust.warn && G.players.some((p) => p.x + p.w > L.def.wind.x0 - 6 && p.x < L.def.wind.x1)) { font(900, fs * 1.4); ov.textAlign = 'center'; ov.textBaseline = 'middle'; ov.lineWidth = Math.max(4, fs * 0.25); ov.strokeStyle = '#2c3a5a'; ov.strokeText('風要來了！躲到石頭或夥伴後面', W / 2, H * 0.3); ov.fillStyle = '#eaf4ff'; ov.fillText('風要來了！躲到石頭或夥伴後面', W / 2, H * 0.3); }
    // 12/31 鐘樓：鐘響前要點亮下一盞路燈
    if (L.def.bell && G.phase === 'play' && G.players.length) { const sec = Math.max(0, Math.ceil(G.bellT)), warn = sec <= 15; const txt = `🔔 ${sec} 秒內點亮下一盞路燈`; font(800, fs); const tw = ov.measureText(txt).width + fs * 0.9, hb = (SG.hud || { l: sL + 74, b: 38 }), x = hb.l + tw / 2, y = hb.b + 8 + fs * 1.45;   // 放在左上角關卡名字底下，不跟電腦夥伴的泡泡疊在一起
      if (!warn || Math.sin(t * 10) > -0.3) pill(x, y, txt, warn ? '#e8453c' : '#fff8eae6', warn ? '#fff' : '#3a2a1c'); }
    // 畫面外的人：邊緣一顆圓頭像＋名字＋往他那邊的箭頭
    const rad = Math.max(22, Math.min(W, H) * 0.05), placed = [];
    for (const p of offscreen) { const [px, py] = toScreen(p.x + p.w / 2, -p.y - p.h / 2, 0); let x = Math.max(rad + 24 + sL, Math.min(W - rad - 24 - sR, px)), y = Math.max(rad + 24, Math.min(H - rad * 2.2, py)); { const K = SG.keys, S = SG.stick; if (K && x + rad > K.l && y + rad * 1.9 > K.t) x = K.l - rad - 16; if (S && x + rad > S.l && x - rad < S.r && y + rad * 1.9 > S.t) y = S.t - rad * 1.9; }   /* 手機橫拿：頭像和名字不被右手按鍵壓住 */
      while (placed.some((q) => Math.abs(q[0] - x) < rad * 2.4 && Math.abs(q[1] - y) < rad * 3)) y -= rad * 3; placed.push([x, y]);   // 同一邊好幾個人：頭像往上疊，不要蓋在一起
      const col = colorOf(p.id) || p.color || '#e8453c', ang = Math.atan2(py - y, px - x);
      ov.save(); ov.globalAlpha = isOff(p.id) ? 0.5 : 1; ov.fillStyle = col; ov.beginPath(); ov.moveTo(x + Math.cos(ang) * (rad + 12), y + Math.sin(ang) * (rad + 12)); ov.lineTo(x + Math.cos(ang + 0.5) * rad, y + Math.sin(ang + 0.5) * rad); ov.lineTo(x + Math.cos(ang - 0.5) * rad, y + Math.sin(ang - 0.5) * rad); ov.fill();
      ov.fillStyle = '#fff8ea'; ov.beginPath(); ov.arc(x, y, rad, 0, 7); ov.fill(); ov.lineWidth = Math.max(3, rad * 0.14); ov.strokeStyle = col; ov.stroke();
      const kk = rad * 1.05, fy = y + rad * 0.72; ov.beginPath(); PERSON_PROFILE.forEach(([r, yy], i) => { const X = x + r * kk, Y = fy - yy * kk; i ? ov.lineTo(X, Y) : ov.moveTo(X, Y); }); for (let i = PERSON_PROFILE.length - 1; i >= 0; i--) { const [r, yy] = PERSON_PROFILE[i]; ov.lineTo(x - r * kk, fy - yy * kk); } ov.closePath(); ov.fillStyle = S.mix(col, '#ffffff', 0.45); ov.fill(); ov.lineWidth = 2; ov.strokeStyle = S.shade(col, 0.55); ov.stroke();
      ov.fillStyle = col; ov.fillRect(x - kk * 0.45, fy - kk * 1.19, kk * 0.9, kk * 0.1); ov.fillStyle = '#1f1a1a'; for (const dd of [-1, 1]) { ov.beginPath(); ov.ellipse(x + dd * kk * 0.15, fy - kk * 0.98, kk * 0.055, kk * 0.08, 0, 0, 7); ov.fill(); }
      if (p.lamp) { ov.fillStyle = '#e8453c'; ov.beginPath(); ov.arc(x + rad * 0.75, y - rad * 0.7, rad * 0.3, 0, 7); ov.fill(); ov.fillStyle = '#ffd98a'; ov.beginPath(); ov.arc(x + rad * 0.75, y - rad * 0.7, rad * 0.15, 0, 7); ov.fill(); }
      { const call = G.call && G.call.from === p.id ? nameOf(G.call.to) + '，回來接燈！' : '', hint = call || (G.hints && G.hints[p.id]);   // 畫面外的人的提示泡泡：貼在頭像旁邊（左邊放得下就放左邊，不然放上面）
        if (hint) { font(700, fs); const tw = ov.measureText(hint).width + fs * 1.2, bh = fs * 1.6; let bx = x - rad - 14 - tw, by = y - bh / 2; if (bx < sL + 6) { bx = Math.max(sL + 6, Math.min(W - sR - 6 - tw, x - tw / 2)); by = y - rad - 14 - bh; }
          ov.globalAlpha = 1; ov.fillStyle = '#fffdf6'; ov.strokeStyle = S.shade(col, 0.6); ov.lineWidth = 2; rr(ov, bx, by, tw, bh, bh / 2); ov.fill(); ov.stroke(); ov.fillStyle = '#2c2f62'; ov.textAlign = 'center'; ov.textBaseline = 'middle'; ov.fillText(hint, bx + tw / 2, by + bh / 2 + 1); } }
      const nm = nameOf(p.id); if (nm) { font(800, Math.max(12, rad * 0.5)); ov.textAlign = 'center'; ov.lineWidth = 4; ov.strokeStyle = '#fff8ea'; ov.strokeText(nm, x, y + rad * 1.6); ov.fillStyle = S.shade(col, 0.6); ov.fillText(nm, x, y + rad * 1.6); }
      ov.restore(); }
    if (!G.players.length) { font(700, fs * 1.2); ov.fillStyle = '#3a2a1c'; ov.textAlign = 'center'; ov.fillText('還沒有人加入：手機掃大廳的 QR，或按鍵盤方向鍵', W / 2, H * 0.4); }
  }

  // ── 大廳（12/24 Steven 選「一起改」）：門樓前的石板街，加入的人在門前排隊、剛加入的跳一下打招呼 ──
  function swing(D) { for (const l of D.leaves) { const u = l.userData, tg = u.shut ? 0 : 1.5; u.ang += (tg - u.ang) * 0.12; l.rotation.y = u.sx < 0 ? -u.ang : u.ang; } }   // 門扇往外慢慢打開（約 85°，門裡看得到）
  function ambient(t) {
    for (const sp of built.smoke) { const u = sp.userData, f = (t * 0.12 + u.ph) % 1; sp.position.set(u.x + f * 1.1 + Math.sin(t + u.ph * 6) * 0.06, u.y - 0.05 + f * 2.2, u.z); sp.scale.setScalar(0.6 + f * 2); sp.material.opacity = 0.7 * Math.min(1, f * 6) * (1 - f); }
    for (const b of built.birds) { const u = b.userData, a = t * u.sp + u.ph; b.position.set(u.cx + Math.cos(a) * u.r, u.cy + Math.sin(a * 2.3) * 0.4, u.cz + Math.sin(a) * u.r * 0.4); b.scale.y = 0.4 + Math.abs(Math.sin(t * 6 + u.ph)) * 0.9; b.rotation.y = -a; }
  }
  function lobby(L, t, list, opt = {}) {
    if (!built || built.L !== L) { build(L, 2); built.lob = new Map(); cam.set = false; }   // 午後的光、燈籠串：薪火相傳的氣氛
    const P = built.props, asp = W / H, h = opt.h || Math.max(6.2, 9.4 / asp), vw = h * asp, home = L.lampHome, gap = 0.95, left = home.x - 0.7 - 5 * gap, right = L.doorX + 1.9;
    // 鏡頭：說明卡在上面，人偶排在畫面下緣；6 個人的位置、心燈和門樓一起框進來（4:3 平板也看得到門開）
    // opt.shift：畫面左邊被卡片蓋住的比例，鏡頭往左移讓人偶和門樓落在卡片右邊；opt.cxR：鏡頭中心離門樓右邊幾格（手機首頁）
    const left0 = left + (opt.startI || 0) * gap;   // 人少時大家站在靠門那幾格，鏡頭只框有人的那段（人偶看起來比較大）
    cam = { x: opt.cxR != null ? right - opt.cxR : (left0 - 0.5 + right) / 2 - (opt.shift || 0) * vw + Math.sin(t * 0.08) * Math.max(0, (vw * (1 - Math.abs(opt.shift || 0) * 2) - (right - left0 + 0.5)) / 2 - 0.3) * 0.5, y: -12 + (opt.gy ?? 0.43) * h - 0.4, h, set: true };
    const fov = camera.fov * Math.PI / 180, d = cam.h / 2 / Math.tan(fov / 2);
    camera.position.set(cam.x, cam.y + Math.sin(PITCH) * d + 0.4, Math.cos(PITCH) * d); camera.lookAt(cam.x, cam.y + 0.4, 0); camera.updateMatrixWorld();
    built.sun.position.set(cam.x + sunOff[0], cam.y + sunOff[1], sunOff[2]); built.sun.target.position.set(cam.x, cam.y, 0);
    const any = list.length > 0;
    if (P.door) { P.door.leaf.visible = !any; P.door.glowIn.visible = any; swing(P.door); }   // 有人加入門就開、看得到門裡的通道和灑出來的光
    if (P.lamp) { P.lamp.visible = true; P.lamp.position.set(home.x + 0.35, -home.y - 0.7 + Math.sin(t * 2) * 0.04, 0.05); }
    // 人偶：照加入的順序從左往右排、面向門樓（跟卡片上的名牌同一個順序）；剛加入的跳一下，之後每幾秒輪流小跳
    const seen = new Set(), lay = [];
    list.forEach((e, i) => {
      seen.add(e.id); let st = built.lob.get(e.id); if (!st) { st = { joinT: t, d: makeDoll(e.color) }; built.root.add(st.d); built.lob.set(e.id, st); }
      const x = left + (i + (opt.startI || 0)) * gap, a = t - st.joinT, idle = (t * 0.25 + i * 0.37) % 1;
      const hop = a < 0.6 ? Math.sin(a / 0.6 * Math.PI) * 1.1 : idle < 0.08 ? Math.sin(idle / 0.08 * Math.PI) * 0.35 : 0, vy = a < 0.6 ? -Math.cos(a / 0.6 * Math.PI) * 6 : 0;
      const p = { id: e.id, x: x - 0.4, y: 12 - 0.8 - hop, w: 0.8, h: 0.8, vy, ground: hop > 0.01 ? null : { kind: 'ground' }, face: 1, dx: 0 };
      st.d.position.set(x, -12 + hop, 0); st.d.rotation.y = 0.35; poseDoll(st.d, p, t); st.d.userData.ring.visible = hop < 0.01;
      const off = e.on === false; if (st.d.userData.off !== off) { st.d.userData.off = off; st.d.traverse((o) => { if (o.material && 'opacity' in o.material && o !== st.d.userData.ring && !o.userData.blob) { o.material.transparent = off || o.material.transparent; o.material.opacity = off ? 0.4 : 1; } }); }
      lay.push({ e, x, hop });
    });
    for (const [id, st] of built.lob) if (!seen.has(id)) { built.root.remove(st.d); built.lob.delete(id); }
    ambient(t);
    R.render(scene, camera);
    if (!ov) return;
    ov.clearRect(0, 0, W, H);
    const fs = Math.max(12, Math.min(H / 8 * 0.3, gap / vw * W / 3.4));   // 名字牌不比人偶的間距寬，6 個人站滿也不會黏在一起
    ov.font = `800 ${fs}px sans-serif`; ov.textAlign = 'center'; ov.textBaseline = 'middle';
    for (const l of (opt.noTags ? [] : lay)) { const [x, y] = toScreen(l.x, -12 + 0.95 + l.hop, 0), nm = l.e.name || '', w = ov.measureText(nm).width + fs * 0.9, hh = fs * 1.45;
      ov.fillStyle = '#ffffffee'; rr(ov, x - w / 2, y - hh, w, hh, hh / 2); ov.fill(); ov.lineWidth = Math.max(2, fs * 0.14); ov.strokeStyle = l.e.color; ov.stroke(); ov.fillStyle = '#3a2a1c'; ov.fillText(nm, x, y - hh / 2 + 1);
      if (l.e.on === false) ov.fillText('💤', x + w / 2 + fs * 0.5, y - hh);
      else if (l.e.link === 'p2p' || l.e.link === 'ws') { ov.fillStyle = l.e.link === 'p2p' ? '#3fb36b' : '#e8a93a'; ov.beginPath(); ov.arc(x + w / 2 - fs * 0.1, y - hh + fs * 0.1, fs * 0.22, 0, 7); ov.fill(); ov.strokeStyle = '#fff'; ov.lineWidth = 2; ov.stroke(); } }   // 名字牌右上的小點：綠＝直連、橘＝經伺服器
    if (!any && opt.empty) { const [x, y] = toScreen(left + 2.4 + (opt.emptyDx || 0), -12 + 1.1, 0); ov.font = `700 ${fs}px sans-serif`; const w = ov.measureText(opt.empty).width + fs * 1.2, hh = fs * 1.6;
      ov.fillStyle = '#fffdf6ee'; rr(ov, x - w / 2, y - hh, w, hh, hh / 2); ov.fill(); ov.strokeStyle = '#c9a46e'; ov.lineWidth = 2; ov.stroke(); ov.fillStyle = '#6b3d1c'; ov.fillText(opt.empty, x, y - hh / 2 + 1); }
  }
  const P_door = () => !!(built && built.props.door);

  function stats() {   // 三角面數、繪製次數（估效能用）
    const info = R.info; return { triangles: info.render.triangles, calls: info.render.calls, geometries: info.memory.geometries, textures: info.memory.textures, solids: solids.length, overlaps: built ? built.overlaps : [] };
  }
  return {
    resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix(); R.setSize(w, h, false); },   // 疊字的 2D 畫布由呼叫端管大小和縮放
    draw, lobby, stats, scene, camera, get cam() { return cam; }, lock(c) { locked = c; }, snap() { cam.set = false; },
    // 群島地圖上的同心島（isle.js）借用同一份零件：改了這裡，島上的模型跟著變；遊戲本身用不到
    kit: { M, S, box, tiledRoof, windowAt, doorAt, makeDoll, poseDoll, leafBlob, addGlow, bake, mergeGeos: (g) => mergeGeos(THREE, g), textures: allTex, tex: { stoneTex, paverTex, tileTex, plasterOld, woodTex, glowTex },
      props: (root, L) => buildProps(root, L, () => false, null) },
  };
}

function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function mergeGeos(THREE, geos) {   // 簡單合併（只要 position、normal、uv），省掉一個依賴
  let n = 0, ni = 0; for (const g of geos) { const gg = g.index ? g : g; n += gg.attributes.position.count; ni += gg.index ? gg.index.count : gg.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni), hasCol = geos.every((g) => g.attributes.color), col = hasCol ? new Float32Array(n * 3) : null; let o = 0, oi = 0;
  for (const g of geos) { const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; pos.set(p.array, o * 3); if (q) nor.set(q.array, o * 3); if (u) uv.set(u.array, o * 2); if (col) col.set(g.attributes.color.array, o * 3);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o; oi += g.index.count; } else { for (let i = 0; i < p.count; i++) idx[oi + i] = o + i; oi += p.count; } o += p.count; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
