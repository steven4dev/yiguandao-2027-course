/* 群島地圖上的日行疑善島（2027/1/2）：遊戲第一章的街角——騎樓、早餐店、便利商店、老公寓、公車、外送機車，阿日扶阿嬤過斑馬線。
   遊戲是單一檔案（index.html），零件不能直接匯入，所以人偶、外送箱、珍奶攤、貓、店名、日行線公車都照遊戲的尺寸、顏色、文字重做；
   房子在遊戲裡是背景板，島上轉得到背面，改成有騎樓、鐵窗、冷氣、水塔的整棟街屋。
   由 islands/index.html 在第一格畫好之後才載入。單位：一格約一公尺，+z 朝棧橋，x 是馬路的方向。
   rixingIsle(THREE, world) → { tick(t, night) }；night 0～1，晚上窗戶、招牌、路燈亮起來。
   繪製次數：不會動的東西併成九塊（純色兩塊、磁磚、地磚、柏油、招牌、玻璃、室內光、燈泡），會動的各自一兩塊。 */
const FONT = '"Noto Sans TC","PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif';
export const WALK = { x: 0, z0: 3.15, z1: -3.75 };   // 斑馬線：從前面人行道走到後面人行道

export async function rixingIsle(THREE, site, rest = async () => {}) {
  const world = new THREE.Group();   // 先在場景外面蓋，全部併好才放上島：蓋到一半的零件還沒上色，掛在場景裡會閃一下白色，慢的手機還會被群島的靜態合併收走、整棟留白
  const V3 = THREE.Vector3, C = (c) => new THREE.Color(c), P2 = Math.PI / 2;
  let seed = 20270102; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const tiling = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

  /* ---------- 貼圖 ---------- */
  // 二丁掛磁磚：一格一公尺見方，交錯排，每片深淺不同，幾片補過
  const tileTex = tiling(canvas(256, 256, (c) => { c.fillStyle = '#cfc8bd'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 14; r++) for (let k = -1; k < 4; k++) { const v = 226 + Math.floor(rnd() * 28); c.fillStyle = `rgb(${v},${v - 2},${v - 5})`; c.fillRect(k * 64 + (r % 2) * 32 + 2, r * 18.29 + 2, 60, 14.6); } }));
  const paveTex = tiling(canvas(256, 256, (c) => { c.fillStyle = '#b9b2a6'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const v = 222 + Math.floor(rnd() * 26); c.fillStyle = `rgb(${v},${v - 3},${v - 8})`; c.fillRect(k * 64 + 2, r * 64 + 2, 60, 60); } for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(90,80,70,${rnd() * 0.12})`; c.fillRect(rnd() * 256, rnd() * 256, 2, 2); } }));
  const roadTex = tiling(canvas(256, 256, (c) => { c.fillStyle = '#e4e6ea'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = rnd() > 0.5 ? 255 : 150; c.fillStyle = `rgba(${v},${v},${v},.22)`; c.fillRect(rnd() * 256, rnd() * 256, 2, 2); } }));
  // 招牌總圖：店名、站牌、公車路線、海報、菜單全部畫在一張上。S 記每一塊的位置 [x, y, w, h]
  const S = {}, AW = 1024, AH = 1024;
  const signTex = canvas(AW, AH, (c) => {
    const put = (k, x, y, w, h, f) => { S[k] = [x, y, w, h]; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.textAlign = 'center'; c.textBaseline = 'middle'; f(w, h); c.restore(); };
    const txt = (s, x, y, px, col, w = 900, max) => { c.fillStyle = col; c.font = `${w} ${px}px ${FONT}`; c.fillText(s, x, y, max); };
    const shop = (k, y, name, sub, bg, fg) => put(k, 0, y, 640, 128, (w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.globalAlpha = 0.55; c.lineWidth = 4; c.strokeRect(9, 9, w - 18, h - 18); c.globalAlpha = 1; txt(name, w / 2, 51, 62, fg, 900, w - 50); txt(sub, w / 2, 101, 25, fg, 700, w - 50); });
    shop('breakfast', 0, '阿嬤早餐店', '蘿蔔糕 · 豆漿 · 素飯糰', '#b45309', '#fef3c7');
    shop('store', 128, '日行便利商店', '24H · 咖啡 · 影印', '#047857', '#ecfdf5');
    shop('home', 256, '幸福公寓', '回家了 · 慢慢來', '#7c4a2d', '#fef3c7');
    shop('boba', 384, '珍珠補給', '手搖飲 · 補滿彈匣', '#be185d', '#fce7f3');
    put('led', 0, 512, 640, 96, (w, h) => { c.fillStyle = '#141a22'; c.fillRect(0, 0, w, h); txt('日行線 · 往回家的路', w / 2, h / 2 + 2, 54, '#fbbf24', 900, w - 40); });
    put('ad', 0, 608, 640, 128, (w, h) => { c.fillStyle = '#fff7ed'; c.fillRect(0, 0, w, h); txt('藍白拖 · 台灣之光', w / 2, 48, 54, '#ea580c', 900, w - 40); txt('穿上它，生活壓力退散', w / 2, 99, 31, '#1d4ed8', 700, w - 40); });
    put('menu', 0, 736, 320, 224, (w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); ['蘿蔔糕', '豆漿', '素飯糰', '饅頭夾蔬菜', '地瓜球', '米漿'].forEach((s, i) => { c.textAlign = 'left'; txt(s, 18 + (i % 2) * 152, 40 + Math.floor(i / 2) * 72, 27, i % 3 ? '#7c2d12' : '#b91c1c', 900, 140); }); });
    put('poster', 320, 736, 168, 224, (w, h) => { c.fillStyle = '#fef3c7'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff7ed'; c.beginPath(); c.arc(w / 2, 78, 48, 0, 7); c.fill(); c.strokeStyle = '#f97316'; c.lineWidth = 9; c.beginPath(); c.arc(w / 2, 66, 40, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); c.fillStyle = '#1e293b'; c.beginPath(); c.arc(w / 2 - 16, 79, 6, 0, 7); c.arc(w / 2 + 16, 79, 6, 0, 7); c.fill(); c.strokeStyle = '#1e293b'; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, 90, 13, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); txt('日行線', w / 2, 163, 34, '#9a3412'); txt('往 回家的路', w / 2, 198, 21, '#64748b', 700); });
    put('stop', 488, 736, 152, 224, (w, h) => { c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c1917'; c.fillRect(0, 84, w, 4); txt('公車站', w / 2, 46, 42, '#1c1917', 900, w - 14); txt('日行線', w / 2, 118, 30, '#1c1917', 900); txt('往回家的路', w / 2, 158, 24, '#1c1917', 700, w - 14); txt('↔', w / 2, 196, 30, '#1c1917'); });
    const tall = (k, x, s, bg, fg) => put(k, x, 0, 110, 400, (w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = fg; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14); [...s].forEach((ch, i, a) => txt(ch, w / 2, 46 + i * (h - 92) / (a.length - 1), 62, fg)); });
    tall('vBreak', 650, '早餐豆漿', '#fff7ed', '#c2410c'); tall('vStore', 770, '日行超商', '#ffffff', '#047857');
    put('box', 650, 410, 200, 200, (w, h) => { c.fillStyle = '#ef5d8f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, 82, 56, 0, 7); c.fill(); c.strokeStyle = '#ef5d8f'; c.lineWidth = 5; c.lineCap = 'round'; for (const d of [-20, 0, 20]) { c.beginPath(); c.moveTo(w / 2 + d, 54); c.quadraticCurveTo(w / 2 + d - 6, 45, w / 2 + d, 36); c.stroke(); } c.fillStyle = '#ef5d8f'; c.beginPath(); c.arc(w / 2, 100, 34, Math.PI, 0); c.fill(); c.fillRect(w / 2 - 43, 103, 86, 7); txt('熱食外送', w / 2, 170, 36, '#fff'); });
    put('look', 860, 410, 150, 150, (w, h) => { c.fillStyle = '#facc15'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1c1917'; c.lineWidth = 5; c.strokeRect(7, 7, w - 14, h - 14); txt('停看聽', w / 2, 58, 44, '#1c1917'); txt('行人優先', w / 2, 108, 29, '#1c1917', 700); });
    put('plate', 650, 620, 160, 60, (w, h) => { c.fillStyle = '#f8fafc'; c.fillRect(0, 0, w, h); txt('RX-0102', w / 2, h / 2 + 2, 35, '#1f2937'); });
    put('arrow', 650, 690, 300, 60, (w, h) => { c.fillStyle = '#c0392b'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); const x = 12 + i * 60; c.moveTo(x, 6); c.lineTo(x + 24, 6); c.lineTo(x + 46, 30); c.lineTo(x + 24, 54); c.lineTo(x, 54); c.lineTo(x + 22, 30); c.fill(); } });
    put('goods', 650, 760, 360, 200, (w, h) => { c.fillStyle = '#e9eef0'; c.fillRect(0, 0, w, h); const col = ['#e4572e', '#f2b134', '#4a90c2', '#6bab55', '#c86a9b', '#f7e3a1', '#8a5a3a', '#57b8a5']; for (let r = 0; r < 5; r++) { let x = 6; while (x < w - 20) { const bw = 11 + rnd() * 15, bh = 20 + rnd() * 11; c.fillStyle = col[Math.floor(rnd() * 8)]; c.fillRect(x, r * 39 + 35 - bh, bw, bh); x += bw + 2; } c.fillStyle = '#aab4b8'; c.fillRect(0, r * 39 + 35, w, 4); } });
    put('white', 1000, 1000, 8, 8, (w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); });
  });

  /* ---------- 材質 ---------- */
  const lamb = (o) => new THREE.MeshLambertMaterial(o), vc = lamb({ vertexColors: true });
  const K = {
    vc: { m: vc, cast: true }, thin: { m: vc, cast: false },   // thin：小零件不投影，省陰影
    tile: { m: lamb({ vertexColors: true, map: tileTex }), cast: true, uv: 1 }, pave: { m: lamb({ vertexColors: true, map: paveTex }), cast: false, uv: 0.5 }, road: { m: lamb({ vertexColors: true, map: roadTex }), cast: false, uv: 0.25 },
    sign: { m: lamb({ map: signTex, emissiveMap: signTex, emissive: '#ffffff', emissiveIntensity: 0.12 }), cast: false },
    glass: { m: lamb({ vertexColors: true, emissive: '#ffb64a', emissiveIntensity: 0 }), cast: false }, dark: { m: lamb({ color: '#35505f' }), cast: false },
    room: { m: lamb({ vertexColors: true, emissive: '#ffb45e', emissiveIntensity: 0.28 }), cast: false }, bulb: { m: lamb({ vertexColors: true, emissive: '#ffd890', emissiveIntensity: 0.25 }), cast: false },
    lit: { m: new THREE.MeshBasicMaterial({ vertexColors: true }), cast: false },
  };
  const unit = new THREE.BoxGeometry(1, 1, 1), geo = {}, once = (k, f) => geo[k] || (geo[k] = f());
  const add = (g, kind, color, x, y, z, parent) => { const m = new THREE.Mesh(g); m.userData.k = kind; m.userData.c = color; m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d, color, x, y, z, parent, kind = 'vc') => { const m = add(unit, kind, color, x, y, z, parent); m.scale.set(w, h, d); return m; };
  const cyl = (r0, r1, h, color, x, y, z, parent, seg = 12, kind = 'vc') => add(once(`c${r0}|${r1}|${h}|${seg}`, () => new THREE.CylinderGeometry(r0, r1, h, seg)), kind, color, x, y, z, parent);
  const ball = (r, color, x, y, z, parent, kind = 'vc', s = 14) => add(once(`b${r}|${s}`, () => new THREE.SphereGeometry(r, s, Math.round(s * 0.7))), kind, color, x, y, z, parent);
  const grp = (x, y, z, ry, parent) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  const bar = (a, b, r, color, parent, kind = 'vc', seg = 8) => { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), m = add(new THREE.CylinderGeometry(r * 0.9, r, d.length(), seg), kind, color, 0, 0, 0, parent); m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); return m; };
  const sign = (k, w, h, x, y, z, parent, ry = 0) => { const g = new THREE.PlaneGeometry(w, h), [sx, sy, sw, sh] = S[k], u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (sx + 1 + u.getX(i) * (sw - 2)) / AW, 1 - (sy + 1 + (1 - u.getY(i)) * (sh - 2)) / AH); const m = add(g, 'sign', '#fff', x, y, z, parent); m.rotation.y = ry; return m; };
  // 側面輪廓拉出厚度：車身、鞋子這種不是方塊的東西
  const extrude = (pts, depth, bevel = 0.03) => { const s = new THREE.Shape(); pts(s); const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -depth / 2 + bevel); return g; };

  // 併網格：同一種材質併成一塊，顏色存進頂點；地磚、磁磚的貼圖照實際尺寸鋪
  function bake(group, one) {   // one：人偶這種小東西，純色的全部併成一塊
    group.updateMatrixWorld(true); const bins = {}, v = new V3(), n = new V3();
    group.traverse((o) => { if (!o.isMesh) return; const k = one && o.userData.k === 'thin' ? 'vc' : o.userData.k; (bins[k] || (bins[k] = [])).push(o); });
    const inv = group.matrixWorld.clone().invert(), out = [];
    for (const k in bins) {
      let nv = 0, ni = 0; for (const o of bins[k]) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), m4 = new THREE.Matrix4(), m3 = new THREE.Matrix3(); let a = 0, b = 0;
      for (const o of bins[k]) { const G = o.geometry, p = G.attributes.position, q = G.attributes.normal, t = G.attributes.uv, c = C(o.userData.c); m4.multiplyMatrices(inv, o.matrixWorld); m3.getNormalMatrix(m4);
        for (let i = 0; i < p.count; i++) { const j = a + i; v.fromBufferAttribute(p, i).applyMatrix4(m4); n.fromBufferAttribute(q, i).applyMatrix3(m3).normalize(); v.toArray(pos, j * 3); n.toArray(nor, j * 3); c.toArray(col, j * 3);
          const s = K[k].uv; if (s) { uv[j * 2] = (Math.abs(n.x) > 0.6 ? v.z : v.x) * s; uv[j * 2 + 1] = (Math.abs(n.y) > 0.6 ? v.z : v.y) * s; } else if (t) { uv[j * 2] = t.getX(i); uv[j * 2 + 1] = t.getY(i); } }
        if (G.index) for (let i = 0; i < G.index.count; i++) idx[b++] = a + G.index.getX(i); else for (let i = 0; i < p.count; i++) idx[b++] = a + i; a += p.count; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
      const m = new THREE.Mesh(g, K[k].m); m.castShadow = K[k].cast; m.receiveShadow = k !== 'lit' && k !== 'glass'; m.userData.noMerge = true; out.push(m);
    }
    group.clear(); for (const m of out) group.add(m); return group;
  }
  const still = new THREE.Group(); world.add(still);

  /* ---------- 地面：柏油路、標線、斑馬線、人行道、導盲磚 ---------- */
  const RX = 10.5, ROAD = '#5d6672', WHITE = '#f0f0ea', YEL = '#efbf3a', line = (w, d, c, x, z) => box(w, 0.012, d, c, x, 0.046, z, still, 'thin');
  box(RX * 2, 0.1, 5.2, ROAD, 0, -0.01, -0.3, still, 'road');
  for (const [x, z, w, d] of [[-7.4, 0.9, 1.7, 0.9], [4.3, 1.5, 1.2, 0.7], [-4.6, -2.1, 0.8, 1.1]]) box(w, 0.01, d, '#4d5560', x, 0.041, z, still, 'road');   // 挖過又補的柏油
  for (const s of [-1, 1]) { for (const d of [-0.11, 0.11]) line(RX - 2.7, 0.09, YEL, s * (RX + 2.3) / 2, -0.3 + d); line(0.34, 2.3, WHITE, s * 2.25, s < 0 ? 1.0 : -1.6); line(RX - 2.5, 0.08, WHITE, s * (RX + 2.3) / 2, 2.08); line(RX - 2.5, 0.08, WHITE, s * (RX + 2.3) / 2, -2.68); }
  for (let k = 0; k < 6; k++) { const z = -2.5 + k * 0.88, q = line(3.3, 0.46, k % 4 === 2 ? '#dcdcd4' : WHITE, 0, z); q.userData.stripe = k; }
  for (const [x, z] of [[-6.2, -1.3], [7.8, 0.8]]) { cyl(0.33, 0.33, 0.012, '#7b828a', x, 0.046, z, still, 20, 'thin'); cyl(0.24, 0.24, 0.014, '#656c74', x, 0.047, z, still, 20, 'thin'); }   // 人孔蓋
  const walk = (x0, x1, z0, z1, c) => box(x1 - x0, 0.2, z1 - z0, c, (x0 + x1) / 2, 0.07, (z0 + z1) / 2, still, 'pave');
  const PV = '#e6ddcf';
  walk(-9.7, -1.9, -4.9, -3.1, PV); walk(1.9, 9.7, -4.9, -3.1, PV); walk(-9.9, -1.9, 2.5, 4.2, PV); walk(1.9, 9.9, 2.5, 4.2, PV);
  for (const s of [-1, 1]) for (const [z, e] of [[-3.0, -4.9], [2.4, 4.2]]) { const X = z < 0 ? 9.7 : 9.9; for (let x = 1.9; x < X - 0.1; x += 1.3) { const w = Math.min(1.3, X - x) - 0.02; box(w, 0.21, 0.2, '#cfcac0', s * (x + w / 2), 0.07, z, still, 'thin'); if (Math.floor(x) % 3) box(w, 0.006, 0.2, x > 5 ? '#d8574a' : YEL, s * (x + w / 2), 0.178, z, still, 'thin'); } }   // 路緣石，上面漆紅線、黃線
  // 斑馬線兩頭的路緣斜坡，鋪導盲磚
  for (const [z0, z1] of [[2.3, 4.2], [-2.9, -4.9]]) { const s = Math.sign(z1), d = Math.abs(z1 - z0), a = 0.125 / d, g = grp(0, 0.045 + 0.0625, (z0 + z1) / 2, 0, still); g.rotation.x = -s * a; box(3.8, 0.2, d, PV, 0, -0.1, 0, g, 'pave'); const q = -s * (d / 2 - 0.5); box(3.2, 0.02, 0.46, '#e7b93c', 0, 0.004, q, g, 'thin'); for (let i = 0; i < 10; i++) for (const k of [-0.12, 0.12]) box(0.1, 0.02, 0.1, '#cf9f2a', -1.44 + i * 0.32, 0.018, q + k, g, 'thin'); }
  // 往棧橋的步道
  box(2.6, 0.12, 6.75, '#e3d6c0', 0, 0.0, 7.5, still, 'pave'); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) box(0.16, 0.16, 0.93, k % 3 ? '#cdbfa8' : '#bfb29c', s * 1.38, 0.02, 4.68 + k * 0.95, still, 'thin');
  // 馬路兩頭：護欄、導向標
  for (const s of [-1, 1]) { const g = grp(s * (RX + 0.12), 0, -0.3, -s * P2, still); for (const x of [-2.3, -0.8, 0.8, 2.3]) box(0.12, 0.78, 0.1, '#9aa3ab', x, 0.35, -0.07, g); for (const y of [0.5, 0.66]) { box(5.0, 0.12, 0.05, '#dfe3e6', 0, y, 0.01, g); box(5.0, 0.05, 0.03, '#aeb6bd', 0, y - 0.085, 0, g, 'thin'); } sign('arrow', 1.9, 0.38, 0, 1.0, 0.02, g); box(1.96, 0.44, 0.04, '#eceff1', 0, 1.0, -0.005, g); for (const x of [-0.8, 0.8]) box(0.05, 0.45, 0.04, '#9aa3ab', x, 0.85, -0.03, g, 'thin'); }
  await rest();

  /* ---------- 街屋：騎樓、磁磚立面、鋁窗、鐵窗、冷氣、水塔 ---------- */
  const ZF = -4.92, ZS = -6.45, ZB = -9.55, GH = 2.95, FH = 2.6, ALU = '#c9cfd2', WARM = ['#ffd9a0', '#f6e3bd', '#dfe9e6'];
  // 一扇鋁窗（g 的 +z 朝外，z＝牆面）；cage：外推的鐵窗，裡面放盆栽
  function windowAt(g, x, y, z, w, h, o = {}) {
    box(w + 0.14, h + 0.14, 0.1, o.frame || ALU, x, y, z + 0.01, g, 'thin'); const lit = o.lit ?? rnd() > 0.45;
    for (const s of [-1, 1]) box(w / 2 - 0.03, h - 0.04, 0.02, lit ? WARM[Math.floor(rnd() * 2)] : '#48616d', x + s * w / 4, y, z + 0.062 + (s > 0 ? 0.012 : 0), g, lit ? 'glass' : 'dark');
    if (lit) for (const s of [-1, 1]) box(w / 2 - 0.05, h - 0.06, 0.004, '#6d8894', x + s * w / 4, y, z + 0.076 + (s > 0 ? 0.012 : 0), g, 'pane');
    box(0.05, h, 0.05, o.frame || ALU, x, y, z + 0.075, g, 'thin'); box(w + 0.26, 0.07, 0.2, '#d8d2c6', x, y - h / 2 - 0.1, z + 0.08, g, 'thin');
    if (o.cage) { const d = 0.46, c = o.cage, W = w + 0.3, H = h + 0.34, y0 = y - H / 2, n = Math.round(W / 0.17); box(W, 0.05, d, c, x, y0, z + d / 2, g); box(W + 0.1, 0.03, d + 0.12, '#8fa4a0', x, y0 + H + 0.03, z + d / 2, g).rotation.x = 0.12;
      for (let i = 0; i <= n; i++) box(0.024, H, 0.024, c, x - W / 2 + i * W / n, y0 + H / 2, z + d, g, 'thin'); for (const s of [-1, 1]) for (const q of [0.16, 0.32]) box(0.024, H, 0.024, c, x + s * W / 2, y0 + H / 2, z + q, g, 'thin');
      for (const q of [0.34, 0.68, 1]) { box(W, 0.028, 0.028, c, x, y0 + H * q, z + d, g, 'thin'); for (const s of [-1, 1]) box(0.028, 0.028, d, c, x + s * W / 2, y0 + H * q, z + d / 2, g, 'thin'); }
      for (let i = 0; i < 3; i++) { if (rnd() < 0.25) continue; const px = x - W * 0.3 + i * W * 0.3; cyl(0.09, 0.07, 0.14, ['#b5603c', '#d8cfc0', '#a85a3a'][i], px, y0 + 0.1, z + 0.24, g, 8, 'thin'); ball(0.13, ['#5f9a3e', '#77a84a', '#4f8a44'][i], px, y0 + 0.26, z + 0.24, g, 'thin', 8); } }
  }
  function acUnit(g, x, y, z) { box(0.82, 0.58, 0.32, '#dfe2e0', x, y, z + 0.24, g); cyl(0.21, 0.21, 0.02, '#8b959b', x - 0.1, y, z + 0.405, g, 16, 'thin').rotation.x = P2; cyl(0.06, 0.06, 0.03, '#c9ced0', x - 0.1, y, z + 0.41, g, 8, 'thin').rotation.x = P2; for (const s of [-0.3, 0.3]) { box(0.04, 0.04, 0.42, '#8a8f93', x + s, y - 0.31, z + 0.2, g, 'thin'); bar([x + s, y - 0.62, z + 0.02], [x + s, y - 0.33, z + 0.36], 0.018, '#8a8f93', g, 'thin', 5); } bar([x + 0.36, y - 0.2, z + 0.06], [x + 0.36, y - 1.15, z + 0.06], 0.022, '#efece4', g, 'thin', 5); }
  const shirt = (g, x, y, z, c) => { box(0.34, 0.42, 0.03, c, x, y - 0.24, z, g, 'thin'); for (const s of [-1, 1]) box(0.16, 0.13, 0.03, c, x + s * 0.21, y - 0.11, z, g, 'thin').rotation.z = s * -0.5; };
  function house(cx, w, floors, o) {
    const g = grp(cx, 0, 0, 0, still), top = GH + floors * FH, D = ZF - ZB, zc = (ZF + ZB) / 2, tile = o.tile;
    box(w - 0.02, GH - 0.1, ZS - ZB, '#e2dccf', 0, GH / 2 + 0.1, (ZS + ZB) / 2, g); box(w, 0.2, D + 0.12, '#d9cdbb', 0, 0.11, zc + 0.06, g, 'pave');   // 一樓和騎樓地坪
    box(w, floors * FH, D, tile, 0, GH + floors * FH / 2, zc, g, 'tile'); box(w - 0.01, 0.46, 0.34, tile, 0, GH - 0.2, ZF - 0.17, g, 'tile');
    for (const s of [-1, 1]) { box(0.44, GH - 0.2, 0.44, tile, s * (w / 2 - 0.22), GH / 2 + 0.06, ZF - 0.23, g, 'tile'); box(0.5, 0.42, 0.5, '#8f8a80', s * (w / 2 - 0.22), 0.4, ZF - 0.23, g); }
    for (let f = 1; f <= floors; f++) box(w + 0.02, 0.13, D + 0.06, o.band, 0, GH + f * FH - 0.02, zc, g);
    // 女兒牆、樓梯間、水塔
    for (const s of [-1, 1]) box(0.14, 0.78, D, '#ddd5c6', s * (w / 2 - 0.07), top + 0.42, zc, g); for (const z of [ZF - 0.07, ZB + 0.07]) { box(w, 0.78, 0.14, z > -6 ? tile : '#ddd5c6', 0, top + 0.42, z, g, z > -6 ? 'tile' : 'vc'); box(w + 0.06, 0.07, 0.22, '#c2b9a9', 0, top + 0.84, z, g); } for (const s of [-1, 1]) box(0.22, 0.07, D, '#c2b9a9', s * (w / 2 - 0.07), top + 0.84, zc, g);
    box(w - 0.3, 0.03, D - 0.3, '#8fa895', 0, top + 0.06, zc, g);   // 屋頂的綠色防水漆
    // 招牌：鐵框燈箱
    box(w - 0.5, 0.92, 0.16, '#5b5148', 0, GH + 0.34, ZF + 0.1, g); sign(o.sign, w - 0.62, 0.8, 0, GH + 0.34, ZF + 0.185, g);
    for (const s of [-1, 1]) box(0.08, 0.08, 0.1, '#5b5148', s * (w / 2 - 0.6), GH + 0.34, ZF + 0.02, g, 'thin');
    cyl(0.05, 0.05, top - 0.3, '#e6e0d2', w / 2 - 0.1, (top + 0.3) / 2, ZF + 0.06, g, 7, 'thin');   // 落水管
    // 後面：鋁窗、冷氣、水管；一樓後門
    const B = grp(0, 0, ZB, Math.PI, g); for (let f = 0; f < floors; f++) { const y = GH + f * FH + 1.35; windowAt(B, -w * 0.25, y, 0, 1.05, 1.0, { cage: f % 2 === (o.odd || 0) ? '#b9c0c2' : 0 }); windowAt(B, w * 0.26, y + 0.15, 0, 0.7, 0.6, {}); if ((f + floors) % 2) acUnit(B, w * 0.25, y - 0.75, 0); }
    box(0.95, 2.05, 0.06, '#7d8f86', -w * 0.24, 1.22, 0.02, B); box(0.06, 0.06, 0.06, '#d8d8d8', -w * 0.24 + 0.34, 1.2, 0.06, B, 'thin'); windowAt(B, w * 0.22, 1.75, 0, 1.0, 0.6, {}); for (const x of [0.02, 0.2]) cyl(0.045, 0.045, top - 0.4, x > 0.1 ? '#d9d4c8' : '#b8b2a5', x * w, top / 2, 0.06, B, 7, 'thin'); box(0.5, 0.62, 0.16, '#a9b0b0', -w * 0.02 - 0.45, 1.5, 0.08, B);
    // 兩側外露的牆：抹灰，留一扇小窗、幾道雨漬
    for (const s of [-1, 1]) { const from = s < 0 ? o.left : o.right; if (from == null) continue; const q = grp(s * w / 2, 0, zc, s * P2, g); const y0 = from ? GH + from * FH : 0; box(D - 0.02, top - y0 - 0.1, 0.03, '#dcd3c2', 0, (top + y0) / 2 - 0.05, 0.005, q); for (let i = 0; i < 4; i++) { const h = 0.8 + rnd() * 1.5; box(0.12 + rnd() * 0.2, h, 0.004, '#c9bfad', -D * 0.38 + i * D * 0.25, top - 0.15 - h / 2, 0.024, q, 'thin'); } for (let f = from || 0; f < floors; f++) windowAt(q, (f % 2 ? 0.9 : -0.8), GH + f * FH + 1.4, 0.02, 0.8, 0.85, {}); if (!from) { windowAt(q, -0.9, 1.7, 0.02, 0.9, 0.7, {}); } }
    return { g, top, w, zc, D };
  }
  const tank = (g, x, y, z, s = 1) => { for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.06, 0.7 * s, 0.06, '#8c9499', x + a * 0.36 * s, y + 0.35 * s, z + b * 0.36 * s, g, 'thin'); box(0.9 * s, 0.05, 0.9 * s, '#8c9499', x, y + 0.7 * s, z, g, 'thin'); cyl(0.52 * s, 0.52 * s, 1.15 * s, '#d3d9dc', x, y + 1.3 * s, z, g, 18); for (const q of [0.95, 1.3, 1.65]) cyl(0.535 * s, 0.535 * s, 0.035, '#aeb7bc', x, y + q * s, z, g, 18, 'thin'); cyl(0.1 * s, 0.52 * s, 0.2 * s, '#c3cacd', x, y + 1.97 * s, z, g, 18); cyl(0.12 * s, 0.12 * s, 0.06, '#98a2a7', x, y + 2.1 * s, z, g, 10, 'thin'); };
  K.pane = { m: new THREE.MeshLambertMaterial({ color: '#8db0be', transparent: true, opacity: 0.68 }), cast: false };   // 白天窗玻璃反光，晚上變淡露出室內的光

  /* 左：阿嬤早餐店（三樓＋頂樓加蓋） */
  {
    const H = house(-4.65, 4.5, 2, { tile: '#e9c9a6', band: '#d3b590', sign: 'breakfast', left: 0, right: null }), g = H.g, zi = ZS + 0.01;
    windowAt(g, -1.05, GH + 1.72, ZF, 1.25, 1.05, { cage: '#e7e3d8' }); windowAt(g, 1.05, GH + 1.72, ZF, 1.25, 1.05, { lit: true }); windowAt(g, -1.05, GH + FH + 1.4, ZF, 1.25, 1.2, {}); windowAt(g, 1.05, GH + FH + 1.4, ZF, 1.25, 1.2, { cage: '#7fa08f' }); acUnit(g, 0.02, GH + FH + 0.6, ZF);
    // 頂樓鐵皮屋：斜屋頂的浪板
    const r = grp(0.35, H.top + 0.05, H.zc - 0.45, 0, g); box(3.3, 1.9, 3.0, '#cfd6d2', 0, 0.95, 0, r); for (let i = 0; i < 12; i++) box(0.05, 1.86, 0.03, '#b8c1bc', -1.55 + i * 0.282, 0.95, 1.51, r, 'thin'); windowAt(r, -0.6, 1.1, 1.52, 1.0, 0.7, {}); box(0.75, 1.6, 0.05, '#9a7a5a', 0.95, 0.82, 1.52, r);
    const rf = grp(0, 2.06, 0.1, 0, r); rf.rotation.x = 0.1; box(3.8, 0.06, 3.7, '#4f8f83', 0, 0, 0, rf); for (let i = 0; i < 16; i++) box(0.06, 0.06, 3.7, i === 5 || i === 11 ? '#8fbcb2' : '#5d9d90', -1.8 + i * 0.24, 0.05, 0, rf, 'thin');
    // 直式招牌
    const v = grp(-2.02, GH + 2.95, ZF + 0.02, 0, g); box(0.15, 2.5, 0.78, '#6b5f54', 0, 0, 0.55, v); sign('vBreak', 0.68, 2.4, 0.08, 0, 0.55, v, P2); sign('vBreak', 0.68, 2.4, -0.08, 0, 0.55, v, -P2); for (const y of [-0.9, 0.9]) box(0.05, 0.05, 0.2, '#6b5f54', 0, y, 0.1, v, 'thin');
    // 店面：暖光、菜單、煎台、蒸籠、桌椅
    box(3.5, 2.3, 0.04, '#f3dcae', 0, 1.35, zi, g, 'room'); sign('menu', 1.7, 1.15, 0.75, 1.82, zi + 0.04, g); box(1.0, 0.7, 0.03, '#b9854f', -1.05, 1.9, zi + 0.03, g, 'thin'); for (let k = 0; k < 4; k++) box(0.16, 0.44, 0.02, ['#fff7ed', '#fde68a', '#fecaca', '#fff7ed'][k], -1.4 + k * 0.23, 1.88, zi + 0.05, g, 'thin');
    const aw = grp(0, 2.56, ZF + 0.02, 0, g); aw.rotation.x = 0.34; for (let q = 0; q < 10; q++) { box(0.385, 0.045, 1.0, q % 2 ? '#fdf6e8' : '#f08a3c', -1.733 + q * 0.385, 0, 0.5, aw); box(0.385, 0.2, 0.03, q % 2 ? '#fdf6e8' : '#f08a3c', -1.733 + q * 0.385, -0.1, 1.0, aw, 'thin').rotation.x = -0.34; }
    const ct = grp(-0.72, 0.21, ZF + 0.02, 0, g); box(1.9, 0.86, 0.72, '#c9cfd2', 0, 0.45, 0, ct); box(2.0, 0.06, 0.8, '#aab3b8', 0, 0.9, 0, ct); box(0.95, 0.05, 0.56, '#3d3f43', 0.42, 0.945, 0, ct, 'thin'); for (const [x, z] of [[0.2, 0.1], [0.5, -0.1], [0.72, 0.12]]) box(0.19, 0.045, 0.15, '#f2dfa8', x, 0.985, z, ct, 'thin'); for (const y of [0, 0.14, 0.28]) cyl(0.3, 0.3, 0.13, y ? '#d8b070' : '#c99c58', -0.56, 1.0 + y, 0, ct, 18); cyl(0.31, 0.31, 0.03, '#b98a4a', -0.56, 1.36, 0, ct, 18, 'thin'); box(1.7, 0.5, 0.02, '#d9534a', 0, 0.45, 0.37, ct, 'thin'); sign('breakfast', 1.5, 0.3, 0, 0.47, 0.385, ct);
    box(1.5, 0.32, 0.75, '#a9865c', -0.4, 0.37, ZF - 0.7, g);   // 阿姨站的木踏板
    for (const [x, z] of [[1.35, -5.55]]) { cyl(0.36, 0.36, 0.045, '#e9e4d6', x, 0.86, z, g, 18); cyl(0.04, 0.04, 0.62, '#7c8489', x, 0.53, z, g, 8, 'thin'); cyl(0.2, 0.22, 0.04, '#7c8489', x, 0.24, z, g, 12, 'thin'); for (const a of [0.4, 2.6, 4.4]) { cyl(0.15, 0.17, 0.42, '#d8574a', x + Math.cos(a) * 0.55, 0.42, z + Math.sin(a) * 0.45, g, 12); } cyl(0.06, 0.045, 0.14, '#f7f3ea', x - 0.1, 0.95, z, g, 10, 'thin'); }
    tank(g, -1.55, H.top + 0.08, H.zc - 1.3, 0.85);
  }
  await rest();
  /* 中：日行便利商店（兩樓，屋頂種菜） */
  {
    const H = house(0, 4.8, 1, { tile: '#e8eee6', band: '#4b9a74', sign: 'store', odd: 1 }), g = H.g, zi = ZS + 0.01;
    for (const x of [-1.55, 0, 1.55]) windowAt(g, x, GH + 1.62, ZF, 1.15, 1.1, { lit: x !== 0 });
    box(4.0, 2.35, 0.04, '#fff6dc', 0, 1.38, zi, g, 'room'); for (const x of [-1.3, 1.3]) sign('goods', 1.3, 1.5, x, 1.1, zi + 0.03, g);
    for (const x of [-1.98, -0.68, 0, 0.68, 1.98]) box(0.07, 2.35, 0.1, ALU, x, 1.38, zi + 0.16, g, 'thin'); for (const y of [0.25, 2.1, 2.55]) box(4.0, 0.08, 0.1, ALU, 0, y, zi + 0.16, g, 'thin'); for (const s of [-1, 1]) box(0.05, 0.5, 0.05, '#eef1f2', s * 0.12, 1.2, zi + 0.22, g, 'thin'); for (const [y, c] of [[2.28, '#047857'], [2.36, '#f2b134'], [2.44, '#ecfdf5']]) box(4.0, 0.07, 0.02, c, 0, y, zi + 0.22, g, 'thin');
    const v = grp(2.28, GH + 1.7, ZF + 0.02, 0, g); box(0.15, 1.75, 0.6, '#3e7f61', 0, 0, 0.5, v); sign('vStore', 0.52, 1.66, 0.08, 0, 0.5, v, P2); sign('vStore', 0.52, 1.66, -0.08, 0, 0.5, v, -P2); for (const y of [-0.6, 0.6]) box(0.05, 0.05, 0.24, '#3e7f61', 0, y, 0.12, v, 'thin');
    for (const [x, z, n] of [[-1.3, -6.5, 5], [-1.3, -7.5, 5], [0.6, -6.5, 4]]) { box(1.5, 0.26, 0.5, '#9a6f48', x, H.top + 0.2, z, g); box(1.4, 0.05, 0.42, '#5d4431', x, H.top + 0.33, z, g, 'thin'); for (let i = 0; i < n; i++) ball(0.15, ['#6fa84a', '#88b94e', '#5c9a48'][i % 3], x - 0.55 + i * 1.1 / (n - 1), H.top + 0.44, z + (i % 2) * 0.08, g, 'thin', 8); }
    // 樓梯間
    box(1.5, 1.9, 1.7, '#e4dfd3', 1.35, H.top + 1.0, -8.45, g); box(1.7, 0.1, 1.9, '#c2b9a9', 1.35, H.top + 2.0, -8.45, g); box(0.7, 1.55, 0.05, '#6f8f9c', 1.2, H.top + 0.88, -7.58, g); tank(g, -1.4, H.top + 0.08, -8.7, 0.8);
    // 門口：資源回收桶、傘桶、ubike 沒有放，只留報紙架
    for (const [x, c] of [[-1.75, '#4d8f5e'], [-1.3, '#4a7fae']]) { box(0.36, 0.72, 0.34, c, x, 0.57, ZS + 0.42, g); box(0.4, 0.07, 0.38, '#e8ece9', x, 0.95, ZS + 0.42, g, 'thin'); box(0.2, 0.05, 0.01, '#2b3b33', x, 0.78, ZS + 0.595, g, 'thin'); }
  }
  /* 右：幸福公寓（四樓，陽台曬衣服） */
  {
    const H = house(4.65, 4.5, 3, { tile: '#d9a58c', band: '#c48e76', sign: 'home', left: 1, right: 0, odd: 1 }), g = H.g, zi = ZS + 0.01;
    for (let f = 0; f < 3; f++) { const y = GH + f * FH; if (f !== 0) { // 陽台：樓板、鐵欄杆、落地窗、曬衣竿
        box(2.35, 0.14, 0.95, '#d8d0c2', -0.85, y + 0.14, ZF + 0.46, g); box(1.9, 1.95, 0.06, ALU, -0.85, y + 1.2, ZF + 0.01, g, 'thin'); for (const s of [-1, 1]) { const lit = f === 2 || s > 0; box(0.88, 1.8, 0.02, lit ? '#ffe2b0' : '#48616d', -0.85 + s * 0.46, y + 1.2, ZF + 0.05, g, lit ? 'glass' : 'dark'); }
        for (let i = 0; i <= 15; i++) box(0.028, 0.82, 0.028, '#5d6f6a', -2.0 + i * 0.1533, y + 0.62, ZF + 0.9, g, 'thin'); for (const s of [0, 1]) for (let i = 1; i < 6; i++) box(0.028, 0.82, 0.028, '#5d6f6a', -2.0 + s * 2.3, y + 0.62, ZF + 0.9 - i * 0.15, g, 'thin'); box(2.36, 0.06, 0.06, '#5d6f6a', -0.85, y + 1.04, ZF + 0.9, g); for (const s of [0, 1]) box(0.06, 0.06, 0.9, '#5d6f6a', -2.0 + s * 2.3, y + 1.04, ZF + 0.46, g);
        box(2.2, 0.035, 0.035, '#c9cfd2', -0.85, y + 2.12, ZF + 0.62, g, 'thin'); for (const s of [-1, 1]) box(0.03, 0.34, 0.03, '#c9cfd2', -0.85 + s * 0.95, y + 2.28, ZF + 0.62, g, 'thin'); (f === 1 ? ['#60a5fa', '#f8fafc', '#facc15', '#f472b6'] : ['#4ade80', '#f8fafc', '#fb923c']).forEach((c, i) => shirt(g, -1.6 + i * 0.52, y + 2.08, ZF + 0.62, c)); if (f === 2) for (const x of [-1.8, -1.5]) { cyl(0.1, 0.08, 0.18, '#b5603c', x, y + 0.3, ZF + 0.7, g, 8, 'thin'); ball(0.17, '#5f9a3e', x, y + 0.5, ZF + 0.7, g, 'thin', 8); }
      } else windowAt(g, -0.95, y + 1.72, ZF, 1.5, 1.05, { cage: '#8aa79c' });
      windowAt(g, 1.35, y + (f ? 1.4 : 1.72), ZF, 1.0, f ? 1.15 : 1.05, f === 1 ? { cage: '#e7e3d8' } : {}); if (f === 2) acUnit(g, 1.35, y + 0.42, ZF); }
    // 一樓：紅色鐵門、信箱、半開的鐵捲門、腳踏車
    box(3.6, 2.4, 0.03, '#cfc4b0', 0, 1.35, zi, g); box(1.5, 2.25, 0.07, '#8d3b32', -0.95, 1.32, zi + 0.03, g); for (const s of [-1, 1]) { box(0.66, 2.1, 0.05, '#b04a3e', -0.95 + s * 0.35, 1.3, zi + 0.08, g); for (const y of [0.75, 1.75]) box(0.48, 0.7, 0.03, '#9c4036', -0.95 + s * 0.35, y, zi + 0.11, g, 'thin'); box(0.05, 0.2, 0.06, '#e3c66a', -0.95 + s * 0.09, 1.25, zi + 0.14, g, 'thin'); }
    for (let i = 0; i < 4; i++) { box(0.3, 0.2, 0.1, ['#5d8a78', '#b9c0c2', '#5d8a78', '#c76a4a'][i], 0.12 + (i % 2) * 0.34, 1.55 + Math.floor(i / 2) * 0.25, zi + 0.06, g, 'thin'); box(0.2, 0.025, 0.01, '#2e3a36', 0.12 + (i % 2) * 0.34, 1.59 + Math.floor(i / 2) * 0.25, zi + 0.115, g, 'thin'); }
    box(1.1, 2.3, 0.04, '#a7aeae', 1.35, 1.34, zi + 0.02, g); for (let i = 0; i < 15; i++) box(1.1, 0.05, 0.03, i % 2 ? '#bcc3c3' : '#b0b7b7', 1.35, 0.3 + i * 0.15, zi + 0.05, g, 'thin');
    { const b = grp(1.25, 0.21, ZS + 0.62, 0.12, g); for (const s of [-1, 1]) { const q = add(once('bw', () => new THREE.TorusGeometry(0.3, 0.03, 6, 20)), 'vc', '#2c3036', s * 0.5, 0.33, 0, b); void q; for (let i = 0; i < 4; i++) { const k = box(0.58, 0.012, 0.012, '#aab2b6', s * 0.5, 0.33, 0, b, 'thin'); k.rotation.z = i * 0.785; } } const c = '#3f8f8a'; bar([-0.5, 0.33, 0], [-0.16, 0.34, 0], 0.022, c, b); bar([-0.5, 0.33, 0], [-0.22, 0.74, 0], 0.02, c, b); bar([-0.16, 0.34, 0], [-0.24, 0.82, 0], 0.024, c, b); bar([-0.16, 0.34, 0], [0.34, 0.72, 0], 0.026, c, b); bar([0.5, 0.33, 0], [0.32, 0.88, 0], 0.024, c, b); bar([0.32, 0.9, -0.22], [0.32, 0.9, 0.22], 0.018, '#30343a', b, 'thin'); box(0.26, 0.06, 0.15, '#4a3528', -0.25, 0.86, 0, b); box(0.3, 0.2, 0.28, '#c9a873', 0.56, 0.78, 0, b); }
    box(1.7, 2.0, 1.9, '#e0d8ca', 1.0, H.top + 1.05, -8.3, g); box(1.95, 0.1, 2.15, '#c2b9a9', 1.0, H.top + 2.1, -8.3, g); box(0.75, 1.6, 0.05, '#8a6f5a', 0.95, H.top + 0.9, -7.33, g); tank(g, -1.2, H.top + 0.08, -8.4, 1); tank(g, -1.25, H.top + 0.08, -6.7, 0.8);
    { const a = [1.6, H.top + 2.15, -8.9]; bar(a, [a[0], a[1] + 1.5, a[2]], 0.025, '#9aa3a8', g, 'thin', 5); for (let i = 0; i < 4; i++) box(0.9 - i * 0.14, 0.02, 0.02, '#9aa3a8', a[0], a[1] + 1.45 - i * 0.12, a[2], g, 'thin'); }
  }
  await rest();

  /* ---------- 街道物件 ---------- */
  // 行車號誌（台灣的橫式三燈）＋小綠人：立在斑馬線旁，行車紅燈、行人綠燈
  const green = [];
  for (const [x, z, s] of [[2.55, 2.78, 1], [-2.55, -3.45, -1]]) {
    const g = grp(x, 0.16, z, s > 0 ? 0 : Math.PI, still); cyl(0.17, 0.2, 0.3, '#5c666c', 0, 0.15, 0, g, 12); cyl(0.065, 0.085, 4.5, '#79848b', 0, 2.3, 0, g, 10); bar([0, 4.35, 0], [0, 4.6, -2.0], 0.045, '#79848b', g, 'vc', 8);
    const h = grp(0, 4.62, -1.85, -P2, g); box(1.24, 0.42, 0.24, '#2c3338', 0, 0, 0, h); [['#ff4b3e', -0.38], ['#5a4a22', 0], ['#234a31', 0.38]].forEach(([c, q]) => { const l = cyl(0.14, 0.14, 0.04, c, q, 0, 0.13, h, 18, q < 0 ? 'lit' : 'thin'); l.rotation.x = P2; const v = add(once('vis', () => new THREE.CylinderGeometry(0.165, 0.165, 0.18, 14, 1, true, P2, Math.PI)), 'thin', '#20262a', q, 0.0, 0.2, h); v.rotation.x = P2; });
    const p = grp(0.02, 2.35, -0.16, Math.PI, g); box(0.42, 0.82, 0.22, '#2c3338', 0, 0, 0, p); box(0.34, 0.34, 0.02, '#4a1f1c', 0, 0.2, 0.115, p, 'thin'); green.push([g, p]);
    box(0.05, 0.05, 0.3, '#79848b', 0, 2.55, -0.05, g, 'thin'); box(0.05, 0.05, 0.3, '#79848b', 0, 2.1, -0.05, g, 'thin');
  }
  { const g = grp(-2.55, 0.16, 2.85, 0, still); cyl(0.045, 0.045, 2.2, '#9aa3a8', 0, 1.1, 0, g, 8); box(0.84, 0.84, 0.04, '#e9ecee', 0, 2.05, 0.04, g); sign('look', 0.78, 0.78, 0, 2.05, 0.065, g); }
  // 路燈
  const lamps = [[-9.0, -3.5, 0], [9.2, 2.95, Math.PI]].map(([x, z, ry]) => { const g = grp(x, 0.16, z, ry, still); box(0.34, 0.24, 0.34, '#8d8a82', 0, 0.12, 0, g); cyl(0.06, 0.09, 4.9, '#4b5a5a', 0, 2.5, 0, g, 10); bar([0, 4.9, 0], [0, 5.25, 1.15], 0.045, '#4b5a5a', g); box(0.3, 0.1, 0.62, '#4b5a5a', 0, 5.28, 1.35, g); box(0.22, 0.04, 0.5, '#fff1cf', 0, 5.215, 1.35, g, 'bulb'); return new V3(x, 5.3, z + (ry ? -1.35 : 1.35)); });
  // 電線桿：水泥桿、變壓器、黃黑警示，電線拉到屋頂
  { const g = grp(-7.75, 0.16, -4.35, 0, still); cyl(0.13, 0.19, 8.2, '#b5b0a6', 0, 4.1, 0, g, 12); for (let i = 0; i < 6; i++) cyl(0.195 - i * 0.004, 0.196 - i * 0.004, 0.2, i % 2 ? '#2f2f2f' : '#eab92e', 0, 0.35 + i * 0.2, 0, g, 12, 'thin'); for (const y of [7.7, 7.1]) box(0.1, 0.12, 1.7, '#8f8a80', 0, y, 0, g); cyl(0.3, 0.3, 0.8, '#9fb0a8', 0.42, 6.0, 0, g, 16); cyl(0.32, 0.32, 0.06, '#87988f', 0.42, 6.42, 0, g, 16, 'thin'); box(0.4, 0.08, 0.3, '#8f8a80', 0.2, 5.7, 0, g, 'thin'); for (const y of [7.7, 7.1]) for (const z of [-0.7, 0.7]) cyl(0.05, 0.06, 0.16, '#e8e2d4', 0, y + 0.13, z, g, 8, 'thin');
    const wire = (a, b, sag) => { const A = new V3(...a), B = new V3(...b), pts = []; for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(A.clone().lerp(B, u).setY(a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * sag)); } add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.018, 4), 'thin', '#3a3f44', 0, 0, 0, still); };
    wire([-7.75, 7.95, -3.65], [-6.6, 8.95, -5.0], 0.25); wire([-7.75, 7.35, -5.05], [-6.9, 8.2, -6.2], 0.2); wire([-7.75, 7.95, -5.05], [6.9, 11.3, -5.0], 1.3); }
  // 公車亭：人行道前側，面向馬路
  { const g = grp(-6.35, 0.17, 3.72, Math.PI, still); for (const x of [-1.95, 1.95]) for (const z of [-0.36, 0.5]) if (z < 0 || x < 0 || x > 0) cyl(0.05, 0.05, 2.35, '#6f7a80', x, 1.18, z, g, 8); box(4.4, 0.1, 1.35, '#3f97b8', 0, 2.42, 0.1, g); box(4.5, 0.14, 0.08, '#eef3f5', 0, 2.38, 0.78, g, 'thin'); box(4.5, 0.05, 1.45, '#e3e9ec', 0, 2.34, 0.1, g, 'thin'); box(2.5, 1.35, 0.03, '#a9ccd6', 0.6, 1.3, -0.38, g, 'shop'); for (const y of [0.6, 2.0]) box(3.9, 0.05, 0.05, '#6f7a80', 0, y, -0.38, g, 'thin'); box(0.05, 1.4, 0.05, '#6f7a80', -0.68, 1.3, -0.38, g, 'thin');
    box(1.05, 1.42, 0.1, '#6f7a80', -1.28, 1.3, -0.38, g); sign('poster', 0.94, 1.28, -1.28, 1.3, -0.325, g); sign('poster', 0.94, 1.28, -1.28, 1.3, -0.435, g, Math.PI); for (let k = 0; k < 4; k++) box(2.3, 0.04, 0.1, '#b07a4a', 0.55, 0.5, -0.2 + k * 0.125, g); for (const x of [-0.4, 1.5]) box(0.06, 0.48, 0.42, '#6f7a80', x, 0.25, -0.02, g);
    const p = grp(2.55, 0, 0.35, 0, g); cyl(0.05, 0.05, 2.8, '#6f7a80', 0, 1.4, 0, p, 8); box(0.66, 0.96, 0.05, '#4a4f54', 0, 2.3, 0, p); sign('stop', 0.6, 0.9, 0, 2.3, 0.03, p); sign('stop', 0.6, 0.9, 0, 2.3, -0.03, p, Math.PI); }
  K.shop = { m: new THREE.MeshLambertMaterial({ color: '#b9dbe4', transparent: true, opacity: 0.34, depthWrite: false }), cast: false };
  { const p = grp(9.15, 0.17, -3.45, 0, still); cyl(0.05, 0.05, 2.8, '#6f7a80', 0, 1.4, 0, p, 8); box(0.66, 0.96, 0.05, '#4a4f54', 0, 2.3, 0, p); sign('stop', 0.6, 0.9, 0, 2.3, 0.03, p); sign('stop', 0.6, 0.9, 0, 2.3, -0.03, p, Math.PI); }   // 對向的站牌
  // 珍珠補給攤（遊戲的手搖飲攤）
  { const g = grp(5.35, 0, 6.5, -0.16, still); box(2.7, 0.08, 2.5, '#d9cdbb', 0, 0.02, -0.25, g, 'pave'); box(1.9, 0.34, 0.7, '#b98f63', 0, 0.22, -1.0, g); box(2.3, 0.9, 1.0, '#ec6aa8', 0, 0.66, 0, g); for (let i = 0; i < 9; i++) box(0.05, 0.72, 0.02, '#f7b3d2', -1.0 + i * 0.25, 0.68, 0.51, g, 'thin'); box(2.48, 0.08, 1.2, '#fff4e6', 0, 1.15, 0, g); sign('boba', 1.7, 0.42, 0, 0.72, 0.53, g); for (const x of [-1.1, 1.1]) { cyl(0.04, 0.04, 1.6, '#7c8489', x, 1.95, -0.45, g, 8); cyl(0.04, 0.04, 1.36, '#7c8489', x, 1.83, 0.45, g, 8); }
    const a = grp(0, 2.72, 0.02, 0, g); a.rotation.x = 0.2; for (let q = 0; q < 8; q++) { box(0.345, 0.05, 1.6, q % 2 ? '#fff4e6' : '#ec6aa8', -1.2075 + q * 0.345, 0, 0, a); box(0.345, 0.2, 0.03, q % 2 ? '#fff4e6' : '#ec6aa8', -1.2075 + q * 0.345, -0.1, 0.8, a, 'thin').rotation.x = -0.2; }
    cyl(0.25, 0.18, 0.6, '#e9bf86', 0.82, 1.5, 0.12, g, 16); for (let i = 0; i < 12; i++) ball(0.045, '#33231b', 0.82 + Math.cos(i * 2.4) * 0.17, 1.25 + (i % 3) * 0.05, 0.12 + Math.sin(i * 2.4) * 0.17, g, 'thin', 6); cyl(0.27, 0.27, 0.05, '#fbfaf6', 0.82, 1.83, 0.12, g, 16, 'thin'); bar([0.8, 1.85, 0.12], [0.95, 2.3, 0.12], 0.045, '#ec4899', g); for (let i = 0; i < 4; i++) { cyl(0.085, 0.065, 0.2, ['#f3d9b0', '#d9a765', '#f6c1d6', '#cfe3b4'][i], -0.95 + i * 0.24, 1.29, 0.3, g, 10, 'thin'); cyl(0.09, 0.09, 0.02, '#fff', -0.95 + i * 0.24, 1.4, 0.3, g, 10, 'thin'); } cyl(0.17, 0.17, 0.36, '#c6ccd0', -0.95, 1.37, -0.25, g, 14); for (const x of [-0.85, 0.85]) for (const z of [-0.5, 0.5]) { const w = cyl(0.2, 0.2, 0.08, '#2d3136', x, 0.24, z, g, 14); w.rotation.x = P2; } }
  // 長椅、花台、盆栽
  const planter = (x, z, n, ry = 0) => { const g = grp(x, 0.16, z, ry, still); box(n * 0.5, 0.34, 0.5, '#9fa7a6', 0, 0.17, 0, g); box(n * 0.5 - 0.1, 0.04, 0.4, '#5d4431', 0, 0.34, 0, g, 'thin'); for (let i = 0; i < n; i++) { const X = -n * 0.25 + 0.25 + i * 0.5; ball(0.24, i % 2 ? '#6ba14a' : '#5a9144', X, 0.46, 0, g, 'vc', 9).scale.y = 0.8; for (let k = 0; k < 4; k++) ball(0.07, ['#f0a93c', '#f4f0e0', '#e8738f'][(i + k) % 3], X + Math.cos(k * 1.7 + i) * 0.15, 0.6 + (k % 2) * 0.035, Math.sin(k * 1.7 + i) * 0.15, g, 'thin', 7).scale.y = 0.6; } };
  planter(5.2, 3.85, 3); planter(7.8, 3.85, 2);
  { const g = grp(3.5, 0, 9.0, -0.35, still); for (let k = 0; k < 4; k++) box(1.5, 0.05, 0.1, '#b07a4a', 0, 0.45, -0.18 + k * 0.125, g); for (const y of [0.68, 0.84]) { const b = box(1.5, 0.1, 0.04, '#b07a4a', 0, y, -0.26 - (y - 0.68) * 0.2, g); b.rotation.x = -0.18; } for (const x of [-0.6, 0.6]) { box(0.06, 0.44, 0.4, '#4a4f54', x, 0.22, 0, g); box(0.05, 0.5, 0.05, '#4a4f54', x, 0.66, -0.27, g, 'thin').rotation.x = -0.18; } }

  /* ---------- 車 ---------- */
  const wheelAt = (g, x, y, z, r, w, rim = '#c9cfd3') => { const t = cyl(r, r, w, '#2a2d31', x, y, z, g, 20); t.rotation.x = P2; const s = Math.sign(z) || 1; for (const q of z ? [s] : [-1, 1]) { const m = cyl(r * 0.62, r * 0.62, 0.03, rim, x, y, z + q * (w / 2 + 0.005), g, 16, 'thin'); m.rotation.x = P2; const n = cyl(r * 0.2, r * 0.2, 0.05, '#7c868c', x, y, z + q * (w / 2 + 0.012), g, 10, 'thin'); n.rotation.x = P2; for (let i = 0; i < 6; i++) { const b = cyl(r * 0.06, r * 0.06, 0.02, '#6a747a', x + Math.cos(i * 1.047) * r * 0.4, y + Math.sin(i * 1.047) * r * 0.4, z + q * (w / 2 + 0.022), g, 6, 'thin'); b.rotation.x = P2; } } };
  /* 日行線公車：低底盤市區公車。車頭朝 +x，車門在右側（+z） */
  {
    const g = grp(6.15, 0.04, -1.6, Math.PI, still), W = 2.1, Y = '#f2b92c', L0 = -3.15, L1 = 3.15, hz = W / 2;
    const side = extrude((s) => { s.moveTo(L0 + 0.12, 0.34); s.lineTo(-2.42, 0.34); s.absarc(-1.95, 0.4, 0.5, Math.PI - 0.12, 0.12, true); s.lineTo(1.3, 0.34); s.absarc(1.8, 0.4, 0.5, Math.PI - 0.12, 0.12, true); s.lineTo(L1 - 0.1, 0.34); s.quadraticCurveTo(L1, 0.36, L1, 0.6); s.lineTo(L1 - 0.03, 1.25); s.lineTo(L1 - 0.17, 2.55); s.quadraticCurveTo(L1 - 0.2, 2.82, L1 - 0.5, 2.84); s.lineTo(L0 + 0.28, 2.84); s.quadraticCurveTo(L0, 2.82, L0, 2.55); s.lineTo(L0, 0.5); s.quadraticCurveTo(L0, 0.35, L0 + 0.12, 0.34); }, W, 0.06);
    add(side, 'vc', Y, 0, 0, 0, g); for (const s of [-1, 1]) { box(1.0, 0.9, 0.02, '#23272b', -1.95, 0.5, s * (hz - 0.32), g, 'thin'); box(1.0, 0.9, 0.02, '#23272b', 1.8, 0.5, s * (hz - 0.32), g, 'thin'); }
    for (const x of [-1.95, 1.8]) for (const s of [-1, 1]) wheelAt(g, x, 0.38, s * (hz - 0.15), 0.38, 0.26);
    for (const s of [-1, 1]) { const z = s * (hz + 0.004); // 窗帶、腰線、白色車裙、廣告
      const door = s > 0, xs = door ? [-2.45, -1.55, 0.65] : [-2.45, -1.55, -0.65, 0.25, 1.15]; box(door ? 5.9 : 5.0, 1.02, 0.02, '#262c31', door ? -0.1 : -0.65, 1.98, z, g, 'thin'); for (const x of xs) { box(0.82, 0.86, 0.02, '#7d98a4', x, 1.98, z + s * 0.012, g, 'bus'); box(0.82, 0.03, 0.025, '#3d464c', x, 2.18, z + s * 0.014, g, 'thin'); }
      if (!door) box(0.95, 0.86, 0.02, '#7d98a4', 2.2, 1.96, z + s * 0.012, g, 'bus');
      box(5.9, 0.07, 0.015, '#fdf6e2', -0.1, 1.4, z, g, 'thin'); box(5.9, 0.05, 0.015, '#d9842a', -0.1, 1.32, z, g, 'thin'); for (const [x0, x1] of [[L0 + 0.12, -2.5], [-1.4, 1.25], [2.35, L1 - 0.1]]) box(x1 - x0, 0.2, 0.014, '#fbf7ec', (x0 + x1) / 2, 0.47, z, g, 'thin'); sign('ad', 2.3, 0.46, door ? -0.35 : -0.1, 0.94, z + s * 0.012, g, s > 0 ? 0 : Math.PI); sign('led', 1.3, 0.2, door ? -1.9 : -1.9, 2.6, z + s * 0.012, g, s > 0 ? 0 : Math.PI);
      for (const x of [-2.9, 2.75]) box(0.1, 0.06, 0.02, '#ef7b2e', x, 0.72, z, g, 'thin'); }
    for (const x of [-0.5, 2.45]) { box(0.98, 2.0, 0.03, '#262c31', x, 1.5, hz + 0.008, g, 'thin'); for (const q of [-0.24, 0.24]) box(0.4, 1.78, 0.02, '#7d98a4', x + q, 1.5, hz + 0.028, g, 'bus'); }   // 前後兩個車門
    const F = grp(L1 - 0.1, 1.86, 0, 0, g); F.rotation.z = 0.107; box(0.03, 1.3, 1.9, '#262c31', 0.035, 0.03, 0, F, 'thin'); box(0.03, 1.12, 1.76, '#7d98a4', 0.05, 0.0, 0, F, 'bus'); for (const z of [-0.4, 0.4]) { const w = box(0.02, 0.7, 0.03, '#15181b', 0.075, -0.25, z, F, 'thin'); w.rotation.x = z > 0 ? 0.6 : -0.6; }
    const fl = sign('led', 1.5, 0.24, L1 - 0.145, 2.62, 0, g, P2); fl.rotation.order = 'YXZ'; fl.rotation.x = -0.1; box(0.02, 0.32, 1.62, '#15181b', L1 - 0.17, 2.62, 0, g, 'thin').rotation.z = 0.107;
    box(0.1, 0.3, W - 0.1, '#fbf7ec', L1 + 0.01, 0.5, 0, g); box(0.02, 0.12, 0.9, '#3a4046', L1 + 0.065, 0.56, 0, g, 'thin'); for (const s of [-1, 1]) { const h = cyl(0.13, 0.13, 0.04, '#fff7df', L1 + 0.0, 0.86, s * 0.76, g, 16, 'bulb'); h.rotation.z = P2; const h2 = cyl(0.16, 0.16, 0.03, '#3a4046', L1 - 0.01, 0.86, s * 0.76, g, 16, 'thin'); h2.rotation.z = P2; box(0.03, 0.1, 0.16, '#ef7b2e', L1 + 0.01, 0.86, s * 0.95, g, 'thin'); bar([L1 - 0.2, 2.55, s * 0.98], [L1 + 0.16, 2.3, s * 1.14], 0.022, '#2b2f33', g, 'thin', 6); box(0.07, 0.34, 0.16, '#2b2f33', L1 + 0.17, 2.12, s * 1.15, g); }
    const pl = sign('plate', 0.46, 0.17, L1 + 0.07, 0.42, 0, g, P2); void pl; box(0.03, 0.72, 1.5, '#262c31', L0 - 0.005, 2.05, 0, g, 'thin'); box(0.02, 0.6, 1.36, '#7d98a4', L0 - 0.02, 2.05, 0, g, 'bus'); sign('led', 0.9, 0.16, L0 - 0.02, 2.56, 0, g, -P2); for (const s of [-1, 1]) { box(0.04, 0.3, 0.14, '#d8352c', L0 - 0.01, 0.95, s * 0.86, g, 'thin'); box(0.04, 0.12, 0.14, '#ef9a2e', L0 - 0.01, 1.2, s * 0.86, g, 'thin'); } for (let i = 0; i < 4; i++) box(0.02, 0.04, 1.1, '#8f6a14', L0 - 0.01, 1.22 + i * 0.1, 0, g, 'thin'); box(0.08, 0.2, W - 0.14, '#fbf7ec', L0 - 0.01, 0.48, 0, g); sign('plate', 0.46, 0.17, L0 - 0.055, 0.5, 0, g, -P2);
    box(1.9, 0.2, 1.3, '#e5e3da', -0.7, 2.93, 0, g); for (const x of [-1.2, -0.3]) cyl(0.26, 0.26, 0.03, '#9aa2a6', x, 3.04, 0, g, 16, 'thin'); box(0.6, 0.08, 0.6, '#d8d6cc', 1.5, 2.87, 0, g, 'thin');
  }
  K.bus = { m: lamb({ color: '#7f9aa6', emissive: '#ffdf9a', emissiveIntensity: 0 }), cast: false };
  await rest();
  /* 速克達：車頭朝 +x；腳踏板、前擋板、座墊、後車殼都有厚度，輪子在擋泥板裡。delivery：後面加外送箱 */
  const scooter = (parent, x, z, ry, c, delivery) => { const g = grp(x, delivery ? 0.04 : 0.17, z, ry, parent), D = '#2f343a'; if (!delivery) g.rotation.x = 0.1;
    wheelAt(g, -0.56, 0.24, 0, 0.24, 0.12); wheelAt(g, 0.62, 0.24, 0, 0.24, 0.11);
    add(extrude((s) => { s.moveTo(-0.95, 0.56); s.quadraticCurveTo(-0.9, 0.4, -0.72, 0.52); s.quadraticCurveTo(-0.5, 0.62, -0.27, 0.34); s.lineTo(0.3, 0.3); s.lineTo(0.33, 0.37); s.lineTo(-0.1, 0.4); s.quadraticCurveTo(-0.2, 0.74, -0.35, 0.78); s.lineTo(-0.9, 0.8); s.quadraticCurveTo(-1.0, 0.72, -0.95, 0.56); }, 0.34, 0.05), 'vc', c, 0, 0, 0, g);   // 踏板到後車殼
    add(extrude((s) => { s.moveTo(0.28, 0.3); s.lineTo(0.38, 0.34); s.quadraticCurveTo(0.52, 0.7, 0.42, 1.04); s.lineTo(0.3, 1.06); s.quadraticCurveTo(0.34, 0.7, 0.24, 0.42); s.closePath(); }, 0.46, 0.04), 'vc', c, 0, 0, 0, g);   // 前擋板
    add(extrude((s) => { s.absarc(0.62, 0.24, 0.32, 0.15, 2.5, false); s.absarc(0.62, 0.24, 0.27, 2.5, 0.15, true); }, 0.17, 0.01), 'vc', c, 0, 0, 0, g); for (const s of [-1, 1]) bar([0.62, 0.24, s * 0.085], [0.46, 0.72, s * 0.07], 0.022, '#9aa3a8', g, 'thin', 6);
    add(extrude((s) => { s.moveTo(-0.9, 0.8); s.lineTo(-0.2, 0.78); s.quadraticCurveTo(-0.12, 0.84, -0.22, 0.88); s.lineTo(-0.55, 0.88); s.quadraticCurveTo(-0.85, 0.96, -0.93, 0.9); s.closePath(); }, 0.32, 0.03), 'vc', D, 0, 0, 0, g); box(0.5, 0.02, 0.34, '#4a5057', 0.05, 0.405, 0, g, 'thin');
    bar([0.4, 1.0, 0], [0.34, 1.14, 0], 0.04, D, g); bar([0.3, 1.14, -0.32], [0.3, 1.14, 0.32], 0.022, D, g, 'thin'); for (const s of [-1, 1]) { bar([0.3, 1.14, s * 0.2], [0.28, 1.14, s * 0.34], 0.032, '#1d2023', g, 'thin'); bar([0.32, 1.15, s * 0.24], [0.3, 1.34, s * 0.34], 0.011, D, g, 'thin', 5); const m = cyl(0.07, 0.07, 0.02, '#aebbc2', 0.3, 1.38, s * 0.36, g, 12, 'thin'); m.rotation.z = P2; }
    add(extrude((s) => { s.moveTo(0.3, 1.02); s.lineTo(0.44, 1.02); s.quadraticCurveTo(0.5, 1.12, 0.4, 1.2); s.lineTo(0.28, 1.2); s.closePath(); }, 0.26, 0.03), 'vc', c, 0, 0, 0, g); const h = cyl(0.075, 0.075, 0.03, '#fff4d2', 0.49, 1.1, 0, g, 14, 'bulb'); h.rotation.z = P2 - 0.15; box(0.03, 0.09, 0.2, '#d8352c', -0.99, 0.7, 0, g, 'thin'); sign('plate', 0.26, 0.11, -0.985, 0.5, 0, g, -P2); box(0.02, 0.14, 0.28, '#e9ecee', -0.97, 0.5, 0, g, 'thin');
    const ex = bar([-0.85, 0.34, 0.16], [-0.25, 0.26, 0.14], 0.045, '#8c959a', g); void ex; if (!delivery) bar([-0.2, 0.3, -0.12], [-0.12, 0.0, -0.26], 0.015, '#8c959a', g, 'thin', 5);
    if (delivery) { box(0.5, 0.04, 0.4, '#60686e', -0.85, 0.94, 0, g, 'thin'); box(0.62, 0.62, 0.62, '#ef5d8f', -0.86, 1.28, 0, g); box(0.66, 0.07, 0.66, '#c73e6d', -0.86, 1.61, 0, g); for (const s of [-1, 1]) sign('box', 0.54, 0.54, -0.86, 1.28, s * 0.315, g, s > 0 ? 0 : Math.PI); sign('box', 0.54, 0.54, -1.175, 1.28, 0, g, -P2); }
    return g; };
  scooter(still, -8.35, -3.95, -P2 + 0.1, '#58a9cf'); scooter(still, 8.0, -4.2, -P2 - 0.05, '#e9c04a');   // 路邊停的兩台
  // 等紅燈的外送員
  const RS = scooter(still, -3.55, 1.02, 0, '#7fc2dd', true), riderHead = new THREE.Group();
  { const g = RS, J = '#f06a9b', SK = '#ffd9b3', PT = '#3c4858'; const t = ball(0.3, J, -0.34, 1.16, 0, g); t.scale.set(0.82, 1.12, 0.94); t.rotation.z = -0.12; box(0.03, 0.44, 0.05, '#f8fafc', -0.085, 1.16, 0, g, 'thin').rotation.z = -0.1;
    for (const s of [-1, 1]) { bar([-0.3, 1.32, s * 0.24], [-0.02, 1.16, s * 0.36], 0.09, J, g); bar([-0.02, 1.16, s * 0.36], [0.24, 1.16, s * 0.29], 0.075, J, g); ball(0.08, SK, 0.27, 1.16, s * 0.28, g, 'vc', 10); bar([-0.34, 0.94, s * 0.14], [0.06, 0.86, s * 0.17], 0.115, PT, g); bar([0.06, 0.86, s * 0.17], [0.1, 0.5, s * 0.16], 0.09, PT, g); box(0.26, 0.1, 0.13, '#2b3138', 0.14, 0.46, s * 0.16, g); }
    riderHead.position.set(-3.55 - 0.3, 0.04 + 1.5, 1.02); const q = riderHead; ball(0.3, SK, 0, 0.18, 0, q, 'vc', 20); for (const s of [-1, 1]) { const e = ball(0.05, '#1f1a1a', 0.275, 0.17, s * 0.11, q, 'thin', 10); e.scale.set(0.5, 1.25, 0.8); const b = ball(0.055, '#f4a9b5', 0.25, 0.08, s * 0.18, q, 'thin', 8); b.scale.set(0.4, 0.6, 0.9); } const m = ball(0.04, '#1f1a1a', 0.292, 0.07, 0, q, 'thin', 8); m.scale.set(0.4, 0.5, 1);
    const hm = add(new THREE.SphereGeometry(0.355, 22, 12, 0, 6.2832, 0, 1.75), 'vc', '#ef5d8f', -0.02, 0.24, 0, q); hm.scale.y = 0.95; const rm = add(new THREE.TorusGeometry(0.348, 0.03, 8, 24), 'vc', '#c73e6d', -0.02, 0.19, 0, q); rm.rotation.x = P2; box(0.5, 0.05, 0.1, '#fff', -0.02, 0.575, 0, q, 'thin'); add(new THREE.SphereGeometry(0.39, 16, 8, -0.9, 1.8, 0.75, 0.5), 'thin', '#3a4654', -0.02, 0.24, 0, q).rotation.y = Math.PI; bake(q, true); q.userData.noMerge = true; world.add(q); }

  /* ---------- 人偶：遊戲的饅頭人（尺寸、五官照 createMantou，面朝 +z） ---------- */
  const PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]].map(([r, y]) => new THREE.Vector2(r, y));
  const gBody = new THREE.LatheGeometry(PROFILE, 24), gLeg = new THREE.CapsuleGeometry(0.11, 0.12, 3, 8), gArm = new THREE.CapsuleGeometry(0.09, 0.16, 3, 8), gMouth = new THREE.TorusGeometry(0.12, 0.026, 5, 12, Math.PI), gSash = new THREE.TorusGeometry(0.34, 0.035, 5, 20);
  function doll(c, band, s, o = {}) {
    const g = new THREE.Group(), B = new THREE.Group(), INK = '#1f1a1a', dot = (r, col, x, y, z, sx, sy, sz, p = B) => { const m = ball(0.1, col, x, y, z, p, 'thin', 10); m.scale.set(sx * 10, sy * 10, sz * 10); return m; };
    add(gBody, 'vc', c, 0, 0, 0, B); for (const q of [-1, 1]) { dot(0, INK, q * 0.15, 0.99, 0.48, 0.052, 0.078, 0.03).rotation.y = q * 0.3; dot(0, '#f4a9b5', q * 0.3, 0.88, 0.41, 0.06, 0.04, 0.02).rotation.y = q * 0.6; if (o.angry) box(0.16, 0.045, 0.04, INK, q * 0.16, 1.1, 0.47, B, 'thin').rotation.set(0, q * 0.3, q * -0.5); }
    const m = add(gMouth, 'thin', INK, 0, 0.88, 0.5, B); m.rotation.set(-0.15, 0, o.angry ? 0 : Math.PI); m.scale.set(1.15, 0.85, 1); add(gSash, 'thin', band, 0, 0.44, 0.02, B).rotation.set(P2, 0.55, 0);
    if (o.pack) { box(0.5, 0.52, 0.28, '#0d9488', 0, 0.6, -0.42, B); box(0.38, 0.32, 0.14, '#14b8a6', 0, 0.48, -0.6, B); box(0.22, 0.11, 0.05, '#facc15', 0, 0.5, -0.69, B, 'thin'); for (const q of [-1, 1]) box(0.08, 0.4, 0.05, '#0f766e', q * 0.24, 0.6, 0.27, B, 'thin').rotation.set(-0.12, 0, q * 0.08); }
    if (o.bun) { dot(0, '#e7e5e4', 0, 1.3, -0.06, 0.38, 0.2, 0.38); dot(0, '#d6d3d1', 0, 1.49, -0.16, 0.16, 0.15, 0.16); }
    if (o.apron) { box(0.52, 0.5, 0.05, '#f8fafc', 0, 0.44, 0.34, B, 'thin'); box(0.28, 0.18, 0.03, '#f472b6', 0, 0.36, 0.375, B, 'thin'); }
    if (o.flower) { for (let i = 0; i < 5; i++) dot(0, '#f6a5b8', 0.33 + Math.cos(i * 1.257) * 0.08, 1.24 + Math.sin(i * 1.257) * 0.08, 0.16, 0.06, 0.06, 0.05); dot(0, '#f4d35e', 0.33, 1.24, 0.19, 0.045, 0.045, 0.045); }
    if (o.cap) { add(new THREE.SphereGeometry(0.47, 18, 10, 0, 6.2832, 0, 1.6), 'vc', o.cap, 0, 1.08, -0.02, B).scale.set(1, 0.84, 1); const b = cyl(0.3, 0.3, 0.04, o.cap, 0, 1.13, 0.38, B, 16); b.rotation.x = 0.12; }
    if (o.clock) { const k = cyl(0.17, 0.17, 0.08, '#f8fafc', 0, 0.5, 0.4, B, 16); k.rotation.x = P2; const r = add(new THREE.TorusGeometry(0.17, 0.03, 6, 18), 'thin', '#dc2626', 0, 0.5, 0.43, B); void r; box(0.02, 0.1, 0.02, INK, 0, 0.54, 0.45, B, 'thin'); box(0.08, 0.02, 0.02, INK, 0.03, 0.5, 0.45, B, 'thin'); for (const q of [-1, 1]) ball(0.055, '#f2b134', q * 0.12, 0.69, 0.4, B, 'thin', 8); }
    if (o.bag) { box(0.36, 0.4, 0.2, '#d99a3c', 0.42, 0.42, 0.06, B); }
    bake(B, true); g.add(B); const limb = (G, x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); G(h); bake(h, true); g.add(h); return h; };
    const legs = [-1, 1].map((q) => limb((h) => { const l = add(gLeg, 'vc', c, 0, -0.13, 0, h); l.rotation.z = q * 0.2; if (o.slip) { box(0.17, 0.04, 0.32, '#f8fafc', q * 0.035, -0.275, 0.05, h, 'vc').rotation.z = q * 0.2; box(0.16, 0.05, 0.1, '#1d4ed8', q * 0.035, -0.24, 0.13, h, 'vc').rotation.z = q * 0.2; } }, q * 0.15, 0.28, 0.02));
    const arms = [-1, 1].map((q) => { const h = limb((h) => { add(gArm, 'vc', c, 0, -0.14, 0, h); if (o.cane && q > 0) { h.updateMatrix(); } if (o.hold && q > 0) { cyl(0.085, 0.065, 0.2, '#e0b070', 0, -0.3, 0.06, h, 10, 'vc'); cyl(0.09, 0.09, 0.02, '#fff', 0, -0.19, 0.06, h, 10, 'thin'); } if (o.turner && q > 0) { bar([0, -0.24, 0.02], [0, -0.3, 0.34], 0.018, '#6b4a32', h, 'thin', 5); box(0.14, 0.01, 0.16, '#b9c1c5', 0, -0.305, 0.4, h, 'thin'); } }, q * 0.3, 0.52, 0); h.rotation.z = q * 0.9; return h; });
    if (o.cane) { const k = new THREE.Group(); bar([0, 0, 0], [0, 0.47, 0], 0.028, '#92400e', k, 'vc', 7); const t = add(new THREE.TorusGeometry(0.065, 0.026, 6, 12, Math.PI), 'vc', '#92400e', 0, 0.47, -0.065, k); t.rotation.y = P2; bake(k); k.position.set(0.53, 0.01, 0.27); g.add(k); g.userData.cane = k; }
    g.scale.setScalar(s); g.userData.noMerge = true; Object.assign(g.userData, { legs, arms }); world.add(g); return g;
  }
  const DS = 1.16, hero = doll('#fff6e8', '#f97316', DS, { pack: 1, slip: 1 }), granny = doll('#f3e8ff', '#9333ea', DS * 0.88, { bun: 1, cane: 1 });
  await rest();
  const aunt = doll('#ffe4c7', '#f97316', DS * 0.96, { apron: 1, flower: 1, turner: 1 }); aunt.position.set(-5.05, 0.53, ZF - 0.66);
  const clerk = doll('#fce7f3', '#ec4899', DS * 0.96, { apron: 1, flower: 1, hold: 1 }); clerk.position.set(5.25, 0.42, 5.5); clerk.rotation.y = -0.16;
  const neighbor = doll('#dbeafe', '#2563eb', DS * 0.96, { bag: 1 }); neighbor.position.set(-2.15, 0, 6.5);
  const alarm = doll('#fde68a', '#dc2626', DS, { angry: 1, cap: '#dc2626', clock: 1 }); alarm.position.set(-5.5, 0.17, 2.98); alarm.rotation.y = 2.5;
  // 鄰居掉滿地的資料
  for (const [x, z, r] of [[-0.85, 6.9, 0.3], [-0.6, 5.7, 1.1], [0.15, 6.4, 2.0], [-0.2, 7.9, 0.7], [0.7, 5.35, 1.7], [-1.4, 4.0, 0.4]]) { const g = grp(x, z < 4.2 ? 0.182 : 0.07, z, r, still); box(0.42, 0.012, 0.56, '#fbfaf4', 0, 0, 0, g, 'vc'); for (let k = 0; k < 4; k++) box(0.3 - (k === 3 ? 0.12 : 0), 0.004, 0.03, '#8fa3b8', k === 3 ? -0.06 : 0, 0.009, -0.17 + k * 0.1, g, 'thin'); }
  // 巷口貓咪：側躺曬太陽，旁邊一碗水
  const cat = new THREE.Group(), catHead = new THREE.Group(), catTail = new THREE.Group();
  { const F = '#f6b26b', CR = '#fff3e0', g = cat; const b = ball(0.3, F, 0, 0.24, 0, g); b.scale.set(1.25, 0.85, 0.95); const e = ball(0.22, CR, 0.14, 0.2, 0, g); e.scale.set(1, 0.9, 1.02); for (const s of [-1, 1]) { const p = ball(0.09, CR, 0.34, 0.07, s * 0.13, g, 'vc', 8); p.scale.set(1.4, 0.7, 0.9); } for (const x of [-0.18, -0.04]) { const t = add(new THREE.TorusGeometry(0.255, 0.018, 5, 14, 2.4), 'thin', '#d98d42', x, 0.24, 0, g); t.rotation.set(0, P2, 0); t.rotation.order = 'YXZ'; t.rotation.z = 0.37; } bake(g, true);
    const H = catHead; ball(0.23, F, 0, 0, 0, H); for (const s of [-1, 1]) { const q = cyl(0, 0.09, 0.17, F, -0.03, 0.21, s * 0.13, H, 8); q.rotation.x = s * 0.2; const i = cyl(0, 0.05, 0.1, '#f9a8d4', 0.0, 0.2, s * 0.13, H, 8, 'thin'); i.rotation.x = s * 0.2; const y = add(new THREE.TorusGeometry(0.035, 0.01, 5, 10, Math.PI), 'thin', '#3f2a1a', 0.205, 0.03, s * 0.095, H); y.rotation.set(0, P2, Math.PI); for (const k of [-1, 1]) bar([0.19, -0.05 + k * 0.012, s * 0.07], [0.2, -0.05 + k * 0.03, s * 0.25], 0.004, '#8a6a4a', H, 'thin', 4); } const mz = ball(0.09, CR, 0.15, -0.06, 0, H, 'vc', 10); mz.scale.set(0.9, 0.7, 1.2); ball(0.022, '#f472b6', 0.235, -0.03, 0, H, 'thin', 8); bake(H, true); H.position.set(0.2, 0.52, 0);
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new V3(0, 0, 0), new V3(-0.38, 0.03, 0.14), new V3(-0.2, 0.24, 0.36)), 10, 0.05, 7), 'vc', F, 0, 0, 0, catTail); ball(0.06, CR, -0.2, 0.25, 0.37, catTail, 'vc', 8); bake(catTail); catTail.position.set(-0.28, 0.14, 0.05); cat.add(catHead, catTail); cat.position.set(2.35, 0.0, 6.55); cat.rotation.y = -0.9; cat.scale.setScalar(1.15); cat.userData.noMerge = true; world.add(cat);
    const w = grp(3.05, 0, 7.0, 0, still); cyl(0.2, 0.15, 0.13, '#38a3d8', 0, 0.065, 0, w, 16); cyl(0.17, 0.17, 0.02, '#cdeaf5', 0, 0.125, 0, w, 16, 'thin'); }

  bake(still); still.userData.noMerge = true;
  { const g = [...Object.values(geo)]; for (const q of g) q.dispose(); }

  // 小綠人：四格走路動畫，車道紅燈時一直走
  const manTex = canvas(256, 64, (c) => { c.fillStyle = '#06140c'; c.fillRect(0, 0, 256, 64); c.strokeStyle = c.fillStyle = '#4dff9a'; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = i * 64 + 32, a = [0.9, 0.35, -0.9, -0.35][i]; c.beginPath(); c.arc(x + 2, 11, 6.5, 0, 7); c.fill(); c.lineWidth = 9; c.beginPath(); c.moveTo(x + 1, 22); c.lineTo(x - 1, 37); c.stroke(); c.lineWidth = 5.5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x - 1, 38); c.lineTo(x - 1 + s * a * 9, 48); c.lineTo(x - 1 + s * a * 13 - 2, 58); c.stroke(); c.lineWidth = 4.5; c.beginPath(); c.moveTo(x + 1, 23); c.lineTo(x + 1 - s * a * 10, 31); c.lineTo(x + 3 - s * a * 12, 36); c.stroke(); } } }); manTex.repeat.set(0.25, 1); manTex.wrapS = THREE.RepeatWrapping;
  const manMat = new THREE.MeshBasicMaterial({ map: manTex }), manG = new THREE.PlaneGeometry(0.34, 0.34); for (const [x, z, s] of [[2.55, 2.78, 1], [-2.55, -3.45, -1]]) { const m = new THREE.Mesh(manG, manMat); m.position.set(x + s * 0.02, 0.16 + 2.35 - 0.19, z - s * 0.276); m.rotation.y = s > 0 ? Math.PI : 0; m.userData.noMerge = true; world.add(m); }
  // 蒸籠的熱氣、路燈的光暈
  const glow = canvas(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.4, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });
  const spr = (col) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: 0, depthWrite: false })); s.userData.noMerge = true; world.add(s); return s; };
  const steam = [0, 1, 2].map(() => spr('#ffffff')), halo = lamps.map((v) => { const s = spr('#ffe0a0'); s.scale.setScalar(2.8); s.position.copy(v); return s; });

  /* ---------- 動作：一輪 26 秒。阿日扶著阿嬤慢慢走過去、停一下、再走回來 ---------- */
  const CY = 26, GO = 10, { z0, z1 } = WALK;
  const ground = (z) => 0.045 + Math.max(0, Math.min(1, z > 0 ? (z - 2.3) / 1.9 : (-2.9 - z) / 2)) * 0.125;
  const swing = (d, ph, a) => { d.userData.legs[0].rotation.x = Math.sin(ph) * a; d.userData.legs[1].rotation.x = -Math.sin(ph) * a; };
  let turn = Math.PI;
  site.add(world);
  return { hero, granny, K, tick(t, night) {
    const u = t % CY, back = u >= CY / 2, k = Math.min(1, (u % (CY / 2)) / GO), e = k * k * (3 - 2 * k) * 0.25 + k * 0.75, z = back ? z1 + (z0 - z1) * e : z0 + (z1 - z0) * e, moving = k < 1, want = back ? 0 : Math.PI;
    const rest2 = (u % (CY / 2)) - GO; turn = moving ? want : want + Math.min(1, Math.max(0, rest2 / 2.4)) * Math.PI * (back ? 1 : -1);   // 到了以後兩個人一起轉身
    const dx = Math.cos(turn), dz = -Math.sin(turn), ph = t * 5.2, g = ground(z), hop = moving ? Math.abs(Math.sin(ph)) * 0.025 : 0;
    granny.position.set(0.1 - dx * 0.02 + dx * 0.44, g + hop * 0.6, z + dz * 0.44); hero.position.set(0.1 - dx * 0.52, g + hop, z - dz * 0.52 - Math.cos(turn) * 0.04); granny.rotation.set(0, turn, 0); hero.rotation.set(0, turn, 0); hero.rotation.y += 0.1; granny.rotation.x = 0;
    swing(hero, ph, moving ? 0.42 : 0); swing(granny, ph * 0.98, moving ? 0.3 : 0); hero.userData.arms[1].rotation.set(-0.95, 0, 0.75); hero.userData.arms[0].rotation.set(moving ? Math.sin(ph) * 0.4 : 0, 0, -0.9); granny.userData.arms[0].rotation.set(-0.5, 0, -0.95); granny.userData.arms[1].rotation.set(-1.1, 0, 0.75); granny.userData.cane.rotation.x = moving ? Math.sin(ph) * 0.16 : 0;
    aunt.userData.arms[1].rotation.set(-0.95 + Math.sin(t * 3.2) * 0.22, 0, 0.35); aunt.userData.arms[0].rotation.set(-0.5, 0, -0.6); aunt.rotation.y = Math.sin(t * 0.6) * 0.14;
    clerk.userData.arms[1].rotation.set(-1.5 + Math.sin(t * 11) * 0.22 * (Math.sin(t * 0.9) > -0.2 ? 1 : 0), 0, 0.3); clerk.userData.arms[0].rotation.set(-1.4, 0, -0.35); clerk.position.y = 0.42 + Math.abs(Math.sin(t * 2.2)) * 0.02;
    { const b = Math.max(0, Math.sin(t * 0.9)); neighbor.rotation.x = b * 0.42; neighbor.userData.arms[0].rotation.set(-b * 1.1, 0, -0.9 + b * 0.5); neighbor.rotation.y = 1.25 + Math.sin(t * 0.45) * 0.5; }
    { const b = Math.abs(Math.sin(t * 4.4)); alarm.position.y = 0.17 + b * 0.09; alarm.rotation.z = Math.sin(t * 22) * 0.03 * (Math.sin(t * 1.1) > 0.3 ? 1 : 0); for (const q of [0, 1]) alarm.userData.arms[q].rotation.z = (q ? 1 : -1) * (1.5 + b * 0.5); }
    riderHead.rotation.y = -0.25 + Math.sin(t * 0.7) * 0.35; catHead.rotation.set(Math.sin(t * 0.8) * 0.07, 0, -0.06 + Math.sin(t * 1.1) * 0.05); catTail.rotation.y = Math.sin(t * 1.5) * 0.3;
    manTex.offset.x = Math.floor(t * 5) % 4 * 0.25;
    steam.forEach((s, i) => { const f = (t * 0.34 + i / 3) % 1; s.position.set(-5.93 + Math.sin(t + i * 2) * 0.05, 1.62 + f * 0.75, ZF + 0.06 + f * 0.3); s.scale.setScalar(0.25 + f * 0.5); s.material.opacity = 0.5 * Math.min(1, f * 5) * (1 - f); });
    K.glass.m.emissiveIntensity = night * 0.72; K.pane.m.opacity = 0.68 * (1 - night * 0.85); K.room.m.emissiveIntensity = 0.28 + night * 0.55; K.bulb.m.emissiveIntensity = 0.25 + night * 1.0; K.sign.m.emissiveIntensity = 0.12 + night * 0.62; K.bus.m.emissiveIntensity = night * 0.6; for (const h of halo) h.material.opacity = night * 0.6;
  } };
}
