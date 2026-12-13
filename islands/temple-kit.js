// 全真道院的建模工具與道院本體：全真群島（islands/index.html）和法會小天使 3D（game/fahui-angel-3d.html）共用同一份，
// 兩邊看到的全真道院一模一樣。程式碼是從群島原封不動搬過來的（色票、立面貼圖、欄杆、曲面屋頂、松樹、圓樹、道院本體）。
// scene：mesh() 沒指定 parent 時加到哪裡。

/* 題字字體：王漢宗顏楷體繁（只收題字用到的字，見 fonts/yenkai/README.md）。載入後呼叫 redraw 重畫貼圖。 */
export const TITLE_FONT = '"HanWangYanKai","Noto Serif TC","PingFang TC",serif';
let titleFontP = null;
export function loadTitleFont() {
  if (!titleFontP) {
    try {
      const f = new FontFace('HanWangYanKai', `url(${new URL('./fonts/yenkai/hanwang-yenkai-title.woff2', import.meta.url)}) format("woff2")`);
      document.fonts.add(f);
      titleFontP = f.load().catch(() => null);
    } catch (e) { titleFontP = Promise.resolve(null); }
  }
  return titleFontP;
}
/* 畫題字貼圖：先用後備字體畫，字型到了再重畫一次 */
export function onTitleFont(redraw) { loadTitleFont().then(f => { if (f) redraw(); }); }

export function templeKit(THREE, scene) {
  /* ---------- 小工具 ---------- */
  const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function canvasTex(w, h, draw, repeat = false) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function scaleUV(geo, su, sv = 1) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    return geo;
  }
  const stripes = (a, b, n = 8) => canvasTex(128, 32, (g) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * 128) / n, 0, 128 / n + 1, 32); } });

  /* ---------- 色票（取自全真道院照片） ---------- */
  /* 草地配色（2026/12/11 Steven 選定「宮崎駿風」）：動畫裡那種柔和的夏日草原：偏暖的嫩綠底、邊緣暈開的明暗草色、細草筆觸，
     深一點的樹叢、暖棕土層、較深的藍海。只改顏色和草地貼圖，島的造型、位置、玩法都沒動 */
  const PAL = { grass: '#84c255', spots: ['#5e9a40', '#b6dc78', '#6faa46', '#d8eaa0'], soft: true, hedge: '#4f8a3c', hill: '#5a9146', hill2: '#79ad55',
    soil: '#a8703f', soilDark: '#7a4e2e', water: '#3fa2e6' };
  /* 道院配色（2026/12/13 Steven 選定「宮崎駿配色」）：暖赤陶磚牆（立面加深淺磚點）、暖奶油白、更橘的屋瓦、映天空的藍綠窗、亮一點的松樹 */
  const C = {
    wall: '#d07a4e', wallDark: '#a95c3b', slab: '#fbf3e1', railGreen: '#4c9a7a', tile: '#ee9656', tileDark: '#cc7340',
    ridge: '#d4733f', gourd: '#a85a34', glass: '#84b7c3', frame: '#fbf3e1', grass: '#9fdc5c', soil: '#b47c50', soilDark: '#8f5f3c',
    pave: '#f1e6c9', hedge: '#58bd4e', pine: '#3f7d47', pineLight: '#62a258', hill: '#4f9a3e', water: '#5fbfee', concrete: '#d8d3c8',
    globe: '#f2a93b', wood: '#c89a6a', trunk: '#7a5236',
  };
  Object.assign(C, { grass: PAL.grass, hedge: PAL.hedge, hill: PAL.hill }, PAL.soil ? { soil: PAL.soil, soilDark: PAL.soilDark } : {}, PAL.water ? { water: PAL.water } : {});
  const whiteMat = lam(C.slab), trunkMat = lam(C.trunk), hedgeMat = lam(C.hedge, { flatShading: true }), hillMat = lam(C.hill, { flatShading: true }), hillMat2 = lam(PAL.hill2, { flatShading: true });   // 綠色草叢、樹籬、小山丘：平面著色，跟荒誕島的低多邊形一致
  const glowMats = [];   // 夜晚會發光的材質：{ mat, base, night }
  const glow = (color, base = 0.1, night = 1.4) => { const m = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: base }); glowMats.push({ mat: m, base, night }); return m; };

  /* ---------- 全真道院：立面、欄杆、屋頂 ---------- */
  const nightFacades = [];
  function facade(widthU, floors, { round = false, door = false, floorH = 1 } = {}) {
    const PX = 56, W = Math.round(widthU * PX), H = Math.round(floors * floorH * PX), wins = [];
    for (let f = 0; f < floors; f++) {
      const top = (floors - f - 1) * floorH * PX, step = 1.3, n = Math.max(1, Math.floor((widthU - 0.6) / step));
      const start = (widthU - n * step) / 2 + (step - 0.9) / 2;
      for (let i = 0; i < n; i++) {
        const x = (start + i * step) * PX, isEdge = i === 0 || i === n - 1;
        if (door && f === 0 && Math.abs(x / PX + 0.45 - widthU / 2) < 1.4) continue;
        const pair = Math.min(i, n - 1 - i);   // 左右對稱的同一對窗戶
        if (round && isEdge && f > 0) wins.push({ kind: 'round', f, pair, cx: x + 0.45 * PX, cy: top + floorH * PX * 0.45, r: 0.28 * PX });
        else wins.push({ kind: 'rect', f, pair, x, y: top + floorH * PX * 0.2, w: 0.9 * PX, h: floorH * PX * 0.52 });
      }
    }
    if (door) wins.push({ kind: 'door', x: (widthU / 2 - 1.2) * PX, y: (floors - 1) * floorH * PX + floorH * PX * 0.18, w: 2.4 * PX, h: floorH * PX * 0.82 });
    const map = canvasTex(W, H, (g) => {
      g.fillStyle = C.wall; g.fillRect(0, 0, W, H);
      for (let i = 0; i < W * H / 260; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,214,170,.10)' : 'rgba(120,50,30,.10)'; g.fillRect(Math.random() * W, Math.random() * H, 10 + Math.random() * 14, 5); }   // 磚面深淺不一
      g.globalAlpha = 0.08;
      for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#000' : '#fff'; g.fillRect(Math.random() * W, Math.random() * H, 3, 2); }
      g.globalAlpha = 1;
      for (let f = 0; f < floors; f++) { g.fillStyle = C.wallDark; g.fillRect(0, (floors - f) * floorH * PX - 5, W, 5); }
      for (const w of wins) {
        if (w.kind === 'round') {
          g.fillStyle = C.frame; g.beginPath(); g.arc(w.cx, w.cy, w.r + 5, 0, 7); g.fill();
          g.fillStyle = C.glass; g.beginPath(); g.arc(w.cx, w.cy, w.r, 0, 7); g.fill();
          g.strokeStyle = C.frame; g.lineWidth = 3; g.beginPath();
          g.moveTo(w.cx - w.r, w.cy); g.lineTo(w.cx + w.r, w.cy); g.moveTo(w.cx, w.cy - w.r); g.lineTo(w.cx, w.cy + w.r); g.stroke();
        } else {
          g.fillStyle = C.frame; g.fillRect(w.x - 4, w.y - 4, w.w + 8, w.h + 8);
          g.fillStyle = w.kind === 'door' ? '#2c2622' : C.glass; g.fillRect(w.x, w.y, w.w, w.h);
          g.strokeStyle = C.frame; g.lineWidth = 3;
          const cols = w.kind === 'door' ? 4 : 3;
          for (let c = 1; c < cols; c++) { g.beginPath(); g.moveTo(w.x + (w.w * c) / cols, w.y); g.lineTo(w.x + (w.w * c) / cols, w.y + w.h); g.stroke(); }
          g.beginPath(); g.moveTo(w.x, w.y + w.h * 0.35); g.lineTo(w.x + w.w, w.y + w.h * 0.35); g.stroke();
        }
      }
    });
    const emissiveMap = canvasTex(W, H, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      for (const w of wins) {
        // 有幾對窗戶沒開燈比較自然；左右成對地暗，立面才會對稱
        if (w.kind !== 'door' && (w.f * 5 + w.pair * 3 + Math.round(widthU)) % 6 === 0) continue;
        g.fillStyle = w.kind === 'door' ? '#ffd38a' : '#ffc874';
        if (w.kind === 'round') { g.beginPath(); g.arc(w.cx, w.cy, w.r, 0, 7); g.fill(); } else g.fillRect(w.x, w.y, w.w, w.h);
      }
    });
    const m = new THREE.MeshLambertMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 0 });
    nightFacades.push(m);
    return m;
  }

  const balusterTex = canvasTex(64, 64, (g) => {
    g.fillStyle = C.slab; g.fillRect(0, 0, 64, 64);
    g.fillStyle = C.railGreen;
    for (const x of [10, 38]) { g.beginPath(); g.ellipse(x + 8, 32, 8, 26, 0, 0, 7); g.fill(); }
  }, true);
  const railPanelMat = new THREE.MeshLambertMaterial({ map: balusterTex });
  function railSide(x1, z1, x2, z2, y, parent, h = 0.36) {
    const len = Math.hypot(x2 - x1, z2 - z1), g = new THREE.Group();
    g.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    mesh(new THREE.BoxGeometry(len + 0.08, 0.07, 0.12), whiteMat, 0, h, 0, g);
    mesh(scaleUV(new THREE.BoxGeometry(len, h - 0.03, 0.05), len / 0.55), railPanelMat, 0, (h - 0.03) / 2, 0, g);   // 面板頂到扶手底，中間不留縫（原本斜著看會露出一條深色細縫）
    parent.add(g);
  }
  function railRect(cx, cz, w, d, y, parent, frontGap = 0) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    railSide(x0, z0, x1, z0, y, parent); railSide(x1, z0, x1, z1, y, parent);
    railSide(x0, z0, x0, z1, y, parent);
    // frontGap：前面留一個缺口給樓梯
    if (frontGap) { railSide(x0, z1, cx - frontGap / 2, z1, y, parent); railSide(cx + frontGap / 2, z1, x1, z1, y, parent); }
    else railSide(x0, z1, x1, z1, y, parent);
  }
  // 斜的欄杆（樓梯用）：沿著 x 方向從 (x1, y1) 爬到 (x2, y2)
  function railSlope(x1, y1, x2, y2, z, parent, h = 0.36) {
    if (x2 < x1) [x1, y1, x2, y2] = [x2, y2, x1, y1];   // 一律由左往右算角度：右側樓梯原本從右往左算，整組欄杆被翻成倒過來、藏到台階底下（看起來像沒有護欄）
    const len = Math.hypot(x2 - x1, y2 - y1), g = new THREE.Group();
    g.position.set((x1 + x2) / 2, (y1 + y2) / 2, z);
    g.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    mesh(new THREE.BoxGeometry(len + 0.08, 0.07, 0.12), whiteMat, 0, h, 0, g);
    mesh(scaleUV(new THREE.BoxGeometry(len, h - 0.03, 0.05), len / 0.55), railPanelMat, 0, (h - 0.03) / 2, 0, g);   // 面板頂到扶手底，中間不留縫（原本斜著看會露出一條深色細縫）
    parent.add(g);
  }

  // 曲面屋頂：簷口平緩、屋脊陡、四角起翹
  const tileTex = canvasTex(64, 64, (g) => {
    g.fillStyle = C.tile; g.fillRect(0, 0, 64, 64);
    g.fillStyle = C.tileDark; g.fillRect(0, 0, 10, 64);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(30, 0, 6, 64);
  }, true);
  const tileMat = new THREE.MeshLambertMaterial({ map: tileTex, side: THREE.DoubleSide });
  function curvedRoof(w, d, h, ridgeHalf, lift) {
    const M = 10, R = 8, per = 4 * M, pos = [], uv = [], idx = [];
    for (let r = 0; r <= R; r++) {
      const t = r / R, hx = w / 2 + (ridgeHalf - w / 2) * t, hz = (d / 2) * (1 - t), y = h * Math.pow(t, 1.7);
      const corners = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]];
      for (let k = 0; k <= per; k++) {
        const kk = k % per, s = Math.floor(kk / M), u = (kk % M) / M, a = corners[s], b = corners[(s + 1) % 4];
        const lt = lift * Math.pow(1 - t, 2) * Math.pow(Math.abs(2 * u - 1), 4);
        pos.push(a[0] + (b[0] - a[0]) * u, y + lt, a[1] + (b[1] - a[1]) * u);
        uv.push((k / per) * ((2 * (w + d)) / 0.45), t * 3);
      }
    }
    const row = per + 1;
    for (let r = 0; r < R; r++) for (let k = 0; k < per; k++) { const a = r * row + k, b = a + 1, c = a + row, e = c + 1; idx.push(a, b, c, b, e, c); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  const ridgeMat = lam(C.ridge), gourdMat = lam(C.gourd);
  function gourd(x, y, z, s, parent) {
    mesh(new THREE.SphereGeometry(0.16 * s, 12, 10), gourdMat, x, y + 0.14 * s, z, parent);
    mesh(new THREE.SphereGeometry(0.11 * s, 12, 10), gourdMat, x, y + 0.38 * s, z, parent);
    mesh(new THREE.ConeGeometry(0.04 * s, 0.18 * s, 8), gourdMat, x, y + 0.55 * s, z, parent);
  }
  function roof(w, d, h, ridgeHalf, lift, x, y, z, parent, mat = tileMat) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    mesh(curvedRoof(w, d, h, ridgeHalf, lift), mat, 0, 0, 0, g);
    for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      const tip = mesh(new THREE.ConeGeometry(0.06, 0.45, 6), ridgeMat, (sx * w) / 2 * 1.01, lift + 0.12, (sz * d) / 2 * 1.01, g);
      tip.rotation.set(sz * 0.7, 0, -sx * 0.7);
    }
    if (ridgeHalf > 0) {
      mesh(new THREE.BoxGeometry(ridgeHalf * 2 + 0.3, 0.18, 0.18), ridgeMat, 0, h + 0.05, 0, g);
      for (const sx of [-1, 1]) {
        // 屋脊兩端的捲尾：弧的缺口朝上朝內、最低點壓進屋脊裡，看起來是從屋脊長出來的（以前缺口在下面，像浮在空中）
        const curl = mesh(new THREE.TorusGeometry(0.24, 0.07, 6, 12, Math.PI * 1.3), ridgeMat, sx * (ridgeHalf + 0.05), h + 0.3, 0, g);
        curl.rotation.set(0, sx > 0 ? Math.PI : 0, Math.PI / 2);
        mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), ridgeMat, sx * (ridgeHalf + 0.05), h + 0.1, 0, g);   // 捲尾底座
      }
      gourd(0, h + 0.12, 0, 1.6, g);
    } else gourd(0, h - 0.05, 0, 1, g);
    parent.add(g);
    return g;
  }


  // 障礙物：樹、樹叢、路燈、圍籬、柱子、地標、講師…，人偶走路時要繞開（座標是島上的區域座標）
  // 圓形 { x, z, r }，長方形 { x0, x1, z0, z1 }；每個人偶走動的範圍也登記成長方形，彼此就不會重疊
  const OBST = new Map();
  const obstOf = (parent) => { if (!OBST.has(parent)) OBST.set(parent, []); return OBST.get(parent); };
  const addObst = (parent, o) => { obstOf(parent).push(o); return o; };

  function pine(x, z, h, parent) {
    addObst(parent, { x, z, r: 0.75 });
    mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.5, 6), trunkMat, x, 0.25, z, parent);
    for (let i = 0; i < 3; i++) {
      const r = 0.75 - i * 0.18, hh = h * 0.45;
      mesh(new THREE.ConeGeometry(r, hh, 8), lam(i % 2 ? C.pineLight : C.pine), x, 0.4 + i * h * 0.24 + hh / 2, z, parent);
    }
  }
  // 圓樹：跟荒誕派對島（遊戲 world.js 的 tree）同一種畫法：粗一點的樹幹，上面疊三顆樹冠（主色一顆、偏亮一顆、偏暗一顆），
  // 用平面著色（flatShading）讓每個切面有深淺，像低多邊形模型。樹的位置、大小、佔地都跟原本一樣；顏色沿用各島原本傳進來的綠（或花色）
  const treeTrunkMat = lam('#8a5a44', { flatShading: true });
  const _crownMats = new Map();
  const crownMat = (mat, k) => {   // k > 1 偏亮、k < 1 偏暗；同色同亮度共用一個材質
    const key = mat.color.getHexString() + k;
    if (!_crownMats.has(key)) { const c = mat.color.clone(); if (k > 1) c.lerp(new THREE.Color('#ffffff'), k - 1); else c.multiplyScalar(k); _crownMats.set(key, lam(c, { flatShading: true })); }
    return _crownMats.get(key);
  };
  function bush(x, z, s, parent, mat = hillMat2) {
    addObst(parent, { x, z, r: 0.8 * s });
    mesh(new THREE.CylinderGeometry(0.13 * s, 0.18 * s, 0.9 * s, 7), treeTrunkMat, x, 0.45 * s, z, parent);
    mesh(new THREE.IcosahedronGeometry(0.75 * s, 1), crownMat(mat, 1), x, 1.4 * s, z, parent).scale.y = 0.9;
    mesh(new THREE.IcosahedronGeometry(0.5 * s, 1), crownMat(mat, 1.14), x + 0.5 * s, 1.18 * s, z + 0.22 * s, parent).scale.y = 0.85;
    mesh(new THREE.IcosahedronGeometry(0.55 * s, 1), crownMat(mat, 0.86), x - 0.46 * s, 1.24 * s, z - 0.16 * s, parent).scale.y = 0.85;
  }

  // 道院本體（大樓、頂樓大殿、正門樓梯、松樹、樹籬、路燈、大門、草叢）。T＝全真島的 group，FRONT_Z＝島前緣，lampLights 收集路燈的點光源
  function buildTemple(T, FRONT_Z, lampLights) {
    const paveMat = lam(C.pave);
    mesh(new THREE.BoxGeometry(17, 0.06, 5), paveMat, 0, 0.03, 5.6, T, false);
    mesh(new THREE.BoxGeometry(6, 0.06, FRONT_Z - 8), paveMat, 0, 0.03, (FRONT_Z + 8) / 2, T, false);

    const BW = 14, BD = 7, BZ = -1, FLOORS = 3, FH = 1.35, TOP = FLOORS * FH;
    const frontMat = facade(BW, FLOORS, { round: true, door: true, floorH: FH });
    const backMat = facade(BW, FLOORS, { floorH: FH }), sideMat = facade(BD, FLOORS, { floorH: FH });
    mesh(new THREE.BoxGeometry(BW, TOP, BD), [sideMat, sideMat, whiteMat, lam(C.wall), frontMat, backMat], 0, TOP / 2, BZ, T);
    for (let f = 1; f <= FLOORS; f++) {
      const out = f === FLOORS ? 0.5 : 0.7, w = BW + out * 2, d = BD + out * 2;
      mesh(new THREE.BoxGeometry(w, 0.14, d), whiteMat, 0, f * FH - 0.07, BZ, T);
      railRect(0, BZ, w - 0.1, d - 0.1, f * FH, T, f === 1 ? 2.8 : 0);
    }
    // 第四層：頂樓大殿（一整層樓高）＋歇山屋頂
    const HW = 8.4, HD = 4.4, HH = FH, HZ = BZ - 0.3;
    const hallMat = facade(HW, 1, { floorH: HH }), hallSide = facade(HD, 1, { floorH: HH });
    mesh(new THREE.BoxGeometry(HW, HH, HD), [hallSide, hallSide, lam(C.wall), lam(C.wall), hallMat, hallMat], 0, TOP + HH / 2, HZ, T);
    roof(HW + 1.4, HD + 1.4, 1.7, 2.7, 0.35, 0, TOP + HH, HZ, T);
    for (const sx of [-1, 1]) {
      const px = sx * (BW / 2 - 1.1), pz = BZ + BD / 2 - 1.0;
      for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]])
        mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), lam(C.wall), px + ox, TOP + 0.5, pz + oz, T);
      roof(1.7, 1.7, 0.95, 0, 0.2, px, TOP + 1.0, pz, T);
    }
    // （頂樓右後方原本有一塊白色方塊，看起來像豆腐、又跟涼亭疊在一起，Steven 說拿掉）
    // 正門前左右對稱的白色樓梯：從地面兩側往中間爬，接到二樓外挑平台；一樓大門在平台底下
    const edgeZ = BZ + BD / 2 + 0.7, SW = 0.95, stairZ = edgeZ + SW / 2, STEPS = 9, X_IN = 1.4, X_OUT = 5.6;
    const run = (X_OUT - X_IN) / STEPS;
    mesh(new THREE.BoxGeometry(X_IN * 2, 0.14, SW), whiteMat, 0, FH - 0.07, stairZ, T);
    for (const sx of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.16, FH - 0.14, 0.16), whiteMat, sx * (X_IN - 0.1), (FH - 0.14) / 2, edgeZ + SW - 0.1, T);
      for (let i = 1; i <= STEPS; i++) {
        const h = (FH * i) / STEPS, x = sx * (X_OUT - (i - 0.5) * run);
        mesh(new THREE.BoxGeometry(run + 0.01, h, SW), whiteMat, x, h / 2, stairZ, T);
      }
      // 護欄沿著每一階的外角（踏步前緣連線）爬上去：底下一條白色斜樑把鋸齒狀的台階側邊包起來，欄杆面板就坐在斜樑上，跟台階接得齊
      const xo = sx * X_OUT, xt = sx * (X_IN + run), y0 = FH / STEPS, ang = Math.atan2(FH - y0, Math.abs(xt - xo)), L = Math.hypot(FH - y0, xt - xo), SH = 0.34;
      const beam = mesh(new THREE.BoxGeometry(L + 0.1, SH, 0.14), whiteMat, (xo + xt) / 2 - Math.sin(ang) * SH / 2 * sx, (y0 + FH) / 2 - Math.cos(ang) * SH / 2, edgeZ + SW - 0.06, T);
      beam.rotation.z = -sx * ang;
      railSlope(xo, y0, xt, FH, edgeZ + SW - 0.04, T);
      mesh(new THREE.BoxGeometry(0.16, y0 + 0.44, 0.16), whiteMat, xo - sx * 0.02, (y0 + 0.44) / 2, edgeZ + SW - 0.06, T);   // 樓梯口的白色小柱
      mesh(new THREE.BoxGeometry(0.14, 0.46, 0.15), whiteMat, xt, FH + 0.21, edgeZ + SW - 0.05, T);   // 斜欄杆和平台欄杆轉折處的小柱，把接縫蓋住
    }
    railSide(-X_IN - run, edgeZ + SW - 0.04, X_IN + run, edgeZ + SW - 0.04, FH, T);

    const treeZ = BZ + BD / 2 + 2.6;
    [-6.6, -5.1, -3.6, 3.6, 5.1, 6.6].forEach((x, i) => pine(x, treeZ + (i % 2) * 0.3, 2.8 + ((i * 7) % 3) * 0.35, T));
    [-7.8, 7.8].forEach((x) => pine(x, treeZ - 1.6, 3.2, T));
    for (const sx of [-1, 1]) {
      mesh(new THREE.BoxGeometry(5.5, 0.5, 0.7), hedgeMat, sx * 5.6, 0.25, 8.4, T);
      mesh(new THREE.BoxGeometry(0.7, 0.5, 4.2), hedgeMat, sx * 8.4, 0.25, 10.6, T);
      addObst(T, { x0: sx * 5.6 - 2.75, x1: sx * 5.6 + 2.75, z0: 8.05, z1: 8.75 });
      addObst(T, { x0: sx * 8.4 - 0.35, x1: sx * 8.4 + 0.35, z0: 8.5, z1: 12.7 });
    }
    // 大樓和前面的樓梯
    addObst(T, { x0: -7.8, x1: 7.8, z0: -5.4, z1: 3.9 });
    const globeMat = glow(C.globe, 0.15, 1.8);
    for (const x of [-3.6, 3.6]) {
      addObst(T, { x, z: 7.6, r: 0.25 });
      mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.8, 8), lam('#55585c'), x, 0.9, 7.6, T);
      mesh(new THREE.SphereGeometry(0.18, 12, 10), globeMat, x, 1.9, 7.6, T);
      const l = new THREE.PointLight('#ffbf6b', 0, 8, 1.6);
      l.position.set(x, 1.9, 7.6);
      T.add(l);
      lampLights.push(l);
    }
    // 大門：紅柱＋橘色燈球，左側直書「全真道院」
    const pillarMat = lam(C.wall);
    const drawSign = (g) => {
      g.fillStyle = C.wall; g.fillRect(0, 0, 64, 256);
      g.fillStyle = '#e6c46b'; g.font = '48px ' + TITLE_FONT;   // 題字：王漢宗顏楷體繁
      g.textAlign = 'center'; g.textBaseline = 'middle';
      [...'全真道院'].forEach((ch, i) => g.fillText(ch, 32, 34 + i * 50));
    };
    const sign = canvasTex(64, 256, drawSign);
    onTitleFont(() => { drawSign(sign.image.getContext('2d')); sign.needsUpdate = true; });
    const gateZ = FRONT_Z - 1.0;
    [[-2.9, 2.1, true], [2.9, 2.1, false], [-4.6, 1.4, false], [4.6, 1.4, false]].forEach(([x, h, text]) => {
      const mats = Array(6).fill(pillarMat);
      if (text) mats[4] = new THREE.MeshLambertMaterial({ map: sign });
      mesh(new THREE.BoxGeometry(0.55, h, 0.55), mats, x, h / 2, gateZ, T);
      addObst(T, { x, z: gateZ, r: 0.45 });
      mesh(new THREE.BoxGeometry(0.66, 0.1, 0.66), pillarMat, x, h + 0.05, gateZ, T);
      mesh(new THREE.SphereGeometry(h > 1.5 ? 0.32 : 0.22, 16, 12), globeMat, x, h + 0.1 + (h > 1.5 ? 0.3 : 0.2), gateZ, T);
    });
    const fenceMat = lam('#9aa0a6');
    for (const sx of [-1, 1]) { mesh(new THREE.BoxGeometry(1.3, 0.7, 0.06), fenceMat, sx * 3.75, 0.35, gateZ, T); addObst(T, { x0: sx * 3.75 - 0.65, x1: sx * 3.75 + 0.65, z0: gateZ - 0.1, z1: gateZ + 0.1 }); }
    [[8.5, -7.5, 3.6, 2.4, 3], [3.5, -10, 3, 1.6, 2.2], [11, -2.5, 2.4, 1.5, 2.4], [-9, -8, 2.6, 1.3, 2.2]].forEach(([x, z, sx, sy, sz], i) => {
      // 一團草叢：跟荒誕島的樹叢同一種畫法：一顆大的多面體（下半埋在地裡）＋旁邊一亮一暗兩顆小的，佔地、高度跟原本的半球一樣
      const m = i % 2 ? hillMat2 : hillMat;
      mesh(new THREE.IcosahedronGeometry(1, 1), crownMat(m, 1), x, 0, z, T).scale.set(sx, sy, sz);
      mesh(new THREE.IcosahedronGeometry(1, 1), crownMat(m, 1.05), x + sx * 0.45, 0, z + sz * 0.35, T).scale.set(sx * 0.55, sy * 0.72, sz * 0.55);
      mesh(new THREE.IcosahedronGeometry(1, 1), crownMat(m, 0.86), x - sx * 0.48, 0, z - sz * 0.2, T).scale.set(sx * 0.58, sy * 0.78, sz * 0.58);
    });
    bush(-11, 2, 1.1, T); bush(-12, 5, 0.9, T); bush(11, 4, 1, T); bush(12, 7, 0.8, T); bush(-6, -12, 1, T);
  }

  return { lam, mesh, canvasTex, scaleUV, stripes, PAL, C, whiteMat, trunkMat, hedgeMat, hillMat, hillMat2, glowMats, glow,
    nightFacades, facade, balusterTex, railPanelMat, railSide, railRect, railSlope, tileTex, tileMat, curvedRoof, ridgeMat, gourdMat, gourd, roof,
    OBST, obstOf, addObst, pine, treeTrunkMat, crownMat, bush, buildTemple };
}
