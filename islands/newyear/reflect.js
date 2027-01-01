/* 全真群島・水面上的光（Steven 2027/1/1：「水舞沒有倒映？」「選擇性啊你」→ 會發光的都要映在水上，不能有的有、有的沒有）
   煙火、水柱、光束、空拍機的倒影各自在自己的檔案裡「照鏡子」畫；這裡畫的是一點一點的光：海上和主島的紅燈籠、每座島的火把、舞台的煙花和電視牆、倒數的數字、會考拱門。
   每一盞燈在水面上的位置照鏡子算（離水面越高，倒影離燈越遠、越靠近你），被波紋切成一段一段。貼在海面上，所以島、橋、竹筏會自然擋住它；被自己的島擋住、實際照不到水的，也就看不到。全部一次畫完。 */
export const RIPPLE = /* glsl */`float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }`;
/* 照鏡子：w（世界座標）→ 倒影在畫面上的位置；遠近用「海面上那一點」，島和橋才擋得住它。q＝海面座標，給波紋用。w 在水面下的不用畫 */
export const mirrorGLSL = (SEA) => /* glsl */`
  const float SY = ${(SEA + 0.05).toFixed(2)};
  vec3 flip(vec3 w) { return vec3(w.x, 2.0 * SY - max(w.y, SY + 0.02), w.z); }
  vec4 onSea(vec4 c, vec3 m, out vec2 q) { vec3 f = cameraPosition + (m - cameraPosition) * (cameraPosition.y - SY) / (cameraPosition.y - m.y); vec4 s = projectionMatrix * viewMatrix * vec4(f, 1.0); vec2 d = normalize(vec2(viewMatrix[0][2], viewMatrix[2][2])); q = vec2(dot(f.xz, vec2(-d.y, d.x)), dot(f.xz, d)); return vec4(c.xy / c.w * s.w, s.zw); }`;
export function createReflect(K) {
  const { THREE, root, base, soft, SEA, lanterns, torches = [], spots } = K, V3 = THREE.Vector3, v = new V3(), L = [];   // L：[位置, 顏色, 半寬, 多亮, 分組]；分組 0＝燈籠、1＝火把、2＝隨時在變的
  for (const [p, s] of lanterns) L.push([p, '#ff5a30', 0.5 * s, 0.95, 0]);
  for (const t of torches) { t.glow.updateWorldMatrix(true, false); L.push([t.glow.getWorldPosition(new V3()), '#ffa54a', 0.62 * Math.sqrt(t.big || 1), 0.8, 1]); }
  const first = L.length; for (const s of spots) L.push([s.p, s.c || '#ffffff', s.r, 0, 2]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4), G = new THREE.InstancedBufferAttribute(new Float32Array(L.length), 1), col = new THREE.Color(); P.setUsage(THREE.DynamicDrawUsage); C.setUsage(THREE.DynamicDrawUsage);
  const set = (i, p, c, r, a) => { P.setXYZW(i, p.x, p.y, p.z, r); col.set(c); C.setXYZW(i, col.r, col.g, col.b, a); }; L.forEach(([p, c, r, a, k], i) => { set(i, p, c, r, a); G.setX(i, k); });
  g.setAttribute('aP', P); g.setAttribute('aC', C); g.setAttribute('aG', G); g.instanceCount = L.length; g.boundingSphere = new THREE.Sphere(new V3(), 1e4);
  const ON = { value: new V3() }, NOW = { value: 0 };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, uniforms: { uNow: NOW, uOn: ON }, vertexShader: /* glsl */`
    attribute vec4 aP, aC; attribute float aG; uniform vec3 uOn; uniform float uNow; varying vec2 vP, vQ; varying vec4 vC; varying float vR;
    void main() {
      float a = aC.a * (aG < 0.5 ? uOn.x : aG < 1.5 ? uOn.y * (0.9 + 0.1 * sin(uNow * 7.0 + aP.x * 3.0)) : uOn.z); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vP = position.xy; vQ = vec2(0.0); vC = vec4(aC.rgb, a); vR = aP.w; if (a < 0.01) return;
      float sy = ${(SEA + 0.04).toFixed(2)}, h = max(0.3, aP.y - sy), ey = max(1.0, cameraPosition.y - sy); vec2 d = cameraPosition.xz - aP.xz; float far = length(d); d /= max(far, 0.01); vec2 n = vec2(-d.y, d.x), c = aP.xz + d * far * h / (h + ey);
      float len = clamp(aP.w * 1.7 + h * 0.32, aP.w, far * 0.3) * (1.0 + 0.6 * smoothstep(1.2, 0.4, ey / far)), wid = aP.w * 1.15; vec2 w = c + n * position.x * wid + d * position.y * len; vQ = vec2(position.x * wid + dot(c, n), position.y * len + aP.x * 1.7); gl_Position = projectionMatrix * viewMatrix * vec4(w.x, sy, w.y, 1.0);
    }`, fragmentShader: /* glsl */`uniform float uNow; varying vec2 vP, vQ; varying vec4 vC; varying float vR; ${RIPPLE}
    void main() { float s = clamp(1.0 / vR, 0.3, 1.5), w = ns(vec2(vQ.x * 0.9 * s + uNow * 0.3, vQ.y * 2.4 * s + uNow * 1.1)), w2 = ns(vec2(vQ.x * 1.9 * s - uNow * 0.4, vQ.y * 4.6 * s - uNow * 0.9)), x = vP.x + (w - 0.5) * 0.8 + (w2 - 0.5) * 0.4, e = max(0.0, 1.0 - x * x), y = 1.0 - vP.y * vP.y, a = e * e * e * y * y * sqrt(max(0.0, 1.0 - vP.x * vP.x)) * (0.22 + 1.0 * smoothstep(0.36, 0.62, w * 0.55 + w2 * 0.45)) * vC.a; gl_FragColor = vec4(vC.rgb * a, a * 0.1); }` }));
  m.frustumCulled = false; m.renderOrder = 18; m.raycast = () => {}; m.visible = false; root.add(m); let was = false;
  return {
    mesh: m, L, first,
    /* night：現在多暗；k：秀開到多少。spots 每一格回報自己多亮、什麼顏色（a＝0 就是沒亮） */
    step(night, k) {
      if (!soft) NOW.value = (performance.now() / 1000) % 3600;
      ON.value.set(night, THREE.MathUtils.smoothstep(night, 0.25, 0.75), Math.min(1, night * 1.2)); m.visible = night > 0.02; if (!m.visible) return; let any = false;
      spots.forEach((s, i) => { const a = s.on ? s.on(k) : 0; if (a > 0.004) any = true; set(first + i, s.p, s.c || '#ffffff', s.r, a); }); if (any || was) P.needsUpdate = C.needsUpdate = true; was = any;
    },
  };
}
