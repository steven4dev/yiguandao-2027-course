// 全真群島・中國金龍（心魔島上空盤旋的龍、心魔島遊戲「龍騰九霄」大招共用）
// 一條平滑連續的長身（從頸部漸漸收細到尾巴，不是一節一節的圓球）、腹部淺色、背上一整排火焰狀的紅色背鰭、
// 尾端火焰尾鰭、四隻帶爪的短腳，龍頭有長吻、下顎、分叉龍角、長龍鬚、紅色鬃毛、發光龍眼。
// 用法：const D = makeDragon(THREE, { r: 0.4 }); parent.add(D.group); 每一格：D.update(spine)（spine：從龍頭到尾巴的點陣列，長度 N+1）；D.setOpacity(0～1)
export function makeDragon(THREE, { r = 1, N = 56, RAD = 14, glow = 1 } = {}) {   // glow：自發光倍數（場景比較暗時調高）
  const group = new THREE.Group();
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const mats = [];
  const std = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: glow > 1 ? 0.12 : 0.35, transparent: true, ...o }); m.emissiveIntensity = (o.emissiveIntensity || 0) * glow; mats.push(m); return m; };
  // 粗細：頸部稍細 → 前三分之一最粗 → 一路收到尾巴
  const prof = (s) => (s < 0.12 ? 0.72 + (s / 0.12) * 0.28 : 1 - Math.pow((s - 0.12) / 0.88, 1.15) * 0.86);

  // —— 身體：(N+1) 圈、每圈 RAD 個點，每一格依龍脊重新排點 ——
  const nv = (N + 1) * (RAD + 1), pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = [];
  const back = new THREE.Color('#e0880a'), belly = new THREE.Color('#ffe2a0'), dark = new THREE.Color('#a85a06');
  for (let i = 0; i <= N; i++) for (let j = 0; j <= RAD; j++) {
    const th = (j / RAD) * Math.PI * 2, down = Math.max(0, -Math.sin(th)), stripe = i % 2 ? 1 : 0.93;   // 腹部淺色、背上一圈圈很淡的鱗紋
    const c = back.clone().lerp(belly, Math.pow(down, 1.4)).lerp(dark, Math.max(0, Math.sin(th)) * 0.18).multiplyScalar(stripe), k = (i * (RAD + 1) + j) * 3;
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    if (i < N && j < RAD) { const a = i * (RAD + 1) + j, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  const bodyGeo = new THREE.BufferGeometry(); bodyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bodyGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); bodyGeo.setIndex(idx);
  const body = new THREE.Mesh(bodyGeo, std({ color: '#ffffff', vertexColors: true, emissive: '#6a3000', emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.25 })); body.frustumCulled = false; group.add(body);

  // —— 背鰭：沿著背脊的一條火焰帶（波浪狀的尖），尾端變高；尾巴下面再加一片，合成火焰尾鰭 ——
  const ribbon = (from, to, heightFn, side) => {
    const n = N, p = new Float32Array((n + 1) * 2 * 3), c = new Float32Array((n + 1) * 2 * 3), ix = [];
    const base = new THREE.Color('#e8401c'), tip = new THREE.Color('#ffcf4a');
    for (let i = 0; i <= n; i++) { for (const [k, cc] of [[0, base], [1, tip]]) { const o = (i * 2 + k) * 3; c[o] = cc.r; c[o + 1] = cc.g; c[o + 2] = cc.b; } if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, std({ color: '#ffffff', vertexColors: true, emissive: '#7a1800', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.1 })); m.frustumCulled = false; group.add(m);
    return { g, p, from, to, heightFn, side };
  };
  const wave = (i) => 0.62 + 0.38 * Math.abs(Math.sin(i * 0.9));   // 一起一伏的火焰尖
  const ridge = ribbon(0.04, 1, (s, i) => (s > 0.86 ? 0.55 + (s - 0.86) * 9 : 0.55 * wave(i)) * (s < 0.1 ? s / 0.1 : 1), 1);
  const tailLow = ribbon(0.86, 1, (s) => (s - 0.86) * 8.5, -1);

  // —— 頭 ——
  const gold = std({ color: '#ffc23d', emissive: '#8a4600', emissiveIntensity: 0.55 }), red = std({ color: '#e8401c', emissive: '#6a1000', emissiveIntensity: 0.5 });
  const horn = std({ color: '#fff3c4', emissive: '#806030', emissiveIntensity: 0.4 }), cream = std({ color: '#fff0c0', emissive: '#806030', emissiveIntensity: 0.35 });
  const eyeW = new THREE.MeshBasicMaterial({ color: '#fffbe0', transparent: true }), eyeP = new THREE.MeshBasicMaterial({ color: '#c0100a', transparent: true }); mats.push(eyeW, eyeP);
  const head = new THREE.Group(); group.add(head);
  const add = (geo, m, x, y, z, parent = head) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const sph = (rr, w = 16, h = 12) => new THREE.SphereGeometry(rr, w, h);
  // 頭骨（往前的 +z）、長吻、鼻頭、下顎
  add(sph(1), gold, 0, 0.05, 0).scale.set(1.0, 0.82, 1.15);
  add(sph(1), gold, 0, -0.05, 1.2).scale.set(0.7, 0.5, 1.15);
  add(sph(0.36), gold, 0, 0.04, 2.2).scale.set(1.3, 0.85, 1);
  for (const sx of [-1, 1]) add(sph(0.11), red, sx * 0.26, 0.16, 2.42);   // 鼻孔
  const jaw = add(sph(1), cream, 0, -0.45, 1.1); jaw.scale.set(0.6, 0.26, 1.1); jaw.rotation.x = 0.16;
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) add(new THREE.ConeGeometry(0.06, 0.2, 5), horn, sx * (0.32 - k * 0.04), -0.3, 1.2 + k * 0.28).rotation.x = Math.PI;   // 獠牙
  for (const sx of [-1, 1]) {
    // 眉骨、眼睛（白底紅瞳）
    add(sph(0.3), gold, sx * 0.48, 0.45, 0.55).scale.set(1, 0.5, 1.2);
    add(sph(0.2), eyeW, sx * 0.55, 0.3, 0.72).scale.set(0.7, 0.9, 1);
    add(sph(0.11), eyeP, sx * 0.62, 0.3, 0.82);
    // 分叉的龍角：主枝往後上方，一個小分叉
    const H = new THREE.Group(); H.position.set(sx * 0.42, 0.62, -0.3); H.rotation.set(-1.05, sx * -0.25, sx * -0.2); head.add(H);
    add(new THREE.CylinderGeometry(0.05, 0.12, 1.6, 7), horn, 0, 0.8, 0, H);
    const br = add(new THREE.CylinderGeometry(0.035, 0.07, 0.6, 6), horn, 0, 0.65, 0, H); br.rotation.z = sx * 0.9; br.position.x = sx * 0.2;
    // 長龍鬚：兩段，從吻部兩側往外、往後飄
    const W1 = new THREE.Group(); W1.position.set(sx * 0.42, -0.02, 2.05); W1.rotation.set(0.5, sx * 0.9, sx * 0.4); head.add(W1);
    add(new THREE.CylinderGeometry(0.025, 0.045, 1.4, 5), cream, 0, -0.7, 0, W1);
    const W2 = new THREE.Group(); W2.position.set(0, -1.4, 0); W2.rotation.set(-0.6, 0, sx * 0.5); W1.add(W2);
    add(new THREE.CylinderGeometry(0.012, 0.025, 1.3, 5), cream, 0, -0.65, 0, W2);
    // 腮邊的紅色鬃毛
    for (let k = 0; k < 4; k++) { const m = add(new THREE.ConeGeometry(0.2, 0.9, 5), red, sx * (0.6 + k * 0.05), 0.05 - k * 0.18, -0.35 - k * 0.12); m.rotation.set(-1.4 - k * 0.1, 0, sx * (0.9 + k * 0.1)); }
  }
  for (let k = 0; k < 5; k++) { const m = add(new THREE.ConeGeometry(0.22, 1.0, 5), red, 0, 0.55 - k * 0.12, -0.55 - k * 0.22); m.rotation.x = -1.9 - k * 0.12; }   // 頭頂往後披的鬃毛

  // —— 四隻短腳（前後各一對）＋三爪 ——
  const legs = [[0.24, 1], [0.24, -1], [0.56, 1], [0.56, -1]].map(([s, sx]) => {
    const L = new THREE.Group(); group.add(L);
    const thigh = add(new THREE.CapsuleGeometry(0.22, 0.6, 4, 8), gold, sx * 0.25, -0.45, -0.25, L); thigh.rotation.set(0.7, 0, sx * -0.35);
    const shin = add(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), gold, sx * 0.42, -0.95, -0.15, L); shin.rotation.set(-0.5, 0, sx * -0.2);
    for (let k = -1; k <= 1; k++) { const c = add(new THREE.ConeGeometry(0.06, 0.32, 5), horn, sx * 0.48 + k * 0.1, -1.28, 0.05 + Math.abs(k) * -0.05, L); c.rotation.set(Math.PI * 0.62, k * 0.35, 0); }
    return { L, s, sx };
  });

  // —— 每一格：依龍脊排身體、背鰭、腳、頭 ——
  const T = V(), Nn = V(), B = V(), UP = V(0, 1, 0), tmp = V(), m4 = new THREE.Matrix4();
  const A = V(), Bq = V();
  const at = (spine, f, out) => { const n = spine.length - 1; f = Math.max(0, Math.min(n, f)); const i0 = Math.floor(f), i1 = Math.min(n, i0 + 1); return out.copy(spine[i0]).lerp(spine[i1], f - i0); };
  const frame = (spine, f) => {
    at(spine, f - 0.8, A); at(spine, f + 0.8, Bq);
    T.subVectors(A, Bq); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();   // T：往龍頭的方向
    Nn.crossVectors(T, UP); if (Nn.lengthSq() < 1e-6) Nn.set(1, 0, 0); Nn.normalize();   // 身體的右側
    B.crossVectors(Nn, T).normalize();   // 身體的上方（背）
  };
  function update(spine) {
    const n = spine.length - 1;
    for (let i = 0; i <= N; i++) {
      const f = (i / N) * n, i0 = Math.floor(f), i1 = Math.min(n, i0 + 1), w = f - i0, p = tmp.copy(spine[i0]).lerp(spine[i1], w);
      frame(spine, f); const rr = r * prof(i / N);
      for (let j = 0; j <= RAD; j++) { const th = (j / RAD) * Math.PI * 2, c = Math.cos(th) * rr, sn = Math.sin(th) * rr * 0.92, k = (i * (RAD + 1) + j) * 3;
        pos[k] = p.x + Nn.x * c + B.x * sn; pos[k + 1] = p.y + Nn.y * c + B.y * sn; pos[k + 2] = p.z + Nn.z * c + B.z * sn; }
      for (const R of [ridge, tailLow]) {
        const s = i / N, on = s >= R.from, h = on ? R.heightFn(s, i) * r : 0, b0 = rr * 0.82 * R.side, o = i * 6;
        R.p[o] = p.x + B.x * b0; R.p[o + 1] = p.y + B.y * b0; R.p[o + 2] = p.z + B.z * b0;
        R.p[o + 3] = p.x + B.x * (b0 + h * R.side) - T.x * h * 0.35; R.p[o + 4] = p.y + B.y * (b0 + h * R.side) - T.y * h * 0.35; R.p[o + 5] = p.z + B.z * (b0 + h * R.side) - T.z * h * 0.35;
      }
    }
    bodyGeo.attributes.position.needsUpdate = true; bodyGeo.computeVertexNormals(); bodyGeo.computeBoundingSphere();
    for (const R of [ridge, tailLow]) { R.g.attributes.position.needsUpdate = true; R.g.computeVertexNormals(); }
    for (const { L, s } of legs) {   // 腳：貼在身體側下方，跟著身體轉
      const f = s * n; frame(spine, f); const rr = r * prof(s);
      at(spine, f, L.position).addScaledVector(B, -rr * 0.35);
      m4.makeBasis(Nn, B, T); L.quaternion.setFromRotationMatrix(m4); L.scale.setScalar(rr);
    }
    frame(spine, 0);   // 頭：放在龍脊最前面，朝著前進的方向
    head.position.copy(spine[0]).addScaledVector(T, r * 0.5); m4.makeBasis(Nn, B, T); head.quaternion.setFromRotationMatrix(m4); head.scale.setScalar(r * 1.2);
  }
  return { group, update, setOpacity(a) { for (const m of mats) { m.opacity = a; m.depthWrite = a > 0.98; } group.visible = a > 0.01; } };
}
