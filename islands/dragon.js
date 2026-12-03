// 全真群島・中國金龍（心魔島上空盤旋的龍、心魔島遊戲「龍騰九霄」大招共用）
// 造型參考金雕像：全身金屬金（帶環境反光）、身上一片片魚鱗、腹部一節一節的腹甲、背上一根根彎曲的尖刺、
// 鹿角狀分叉龍角、眉骨尖刺、兩頰往後炸開的鬃刺、下巴鬍鬚尖刺、張開的嘴與獠牙、兩條長長的龍鬚、四肢帶彎曲利爪。
// 用法：const D = makeDragon(THREE, { r: 0.4 }); parent.add(D.group); 每一格：D.update(spine)（spine：從龍頭到尾巴的點陣列）；D.setOpacity(0～1)
export function makeDragon(THREE, { r = 1, N = 64, RAD = 18, glow = 1 } = {}) {   // glow：自發光倍數（場景比較暗時調高）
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
    g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, W, H);
    const bellyA = W * 0.6, bellyB = W * 0.9;   // 腹部（身體的下面那一段）
    for (let row = -1; row < 3; row++) for (let k = -1; k < 18; k++) {   // 魚鱗：半圓一片疊一片，邊緣暗、中間亮
      const cw = W / 16, x = k * cw + (row % 2 ? cw / 2 : 0), y = row * 32;
      if (x > bellyA - cw * 0.4 && x < bellyB + cw * 0.4) continue;
      const gr = g.createRadialGradient(x, y + 4, 2, x, y + 4, cw * 0.62); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#d8d8d8'); gr.addColorStop(1, '#5a5a5a');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, cw * 0.6, 0, Math.PI); g.closePath(); g.fill();
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, cw * 0.6, 0.15, Math.PI - 0.15); g.stroke();
    }
    const pg = g.createLinearGradient(0, 0, 0, 32);   // 腹甲：一節一節橫紋
    pg.addColorStop(0, '#f0f0f0'); pg.addColorStop(0.75, '#c8c8c8'); pg.addColorStop(1, '#505050');
    for (const y of [0, 32]) { g.fillStyle = pg; g.save(); g.translate(0, y); g.fillRect(bellyA, 0, bellyB - bellyA, 32); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const bumpTex = scaleTex.clone(); bumpTex.colorSpace = THREE.NoColorSpace; bumpTex.needsUpdate = true;

  const gold = metal('#f5c445'), goldL = metal('#ffdf78', { roughness: 0.28 }), goldD = metal('#d9a030', { roughness: 0.4 });
  const prof = (s) => (s < 0.1 ? 0.78 + (s / 0.1) * 0.22 : 1 - Math.pow((s - 0.1) / 0.9, 1.25) * 0.88);   // 頸部稍細 → 前段最粗 → 收到尾巴

  // —— 身體：(N+1) 圈、每圈 RAD 個點（帶貼圖座標），每一格依龍脊重新排點 ——
  const ROWS = 34, nv = (N + 1) * (RAD + 1), pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= RAD; j++) {
    const k = i * (RAD + 1) + j; uv[k * 2] = j / RAD; uv[k * 2 + 1] = (i / N) * ROWS;
    if (i < N && j < RAD) { const a = k, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const bodyGeo = new THREE.BufferGeometry(); bodyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); bodyGeo.setIndex(idx);
  const body = new THREE.Mesh(bodyGeo, metal('#ffffff', { map: scaleTex, bumpMap: bumpTex, bumpScale: 3, color: '#ffd24a' })); body.frustumCulled = false; group.add(body);

  // —— 共用的「彎曲尖刺」：圓錐往後彎（底在原點、尖端朝 +y，往 −z 彎） ——
  const spikeGeo = (len, w, bend, seg = 6) => { const g = new THREE.ConeGeometry(w, len, seg, 6); g.translate(0, len / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len; p.setZ(i, p.getZ(i) - bend * len * y * y); } g.computeVertexNormals(); return g; };
  const G_SPIKE = spikeGeo(1, 0.22, 0.55), G_BLADE = spikeGeo(1, 0.3, 0.35, 4), G_CLAW = spikeGeo(1, 0.16, 0.9);
  const G_FLAME = (() => { const g = spikeGeo(1, 0.5, 0.95, 6); g.scale(1, 1, 0.22); g.computeVertexNormals(); return g; })();   // 火焰狀的鬃鰭：扁、往後大彎
  const mk = (geo, m, parent) => { const o = new THREE.Mesh(geo, m); parent.add(o); return o; };

  // —— 背上一根根尖刺、尾巴一扇尾鰭 ——
  const NSP = 40, dorsal = Array.from({ length: NSP * 3 }, (_, k) => mk(G_FLAME, k % 3 === 1 ? goldD : k % 2 ? gold : goldL, group));   // 每個位置三片：左、中、右
  const tailFan = Array.from({ length: 15 }, (_, k) => mk(G_FLAME, k % 2 ? gold : goldL, group));
  const tailUnder = Array.from({ length: 10 }, (_, k) => mk(G_FLAME, goldD, group));   // 尾巴後段的下方也長火焰鰭

  // —— 頭（本地座標：+z 往前、+y 往上、+x 往右） ——
  const head = new THREE.Group(); group.add(head);
  const add = (geo, m, x, y, z, parent = head) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const sph = (rr, w = 20, h = 14) => new THREE.SphereGeometry(rr, w, h);
  const tube = (pts, rad, m, parent = head) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => V(x, y, z))), 40, rad, 6), m, parent);
  // 頭：有稜角的長頭（低面數球、壓扁、拉長），額頭寬、吻部長而方
  const lp = (rr) => new THREE.SphereGeometry(rr, 9, 7);   // 低面數＝有雕刻的稜面
  add(lp(1), gold, 0, 0.15, -0.1).scale.set(0.95, 0.72, 1.0);   // 頭骨
  add(lp(1), gold, 0, 0.32, 0.55).scale.set(0.78, 0.38, 0.95);   // 寬額頭
  add(lp(1), gold, 0, 0.05, 1.35).scale.set(0.6, 0.38, 1.25);   // 上吻（長）
  add(lp(0.5), goldL, 0, 0.12, 2.45).scale.set(1.25, 0.7, 0.85);   // 鼻頭（方）
  for (const sx of [-1, 1]) add(lp(0.38), gold, sx * 0.32, 0.28, 2.2).scale.set(0.7, 0.55, 1);   // 鼻翼隆起
  const jaw = add(lp(1), goldD, 0, -0.5, 1.2); jaw.scale.set(0.52, 0.2, 1.2); jaw.rotation.x = 0.32;   // 張開的下顎
  add(sph(1), new THREE.MeshStandardMaterial({ color: '#5a1408', roughness: 0.8 }), 0, -0.25, 1.4).scale.set(0.45, 0.1, 0.95);   // 嘴裡
  add(sph(0.2), new THREE.MeshStandardMaterial({ color: '#a83a2a', roughness: 0.6 }), 0, -0.3, 1.9).scale.set(0.8, 0.3, 1.4);   // 舌頭
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) { const t = add(G_CLAW, goldL, sx * (0.4 - k * 0.04), -0.1, 1.35 + k * 0.3); t.scale.set(0.5, 0.3, 0.5); t.rotation.set(Math.PI, 0, 0); }   // 上排獠牙
    for (let k = 0; k < 3; k++) { const t = add(G_CLAW, goldL, sx * (0.34 - k * 0.04), -0.55, 1.45 + k * 0.32); t.scale.set(0.45, 0.24, 0.45); }   // 下排牙
    add(sph(0.13), goldD, sx * 0.3, 0.22, 2.75);   // 鼻孔
    // 眉骨：一道往後上翹的稜，上面三根尖刺
    const brow = add(lp(1), goldL, sx * 0.48, 0.58, 0.7); brow.scale.set(0.3, 0.18, 0.75); brow.rotation.set(-0.3, sx * 0.25, sx * -0.35);
    for (let k = 0; k < 3; k++) { const t = add(G_SPIKE, goldL, sx * (0.55 + k * 0.08), 0.68 + k * 0.03, 0.55 - k * 0.3); t.scale.setScalar(0.75 - k * 0.1); t.rotation.set(-1.15, 0, sx * -0.45); }
    // 眼睛：琥珀色發光、眼眶
    add(sph(0.2), goldD, sx * 0.57, 0.38, 0.92).scale.set(0.8, 0.8, 1);
    add(sph(0.16), new THREE.MeshBasicMaterial({ color: '#ffcf40', transparent: true }), sx * 0.63, 0.38, 0.98).scale.set(0.7, 0.85, 1);
    add(sph(0.07), new THREE.MeshBasicMaterial({ color: '#2a0a00', transparent: true }), sx * 0.7, 0.38, 1.04);
    // 鹿角狀的龍角：主幹往後上方，兩個分叉
    const horn = (pts, rr) => tube(pts, rr, goldL);
    horn([[sx * 0.35, 0.65, 0.1], [sx * 0.55, 1.25, -0.45], [sx * 0.75, 1.75, -1.15], [sx * 0.8, 2.0, -1.95]], 0.1);
    horn([[sx * 0.5, 1.1, -0.3], [sx * 0.9, 1.45, -0.25], [sx * 1.15, 1.65, -0.45]], 0.065);
    horn([[sx * 0.68, 1.6, -0.9], [sx * 1.0, 2.1, -0.95], [sx * 1.1, 2.4, -1.25]], 0.055);
    // 兩頰往後炸開的鬃毛：從臉頰長出、往外往後一大叢（像參考圖的鬃）
    for (let k = 0; k < 11; k++) { const a = k / 10, t = add(G_SPIKE, k % 3 ? gold : goldD, sx * (0.6 + a * 0.15), 0.35 - a * 0.85, 0.35 - a * 0.25); t.scale.set(0.9, 1.5 - a * 0.4, 0.9); t.rotation.set(-1.75 + a * 0.35, 0, sx * (-0.55 - a * 0.85)); }
    // 兩條長龍鬚：從鼻孔旁往外、往後飄
    const wg = new THREE.Group(); wg.position.set(sx * 0.32, 0.12, 2.6); head.add(wg); wg.userData.sx = sx;
    tube([[0, 0, 0], [sx * 0.5, 0.05, 0.1], [sx * 1.1, -0.15, -0.3], [sx * 1.6, -0.05, -1.2], [sx * 1.9, -0.45, -2.2], [sx * 2.0, -0.3, -3.2], [sx * 2.2, -0.6, -4.0]], 0.045, goldL, wg);
    head.userData.whiskers = (head.userData.whiskers || []).concat(wg);
  }
  for (let k = 0; k < 6; k++) { const t = add(G_SPIKE, goldD, (k - 2.5) * 0.12, -0.62, 0.75 - Math.abs(k - 2.5) * 0.08); t.scale.set(0.8, 1.1, 0.8); t.rotation.set(Math.PI * 0.75, 0, (k - 2.5) * 0.22); }   // 下巴鬍鬚尖刺
  // 一大圈往後炸開的火焰鬃：繞著頭的後半圈，一層層往後、往外飄（參考圖的龍頭被鬃毛包住）
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 14; k++) {
    const a = -Math.PI * 0.95 + (k / 13) * Math.PI * 1.9, rr = 0.85 + ring * 0.12, t = add(G_FLAME, (k + ring) % 3 ? gold : goldD, Math.sin(a) * rr * 0.95, 0.15 + Math.cos(a) * rr * 0.8, -0.35 - ring * 0.35);
    t.scale.set(1.1, 1.7 - ring * 0.25 + Math.sin(k * 1.7) * 0.25, 1.1);
    t.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.sin(a) * 0.75, Math.cos(a) * 0.75, -0.65).normalize());
  }

  // —— 四肢：粗壯的上臂＋前臂、肘部鬃刺、四根彎曲利爪 ——
  const legs = [[0.2, 1], [0.2, -1], [0.55, 1], [0.55, -1]].map(([s, sx]) => {
    const L = new THREE.Group(); group.add(L);
    const up = add(new THREE.CapsuleGeometry(0.36, 0.75, 4, 10), gold, sx * 0.45, -0.45, -0.15, L); up.rotation.set(0.55, 0, sx * -0.6);
    const fo = add(new THREE.CapsuleGeometry(0.27, 0.65, 4, 10), gold, sx * 0.75, -1.0, 0.15, L); fo.rotation.set(-0.7, 0, sx * -0.25);
    for (let k = 0; k < 6; k++) { const t = add(G_FLAME, k % 2 ? gold : goldD, sx * (0.6 + k * 0.03), -0.7 - k * 0.05, -0.2 - k * 0.08, L); t.scale.set(0.9, 1.1 - k * 0.08, 0.9); t.rotation.set(-2.2 + k * 0.08, 0, sx * (-0.3 - k * 0.12)); }
    for (let k = 0; k < 0; k++) { const t = add(G_SPIKE, goldD, sx * 0.62, -0.75, -0.25 - k * 0.12, L); t.scale.setScalar(0.6 - k * 0.12); t.rotation.set(-2.3, 0, sx * -0.4); }   // 肘部鬃刺
    add(sph(0.24), gold, sx * 0.85, -1.38, 0.38, L);   // 手掌
    for (let k = -1.5; k <= 1.5; k++) { const c = add(G_CLAW, goldL, sx * 0.85 + k * 0.1, -1.42, 0.45, L); c.scale.setScalar(0.55); c.rotation.set(1.6, k * 0.35, 0); }
    return { L, s, sx };
  });

  // —— 每一格：依龍脊排身體、尖刺、腳、頭 ——
  const T = V(), Nn = V(), B = V(), UP = V(0, 1, 0), tmp = V(), m4 = new THREE.Matrix4(), A = V(), Bq = V(), P0 = V();
  const at = (spine, f, out) => { const n = spine.length - 1; f = Math.max(0, Math.min(n, f)); const i0 = Math.floor(f), i1 = Math.min(n, i0 + 1); return out.copy(spine[i0]).lerp(spine[i1], f - i0); };
  const frame = (spine, f) => {
    at(spine, f - 0.8, A); at(spine, f + 0.8, Bq);
    T.subVectors(A, Bq); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();   // T：往龍頭的方向
    Nn.crossVectors(UP, T); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0); Nn.normalize();   // 身體的右側（右手座標系：右 × 上 ＝ 前）
    B.crossVectors(T, Nn).normalize();   // 身體的上方（背）
  };
  // 把一根尖刺放在龍脊 s 處：底貼在身體表面 side（+1 背、−1 腹）方向，往後（−T）彎
  // 火焰鰭：放在龍脊 s 處、身體表面 a 方向（0＝背正上方、±＝往兩側），往後彎
  const DIR = V(), XX = V();
  const placeFlame = (o, spine, s, a, len) => {
    const n = spine.length - 1, f = s * n; frame(spine, f); const rr = r * prof(s);
    DIR.copy(B).multiplyScalar(Math.cos(a)).addScaledVector(Nn, Math.sin(a)).normalize();
    at(spine, f, o.position).addScaledVector(DIR, rr * 0.8);
    XX.crossVectors(DIR, T).normalize(); const Z = V().crossVectors(XX, DIR); m4.makeBasis(XX, DIR, Z); o.quaternion.setFromRotationMatrix(m4);
    o.scale.set(len * 0.75, len, len * 0.75);
  };
  const placeOn = (o, spine, s, side, len, tilt = 0) => {
    const n = spine.length - 1, f = s * n; frame(spine, f); const rr = r * prof(s);
    at(spine, f, o.position).addScaledVector(B, rr * 0.85 * side);
    m4.makeBasis(Nn, B.clone().multiplyScalar(side).applyAxisAngle(Nn, tilt * side), T); o.quaternion.setFromRotationMatrix(m4);
    o.scale.set(len * 0.55, len, len * 0.35);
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
    dorsal.forEach((o, k) => {   // 三片一組：中間往上、兩側往外張開；越往尾巴越小
      const p = Math.floor(k / 3), side = (k % 3) - 1, s = 0.06 + (p / NSP) * 0.82, wob = 0.75 + 0.25 * Math.abs(Math.sin(p * 1.9));
      placeFlame(o, spine, s, side * 0.8 + Math.sin(p * 2.3) * 0.12, r * (1.45 - s * 0.8) * wob * (side ? 0.9 : 1.05));
    });
    tailFan.forEach((o, k) => { const a = (k - 7) * 0.2; placeFlame(o, spine, 0.97 + Math.abs(k - 7) * 0.002, a, r * (2.3 - Math.abs(k - 7) * 0.16)); });   // 尾端羽毛般的火焰扇
    tailUnder.forEach((o, k) => { const s = 0.72 + k * 0.026; placeFlame(o, spine, s, Math.PI + (k % 2 ? 0.5 : -0.5), r * (0.5 + k * 0.08)); });
    for (const { L, s } of legs) {   // 腳：貼在身體側下方，跟著身體轉
      const f = s * n; frame(spine, f); const rr = r * prof(s);
      at(spine, f, L.position).addScaledVector(B, -rr * 0.3);
      m4.makeBasis(Nn, B, T); L.quaternion.setFromRotationMatrix(m4); L.scale.setScalar(rr * 1.05);
    }
    frame(spine, 0); at(spine, 0, P0);   // 頭：放在龍脊最前面，朝著前進的方向，龍鬚輕輕飄
    head.position.copy(P0).addScaledVector(T, r * 0.45); m4.makeBasis(Nn, B, T); head.quaternion.setFromRotationMatrix(m4); head.scale.setScalar(r * 1.15);
    const tt = performance.now() / 1000; for (const w of head.userData.whiskers) { w.rotation.y = Math.sin(tt * 1.7 + w.userData.sx) * 0.12 * w.userData.sx; w.rotation.x = Math.sin(tt * 1.3 + w.userData.sx * 2) * 0.08; }
  }
  head.traverse((o) => { if (o.material && !mats.includes(o.material)) mats.push(o.material); });
  return { group, update, setOpacity(a) { for (const m of mats) { m.transparent = a < 0.999; m.opacity = a; m.depthWrite = a > 0.98; } group.visible = a > 0.01; } };
}
