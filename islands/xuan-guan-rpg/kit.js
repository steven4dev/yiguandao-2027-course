/* ═══════════════════════════════════════════════════════════════
   玄關錄共用模型 kit.js：玄關錄遊戲（xuan-guan-rpg/index.html）和全真群島上的玄關錄島都用這一份，
   遊戲這邊改模型，群島的島下次載入就跟著變（跟全真道院的 temple-kit.js 同一個做法）。
   放在這裡的：建模小工具、合併網格、屋頂與燈籠、攤位與小物、凡聖界門、渡劫台、燈柱與燈籠串、玄關石碑、
             主角人偶與孝光拂塵、樹、七種心魔的身體與姿勢。
   xgKit(THREE, env)：env.root 是預設的父物件（遊戲傳 scene，群島傳島上的群組）；
   env.ANIM、col、rectCol、FLOORS、spark、rnd、speed 是遊戲的每格動畫、碰撞、地板高度、火星、亂數和主角速度，群島不傳就用空的；
   env.noLabels：不顯示浮在物件上的字（群島的島有自己的標籤）。
   ═══════════════════════════════════════════════════════════════ */
export function xgKit(THREE, env = {}) {
const scene = env.root, ANIM = env.ANIM || [], FLOORS = env.FLOORS || [];
const NOP = () => ({ on: true });
const col = env.col || NOP, rectCol = env.rectCol || NOP, spark = env.spark || (() => {}), rnd = env.rnd || Math.random, speed = env.speed || (() => 0);
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Noto Serif TC","Songti TC",serif';
const GEN = (g) => (g === 'k' || g === 'q' || g === 'n' ? g : 'n');
const toWorld = (g, lx, lz) => { const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [g.position.x + lx * c + lz * s, g.position.z - lx * s + lz * c]; };   // 建物座標→世界座標（跟遊戲的同一個算法）
const wallCol = (g, lx, lz, hw, hd, only) => { const [wx, wz] = toWorld(g, lx, lz); return rectCol(wx, wz, hw, hd, g.rotation.y, only); };
const postCol = (g, lx, lz, r) => { const [wx, wz] = toWorld(g, lx, lz); return col(wx, wz, r); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const texOf = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
function radialTex(stops, s = 128) { const c = mk(s, s), g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, s, s); return texOf(c); }
const TX = {
  glow: radialTex([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.7)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]),
  ring: radialTex([[0, 'rgba(255,255,255,0)'], [0.76, 'rgba(255,255,255,0)'], [0.88, 'rgba(255,255,255,1)'], [0.95, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']], 256),
  shadow: radialTex([[0, 'rgba(0,0,0,.55)'], [0.6, 'rgba(0,0,0,.28)'], [1, 'rgba(0,0,0,0)']], 64),
  pillar: (() => { const c = mk(8, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 8, 256); return texOf(c); })(),
  cloud: (() => { const c = mk(256, 128), g = c.getContext('2d'); for (const [x, y, r] of [[70, 76, 40], [110, 60, 50], [150, 66, 46], [190, 80, 34], [126, 84, 44]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); } return texOf(c); })(),
};
const addMat = (map, color = '#fff', o = {}) => new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
const spriteMat = (map, color = '#fff', o = {}) => new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
const GLOWS = [];
function glow(color, size, x, y, z, parent = scene, op = 1) {
  const s = new THREE.Sprite(spriteMat(TX.glow, color, { opacity: op })); s.scale.setScalar(size); s.position.set(x, y, z); s.userData = { base: size, op, ph: rnd() * 9 }; parent.add(s); return s;
}
const flick = (s, amt = 0.12) => { GLOWS.push({ s, amt }); return s; };
function label(text, { size = 0.55, color = '#fff6d8', stroke = '#12061c', w = 256, h = 64, font = SERIF } = {}) {   // 只有字浮在物件上方：深色描邊＋一圈淡暖光，不加底框
  const c = mk(w, h), g = c.getContext('2d'); g.font = `900 ${Math.round(h * 0.6)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = h * 0.14; g.lineWidth = h * 0.16; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 2);
  g.shadowBlur = 0; g.lineWidth = h * 0.07; g.strokeStyle = 'rgba(255,207,90,.35)'; g.strokeText(text, w / 2, h / 2 + 2);
  g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 2);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(c), transparent: true, depthWrite: false, fog: false })); sp.scale.set(size * (w / h), size, 1); sp.renderOrder = 5; if (env.noLabels) sp.visible = false; return sp;
}
/* 匾額：掛在建築上的真牌子（深紅底、金框、金字），跟著建築不轉向 */
function plaque(parent, text, bw, bh, x, y, z, ry = 0, { carved = false, vert = false } = {}) {   // vert：直式對聯，字由上往下排
  const W = vert ? 128 : 512, H = Math.round(W * bh / bw), c = mk(W, H), g = c.getContext('2d');
  if (!carved) { g.fillStyle = '#5a1712'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8b84a'; g.lineWidth = H * 0.09; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); g.strokeStyle = 'rgba(232,184,74,.45)'; g.lineWidth = H * 0.025; g.strokeRect(H * 0.17, H * 0.17, W - H * 0.34, H - H * 0.34); }
  if (vert) { const n = text.length, fs = Math.min(W * 0.66, (H * 0.84) / n); g.font = `900 ${Math.round(fs)}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4cc5c'; [...text].forEach((ch, i) => g.fillText(ch, W / 2, H * 0.08 + (H * 0.84) * (i + 0.5) / n)); }
  else { const fs = Math.min(H * 0.58, (W * 0.82) / text.length); g.font = `900 ${Math.round(fs)}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (carved) { g.fillStyle = 'rgba(40,30,30,.55)'; g.fillText(text, W / 2 + 3, H / 2 + 5); }
  g.fillStyle = carved ? '#e8c25a' : '#f4cc5c'; g.fillText(text, W / 2, H / 2 + 3); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: texOf(c), transparent: carved, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
  if (!carved) { const back = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.12, bh + 0.12, 0.12), M_REDD); back.position.set(x, y, z); back.rotation.y = ry; back.translateZ(-0.08); parent.add(back); }
  return m;
}
function emojiSprite(e, size = 1) { const c = mk(128, 128), g = c.getContext('2d'); g.font = `92px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(c), transparent: true, depthWrite: false, fog: false })); sp.scale.setScalar(size); return sp; }
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o });
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 14), SPH = new THREE.SphereGeometry(1, 16, 12), CONE4 = new THREE.ConeGeometry(1, 1, 4);
const box = (p, sx, sy, sz, mat, x, y, z) => { const m = add(p, BOX, mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
const cyl = (p, r, h, mat, x, y, z, seg) => { const m = add(p, seg ? new THREE.CylinderGeometry(1, 1, 1, seg) : CYL, mat, x, y, z); m.scale.set(r, h, r); return m; };

// 靜態小物件合併：同一個建物裡材質相同的零件併成一個網格，減少手機每格的繪製次數（會動、會變色、半透明的零件不併）
const BAKE_M = new THREE.Matrix4();
function bake(root, keep = []) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), skip = new Set(); for (const k of keep) if (k) k.traverse((o) => skip.add(o));
  const groups = new Map();
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || skip.has(o) || Array.isArray(o.material) || !o.visible) return; const m = o.material; if (m.transparent || m.userData.f0) return;
    const key = [m.type, m.color && m.color.getHexString(), m.emissive && m.emissive.getHexString(), m.map && m.map.uuid, m.side, m.flatShading, m.vertexColors].join('|'); let a = groups.get(key); if (!a) groups.set(key, (a = [])); a.push(o); });
  for (const list of groups.values()) {
    if (list.length < 2) continue; const m = list[0].material, need = ['position', 'normal']; if (m.map) need.push('uv'); if (m.vertexColors) need.push('color');
    const parts = []; for (const o of list) { if (!need.every((n) => o.geometry.attributes[n])) continue; const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); geo.applyMatrix4(BAKE_M.multiplyMatrices(inv, o.matrixWorld)); parts.push(geo); o.parent.remove(o); }
    if (!parts.length) continue; const out = new THREE.BufferGeometry();
    for (const n of need) { const sz = parts[0].attributes[n].itemSize, arr = new Float32Array(parts.reduce((s, g) => s + g.attributes[n].count * sz, 0)); let off = 0; for (const g of parts) { const src = g.attributes[n]; for (let i = 0; i < src.count; i++) for (let c = 0; c < sz; c++) arr[off++] = src.getComponent(i, c); } out.setAttribute(n, new THREE.BufferAttribute(arr, sz)); }
    for (const g of parts) g.dispose(); out.computeBoundingSphere(); root.add(new THREE.Mesh(out, m));
  }
}
// 走進屋裡時把屋頂、牆淡掉。回傳 (目標不透明度, dt)，每格呼叫；材質各自複製一份，不影響別棟
function fader(objs) {
  const mm = new Map(), meshes = [];
  const swap = (m) => { let c = mm.get(m); if (!c) { c = m.clone(); c.userData.f0 = [m.opacity, m.transparent, m.depthWrite]; mm.set(m, c); } return c; };
  for (const o of objs) o.traverse((m) => { if (!m.isMesh) return; m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material); meshes.push(m); });
  const mats = [...mm.values()]; let k = 1;
  return (target, dt) => {
    if (k === target) return;
    const was = k < 1; k = Math.abs(target - k) < 0.01 ? target : lerp(k, target, 1 - Math.exp(-dt * 8)); const now = k < 1;
    for (const m of mats) { const [o0, t0, d0] = m.userData.f0; m.opacity = o0 * k; if (was !== now) { m.transparent = t0 || now; m.depthWrite = now ? false : d0; m.needsUpdate = true; } }
    const vis = k > 0.02; for (const m of meshes) m.visible = vis;
  };
}

/* ═════════════ 群島人偶（跟心魔島、法會小天使同一個 Q 版造型） ═════════════ */
function makeFigure(gen, o = {}) {
  gen = GEN(gen); const kun = gen === 'k';
  const mesh = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]].map(([r, y]) => new THREE.Vector2(r, y));
  const bodyMat = lam(o.body || (gen === 'k' ? '#f8cfd9' : gen === 'n' ? '#ffffff' : '#b3d4f2')), inkMat = lam('#1f1a1a'), blushMat = lam('#f4a9b5', { transparent: true, opacity: 0.75 });
  const dotGeo = new THREE.SphereGeometry(1, 14, 10);
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(0.66); root.add(g);
  mesh(new THREE.LatheGeometry(PROFILE, 32), bodyMat, 0, 0, 0, g);
  const legs = [-1, 1].map((sx) => { const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.26, 0.02); g.add(hip); const l = mesh(new THREE.CapsuleGeometry(0.11, 0.12, 4, 10), bodyMat, 0, -0.13, 0, hip); l.rotation.z = sx * 0.2; return hip; });
  const arms = [-1, 1].map((sx) => { const sh = new THREE.Group(); sh.position.set(sx * 0.3, 0.52, 0); sh.rotation.z = sx * 0.9; g.add(sh); mesh(new THREE.CapsuleGeometry(0.09, 0.16, 4, 10), bodyMat, 0, -0.14, 0, sh); return sh; });
  for (const sx of [-1, 1]) {
    const e = mesh(dotGeo, inkMat, sx * 0.15, 0.99, 0.48, g); e.scale.set(0.052, 0.078, 0.03); e.rotation.y = sx * 0.3;
    const b = mesh(dotGeo, blushMat, sx * 0.3, 0.88, 0.41, g); b.scale.set(0.06, 0.04, 0.02); b.rotation.y = sx * 0.6;
  }
  const sm_ = mesh(new THREE.TorusGeometry(0.12, 0.026, 6, 16, Math.PI), inkMat, 0, 0.88, 0.5, g); sm_.rotation.set(-0.15, 0, Math.PI); sm_.scale.set(1.15, 0.85, 1);
  if (kun) {
    const f = new THREE.Group(); f.position.set(0.33, 1.24, 0.14); g.add(f);
    for (let i = 0; i < 5; i++) { const a = i * 1.257; mesh(dotGeo, lam('#f6a5b8'), Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0, f).scale.setScalar(0.06); }
    mesh(dotGeo, lam('#f4d35e'), 0, 0, 0.02, f).scale.setScalar(0.045);
  }
  if (o.sash !== false) mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 24), lam(o.sash || '#e8b53a', { emissive: '#3a2500' }), 0, 0.44, 0.02, g).rotation.set(Math.PI / 2, 0.55, 0);
  return { root, g, legs, arms, bodyMat };
}
function poseFigure(F, walk, ph, t) {
  const sw = Math.sin(ph);
  F.legs[0].rotation.x = walk ? sw * 0.7 : 0; F.legs[1].rotation.x = walk ? -sw * 0.7 : 0;
  F.arms[0].rotation.x = walk ? -sw * 0.8 : Math.sin(t * 2) * 0.08; F.arms[1].rotation.x = walk ? sw * 0.8 : -Math.sin(t * 2) * 0.08;
  if (F.hold) { F.arms[0].rotation.x = -0.85 + Math.sin(t * 3) * 0.03; F.arms[0].rotation.z = -0.75; }
  F.g.position.y = walk ? Math.abs(Math.cos(ph)) * 0.05 : (Math.sin(t * 3) + 1) * 0.012;
  F.g.rotation.x = walk ? 0.08 : 0; F.g.rotation.z = walk ? sw * 0.05 : 0;
}
const FIG_S = 1.9;   // 人偶放大倍率（身高約 1.78 單位）
function shadowBlob(size) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TX.shadow, transparent: true, depthWrite: false, fog: false })); s.rotation.x = -Math.PI / 2; s.scale.setScalar(size); s.position.y = 0.04; return s; }
function sword() {   // 孝光拂塵：木柄朝前上方握著，塵尾靠重力自然下垂；塵尾碰到地面會收短，不會穿進地板（名稱沿用 sword 只是為了不動其他程式）
  const gp = new THREE.Group();
  const hs = new THREE.Group(); hs.rotation.x = -0.75; gp.add(hs);   // 柄：朝前上方約 43°
  const handle = cyl(hs, 0.05, 0.7, lam('#8a5a36'), 0, 0, 0.3, 10); handle.rotation.x = Math.PI / 2;
  for (const z of [-0.02, 0.62]) { const r = cyl(hs, 0.075, 0.07, std('#ffcf5a', { metalness: 0.8, roughness: 0.3, emissive: '#3a2500' }), 0, 0, z, 12); r.rotation.x = Math.PI / 2; }
  add(hs, new THREE.SphereGeometry(0.1, 12, 10), std('#ffcf5a', { metalness: 0.7, roughness: 0.35, emissive: '#3a2500' }), 0, 0, 0.7);
  const st = new THREE.Group(); st.position.set(0, 0.7 * Math.sin(0.75), 0.7 * Math.cos(0.75)); gp.add(st);   // 柄尖的位置（在 hs 的外面，所以不跟著柄傾斜）
  const mat = new THREE.MeshLambertMaterial({ color: '#fffaf0', emissive: '#6a6050' });
  const geo = new THREE.ConeGeometry(0.085, 1.25, 5); geo.rotateX(Math.PI); geo.translate(0, -0.625, 0);   // 底在原點、尖端朝下
  const list = [];
  for (let i = 0; i < 36; i++) { const s = new THREE.Mesh(geo, mat), a1 = (i / 36) * TAU * 2.3, spread = 0.1 + (i % 6) * 0.07; s.rotation.set(Math.sin(a1) * spread, 0, Math.cos(a1) * spread); s.scale.set(1, 0.72 + (i % 4) * 0.1, 1); st.add(s); list.push([s, s.rotation.x, s.rotation.z, i]); }
  const tip = new THREE.Object3D(); tip.position.set(0, -1.25, 0); st.add(tip);
  glow('#fff4d0', 2.2, 0, 0.2, 0.9, gp, 0.28);
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(); let sc = 1;
  ANIM.push((t) => {
    const mv = Math.min(1, speed() / 7), sway = Math.sin(t * 2.6) * 0.05 + mv * 0.25;
    for (const [s, rx, rz, i] of list) { s.rotation.x = rx - sway * 0.6 + Math.sin(t * 3 + i) * 0.035; s.rotation.z = rz + Math.cos(t * 2.4 + i * 0.7) * 0.035; }
    st.getWorldPosition(v1); tip.getWorldPosition(v2);   // 塵尾末端離地不到 0.12 就收短，離地夠高再慢慢放回來
    if (v2.y < 0.12 && v1.y > 0.15) sc = Math.max(0.25, sc * ((v1.y - 0.12) / Math.max(0.001, v1.y - v2.y))); else if (v2.y >= 0.12) sc = Math.min(1, sc + 0.04);
    st.scale.y = sc;
  });
  gp.scale.setScalar(0.55); return gp;
}

function instanced(geo, mat, list, parent = scene) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  list.forEach((o, i) => { e.set(0, o.ry || 0, 0); q.setFromEuler(e); M.compose(new THREE.Vector3(o.x, o.y, o.z), q, new THREE.Vector3(o.sx, o.sy ?? o.sx, o.sz ?? o.sx)); m.setMatrixAt(i, M); if (o.c) { c.set(o.c); m.setColorAt(i, c); } });
  m.instanceMatrix.needsUpdate = true; parent.add(m); return m;
}

/* ═════════════ 建築 ═════════════ */
const M_RED = lam('#c8352b'), M_REDD = lam('#8a2018'), M_WOOD = lam('#7a4a2e'), M_STONE = lam('#a89e94', { flatShading: true }), M_STONED = lam('#7a7068', { flatShading: true }), M_CREAM = lam('#f2e6c8');
const M_GOLD = std('#ffcf5a', { metalness: 0.8, roughness: 0.3, emissive: '#3a2500' }), M_ROOF = lam('#d9822a', { flatShading: true }), M_ROOFJ = lam('#2f9a82', { flatShading: true });
/* 古建築屋頂：凹弧屋面、四角翹起、一列列筒瓦、正脊與垂脊、兩端鴟吻（幾何依尺寸快取，材質依原色快取） */
let TILE_TX = null;
function tileTex() {   // 灰白筒瓦貼圖，乘上屋頂原色：一條條瓦壟＋一道道瓦列
  if (TILE_TX) return TILE_TX; const c = mk(128, 128), g = c.getContext('2d');
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) { const x = i * 32; const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#6a6a6a'); gr.addColorStop(0.25, '#f4f4f4'); gr.addColorStop(0.55, '#d8d8d8'); gr.addColorStop(0.85, '#7a7a7a'); gr.addColorStop(1, '#5a5a5a'); g.fillStyle = gr; g.fillRect(x + 4, 0, 18, 128); }
  for (let j = 0; j < 4; j++) { const y = j * 32 + 30; g.fillStyle = 'rgba(40,30,25,.55)'; g.fillRect(0, y, 128, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y - 2, 128, 2); }
  TILE_TX = texOf(c, true); return TILE_TX;
}
const ROOF_MATS = new Map();
function roofMats(mat) {   // 每種屋頂色各做一套：瓦面、簷口底、屋脊
  let m = ROOF_MATS.get(mat); if (m) return m;
  const base = mat.color.clone();
  m = { tile: lam(base, { map: tileTex() }), under: lam(base.clone().multiplyScalar(0.42)), ridge: lam(base.clone().multiplyScalar(0.62)) };
  ROOF_MATS.set(mat, m); return m;
}
const ROOF_GEO = new Map();
function roofGeo(w, d, h) {
  const key = w.toFixed(2) + ',' + d.toFixed(2) + ',' + h.toFixed(2); let G = ROOF_GEO.get(key); if (G) return G;
  const A = w / 2, B = d / 2, R = Math.min(A, B), thk = clamp(h * 0.09, 0.07, 0.26), pitch = clamp(R * 0.13, 0.14, 0.42);
  const NE = 7, NQ = clamp(Math.round(Math.max(A, B) / pitch / 2.2), 6, 18);
  const Y = (e, q) => { const t = e / R; return h * (0.3 * t + 0.7 * t * t) + h * 0.26 * (1 - t) * (1 - t) * Math.pow(Math.abs(q), 4); };
  // 四片屋面：前後兩片沿 x、左右兩片沿 z；e 是離簷口的距離，q 是沿簷口 -1..1
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1]];
  const P = (ax, s, e, q) => ax === 0 ? [q * (A - e), s * (B - e)] : [s * (A - e), q * (B - e)];
  const top = [], topUV = [], topI = [], und = [], undI = [], fas = [], fasI = [];
  for (const [ax, s] of faces) {
    const flip = (ax === 0) === (s > 0); const b0 = top.length / 3;
    for (let i = 0; i <= NE; i++) { const e = R * i / NE; for (let j = 0; j <= NQ; j++) { const q = -1 + 2 * j / NQ; const [x, z] = P(ax, s, e, q); const y = Y(e, q); top.push(x, y, z); und.push(x, y - thk, z); topUV.push((ax === 0 ? x : z) / pitch, e / pitch * 0.62); } }
    for (let i = 0; i < NE; i++) for (let j = 0; j < NQ; j++) { const a = b0 + i * (NQ + 1) + j, b = a + 1, c = a + NQ + 1, dd = c + 1; if (flip) { topI.push(a, b, c, b, dd, c); undI.push(a, c, b, b, c, dd); } else { topI.push(a, c, b, b, c, dd); undI.push(a, b, c, b, dd, c); } }
    // 簷口立面一圈
    const f0 = fas.length / 3; for (let j = 0; j <= NQ; j++) { const q = -1 + 2 * j / NQ; const [x, z] = P(ax, s, 0, q); const y = Y(0, q); fas.push(x, y, z, x, y - thk, z); }
    for (let j = 0; j < NQ; j++) { const a = f0 + j * 2, b = a + 1, c = a + 2, dd = a + 3; if (flip) fasI.push(a, b, c, b, dd, c); else fasI.push(a, c, b, b, c, dd); }
  }
  const mkG = (pos, idx, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  G = { top: mkG(top, topI, topUV), under: mkG(und.concat(fas), undI.concat(fasI.map((v) => v + und.length / 3))), A, B, R, h, Y, ridges: [] };
  // 垂脊：屋脊端點順著四條斜脊下到翹角
  const rr = clamp(R * 0.035, 0.035, 0.16);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pts = []; for (let i = 0; i <= 10; i++) { const e = R * (1 - i / 10); pts.push(new THREE.Vector3(sx * (A - e), Y(e, 1) + rr * 0.6, sz * (B - e))); } G.ridges.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, rr, 6, false)); }
  G.rr = rr; ROOF_GEO.set(key, G); return G;
}
function roof(p, w, d, h, mat, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  const G = roofGeo(w, d, h), M = roofMats(mat), rr = G.rr;
  add(g, G.top, M.tile); add(g, G.under, M.under); for (const t of G.ridges) add(g, t, M.ridge);
  const L = Math.abs(G.A - G.B), k = clamp(G.R * 0.3, 0.16, 1.1);
  if (L > 0.05) {   // 正脊＋兩端鴟吻
    const alongX = G.A > G.B; const rb = box(g, alongX ? L * 2 + rr * 2 : rr * 3, rr * 3.2, alongX ? rr * 3 : L * 2 + rr * 2, M.ridge, 0, h + rr * 1.2, 0);
    for (const s of [-1, 1]) { const ex = alongX ? s * L : 0, ez = alongX ? 0 : s * L; const cw = box(g, alongX ? k * 0.32 : k * 0.22, k * 0.7, alongX ? k * 0.22 : k * 0.32, M.ridge, ex, h + k * 0.42, ez); if (alongX) cw.rotation.z = -s * 0.25; else cw.rotation.x = s * 0.25; const tl = add(g, SPH, M.ridge, ex - (alongX ? s * k * 0.14 : 0), h + k * 0.8, ez - (alongX ? 0 : s * k * 0.14)); tl.scale.setScalar(k * 0.16); }
  } else { cyl(g, k * 0.18, k * 0.3, M.ridge, 0, h + k * 0.1, 0, 8); add(g, SPH, M.ridge, 0, h + k * 0.38, 0).scale.setScalar(k * 0.17); }
  if (G.R > 2) for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 1; i <= 3; i++) { const e = G.R * (0.06 + i * 0.07); add(g, SPH, M.ridge, sx * (G.A - e), G.Y(e, 1) + rr * 2.2, sz * (G.B - e)).scale.set(rr * 1.4, rr * 2.4, rr * 1.4); }   // 垂脊上一排小走獸
  return g;
}
function lantern(p, x, y, z, s = 0.5, c = '#ff5a3a', gc = '#ff9a5a') {
  const g = new THREE.Group(); g.position.set(x, y, z); p.add(g);
  add(g, SPH, new THREE.MeshBasicMaterial({ color: c }), 0, 0, 0).scale.set(s * 0.8, s, s * 0.8);
  cyl(g, s * 0.5, 0.06, M_GOLD, 0, s * 1.05, 0); cyl(g, s * 0.5, 0.06, M_GOLD, 0, -s * 1.05, 0);
  flick(glow(gc, s * 5, 0, 0, 0, g, 0.5), 0.16); return g;
}
function stoneLamp(x, z, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  cyl(g, 0.5, 0.2, M_STONED, 0, 0.1, 0, 8); cyl(g, 0.22, 1.0, M_STONE, 0, 0.7, 0, 8); box(g, 0.9, 0.7, 0.9, M_STONE, 0, 1.55, 0);
  const win = box(g, 0.5, 0.42, 0.95, new THREE.MeshBasicMaterial({ color: '#1a1a2a' }), 0, 1.55, 0); roof(g, 1.5, 1.5, 0.6, M_STONED, 0, 1.9, 0);
  const flame = add(g, new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff0b0' }), 0, 1.55, 0); flame.visible = false;
  const gl = glow('#ffd36b', 4.2, 0, 1.6, 0, g, 0); const gl2 = glow('#ffd36b', 9, 0, 0.3, 0, g, 0);
  const o = { g, x, z, lit: false, set(v) { this.lit = v; flame.visible = v; win.material.color.set(v ? '#ffe9a8' : '#1a1a2a'); }, gl, gl2 };
  scene.add(g); col(x, z, 0.6);
  ANIM.push((t) => { const k = o.lit ? 1 : 0; gl.material.opacity = lerp(gl.material.opacity, k * (0.9 + Math.sin(t * 9 + x) * 0.1), 0.12); gl2.material.opacity = lerp(gl2.material.opacity, k * 0.35, 0.1); });
  return o;
}
function signboard(parent, text, x, y, z, size = 0.7) { const s = label(text, { size }); s.position.set(x, y, z); parent.add(s); return s; }
/* 建物細節共用：翹起的簷角、窗格貼圖、香爐 */
function eaves(p, w, d, y, h) {   // 翹角尖端一顆金套獸，底下掛一只風鈴（翹起高度與 roof() 一致）
  const ty = y + h * 0.26; for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { add(p, SPH, M_GOLD, cx * w / 2, ty - 0.04, cz * d / 2).scale.set(0.13, 0.1, 0.13); cyl(p, 0.015, 0.3, M_GOLD, cx * w / 2, ty - 0.3, cz * d / 2, 4); add(p, SPH, M_GOLD, cx * w / 2, ty - 0.5, cz * d / 2).scale.set(0.08, 0.13, 0.08); } }
let LATTICE_TX = null;
function latticeTex() { if (LATTICE_TX) return LATTICE_TX; const c = mk(128, 320), g = c.getContext('2d'); g.strokeStyle = '#5a2a14'; g.lineWidth = 7; g.strokeRect(4, 4, 120, 312); g.lineWidth = 4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 320); g.stroke(); } for (let j = 1; j < 10; j++) { g.beginPath(); g.moveTo(0, j * 32); g.lineTo(128, j * 32); g.stroke(); } g.lineWidth = 3; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(64, 32 + j * 64, 14, 0, TAU); g.stroke(); } LATTICE_TX = texOf(c); return LATTICE_TX; }
function lattice(p, w, h, x, y, z) { return add(p, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: latticeTex(), transparent: true }), x, y, z); }
function censer(p, x, z, wx, wz) {   // 三足香爐，冒細細的煙
  const BR = lam('#7a5a2a'); const g = new THREE.Group(); g.position.set(x, 0, z); p.add(g);
  box(g, 1.6, 0.3, 1.6, M_STONE, 0, 0.15, 0); for (let i = 0; i < 3; i++) { const a = i * TAU / 3; cyl(g, 0.08, 0.5, BR, Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45, 6); }
  cyl(g, 0.62, 0.7, BR, 0, 1.05, 0, 14); cyl(g, 0.7, 0.1, M_GOLD, 0, 1.42, 0, 14); for (const sx of [-1, 1]) box(g, 0.1, 0.4, 0.3, BR, sx * 0.66, 1.55, 0);
  for (let i = -1; i <= 1; i++) cyl(g, 0.02, 0.6, lam('#c84a2a'), i * 0.16, 1.7, 0, 4);
  ANIM.push((t) => { if (rnd() < 0.3) spark(wx + rand(-0.15, 0.15), 2.05, wz + rand(-0.15, 0.15), rand(-0.1, 0.1), rand(0.5, 0.9), rand(-0.1, 0.1), 2.2, 0.35, '#e8e0d8', -0.3, 0.2); });
  return g;
}
function stripeTex(a, b) { const c = mk(64, 64), g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 8, 0, 8, 64); } return texOf(c, true); }

// 布棚：後高前低、前緣靠木桿拉直，兩柱之間的布面微微下垂（所有攤位共用一份幾何）
const AWN_Y = (x, z) => { const k = Math.sin(Math.PI * (z + 1.2) / 2.4); return 2.8 - 0.42 * (z + 1.2) / 2.4 - 0.08 * (1 - (x / 1.75) ** 2) * k + 0.05 * k; };
const AWN_FRONT = (x) => AWN_Y(x, 1.2);
let AWN_G = null;
function awningGeo() { if (AWN_G) return AWN_G; const g = new THREE.PlaneGeometry(3.5, 2.4, 14, 6); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, AWN_Y(p.getX(i), p.getZ(i))); g.computeVertexNormals(); AWN_G = g; return g; }
/* 小物件共用：木箱、麻袋、兩點之間拉一條繩子 */
function crate(p, s, x, y, z, ry = 0) {   // 木箱：箱身、上下兩道深色箍條、前後一道斜撐
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g);
  const dk = lam('#6a4426'); box(g, s, s, s, lam('#b07a48'), 0, s / 2, 0);
  for (const yy of [0.1, 0.9]) box(g, s * 1.04, s * 0.1, s * 1.04, dk, 0, s * yy, 0);
  for (const sz of [-1, 1]) box(g, s * 1.1, s * 0.09, 0.03, dk, 0, s / 2, sz * s * 0.52).rotation.z = 0.72;
  return g;
}
function sack(p, x, z, s = 1, ry = 0) {   // 麻袋：鼓鼓的袋身、束起的袋口、一圈麻繩
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g);
  const m = lam('#d6bf8e'); add(g, SPH, m, 0, 0.42 * s, 0).scale.set(0.42 * s, 0.44 * s, 0.38 * s);
  cyl(g, 0.12 * s, 0.22 * s, m, 0, 0.88 * s, 0, 8); add(g, new THREE.ConeGeometry(0.2 * s, 0.18 * s, 8), m, 0, 1.06 * s, 0).rotation.x = Math.PI;
  add(g, new THREE.TorusGeometry(0.13 * s, 0.03 * s, 5, 12), lam('#8a6a3a'), 0, 0.86 * s, 0).rotation.x = Math.PI / 2;
  return g;
}
const ROPE_UP = new THREE.Vector3(0, 1, 0);
function rope(p, a, b, r = 0.025, mat = lam('#8a6a3a')) {   // a、b 是 [x,y,z]（p 的座標）
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const m = add(p, new THREE.CylinderGeometry(r, r, 1, 5), mat, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); m.scale.y = L; m.quaternion.setFromUnitVectors(ROPE_UP, d.normalize()); return m;
}
function makeStall(x, z, ry, a = '#c8352b', b = '#f2e6c8', goods = '#ffb23a', name = '', opts = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  for (const sx of [-1, 1]) { cyl(g, 0.1, 2.45, M_WOOD, sx * 1.5, 1.225, 0.9, 6); cyl(g, 0.1, 2.85, M_WOOD, sx * 1.5, 1.425, -0.9, 6); add(g, SPH, M_GOLD, sx * 1.5, 2.92, -0.9).scale.setScalar(0.11); }
  const awT = stripeTex(a, b); awT.repeat.set(2.5, 1); add(g, awningGeo(), new THREE.MeshLambertMaterial({ map: awT, side: THREE.DoubleSide }));
  const rod = cyl(g, 0.045, 3.6, M_WOOD, 0, AWN_FRONT(0) - 0.05, 1.22, 6); rod.rotation.z = Math.PI / 2; for (const sx of [-1, 1]) add(g, SPH, M_GOLD, sx * 1.82, AWN_FRONT(sx * 1.75) - 0.05, 1.22).scale.setScalar(0.07);
  box(g, 3.2, 0.12, 1.0, lam('#4a2c1c'), 0, 0.06, 0.2); for (let i = -2; i <= 2; i++) box(g, 0.06, 0.62, 0.03, lam('#4a2c1c'), i * 0.72, 0.35, 0.66);
  box(g, 3.1, 0.9, 0.9, M_WOOD, 0, 0.45, 0.2); box(g, 3.2, 0.08, 1.1, M_REDD, 0, 0.92, 0.2);
  if (!opts.noGoods) for (let i = 0; i < 6; i++) add(g, SPH, lam(goods), -1.2 + i * 0.5, 1.12, 0.2).scale.setScalar(0.17);
  lantern(g, -1.5, 2.02, 1.05, 0.28); lantern(g, 1.5, 2.02, 1.05, 0.28);
  // 細節：遮陽棚前緣一排波浪垂邊、櫃台鋪布、兩個竹籃、棚下暖光
  const val = lam(a, { side: THREE.DoubleSide }), valG = new THREE.CircleGeometry(0.2, 10, Math.PI, Math.PI);
  for (let i = 0; i < 9; i++) add(g, valG, val, -1.6 + i * 0.4, AWN_FRONT(-1.6 + i * 0.4) - 0.04, 1.21);
  box(g, 3.24, 0.03, 1.14, lam(b), 0, 0.97, 0.2); box(g, 3.24, 0.32, 0.03, lam(b), 0, 0.82, 0.78);
  for (const [bx, bz] of [[-2.1, 0.9], [2.1, 1.0]]) { cyl(g, 0.38, 0.42, lam('#c89a5a'), bx, 0.21, bz, 10); for (let k = 0; k < 4; k++) add(g, SPH, lam(goods), bx + Math.cos(k * 1.7) * 0.18, 0.5, bz + Math.sin(k * 1.7) * 0.18).scale.setScalar(0.14); }
  glow('#ffb870', 4.2, 0, 1.6, 0.6, g, 0.28);
  // 細節：棚架橫樑、後面一片布簾、價目木牌、兩張小板凳、旁邊一根掛布招的竹竿
  box(g, 3.1, 0.1, 0.1, M_WOOD, 0, 2.37, 0.9); box(g, 3.1, 0.1, 0.1, M_WOOD, 0, 2.63, -0.9); for (const sx of [-1, 1]) box(g, 0.1, 0.1, 1.9, M_WOOD, sx * 1.5, 2.53, 0).rotation.x = 0.17;
  box(g, 2.9, 1.25, 0.04, lam(a), 0, 1.75, -0.92); box(g, 2.9, 0.12, 0.06, lam(b), 0, 2.32, -0.9);
  for (let i = -1; i <= 1; i++) box(g, 0.34, 0.5, 0.03, lam('#e8d6a8'), i * 0.7, 1.95, 1.0);
  for (const sx of [-1, 1]) { cyl(g, 0.22, 0.06, M_WOOD, sx * 0.9, 0.5, 1.65, 10); cyl(g, 0.12, 0.48, M_WOOD, sx * 0.9, 0.24, 1.65, 6); }
  if (name) { cyl(g, 0.05, 3.6, lam('#c8a862'), 2.0, 1.8, 1.75, 6); box(g, 0.55, 0.04, 0.04, lam('#c8a862'), 1.75, 3.5, 1.75); plaque(g, name, 0.5, 1.5, 1.75, 2.68, 1.78, 0, { vert: true }); }
  col(x, z, 2.1); return g;
}
function makeWorkStall(x, z) {   // 打工攤（貨棧）：瓦頂木棚、疊好的貨箱和麻袋、帳房桌上有算盤和秤，旁邊一台推車、一副扁擔挑籃
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = 0.15; scene.add(g);
  const DK = lam('#4a2c1c'), PLANK = lam('#8a5a36');
  box(g, 5.4, 0.14, 3.4, M_STONED, 0, 0.07, -0.25);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const pz = sz * 1.35 - 0.25; cyl(g, 0.13, 3.0, M_WOOD, sx * 2.3, 1.5, pz, 8); cyl(g, 0.22, 0.22, M_STONE, sx * 2.3, 0.22, pz, 8); }
  for (const sz of [-1, 1]) box(g, 4.9, 0.16, 0.16, M_WOOD, 0, 2.95, sz * 1.35 - 0.25);
  for (const sx of [-1, 1]) box(g, 0.16, 0.16, 3.0, M_WOOD, sx * 2.3, 2.95, -0.25);
  roof(g, 5.8, 3.9, 1.1, M_ROOF, 0, 3.05, -0.25); eaves(g, 5.8, 3.9, 3.05, 1.1);
  // 背板、左側半牆：一片片木板、板縫
  box(g, 4.6, 2.7, 0.1, PLANK, 0, 1.45, -1.62); for (let i = -5; i <= 5; i++) box(g, 0.03, 2.7, 0.13, DK, i * 0.42, 1.45, -1.62);
  box(g, 0.1, 1.2, 2.6, PLANK, -2.32, 0.74, -0.3); for (let i = -2; i <= 2; i++) box(g, 0.13, 1.2, 0.03, DK, -2.32, 0.74, -0.3 + i * 0.5);
  // 貨箱靠背板疊兩層、左後一落麻袋
  crate(g, 0.8, 0.9, 0.14, -1.15, 0.1); crate(g, 0.8, 1.75, 0.14, -1.12, -0.08); crate(g, 0.68, 1.3, 0.94, -1.15, 0.22); crate(g, 0.6, 0.0, 0.14, -1.2, -0.25);
  sack(g, -1.25, -0.95, 0.9, 0.3); sack(g, -1.8, -0.55, 0.8, -0.4); sack(g, -1.55, -1.25, 0.75, 1.1);
  // 帳房桌：算盤、秤、帳本、一盞油燈
  box(g, 2.0, 0.1, 0.8, lam('#6a3a22'), 0.5, 0.92, 0.75); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.1, 0.88, 0.1, DK, 0.5 + sx * 0.88, 0.44, 0.75 + sz * 0.32);
  box(g, 2.04, 0.22, 0.04, lam('#7a3a22'), 0.5, 0.76, 1.13);
  const ab = new THREE.Group(); ab.position.set(0.05, 1.0, 0.8); ab.rotation.y = 0.12; g.add(ab);
  box(ab, 0.8, 0.04, 0.38, DK, 0, 0, 0); for (const sz of [-1, 1]) box(ab, 0.82, 0.06, 0.04, DK, 0, 0.03, sz * 0.18); box(ab, 0.8, 0.05, 0.03, DK, 0, 0.03, -0.07);
  for (let i = 0; i < 9; i++) { const rx = -0.34 + i * 0.085; cyl(ab, 0.007, 0.36, M_GOLD, rx, 0.05, 0, 4).rotation.x = Math.PI / 2; for (const bz of [-0.13, 0.02, 0.07, 0.12]) add(ab, SPH, lam('#3a1a10'), rx, 0.05, bz).scale.set(0.034, 0.028, 0.02); }
  const sc = new THREE.Group(); sc.position.set(1.05, 0.97, 0.7); g.add(sc);   // 秤：立柱、橫桿、三條細繩吊著秤盤
  box(sc, 0.22, 0.04, 0.22, DK, 0, 0, 0); cyl(sc, 0.025, 0.7, DK, 0, 0.35, 0, 6); const arm = cyl(sc, 0.018, 0.7, lam('#c8a060'), 0.05, 0.68, 0, 6); arm.rotation.z = Math.PI / 2 - 0.06;
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3; rope(sc, [0.32, 0.66, 0], [0.32 + Math.cos(a) * 0.13, 0.36, Math.sin(a) * 0.13], 0.006, lam('#5a4a3a')); } cyl(sc, 0.15, 0.025, M_GOLD, 0.32, 0.35, 0, 14);
  add(sc, SPH, DK, -0.26, 0.6, 0).scale.setScalar(0.06);
  box(g, 0.42, 0.05, 0.3, lam('#f2e6c8'), 0.75, 0.99, 0.95).rotation.y = -0.2; box(g, 0.44, 0.03, 0.32, lam('#3a5a7a'), 0.75, 0.965, 0.95).rotation.y = -0.2;
  cyl(g, 0.07, 0.08, lam('#a8563a'), 1.32, 1.01, 0.95, 10); glow('#ffb870', 1.6, 1.32, 1.12, 0.95, g, 0.7);
  plaque(g, '打工', 1.2, 0.48, 0, 2.6, 1.2, 0);
  // 推車：車斗、兩個輪子、把手，車上一只木箱
  const cart = new THREE.Group(); cart.position.set(-3.55, 0, 0.8); cart.rotation.y = 0.4; g.add(cart);
  box(cart, 1.3, 0.1, 0.85, PLANK, 0, 0.62, 0); for (const sz of [-1, 1]) box(cart, 1.3, 0.22, 0.06, PLANK, 0, 0.76, sz * 0.43); box(cart, 0.06, 0.22, 0.85, PLANK, -0.65, 0.76, 0);
  for (const sz of [-1, 1]) { const w = add(cart, new THREE.TorusGeometry(0.36, 0.05, 6, 16), DK, 0.15, 0.4, sz * 0.5); for (let k = 0; k < 4; k++) box(cart, 0.03, 0.7, 0.03, DK, 0.15, 0.4, sz * 0.5).rotation.z = k * Math.PI / 4; void w; const h = cyl(cart, 0.03, 1.1, M_WOOD, 1.1, 0.55, sz * 0.36, 6); h.rotation.z = Math.PI / 2 + 0.35; }
  cyl(cart, 0.04, 1.1, M_WOOD, 0.15, 0.4, 0, 6).rotation.x = Math.PI / 2; crate(cart, 0.55, -0.15, 0.67, 0, 0.3);
  // 扁擔挑籃：兩只竹籃、一根扁擔擱在提把上
  for (const bz of [-0.95, 0.45]) { cyl(g, 0.34, 0.42, lam('#c89a5a'), 3.15, 0.21, bz, 12); cyl(g, 0.35, 0.04, lam('#a07a40'), 3.15, 0.42, bz, 12); const hd = add(g, new THREE.TorusGeometry(0.3, 0.025, 5, 14, Math.PI), lam('#a07a40'), 3.15, 0.42, bz); hd.rotation.y = Math.PI / 2; for (let k = 0; k < 3; k++) add(g, SPH, lam('#d8b060'), 3.15 + Math.cos(k * 2.1) * 0.14, 0.46, bz + Math.sin(k * 2.1) * 0.14).scale.setScalar(0.11); }
  cyl(g, 0.04, 2.2, M_WOOD, 3.15, 0.74, -0.25, 6).rotation.x = Math.PI / 2;
  lantern(g, 2.3, 2.45, 1.2, 0.26);
  signboard(g, '打工', 0, 5.0, 0.2, 0.62);
  wallCol(g, 0, -0.3, 2.45, 1.35); postCol(g, -3.55, 0.8, 0.85); postCol(g, 3.15, -0.25, 0.9);
  bake(g); return g;
}
function vegStall(x, z, ry) {   // 素食攤：櫃台上兩層蒸籠、一排碗，旁邊一座灶，大鍋冒著熱氣
  const g = makeStall(x, z, ry, '#3a9a5a', '#f6f0d8', '#9be04a', '素食', { noGoods: true });
  const POR = lam('#f4f0e0'), BAM = lam('#c8a060'), BAMD = lam('#9a7a44'), DK = lam('#4a2c1c'), IRON = lam('#3a3634');
  for (let k = 0; k < 2; k++) { cyl(g, 0.36, 0.2, BAM, -0.85, 1.1 + k * 0.21, 0.15, 16); cyl(g, 0.37, 0.03, BAMD, -0.85, 1.01 + k * 0.21, 0.15, 16); }
  add(g, new THREE.SphereGeometry(0.37, 16, 6, 0, TAU, 0, Math.PI / 2), BAM, -0.85, 1.31, 0.15).scale.y = 0.35; add(g, SPH, BAMD, -0.85, 1.45, 0.15).scale.setScalar(0.05);
  for (let i = 0; i < 4; i++) { const bx = 0.0 + i * 0.36; cyl(g, 0.1, 0.02, POR, bx, 1.0, 0.38, 12); add(g, new THREE.CylinderGeometry(0.13, 0.07, 0.1, 12), POR, bx, 1.06, 0.38); add(g, SPH, lam('#9be04a'), bx, 1.1, 0.38).scale.set(0.09, 0.03, 0.09); }
  cyl(g, 0.07, 0.16, DK, 1.35, 1.07, 0.0, 8); for (let k = 0; k < 4; k++) cyl(g, 0.008, 0.3, BAM, 1.35 + (k - 1.5) * 0.02, 1.2, (k % 2 - 0.5) * 0.03, 4);
  box(g, 1.0, 0.85, 0.95, lam('#a8563a'), 2.65, 0.43, -0.35); box(g, 1.06, 0.08, 1.0, M_STONED, 2.65, 0.89, -0.35); for (let k = 0; k < 3; k++) box(g, 1.02, 0.02, 0.97, lam('#7a3a22'), 2.65, 0.2 + k * 0.22, -0.35);
  box(g, 0.34, 0.26, 0.02, new THREE.MeshBasicMaterial({ color: '#ff7a2a' }), 2.65, 0.32, 0.135); glow('#ff8a3a', 1.4, 2.65, 0.34, 0.2, g, 0.8);
  add(g, new THREE.SphereGeometry(0.42, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), IRON, 2.65, 1.12, -0.35); add(g, new THREE.SphereGeometry(0.4, 16, 6, 0, TAU, 0, Math.PI / 2), lam('#8a5a36'), 2.65, 1.1, -0.35).scale.y = 0.45; add(g, SPH, DK, 2.65, 1.3, -0.35).scale.set(0.08, 0.04, 0.08);
  cyl(g, 0.1, 1.7, IRON, 2.95, 1.7, -0.72, 8);
  const [wx, wz] = toWorld(g, 2.65, -0.35), [cx, cz] = toWorld(g, -0.85, 0.15);
  ANIM.push(() => { if (rnd() < 0.35) spark(wx + rand(-0.2, 0.2), 1.4, wz + rand(-0.2, 0.2), rand(-0.1, 0.1), rand(0.6, 1.0), rand(-0.1, 0.1), 1.8, 0.4, '#ffffff', -0.5, 0.3); if (rnd() < 0.15) spark(cx, 1.5, cz, rand(-0.05, 0.05), rand(0.5, 0.8), rand(-0.05, 0.05), 1.4, 0.3, '#ffffff', -0.4); });
  postCol(g, 2.65, -0.35, 0.65); bake(g); return g;
}

function makeGate() {   // 凡聖界門（牌樓）
  const g = new THREE.Group(); scene.add(g);
  for (const sz of [-1, 1]) { cyl(g, 0.5, 6.4, M_RED, 0, 3.2, sz * 5.2, 12); cyl(g, 0.75, 0.5, M_STONE, 0, 0.25, sz * 5.2, 10); box(g, 1.4, 1.2, 1.4, M_STONE, 0, 0.6, sz * 5.2); cyl(g, 0.56, 0.18, M_GOLD, 0, 5.5, sz * 5.2, 12); lantern(g, 0, 2.6, sz * 5.2 + sz * 0.9, 0.34, '#ff4a2a', '#ff9a5a'); lantern(g, 0, 2.6, sz * 5.2 - sz * 0.9, 0.3, '#3ad0b0', '#7fffd8'); col(0, sz * 5.2, 0.9); }
  box(g, 1.0, 0.7, 12.6, M_REDD, 0, 6.2, 0); box(g, 0.6, 0.4, 12.2, M_GOLD, 0, 5.75, 0);
  roof(g, 3.2, 14.4, 1.7, M_ROOF, 0, 6.5, 0); box(g, 1.7, 1.2, 9.4, M_REDD, 0, 7.5, 0); box(g, 1.76, 0.12, 9.5, M_GOLD, 0, 8.02, 0); roof(g, 2.2, 10, 1.3, M_ROOFJ, 0, 8.0, 0); add(g, SPH, M_GOLD, 0, 9.65, 0).scale.setScalar(0.32);
  for (const sx of [-1, 1]) plaque(g, '凡聖界門', 4.4, 1.15, sx * 0.62, 6.05, 0, sx * Math.PI / 2);
  // 細節：簷下一排斗拱、柱頂雀替、柱腳抱鼓石、柱上對聯、四角翹簷和風鈴
  for (let i = -6; i <= 6; i++) { if (Math.abs(i) < 3) continue; box(g, 1.3, 0.2, 0.34, i % 2 ? M_GOLD : M_REDD, 0, 6.45, i * 1.0); }
  for (const sz of [-1, 1]) {
    const q = box(g, 0.62, 0.32, 1.5, M_REDD, 0, 5.72, sz * 4.35); q.rotation.x = sz * 0.32; box(g, 0.66, 0.06, 1.4, M_GOLD, 0, 5.56, sz * 4.4).rotation.x = sz * 0.32;
    for (const sx of [-1, 1]) { box(g, 0.7, 1.0, 0.56, M_STONE, sx * 1.15, 0.5, sz * 5.2); const dr = cyl(g, 0.56, 0.36, M_STONE, sx * 1.15, 1.5, sz * 5.2, 16); dr.rotation.x = Math.PI / 2; cyl(g, 0.3, 0.38, M_STONED, sx * 1.15, 1.5, sz * 5.2, 12).rotation.x = Math.PI / 2;
      plaque(g, sz < 0 ? '聖凡兼修' : '返本還原', 0.62, 3.0, sx * 0.56, 3.3, sz * 5.2, sx * Math.PI / 2, { vert: true }); }
  }
  eaves(g, 3.2, 14.4, 6.5, 1.7); eaves(g, 2.2, 10, 8.0, 1.3);
  glow('#ff9a5a', 10, -2, 3, 0, g, 0.22); glow('#7fffd8', 10, 2, 3, 0, g, 0.22);
  // 盤纏結界（備齊開荒行囊才會開）
  const c = mk(256, 256), cg = c.getContext('2d'); cg.strokeStyle = 'rgba(255,230,150,.9)'; cg.lineWidth = 3;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = i * 46 + (j % 2 ? 23 : 0), y = j * 40; cg.beginPath(); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.5236; cg.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20); } cg.closePath(); cg.stroke(); }
  const bt = texOf(c, true); bt.repeat.set(2, 1);
  const film = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.6), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.5, color: '#ffdc80', fog: false }));
  film.rotation.y = Math.PI / 2; film.position.y = 2.8; g.add(film);
  const gl = glow('#ffcf5a', 8, 0, 2.8, 0, g, 0.25);
  const cols = []; for (let z = -4; z <= 4; z += 1) cols.push(col(0, z, 1.1));
  const o = { open: false, film, cols, setOpen(v) { this.open = v; cols.forEach((c) => (c.on = !v)); } };
  ANIM.push((t) => { const k = o.open ? 0 : 1; film.material.opacity = lerp(film.material.opacity, k * (0.4 + Math.sin(t * 2.4) * 0.12), 0.08); film.material.map.offset.y = t * 0.05; gl.material.opacity = film.material.opacity * 0.9; film.visible = film.material.opacity > 0.01; });
  return o;
}

function makePlatform(x, z) {   // 渡劫台：八角石台，台面刻八卦
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const c = mk(512, 512), cg = c.getContext('2d'); cg.fillStyle = '#2a2438'; cg.beginPath(); cg.arc(256, 256, 256, 0, TAU); cg.fill();
  cg.strokeStyle = '#ffd36b'; cg.lineWidth = 6; for (const r of [244, 150, 60]) { cg.beginPath(); cg.arc(256, 256, r, 0, TAU); cg.stroke(); }
  const tri = [[1, 1, 1], [0, 1, 1], [1, 0, 1], [0, 0, 1], [1, 1, 0], [0, 1, 0], [1, 0, 0], [0, 0, 0]];
  tri.forEach((t, i) => { cg.save(); cg.translate(256, 256); cg.rotate((i / 8) * TAU); for (let k = 0; k < 3; k++) { const y = -200 - k * 14; cg.fillStyle = '#ffd36b'; if (t[k]) cg.fillRect(-30, y, 60, 7); else { cg.fillRect(-30, y, 24, 7); cg.fillRect(6, y, 24, 7); } } cg.restore(); });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.5, 0.6, 8), [lam('#6a5e70', { flatShading: true }), new THREE.MeshLambertMaterial({ map: texOf(c) }), lam('#4a4058')]); top.position.y = 0.3; top.rotation.y = Math.PI / 8; g.add(top);
  const topCap = new THREE.Mesh(new THREE.CircleGeometry(4.9, 48), new THREE.MeshLambertMaterial({ map: texOf(c) })); topCap.rotation.x = -Math.PI / 2; topCap.position.y = 0.62; g.add(topCap);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8, px = Math.cos(a) * 5.4, pz = Math.sin(a) * 5.4; cyl(g, 0.22, 1.3, M_STONE, px, 0.9, pz, 8); const st = add(g, new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: '#ffe48a' }), px, 1.8, pz); ANIM.push((t) => { st.rotation.y = t * 1.2; st.position.y = 1.8 + Math.sin(t * 2 + i) * 0.1; }); glow('#ffd36b', 2.2, px, 1.8, pz, g, 0.55); }
  const ring = add(g, new THREE.PlaneGeometry(10, 10), addMat(TX.ring, '#ffe48a', { opacity: 0.4 }), 0, 0.66, 0); ring.rotation.x = -Math.PI / 2;
  const beam = add(g, new THREE.CylinderGeometry(3.4, 3.4, 18, 24, 1, true), addMat(TX.pillar, '#ffe48a', { opacity: 0, side: THREE.DoubleSide }), 0, 9.6, 0);
  // 細節：四面石階、斜邊石欄、金色台緣；台面跟台階有高度，人走上去會墊高
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = Math.cos(a), s = Math.sin(a); for (const [r, h] of [[5.25, 0.42], [5.75, 0.21]]) { const st = box(g, 0.5, h, 2.6, M_STONE, c * r, h / 2, s * r); st.rotation.y = -a; } }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); const b = box(g, 0.18, 0.5, 3.4, M_STONED, c * 4.72, 0.85, s * 4.72); b.rotation.y = -a; const tr = box(g, 0.26, 0.1, 3.6, M_STONE, c * 4.72, 1.14, s * 4.72); tr.rotation.y = -a; rectCol(x + c * 4.72, z + s * 4.72, 0.15, 1.85, -a); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; col(x + Math.cos(a) * 5.4, z + Math.sin(a) * 5.4, 0.3); }
  { const rim = add(g, new THREE.CylinderGeometry(5.23, 5.23, 0.08, 8, 1, true), M_GOLD, 0, 0.58, 0); rim.rotation.y = Math.PI / 8; }
  FLOORS.push((wx, wz) => { const ax = Math.abs(wx - x), az = Math.abs(wz - z); if (ax > 6.2 || az > 6.2) return 0; const oc = Math.max(ax, az, (ax + az) * Math.SQRT1_2); if (oc < 4.8) return 0.62; const lo = Math.min(ax, az), hi = Math.max(ax, az); if (lo < 1.3) { if (hi < 5.5) return 0.42; if (hi < 6.05) return 0.21; } return 0; });
  signboard(g, '渡劫台', 0, 2.6, 0, 0.8);
  const o = { x, z, g, ready: false, beam, ring };
  ANIM.push((t) => { ring.material.opacity = 0.3 + Math.sin(t * 2) * 0.12 + (o.ready ? 0.3 : 0); beam.material.opacity = lerp(beam.material.opacity, o.ready ? 0.45 + Math.sin(t * 3) * 0.08 : 0, 0.06); });
  return o;
}

function makeLanternLine(a, b, n = 7, sag = 0.9, y = 3.3) {   // 一串紅燈籠
  for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), yy = y - Math.sin(t * Math.PI) * sag; lantern(scene, x, yy, z, 0.26, i % 2 ? '#ff4a2a' : '#ffb23a', '#ff9a5a'); }
}
function makePost(x, z, h = 3.6, arm = false) {   // 燈柱：石座、紅漆木柱、柱頭金珠；arm=true 時伸出一支掛燈的橫桿
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  box(g, 0.5, 0.3, 0.5, M_STONE, 0, 0.15, 0); box(g, 0.38, 0.12, 0.38, M_STONED, 0, 0.36, 0);
  cyl(g, 0.11, h - 0.4, M_REDD, 0, 0.4 + (h - 0.4) / 2, 0, 8); box(g, 0.3, 0.14, 0.3, M_RED, 0, h + 0.02, 0); add(g, SPH, M_GOLD, 0, h + 0.18, 0).scale.setScalar(0.1);
  if (arm) { box(g, 0.95, 0.08, 0.08, M_WOOD, 0.45, h - 0.55, 0); const br = box(g, 0.06, 0.55, 0.06, M_WOOD, 0.24, h - 0.8, 0); br.rotation.z = 0.7; cyl(g, 0.012, 0.26, lam('#3a2a1c'), 0.82, h - 0.68, 0, 4); }
  return g;
}

function makeRelay(x, z, name) {   // 玄關石碑：須彌座底座、碑身邊框、半圓雲紋碑首；駐足即同步進度，也是洞天傳送點
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  box(g, 2.9, 0.3, 2.1, M_STONED, 0, 0.15, 0); box(g, 2.6, 0.14, 1.8, M_STONE, 0, 0.37, 0); box(g, 2.25, 0.34, 1.45, M_STONED, 0, 0.61, 0); box(g, 2.6, 0.14, 1.8, M_STONE, 0, 0.85, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, SPH, M_STONE, sx * 1.1, 0.61, sz * 0.72).scale.setScalar(0.14);
  box(g, 1.7, 2.7, 0.6, M_STONE, 0, 2.27, 0);
  for (const sz of [-1, 1]) { const fz = sz * 0.31; box(g, 1.7, 0.12, 0.06, M_STONED, 0, 3.55, fz); box(g, 1.7, 0.12, 0.06, M_STONED, 0, 1.0, fz); for (const sx of [-1, 1]) box(g, 0.12, 2.6, 0.06, M_STONED, sx * 0.79, 2.27, fz); }
  box(g, 1.78, 0.08, 0.66, M_GOLD, 0, 3.64, 0);
  const head = add(g, new THREE.CylinderGeometry(0.92, 0.92, 0.62, 22, 1, false, -Math.PI / 2, Math.PI), M_STONE, 0, 3.68, 0); head.rotation.x = -Math.PI / 2;
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) { const c = add(g, new THREE.TorusGeometry(0.2, 0.06, 6, 12, Math.PI * 1.5), M_STONED, sx * 0.5, 3.95, sz * 0.32); c.rotation.z = sx < 0 ? 0 : Math.PI * 0.5; }
  const hb = add(g, new THREE.TorusGeometry(0.72, 0.05, 6, 20, Math.PI), M_STONED, 0, 3.68, 0.32); void hb; add(g, new THREE.TorusGeometry(0.72, 0.05, 6, 20, Math.PI), M_STONED, 0, 3.68, -0.32);
  add(g, SPH, M_GOLD, 0, 4.66, 0).scale.setScalar(0.16);
  plaque(g, '玄關', 1.3, 0.66, 0, 2.45, 0.34, 0, { carved: true }); const nm = label(name, { size: 0.5, w: 300 }); nm.position.set(0, 5.4, 0); g.add(nm);
  const ring = add(g, new THREE.PlaneGeometry(6, 6), addMat(TX.ring, '#7fd3ff', { opacity: 0.55 }), 0, 0.08, 0); ring.rotation.x = -Math.PI / 2;
  const gl = glow('#7fd3ff', 6, 0, 2.2, 0, g, 0.5); const o = { x, z, name, g, kind: 'relay', on: false };
  ANIM.push((tt) => { ring.rotation.z = tt * 0.5; gl.material.opacity = (o.on ? 0.85 : 0.4) + Math.sin(tt * 2.4) * 0.12; ring.material.opacity = o.on ? 0.8 : 0.4; });
  bake(g, [ring]); col(x, z, 1.5); return o;
}

/* ═════════════ 七種情緒心魔（氣酒懶色財疑傲）：拂塵淨心島的軟萌造型＋各自的招式 ═════════════ */
const ET = {
  qi: { ch: '氣', hp: 30, spd: 3.6, dmg: 9, r: 0.95, col: '#ff4d3d', flaw: 2, orb: 0, pan: 2, lunge: 1, tip: '衝撞' },
  jiu: { ch: '酒', hp: 46, spd: 2.4, dmg: 8, r: 1.1, col: '#a46bff', flaw: 2, orb: 0, pan: 3, trail: 1, tip: '酒氣留痕' },
  lan: { ch: '懶', hp: 64, spd: 1.5, dmg: 6, r: 1.2, col: '#7fb89a', flaw: 2, orb: 1, pan: 3, drain: 1, tip: '拖垮體力' },
  se: { ch: '色', hp: 24, spd: 4.1, dmg: 6, r: 0.85, col: '#ff5fb0', flaw: 2, orb: 1, pan: 2, zig: 1, tip: '迷惑顛倒' },
  cai: { ch: '財', hp: 34, spd: 4.0, dmg: 5, r: 0.95, col: '#ffc23d', flaw: 2, orb: 2, pan: 4, thief: 1, tip: '偷盤纏' },
  yi: { ch: '疑', hp: 38, spd: 3.1, dmg: 7, r: 0.95, col: '#6fa8ff', flaw: 3, orb: 2, pan: 3, blink: 1, tip: '閃現・分身' },
  ao: { ch: '傲', hp: 90, spd: 2.7, dmg: 20, r: 1.3, col: '#ff9a3a', flaw: 4, orb: 2, pan: 6, armor: 1, tip: '硬殼・震地' },
};
/* 心魔的身體：麻糬身形，下襬微微波浪（v261214.6 定的外形）；
   材質在 v261214.8 改成水晶寶寶般晶亮半透明的果凍，見 foeMat */
const GHOST = (() => {
  const P = [[0.001, 0.06], [0.4, 0.03], [0.76, 0.08], [0.88, 0.2], [0.9, 0.4], [0.87, 0.62], [0.77, 0.84], [0.6, 1.02], [0.34, 1.15], [0.001, 1.2]];
  const pts = new THREE.SplineCurve(P.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(36).map(v => new THREE.Vector2(Math.max(0.001, v.x), v.y));
  const g = new THREE.LatheGeometry(pts, 44), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x);
    if (y < 0.2) pos.setY(i, y + Math.sin(a * 7) * 0.035 * (1 - y / 0.2));   // 下襬的波浪
    const k = 1 + 0.018 * Math.sin(5 * x + 3 * y) * Math.sin(4 * z + 1); pos.setX(i, x * k); pos.setZ(i, z * k * 0.94); }   // 一點點不規則，像手縫的布偶
  g.computeVertexNormals(); return g;
})();
// 每一種心魔的底色（v261214.8 起：外形不變，身體改成像水晶寶寶、果凍那樣晶亮半透明，裡面透出光和小氣泡）
const FOE_BODY = { qi: '#f0382e', jiu: '#9a5cf0', lan: '#5fcf96', se: '#ff5fae', cai: '#ffb21e', yi: '#4f93ff', ao: '#ff7a22' };
function foeMat(type) {
  const col = new THREE.Color(FOE_BODY[type] || ET[type].col), W = new THREE.Color('#ffffff');
  const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, specularIntensity: 1, ior: 1.6,
    transparent: true, emissive: new THREE.Color(ET[type].col).multiplyScalar(0.08) });
  m.userData.u = { glowCol: { value: col.clone().lerp(W, 0.18) }, rimColor: { value: col.clone().lerp(W, 0.72) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, m.userData.u);
    sh.fragmentShader = 'uniform vec3 glowCol; uniform vec3 rimColor;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float nv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), fr = pow(1.0 - nv, 2.0);
       diffuseColor.rgb *= mix(1.0, 0.55, fr);                                       // 邊緣顏色比較濃，像果凍越厚越深
       diffuseColor.a = mix(0.64, 0.96, fr);                                          // 中間透、邊緣實
       totalEmissiveRadiance += glowCol * pow(nv, 1.6) * 0.32;                        // 光從裡面透出來
       totalEmissiveRadiance += rimColor * pow(1.0 - nv, 5.0) * 0.5;                 // 邊緣亮一圈
       vec3 rv = reflect(-normalize(vViewPosition), normal);                          // 映著天空：朝上的面反出一片亮、朝下的面暗一點，像沾了水
       float sky = smoothstep(0.2, 0.8, rv.y) * pow(1.0 - nv, 1.3);
       totalEmissiveRadiance += vec3(0.95, 0.97, 1.0) * sky * 0.75;
       totalEmissiveRadiance += vec3(1.0) * smoothstep(0.93, 0.975, dot(normal, normalize(vec3(-0.45, 0.62, 0.65)))) * 1.9;   // 左上大反光點（邊緣清楚，像水晶）
       totalEmissiveRadiance += vec3(1.0) * pow(max(dot(normal, normalize(vec3(-0.45, 0.62, 0.65))), 0.0), 30.0) * 0.5;      // 反光點外圍的柔光
       totalEmissiveRadiance += vec3(1.0) * smoothstep(0.975, 0.99, dot(normal, normalize(vec3(0.42, -0.3, 0.86)))) * 1.1;    // 右下小反光點
       totalEmissiveRadiance += vec3(1.0) * smoothstep(0.985, 0.995, dot(normal, normalize(vec3(0.15, 0.75, 0.64)))) * 0.9;   // 頭頂一小點`); };
  m.customProgramCacheKey = () => 'foeJelly'; m.userData.base = col.clone(); m.userData.emi = m.emissive.clone();
  return m;
}
// 身體裡面一顆比較亮的核心和幾顆小氣泡，隔著半透明的外皮看得到，才有水晶寶寶的厚度
const FOE_CORE = {}, FOE_BUB = new THREE.SphereGeometry(1, 10, 8), FOE_BUBM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
function foeCore(type, body) {
  const W = new THREE.Color('#ffffff');
  const cm = FOE_CORE[type] || (FOE_CORE[type] = new THREE.MeshBasicMaterial({ color: new THREE.Color(FOE_BODY[type] || ET[type].col).lerp(W, 0.35), transparent: true, opacity: 0.55, depthWrite: false }));
  const c = new THREE.Mesh(GHOST, cm); c.scale.set(0.6, 0.55, 0.6); c.position.y = 0.2; c.renderOrder = -1; body.add(c);
  for (const [x, y, z, r] of [[-0.32, 0.78, 0.22, 0.07], [0.28, 0.42, 0.3, 0.05], [0.1, 0.95, -0.1, 0.04], [-0.18, 0.3, -0.25, 0.06]]) {
    const b = new THREE.Mesh(FOE_BUB, FOE_BUBM); b.position.set(x, y, z); b.scale.setScalar(r); b.renderOrder = -1; body.add(b); }
}
// 臉貼在身體正面：和身體同一個形狀、往外一點點，從正面投影貼圖，所以臉會跟著身體轉、跟著弧面彎，不再是一張永遠對著鏡頭的貼紙
const FACE_GEO = (() => { const g = GHOST.clone(), pos = g.attributes.position, uv = g.attributes.uv, CY = 0.66, HS = 0.56;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z > 0.05) uv.setXY(i, x / HS * 0.5 + 0.5, (y - CY) / HS * 0.5 + 0.5); else uv.setXY(i, -1, -1); }
  return g; })();
const FOE_EYE = new THREE.MeshPhysicalMaterial({ color: '#1d1512', roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
/* 心魔的臉：一看就知道是哪一種毛病（酒＝醉眼紅鼻、色＝色瞇瞇、財＝員外笑、氣＝怒眉、懶＝睡眼、疑＝大小眼、傲＝鼻孔朝天） */
function drawFoeFace(k, g) {
  const INK = '#1a0c28', W = '#fffdf4', L = 64, Y = 50;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const eye = (x, y, rx, ry, px = 0, py = 2) => { g.fillStyle = W; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.ellipse(x + px, y + py, rx * 0.6, ry * 0.65, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + px - 3, y + py - 4, 3, 0, TAU); g.fill(); };
  const line = (w, c, f) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); f(); g.stroke(); };
  const blush = (a = 0.55, c = '255,110,150') => { for (const s of [-1, 1]) { g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.ellipse(L + s * 38, 74, 13, 8, 0, 0, TAU); g.fill(); } };
  if (k === 'jiu') {   // 醉眼：眼皮垂一半、眼神飄、紅鼻頭、歪嘴傻笑
    for (const s of [-1, 1]) { eye(L + s * 24, Y + 2, 13, 14, s * 3, 4); g.fillStyle = '#5a2a6a'; g.beginPath(); g.ellipse(L + s * 24, Y - 4, 15, 11, 0, Math.PI, TAU); g.fill(); line(4, INK, () => { g.moveTo(L + s * 24 - 14, Y - 1); g.lineTo(L + s * 24 + 14, Y - 1); }); }
    blush(0.75, '255,90,120'); g.fillStyle = '#ff4a5a'; g.beginPath(); g.arc(L, 70, 8, 0, TAU); g.fill();
    line(4, INK, () => { g.moveTo(48, 90); g.quadraticCurveTo(58, 98, 68, 90); g.quadraticCurveTo(74, 86, 80, 92); });
  } else if (k === 'se') {   // 色瞇瞇：眼睛瞇成彎線往下瞄、挑眉、兩撇八字鬍、口水
    for (const s of [-1, 1]) { line(5, INK, () => { g.moveTo(L + s * 24 - 13, Y + 2); g.quadraticCurveTo(L + s * 24, Y + 10, L + s * 24 + 13, Y + 2); }); line(4, INK, () => { g.moveTo(L + s * 24 - 12, Y - 14 + (s > 0 ? -5 : 0)); g.quadraticCurveTo(L + s * 24, Y - 22, L + s * 24 + 12, Y - 15 + (s > 0 ? -5 : 0)); }); }
    blush(0.8); line(5, INK, () => { g.moveTo(L - 4, 80); g.quadraticCurveTo(L - 16, 76, L - 24, 84); g.moveTo(L + 4, 80); g.quadraticCurveTo(L + 16, 76, L + 24, 84); });
    line(4, INK, () => { g.moveTo(50, 90); g.quadraticCurveTo(64, 100, 78, 88); }); g.fillStyle = '#9ad8ff'; g.beginPath(); g.ellipse(74, 100, 3.5, 6, 0, 0, TAU); g.fill();
  } else if (k === 'cai') {   // 員外笑：笑成彎月的眼、張大嘴哈哈笑、八字鬍
    for (const s of [-1, 1]) line(5, INK, () => { g.arc(L + s * 24, Y + 6, 11, Math.PI + 0.3, TAU - 0.3); });
    blush(0.6, '255,150,80'); g.fillStyle = '#7a1a2a'; g.beginPath(); g.moveTo(46, 82); g.quadraticCurveTo(64, 80, 82, 82); g.quadraticCurveTo(80, 108, 64, 108); g.quadraticCurveTo(48, 108, 46, 82); g.fill(); g.fillStyle = '#ff7a8a'; g.beginPath(); g.ellipse(64, 101, 9, 5, 0, 0, TAU); g.fill(); g.fillStyle = W; g.fillRect(52, 82, 24, 5);
    line(6, INK, () => { g.moveTo(L - 2, 76); g.quadraticCurveTo(L - 18, 70, L - 30, 78); g.moveTo(L + 2, 76); g.quadraticCurveTo(L + 18, 70, L + 30, 78); });
  } else if (k === 'qi') {   // 怒：倒八字眉、咬牙
    for (const s of [-1, 1]) { eye(L + s * 24, Y + 4, 12, 13, 0, 1); line(6, INK, () => { g.moveTo(L + s * 38, Y - 18); g.lineTo(L + s * 12, Y - 8); }); }
    g.fillStyle = W; g.fillRect(46, 82, 36, 14); line(3, INK, () => { g.rect(46, 82, 36, 14); g.moveTo(46, 89); g.lineTo(82, 89); for (let x = 55; x < 82; x += 9) { g.moveTo(x, 82); g.lineTo(x, 96); } });
  } else if (k === 'lan') {   // 懶：閉眼、打哈欠
    for (const s of [-1, 1]) line(4, INK, () => { g.arc(L + s * 24, Y + 2, 11, 0.2, Math.PI - 0.2); });
    g.fillStyle = '#3a1a3a'; g.beginPath(); g.ellipse(64, 90, 9, 11, 0, 0, TAU); g.fill(); blush(0.3, '160,220,190');
  } else if (k === 'yi') {   // 疑：一大一小眼往旁邊瞄、一邊挑眉、嘴巴歪扭
    eye(L - 24, Y + 2, 10, 9, 4, 1); eye(L + 24, Y, 15, 18, 6, 1);
    line(4, INK, () => { g.moveTo(L - 34, Y - 8); g.lineTo(L - 14, Y - 10); g.moveTo(L + 12, Y - 24); g.quadraticCurveTo(L + 26, Y - 32, L + 40, Y - 22); });
    line(4, INK, () => { g.moveTo(50, 90); g.quadraticCurveTo(56, 84, 62, 90); g.quadraticCurveTo(68, 96, 76, 88); });
  } else if (k === 'ao') {   // 傲：眼皮半垂、斜眼看人、一邊嘴角翹起
    for (const s of [-1, 1]) { eye(L + s * 24, Y + 4, 13, 13, 0, 5); g.fillStyle = '#4a3626'; g.fillRect(L + s * 24 - 15, Y - 12, 30, 14); line(4, INK, () => { g.moveTo(L + s * 24 - 14, Y + 2); g.lineTo(L + s * 24 + 14, Y + 2); }); }
    line(4, INK, () => { g.moveTo(52, 90); g.lineTo(66, 90); g.quadraticCurveTo(74, 90, 80, 82); });
  } else { for (const s of [-1, 1]) eye(L + s * 24, Y, 13, 17); line(4, INK, () => g.arc(64, 84, 10, 0.25, Math.PI - 0.25)); }
}
const FACE = {}, NAMETX = {};
for (const k in ET) {
  const d = ET[k];
  // 臉：每隻心魔一種神情（酒醉眼、色瞇瞇、員外笑⋯），畫法見 drawFoeFace
  { const c = mk(256, 256), g = c.getContext('2d'); g.scale(2, 2); drawFoeFace(k, g); FACE[k] = texOf(c); }
  // 頭頂的漂浮名牌：一個大字，描邊＋發光
  { const c = mk(128, 128), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 84px ${SERIF}`; g.lineJoin = 'round';
    for (const [w, al] of [[22, 0.1], [15, 0.18], [9, 0.3]]) { g.lineWidth = w; g.strokeStyle = d.col + Math.round(al * 255).toString(16).padStart(2, '0'); g.strokeText(d.ch, 64, 70); }
    g.lineWidth = 8; g.strokeStyle = '#1a0c28'; g.strokeText(d.ch, 64, 70); g.fillStyle = d.col; g.fillText(d.ch, 64, 70); NAMETX[k] = texOf(c); }
}
const CONE = new THREE.ConeGeometry(0.16, 0.5, 6);
/* 心魔的道具：酒→古代執壺、色→摺扇、財→員外帽與金元寶、氣→握拳、懶→睡帽與枕頭、疑→放大鏡、傲→金冠與披風 */
const FOE_GEO = { hand: new THREE.SphereGeometry(0.2, 10, 8), ball: new THREE.SphereGeometry(1, 14, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 14), cone: new THREE.ConeGeometry(1, 1, 14), ring: new THREE.TorusGeometry(1, 0.16, 8, 22), fan: new THREE.CircleGeometry(1, 16, Math.PI * 0.18, Math.PI * 0.64), box: new THREE.BoxGeometry(1, 1, 1), cape: new THREE.PlaneGeometry(1, 1, 1, 4) };
const FOE_M = { horn: new THREE.MeshPhysicalMaterial({ color: '#efe2c6', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }), pot: std('#5aa89a', { roughness: 0.35, emissive: '#0e2a24' }), potRim: std('#c8a46a', { metalness: 0.6, roughness: 0.35 }), red: lam('#d8343a', { emissive: '#3a0808' }), fan: lam('#ffd0e4', { side: THREE.DoubleSide, emissive: '#3a1028' }), rib: lam('#7a3a1a'), hat: lam('#22202a', { emissive: '#0a0a10' }), cap: lam('#c8e8ff', { emissive: '#1a2a3a' }), pom: lam('#ffffff', { emissive: '#333' }), pillow: lam('#f4ead0', { emissive: '#2a2418' }), wood: lam('#8a5a2a'), lens: new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.35, depthWrite: false }), cape: lam('#b0242a', { side: THREE.DoubleSide, emissive: '#2a0606' }) };
const LABEL_JIU = (() => { const c = mk(64, 64), g = c.getContext('2d'); g.fillStyle = '#d8343a'; g.fillRect(6, 6, 52, 52); g.fillStyle = '#fff2c8'; g.font = `900 40px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('酒', 32, 34); return texOf(c); })();
function makeIngot(s) {   // 金元寶：中間鼓、兩頭翹
  const g = new THREE.Group(); g.scale.setScalar(s);
  const b = add(g, FOE_GEO.ball, M_GOLD, 0, 0, 0); b.scale.set(0.5, 0.2, 0.3);
  for (const x of [-1, 1]) { const e = add(g, FOE_GEO.ball, M_GOLD, x * 0.42, 0.12, 0); e.scale.set(0.16, 0.14, 0.22); }
  const t = add(g, FOE_GEO.ball, M_GOLD, 0, 0.16, 0); t.scale.set(0.2, 0.16, 0.18); return g;
}

/* 主角人偶：群島 Q 版人偶放大 FIG_S 倍，右手握孝光拂塵（遊戲的 buildHero 和群島的玄關錄島都用這個） */
function heroDoll(gen) { const F = makeFigure(gen), root = new THREE.Group(); F.root.scale.setScalar(FIG_S); root.add(F.root); const sw = sword(); F.arms[1].add(sw); sw.position.set(0, -0.32, 0.0); return { F, root, sword: sw }; }

/* 樹：聖業的銀杏（金葉或綠葉）、凡塵的松柏，拆成樹幹、樹冠零件，最後用 plantMeshes 一次畫完（InstancedMesh） */
function ginTree(L, x, z, s, gold) {
  L.trunk.push({ x, y: 1.1 * s, z, sx: 0.28 * s, sy: 2.2 * s, sz: 0.28 * s, c: '#8a5a3a' });
  for (let k = 0; k < 3; k++) L.top.push({ x: x + rand(-0.6, 0.6) * s, y: (2.6 + k * 0.7) * s, z: z + rand(-0.6, 0.6) * s, sx: (1.7 - k * 0.3) * s, c: gold ? ['#f3c444', '#ffd66a', '#e8a838'][k] : ['#4fb88a', '#6fd0a0', '#3fa078'][k] });
}
function pineTree(L, x, z, s) {
  L.trunk.push({ x, y: 0.8 * s, z, sx: 0.25 * s, sy: 1.6 * s, sz: 0.25 * s, c: '#5a3a2a' });
  for (let k = 0; k < 3; k++) L.cone.push({ x, y: (1.7 + k * 1.05) * s, z, sx: (1.5 - k * 0.38) * s, sy: 1.7 * s, sz: (1.5 - k * 0.38) * s, c: ['#2d5a46', '#356a52', '#3d7a5c'][k] });
}
function plantMeshes(L, parent = scene) {
  const flat = new THREE.MeshLambertMaterial({ color: '#fff', flatShading: true }), out = [];
  if (L.trunk.length) out.push(instanced(new THREE.CylinderGeometry(1, 1.3, 1, 7), lam('#fff'), L.trunk, parent));
  if (L.top.length) out.push(instanced(new THREE.IcosahedronGeometry(1, 1), flat, L.top, parent));
  if (L.cone.length) out.push(instanced(new THREE.ConeGeometry(1, 1, 7), flat, L.cone, parent));
  if (L.rock && L.rock.length) out.push(instanced(new THREE.DodecahedronGeometry(1, 0), flat, L.rock, parent));
  return out;
}

/* 一隻心魔的模型：身體、臉、手腳、道具、頭頂的名牌、腳下的光和影子（還沒放進場景，也還沒有血量和行為） */
function foeModel(type, small) {
  const d = ET[type], g = new THREE.Group(); const R = d.r * (small ? 0.62 : 1);
  const pv = new THREE.Group(); g.add(pv);   // 身體、臉、道具都掛在 pv 上，搖搖晃晃時影子與名牌不跟著歪
  const P2 = {};   // 會動的零件
  const mat = foeMat(type);
  const body = new THREE.Mesh(GHOST, mat); body.scale.setScalar(R * 1.25); pv.add(body); foeCore(type, body);
  const face = new THREE.Mesh(FACE_GEO, new THREE.MeshStandardMaterial({ map: FACE[type], transparent: true, depthWrite: false, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  face.scale.setScalar(1.012); face.renderOrder = 2; body.add(face);
  const acc = mat;   // 手和腳跟身體同一塊布
  P2.feet = [-1, 1].map(s => { const f = add(pv, FOE_GEO.ball, mat, s * R * 0.42, -0.3, R * 0.12); f.scale.set(R * 0.27, R * 0.17, R * 0.34); return f; });
  const hand = (sx, y, zz) => { const a = new THREE.Group(); a.position.set(sx * R * 0.95, y, zz); pv.add(a); const h = add(a, FOE_GEO.hand, acc); h.scale.set(R * 1.25, R * 1.1, R * 1.15); return a; };
  if (type === 'qi') {
    for (const s of [-1, 1]) { const h = add(pv, CONE, FOE_M.horn, s * R * 0.5, R * 1.35, 0); h.rotation.z = -s * 0.4; h.scale.setScalar(R * 1.2); }
    P2.fist = hand(1, R * 0.95, R * 0.45); P2.fist2 = hand(-1, R * 0.7, R * 0.3);
  }
  if (type === 'jiu') {   // 古代執壺：圓肚、細頸、壺嘴、提把、紅紙「酒」
    P2.arm = hand(1, R * 0.75, R * 0.55); const pot = new THREE.Group(); pot.position.set(0, R * 0.25, 0); pot.scale.setScalar(R * 0.95); P2.arm.add(pot);
    const bel = add(pot, FOE_GEO.ball, FOE_M.pot, 0, 0, 0); bel.scale.set(0.34, 0.3, 0.34);
    const nk = add(pot, FOE_GEO.cyl, FOE_M.pot, 0, 0.36, 0); nk.scale.set(0.1, 0.24, 0.1);
    const rim = add(pot, FOE_GEO.ring, FOE_M.potRim, 0, 0.48, 0); rim.scale.setScalar(0.12); rim.rotation.x = Math.PI / 2;
    const sp = add(pot, FOE_GEO.cyl, FOE_M.pot, 0, 0.12, 0.34); sp.scale.set(0.05, 0.36, 0.05); sp.rotation.x = 0.8;
    const hd = add(pot, FOE_GEO.ring, FOE_M.potRim, 0, 0.12, -0.3); hd.scale.setScalar(0.16); hd.rotation.y = Math.PI / 2;
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: LABEL_JIU, transparent: true })); lb.position.set(0, 0, 0.345); pot.add(lb);
    P2.pot = pot; hand(-1, R * 0.55, R * 0.35);
  }
  if (type === 'se') {   // 摺扇＋挑眉＋往前湊
    P2.arm = hand(1, R * 0.9, R * 0.5); const fan = new THREE.Group(); fan.position.set(0, R * 0.15, 0); P2.arm.add(fan);
    const f = add(fan, FOE_GEO.fan, FOE_M.fan, 0, 0, 0); f.scale.setScalar(R * 0.75); f.rotation.z = -Math.PI / 2 - 0.2;
    for (let i = 0; i < 5; i++) { const r = add(fan, FOE_GEO.box, FOE_M.rib, 0, 0, 0.01); r.scale.set(0.025, R * 0.72, 0.02); const a = -0.2 - Math.PI * 0.18 - (i / 4) * Math.PI * 0.64; r.position.set(Math.cos(a + Math.PI / 2) * R * 0.36, Math.sin(a + Math.PI / 2) * R * 0.36, 0.01); r.rotation.z = a; }
    P2.fan = fan; P2.arm2 = hand(-1, R * 0.6, R * 0.4);
  }
  if (type === 'cai') {   // 員外：黑色員外帽（兩邊有翅）、雙手捧金元寶、肚子圓
    const hat = new THREE.Group(); hat.position.set(0, R * 1.42, -R * 0.05); pv.add(hat);
    const hb = add(hat, FOE_GEO.box, FOE_M.hat, 0, 0, 0); hb.scale.set(R * 0.95, R * 0.42, R * 0.85);
    const hb2 = add(hat, FOE_GEO.box, FOE_M.hat, 0, R * 0.26, -R * 0.12); hb2.scale.set(R * 0.8, R * 0.3, R * 0.55);
    for (const s of [-1, 1]) { const w = add(hat, FOE_GEO.box, FOE_M.hat, s * R * 0.78, R * 0.12, -R * 0.2); w.scale.set(R * 0.7, R * 0.07, R * 0.16); w.rotation.z = s * 0.15; }
    const gem = add(hat, FOE_GEO.ball, M_GOLD, 0, R * 0.02, R * 0.44); gem.scale.setScalar(R * 0.1);
    const ing = makeIngot(R * 1.15); ing.position.set(0, R * 0.62, R * 1.0); pv.add(ing); P2.ingot = ing;
    P2.arm = hand(1, R * 0.55, R * 0.95); P2.arm2 = hand(-1, R * 0.55, R * 0.95); P2.arm.position.x = R * 0.45; P2.arm2.position.x = -R * 0.45; P2.fat = 1;
  }
  if (type === 'lan') {   // 睡帽（垂下來的尖帽＋毛球）、腋下夾枕頭
    const cap = new THREE.Group(); cap.position.set(0, R * 1.28, 0); cap.rotation.z = -0.9; pv.add(cap);
    const cn = add(cap, FOE_GEO.cone, FOE_M.cap, 0, R * 0.4, 0); cn.scale.set(R * 0.55, R * 0.9, R * 0.55);
    const pm = add(cap, FOE_GEO.ball, FOE_M.pom, 0, R * 0.88, 0); pm.scale.setScalar(R * 0.16); P2.cap = cap;
    const pl = add(pv, FOE_GEO.box, FOE_M.pillow, -R * 1.0, R * 0.55, 0); pl.scale.set(R * 0.35, R * 0.55, R * 0.8); pl.rotation.z = 0.3; hand(-1, R * 0.4, R * 0.5);
  }
  if (type === 'yi') {   // 放大鏡＋頭上一個問號
    P2.arm = hand(1, R * 0.95, R * 0.6); const mg = new THREE.Group(); mg.position.set(0, R * 0.35, R * 0.1); P2.arm.add(mg);
    const rg = add(mg, FOE_GEO.ring, FOE_M.potRim, 0, 0, 0); rg.scale.setScalar(R * 0.32);
    const ln = new THREE.Mesh(new THREE.CircleGeometry(R * 0.3, 18), FOE_M.lens); mg.add(ln);
    const hd = add(mg, FOE_GEO.cyl, FOE_M.wood, 0, -R * 0.5, 0); hd.scale.set(R * 0.06, R * 0.4, R * 0.06); P2.mg = mg;
    hand(-1, R * 0.6, R * 0.3);
  }
  if (type === 'ao') {   // 金冠、紅披風、雙手插腰、下巴抬高
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, h = add(pv, CONE, M_GOLD, Math.cos(a) * R * 0.45, R * 1.5, Math.sin(a) * R * 0.45); h.scale.setScalar(R * 0.9); }
    const cp = add(pv, FOE_GEO.cape, FOE_M.cape, 0, R * 0.6, -R * 0.95); cp.scale.set(R * 1.9, R * 1.4, 1); cp.rotation.x = 0.25; P2.cape = cp;
    for (const s of [-1, 1]) hand(s, R * 0.55, -R * 0.1).position.x = s * R * 1.05;
  }
  const nm = new THREE.Sprite(new THREE.SpriteMaterial({ map: NAMETX[type], transparent: true, depthWrite: false, fog: false })); nm.scale.setScalar(R * 1.35 + 0.35); nm.position.set(0, R * 2.55, 0); nm.renderOrder = 6; g.add(nm);
  glow(d.col, R * 2.6, 0, -0.25, 0, g, 0.16); g.add(shadowBlob(R * 2.6));   // 腳下淡淡一圈本色光，不再整隻罩在光暈裡
  return { d, g, pv, P2, body, mat, face, nm, R };
}
/* 心魔的姿勢（每格呼叫）：酒搖晃抬壺、色往前湊搖扇、財捧元寶、氣跺腳揮拳、懶歪一邊、疑東張西望、傲抬下巴披風飄、小腳一步一步走 */
function foePose(e, t, near, wind) {
  const P2 = e.P2, pv = e.pv, R = e.r, ph = e.ph, ty = e.type; pv.rotation.set(0, 0, 0); pv.position.set(0, 0, 0);
  if (ty === 'jiu') {
    pv.rotation.z = Math.sin(t * 2.1 + ph) * 0.24; pv.rotation.x = Math.sin(t * 1.3 + ph) * 0.1;
    const sip = (t * 0.45 + ph) % 1, k = sip > 0.78 ? Math.sin(((sip - 0.78) / 0.22) * Math.PI) : 0;   // 每兩秒多抬壺喝一口
    e.sipK = k; if (P2.arm) { P2.arm.rotation.x = -k * 1.6; P2.arm.position.y = R * (0.75 + k * 0.35); P2.pot.rotation.x = -k * 1.2; }
  } else if (ty === 'se') {
    pv.rotation.x = near ? 0.28 : 0.12; pv.rotation.z = Math.sin(t * 7 + ph) * 0.07;   // 往前湊、扭來扭去
    if (P2.arm) { P2.arm.rotation.z = Math.sin(t * 14 + ph) * 0.45; P2.arm2.rotation.x = Math.sin(t * 5 + ph) * 0.4; }
  } else if (ty === 'cai') {
    pv.rotation.z = Math.sin(t * 3.2 + ph) * 0.14; pv.position.y = Math.abs(Math.sin(t * 3.2 + ph)) * 0.08;   // 員外踱步：左搖右擺
    const up = 0.5 + 0.5 * Math.sin(t * 6.4 + ph); P2.ingot.position.y = R * (0.6 + up * 0.25); P2.ingot.rotation.y = Math.sin(t * 2 + ph) * 0.3;
    P2.arm.position.y = P2.arm2.position.y = R * (0.5 + up * 0.25);
  } else if (ty === 'qi') {
    pv.position.y = Math.abs(Math.sin(t * 9 + ph)) * 0.12; pv.rotation.z = Math.sin(t * 18 + ph) * (wind ? 0.08 : 0.03);   // 跺腳、氣到發抖
    P2.fist.rotation.x = -1.2 + Math.sin(t * 11 + ph) * 0.7; P2.fist2.rotation.x = Math.sin(t * 9 + ph + 1) * 0.4;
  } else if (ty === 'lan') {
    pv.rotation.z = 0.22 + Math.sin(t * 1.2 + ph) * 0.05; pv.position.y = -0.1;   // 歪一邊、拖著走
    if (P2.cap) P2.cap.rotation.z = -0.9 + Math.sin(t * 1.5 + ph) * 0.12;
  } else if (ty === 'yi') {
    pv.rotation.y = Math.sin(t * 2.6 + ph) * 0.55; pv.position.y = Math.abs(Math.sin(t * 8 + ph)) * 0.06;   // 東張西望、躡手躡腳
    if (P2.mg) { P2.arm.rotation.x = -0.5 + Math.sin(t * 2.6 + ph) * 0.25; P2.mg.rotation.y = Math.sin(t * 2.6 + ph) * 0.4; }
  } else if (ty === 'ao') {
    pv.rotation.x = -0.16; pv.rotation.z = Math.sin(t * 1.6 + ph) * 0.05;   // 下巴抬高、挺胸
    if (P2.cape) P2.cape.rotation.x = 0.25 + Math.sin(t * 3 + ph) * 0.12 + (e.st === 'chase' ? 0.2 : 0);
  }
  if (P2.feet) { const w = t * (ty === 'lan' ? 4 : ty === 'se' || ty === 'qi' ? 10 : 7) + ph; P2.feet.forEach((f, i) => { const s = Math.sin(w + i * Math.PI); f.position.z = R * (0.12 + s * 0.16); f.position.y = -0.3 + Math.max(0, s) * 0.08; }); }   // 小腳一步一步走
}

return { mk, texOf, radialTex, TX, addMat, spriteMat, GLOWS, glow, flick, label, plaque, emojiSprite, lam, std, add, BOX, CYL, SPH, CONE4, box, cyl, BAKE_M, bake, fader, makeFigure, poseFigure, FIG_S, shadowBlob, sword, instanced, M_RED, M_REDD, M_WOOD, M_STONE, M_STONED, M_CREAM, M_GOLD, M_ROOF, M_ROOFJ, TILE_TX, tileTex, ROOF_MATS, roofMats, ROOF_GEO, roofGeo, roof, lantern, stoneLamp, signboard, eaves, LATTICE_TX, latticeTex, lattice, censer, stripeTex, AWN_Y, AWN_FRONT, AWN_G, awningGeo, crate, sack, ROPE_UP, rope, makeStall, makeWorkStall, vegStall, makeGate, makePlatform, makeLanternLine, makePost, makeRelay, ET, GHOST, FOE_BODY, foeMat, FOE_CORE, FOE_BUB, FOE_BUBM, foeCore, FACE_GEO, FOE_EYE, drawFoeFace, FACE, NAMETX, CONE, FOE_GEO, FOE_M, LABEL_JIU, makeIngot, heroDoll, ginTree, pineTree, plantMeshes, foeModel, foePose };
}
