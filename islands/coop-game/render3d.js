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
  R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFSoftShadowMap;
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
    g.fillStyle = '#a88a68'; g.fillRect(0, 0, w, h);
    const rows = 5, rh = h / rows;
    for (let r = 0; r < rows; r++) { let x = -R2() * 60; while (x < w) { const sw = 70 + R2() * 90, c = cols[Math.floor(R2() * cols.length)];
      const pad = 5, x0 = x + pad, y0 = r * rh + pad, ww = sw - pad * 2, hh = rh - pad * 2;
      for (const ox of [-w, 0, w]) { g.fillStyle = S.shade(c, 0.78); rr(g, x0 + ox + 3, y0 + 3, ww, hh, 10); g.fill(); g.fillStyle = S.mix(c, '#fff6e0', 0.35); rr(g, x0 + ox - 1, y0 - 1, ww, hh, 10); g.fill(); g.fillStyle = c; rr(g, x0 + ox + 1, y0 + 1, ww - 2, hh - 2, 10); g.fill();
        if (R2() < 0.12) { g.strokeStyle = 'rgba(90,65,40,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + ox + ww * 0.4, y0); g.lineTo(x0 + ox + ww * 0.48, y0 + hh * 0.5); g.lineTo(x0 + ox + ww * 0.42, y0 + hh); g.stroke(); } }
      x += sw; } }
  }, true);
  const paverTex = tex(256, 256, (g, w, h) => {
    const R2 = S.rng(21); g.fillStyle = '#b8996e'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 4; c++) { const x = c * 64 + (r % 2) * 32, y = r * 64, col = S.mix(['#e3cfa6', '#dcc49a', '#e8d6b0', '#d6bd92'][Math.floor(R2() * 4)], '#f2e6c8', 0.2);
      for (const ox of [-w, 0, w]) { g.fillStyle = col; rr(g, x + ox + 3, y + 3, 58, 58, 6); g.fill(); g.fillStyle = 'rgba(255,250,235,0.35)'; g.fillRect(x + ox + 6, y + 5, 50, 4); } }
  }, true);
  stoneTex.repeat.set(0.5, 0.5); paverTex.repeat.set(1, 1);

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
    if (built) { scene.remove(built.root); built.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    mood = S.MOODS[((lv % S.MOODS.length) + S.MOODS.length) % S.MOODS.length];
    const root = new THREE.Group(); scene.add(root);
    const at = (c, r) => r >= 1 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];
    // 天空（漸層貼在背景）、霧
    scene.background = tex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); mood.sky.forEach((c, i) => gr.addColorStop([0, 0.45, 0.78, 1][i], c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    scene.fog = new THREE.Fog(new THREE.Color(S.mix(mood.haze, mood.sky[2], 0.4)), 26, 90);
    // 光：天光＋太陽（有影子）
    const hemi = new THREE.HemisphereLight(new THREE.Color(mood.sky[1]), new THREE.Color('#c9ad80'), 1.9); root.add(hemi);
    const sun = new THREE.DirectionalLight(new THREE.Color(mood.sun[2]), 2.7); sun.position.set(-14, 22, 18); sun.castShadow = !low;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 80; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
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
      if (RV() < 0.22) { const n = 2 + Math.floor(RV() * 4), vx = c + 0.2 + RV() * 0.6; for (let q = 0; q < n; q++) vines.push([vx + Math.sin(q) * 0.04, -r - 0.2 - q * 0.14, Z_FRONT + 0.06]); }
    }
    const merged = (list, geoFn, mat, cast = true) => { if (!list.length) return; const geos = list.map((a) => { const g = geoFn(a); return g; }); const g = mergeGeos(THREE, geos); const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; root.add(m); };
    merged(trims, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#e8d6b0'));
    merged(parapet, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#dcc49a'));
    merged(grass, ([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), M('#8fbf55'), false);
    merged(vines, ([x, y, z]) => new THREE.IcosahedronGeometry(0.07, 0).translate(x, y, z), M('#5f9a3e'), false);
    // 草叢、小花（頂面後半，合併）
    const bushes = [], flowers = [];
    for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) if (at(c, r) && !at(c, r - 1) && RV() < 0.28) { const x = c + 0.2 + RV() * 0.6, z = Z_BACK + 0.25 + RV() * 0.35, s = 0.16 + RV() * 0.1; bushes.push([x, -r + s * 0.6, z, s]); if (RV() < 0.6) for (let q = 0; q < 3; q++) flowers.push([x + (RV() - 0.5) * s * 1.4, -r + s * 1.05 + RV() * 0.05, z + s * 0.5]); }
    merged(bushes, ([x, y, z, s]) => new THREE.IcosahedronGeometry(s, 1).scale(1.3, 0.8, 1).translate(x, y, z), M('#6fa743', { flatShading: true }), true);
    merged(flowers, ([x, y, z]) => new THREE.IcosahedronGeometry(0.035, 0).translate(x, y, z), M(['#ffffff', '#ffd24a', '#ff8fb8'][lv % 3]), false);
    // 後排街屋（在台階後面、地面那一列上；一棟一棟不一樣）＋山坡上的山城＋燈塔
    const town = new THREE.Group(); root.add(town); buildTown(town, L, lv); bake(town);   // 街屋、山城、燈塔都不會動：同一種材質併成一個網格，繪製次數少很多
    // 機關
    const props = buildProps(root, L, at);
    // 人偶
    const dolls = new Map();
    built = { root, L, lv, sun, props, dolls, at };
    return built;
  }

  function buildTown(root, L, lv) {
    const RT = S.rng(31 + lv), wallCols = ['#f4ead8', '#efe2c8', '#f6eedf', '#eadcc2', '#f1e0c0'], roofCols = ['#c4583f', '#b54d3c', '#cf6a48', '#a9493a'], shutter = ['#5d8aa8', '#6f9a6a', '#8c6a4a', '#5f7f9a'];
    const ground = -12, zb = Z_BACK - 4.2;   // 街屋退到台階後面一條街的距離，透視自然變小
    const winMat = new THREE.MeshLambertMaterial({ color: mood.dusk > 0.8 ? '#ffd98a' : '#5b6f86', emissive: mood.dusk > 0.8 ? '#ffb64a' : '#000000', emissiveIntensity: mood.dusk > 0.8 ? 0.6 : 0 });
    for (let x = -12; x < L.W + 12;) {
      const w = 1.9 + RT() * 1.7, d = 1.8 + RT() * 1.0, floors = RT() < 0.45 ? 2 : 1, FH = 1.55, h = floors * FH + 0.3, z = zb - d / 2 - RT() * 1.4;
      const g = new THREE.Group(); g.position.set(x + w / 2, ground, z); root.add(g);
      const wall = M(wallCols[Math.floor(RT() * wallCols.length)]);
      box(w, h, d, wall, 0, h / 2, 0, g);
      box(w + 0.06, 0.25, d + 0.06, M('#c9a879'), 0, 0.12, 0, g);   // 石砌牆腳
      const roof = gableRoof(w, d, 0.8 + RT() * 0.45, M(roofCols[Math.floor(RT() * roofCols.length)])); roof.position.set(0, h, 0); g.add(roof);
      if (RT() < 0.7) box(0.28, 0.8, 0.28, M('#a2553f'), (RT() - 0.5) * w * 0.6, h + 0.7, -d * 0.15, g);   // 煙囪
      const sh = M(shutter[Math.floor(RT() * shutter.length)]);
      for (let f = 0; f < floors; f++) for (let k = 0; k < Math.max(1, Math.floor(w / 1.3)); k++) {
        const nk = Math.max(1, Math.floor(w / 1.3)), wx = nk === 1 ? 0 : -w / 2 + 0.6 + k * ((w - 1.2) / (nk - 1)), wy = 0.85 + f * FH;
        if (f === 0 && k === 0 && RT() < 0.8) { box(0.55, 1.05, 0.06, M('#8a5a3a'), wx, 0.55, d / 2 + 0.03, g); continue; }   // 木門
        box(0.42, 0.55, 0.05, winMat, wx, wy, d / 2 + 0.03, g, false);
        box(0.14, 0.57, 0.04, sh, wx - 0.29, wy, d / 2 + 0.05, g, false); box(0.14, 0.57, 0.04, sh, wx + 0.29, wy, d / 2 + 0.05, g, false);
        if (RT() < 0.5) { box(0.5, 0.1, 0.14, M('#8a5a3a'), wx, wy - 0.33, d / 2 + 0.1, g, false); box(0.44, 0.08, 0.1, M(['#e86a8a', '#ffd24a', '#ffffff'][k % 3]), wx, wy - 0.25, d / 2 + 0.12, g, false); }   // 花箱
      }
      if (RT() < 0.3) { const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.06, 0.6), M(RT() < 0.5 ? '#c0473a' : '#3b7fa8')); aw.position.set(0, 1.45, d / 2 + 0.3); aw.rotation.x = 0.35; g.add(aw); }
      // 屋間的圓樹
      if (RT() < 0.55) { const tx = x + w + 0.4, tr = new THREE.Group(); tr.position.set(tx, ground, z + d * 0.3); root.add(tr); box(0.14, 1.0, 0.14, M('#7a5434'), 0, 0.5, 0, tr); const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + RT() * 0.3, 1), M(S.mix('#7fae4a', mood.hill[0], 0.3), { flatShading: true })); crown.position.y = 1.55; crown.castShadow = true; tr.add(crown); }
      x += w + 0.6 + RT() * 1.2;
    }
    // 街道（台階後面的石板路，一路到街屋門口）、街屋後面的草地
    const street = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 60, 9), new THREE.MeshLambertMaterial({ map: paverTex.clone(), color: '#e9dcc0' })); street.material.map.repeat.set((L.W + 60) / 1.6, 9 / 1.6); street.material.map.needsUpdate = true;
    street.rotation.x = -Math.PI / 2; street.position.set(L.W / 2, ground - 0.01, Z_BACK - 4.5); street.receiveShadow = true; root.add(street);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(L.W + 140, 60), M(S.mix(mood.hill[0], '#9fc06a', 0.4))); lawn.rotation.x = -Math.PI / 2; lawn.position.set(L.W / 2, ground - 0.03, Z_BACK - 38); root.add(lawn);
    // 山坡和山城（很遠、被霧蓋）
    const hillMat = M(mood.hill[0], { flatShading: true }), hill2 = M(mood.hill[1], { flatShading: true });
    const hills = [];
    for (let i = -1; i < 4; i++) { const R0 = 22 + (i % 2 ? 6 : 0), hl = { x: i * 26 + 4, y: ground - 1, z: -50 - (i % 2 ? 8 : 0), rx: R0, ry: R0 * 0.27, rz: R0 * 0.6 }; hills.push(hl);
      const hm = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? hill2 : hillMat); hm.scale.set(hl.rx, hl.ry, hl.rz); hm.position.set(hl.x, hl.y, hl.z); root.add(hm); }
    const hillY = (x, z) => { let y = ground; for (const h of hills) { const q = 1 - ((x - h.x) / h.rx) ** 2 - ((z - h.z) / h.rz) ** 2; if (q > 0) y = Math.max(y, h.y + h.ry * Math.sqrt(q)); } return y; };
    const RH = S.rng(77);   // 山城：房子貼著山坡一層一層往上蓋（不再浮在半空）
    for (let k = 0; k < 46; k++) { const hx = -10 + RH() * 76, hz = -38 - RH() * 9, hy = hillY(hx, hz); if (hy < ground + 0.8) continue;
      const hg = new THREE.Group(); hg.position.set(hx, hy - 0.3, hz); root.add(hg); box(1.3, 1.2, 1.1, M(wallCols[k % 5]), 0, 0.6, 0, hg, false); const rf = gableRoof(1.3, 1.1, 0.55, M(roofCols[k % 4])); rf.position.y = 1.2; rf.castShadow = false; hg.add(rf); }
    // 山頂燈塔（地標，燈燈相傳）：立在離鏡頭最近那座山的坡頂
    const lx = L.W * 0.42, lz = -42, lhY = hillY(lx, lz);
    const lh = new THREE.Group(); lh.position.set(lx, lhY - 0.2, lz); lh.scale.setScalar(0.75); root.add(lh);
    box(2.4, 0.5, 2.4, M('#c9a879'), 0, 0.25, 0, lh, false);
    for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.75 - i * 0.07, 0.8 - i * 0.07, 1.2, 12), M(i % 2 ? '#c0473a' : '#f4ead8')); seg.position.y = 1.1 + i * 1.2; lh.add(seg); }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 8), new THREE.MeshBasicMaterial({ color: '#ffe2a0' })); lamp.position.y = 6.8; lh.add(lamp);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff0c0', transparent: true, opacity: 0.35, depthWrite: false })); halo.position.y = 6.8; lh.add(halo);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 8), M('#8f3c30')); cap.position.y = 7.45; lh.add(cap);
    // 雲和太陽（跟 2D 版同一個天空：白雲慢慢飄）
    const RC = S.rng(9 + lv), puffs = [];
    for (let k = 0; k < 9; k++) { const cx = -30 + k * 14 + RC() * 8, cy = ground + 9 + RC() * 4, cz = -80 - RC() * 10; for (let q = 0; q < 5; q++) puffs.push([cx + (q - 2) * 1.6 + RC(), cy + Math.sin(q / 4 * Math.PI) * 1.3, cz, 1.4 + Math.sin(q / 4 * Math.PI) * 1.2]); }
    const cg = mergeGeos(THREE, puffs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 1).scale(1.3, 0.85, 0.6).translate(x, y, z)));
    root.add(new THREE.Mesh(cg, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#e8eef4', emissiveIntensity: 0.55, fog: false, flatShading: true })));
    const sunD = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false })); sunD.position.set(-6, ground + 13, -95); root.add(sunD);
    const sunH = new THREE.Mesh(new THREE.CircleGeometry(7, 24), new THREE.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.25, fog: false, depthWrite: false })); sunH.position.set(-6, ground + 13, -95.1); root.add(sunH);
    // 遠山
    const farMat = M(S.mix(mood.far, mood.haze, 0.3), { flatShading: true });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(14 + (i % 3) * 5, 14 + (i % 2) * 6, 5), farMat); m.position.set(-20 + i * 18, ground + 3, -78); root.add(m); }
  }

  function bake(group) {
    group.updateMatrixWorld(true); const bins = new Map(), old = [];
    group.traverse((o) => { if (!o.isMesh) return; const k = o.material.uuid + (o.castShadow ? 's' : ''); if (!bins.has(k)) bins.set(k, { mat: o.material, cast: o.castShadow, geos: [] }); const g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); bins.get(k).geos.push(g); old.push(o); });
    for (const o of old) { o.parent.remove(o); o.geometry.dispose(); }
    group.clear();
    for (const b of bins.values()) { const m = new THREE.Mesh(mergeGeos(THREE, b.geos), b.mat); m.castShadow = b.cast; m.receiveShadow = true; group.add(m); }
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
      const canopy = gableRoof(1.1, 0.5, 0.25, M('#b54d3c')); canopy.position.set(x + 0.5, base + dh + 0.25, Z_FRONT + 0.28); g.add(canopy);
      lantern(g, x - 0.15, base + dh + 0.05, Z_FRONT + 0.2, 0.8);
      P.door = { g, doorMesh, base, dh };
    }
    if (L.lever) {   // 開關：石座＋黃銅拉桿
      const g = new THREE.Group(); g.position.set(L.lever.x + 0.5, -L.lever.y - 1, 0); root.add(g);
      box(0.7, 0.28, 0.6, M('#b8996e'), 0, 0.14, 0, g);
      const arm = new THREE.Group(); arm.position.y = 0.26; g.add(arm); const rod = box(0.06, 0.6, 0.06, M('#c9a14a'), 0, 0.3, 0, arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), M('#e8453c')); knob.position.y = 0.62; arm.add(knob);
      P.lever = { g, arm };
    }
    if (L.check) lantern(root, L.check.x + 0.5, -L.check.y - 0.1, -0.5, 1.4);
    if (L.ladder.length) {   // 繩梯：放下來之前收在上面的木箱
      const g = new THREE.Group(); root.add(g); P.ladder = { g, rungs: [] };
      const xs = L.ladder.map((q) => q.c), ys = L.ladder.map((q) => q.r), c0 = Math.min(...xs), r0 = Math.min(...ys), r1 = Math.max(...ys);
      box(0.6, 0.36, 0.5, M('#8a5a3a'), c0 + 1.45, -r0 + 0.18, -0.9, g); box(0.5, 0.14, 0.14, M('#c9a879'), c0 + 1.45, -r0 + 0.43, -0.9, g);   // 收好的繩梯放在牆頂的小木箱上（以前擺在牆腳，跟疊羅漢的人撞在一起）
      for (let r = r0; r <= r1; r++) { const rung = box(0.8, 0.06, 0.08, M('#a87a4a'), c0 + 0.5, -r - 0.5, 0.2, g, false); rung.visible = false; P.ladder.rungs.push(rung); }
      const ropes = [-1, 1].map((k) => { const m = box(0.04, r1 - r0 + 1, 0.04, M('#c9a879'), c0 + 0.5 + k * 0.38, -(r0 + r1 + 1) / 2, 0.2, g, false); m.visible = false; return m; }); P.ladder.ropes = ropes;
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
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.46, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; root.add(ring);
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
      d.visible = !p.inDoor; d.traverse((o) => { if (o.material && 'opacity' in o.material && o !== u.ring) { o.material.transparent = isOff(p.id); o.material.opacity = isOff(p.id) ? 0.45 : 1; } });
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
    const info = R.info; return { triangles: info.render.triangles, calls: info.render.calls, geometries: info.memory.geometries, textures: info.memory.textures };
  }
  return {
    resize(w, h) { W = w; H = h; camera.aspect = w / h; camera.updateProjectionMatrix(); R.setSize(w, h, false); },   // 疊字的 2D 畫布由呼叫端管大小和縮放
    draw, stats, scene, camera, get cam() { return cam; }, lock(c) { locked = c; },
  };
}

function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function mergeGeos(THREE, geos) {   // 簡單合併（只要 position、normal、uv），省掉一個依賴
  let n = 0, ni = 0; for (const g of geos) { const gg = g.index ? g : g; n += gg.attributes.position.count; ni += gg.index ? gg.index.count : gg.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(ni); let o = 0, oi = 0;
  for (const g of geos) { const p = g.attributes.position, q = g.attributes.normal, u = g.attributes.uv; pos.set(p.array, o * 3); if (q) nor.set(q.array, o * 3); if (u) uv.set(u.array, o * 2);
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o; oi += g.index.count; } else { for (let i = 0; i < p.count; i++) idx[oi + i] = o + i; oi += p.count; } o += p.count; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
