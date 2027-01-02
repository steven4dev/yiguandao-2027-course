/* 動畫風打樣：換島上的樹、草、石頭、地面和光線；建築和道具照材質加細節（houses.js、props.js）。小人偶、建築、拂塵、石雕的造型和位置都不變。
   只在 walk/anime/index.html（由 build.mjs 從 walk/index.html 產生）裡執行；正式頁和原本的試走頁都沒有載入這個檔案。
   分兩步：plant() 在 createWalk 之前換掉會擋路的東西（樹、石頭、石雕表面），走路頁量「哪裡不能穿過」時量到的就是新的模型；
           live() 在 createWalk 之後種草、換岸邊的石頭和天空，並依距離和順暢度自動減量。
   畫法：每種表面自己畫「亮面」和「暗面」兩套顏色（亮面暖、暗面冷），太陽照到多少決定用哪一套；葉子的受光看整團樹冠的方向，不看單片葉子。
   座標：拂塵淨心島用 mark（岩石堆那一組）的區域座標，+z 朝棧橋；另外兩座用島自己的區域座標，棧橋口、橋口、建築在哪裡都是現場量的，不寫死。 */
export const VER = 'v270102.1';

// 換成動畫風的島（拂塵淨心島另外手工做，不在這裡）；一批一批加
import { createHouses } from './houses.js?v=v270102.1';
import { createProps } from './props.js?v=v270102.1';
export const LIST = ['dock', 'gate'];
// 還走不上去的島：只換自然景物，樹和草用減量的版本；一座一座慢慢鋪，不會卡住畫面
export const FAR = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'p2', 'p4', 'p6', 'p8', 'g1', 'g2', 'g4', 'g5', 'g6', 'g7', 'g8', 'hope', 'yoga', 'chef', 'temple', 'newisle', 'zhongyi', 'truth', 'jishi', 'puti', 'stage', 'touhu', 'xuanguan', 'xinmo', 'bottle', 'tongxin', 'zhili', 'rixing'];
// 磚瓦打樣：先做這兩座島的建築
const HOUSES = ['dock', 'g3', 'temple'];
// 其他島：建築和道具照材質換畫法（props.js），一批一批加
const PROPS = FAR.filter((k) => !['temple', 'xuanguan'].includes(k));
const CORNER = { dock: 2, g3: 1 };

export function createAnime(K) {
  const { THREE, scene, mesh, hexEdge, fcIsl } = K, V3 = THREE.Vector3;
  const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let seed = 7301; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + rnd() * (b - a);   // 固定種子：每次打開都長一樣
  /* 一座島一份：root＝用哪一組的區域座標、G＝新東西都放這裡、dark＝要變暗的地方、soil＝哪裡是泥土。下面的函式都對「正在做的那座島」動手，use() 切換 */
  const site = (key, isl, root, sd) => { const g = new THREE.Group(); g.userData.noMerge = g.userData.noGhibli = true; return { key, isl, root, G: g, dark: [], sd, u: { uMap: { value: null }, uInv: { value: new THREE.Matrix4() } } }; };
  const FC = site('fuchen', fcIsl, fcIsl.mark, 7301), SMALL = [...LIST, ...FAR].map((k) => k === 'gate' ? K.gateIsl : K.islands[k]).filter(Boolean).map((isl, i) => Object.assign(site(isl.key, isl, isl.group, 4127 + i * 977), { far: FAR.includes(isl.key) })), SITES = [FC, ...SMALL];
  let S0, G, mark, dark, R0; const use = (o) => { if (S0) S0.sd = seed; S0 = o; seed = o.sd; G = o.G; mark = o.root; dark = o.dark; R0 = o.isl.R; };
  const UP = new V3(0, 1, 0);

  /* ================= 雜訊：一張 256×256、可以無縫重複的貼圖，全部的筆觸、裂縫、色塊都從這裡取 ================= */
  const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 144665) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const vn = (x, y, per, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), m = (a) => ((a % per) + per) % per; const a = hash(m(i), m(j), s), b = hash(m(i + 1), m(j), s), c = hash(m(i), m(j + 1), s), d = hash(m(i + 1), m(j + 1), s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const noiseTex = (() => {
    const N = 256, px = new Uint8Array(N * N * 4), CELL = 6, pt = (i, j) => [i + 0.15 + 0.7 * hash(((i % CELL) + CELL) % CELL, ((j % CELL) + CELL) % CELL, 91), j + 0.15 + 0.7 * hash(((i % CELL) + CELL) % CELL, ((j % CELL) + CELL) % CELL, 92)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, o = (y * N + x) * 4;
      const a = vn(u * 5, v * 5, 5, 1) * 0.55 + vn(u * 11, v * 11, 11, 2) * 0.28 + vn(u * 23, v * 23, 23, 3) * 0.17;
      const b = vn(u * 19, v * 19, 19, 4) * 0.45 + vn(u * 41, v * 41, 41, 5) * 0.33 + vn(u * 83, v * 83, 83, 6) * 0.22;
      const wx = u * CELL + (vn(u * 12, v * 12, 12, 7) - 0.5) * 0.7, wy = v * CELL + (vn(u * 12, v * 12, 12, 8) - 0.5) * 0.7, ci = Math.floor(wx), cj = Math.floor(wy); let d1 = 9, d2 = 9;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const [qx, qy] = pt(ci + i, cj + j), d = Math.hypot(qx - wx, qy - wy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      const s = vn(u * 6 + vn(u * 4, v * 4, 4, 9) * 1.2, v * 40, 40, 10) * 0.6 + vn(u * 13, v * 90, 90, 11) * 0.4;   // 橫向的筆觸
      px[o] = a * 255; px[o + 1] = b * 255; px[o + 2] = clamp((d2 - d1) * 2.2, 0, 1) * 255; px[o + 3] = s * 255;
    }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();

  /* ================= 地圖：哪裡是泥土、哪裡靠近石頭（變暗）、草長多高 ================= */
  const SR = 9.6; FC.mw = 27.4; for (const o of SMALL) o.mw = 2 * o.isl.R + 1;
  const STATUES = Array.from({ length: 12 }, (_, i) => { const a = Math.PI / 12 + i * Math.PI / 6; return [Math.sin(a) * SR, Math.cos(a) * SR - 0.6]; });
  const RING = []; for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; if (STATUES.some((_, i) => Math.abs(((a - (Math.PI / 12 + i * Math.PI / 6) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.14)) continue; RING.push([Math.sin(a) * SR, Math.cos(a) * SR - 0.6]); }
  const STEPS = [0, 1, 2, 3].map((i) => [i % 2 ? 0.35 : -0.35, 5.2 + i * 1.5]);
  const wob = (x, z) => (vn(x * 0.55 + 40, z * 0.55 + 40, 999, 21) - 0.5) * 1.5 + (vn(x * 1.7 + 40, z * 1.7 + 40, 999, 22) - 0.5) * 0.6;
  const soilAt = (x, z) => S0.soil(x, z);
  FC.soil = (x, z) => {   // 正的＝泥土，負的＝草，數字是離交界多遠
    const c = Math.hypot(x, z + 0.6); let d = -9;
    if (z > 3) d = Math.max(d, 1.25 + 0.35 * Math.sin(z * 0.9) + sst(9.5, 12, z) * 0.7 - Math.abs(x + 0.25 * Math.sin(z * 0.7)));   // 棧橋到拂塵前的小路
    d = Math.max(d, 5.55 - c);                                                                   // 岩石堆外圈，走的人最多
    for (const [a, b] of STATUES) d = Math.max(d, 1.5 - Math.hypot(x - a, z - b));
    for (const [a, b] of RING) d = Math.max(d, 0.38 - Math.hypot(x - a, z - b));
    d = Math.max(d, 0.35 - Math.abs(c - SR) - sst(-1, 5, -z) * 0.6);                             // 環島步道：前半圈踩出一條土痕，後面草蓋過去
    return d + wob(x, z) * 0.8;
  };
  function* bakeMap() {   // dark：[x, z, 半徑, 往外暈開多少]：石頭、樹幹、石座底下的暗
    if (S0 === FC) for (const [a, b] of STATUES) dark.push([a, b, 1.3, 0.75]); if (S0 === FC) { for (const [a, b] of RING) dark.push([a, b, 0.4, 0.18]); for (const [a, b] of STEPS) dark.push([a, b, 0.74, 0.22]); }
    const MW = S0.mw, MN = !S0.far ? 384 : R0 > 9 ? 224 : 128, me = S0;
    const px = new Uint8Array(MN * MN * 4);
    for (let j = 0; j < MN; j++) { if (j % 8 === 7) yield; for (let i = 0; i < MN; i++) { const x = ((i + 0.5) / MN - 0.5) * MW, z = ((j + 0.5) / MN - 0.5) * MW, o = (j * MN + i) * 4; let k = 0; for (const [a, b, r, w] of dark) { const q = Math.hypot(x - a, z - b) - r; if (q < w) k = Math.max(k, 1 - clamp(q / w, 0, 1)); }
      px[o] = clamp(0.5 + soilAt(x, z) * 0.42, 0, 1) * 255; px[o + 1] = k * k * 255; px[o + 3] = 255; } }
    const t = new THREE.DataTexture(px, MN, MN, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; me.u.uMap.value = t;
  }

  /* ================= 上色：一套共用的著色器，各種表面只寫自己的顏色 ================= */
  const U = { uN: { value: noiseTex }, uT: { value: 0 }, uSun: { value: new V3(0.45, 0.8, 0.4) }, uFoot: { value: new V3(0, -99, 0) }, uThin: { value: 1 }, uK: { value: new Float32Array(64).fill(1) } };
  const gl = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
  const mats = [];
  // 樹冠擋在鏡頭和小人偶中間時，中間那一段讓開：葉子縮起來、樹幹和樹心用細點淡掉，永遠看得到自己
  // 樹擋在鏡頭和小人偶中間時，整棵一起縮進地裡，讓開之後再長回來（地上的影子還在）。aE＝這棵樹冠的中心、它是第幾棵；0 號是不用讓開的（走不上去的島）
  const SEE = 'attribute vec4 aE; uniform float uK[64]; ', SINK = '{ float k = uK[int(aE.w + 0.5)]; k = k * k * (3.0 - 2.0 * k); wp.xyz = mix((modelMatrix * vec4(aE.x, 0.0, aE.z, 1.0)).xyz, wp.xyz, k); }', TR = [];
  const withE = (g, e) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(e, i * 4); g.setAttribute('aE', new THREE.BufferAttribute(a, 4)); return g; };
  function paint(name, { vd = '', vl = '', vw = '', fd = '', body, side = THREE.FrontSide, lo = 0.16, hi = 0.42, u = null, em = '', al = '1.0' }) {   // u：這座島自己的地圖和座標
    const m = new THREE.ShaderMaterial({ name: 'anime-' + name, side, lights: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]),
      vertexShader: `#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
varying vec3 vP; varying vec3 vN; uniform float uT; uniform vec3 uFoot; uniform float uThin; uniform sampler2D uN;
${vd}
void main() {
  vec3 p = position, nn = normal; mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = modelMatrix * instanceMatrix;
  #endif
  ${vl}
  vec3 wn = normalize(mat3(M) * nn); vec4 wp = M * vec4(p, 1.0);
  ${vw}
  vP = wp.xyz; vN = wn; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  vec3 transformedNormal = (viewMatrix * vec4(wn, 0.0)).xyz; vec4 worldPosition = wp;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}`,
      fragmentShader: `#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
varying vec3 vP; varying vec3 vN; uniform sampler2D uN; uniform sampler2D uMap; uniform float uMW; uniform vec3 uSun; uniform mat4 uInv;
vec2 loc(vec3 p) { return (uInv * vec4(p, 1.0)).xz; }
vec4 nz(vec2 q) { return texture2D(uN, q); }
float grain() { return 0.88 + 0.24 * nz(vec2(vP.x + vP.z * 0.8, vP.y * 1.2 + vP.z * 0.6 - vP.x * 0.4) * 1.55).g; }
vec4 tri(vec3 q, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return nz(q.zy) * w.x + nz(q.xz) * w.y + nz(q.xy) * w.z; }
// 草地的顏色：地面和每一根草用同一個算法，草根才會融進地面
void meadow(vec2 q, out vec3 lit, out vec3 shade) { float a = nz(q * 0.043).r, b = nz(q.yx * 0.11 + 0.3).r; float k = smoothstep(0.36, 0.64, a * 0.7 + b * 0.3), y = smoothstep(0.55, 0.75, b);
  lit = mix(${gl('#5fa634')}, ${gl('#95c93f')}, k); lit = mix(lit, ${gl('#c3da58')}, y * 0.35); shade = mix(${gl('#2a7046')}, ${gl('#3c8f4c')}, k); }
${fd}
void main() {
  vec3 n = normalize(vN), lit = vec3(1.0), shade = vec3(0.4); float occ = 1.0, wrapK = 0.0;
  {
  ${body}
  }
  float sh = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  if (receiveShadow) sh = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
  #endif
  float ndl = (dot(n, uSun) + wrapK) / (1.0 + wrapK), k = smoothstep(${lo.toFixed(2)}, ${hi.toFixed(2)}, ndl * (0.35 + 0.65 * occ)) * sh, top = smoothstep(0.45, 0.95, ndl);
  vec3 sun = directionalLights[0].color, amb = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.72 + 0.28 * n.y);
  vec3 c = mix(shade * amb * (0.42 + 0.34 * occ), lit * (amb * 0.2 + sun * (0.235 + 0.085 * top)), k);
  ${em}
  gl_FragColor = vec4(c, ${al});
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
    Object.assign(m.uniforms, U, u); mats.push(m); return m;
  }
  const add = (g, m, cast = true, recv = true, parent = G) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; };

  /* ================= 石頭：圓球用十幾個平面切出稜角，稜線磨亮、加裂縫，朝上的面長青苔 ================= */
  const balls = {};
  function ball(d) {   // 把 three 的正二十面體球併成共用頂點的版本
    if (balls[d]) return balls[d]; const p = new THREE.IcosahedronGeometry(1, d).attributes.position, map = new Map(), v = [], idx = [];
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((q) => Math.round(q * 1e4)).join(); let j = map.get(k); if (j == null) { j = v.length; map.set(k, j); v.push(new V3().fromBufferAttribute(p, i).normalize()); } idx.push(j); }
    return (balls[d] = { v, idx });
  }
  function stoneShape(sd, flatTop = 0.7) {   // 傳回 f(方向) → [離中心多遠, 稜線程度]
    let s = sd * 7919 + 13; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 5; i++) r();
    const pl = [[0.08 * (r() - 0.5), 1, 0.08 * (r() - 0.5), flatTop], [0, -1, 0, 0.75]]; const n = 6 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 0.55, y = (r() - 0.35) * 0.9, q = Math.sqrt(1 - Math.min(0.9, y * y)); pl.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.66 + r() * 0.24]); }
    for (let i = 0; i < 4; i++) { const a = r() * 6.283; pl.push([Math.cos(a) * 0.7, 0.71, Math.sin(a) * 0.7, 0.74 + r() * 0.16]); }
    const o1 = r() * 90, o2 = r() * 90;
    return (d) => { let a = 1.04, b = 9; for (const [x, y, z, h] of pl) { const q = d.x * x + d.y * y + d.z * z; if (q < 0.05) continue; const t = h / q; if (t < a) { b = a; a = t; } else if (t < b) b = t; }
      const e = b - a, m = a - 0.035 * Math.exp(-e * 26); const u = Math.atan2(d.x, d.z) * 1.6 + o1, w = d.y * 3 + o2;
      return [m * (1 + (vn(u * 1.3, w * 1.3, 999, 31) - 0.5) * 0.05 + (vn(u * 3.5, w * 5.5, 999, 32) - 0.5) * 0.035), 1 - sst(0.0, 0.09, e)]; };
  }
  // list：{x,y,z,r,sx,sy,sz,ry,tilt,seed,d}；埋在別塊裡面、埋在土裡的三角形不要
  function stones(list, cull = true) {
    for (const o of list) { o.f = stoneShape(o.seed, o.flat); o.m = new THREE.Matrix4().compose(new V3(o.x, o.y, o.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tx || 0, o.ry || 0, o.tz || 0)), new V3(o.r * (o.sx || 1), o.r * (o.sy || 1), o.r * (o.sz || 1))); o.inv = o.m.clone().invert(); }
    const P = [], Nn = [], E = [], I = [], q = new V3(), d2 = new V3(), a = new V3(), b = new V3(), c = new V3(), tA = new V3(), tB = new V3(), nm = new THREE.Matrix3();
    const inside = (w, me) => { if (w.y < -0.03) return true; for (const o of list) { if (o === me) continue; q.copy(w).applyMatrix4(o.inv); const L = q.length(); if (L < 0.35) return true; if (L > 1.1) continue; if (L < o.f(q.divideScalar(L))[0] - 0.16) return true; } return false; };
    for (const o of list) { const { v, idx } = ball(o.d || 5), base = P.length / 3, hid = []; nm.getNormalMatrix(o.m); const W = [];
      for (const d of v) { const [r, e] = o.f(d); a.copy(d).multiplyScalar(r); tA.set(d.z, 0, -d.x); if (tA.lengthSq() < 1e-6) tA.set(1, 0, 0); tA.normalize(); tB.crossVectors(d, tA); const h = 0.045;
        d2.copy(d).addScaledVector(tA, h).normalize(); b.copy(d2).multiplyScalar(o.f(d2)[0]).sub(a); d2.copy(d).addScaledVector(tB, h).normalize(); c.copy(d2).multiplyScalar(o.f(d2)[0]).sub(a); c.crossVectors(b, c).normalize(); if (c.dot(d) < 0) c.negate(); c.applyMatrix3(nm).normalize();
        a.applyMatrix4(o.m); W.push(a.clone()); Nn.push(c.x, c.y, c.z); E.push(e, o.tone == null ? hash(o.seed, 5, 5) : o.tone); P.push(a.x, a.y, a.z); hid.push(cull && inside(a, o)); }
      for (let i = 0; i < idx.length; i += 3) if (!(hid[idx[i]] && hid[idx[i + 1]] && hid[idx[i + 2]])) I.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I); return g;
  }
  const rockBody = `vec4 a = tri(vP * 0.16 + vE.y * 3.0, n), b = tri(vP * 0.47 + 0.3, n);
  n = normalize(n + (vec3(b.r, a.g, b.g) - 0.5) * 0.26); float cr = smoothstep(0.015, 0.06, a.b + (b.g - 0.5) * 0.06), tone = a.r * 0.6 + b.r * 0.4;
  lit = mix(${gl('#a39886')}, ${gl('#d6cab2')}, smoothstep(0.34, 0.66, tone + (vE.y - 0.5) * 0.25)); shade = mix(${gl('#525a70')}, ${gl('#7b8395')}, smoothstep(0.3, 0.7, tone));
  float edge = smoothstep(0.45, 0.95, vE.x + (b.g - 0.5) * 0.5); lit = mix(lit, ${gl('#f2e8d0')}, edge * 0.55); shade = mix(shade, ${gl('#a3b0bd')}, edge * 0.3);
  float gn = grain(); lit *= mix(vec3(0.5, 0.47, 0.48), vec3(1.0), cr) * gn; shade *= mix(0.62, 1.0, cr) * gn;
  float str = smoothstep(0.58, 0.72, nz(vec2(vP.x * 0.05 + vP.z * 0.05, vP.y * 0.3)).a); lit *= 1.0 - 0.13 * str;`;
  const mossBody = (lo, hi) => `float mo = smoothstep(${lo}, ${hi}, vN.y + (a.r - 0.5) * 1.1 + (b.g - 0.5) * 0.35); vec3 ml = mix(${gl('#5f9a36')}, ${gl('#a3c94c')}, b.r), ms = mix(${gl('#2c6a44')}, ${gl('#47864b')}, b.r); lit = mix(lit, ml, mo); shade = mix(shade, ms, mo); n = normalize(mix(n, vN + (vec3(b.r, 0.5, b.g) - 0.5) * 0.7, mo));`;
  const vE = 'attribute vec2 aE; varying vec2 vE;';
  const rockM = paint('rock', { vd: vE, vl: 'vE = aE;', fd: 'varying vec2 vE;', body: rockBody + mossBody('0.9', '1.0') + ' occ = smoothstep(-0.25, 0.7, vP.y) * 0.45 + 0.55; lit = mix(lit * vec3(0.72, 0.8, 0.6), lit, smoothstep(0.0, 0.35, vP.y + (b.g - 0.5) * 0.5));' });
  const slabM = paint('slab', { vd: vE, vl: 'vE = aE;', fd: 'varying vec2 vE;', body: rockBody + ' float mo = smoothstep(0.62, 0.72, a.r + vE.x * 0.12); lit *= 1.06; shade = mix(shade, ' + gl('#8f8484') + ', 0.55); lit = mix(lit, ' + gl('#86b548') + ', mo * 0.8); shade = mix(shade, ' + gl('#3f7d4b') + ', mo * 0.8);' });
  const shoreM = paint('shore', { vd: vE, vl: 'vE = aE;', fd: 'varying vec2 vE;', body: rockBody + mossBody('0.93', '1.02') + ` float wet = smoothstep(-2.9, -3.25, vP.y + (b.g - 0.5) * 0.2); lit *= 1.0 - 0.38 * wet; shade *= 1.0 - 0.3 * wet;` });

  /* ================= 樹：先長枝幹，枝幹末端撐著一團團樹冠；每團鋪滿小葉片，受光看整團的方向 ================= */
  const barkM = paint('bark', { vd: SEE + 'varying vec2 vU;', vl: 'vU = uv;', vw: SINK, fd: 'varying vec2 vU;', lo: 0.1, hi: 0.5, body: `vec4 a = nz(vec2(vU.y * 0.12, vU.x * 0.5)), b = nz(vec2(vU.x * 2.0, vU.y * 0.35)); float s = smoothstep(0.4, 0.62, a.a), t = b.r;
  n = normalize(n + (b.rgb - 0.5) * 0.35); lit = mix(${gl('#8a5f42')}, ${gl('#c99a6b')}, s); lit = mix(lit, ${gl('#d8b184')}, smoothstep(0.55, 0.7, t) * 0.5); shade = mix(${gl('#4a3a48')}, ${gl('#6f5a5e')}, s);
  float mo = smoothstep(0.66, 0.72, t + 0.22 * (1.0 - smoothstep(0.1, 1.5, vP.y)) + (b.g - 0.5) * 0.3 - 0.06); lit = mix(lit, ${gl('#86a946')}, mo * 0.85); shade = mix(shade, ${gl('#3c6e48')}, mo * 0.8); occ = 0.6 + 0.4 * smoothstep(0.0, 0.5, vP.y);` });
  function limb(pts, r0, r1, seg = 9, sides = 7, flare = 0) {   // 沿著曲線長一根漸細的枝；flare：樹根往外張開成幾條
    const cv = new THREE.CatmullRomCurve3(pts), fr = cv.computeFrenetFrames(seg, false), P = [], N = [], T = [], I = [], len = cv.getLength(), ph = rnd() * 6, c = new V3(), n = new V3();
    for (let i = 0; i <= seg; i++) { const t = i / seg; cv.getPointAt(t, c); const r = lerp(r0, r1, Math.pow(t, 0.8)), fl = flare * Math.pow(Math.max(0, 1 - t * 4.2), 2);
      for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, q = r * (1 + 0.1 * Math.sin(a * 3 + ph + t * 3)) + fl * (0.45 + 0.55 * Math.pow(Math.abs(Math.sin(a * 2.5 + ph)), 0.7)); n.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); P.push(c.x + n.x * q, c.y + n.y * q, c.z + n.z * q); N.push(n.x, n.y + (fl ? 0.3 : 0), n.z); T.push(j / sides, t * len); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
  }
  function sprigGeo(n, L, W, lift, needle = false) {   // 一小簇葉子：n 片尖葉往外張開，每片兩個三角形、中間微微折起
    const P = [], T = [], I = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + i * 0.4, l = L * (0.78 + 0.44 * hash(i, 3, n)), w = W * (0.85 + 0.3 * hash(i, 4, n)), z = lift * (0.4 + hash(i, 5, n)), dx = Math.cos(a), dy = Math.sin(a), b = P.length / 3, r0 = needle ? 0 : 0.02;
      P.push(dx * r0, dy * r0, 0, dx * l * 0.48 - dy * w, dy * l * 0.48 + dx * w, z * 0.55, dx * l, dy * l, z, dx * l * 0.48 + dy * w, dy * l * 0.48 - dx * w, z * 0.55); T.push(0, 0.5, 1, 0.5); I.push(b, b + 2, b + 1, b, b + 3, b + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); return g;
  }
  const SPRIG = sprigGeo(5, 0.19, 0.052, 0.07), NEEDLE = sprigGeo(8, 0.24, 0.017, 0.18, true);
  // 每個實例：aA＝整團的受光方向＋被擋住多少；aB＝深淺、花色比例
  const leafShape = (gr, far) => ({ side: THREE.DoubleSide, lo: 0.08, hi: 0.5, vd: SEE + 'attribute vec4 aA; attribute vec3 aB; attribute float aT; varying vec4 vA; varying vec3 vB;',
    vl: `vA = vec4(aA.w, aT, aB.xy); vB = vec3(aB.z); { vec3 o = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float d = distance(o, cameraPosition); p *= uThin * mix(1.0, ${gr.toFixed(2)}, smoothstep(12.0, ${far.toFixed(1)}, d)); }`,
    vw: 'wn = normalize(mat3(modelMatrix) * aA.xyz); { float s = sin(uT * 1.5 + wp.x * 0.55 + wp.z * 0.4) * 0.05 + sin(uT * 3.7 + wp.x * 2.3 + wp.y * 1.9) * 0.018 * aT; wp.x += s; wp.z += s * 0.6; }' + SINK, fd: 'varying vec4 vA; varying vec3 vB;' });
  const LEAF_TN = 'float tn = clamp(vA.z * 0.55 + vA.y * 0.28 + (nz(vP.xz * 0.09 + vP.y * 0.05).r - 0.5) * 0.9 + 0.08, 0.0, 1.0); occ = vA.x;', LEAF_END = 'lit *= 0.8 + 0.2 * smoothstep(0.0, 0.5, vA.y); n = normalize(n + vec3(vA.z - 0.5, 0.0, 0.5 - vA.z) * 0.35);';
  function leafPaint(name, c) {
    const col = (tone) => `lit = mix(${gl(c.a)}, ${gl(c.b)}, ${tone}); lit = mix(lit, ${gl(c.c)}, smoothstep(0.62, 0.95, ${tone}) * 0.7); shade = mix(${gl(c.d)}, ${gl(c.e)}, ${tone});`;
    return { leaf: paint(name, { ...leafShape(1.75, 46), body: `${LEAF_TN} ${col('tn')} ${c.f ? `lit = mix(lit, mix(${gl(c.f)}, ${gl(c.g)}, vA.y), vA.w); shade = mix(shade, ${gl(c.h)}, vA.w);` : ''} ${LEAF_END}` }),
    core: paint(name + '-core', { lo: 0.1, hi: 0.5, vd: SEE, vw: SINK, body: `float tn = nz(vP.xz * 0.21 + vP.y * 0.13).g * 0.5; ${col('tn')} lit *= 0.62; shade *= 0.72; occ = 0.6;` }) };
  }
  const LC = {
    green: { a: '#4f9a34', b: '#86c23f', c: '#c3e05c', d: '#1a5a41', e: '#2f7d47' },
    fresh: { a: '#6bab36', b: '#a3cf45', c: '#dcea70', d: '#25684a', e: '#418c4b' },
    pine: { a: '#3b8248', b: '#6aa94c', c: '#a5cc62', d: '#17504a', e: '#2a6e50' },
    pink: { a: '#ee9fb4', b: '#fbc6cf', c: '#fff0ee', d: '#9a5f8c', e: '#bd7da0' },
    pinkBush: { a: '#5a9d3c', b: '#8cc148', c: '#bcd85f', d: '#22644a', e: '#3a834c', f: '#f49db6', g: '#ffd9df', h: '#a9688f' },
    goldBush: { a: '#6aa038', b: '#9dc545', c: '#cfdc62', d: '#2c674a', e: '#4a8748', f: '#f4b93f', g: '#ffe48a', h: '#b08c3c' },
  };
  const LP = {}; for (const k in LC) LP[k] = leafPaint('leaf-' + k.replace('pinkBush', 'bush-pink').replace('goldBush', 'bush-gold'), LC[k]);
  const leaves = [], cores = [], woods = [], solid = [];   // solid：矮的樹叢走不過去，量完「哪裡能走」就拿掉
  // clumps：[x, y, z, 半徑, 扁]；葉子只鋪在看得到的外面，兩團交界的地方變暗
  function crown(cx, cz, clumps, mat, { dens = 40, sprig = SPRIG, scale = 1, flower = 0, coreK = 0.86, detail = 2 } = {}) {
    const { items, core } = crownItems(clumps, { dens, sprig, scale, flower, coreK, detail }), mid = core.mid; leafMesh(cx, cz, items, sprig, mat.leaf, mid.y);
    const c = add(core.geo, mat.core); c.position.set(cx, 0, cz); cores.push(c); TR[core.E[3] - 1].off = [cx, cz]; return core.E;
  }
  function leafMesh(cx, cz, items, sprig, mat, my) {
    const M = [], A = [], B = [], E = [];
    for (const [m, a, b, e] of items) { M.push(...m); A.push(...a); B.push(...b); E.push(...e); }
    const g = new THREE.BufferGeometry(); g.index = sprig.index; for (const k of ['position', 'normal', 'aT']) g.setAttribute(k, sprig.attributes[k]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 3)); g.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array(E), 4));
    const im = new THREE.InstancedMesh(g, mat, items.length); im.instanceMatrix.array.set(M); im.position.set(cx, 0, cz); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += 0.6; G.add(im); im.userData = { full: items.length, r: im.boundingSphere.radius, at: new V3(cx, my, cz), site: S0 }; leaves.push(im); return im;
  }
  function crownItems(clumps, { dens, scale, flower, coreK, detail, pal = 0, ox = 0, oz = 0 }) {
    const mid = new V3(); for (const c of clumps) mid.add(new V3(c[0], c[1], c[2])); mid.divideScalar(clumps.length);
    const n = new V3(), p = new V3(), q = new V3(), z = new V3(), x = new V3(), y = new V3(), mt = new THREE.Matrix4(), items = [];
    for (const [i, c] of clumps.entries()) { const [bx, by, bz, r, f = 0.8] = c, N = Math.round(4 * Math.PI * r * r * (0.45 + 0.55 * f) * dens / (scale * scale)), off = rnd() * 6;
      for (let k = 0; k < N; k++) { const yy = 1 - (2 * (k + 0.5)) / N, h = Math.sqrt(1 - yy * yy), a = k * 2.39996 + off; n.set(Math.cos(a) * h, yy, Math.sin(a) * h); const bump = 1 + (vn(n.x * 2.6 + 9 + i * 3, n.z * 2.6 + n.y * 2 + 9, 999, 41) - 0.5) * 0.3; p.set(bx + n.x * r * bump, by + n.y * r * f * bump, bz + n.z * r * bump);
        let gap = 9; for (const [j, d] of clumps.entries()) if (j !== i) { const g = Math.hypot(p.x - d[0], (p.y - d[1]) / (d[4] || 0.8), p.z - d[2]) - d[3]; if (g < gap) gap = g; } if (gap < -0.16 * r) continue; if (n.y < -0.72 && rnd() < 0.55) continue;
        n.set(n.x, n.y / f, n.z).normalize(); z.copy(n).addScaledVector(x.set(rnd() - 0.5, rnd() - 0.55, rnd() - 0.5), 0.95).normalize(); x.crossVectors(UP, z).normalize(); if (!x.lengthSq()) x.set(1, 0, 0); y.crossVectors(z, x); const sp = rnd() * 6.283, cs = Math.cos(sp), sn = Math.sin(sp), s = scale * rr(0.8, 1.25);
        q.copy(x).multiplyScalar(cs).addScaledVector(y, sn); y.multiplyScalar(cs).addScaledVector(x, -sn); mt.makeBasis(q.multiplyScalar(s), y.multiplyScalar(s), z.clone().multiplyScalar(s)).setPosition(p.x + ox, p.y, p.z + oz);
        x.copy(p).sub(mid).normalize(); x.lerp(n, 0.68).normalize(); const o = clamp(0.35 + gap * 1.5, 0.25, 1) * (0.55 + 0.45 * sst(-0.9, 0.35, n.y)); items.push([mt.toArray(), [x.x, x.y, x.z, o], [rnd(), flower && n.y > -0.3 && rnd() < flower ? 1 : 0, pal]]); } }
    for (let i = items.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [items[i], items[j]] = [items[j], items[i]]; }   // 打散順序：只畫前面幾成時，整棵樹均勻變疏
    const cg = K.mergeGeometries(clumps.map(([bx, by, bz, r, f = 0.8]) => { const s = new THREE.IcosahedronGeometry(1, detail); s.deleteAttribute('uv'); s.scale(r * coreK, r * f * coreK, r * coreK); s.translate(bx + ox, by, bz + oz); return s; }), false); cg.normalizeNormals();
    const E = [mid.x + ox, mid.y, mid.z + oz, 0]; if (!S0.far && TR.length < 63) { TR.push({ c: new V3(E[0], E[1], E[2]), r: Math.max(...clumps.map((c) => Math.hypot(c[0] - mid.x, c[2] - mid.z) + c[3])), k: 1, hide: false }); E[3] = TR.length; } for (const it of items) it.push(E); withE(cg, E);
    return { items, core: { geo: cg, mid, E } };
  }
  const V = (x, y, z) => new V3(x, y, z);
  function tree(x, z, { h, r0, lean = [0, 0], limbs, clumps, mat, opt }) {   // limbs：[從主幹多高的地方, 到哪裡, 粗細]
    const top = V(lean[0], h, lean[1]), tr = [V(0, -0.15, 0), V(lean[0] * 0.1 + 0.05, h * 0.3, lean[1] * 0.1), V(lean[0] * 0.5 - 0.06, h * 0.65, lean[1] * 0.5 + 0.05), top], cv = new THREE.CatmullRomCurve3(tr), gs = [limb(tr, r0, r0 * 0.42, 14, 10, r0 * 1.15)];
    for (const [k, to, w] of limbs) { const a = cv.getPoint(k), b = V(...to), m = a.clone().lerp(b, 0.5); m.y -= 0.12 * a.distanceTo(b); m.x += rr(-0.12, 0.12); m.z += rr(-0.12, 0.12); gs.push(limb([a, m, b], r0 * w, r0 * w * 0.35, 6, 6)); const t = a.clone().lerp(b, 0.62), e = b.clone().add(V(rr(-0.45, 0.45), 0.45, rr(-0.45, 0.45))); gs.push(limb([t, t.clone().lerp(e, 0.5).add(V(0, -0.06, 0)), e], r0 * w * 0.45, r0 * w * 0.18, 4, 5)); }
    const w = add(K.mergeGeometries(gs, false), barkM); w.position.set(x, 0, z); woods.push(w); dark.push([x, z, r0 * 1.5, 0.9]); K.addObst(mark, { x, z, r: r0 + 0.6 }); (S0.trees = S0.trees || []).push([x, z]);
    withE(w.geometry, crown(x, z, clumps, mat, opt)); cores[cores.length - 1].visible = false;   // 量「擋鏡頭」的時候先不算樹冠：樹冠會自己讓開，鏡頭不用一直被推近
  }

  const shrub = (x, z, s, mat) => { crown(x, z, [[0, 0.5 * s, 0, 0.95 * s, 0.82], [0.72 * s, 0.34 * s, 0.25 * s, 0.68 * s, 0.82], [-0.7 * s, 0.38 * s, -0.12 * s, 0.7 * s, 0.82], [0.1 * s, 0.32 * s, 0.7 * s, 0.6 * s, 0.8]], mat, { dens: 44, scale: 0.85, flower: 0.36, coreK: 0.84 }); dark.push([x, z, 1.1 * s, 0.4]); K.addObst(mark, { x, z, r: 1.1 * s }); };

  function plantFuchen() {
    /* —— 先收掉舊的：岩石堆、碎石、青苔、松樹、樹叢、踏石；石雕留著換表面 —— */
    const old = [], keep = []; let rocks = [];
    mark.updateMatrixWorld(true); const inv = mark.matrixWorld.clone().invert(), mw = new THREE.Matrix4();
    for (const o of [...mark.children]) { if (!o.isMesh || o.userData.noMerge) continue; const t = o.geometry.type, p = o.geometry.parameters || {};
      if (t === 'DodecahedronGeometry') { rocks.push({ x: o.position.x, y: o.position.y, z: o.position.z, r: p.radius }); old.push(o); } else old.push(o); }
    for (const o of old) mark.remove(o);
    /* —— 石雕：全部併成一塊，顏色寫在頂點上；石頭用新的畫法，鑲邊的顏色照舊 —— */
    const parts = [], gone = []; mark.traverse((o) => { if (!o.isMesh || o.material.map || Array.isArray(o.material)) return; for (let x = o; x && x !== mark; x = x.parent) if (x.userData.noMerge) return; keep.push(o); });
    for (const o of keep) { const t = o.geometry.type, p = o.geometry.parameters || {}, flat = t === 'ExtrudeGeometry' || (t === 'CylinderGeometry' && p.radialSegments <= 8 && p.radiusTop > 0.9); let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (flat) g.computeVertexNormals();
      g.applyMatrix4(mw.multiplyMatrices(inv, o.matrixWorld)); const c = o.material.color, n = g.attributes.position.count, a = new Float32Array(n * 4), hs = {}; c.getHSL(hs); const k = hs.s > 0.3 && hs.l > 0.35 ? 1 : 0; for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, k], i * 4); g.setAttribute('aC', new THREE.BufferAttribute(a, 4)); parts.push(g); gone.push(o);
      if (o.material.side === THREE.DoubleSide) { const b = g.clone(), q = b.attributes.position, nn = b.attributes.normal; for (let i = 0; i < q.count; i += 3) for (const at of [q, nn]) { const s = [0, 1, 2].map((j) => at.getComponent(i + 1, j)); for (let j = 0; j < 3; j++) { at.setComponent(i + 1, j, at.getComponent(i + 2, j)); at.setComponent(i + 2, j, s[j]); } } for (let i = 0; i < nn.count * 3; i++) nn.array[i] *= -1; parts.push(b); } }
    for (const o of gone) o.parent.remove(o);
    const carveM = paint('carve', { vd: 'attribute vec4 aC; varying vec4 vC;', vl: 'vC = aC;', fd: 'varying vec4 vC;', lo: 0.1, hi: 0.52, body: `vec4 a = tri(vP * 0.21, n), b = tri(vP * 0.6 + 0.3, n); vec3 bn = n; n = normalize(n + (vec3(b.r, a.g, b.g) - 0.5) * 0.3); float cr = smoothstep(0.015, 0.05, a.b + (b.g - 0.5) * 0.05), t = a.r * 0.6 + b.r * 0.4;
  lit = vC.rgb * mix(vec3(0.92, 0.88, 0.8), vec3(1.2, 1.15, 1.04), smoothstep(0.35, 0.65, t)); shade = vC.rgb * mix(vec3(0.39, 0.42, 0.51), vec3(0.53, 0.56, 0.64), smoothstep(0.3, 0.7, t)); float st = 1.0 - vC.a;
  lit *= mix(1.0, mix(0.62, 1.0, cr), st); shade *= mix(1.0, mix(0.7, 1.0, cr), st); { float gn = mix(1.0, grain(), 0.7); lit *= gn; shade *= gn; } float run = smoothstep(0.54, 0.7, nz(vec2(vP.x * 0.55 + vP.z * 0.55, vP.y * 0.06)).g) * (1.0 - abs(bn.y)); lit *= 1.0 - 0.12 * run * st;
  float low = 1.0 - smoothstep(0.1, 1.0, vP.y), mo = smoothstep(0.89, 0.95, bn.y * 0.62 + (a.r - 0.5) * 1.5 + low * 0.3 + 0.12) * (1.0 - 0.7 * vC.a) * smoothstep(0.12, 0.3, vC.g); lit = mix(lit, mix(${gl('#6d9f3c')}, ${gl('#a6c850')}, b.r), mo); shade = mix(shade, ${gl('#3b774a')}, mo); occ = 0.62 + 0.38 * smoothstep(0.0, 0.7, vP.y);` });
    add(K.mergeGeometries(parts, false), carveM);

    /* —— 岩石堆：位置照舊（石縫、拂塵插的地方不動），大塊放寬、壓扁，外圈補幾塊傾斜的大石 —— */
    const L = []; rocks.forEach((o, i) => { const big = o.r > 0.9, small = o.r < 0.45, up = i === 21 || i === 22, top = !big && !small && !up;
      L.push({ ...o, seed: i + 3, d: small ? 2 : big ? 7 : 6, r: o.r * (big ? 1.13 : small ? 1.2 : 1.06), sx: big ? rr(1.05, 1.3) : 1.05, sy: up ? 1.5 : small ? 0.75 : big && o.y < 1 ? 0.92 : 0.98, sz: big ? rr(0.95, 1.15) : 1, ry: Math.atan2(o.x, o.z + 0.6) + rr(-0.4, 0.4), tx: up || small ? 0 : rr(-0.22, 0.08), tz: rr(-0.14, 0.14), flat: top ? 0.8 : 0.72 }); });
    for (const [a, d, r, sx, sy] of [[0.95, 4.0, 0.75, 1.5, 0.75], [2.2, 4.15, 0.85, 1.35, 0.7], [3.7, 4.05, 0.8, 1.6, 0.8], [5.15, 4.1, 0.78, 1.4, 0.72]]) L.push({ x: Math.sin(a) * d, y: 0.16, z: Math.cos(a) * d - 0.6, r, sx, sy, sz: 0.9, ry: a + rr(-0.3, 0.3), tx: 0.12, tz: rr(-0.15, 0.15), seed: 60 + a * 10 | 0, d: 6 });
    // 島邊兩塊長青苔的石頭，靠在樹旁邊，不在步道上
    for (const [x, z, r, sx, sy] of [[8.1, -8.9, 0.62, 1.4, 0.8], [8.75, -8.2, 0.36, 1.2, 0.8], [-8.3, -8.6, 0.5, 1.5, 0.75], [11.6, 1.3, 0.42, 1.3, 0.8], [-11.4, -1.7, 0.45, 1.4, 0.8]]) L.push({ x, y: r * 0.28, z, r, sx, sy, sz: 1, ry: rr(0, 6), tx: 0, tz: rr(-0.1, 0.1), seed: 80 + (x * 7 | 0), d: 5 });
    for (const o of L) if (o.y < 1) dark.push([o.x, o.z, o.r * 0.8, 0.45]);
    add(stones(L), rockM);

    /* —— 踏石：邊緣不規則的石板，高度照舊 —— */
    const slabs = [...STEPS.map(([x, z], i) => [x, z, 0.78, 0.14, i]), ...RING.map(([x, z], i) => [x, z, 0.44, 0.1, i + 10])].map(([x, z, r, h, sd]) => { const n = 18, P = [], N = [], E = [], I = [], w = (a) => r * (0.93 + 0.13 * (vn(Math.cos(a) * 1.3 + 9 + sd * 3, Math.sin(a) * 1.3 + 9, 999, 51) - 0.5) * 2 + 0.05 * Math.cos(a * 5 + sd)), tl = [hash(sd, 1, 1) * 0.06 - 0.03, hash(sd, 2, 1) * 0.06 - 0.03];
      P.push(x, h, z); N.push(tl[0], 1, tl[1]); E.push(0, hash(sd, 9, 9)); for (const [k, y, ny, e] of [[0.74, h, 1, 0], [0.93, h - 0.012, 0.92, 0.45], [1, h - 0.05, 0.25, 0.3], [1.03, -0.04, 0, 0]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, q = w(a) * k, s = Math.sqrt(1 - ny * ny); P.push(x + Math.sin(a) * q, y, z + Math.cos(a) * q); N.push(Math.sin(a) * s, ny, Math.cos(a) * s); E.push(e, hash(sd, 9, 9)); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(0, 1 + i, 1 + j); for (let q = 0; q < 3; q++) { const a = 1 + q * n + i, b = 1 + q * n + j; I.push(a, a + n, b, b, a + n, b + n); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I); return g; });
    add(K.mergeGeometries(slabs, false), slabM);

    /* —— 樹：種在六角島的角落，樹冠高過石雕，也不碰到拂塵 —— */
    tree(5.75, -9.95, { h: 4.9, r0: 0.4, lean: [0.35, -0.3], mat: LP.green, limbs: [[0.62, [1.75, 5.2, 0.4], 0.5], [0.58, [-1.35, 5.1, 0.75], 0.48], [0.66, [0.5, 5.1, -1.7], 0.46], [0.78, [-0.9, 5.9, -0.9], 0.4], [0.74, [1.0, 5.4, 1.45], 0.38]],
      clumps: [[0.3, 6.35, -0.2, 1.4, 0.84], [2.0, 5.55, 0.3, 1.12, 0.78], [-1.55, 5.45, 0.65, 1.08, 0.78], [0.55, 5.4, -1.85, 1.1, 0.76], [1.1, 5.55, 1.5, 1.02, 0.78], [-1.2, 5.9, -1.05, 1.0, 0.8], [1.55, 6.5, -0.95, 0.95, 0.8], [-0.55, 6.45, 0.85, 0.92, 0.8], [2.5, 5.2, -0.85, 0.72, 0.76]] });
    tree(-5.75, -9.95, { h: 4.3, r0: 0.32, lean: [-0.35, -0.25], mat: LP.fresh, limbs: [[0.62, [-1.5, 4.8, 0.2], 0.5], [0.66, [0.85, 4.75, 0.35], 0.46], [0.7, [-0.4, 4.9, -1.2], 0.42]],
      clumps: [[-0.35, 5.65, -0.25, 1.2, 0.86], [-1.55, 5.0, 0.15, 0.98, 0.8], [0.8, 4.95, 0.35, 0.95, 0.8], [-0.4, 4.85, -1.3, 0.95, 0.78], [-0.65, 5.0, 1.05, 0.85, 0.78], [0.55, 5.7, -0.85, 0.75, 0.8]] });
    tree(11.35, -0.1, { h: 4.1, r0: 0.24, lean: [0.15, 0.1], mat: LP.fresh, limbs: [[0.66, [0.75, 4.5, 0.1], 0.5], [0.62, [-0.5, 4.4, 0.35], 0.48], [0.72, [0.2, 4.8, -0.65], 0.45]],
      clumps: [[0.15, 6.0, 0.05, 0.86, 1.05], [0.75, 4.95, 0.1, 0.84, 0.95], [-0.45, 4.9, 0.4, 0.8, 0.95], [0.15, 4.85, -0.65, 0.82, 0.95], [0.1, 5.5, 0.55, 0.7, 0.95]] });
    tree(-11.35, -0.1, { h: 3.6, r0: 0.23, lean: [-0.4, 0.2], mat: LP.pink, limbs: [[0.6, [-1.15, 4.0, 0.1], 0.52], [0.64, [0.4, 3.95, 0.5], 0.48], [0.7, [-0.3, 4.2, -0.85], 0.45]], opt: { dens: 44, scale: 0.95 },
      clumps: [[-0.4, 4.85, 0.1, 0.95, 0.82], [-1.25, 4.3, 0.1, 0.8, 0.78], [0.35, 4.3, 0.55, 0.78, 0.78], [-0.3, 4.3, -0.95, 0.8, 0.78], [-0.75, 4.3, 0.95, 0.68, 0.78]] });
    // 松樹：主幹彎、一層一層平的
    tree(0, -10.25, { h: 5.3, r0: 0.26, lean: [0.55, -0.35], mat: LP.pine, limbs: [[0.5, [-0.85, 3.2, -0.45], 0.5], [0.62, [1.05, 3.95, -0.4], 0.5], [0.76, [-0.55, 4.6, 0.25], 0.42], [0.85, [1.15, 5.0, -0.75], 0.36]], opt: { sprig: NEEDLE, dens: 32, scale: 1 },
      clumps: [[-0.95, 3.35, -0.5, 0.72, 0.42], [-0.35, 3.4, -0.75, 0.55, 0.42], [1.15, 4.1, -0.45, 0.78, 0.42], [0.65, 4.2, 0.0, 0.55, 0.42], [-0.6, 4.75, 0.2, 0.72, 0.42], [1.2, 5.1, -0.75, 0.62, 0.42], [0.55, 5.55, -0.35, 0.8, 0.5]] });
    /* —— 樹叢：兩叢粉紅、兩叢金黃，位置照舊 —— */
    const at = (deg, r) => [Math.sin(deg * Math.PI / 180) * r, Math.cos(deg * Math.PI / 180) * r - 0.6];
    shrub(...at(60, 10.75), 0.75, LP.pinkBush); shrub(...at(300, 10.75), 0.72, LP.goldBush); shrub(...at(12, 7.45), 0.42, LP.pinkBush); shrub(...at(348, 7.45), 0.42, LP.goldBush);
    shrub(3.6, -10.6, 0.5, LP.pinkBush); shrub(-8.0, -9.4, 0.5, LP.goldBush);
    mark.add(G);
  }

  /* ================= 草：一簇六根彎的草葉，排在格子上再打散；泥土上不長，交界的地方變矮變疏 ================= */
  const tuftGeo = (() => {
    const P = [], N = [], T = [], I = [], B = 6; for (let b = 0; b < B; b++) { const a = b * 2.39996 + 0.4, r = 0.13 * Math.sqrt((b + 0.3) / B), h = 0.62 + 0.38 * hash(b, 1, 77), w = 0.026 + 0.012 * hash(b, 2, 77), ln = 0.16 + 0.24 * hash(b, 3, 77), dx = Math.cos(a), dz = Math.sin(a), fa = a + 1.2 * (hash(b, 4, 77) - 0.5), sx = -Math.sin(fa), sz = Math.cos(fa), o = P.length / 3;
      for (const [t, k] of [[0, 1], [0.5, 0.8], [1, 0]]) for (const s of k ? [-1, 1] : [0]) { P.push(dx * r + dx * ln * t * t + sx * w * k * s, h * (t - 0.18 * t * t), dz * r + dz * ln * t * t + sz * w * k * s); N.push(dx * 0.3 * t, 1, dz * 0.3 * t); T.push(hash(b, 5, 77), t); } I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g;
  })();
  const bend = `{ vec2 d = o.xz - uFoot.xz; float l = length(d), s = (1.0 - smoothstep(0.3, 0.95, l)) * step(abs(o.y - uFoot.y), 0.5); wp.xz += d / max(l, 0.05) * s * th * 0.34; wp.y -= s * th * 0.2; }`;   // 人走過去，草往兩邊倒
  const cliff = `float a = vP.x * 0.8 + vP.z * 0.6 + vP.z * 0.8 - vP.x * 0.6, h = vP.y; vec4 m = nz(vec2(a * 0.09, h * 0.16)), f = nz(vec2(a * 0.31, h * 0.42)), g = nz(vec2(a * 0.03, h * 0.045 + m.r * 0.035 + f.g * 0.008)); n = normalize(n + vec3(f.r - 0.5, m.r - 0.5, f.g - 0.5) * 0.45);
  float ly = smoothstep(0.38, 0.62, g.a), gr = smoothstep(0.3, 0.7, f.g); lit = mix(${gl('#9c6236')}, ${gl('#cf935a')}, ly * 0.75 + gr * 0.25); shade = mix(${gl('#5b3a3f')}, ${gl('#855a50')}, ly * 0.7 + gr * 0.3);
  vec2 cq = vec2(a * 1.25, h * 1.7) + (f.rg - 0.5) * 0.35, ci = floor(cq), cf = fract(cq) - 0.5; vec4 cr4 = textureLod(uN, ci * 0.173 + 0.05, 0.0); float st = step(0.56, cr4.g) * smoothstep(0.36, 0.31, length((cf + (cr4.rg - 0.5) * 0.5) * vec2(0.8 + cr4.a * 0.5, 1.25))); vec3 sl = mix(${gl('#b3a184')}, ${gl('#d9ccb0')}, f.r), sd = mix(${gl('#73707f')}, ${gl('#8e8b98')}, f.r); float under = smoothstep(0.0, -0.3, cf.y); lit = mix(lit, sl * (1.0 - 0.3 * under), st); shade = mix(shade, sd * (1.0 - 0.2 * under), st);
  float wet = smoothstep(-2.7, -3.2, h + (m.r - 0.5) * 0.5); lit *= 1.0 - 0.42 * wet; shade *= 1.0 - 0.35 * wet;`;
  const cliffM = paint('cliff', { body: cliff });
  const siteMats = (u) => ({
    grass: paint('grass', { u, side: THREE.DoubleSide, lo: 0.0, hi: 0.3, vd: 'varying vec3 vG; varying vec2 vO;', vl: 'vec3 o = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float th = uv.y, dc = distance(o, cameraPosition); p.xz *= uThin * mix(1.0, 1.7, smoothstep(6.0, 22.0, dc));',
    vw: `vG = vec3(uv, texture2D(uN, o.xz * 0.37).g); vO = o.xz; wn = normalize(vec3(wn.x * 0.6, 1.0, wn.z * 0.6)); { float w = sin(uT * 1.7 + o.x * 0.5 + o.z * 0.35) * 0.6 + sin(uT * 2.9 + o.x * 1.3) * 0.4; wp.x += w * 0.05 * th * th; wp.z += w * 0.03 * th * th; } ${bend}`,
    fd: 'varying vec3 vG; varying vec2 vO;', body: `meadow(loc(vec3(vO.x, 0.0, vO.y)), lit, shade); float t = vG.y; lit = mix(lit * 0.78, mix(lit * 1.15, ${gl('#d6e86c')}, 0.12 + 0.34 * vG.x), t * t * 0.9 + 0.1 * t); lit = mix(lit, ${gl('#e9d27a')}, step(0.9, vG.x) * step(0.55, vG.z) * t * 0.7); shade = mix(shade * 0.8, shade * 1.35, t); occ = 0.6 + 0.4 * t;` }),
    ground: paint('ground', { u, lo: 0.0, hi: 0.3, body: `vec2 q = loc(vP); vec4 mp = texture2D(uMap, q / uMW + 0.5), a = nz(q * 0.13), b = nz(q * 0.41 + 0.2); meadow(q, lit, shade); vec4 br = nz(vec2(q.x * 0.10 + q.y * 0.06, q.y * 0.10 - q.x * 0.06));
  lit *= 0.8 + 0.3 * br.a; shade *= 0.85 + 0.25 * br.a; float sm = mp.r + (b.g - 0.5) * 0.2 + (a.g - 0.5) * 0.14, s = smoothstep(0.485, 0.525, sm);
  float e = nz(q * 0.06 + 0.5).r; vec3 sl = mix(${gl('#cfa86d')}, ${gl('#ecd09a')}, smoothstep(0.38, 0.62, e * 0.6 + nz(q * 0.17 + 0.1).r * 0.4)), ss = mix(${gl('#86766a')}, ${gl('#a3907c')}, e);
  float peb = smoothstep(0.7, 0.76, b.g) * step(0.45, a.r); sl = mix(sl, ${gl('#a98a63')}, peb * 0.75); sl *= 0.93 + 0.12 * b.r; float rim = smoothstep(0.525, 0.60, sm); sl = mix(sl * vec3(0.72, 0.68, 0.6), sl, rim); lit = mix(lit, sl, s); shade = mix(shade, ss, s);
  float dk = mp.g; lit *= 1.0 - 0.42 * dk; shade *= 1.0 - 0.3 * dk; n = vec3(0.0, 1.0, 0.0);` }),
    brim: paint('brim', { u, body: cliff + ` float e = -0.42 + 0.5 * (nz(vec2(a * 0.09, 0.3)).r - 0.5) - 0.42 * nz(vec2(a * 0.95, 0.7)).g, k = smoothstep(e - 0.03, e + 0.03, h); vec3 gl2, gs; meadow(loc(vP), gl2, gs); float hang = nz(vec2(a * 0.9, h * 0.1)).g; lit = mix(lit * mix(0.55, 1.0, smoothstep(e, e - 0.45, h)), gl2 * (0.72 + 0.45 * hang), k); shade = mix(shade * 0.85, gs * (0.8 + 0.4 * hang), k);` }) });


  /* ================= 其他的島：不寫死座標。舊的圓樹、松樹在哪裡、旁邊有什麼，都從模型上量；空間夠就長高，不夠就維持原本大小 ================= */
  const PALS = ['green', 'fresh', 'pine', 'pink', 'gold', 'maple', 'wisteria'], PC = {
    green: LC.green, fresh: LC.fresh, pine: LC.pine, pink: LC.pink,
    gold: { a: '#dda22f', b: '#f3cc4c', c: '#ffea98', d: '#94683f', e: '#b98a42' }, maple: { a: '#d4673a', b: '#ee974c', c: '#ffcf88', d: '#87404c', e: '#ab5a4b' }, wisteria: { a: '#a588d4', b: '#cab2ea', c: '#eee1fb', d: '#5c5594', e: '#7c70b2' } };
  const arr = (k) => `vec3[${PALS.length}](${PALS.map((q) => gl(PC[q][k])).join(', ')})`;
  const anyCol = (t) => `int pi = int(vB.x + 0.5); lit = mix(PA[pi], PB[pi], ${t}); lit = mix(lit, PCc[pi], smoothstep(0.62, 0.95, ${t}) * 0.7); shade = mix(PD[pi], PE[pi], ${t});`;
  const palDecl = `const vec3 PA[${PALS.length}] = ${arr('a')}; const vec3 PB[${PALS.length}] = ${arr('b')}; const vec3 PCc[${PALS.length}] = ${arr('c')}; const vec3 PD[${PALS.length}] = ${arr('d')}; const vec3 PE[${PALS.length}] = ${arr('e')};\n`;
  const anyLeaf = paint('leaf-any', { ...leafShape(3.0, 84), fd: 'varying vec4 vA; varying vec3 vB;' + palDecl, body: `${LEAF_TN} ${anyCol('tn')} ${LEAF_END}` });
  const anyCore = paint('leaf-any-core', { lo: 0.1, hi: 0.5, vd: SEE + 'attribute float aPal; varying vec3 vB;', vl: 'vB = vec3(aPal);', vw: SINK, fd: 'varying vec3 vB;' + palDecl, body: `float tn = nz(vP.xz * 0.21 + vP.y * 0.13).g * 0.5; ${anyCol('tn')} lit *= 0.62; shade *= 0.72; occ = 0.6;` });
  const palOf = (c) => { const h = {}; c.getHSL(h); const H = h.h * 360; if (h.s < 0.12) return 0; if (H >= 65 && H < 180) return H > 105 || h.l < 0.42 ? 0 : 1; if (H >= 36 && H < 65) return 4; if (H >= 12 && H < 36) return h.l > 0.75 ? 3 : 5; if (H >= 235 && H < 300) return 6; return 3; };
  const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); };
  // 棧橋口、橋口：[口在哪裡 x, z, 往外的方向 x, z]
  function mouthsOf(isl) {
    const L = [], push = (dx, dz) => { const n = Math.hypot(dx, dz), a = Math.atan2(dx, dz), e = hexEdge(isl.R, a); L.push([dx / n * e, dz / n * e, dx / n, dz / n]); };
    if (isl.landing) push(isl.landing.dir.x, isl.landing.dir.z); else if (isl === K.dockIsl) push(-K.ROUTE_DIR.x, -K.ROUTE_DIR.z); else if (isl === K.gateIsl) push(K.ROUTE_DIR.x, K.ROUTE_DIR.z);
    if (K.roads) for (const [a, qa, b, qb = qa + 180] of K.roads) for (const [k, q] of [[a, qa], [b, qb]]) if (K.islands[k] === isl) push(Math.sin(q * Math.PI / 180), Math.cos(q * Math.PI / 180));
    for (const br of K.bridges) for (const [p, q] of [[br[0], br[1]], [br[1], br[0]]]) { const dx = p.x - isl.x, dz = p.z - isl.z, d = Math.hypot(dx, dz); if (d < 0.1) push(q.x - p.x, q.z - p.z); else if (d < isl.R + 1.8 && Math.hypot(q.x - isl.x, q.z - isl.z) > d) { const n = Math.hypot(q.x - p.x, q.z - p.z); L.push([dx, dz, (q.x - p.x) / n, (q.z - p.z) / n]); } }
    return L;
  }
  function plantIsle(o) {
    const isl = o.isl, g = isl.group, plants = [], used = new Set(), inv = g.matrixWorld.clone(), v = new V3(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert(); o.mouths = mouthsOf(isl);
    /* —— 找出舊的圓樹（樹幹＋三顆樹冠）和松樹（樹幹＋三層圓錐） —— */
    const all = []; g.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) all.push(m); });
    for (const m of all) { if (m.geometry.type !== 'CylinderGeometry') continue; const P = m.geometry.parameters, b = P.radialSegments === 7 && Math.abs(P.height / P.radiusTop - 6.923) < 0.02 && Math.abs(P.radiusBottom / P.radiusTop - 1.385) < 0.01, pi = P.radialSegments === 6 && P.radiusTop === 0.1 && P.radiusBottom === 0.12 && P.height === 0.5; if (!b && !pi) continue;
      const sib = m.parent.children, i = sib.indexOf(m), parts = sib.slice(i + 1, i + 4); if (parts.length < 3 || !parts.every((q) => q.isMesh && q.geometry.type === (b ? 'IcosahedronGeometry' : 'ConeGeometry'))) continue; v.setFromMatrixPosition(m.matrixWorld).applyMatrix4(inv); const k = m.matrixWorld.getMaxScaleOnAxis(), s = b ? P.height / 0.9 * k : parts[0].geometry.parameters.height / 0.45 * k, y0 = v.y - P.height * k / 2;
      plants.push({ x: v.x, z: v.z, y: y0, s, pine: pi, pal: pi ? 2 : palOf(parts[0].material.color), hidden: !m.visible }); for (const q of [m, ...parts]) used.add(q); }
    /* —— 玄關錄島的松樹和銀杏：原本是一次畫很多棵的方塊樹（樹幹 8 根、圓錐和圓球各 12 顆），位置、高矮照舊 —— */
    if (o.key === 'xuanguan') { const G3 = [], gold = (c) => { const h = {}; c.getHSL(h, THREE.SRGBColorSpace); return h.h * 360 > 34 && h.h * 360 < 66; }; g.traverse((m) => { if (m.isInstancedMesh && m !== o.G && /^(Cylinder|Cone|Icosahedron)G/.test(m.geometry.type) && m.count <= 12 && m.parent !== o.G) G3.push(m); }); const at = (m) => Array.from({ length: m.count }, (_, i) => { const M = new THREE.Matrix4(), c = new THREE.Color('#ffffff'); m.getMatrixAt(i, M); M.premultiply(m.matrixWorld).premultiply(inv); if (m.instanceColor) m.getColorAt(i, c); const q = new V3().setFromMatrixPosition(M), k = new V3().setFromMatrixScale(M); return { x: q.x, y: q.y, z: q.z, h: k.y, c }; });
      const tr = G3.find((m) => m.geometry.type[1] === 'y'), cn = G3.find((m) => m.geometry.type[1] === 'o'), ic = G3.find((m) => m.geometry.type[0] === 'I'); if (tr && cn && ic) { const T3 = at(tr), hats = [...at(cn).map((q) => ({ ...q, pine: true, top: q.y + q.h / 2 })), ...at(ic).map((q) => ({ ...q, pine: false, top: q.y + q.h }))]; for (const t of T3) { const L = hats.filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < 0.9); if (!L.length) continue; const top = Math.max(...L.map((q) => q.top)), y0 = t.y - t.h / 2, pine = L[0].pine; plants.push({ x: t.x, z: t.z, y: Math.max(0, y0), s: (top - y0) / (pine ? 1.25 : 2.05), pine, pal: pine ? 2 : gold(L[0].c) ? 4 : palOf(L[0].c) }); } for (const m of [tr, cn, ic]) m.parent.remove(m); } }
    /* —— 其他圓球拼成的大樹、小山丘（班樹、菩提樹、櫻花、後山）：每一顆球鋪上葉子，樹幹留著 —— */
    const mounds = []; if (o.far) { const L = []; for (const m of all) { if (used.has(m) || m.geometry.type !== 'IcosahedronGeometry' || m.geometry.parameters.detail < 1 || !m.visible || !m.material.color) continue; const h = {}; m.material.color.getHSL(h); const H = h.h * 360; if (h.s < 0.15 || !(H > 60 && H < 160 || H > 320 || H < 10)) continue; const k = new V3().setFromMatrixScale(m.matrixWorld), r = m.geometry.parameters.radius * k.x; if (r < 0.4) continue; v.setFromMatrixPosition(m.matrixWorld).applyMatrix4(inv); L.push({ m, r, c: [v.x, v.y, v.z, r, k.y / k.x], pal: palOf(m.material.color) }); }
      while (L.length) { const g1 = [L.pop()]; for (let i = 0; i < g1.length; i++) for (let j = L.length - 1; j >= 0; j--) { const a = g1[i].c, b = L[j].c; if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < (a[3] + b[3]) * 0.95) g1.push(...L.splice(j, 1)); } mounds.push(g1); for (const q of g1) used.add(q.m); } }
    for (const m of used) m.parent.remove(m);
    /* —— 旁邊的東西佔多大：用外框量，寧可多算 —— */
    const box = [], B = new THREE.Box3(), M4 = new THREE.Matrix4(); for (const m of all) { if (used.has(m) || !m.geometry.attributes.position) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); B.copy(m.geometry.boundingBox).applyMatrix4(M4.multiplyMatrices(inv, m.matrixWorld)); if (B.max.y < 0.12) continue; box.push([B.min.x, B.min.y, B.min.z, B.max.x, B.max.y, B.max.z, !!(m.material && m.material.map)]); }
    // 走路頁會在棧橋口右手邊立「搭竹筏」的牌子：先把位置留出來，樹不要擋到字
    const sign = isl.landing || isl === K.dockIsl || isl === K.gateIsl ? o.mouths[0] : null; if (sign) { const m = sign, P = [[-2.7, 1.1], [-2.7, 2.8], [-0.6, 1.1], [-0.6, 2.8]].map(([u, v]) => [m[0] + m[2] * u + m[3] * v, m[1] + m[3] * u - m[2] * v]), X = P.map((q) => q[0]), Z = P.map((q) => q[1]); box.push([Math.min(...X), 0, Math.min(...Z), Math.max(...X), 2.1, Math.max(...Z)]); }
    // 高樹不擋建築的正面和招牌：離高過 1.8 的東西、有字有圖的牌子都要一段距離，而且要在島的外圈
    const tall = box.filter((b) => b[4] > (o.far ? 1.2 : 1.8) && Math.max(b[3] - b[0], b[5] - b[2]) > 0.35), roomy = (p, r) => Math.hypot(p.x, p.z) > R0 * 0.55 && tall.every((b) => Math.hypot(Math.max(b[0] - p.x, 0, p.x - b[3]), Math.max(b[2] - p.z, 0, p.z - b[5])) > r + (b[6] ? 1.6 : o.far ? 1.5 : 0.9));
    // 會動的人偶：繞著島慢跑的跑道、來回走動的範圍，頭頂以下都不能有葉子
    const lanes = K.obstOf(g).filter((q) => q.ring || q.walker), ring = lanes.find((q) => q.ring); o.lanes = lanes;   // 種在跑道外側的樹留在外側，寧可縮小
    const lane = (x, y, z) => { let d = 9; for (const q of lanes) { const k = q.ring ? Math.max(q.r0 - 0.45 - Math.hypot(x, z), 0, Math.hypot(x, z) - q.r1 - 0.45) : q.r != null ? Math.max(0, Math.hypot(x - q.x, z - q.z) - q.r) : Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1)); d = Math.min(d, Math.hypot(k, Math.max(0, y - (q.ring ? 2.7 : 1.5)))); } return d; };   // 慢跑的講師連手臂量過：離島中心 4.95～6.87、高 2.6
    const gap = (x, y, z) => { let d = lanes.length ? lane(x, y, z) : 9; for (const b of box) { const q = Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]), Math.max(b[2] - z, 0, z - b[5])); if (q < d) d = q; } return d; };
    // 剛好長在棧橋口、橋口正前方的樹叢，往旁邊讓開（挑比較空的那一邊）
    for (const p of plants) for (const m of o.mouths) { const u = (p.x - m[0]) * m[2] + (p.z - m[1]) * m[3], v = (p.x - m[0]) * m[3] - (p.z - m[1]) * m[2], w = 1.45 + 0.7 * p.s; if (u < -3.2 || u > 0.5 || Math.abs(v) > w) continue;
      const at = (q) => [p.x + m[3] * (q - v), p.z - m[2] * (q - v)], sc = (m === sign ? [-w, -w - 0.3, -w - 0.6] : [w, -w, w + 0.5, -w - 0.5]).map((q) => { const [x, z] = at(q); return [Math.min(1, gap(x, 0.8, z) - p.s * 0.8) + Math.min(0.6, hexEdge(R0, Math.atan2(x, z)) - Math.hypot(x, z) - 0.3) * 2 - Math.abs(q) * 0.1, x, z]; }).sort((a, b) => b[0] - a[0])[0]; p.x = sc[1]; p.z = sc[2]; }
    const shape = (p, f) => { const s = p.s * f; if (p.pine) { const h = p.s * f, w = 0.78 * Math.min(1.7, 0.6 + 0.4 * f); return [[0, h * 0.4, 0, w, 0.5], [0.06 * w, h * 0.62, -0.05 * w, w * 0.8, 0.52], [-0.05 * w, h * 0.83, 0.04 * w, w * 0.56, 0.6], [0, h * 1.02, 0, w * 0.34, 0.85]]; }
      const lift = p.lift ? p.lift / s : f > 1.4 ? 0.3 : 0; return [[0, (1.5 + lift) * s, 0, 0.72 * s, 0.84], [0.56 * s, (1.22 + lift) * s, 0.24 * s, 0.54 * s, 0.8], [-0.54 * s, (1.26 + lift) * s, -0.14 * s, 0.56 * s, 0.8], [0.02 * s, (1.16 + lift) * s, 0.55 * s, 0.48 * s, 0.8], [0.06 * s, (1.2 + lift) * s, -0.56 * s, 0.48 * s, 0.8]]; };
    const done = [], items = [], geos = [], wood = [], low = [];
    // 走得上去、又空曠的小島：在島角補一棵大一點的樹，離棧橋口、橋口、立燈、建築都夠遠才種
    for (let n = CORNER[o.key] || 0; n > 0; n--) { let best = null; for (let k = 0; k < 24; k++) { const a = Math.PI / 6 + (k % 6) * Math.PI / 3, r = R0 * (0.62 + 0.07 * (k / 6 | 0)), x = Math.sin(a) * r, z = Math.cos(a) * r, s = 1.36, C = shape({ s, x, z }, 1.0001).map((c) => [c[0], c[1] + 0.3 * s, ...c.slice(2)]); const m = Math.min(...o.mouths.map((q) => segDist(x, z, [q[0] * 0.3, q[1] * 0.3], [q[0] + q[2] * 4, q[1] + q[3] * 4]))), c = Math.min(...C.map(([p, q, t, w]) => gap(x + p, q, z + t) - w)), g = gap(x, 1, z), t = Math.min(9, ...plants.map((p) => Math.hypot(p.x - x, p.z - z) - p.s)); if (m < 2.1 || c < 0.25 || g < 0.9 || t < 1.1) continue; const v = Math.min(m - 2, 1.2) + Math.min(c, 0.8) + Math.min(t, 2) * 0.3 - (k / 6 | 0) * 0.05; if (!best || v > best.v) best = { v, x, z, y: 0, s: 1.36 / 2.5, pine: false, pal: o.key === 'dock' ? 1 : 0, corner: true }; }
      if (best) plants.push(best); }
    plants.sort((a, b) => gap(b.x, 1.5, b.z) - gap(a.x, 1.5, a.z));
    for (const p of plants) { let f = 1; const mg = Math.min(9, ...o.mouths.map((m) => segDist(p.x, p.z, [m[0] * 0.5, m[1] * 0.5], [m[0] + m[2] * 4, m[1] + m[3] * 4])));
      if (p.corner) f = 2.5; else if (!p.y || p.y < 0.2) for (const t of p.pine ? (o.far ? [1.45, 1.2] : [1.7, 1.45, 1.2]) : o.far ? [2, 1.7, 1.45, 1.2] : [2.5, 2.2, 1.9, 1.6, 1.3]) { if (p.s * t * (p.pine ? 1 : 2.1) > 4.4 + isl.R * 0.08) continue; if (t > 1.4 && !roomy(p, 1.05 * p.s * t)) continue; const C = shape(p, t), r = (p.pine ? 0.9 : 1.05 * p.s * t); if (mg < 1.3 + r * 0.6) continue; if (!C.every(([a, b, c, q]) => gap(p.x + a, p.y + b, p.z + c) > q * 1.12 + 0.18)) continue; if (done.some((d) => Math.hypot(d[0] - p.x, d[1] - p.z) < 0.8 * (d[2] + r))) continue; f = t; break; }
      if ((o.key === 'p4' && p.x > 1) || (o.key === 'p6' && p.x < -1)) { p.pine = false; f = 0.85 / p.s; p.lift = 1.62 - 0.68 * 0.85; }   // 靈數島右邊的橋口、翻轉島骰子左邊的路很窄：這棵樹長高，人從樹下走過去
      // 旁邊站了人偶或擺了東西：先縮小一點，還是碰到就往旁邊挪
      if (f === 1) { const x0 = p.x, z0 = p.z; let fine = false; f = 0.72; out: for (const d of p.y > 0.2 ? [0] : [0, 0.3, 0.6, 0.9, 1.3, 1.9, 2.7, 3.6]) for (let a = 0; a < (d ? 8 : 1); a++) for (const t of p.pine ? [1, 0.85] : ring ? [1, 0.86, 0.74, 0.62, 0.52] : [1, 0.86, 0.72]) { const x = x0 + Math.sin(a * 0.785) * d, z = z0 + Math.cos(a * 0.785) * d; if (d && (ring && Math.hypot(x0, z0) > ring.r1 && Math.hypot(x, z) < ring.r1 || hexEdge(R0, Math.atan2(x, z)) - Math.hypot(x, z) < 0.5 || o.mouths.some((m) => segDist(x, z, [m[0] * 0.5, m[1] * 0.5], [m[0] + m[2] * 4, m[1] + m[3] * 4]) < 1.3 + p.s * 0.6) || done.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2]))) continue; if (shape(p, t).every(([a, b, c, q]) => gap(x + a, p.y + b, z + c) > q * (p.pine ? 0.95 : 1) + 0.04)) { p.x = x; p.z = z; f = t; fine = true; break out; } } if (!fine && ring && Math.hypot(x0, z0) > ring.r1) { p.pine = false; f = 0.92 / p.s; p.lift = 2.80 - 0.68 * 0.92; fine = shape(p, f).every(([a, b, c, q]) => gap(x0 + a, p.y + b, z0 + c) > q + 0.02); }   // 跑道外側只剩窄窄一條：長成高樹，樹冠抬到講師頭頂上
        if (!fine) { p.lift = 0; f = p.y > 0.2 ? 1 : 0.72; if (o.far && p.y <= 0.2) p.hidden = true; } }   // 附近都沒有空位（擠在觀眾、音箱中間）就不種
      const C = shape(p, f), s = p.s * f, sc = clamp(s * 0.55 + 0.35, 0.62, 1), h = p.pine ? s * 0.95 : (f > 1.4 && !p.lift ? 1.25 : 0.95) * s + (p.lift || 0), r0 = p.pine ? 0.1 * Math.min(1.6, f) : 0.12 * s; done.push([p.x, p.z, p.pine ? 0.9 : 1.05 * s]); if (p.hidden) continue;
      const { items: it, core } = crownItems(C.slice(0, o.far && !p.pine ? 4 : 9).map((c) => [c[0], c[1] + p.y, c[2], c[3], c[4]]), { dens: o.far ? 27 : p.pine ? 44 : 40, scale: o.far ? sc * 1.4 : sc, flower: 0, coreK: o.far && f < 1.4 ? 0.95 : 0.87, detail: o.far && f < 1.4 ? 0 : 1, pal: p.pal, ox: p.x, oz: p.z }); items.push(...it); core.geo.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(core.geo.attributes.position.count).fill(p.pal), 1)); geos.push(core.geo); if (Math.min(...C.map((c) => p.y + c[1] - c[3] * c[4])) < 1.42) low.push(core.geo);
      const tr = [V(0, -0.1, 0), V(rr(-0.06, 0.06) * s, h * 0.45, rr(-0.06, 0.06) * s), V(0, h, 0)], put = (q) => { q.translate(p.x, p.y, p.z); wood.push(withE(q, core.E)); }; put(limb(tr, r0, r0 * (p.pine ? 0.3 : 0.55), 5, 7, f > 1.4 ? r0 * 1.0 : r0 * 0.5)); if (!p.pine && !(o.far && f < 1.3)) for (const c of C.slice(1, 4)) put(limb([V(0, h * 0.72, 0), V(c[0] * 0.45, h * 0.95, c[2] * 0.45), V(c[0] * 0.95, c[1], c[2] * 0.95)], r0 * 0.5, r0 * 0.2, 3, 5));
      dark.push([p.x, p.z, r0 * 1.6, 0.3 + 0.3 * s]); if (!o.far) K.addObst(g, { x: p.x, z: p.z, r: r0 + 0.5 }); }
    for (const L of mounds) { const C = L.map((q) => [...q.c.slice(0, 3), q.c[3] * 0.94, q.c[4]]), big = Math.max(...L.map((q) => q.r)), pal = L.sort((a, b) => b.r - a.r)[0].pal, { items: it, core } = crownItems(C, { dens: 15, scale: clamp(0.5 + big * 0.35, 0.7, 1.9) * 1.35, flower: 0, coreK: 0.9, detail: 1, pal }); items.push(...it.filter((q) => q[0][13] > 0.02)); core.geo.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(core.geo.attributes.position.count).fill(pal), 1)); geos.push(core.geo); for (const c of C) if (c[1] < c[3] * 0.7) dark.push([c[0], c[2], c[3] * 0.9, 0.5]); }
    /* —— 濟世靈山、清淨菩提的山：緩的下半段長樹叢，越往上越稀；瀑布、亭子、步道旁邊讓開 —— */
    if (o.key === 'jishi' || o.key === 'puti') { const hills = [], rest = []; for (const m of all) { if (m.material.color && m.geometry.type === 'ConeGeometry' && m.geometry.parameters.height > 2.4) { const h = {}; m.material.color.getHSL(h, THREE.SRGBColorSpace); if (h.h > 0.2 && h.h < 0.42 && h.s > 0.15) { v.setFromMatrixPosition(m.matrixWorld).applyMatrix4(inv); const P = m.geometry.parameters; hills.push({ x: v.x, z: v.z, y0: v.y - P.height / 2, R: P.radius, H: P.height }); continue; } if (h.s < 0.2 && m.geometry.parameters.radialSegments === 7) continue; } if (used.has(m)) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); B.copy(m.geometry.boundingBox).applyMatrix4(M4.multiplyMatrices(inv, m.matrixWorld)); if (B.max.y > 0.25 && B.max.x - B.min.x < R0) rest.push(B.clone()); }
      const at = (h, y) => h.R * 0.93 * Math.max(0, 1 - (y - h.y0) / h.H), q = new V3(); for (const h of hills) for (let k = 0; k < Math.round(h.R * h.H * 1.5); k++) { const t = 0.03 + 0.5 * rnd() * rnd(), a = rnd() * 6.283, s = lerp(1.15, 0.55, t * 2) * rr(0.75, 1.2), r = h.R * 0.95 * (1 - t), x = h.x + Math.sin(a) * r, z = h.z + Math.cos(a) * r, y = Math.max(0, h.y0) + t * h.H - 0.06; q.set(x, y + 0.4 * s, z);
        if (hexEdge(R0, Math.atan2(x, z)) - Math.hypot(x, z) < 0.6 || hills.some((g2) => g2 !== h && Math.hypot(x - g2.x, z - g2.z) < at(g2, y) - 0.1) || rest.some((b) => b.distanceToPoint(q) < 0.75 * s) || done.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.5 * s && y < 0.5)) continue; done.push([x, z, 0.5 * s]);
        const pal = rnd() < 0.3 ? 1 : rnd() < 0.5 ? 2 : 0, C = rnd() < 0.45 ? [[0, 0.32 * s, 0, 0.44 * s, 0.75], [0, 0.72 * s, 0, 0.32 * s, 0.85], [0, 1.08 * s, 0, 0.19 * s, 1]] : [[0, 0.34 * s, 0, 0.5 * s, 0.85], [0.3 * s, 0.24 * s, 0.16 * s, 0.34 * s, 0.85]], { items: it, core } = crownItems(C.map((c) => [c[0], c[1] + y, c[2], c[3], c[4]]), { dens: 24, scale: 0.62 * 1.4, flower: 0, coreK: 0.95, detail: 0, pal, ox: x, oz: z }); items.push(...it); core.geo.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(core.geo.attributes.position.count).fill(pal), 1)); geos.push(core.geo); } }
    o.plants = plants.map((p, i) => ({ x: p.x, z: p.z, r: done[i][2] }));
    if (items.length) { for (let i = items.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [items[i], items[j]] = [items[j], items[i]]; } leafMesh(0, 0, items, SPRIG, anyLeaf, 1.6).userData.far = true; const c = add(K.mergeGeometries(geos, false), anyCore); c.visible = false; cores.push(c); if (low.length && !o.far) { const m = add(K.mergeGeometries(low, false), anyCore); m.name = 'solid'; solid.push(m); } if (wood.length) woods.push(add(K.mergeGeometries(wood, false), barkM)); }
    /* —— 樹旁邊靠著一兩塊長青苔的石頭 —— */
    o.gap = gap; if (!o.far) { const L = []; for (const p of plants) { if (p.s < 0.5 || rnd() < 0.35 || p.y > 0.1 || p.hidden) continue; for (let t = 0; t < 8; t++) { const a = rnd() * 6.283, r = rr(0.26, 0.42), d = 0.35 + r + rnd() * 0.4, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (hexEdge(R0, Math.atan2(x, z)) - Math.hypot(x, z) < r + 0.15 || gap(x, 0.2, z) < r + 0.45 || o.mouths.some((m) => segDist(x, z, [0, 0], [m[0], m[1]]) < 1.5 + r)) continue; L.push({ x, y: r * 0.25, z, r, sx: rr(1.1, 1.4), sy: rr(0.7, 0.85), sz: 1, ry: rr(0, 6), seed: 200 + ((rnd() * 40) | 0), d: 3 }); dark.push([x, z, r * 0.9, 0.35]); break; } }
    if (L.length) add(stones(L), rockM); }
    g.add(G);
  }
  // 先記住島上有哪些東西、擺在哪裡：頁面過十幾秒會把不動的東西併成幾塊，之後就分不出來了
  function census(o) {
    const isl = o.isl, inv = isl.group.matrixWorld.clone().invert(), B = new THREE.Box3(); o.things = [];
    const walk = (m) => { if (m === o.G || m.isInstancedMesh || m.isSprite || m.visible === false || (m.userData.arms && m !== isl.group)) return; if (m.isMesh && m.geometry.attributes.position && !(m.material.transparent && m.material.opacity < 0.5)) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const mw = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld); B.copy(m.geometry.boundingBox).applyMatrix4(mw); if (B.max.y > 0.012 && B.min.y < 0.7) o.things.push([m.geometry.attributes.position, m.geometry.index, mw]); } for (const h of m.children) walk(h); }; walk(isl.group);
  }
  // 島面 0.6 公尺以下有什麼：一格 0.2。佔到的地方不長草，旁邊踩出一圈泥土；高一點的東西底下變暗
  function* footprint(o) {
    const isl = o.isl, H = isl.R + 0.4, C = o.far ? 0.28 : 0.2, D = o.far ? 0.22 : 0.14, n = Math.ceil(H * 2 / C), d1 = new Float32Array(n * n).fill(99), d2 = new Float32Array(n * n).fill(99), a = new V3(), b = new V3(), c = new V3(); let cnt = 0;
    const put = (x, y, z) => { if (y < 0.012 || y > 0.7) return; const i = ((x + H) / C) | 0, j = ((z + H) / C) | 0; if (i < 0 || j < 0 || i >= n || j >= n) return; d1[j * n + i] = 0; if (y > 0.3) d2[j * n + i] = 0; };
    for (const [P, I, mw] of o.things) { const N = I ? I.count : P.count, g = (v, k) => v.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(mw);
      for (let t = 0; t < N; t += 3) { if (++cnt % 400 === 0) yield; g(a, t); g(b, t + 1); g(c, t + 2); if (Math.max(a.y, b.y, c.y) < 0.012 || Math.min(a.y, b.y, c.y) > 0.7) continue; const k = Math.min(120, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / D) || 1); for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, w = j / k; put(a.x + (b.x - a.x) * u + (c.x - a.x) * w, a.y + (b.y - a.y) * u + (c.y - a.y) * w, a.z + (b.z - a.z) * u + (c.z - a.z) * w); } } }
    o.things = null; yield;
    for (const d of [d1, d2]) { const f = (i, j, q, w) => { if (i >= 0 && j >= 0 && i < n && j < n) d[q] = Math.min(d[q], d[j * n + i] + w); }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = j * n + i; f(i - 1, j, q, C); f(i, j - 1, q, C); f(i - 1, j - 1, q, C * 1.414); f(i + 1, j - 1, q, C * 1.414); } for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const q = j * n + i; f(i + 1, j, q, C); f(i, j + 1, q, C); f(i + 1, j + 1, q, C * 1.414); f(i - 1, j + 1, q, C * 1.414); } }
    const at = (d) => (x, z) => { const u = clamp((x + H) / C - 0.5, 0, n - 1.001), v = clamp((z + H) / C - 0.5, 0, n - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, q = j * n + i; return (d[q] * (1 - fx) + d[q + 1] * fx) * (1 - fz) + (d[q + n] * (1 - fx) + d[q + n + 1] * fx) * fz; };
    o.low = at(d1); o.high = at(d2);
    o.soil = (x, z) => { let d = 0.3 - o.low(x, z) * 1.1; for (const m of o.mouths) d = Math.max(d, (m === o.mouths[0] ? 0.95 : 0.8) - segDist(x, z, [m[0] * 0.25, m[1] * 0.25], [m[0], m[1]])); return d + wob(x + isl.x, z + isl.z) * (isl.R < 8 ? 0.42 : 0.6); };
  }
  const HS = createHouses({ THREE, K, paint, gl, rnd, rr, sst }), PR = createProps({ THREE, K, paint, gl }), ms = {};
  const place = (o) => { o.root.updateWorldMatrix(true, false); for (const t of TR) if (!t.w) { if (t.off) { t.c.x += t.off[0]; t.c.z += t.off[1]; } t.w = t.c.clone().applyMatrix4(o.root.matrixWorld); } };
  // plant、live 都很久（三十幾座島），所以寫成一小段一小段：plantSteps、liveSteps 每做完一段就停一下（yield [哪一段, 第幾個, 共幾個]），讓載入畫面動；順序跟一次做完完全一樣，樹和草的位置才不會變
  function* plantSteps() {
    const t0 = performance.now(); let n = 0;
    use(FC); plantFuchen(); place(FC); yield ['plant', ++n, SITES.length]; for (const o of SMALL) { use(o); if (HOUSES.includes(o.key)) { const sd = seed; HS.dress(o.isl); if (o.far) seed = sd; } plantIsle(o); HS.finish(); place(o); yield ['plant', ++n, SITES.length]; } ms.種樹 = Math.round(performance.now() - t0);
  }

  const grass = [], extra = []; let dressAll = () => {};
  const flowerG = (() => {
    const P = [], N = [], T = [], I = []; for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = P.length / 3, q = (r, d, y) => P.push(Math.cos(a + d) * r, y, Math.sin(a + d) * r); q(0.02, 0, 1); q(0.1, 0.42, 1.03); q(0.14, 0, 1.05); q(0.1, -0.42, 1.03); T.push(1, 0, 1, 0.5, 1, 1, 1, 0.5); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      { const b = P.length / 3; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.6; P.push(Math.cos(a) * 0.036, 1.07, Math.sin(a) * 0.036); T.push(2, 0); } I.push(b, b + 2, b + 1, b, b + 3, b + 2, b, b + 4, b + 3); } { const b = P.length / 3; P.push(-0.008, 0, 0, 0.008, 0, 0, 0, 1.02, 0); T.push(0, 0, 0, 0, 0, 1); I.push(b, b + 1, b + 2); }
      for (let i = 0; i < P.length / 3; i++) N.push(0, 1, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; })();
  const flowerM = paint('flower', { side: THREE.DoubleSide, lo: 0.0, hi: 0.3, vd: 'attribute vec3 aC; varying vec3 vC; varying vec2 vU;', vl: 'vC = aC; vU = uv; vec3 o = (M * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float th = clamp(p.y, 0.0, 1.0); p.xz *= mix(1.0, 1.5, smoothstep(6.0, 20.0, distance(o, cameraPosition)));', vw: `wn = normalize(wn + vec3(0.0, 1.0, 0.0)); wp.x += sin(uT * 1.7 + o.x * 0.5 + o.z * 0.35) * 0.03 * th; ${bend}`, fd: 'varying vec3 vC; varying vec2 vU;', body: `float k = vU.x; lit = k > 1.5 ? ${gl('#f3b53a')} : k > 0.5 ? vC * (0.82 + 0.25 * vU.y) : ${gl('#7fae45')}; shade = k > 1.5 ? ${gl('#a87a4c')} : k > 0.5 ? vC * vec3(0.55, 0.62, 0.85) : ${gl('#2f7a4a')};` });
  const shoreG = [0, 1, 2, 3].map((q) => stones([{ x: 0, y: 0, z: 0, r: 1, sx: 1.15, sy: 0.85, sz: 1, seed: 120 + q, d: 4 }], false)), shoreFar = stones([{ x: 0, y: 0, z: 0, r: 1, sx: 1.15, sy: 0.85, sz: 1, seed: 121, d: 2 }], false);
  function base(site) {   // 島的底座：草皮、土崖換畫法（換的是這座島自己的材質，別座島不受影響）
    mark.updateMatrixWorld(true); site.u.uInv.value.copy(mark.matrixWorld).invert(); site.u.uMW = { value: site.mw }; const MT = site.mats = siteMats(site.u);
    for (const c of site.isl.group.children) if (c.isMesh && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.radialSegments === 6 && c.geometry.parameters.radiusTop > R0 * 0.7 && c.position.y < 0) { if (Array.isArray(c.material)) { c.material = [MT.brim, MT.ground, c.material[2]]; c.receiveShadow = true; } else c.material = cliffM; c.userData.noMerge = c.userData.noGhibli = true; }
  }
  function* dressIsle(site, W) {
    const isl = site.isl, far = site.far, s = W.ST[site.key], gone = [], o = new THREE.Object3D(), w = new V3(), hand = site === FC; if (!hand) yield* footprint(site);
    yield* bakeMap(); const MT = site.mats;
    /* —— 收掉走路頁鋪的舊草叢和岸邊石頭，記下岸石的位置 —— */
    const shore = []; if (!far) for (const c of isl.group.children) { if (c.isInstancedMesh) gone.push(c); else if (c.isMesh && c.position.y < -2 && /^(Dodecahedron|Sphere)Geometry$/.test(c.geometry.type)) { gone.push(c); if (c.geometry.type[0] === 'D') shore.push([c.position.x, c.position.y, c.position.z, c.geometry.parameters.radius]); } }
    for (const c of gone) isl.group.remove(c);
    /* —— 草 —— */
    const free = !hand ? (x, z, r) => { if (site.low(x, z) < r + 0.06 || dark.some((d) => Math.hypot(x - d[0], z - d[1]) < d[2] * 0.7)) return false; for (const m of site.mouths) { const u = (x - m[0]) * m[2] + (z - m[1]) * m[3], v = (x - m[0]) * m[3] - (z - m[1]) * m[2]; if (u > -2.7 && Math.abs(v) < 1.3) return false; } return true; } : (x, z, r) => { w.set(x, 0, z).applyMatrix4(mark.matrixWorld); const [u, v] = s.uv(w.x, w.z); if (u > s.d0 - 1.05 && Math.abs(v) < 1.3) return false; for (const [a, b] of STEPS) if (Math.hypot(x - a, z - b) < 0.8) return false; for (const [a, b] of RING) if (Math.hypot(x - a, z - b) < 0.46) return false; return !W.colHit(s, w.x, w.z, r); };
    const NW = far && R0 < 9 ? 1 : 6, wedge = Array.from({ length: NW }, () => []), cell = far ? 0.4 : 0.2, H = R0 + 0.1, NB = Math.round(R0 * (far ? 3.6 : 7.31)), big = far ? 1.6 : 1; let row = 0;
    for (let i = -H; i < H; i += cell) { if (++row % 6 === 0) yield; for (let j = -H; j < H; j += cell) { const x = i + rnd() * cell, z = j + rnd() * cell, a = Math.atan2(x, z), e = hexEdge(R0, a) - Math.hypot(x, z); if (e < 0.03) continue;
      const g = -soilAt(x, z); if (g < 0.02 + rnd() * 0.1) continue; const lush = vn(x * 0.35 + 50, z * 0.35 + 50, 999, 61), k = sst(0, 0.9, g); if (rnd() > 0.5 + 0.35 * k + 0.4 * sst(0.8, 0.1, e)) continue; if (!free(x, z, 0.06)) continue;
      const hgt = (hand ? 1 : 0.86) * (0.16 + 0.26 * k) * (0.62 + 0.75 * lush) * rr(0.75, 1.25) * (1 + 0.3 * sst(1.2, 0.2, e)), wide = 0.62 + 0.3 * k + rr(0, 0.25), out = sst(0.35, 0.03, e); o.position.set(x, 0, z); o.rotation.set(0, rnd() * 6.283, 0); o.scale.set(wide * big, hgt * (far ? 1.15 : 1), wide * big); if (out > 0) { o.rotation.set(Math.cos(a) * out * 0.75, 0, -Math.sin(a) * out * 0.75); } o.updateMatrix(); wedge[Math.floor(((a + Math.PI) / (Math.PI * 2)) * 6) % NW].push(o.matrix.toArray()); } }
    for (let q = 0; q < 6; q++) for (let k = 0; k < NB; k++) {   // 島邊垂下來的草，把六角形筆直的邊蓋掉
      const f = (k + rnd()) / NB, a0 = Math.PI / 6 + (q * Math.PI) / 3, x0 = Math.sin(a0) * R0, z0 = Math.cos(a0) * R0, x1 = Math.sin(a0 + Math.PI / 3) * R0, z1 = Math.cos(a0 + Math.PI / 3) * R0, an = a0 + Math.PI / 6, x = lerp(x0, x1, f) - Math.sin(an) * 0.04, z = lerp(z0, z1, f) - Math.cos(an) * 0.04; if (hand) { w.set(x, 0, z).applyMatrix4(mark.matrixWorld); const [u, v] = s.uv(w.x, w.z); if (u > 0 && Math.abs(v) < 1.25) continue; } else if (site.mouths.some((m) => Math.abs((x - m[0]) * m[3] - (z - m[1]) * m[2]) < 1.3 && (x - m[0]) * m[2] + (z - m[1]) * m[3] > -1.5)) continue;
      const tl = rr(1.25, 2.15), y = -rnd() * rnd() * 0.3; o.position.set(x, y, z); o.rotation.set(Math.cos(an) * tl, 0, -Math.sin(an) * tl); o.scale.set(rr(0.8, 1.2) * big, rr(0.24, 0.5) * (far ? 1.15 : 1), rr(0.8, 1.2) * big); o.updateMatrix(); wedge[Math.floor(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2)) * 6) % NW].push(o.matrix.toArray()); }
    yield; for (const L of wedge) { for (let i = L.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [L[i], L[j]] = [L[j], L[i]]; } const im = new THREE.InstancedMesh(tuftGeo, MT.grass, L.length); L.forEach((m, i) => im.instanceMatrix.array.set(m, i * 16)); im.receiveShadow = true; im.computeBoundingSphere(); im.userData = { full: L.length, r: im.boundingSphere.radius, at: im.boundingSphere.center.clone(), site }; G.add(im); grass.push(im); }
    /* —— 小花：一片一片聚在草比較高的地方 —— */
    { const M = [], C = [], pal = ['#fffaf0', '#fff0b0', '#f7b6c8', '#9fc0f2'].map((h) => new THREE.Color(h)); for (let k = 0; k < (hand ? 40 : Math.round(R0 * (far ? 1.5 : 2.4))); k++) { const a = rnd() * 6.283, d = hand ? rr(5.8, 12.4) : Math.sqrt(rnd()) * R0 * 0.95, cx = Math.sin(a) * d, cz = Math.cos(a) * d, c = pal[(rnd() * rnd() * 4) | 0], n = 6 + ((rnd() * 12) | 0); for (let i = 0; i < n; i++) { const x = cx + (rnd() + rnd() - 1) * 0.95, z = cz + (rnd() + rnd() - 1) * 0.95, gs = -soilAt(x, z), e = hexEdge(R0, Math.atan2(x, z)) - Math.hypot(x, z); if (gs < 0.12 || e < 0.12 || !free(x, z, 0.1)) continue; o.position.set(x, 0, z); o.rotation.set(rr(-0.25, 0.25), rnd() * 6, rr(-0.25, 0.25)); const q = rr(0.75, 1.15); o.scale.set(q, rr(0.26, 0.44) * (0.7 + 0.4 * sst(0, 0.9, gs)), q); o.updateMatrix(); M.push(o.matrix.toArray()); C.push(c.r, c.g, c.b); } }
      const g = new THREE.BufferGeometry(); g.index = flowerG.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, flowerG.attributes[k]); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 3));
      const im = new THREE.InstancedMesh(g, flowerM, M.length); M.forEach((m, i) => im.instanceMatrix.array.set(m, i * 16)); im.receiveShadow = true; im.computeBoundingSphere(); im.userData = { full: M.length, site }; if (M.length) { G.add(im); extra.push(im); } }
    /* —— 水邊的石頭：四種形狀輪流用 —— */
    if (far) for (let q = 0; q < 6; q++) for (let k = 0; k < Math.round(R0 * 0.35); k++) { if (rnd() < 0.3) continue; const an = (q * Math.PI) / 3 + rr(-0.5, 0.5), rk = rr(0.35, 0.9), e = hexEdge(R0 * 0.95, an) + rk * 0.2, x = Math.sin(an) * e, z = Math.cos(an) * e; if (site.mouths.some((m) => Math.abs((x - m[0]) * m[3] - (z - m[1]) * m[2]) < 1.9 && (x - m[0]) * m[2] + (z - m[1]) * m[3] > -1.5) || site.gap(x, -3.1, z) < rk) continue; shore.push([x, -3.13 + rnd() * 0.12, z, rk]); }
    for (let q = 0; q < (far ? 1 : 4); q++) { const L = far ? shore : shore.filter((_, i) => i % 4 === q), g = far ? shoreFar : shoreG[q], im = new THREE.InstancedMesh(g, shoreM, L.length); L.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.set(rr(-0.25, 0.25), rnd() * 6, rr(-0.25, 0.25)); o.scale.set(r * rr(1.0, 1.3), r * rr(0.8, 1.15), r * rr(0.95, 1.2)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData = { noMerge: true, site }; if (L.length) { isl.group.add(im); extra.push(im); } }
  }
  function* liveSteps(W) {
    const t0 = performance.now(), hand = SITES.filter((o) => !o.far).length, N = SITES.length * 2 + hand; let n = 0; const did = () => ['grass', Math.ceil(++n / N * SITES.length), SITES.length];
    for (const t of TR) if (!t.w) throw new Error('樹沒有登記位置');
    for (const c of cores) c.visible = true; for (const m of solid) { m.parent.remove(m); m.geometry.dispose(); }
    for (const o of SITES) { use(o); if (o !== FC) census(o); base(o); yield did(); } for (const o of SITES) if (!o.far) { use(o); for (const _ of dressIsle(o, W)) yield ['grass', Math.floor(n / N * SITES.length), SITES.length]; yield did(); }
    /* 鏡頭：走路頁算好的位置偶爾剛好落在屋簷、柱子的格子裡（渡口亭旁邊），往小人偶的頭靠近一點點，直到離開為止 */
    { const cp = W.C.pos, hd = new V3(), q = new V3(), st = () => W.ST[W.P.st], hit = (v) => W.camHit(st(), v.x, v.y, v.z); cp.copy = function (v) { V3.prototype.copy.call(this, v); if (W.S.mode !== 'walk' || W.P.on === 'raft' || !st() || !hit(this)) return this; hd.set(W.P.x, W.me().position.y + 1.15, W.P.z); q.copy(this); q.y -= 0.12; if (!hit(q)) return V3.prototype.copy.call(this, q); const d = this.distanceTo(hd); for (let e = d - 0.06; e > 0.3; e -= 0.06) { q.copy(v).sub(hd).multiplyScalar(e / d).add(hd); if (!hit(q)) return V3.prototype.copy.call(this, q); } return this; }; }
    const todo = SITES.filter((o) => o.far).sort((a, b) => Math.hypot(a.isl.x - K.dockIsl.x, a.isl.z - K.dockIsl.z) - Math.hypot(b.isl.x - K.dockIsl.x, b.isl.z - K.dockIsl.z)); let job = null;
    const work = (ms) => { const t = performance.now(); while (todo.length || job) { if (!job) { const i = todo.findIndex((o) => o.isl.ready !== false); if (i < 0) break; job = { o: todo.splice(i, 1)[0] }; job.it = dressIsle(job.o, W); } use(job.o); if (job.it.next().done) job = null; if (performance.now() - t > ms) break; } use(FC); return !!(todo.length || job); };
    // 建築和道具換材質：離渡口近的先，一次一座；頁面合併零件之前由 dressAll 做完剩下的
    const sea = scene.children.filter((g) => g.isGroup && !SITES.some((o) => o.isl.group === g) && !['arms', 'isle', 'noMerge', 'noGhibli', 'cloud'].some((k) => g.userData[k]));
    const wear = SITES.filter((o) => PROPS.includes(o.key)).sort((a, b) => Math.hypot(a.isl.x - K.dockIsl.x, a.isl.z - K.dockIsl.z) - Math.hypot(b.isl.x - K.dockIsl.x, b.isl.z - K.dockIsl.z)), one = () => { const o = wear.shift(); if (!o && sea.length) { const t = performance.now(); for (const g of sea.splice(0, 6)) PR.dress('sea', g, {}); ms.換材質 = Math.round((ms.換材質 || 0) + performance.now() - t); } if (o) { const t = performance.now(); use(o); PR.dress(o.key, o.root, { roof: HS.roof }); use(FC); ms.換材質 = Math.round((ms.換材質 || 0) + performance.now() - t); } }; dressAll = () => { while (wear.length || sea.length) one(); };
    // 玄關錄島的牌樓和樹是另外下載的遊戲模型，等它蓋好才換；小人偶、怪物、法陣不動
    let wait = 0; const late = () => { const o = SITES.find((q) => q.key === 'xuanguan'), w = o && o.isl.world; if (!w) return; if (w.children.length < 6) { if (++wait < 120) setTimeout(late, 500); return; } use(o); const n = cores.length; plantIsle(o); place(o); for (const c of cores.slice(n)) c.visible = true; PR.dress('xuanguan', o.root, { only: true, skip: o.G }); use(FC); ms.玄關錄 = true; }; setTimeout(late, 1500);
    const step = () => { one(); if (wear.length || sea.length) setTimeout(step, 40); }; setTimeout(step, 1700);
    // first(島)：有人點了這座，就排到最前面先鋪，飛到的時候草已經鋪好；正在鋪的那座先做完
    let hurry = 0; const first = (key) => { const i = todo.findIndex((o) => o.key === key); if (i > 0) todo.unshift(todo.splice(i, 1)[0]); if (i >= 0) { hurry = performance.now() + 1500; clearTimeout(tm); tm = setTimeout(later, 0); } };
    let tm = 0; const later = () => { const fast = performance.now() < hurry; if (work(fast ? 9 : 5)) tm = setTimeout(later, job ? (fast ? 4 : 12) : fast ? 30 : 200); };   // 同心島、禮節島的房子是另外下載的（isl.ready 先是 false），蓋好才種草，草才不會長進屋裡
    tm = setTimeout(later, 300);
    use(FC); const s = W.ST.fuchen;
    const ab = new V3(), ac = new V3(); let kt = 0;
    function part(cam, now) {   // 哪幾棵擋在鏡頭和小人偶中間：縮下去、長回來各約 0.3 秒；離開一點點不會來回閃
      const dt = Math.min(0.1, now - kt), on = P.on !== 'raft' && S.mode !== 'game'; kt = now; if (on) ab.set(P.x, P.y + 1.1, P.z).sub(cam.position); const l2 = ab.lengthSq(), K1 = U.uK.value;
      for (let i = 0; i < TR.length; i++) { const t = TR[i]; let h = false; if (on) { ac.copy(t.w).sub(cam.position); const u = ac.dot(ab) / l2; ac.addScaledVector(ab, -clamp(u, 0, 1)); ac.y *= 1.15; h = u < (t.hide ? 1 : 0.95) && ac.length() < t.r * (t.hide ? 1.12 : 0.92) + (t.hide ? 0.3 : 0.12); } t.hide = h; t.k = clamp(t.k + (h ? -dt : dt) * 3.4, 0, 1); if (window.__anime && window.__anime.snap) t.k = h ? 0 : 1; K1[i + 1] = t.k; }
    }
    /* ================= 天空：深一點的藍天和有明暗的積雲；日出日落和晚上維持原本的樣子 ================= */
    const dome = scene.children.find((c) => c.renderOrder === -10 && c.geometry && c.geometry.type === 'SphereGeometry'), oldClouds = scene.children.find((c) => c.isGroup && c.children.length && c.children.every((q) => q.renderOrder === -9));
    const sky = { top: '#2b7fd4', mid: '#79c1f0', low: '#dcf1f6' }; for (const k in sky) sky[k] = new THREE.Color(sky[k]);
    const cloudT = [0, 1].map((q) => K.canvasTex(1024, 512, (c) => { let sd = 313 + q * 77; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); c.clearRect(0, 0, 1024, 512); const puffs = [];
      for (const [cx, w, h] of q ? [[300, 210, 200], [560, 300, 330], [800, 170, 170]] : [[250, 190, 230], [470, 250, 350], [760, 240, 220]]) for (let i = 0; i < 92; i++) { const u = r() * 2 - 1, k = Math.sqrt(1 - u * u), y = (i % 23) / 22, sm = i < 46 ? 1 : 0.55; puffs.push([cx + u * w * (1 - y * 0.55), 430 - y * h * (0.35 + 0.65 * k), 30 + r() * 40 * (0.4 + k * 0.6) * (1 - y * 0.3)].map((v, k) => (k === 2 ? v * sm : v))); }
      puffs.sort((a, b) => a[1] - b[1]);   // 先鋪一層陰影色，再一球一球把受光的上緣畫亮，下半球淡掉：看起來是一大團，不是一顆顆球
      for (const [x, y, rad] of puffs) { const hK = clamp((430 - y) / 330, 0, 1); c.fillStyle = `rgb(${Math.round(178 + 34 * hK)},${Math.round(207 + 22 * hK)},${Math.round(232 + 12 * hK)})`; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
      for (const [x, y, rad] of puffs) { const g = c.createLinearGradient(x + rad * 0.5, y - rad * 0.95, x - rad * 0.35, y + rad * 0.75), hK = clamp((430 - y) / 330, 0, 1); g.addColorStop(0, 'rgba(255,254,250,1)'); g.addColorStop(0.35, `rgba(255,253,248,${0.75 + 0.25 * hK})`); g.addColorStop(0.8, 'rgba(250,252,253,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
      c.globalCompositeOperation = 'destination-out'; const fl = c.createLinearGradient(0, 380, 0, 480); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = fl; c.fillRect(0, 370, 1024, 142); }));
    const CG = new THREE.Group(), cm = cloudT.map((map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false })); CG.userData.noMerge = CG.userData.noGhibli = true;
    [[2.75, 150, 0, 26], [3.75, 190, 1, 34], [4.75, 120, 0, 20], [0.4, 170, 1, 30], [1.6, 130, 1, 22], [5.6, 140, 0, 28]].forEach(([a, w2, q, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w2, w2 / 2), cm[q]); m.position.set(Math.sin(a) * 310, y, Math.cos(a) * 310); m.lookAt(0, y, 0); m.renderOrder = -8; CG.add(m); }); CG.visible = false; scene.add(CG);

    /* ================= 每一格：天空、風、腳邊的草、依距離減量、依順暢度減量 ================= */
    const q3 = new V3(), Q = [1, 0.6, 0.34], P = W.P, S = W.S, T = { level: 0, from: 0, n: 0, last: 0, before: 0, lock: false };
    try { const v = +new URLSearchParams(location.search).get('q'); if (v >= 1 && v <= 3) { T.level = v - 1; T.lock = true; } } catch (e) {}
    const setLevel = (n) => { T.level = n; U.uThin.value = 1 / Math.pow(Q[n], 0.42); for (const im of leaves) im.castShadow = n === 0; };
    // 順暢度：在島上走路時每 3 秒量一次，每秒不到 45 格就減一級；減了卻沒有變快（例如省電模式固定 30 格），就還原、不再調
    function watch(now) {
      const dt = now - T.last; T.last = now; if (T.lock || document.hidden || S.mode !== 'walk' || dt > 0.5 || dt <= 0) { T.from = 0; return; } if (!T.from) { T.from = now; T.n = 0; return; } T.n++; if (now - T.from < 3) return; const fps = T.n / (now - T.from); T.from = 0; T.fps = fps;
      if (T.before) { if (fps < T.before * 1.08) { setLevel(T.level - 1); T.lock = true; T.before = 0; return; } T.before = 0; } if (fps < 45 && T.level < 2) { T.before = fps; setLevel(T.level + 1); }
    }
    // 太陽轉到側面照過來，樹和石頭才分得出亮面、暗面。影子的範圍跟著小人偶，並對齊影子圖的格子
    const sunMine = new V3(0.76, 0.64, 0.12).applyQuaternion(mark.getWorldQuaternion(new THREE.Quaternion())).multiplyScalar(135), off = new V3(), lx = new V3(), ly = new V3(), lz = new V3(), sunSet = new V3(NaN), who = new V3();
    function sunTurn(k) {
      const L = K.sun, D = L.target; if (k <= 0 || L.position.equals(sunSet)) return; off.copy(L.position).sub(D.position).lerp(sunMine, k); lz.copy(off).normalize(); lx.crossVectors(UP, lz).normalize(); ly.crossVectors(lz, lx); W.me().getWorldPosition(who); who.y = 0; const tx = (L.shadow.camera.right * 2) / L.shadow.mapSize.x;
      D.position.set(0, 0, 0).addScaledVector(lx, Math.round(who.dot(lx) / tx) * tx).addScaledVector(ly, Math.round(who.dot(ly) / tx) * tx).addScaledVector(lz, who.dot(lz)); L.position.copy(D.position).add(off); sunSet.copy(L.position); L.updateMatrixWorld(); D.updateMatrixWorld();
    }
    scene.onBeforeRender = (rd, sc, cam) => {
      const now = performance.now() / 1000; watch(now); part(cam, now); const day = (1 - K.islandsNight()) * (1 - K.islandsWarm()); sunTurn(day); if (!K.reduceMotion) U.uT.value = now % 3600; U.uSun.value.copy(K.sun.position).sub(K.sun.target.position).normalize(); U.uFoot.value.set(P.x, P.on !== 'raft' ? P.y : -99, P.z); 
      const u = dome.material.uniforms; for (const n in sky) u[n].value.lerp(sky[n], day); sc.fog.color.copy(u.low.value); if (oldClouds) for (const m of oldClouds.children) m.material.opacity *= 1 - day; CG.visible = day > 0.01; CG.position.set(cam.position.x, 0, cam.position.z); for (const m of cm) m.opacity = day;
      HS.lod(cam); PR.glow(); const n0 = T.level === 0, f = Q[T.level], cx = cam.position.x, cz = cam.position.z;
      for (const im of leaves) { const u = im.userData, d = cam.position.distanceTo(q3.copy(u.at).applyMatrix4(u.site.root.matrixWorld)), q = Math.max(0, d - u.r), F = u.site.far, g = F ? lerp(1.35, 3.3, sst(8, 72, d - u.site.isl.R * 0.7)) : lerp(1, 2.9, sst(12, 92, u.far ? q : 0)); im.count = Math.ceil(u.full * f * (u.far ? 1 / Math.pow(g, 1.8) : lerp(1, 0.33, sst(12, 46, q)) * lerp(1, 0.4, sst(50, 95, q)))); if (n0) im.castShadow = d < 45 + u.r; }
      for (const im of grass) { const u = im.userData, F = u.site.far, q = Math.max(0, cam.position.distanceTo(q3.copy(u.at).applyMatrix4(u.site.root.matrixWorld)) - u.r * 0.8); im.count = Math.ceil(u.full * f * (F ? lerp(1, 0.3, sst(5, 26, q)) : lerp(1, 0.4, sst(5, 22, q))) * (1 - sst(45, F ? 70 : 80, q))); im.visible = q < (F ? 70 : 80); }
      for (const im of extra) { const u = im.userData, d = Math.hypot(u.site.isl.x - cx, u.site.isl.z - cz) - u.site.isl.R; if (u.full) { im.visible = d < (u.site.far ? 26 : 47); im.count = Math.ceil(u.full * Math.sqrt(f)); } else im.visible = d < (u.site.far ? 70 * (u.site.isl.lookFar || 1) : 110);   /* lookFar：選這座島時鏡頭比別座遠，岸石才不會被藏起來 */ }
    };
    setLevel(T.level); for (const o of SITES) { try { W.renderer.compile(o.root, W.camera, scene); } catch (e) {} yield did(); }   // 先把著色器編好，靠近島時才不會頓一下
    const v = document.querySelector('.wk-ver'), h = document.querySelector('.wk-start h1 small'); if (v) v.textContent = `動畫風 ${VER}`; if (h) h.textContent = '全真群島';
    // 直接上島：打樣只看這一座，不想從渡口島搭船的話可以直接開始
    const go = document.querySelector('.wk-go'); if (go) { const b = document.createElement('button'); b.type = 'button'; b.className = 'wk-resume wk-direct'; b.textContent = '直接上拂塵淨心島'; go.after(b); let used = false; for (const ev of ['pointerup', 'click']) b.addEventListener(ev, () => { if (used) return; used = true; const p = s.at(s.d0 + 1.2), on = () => W.place('fuchen', p.x, p.z, s.ang + Math.PI); W.moor('fuchen'); on(); W.start(false); on(); W.C.trans = 0; }); }
    ms.鋪草 = Math.round(performance.now() - t0); window.__anime = { VER, ms, HS, PR, flush: () => work(1e9), first, T, setLevel, grass, leaves, extra, G: FC.G, SITES, info: () => ({ 草: grass.reduce((a, m) => a + m.userData.full, 0), 葉簇: leaves.reduce((a, m) => a + m.userData.full, 0), 小花: extra.reduce((a, m) => a + (m.userData.full || 0), 0) }) };
  }
  const all = (it) => { for (const _ of it); }, plant = () => all(plantSteps()), live = (W) => all(liveSteps(W));
  return { plant, live, plantSteps, liveSteps, SITES, dressAll: () => dressAll() };
}
