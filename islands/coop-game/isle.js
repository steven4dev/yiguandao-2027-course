/* 群島地圖上的同心島（2027/1/1）：石板小鎮的一角，門樓前大家一起把心燈送到門口。
   街屋、瓦片、門窗、門樓、心燈、人偶都是遊戲 render3d.js 的同一份零件（kit），這裡只決定擺哪裡。
   由 islands/index.html 在第一格畫好之後才載入；單位跟遊戲一樣一格一公尺，+z 朝棧橋，由呼叫的人縮放。
   coopIsle(THREE, world) → { tick(t, night), solids }；night 0～1，晚上窗戶、燈籠亮起來。 */
import { createRenderer3D } from './render3d.js?v=270101';

const PEOPLE = ['#ff8f6b', '#5fc7a3', '#ffc94d', '#8fa8ff', '#f27fb8'];

export async function coopIsle(THREE, world, rest = async () => {}) {
  const stub = { setPixelRatio() {}, setSize() {}, shadowMap: {}, outputColorSpace: '', info: { render: {}, memory: {} } };
  const G = { players: [], phase: 'lobby', level: 0, camX: 0 };
  const { kit: K } = createRenderer3D(THREE, null, null, G, { renderer: stub, low: true });
  const { M, S, box, tiledRoof, windowAt, doorAt, makeDoll, poseDoll, leafBlob, tex } = K;
  await rest();
  const still = new THREE.Group();   // 不動的全部放這裡，最後併成幾塊才放進島（併的時候座標要從原點算）
  const glass = new THREE.MeshLambertMaterial({ color: '#4f6478', emissive: '#ffb64a', emissiveIntensity: 0 });
  const paper = new THREE.MeshLambertMaterial({ color: '#d8463a', emissive: '#ff6a3a', emissiveIntensity: 0.22 });
  const bulb = new THREE.MeshLambertMaterial({ color: '#ffe2a0', emissive: '#ffc060', emissiveIntensity: 0.25 });
  const grp = (x, z, ry = 0, p = still) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; p.add(g); return g; };
  const cyl = (r0, r1, h, n, mat, x, y, z, p) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, n), mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const wood = (c = '#8a5a3a') => M(S.mix(c, '#b8ab96', 0.2));

  /* 石板廣場：六角形，石板和遊戲的街道同一張 */
  {
    const R = 6.72, sh = new THREE.CylinderGeometry(R, R, 0.05, 6, 1); sh.rotateY(Math.PI / 6);
    const uv = sh.attributes.uv, p = sh.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.5, p.getZ(i) * 0.5);   // 一片石板約 0.5 公尺
    const m = new THREE.Mesh(sh, new THREE.MeshLambertMaterial({ map: tex.paverTex, color: '#f3e6ca' })); m.position.y = 0.012; m.receiveShadow = true; still.add(m);
    // 廣場邊的路緣石：一塊一塊，有高有低，少了兩塊
    const A = R * Math.cos(Math.PI / 6); for (let e = 0; e < 6; e++) { const g = grp(0, 0, e * Math.PI / 3); for (let k = 0; k < 11; k++) { const x = -R / 2 + (k + 0.5) * R / 11; if ((e === 0 && Math.abs(x) < 0.95) || (e * 11 + k) % 19 === 7) continue; const q = box(R / 11 - 0.03, 0.13 + ((k * 7 + e) % 3) * 0.015, 0.2, M(k % 3 ? '#dcc49a' : '#cdb48a'), x, 0.055, A - 0.02, g); q.rotation.y = ((k * 13 + e * 5) % 7 - 3) * 0.008; } }
  }

  /* 街屋：跟遊戲 buildTown 同一套規則（石砌牆腳、牆角石、腰線、22～30 度的筒瓦屋頂）；島會轉著看，所以背面、側面也開窗 */
  const chimneys = [];
  function house(x, z, ry, w, d, floors, o) {
    const g = grp(x, z, ry), FH = 1.55, h = floors * FH + 0.3, wallM = new THREE.MeshLambertMaterial({ map: tex.plasterOld[o.pv], color: o.wall });
    box(w, h, d, wallM, 0, h / 2, 0, g); box(w + 0.08, 0.3, d + 0.08, M('#c9a879'), 0, 0.15, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let q = 0; q * 0.3 + 0.3 < h - 0.1; q++) { const b = q % 2 ? 0.16 : 0.26; box(b, 0.26, b, M('#dcc49a'), sx * (w / 2 - b / 2 + 0.03), 0.45 + q * 0.3, sz * (d / 2 - b / 2 + 0.03), g, false); }
    if (floors === 2) box(w + 0.1, 0.09, d + 0.1, M('#dcc49a'), 0, FH + 0.12, 0, g, false);
    box(w + 0.14, 0.12, d + 0.14, M('#d6bf96'), 0, h - 0.04, 0, g, false);
    tiledRoof(g, w, d, (d / 2 + 0.1) * Math.tan(o.pitch * Math.PI / 180), o.roof, wallM, h);
    if (o.chim != null) { const cx = o.chim * w; box(0.28, 1.0, 0.28, M('#a2553f'), cx, h + 0.7, -d * 0.15, g); box(0.36, 0.08, 0.36, M('#8a4636'), cx, h + 1.2, -d * 0.15, g); g.updateMatrixWorld(true); chimneys.push(g.localToWorld(new THREE.Vector3(cx, h + 1.3, -d * 0.15))); }
    const nk = Math.max(1, Math.floor(w / 1.1)), xs = Array.from({ length: nk }, (_, k) => (nk === 1 ? 0 : -w / 2 + 0.55 + k * ((w - 1.1) / (nk - 1)))), win = { frame: o.frame, glass, shutter: o.shut, flower: o.flower };
    for (let f = 0; f < floors; f++) xs.forEach((wx, k) => {
      if (f === 0 && k === o.door) return doorAt(g, wx, d / 2, 0.5, 0.95, { wood: o.wood, glass, transom: !!o.transom });
      if (f === 0 && o.shop) return windowAt(g, wx, 0.64, d / 2, 0.55, 0.62, { frame: '#6b4a32', glass });
      windowAt(g, wx, 0.71 + f * FH, d / 2, 0.36, 0.48, { ...win, askew: k === 0 && f === floors - 1, flower: f || o.flowerLow ? o.flower : null });
    });
    for (const a of [Math.PI, Math.PI / 2, -Math.PI / 2]) { const s = new THREE.Group(), side = a !== Math.PI, len = side ? d : w, n = Math.max(1, Math.floor(len / 1.5)); s.rotation.y = a; g.add(s); for (let f = 0; f < floors; f++) for (let k = 0; k < n; k++) { if (!f && side && o.blind) continue; windowAt(s, n === 1 ? 0 : -len / 2 + 0.7 + k * ((len - 1.4) / (n - 1)), 0.71 + f * FH, side ? w / 2 : d / 2, 0.36, 0.48, { ...win, flower: null, askew: false }); } }
    if (o.awning) { const aw = new THREE.Group(); aw.position.set(0, 1.5, d / 2 + 0.02); g.add(aw); for (let q = 0; q < 6; q++) { const s = box(w * 0.8 / 6, 0.035, 0.6, M(q % 2 ? '#efe4cf' : o.awning), -w * 0.4 + (q + 0.5) * w * 0.8 / 6, -0.1, 0.27, aw); s.rotation.x = 0.38; } for (const sx of [-1, 1]) { const b = box(0.025, 0.025, 0.56, M('#3a2f28'), sx * w * 0.38, -0.2, 0.25, aw, false); b.rotation.x = -0.18; } }   // 雨棚底下的鐵撐
    if (o.sign) { const sg = new THREE.Group(); sg.position.set(o.sign, 1.58, d / 2); g.add(sg); box(0.04, 0.04, 0.4, M('#2f2a26'), 0, 0, 0.2, sg, false); const bd = box(0.04, 0.26, 0.3, M('#8a5a3a'), 0, -0.17, 0.24, sg, false); bd.rotation.z = 0.1; box(0.05, 0.14, 0.2, M('#e8b04a'), 0, -0.17, 0.24, sg, false).rotation.z = 0.1; }
    return g;
  }
  house(-2.5, -4.42, 0, 2.9, 2.0, 2, { pv: 0, wall: '#f4ead8', roof: '#ee8f68', pitch: 26, chim: 0.24, door: 1, transom: 1, wood: '#4f6f5a', frame: '#f2e8d4', shut: '#8c6a4a', flower: '#ffd24a', flowerLow: 1 });
  house(1.55, -4.5, 0, 2.7, 1.9, 1, { pv: 2, wall: '#f6eedf', roof: '#e5805f', pitch: 28, chim: -0.25, door: 0, shop: 1, wood: '#6b3f28', frame: '#6b4a32', awning: '#4f8a4a' });
  await rest();
  house(-4.62, -0.95, Math.PI / 3, 2.3, 1.8, 1, { pv: 3, wall: '#efe0c4', roof: '#f29a70', pitch: 27, chim: 0.22, door: 0, transom: 1, wood: '#8a5a3a', frame: '#f2e8d4', shut: '#5d8aa8', flower: '#e86a8a', flowerLow: 1, sign: 0.15 });

  /* 燈塔：遊戲裡山頂那一座，搬到島角；塔身一段一段收進去 */
  const LH = grp(4.55, -2.62), lk = 0.74; LH.scale.setScalar(lk);
  box(2.3, 0.5, 2.3, M('#c9a879'), 0, 0.25, 0, LH); for (let i = 0; i < 5; i++) { cyl(0.75 - i * 0.07, 0.82 - i * 0.07, 1.2, 18, M(i % 2 ? '#c0473a' : '#f4ead8'), 0, 1.1 + i * 1.2, 0, LH); cyl(0.79 - i * 0.07, 0.79 - i * 0.07, 0.05, 18, M('#d6bf96'), 0, 1.7 + i * 1.2, 0, LH); }
  cyl(0.92, 0.72, 0.16, 18, M('#3a3330'), 0, 6.5, 0, LH); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; box(0.04, 0.42, 0.04, M('#3a3330'), Math.cos(a) * 0.82, 6.78, Math.sin(a) * 0.82, LH, false); }
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.03, 6, 24), M('#3a3330')); rail.rotation.x = Math.PI / 2; rail.position.y = 6.98; LH.add(rail);
  cyl(0.42, 0.42, 0.74, 10, bulb, 0, 6.92, 0, LH); const cap = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.72, 10), M('#8f3c30')); cap.position.y = 7.64; cap.castShadow = true; LH.add(cap); cyl(0.05, 0.05, 0.3, 6, M('#d9a441'), 0, 8.1, 0, LH);
  { const s = new THREE.Group(); s.rotation.y = -0.9; LH.add(s); doorAt(s, 0, 0.8, 0.5, 1.05, { wood: '#6b3f28', glass }); for (const [a, y, z] of [[0, 3.0, 0.68], [2.2, 4.3, 0.61]]) { const w = new THREE.Group(); w.rotation.y = a; s.add(w); windowAt(w, 0, y, z, 0.28, 0.42, { frame: '#f2e8d4', glass }); } }

  /* 門樓和心燈：遊戲大廳那一座，門朝大家走過來的方向 */
  const L = { W: 0, H: 0, doorX: 0, doorRows: [-3, -2, -1], def: { key: 'lobby' }, lever: null, checks: [], plates: [], ladderPlate: [], pgates: [], ladder: [], boulders: [], planks: [], lifts: [], fires: [], hazards: [], gate: [], panL: [], panR: [], lotus: null, boat: null };
  const doorG = new THREE.Group(); doorG.position.set(3.35, 0, 1.75); doorG.rotation.y = 0.36; doorG.scale.setScalar(0.86); world.add(doorG);
  const P = K.props(doorG, L), D = P.door, lamp = P.lamp; lamp.traverse((o) => { if (o.isLight) o.userData.out = 1; }); for (const o of [...lamp.children]) if (o.userData.out) lamp.remove(o);   // 島上不另外點光源，整片群島才不用重算
  D.g.position.x = 0; D.g.position.z = 0; world.add(lamp);
  { const fixed = new THREE.Group(), moving = new Set([...D.leaves, D.glowIn]), T0 = D.g.matrix.clone(); D.g.updateMatrix(); for (const o of [...D.g.children]) if (!moving.has(o)) fixed.add(o); K.bake(fixed); D.g.add(fixed); void T0;   // 門樓不動的部分、門扇各併成一兩塊
    for (const h of D.leaves) { const ang = h.rotation.y, p = h.position.clone(), f = h.parent; f.remove(h); h.position.set(0, 0, 0); h.rotation.y = 0; h.updateMatrix(); const q = new THREE.Group(); for (const c of [...h.children]) q.add(c); K.bake(q); h.add(q); h.position.copy(p); h.rotation.y = ang; f.add(h); } }
  await rest();

  /* 串燈籠：照遊戲午後那一關，從屋簷拉到屋簷，繩子自然垂下來 */
  const ropeM = M('#4a3a2c'), capM = M('#3a2a1c');
  function lights(a, b, sag) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(4, Math.round(A.distanceTo(B) / 0.52)), at = (u) => A.clone().lerp(B, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * sag, 0)); let p = A;
    for (let k = 1; k <= n; k++) { const q = at(k / n), v = q.clone().sub(p), s = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, v.length(), 4), ropeM); s.position.copy(p).add(q).multiplyScalar(0.5); s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); still.add(s);
      if (k < n) { const ln = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 9), paper); ln.scale.y = 1.25; ln.position.set(q.x, q.y - 0.2, q.z); still.add(ln); box(0.11, 0.03, 0.11, capM, q.x, q.y - 0.04, q.z, still, false); box(0.09, 0.03, 0.09, capM, q.x, q.y - 0.36, q.z, still, false); } p = q; }
  }
  lights([-1.15, 2.95, -3.38], [0.28, 1.88, -3.24], 0.22); lights([-3.7, 2.95, -3.38], [-3.12, 1.88, -1.32], 0.2); lights([2.8, 1.88, -3.24], [3.55, 2.98, 0.75], 0.5);

  /* 街道物件：木桶、木箱、盆栽、花台、長椅、推車輪、路燈，都靠牆或靠邊，不擋路 */
  const barrel = (x, z) => { const g = grp(x, z); cyl(0.17, 0.15, 0.42, 12, M('#8a5a3a'), 0, 0.23, 0, g); for (const y of [0.1, 0.36]) cyl(0.178, 0.172, 0.03, 12, M('#3a3330'), 0, y, 0, g); };
  const pot = (x, z, c) => { const g = grp(x, z); cyl(0.14, 0.1, 0.24, 12, M('#c4643f'), 0, 0.14, 0, g); cyl(0.155, 0.155, 0.04, 12, M('#b45634'), 0, 0.26, 0, g); const b = new THREE.Mesh(leafBlob(0.19, x * 7 + z), M('#5f9a3e')); b.position.y = 0.42; b.castShadow = true; g.add(b); for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.034, 0), M(c)); const a = k * 1.3; f.position.set(Math.cos(a) * 0.15, 0.46 + (k % 2) * 0.08, Math.sin(a) * 0.15); g.add(f); } };
  const lampPost = (x, z, ry) => { const g = grp(x, z, ry); box(0.24, 0.14, 0.24, M('#b29c78'), 0, 0.09, 0, g); box(0.07, 1.95, 0.07, M('#2f2a26'), 0, 1.0, 0, g); box(0.34, 0.05, 0.05, M('#2f2a26'), 0.14, 1.93, 0, g); cyl(0.1, 0.075, 0.22, 6, bulb, 0.27, 1.74, 0, g); const c = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 6), M('#2f2a26')); c.position.set(0.27, 1.9, 0); g.add(c); };
  barrel(-0.72, -3.15); barrel(-0.4, -3.42); pot(-3.62, -3.12, '#ffd24a'); pot(0.28, -3.3, '#ff8fb8'); pot(2.72, -3.3, '#ffffff'); pot(-3.3, 0.18, '#ff8fb8');
  { const g = grp(3.1, -1.5, 0.3); box(0.4, 0.3, 0.34, M('#a87a4a'), 0, 0.17, 0, g); box(0.34, 0.26, 0.3, M('#b8895a'), 0.05, 0.45, -0.01, g).rotation.y = 0.2; box(0.36, 0.28, 0.32, M('#9a6a42'), 0.42, 0.16, 0.06, g).rotation.y = -0.25; for (const y of [0.1, 0.24]) box(0.41, 0.03, 0.35, M('#7a5030'), 0, y, 0, g, false); }
  { const g = grp(-4.25, 2.35, Math.PI / 2 - 0.5); box(1.0, 0.05, 0.3, wood(), 0, 0.27, 0, g); box(1.0, 0.07, 0.04, wood(), 0, 0.46, -0.15, g); box(1.0, 0.07, 0.04, wood(), 0, 0.58, -0.17, g); for (const k of [-0.4, 0.4]) { box(0.06, 0.26, 0.28, M('#3a3330'), k, 0.14, 0, g); box(0.05, 0.36, 0.05, M('#3a3330'), k, 0.46, -0.17, g); } }
  lampPost(-3.35, 3.75, 0); lampPost(5.55, -0.55, Math.PI);
  await rest();

  K.bake(still); world.add(still);
  // 不會動的材質留在併好的網格上，晚上一起調亮
  const smoke = chimneys.map((v, i) => Array.from({ length: 3 }, (_, k) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glowTex, color: '#b9b4ae', transparent: true, opacity: 0, depthWrite: false })); sp.userData = { noMerge: true, v, ph: k / 3 + i * 0.37 }; world.add(sp); return sp; })).flat();
  const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glowTex, color: '#ffe7b0', transparent: true, opacity: 0, depthWrite: false })); beam.scale.setScalar(3.4); beam.position.set(4.55, 6.92 * lk, -2.62); world.add(beam);

  /* 大家：排最前面的舉著心燈走向門口，後面的跟上，最後兩位疊在一起（遊戲的招牌動作） */
  const team = [[0.85, 2.3, 0], [-0.12, 2.5, 1], [-1.08, 2.42, 2], [-2.1, 2.62, 3], [-2.1, 2.62, 4]].map(([x, z, i]) => { const d = makeDoll(PEOPLE[i]); d.userData.noMerge = true; Object.assign(d.userData, { home: { x: x + 0.36, z }, roam: 0.36 }); d.rotation.y = 0.5; world.add(d); const p = { id: i, x, y: 0, w: 0.8, h: 0.8, vy: 0, ground: { kind: 'ground' }, face: 1, dx: 0, lamp: i === 0 }; G.players.push(p); d.userData.ring.visible = i < 4;
    { const u = d.userData; for (const o of [...u.dust, u.sweat, u.line, u.oMouth, ...u.strainEyes]) { o.parent.remove(o); } u.fine = []; d.traverse((o) => { if (o.isMesh && o.geometry.type !== 'LatheGeometry') u.fine.push(o); }); u.far = false; }   // 島上用不到的表情拿掉；很遠的時候只畫身體和頭帶，近了才有手腳、表情
    return { d, p, x, z, i }; });
  team[4].p.ground = { kind: 'player', ref: team[3].p };
  lamp.userData.noMerge = doorG.userData.noMerge = true;
  // 貼圖在遊戲裡給大螢幕看，島上縮小一半就夠，省手機記憶體
  for (const t of new Set([tex.stoneTex, tex.tileTex, ...tex.plasterOld])) { const c = t.image, k = document.createElement('canvas'); k.width = c.width / 2; k.height = c.height / 2; k.getContext('2d').drawImage(c, 0, 0, k.width, k.height); c.width = c.height = 1; t.image = k; t.needsUpdate = true; }
  { const keep = new Set(); world.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.map) keep.add(m.map.source.uuid); }); for (const t of K.textures) if (!keep.has(t.source.uuid) && t.image && t.image.width) t.image.width = t.image.height = 1; }   // 島上沒用到的貼圖馬上放掉

  const CY = 15;   // 一輪 15 秒：走到門口、門打開、歡呼、走回來
  let last = 0;
  return { team, lamp, door: D, tick(t, night, far) {
    for (const q of team) if (q.d.userData.far !== far) { q.d.userData.far = far; for (const o of q.d.userData.fine) o.layers.set(far && o !== q.d.userData.ring && !(o.geometry.type === 'TorusGeometry' && o.geometry.parameters.radius > 0.4) ? 31 : 0); }
    const u = t % CY, go = u < 5 ? u / 5 : u < 10 ? 1 : 1 - (u - 10) / 5, e = go * go * (3 - 2 * go), walk = u < 5 || u >= 10, back = u >= 10, open = u > 4.6 && u < 10.4; last = t;
    for (const q of team) { const dx = e * 0.72, hop = !walk && !(q.i === 3) ? Math.max(0, Math.sin((t * 1.6 + q.i * 0.37) * Math.PI)) * (q.i === 4 ? 0.1 : 0.16) : 0; q.p.dx = walk && q.i < 4 ? (back ? -0.02 : 0.02) : 0; q.p.face = back ? -1 : 1;
      q.d.position.set(q.x + dx, (q.i === 4 ? 0.8 : 0) + hop + 0.04, q.z); q.d.rotation.y = back ? -0.5 : 0.5; q.p.x = q.x + dx; G.phase = open ? 'clear' : 'play'; poseDoll(q.d, q.p, t); }
    lamp.position.set(team[0].d.position.x, team[0].d.position.y + 0.86, team[0].z);
    D.leaf.visible = !open; D.glowIn.visible = open; for (const l of D.leaves) { const a = l.userData, g = a.shut ? 0 : 1.5; a.ang += (g - a.ang) * 0.1; l.rotation.y = a.sx < 0 ? -a.ang : a.ang; }
    for (const s of smoke) { const v = s.userData.v, f = (t * 0.1 + s.userData.ph) % 1; s.position.set(v.x + f * 0.8 + Math.sin(t + s.userData.ph * 6) * 0.05, v.y + f * 1.7, v.z); s.scale.setScalar(0.4 + f * 1.3); s.material.opacity = 0.42 * Math.min(1, f * 6) * (1 - f) * (1 - night * 0.6); }
    glass.emissiveIntensity = night * 0.95; paper.emissiveIntensity = 0.22 + night * 0.75; bulb.emissiveIntensity = 0.25 + night * 0.9; beam.material.opacity = night * (0.5 + 0.12 * Math.sin(t * 1.4));
  } };
}
