/* 全真群島・青春舞台島的舞台煙花（Steven 12/31：「增加一些演唱會會使用的固定式煙花瀑布以及固定在地面或者是鋼架上的煙花，黃白色的那種，不是彩色的那種」）
   舞台後面搭一座煙花架：兩根高鋼柱、一根往兩邊伸出去的長橫梁。
     瀑布：長橫梁底下一整排噴口往下落。整片在電視牆和布條的後面，螢幕上的「2027 新年快樂」不會被蓋住；兩端伸出島外的，落進海裡
     噴花：原本電視牆上方的橫梁 8 支往上、煙花架兩端各 3 支往外斜、舞台前緣左右各 2 支。每一支都有黑色噴座，鎖在鋼架或台面上
   只有白、暖白、淡金。什麼時候噴照配樂的拍子走（CUE）；每顆火花往回查「它離開噴口那一刻」噴口有沒有開，所以開始和收尾都像真的，不會整片突然出現或消失。
   火花全部一次畫完；減少動態效果：停在一個姿勢、比較淡，慢慢亮起來再慢慢暗掉。 */
export function createPyro(K) {
  const { THREE, root, base, NOW, RES, PXR, SEA, islands, soft, MOBILE } = K, V3 = THREE.Vector3, sm = THREE.MathUtils.smoothstep;
  const mk = islands.stage && islands.stage.mark; if (!mk) return null; mk.updateWorldMatrix(true, false);
  /* 煙花架的尺寸，舞台座標（+z 朝觀眾）：電視牆背面在 z -6.5，島的邊在 z -7.8 左右，剛好夾在中間 */
  const Z = -7.2, CX = 6.6, TOP = 12, ARM = 9.4, W = 0.5;
  /* 每一段：[開始, 結束]，單位是配樂第幾秒，都在拍子上。鏡頭 64 秒到舞台、84 秒離開 */
  const CUE = { deck: [[64.33, 66.0], [77.5, 81.0], [160.6, 166.6]], beam: [[66.28, 69.4], [80.0, 84.9], [162.5, 167.4]], side: [[70.21, 73.4], [82.0, 85.2], [161.5, 167.0]], fall: [[74.12, 86.3], [159.6, 167.6]] };
  const noz = [], pods = [];   // noz：[位置, 方向, 初速, 種類, 段落…]
  const cue = (list, d) => { const o = []; for (let i = 0; i < 3; i++) o.push(...(list[i] ? [list[i][0] + d, list[i][1] + d * 0.5] : [-9, -9])); return o; };
  const pod = (x, y, z, dir, s = 1) => { pods.push([new V3(x, y, z).addScaledVector(dir, -0.05 * s), dir.clone(), s]); return new V3(x, y, z).addScaledVector(dir, 0.2 * s); };
  const FN = MOBILE ? 34 : 44; for (let i = 0; i < FN; i++) { const x = (i / (FN - 1) - 0.5) * 2 * (ARM - 0.25), dir = new V3(0, -1, 0), p = new V3(x, TOP - W / 2 - 0.28, Z); if (i % 2 === 0) pod(x, TOP - W / 2 - 0.12, Z, dir, 0.8); noz.push([p, dir, 1.4, 0, cue(CUE.fall, Math.abs(x) * 0.09)]); }
  for (let i = 0; i < 8; i++) { const u = i / 7 * 2 - 1, dir = new V3(u * 0.42, 1, 0.1).normalize(), p = pod(u * 5.1, 7.85, -6.1, dir); noz.push([p, dir, 16, 1, cue(CUE.beam, Math.abs(u) * 0.5)]); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = [0.35, 0.8, 1.25][i], dir = new V3(s * Math.sin(a), Math.cos(a), 0.06).normalize(), p = pod(s * (ARM - 0.3 - i * 0.55), TOP + W / 2 + 0.16, Z, dir); noz.push([p, dir, 16, 1, cue(CUE.side, (s > 0 ? 0.49 : 0) + i * 0.12)]); }
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const dir = new V3(s * (0.26 + i * 0.1), 1, 0.05).normalize(), p = pod(s * (6.75 - i * 0.55), 0.98, -1.25 - i * 1.7, dir, 1.2); noz.push([p, dir, 24, 1, cue(CUE.deck, i * 0.24)]); }

  /* ---------- 鋼架和噴座：細桿子一批、噴座一批，各畫一次 ---------- */
  const rods = [], rod = (a, b, r) => rods.push([a, b, r]);
  const truss = (p0, p1, u, v, step = 0.9) => { const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => u.clone().multiplyScalar((a * W) / 2).add(v.clone().multiplyScalar((b * W) / 2))); cs.forEach((c) => rod(p0.clone().add(c), p1.clone().add(c), 0.06)); const n = Math.max(2, Math.round(p0.distanceTo(p1) / step)); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const A = cs[(k + (i % 2)) % 4], B = cs[(k + 1 - (i % 2)) % 4]; rod(p0.clone().lerp(p1, i / n).add(A), p0.clone().lerp(p1, (i + 1) / n).add(B), 0.028); } };
  const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), ZZ = new V3(0, 0, 1); for (const s of [-1, 1]) { truss(new V3(s * CX, 0, Z), new V3(s * CX, TOP, Z), X, ZZ); for (const z of [-W / 2, W / 2]) rod(new V3(s * CX, TOP - 2.6, Z + z), new V3(s * (ARM - 0.5), TOP - W / 2, Z + z), 0.05); } truss(new V3(-ARM, TOP, Z), new V3(ARM, TOP, Z), Y, ZZ);
  const steel = new THREE.MeshLambertMaterial({ color: '#8f98a1', emissive: '#ffcf8a', emissiveIntensity: 0 }), black = new THREE.MeshLambertMaterial({ color: '#1d1d24' }), G = new THREE.Group(); G.name = 'pyroRig';
  const rig = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), steel, rods.length), box = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.17, 0.36, 8), black, pods.length);
  { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new V3(); rods.forEach(([a, b, r], i) => { d.subVectors(b, a); const l = d.length(); q.setFromUnitVectors(Y, d.normalize()); rig.setMatrixAt(i, m.compose(a.clone().add(b).multiplyScalar(0.5), q, new V3(r, l, r))); }); pods.forEach(([p, dir, s], i) => { q.setFromUnitVectors(Y, dir); box.setMatrixAt(i, m.compose(p, q, new V3(s, s, s))); }); }
  mk.matrixWorld.decompose(G.position, G.quaternion, G.scale); G.add(rig, box); for (const o of [rig, box]) { o.raycast = () => {}; o.computeBoundingSphere(); } root.add(G);

  /* ---------- 火花 ---------- */
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  { const J = [], D = [], S = [], A = [], B = [], k = soft ? 0.55 : MOBILE ? 0.75 : 1, ax = new V3(1, 0, 0).transformDirection(mk.matrixWorld), push = (p, d, v, type, w, n, j = 0) => { for (let i = 0; i < n; i++) { const o = (Math.random() * 2 - 1) * j; J.push(p.x + ax.x * o, p.y, p.z + ax.z * o, type); D.push(d.x, d.y, d.z, v); S.push((i + Math.random() * 0.8) / n, Math.random()); A.push(w[0], w[1], w[2], w[3]); B.push(w[4], w[5]); } }, rot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(mk.matrixWorld));
    for (const [p0, d0, v, type, w] of noz) { const p = p0.clone().applyMatrix4(mk.matrixWorld), d = d0.clone().applyQuaternion(rot); push(p, d, v, type, w, Math.round((type ? 210 : (100 * 44) / FN) * k), type ? 0 : ARM / FN); push(p, d, type ? 1.5 : 0.75, 2, w, 1); }   // 種類 2＝噴口那一團光
    const add = (n, a, s) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); add('aJ', J, 4); add('aD', D, 4); add('aS', S, 2); add('aA', A, 4); add('aB', B, 2); g.instanceCount = S.length / 2; g.boundingSphere = new THREE.Sphere(new V3(), 1e4); }
  const M = { value: -1 }, ON = { value: 0 };
  const mat = new THREE.ShaderMaterial({ ...base, uniforms: { uM: M, uOn: ON, uNow: NOW, uRes: RES, uPxr: PXR }, vertexShader: /* glsl */`
    attribute vec4 aJ, aD, aA; attribute vec2 aS, aB; uniform float uM, uOn, uNow, uPxr; uniform vec2 uRes; varying vec2 vP; varying vec4 vC; varying float vK;
    float win(float t, vec2 w) { return step(w.x, t) * step(t, w.y); }
    float open(float t) { return max(win(t, aA.xy), max(win(t, aA.zw), win(t, aB))); }
    float hash(float n) { return fract(sin(n * 127.1 + aS.y * 311.7) * 43758.5453); }
    void main() {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vP = position.xy; vC = vec4(0.0); vK = 0.0; float hp = projectionMatrix[1][1] * uRes.y * 0.5; if (uOn < 0.01) return;
      if (aJ.w > 1.5) {   // 噴口的光：剛點著亮一點，之後微微晃
        float a = open(uM) * uOn; if (a < 0.01) return; vec4 c = projectionMatrix * viewMatrix * vec4(aJ.xyz + aD.xyz * aD.w * 0.25, 1.0); float r = aD.w * (0.92 + 0.08 * sin(uNow * 17.0 + aS.x * 9.0 + aJ.x * 5.0)) * hp / c.w;
        c.xy += vec2(position.x, position.y * 2.0 - 1.0) * r / (uRes * 0.5) * c.w; vP = vec2(position.x, position.y * 2.0 - 1.0); vK = 1.0; vC = vec4(1.0, 0.66, 0.26, a * 0.5); gl_Position = c; return; }
      bool fall = aJ.w < 0.5; float T = fall ? 2.7 : 1.5, x = uM / T + aS.x, age = fract(x) * T, n = floor(x), h1 = hash(n), h2 = hash(n + 7.3), h3 = hash(n + 3.7); if (open(uM - age) < 0.5) return;
      float k = fall ? 1.25 : 1.7, grav = fall ? 8.0 : 9.0, life = T * (fall ? 0.72 + 0.28 * h3 : 0.45 + 0.55 * h3), an = h1 * 6.2832, sp = fall ? 0.1 + 0.32 * h2 : 0.13 * sqrt(h2);
      vec3 u = normalize(cross(aD.xyz, vec3(0.31, 0.2, 0.93))), w = cross(aD.xyz, u), v = aD.xyz * aD.w * (fall ? 0.5 + h3 : 0.68 + 0.32 * h3) + (u * cos(an) + w * sin(an)) * sp * (fall ? 1.0 : aD.w);
      float e0 = (1.0 - exp(-k * age)) / k, a1 = max(0.0, age - (fall ? 0.17 : 0.085)), e1 = (1.0 - exp(-k * a1)) / k; vec3 p = aJ.xyz + v * e0 - vec3(0.0, grav * (age - e0) / k, 0.0), q = aJ.xyz + v * e1 - vec3(0.0, grav * (a1 - e1) / k, 0.0);
      float f = age / life; if (f > 1.0 || p.y < ${SEA.toFixed(2)}) return;
      float tw = 0.72 + 0.28 * sin(uNow * 19.0 + aS.y * 80.0), a = uOn * (1.0 - smoothstep(0.55, 1.0, f)) * mix(1.0, tw, smoothstep(0.2, 0.6, f));
      vec4 c0 = projectionMatrix * viewMatrix * vec4(p, 1.0), c1 = projectionMatrix * viewMatrix * vec4(q, 1.0); if (c0.w < 2.0) return; vec2 asp = vec2(uRes.x / uRes.y, 1.0), e = (c1.xy / c1.w - c0.xy / c0.w) * asp; float L = length(e); vec2 dir = L > 1e-5 ? e / L : vec2(0.0, 1.0), nor = vec2(-dir.y, dir.x);
      float px = clamp(0.028 * hp / c0.w, 0.5 * uPxr, 1.0 * uPxr) * (1.15 - 0.4 * f), len = max(L * uRes.y * 0.5, px * 2.0); c0.xy += (nor * position.x * px * 2.4 + dir * (position.y * (len + px * 2.0) - px)) / (uRes * 0.5) * c0.w;
      vP = vec2(position.x, position.y); vC = vec4(mix(mix(vec3(1.0, 0.9, 0.62), vec3(1.0, 0.68, 0.24), smoothstep(0.0, 0.28, f)), vec3(1.0, 0.42, 0.07), smoothstep(0.35, 1.0, f)), a); gl_Position = c0;
    }`, fragmentShader: /* glsl */`varying vec2 vP; varying vec4 vC; varying float vK;
    void main() { if (vK > 0.5) { float r = length(vP); float a = pow(max(0.0, 1.0 - r), 2.4) * vC.a; gl_FragColor = vec4(vC.rgb * a + vec3(1.0, 0.9, 0.66) * smoothstep(0.22, 0.0, r) * vC.a * 0.9, a * 0.15); return; }
      float x = abs(vP.x), core = smoothstep(0.5, 0.2, x), halo = exp(-x * x * 5.0) * 0.32, s = (1.0 - vP.y) * smoothstep(0.0, 0.06, vP.y), a = (core + halo) * s * vC.a; gl_FragColor = vec4(vC.rgb * a * 1.1, core * s * vC.a * 0.7); }` });
  const sparks = new THREE.Mesh(g, mat); sparks.frustumCulled = false; sparks.renderOrder = 23; sparks.visible = false; sparks.raycast = () => {}; root.add(sparks);
  const all = Object.values(CUE).flat(), LAST = 2.8, lit = (m) => all.some(([a, b]) => m >= a && m <= b + LAST + 0.5);
  /* 水面上的倒影：瀑布分成七段、每支噴花一段，亮不亮看那一刻噴口有沒有開 */
  const open = (w, t) => (t >= w[0] && t <= w[1]) || (t >= w[2] && t <= w[3]) || (t >= w[4] && t <= w[5]), spots = [], spot = (p, r, a, list, h) => { const s = { p: p.clone().applyMatrix4(mk.matrixWorld), r, c: '#ffc36a', v: 0, on: () => { const t = sparks.visible ? M.value : -99, want = list.some((w) => open(w, t - h)) ? 1 : 0; s.v += (want - s.v) * 0.12; return s.v < 0.01 ? 0 : a * s.v * ON.value; } }; spots.push(s); };
  const F = noz.filter((n) => n[3] === 0); for (let i = 0; i < 7; i++) { const part = F.slice(Math.round((i * F.length) / 7), Math.round(((i + 1) * F.length) / 7)); spot(new V3(part[part.length >> 1][0].x, TOP - 2.5, Z), [1.3, 1.7, 2, 2, 2, 1.7, 1.3][i], i % 6 ? 0.5 : 0.28, part.map((n) => n[4]), 0.4); }
  for (const [p, d, sp, type, w] of noz) if (type) spot(p.clone().addScaledVector(d, sp * 0.26), 1.1, 0.5, [w], 0.3);
  return {
    CUE, sparks, spots, rig: G, noz, pods, TOP, ARM, Z,
    hide() { sparks.visible = false; ON.value = 0; steel.emissiveIntensity = 0; },
    step(m, fade) {
      if (soft) { const k = Math.max(sm(m, 64, 68) * (1 - sm(m, 82, 86)), sm(m, 160, 163) * (1 - sm(m, 164, 167.5))); M.value = 83.6; ON.value = 0.6 * k * fade; sparks.visible = ON.value > 0.01; return; }
      M.value = m; ON.value = fade; sparks.visible = fade > 0.01 && lit(m); steel.emissiveIntensity = sparks.visible ? 0.16 * fade : 0;
    },
  };
}
