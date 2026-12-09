// 全真群島・泰國那伽（พญานาค，Phaya Naga）：心魔島「守時篇」（?pack=shoushi）的大招用來取代中國金龍
// 造型參考泰國佛寺階梯兩側的那伽：蛇身沒有腳、五顆頭像扇子一樣從頸部張開、頭頂高聳往後捲的火焰冠（泰式火焰紋）、
// 鼻尖往上捲、張嘴露出獠牙；金身配翡翠綠腹甲，額頭與冠上鑲著綠、紅寶石（仿佛寺的彩色玻璃鑲嵌）。
// 環境反光、鱗片身體、背鰭的做法沿用 dragon.js（那邊的金龍不受影響）。
// 用法同 makeDragon：const D = makeNaga(THREE, { r: 36, N: 110 }); scene.add(D.group); 每一格 D.update(spine)；D.setOpacity(0～1)
export function makeNaga(THREE, { r = 1, N = 64, RAD = 18, glow = 1 } = {}) {
  const group = new THREE.Group();
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const mats = [];

  // —— 金屬金需要「反光的環境」才會亮：用六張漸層小圖做一個暖色的環境（上亮下暗，加幾塊亮光） ——
  const env = (() => {
    const face = (top, bot, spots) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      for (const [x, y, rr, col] of spots) { const s = g.createRadialGradient(x, y, 0, x, y, rr); s.addColorStop(0, col); s.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); } return c; };
    const side = (sp) => face('#fff1cf', '#3a2412', sp);
    const t = new THREE.CubeTexture([side([[20, 14, 18, '#ffffff']]), side([[44, 18, 14, '#fff8e0']]), face('#fffaf0', '#ffe8b0', [[32, 32, 30, '#ffffff']]), face('#2a1a10', '#140c08', []), side([[32, 10, 22, '#ffffff']]), side([[10, 22, 12, '#fff0c0']])]);
    t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  })();
  const metal = (color, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.34, envMap: env, envMapIntensity: 1.25, emissive: '#3a2206', ...o }); m.emissiveIntensity = (o.emissiveIntensity ?? 0.35) * glow; mats.push(m); return m; };

  // —— 鱗片貼圖：寬＝身體一圈（背上魚鱗、腹部橫紋腹甲），高＝沿著身體重複的一排鱗 ——
  const scaleTex = (() => {
    const W = 512, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#c9952a'; g.fillRect(0, 0, W, H);
    const bellyA = W * 0.6, bellyB = W * 0.9;   // 腹部（身體的下面那一段）
    for (let row = -1; row < 3; row++) for (let k = -1; k < 18; k++) {   // 魚鱗：半圓一片疊一片，邊緣暗、中間亮
      const cw = W / 16, x = k * cw + (row % 2 ? cw / 2 : 0), y = row * 32;
      if (x > bellyA - cw * 0.4 && x < bellyB + cw * 0.4) continue;
      const gr = g.createRadialGradient(x, y + 4, 2, x, y + 4, cw * 0.62); gr.addColorStop(0, '#fff3b8'); gr.addColorStop(0.7, '#f0c24a'); gr.addColorStop(1, '#7a4a10');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, cw * 0.6, 0, Math.PI); g.closePath(); g.fill();
      g.strokeStyle = '#5a3008'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, cw * 0.6, 0.15, Math.PI - 0.15); g.stroke();
    }
    const pg = g.createLinearGradient(0, 0, 0, 32);   // 腹甲：一節一節橫紋
    pg.addColorStop(0, '#9af0c0'); pg.addColorStop(0.75, '#2fae6e'); pg.addColorStop(1, '#0f4a2a');
    for (const y of [0, 32]) { g.fillStyle = pg; g.save(); g.translate(0, y); g.fillRect(bellyA, 0, bellyB - bellyA, 32); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const bumpTex = scaleTex.clone(); bumpTex.colorSpace = THREE.NoColorSpace; bumpTex.needsUpdate = true;

  const gold = metal('#f5c445'), goldL = metal('#ffdf78', { roughness: 0.28 }), goldD = metal('#d9a030', { roughness: 0.4 });
  const jewel = (color) => { const m = new THREE.MeshStandardMaterial({ color, metalness: 0.2, roughness: 0.15, envMap: env, envMapIntensity: 1.6, emissive: color }); m.emissiveIntensity = 0.55 * glow; mats.push(m); return m; };
  const emerald = jewel('#22d27a'), ruby = jewel('#ff3a4a');
  const prof = (s) => (s < 0.12 ? 0.85 + (s / 0.12) * 0.15 : 1 - Math.pow((s - 0.12) / 0.88, 1.15) * 0.9);   // 蛇身：頸部略細 → 前段最粗 → 一路收到尾巴

  const ROWS = 34, nv = (N + 1) * (RAD + 1), pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= RAD; j++) {
    const k = i * (RAD + 1) + j; uv[k * 2] = j / RAD; uv[k * 2 + 1] = (i / N) * ROWS;
    if (i < N && j < RAD) { const a = k, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const bodyGeo = new THREE.BufferGeometry(); bodyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); bodyGeo.setIndex(idx);
  const body = new THREE.Mesh(bodyGeo, metal('#ffffff', { map: scaleTex, bumpMap: bumpTex, bumpScale: 3 })); body.frustumCulled = false; group.add(body);

  const spikeGeo = (len, w, bend, seg = 6) => { const g = new THREE.ConeGeometry(w, len, seg, 6); g.translate(0, len / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len; p.setZ(i, p.getZ(i) - bend * len * y * y); } g.computeVertexNormals(); return g; };
  const G_CLAW = spikeGeo(1, 0.16, 0.9);
  const G_FLAME = (() => { const g = spikeGeo(1, 0.5, 0.95, 6); g.scale(1, 1, 0.22); g.computeVertexNormals(); return g; })();   // 扁、往後大彎的火焰片
  const G_KRANOK = (() => { const g = spikeGeo(1, 0.42, 1.35, 6); g.scale(1, 1, 0.18); g.computeVertexNormals(); return g; })();   // 泰式火焰紋：更細長、尖端捲得更厲害
  const mk = (geo, m, parent) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };

  // —— 背上一整排火焰鰭（中間一片高、兩側小片），尾巴一扇尾鰭 ——
  const NSP = 44, dorsal = Array.from({ length: NSP * 3 }, (_, k) => mk(k % 3 === 1 ? G_KRANOK : G_FLAME, k % 3 === 1 ? goldL : k % 2 ? gold : goldD, group));
  const tailFan = Array.from({ length: 13 }, (_, k) => mk(G_KRANOK, k % 2 ? gold : goldL, group));
  const sideGems = Array.from({ length: 16 }, (_, k) => mk(new THREE.SphereGeometry(1, 10, 8), k % 2 ? emerald : ruby, group));   // 身體兩側一路鑲寶石

  // —— 頭（本地座標：+z 往前、+y 往上、+x 往右）：五顆頭從頸部扇形張開 ——
  const head = new THREE.Group(); group.add(head);
  const add = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const sph = (rr, w = 18, h = 12) => new THREE.SphereGeometry(rr, w, h), lp = (rr) => new THREE.SphereGeometry(rr, 9, 7);
  const tube = (pts, rad, m, parent) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), 32, rad, 8), m, parent);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true }), pupilMat = new THREE.MeshBasicMaterial({ color: '#2a0a00', transparent: true }), mouthMat = new THREE.MeshStandardMaterial({ color: '#6a1010', roughness: 0.8 });
  mats.push(eyeMat, pupilMat, mouthMat);
  function nagaHead(parent) {
    const h = new THREE.Group(); parent.add(h);
    add(lp(1), gold, 0, 0.1, 0, h).scale.set(0.78, 0.62, 1.05);   // 頭骨
    add(lp(1), gold, 0, 0.05, 1.05, h).scale.set(0.5, 0.36, 0.95);   // 上吻
    // 鼻尖往上捲（泰國那伽最明顯的特徵）
    tube([[0, 0.12, 1.7], [0, 0.28, 2.02], [0, 0.55, 2.1], [0, 0.72, 1.95], [0, 0.66, 1.8]], 0.1, goldL, h);
    add(sph(0.11), goldL, 0, 0.64, 1.8, h);
    const jaw = add(lp(1), goldD, 0, -0.45, 0.95, h); jaw.scale.set(0.42, 0.17, 0.95); jaw.rotation.x = 0.38;   // 張開的下顎
    add(sph(1), mouthMat, 0, -0.22, 1.05, h).scale.set(0.36, 0.09, 0.75);
    for (const sx of [-1, 1]) {
      const f = add(G_CLAW, goldL, sx * 0.24, -0.05, 1.55, h); f.scale.set(0.75, 0.55, 0.75); f.rotation.set(Math.PI, 0, 0);   // 一對大獠牙
      for (let k = 0; k < 3; k++) { const t = add(G_CLAW, goldL, sx * (0.3 - k * 0.03), -0.5, 1.1 + k * 0.25, h); t.scale.set(0.35, 0.2, 0.35); }
      add(sph(0.24), goldD, sx * 0.48, 0.38, 0.55, h).scale.set(0.8, 0.75, 1);   // 眼眶
      add(sph(0.2), eyeMat, sx * 0.55, 0.4, 0.62, h).scale.set(0.75, 0.9, 1);   // 發光的眼睛
      add(sph(0.08), pupilMat, sx * 0.63, 0.4, 0.7, h).scale.set(0.5, 1.2, 1);   // 豎瞳
      const brow = add(lp(1), goldL, sx * 0.42, 0.6, 0.55, h); brow.scale.set(0.26, 0.12, 0.6); brow.rotation.set(-0.25, sx * 0.2, sx * -0.35);
      // 兩頰往後掃的火焰紋
      for (let k = 0; k < 6; k++) { const a = k / 5, t = add(G_KRANOK, k % 2 ? gold : goldD, sx * (0.55 + a * 0.1), 0.3 - a * 0.7, 0.2 - a * 0.25, h); t.scale.set(0.8, 1.2 - a * 0.3, 0.8); t.rotation.set(-1.7 + a * 0.3, 0, sx * (-0.7 - a * 0.7)); }
    }
    // 頭頂高聳的火焰冠：從額頭一路往上、往後捲，中間高、兩邊低
    for (let k = 0; k < 9; k++) {
      const a = k / 8, t = add(G_KRANOK, k % 2 ? goldL : gold, 0, 0.6 + Math.sin(a * Math.PI) * 0.3, 0.55 - a * 1.3, h);
      t.scale.set(1.3, 1.6 + Math.sin(a * Math.PI) * 1.9, 1.3); t.rotation.set(-0.1 - a * 0.75, 0, 0);
    }
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 5, t = add(G_KRANOK, k % 2 ? gold : goldD, sx * 0.3, 0.5 + Math.sin(a * Math.PI) * 0.2, 0.6 - a * 1.4, h); t.scale.set(0.9, 0.9 + Math.sin(a * Math.PI) * 0.8, 0.9); t.rotation.set(-0.4 - a * 0.8, 0, sx * -0.45); }
    add(sph(0.16), emerald, 0, 0.55, 0.85, h);   // 額頭的翡翠
    for (const sx of [-1, 1]) add(sph(0.09), ruby, sx * 0.3, 0.52, 0.45, h);
    return h;
  }
  // 五顆頭：中間最大朝前，兩側依序往外張、往後退、往上抬，像眼鏡蛇張開的頸部
  // [第幾顆, x, y, z, 大小]：中間最高最大，兩側沿著弧線往外、往下展開
  const HEADS = [[0, 0, 1.2, 0, 1], [1, 1.0, 0.8, -0.3, 0.84], [-1, 1.0, 0.8, -0.3, 0.84], [2, 1.65, 0.05, -0.7, 0.7], [-2, 1.65, 0.05, -0.7, 0.7]];
  for (const [k, x, y, z, s] of HEADS) {
    const sx = Math.sign(k), a = Math.abs(k), hg = nagaHead(head); hg.position.set(sx * x, y, z); hg.scale.setScalar(s);
    hg.rotation.set(0, sx * a * 0.28, -sx * a * 0.3); hg.userData.y0 = y;   // 往外偏、往外側傾，整體像張開的扇子
    tube([[0, -0.35, -1.7], [sx * x * 0.35, y * 0.35 - 0.1, z - 1.2], [sx * x * 0.85, y * 0.85, z - 0.55], [sx * x, y, z - 0.25]], 0.42 * s, gold, head);   // 每顆頭都有自己的頸
  }
  add(lp(1), gold, 0, -0.25, -1.6, head).scale.set(1.3, 0.85, 1.0);   // 五頸匯合的頸部（像蛇的頸褶）

  // —— 每一格：依蛇脊排身體、背鰭、寶石、頭 ——
  const T = V(), Nn = V(), B = V(), UP = V(0, 1, 0), tmp = V(), m4 = new THREE.Matrix4(), A = V(), Bq = V(), P0 = V();
  const at = (spine, f, out) => { const n = spine.length - 1; f = Math.max(0, Math.min(n, f)); const i0 = Math.floor(f), i1 = Math.min(n, i0 + 1); return out.copy(spine[i0]).lerp(spine[i1], f - i0); };
  const frame = (spine, f) => {
    at(spine, f - 0.8, A); at(spine, f + 0.8, Bq);
    T.subVectors(A, Bq); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();
    Nn.crossVectors(UP, T); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0); Nn.normalize();
    B.crossVectors(T, Nn).normalize();
  };
  const DIR = V(), XX = V();
  const placeFlame = (o, spine, s, a, len, out = 0.8) => {
    const n = spine.length - 1, f = s * n; frame(spine, f); const rr = r * prof(s);
    DIR.copy(B).multiplyScalar(Math.cos(a)).addScaledVector(Nn, Math.sin(a)).normalize();
    at(spine, f, o.position).addScaledVector(DIR, rr * out);
    XX.crossVectors(DIR, T).normalize(); const Z = V().crossVectors(XX, DIR); m4.makeBasis(XX, DIR, Z); o.quaternion.setFromRotationMatrix(m4);
    o.scale.set(len * 0.75, len, len * 0.75);
  };
  function update(spine) {
    const n = spine.length - 1;
    for (let i = 0; i <= N; i++) {
      const f = (i / N) * n, p = at(spine, f, tmp);
      frame(spine, f); const rr = r * prof(i / N);
      for (let j = 0; j <= RAD; j++) { const th = (j / RAD) * Math.PI * 2, c = Math.cos(th) * rr, sn = Math.sin(th) * rr * 0.94, k = (i * (RAD + 1) + j) * 3;
        pos[k] = p.x + Nn.x * c + B.x * sn; pos[k + 1] = p.y + Nn.y * c + B.y * sn; pos[k + 2] = p.z + Nn.z * c + B.z * sn; }
    }
    bodyGeo.attributes.position.needsUpdate = true; bodyGeo.computeVertexNormals(); bodyGeo.computeBoundingSphere();
    dorsal.forEach((o, k) => {
      const p = Math.floor(k / 3), side = (k % 3) - 1, s = 0.05 + (p / NSP) * 0.88, wob = 0.8 + 0.2 * Math.abs(Math.sin(p * 1.9));
      placeFlame(o, spine, s, side * 0.75, r * (side ? 1.0 - s * 0.6 : 1.6 - s * 0.9) * wob);
    });
    tailFan.forEach((o, k) => { const a = (k - 6) * 0.22; placeFlame(o, spine, 0.975, a, r * (2.1 - Math.abs(k - 6) * 0.16)); });
    sideGems.forEach((o, k) => { const s = 0.08 + Math.floor(k / 2) * 0.09; placeFlame(o, spine, s, (k % 2 ? 1 : -1) * 1.45, 1, 0.92); o.scale.setScalar(r * prof(s) * 0.17); });
    frame(spine, 0); at(spine, 0, P0);   // 頭：放在蛇脊最前面，朝著前進的方向；五顆頭輕輕各自擺動
    head.position.copy(P0).addScaledVector(T, r * 0.55); m4.makeBasis(Nn, B, T); head.quaternion.setFromRotationMatrix(m4); head.scale.setScalar(r * 1.05);
    const tt = performance.now() / 1000; head.children.forEach((c, i) => { if (c.userData.y0 != null) c.position.y = c.userData.y0 + Math.sin(tt * 2.2 + i * 1.3) * 0.08; });
  }
  head.traverse((o) => { if (o.material && !mats.includes(o.material)) mats.push(o.material); });
  return { group, update, setOpacity(a) { for (const m of mats) { m.transparent = a < 0.999; m.opacity = a; m.depthWrite = a > 0.98; } group.visible = a > 0.01; } };
}
