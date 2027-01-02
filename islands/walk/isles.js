/* 每座島都能走上去：木橋怎麼走、每座島從哪裡上岸、去哪座島的選單、筋斗雲。
   只有 walk.js 用；開關是 createWalk 的 allIsles（沒開就只有原本三座島）。 */

// 選單：照群島的四個區域排，名字不寫「島」字，四個一排在手機上才放得下
export const MENU = [
  ['佛堂和渡口', [['temple', '全真'], ['gate', '迎賓'], ['dock', '渡口'], ['hope', '希望'], ['yoga', '瑜伽']]],
  ['課程', [['c1', '好玩'], ['c2', '好愛'], ['c3', '春遊'], ['c4', '好賺'], ['c5', '法會'], ['c6', '重啟'], ['c7', '秋遊'], ['c8', '走走'], ['c9', '歡樂'], ['p2', '氣球'], ['p4', '靈數'], ['p6', '翻轉'], ['p8', '料理'], ['chef', '廚神養成']]],
  ['幹部', [['g1', '班務'], ['g2', '人事'], ['g4', '學術'], ['g5', '輔導'], ['g6', '總務'], ['g7', '影音'], ['g8', '活動']]],
  ['外海', [['fuchen', '拂塵淨心'], ['jishi', '濟世靈山'], ['puti', '清淨菩提'], ['xinmo', '心魔'], ['xuanguan', '玄關錄'], ['touhu', '投壺'], ['tongxin', '同心'], ['zhili', '禮節'], ['rixing', '日行疑善'], ['truth', '真心話'], ['stage', '青春舞台'], ['omg', '荒誕派對'], ['bottle', '漂流瓶'], ['zhongyi', '中一'], ['newisle', '忠恕']]],
];
export const NAMES = Object.fromEntries(MENU.flatMap(([, L]) => L.map(([k, n]) => [k, n + '島'])));
Object.assign(NAMES, { truth: '真心話冒險島' });

/* 每座島的主鍵：圖示、字（四個字以內）、按了做什麼（'card'＝打開這座島的資訊卡，其他是 K.card 裡的名字） */
const ACT = { stage: ['▶️', '看 MV', 'mv'], truth: ['🎤', '聽心聲', 'truth'], bottle: ['🍾', '寫瓶中信', 'letter'], fuchen: ['🪶', '玩遊戲'], touhu: ['🏺', '玩投壺'], tongxin: ['🏮', '玩遊戲'], zhili: ['🎐', '玩遊戲'], rixing: ['🩴', '玩遊戲'], xinmo: ['⚔️', '玩遊戲'], xuanguan: ['⛩️', '玩遊戲'], omg: ['🎉', '玩遊戲'], chef: ['🍳', '玩遊戲'], jishi: ['🎋', '抽籤'], puti: ['🪷', '吹雲霧'],
  temple: ['⛩️', '看道院'], dock: ['🛶', '看渡口'], gate: ['🎊', '看介紹'], hope: ['🍎', '掛祈福卡', 'wish'], yoga: ['🧘', '看瑜伽'], zhongyi: ['🏮', '看晚會'], newisle: ['🏛️', '看道院'] };
export const ACTS = (key, kind) => { const [a, b, f = 'card'] = ACT[key] || (kind === 'course' ? ['📖', '看課程'] : kind === 'pm' ? ['🌤️', '看活動'] : kind === 'cadre' ? ['🙋', '看幹部'] : ['📍', '看介紹']); return [a, b, f]; };

/* 選島地圖的圖示：每座島從斜上方拍的樣子拼成一張圖（walk/tests/thumbs.mjs 產生），順序照 keys */
export const THUMBS = { src: 'walk/isles.webp?v=3', cols: 7, rows: 6, keys: MENU.flatMap(([, L]) => L.map(([k]) => k)) };
/* 把島排開：手機畫面上照真的位置畫，島會擠在一起點不到。這裡切成蜂巢一樣錯開的格子，每座島放進離自己方位最近的格子，
   左右前後的關係大致不變，每一座都有夠大的地方可以點。回傳每座島的中心和一格的大小。 */
export function layout(pts, W, H) {
  const n = pts.length; let best = null;
  for (let c = 4; c <= 14; c++) { const r = Math.ceil(n / c), w = W / (c + 0.5), h = H / r, q = Math.min(w / 58, h / 70); if (!best || q > best.q) best = { q, c, r, w, h }; }
  const { c, r, w, h } = best, cells = []; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) cells.push([w * (i + 0.5 + (j % 2) * 0.5), h * (j + 0.5)]);
  const rank = (d) => { const o = pts.map((p, i) => [p[d], i]).sort((a, b) => a[0] - b[0]), a = []; o.forEach(([, i], k) => { a[i] = (k + 0.5) / n; }); return a; }, rx = rank(0), ry = rank(1), lo = (d) => Math.min(...pts.map((p) => p[d])), hi = (d) => Math.max(...pts.map((p) => p[d])), x0 = lo(0), x1 = hi(0), y0 = lo(1), y1 = hi(1);
  const want = pts.map((p, i) => [W * (0.55 * rx[i] + 0.45 * (p[0] - x0) / (x1 - x0)), H * (0.55 * ry[i] + 0.45 * (p[1] - y0) / (y1 - y0))]), slot = cells.map((_, i) => (i < n ? i : -1)), cost = (i, k) => (i < 0 ? 0 : (want[i][0] - cells[k][0]) ** 2 + ((want[i][1] - cells[k][1]) * W / H) ** 2);
  for (let go = true, z = 0; go && z < 60; z++) { go = false; for (let a = 0; a < slot.length; a++) for (let b = a + 1; b < slot.length; b++) if (cost(slot[a], b) + cost(slot[b], a) < cost(slot[a], a) + cost(slot[b], b) - 0.01) { [slot[a], slot[b]] = [slot[b], slot[a]]; go = true; } }
  const at = []; slot.forEach((i, k) => { if (i >= 0) at[i] = cells[k]; }); return { at, w, h };
}

/* 沒有棧橋的島：給一組跟棧橋一樣的欄位，讓走路的程式不用分兩套（棧橋那幾段放到無限遠，永遠走不到） */
export function inland(THREE, isl) {
  const V3 = THREE.Vector3, F = 1e6;
  return { key: isl.key, isl, inland: true, dir: new V3(0, 0, 1), side: new V3(1, 0, 0), ang: 0, d0: F, u1: F, u2: F, u3: F, group: null,
    at: (u, v = 0, y = 0) => new V3(isl.x + v, y, isl.z + u), uv: (x, z) => [z - isl.z, x - isl.x] };
}

/* 木橋：跟正式頁的 bridge() 同一套算法（兩頭在邊的正中間、跟邊垂直；轉彎的是圓弧）。
   uv(x, z)＝[從起點沿著橋走了多遠, 離橋中線多遠]；deck(u)＝橋面高。 */
export const RAIL = 1.05;   // 欄杆離中線
export function makeBridges(K, roads) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), out = [];
  for (const [ka, qa, kb, qb = qa + 180] of roads) {
    const a = K.islands[ka] || (ka === 'g3' && K.gateIsl), b = K.islands[kb] || (kb === 'g3' && K.gateIsl); if (!a || !b) continue;
    const ins = ka === 'c6' || kb === 'c6' ? 0.05 : 0.3, p = K.edgeAt(a, qa, 0, ins), q = K.edgeAt(b, qb, 0, ins), turn = ((((qb - qa + 360) % 360) - 180) * Math.PI) / 180;
    const c = Math.hypot(q.x - p.x, q.z - p.z), R = turn ? c / 2 / Math.sin(turn / 2) : 0, len = turn ? R * turn : c, e = (qa * Math.PI) / 180, N = 10, node = (i) => Math.sin((Math.max(0, Math.min(N, i)) / N) * Math.PI) * 1.2;
    const dx = (q.x - p.x) / c, dz = (q.z - p.z) / c, cx = p.x + R * Math.cos(e), cz = p.z - R * Math.sin(e), sg = Math.sign(R) || 1;
    const uv = turn ? (x, z) => { const rx = (cx - x) * sg, rz = (z - cz) * sg; return [wrap(Math.atan2(rz, rx) - e) * R, R - sg * Math.hypot(rx, rz)]; } : (x, z) => { const X = x - p.x, Z = z - p.z; return [X * dx + Z * dz, X * dz - Z * dx]; };
    const at = turn ? (u, v = 0) => { const w = e + u / R, r = R - v; return { x: cx - r * Math.cos(w), z: cz + r * Math.sin(w) }; } : (u, v = 0) => ({ x: p.x + dx * u + dz * v, z: p.z + dz * u - dx * v });
    const deck = (u) => { const t = (u / len) * N, i = Math.floor(t); return node(i) + (node(i + 1) - node(i)) * (t - i) + 0.08; };
    out.push({ a: a.landing?.key || a.key, b: b.landing?.key || b.key, len, uv, at, deck, turn });
  }
  return out;
}

/* 筋斗雲：跟清淨菩提島那朵同一個樣子，只借雲、不借大聖 */
export function makeCloud(K) {
  const { THREE } = K, V = THREE.Vector3; let sd = 29; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  // 每一團：x、y、z、半徑、壓扁多少。+z 是往前飛的方向；扁扁寬寬的一朵，中間平、邊緣一圈鼓起來，後面拖一小段
  const B = [[0, 0.30, 0.05, 0.86, 0.36], [-0.62, 0.30, 0.0, 0.62, 0.50], [0.62, 0.30, -0.02, 0.62, 0.50]];
  for (let k = 0; k < 13; k++) { const a = k / 13 * Math.PI * 2 + (r() - 0.5) * 0.16, q = 0.30 + r() * 0.13, big = 0.85 + 0.3 * Math.abs(Math.sin(a * 1.5 + 0.6)); B.push([Math.sin(a) * 1.22, 0.30 + r() * 0.08, Math.cos(a) * 0.72, q * big, 0.86]); }
  for (const [x, z, q] of [[-0.98, 0.18, 0.34], [-0.72, -0.42, 0.30], [0.95, 0.26, 0.32], [0.78, -0.38, 0.33], [-0.3, 0.62, 0.27], [0.36, 0.64, 0.26]]) B.push([x, 0.47, z, q, 0.88]);
  for (let k = 0; k < 11; k++) { const t = k / 10, q = 0.36 * Math.pow(1 - t * 0.86, 0.9) * (k % 2 ? 0.93 : 1.06); B.push([0.10 + 0.86 * t * t * 0.9 + 0.04 * (k % 2), 0.24 + 0.14 * t * t + 0.02 * (k % 3), -0.86 - 1.02 * t + 0.16 * t * t, q, 0.80]); }
  // 每一團是壓扁的球；法線用全部的團一起算，團和團之間的光影是連起來的，看起來是一朵雲而不是一堆球
  const P = [], N = [], C = [], I = [], g0 = new THREE.SphereGeometry(1, 16, 11), at = g0.attributes.position, ix = g0.index, n = new V(), v = new V(), top = new THREE.Color('#fffaf0'), mid = new THREE.Color('#fff0cf'), low = new THREE.Color('#e3bf92'), c = new THREE.Color();
  for (const [bx, by, bz, br, f] of B) { const base = P.length / 3; for (let i = 0; i < at.count; i++) {
    v.set(bx + at.getX(i) * br, by + at.getY(i) * br * f, bz + at.getZ(i) * br); n.set(0, 0, 0); let deep = 0;
    for (const [x, y, z, q, k] of B) { const dx = (v.x - x) / q, dy = (v.y - y) / (q * k), dz = (v.z - z) / q, d2 = dx * dx + dy * dy + dz * dz, w = Math.exp(-3.2 * Math.max(0, d2 - 0.6)); n.x += w * dx / q; n.y += w * dy / (q * k); n.z += w * dz / q; if (d2 < 1.25) deep += 1.25 - d2; }
    n.normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); const u = Math.min(1, Math.max(0, (v.y - 0.02) / 0.75)); c.copy(low).lerp(mid, Math.min(1, u * 1.9)).lerp(top, Math.max(0, u * 1.6 - 0.6)).multiplyScalar(1 - Math.min(0.10, Math.max(0, deep - 0.35) * 0.09)); C.push(c.r, c.g, c.b); }
    for (let i = 0; i < ix.count; i++) I.push(base + ix.getX(i)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); g0.dispose();
  const g = new THREE.Group(), m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#6b4f2c', emissiveIntensity: 0.35 })); m.castShadow = true; m.receiveShadow = false; g.add(m);
  g.userData.noMerge = true; g.visible = false; K.scene.add(g); return g;
}
export const CLOUD_TOP = 0.62;   // 腳踩在雲上的高度
