/* 全真群島・新年煙火（Steven 12/31：「主島釋放的煙火最漂亮，其他島嶼同樣也會施放煙火」）。什麼時候演、怎麼倒數在 show.js，這裡只管煙火怎麼畫、怎麼排。
   主島（全真島）是主秀：從三座煙火台升空 → 菊花、牡丹 → 雙環、蓮花 → 金色垂柳 → 無人機表演（drones.js）→ 跟無人機一起收尾齊放。
   其他島：歸零時一座接一座齊放，之後輪流各放一小朵；顏色和樣式每座島固定一種，主島收尾時讓位。
   畫法：每一朵只有一次繪製，火花的飛行全部在顯示卡上算（位置＝時間的公式），程式每一格只改幾個數字。 */
import { createDrones } from './drones.js?v=v261231.3';
export const VER = 'v261231.3';
const SEA = -3.4;

/* 煙火台放在島邊的海上：[角度, 離島中心多遠]。角度照島的邊算（0＝正前方），避開木橋、棧橋、竹筏航線和高架橋；用 newyear/tests/sites.mjs 算好、寫死在這裡 */
export const SITES = /*SITES*/{c1: [50, 10.0], c2: [30, 10.6], c3: [50, 10.0], c4: [50, 10.0], c5: [60, 9.4], c6: [0, 9.4], c7: [50, 10.0], c8: [20, 10.6], c9: [0, 9.4], g1: [50, 7.8], g2: [50, 7.8], g4: [50, 7.8], g5: [50, 7.8], g6: [50, 7.8], g7: [0, 7.2], g8: [50, 7.8], g3: [30, 7.8], dock: [50, 8.2], p2: [50, 7.3], p4: [20, 7.3], p6: [50, 7.3], p8: [50, 8.7], hope: [50, 8.7], yoga: [50, 8.2], newisle: [60, 21.1], zhongyi: [10, 16.9], truth: [60, 12.1], bottle: [50, 7.8], jishi: [60, 16.6], puti: [60, 13.9], fuchen: [50, 14.5], chef: [50, 9.1], touhu: [60, 13.9], stage: [50, 13.6], xinmo: [60, 13.9], xuanguan: [50, 15.1], omg: [60, 15.4]}/*SITES*/;
export const MAIN_SITES = /*MAIN*/[[320, 20.0], [160, 20.0], [40, 20.0]]/*MAIN*/;

/* 每座島自己的顏色和樣式：[樣式, 主色, 副色] */
const STYLE = {
  c1: ['peony', '#ff5a4a', '#ffd76a'], c2: ['heart', '#ff4f86', '#ff9fc0'], c3: ['palm', '#7ee06a', '#ffe58a'], c4: ['ring', '#ffb52e', '#ffdc70'], c5: ['lotus', '#ff7ab4', '#ffb8d8'],
  c6: ['peony', '#38c4ff', '#9be4ff'], c7: ['palm', '#ff9a3d', '#ffd76a'], c8: ['ring', '#5ad1c0', '#9af0dc'], c9: ['peony', '#5fe07a', '#ff6a5a'],
  p2: ['peony', '#ff7ab0', '#8fe0ff'], p4: ['ring', '#b48cff', '#ffe27a'], p6: ['peony', '#ffb03d', '#6ab8ff'], p8: ['palm', '#9be05a', '#fff2a0'],
};
const PALETTE = [['peony', '#ff6a5a', '#ffe08a'], ['ring', '#6ab8ff', '#a8dcff'], ['palm', '#ffb53a', '#ffdc80'], ['peony', '#b98cff', '#ff9be0'], ['ring', '#ff8a5a', '#ffcf80'], ['palm', '#64dcc0', '#a8f5dc']];

export function createFireworks(K) {
  const { THREE, scene, camera, renderer, islands, tops, SND, ping, night, level, target, MOBILE, soft } = K;
  const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0], clamp = THREE.MathUtils.clamp;
  const root = new THREE.Group(); root.name = 'newyear'; root.userData.noMerge = root.userData.noGhibli = true; scene.add(root);

  /* ---------- 形狀：每一種煙火是一把「往哪裡飛」的方向，做成一次畫完的彩帶 ---------- */
  const SEG = 6;
  function ribbon(dirs, seg = SEG) {   // dirs：[x, y, z, 快慢, 顏色混多少, 壽命倍數]
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [];
    for (let i = 0; i <= seg; i++) P.push(i / seg, -1, 0, i / seg, 1, 0);
    for (let i = 0; i < seg; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    // 順序打散：降畫質時只畫前面一半，形狀仍然完整
    const L = dirs.slice(); for (let i = L.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; }
    const D = new Float32Array(L.length * 3), R = new Float32Array(L.length * 4);
    L.forEach((d, i) => { D.set([d[0] * d[3], d[1] * d[3], d[2] * d[3]], i * 3); R.set([Math.random(), d[4], d[5], Math.random()], i * 4); });
    g.setAttribute('aDir', new THREE.InstancedBufferAttribute(D, 3)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(R, 4));
    g.instanceCount = L.length; g.userData.n = L.length; g.boundingSphere = new THREE.Sphere(new V3(), 1e4);
    return g;
  }
  const ball = (n, jit = 0.06, mix = () => 0, life = () => rnd(0.85, 1)) => Array.from({ length: n }, (_, i) => {   // 平均撒在球面上
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963 + rnd(-0.05, 0.05);
    return [Math.cos(a) * r, y, Math.sin(a) * r, 1 - Math.random() * jit, mix(i), life(i)];
  });
  const circle = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));
  const flat = (n, k, tilt) => circle(n, (a) => { const x = Math.cos(a), y = Math.sin(a); return [x, y * Math.cos(tilt), y * Math.sin(tilt), k, 1, 1]; });
  function textDirs(str) {   // 把字變成一顆一顆的火花（寬度 -1～1）
    const c = document.createElement('canvas'); c.width = 400; c.height = 140; const g = c.getContext('2d'), out = [];
    g.font = '900 150px "Arial Black", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(str, 200, 76, 384);
    const px = g.getImageData(0, 0, 400, 140).data, on = (x, y) => x >= 0 && y >= 0 && x < 400 && y < 140 && px[(y * 400 + x) * 4 + 3] > 128;
    for (let y = 0; y < 140; y += 9) for (let x = 0; x < 400; x += 9) if (on(x, y)) out.push([(x - 200) / 200, (70 - y) / 200, rnd(-0.02, 0.02), 1, y / 140, rnd(0.92, 1)]);
    return out;
  }
  const petals = (n, layers) => layers.flatMap(([count, len, wid, off, mix]) => Array.from({ length: count }, (_, k) => {   // 蓮花：一瓣一瓣的輪廓，面向鏡頭
    const a = off + (k - (count - 1) / 2) * (wid * 1.25), out = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), s = u < 0.5 ? u * 2 : 2 - u * 2, side = u < 0.5 ? -1 : 1, w = Math.sin(Math.PI * Math.pow(s, 0.8)) * wid * 0.62 * side, r = len * s, b = a + (s > 0.02 ? w * (1.15 - s * 0.5) : 0); out.push([Math.sin(b) * r, Math.cos(b) * r - 0.34, rnd(-0.05, 0.05), 1, mix * s, rnd(0.9, 1)]); } return out;
  }).flat());
  const GEO = {
    peony: ribbon(ball(150, 0.08, (i) => (i % 3 ? 0 : 1))),
    chrys: ribbon([...ball(150, 0.05, () => 0), ...ball(46, 0.08, () => 1).map((d) => { d[3] *= 0.5; return d; })]),
    willow: ribbon(ball(130, 0.5, () => Math.random() * 0.6, () => rnd(0.7, 1)).map((d) => { d[1] = d[1] * 0.75 + 0.22; return d; }), 9),
    ring: ribbon([...flat(44, 1, 1.05), ...ball(34, 0.1, () => 0).map((d) => { d[3] *= 0.45; return d; })]),
    ring2: ribbon([...flat(58, 1, 1.15), ...flat(46, 0.72, -0.75).map((d) => { d[4] = 0; return d; }), ...ball(50, 0.1, () => 0.5).map((d) => { d[3] *= 0.38; return d; })]),
    palm: ribbon(circle(15, (a, i) => { const u = i % 2 ? 0.35 : 0.75, r = Math.sqrt(1 - u * u); return [Math.cos(a) * r, u, Math.sin(a) * r, rnd(0.88, 1), i % 2, rnd(0.9, 1)]; }), 8),
    heart: ribbon(circle(56, (a) => [(16 * Math.sin(a) ** 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17, rnd(-0.03, 0.03), 1, Math.abs(Math.sin(a)) * 0.4, 1])),
    lotus: ribbon(petals(17, [[9, 1.05, 0.40, 0, 0.15], [7, 0.86, 0.36, 0, 0.6], [4, 0.62, 0.3, 0, 1]])),
    text: ribbon(textDirs('2027'), 3),
    riser: ribbon([[0, 0, 0, 1, 0, -1], ...Array.from({ length: 26 }, () => [rnd(-1, 1), rnd(-1, 0.2), rnd(-1, 1), 1, rnd(0, 1), rnd(0.05, 0.98)])], 8),
  };
  /* 每一種的性格：life 亮幾秒、trail 尾巴幾秒、grav 往下掉、drag 一開始衝多快就停、w 粗細、tw 閃爍、face 面向鏡頭 */
  const KIND = {
    peony: { life: 2.3, trail: 0.34, grav: 2.0, drag: 2.3, w: 0.34, tw: 0.25 },
    chrys: { life: 2.9, trail: 0.75, grav: 2.2, drag: 1.9, w: 0.27, tw: 0.35 },
    willow: { life: 5.0, trail: 1.5, grav: 3.9, drag: 1.7, w: 0.24, tw: 0.75 },
    ring: { life: 2.1, trail: 0.26, grav: 1.5, drag: 2.6, w: 0.36, tw: 0.1, tilt: true },
    ring2: { life: 2.7, trail: 0.3, grav: 1.5, drag: 2.3, w: 0.34, tw: 0.15, tilt: true },
    palm: { life: 2.6, trail: 0.95, grav: 3.4, drag: 1.6, w: 0.42, tw: 0.3 },
    heart: { life: 2.4, trail: 0.2, grav: 1.0, drag: 3.0, w: 0.38, tw: 0.1, face: true },
    lotus: { life: 3.2, trail: 0.16, grav: 0.8, drag: 3.0, w: 0.36, tw: 0.12, face: true },
    text: { life: 4.2, trail: 0.12, grav: 0.35, drag: 3.6, w: 0.46, tw: 0.2, face: true },
  };

  /* ---------- 著色器 ---------- */
  const NOW = { value: 0 }, DAY = { value: 0 }, RES = { value: new THREE.Vector2(1, 1) }, PXR = { value: 1 };
  const VERT = /* glsl */`
    attribute vec3 aDir; attribute vec4 aRnd;
    uniform vec3 uO, uL; uniform mat3 uB; uniform float uR, uT, uLife, uTrail, uGrav, uDrag, uW, uTw, uAl, uMir, uRise, uNow, uPxr, uDay, uSc; uniform vec2 uRes;
    varying float vS, vX, vA, vMix, vHeat; varying float vWx;
    vec3 at(float t) {
      float e = (1.0 - exp(-uDrag * t));
      return uO + uB * aDir * uR * e - vec3(0.0, uGrav * uSc * (t - e / uDrag), 0.0);
    }
    vec3 climb(float t) {   // 升空：越高越慢，微微搖晃
      float k = clamp(t / uRise, 0.0, 1.0), e = 1.0 - (1.0 - k) * (1.0 - k);
      vec3 p = vec3(mix(uL.xz, uO.xz, pow(e, 2.2)), mix(uL.y, uO.y, e)).xzy; float q = sin(k * 19.0) * 0.14 * k * (1.0 - k) * 4.0; return p + vec3(q, 0.0, q * 0.6);
    }
    vec3 mirror(vec3 p) { if (uMir < 0.5) return p; p.y = 2.0 * (${SEA.toFixed(2)}) - p.y; return p; }
    void main() {
      float s = position.x, T = uT, a = 1.0, wid = uW; vec3 p, q;
      #ifdef RISER
        if (aRnd.z < 0.0) { float t = min(T, uRise), tr = 0.42 * min(1.0, T / 0.42); p = climb(max(0.0, t - s * tr)); q = climb(max(0.0, t - s * tr - 0.02)); a = pow(1.0 - s, 1.4) * smoothstep(uRise + 0.12, uRise - 0.05, T); vHeat = 1.0 - s; }
        else { float t0 = aRnd.z * uRise, d = T - t0; vec3 b = climb(t0); float d1 = max(0.0, d - s * 0.12), l = 0.45 + aRnd.x * 0.4; p = b + aDir * 0.9 * uSc * d1 - vec3(0.0, 2.4 * uSc * d1 * d1, 0.0); q = p + vec3(0.0, 0.05, 0.0); a = step(0.0, d) * max(0.0, 1.0 - d / l) * 0.75 * (1.0 - s); wid *= 0.6; vHeat = 0.35; }
        vMix = aRnd.y;
      #else
        float life = uLife * aRnd.z, t = max(0.0, T - s * min(uTrail, T * 0.8));
        p = at(t); q = at(max(0.0, t - 0.03) );
        if (s > 0.99) q = at(max(0.0, t - 0.06));
        float fade = 1.0 - smoothstep(0.5 * life, life, T);
        float tw = 1.0 - uTw * smoothstep(0.35, 0.8, T / life) * step(0.45, fract(sin(floor(uNow * 9.0 + aRnd.x * 37.0) * 12.9898 + aRnd.w * 78.233) * 43758.5453));   // 尾聲一顆一顆慢慢眨，不是整片閃
        a = fade * tw * pow(1.0 - s, 1.25) * smoothstep(0.0, 0.1, T);
        vMix = clamp(aRnd.y * 0.75 + smoothstep(0.25, 0.8, T / life) * 0.45, 0.0, 1.0); vHeat = exp(-T * 2.2) * 0.9 + (1.0 - s) * 0.28;
      #endif
      vec3 m0 = mirror(p), m1 = mirror(q);
      vec4 c0 = projectionMatrix * viewMatrix * vec4(m0, 1.0), c1 = projectionMatrix * viewMatrix * vec4(m1, 1.0);
      vec2 asp = vec2(uRes.x / uRes.y, 1.0), d2 = (c0.xy / c0.w - c1.xy / c1.w) * asp; float L = length(d2);
      vec2 dir = L > 1e-5 ? d2 / L : vec2(0.0, 1.0), nor = vec2(-dir.y, dir.x);
      float px = max(wid * uSc * projectionMatrix[1][1] / c0.w * uRes.y * 0.5, 1.15 * uPxr); // 核心半寬（像素），太遠也看得到
      px *= mix(1.0, 0.55, s); if (uMir > 0.5) px *= 1.8;
      vec2 off = nor * position.y * px * 3.0; if (s < 0.01) off += dir * px * 1.6;   // 光暈是核心的三倍寬
      c0.xy += off / (uRes * 0.5) * c0.w;
      if (c0.w < 2.0) a = 0.0;
      a *= uAl; vWx = 0.0;
      if (uMir > 0.5) {   // 倒影：畫在「看過去剛好落在海面上」的那一點，島會自然擋住它
        vec3 cam = cameraPosition, r = m0 - cam; float k = (${(SEA + 0.03).toFixed(2)} - cam.y) / r.y; vec3 h = cam + r * k; vec4 ch = projectionMatrix * viewMatrix * vec4(h, 1.0);
        float rip = sin(h.z * 2.1 + h.x * 0.7 + uNow * 1.7) * 0.6 + sin(h.z * 4.7 - h.x * 1.3 - uNow * 2.3) * 0.4;
        c0.x += rip * 5.0 * uPxr / (uRes.x * 0.5) * c0.w; c0.z = ch.z / ch.w * c0.w; a *= (0.62 + 0.38 * rip) * 0.24; vWx = 1.0;
      }
      vS = s; vX = position.y; vA = a; gl_Position = a <= 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : c0;
    }`;
  const FRAG = /* glsl */`
    uniform vec3 uC1, uC2; uniform float uDay, uGain; varying float vS, vX, vA, vMix, vHeat, vWx;
    void main() {
      float x = abs(vX) * 3.0, core = smoothstep(1.25, 0.55, x), halo = exp(-x * x * 0.55) * 0.34 * (1.0 - uDay);
      vec3 c = mix(uC1, uC2, vMix);
      float hot = smoothstep(0.75, 0.0, x) * vHeat;
      vec3 night = (c * (core * 1.35 + halo * 1.15) + vec3(1.0, 0.93, 0.8) * hot * 0.75) * vA * uGain;
      float a = clamp((core + smoothstep(3.0, 0.6, x) * 0.28) * vA * 1.15, 0.0, 1.0);
      vec3 dayc = c * 1.08 * a;
      gl_FragColor = vec4(mix(night, dayc, uDay), mix(core * vA * 0.8, a, uDay));   // 晚上也遮住一點後面的海，顏色才不會被藍色洗淡
    }`;
  const base = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false, toneMapped: false };
  const uni = (o) => ({ uO: { value: new V3() }, uL: { value: new V3() }, uB: { value: new THREE.Matrix3() }, uR: { value: 1 }, uT: { value: 0 }, uLife: { value: 1 }, uTrail: { value: 0.3 }, uGrav: { value: 1 }, uDrag: { value: 2 }, uW: { value: 0.3 }, uTw: { value: 0 }, uMir: { value: 0 }, uRise: { value: 1 }, uSc: { value: 1 }, uGain: { value: 1 }, uAl: { value: 1 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uNow: NOW, uDay: DAY, uRes: RES, uPxr: PXR, ...o });
  const GLOW_V = `uniform vec3 uO; uniform float uR; varying vec2 vP; varying vec3 vW; void main() { vP = position.xy; vec3 w = vec3(uO.x + position.x * uR, ${(SEA + 0.05).toFixed(2)}, uO.z + position.y * uR); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
  const GLOW_F = `uniform vec3 uC1; uniform float uA, uNow; varying vec2 vP; varying vec3 vW; void main() { float r = length(vP), g = pow(max(0.0, 1.0 - r), 2.0); float rip = 0.72 + 0.28 * sin(vW.z * 1.9 + sin(vW.x * 0.8 + uNow) * 1.4 + uNow * 1.6); gl_FragColor = vec4(uC1 * g * rip * uA, 0.0); }`;
  const quad = new THREE.PlaneGeometry(2, 2);

  /* ---------- 一格一格重複使用，不會越放越多 ---------- */
  const SLOTS = [], N_SLOT = MOBILE ? 36 : 44;
  for (let i = 0; i < N_SLOT; i++) {
    const u = uni({}), um = { ...u, uMir: { value: 1 } }, ur = uni({}), urm = { ...ur, uMir: { value: 1 } };
    const mk = (geo, uniforms, defines, order) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, uniforms, vertexShader: VERT, fragmentShader: FRAG, defines })); m.frustumCulled = false; m.visible = false; m.renderOrder = order; m.raycast = () => {}; root.add(m); return m; };
    const s = { u, ur, burst: mk(GEO.peony, u, {}, 21), mir: mk(GEO.peony, um, {}, 20), riser: mk(GEO.riser, ur, { RISER: 1 }, 21), rmir: mk(GEO.riser, urm, { RISER: 1 }, 20), on: false };
    const ug = { uO: u.uO, uR: { value: 1 }, uC1: u.uC1, uA: { value: 0 }, uNow: NOW };
    s.glow = new THREE.Mesh(quad, new THREE.ShaderMaterial({ ...base, uniforms: ug, vertexShader: GLOW_V, fragmentShader: GLOW_F })); s.glow.frustumCulled = false; s.glow.visible = false; s.glow.renderOrder = 19; s.glow.raycast = () => {}; s.ug = ug; root.add(s.glow);
    SLOTS.push(s);
  }

  /* ---------- 煙火台：海上的小木筏，擺三根花炮筒、掛一顆紅燈籠；每座島一座，主島三座 ---------- */
  const PADS = {}, up = new V3(0, 1, 0);
  const padAt = (isl, deg, far) => { const a = (deg * Math.PI) / 180; return new V3(isl.x + Math.sin(a) * far, SEA, isl.z + Math.cos(a) * far); };
  for (const [k, isl] of Object.entries(islands)) if (k !== 'temple' && SITES[k]) PADS[k] = padAt(isl, ...SITES[k]);
  const MAIN = MAIN_SITES.map(([d, f]) => padAt(islands.temple, d, f));
  {
    const all = [...Object.values(PADS).map((p) => [p, 1]), ...MAIN.map((p) => [p, 1.75])], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
    const put = (geo, mat, spots, shadow = true) => { const im = new THREE.InstancedMesh(geo, mat, all.length * spots.length); let n = 0; for (const [p, s] of all) { const yaw = p.x * 1.3 + p.z; for (const [x, y, z, sx, sy, sz, rx = 0, rz = 0] of spots) { const c = Math.cos(yaw), d = Math.sin(yaw); Q.setFromEuler(E.set(rx, yaw, rz, 'YXZ')); M.compose(new V3(p.x + (x * c + z * d) * s, p.y + y * s, p.z + (z * c - x * d) * s), Q, new V3(sx * s, sy * s, sz * s)); im.setMatrixAt(n++, M); } } im.castShadow = false; im.receiveShadow = shadow; im.raycast = () => {}; im.computeBoundingSphere(); root.add(im); return im; };
    const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
    put(box, lam('#a9754a'), [[-0.62, 0.16, 0, 0.56, 0.24, 1.9], [0, 0.16, 0, 0.56, 0.24, 1.9], [0.62, 0.16, 0, 0.56, 0.24, 1.9]]);
    put(cyl, lam('#c8362e'), [[-0.5, 0.68, 0.2, 0.34, 0.86, 0.34, 0, 0.14], [0, 0.74, 0.2, 0.38, 0.98, 0.38], [0.5, 0.68, 0.2, 0.34, 0.86, 0.34, 0, -0.14]]);
    put(cyl, lam('#ffcf5a'), [[-0.5, 0.6, 0.2, 0.37, 0.12, 0.37, 0, 0.14], [0, 0.66, 0.2, 0.41, 0.12, 0.41], [0.5, 0.6, 0.2, 0.37, 0.12, 0.37, 0, -0.14]]);
    put(cyl, lam('#7a5236'), [[0, 1.15, -0.72, 0.09, 1.9, 0.09]]);
  }

  /* ---------- 紅燈籠：繞著主島掛一圈；白天看得到紅紅的年味，晚上亮起來 ---------- */
  const lanternM = new THREE.MeshLambertMaterial({ color: '#d8322a', emissive: '#ff3a1c', emissiveIntensity: 0.12 }), capM = new THREE.MeshLambertMaterial({ color: '#ffcf5a', emissive: '#c07a10', emissiveIntensity: 0.1 });
  const lanterns = [];
  {
    const T = islands.temple, R = T.R - 0.55, POST = 4.3, corner = (k) => { const a = Math.PI / 6 + (k * Math.PI) / 3; return new V3(T.x + Math.sin(a) * R, 0, T.z + Math.cos(a) * R); };
    const posts = [], ropes = [];
    for (let k = 0; k < 6; k++) { const a = corner(k), b = corner(k + 1); posts.push(a);
      const pt = (u) => new V3().lerpVectors(a, b, u).setY(POST - Math.sin(Math.PI * u) * 0.75); for (let i = 0; i < 12; i++) ropes.push([pt(i / 12), pt((i + 1) / 12)]);
      for (let i = 1; i <= 7; i++) lanterns.push([pt(i / 8).add(new V3(0, -0.62, 0)), 1]); }
    for (const p of Object.values(PADS)) lanterns.push([p.clone().add(new V3(0, 2.35, 0)).add(new V3(-0.72 * Math.sin(p.x * 1.3 + p.z), 0, -0.72 * Math.cos(p.x * 1.3 + p.z))), 1.15]);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new V3(1, 1, 1);
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, POST + 0.1, 8), new THREE.MeshLambertMaterial({ color: '#b8402f' }), 6); posts.forEach((p, i) => post.setMatrixAt(i, M.compose(p.clone().setY(POST / 2), Q, one)));
    const rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 4), new THREE.MeshLambertMaterial({ color: '#7a5236' }), ropes.length); ropes.forEach(([a, b], i) => { const d = b.clone().sub(a), l = d.length(); rope.setMatrixAt(i, M.compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.normalize()), new V3(1, l, 1))); });
    const body = new THREE.InstancedMesh(new THREE.SphereGeometry(0.46, 10, 6).scale(1, 0.86, 1), lanternM, lanterns.length), cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.92, 8), capM, lanterns.length);
    lanterns.forEach(([p, s], i) => { M.compose(p, Q, new V3(s, s, s)); body.setMatrixAt(i, M); cap.setMatrixAt(i, M); });
    for (const o of [post, rope, body, cap]) { o.raycast = () => {}; o.computeBoundingSphere(); root.add(o); }
  }

  /* ---------- 施放 ---------- */
  let clk = 0;
  const glow = { k: 0, c: new THREE.Color('#ffd9a0') }, tmp = new V3(), tmp2 = new V3(), right = new V3(), upv = new V3(), fwd = new V3();
  const scrY = (p) => (1 - tmp2.copy(p).project(camera).y) / 2, scrX = (p) => (tmp2.copy(p).project(camera).x + 1) / 2;
  const inView = (p, pad = 0.08) => { tmp2.copy(p).project(camera); return tmp2.z < 1 && Math.abs(tmp2.x) < 1 + pad && tmp2.y > -1.1 && tmp2.y < 1.25; };
  const zoom = () => clamp(camera.position.distanceTo(target) / 200, 0.42, 1);   // 拉近看一座島時，煙火跟著小一點、低一點，才留在畫面裡
  function shoot(from, to, kind, c1, c2, R, { rise = 1.5, gain = 1, big = false, loud = 0.5 } = {}) {
    const s = SLOTS.find((q) => !q.on); if (!s) return null; if (soft) rise = 0;
    if (camera.position.distanceTo(to) < R * 1.7 + 4) return null;   // 搭熱氣球、筋斗雲經過時，不在臉前面炸開
    for (const [o, r, top, h] of K.movers) {   // 會移動的瞭望氣球、筋斗雲：小煙火改放別座島，主島的往旁邊讓
      const p = o.position; if (!o.visible || to.y - R > p.y + top || to.y + R < p.y - h) continue; const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), need = R + r; if (d >= need) continue; if (!big) return null; to.x += (dx / (d || 1)) * (need - d); to.z += (dz / (d || 1)) * (need - d); }
    const k = KIND[kind], z = zoom(), { u, ur } = s;
    s.on = true; s.kind = kind; s.big = big; s.t0 = clk; s.rise = rise; s.popped = false; s.loud = loud; s.R = R; s.from = from.clone().setY(SEA + 1.4); s.to = to.clone(); s.life = k.life;
    u.uO.value.copy(to); u.uR.value = R; u.uLife.value = k.life; u.uTrail.value = k.trail; u.uGrav.value = k.grav; u.uDrag.value = k.drag; u.uW.value = k.w * (big ? 1.15 : 0.8); u.uTw.value = k.tw; u.uSc.value = big ? z : z * 0.62; u.uGain.value = gain;
    u.uC1.value.set(c1); u.uC2.value.set(c2); s.ug.uR.value = R * 2.1; s.gain = gain;
    if (k.face) { camera.matrixWorld.extractBasis(right, upv, fwd); u.uB.value.set(right.x, upv.x, fwd.x, right.y, upv.y, fwd.y, right.z, upv.z, fwd.z); }
    else { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(k.tilt ? rnd(-0.35, 0.35) : 0, rnd(0, 6.28), k.tilt ? rnd(-0.6, 0.6) : 0)); u.uB.value.setFromMatrix4(e); }
    ur.uO.value.copy(to); ur.uL.value.copy(s.from); ur.uRise.value = rise; ur.uW.value = big ? 0.36 : 0.24; ur.uSc.value = z; ur.uGain.value = big ? 1 : 0.8; ur.uC1.value.set('#ffb648'); ur.uC2.value.set('#ff7a3a');
    s.burst.geometry = s.mir.geometry = GEO[kind];
    sndRise(s); return s;
  }
  /* 畫面上空出來的地方：品牌卡、右上角按鈕、資訊卡沒擋到，又在全真島附近的那一塊（像素）。煙火和無人機都排在這裡，手機才不會被卡片切掉一半 */
  let box = { l: 0, r: 100, t: 0, b: 100 }, boxAt = -9;
  function free() {
    if (clk - boxAt < 0.4 && clk >= boxAt) return box; boxAt = clk;
    const W = innerWidth, H = innerHeight, tall = H > W, b = K.brand.getBoundingClientRect(), hid = document.documentElement.classList.contains('ny-show'), T = islands.temple, sy = scrY(tmp.set(T.x, 11, T.z)) * H, shown = !hid && b.width > 0; let l = 6, r = W - 6, t = 8;
    if (hid) t = tall ? 58 : 14; else if (tall) t = shown ? b.bottom + 6 : 60; else { if (shown && b.right > W * 0.34) l = b.right + 8; t = H < 500 ? 62 : 56; }
    const p = hid || K.panel.hidden ? null : K.panel.getBoundingClientRect(); if (p && p.width) { if (p.left > W * 0.4 && p.top < H * 0.5) r = Math.min(r, p.left - 8); }
    let bot = clamp(sy - 30, t + (tall ? 130 : H * 0.36), H * 0.62); if (p && p.width && p.left < W * 0.4) bot = Math.min(bot, Math.max(p.top - 8, t + 110));
    return (box = { l, r, t, b: bot });
  }
  /* 畫面上的一點 → 天空中的位置：原則上就在全真島上空那麼遠；太低的話沿著視線往鏡頭這邊拉，保證比 lo 高，不會穿過屋頂和人偶 */
  function sky(px, py, lo) {
    const T = islands.temple; camera.matrixWorld.extractBasis(right, upv, fwd); const d0 = -tmp.set(T.x, 6, T.z).sub(camera.position).dot(fwd);
    const dir = new V3((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position); dir.divideScalar(-dir.dot(fwd)); let d = d0;
    if (camera.position.y + dir.y * d < lo) d = dir.y < -1e-4 ? (lo - camera.position.y) / dir.y : d0;
    return d < d0 * 0.3 || d0 < 5 ? null : { p: camera.position.clone().addScaledVector(dir, d), wpp: (2 * Math.tan((camera.fov * Math.PI) / 360) * d) / innerHeight };
  }
  const templeSeen = () => { const T = islands.temple; tmp2.set(T.x, 8, T.z).project(camera); return tmp2.z < 1 && Math.abs(tmp2.x) < 1.15 && tmp2.y > -1.1 && tmp2.y < 1.2; };
  const midX = (half) => { const f = free(), T = islands.temple; return clamp(scrX(tmp.set(T.x, 11, T.z)) * innerWidth, Math.min((f.l + f.r) / 2, f.l + half), Math.max((f.l + f.r) / 2, f.r - half)); };
  // 其他島用：往上找一個開花的高度，不低於 lo，整朵盡量留在畫面裡
  function fitY(x, z, lo, hi, R) { for (let h = hi; h > lo; h -= 1.5) if (scrY(tmp.set(x, h + R * 0.95, z)) > 0.03) return h; return lo; }

  const GOLD = '#ffb93c', RED = '#ff3d2e', HOT = '#ffd35c';
  const RICH = [['#ff3322', '#ffb833'], ['#ff9d1e', '#ffe08a'], ['#ff3f8e', '#ffb3d1'], ['#2fa8ff', '#a6e4ff'], ['#8a5cff', '#ff9be8'], ['#22d98a', '#ffe070']];
  function main(kind, side, hk, rk, cols, o = {}) {   // side -1～1：左右；hk 0～1：高低；rk：大小（1＝主島最大的一朵）
    const T = islands.temple, f = free(), bh = f.b - f.t, bw = f.r - f.l, full = Math.min(bh * (drone.key === 'boat' ? 0.4 : 0.56), bw * 0.3, innerHeight * (innerHeight > innerWidth ? 0.16 : 0.21) + 20); let R = full * rk, spot = null;
    if (templeSeen()) { const px = midX(full * 1.05) + side * Math.min(bw / 2 - full * 0.8, full * 1.35), top = f.t + R * (kind === 'text' ? 0.4 : 0.92), fb = drone.key === 'boat' ? f.t + bh * 0.56 : f.b, low = Math.max(top, fb - R * (kind === 'willow' ? 1.1 : 0.75)), py = low + (top - low) * hk;
      for (let i = 0; i < 3 && !(spot && spot.ok); i++) { const w = spot ? spot.wpp : 0.3, s = sky(px, py, 12 + R * w * (kind === 'willow' ? 1.25 : 0.95)); if (!s) break; spot = { ...s, ok: i > 0 }; } }
    const to = spot ? spot.p : new V3(T.x + side * 14, 46, T.z), RW = spot ? R * spot.wpp : 20 * rk;
    let best = MAIN[0], bd = 1e9; for (const p of MAIN) { const d = Math.hypot(p.x - to.x, p.z - to.z) + Math.random() * 6; if (d < bd) { bd = d; best = p; } }
    return shoot(best, to, kind, cols[0], cols[1], RW, { big: true, rise: 1.55, loud: 0.8, ...o });
  }
  /* 主秀前段：[第幾秒, 做什麼] */
  function acts(at, t0) {
    const c = () => pick(RICH), m = (t, f) => at(t0 + t, f);
    // 一、開場：大菊花、兩朵牡丹，一朵一朵看清楚
    m(0, () => main('chrys', 0, 0.8, 1, [RED, '#ffc23a']));
    m(1.9, () => main('peony', -0.85, 0.4, 0.74, c())); m(2.6, () => main('peony', 0.85, 0.7, 0.74, c()));
    // 二、花樣：雙環、蓮花
    m(4.4, () => main('ring2', 0.55, 0.65, 0.85, ['#38b2ff', '#ffc845'])); m(5.6, () => main('lotus', -0.3, 0.5, 0.98, ['#ff4f9a', '#ffd9ea']));
    // 三、垂柳：金色慢慢落下，光快落完時無人機起飛
    m(7.9, () => main('willow', 0, 1, 1, [GOLD, HOT])); m(8.7, () => main('willow', -0.9, 0.8, 0.8, [GOLD, HOT])); m(9.2, () => main('willow', 0.9, 0.9, 0.8, [GOLD, HOT]));
  }
  let queue = [], finaleUntil = -1, rota = false, live = false, over = false;
  function finale() {
    const q = (t, f) => queue.push([clk + t, f]), c = () => pick(RICH); finaleUntil = clk + 9;
    [[0, -1], [0.4, 1], [0.8, -0.5], [1.2, 0.5], [1.6, 0]].forEach(([t, s], i) => q(t, () => main(i % 2 ? 'peony' : 'chrys', s, 0.45 + (i % 3) * 0.27, 0.66, c(), { rise: 1.3 })));
    [[2.7, -0.85], [3.1, 0.85]].forEach(([t, s]) => q(t, () => main('ring2', s, 0.75, 0.7, c(), { rise: 1.3 })));
    [[3.9, -0.7], [4.3, 0.7], [5.8, 0]].forEach(([t, s], i) => q(t, () => main('willow', s, i === 2 ? 1 : 0.85, i === 2 ? 1.08 : 0.85, [GOLD, HOT], { rise: 1.4, loud: i === 2 ? 1 : 0.7 })));
  }
  /* ---------- 無人機 ---------- */
  const drone = createDrones({ soft, MOBILE, THREE, root, base, NOW, DAY, RES, PXR, SEA }); let dc = [0, 0], db = null;
  function droneBox() { const f = free(), w = Math.min(f.r - f.l, (f.b - f.t) * 2.1, 760), h = f.b - f.t, x = midX(w / 2), y = (f.t + f.b) / 2; let s = sky(x, y, 14); for (let i = 0; i < 2 && s; i++) s = sky(x, y, 13 + h * 0.5 * s.wpp * upv.y); if (s) { dc = [x, y]; db = { c: s.p, wpp: s.wpp, w, h }; } return db; }
  function chime(k) { if (!sndOk() || sound.playing) return; const t = SND.ctx.currentTime + 0.03; ({ year: [523, 659, 784, 1047], temple: [392, 523, 659, 784], friends: [587, 740, 880, 1175], boat: [523, 784, 1047, 1319] })[k].forEach((f, i) => ping(t + i * 0.13, sound.out(), f, 0.07, 1.1)); }   // 隊形排好時，輕輕四個音（有配樂時就不用，配樂那一刻自己會推上去）
  const ring = Object.keys(PADS).sort((a, b) => Math.atan2(PADS[a].x, PADS[a].z) - Math.atan2(PADS[b].x, PADS[b].z)); let ringI = (Math.random() * ring.length) | 0, nextSmall = 0;
  function small(key) {   // 其他島：一座島一朵，小小的、低低的
    const isl = islands[key], pad = PADS[key], st = STYLE[key] || PALETTE[ring.indexOf(key) % PALETTE.length], z = zoom(), R = (camera.aspect < 0.8 ? 7.4 : 6.2) * z * (0.8 + isl.R / 40), top = (tops[key] || 6);
    const lo = top + R * 0.95 + 1.5, y = fitY(isl.x, isl.z, lo, lo + rnd(1, 5) * z, R);
    return shoot(pad, new V3(isl.x + (pad.x - isl.x) * 0.22 + rnd(-1, 1), y, isl.z + (pad.z - isl.z) * 0.22 + rnd(-1, 1)), st[0], st[1], st[2], R, { rise: 1.15, gain: 0.8, loud: 0.22 });
  }
  function nextVisible() { for (let i = 0; i < ring.length; i++) { ringI = (ringI + 1) % ring.length; const k = ring[ringI], isl = islands[k]; if (inView(tmp.set(isl.x, 12, isl.z), -0.02)) return k; } return null; }

  /* ---------- 聲音：煙火聲跟著「音效」開關、配樂跟著「輕音樂」開關。
     Steven 12/31：「煙火不是會有一些比較震撼的音效？」「搭配的音樂通常也會像史詩級的那種交響樂」
     煙火聲不走群島的音效音量（那條會隨鏡頭拉遠變小，看秀時只剩三分之一），自己有一條；聲音檔和配樂都是 sound/make.py 自己合成的。 ---------- */
  const FX = { boomA: [0.05, 2.6], boomB: [2.75, 2.9], boomC: [5.75, 2.3], huge: [8.15, 4.2], pop1: [12.45, 1.1], pop2: [13.65, 1.0], crackle: [14.75, 2.6], sizzle: [17.45, 4.4], up1: [21.95, 1.5], up2: [23.55, 1.5] };
  const sound = (() => {
    const A = { dip: 0, fx: null, score: null, raw: {}, playing: null, off: 0 }; let asked = false, wired = null, sfxG, musG, from = -1;
    const live = () => SND.ctx && SND.ctx.state === 'running' && !document.hidden;
    function wire() { if (wired === SND.ctx) return; wired = SND.ctx; const c = SND.ctx, lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(c.destination); sfxG = c.createGain(); musG = c.createGain(); sfxG.gain.value = musG.gain.value = 0; sfxG.connect(lim); musG.connect(lim); }
    function decode() { for (const k of ['fx', 'score']) if (A.raw[k] && !A[k]) { const b = A.raw[k]; A.raw[k] = null; const p = SND.ctx.decodeAudioData(b, (d) => { A[k] = d; }, () => {}); if (p && p.catch) p.catch(() => {}); } }
    return {
      A, live, get playing() { return !!A.playing && SND.music; }, out() { wire(); return sfxG; },
      load() { if (asked) return; asked = true; for (const k of ['fx', 'score']) fetch(new URL(`./sound/${k}.mp3?v=${VER}`, import.meta.url)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => { A.raw[k] = b; }).catch(() => { asked = false; }); },   // 抓不到就安靜地演，下一場再試一次
      /* 每一格叫一次；t＝配樂應該播到第幾秒（0＝數到 10 那一刻），1000＝演完、讓尾音自己收，null＝沒在演 */
      sync(t) {
        if (!live()) { from = -1; return; } wire(); decode(); const c = SND.ctx, now = c.currentTime; if (from < 0) from = now;
        sfxG.gain.setTargetAtTime(SND.sfx ? 0.95 * clamp((now - from) / 1.2 + 0.35, 0, 1) : 0, now, 0.08); musG.gain.setTargetAtTime(t !== null && SND.music ? 0.5 * (now < A.dip ? 0.5 : 1) : 0, now, t === null ? 0.35 : now < A.dip ? 0.03 : 0.28);
        if (A.playing) { const at = now - A.off; if (t === null) { const s = A.playing; A.playing = null; s.onended = null; s.stop(now + 1.4); } else if (t < 900 && Math.abs(at - t) > 0.3) { const s = A.playing; A.playing = null; s.onended = null; s.stop(now + 0.03); } }   // 畫面卡住過、差太多才重新對時
        if (!A.playing && A.score && t !== null && t > -0.5 && t < A.score.duration - 3) { const s = c.createBufferSource(); s.buffer = A.score; s.connect(musG); s.onended = () => { if (A.playing === s) A.playing = null; }; if (t >= 0) s.start(now + 0.02, t + 0.02); else s.start(now - t); A.playing = s; A.off = now - t; }
      },
      duck(wait, len) { if (live()) A.dip = Math.max(A.dip, SND.ctx.currentTime + wait + len); },   // 主島那一聲轟下來時，音樂讓開半秒，才有震撼感
      fx(name, x, g = 1, wait = 0, rate = 1) { if (!live() || !SND.sfx || !A.fx) return false; wire(); const c = SND.ctx, s = c.createBufferSource(), v = c.createGain(), [a, d] = FX[name]; s.buffer = A.fx; s.playbackRate.value = rate; v.gain.value = g; s.connect(v); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp((x - 0.5) * 1.3, -0.65, 0.65); v.connect(p).connect(sfxG); } else v.connect(sfxG); s.start(c.currentTime + 0.02 + wait, a, d); A.n = (A.n || 0) + 1; return true; },
    };
  })();
  let lastBoom = -9, lastPop = -9, bi = 0;
  const sndOk = () => sound.live() && SND.sfx;
  function sndRise(s) { if (s.big && s.rise) sound.fx(Math.random() < 0.5 ? 'up1' : 'up2', scrX(s.to), 0.34, 0, 1.5 / s.rise); }   // 咻──（主島才有）
  function sndBoom(s) {   // 主島：轟──，再劈里啪啦；其他島：遠遠的砰。光先到、聲音慢一點點到
    const x = scrX(s.to), far = s.big ? 0.14 : 0.24;
    if (!s.big) { if (clk - lastPop < 0.09) return; lastPop = clk; sound.fx(Math.random() < 0.5 ? 'pop1' : 'pop2', x, 0.45 + s.loud * 0.5, far, rnd(0.88, 1.14)); return; }
    if (clk - lastBoom < 0.12) return; lastBoom = clk; const huge = s.loud >= 1 || s.kind === 'willow'; sound.fx(huge ? 'huge' : ['boomA', 'boomB', 'boomC'][bi++ % 3], x, huge ? 1 : 0.78 + s.loud * 0.2, far, rnd(0.94, 1.06)); sound.duck(far, huge ? 0.7 : 0.4);
    if (s.kind === 'willow') sound.fx('sizzle', x, 0.42, 0.7, rnd(0.95, 1.05)); else if (s.kind === 'chrys' || s.kind === 'ring2') sound.fx('crackle', x, 0.42, 0.55, rnd(0.92, 1.1));
  }

  /* 各島齊放：從全真島旁邊往外，一座接一座，1.6 秒內全部升空 */
  function salvo(half = -1) {
    const L = ring.filter((k, i) => (half < 0 || i % 2 === half) && inView(tmp.set(islands[k].x, 12, islands[k].z), -0.02)).map((k) => [Math.hypot(islands[k].x, islands[k].z), k]).sort((a, b) => a[0] - b[0]).slice(0, N_SLOT - 8), far = L.length ? L.at(-1)[0] : 1;
    for (const [d, k] of L) queue.push([clk + (d / far) * 1.6 + rnd(0, 0.12), () => small(k)]);
  }
  /* 一場的節目表；at(第幾秒, 做什麼) 由 show.js 計時，回傳總共幾秒 */
  const DRONE = 12.2;   // 無人機第幾秒起飛；跟配樂對齊（見 drones.js 的 SHOW 和 sound/make.py）
  function script(at) {
    if (soft) {   // 減少動態效果：煙火和隊形都是靜靜地淡入、淡出，沒有升空和飛行
      at(0.2, () => main('chrys', 0, 0.8, 1, [RED, '#ffc23a'])); ring.filter((k) => inView(tmp.set(islands[k].x, 12, islands[k].z), -0.02)).forEach((k, i) => at(0.2 + (i % 3) * 5.4, () => small(k)));
      at(5.6, () => main('lotus', 0, 0.6, 1, ['#ff4f9a', '#ffd9ea'])); at(11, () => drone.start(camera, droneBox(), MAIN)); return 11 + drone.total;
    }
    at(0, () => salvo()); at(2.6, () => salvo(0)); at(4.2, () => { rota = true; nextSmall = clk + 0.4; }); acts(at, 1.4);
    at(DRONE, () => { const b = droneBox(); if (b && templeSeen()) drone.start(camera, b, MAIN); }); at(32.7, finale);   // 使用者把鏡頭轉到看不見主島時，沒有無人機也照樣收尾
    at(DRONE + drone.total - 3, () => { rota = false; });   // 最後 3 秒不再放新的，天亮時天空是乾淨的
    return DRONE + drone.total;
  }

  /* ---------- 手機順不順：演出中每 2 秒量一次，不到 38 格就少畫一點（先拿掉倒影，再減火花），不動群島本身的畫質 ---------- */
  let own = 0, mT = 0, mN = 0;
  function gauge(raw) { if (raw > 0.4) { mT = mN = 0; return; } mT += raw; mN++; if (mT < 2) return; if (mN / mT < 38 && own < 2) own++; mT = mN = 0; }

  let hold = false;
  function step(dt) {
    clk += dt; const n = night(), lv = Math.max(level(), own);
    if (!soft) NOW.value = clk; DAY.value = 1 - THREE.MathUtils.smoothstep(n, 0.12, 0.6); renderer.getDrawingBufferSize(RES.value); PXR.value = renderer.getPixelRatio();
    if (live) {
      for (let i = 0; i < queue.length; i++) if (queue[i][0] <= clk) { const f = queue[i][1]; queue.splice(i--, 1); f(); }
      if (rota && clk >= nextSmall && clk > finaleUntil) { nextSmall = clk + rnd(0.55, 1.1) * (lv ? 1.5 : 1) * (drone.on ? 1.9 : 1); const k = nextVisible(); if (k && SLOTS.filter((s) => s.on && !s.big).length < 6) small(k); }
    }
    if (drone.on) drone.step(dt, camera, droneBox() || db, chime);
    let g = 0;
    for (const s of SLOTS) {
      if (!s.on) continue; const T = clk - s.t0, B = T - s.rise, life = soft ? 5.2 : s.life;
      if (B >= 0 && !s.popped) { s.popped = true; sndBoom(s); }
      if (B > life) { s.on = false; s.burst.visible = s.mir.visible = s.riser.visible = s.rmir.visible = s.glow.visible = false; continue; }
      s.ur.uT.value = T; s.u.uT.value = soft ? s.life * 0.3 : Math.max(0, B); const mir = !lv && !soft && s.big && DAY.value < 0.5, geo = s.burst.geometry; s.u.uAl.value = soft ? Math.min(1, B / 1.2, (life - B) / 1.6) : 1;
      s.riser.visible = !soft && T < s.rise + 0.8; s.rmir.visible = s.riser.visible && mir; s.burst.visible = B >= 0; s.mir.visible = s.burst.visible && mir;
      geo.instanceCount = lv ? Math.ceil(geo.userData.n * (lv > 1 ? 0.45 : 0.7)) : geo.userData.n;
      const k = B < 0 ? 0 : soft ? s.u.uAl.value * 0.6 : Math.min(1, B / 0.18) * Math.exp(-B * (s.kind === 'willow' ? 0.55 : 1.1));   // 亮起來用 0.18 秒、慢慢暗下去：不會一閃一閃
      s.ug.uA.value = k * (s.big ? 0.2 : 0.16) * (1 - DAY.value); s.glow.visible = lv < 2 && s.ug.uA.value > 0.004;
      if (s.big && k > 0) { g += k * 0.5; glow.c.lerp(s.u.uC1.value, 0.04); }
    }
    glow.k += (Math.min(1, g) - glow.k) * Math.min(1, dt * 6);
  }
  function clear() { queue = []; rota = live = over = false; finaleUntil = -1; drone.stop(); for (const s of SLOTS) { s.on = false; for (const k of ['burst', 'mir', 'riser', 'rmir', 'glow']) s[k].visible = false; } glow.k = 0; }
  const FOG = { near: scene.fog.near, far: scene.fog.far, on: -1 }, NIGHT_SKY = new THREE.Color('#18203f'), NIGHT_SEA = new THREE.Color('#38407a'), warm = new THREE.Color();
  return {
    /* 紅燈籠和煙火台：這幾天一直都在；晚上燈籠亮起來 */
    decor(on) { root.visible = on; const n = night(); lanternM.emissiveIntensity = 0.12 + n * 0.75; capM.emissiveIntensity = 0.1 + n * 0.5; },
    begin() { clear(); live = true; own = 0; mT = mN = 0; }, script, sound,
    finish(fast) { queue = []; rota = false; if (fast) { drone.stop(); for (const s of SLOTS) if (s.on && s.t0 + s.rise > clk) { s.on = false; s.riser.visible = s.rmir.visible = false; } } }, clear,
    /* 每一格叫一次（天色算完之後、畫面畫之前）；k：看秀的暗度 0～1 */
    frame(raw, k) {
      if (!hold) { if (!K.noGauge) gauge(raw); step(Math.min(raw, 0.1)); }
      const n = night() * k; if (n > 0) { scene.background.lerp(NIGHT_SKY, n * 0.7); scene.fog.color.copy(scene.background); K.water.material.color.lerp(NIGHT_SEA, n * 0.7); K.hemi.intensity *= 1 - n * 0.22;   // 夜色再深一點，煙火才跳得出來
        }
      const far = camera.position.distanceTo(target); if (FOG.on !== k) { FOG.on = k; const c = Math.min(1, k * 1.2); scene.fog.near = FOG.near + (Math.min(FOG.near, far + 120) - FOG.near) * c; scene.fog.far = FOG.far + (Math.min(FOG.far, far + 390) - FOG.far) * c; }   // 橫拿時看得到海平面：霧拉近一點，海才會淡進夜空，不會有一條硬邊
      for (const [p, u, sz] of K.tilt) p.uniforms[u].value = (1.3 / sz()) * (1 - 0.78 * n);   // 看秀時移軸的模糊收起來，煙火和隊形才清楚；演完回到原本的值
      if (glow.k > 0.003) { K.hemi.intensity += glow.k * n * 0.4; warm.copy(glow.c).lerp(K.white, 0.45); K.hemi.color.lerp(warm, glow.k * n * 0.5); }   // 主島的煙火把島映亮一點點
    },
    compile() { const L = [SLOTS[0].burst, SLOTS[0].riser, SLOTS[0].glow, drone.main.body, drone.main.lamp]; for (const m of L) m.visible = true; try { renderer.compile(root, camera, scene); } catch (e) {} for (const m of L) m.visible = false; },
    dbg: { K, drone, free, SLOTS, PADS, MAIN, STYLE, KIND, GEO, root, main, small, finale, salvo, ring, step, lanterns, clear, get clk() { return clk; }, get queue() { return queue; }, get own() { return own; }, set hold(v) { hold = v; } },
  };
}
