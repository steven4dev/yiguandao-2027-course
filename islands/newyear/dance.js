/* 全真群島・希望島噴泉水舞＋青春舞台島燈光秀（Steven 12/31：「另增期望島噴泉水舞，還有青春舞台的燈光秀」「以配樂時間為主」）
   水柱多高、燈往哪裡轉，都照配樂那一刻的低音、中音、高音和拍子走（sound/score.js）。沒開聲音也照樣跟著配樂的時間跳。
   水舞：希望島四周的海上一整圈水柱、外側一圈大水柱，再加島中央噴泉的主水柱。每一滴水往回查「它離開噴嘴那一刻」的音樂強弱，水柱才會像真的一樣一節一節往上送。
   燈光：電視牆鋼架上一排探照燈、舞台兩側各四支、兩把細光束扇，加上電視牆上的節拍畫面。顏色每 8 拍慢慢換一次，不會一閃一閃。 */
import { ENV, BEATS, DUR, FPS } from './sound/score.js?v=v270101.8';
import { RIPPLE, mirrorGLSL } from './reflect.js?v=v270101.8';
import { createPyro } from './pyro.js?v=v270101.8';
export function createDance(K) {
  const { THREE, root, base, NOW, RES, PXR, SEA, islands, camera, soft, MOBILE } = K, V3 = THREE.Vector3, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
  const nF = ENV.length / 4, env = new Float32Array(nF * 4); for (let i = 0; i < env.length; i++) env[i] = parseInt(ENV[i], 36) / 35;
  const tex = new THREE.DataTexture(new Uint8Array(env.map((v) => v * 255)), nF, 1, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const at = (m, ch) => { const x = clamp(m * FPS, 0, nF - 1.001), i = x | 0, k = x - i; return env[i * 4 + ch] * (1 - k) + env[i * 4 + 4 + ch] * k; };   // ch：0 低、1 中、2 高、3 總
  let bi = 0; const beat = (m) => { if (m < BEATS[bi]) bi = 0; while (bi < BEATS.length - 2 && BEATS[bi + 1] <= m) bi++; return bi + clamp((m - BEATS[bi]) / (BEATS[bi + 1] - BEATS[bi]), 0, 1); };   // 第幾拍（有小數）
  const M = { value: -1 }, E = { value: tex }, ONW = { value: 0 }, ONL = { value: 0 }, hex = (h) => new THREE.Color(h);
  const PAL = [['#46c8ff', '#8a6bff'], ['#ff5fa8', '#ffb347'], ['#3fe0b0', '#3aa0ff'], ['#ffc23a', '#ff5a3c']].map((p) => p.map(hex));
  const uCA = { value: hex('#46c8ff') }, uCB = { value: hex('#8a6bff') };

  /* ---------- 噴泉水舞 ---------- */
  const H0 = islands.hope, noz = [], pos = (deg, r) => { const a = (deg * Math.PI) / 180; return new V3(H0.x + Math.sin(a) * r, SEA + 0.15, H0.z + Math.cos(a) * r); };
  /* 繞著希望島一整圈（Steven 12/31：「水舞應該要一整圈，為什麼只有半圈而已？」）：小水柱每 6 度一支，大水柱每 24 度一支；往全真島的木橋兩邊留缺口，水不會穿過橋。
     u＝排在哪裡：正面從左到右 0～1，背面同樣再來一次，海浪、交叉這些跳法繞一圈剛好接得起來 */
  const BRIDGE = -60, gap = (a) => Math.abs(((a - BRIDGE + 540) % 360) - 180), seat = (a) => { const t = ((a - 30 + 540) % 360) - 180; return 0.5 + (Math.abs(t) <= 90 ? t : Math.sign(t) * (180 - Math.abs(t))) / 180; };
  for (let i = 0; i < 60; i++) { const a = -150 + i * 6; if (gap(a) > 15) noz.push([pos(a, 10.6), a, 0, seat(a), 40]); }
  for (let i = 0; i < 15; i++) { const a = -144 + i * 24; if (gap(a) > 34) noz.push([pos(a, 13.6), a, 1, seat(a), 80]); }
  { const f = H0.fountain ? H0.fountain.getWorldPosition(new V3()) : new V3(H0.x, 0, H0.z); noz.push([f.setY(1.8), 30, 2, 0.5, 170]); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  { const J = [], T = [], S = [], k = MOBILE ? 0.8 : 1; for (const [p, deg, grp, u, n0] of noz) { const a = (deg * Math.PI) / 180, n = Math.round(n0 * k); for (let i = 0; i < n; i++) { J.push(p.x, p.y, p.z); T.push(Math.sin(a), Math.cos(a), grp, u); S.push((i + Math.random() * 0.6) / n, Math.random(), Math.random()); } }
    const add = (k2, arr, n) => g.setAttribute(k2, new THREE.InstancedBufferAttribute(new Float32Array(arr), n)); add('aJ', J, 3); add('aT', T, 4); add('aS', S, 3); g.instanceCount = S.length / 3; g.boundingSphere = new THREE.Sphere(new V3(), 1e4); }
  const LEVEL = /* glsl */`
    uniform sampler2D uE; uniform float uM, uOnW; vec4 snd(float t) { return texture2D(uE, vec2((t * ${FPS.toFixed(1)} + 0.5) / ${nF.toFixed(1)}, 0.5)); }
    // 這支水柱在第 t 秒噴多高（0～1）、往旁邊擺多少；每 16 拍換一種跳法
    float level(float grp, float u, float t, out float sway) {
      vec4 s = snd(t); float ph = floor(t / 7.8), k = mod(ph, 4.0), c = 1.0 - abs(u - 0.5) * 2.0, l; sway = 0.0;
      if (grp > 1.5) { l = 0.25 + 0.75 * s.a * s.a + 0.2 * s.r; }
      else if (grp > 0.5) { l = 0.12 + 0.95 * s.r; sway = sin(t * 1.61 + u * 3.0) * 0.22; }
      else if (k < 0.5) { l = (0.25 + 0.75 * s.r) * (0.55 + 0.45 * c); }                                                              // 跟著鼓一起往上，中間最高
      else if (k < 1.5) { l = 0.16 + 0.84 * pow(0.5 + 0.5 * sin(u * 12.57 - t * 3.22), 2.0) * (0.45 + 0.55 * s.g); }                  // 海浪一樣從左傳到右
      else if (k < 2.5) { float o = mod(floor(u * 30.0 + 0.5), 2.0); l = 0.2 + 0.75 * s.g * (0.5 + 0.5 * sin(t * 3.22 + o * 3.1416)); sway = (o * 2.0 - 1.0) * 0.32; }   // 單數、雙數交叉
      else { l = 0.2 + 0.8 * s.r * (0.4 + 0.6 * abs(u - 0.5) * 2.0); sway = sin(t * 1.61) * 0.42; }                                   // 兩邊高中間低，一起左右擺
      return clamp(l, 0.0, 1.15) * smoothstep(27.4, 31.2, t) * (1.0 - smoothstep(168.0, 170.2, t));
    }`;
  const wu = { uE: E, uM: M, uOnW: ONW, uNow: NOW, uRes: RES, uPxr: PXR, uCA, uCB };
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, uniforms: wu, vertexShader: LEVEL + /* glsl */`
    attribute vec3 aJ, aS; attribute vec4 aT; uniform vec2 uRes; uniform float uPxr; uniform vec3 uCA, uCB; varying vec2 vP; varying vec4 vC;
    void main() {
      float G = 9.0, T = aT.z > 1.5 ? 4.1 : aT.z > 0.5 ? 3.8 : 3.0, age = fract(uM / T + aS.x) * T, sw, l = level(aT.z, aT.w, uM - age, sw) , H = (aT.z > 1.5 ? 17.0 : aT.z > 0.5 ? 15.0 : 9.0) * l, v = sqrt(2.0 * G * max(H, 0.0));
      vec3 side = vec3(aT.y, 0.0, -aT.x), out3 = vec3(aT.x, 0.0, aT.y), d = normalize(vec3(0.0, 1.0, 0.0) + side * (sw + (aS.y - 0.5) * 0.045) + out3 * (0.05 + (aS.z - 0.5) * 0.045));
      if (aT.z > 1.5) { float a = aS.y * 6.283; d = normalize(vec3(cos(a) * 0.1 * aS.z, 1.0, sin(a) * 0.1 * aS.z)); }
      vec3 p = aJ + d * v * age - vec3(0.0, 0.5 * G * age * age, 0.0), q = aJ + d * v * (age + 0.07) - vec3(0.0, 0.5 * G * (age + 0.07) * (age + 0.07), 0.0);
      float fall = smoothstep(0.0, 1.0, age * G / max(v, 0.1) - 0.8), alive = step(aJ.y - 0.1, p.y) * step(0.3, H) * uOnW;
      vec4 c0 = projectionMatrix * viewMatrix * vec4(p, 1.0), c1 = projectionMatrix * viewMatrix * vec4(q, 1.0); vec2 asp = vec2(uRes.x / uRes.y, 1.0), e = (c1.xy / c1.w - c0.xy / c0.w) * asp; float L = length(e); vec2 dir = L > 1e-5 ? e / L : vec2(0.0, 1.0), nor = vec2(-dir.y, dir.x);
      float px = max((0.07 + 0.06 * fall * aS.y + 0.02 * aT.z) * projectionMatrix[1][1] / c0.w * uRes.y * 0.5, 0.9 * uPxr), len = max(L * uRes.y * 0.5 * 1.5, px * 2.0);
      c0.xy += (nor * position.x * px * 1.7 + dir * (position.y - 0.35) * len * 1.25) / (uRes * 0.5) * c0.w;
      vec3 tint = mix(uCA, uCB, aT.z > 0.5 ? 0.5 + 0.5 * sin(aT.w * 6.0) : aT.w); float up = clamp((p.y - aJ.y) / max(H, 1.0), 0.0, 1.0);
      vP = vec2(position.x, position.y * 2.0 - 1.0); vC = vec4(mix(tint * 1.25, vec3(0.86, 0.95, 1.0), 0.2 + 0.4 * up * up), alive * (0.8 - 0.42 * fall) * (0.6 + 0.4 * aS.z)); gl_Position = vC.a < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : c0;
    }`, fragmentShader: /* glsl */`varying vec2 vP; varying vec4 vC; void main() { float a = exp(-3.0 * dot(vP, vP)) * (1.0 - vP.x * vP.x) * (1.0 - vP.y * vP.y) * vC.a * 1.5; gl_FragColor = vec4(vC.rgb * a * 1.2, a * 0.4); }` }));
  // 水柱的主體：每支噴嘴一條連續的水帶，形狀跟水滴走同一個公式，所以水滴剛好從水柱散開
  const gc = new THREE.InstancedBufferGeometry(), SEG = 26; { const P = [], I = []; for (let i = 0; i <= SEG; i++) P.push(-1, i / SEG, 0, 1, i / SEG, 0); for (let i = 0; i < SEG; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } gc.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gc.setIndex(I);
    const J = [], T = []; for (const [p, deg, grp, u] of noz) { const a = (deg * Math.PI) / 180; J.push(p.x, p.y, p.z); T.push(Math.sin(a), Math.cos(a), grp, u); } gc.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(J), 3)); gc.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); gc.instanceCount = noz.length; gc.boundingSphere = new THREE.Sphere(new V3(), 1e4); }
  /* 同一條水帶再畫一次倒過來的，就是水面的倒影（Steven 2027/1/1：「水舞沒有倒映？」）。
     倒影的位置照鏡子算（海面上下對調），前後遠近改成「海面上那一點」，所以島、木橋、小木筏會自然擋住它；波紋把它切成一段一段，邊緣跟著水晃 */
  const jets = (mir) => new THREE.Mesh(gc, new THREE.ShaderMaterial({ ...base, uniforms: wu, defines: mir ? { MIR: 1, WIDE: '2.3' } : { WIDE: '1.0' }, vertexShader: LEVEL + /* glsl */`
    varying vec2 vQ;
    attribute vec3 aJ; attribute vec4 aT; uniform vec2 uRes; uniform float uPxr; uniform vec3 uCA, uCB; varying vec2 vP; varying vec4 vC;
    vec3 where(float age, out float H, out float k) { float sw, l = level(aT.z, aT.w, uM - age, sw); H = (aT.z > 1.5 ? 17.0 : aT.z > 0.5 ? 15.0 : 9.0) * l; float v = sqrt(18.0 * max(H, 0.0)); k = age * 9.0 / max(v, 0.1); vec3 d = normalize(vec3(0.0, 1.0, 0.0) + vec3(aT.y, 0.0, -aT.x) * (aT.z > 1.5 ? 0.0 : sw) + vec3(aT.x, 0.0, aT.y) * (aT.z > 1.5 ? 0.0 : 0.05)); return aJ + d * v * age - vec3(0.0, 4.5 * age * age, 0.0); }
    void main() {
      float T = aT.z > 1.5 ? 2.2 : aT.z > 0.5 ? 2.05 : 1.6, s = position.y, H, k, H2, k2; vec3 p = where(s * T, H, k), q = where(s * T + 0.05, H2, k2); vQ = vec2(0.0);
      #ifdef MIR
      const float SY = ${(SEA + 0.06).toFixed(2)}; p.y = 2.0 * SY - max(p.y, SY + 0.02); q.y = 2.0 * SY - max(q.y, SY + 0.01);
      #endif
      vec4 c0 = projectionMatrix * viewMatrix * vec4(p, 1.0), c1 = projectionMatrix * viewMatrix * vec4(q, 1.0); vec2 asp = vec2(uRes.x / uRes.y, 1.0), e = (c1.xy / c1.w - c0.xy / c0.w) * asp; float L = length(e); vec2 dir = L > 1e-5 ? e / L : vec2(0.0, 1.0); dir = normalize(mix(vec2(0.0, 1.0), dir, smoothstep(1.0, 0.6, k)) + vec2(0.0, 1e-3)); vec2 nor = vec2(-dir.y, dir.x);
      float px = max((0.1 + 0.05 * aT.z + 0.26 * k * k) * WIDE * projectionMatrix[1][1] / c0.w * uRes.y * 0.5, 1.0 * uPxr); c0.xy += nor * position.x * px * 1.6 / (uRes * 0.5) * c0.w;
      vec3 tint = mix(uCA, uCB, aT.z > 0.5 ? 0.5 + 0.5 * sin(aT.w * 6.0) : aT.w); vP = vec2(position.x, s); vC = vec4(mix(vec3(0.9, 0.97, 1.0), tint * 1.2, smoothstep(0.0, 0.5, k) * 0.75), smoothstep(1.25, 0.55, k) * step(0.4, H) * uOnW * 0.8); gl_Position = c0;
      #ifdef MIR
      vec3 f = cameraPosition + (p - cameraPosition) * (cameraPosition.y - SY) / (cameraPosition.y - p.y); vec4 cf = projectionMatrix * viewMatrix * vec4(f, 1.0); gl_Position = vec4(c0.xy / c0.w * cf.w, cf.zw);
      vec2 d = normalize(cameraPosition.xz - vec2(${H0.x.toFixed(2)}, ${H0.z.toFixed(2)})), a = f.xz - vec2(${H0.x.toFixed(2)}, ${H0.z.toFixed(2)}); vQ = vec2(dot(a, vec2(-d.y, d.x)) + position.x * 0.3, dot(a, d)); vC.rgb = mix(vC.rgb, tint * 1.25, 0.45);
      #endif
    }`, fragmentShader: /* glsl */`uniform float uNow; varying vec2 vP, vQ; varying vec4 vC;
    #ifdef MIR
    ${RIPPLE}
    void main() { float w = ns(vec2(vQ.x * 0.7 + uNow * 0.3, vQ.y * 2.2 + uNow * 1.1)), w2 = ns(vec2(vQ.x * 1.3 - uNow * 0.4, vQ.y * 4.2 - uNow * 0.9)), x = vP.x + (w - 0.5) * 0.9 + (w2 - 0.5) * 0.5, e = max(0.0, 1.0 - x * x), edge = 1.0 - vP.x * vP.x, a = e * e * sqrt(max(0.0, edge)) * vC.a * (0.25 + 0.95 * smoothstep(0.34, 0.66, w * 0.55 + w2 * 0.45)); gl_FragColor = vec4(vC.rgb * a * 0.7, a * 0.12); }
    #else
    void main() { float x = 1.0 - vP.x * vP.x, a = x * x * vC.a * (0.82 + 0.18 * sin(vP.y * 60.0 - uNow * 22.0)); gl_FragColor = vec4(vC.rgb * a * 1.1, a * 0.5); }
    #endif` })), column = jets(false), mirror = jets(true);
  // 水面上一圈一圈的燈光和水花
  const gp = new THREE.InstancedBufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gp.setIndex([0, 1, 2, 0, 2, 3]);
  { const J = [], T = []; for (const [p, deg, grp, u] of noz) if (grp < 1.5) { J.push(p.x, SEA + 0.06, p.z); T.push(0, 0, grp, u); } gp.setAttribute('aJ', new THREE.InstancedBufferAttribute(new Float32Array(J), 3)); gp.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4)); gp.instanceCount = J.length / 3; gp.boundingSphere = new THREE.Sphere(new V3(), 1e4); }
  const pool = new THREE.Mesh(gp, new THREE.ShaderMaterial({ ...base, uniforms: wu, vertexShader: LEVEL + /* glsl */`
    attribute vec3 aJ; attribute vec4 aT; uniform vec3 uCA, uCB; varying vec2 vP; varying vec4 vC;
    void main() { float sw, l = level(aT.z, aT.w, uM - 0.5, sw); vP = position.xy; vC = vec4(mix(uCA, uCB, aT.z > 0.5 ? 0.5 + 0.5 * sin(aT.w * 6.0) : aT.w), (0.2 + 0.8 * l) * uOnW * smoothstep(27.4, 30.0, uM) * (1.0 - smoothstep(168.5, 170.8, uM))); gl_Position = projectionMatrix * viewMatrix * vec4(aJ + vec3(position.x, 0.0, position.y) * (1.7 + aT.z * 1.3) * (0.8 + 0.4 * l), 1.0); }`,
    fragmentShader: /* glsl */`uniform float uNow; varying vec2 vP; varying vec4 vC; void main() { float r = length(vP); if (r > 1.0) discard; float rip = 0.75 + 0.25 * sin(r * 17.0 - uNow * 5.0), k = pow(1.0 - r, 1.6); gl_FragColor = vec4((vC.rgb * k * rip * 0.62 + vec3(0.8, 0.93, 1.0) * smoothstep(0.24, 0.0, r) * 0.4) * vC.a, k * 0.12 * vC.a); }` }));

  /* ---------- 舞台燈光秀 ---------- */
  const ST = islands.stage, mk = ST && ST.mark, B = []; if (mk) { mk.updateWorldMatrix(true, false); const L = (x, y, z) => new V3(x, y, z).applyMatrix4(mk.matrixWorld);
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; B.push({ p: L(u * 11.6, 7.75, -6.1), k: 0, u: u * 2, len: 46, w: [0.16, 2.5] }); }                       // 鋼架上一排探照燈，往夜空掃
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.push({ p: L(s * (9.7 - i * 0.35), 0.4, -4.6 + i * 2.6), k: 1, u: s, i, len: 40, w: [0.18, 2.2] });     // 兩側地上的燈，左右對稱
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) B.push({ p: L(s * 6.2, 7.7, -5.7), k: 2, u: i / 6 - 0.5, s, len: 30, w: [0.05, 0.12] }); }                // 兩個轉角各一把細光束扇
  const n = B.length, gb = new THREE.InstancedBufferGeometry(); { const P = [], I = []; for (let i = 0; i <= 6; i++) P.push(-1, i / 6, 0, 1, i / 6, 0); for (let i = 0; i < 6; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } gb.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gb.setIndex(I); }
  const ia = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, aP = ia(3), aD = ia(3), aC = ia(4), aW = ia(2); B.forEach((b, i) => { aP.setXYZ(i, b.p.x, b.p.y, b.p.z); aW.setXY(i, ...b.w); }); Object.entries({ aP, aD, aC, aW }).forEach(([k, v]) => gb.setAttribute(k, v)); gb.instanceCount = n; gb.boundingSphere = new THREE.Sphere(new V3(), 1e4);
  const rays = (mir) => new THREE.Mesh(gb, new THREE.ShaderMaterial({ ...base, uniforms: { uRes: RES, uPxr: PXR, uNow: NOW }, defines: mir ? { MIR: 1, WIDE: '2.6' } : { WIDE: '1.0' }, vertexShader: mirrorGLSL(SEA) + /* glsl */`
    varying vec2 vQ;
    attribute vec3 aP, aD; attribute vec4 aC; attribute vec2 aW; uniform vec2 uRes; uniform float uPxr; varying vec2 vP; varying vec4 vC;
    void main() { float s = position.y; vec3 p = aP + aD * s; vQ = vec2(0.0);
      #ifdef MIR
      p = flip(p);
      #endif
      vec3 side = normalize(cross(aD, cameraPosition - (aP + aD * s))); vec4 c = viewMatrix * vec4(p, 1.0); float w = max(mix(aW.x, aW.y, s), 1.1 * uPxr / (projectionMatrix[1][1] * uRes.y * 0.5) * -c.z); vP = vec2(position.x, s); vC = aC; gl_Position = aC.a < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p + side * position.x * w * WIDE, 1.0);
      #ifdef MIR
      if (aW.y < 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); else if (aC.a >= 0.004) { vec3 m = p + side * position.x * w * WIDE; m.y = min(m.y, SY - 0.02); gl_Position = onSea(projectionMatrix * viewMatrix * vec4(m, 1.0), m, vQ); }
      #endif
    }`, fragmentShader: /* glsl */`uniform float uNow; varying vec2 vP, vQ; varying vec4 vC;
    #ifdef MIR
    ${RIPPLE}
    void main() { float w = ns(vec2(vQ.x * 0.35 + uNow * 0.25, vQ.y * 1.3 + uNow * 1.0)), w2 = ns(vec2(vQ.x * 0.8 - uNow * 0.35, vQ.y * 2.8 - uNow * 0.8)), x = min(1.0, abs(vP.x + (w - 0.5) * 0.7)), a = pow(max(0.0, 1.0 - x), 1.4) * max(0.0, 1.0 - abs(vP.x)) * pow(max(0.0, 1.0 - vP.y), 1.3) * vC.a * (0.15 + 1.0 * smoothstep(0.36, 0.64, w * 0.55 + w2 * 0.45)); gl_FragColor = vec4(vC.rgb * a * 0.7 * smoothstep(0.0, 0.14, vP.y), 0.0); }
    #else
    void main() { float x = abs(vP.x), a = pow(1.0 - x, 1.4) * pow(1.0 - vP.y, 1.3) * vC.a; gl_FragColor = vec4((vC.rgb + vec3(1.0, 0.97, 0.9) * exp(-vP.y * 16.0) * 0.8) * a, a * 0.1); }
    #endif` })), beams = rays(false), beamsM = rays(true);   // beamsM：光束在水面上的倒影
  // 電視牆上的節拍畫面：同心光圈跟著低音往外擴、下面一排音量條，中間寫「2027 新年快樂」
  let wall = null;
  if (ST && ST.led) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 118px "Arial Black", Arial, sans-serif'; x.fillText('2027', 256, 128); x.font = '700 50px "Noto Sans TC", "PingFang TC", sans-serif'; x.fillText('新年快樂', 256, 192); const tx = new THREE.CanvasTexture(c);
    wall = new THREE.Mesh(ST.led.geometry, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uE: E, uM: M, uT: { value: tx }, uOnL: ONL, uCA, uCB, uB: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`uniform sampler2D uE, uT; uniform float uM, uOnL, uB; uniform vec3 uCA, uCB; varying vec2 vU; vec4 snd(float t) { return texture2D(uE, vec2((t * ${FPS.toFixed(1)} + 0.5) / ${nF.toFixed(1)}, 0.5)); }
        void main() { vec2 p = (vU - 0.5) * vec2(2.0, 1.0); float r = length(p), s = snd(uM - r * 0.7).r; vec3 c = mix(uCB, uCA, clamp(r, 0.0, 1.0)) * (0.1 + 0.75 * smoothstep(0.35, 0.95, s)); float i = floor(vU.x * 24.0), h = 0.06 + 0.3 * mix(snd(uM - abs(i - 11.5) * 0.03).g, snd(uM).b, abs(i - 11.5) / 12.0) * (0.55 + 0.45 * sin(i * 12.9 + floor(uM * 6.0) * 1.7)); float bar = step(vU.y, h) * step(0.18, fract(vU.x * 24.0)); c = mix(c, mix(uCA, vec3(1.0), 0.35), bar * 0.8); float t = texture2D(uT, vU).a; c = mix(c, vec3(1.0, 0.96, 0.82), t); gl_FragColor = vec4(c, uOnL); }` }));
    ST.led.updateWorldMatrix(true, false); ST.led.matrixWorld.decompose(wall.position, wall.quaternion, wall.scale); wall.position.add(new V3(0, 0, 0.05).applyQuaternion(wall.quaternion)); }
  for (const [m, o] of [[mirror, 18], [beamsM, 18], [pool, 19], [column, 20], [water, 21], [beams, 22], [wall, 1]]) if (m) { m.frustumCulled = false; m.renderOrder = o; m.visible = false; m.raycast = () => {}; root.add(m); }

  const d = new V3(), col = new THREE.Color(), rot = mk ? new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(mk.matrixWorld)) : new THREE.Quaternion();
  function lights(m) {
    const b = beat(m), low = at(m, 0), mid = at(m, 1), all = at(m, 3), sec = Math.floor(b / 16), pat = sec % 4, mix = sm((b / 16) % 1, 0, 0.06), on = sm(m, 59.5, 62.8) * (1 - sm(m, 168.6, 170.6)), near = 1 - 0.45 * sm(m, 84.6, 87);
    const shape = (o, p) => {   // 回傳 [左右倒多少, 前後倒多少]，單位是弧度
      const w = b * Math.PI; if (o.k === 2) return [o.s * (0.1 + 0.32 * Math.sin(w / 8)) + o.u * (0.7 + 0.35 * Math.sin(w / 4)), 0.5 + 0.18 * Math.sin(w / 8 + o.s)];
      const u = o.k ? o.u * (0.75 + o.i * 0.12) : o.u, ph = o.k ? o.i * 0.8 : o.u * 4;
      if (p === 0) return [u * 0.62 + 0.22 * Math.sin(w / 8), 0.16 * Math.sin(w / 4 + ph)];                         // 一把大扇子左右擺
      if (p === 1) return [u * 0.2 + Math.sin(w / 4 + (Math.round(Math.abs(ph) * 2) % 2) * Math.PI) * 0.5, 0.1];     // 單數、雙數交叉
      if (p === 2) return [-u * 0.5 * Math.cos(w / 4), 0.24 + 0.2 * Math.sin(w / 4)];                                // 往中間合起來，再打開
      return [u * 0.75, 0.3 * Math.sin(w / 4 + ph)];                                                                 // 前後像波浪
    };
    B.forEach((o, i) => { const a = shape(o, (pat + 3) % 4), c = shape(o, pat), x = a[0] + (c[0] - a[0]) * mix, z = a[1] + (c[1] - a[1]) * mix; d.set(Math.tan(clamp(x, -1.25, 1.25)), 1, Math.tan(clamp(z, -1, 1))).normalize().applyQuaternion(rot).multiplyScalar(o.len); aD.setXYZ(i, d.x, d.y, d.z);
      const e = o.k === 2 ? 0.34 * sm(mid, 0.4, 0.95) : (o.k ? 0.2 + 0.32 * all : 0.24 + 0.36 * low); col.copy(uCA.value).lerp(uCB.value, o.k === 2 ? (o.s + 1) / 2 : 0.5 + 0.5 * Math.sin(i * 1.7)); aC.setXYZW(i, col.r, col.g, col.b, e * on * near * ONL.value); }); aD.needsUpdate = aC.needsUpdate = true; return on;
  }
  const pyro = createPyro(K);
  /* 水面上要映出來的光點（reflect.js 來問）：電視牆一大片，加上舞台煙花 */
  const spots = pyro ? [...pyro.spots] : []; if (ST && ST.led) { const p = wall.position.clone(), s = { p, r: 5.2, c: new THREE.Color(), on: () => { if (!beams.visible) return 0; s.c.copy(uCA.value).lerp(uCB.value, 0.35); return 0.5 * ONL.value; } }; spots.push(s); }
  return {
    M, env, pyro, spots, at, beat, DUR, water, mirror, pool, beams, wall, list: [water, column, mirror, pool, beams, beamsM, wall, pyro && pyro.sparks].filter(Boolean),
    hide() { for (const m of this.list) m.visible = false; if (pyro) pyro.hide(); ONW.value = ONL.value = 0; },
    /* 每一格叫一次；m＝配樂第幾秒，fade＝0～1（收場時整個淡掉） */
    step(m, dt, fade) {
      const s = soft ? Math.floor(m / 7) * 7 + 3 : m, p = Math.max(0, Math.floor(m / 15.6)) % PAL.length, k = 1 - Math.exp(-dt * 1.2); M.value = s; uCA.value.lerp(PAL[p][0], k); uCB.value.lerp(PAL[p][1], k); ONW.value = ONL.value = fade;   // 減少動態效果：水柱和燈停在一個姿勢，每 7 秒換一次
      water.visible = column.visible = mirror.visible = pool.visible = m > 27.4 && m < 170.8 && fade > 0; const on = lights(s); beams.visible = beamsM.visible = on > 0 && fade > 0; if (wall) { ONL.value = fade * on; wall.visible = beams.visible; } if (pyro) pyro.step(m, fade);
    },
  };
}
