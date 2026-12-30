/* 每座島都能走上去：木橋怎麼走、每座島從哪裡上岸、去哪座島的選單、筋斗雲。
   只有 walk.js 用；開關是 createWalk 的 allIsles（沒開就只有原本三座島）。 */

// 選單：照群島的四個區域排，名字不寫「島」字，四個一排在手機上才放得下
export const MENU = [
  ['佛堂和渡口', [['temple', '全真'], ['gate', '迎賓'], ['dock', '渡口'], ['hope', '希望'], ['yoga', '瑜伽']]],
  ['課程', [['c1', '好玩'], ['c2', '好愛'], ['c3', '春遊'], ['c4', '好賺'], ['c5', '法會'], ['c6', '重啟'], ['c7', '秋遊'], ['c8', '走走'], ['c9', '歡樂'], ['p2', '氣球'], ['p4', '靈數'], ['p6', '翻轉'], ['p8', '料理'], ['chef', '廚神養成']]],
  ['幹部', [['g1', '班務'], ['g2', '人事'], ['g4', '學術'], ['g5', '輔導'], ['g6', '總務'], ['g7', '影音'], ['g8', '活動']]],
  ['外海', [['fuchen', '拂塵淨心'], ['jishi', '濟世靈山'], ['puti', '清淨菩提'], ['xinmo', '心魔'], ['xuanguan', '玄關錄'], ['touhu', '投壺'], ['truth', '真心話'], ['stage', '青春舞台'], ['omg', '荒誕派對'], ['bottle', '漂流瓶'], ['zhongyi', '中一'], ['newisle', '忠恕']]],
];
export const NAMES = Object.fromEntries(MENU.flatMap(([, L]) => L.map(([k, n]) => [k, n + '島'])));
Object.assign(NAMES, { truth: '真心話冒險島' });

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
  const g = new K.THREE.Group(), c = K.kintoCloud(); c.rotation.set(0, 0, 0); c.position.set(0, 0, 0); c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); g.add(c);
  g.userData.noMerge = true; g.visible = false; K.scene.add(g); return g;
}
export const CLOUD_TOP = 0.62;   // 腳踩在雲上的高度
