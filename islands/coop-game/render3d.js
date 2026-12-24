/* 同心島・燈燈相傳｜3D 畫面（打樣，12/24）
   Steven：「建築物和場景看起來沒有3D感，是因為不是用3D見模式嗎?可以改善?」
   只換畫面那一層：玩法、碰撞、關卡照舊在 coop.js；這裡每格讀 G 的狀態，用 three.js 畫真的立體場景。
   - 一格＝1 公尺。x 往右、y 往上（第 r 列的地面在 y = -r）、z 往鏡頭。人和機關站在 z = 0。
   - 鏡頭從側面看、往下俯一點點（約 11°），透視很淡：可以站的邊緣、高低一眼看得懂，房子的側面和厚度也看得到。
   - 石牆、台階合併成幾個大網格；街屋、山城、燈塔一次建好；人偶用群島同一條豆子輪廓（PERSON_PROFILE）。
   - 名字、提示用一張 2D 畫布疊在上面（字才清楚）。
   createRenderer3D(THREE, glCanvas, overlayCtx, G, opts) → { resize, draw, stats }。舊手機或開不了 WebGL 時 index.html 退回 2D（render.js）。 */
import * as S from './scene.js';

const PERSON_PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]];
const Z_FRONT = 0.75, Z_BACK = -1.9;   // 台階前緣、後緣（人站在 z=0，頂面中間偏前）

export function createRenderer3D(THREE, canvas, ov, G, { nameOf = () => '', colorOf = () => null, isOff = () => false, low = false, makeCanvas = null, renderer = null } = {}) {
  const R = renderer || new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: false, powerPreference: 'high-performance' });
  R.setPixelRatio(low ? 1 : Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1));
  R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFShadowMap;   // 配 shadow.radius 讓影子邊緣柔一點
  if ('outputColorSpace' in R) R.outputColorSpace = THREE.SRGBColorSpace;
  const newCanvas = makeCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 400);
  let W = 1, H = 1, built = null, mood = S.MOODS[0];
  const mats = {}, M = (col, o = {}) => { const k = col + JSON.stringify(o); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: col, ...o })); };
  const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const tex = (w, h, paint, rep = null) => { const c = newCanvas(w, h), g = c.getContext('2d'); paint(g, w, h); const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t; };

  // ── 貼圖：砌石（2×2 格一張、可以接）、頂面石板、天空 ──
  const stoneTex = tex(512, 512, (g, w, h) => {
    const R2 = S.rng(11), cols = ['#d9bd92', '#cfb084', '#dcc39b', '#c9a879', '#d4b78b', '#d0b48a'];
    g.fillStyle = '#c2a57e'; g.fillRect(0, 0, w, h);   // 灰縫用暖色，不要像髒掉
    const rows = 5, rh = h / rows;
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
  stoneTex.repeat.set(0.5, 0.5); paverTex.repeat.set(1, 1);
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
  const bannerTex = ['#c0473a', '#3b7fa8', '#d69a2e'].map((col) => tex(64, 192, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 26); g.lineTo(0, h); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(w * 0.78, 0, w * 0.22, h); g.strokeStyle = '#f6e7c8'; g.lineWidth = 4; for (const rad of [18, 9]) { g.beginPath(); g.arc(w / 2, h * 0.42, rad, 0, 7); g.stroke(); } g.fillStyle = '#f6e7c8'; g.fillRect(0, 12, w, 5); }));
  const glowTex = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const blobTex = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const blobGeo = new THREE.PlaneGeometry(1, 1);
  const stripTex = tex(4, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const stripMat = new THREE.MeshBasicMaterial({ map: stripTex, color: '#5a3c20', transparent: true, opacity: 0.4, depthWrite: false });
  const blobMats = {};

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
    if (built) { scene.remove(built.root); built.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    mood = S.MOODS[((lv % S.MOODS.length) + S.MOODS.length) % S.MOODS.length];
    const root = new THREE.Group(); scene.add(root);
    const at = (c, r) => r >= 1 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];
    // 天空（漸層貼在背景）、霧
    scene.background = tex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); mood.sky.forEach((c, i) => gr.addColorStop([0, 0.45, 0.78, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    scene.fog = new THREE.Fog(new THREE.Color(S.mix(mood.haze, mood.sky[2], 0.4)), 26, 90);
    // 光：天光＋太陽（有影子）
    const hemi = new THREE.HemisphereLight(new THREE.Color(S.mix(mood.sky[1], '#fff1dc', 0.55)), new THREE.Color('#e2c290'), 2.1); root.add(hemi);   // 暖色環境光：影子帶一點暖，不會灰灰髒髒
    const sun = new THREE.DirectionalLight(new THREE.Color(S.mix(mood.sun[2], '#fff0d6', 0.3)), 2.4); sun.position.set(-14, 22, 18); sun.castShadow = !low;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0008; sun.shadow.radius = 4; sun.shadow.normalBias = 0.02;
    root.add(sun); root.add(sun.target);
    // 地形：正面（每一列連續的一段一塊）、頂面、左右側面，各合併成一個網格
    const front = [], top = [], side = [];
    const quad = (arr, a, b, c, d, uv) => arr.push([a, b, c, d, uv]);
    for (let r = 1; r < L.H; r++) { let c = 0; while (c < L.W) { if (!at(c, r)) { c++; continue; } let e = c; while (e + 1 < L.W && at(e + 1, r)) e++;
      const y0 = -r - 1, y1 = -r; quad(front, [c, y0, Z_FRONT], [e + 1, y0, Z_FRONT], [e + 1, y1, Z_FRONT], [c, y1, Z_FRONT], [c, y0, e + 1, y1]); c = e + 1; } }
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) {
      if (!at(c, r)) continue; const y = -r;
      if (!at(c, r - 1)) quad(top, [c, y, Z_FRONT], [c + 1, y, Z_FRONT], [c + 1, y, Z_BACK], [c, y, Z_BACK], [c, Z_BACK, c + 1, Z_FRONT]);
      if (!at(c + 1, r)) quad(side, [c + 1, y - 1, Z_FRONT], [c + 1, y - 1, Z_BACK], [c + 1, y, Z_BACK], [c + 1, y, Z_FRONT], [Z_BACK, y - 1, Z_FRONT, y]);
      if (!at(c - 1, r)) quad(side, [c, y - 1, Z_BACK], [c, y - 1, Z_FRONT], [c, y, Z_FRONT], [c, y, Z_BACK], [Z_BACK, y - 1, Z_FRONT, y]);
    }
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
      if (r < 12 && !(L.doorX === c)) parapet.push([c + 0.5, -r + 0.17, Z_BACK + 0.09, 1.0, 0.34, 0.18]);   // 高台後緣的矮牆：一看就知道台子到這裡
    }
    const merged = (list, geoFn, mat, cast = true) => { if (!list.length) return; const geos = list.map((a) => { const g = geoFn(a); return g; }); const g = mergeGeos(THREE, geos); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); };
    merged(trims, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#e8d6b0'));
    merged(parapet, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#dcc49a'));
    merged(grass, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#8fbf55'), false);
    // 草叢、小花（頂面後半，合併）
    const bushes = [], flowers = [];
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) if (at(c, r) && !at(c, r - 1) && RV() < 0.28) { const x = c + 0.2 + RV() * 0.6, z = Z_BACK + 0.25 + RV() * 0.35, s = 0.16 + RV() * 0.1; bushes.push([x, -r + s * 0.6, z, s]); if (RV() < 0.6) for (let q = 0; q < 3; q++) flowers.push([x + (RV() - 0.5) * s * 1.4, -r + s * 1.05 + RV() * 0.05, z + s * 0.5]); }
    merged(bushes, ([x, y, z, s]) => new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.8, 1).translate(x, y, z), M('#6fa743', { flatShading: true }), true);
    merged(flowers, ([x, y, z]) => new THREE.IcosahedronGeometry(0.035, 0).translate(x, y, z), M(['#ffffff', '#ffd24a', '#ff8fb8'][lv % 3]), false);
    // 後排街屋（在台階後面、地面那一列上；一棟一棟不一樣）＋山坡上的山城＋燈塔
    const town = new THREE.Group(); root.add(town); buildTown(town, L, lv); bake(town); wallFeatures(root, L, at);   // 街屋、山城、燈塔都不會動：同一種材質併成一個網格，繪製次數少很多
    // 機關
    const props = buildProps(root, L, at);
    // 人偶
    const dolls = new Map();
    root.updateMatrixWorld(true);
    built = { root, L, lv, sun, props, dolls, at, overlaps: overlaps() };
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
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), wallMat); m.rotation.y = Math.PI / 2; m.position.set(sx * w / 2 * 1.0005, y0, 0); g.add(m); }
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
  const solidObj = (tag, o) => { const b = new THREE.Box3().setFromObject(o); solids.push({ tag, b }); };
  const OK_PAIRS = new Set(['雨棚|街道物件', '陽台|街道物件', '雨棚|街屋', '陽台|街屋']);   // 刻意相接：雨棚、陽台本來就掛在牆上；雨棚下的矮東西不算撞到
  function overlaps() { const out = []; for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { const A = solids[i], B = solids[j]; if (OK_PAIRS.has(A.tag + '|' + B.tag) || OK_PAIRS.has(B.tag + '|' + A.tag)) continue;
      const I = A.b.clone().intersect(B.b); if (I.isEmpty()) continue; const sz = I.getSize(new THREE.Vector3()); if (sz.x > 0.02 && sz.y > 0.02 && sz.z > 0.02) out.push(A.tag + '×' + B.tag + ' @x' + I.getCenter(new THREE.Vector3()).x.toFixed(1)); } return out; }

  function buildTown(root, L, lv) {
    const RT = S.rng(31 + lv), wallCols = ['#f4ead8', '#efe0c4', '#f6eedf', '#e8d6b8', '#f3dcc0', '#eadfca'], roofCols = ['#c4583f', '#b54d3c', '#cf6a48', '#a9493a', '#b8603f'], shutter = ['#5d8aa8', '#6f9a6a', '#8c6a4a', '#5f7f9a', '#9a5a4a'], woods = ['#7a4f2e', '#6b3f28', '#8a5a3a', '#4f6f5a'];
    const ground = -12, zb = Z_BACK - 4.2;
    const dusk = mood.dusk > 0.8, glass = new THREE.MeshLambertMaterial({ color: dusk ? '#ffd98a' : '#4f6478', emissive: dusk ? '#ffb64a' : '#203040', emissiveIntensity: dusk ? 0.6 : 0.25 });
    const fronts = []; let pvLast = 0;
    for (let x = -12; x < L.W + 12;) {
      const w = 1.9 + RT() * 1.7, d = 1.8 + RT() * 1.0, floors = RT() < 0.45 ? 2 : 1, FH = 1.55, h = floors * FH + 0.3, z = zb - d / 2 - RT() * 1.4, fz = z + d / 2;
      const g = new THREE.Group(); g.position.set(x + w / 2, ground, z); root.add(g);
      pvLast = (pvLast + 1 + Math.floor(RT() * 3)) % 4; const wcol = wallCols[Math.floor(RT() * 4)], pv = pvLast,   // 隔壁兩棟不用同一種舊牆
      wkey = 'po' + pv + wcol; const wallM = mats[wkey] || (mats[wkey] = new THREE.MeshLambertMaterial({ map: plasterOld[pv], color: wcol }));   // 舊灰泥四種，一面牆一張
      const fade = RT() * 0.35, faded = (c) => S.mix(c, '#c8bfae', fade);   // 木門木窗日曬褪色，每棟不同
      const bodyM = box(w, h, d, wallM, 0, h / 2, 0, g); if (RT() < 0.5) { const uv = bodyM.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }   // 一半左右翻過來，剝落的位置不重複
      box(w + 0.08, 0.3, d + 0.08, M('#c9a879'), 0, 0.15, 0, g);   // 石砌牆腳
      for (const sx of [-1, 1]) for (let q = 0; q * 0.3 + 0.3 < h - 0.1; q++) box(q % 2 ? 0.16 : 0.26, 0.26, q % 2 ? 0.16 : 0.26, M('#dcc49a'), sx * (w / 2 - (q % 2 ? 0.06 : 0.1) + 0.02), 0.45 + q * 0.3, d / 2 - (q % 2 ? 0.06 : 0.1) + 0.03, g, false);   // 牆角石（長短交錯）
      if (floors === 2) box(w + 0.1, 0.09, 0.1, M('#dcc49a'), 0, FH + 0.12, d / 2 + 0.03, g, false);   // 樓層腰線
      box(w + 0.14, 0.12, 0.14, M('#d6bf96'), 0, h - 0.04, d / 2 + 0.04, g, false);   // 簷口線腳
      tiledRoof(g, w, d, 0.75 + RT() * 0.45, roofCols[Math.floor(RT() * roofCols.length)], wallM, h);
      if (RT() < 0.7) { const cx = (RT() - 0.5) * w * 0.6; box(0.28, 0.85, 0.28, M('#a2553f'), cx, h + 0.75, -d * 0.15, g); box(0.36, 0.08, 0.36, M('#8a4636'), cx, h + 1.2, -d * 0.15, g); }
      const shut = RT() < 0.6 ? faded(shutter[Math.floor(RT() * shutter.length)]) : null, askew = RT() < 0.35, flower = RT() < 0.6 ? ['#e86a8a', '#ffd24a', '#ffffff', '#ff8f4a'][Math.floor(RT() * 4)] : null, frame = RT() < 0.5 ? '#f2e8d4' : '#6b4a32';
      const nk = Math.max(1, Math.floor(w / 1.1)), xs = Array.from({ length: nk }, (_, k) => (nk === 1 ? 0 : -w / 2 + 0.55 + k * ((w - 1.1) / (nk - 1))));
      const doorK = Math.floor(RT() * nk), shop = floors === 1 && RT() < 0.35;
      for (let f = 0; f < floors; f++) xs.forEach((wx, k) => {
        if (f === 0 && k === doorK) { doorAt(g, wx, d / 2, 0.5, 0.95, { wood: faded(woods[Math.floor(RT() * woods.length)]), glass, transom: RT() < 0.5 });
          if (RT() < 0.4) { const sg = new THREE.Group(); sg.position.set(wx + 0.42, 1.55, d / 2); g.add(sg); box(0.04, 0.04, 0.34, M('#2f2a26'), 0, 0, 0.17, sg, false); const bd = box(0.04, 0.26, 0.3, M(faded('#8a5a3a')), 0, -0.17, 0.24, sg, false); bd.rotation.x = 0.05; bd.rotation.z = 0.08 + RT() * 0.08; box(0.045, 0.14, 0.2, M(['#e8b04a', '#c0473a', '#3b7fa8'][k % 3]), 0, -0.17, 0.24, sg, false); }   // 掛在門邊的木招牌，有點歪
          return; }
        if (f === 0 && shop) { windowAt(g, wx, 0.78, d / 2, 0.55, 0.62, { frame: '#6b4a32', glass }); return; }
        windowAt(g, wx, 0.85 + f * FH, d / 2, 0.36, 0.48, { frame: faded(frame), glass, shutter: shut, askew: askew && k === 0 && f === floors - 1, flower: f > 0 || RT() < 0.4 ? flower : null });
      });
      if (shop || RT() < 0.25) { const col = ['#c0473a', '#3b7fa8', '#4f8a4a'][Math.floor(RT() * 3)], aw = new THREE.Group(); aw.position.set(0, 1.5, d / 2 + 0.02); g.add(aw);   // 條紋雨棚（兩色布條）
        for (let q = 0; q < 6; q++) { const s = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8 / 6, 0.035, 0.6), M(q % 2 ? S.mix('#f4ead8', '#d8ccb4', fade) : faded(col))); s.position.set(-w * 0.4 + (q + 0.5) * w * 0.8 / 6, -0.1, 0.27); s.rotation.x = 0.38; s.castShadow = true; aw.add(s); }
        solid('雨棚', x + w / 2 - w * 0.4, x + w / 2 + w * 0.4, ground + 1.18, ground + 1.55, fz, fz + 0.62); }
      if (floors === 2 && RT() < 0.3) { box(w * 0.5, 0.07, 0.4, M('#d8c39a'), 0, FH + 0.12, d / 2 + 0.2, g); for (let q = 0; q <= 6; q++) box(0.025, 0.32, 0.025, M('#3a2f28'), -w * 0.25 + q * w * 0.5 / 6, FH + 0.32, d / 2 + 0.38, g, false); box(w * 0.5, 0.03, 0.03, M('#3a2f28'), 0, FH + 0.48, d / 2 + 0.38, g, false); solid('陽台', x + w / 4, x + w * 0.75, ground + FH + 0.08, ground + FH + 0.5, fz, fz + 0.42); }   // 小陽台
      solid('街屋', x - 0.18, x + w + 0.18, ground, ground + h + 1.3, z - d / 2 - 0.26, fz + 0.3);   // 牆、屋頂出挑、門階
      fronts.push({ x0: x, x1: x + w, fz });
      const gap = RT() < 0.4 ? 1.9 + RT() * 0.7 : 0.5 + RT() * 0.5; x += w + gap;   // 有時留一塊小空地（種樹、擺圍籬），其他就是窄巷
    }
    // 樹：只種在兩棟之間夠寬的空地，種在立面前面，樹冠不碰屋頂和牆（以前會插進屋頂）
    const trunkM = M('#7a5434'), crownM = M(S.mix('#7fae4a', mood.hill[0], 0.3), { flatShading: true }), crown2 = M(S.mix('#6a9a3e', mood.hill[0], 0.3), { flatShading: true });
    const gaps = [];
    for (let i = 0; i + 1 < fronts.length; i++) { const a = fronts[i], b = fronts[i + 1], gap = b.x0 - a.x1; if (gap < 1.6) continue; gaps.push({ a, b, gap, x0: a.x1 + 0.18, x1: b.x0 - 0.18, fz: Math.min(a.fz, b.fz) }); }
    for (const G2 of gaps) { if (RT() < 0.3) { G2.free = true; continue; }   // 這塊空地留給圍籬或路燈
      const room = G2.x1 - G2.x0, cr = Math.min(0.6, room / 2 - 0.1), tx = (G2.x0 + G2.x1) / 2, tz = G2.fz - 0.2, tr = new THREE.Group(); tr.position.set(tx, ground, tz); root.add(tr);   // 樹冠整個在兩棟中間（扣掉屋簷出挑），往巷子裡退一點
      solid('樹', tx - cr * 1.25, tx + cr * 1.25, ground, ground + 1.45 + cr, tz - cr, tz + cr * 1.1);
      box(0.13, 1.1, 0.13, trunkM, 0, 0.55, 0, tr); const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(cr, 1), crownM); c1.position.y = 1.45; c1.castShadow = true; tr.add(c1); const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(cr * 0.7, 1), crown2); c2.position.set(cr * 0.35, 1.25, cr * 0.2); c2.castShadow = true; tr.add(c2);
      blob(root, tx, ground + 0.012, tz, cr * 2.2, 0.5); }
    // 街道物件：沿著街屋門口擺（木桶、木箱、花台、長椅、盆栽、路燈），離走道遠，不擋人偶、不像能站的台子
    for (const f of fronts) { const n = RT() < 0.7 ? 1 + Math.floor(RT() * 2) : 0; for (let q = 0; q < n; q++) { const px = f.x0 + 0.3 + RT() * (f.x1 - f.x0 - 0.6), pz = f.fz + 0.55 + RT() * 0.4, kind = Math.floor(RT() * 5), pg = new THREE.Group(); pg.position.set(px, ground, pz); root.add(pg);
      if (kind === 0) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 10), M('#8a5a3a')); b.position.y = 0.21; b.castShadow = true; pg.add(b); for (const yy of [0.08, 0.34]) { const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.03, 10), M('#3a3330')); hoop.position.y = yy; pg.add(hoop); } }
      else if (kind === 1) { box(0.36, 0.3, 0.3, M('#a87a4a'), 0, 0.15, 0, pg); box(0.28, 0.24, 0.26, M('#b8895a'), 0.06, 0.42, -0.02, pg); }
      else if (kind === 2) { box(0.7, 0.26, 0.28, M('#c9a879'), 0, 0.13, 0, pg); const bs = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1).scale(1.6, 0.7, 0.7), M('#6fa743', { flatShading: true })); bs.position.y = 0.33; pg.add(bs); for (let k = 0; k < 4; k++) { const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), M(['#ff8fb8', '#ffd24a', '#ffffff'][(k + lv) % 3])); fl.position.set(-0.24 + k * 0.16, 0.44, 0.05); pg.add(fl); } }
      else if (kind === 3) { box(0.8, 0.05, 0.26, M('#8a5a3a'), 0, 0.3, 0, pg); box(0.8, 0.22, 0.04, M('#8a5a3a'), 0, 0.46, -0.12, pg); for (const k of [-0.34, 0.34]) box(0.05, 0.3, 0.24, M('#3a3330'), k, 0.15, 0, pg); }
      else if (kind === 4) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.24, 10), M('#c4643f')); p.position.y = 0.12; pg.add(p); const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), M('#5f9a3e', { flatShading: true })); pl.position.y = 0.38; pl.castShadow = true; pg.add(pl); }
      else { box(0.06, 1.6, 0.06, M('#2f2a26'), 0, 0.8, 0, pg); box(0.3, 0.04, 0.04, M('#2f2a26'), 0.12, 1.55, 0, pg); const gl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); gl2.position.set(0.24, 1.42, 0); pg.add(gl2); }
      pg.updateMatrixWorld(true); const pb = new THREE.Box3().setFromObject(pg).expandByScalar(0.05); if (solids.some((q) => q.tag !== '雨棚' && q.tag !== '陽台' && q.b.intersectsBox(pb))) { root.remove(pg); continue; }   // 會碰到別的擺設就不擺
      solidObj('街道物件', pg); blob(root, px, ground + 0.012, pz, 0.7, 0.45); } }
    for (const G2 of gaps) if (G2.free) { const fz2 = G2.fz + 0.35, fg = new THREE.Group(); fg.position.set((G2.x0 + G2.x1) / 2, ground, fz2); root.add(fg); const span = G2.x1 - G2.x0 - 0.2, n = Math.floor(span / 0.22);   // 小空地前的舊木圍籬：一根歪掉、一根不見了
      box(span, 0.05, 0.04, M(S.mix('#8a5a3a', '#b8ab96', 0.3)), 0, 0.42, 0, fg); box(span, 0.05, 0.04, M(S.mix('#8a5a3a', '#b8ab96', 0.3)), 0, 0.2, 0, fg);
      for (let q = 0; q < n; q++) { if (q === 2) continue; const pk = box(0.07, 0.56 + (q % 3) * 0.03, 0.035, M(S.mix('#9a6a42', '#b8ab96', (q % 4) * 0.1)), -span / 2 + 0.11 + q * 0.22, 0.28, 0.03, fg); if (q === n - 2) pk.rotation.z = 0.16; }
      fg.updateMatrixWorld(true); solidObj('圍籬', fg);
      const lp = new THREE.Group(); lp.position.set(G2.x0 + 0.15, ground, fz2 - 0.35); root.add(lp); box(0.06, 1.6, 0.06, M('#2f2a26'), 0, 0.8, 0, lp); box(0.3, 0.04, 0.04, M('#2f2a26'), 0.12, 1.55, 0, lp); const gl3 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 6), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); gl3.position.set(0.24, 1.42, 0); lp.add(gl3); lp.updateMatrixWorld(true); solidObj('路燈', lp); }
    for (const f of fronts) contactStrip(root, (f.x0 + f.x1) / 2, ground + 0.011, f.fz + 0.16, f.x1 - f.x0 + 0.1);   // 牆腳的接觸陰影
    // 街道（台階後面的石板路，一路到街屋門口）、街屋後面的草地
    const street = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 60, 9), new THREE.MeshLambertMaterial({ map: paverTex.clone(), color: '#efe3c8' })); street.material.map.repeat.set((L.W + 60) / 1.6, 9 / 1.6); street.material.map.needsUpdate = true;
    street.rotation.x = -Math.PI / 2; street.position.set(L.W / 2, ground - 0.01, Z_BACK - 4.5); street.receiveShadow = true; root.add(street);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 140, 60), M(S.mix(mood.hill[0], '#9fc06a', 0.4))); lawn.rotation.x = -Math.PI / 2; lawn.position.set(L.W / 2, ground - 0.03, Z_BACK - 38); root.add(lawn);
    // 山坡和山城：圓潤的坡（不再是硬三角），房子一叢一叢聚成小村
    const hillMat = M(mood.hill[0]), hill2 = M(mood.hill[1]);
    const hills = [];
    for (let i = -1; i < 4; i++) { const R0 = 22 + (i % 2 ? 6 : 0), hl = { x: i * 26 + 4, y: ground - 1, z: -50 - (i % 2 ? 8 : 0), rx: R0, ry: R0 * 0.27, rz: R0 * 0.6 }; hills.push(hl);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? hill2 : hillMat); hm.scale.set(hl.rx, hl.ry, hl.rz); hm.position.set(hl.x, hl.y, hl.z); root.add(hm); }
    const hillY = (x, z) => { let y = ground; for (const h of hills) { const q = 1 - ((x - h.x) / h.rx) ** 2 - ((z - h.z) / h.rz) ** 2; if (q > 0) y = Math.max(y, h.y + h.ry * Math.sqrt(q)); } return y; };
    const RH = S.rng(77), villages = [[-4, -41], [12, -44], [26, -40], [44, -43], [58, -41]];
    for (const [vx, vz] of villages) for (let k = 0; k < 9; k++) { const hx = vx + (RH() - 0.5) * 7, hz = vz + (RH() - 0.5) * 3, hy = hillY(hx, hz); if (hy < ground + 0.6) continue;
      const hg = new THREE.Group(); hg.position.set(hx, hy - 0.35, hz); hg.rotation.y = (RH() - 0.5) * 0.4; root.add(hg); const hw = 1.0 + RH() * 0.6, hh = 0.9 + RH() * 0.6; box(hw, hh, 1.0, M(wallCols[k % 6]), 0, hh / 2, 0, hg, false); const rf = gableRoof(hw, 1.0, 0.5, M(roofCols[k % 5])); rf.position.y = hh; rf.castShadow = false; hg.add(rf); }
    for (let k = 0; k < 26; k++) { const tx = -10 + RH() * 76, tz = -36 - RH() * 10, ty = hillY(tx, tz); if (ty < ground + 0.4) continue; const cy = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 6), M(S.mix('#4f7f3a', mood.haze, 0.25))); cy.position.set(tx, ty + 0.6, tz); root.add(cy); }   // 柏樹
    // 山頂燈塔（地標，燈燈相傳）
    const lx = L.W * 0.42, lz = -42, lhY = hillY(lx, lz);
    const lh = new THREE.Group(); lh.position.set(lx, lhY - 0.2, lz); lh.scale.setScalar(0.75); root.add(lh);
    box(2.4, 0.5, 2.4, M('#c9a879'), 0, 0.25, 0, lh, false);
    for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - i * 0.07, 0.8 - i * 0.07, 1.2, 14), M(i % 2 ? '#c0473a' : '#f4ead8')); seg.position.y = 1.1 + i * 1.2; lh.add(seg); }
    box(1.5, 0.12, 1.5, M('#3a3330'), 0, 6.45, 0, lh, false);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 10), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); lamp.position.y = 6.8; lh.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 10), M('#8f3c30')); cap.position.y = 7.45; lh.add(cap);
    const lglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffe7b0', transparent: true, opacity: 0.6, depthWrite: false })); lglow.scale.set(3.2, 3.2, 1); lglow.position.y = 6.8; lh.add(lglow);
    // 雲（圓潤、底部淡一點）和太陽（柔和光暈，放在山脊上方的天空，不再卡在山尖後面）
    const RC = S.rng(9 + lv), puffs = [];
    for (let k = 0; k < 9; k++) { const cx = -30 + k * 14 + RC() * 10, cy = ground + 8 + RC() * 7, cz = -76 - RC() * 16, sz = 0.55 + RC() * 0.7, np = 3 + Math.floor(RC() * 5); for (let q = 0; q < np; q++) { const t = q / Math.max(1, np - 1); puffs.push([cx + (q - np / 2) * 1.4 * sz + RC(), cy + Math.sin(t * Math.PI) * 1.2 * sz, cz, (1.0 + Math.sin(t * Math.PI) * 1.1) * sz]); } }   // 雲大小、高低、遠近都不同，不排成一列
    const cg = mergeGeos(THREE, puffs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 2).scale(1.35, 0.8, 0.6).translate(x, y, z)));
    root.add(new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#e8eef4', emissiveIntensity: 0.6, fog: false })));
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff3d0', transparent: true, depthWrite: false, fog: false })); sun.scale.set(26, 26, 1); sun.position.set(-14, ground + 19, -100); root.add(sun);
    // 遠山：三層起伏的山脊剪影，越遠越淡越藍（空氣感），不再是三角錐
    const ridge = (z, base, amp, col, seed, step) => { const R4 = S.rng(seed), sh = new THREE.Shape(), x0 = -90, x1 = L.W + 90; sh.moveTo(x0, base - 30); let ph = R4() * 6;
      for (let x = x0; x <= x1; x += step) { const y = base + amp * (0.55 * Math.sin(x * 0.045 + ph) + 0.3 * Math.sin(x * 0.11 + ph * 2) + 0.15 * Math.sin(x * 0.27 + ph * 3)); sh.lineTo(x, y); }
      sh.lineTo(x1, base - 30); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, fog: false })); m.position.z = z; root.add(m); };
    ridge(-118, ground + 9, 4.5, S.mix(S.mix(mood.hill[1], '#7f9fb8', 0.5), mood.sky[1], 0.62), 3, 3);   // 越遠越偏天空的藍（空氣感），不要灰
    ridge(-104, ground + 6, 3.5, S.mix(S.mix(mood.hill[1], '#7f9fb8', 0.35), mood.sky[1], 0.42), 5, 2.5);
    ridge(-92, ground + 3.5, 2.5, S.mix(mood.hill[1], mood.sky[1], 0.25), 8, 2);
  }

  // 柔和的地面陰影（接觸陰影）：放射漸層貼圖，不參與光照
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
        box(0.06, 0.24, 0.04, iron, x - 0.18, yb + 0.72, zf + 0.02, g, false); box(0.22, 0.03, 0.03, iron, x - 0.08, yb + 0.82, zf + 0.1, g, false);
        const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.2, 6), glow); lg.position.set(x, yb + 0.68, zf + 0.12); g.add(lg); const lc = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 6), iron); lc.position.set(x, yb + 0.82, zf + 0.12); g.add(lc);
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffd28a', transparent: true, opacity: 0.55, depthWrite: false })); halo.position.set(x, yb + 0.66, zf + 0.03); g.add(halo); }
      else if (kind === 3) {   // 石雕排水口＋往下的水痕
        box(0.26, 0.12, 0.22, stoneD, x, yb + 0.8, zf + 0.1, g); const st = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.4), new THREE.MeshBasicMaterial({ color: '#4f6a5a', transparent: true, opacity: 0.16, depthWrite: false })); st.position.set(x, yb + 0.05, zf + 0.012); g.add(st); }
      else {   // 長布旗（同心圓紋，原創）
        box(0.56, 0.04, 0.04, M('#5a4030'), x, yb + 0.98, zf + 0.06, g, false); const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.25), new THREE.MeshLambertMaterial({ map: bannerTex[(c + r) % 3], side: THREE.DoubleSide, transparent: true, alphaTest: 0.5 })); bn.position.set(x, yb + 0.34, zf + 0.05); g.add(bn); } };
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
      const k = plain ? 'vc' + (mt.flatShading ? 'f' : '') + (o.castShadow ? 's' : '') : mt.uuid + (o.castShadow ? 's' : '');
      if (!bins.has(k)) bins.set(k, { mat: plain ? (vcMats[k] || (vcMats[k] = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: !!mt.flatShading }))) : mt, cast: o.castShadow, geos: [] });
      let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (plain) { const n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = mt.color.r; col[i * 3 + 1] = mt.color.g; col[i * 3 + 2] = mt.color.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
      bins.get(k).geos.push(g); old.push(o); });
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    group.clear();
    for (const b of bins.values()) { const m = new THREE.Mesh(mergeGeos(THREE, b.geos), b.mat); m.castShadow = b.cast; m.receiveShadow = true; group.add(m); }
    for (const [o, p, sc] of keep) { o.position.copy(p); o.scale.copy(sc); group.add(o); }   // 光暈、太陽是 Sprite，不併
  }

  function buildProps(root, L, at) {
    const P = {};
    // 終點：一欄寬、一路砌到最上面的城牆＋拱門木門＋小雨簷＋燈籠
    if (L.doorX >= 0) {
      const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows), base = -r1 - 1, x = L.doorX;
      const g = new THREE.Group(); root.add(g);
      const wallH = (r1 + 1) + 2; // 到天花板以上
      const tt = stoneTex.clone(); tt.repeat.set(0.5, (wallH) / 2); tt.needsUpdate = true; const wm = new THREE.MeshLambertMaterial({ map: tt, color: '#efe0c4' });
      const tower = box(1, wallH, Z_FRONT - Z_BACK + 0.2, wm, x + 0.5, base + wallH / 2, (Z_FRONT + Z_BACK) / 2, g);
      const dh = Math.min(2.3, r1 - r0 + 1 - 0.2), dw = 0.74;
      const arch = new THREE.Shape(); arch.moveTo(-dw / 2, 0); arch.lineTo(-dw / 2, dh - dw / 2); arch.absarc(0, dh - dw / 2, dw / 2, Math.PI, 0, true); arch.lineTo(dw / 2, 0); arch.closePath();
      const doorMesh = new THREE.Mesh(new THREE.ShapeGeometry(arch, 16), M('#7a4f2e', { side: THREE.DoubleSide })); doorMesh.position.set(x + 0.5, base, Z_FRONT + 0.21); g.add(doorMesh);   // 門板在門框前面；拱形是順時針畫的，背面也要畫
      const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(arch, { depth: 0.08, bevelEnabled: false }), M('#e6d3ab')); frame.scale.set(1.18, 1.08, 1); frame.position.set(x + 0.5, base, Z_FRONT + 0.1); g.add(frame);
      doorMesh.renderOrder = 2;
      for (const k of [-1, 1]) box(0.04, dh * 0.8, 0.02, M('#4a3020'), x + 0.5 + k * 0.12, base + dh * 0.42, Z_FRONT + 0.23, g, false);
      const cg = new THREE.Group(); cg.position.set(x + 0.5, base + dh + 0.12, Z_FRONT + 0.3); g.add(cg); tiledRoof(cg, 0.86, 0.36, 0.22, '#b54d3c', M('#d8c39a'), 0);   // 門上小雨簷也用筒瓦，跟街屋一致
      lantern(g, x - 0.15, base + dh + 0.05, Z_FRONT + 0.2, 0.8);
      g.updateMatrixWorld(true); solidObj('門樓', g);
      P.door = { g, doorMesh, base, dh };
    }
    if (L.lever) {   // 開關：石座＋黃銅拉桿
      const g = new THREE.Group(); g.position.set(L.lever.x + 0.5, -L.lever.y - 1, 0); root.add(g);
      box(0.7, 0.28, 0.6, M('#b8996e'), 0, 0.14, 0, g);
      const arm = new THREE.Group(); arm.position.y = 0.26; g.add(arm); const rod = box(0.06, 0.6, 0.06, M('#c9a14a'), 0, 0.3, 0, arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M('#e8453c')); knob.position.y = 0.62; arm.add(knob);
      g.updateMatrixWorld(true); solidObj('開關', g);
      P.lever = { g, arm };
    }
    if (L.check) { const lt = lantern(root, L.check.x + 0.5, -L.check.y - 0.1, -0.5, 1.4); lt.updateMatrixWorld(true); solidObj('存檔路燈', lt); }
    if (L.ladder.length) {   // 繩梯：放下來之前收在上面的木箱
      const g = new THREE.Group(); root.add(g); P.ladder = { g, rungs: [] };
      const xs = L.ladder.map((q) => q.c), ys = L.ladder.map((q) => q.r), c0 = Math.min(...xs), r0 = Math.min(...ys), r1 = Math.max(...ys);
      const cx = Math.max(...xs), cw = cx + 1; let topR = 1; while (topR < L.H && !at(cw, topR)) topR++;   // 繩梯掛在貼牆那一欄；木箱放在牆頂上（以前用最左邊那欄算，木箱浮在牆外半空）
      box(0.6, 0.36, 0.5, M('#8a5a3a'), cw + 0.45, -topR + 0.18, -0.9, g); box(0.5, 0.14, 0.14, M('#c9a879'), cw + 0.45, -topR + 0.43, -0.9, g); blob(g, cw + 0.45, -topR + 0.012, -0.9, 0.9, 0.35);
      for (let r = topR; r <= r1; r++) { const rung = box(0.8, 0.06, 0.08, M('#a87a4a'), cx + 0.5, -r - 0.5, 0.2, g, false); rung.visible = false; P.ladder.rungs.push(rung); }
      const ropes = [-1, 1].map((k) => { const m = box(0.04, r1 - topR + 1, 0.04, M('#c9a879'), cx + 0.5 + k * 0.38, -(topR + r1 + 1) / 2, 0.2, g, false); m.visible = false; return m; }); P.ladder.ropes = ropes;
    }
    P.boulders = L.boulders.map((b) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), M('#9a9488', { flatShading: true })); m.scale.set(b.w * 0.55, b.h * 0.52, 0.9); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; });
    if (L.boat) {
      const B = L.boat, g = new THREE.Group(); root.add(g);
      const hull = new THREE.Shape(); hull.moveTo(0, 0); hull.lineTo(B.w, 0); hull.lineTo(B.w + 0.35, 0.55); hull.lineTo(-0.35, 0.55); hull.closePath();
      const hm = new THREE.Mesh(new THREE.ExtrudeGeometry(hull, { depth: 1.6, bevelEnabled: false }), M('#8a5a3a')); hm.position.set(0, -0.55, -0.8); hm.castShadow = true; g.add(hm);
      box(B.w + 0.5, 0.06, 1.5, M('#c9a879'), B.w / 2, 0.02, 0, g);
      const mast = box(0.08, 2.4, 0.08, M('#7a4f2e'), B.w - 0.4, 1.2, -0.3, g); const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), new THREE.MeshLambertMaterial({ color: '#e8453c', side: THREE.DoubleSide })); flag.position.set(B.w - 0.8, 2.1, -0.3); g.add(flag);
      P.boat = g;
      // 水面（只在缺口）
      let c0 = L.W, c1 = -1; for (let c = 0; c < L.W; c++) if (!at(c, 12)) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); }
      if (c1 >= 0) { const wtr = new THREE.Mesh(new THREE.BoxGeometry(c1 - c0 + 1, 2.4, Z_FRONT - Z_BACK + 4), new THREE.MeshLambertMaterial({ color: '#4fa3ad', transparent: true, opacity: 0.88 })); wtr.position.set((c0 + c1 + 1) / 2, -12.45 - 1.2, (Z_FRONT + Z_BACK) / 2); root.add(wtr); }
    }
    if (L.gate.length) { P.gate = L.gate.map((q) => box(0.9, 1, 0.3, M('#8a5a3a'), q.c + 0.5, -q.r - 0.5, 0.1, root)); }
    P.pans = [...L.panL, ...L.panR].map((z) => box(0.96, 0.12, 1.2, M('#e8b04a'), z.x + 0.5, -z.y - 1 - 0.06, 0, root));
    // 心燈
    const lamp = new THREE.Group(); root.add(lamp); box(0.05, 0.12, 0.05, M('#5a3f28'), 0, 0.55, 0, lamp, false);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 12), new THREE.MeshLambertMaterial({ color: '#e8453c', emissive: '#a02010', emissiveIntensity: 0.35 })); body.position.y = 0.28; body.castShadow = true; lamp.add(body);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); core.position.set(0, 0.28, 0.12); lamp.add(core);
    for (const y of [0.06, 0.5]) box(0.36, 0.05, 0.36, M('#5a3f28'), 0, y, 0, lamp, false);
    const glow = new THREE.PointLight('#ffc870', low ? 0 : 1.2, 4.5, 2); glow.position.y = 0.3; lamp.add(glow);
    P.lamp = lamp;
    return P;
  }

  // ── 人偶：群島的豆子人偶（同一條輪廓）＋座位色頭帶＋描邊 ──
  const personGeo = new THREE.LatheGeometry(PERSON_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const limbGeo = new THREE.CapsuleGeometry(0.075, 0.18, 4, 8), legGeo = new THREE.CapsuleGeometry(0.09, 0.08, 4, 8), dotGeo = new THREE.SphereGeometry(1, 10, 8);
  const smileGeo = new THREE.TorusGeometry(0.1, 0.018, 6, 12, Math.PI), bandGeo = new THREE.TorusGeometry(0.47, 0.055, 6, 28);
  const ink = new THREE.MeshBasicMaterial({ color: '#1f1a1a' }), blush = new THREE.MeshBasicMaterial({ color: '#f4a9b5' });
  function makeDoll(col) {
    const root = new THREE.Group(), g = new THREE.Group(); root.add(g); const k = 0.8 / 1.42; g.scale.setScalar(k);
    const body = new THREE.MeshToonMaterial({ color: new THREE.Color(S.mix(col, '#ffffff', 0.42)), gradientMap: toonGrad });
    const m = (geo, mat, x, y, z, p = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); p.add(o); return o; };
    m(personGeo, body, 0, 0, 0).castShadow = true;
    const ol = m(personGeo, new THREE.MeshBasicMaterial({ color: S.shade(col, 0.5), side: THREE.BackSide }), 0, -0.01, 0); ol.scale.set(1.06, 1.03, 1.06);
    const legs = [-1, 1].map((sx) => { const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.2, 0.02); g.add(hip); m(legGeo, new THREE.MeshToonMaterial({ color: S.shade(col, 0.85), gradientMap: toonGrad }), 0, -0.1, 0, hip); return hip; });
    const arms = [-1, 1].map((sx) => { const sh = new THREE.Group(); sh.position.set(sx * 0.33, 0.6, 0); sh.rotation.z = sx * 0.5; g.add(sh); m(limbGeo, body, 0, -0.14, 0, sh); return sh; });
    for (const sx of [-1, 1]) { const e = m(dotGeo, ink, sx * 0.15, 0.99, 0.47); e.scale.set(0.055, 0.08, 0.03); const b = m(dotGeo, blush, sx * 0.3, 0.87, 0.41); b.scale.set(0.065, 0.04, 0.02); }
    const sm = m(smileGeo, ink, 0, 0.9, 0.49); sm.rotation.z = Math.PI;
    const band = m(bandGeo, new THREE.MeshToonMaterial({ color: col, gradientMap: toonGrad }), 0, 1.14, 0); band.rotation.x = Math.PI / 2; band.scale.set(1, 1, 0.9);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; root.add(ring); blob(root, 0, 0.012, 0.02, 0.7, 0.3);   // 腳下柔和的接觸陰影
    root.userData = { g, legs, arms, ring };
    return root;
  }

  // ── 鏡頭：跟 2D 版同一套取景（大家在一起時拉近；散開才拉遠，最遠 9 格高）──
  const NEAR_H = 5.8, FAR_H = 9, PITCH = 0.15;   // 俯角約 9°
  let cam = { x: 10, y: -10, h: NEAR_H, set: false }, locked = null;   // locked：檢查用，把鏡頭釘在某處
  function frame(L) {
    const ps = G.players.length ? G.players : [{ x: G.camX, w: 0, y: 8, h: 0.8 }];
    let lo = Infinity, hi = -Infinity, ylo = Infinity, yhi = -Infinity;
    for (const p of ps) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x + (p.w || 0)); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y + (p.h || 0.8)); }
    const asp = W / H, wantH = Math.max(NEAR_H, Math.min(FAR_H, Math.max((hi - lo + 4) / asp, yhi - ylo + 3.4)));
    const cx = (lo + hi) / 2, cy = -((ylo + yhi) / 2 - 0.6);
    if (!cam.set) { cam = { x: cx, y: cy, h: wantH, set: true }; }
    if (locked) Object.assign(cam, locked); else { cam.x += (cx - cam.x) * 0.08; cam.y += (cy - cam.y) * 0.08; cam.h += (wantH - cam.h) * 0.05; }
    const vw = cam.h * asp; cam.x = Math.max(vw / 2 - 0.5, Math.min(L.W - vw / 2 + 0.5, cam.x));
    cam.y = Math.max(-L.H + cam.h / 2, Math.min(-cam.h / 2 + 0.2, cam.y));
    const fov = camera.fov * Math.PI / 180, d = cam.h / 2 / Math.tan(fov / 2);
    camera.position.set(cam.x, cam.y + Math.sin(PITCH) * d + 0.4, Math.cos(PITCH) * d);
    camera.lookAt(cam.x, cam.y + 0.4, 0);
    if (built) { built.sun.position.set(cam.x - 12, cam.y + 20, 16); built.sun.target.position.set(cam.x, cam.y, 0); }
  }

  const proj = new THREE.Vector3();
  function toScreen(x, y, z = 0) { proj.set(x, y, z).project(camera); return [(proj.x + 1) / 2 * W, (1 - proj.y) / 2 * H]; }

  function draw(t, phase) {
    const L = G.L;
    if (!L) { if (ov) ov.clearRect(0, 0, W, H); R.setClearColor('#bfe3f2'); R.clear(); return; }
    if (!built || built.L !== L) build(L, G.level);
    frame(L);
    const P = built.props;
    // 機關狀態
    if (P.door) { P.door.doorMesh.visible = !G.doorOpen; }
    if (P.lever) P.lever.arm.rotation.z = L.lever.on ? -0.7 : 0.7;
    if (P.ladder) { const on = G.ladderOn; P.ladder.rungs.forEach((m) => (m.visible = on)); P.ladder.ropes.forEach((m) => (m.visible = on)); }
    P.boulders.forEach((m, i) => { const b = L.boulders[i]; m.position.set(b.x + b.w / 2, -b.y - b.h / 2, 0); m.rotation.z = -b.x * 0.6; });
    if (P.boat) P.boat.position.set(L.boat.x, -L.boat.y, 0);
    if (P.gate) P.gate.forEach((m) => (m.visible = !G.gateOpen));
    const lp = G.lamp; if (lp) { const h = lp.holder != null ? G.players.find((q) => q.id === lp.holder) : null; P.lamp.visible = !lp.gone;
      if (h) P.lamp.position.set(h.x + h.w / 2, -h.y + 0.12 + Math.sin(t * 4) * 0.03, 0.05); else P.lamp.position.set(lp.x + lp.w / 2, -lp.y - lp.h, 0); }
    // 人偶
    const seen = new Set();
    for (const p of G.players) {
      seen.add(p.id); let d = built.dolls.get(p.id);
      if (!d) { d = makeDoll(colorOf(p.id) || p.color || '#e8453c'); built.root.add(d); built.dolls.set(p.id, d); }
      const u = d.userData, moving = Math.abs(p.dx || 0) > 0.001 && p.ground, sw = moving ? Math.sin(t * 14) : 0;
      d.position.set(p.x + p.w / 2, -(p.y + p.h), 0); d.rotation.y = (p.face || 1) * 0.35;
      u.legs[0].rotation.x = sw * 0.7; u.legs[1].rotation.x = -sw * 0.7;
      const onMe = G.players.some((q) => q !== p && q.ground && q.ground.ref === p);
      u.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.z = p.lamp ? s * 2.6 : onMe ? s * 2.3 : !p.ground ? s * 1.4 : s * 0.5; a.rotation.x = moving ? -s * sw * 0.6 : 0; });
      u.g.position.y = moving ? Math.abs(Math.cos(t * 14)) * 0.03 : 0; u.ring.visible = !!p.ground;
      d.visible = !p.inDoor; d.traverse((o) => { if (o.material && 'opacity' in o.material && o !== u.ring && !o.userData.blob) {   // 腳下陰影是共用材質，不能跟著改成不透明
       o.material.transparent = isOff(p.id); o.material.opacity = isOff(p.id) ? 0.45 : 1; } });
    }
    for (const [id, d] of built.dolls) if (!seen.has(id)) { built.root.remove(d); built.dolls.delete(id); }
    R.render(scene, camera);
    if (ov) drawOverlay(t, L);
  }

  function drawOverlay(t, L) {
    ov.clearRect(0, 0, W, H);
    const fs = Math.max(13, H / 8 * 0.34);
    const labels = [];
    for (const p of G.players) { if (p.inDoor) continue; const nm = nameOf(p.id); if (!nm) continue;
      const carry = G.players.some((q) => q !== p && q.ground && q.ground.ref === p);   // 有人站在我頭上：名字移到我旁邊，不要蓋住上面那個人
      if (carry) { const [x, y] = toScreen(p.x - 0.05, -p.y - 0.25, 0); labels.push({ nm, x, y, col: colorOf(p.id) || p.color || '#e8453c', side: true }); continue; }
      const [x, y] = toScreen(p.x + p.w / 2, -p.y + (p.lamp ? 0.75 : 0.2), 0); labels.push({ nm, x, y, col: colorOf(p.id) || p.color || '#e8453c' }); }
    labels.sort((a, b) => a.x - b.x); for (let i = 1; i < labels.length; i++) { const a = labels[i - 1], b = labels[i]; if (Math.abs(a.x - b.x) < fs * 3 && Math.abs(a.y - b.y) < fs * 1.3) b.y = a.y - fs * 1.4; }
    ov.font = `800 ${fs}px sans-serif`; ov.textAlign = 'center'; ov.textBaseline = 'middle';
    for (const l of labels) { const w = ov.measureText(l.nm).width + fs * 0.9, h = fs * 1.45; if (l.side) { l.x -= w / 2; l.y += h / 2; } ov.fillStyle = '#ffffffee'; rr(ov, l.x - w / 2, l.y - h, w, h, h / 2); ov.fill(); ov.lineWidth = Math.max(2, fs * 0.14); ov.strokeStyle = l.col; ov.stroke(); ov.fillStyle = '#3a2a1c'; ov.fillText(l.nm, l.x, l.y - h / 2 + 1); }
    // 下一個目標：開關「踩這裡」、門「燈帶來這裡」
    const b = Math.sin(t * 5) * fs * 0.3;
    const point = (wx, wy, txt, col) => { const [x, y] = toScreen(wx, wy, Z_FRONT); if (x < 0 || x > W) return; ov.fillStyle = col; ov.beginPath(); ov.moveTo(x - fs * 0.7, y - fs * 1.4 + b); ov.lineTo(x + fs * 0.7, y - fs * 1.4 + b); ov.lineTo(x, y - fs * 0.3 + b); ov.closePath(); ov.fill(); ov.lineWidth = 3; ov.strokeStyle = '#fff'; ov.stroke(); ov.font = `800 ${fs}px sans-serif`; ov.lineWidth = Math.max(3, fs * 0.25); ov.strokeText(txt, x, y - fs * 2 + b); ov.fillText(txt, x, y - fs * 2 + b); };
    if (L.lever && !L.lever.on && !G.ladderOn) { const [lx] = toScreen(L.lever.x + 0.5, -L.lever.y, Z_FRONT);
      if (lx >= 0 && lx <= W) point(L.lever.x + 0.5, -L.lever.y - 0.2, '踩這裡', '#e8453c');
      else { const right = lx > W, ex = right ? W - fs * 1.2 : fs * 1.2, ey = H * 0.16; ov.fillStyle = '#e8453c'; ov.beginPath(); ov.moveTo(ex + (right ? fs : -fs), ey); ov.lineTo(ex, ey - fs * 0.8); ov.lineTo(ex, ey + fs * 0.8); ov.closePath(); ov.fill(); ov.lineWidth = Math.max(3, fs * 0.22); ov.strokeStyle = '#fff'; ov.textAlign = right ? 'right' : 'left'; ov.strokeText('開關在前面', ex + (right ? -fs * 0.4 : fs * 0.4), ey); ov.fillText('開關在前面', ex + (right ? -fs * 0.4 : fs * 0.4), ey); ov.textAlign = 'center'; } }
    const lp = G.lamp; if (!G.doorOpen && L.doorX >= 0 && lp && lp.holder != null && !lp.gone && P_door()) { const r1 = Math.max(...L.doorRows); point(L.doorX + 0.5, -r1 - 1 + Math.min(2.3, 2) + 0.7, '燈帶來這裡', '#e8a93a'); }
  }
  const P_door = () => !!(built && built.props.door);

  function stats() {   // 三角面數、繪製次數（估效能用）
    const info = R.info; return { triangles: info.render.triangles, calls: info.render.calls, geometries: info.memory.geometries, textures: info.memory.textures, solids: solids.length, overlaps: built ? built.overlaps : [] };
  }
  return {
    resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix(); R.setSize(w, h, false); },   // 疊字的 2D 畫布由呼叫端管大小和縮放
    draw, stats, scene, camera, get cam() { return cam; }, lock(c) { locked = c; },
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
