/* 群島地圖上的禮節島：執禮之路（2027/1/1）：參天古道的一段——石板路、燈架、石台上的涼亭、雲崖的岩峰。
   石材、木料、屋頂、石燈、岩峰、松、人偶、雜念都是遊戲 art.js 的同一份零件，這裡只決定擺哪裡。
   恭敬規則（README）照舊：燈架上的卷軸在島上一律收著、不展開、不寫任何名號；人只碰下方的心燈。
   由 islands/index.html 在第一格畫好之後才載入；x 是路的方向，+z 朝外，由呼叫的人轉向、縮放。
   zhiliIsle(THREE, world) → { tick(t, night) } */
import { createArt } from './art.js?v=270101';
import { rng } from './sim.js';

export const BY = 5.5;   // 燈架橫樑高（島上比遊戲矮一點，不擋後面的島）

export async function zhiliIsle(THREE, world, rest = async () => {}) {
  const A = createArt(THREE, { low: true }), { M, G, C } = A, r = rng(20270101), b = A.bake(); await rest();
  const still = new THREE.Group(); world.add(still);
  const PAVE = '#e0dac0', WALL = '#d6ceb4', CURB = '#e2dac0', moss = C('#86a356'), jit = (p, n, c) => { c.multiplyScalar(0.92 + 0.1 * Math.sin(p.x * 1.3 + p.z * 0.9) * Math.cos(p.z * 1.1)); if (n.y < 0.5 && p.y < 0.2) c.lerp(moss, 0.28); };
  // 石台：砌石牆身、石板台面、一塊一塊的壓頂石（遊戲第二章的地面）
  const terrace = (x0, x1, z0, z1, y0, y1) => { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = y1 - y0;
    b.add('mason', G.box, cx, y0 + h / 2 - 0.05, cz, { sx: w - 0.1, sy: h - 0.02, sz: d - 0.1, c: WALL, wuv: 0.3, shade: jit }); b.add('pave', G.box, cx, y1 - 0.06, cz, { sx: w - 0.12, sy: 0.12, sz: d - 0.12, c: PAVE, wuv: 0.2, shade: jit });
    const curb = (ax, len, x, z, ry) => { const n = Math.round(len / 1.05); for (let k = 0; k < n; k++) { const u = -len / 2 + (k + 0.5) * len / n; b.add('mason', A.rbox(len / n - 0.03, 0.2, 0.34, 0.05, k % 5, 0.03), x + (ax ? 0 : u), y1 - 0.04, z + (ax ? u : 0), { ry: ry + (r() - 0.5) * 0.02, c: C(CURB).multiplyScalar(0.94 + r() * 0.1), wuv: 0.3 }); } };
    curb(0, w, cx, z1 - 0.12, 0); curb(0, w, cx, z0 + 0.12, 0); curb(1, d - 0.5, x0 + 0.12, cz, Math.PI / 2); curb(1, d - 0.5, x1 - 0.12, cz, Math.PI / 2); };
  const steps = (x, z, w, y0, y1, n, dz) => { for (let k = 0; k < n; k++) { const y = y0 + (y1 - y0) * (k + 1) / (n + 1); b.add('mason', A.rbox(w - k * 0.06, y - y0 + 0.1, dz + 0.1, 0.05, 30 + k, 0.03), x, (y + y0) / 2 - 0.05, z - (k + 0.5) * dz, { c: C(CURB).multiplyScalar(1 - k * 0.03), wuv: 0.3, shade: jit }); } };

  /* 石板路：從島的左邊走到右邊，石板鋪在草地上，邊緣參差 */
  for (let j = 0; j < 3; j++) for (let x = -9.0 + [0, 0.45, 0.2][j], k = 0, end = 9.1 - [0.3, 0, 0.5][j]; x < end; k++) { let w = 0.9 + r() * 0.75; if (end - x - w < 0.6) w = end - x; b.add('mason', A.rbox(w - 0.06, 0.14, 0.99, 0.05, (k + j) % 6, 0.02), x + w / 2, 0.045 + r() * 0.02, 1.0 + j * 1.05, { ry: (r() - 0.5) * 0.025, c: C(PAVE).multiplyScalar(0.93 + r() * 0.14), wuv: 0.13, shade: (p, n, c) => { if (Math.abs(p.z - 2.05) > 1.35) c.lerp(moss, 0.18 * r()); } }); x += w; }

  /* 兩層石台、台階、涼亭 */
  terrace(1.3, 7.9, -6.75, -0.5, 0, 0.75); terrace(3.3, 7.8, -6.65, -2.7, 0.75, 1.5);
  steps(2.55, 0.66, 1.7, 0, 0.75, 3, 0.36); steps(5.3, -1.72, 1.7, 0.75, 1.5, 3, 0.3);
  A.pavilion(b, 5.6, 1.5, -4.65, 1.0, { c: '#93b3ab', wd: '#b05c42' });
  A.stoneLamp(b, 1.9, 0.75, -1.25, 1.0); A.stoneLamp(b, 7.3, 0.75, -1.25, 1.0); A.stoneLamp(b, -7.75, 0, 0.05, 1.05); A.stoneLamp(b, 8.7, 0, 0.1, 1.0);
  await rest();

  /* 岩峰：遊戲第四章雲崖的石柱，底下埋進地裡，頂上一棵松 */
  const pineAt = []; const spire = (x, z, h, w, sd, s) => { const mo = C('#8fae58'); b.add('cliff', A.spireGeo(sd), x, h / 2 - 0.5, z, { sx: w, sy: h + 1, sz: w, ry: sd * 1.7, c: '#d9c2ae', wuv: 0.16, shade: (p, n, c) => { c.lerp(mo, Math.max(0, Math.min(0.92, (n.y - 0.32) * 2.2))); if (p.y < 0.7) c.lerp(moss, 0.35 * (1 - p.y / 0.7)); } }); if (s) pineAt.push([x, h - 0.2, z, s]); };
  spire(-5.5, -5.5, 7.6, 3.5, 2, 0.95); spire(-2.6, -7.1, 5.6, 2.9, 4, 0.8); spire(-7.7, -3.2, 4.2, 2.3, 1, 0);
  for (const [x, z, s] of [[-4.1, -3.9, 1.0], [-6.5, -2.4, 0.8], [-1.0, -5.6, 0.9], [-8.7, 0.3, 0.55], [6.9, 5.2, 0.8], [1.9, 6.4, 0.6]]) A.rock(b, x, 0, z, s, r, '#b9ad98');

  /* 燈架（牌樓）：兩柱、橫樑、斗、立柱撐屋脊、兩坡瓦頂，跟遊戲 buildArena 同一套做法 */
  const X0 = -6.7, X1 = 0.3, W = X1 - X0, cx = (X0 + X1) / 2, ZF = 0.2, pz = -1.35, wd = '#9c4a35';
  for (const x of [X0 + 0.28, X1 - 0.28]) { const z = ZF + pz; b.add('mason', A.rbox(0.74, 0.4, 0.74, 0.08, 2, 0.04), x, 0.18, z, { c: '#c9bda6', wuv: 0.4 }); b.add('wood', G.cyl, x, BY / 2 + 0.1, z, { sx: 0.36, sz: 0.36, sy: BY + 0.1, c: wd, c2: C(wd).multiplyScalar(1.12), ru: 2, rv: 3 });
    for (const [dy, w] of [[-0.42, 0.5], [-0.2, 0.9]]) b.add('wood', A.rbox(0.26, 0.17, w, 0.04), x, BY + dy, z + w * 0.45, { c: C(wd).multiplyScalar(0.86) }); b.add('wood', A.rbox(0.24, 0.22, 1.75, 0.05), x, BY + 0.06, z + 0.7, { c: wd }); }
  b.add('wood', A.rbox(W + 0.3, 0.3, 0.28, 0.06), cx, BY + 0.1, ZF, { c: wd, wuv: 0.3 }); b.add('wood', A.rbox(W + 0.1, 0.24, 0.26, 0.06), cx, BY + 0.1, ZF + pz, { c: C(wd).multiplyScalar(0.85), wuv: 0.3 });
  for (const s of [1, -1]) for (let x = X0 + 0.5, k = 0; x < X1; x += 0.62, k++) b.add('plain', G.box, x, BY + 0.1, s > 0 ? ZF + 0.135 : ZF + pz - 0.125, { sx: 0.3, sy: 0.1, sz: 0.05, c: k % 2 ? '#e3b65a' : '#5f9a8a' });
  { const n = Math.round((W + 0.5) / 2.6), dk = C(wd).multiplyScalar(0.82); for (let k = 0; k <= n; k++) { const x = X0 - 0.25 + (W + 0.5) * k / n; b.add('wood', A.rbox(0.2, 0.2, 2.72, 0.04), x, BY + 0.26, ZF + pz / 2, { c: dk }); b.add('wood', G.box, x, BY + 0.7, ZF + pz / 2, { sx: 0.16, sy: 0.86, sz: 0.16, c: dk }); } }
  A.gable(b, cx, BY + 0.32, ZF + pz / 2, W + 0.9, 2.7, 0.82, { c: '#8ea283', wd });

  /* 小水池和荷葉（遊戲裡踩了會彈的那種） */
  const PX = 4.3, PZ = 5.3; for (let k = 0; k < 17; k++) { const a = k / 17 * 6.283, q = 1.72 + (r() - 0.5) * 0.14; b.add('cliff', A.rockGeo(1 + k % 7), PX + Math.cos(a) * q * 1.25, 0.06, PZ + Math.sin(a) * q * 0.86, { sx: 0.68 + r() * 0.2, sy: 0.42 + r() * 0.12, sz: 0.56, ry: a * 3, c: C('#b9ad98').multiplyScalar(0.9 + r() * 0.18), wuv: 0.34, shade: (p, n, c) => { if (n.y > 0.6) c.lerp(moss, 0.4); } }); }
  const waterM = new THREE.MeshLambertMaterial({ map: A.water(), color: '#6fbfae' }), pond = new THREE.Mesh(new THREE.CircleGeometry(1.66, 28).scale(1.25, 0.86, 1), waterM); pond.rotation.x = -Math.PI / 2; pond.position.set(PX, 0.09, PZ); pond.receiveShadow = true; world.add(pond);
  const pads = [[-0.8, 0.25, 0.44], [0.35, -0.5, 0.36], [0.75, 0.5, 0.5]].map(([x, z, s], k) => { const g = new THREE.Group(), leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.6, 0.12, 20), A.lam('#7dbb55')), rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 24), A.lam('#cfe58a')); rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(leaf, rim); g.scale.setScalar(s); g.position.set(PX + x, 0.13, PZ + z); g.userData = { noMerge: true, k }; world.add(g); return g; });
  // 木欄杆：路的外側，一根歪了
  for (let k = 0; k < 6; k++) { const x = -8.2 + k * 1.15, z = 5.0 + k * 0.28; b.add('wood', A.rbox(0.15, 0.95, 0.15, 0.03, k, 0.02), x, 0.42, z, { rz: k === 3 ? 0.1 : 0, c: '#8a6242' }); if (k < 5) for (const y of [0.38, 0.72]) b.add('wood', A.rbox(1.2, 0.09, 0.08, 0.02, k, 0.01), x + 0.575, y + 0.0, z + 0.14, { ry: -0.24, rz: k === 2 ? 0.05 : 0, c: k % 2 ? '#94704f' : '#a07a55' }); }
  b.done(still); await rest();
  A.M.leaf.side = THREE.DoubleSide;   // 遊戲裡只看得到正面；島會轉到背面，兩面都要有葉子
  // 松：葉片在遊戲裡只面向鏡頭；島會轉著看，所以每棵再加一份轉 90 度的
  for (const [x, y, z, s] of pineAt) for (const ry of [0, Math.PI / 2]) { const q = A.bake(), g = new THREE.Group(); A.pine(q, 0, 0, 0, s, rng(77)); q.done(g); g.position.set(x, y, z); g.rotation.y = ry; still.add(g); }
  world.traverse((o) => { if (o.isMesh) { o.castShadow = !(o.material.userData && o.material.userData.noCast); o.receiveShadow = true; } });

  /* 心燈：掛在收好的卷軸下面；人走到燈下跳起來輕輕碰一下，燈就亮 */
  const off = A.lam('#d8cfbd'), woodM = A.lam('#7a4b30'), cordM = A.lam('#a8623a'), goldM = A.lam('#dba94a'), paperM = A.lam('#f3e8cf'), glowM = new THREE.SpriteMaterial({ map: A.glowT(), color: '#ffcf7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
  const LY = 2.35, lampG = new THREE.SphereGeometry(0.34, 14, 10).scale(1, 0.92, 1), lamps = [-5.35, -3.95, -2.45, -1.05].map((x) => {
    const g = new THREE.Group(), sw = new THREE.Group(), m = (geo, mt, px, y, z, s, p = sw) => { const o = new THREE.Mesh(geo, mt); o.position.set(px, y, z); if (s) o.scale.set(...s); o.castShadow = true; p.add(o); return o; }; g.position.set(x, 0, ZF); g.userData.noMerge = true; world.add(g); const top = BY - 0.12; sw.position.y = top; g.add(sw);
    const ro = m(G.cyl, woodM, 0, -0.18, 0, [0.11, 1.22, 0.11]); ro.rotation.z = Math.PI / 2; const rp = m(G.cyl, paperM, 0, -0.18, 0, [0.26, 0.98, 0.26]); rp.rotation.z = Math.PI / 2; for (const sx of [-0.28, 0.28]) { const t = m(G.cyl, cordM, sx, -0.18, 0, [0.28, 0.06, 0.28]); t.rotation.z = Math.PI / 2; m(G.pole, cordM, sx, 0.0, 0, [0.03, 0.3, 0.03]); }   // 收好的卷軸：兩條繫帶綁著
    m(G.pole, cordM, 0, (-0.3 + LY + 0.88 - top) / 2, 0, [0.035, top - LY - 1.18, 0.035]); const bm = off.clone(); bm.emissive = new THREE.Color('#ffb44a'); bm.emissiveIntensity = 0; const body = m(lampG, bm, 0, LY + 0.52 - top, 0); m(G.cyl, woodM, 0, LY + 0.84 - top, 0, [0.34, 0.09, 0.34]); m(G.cyl, woodM, 0, LY + 0.2 - top, 0, [0.3, 0.08, 0.3]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; m(G.pole, woodM, Math.cos(a) * 0.335, LY + 0.52 - top, Math.sin(a) * 0.335, [0.022, 0.56, 0.022]).castShadow = false; } m(G.cone, goldM, 0, LY + 0.08 - top, 0, [0.09, 0.22, 0.09]);
    A.fuse(sw, [body]); const gl = new THREE.Sprite(glowM.clone()); gl.position.y = LY + 0.52 - top; gl.scale.setScalar(2.2); sw.add(gl); return { g, sw, body, gl, x, on: 0, sw0: 0 }; });
  const hero = A.doll({ g: 'qian' }), friend = A.doll({ g: 'kun' }), foes = [[-7.9, 2.9, 1.0, 0], [6.4, 2.2, 1.2, 2.1]].map(([x, z, amp, ph]) => { const f = A.foe(false); world.add(f); return { f, x, z, amp, ph }; });
  const sc = 1.12; for (const d of [hero, friend]) { d.scale.setScalar(sc); world.add(d); } friend.position.set(3.55, 0.77, -1.45); friend.rotation.y = -0.5;
  for (const o of [hero, friend, ...foes.map((q) => q.f)]) o.userData.noMerge = true; world.traverse((o) => { if (o.isMesh && !o.material.isMeshBasicMaterial && o.material.side !== THREE.DoubleSide) o.receiveShadow = true; });

  // 走走看的時候，人偶、雜念會走動的範圍不讓玩家站進去
  Object.assign(hero.userData, { home: { x: -4.13, z: ZF + 0.12 }, roam: 3.08 }); for (const q of foes) Object.assign(q.f.userData, { arms: [], home: { x: q.x, z: q.z }, roam: q.amp });

  /* 一輪：走到第一盞燈下跳一下、燈亮，再走到下一盞；四盞都亮了歡喜一下，走回去重來 */
  const LEG = 1.9, CY = LEG * 4 + 3.2 + 3.4, Z = ZF + 0.12, START = -7.2;
  return { lamps, hero, foes, tick(t, night) {
    A.uTime.value = t; const u = t % CY, k = Math.floor(u / LEG), ss = (a) => { a = Math.max(0, Math.min(1, a)); return a * a * (3 - 2 * a); }; let x, y = 0, st = 'idle', ry = 0.35;
    if (k < 4) { const v = (u % LEG) / LEG, x0 = k ? lamps[k - 1].x : START; x = x0 + (lamps[k].x - x0) * ss(v / 0.5); if (v < 0.5) { st = 'run'; ry = 1.25; } else if (v < 0.8) { const j = (v - 0.5) / 0.3; y = Math.sin(j * Math.PI) * 0.94; st = j < 0.55 ? 'air' : 'fall'; if (j > 0.45) lamps[k].on = 1; } else lamps[k].on = 1; }
    else if (u < LEG * 4 + 3.2) { x = lamps[3].x; st = 'cheer'; } else { const v = (u - LEG * 4 - 3.2) / 3.4; x = lamps[3].x + (START - lamps[3].x) * ss(v); st = 'run'; ry = -1.25; for (const l of lamps) if (x < l.x) l.on = 0; }
    hero.position.set(x, 0.11 + y, Z + 1.0 * 0); hero.rotation.y = ry; A.pose(hero, st, t); A.pose(friend, 'idle', t + 2);
    for (const l of lamps) { const d = l.on - l.sw0; l.sw0 += d * 0.08; const v = Math.max(l.sw0, night * 0.55); l.body.material.emissiveIntensity = v * 1.05; l.gl.material.opacity = v * (0.5 + 0.3 * night); l.sw.rotation.z = Math.sin(t * 1.1 + l.x) * 0.02; }
    for (const q of foes) { const a = t * 0.5 + q.ph; q.f.position.set(q.x + Math.sin(a) * q.amp, 0.1, q.z); q.f.rotation.y = Math.cos(a) * 0.7; q.f.userData.b.scale.y = 1 + Math.sin(t * 3.4 + q.ph) * 0.05; }
    for (const p of pads) p.position.y = 0.13 + Math.sin(t * 1.3 + p.userData.k * 2) * 0.012; waterM.map.offset.set(t * 0.008, t * 0.004);
  } };
}
