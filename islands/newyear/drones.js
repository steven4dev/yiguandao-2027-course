/* 全真群島・新年無人機表演秀（Steven 12/31：「我希望有無人機表演秀，也有煙火秀」）
   全真島上空 240 架四旋翼空拍機：從海上的煙火台起飛 → 2027 → 全真道院 → 手牽手的夥伴 → 排成一艘小船，在主島煙火下面一起收尾，最後往夜空飛去，邊升高邊熄燈。
   Steven 12/31：「空拍機好像變成像螢火蟲的點點，畫出空拍機的樣子」「最後的收場是在水上，怎麼感覺好像有一部分的空拍機掉到水裡」→ 畫成看得出四個旋翼的機身；不畫海面倒影、小船下面不排波浪，從頭到尾都在天上，不靠近海面。
   隊形永遠慢慢轉過來面向你，所以把地圖轉到哪個角度都看得懂；大小照畫面空出來的地方算，手機直拿也認得出來。
   兩次繪製（機身一次、燈光一次）：每架無人機的「從哪裡、到哪裡、什麼顏色」放在頂點資料裡，換隊形時才寫一次，飛的過程在顯示卡上算。 */
export function createDrones(K) {
  const { soft, MOBILE, THREE, root, base, NOW, DAY, RES, PXR, SEA } = K, V3 = THREE.Vector3, N = MOBILE ? 230 : 250, rnd = (a, b) => a + Math.random() * (b - a);
  const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const RED = '#ff3b2a', GOLD = '#ffb42e', WARM = '#ffe0a0', BLUE = '#55b4ff', PINK = '#ff6fa6', WHITE = '#fff4e0', GREEN = '#5fe08a';

  /* ---------- 隊形：用線條畫，再照同樣的間距排上無人機。座標：寬約 -1～1、往上是正 ---------- */
  const line = (c, ...p) => ({ c, p }), arc = (c, x, y, rx, ry, a0, a1, n = 24) => ({ c, p: Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; }) });
  const len = (p) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
  function sample(strokes, max) {   // 所有線條共用一個間距，剛好用掉 max 架
    let d = strokes.reduce((s, k) => s + len(k.p), 0) / (max - strokes.length), out;
    for (let t = 0; t < 40; t++) { out = []; for (const { c, p } of strokes) { const L = len(p), n = Math.max(1, Math.round(L / d)), shut = Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6; for (let i = 0; i < n + (shut ? 0 : 1); i++) { let w = (i / n) * L, j = 0; while (j < p.length - 2 && w > Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1])) { w -= Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]); j++; } const l = Math.hypot(p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]) || 1, u = Math.min(1, w / l); out.push([p[j][0] + (p[j + 1][0] - p[j][0]) * u, p[j][1] + (p[j + 1][1] - p[j][1]) * u, 0, c]); } } if (out.length <= max) break; d *= 1.02; }
    out.d = d; return out;
  }
  // 數字用雙線筆畫，遠遠看才夠粗
  function digits() {
    const w = 0.42, h = 0.36, o = 0.088, S = [], two = (x) => [[x - w / 2 + 0.03, h * 0.55], [x - w / 2 + 0.07, h * 0.85], [x - 0.06, h], [x + 0.08, h * 0.97], [x + w / 2 - 0.05, h * 0.72], [x + w / 2 - 0.05, h * 0.35], [x + 0.06, -0.05], [x - w / 2 + 0.02, -h], [x + w / 2 - 0.02, -h]];
    const thick = (c, p) => { for (const k of [-o / 2, o / 2]) S.push(line(c, ...p.map(([x, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * k, y + ((b[0] - a[0]) / l) * k]; }))); };
    const X = [-0.78, -0.26, 0.26, 0.78]; thick(GOLD, two(X[0])); thick(GOLD, two(X[2]));
    for (const k of [0, o]) S.push(arc(RED, X[1], 0, w / 2 - 0.03 - k, h - k, 0, 360, 30)); thick(RED, [[X[3] - w / 2 + 0.03, h], [X[3] + w / 2 - 0.03, h], [X[3] + 0.02, 0], [X[3] - 0.07, -h]]); return S;
  }
  // 全真道院：中式屋頂（屋簷往上翹）、三層樓、一排排窗、大門和台階
  function temple() {
    const S = [], roof = (y, w, h, t) => { S.push(line(RED, [-w - 0.07, y + 0.07], [-w, y], [-w * 0.72, y + h * 0.34], [-t, y + h], [t, y + h], [w * 0.72, y + h * 0.34], [w, y], [w + 0.07, y + 0.07])); S.push(line(GOLD, [-w, y - 0.012], [w, y - 0.012])); };
    roof(0.36, 0.56, 0.24, 0.3); S.push(line(GOLD, [0, 0.62], [0, 0.71]));
    S.push(line(WARM, [-0.4, 0.33], [-0.4, 0.17])); S.push(line(WARM, [0.4, 0.33], [0.4, 0.17]));
    for (const x of [-0.2, 0, 0.2]) S.push(line(GOLD, [x, 0.3], [x, 0.19]));
    roof(0.1, 0.8, 0.07, 0.62);
    S.push(line(WARM, [-0.68, 0.06], [-0.68, -0.52])); S.push(line(WARM, [0.68, 0.06], [0.68, -0.52]));
    for (const y of [-0.13, -0.32]) S.push(line(WARM, [-0.68, y], [0.68, y]));
    for (const y of [-0.035, -0.225]) for (const x of [-0.52, -0.31, -0.1, 0.1, 0.31, 0.52]) S.push(line(GOLD, [x - 0.045, y], [x + 0.045, y]));
    S.push(line(RED, [-0.13, -0.52], [-0.13, -0.38], [0.13, -0.38], [0.13, -0.52])); for (const x of [-0.5, -0.31, 0.31, 0.5]) S.push(line(GOLD, [x, -0.38], [x, -0.5]));
    S.push(line(WARM, [-0.86, -0.54], [0.86, -0.54])); S.push(line(WARM, [-0.28, -0.62], [0.28, -0.62])); return S;
  }
  // 手牽手的夥伴：跟島上的小人偶一樣是豆子身形，乾道淡藍、坤道粉紅
  function friends() {
    const S = [], X = [-0.74, 0, 0.74], cs = [BLUE, PINK, BLUE];
    X.forEach((x, i) => { const c = cs[i], y = i === 1 ? 0.03 : 0;
      S.push(line(c, ...[[0.13, -0.42], [0.17, -0.3], [0.16, -0.12], [0.2, 0.0], [0.245, 0.14], [0.23, 0.29], [0.15, 0.39], [0, 0.43]].map(([a, b]) => [x + a, y + b]), ...[[0.15, 0.39], [0.23, 0.29], [0.245, 0.14], [0.2, 0.0], [0.16, -0.12], [0.17, -0.3], [0.13, -0.42]].map(([a, b]) => [x - a, y + b])));
      S.push(line(c, [x - 0.13, y - 0.42], [x - 0.04, y - 0.42], [x - 0.03, y - 0.33], [x + 0.03, y - 0.33], [x + 0.04, y - 0.42], [x + 0.13, y - 0.42]));
      for (const s of [-1, 1]) S.push(line(WHITE, [x + s * 0.085, y + 0.215], [x + s * 0.085, y + 0.155])); S.push(arc(WHITE, x, y + 0.115, 0.075, 0.05, 200, 340, 6)); });
    for (const s of [-1, 1]) S.push(line(GOLD, [s * 0.18, -0.06], [s * 0.3, -0.16], [s * 0.37, -0.17], [s * 0.45, -0.17], [s * 0.56, -0.08]));
    for (const s of [-1, 1]) S.push(line(cs[0], [s * 0.93, -0.06], [s * 1.02, 0.04], [s * 1.06, 0.18]));
    const H = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.sin(a) ** 3 * 0.125, 0.63 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.0078]; }); S.push(line(RED, ...H)); return S;
  }
  // 登島的小船：排在下半部，上面留給收尾的煙火；最後整艘飛向夜空
  function boat() {
    const S = [line(GOLD, [-0.62, -0.3], [-0.5, -0.46], [-0.36, -0.53], [0.36, -0.53], [0.5, -0.46], [0.62, -0.3], [-0.62, -0.3]), line(WARM, [-0.5, -0.38], [0.5, -0.38]), line(WARM, [-0.03, -0.3], [-0.03, 0.2])];
    S.push(line(RED, [0.03, 0.14], [0.2, 0.04], [0.34, -0.09], [0.44, -0.23], [0.03, -0.23], [0.03, 0.14])); S.push(line(RED, [0.03, -0.04], [0.29, -0.04])); S.push(line(RED, [-0.09, 0.08], [-0.2, -0.06], [-0.34, -0.23], [-0.09, -0.23], [-0.09, 0.08])); S.push(line(GOLD, [-0.03, 0.2], [0.13, 0.25], [-0.03, 0.3], [-0.03, 0.2]));
    return S;
  }
  const SHAPES = { year: { s: digits(), w: 2.0, h: 0.8 }, temple: { s: temple(), w: 1.8, h: 1.36 }, friends: { s: friends(), w: 2.14, h: 1.22 }, boat: { s: boat().map((k) => ({ c: k.c, p: k.p.map(([x, y]) => [x * 1.12, y * 1.12 - 0.02]) })), w: 1.62, h: 1.86 } };
  for (const k in SHAPES) { const S = SHAPES[k]; const L = sample(S.s, k === 'year' ? 190 : N); S.d = L.d; S.pts = L.sort((a, b) => a[0] - b[0] + (a[1] - b[1]) * 0.25); }
  const layout = (k) => { const P = SHAPES[k].pts; return Array.from({ length: N }, (_, i) => { const j = Math.min(P.length - 1, Math.floor((i * P.length) / N)), dup = i > 0 && Math.floor(((i - 1) * P.length) / N) === j; const p = P[j]; return [p[0], p[1], 0, ...hex(p[3]), dup ? 0 : 1]; }); };   // 多出來的無人機把燈關掉，跟在別架後面

  /* ---------- 一架空拍機：機身、四支機臂、四個旋翼、腳架。座標：機身寬約 2，正面朝 +z（鏡頭），微微前傾，看得到四個旋翼 ---------- */
  const P = [], Nn = [], Pt = [], I = [];   // Pt：0 機身、1 旋翼葉片、2 燈
  const push = (g, part, m) => { g = g.index ? g : g; g.applyMatrix4(m); const o = P.length / 3, a = g.attributes; P.push(...a.position.array); Nn.push(...a.normal.array); for (let i = 0; i < a.position.count; i++) Pt.push(part); for (const k of g.index.array) I.push(k + o); };
  const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(sx, sy, sz)), box = () => new THREE.BoxGeometry(1, 1, 1);
  push(box(), 0, M4(0, 0, 0, 0, 0.62, 0.26, 0.8)); push(box(), 2, M4(0, -0.05, 0.44, 0, 0.3, 0.18, 0.12)); push(box(), 2, M4(0, -0.17, 0, 0, 0.4, 0.1, 0.5));
  for (const a of [1, 3, 5, 7]) { const r = (a * Math.PI) / 4, x = Math.sin(r) * 0.78, z = Math.cos(r) * 0.78; push(box(), 0, M4(x * 0.55, 0.05, z * 0.55, r, 0.13, 0.1, 0.86)); push(box(), 0, M4(x, 0.1, z, r, 0.18, 0.24, 0.18)); }
  for (const x of [-0.3, 0.3]) push(box(), 0, M4(x, -0.32, 0, 0, 0.06, 0.05, 0.8)), push(box(), 0, M4(x * 0.9, -0.2, 0, 0, 0.05, 0.24, 0.06));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(Pt, 1)); g.setIndex(I);
  // 燈光：四圈旋翼的光環＋中間一顆大燈＋淡淡的光暈，貼在機身的平面上
  const gl = new THREE.BufferGeometry(); { const q = [], id = [], f = []; const quad = (x, z, r, k) => { const o = q.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { q.push(u, v, k); f.push(x, z, r); } id.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (const a of [1, 3, 5, 7]) { const r = (a * Math.PI) / 4; quad(Math.sin(r) * 0.78, Math.cos(r) * 0.78, 0.5, 1); } quad(0, 0, 1.5, 0);
    gl.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); gl.setAttribute('aQ', new THREE.Float32BufferAttribute(f, 3)); gl.setIndex(id); }
  const FLY = /* glsl */`
    attribute vec3 aA, aB, aR; attribute vec4 aCA, aCB; uniform vec3 uC; uniform mat3 uB; uniform float uS, uK, uA, uLift, uDot, uNow, uPxr, uDay; uniform vec2 uRes; varying vec4 vC;
    // 這一架現在在哪裡、朝哪邊歪；回傳大小（世界單位），歪的方向寫進 T（三個軸）
    float fly(out vec3 w, out mat3 T) {
      float k = clamp(uK * 1.35 - aR.x * 0.35, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k), m = sin(e * 3.14159);
      vec3 p = mix(aA, aB, e); if (uLift > 0.5) { float k2 = clamp(uK * 1.9 - aR.x * 0.9, 0.0, 1.0); e = k2 * k2 * (3.0 - 2.0 * k2); m = sin(e * 3.14159) * 0.6; p = mix(aA, aB, e); p.xz = mix(aA.xz, aB.xz, pow(e, 2.0)); }   // 起飛一架接一架，先直直往上，再散開找位置
      p += (aR - 0.5) * vec3(0.16, 0.22, 0.5) * m; p.xy += vec2(sin(uNow * 0.9 + aR.y * 6.3), cos(uNow * 1.1 + aR.z * 6.3)) * 0.004;
      w = uC + uB * p * uS; vC = vec4(mix(aCA.rgb, aCB.rgb, smoothstep(0.35, 0.75, e)), uA * mix(aCA.a, aCB.a, e));
      vec3 d = (aB - aA) * m * 0.5; float ax = 0.98 + 0.05 * sin(uNow * 1.3 + aR.x * 6.3) - clamp(d.y, -0.3, 0.3), az = -clamp(d.x * 0.9, -0.5, 0.5) + 0.05 * sin(uNow * 1.7 + aR.y * 6.3), ay = (aR.z - 0.5) * 0.5;
      float cx = cos(ax), sx = sin(ax), cy = cos(ay), sy = sin(ay), cz = cos(az), sz = sin(az);
      T = uB * mat3(cz, sz, 0.0, -sz, cz, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx) * mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
      return uDot;
    }`;
  const vs = FLY + /* glsl */`
    attribute float aP; varying vec3 vN; varying float vP;
    void main() { vec3 w; mat3 T; float s = fly(w, T); vN = transpose(uB) * T * normal; vP = aP; gl_Position = vC.a < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w + T * position * s, 1.0); }`, fs = /* glsl */`
    uniform float uDay; varying vec4 vC; varying vec3 vN; varying float vP;
    void main() { float l = 0.55 + 0.45 * max(0.0, dot(normalize(vN), normalize(vec3(0.3, 0.8, 0.6)))); vec3 body = mix(vec3(0.34, 0.37, 0.48), vec3(0.16, 0.18, 0.24), uDay) * l + vC.rgb * 0.16 * (1.0 - uDay); vec3 c = vP > 1.5 ? vC.rgb * 1.5 + 0.12 : body; float a = smoothstep(0.0, 0.35, vC.a); gl_FragColor = vec4(c * a, a); }`;
  const vl = FLY + /* glsl */`
    attribute vec3 aQ; varying vec2 vQ; varying float vK, vI;
    void main() { vec3 w; mat3 T; float s = fly(w, T); vQ = position.xy; vK = position.z; vI = aR.x * 6.3; vec4 q;
      if (vK > 0.5) q = projectionMatrix * viewMatrix * vec4(w + T * vec3(aQ.x + position.x * aQ.z, 0.24, aQ.y + position.y * aQ.z) * s, 1.0);
      else { q = projectionMatrix * viewMatrix * vec4(w + T * vec3(0.0, -0.06, 0.5) * s, 1.0); float px = max(aQ.z * s * projectionMatrix[1][1] / q.w * uRes.y * 0.5, 4.0 * uPxr); q.xy += position.xy * px / (uRes * 0.5) * q.w; }
      gl_Position = vC.a < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : q; }`, fl = /* glsl */`
    uniform float uDay, uNow; varying vec4 vC; varying vec2 vQ; varying float vK, vI;
    void main() { float r = length(vQ), a; vec3 c;
      if (vK > 0.5) { if (r > 1.0) discard; float ring = smoothstep(0.62, 0.86, r) * smoothstep(1.0, 0.92, r), an = atan(vQ.y, vQ.x) * 2.0 - uNow * 21.0 + vI, blade = pow(0.5 + 0.5 * cos(an), 6.0) * step(r, 0.8); a = ring * 0.95 + 0.12 + blade * 0.3; c = vC.rgb * (ring * 1.5 + 0.14) + vec3(0.7, 0.75, 0.85) * blade * 0.22; }
      else { float core = smoothstep(0.24, 0.1, r), halo = exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r) * (1.0 - uDay); a = core * 0.6; c = vC.rgb * (core * 1.2 + halo * 0.3) + vec3(1.0, 0.95, 0.85) * smoothstep(0.14, 0.0, r) * 0.5; }
      gl_FragColor = vec4(c, a) * vC.a; }`;
  function fleet(n, order) {   // 一隊空拍機：自己的位置表、自己的中心和大小
    const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, A = at(3), B = at(3), CA = at(4), CB = at(4), R = at(3); for (let i = 0; i < n; i++) R.setXYZ(i, Math.random(), Math.random(), Math.random());
    const u = { uC: { value: new V3() }, uB: { value: new THREE.Matrix3() }, uS: { value: 1 }, uK: { value: 1 }, uA: { value: 0 }, uLift: { value: 0 }, uDot: { value: 1 }, uNow: NOW, uDay: DAY, uRes: RES, uPxr: PXR };
    const mk = (src, v, f, o, x) => { const q = new THREE.InstancedBufferGeometry(); q.setIndex(src.index); for (const k in src.attributes) q.setAttribute(k, src.attributes[k]); Object.entries({ aA: A, aB: B, aCA: CA, aCB: CB, aR: R }).forEach(([k, a]) => q.setAttribute(k, a)); q.instanceCount = n; q.boundingSphere = new THREE.Sphere(new V3(), 1e4);
      const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ ...base, uniforms: u, vertexShader: v, fragmentShader: f, ...x })); m.frustumCulled = false; m.renderOrder = o; m.visible = false; m.raycast = () => {}; root.add(m); return m; };
    const body = mk(g, vs, fs, order, { depthWrite: true, side: THREE.FrontSide }), lamp = mk(gl, vl, fl, order + 1, {});
    return { A, B, CA, CB, u, body, lamp, show(v) { body.visible = lamp.visible = v; }, write(a, c, L) { L.forEach((p, i) => { a.setXYZ(i, p[0], p[1], p[2]); c.setXYZW(i, p[3], p[4], p[5], p[6]); }); a.needsUpdate = c.needsUpdate = true; } };
  }
  const main = fleet(N, 23), near = fleet(6, 25), { u, A, B, CA, CB, write } = main;   // near：起飛時從你眼前飛過去的六架，看清楚是空拍機

  /* ---------- 飛行：每一段＝換到哪個隊形、飛幾秒、停幾秒 ---------- */
  const SHOW = soft ? [['year', 0.01, 5.5], ['temple', 0.01, 5.5], ['boat', 0.01, 5.5]] : [['year', 3.8, 3.4], ['temple', 2.6, 3.4], ['friends', 2.6, 3.4], ['boat', 2.6, 9.6]]   /* 每個圖案排好的那一刻，剛好是配樂一小節的開頭：2027 第 16 秒、道院 22、夥伴 28、小船 34 */;
  const S = { on: false, i: 0, t: 0, a: 0, key: '', total: SHOW.reduce((s, x) => s + x[1] + x[2], 0) + 2 }, want = new V3(), q0 = new THREE.Quaternion(), qm = new THREE.Matrix4(); let snap = true;
  let cur = null;
  let sail = 0, dot = 0.07;   // sail：收尾時小船往夜空飛去的進度；dot：這個隊形兩架之間多遠，空拍機就畫多大（剛好不疊在一起）
  const last = () => S.i === SHOW.length - 1, vx = new V3();
  function aim(cam, box, dt) {   // box：畫面上空出來的地方（世界座標的中心、每像素多大、寬高幾像素）
    const sh = SHAPES[S.key], s = Math.min((box.w * 0.94) / sh.w, (box.h * 0.94) / sh.h), k = snap ? 1 : 1 - Math.exp(-dt * 1.6);
    const e = sail * sail * (3 - 2 * sail), up = box.h * box.wpp; S.px = s; want.copy(box.c); if (last()) { vx.setFromMatrixColumn(cam.matrixWorld, 0); want.addScaledVector(vx, up * (0.05 * Math.sin(S.t * 0.5) + 0.2 * e)); want.y += up * (0.012 * Math.sin(S.t * 1.7) + 0.3 * e); }   /* 小船在天上輕輕搖，最後往右上方的夜空飛走，從頭到尾都不靠近海面 */  u.uC.value.lerp(want, sail ? 1 - Math.exp(-dt * 5) : k); u.uS.value += (s * box.wpp * (1 - 0.5 * e) - u.uS.value) * (sail ? 1 - Math.exp(-dt * 5) : k); dot += (sh.d - dot) * (snap ? 1 : 1 - Math.exp(-dt * 1.6)); u.uDot.value = dot * u.uS.value * 0.45; q0.slerp(cam.quaternion, k); u.uB.value.setFromMatrix4(qm.makeRotationFromQuaternion(q0)); snap = false;
  }
  function flyby(cam0) {   // 座標是「從鏡頭看出去」：左右、上下、前後
const c = [GOLD, RED, BLUE, GOLD, PINK, GREEN], W = Math.min(1, cam0.aspect); near.write(near.A, near.CA, [[-3, -5.6, -13], [4, -6.4, -15], [-1.5, -7.4, -17], [6, -8, -20], [-7, -8.6, -21], [1.5, -9.4, -23]].map((p, i) => [p[0] * W * 1.6, p[1], p[2], ...hex(c[i]), 1]));
    near.write(near.B, near.CB, [[-16, 17, -92], [15, 20, -98], [-5, 25, -104], [22, 12, -110], [-24, 11, -112], [6, 14, -108]].map((p, i) => [p[0] * W * 1.6, p[1], p[2], ...hex(c[i]), 1])); near.t = 0;
  }
  function pass(dt, cam) {   // 從眼前往天空飛過去，跟大隊會合時淡掉
    if (near.t === undefined || near.t > 5) return near.show(false); near.t += dt; const v = near.u; v.uC.value.copy(cam.position); v.uB.value.setFromMatrix4(cam.matrixWorld); v.uK.value = Math.min(1, near.t / 5); v.uDot.value = 0.7; v.uA.value = Math.max(0, Math.min(1, near.t / 0.4, (5 - near.t) / 0.9)); near.show(true);
  }
  function go(i, pads, cam) {
    S.i = i; S.t = 0; S.key = SHOW[i][0]; const L = layout(S.key);
    if (!i) { const inv = new THREE.Matrix3().copy(u.uB.value).transpose(); cur = L.map((p) => { const w = pads[(Math.random() * pads.length) | 0], v = new V3(w.x + rnd(-1.4, 1.4), SEA + 1.2, w.z + rnd(-1.4, 1.4)).sub(u.uC.value).applyMatrix3(inv).divideScalar(u.uS.value); return [v.x, v.y, v.z, p[3], p[4], p[5], p[6]]; }).sort((a, b) => a[0] - b[0]); u.uLift.value = 1; if (!soft) flyby(cam); } else u.uLift.value = 0;
    write(A, CA, soft ? L : cur); write(B, CB, L); cur = L; u.uK.value = 0;
  }
  return {
    get on() { return S.on; }, get key() { return S.on ? S.key : ''; }, total: S.total - 2, lastAt: S.total - 2 - 9.6, S, main, near, u, SHAPES,
    /* 畫面上佔的範圍（像素），島名用來讓位 */
    rect(cx, cy) { if (!S.on || u.uA.value < 0.3) return null; const sh = SHAPES[S.key]; return { l: cx - (sh.w / 2) * S.px, r: cx + (sh.w / 2) * S.px, t: cy - (sh.h / 2) * S.px, b: cy + (sh.h / 2) * S.px }; },
    start(cam, box, pads) { if (S.on) return; S.on = true; snap = true; sail = 0; S.key = 'year'; aim(cam, box, 0); u.uA.value = 0; go(0, pads, cam); },
    stop() { S.on = false; main.show(false); near.show(false); },
    step(dt, cam, box, onShape) {
      if (!S.on) return; S.t += dt; const [, fly, stay] = SHOW[S.i], end = last(); sail = end && !soft ? Math.min(1, Math.max(0, (S.t - fly - 5.6) / 4)) : 0; aim(cam, box, dt); pass(dt, cam);
      u.uK.value = Math.min(1, S.t / fly); u.uA.value = soft ? Math.max(0, Math.min(1, S.t / 1.2, (fly + stay - S.t) / 1.2)) : end ? Math.min(1, Math.max(0, (fly + stay - S.t) / 1.8)) : Math.min(1, u.uA.value + dt * 0.8); main.show(true);
      if (!S.said && u.uK.value > 0.75) { S.said = true; onShape(S.key); }
      if (S.t >= fly + stay) { S.said = false; if (end) this.stop(); else go(S.i + 1); }
    },
  };
}
