/* 全真群島・新年煙火（Steven 12/31：「主島釋放的煙火最漂亮，其他島嶼同樣也會施放煙火」）。什麼時候演、怎麼倒數在 show.js，這裡只管煙火怎麼畫、怎麼排。
   主島（全真島）是主秀：從三座煙火台升空 → 菊花、牡丹 → 雙環、蓮花 → 金色垂柳 → 無人機表演（drones.js）→ 跟無人機一起收尾齊放。
   其他島：歸零時一座接一座齊放，之後輪流各放一小朵；顏色和樣式每座島固定一種，主島收尾時讓位。
   畫法：每一朵只有一次繪製，火花的飛行全部在顯示卡上算（位置＝時間的公式），程式每一格只改幾個數字。 */
import { createDance } from './dance.js?v=v270102.1';
import { ZERO, DUR, LEAD, STEP } from './sound/score.js?v=v270102.1';
import { createReflect } from './reflect.js?v=v270102.1';
import { createDrones } from './drones.js?v=v270102.1';
export const VER = 'v270102.1';
/* 要演開場的人：這個檔案一到就開始下載配樂，跟蓋島同時進行，島蓋好時配樂通常也到了 */
const track = () => fetch(new URL(`./sound/score.mp3?v=${VER}`, import.meta.url).href).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => b && new Blob([b], { type: 'audio/mpeg' })).catch(() => null);
const TRACK = window.__nyOpen ? track() : null;
const SEA = -3.4;

/* 煙火台放在島邊的海上：[角度, 離島中心多遠]。角度照島的邊算（0＝正前方），避開木橋、棧橋、竹筏航線和高架橋；用 newyear/tests/sites.mjs 算好、寫死在這裡 */
export const SITES = /*SITES*/{c1: [50, 10.0], c2: [30, 10.6], c3: [50, 10.0], c4: [50, 10.0], c5: [60, 9.4], c6: [0, 9.4], c7: [50, 10.0], c8: [20, 10.6], c9: [0, 9.4], g1: [50, 7.8], g2: [50, 7.8], g4: [50, 7.8], g5: [50, 7.8], g6: [50, 7.8], g7: [0, 7.2], g8: [50, 7.8], g3: [30, 7.8], dock: [50, 8.2], p2: [50, 7.3], p4: [20, 7.3], p6: [50, 7.3], p8: [50, 8.7], hope: [50, 8.7], yoga: [50, 8.2], newisle: [60, 21.1], zhongyi: [10, 16.9], truth: [60, 12.1], bottle: [50, 7.8], jishi: [60, 16.6], puti: [60, 13.9], fuchen: [50, 14.5], chef: [50, 9.1], touhu: [60, 13.9], tongxin: [60, 13.9], zhili: [60, 13.9], rixing: [60, 13.9], stage: [50, 13.6], xinmo: [60, 13.9], xuanguan: [50, 15.1], omg: [60, 15.4]}/*SITES*/;
export const MAIN_SITES = /*MAIN*/[[320, 20.0], [160, 20.0], [40, 20.0]]/*MAIN*/;

/* 每座島自己的顏色和樣式：[樣式, 主色, 副色] */
const STYLE = {
  c1: ['peony', '#ff5a4a', '#ffd76a'], c2: ['heart', '#ff4f86', '#ff9fc0'], c3: ['palm', '#7ee06a', '#ffe58a'], c4: ['ring', '#ffb52e', '#ffdc70'], c5: ['lotus', '#ff7ab4', '#ffb8d8'],
  c6: ['peony', '#38c4ff', '#9be4ff'], c7: ['palm', '#ff9a3d', '#ffd76a'], c8: ['ring', '#5ad1c0', '#9af0dc'], c9: ['peony', '#5fe07a', '#ff6a5a'],
  p2: ['peony', '#ff7ab0', '#8fe0ff'], p4: ['ring', '#b48cff', '#ffe27a'], p6: ['peony', '#ffb03d', '#6ab8ff'], p8: ['palm', '#9be05a', '#fff2a0'],
};
const PALETTE = [['peony', '#ff6a5a', '#ffe08a'], ['ring', '#6ab8ff', '#a8dcff'], ['palm', '#ffb53a', '#ffdc80'], ['peony', '#b98cff', '#ff9be0'], ['ring', '#ff8a5a', '#ffcf80'], ['palm', '#64dcc0', '#a8f5dc']];

export function createFireworks(K) {
  const { THREE, scene, camera, renderer, islands, tops, SND, night, target, MOBILE, soft } = K; let fixLv = null; const level = () => fixLv ?? K.level();   // fixLv：測試用，固定畫質等級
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
    peony: ribbon(ball(230, 0.16, (i) => (i % 3 ? 0 : 1)), 8), peonyS: ribbon(ball(96, 0.12, (i) => (i % 3 ? 0 : 1)), 7),
    chrys: ribbon([...ball(250, 0.14, () => 0), ...ball(70, 0.15, () => 1).map((d) => { d[3] *= 0.46; return d; })], 10),
    willow: ribbon(ball(230, 0.5, () => Math.random() * 0.6, () => rnd(0.7, 1)).map((d) => { d[1] = d[1] * 0.75 + 0.22; return d; }), 12),
    ring: ribbon([...flat(44, 1, 1.05), ...ball(34, 0.1, () => 0).map((d) => { d[3] *= 0.45; return d; })]),
    ring2: ribbon([...flat(58, 1, 1.15), ...flat(46, 0.72, -0.75).map((d) => { d[4] = 0; return d; }), ...ball(50, 0.1, () => 0.5).map((d) => { d[3] *= 0.38; return d; })]),
    palm: ribbon(circle(15, (a, i) => { const u = i % 2 ? 0.35 : 0.75, r = Math.sqrt(1 - u * u); return [Math.cos(a) * r, u, Math.sin(a) * r, rnd(0.88, 1), i % 2, rnd(0.9, 1)]; }), 8),
    heart: ribbon(circle(56, (a) => [(16 * Math.sin(a) ** 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17, rnd(-0.03, 0.03), 1, Math.abs(Math.sin(a)) * 0.4, 1])),
    lotusS: ribbon(petals(9, [[9, 1.05, 0.40, 0, 0.15], [7, 0.86, 0.36, 0, 0.6], [4, 0.62, 0.3, 0, 1]])), lotus: ribbon(petals(17, [[9, 1.05, 0.40, 0, 0.15], [7, 0.86, 0.36, 0, 0.6], [4, 0.62, 0.3, 0, 1]])),
    mine: ribbon(Array.from({ length: 34 }, (_, i) => { const a = ((i / 33) * 2 - 1) * 0.55 + rnd(-0.03, 0.03), k = i % 3 ? rnd(0.55, 0.82) : rnd(0.9, 1); return [Math.sin(a), Math.cos(a), rnd(-0.12, 0.12), k, i % 3 ? 1 : 0, rnd(0.75, 1)]; }), 10),   // 火扇：從海面往上噴，左右張開
    text: ribbon(textDirs('2027'), 3),
    riser: ribbon([[0, 0, 0, 1, 0, -1], ...Array.from({ length: 26 }, () => [rnd(-1, 1), rnd(-1, 0.2), rnd(-1, 1), 1, rnd(0, 1), rnd(0.05, 0.98)])], 8),
  };
  /* 每一種的性格：life 亮幾秒、trail 尾巴幾秒、grav 往下掉、drag 一開始衝多快就停、w 粗細、tw 閃爍、face 面向鏡頭 */
  const KIND = {
    peony: { life: 3.0, trail: 0.95, grav: 2.7, drag: 2.5, w: 0.26, tw: 0.35 },
    chrys: { life: 3.9, trail: 1.5, grav: 3.5, drag: 2.0, w: 0.22, tw: 0.5 },
    willow: { life: 5.6, trail: 2.3, grav: 4.4, drag: 1.7, w: 0.2, tw: 0.75 },
    ring: { life: 2.3, trail: 0.4, grav: 1.7, drag: 2.6, w: 0.3, tw: 0.15, tilt: true },
    ring2: { life: 3.0, trail: 0.5, grav: 1.7, drag: 2.3, w: 0.28, tw: 0.2, tilt: true },
    palm: { life: 3.1, trail: 1.3, grav: 3.8, drag: 1.7, w: 0.36, tw: 0.4 },
    mine: { life: 2.1, trail: 0.85, grav: 7, drag: 1.5, w: 0.3, tw: 0.3, fan: true },
    heart: { life: 2.4, trail: 0.2, grav: 1.0, drag: 3.0, w: 0.38, tw: 0.1, face: true },
    lotus: { life: 3.2, trail: 0.16, grav: 0.8, drag: 3.0, w: 0.36, tw: 0.12, face: true },
    text: { life: 4.2, trail: 0.12, grav: 0.35, drag: 3.6, w: 0.46, tw: 0.2, face: true },
  };

  KIND.peonyS = KIND.peony; KIND.lotusS = KIND.lotus;

  /* ---------- 著色器 ---------- */
  const NOW = { value: 0 }, DAY = { value: 0 }, RES = { value: new THREE.Vector2(1, 1) }, PXR = { value: 1 };
  const VERT = /* glsl */`
    attribute vec3 aDir; attribute vec4 aRnd; attribute vec2 aSlot;   // aSlot：[表裡第幾列, 這顆火花排在第幾成]
    uniform highp sampler2D uPar; uniform float uMir, uNow, uPxr, uDay, uLod; uniform vec2 uRes;
    vec3 uO, uL; mat3 uB; float uR, uT, uLife, uTrail, uGrav, uDrag, uW, uTw, uAl, uRise, uSc;
    varying float vS, vX, vA, vHeat, vG; varying vec2 vTau; varying vec3 vC;
    vec4 par(int i) { return texelFetch(uPar, ivec2(i, int(aSlot.x + 0.5)), 0); }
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
      vec4 a0 = par(0), a8 = par(8); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vS = vX = vA = vHeat = vG = 0.0; vC = vec3(0.0); vTau = vec2(0.0);
      if (a0.w < 0.0 || aSlot.y > uLod || (uMir > 0.5 && (a8.y < 0.5 || aSlot.y > 0.6))) return;   // 沒在放的、減量時、倒影用不到的，馬上跳過
      vec4 a1 = par(1), a2 = par(2), a3 = par(3), a4 = par(4), a5 = par(5), a6 = par(6), a7 = par(7);
      uO = a0.xyz; uT = a0.w; uL = a1.xyz; uRise = a1.w; uB = mat3(a2.xyz, a3.xyz, a4.xyz); uR = a2.w; uLife = a3.w; uTrail = a4.w; uGrav = a5.x; uDrag = a5.y; uW = a5.z; uTw = a5.w; uAl = a7.w; uSc = a8.x; float vMix;
      float s = position.x, T = uT, a = 1.0, wid = uW; vec3 p, q;
      #ifdef RISER
        if (aRnd.z < 0.0) { float t = min(T, uRise), tr = 0.42 * min(1.0, T / 0.42); p = climb(max(0.0, t - s * tr)); q = climb(max(0.0, t - s * tr - 0.02)); a = pow(1.0 - s, 1.4) * smoothstep(uRise + 0.12, uRise - 0.05, T); vHeat = 1.0 - s; }
        else { float t0 = aRnd.z * uRise, d = T - t0; vec3 b = climb(t0); float d1 = max(0.0, d - s * 0.12), l = 0.45 + aRnd.x * 0.4; p = b + aDir * 0.9 * uSc * d1 - vec3(0.0, 2.4 * uSc * d1 * d1, 0.0); q = p + vec3(0.0, 0.05, 0.0); a = step(0.0, d) * max(0.0, 1.0 - d / l) * 0.75 * (1.0 - s); wid *= 0.6; vHeat = 0.35; }
        vMix = aRnd.y;
      #else
        float life = uLife * aRnd.z, t = max(0.0, T - s * min(uTrail, T * 0.86)); vTau = vec2(t * 30.0, 1.0 + floor(aRnd.w * 997.0));
        p = at(t); q = at(max(0.0, t - 0.03) );
        if (s > 0.99) q = at(max(0.0, t - 0.06));
        float fade = 1.0 - smoothstep(0.5 * life, life, T);
        float tw = 1.0 - uTw * smoothstep(0.35, 0.8, T / life) * step(0.45, fract(sin(floor(uNow * 9.0 + aRnd.x * 37.0) * 12.9898 + aRnd.w * 78.233) * 43758.5453));   // 尾聲一顆一顆慢慢眨，不是整片閃
        a = fade * tw * pow(1.0 - s, uTrail > 0.6 ? 0.85 : 1.25) * smoothstep(0.0, 0.1, T);
        a *= uO.y > 22.0 ? smoothstep(6.0, 10.0, p.y) : uO.y < 0.0 ? mix(1.0, smoothstep(2.5, 5.0, p.y), smoothstep(0.38, 0.5, T / life)) : 1.0;   // 火花落到屋頂、樹梢之前就燒完，不會掉進島裡
        vMix = clamp(aRnd.y * 0.75 + smoothstep(0.25, 0.8, T / life) * 0.45, 0.0, 1.0); vHeat = exp(-T * 2.2) * 0.9 + (1.0 - s) * 0.28;
      #endif
      vec3 m0 = mirror(p), m1 = mirror(q);
      vec4 c0 = projectionMatrix * viewMatrix * vec4(m0, 1.0), c1 = projectionMatrix * viewMatrix * vec4(m1, 1.0);
      vec2 asp = vec2(uRes.x / uRes.y, 1.0), d2 = (c0.xy / c0.w - c1.xy / c1.w) * asp; float L = length(d2);
      vec2 dir = L > 1e-5 ? d2 / L : vec2(0.0, 1.0), nor = vec2(-dir.y, dir.x);
      float px = max(wid * uSc * projectionMatrix[1][1] / c0.w * uRes.y * 0.5, 0.5 * uPxr); px = min(px, (0.56 + 0.1 * step(0.5, a8.y)) * uPxr); // 核心半寬（像素）：太遠也看得到，拉近時火花還是細細的
      px *= mix(1.15, 0.6, smoothstep(0.0, 0.5, s)); if (uMir > 0.5) px *= 1.8;
      vec2 off = nor * position.y * px * 3.0; if (s < 0.01) off += dir * px * 1.6;   // 光暈是核心的三倍寬
      c0.xy += off / (uRes * 0.5) * c0.w;
      if (c0.w < 2.0) a = 0.0;
      a *= uAl;
      if (uMir > 0.5) {   // 倒影：畫在「看過去剛好落在海面上」的那一點，島會自然擋住它
        vec3 cam = cameraPosition, r = m0 - cam; float k = (${(SEA + 0.03).toFixed(2)} - cam.y) / r.y; vec3 h = cam + r * k; vec4 ch = projectionMatrix * viewMatrix * vec4(h, 1.0);
        float rip = sin(h.z * 2.1 + h.x * 0.7 + uNow * 1.7) * 0.6 + sin(h.z * 3.1 - h.x * 1.3 - uNow * 2.3) * 0.4;
        c0.x += rip * 3.2 * uPxr / (uRes.x * 0.5) * c0.w; c0.z = ch.z / ch.w * c0.w; a *= (0.62 + 0.38 * rip) * 0.3;
      }
      vS = s; vX = position.y; vA = a; vC = mix(a6.xyz, a7.xyz, vMix); vG = a6.w; gl_Position = a <= 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : c0;
    }`;
  const FRAG = /* glsl */`
    uniform float uDay; varying float vS, vX, vA, vHeat, vG; varying vec2 vTau; varying vec3 vC;
    void main() {
      float al = vA; if (vTau.y > 0.5) { float n = fract(sin(floor(vTau.x) * 12.9898 + floor(vTau.y + 0.5) * 78.233) * 43758.5453); al *= mix(1.0, 0.3 + 1.15 * n * n, smoothstep(0.06, 0.3, vS)); }   // 尾巴是一小段一小段的金粉，留在它飛過的地方，不是一條實線
      float x = abs(vX) * 3.0, core = smoothstep(1.25, 0.55, x), halo = exp(-x * x * 0.55) * 0.34 * (1.0 - uDay);
      vec3 c = vC;
      float hot = smoothstep(0.75, 0.0, x) * vHeat;
      vec3 night = (c * (core * 1.5 + halo * 1.1) + vec3(1.0, 0.93, 0.8) * hot * 0.75) * al * vG;
      float a = clamp((core + smoothstep(3.0, 0.6, x) * 0.28) * al * 1.15, 0.0, 1.0);
      vec3 dayc = c * 1.08 * a;
      gl_FragColor = vec4(mix(night, dayc, uDay), mix(core * al * 0.8, a, uDay));   // 晚上也遮住一點後面的海，顏色才不會被藍色洗淡
    }`;
  const base = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, fog: false, toneMapped: false };
  const uni = (o) => ({ uO: { value: new V3() }, uL: { value: new V3() }, uB: { value: new THREE.Matrix3() }, uR: { value: 1 }, uT: { value: 0 }, uLife: { value: 1 }, uTrail: { value: 0.3 }, uGrav: { value: 1 }, uDrag: { value: 2 }, uW: { value: 0.3 }, uTw: { value: 0 }, uMir: { value: 0 }, uRise: { value: 1 }, uSc: { value: 1 }, uGain: { value: 1 }, uAl: { value: 1 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, ...o });
  /* 海面的光：每一朵在海上拉出一道長長的倒影，從「看過去剛好反射到那朵煙火」的地方往前後拉開，一格一格的水波（Steven 1/1 的淡水照片：水面整片是煙火的顏色） */
  const GLOW_V = `attribute vec2 aSlot; uniform highp sampler2D uPar; varying vec2 vP, vQ; varying vec3 vW, vC; varying float vA; void main() { int y = int(aSlot.x + 0.5); vec4 o = texelFetch(uPar, ivec2(0, y), 0), g = texelFetch(uPar, ivec2(8, y), 0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vP = position.xy; vA = g.z; vW = vC = vec3(0.0); if (o.w < 0.0 || g.z < 0.004) return; float r = texelFetch(uPar, ivec2(2, y), 0).w; vC = mix(texelFetch(uPar, ivec2(6, y), 0).rgb, texelFetch(uPar, ivec2(7, y), 0).rgb, 0.3);
    vec2 d = cameraPosition.xz - o.xz; float far = length(d), up = max(0.5, o.y - (${SEA.toFixed(2)})), ey = max(1.0, cameraPosition.y - (${SEA.toFixed(2)})); d /= max(far, 0.01); vec2 n = vec2(-d.y, d.x), c = o.xz + d * far * up / (up + ey);
    float len = clamp(r * far / (up + ey) * 1.5, r * 1.1, far * 0.42); vQ = vec2(dot(c, n) + position.x * r * 0.95, dot(c, d) + position.y * len); vW = vec3(c + n * position.x * r * 0.95 + d * position.y * len, 0.0).xzy; vW.y = ${(SEA + 0.05).toFixed(2)}; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
  const GLOW_F = `uniform float uNow; varying vec2 vP, vQ; varying vec3 vC; varying float vA; float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }
    void main() { float e = max(0.0, 1.0 - dot(vP, vP)); if (e <= 0.0) discard; vec2 q = vQ; float w = ns(vec2(q.x * 0.42 + uNow * 0.25, q.y * 1.15 + uNow * 0.9)) * 0.6 + ns(vec2(q.x * 1.1 - uNow * 0.35, q.y * 2.6 - uNow * 0.7)) * 0.4; float rip = smoothstep(0.4, 0.72, w); float g = exp(-vP.x * vP.x * 4.2) * e * e; gl_FragColor = vec4(vC * g * (0.2 + 1.15 * rip) * vA, 0.0); }`;

  /* ---------- 同一種煙火一次畫完 ----------
     Steven 12/31：「煙火的量體可以增加三到五倍嗎？」。以前一朵要畫五次（火花、升空、兩個倒影、海面的光），多放就會拖慢手機；現在同一種不管幾朵都只畫一次，每一朵的位置、顏色、時間寫在一張小表裡給顯示卡讀。
     位置固定、重複使用，不會越放越多；空位用光了就少放一朵 */
  const CAP = { peony: 20, peonyS: 64, chrys: 20, willow: 16, ring: 52, ring2: 10, palm: 52, heart: 16, lotus: 8, lotusS: 8, mine: 26, text: 1 }, N_RISE = 120, SLOTS = [], RISERS = [], POOLS = [];
  const ROWS = Object.values(CAP).reduce((a, b) => a + b, 0) + N_RISE, PAR = new Float32Array(ROWS * 36), TEX = new THREE.DataTexture(PAR, 9, ROWS, THREE.RGBAFormat, THREE.FloatType); for (let i = 0; i < ROWS; i++) PAR[i * 36 + 3] = -1; TEX.needsUpdate = true;
  const PART = { value: TEX }, LOD = { value: 1 };
  {
    let row = 0;
    const pool = (geo, cap, list, defines, order) => {
      const n = geo.userData.n, g = new THREE.InstancedBufferGeometry(), D = new Float32Array(n * cap * 3), R = new Float32Array(n * cap * 4), S = new Float32Array(n * cap * 2); g.setAttribute('position', geo.attributes.position); g.setIndex(geo.index);
      for (let c = 0; c < cap; c++) { D.set(geo.attributes.aDir.array, c * n * 3); R.set(geo.attributes.aRnd.array, c * n * 4); for (let i = 0; i < n; i++) { S[(c * n + i) * 2] = row + c; S[(c * n + i) * 2 + 1] = i / n; } }
      g.setAttribute('aDir', new THREE.InstancedBufferAttribute(D, 3)); g.setAttribute('aRnd', new THREE.InstancedBufferAttribute(R, 4)); g.setAttribute('aSlot', new THREE.InstancedBufferAttribute(S, 2)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new V3(), 1e4);
      const mk = (mir) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...base, uniforms: { uPar: PART, uLod: LOD, uNow: NOW, uDay: DAY, uRes: RES, uPxr: PXR, uMir: { value: mir } }, vertexShader: VERT, fragmentShader: FRAG, defines })); m.frustumCulled = false; m.visible = false; m.renderOrder = order - mir; m.raycast = () => {}; root.add(m); return m; };
      POOLS.push({ g, n, list, row, mesh: mk(0), mir: mk(1) }); row += cap;
    };
    for (const k in CAP) { const list = []; for (let c = 0; c < CAP[k]; c++) { const s = { u: uni({}), ur: null, row: row + c, kind: k, on: false, glow: 0, burst: { visible: false, geometry: GEO[k] } }; list.push(s); SLOTS.push(s); } pool(GEO[k], CAP[k], list, {}, 21); }
    const GN = row; for (let c = 0; c < N_RISE; c++) RISERS.push({ u: uni({}), row: row + c, on: false }); pool(GEO.riser, N_RISE, RISERS, { RISER: 1 }, 21);
    const gg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); gg.setAttribute('position', q.attributes.position); gg.setIndex(q.index); gg.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: GN }, (_, i) => [i, 0]).flat()), 2)); gg.instanceCount = GN; gg.boundingSphere = new THREE.Sphere(new V3(), 1e4);
    const m = new THREE.Mesh(gg, new THREE.ShaderMaterial({ ...base, uniforms: { uPar: PART, uNow: NOW }, vertexShader: GLOW_V, fragmentShader: GLOW_F })); m.frustumCulled = false; m.visible = false; m.renderOrder = 19; m.raycast = () => {}; root.add(m); POOLS.sea = m;
  }
  function pack(row, u, T, mir = 0, sea = 0) {
    const i = row * 36, v = (k, q, w) => { PAR[i + k * 4] = q.x; PAR[i + k * 4 + 1] = q.y; PAR[i + k * 4 + 2] = q.z; PAR[i + k * 4 + 3] = w; }, c = (k, q, w) => { PAR[i + k * 4] = q.r; PAR[i + k * 4 + 1] = q.g; PAR[i + k * 4 + 2] = q.b; PAR[i + k * 4 + 3] = w; }, b = u.uB.value.elements;
    v(0, u.uO.value, T); v(1, u.uL.value, u.uRise.value); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) PAR[i + 8 + k * 4 + j] = b[k * 3 + j]; PAR[i + 11] = u.uR.value; PAR[i + 15] = u.uLife.value; PAR[i + 19] = u.uTrail.value;
    PAR[i + 20] = u.uGrav.value; PAR[i + 21] = u.uDrag.value; PAR[i + 22] = u.uW.value; PAR[i + 23] = u.uTw.value; c(6, u.uC1.value, u.uGain.value); c(7, u.uC2.value, u.uAl.value); PAR[i + 32] = u.uSc.value; PAR[i + 33] = mir; PAR[i + 34] = sea;
  }
  const free1 = (s) => { s.on = false; s.burst.visible = false; PAR[s.row * 36 + 3] = -1; if (s.r) { s.r.on = false; PAR[s.r.row * 36 + 3] = -1; s.r = null; } };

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
  function shoot(from, to, kind, c1, c2, R, { rise = 1.5, gain = 1, big = false, out = null } = {}) {
    const s = SLOTS.find((q) => !q.on && q.kind === kind), rs = RISERS.find((q) => !q.on); if (!s || !rs) return null; if (soft) rise = 0;
    if (camera.position.distanceTo(to) < R * 1.7 + 4) return null;   // 搭熱氣球、筋斗雲經過時，不在臉前面炸開
    for (let pass = 0, hit = true; pass < 4 && hit; pass++) { hit = false; if (pass === 3) R *= 0.62;   // 兩樣東西夾在中間、怎麼讓都會碰到：改放小一點
    for (const [o, r, top, h] of K.movers) for (const ahead of [0.2, 0.9, 1.6, 2.4]) {   /* pad：椰子樹會往下垂，留寬一點 */ const pad = kind === 'palm' ? 6.5 : big ? 3 + R * 0.12 : 2.5;   // 會移動的瞭望氣球、筋斗雲：照牠現在飛的方向，算出炸開時會在哪裡；小煙火改放別座島，主島的往旁邊讓
      if (!o.visible) continue; const v = o.userData.nyV, tt = rise + ahead, px = o.position.x + (v ? v.x * tt : 0), py = o.position.y + (v ? v.y * tt : 0), pz = o.position.z + (v ? v.z * tt : 0), dy = Math.max(0, py - h - to.y, to.y - py - top); if (dy >= R + pad) continue;
      const need = Math.sqrt((R + pad) * (R + pad) - dy * dy) + r, dx = to.x - px, dz = to.z - pz, d = Math.hypot(dx, dz); if (d >= need - 0.01) continue; if (!big) return null; hit = true; to.x += (dx / (d || 1)) * (need - d); to.z += (dz / (d || 1)) * (need - d); } }
    const k = KIND[kind], z = zoom(), u = s.u, ur = rs.u;
    s.on = rs.on = true; s.r = rs; s.ur = ur; s.big = big; s.lit = 0; s.glow = big || kind === 'mine' || Math.random() < 0.34 ? 1 : 0; s.t0 = clk; s.rise = rise; s.popped = false; s.R = R; s.from = from.clone().setY(SEA + 1.4); s.to = to.clone(); s.life = k.life;
    u.uO.value.copy(to); u.uR.value = R; u.uLife.value = k.life; u.uTrail.value = k.trail; u.uGrav.value = k.grav * clamp(R / (19 * z), big ? 0.9 : 0.6, 1.9);   // 越大朵垂得越長
     u.uDrag.value = k.drag; u.uW.value = k.w * (big ? 1.15 : 0.8); u.uTw.value = k.tw; u.uSc.value = big ? z : z * 0.62; u.uGain.value = gain;
    u.uC1.value.set(c1); u.uC2.value.set(c2); s.gain = gain;
    if (k.fan) { s.r = null; rs.on = false; camera.matrixWorld.extractBasis(right, upv, fwd); right.setY(0).normalize(); const ou = tmp.copy(to).sub(out || to).setY(0); if (ou.lengthSq() > 0.01) ou.normalize().multiplyScalar(0.42); u.uB.value.set(right.x, ou.x, -right.z, 0, 1, 0, right.z, ou.z, right.x);   // 往海那一側斜一點，不噴到自己的島上
       u.uGrav.value = k.grav * (R / 15); }
    else if (k.face) { camera.matrixWorld.extractBasis(right, upv, fwd); u.uB.value.set(right.x, upv.x, fwd.x, right.y, upv.y, fwd.y, right.z, upv.z, fwd.z); }
    else { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(k.tilt ? rnd(-0.35, 0.35) : 0, rnd(0, 6.28), k.tilt ? rnd(-0.6, 0.6) : 0)); u.uB.value.setFromMatrix4(e); }
    ur.uO.value.copy(to); ur.uL.value.copy(s.from); ur.uRise.value = rise; ur.uW.value = big ? 0.36 : 0.24; ur.uSc.value = z; ur.uGain.value = big ? 1 : 0.8; ur.uC1.value.set('#ffb648'); ur.uC2.value.set('#ff7a3a');
    return s;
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
  const RICH = [['#ff3322', '#ffb833'], ['#ff9d1e', '#ffe08a'], ['#ff3f8e', '#ffb3d1'], ['#2fa8ff', '#a6e4ff'], ['#8a5cff', '#ff9be8'], ['#22d98a', '#ffe070']], GOLDS = [['#ffc35a', '#fff0c4'], ['#ffd98a', '#ffffff'], ['#ffb648', '#ffe6a0'], ['#fff3dc', '#ffd27a'], ['#dfeaff', '#ffffff']], tone = () => (Math.random() < 0.5 ? pick(GOLDS) : pick(RICH));   // 陪襯的一半是金色、白色（淡水那晚就是金白為底），一半是彩色
  const LOWS = new Set(['boat', 'year2']);   // 這兩個隊形排在下半部，煙火讓到上面
  function main(kind, side, hk, rk, cols, o = {}) {   // 主秀那一朵剛好在拍子上，旁邊再陪三朵小一點的，前後錯開、往畫面兩邊鋪開
    const calm = (drone.on || pending) && !o.huge, wide = innerWidth > innerHeight * 1.2, n = kind === 'text' ? 0 : o.huge ? Math.max(1, 3 - Math.max(level(), own)) : more() + (wide && !calm && !soft && more() > 2 ? 2 : 0), sg = side > 0.2 ? -1 : side < -0.2 ? 1 : Math.random() < 0.5 ? -1 : 1;
    for (let i = 0; i < n; i++) { const w = [1, -1, 0.5, -0.6, -1.05][i] * sg, k = kind === 'willow' ? 'willow' : pick(['peony', 'chrys', 'peony', 'palm', 'ring']); queue.push([clk + 0.08 + i * 0.36 + rnd(0, 0.14), () => main1(k, w * rnd(0.55, 1), rnd(0.2, 1), rk * rnd(0.55, 0.8), kind === 'willow' ? cols : i === 1 ? [cols[1], cols[0]] : tone(), { ...o, wide: true })]); }
    return main1(kind, side, hk, rk, cols, o);
  }
  function main1(kind, side, hk, rk, cols, o = {}) {   // side -1～1：左右；hk 0～1：高低；rk：大小（1＝主島最大的一朵）
    const T = islands.temple, f = free(), bh = f.b - f.t, bw = f.r - f.l, tall = innerHeight > innerWidth, calm = (drone.on || pending) && !o.huge, full = calm || kind === 'text' ? Math.min(bh * (LOWS.has(drone.key) ? 0.4 : 0.56), bw * 0.3, innerHeight * (tall ? 0.16 : 0.21) + 20) : Math.min(Math.max(bh * 0.78, innerHeight * 0.32), bw * (tall ? 0.46 : 0.24), innerHeight * 0.36); let R = full * rk, spot = null;
    if (templeSeen()) { const px = o.wide ? clamp((f.l + f.r) / 2 + side * bw * 0.56, f.l + R * (calm ? 0.8 : 0.2), f.r - R * (calm ? 0.8 : 0.2)) : midX(full * 1.05) + side * (calm ? Math.min(bw / 2 - full * 0.8, full * 1.35) : bw * 0.4), top = f.t + R * (kind === 'text' ? 0.4 : calm ? 0.92 : 0.72), fb = LOWS.has(drone.key) && !o.huge ? f.t + bh * 0.56 : f.b, low = Math.max(top, fb - R * (kind === 'willow' ? 1.1 : 0.75)), py = low + (top - low) * hk;
      for (const [y, k] of [[py, 1], [(py + top) / 2, 1], [top, 1], [top, 0.84], [top, 0.7]]) { spot = null; for (let i = 0; i < 3 && !(spot && spot.ok); i++) { const w = spot ? spot.wpp : 0.16, s = sky(px, y, (o.wide ? 17 : 12) + R * w * k * ({ willow: 1.5, chrys: 1.45, peony: 1.15 }[kind] || 0.95)); if (!s) { spot = null; break; } spot = { ...s, ok: i > 0 }; } if (spot) { R *= k; break; } }   // 排不下（會擦到島）就往上挪，再不行就放小一點
    }
    const to = spot ? spot.p : new V3(T.x + side * 14, 46, T.z), RW = spot ? R * spot.wpp : 20 * rk;
    let best = MAIN[0], bd = 1e9; for (const p of MAIN) { const d = Math.hypot(p.x - to.x, p.z - to.z) + Math.random() * 6; if (d < bd) { bd = d; best = p; } }
    return shoot(best, to, kind, cols[0], cols[1], RW, { big: true, rise: 1.55 , ...o });
  }
  let queue = [], rota = false, live = false, over = false;
  /* ---------- 無人機 ---------- */
  const dance = createDance({ THREE, root, base, NOW, RES, PXR, SEA, islands, camera, soft, MOBILE });
  const drone = createDrones({ soft, THREE, root, base, NOW, DAY, RES, PXR, SEA }); let dc = [0, 0], db = null;
  function droneBox() { const f = free(), w = Math.min(f.r - f.l, (f.b - f.t) * 2.1, 760), h = f.b - f.t, x = midX(w / 2), y = (f.t + f.b) / 2; let s = sky(x, y, 14); for (let i = 0; i < 2 && s; i++) s = sky(x, y, 13 + h * 0.5 * s.wpp * upv.y); if (s) { dc = [x, y]; db = { c: s.p, wpp: s.wpp, w, h }; } return db; }
  const ring = Object.keys(PADS).sort((a, b) => Math.atan2(PADS[a].x, PADS[a].z) - Math.atan2(PADS[b].x, PADS[b].z)); let ringI = (Math.random() * ring.length) | 0, nextSmall = 0, nextFill = 0;
  const LITE = { peony: 'peonyS', lotus: 'lotusS' }, MIX = ['peony', 'ring', 'palm'];
  const more = () => { const lv = Math.max(level(), own); return soft ? 0 : drone.on || pending ? 1 : lv > 1 ? 1 : lv ? 2 : 3; };   // 每一朵旁邊再陪幾朵；無人機在排圖案時少一點，不搶畫面；手機不順時也少一點
  function small(key) {   // 其他島：一座島一叢，中間一朵、旁邊和上面再陪三朵（Steven 12/31 晚上：「量體可以增加三到五倍嗎」）
    const st = STYLE[key] || PALETTE[ring.indexOf(key) % PALETTE.length], one = one1(key, st, 0, 0); for (let i = 1, n = more(); i <= n; i++) queue.push([clk + i * 0.16 + rnd(0, 0.1), () => one1(key, i === 1 ? st : [pick(MIX), st[2], st[1]], i, n)]); return one;
  }
  function one1(key, st, i, n) {
    const isl = islands[key], pad = PADS[key], z = zoom(), R = (camera.aspect < 0.8 ? 9 : 7.8) * z * (0.8 + isl.R / 40) * (i ? rnd(0.72, 0.95) : 1), top = (tops[key] || 6);
    const lo = top + R * 0.95 + 1.5 + (i ? R * (i === 3 ? 2 : 1) * rnd(0.85, 1.15) : 0), y = fitY(isl.x, isl.z, lo, lo + rnd(1, 5) * z, R), sd = i === 1 ? -1 : i === 2 ? 1 : 0; camera.matrixWorld.extractBasis(right, upv, fwd);
    return shoot(pad, new V3(isl.x + (pad.x - isl.x) * 0.22 + right.x * sd * R * 0.95 + rnd(-1, 1), y, isl.z + (pad.z - isl.z) * 0.22 + right.z * sd * R * 0.95 + rnd(-1, 1)), LITE[st[0]] || st[0], st[1], st[2], R, { rise: 1.15 + (i ? 0.1 : 0), gain: i ? 0.72 : 0.8 });
  }
  function nextVisible() { for (let i = 0; i < ring.length; i++) { ringI = (ringI + 1) % ring.length; const k = ring[ringI], isl = islands[k]; if (inView(tmp.set(isl.x, 12, isl.z), -0.02)) return k; } return null; }

  /* ---------- 聲音：只有配樂，跟著「輕音樂」開關。Steven 12/31 聽過後：「煙火的音效非常的搞笑，還不如不要有那些煙火的音效」「完整使用……配樂」→ 煙火、無人機、倒數都不另外出聲。
     sound/score.mp3＝Steven 用 Suno 做的《Islands Alight》，從頭到尾完整一首；前面多接 LEAD 秒，是把它自己開頭的鐘擺聲重複三小節，讓音樂從數到 10 就開始。
     用 <audio> 播，不走群島的聲音引擎（AudioContext）：iPhone 切到別的 App 再回來，AudioContext 常常叫不醒、或回報「正在播放」其實沒聲音；<audio> 只要點過一次，回來就可以直接接著播（Steven 12/31：「切換回瀏覽器的時候聲音消失」）。
     切走時音樂和畫面一起停、回來從同一秒一起繼續。系統還是不讓播的話，畫面會提示點一下。 ---------- */
  const WAIT = 2.5;   // 音樂慢了，畫面最多等幾秒
  const sound = (() => {
    const el = new Audio(), A = { el, blessed: false, blocked: false, stuck: false, plays: 0 }; el.preload = 'none'; el.setAttribute('playsinline', ''); try { el.volume = 0.9; } catch (e) {}
    let want = null, live = false, rewound = false, busyPlay = false, retry = 0, seekAt = -9, last = -1, still = 0, was = 0; const url = new URL(`./sound/score.mp3?v=${VER}`, import.meta.url).href, now = () => performance.now() / 1000;
    /* 配樂整首先下載好放在手機裡，按下去才能馬上出聲：iPhone 不會自己預先載配樂，按了才開始抓，慢的時候整場都沒聲音（Steven 12/31 22:04：「載入之後竟然沒有煙火的音樂」）。下載不到才用網址邊載邊播 */
    const rewind = () => { if (rewound || busyPlay || !el.paused && !el.ended || !(el.readyState > 0)) return; rewound = true; if (el.currentTime > 0.05) el.currentTime = 0; }; el.addEventListener('ended', rewind);   // 沒在演的時候先倒回開頭：下一場直接從頭放，不用一邊放一邊找位置（iPhone 找位置要一兩秒，會聽到前面重複）
    let src = ''; const use = (u) => { if (src === u) return; src = u; el.preload = 'auto'; el.src = u; el.load(); };
    let got = null; const fetchTrack = () => got || (got = (TRACK || track()).then((b) => { if (!b) return false; if (!src) use(URL.createObjectURL(b)); return true; }));
    const load = () => { if (!src) use(url); };
    const should = () => want !== null && want < 900 && want >= 0 && !A.hold && want < DUR + LEAD - 1 && SND.music && !document.hidden;
    function play() {
      if (busyPlay) return; load(); if (A.stuck) { A.stuck = false; el.load(); } busyPlay = true; rewound = false; if (el.readyState > 0 && Math.abs(el.currentTime - want) > 1) { el.currentTime = want + 0.05; seekAt = now(); }
      const done = (ok) => { busyPlay = false; if (ok) { A.blessed = true; A.blocked = false; A.plays++; still = 0; if (!should()) el.pause(); } else { A.blocked = true; } };
      let p; try { p = el.play(); } catch (e) { return done(false); } if (p && p.then) p.then(() => done(true), (e) => { if (e && e.name === 'AbortError') busyPlay = false; else { if (e && e.name === 'NotSupportedError' && src !== url) { use(url); retry = 0; busyPlay = false; return; } done(false); } }); else done(true);
    }
    /* 按下啟動球那一刻直接開始播（檔案開頭多接了幾秒，後面的畫面跟著音樂走）。iPhone 只認這一下，不能先靜音播、晚一點再打開 */
    function go() { want = 0; A.hold = false; A.blocked = false; busyPlay = false; retry = 0; load(); el.muted = false; if (el.readyState > 0 && el.currentTime > 0.05 && !rewound) el.currentTime = 0; rewound = false; let p; try { p = el.play(); } catch (e) { return Promise.resolve(false); } return Promise.resolve(p).then(() => { A.blessed = true; A.plays++; return true; }, () => false); }
    function touch(e) {   // 手指放開（touchend）或點擊才算數：iPhone 不認 pointerup，用它靜音解鎖會以為成功、其實沒有。沒在演的時候先靜靜地解鎖，整點那場才能自己出聲
      if (K.asking && K.asking()) return; if (navigator.userActivation && !navigator.userActivation.isActive) return; if (should()) { if (el.paused || A.stuck) { busyPlay = false; play(); } return; }
      if (A.blessed || busyPlay || !SND.music || !inDates()) return; load(); busyPlay = true; rewound = false; el.muted = true; const end = () => { el.pause(); el.muted = false; busyPlay = false; }; try { el.play().then(() => { A.blessed = true; end(); }, end); } catch (e2) { end(); }
    }
    for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, touch, true);
    const back = () => { if (document.hidden) { el.pause(); return; } A.blocked = false; retry = 0; still = 0; if (should() && el.paused) play(); };   // 切回來：先自己接著播，不行再請人點
    document.addEventListener('visibilitychange', back); addEventListener('pagehide', () => el.pause()); addEventListener('pageshow', back); addEventListener('focus', back);
    const inDates = () => root.visible;
    return {
      A, load, go, ready: fetchTrack, get playing() { return !el.paused && SND.music; }, get needTap() { return should() && (el.paused || A.stuck) && (A.blocked || A.stuck); },
      get pos() { return !el.paused && !el.seeking && el.readyState > 2 && A.blessed && !A.stuck ? el.currentTime - LEAD : null; },
      /* 每一格叫一次；m＝配樂應該播到第幾秒（可以是負的，最早 -LEAD），1000＝演完、讓尾音自己收，null＝沒在演；real＝整點那場，要對真的時鐘，畫面不能等音樂 */
      sync(m, real = false) {
        live = real; want = m === null || m > 900 ? m : m + LEAD; if (want < 0 && want > -0.3 && want !== null) want = 0; if (m > 900 && m !== null) return; const t = now();
        if (!should()) { if (!el.paused && !busyPlay) el.pause(); else if (m === null) rewind(); return; }
        if (el.paused) { if (!A.blocked && !busyPlay && t > retry) { retry = t + 1; play(); } return; }
        if (el.currentTime !== last) { last = el.currentTime; still = 0; was = t; } else if (el.readyState > 2 && !el.seeking) { still += Math.min(0.25, t - was); was = t; if (still > 1.2) { A.stuck = true; still = 0; el.pause(); } }   // 說在播、其實沒往前走：當成沒聲音，請人點一下重來
        /* 對時：平常是畫面等音樂、跟著音樂走（show.js），音樂不動。iPhone 在音樂裡跳到別的秒數要一兩秒，跳完又慢了、又再跳，就會一直重複前面幾秒（Steven 1/1：「按了再看一次，他的音樂會一直Repeat前面幾秒」）。
           差到畫面等不了才跳，而且隔很久才准再跳一次 */
        const d = el.currentTime - want; if (!el.seeking && el.readyState > 2 && t - seekAt > (live ? 30 : 6) && (live ? Math.abs(d) > 1.5 : d < -WAIT - 0.5 || d > 60)) { seekAt = t; el.currentTime = want + 0.3; }
      },
    };
  })();

  /* ---------- 煙霧：每朵大煙火炸開後留下一團煙，跟著風慢慢飄、慢慢散，被旁邊還亮著的煙火照成那個顏色（Steven 1/1 的淡水照片）。
     很淡、只有幾團，減動態和很卡的手機不畫 ---------- */
  const SMOKE = [], NSMOKE = MOBILE ? 20 : 28; let smokeM = null, smokeA = null, smokeB = null, smokeC = null;
  {
    const W = 160, cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'), im = g.createImageData(W, W), P = new Float32Array(4096); let seed = 7; for (let i = 0; i < 4096; i++) P[i] = (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ns = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (i, k) => P[((i & 63) + (k & 63) * 64)]; return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; };
    const fb = (x, y) => { let s = 0, a = 0.5; for (let o = 0; o < 4; o++) { const v = ns(x, y); s += a * (0.55 * v + 0.45 * (1 - Math.abs(2 * v - 1))); const q = x * 1.62 - y * 1.22 + 11; y = x * 1.22 + y * 1.62 + 5; x = q; a *= 0.52; } return s; };   // 一團一團捲捲的
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const X = x / W * 2 - 1, Y = y / W * 2 - 1, n = fb(x / 34 + 3, y / 34 + 7), up = fb(x / 34 + 2.9, y / 34 + 6.8), d = Math.hypot(X, Y), al = clamp((n * 1.75 - 0.36 - d * 0.66) * 1.9, 0, 1), i = (y * W + x) * 4, l = clamp(0.62 + (n - up) * 2.6, 0.2, 1) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = l; im.data[i + 3] = al * 235; }
    g.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.premultiplyAlpha = true;
    const geo = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); geo.setAttribute('position', q.attributes.position); geo.setIndex(q.index); geo.instanceCount = 0; geo.boundingSphere = new THREE.Sphere(new V3(), 1e4);
    smokeA = new THREE.InstancedBufferAttribute(new Float32Array(NSMOKE * 4), 4); smokeB = new THREE.InstancedBufferAttribute(new Float32Array(NSMOKE * 4), 4); smokeC = new THREE.InstancedBufferAttribute(new Float32Array(NSMOKE * 4), 4); geo.setAttribute('aA', smokeA); geo.setAttribute('aB', smokeB); geo.setAttribute('aC', smokeC);
    smokeM = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...base, uniforms: { uTex: { value: tex } }, vertexShader: `attribute vec4 aA, aB, aC; varying vec2 vU, vP; varying vec4 vB; varying vec3 vC; void main() { vB = aB; vC = aC.rgb; vP = position.xy; float c = cos(aC.w), s = sin(aC.w); vU = mat2(c, s, -s, c) * position.xy * 0.5 + 0.5; vec4 m = viewMatrix * vec4(aA.xyz, 1.0); m.xy += position.xy * vec2(1.35, 0.85) * aA.w; gl_Position = aB.a <= 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * m; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec2 vU, vP; varying vec4 vB; varying vec3 vC; void main() { vec4 t = texture2D(uTex, vU); float e = smoothstep(1.0, 0.35, length(vP)), a = t.a * e; float lum = t.r / max(t.a, 0.01); gl_FragColor = vec4((vB.rgb * 0.5 + vC * (0.35 + lum * 0.9)) * a * vB.a, a * vB.a * 0.4); }` }));
    smokeM.frustumCulled = false; smokeM.visible = false; smokeM.renderOrder = 18; smokeM.raycast = () => {}; root.add(smokeM);
  }
  function puff(p, R, life = 7.5, low = 0) { const NS = Math.max(level(), own) > 1 ? 9 : NSMOKE; if (soft) return; let s = SMOKE.length < NS ? (SMOKE.push({}), SMOKE.at(-1)) : SMOKE.reduce((a, b) => (b.t / b.life > a.t / a.life ? b : a)); if (s.t !== undefined && s.t / s.life < 0.55 && SMOKE.length >= NS) return;
    Object.assign(s, { p: p.clone().add(tmp.set(rnd(-0.3, 0.3) * R, rnd(-0.75, -0.1) * R, rnd(-0.3, 0.3) * R)), R: R * rnd(0.5, 0.8), t: 0, life: life * rnd(0.85, 1.15), rot: rnd(0, 6.28), spin: rnd(-0.06, 0.06), low, c: new THREE.Color(0, 0, 0) }); }
  function drift(dt, n) {
    let k = 0;
    for (let i = SMOKE.length - 1; i >= 0; i--) { SMOKE[i].t += dt; if (SMOKE[i].t > SMOKE[i].life) SMOKE.splice(i, 1); }
    for (const s of SMOKE) {
      const u = s.t / s.life, size = s.R * (0.55 + 1.1 * Math.sqrt(u)); s.p.x += dt * 1.3; s.p.y -= dt * (s.low ? -0.5 : 0.35); let r = 0, g = 0, b = 0;
      for (const q of SLOTS) { if (!q.on || !(q.lit > 0.02) || !q.to) continue; const d = q.to.distanceToSquared(s.p), w = q.lit / (1 + d / (q.R * q.R * 1.4)), c = q.u.uC1.value; r += c.r * w; g += c.g * w; b += c.b * w; }
      const m = Math.max(1, Math.max(r, g, b) / 0.85), e = 1 - Math.exp(-dt * 5); s.c.r += (r / m - s.c.r) * e; s.c.g += (g / m - s.c.g) * e; s.c.b += (b / m - s.c.b) * e;
      smokeA.setXYZW(k, s.p.x, s.p.y, s.p.z, size); smokeB.setXYZW(k, 0.075, 0.08, 0.14, n * Math.min(1, s.t / 0.9) * Math.pow(1 - u, 1.3) * (s.low ? 0.26 : 0.52)); smokeC.setXYZW(k, s.c.r * 0.62, s.c.g * 0.62, s.c.b * 0.62, s.rot + s.spin * s.t); k++;
    }
    smokeM.geometry.instanceCount = k; smokeM.visible = k > 0 && n > 0.02; if (k) smokeA.needsUpdate = smokeB.needsUpdate = smokeC.needsUpdate = true;
  }

  /* 各島齊放：從全真島旁邊往外，一座接一座 */
  function salvo(half = -1, spread = 1.6) {
    const L = ring.filter((k, i) => (half < 0 || i % 2 === half) && inView(tmp.set(islands[k].x, 12, islands[k].z), -0.02)).map((k) => [Math.hypot(islands[k].x, islands[k].z), k]).sort((a, b) => a[0] - b[0]), far = L.length ? L.at(-1)[0] : 1;
    for (const [d, k] of L) queue.push([clk + (d / far) * spread + rnd(0, 0.12), () => small(k)]);
  }
  const NOFAN = new Set(Object.keys(PADS).filter((k) => [[-5, -35], [-32, 11]].some(([x, z]) => Math.hypot(PADS[k].x - x, PADS[k].z - z) < 9)));   // 這幾座煙火台旁邊就是樹或屋子，不噴火扇（newyear/tests/show.mjs clear 量的）
  /* 火扇：從海面往上噴的扇形。主島三座煙火台各一把，其他島看得到的輪流跟上，一路噴過去 */
  function mine(p, R, cols, isl) { const s = shoot(p, p.clone().setY(SEA + 1.2), 'mine', cols[0], cols[1], R, { rise: 0.02, gain: 0.95, out: new V3(isl.x, 0, isl.z) }); if (s && R > 9) puff(p.clone().setY(SEA + R * 0.3), R * 0.45, 4, 1); return s; }
  function fans(cols = pick(GOLDS), far = true, gap = 0.1, force = false) {
    if (soft || ((drone.on || pending) && !force)) return; const z = zoom(), T = islands.temple, see = (p) => inView(tmp.set(p.x, 4, p.z), 0.02), L = MAIN.filter(see).map((p) => [p, 22 * z, T]); if (far && level() < 2 && own < 2) for (const k of ring) { const p = PADS[k]; if (see(p) && !NOFAN.has(k)) L.push([p, 15 * z * rnd(0.9, 1.15), islands[k]]); }
    L.sort((a, b) => scrX(tmp.copy(a[0])) - scrX(tmp.copy(b[0]))); if (Math.random() < 0.5) L.reverse(); const few = L.length > 14 ? L.filter((_, i) => i % 2 === 0) : L; few.forEach(([p, R, I], i) => queue.push([clk + i * gap, () => mine(p, R, cols, I)]));
  }
  /* ---------- 一場的節目表：全部照配樂的時間（Steven 12/31：「根據配樂調整煙火和空拍機」「以配樂時間為主」）。
     m＝配樂第幾秒，第 3.9 秒是歸零的大爆點。煙火要提早升空，bang(m) 是「剛好在第 m 秒炸開」。
       3.9～27.5   歸零齊放、全真島煙火，每個重音一朵
      27.5～60.9   鏡頭到希望島，噴泉水舞
      60.9～84.5   鏡頭到青春舞台島，燈光秀
      84.6～127    空拍機：2027（90.9）→ 全真道院（100.6）→ 牽手的夥伴（109）→ 小船（119.8）
     126.8～152    兩記重擊之後，全真島第二輪煙火，噴泉和燈光一起跳
     152.2～162    停一下，再全部一起進來；空拍機第二次排出 2027
     167           2027 散開，最後一擊：滿天的大垂柳＋海面火扇＋各島齊放，慢慢落完 */
  const RISE = 1.55, SMALL = 1.15, c = () => pick(RICH), c2 = () => (Math.random() < 0.6 ? pick(GOLDS) : pick(RICH));
  function script(at) {
    const T = (m, f) => at(Math.max(0, m - ZERO), f), bang = (m, kind, side, hk, rk, cols, o = {}) => T(m - (o.rise || RISE), () => main(kind, side, hk, rk, cols || c(), o)), all = (m, half = -1) => T(m - SMALL, () => salvo(half, 0.5));
    if (soft) {   // 減少動態效果：煙火和隊形都是靜靜地淡入、淡出，沒有升空、飛行和運鏡
      for (let i = 0; i < 24; i++) T(4 + i * 7, () => main(['chrys', 'lotus', 'ring2', 'peony'][i % 4], 0, 0.8, drone.on ? 0.7 : 1, c())); for (let i = 0; i < 8; i++) T(4 + i * 21, () => ring.filter((k) => inView(tmp.set(islands[k].x, 12, islands[k].z), -0.02)).forEach((k, n) => n % 3 === i % 3 && small(k)));
      T(84.6, () => drone.start(camera, droneBox(), MAIN, DRONES)); T(154.4, () => drone.start(camera, droneBox(), MAIN, LAST)); return DUR - 1.2 - ZERO;
    }
    // 一、歸零：prelude() 已經讓第一批在第 3.9 秒炸開
    T(8, () => { rota = true; nextSmall = clk; });
    bang(5.95, 'peony', -0.85, 0.45, 0.76); bang(6.45, 'peony', 0.85, 0.7, 0.76); bang(7.9, 'ring2', 0, 0.9, 0.95, ['#38b2ff', '#ffc845']); all(8.9, 0);
    bang(10.83, 'lotus', -0.35, 0.55, 0.98, ['#ff4f9a', '#ffd9ea']); bang(11.9, 'palm', 0.85, 0.75, 0.8, [GOLD, HOT]); bang(13.3, 'chrys', 0.3, 0.95, 0.95, ['#2fa8ff', '#a6e4ff']); bang(14.8, 'peony', -0.8, 0.6, 0.78);
    bang(16.1, 'heart', 0.6, 0.6, 0.72, ['#ff3f6e', '#ffb3c8']); bang(17.9, 'chrys', -0.25, 0.9, 1, [RED, '#ffc23a']); bang(19.62, 'ring2', 0.7, 0.55, 0.8); bang(21.0, 'peony', -0.85, 0.5, 0.74); bang(21.6, 'peony', 0.85, 0.75, 0.74);
    bang(23.9, 'willow', 0, 1, 1, [GOLD, HOT]); bang(24.9, 'willow', -0.9, 0.8, 0.8, [GOLD, HOT]); bang(25.6, 'willow', 0.9, 0.9, 0.8, [GOLD, HOT]);
    for (const [m, far] of [[4.1, true], [7.9, false], [11.9, true], [16.1, false], [19.62, true], [23.9, true]]) T(m, () => fans(c2(), far));
    // 二、希望島噴泉水舞；三、青春舞台島燈光秀：近景裡，附近幾座島偶爾放一小朵當背景
    for (const m of [36.83, 43.2, 51.82, 58.9, 60.87]) T(m - SMALL, () => backdrop('hope')); for (const m of [66.8, 69.92, 72.7, 74.11, 77.8, 81.98, 84.35]) T(m - SMALL, () => backdrop('stage'));
    // 四、空拍機：鏡頭往回飛的時候就起飛
    T(27, () => { rota = false; }); T(86, () => { rota = true; });   // 近景時不在主角前面亂放
    T(84.6, () => { pending = { list: DRONES, t: clk }; });
    // 五、第二輪煙火：126.8、128.7 是整首最重的兩下
    bang(126.77, 'chrys', -0.8, 0.6, 0.85, [RED, '#ffc23a']); bang(126.9, 'chrys', 0.8, 0.8, 0.85, ['#2fa8ff', '#a6e4ff']); all(126.77); bang(128.67, 'chrys', 0, 0.95, 1.15, [GOLD, HOT]); bang(128.75, 'ring2', 0, 0.95, 1.02, ['#ff3f8e', '#ffd9ea']); all(128.67);
    [[131, 'peony', -0.85, 0.5, 0.78], [132.5, 'peony', 0.85, 0.7, 0.78], [134.45, 'ring2', 0, 0.85, 0.98], [136.42, 'lotus', -0.55, 0.5, 0.9, ['#ff4f9a', '#ffd9ea']], [138.4, 'palm', 0.8, 0.8, 0.85, [GOLD, HOT]], [139.35, 'peony', -0.8, 0.7, 0.8], [140.3, 'chrys', 0.1, 0.95, 1.08, [RED, '#ffc23a']], [142.2, 'heart', -0.6, 0.6, 0.75, ['#ff3f6e', '#ffb3c8']], [144.12, 'ring2', 0.65, 0.7, 0.88], [146.08, 'chrys', -0.5, 0.9, 0.95, ['#22d98a', '#ffe070']], [146.8, 'peony', 0.85, 0.5, 0.75], [148.47, 'chrys', 0, 0.8, 0.98, ['#8a5cff', '#ff9be8']], [149.6, 'willow', -0.8, 0.95, 0.85, [GOLD, HOT]], [150.4, 'willow', 0.8, 0.95, 0.85, [GOLD, HOT]]].forEach((a) => bang(...a));
    for (const [m, far] of [[126.77, true], [128.67, true], [134.45, false], [138.4, true], [142.2, false], [146.08, true], [149.6, true]]) T(m, () => fans(c2(), far));
    T(150.6, () => { rota = false; });
    // 六、停一下（152.2～153.2，各島左一批、右一批），再一起進來
    all(152.2, 0); all(152.85, 1); all(153.8);
    T(154.4, () => { pending = { list: LAST, t: clk }; });
    [[153.8, 'chrys', 0, 0.95, 0.9, [RED, '#ffc23a']], [155.3, 'peony', -0.9, 0.7, 0.68], [156.2, 'peony', 0.9, 0.8, 0.68], [157.7, 'ring2', 0, 0.95, 0.8], [158.7, 'peony', -0.7, 0.8, 0.66], [159.58, 'chrys', 0.6, 0.85, 0.75, ['#2fa8ff', '#a6e4ff']], [160.6, 'chrys', -0.3, 0.95, 0.8, ['#ff3f8e', '#ffb3d1']], [161.5, 'peony', 0.9, 0.7, 0.66]].forEach((a) => bang(...a)); T(156, () => { rota = true; }); T(162.5, () => { rota = false; });
    // 七、最後一擊
    bang(167, 'willow', 0, 1, 1.2, [GOLD, HOT], { rise: 2.2, huge: true }); bang(167.05, 'willow', -0.95, 0.85, 0.95, [GOLD, HOT], { rise: 2, huge: true }); bang(167.1, 'willow', 0.95, 0.85, 0.95, [GOLD, HOT], { rise: 2, huge: true }); all(167); bang(167.6, 'ring2', 0, 0.98, 0.9, ['#fff0c0', '#ffd35c'], { rise: 2 });
    T(165.2, () => fans(['#ffb648', '#ffe6a0'], true, 0.07, true)); T(167, () => fans(['#fff3dc', '#ffd27a'], true, 0.05, true));
    return DUR - 1.2 - ZERO;
  }
  const DRONES = [['year', 6.3, 7], ['temple', 2.7, 5.7], ['friends', 2.7, 7.6], ['boat', 3.2, 7.6]], LAST = [['year2', 6.2, 6.3]];   // [圖案, 飛幾秒, 停幾秒]
  const watching = () => K.watching && K.watching();
  function prelude() {   // 還在數「2、1」時就升空，歸零那一刻剛好炸開
    if (soft) return; queue.push([clk, () => main('chrys', 0, 0.85, 1.1, [RED, '#ffc23a'], { rise: 1.6 })]); queue.push([clk + 0.1, () => main('peony', -0.9, 0.5, 0.72, [GOLD, HOT], { rise: 1.5 })]); queue.push([clk + 0.1, () => main('peony', 0.9, 0.6, 0.72, [GOLD, HOT], { rise: 1.5 })]);
    queue.push([clk + 1.6 - SMALL, () => salvo(-1, 1.6)]);
  }
  /* 近景時的背景煙火：鏡頭看得到、在主角後面或畫面兩側的島，不會擋在噴泉和舞台前面 */
  function backdrop(key) { const h = islands[key], L = ring.filter((k) => k !== key && Math.hypot(islands[k].x - h.x, islands[k].z - h.z) > 20 && inView(tmp.set(islands[k].x, 12, islands[k].z), -0.05) && (Math.abs(scrX(tmp) - 0.5) > 0.3 || camera.position.distanceTo(tmp) > camera.position.distanceTo(new V3(h.x, 12, h.z)) + 12)); for (let i = 0; i < 3 && L.length; i++) small(L.splice((Math.random() * L.length) | 0, 1)[0]); }

  /* ---------- 手機順不順：演出中每 2 秒量一次，連續兩次不夠順才少畫一點（先減火花和陪襯，倒影和煙霧留到最後），不動群島本身的畫質。
     Steven 1/1：「為什麼實際的畫面沒有像你上面的預覽圖……是我手機不好嗎？」→ 以前太敏感，剛開演頓一下就把倒影拿掉、整場不加回來。
     iPhone 開省電模式時，系統把網頁固定在每秒 30 格，也不是跑不動：
     整段都沒有快過 28 毫秒的格子，就當成被固定在 30 格，掉到 23 格以下才減；開演頭 4 秒（第一次畫、編著色器）不算；之後順了會加回來一次 ---------- */
  let own = 0, mT = 0, mN = 0, mMin = 1, bad = 0, good = 0, age = 0, back = false;
  function gauge(raw) {
    age += raw; if (raw > 0.4 || age < 4) { mT = mN = 0; mMin = 1; return; } mT += raw; mN++; mMin = Math.min(mMin, raw); if (mT < 2) return;
    const fps = mN / mT, cap = mMin > 0.028, low = fps < (cap ? 23 : 36), fine = cap ? fps > 28 : fps > 50; mT = mN = 0; mMin = 1; bad = low ? bad + 1 : 0; good = fine ? good + 1 : 0;
    if (bad > 1 && own < 2) { own++; bad = 0; } else if (good > 3 && own && !back) { own--; back = true; good = 0; }
  }

  let dirty = false, pending = null, hold = false, musicT = -1, danceK = 0, ending = false;
  function step(dt) {
    clk += dt; if (dt > 0) for (const [o] of K.movers) { const u = o.userData, q = o.position; if (u.nyP) { const v = u.nyV || (u.nyV = new V3()); v.lerp(tmp2.copy(q).sub(u.nyP).divideScalar(dt), 0.3); if (v.length() > 40) v.set(0, 0, 0); u.nyP.copy(q); } else u.nyP = q.clone(); }
    const n = night(), lv = Math.max(level(), own);
    if (!soft) NOW.value = clk; DAY.value = 1 - THREE.MathUtils.smoothstep(n, 0.12, 0.6); renderer.getDrawingBufferSize(RES.value); PXR.value = renderer.getPixelRatio();
    if (live) {
      for (let i = 0; i < queue.length; i++) if (queue[i][0] <= clk) { const f = queue[i][1]; queue.splice(i--, 1); f(); }
      if (rota && !drone.on && !pending && clk >= nextFill) { nextFill = clk + rnd(0.45, 0.85) * (lv ? 1.6 : innerWidth > innerHeight * 1.2 ? 0.6 : 1); if (SLOTS.filter((s) => s.on && s.big).length < 18) main1(pick(['peony', 'chrys', 'ring', 'palm', 'peony']), rnd(-1, 1), rnd(0.25, 1), rnd(0.5, 0.82), tone(), { wide: true }); }   // 主秀的空檔也不讓夜空空著
      if (rota && clk >= nextSmall) { nextSmall = clk + rnd(0.4, 0.8) * (1.5 - dance.at(dance.M.value, 3) * 0.8) * (lv ? 1.5 : 1) * (drone.on ? 1.9 : 1); const k = nextVisible(); if (k && SLOTS.filter((s) => s.on && !s.big && s.kind !== 'mine').length < (drone.on ? 10 : 30)) { small(k); if (!drone.on && !lv) { const k2 = nextVisible(); if (k2 && k2 !== k) queue.push([clk + 0.22, () => small(k2)]); } } }
    }
    if (pending && !drone.on) { const b = droneBox(), late = clk - pending.t; if (b && (templeSeen() || watching())) { drone.start(camera, b, MAIN, pending.list.map((x, i) => (i ? x : [x[0], Math.max(2, x[1] - late), x[2]]))); pending = null; } else if (late > 5) pending = null; }   // 鏡頭還在飛回來、看不到天空時先等一下，飛行時間扣掉等的，排好的時刻不變
    if (drone.on) drone.step(dt, camera, droneBox() || db);
    danceK += ((live && !ending ? 1 : 0) - danceK) * (1 - Math.exp(-dt * (ending ? 3 : 20))); if (danceK > 0.01) dance.step(musicT, dt, danceK); else if (dance.water.visible || dance.beams.visible) dance.hide();
    let g = 0;
    LOD.value = lv > 1 ? 0.5 : lv ? 0.75 : 1;
    for (const s of SLOTS) {
      if (!s.on) continue; const T = clk - s.t0, B = T - s.rise, life = soft ? 5.2 : s.life;
      if (B > life) { free1(s); continue; }
      const mir = lv < 2 && !soft && (s.big || s.kind === 'mine') && DAY.value < 0.5 ? 1 : 0; s.u.uT.value = soft ? s.life * 0.3 : Math.max(0, B); s.u.uAl.value = soft ? Math.min(1, B / 1.2, (life - B) / 1.6) : 1;
      if (s.r) { if (!soft && T < s.rise + 0.8) pack(s.r.row, s.ur, T, mir); else { s.r.on = false; PAR[s.r.row * 36 + 3] = -1; s.r = null; } }
      s.burst.visible = B >= 0; if (B >= 0 && !s.popped) { s.popped = true; if (s.big && (!lv || Math.random() < 0.6) && !drone.on) puff(s.to, s.R); }
      const k = B < 0 ? 0 : soft ? s.u.uAl.value * 0.6 : Math.min(1, B / 0.18) * Math.exp(-B * (s.kind === 'willow' ? 0.5 : s.kind === 'chrys' ? 0.75 : 1)); s.lit = soft ? 0 : k * (s.big ? 1 : 0.5);   // 亮起來用 0.18 秒、慢慢暗下去：不會一閃一閃
      pack(s.row, s.u, B >= 0 ? s.u.uT.value : -1, mir, s.glow ? k * (s.big ? 0.34 : s.kind === 'mine' ? 0.34 : 0.17) * (1 - DAY.value) : 0);
      if (s.big && k > 0) { g += k * 0.5; glow.c.lerp(s.u.uC1.value, 0.04); }
    }
    let any = false; for (const p of POOLS) { let hi = -1; for (let i = p.list.length - 1; i >= 0; i--) if (p.list[i].on) { hi = i; break; } p.g.instanceCount = (hi + 1) * p.n; p.mesh.visible = hi >= 0; p.mir.visible = hi >= 0 && lv < 2 && !soft && DAY.value < 0.5; if (hi >= 0) any = true; }
    POOLS.sea.visible = any && DAY.value < 0.98; if (any || dirty) TEX.needsUpdate = true; dirty = any;
    drift(dt, 1 - DAY.value);
    glow.k += (Math.min(1, g) - glow.k) * Math.min(1, dt * 6);
  }
  function clear() { wash.a = 0; queue = []; rota = live = over = false; pending = null; drone.stop(); dance.hide(); danceK = 0; SMOKE.length = 0; smokeM.visible = false; for (const s of SLOTS) if (s.on) free1(s); for (const p of POOLS) p.mesh.visible = p.mir.visible = false; POOLS.sea.visible = false; TEX.needsUpdate = true; glow.k = 0; }
  /* 水面上的倒影（reflect.js）：燈籠、火把、舞台煙花、電視牆，加上倒數的數字（wash：show.js 每一格給顏色和亮度）和 1/2 的會考拱門 */
  const wash = { c: '#ffb42e', a: 0 }, TP = islands.temple, GT = K.gate, reflect = createReflect({ THREE, root, base, soft, SEA, lanterns, torches: K.torches, spots: [...dance.spots, { p: new V3(TP.x, 30, TP.z), r: 11, get c() { return wash.c; }, on: () => wash.a }, ...(GT ? [{ p: new V3(GT.x, 3.4, GT.z), r: 3.2, c: '#ff5a48', on: () => (K.exam && K.exam() ? 0.5 : 0) }] : [])] });
  const FOG = { near: scene.fog.near, far: scene.fog.far, on: -1 }, NIGHT_SKY = new THREE.Color('#18203f'), NIGHT_SEA = new THREE.Color('#1c2552'), warm = new THREE.Color(); let air = 0; const DUSK = new THREE.Color(1.05, 0.6, 1);   // 映亮的天空偏紫紅，不會灰灰的
  return {
    /* 紅燈籠和煙火台：這幾天一直都在；晚上燈籠亮起來 */
    decor(on) { root.visible = on; const n = night(); if (on) reflect.step(n);  lanternM.emissiveIntensity = 0.12 + n * 0.75; capM.emissiveIntensity = 0.1 + n * 0.5; },
    ZERO, DUR, LEAD, STEP, WAIT, prelude, dance, wash, reflect, set music(m) { musicT = m; },
    begin() { clear(); live = true; ending = false; musicT = -1; own = bad = good = age = 0; back = false; mT = mN = 0; mMin = 1; }, script, sound,
    pads: () => MAIN.map((p) => new V3(p.x, SEA + 1.2, p.z)),   // 三座煙火台：倒數的空拍機從這裡起飛
    finish(fast) { wash.a = 0; queue = []; rota = false; ending = true; if (fast) { drone.stop(); for (const s of SLOTS) if (s.on && s.t0 + s.rise > clk) free1(s); } }, clear,
    /* 每一格叫一次（天色算完之後、畫面畫之前）；k：看秀的暗度 0～1 */
    frame(raw, k) {
      if (!hold) { if (!K.noGauge) gauge(raw); step(Math.min(raw, 0.25)); }
      air += (glow.k - air) * Math.min(1, Math.min(raw, 0.25) * 1.2);   // 夜空被煙火映亮：慢慢亮、慢慢暗，不會閃
      const n = night() * k; if (n > 0) { scene.background.lerp(NIGHT_SKY, n * 0.7); if (glow.k > 0.003) scene.background.add(warm.copy(glow.c).multiplyScalar(air * n * 0.085).multiply(DUSK)); scene.fog.color.copy(scene.background); K.water.material.color.lerp(NIGHT_SEA, n * 0.86); K.hemi.intensity *= 1 - n * 0.22;   // 夜色再深一點，煙火才跳得出來
        }
      const far = camera.position.distanceTo(target); if (FOG.on !== k || Math.abs(FOG.d - far) > 0.5) { FOG.on = k; FOG.d = far; const c = Math.min(1, k * 1.2); const w = clamp((far - 100) / 126, 0.15, 1); scene.fog.near = FOG.near + (Math.min(FOG.near, far + 120 * w) - FOG.near) * c; scene.fog.far = FOG.far + (Math.min(FOG.far, far + 250 + 140 * w) - FOG.far) * c; }   // 橫拿時看得到海平面：霧拉近一點，海才會淡進夜空，不會有一條硬邊
      for (const [p, u, sz] of K.tilt) p.uniforms[u].value = (1.3 / sz()) * (1 - 0.78 * n);   // 看秀時移軸的模糊收起來，煙火和隊形才清楚；演完回到原本的值
      if (glow.k > 0.003) { K.hemi.intensity += glow.k * n * 0.4; warm.copy(glow.c).lerp(K.white, 0.45); K.hemi.color.lerp(warm, glow.k * n * 0.5); }   // 主島的煙火把島映亮一點點
    },
    compile() { const L = [...POOLS.flatMap((p) => [p.mesh, p.mir]), POOLS.sea, smokeM, drone.body, drone.mir, reflect.mesh, ...dance.list]; for (const m of L) m.visible = true; try { renderer.compile(root, camera, scene); } catch (e) {} for (const m of L) m.visible = false; },
    dbg: { K, drone, free, SLOTS, POOLS, PADS, MAIN, STYLE, KIND, GEO, root, main, small, salvo, dance, ring, step, lanterns, clear, get clk() { return clk; }, get queue() { return queue; }, get own() { return own; }, pace(list) { own = bad = good = age = 0; back = false; mT = mN = 0; mMin = 1; for (const r of list) gauge(r); return own; }, set hold(v) { hold = v; }, set lv(v) { fixLv = v; }, SMOKE, NOFAN },
  };
}
