/* 全真群島・新年無人機表演秀（Steven 12/31：「我希望有無人機表演秀，也有煙火秀」）
   全真島上空 300 架小無人機：從海上的煙火台起飛 → 2027 → 全真道院 → 手牽手的夥伴 → 排成一艘小船，在主島煙火下面一起收尾，最後往夜空飛去，邊升高邊熄燈。
   Steven 12/31 看過四旋翼的畫法後：「空拍機可以恢復成原本的那種感覺比較好」→ 每架就是一個光點。「最後的收場是在水上，怎麼感覺好像有一部分的空拍機掉到水裡」→ 小船下面不排波浪，從頭到尾都在天上。
   2027/1/1 他說「水舞沒有倒映？」「選擇性啊你」，會發光的都補倒影：空拍機的倒影只畫成一片模糊的光，被波紋拉長切碎，看不出一顆一顆，才不會又像掉進水裡。
   隊形永遠慢慢轉過來面向你，所以把地圖轉到哪個角度都看得懂；大小照畫面空出來的地方算，手機直拿也認得出來。
   一次繪製：每架無人機的「從哪裡、到哪裡、什麼顏色」放在頂點資料裡，換隊形時才寫一次，飛的過程在顯示卡上算。 */
import { RIPPLE, mirrorGLSL } from './reflect.js?v=v270102.1';
export function createDrones(K) {
  const { soft, THREE, root, base, NOW, DAY, RES, PXR, SEA } = K, V3 = THREE.Vector3, N = 300, rnd = (a, b) => a + Math.random() * (b - a);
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
    const w = 0.42, h = 0.36, o = 0.052, S = [], two = (x) => [[x - w / 2 + 0.03, h * 0.55], [x - w / 2 + 0.07, h * 0.85], [x - 0.06, h], [x + 0.08, h * 0.97], [x + w / 2 - 0.05, h * 0.72], [x + w / 2 - 0.05, h * 0.35], [x + 0.06, -0.05], [x - w / 2 + 0.02, -h], [x + w / 2 - 0.02, -h]];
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
  SHAPES.year2 = { s: SHAPES.year.s.map((k) => ({ c: k.c, p: k.p.map(([x, y]) => [x, y - 0.42]) })), w: 2.2, h: 1.62 };   // 最後一幕的「2027」：排低一點，上面留給垂柳
  for (const k in SHAPES) { const S = SHAPES[k]; const L = sample(S.s, N); S.pts = L.sort((a, b) => a[0] - b[0] + (a[1] - b[1]) * 0.25); }
  const layout = (k) => { const P = SHAPES[k].pts; return Array.from({ length: N }, (_, i) => { const j = Math.min(P.length - 1, Math.floor((i * P.length) / N)), dup = i > 0 && Math.floor(((i - 1) * P.length) / N) === j; const p = P[j]; return [p[0], p[1], 0, ...hex(p[3]), dup ? 0 : 1]; }); };   // 多出來的無人機把燈關掉，跟在別架後面

  /* ---------- 一架＝一個小光點 ---------- */
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N; g.boundingSphere = new THREE.Sphere(new V3(), 1e4);
  const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }, A = at(3), B = at(3), CA = at(4), CB = at(4), R = at(3);
  for (let i = 0; i < N; i++) R.setXYZ(i, Math.random(), Math.random(), Math.random());
  Object.entries({ aA: A, aB: B, aCA: CA, aCB: CB, aR: R }).forEach(([k, v]) => g.setAttribute(k, v));
  const u = { uC: { value: new V3() }, uB: { value: new THREE.Matrix3() }, uS: { value: 1 }, uK: { value: 1 }, uA: { value: 0 }, uLift: { value: 0 }, uDot: { value: 2 }, uNow: NOW, uDay: DAY, uRes: RES, uPxr: PXR };
  const vs = /* glsl */`
    attribute vec3 aA, aB, aR; attribute vec4 aCA, aCB; uniform vec3 uC; uniform mat3 uB; uniform float uS, uK, uA, uLift, uDot, uNow, uPxr; uniform vec2 uRes; varying vec2 vP; varying vec4 vC;
    void main() {
      float k = clamp(uK * 1.35 - aR.x * 0.35, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k), m = sin(e * 3.14159);
      vec3 p = mix(aA, aB, e); if (uLift > 0.5) { float k2 = clamp(uK * 1.9 - aR.x * 0.9, 0.0, 1.0); e = k2 * k2 * (3.0 - 2.0 * k2); m = sin(e * 3.14159) * 0.6; p = mix(aA, aB, e); p.xz = mix(aA.xz, aB.xz, pow(e, 2.0)); }   // 起飛一架接一架，先直直往上，再散開找位置
      p += (aR - 0.5) * vec3(0.16, 0.22, 0.5) * m; p.xy += vec2(sin(uNow * 0.9 + aR.y * 6.3), cos(uNow * 1.1 + aR.z * 6.3)) * 0.004;
      vec3 w = uC + uB * p * uS; float a = uA * mix(aCA.a, aCB.a, e) * (1.0 - 0.45 * m); vec3 c = mix(aCA.rgb, aCB.rgb, smoothstep(0.35, 0.75, e));
      a *= 0.9 + 0.1 * sin(uNow * 2.0 + aR.x * 40.0); float px = uDot * uPxr;
      vec4 q;
      q = projectionMatrix * viewMatrix * vec4(w, 1.0);
      q.xy += position.xy * px * 3.0 / (uRes * 0.5) * q.w; vP = position.xy; vC = vec4(c, a); gl_Position = a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : q;
    }`, fs = /* glsl */`
    uniform float uDay; varying vec2 vP; varying vec4 vC;
    void main() { float r = length(vP) * 3.0; if (r > 3.0) discard; float core = smoothstep(1.15, 0.6, r), halo = exp(-r * r * 0.6) * 0.42; vec3 n = (vC.rgb * (core * 1.7 + halo * 1.2) + vec3(1.0, 0.95, 0.85) * smoothstep(0.7, 0.0, r) * 0.5) * vC.a;
      float a = (core + halo * 0.35) * vC.a; gl_FragColor = vec4(mix(n, vC.rgb * vC.rgb * 0.95 * a, uDay), mix(core * 0.8 * vC.a, a, uDay)); }`;
  // 水面上的倒影：同一批空拍機上下對調，每一架拉成一道又寬又淡的光
  const mirV = mirrorGLSL(SEA) + vs.replace('varying vec2 vP;', 'varying vec2 vP, vQ;').replace('q = projectionMatrix * viewMatrix * vec4(w, 1.0);', 'vec3 mw = flip(w); q = projectionMatrix * viewMatrix * vec4(mw, 1.0);').replace('q.xy += position.xy * px * 3.0', 'q.xy += position.xy * vec2(4.2, 11.0) * px').replace('vC = vec4(c, a);', 'vC = vec4(c, a * (w.y > SY + 1.0 ? 1.0 : 0.0)); q = onSea(q, mw, vQ); vQ.y += position.y * uS * 0.12;'),
    mirF = /* glsl */`uniform float uNow, uDay; varying vec2 vP, vQ; varying vec4 vC; ${RIPPLE} void main() { float w = ns(vec2(vQ.x * 0.4 + uNow * 0.25, vQ.y * 1.5 + uNow)), w2 = ns(vec2(vQ.x * 0.9 - uNow * 0.35, vQ.y * 3.0 - uNow * 0.8)), r = dot(vP, vP); if (r > 1.0) discard; float e = 1.0 - r, a = e * e * (0.12 + 0.9 * smoothstep(0.38, 0.64, w * 0.55 + w2 * 0.45)) * vC.a * 0.3 * (1.0 - uDay); gl_FragColor = vec4(vC.rgb * a, 0.0); }`;
  const mk = (uniforms, o, vs, fs) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, uniforms, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = o; m.visible = false; m.raycast = () => {}; root.add(m); return m; };
  const body = mk(u, 23, vs, fs), mir = mk(u, 18, mirV, mirF);
  const write = (a, c, L) => { L.forEach((p, i) => { a.setXYZ(i, p[0], p[1], p[2]); c.setXYZW(i, p[3], p[4], p[5], p[6]); }); a.needsUpdate = c.needsUpdate = true; };

  /* ---------- 飛行：每一段＝換到哪個隊形、飛幾秒、停幾秒 ---------- */
  let SHOW = [['year', 4, 4]];   // 每次起飛時由節目表給（fireworks.js 的 script）
  const S = { on: false, i: 0, t: 0, a: 0, key: '',  }, want = new V3(), q0 = new THREE.Quaternion(), qm = new THREE.Matrix4(); let snap = true;
  let cur = null;
  let sail = 0;   // sail：收尾時小船往夜空飛去的進度
  const last = () => S.i === SHOW.length - 1, vx = new V3();
  function aim(cam, box, dt) {   // box：畫面上空出來的地方（世界座標的中心、每像素多大、寬高幾像素）
    const sh = SHAPES[S.key], s = Math.min((box.w * 0.94) / sh.w, (box.h * 0.94) / sh.h), k = snap ? 1 : 1 - Math.exp(-dt * 1.6);
    const e = S.key === 'boat' ? sail * sail * (3 - 2 * sail) : 0, up = box.h * box.wpp; S.px = s; want.copy(box.c); if (last() && S.key === 'boat') { vx.setFromMatrixColumn(cam.matrixWorld, 0); want.addScaledVector(vx, up * (0.05 * Math.sin(S.t * 0.5) + 0.2 * e)); want.y += up * (0.012 * Math.sin(S.t * 1.7) + 0.3 * e); }   /* 小船在天上輕輕搖，最後往右上方的夜空飛走，從頭到尾都不靠近海面 */  u.uC.value.lerp(want, sail ? 1 - Math.exp(-dt * 5) : k); u.uS.value += (s * box.wpp * (1 - 0.5 * e) - u.uS.value) * (sail ? 1 - Math.exp(-dt * 5) : k); u.uDot.value = Math.min(3.4, Math.max(1.25, s * 0.0135)); q0.slerp(cam.quaternion, k); u.uB.value.setFromMatrix4(qm.makeRotationFromQuaternion(q0)); snap = false;
  }
  function go(i, pads, cam) {
    S.i = i; S.t = 0; S.key = SHOW[i][0]; const L = layout(S.key);
    if (!i) { const inv = new THREE.Matrix3().copy(u.uB.value).transpose(); cur = L.map((p) => { const w = pads[(Math.random() * pads.length) | 0], v = new V3(w.x + rnd(-1.4, 1.4), SEA + 1.2, w.z + rnd(-1.4, 1.4)).sub(u.uC.value).applyMatrix3(inv).divideScalar(u.uS.value); return [v.x, v.y, v.z, p[3], p[4], p[5], p[6]]; }).sort((a, b) => a[0] - b[0]); u.uLift.value = 1; } else u.uLift.value = 0;
    write(A, CA, soft ? L : cur); write(B, CB, L); cur = L; u.uK.value = 0;
  }
  return {
    get on() { return S.on; }, get key() { return S.on ? S.key : ''; }, S, body, mir, u, SHAPES,
    /* 畫面上佔的範圍（像素），島名用來讓位 */
    rect(cx, cy) { if (!S.on || u.uA.value < 0.3) return null; const sh = SHAPES[S.key]; return { l: cx - (sh.w / 2) * S.px, r: cx + (sh.w / 2) * S.px, t: cy - (sh.h / 2) * S.px, b: cy + (sh.h / 2) * S.px }; },
    start(cam, box, pads, list) { if (S.on || !box) return; SHOW = soft ? list.map(([k, a, b]) => [k, 0.01, a + b]) : list; S.on = true; snap = true; sail = 0; S.key = list[0][0]; aim(cam, box, 0); u.uA.value = 0; go(0, pads, cam); },
    stop() { S.on = false; body.visible = mir.visible = false; },
    step(dt, cam, box) {
      if (!S.on) return; S.t += dt; const [, fly, stay] = SHOW[S.i], end = last(); sail = end && !soft ? Math.min(1, Math.max(0, (S.t - fly - stay + 4.6) / 4)) : 0; aim(cam, box, dt);
      u.uK.value = Math.min(1, S.t / fly); u.uA.value = soft ? Math.max(0, Math.min(1, S.t / 1.2, (fly + stay - S.t) / 1.2)) : end ? Math.min(1, Math.max(0, (fly + stay - S.t) / 1.8)) : Math.min(1, u.uA.value + dt * 0.8); body.visible = true; mir.visible = DAY.value < 0.5;
      if (S.t >= fly + stay) { if (end) this.stop(); else go(S.i + 1); }
    },
  };
}
