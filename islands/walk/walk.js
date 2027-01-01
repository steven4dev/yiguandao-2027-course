/* 沉浸式參觀（打樣）：從渡口島搭竹筏出發，上岸用自己的小人偶走路，走到機關前進遊戲，玩完回到原來站的地方。
   只在 walk/index.html（由 build.mjs 從正式版產生）裡執行；正式的俯瞰版完全沒有載入這個檔案。
   座標：島的 group 只有平移、沒有旋轉，所以這裡一律用世界座標；島面 y=0、海面 y=-3.4。 */
import { landingMats, DECK_HW, DECK_TOP, STAIR_LEN, FLOAT_TOP, FLOAT_HW, RAFT_HALF } from '../landing.js?v=4';   // 棧橋、階梯、浮台：跟群島正式頁同一份
import { MENU, NAMES as ALL_NAMES, inland, makeBridges, RAIL, makeCloud, CLOUD_TOP, ACTS, layout, THUMBS } from './isles.js?v=v270101.5';

export const VER = 'v270101.5';

const SEA_Y = -3.4, PLAYER_S = 1.4, PLAYER_R = 0.47, PLAYER_H = 1.35;
const RAFT_TOP = 0.21;                                      // 筏面高
const WALK_V = 2.3, RUN_V = 4.2, SAIL_V = 7;
const NAMES = { ...ALL_NAMES, dock: '渡口島', gate: '迎賓島', fuchen: '拂塵淨心島' };

export function createWalk(K) {
  const { THREE, scene, camera, renderer, controls, mesh, lam, canvasTex, figure, legGeo, raft, hexEdge, islands } = K;
  const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, COS30 = Math.cos(Math.PI / 6);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  let seed = 20261229; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);   // 固定種子：每次打開都長一樣

  /* ================= 三座島的上岸點 ================= */
  const ST = {};
  for (const isl of [K.dockIsl, K.gateIsl, K.fcIsl]) {   // 棧橋正式頁都蓋好了，這裡直接用
    const s = isl.landing; s.name = NAMES[s.key]; ST[s.key] = s; }
  // 每座島都開放：其他有棧橋的島用竹筏上岸，有木橋的從橋上走過去，兩種都沒有的搭筋斗雲
  const ALL = !!K.allIsles, HOME = Object.keys(ST), BR = ALL ? makeBridges(K, K.roads) : [];
  if (ALL) for (const isl of Object.values(islands)) if (!ST[isl.key] && !HOME.includes(isl.landing?.key)) { const s = isl.landing || inland(THREE, isl); s.name = NAMES[isl.key] = NAMES[isl.key] || isl.key; ST[isl.key] = s; }
  for (const s of Object.values(ST)) s.brs = BR.filter((b) => b.a === s.key || b.b === s.key);

  const M = { ...landingMats(lam), stone: [lam('#a8a294', { flatShading: true }), lam('#968f82', { flatShading: true }), lam('#b9b3a5', { flatShading: true })] };
  const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // 走得到的地面高度（棧橋、階梯、浮台）；不在上面回傳 null
  function pierY(s, u) {
    if (u < s.u1) return DECK_TOP;
    if (u < s.u2) return Math.max(FLOAT_TOP, Math.min(DECK_TOP, DECK_TOP - ((u - s.u1) / STAIR_LEN) * (DECK_TOP - FLOAT_TOP) - 0.02));
    return FLOAT_TOP;
  }

  /* ================= 近看才需要的細節：島岸的石頭、草叢、小花、路標、施工木柵 ================= */
  const grassM = [lam('#7fae4c', { side: THREE.DoubleSide }), lam('#93bd57', { side: THREE.DoubleSide }), lam('#6b9a45', { side: THREE.DoubleSide })];
  const tuftG = (() => { const gs = []; for (let k = 0; k < 5; k++) { const t = new THREE.ConeGeometry(0.035, 0.26 + (k % 3) * 0.08, 3); t.translate(0, 0.13 + (k % 3) * 0.04, 0); t.rotateX(((k % 2) - 0.5) * 0.5); t.rotateZ((k - 2) * 0.22); t.translate((k - 2) * 0.045, 0, ((k * 7) % 3 - 1) * 0.04); gs.push(t); } return K.mergeGeometries(gs, false); })();
  const inst = [];   // 草叢用 InstancedMesh：每座島每種顏色只畫一次
  function dress(s, blocked) {
    const { isl } = s, tufts = [[], [], []];
    const N = Math.round(isl.R * isl.R * 1.5);
    for (let i = 0; i < N; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (hexEdge(isl.R, a) - 0.25), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (blocked(isl.x + x, isl.z + z, 0.22)) continue;
      const [u, v] = s.uv(isl.x + x, isl.z + z); if (u > s.d0 - 1.0 && Math.abs(v) < DECK_HW + 0.15) continue;
      tufts[(rnd() * 3) | 0].push([x, z, 0.7 + rnd() * 0.7, rnd() * 6.28]);
    }
    const o = new THREE.Object3D();
    tufts.forEach((list, k) => { if (!list.length) return; const im = new THREE.InstancedMesh(tuftG, grassM[k], list.length);
      list.forEach(([x, z, sc, ry], i) => { o.position.set(x, 0, z); o.scale.setScalar(sc); o.rotation.set(0, ry, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.userData.noMerge = true; im.receiveShadow = true; im.computeBoundingSphere(); isl.group.add(im); inst.push(im); });
    // 水線附近一圈亂石：島的土牆插進海裡的地方不再是一刀切；棧橋那一段讓開
    const RB = isl.R * 0.86;
    for (let k = 0; k < Math.round(isl.R * 4.2); k++) {
      const a = (k / Math.round(isl.R * 4.2)) * Math.PI * 2 + (rnd() - 0.5) * 0.12, r = 0.35 + rnd() * 0.55, d = hexEdge(RB, a) + 0.25 + rnd() * 0.35;
      const x = isl.x + Math.sin(a) * d, z = isl.z + Math.cos(a) * d, [u, v] = s.uv(x, z); if (u > 0 && Math.abs(v) < 1.9 + r) continue;
      const m = mesh(new THREE.DodecahedronGeometry(r, 0), M.stone[(rnd() * 3) | 0], x - isl.x, SEA_Y + 0.02 + rnd() * 0.12, z - isl.z, isl.group); m.scale.set(1.15, 0.7 + rnd() * 0.3, 1); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      if (rnd() < 0.3) { const ms = mesh(new THREE.SphereGeometry(r * 0.6, 7, 4), M.moss, x - isl.x, SEA_Y + r * 0.62, z - isl.z, isl.group, false); ms.scale.y = 0.35; }
    }
  }
  // 路標：箭頭板插在木柱頂端，兩面都有字，剛上岸和要離開的人都看得懂
  function signpost(x, z, ry, text, parent) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
    g.userData.sign = text; mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.98, 7), M.post, 0, 0.49, 0.03, g); mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.12, 7), M.post, 0, 1.45, 0.03, g);
    const w = 1.5, h = 0.46, sh = new THREE.Shape(); sh.moveTo(-w / 2, -h / 2); sh.lineTo(w / 2 - 0.2, -h / 2); sh.lineTo(w / 2 + 0.06, 0); sh.lineTo(w / 2 - 0.2, h / 2); sh.lineTo(-w / 2, h / 2); sh.closePath();
    mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), M.wood[2], 0, 1.18, 0, g);
    const face = (cx) => new THREE.MeshLambertMaterial({ map: canvasTex(384, 118, (c) => { c.clearRect(0, 0, 384, 118); c.fillStyle = '#4a2f1d'; c.font = 'bold 62px "LXGW WenKai TC", "Noto Sans TC", "PingFang TC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cx, 62, 330); }), transparent: true });
    mesh(new THREE.PlaneGeometry(w, h), face(178), 0, 1.18, 0.068, g, false); mesh(new THREE.PlaneGeometry(w, h), face(206), 0, 1.18, -0.008, g, false).rotation.y = Math.PI;
    return g;
  }
  // 木柵：迎賓島兩頭的木橋打樣還沒開放，用看得到的東西擋住，不用隱形牆
  function barricade(x, z, ry, parent) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
    for (const sx of [-0.85, 0.85]) for (const k of [-1, 1]) { const l = mesh(boxG(0.09, 1.0, 0.09), M.post, sx, 0.46, k * 0.2, g); l.rotation.x = -k * 0.38; }
    const b1 = mesh(boxG(2.1, 0.16, 0.07), M.wood[0], 0, 0.86, 0.06, g); b1.rotation.z = 0.02; const b2 = mesh(boxG(2.0, 0.14, 0.07), M.wood[3], 0.02, 0.5, 0.17, g); b2.rotation.z = -0.03;
    const tex = canvasTex(384, 128, (c) => { c.fillStyle = '#f3dfb4'; c.fillRect(0, 0, 384, 128); c.fillStyle = '#7a3a2c'; c.font = 'bold 56px "LXGW WenKai TC", "Noto Sans TC", "PingFang TC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('前面整理中', 192, 68, 350); });
    const brd = mesh(boxG(1.2, 0.4, 0.04), [M.wood[2], M.wood[2], M.wood[2], M.wood[2], new THREE.MeshLambertMaterial({ map: tex }), M.wood[2]], 0, 0.84, 0.13, g); brd.rotation.z = -0.02;
    return g;
  }
  {
    const G = ST.gate, D = ST.dock, F = ST.fuchen, e = hexEdge(G.isl.R, 0) - 0.55;
    if (!ALL) { barricade(0, -e, 0, G.isl.group); barricade(0, e, Math.PI, G.isl.group); }
    // 牌面朝著走過來的人，箭頭指向走道
    const sp = (s, u, v, text, ry) => { const p = s.at(u, v), x = p.x - s.isl.x, z = p.z - s.isl.z; signpost(x, z, ry, text, s.isl.group); K.addObst(s.isl.group, { x, z, r: 0.7 }); };
    sp(D, D.d0 - 2.3, 1.8, '搭竹筏', D.ang + Math.PI); sp(G, G.d0 - 2.3, 1.7, '搭竹筏', G.ang + Math.PI);   // 離島角的火把遠一點，不疊在一起
    sp(F, F.d0 - 0.2, -1.95, '石中拂塵', F.ang);
  }

  /* 人走得上去之後，兩座島的入口太窄：靈數島的數字方塊排得太開，把右邊的橋口圍住了，整圈往中間收一點；
     荒誕派對島的棧橋口擺滿小石頭，收掉中間那幾顆（只在走路頁，俯瞰頁不變） */
  if (ALL) {
    // 走走島的熱氣球飄得很低，籃子會擦到人偶的頭：整顆往上掛一點
    if (islands.c8) islands.c8.group.traverse((o) => { if (o.isGroup && o.children.some((c) => c.isMesh && c.geometry.type === 'BoxGeometry' && c.geometry.parameters.width === 0.6 && Math.abs(c.position.y + 2.7) < 0.01)) for (const c of o.children) { c.position.y += 0.35; c.updateMatrix(); } });
    if (islands.p4) islands.p4.mark.traverse((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.width === 0.6) { o.position.x *= 0.8; o.position.z *= 0.8; } });
    let tries = 0; const party = () => { const i = islands.omg, s = ST.omg; if (!i || !s || s.inland) return; if (!i.W) { if (++tries < 200) setTimeout(party, 300); return; }
      const c = new V3(), q = new V3(); i.group.updateMatrixWorld(true); i.world.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.geometry.type !== 'IcosahedronGeometry') return; o.getWorldPosition(c); const [u, v] = s.uv(c.x, c.z); if (o.getWorldScale(q).x < 0.5 && ((u > s.d0 - 3.4 && Math.abs(v) < 1) || (u > s.d0 - 4.8 && v > -1.75 && v < -0.45))) o.visible = false; }); if (s.col) { s.col = null; prep('omg'); } }; party();
  }

  /* ================= 不能穿過的東西：把島上每個模型的三角形量進一張立體格子 =================
     walk：擋路的（腳踝以上、頭頂以下）；cam：鏡頭不能鑽進去的。人偶（幹部、訪客）另外每一幀看他們站在哪裡。 */
  const CS = 0.2, CY = 0.25, Y0 = -3.75, NY = 54;
  function* voxelSteps(s) {
    const isl = s.isl, half = s.inland ? isl.R + 1 : Math.max(isl.R + 1, s.u3 + 1), n = Math.ceil((half * 2) / CS), ox = isl.x - half, oz = isl.z - half;
    const vox = new Uint8Array(n * n * NY), low = new Float32Array(n * n), step = new Float32Array(n * n), top0 = new Float32Array(n * n), LOWS = HOME.includes(s.key);   // step：一階高的平台（瑜伽島的講台），踏得上去
    const K0 = Math.floor((0.36 - Y0) / CY), a = new V3(), b = new V3(), c = new V3(), p = new V3(), ab = new V3(), ac = new V3(), cr = new V3();
    const put = (q, bit) => { const i = ((q.x - ox) / CS) | 0, j = ((q.z - oz) / CS) | 0; if (i < 0 || j < 0 || i >= n || j >= n) return; if ((bit & 1) && q.y < 0.33) { if (q.y > low[j * n + i]) low[j * n + i] = q.y; if (q.y < 0.3) bit &= 2; } const k = Math.floor((q.y - Y0) / CY); if ((bit & 1) && k === K0 && q.y > top0[j * n + i]) top0[j * n + i] = q.y; if (k >= 0 && k < NY && bit) vox[(j * n + i) * NY + k] |= bit; };
    const doMesh = function* (o, bit, mw) {
      const mt = o.material; if (!Array.isArray(mt) && mt.transparent && (mt.opacity < 0.6 || (ALL && !mt.depthWrite))) return;
      const pos = o.geometry.attributes.position, idx = o.geometry.index, cnt = idx ? idx.count : pos.count;
      for (let t = 0; t < cnt; t += 3) {
        const g = (v, k) => v.fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(mw);
        if (t % 600 === 0) yield;
        g(a, 0); g(b, 1); g(c, 2); ab.subVectors(b, a); ac.subVectors(c, a);
        const m = Math.ceil(Math.max(ab.length(), ac.length(), b.distanceTo(c)) / 0.14) || 1, flat = !LOWS && bit & 1 && a.y > 0.3 && a.y < 0.47 && m > 9 && Math.abs(ab.y) + Math.abs(ac.y) < 0.02 && ab.z * ac.x - ab.x * ac.z > 0;   // 只算朝上的面：長椅椅面的底不是台階
        for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { put(p.copy(a).addScaledVector(ab, i / m).addScaledVector(ac, j / m), bit); if (flat) { const q = (((p.z - oz) / CS) | 0) * n + (((p.x - ox) / CS) | 0); if (q >= 0 && q < n * n && p.y > step[q]) step[q] = p.y; } }
      }
    };
    const list = [], walk = (o, bit) => { if ((o.visible === false && !(o.userData.hold && (o.userData.keep || isl.ready === false))) || (o !== isl.group && o.userData.arms) || (o.isInstancedMesh && HOME.includes(s.key)) || o === isl.flowers) return; if (o.isMesh) list.push([o, bit]); for (const ch of o.children) walk(ch, bit); };
    isl.group.updateMatrixWorld(true); if (s.group) s.group.updateMatrixWorld(true);
    walk(isl.group, 3); if (s.group) walk(s.group, 2);
    const foe = (o) => { if (!isl.foes) return false; for (let y = o; y && y !== isl.group; y = y.parent) if (isl.foes.some((e) => e.g === y)) return true; return false; }, one = new V3(), im4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), UPY = new V3(0, 1, 0);
    for (const [o, bit] of list) {
      if (!o.isInstancedMesh) {
        yield* doMesh(o, bit, o.matrixWorld);
        if (foe(o)) for (let k = 0; k < 12; k++) { const r = k < 4 ? 0.16 : 0.3, q = Math.sin(k * Math.PI / (k < 4 ? 2 : 4)) * r, w = Math.cos(k * Math.PI / (k < 4 ? 2 : 4)) * r; im4.makeTranslation(q, 0, w).multiply(o.matrixWorld); yield* doMesh(o, bit, im4); }   // 玄關錄島的心魔一縮一放、手上的東西會晃：四周多留一點
        // 會原地轉的東西：轉得到的地方都算（氣球島的氣球狗左右轉 0.4，好玩島旋轉木馬的座位繞一整圈）
        if (s.key === 'c9' && o.position.x === 1.6 && Math.abs(o.position.y - 0.7) < 0.01) for (const q of [0.95, 1.08, 1.2, 1.32, 1.45]) { im4.makeTranslation(1.6, 0.7, q).premultiply(o.parent.matrixWorld); yield* doMesh(o, bit, im4); }   // 歡樂島的鞦韆前後盪
        const yaw = s.key === 'p2' && o.geometry.type === 'CapsuleGeometry' ? [-0.42, -0.21, 0, 0.21, 0.42] : s.key === 'c1' && Math.hypot(o.position.x, o.position.z) > 1.5 && o.parent.children.some((c) => c.userData.bob != null) ? Array.from({ length: 48 }, (_, q) => q * Math.PI / 24) : null;
        if (s.key === 'p2' && o.parent.position.x === -1.4 && o.parent.position.z === 1.1) for (const q of [-0.13, -0.065, 0, 0.065, 0.13]) { const g = o.parent; im4.compose(g.position, qt.setFromAxisAngle(one.set(0, 0, 1), q), g.scale).premultiply(g.parent.matrixWorld).multiply(o.matrix); yield* doMesh(o, bit, im4); }   // 氣球島的氣球花左右搖
        if (yaw) for (const q of yaw) { const g = o.parent; im4.compose(g.position, qt.setFromAxisAngle(UPY, q), g.scale).premultiply(g.parent.matrixWorld).multiply(o.matrix); yield* doMesh(o, bit, im4); }
        continue;
      }
      if (o.count > 400 || o.userData.at || o.userData.site || o.userData.full || o.userData.at) continue;   // 草、葉子不擋路；石燈、欄杆柱這類重複的零件會擋
      for (let q = 0; q < o.count; q++) { o.getMatrixAt(q, im4); im4.premultiply(o.matrixWorld); if (one.setFromMatrixScale(im4).length() > 1e-3) yield* doMesh(o, bit, im4); }
    }
    // 每一格「站在這裡會不會碰到」先算好：身體半徑內有擋路的東西就不行
    const col = new Uint8Array(n * n), k0 = Math.floor((0.36 - Y0) / CY), k1 = Math.floor((PLAYER_H - Y0) / CY);
    for (let q = 0; q < n * n; q++) for (let k = k0; k <= k1; k++) if (vox[q * NY + k] & 1) { if (k === k0 && !LOWS) { const h = Math.max(step[q], step[q - 1] || 0, step[q + 1] || 0, step[q - n] || 0, step[q + n] || 0); if (h && top0[q] < h + 0.03) continue; } col[q] = 1; break; }
    for (let q = 0; q < n * n; q++) if (step[q] && !col[q]) low[q] = Math.max(low[q], step[q]);
    Object.assign(s, { vox, low, col, n, ox, oz }); if (ALL) s.spawn = landSpot(s);
  }
  const voxelize = (s) => { for (const _ of voxelSteps(s)); };
  // 其他島等快到了才量，一格一格分開做，畫面才不會頓；真的來不及就當場量完
  const jobs = new Map(), prep = (key) => { const s = ST[key]; if (s && !s.col && !jobs.has(key)) jobs.set(key, voxelSteps(s)); };
  const need = (key) => { const s = ST[key]; if (s.col) return s; const j = jobs.get(key) || voxelSteps(s); while (!j.next().done); jobs.delete(key); return s; };
  // 同心島、禮節島的房子晚一點才從遊戲那邊載進來：先用佔位的方塊量，房子到了再重量一次
  for (const s of Object.values(ST)) if (s.isl.ready === false) { const w = () => { if (!s.isl.ready) return setTimeout(w, 400); const had = s.col || jobs.has(s.key); jobs.delete(s.key); s.fkL = null; if (had) { s.col = null; prep(s.key); } }; w(); }
  function chores(ms) { const j = jobs.entries().next().value; if (!j) return; const t0 = performance.now(); while (performance.now() - t0 < ms) if (j[1].next().done) { jobs.delete(j[0]); return; } }
  // 從哪裡踏上這座島：橋口或棧橋口往裡一點，頭上沒有屋簷、旁邊也空曠的地方；兩種都沒有的島挑正前方
  const FRONT = { newisle: [2.4, 11.6, 2, 1.5] };   // 忠恕島四周是施工圍籬：降落在道院大門前面，臉朝大門（島上的座標：站的 x、z，看的 x、z）
  function landSpot(s) {
    const { isl } = s, inn = isl.R * COS30 - 2.2, L = [], b = s.brs[0]; let want;
    if (!s.inland) want = s.at(s.d0 - 1.6); else if (b) { const q = b.a === s.key ? b.at(0) : b.at(b.len), k = inn / Math.hypot(q.x - isl.x, q.z - isl.z); want = { x: isl.x + (q.x - isl.x) * k, z: isl.z + (q.z - isl.z) * k }; } else if (FRONT[s.key] && isl.mark) { const [x, z, fx, fz] = FRONT[s.key], q = isl.mark.localToWorld(new V3(x, 0, z)), f = isl.mark.localToWorld(new V3(fx, 0, fz)); want = { x: q.x, z: q.z, face: f }; } else want = { x: isl.x, z: isl.z + inn };
    const sky = (x, z) => { const { n, ox, oz, vox } = s; for (const [dx, dz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) { const i = ((x + dx - ox) / CS) | 0, j = ((z + dz - oz) / CS) | 0; for (let k = Math.floor((1.6 - Y0) / CY); k < NY; k++) if (vox[(j * n + i) * NY + k]) return false; } return true; };
    // 從島的每個角落看能走到多大一片：只落在最大的那一片（圍牆裡、屋頂下的小空格不算）
    const G = 0.2, M = Math.ceil(isl.R / G), W = M * 2 + 1, reg = new Int16Array(W * W), area = [0], X = (i) => isl.x + (i - M) * G, Z = (j) => isl.z + (j - M) * G, free = (x, z) => { const q = zone(s, x, z); return (q === 'isle' || q === 'bridge' || (q && s.uv(x, z)[0] < s.d0 + 0.3)) && !colHit(s, x, z, PLAYER_R); };
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { if (reg[j * W + i] || !free(X(i), Z(j))) continue; const id = area.length, st = [[i, j]]; area.push(0); reg[j * W + i] = id; while (st.length) { const [x, z] = st.pop(); area[id]++; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = x + dx, q = z + dz; if (p < 0 || q < 0 || p >= W || q >= W || reg[q * W + p] || !free(X(p), Z(q))) continue; reg[q * W + p] = id; st.push([p, q]); } } }
    // 從橋口、棧橋口走得到的那一片優先（中一島的大樓把島隔成前後兩半）
    s.reg = { reg, area, G, M, W }; let top = Math.max(...area); const door = (() => { for (let r = 0; r < 8; r++) for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) { const i = Math.round((want.x - isl.x) / G) + M + a, j = Math.round((want.z - isl.z) / G) + M + c, id = reg[j * W + i]; if (id && area[id] > top * 0.25) return id; } return 0; })(); if (door) top = area[door];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const id = reg[j * W + i]; if (!id || (door ? id !== door : area[id] < top * 0.5) || (i + j) % 2) continue; const x = X(i), z = Z(j), d = Math.hypot(x - want.x, z - want.z); if (zone(s, x, z) === 'isle' && inHex(isl, x, z, 1) && d < 1.2 + isl.R) L.push([d, x, z]); }
    L.sort((p, q) => p[0] - q[0]); const f = L.find(([, x, z]) => sky(x, z) && !colHit(s, x, z, PLAYER_R + 0.35) && !folkHit(s, x, z, PLAYER_R + 0.3)) || L.find(([, x, z]) => !folkHit(s, x, z, PLAYER_R)) || [0, want.x, want.z];
    const see = want.face || isl; return { x: f[1], z: f[2], yaw: Math.atan2(see.x - f[1], see.z - f[2]) };
  }
  const colHit = (s, x, z, r) => { const { n, ox, oz, col } = s; for (let i = Math.floor((x - r - ox) / CS); i <= Math.floor((x + r - ox) / CS); i++) for (let j = Math.floor((z - r - oz) / CS); j <= Math.floor((z + r - oz) / CS); j++) { if (i < 0 || j < 0 || i >= n || j >= n || !col[j * n + i]) continue; const cx = clamp(x, ox + i * CS, ox + (i + 1) * CS), cz = clamp(z, oz + j * CS, oz + (j + 1) * CS); if (Math.hypot(cx - x, cz - z) < r) return true; } return false; };
  // 島上的人偶：幹部、訪客；走來走去的那一小段路整段算佔用，玩家站定後他們也不會走進來
  const folk = (s) => s.isl.group.children.filter((o) => o.userData.arms && o !== me);
  const fa = new V3(), fb = new V3(), fbx = new THREE.Box3();
  // 人偶的腰圍：每一種人偶大小不同，照實際的外形量一次
  function girth(f) { const u = f.userData; if (u.wkR) return u.wkR; const q = f.rotation.y; f.rotation.y = 0; f.updateMatrixWorld(true); fbx.makeEmpty(); f.traverse((o) => { if (!o.isMesh || !o.visible || (o.material.transparent && !o.material.depthWrite)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); fbx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); }); f.rotation.y = q; f.updateMatrixWorld(true); const w = Math.min(fbx.max.x - fbx.min.x, fbx.max.z - fbx.min.z) / 2, k = f.getWorldScale(fb).x; u.wkR = clamp(w * 0.96, 0.3 * k, 0.75 * k); return u.wkR; }
  function folkHit(s, x, z, r) {
    if (ALL && !HOME.includes(s.key)) {   // 其他島的人偶有的掛在講台、地標底下，還有整圈慢跑的：每一格重新看他們在哪裡
      if (!s.fk || s.fkT !== clockT) { s.fkT = clockT; if (!s.fkL || !(s.fkN = ((s.fkN || 0) + 1) % 120)) { s.fkL = []; s.isl.group.traverse((o) => { if (o.userData.arms && o !== me) s.fkL.push(o); }); }
        s.fk = s.fkL.map((f) => { const h = f.userData.home, w = f.userData.roam || 0, c = h && w ? h : f.position; f.parent.localToWorld(fa.set(c.x - w, 0, c.z)); f.parent.localToWorld(fb.set(c.x + w, 0, c.z)); let vis = true; for (let o = f; o && o !== s.isl.group; o = o.parent) if (!o.visible) vis = false; if (!vis || f.getWorldPosition(fbx.min).y > 1.4) return null; const ax = fa.x, az = fa.z;   // 樓上、天上的不擋路
          return [ax, az, fb.x, fb.z, girth(f)]; }).filter(Boolean);
        for (const e of s.isl.foes || []) { e.body.getWorldPosition(fa); s.fk.push([fa.x, fa.z, fa.x, fa.z, e.body.getWorldScale(fb).x * 1.06]); } }   // 玄關錄島的三隻心魔會前後撲
      for (const [ax, az, bx, bz, R] of s.fk) if (x > Math.min(ax, bx) - 4 && x < Math.max(ax, bx) + 4 && segD(x, z, ax, az, bx, bz) < R + r) return true; return false;
    }
    for (const f of folk(s)) { const u = f.userData, h = u.home, roam = u.roam || 0, R = 0.34 * (u.grow || 1.2) + r; const hx = s.isl.x + (h ? h.x : f.position.x), hz = s.isl.z + (h ? h.z : f.position.z); const dx = x - clamp(x, hx - roam, hx + roam), dz = z - hz; if (dx * dx + dz * dz < R * R) return true; }
    return false;
  }
  const inHex = (isl, x, z, pad) => { const dx = x - isl.x, dz = z - isl.z; return Math.hypot(dx, dz) < hexEdge(isl.R, Math.atan2(dx, dz)) - pad; };
  function zone(s, x, z) {   // 'pier'｜'isle'｜''：站在棧橋、島上、或走不到的地方
    const [u, v] = s.uv(x, z);
    if (u >= s.d0 - 0.75 && u <= s.u3 - 0.25) { const hw = u < s.u2 + 1.15 ? DECK_HW - 0.07 : FLOAT_HW - 0.21; if (Math.abs(v) <= hw - PLAYER_R - 0.06) return 'pier'; }
    if (ALL) for (const b of s.brs) { const [bu, bv] = b.uv(x, z); if (bu < -PLAYER_R - 0.06 || bu > b.len + PLAYER_R + 0.06 || Math.abs(bv) > RAIL + PLAYER_R + 0.07) continue; const on = bu > -0.35 && bu < b.len + 0.35; if (Math.abs(bv) <= RAIL - PLAYER_R - 0.06) { if (on) return 'bridge'; } else return ''; }   // 欄杆兩側都擋住，只能從橋頭正面走進去
    if (inHex(s.isl, x, z, 0.3)) { if (u > s.d0 - 0.75 - 0.2 && Math.abs(v) < DECK_HW + PLAYER_R + 0.02 && u > s.d0 - 0.1) return ''; return 'isle'; }   // 欄杆外側、棧橋邊的草地：不能從側面鑽進棧橋
    return '';
  }
  function canStand(s, x, z) { const k = zone(s, x, z); if (!k) return false; if (k === 'bridge') return !(inHex(s.isl, x, z, -0.6) && (colHit(s, x, z, PLAYER_R) || folkHit(s, x, z, PLAYER_R))); return !((k === 'isle' || s.uv(x, z)[0] < s.d0 + 0.45) && colHit(s, x, z, PLAYER_R)) && !folkHit(s, x, z, PLAYER_R); }
  function groundY(s, x, z) {
    const [u, v] = s.uv(x, z);
    if (u >= s.d0 - 0.75 && Math.abs(v) < DECK_HW) return pierY(s, u);
    if (u >= s.u2) return FLOAT_TOP;
    if (ALL) for (const b of s.brs) { const [bu, bv] = b.uv(x, z); if (bu > 0 && bu < b.len && Math.abs(bv) < RAIL) return b.deck(bu); }
    let h = 0; const { n, ox, oz, low } = s, r = 0.24;
    for (let i = Math.floor((x - r - ox) / CS); i <= Math.floor((x + r - ox) / CS); i++) for (let j = Math.floor((z - r - oz) / CS); j <= Math.floor((z + r - oz) / CS); j++) if (i >= 0 && j >= 0 && i < n && j < n) h = Math.max(h, low[j * n + i]);
    return h;
  }
  const camHit = (s, x, y, z) => { if (voxHit(s, x, y, z)) return true; if (!ALL) return false;
    if (P.br) { const o = ST[P.br.a === s.key ? P.br.b : P.br.a]; if (o.col && voxHit(o, x, y, z)) return true; }
    for (const b of s.brs) { const [bu, bv] = b.uv(x, z); if (bu > 0 && bu < b.len && Math.abs(bv) < RAIL + 0.3 && y < b.deck(bu) + 0.75 && y > b.deck(bu) - 0.6) return true; }   // 橋面和欄杆
    if (y > K.DECK_Y - 1.4 && y < K.DECK_Y + 1.6) { const q = (x - K.VNORMAL.x * 22) * K.VNORMAL.x + (z - K.VNORMAL.z * 22) * K.VNORMAL.z; if (Math.abs(q) < 2) return true; }   // 高鐵橋
    return y < K.DECK_Y && piers.some(([a, b]) => Math.abs(a - x) < 1.3 && Math.abs(b - z) < 1.3); };
  const voxHit = (s, x, y, z) => { const { n, ox, oz, vox } = s, i = ((x - ox) / CS) | 0, j = ((z - oz) / CS) | 0, k = Math.floor((y - Y0) / CY); if (i < 0 || j < 0 || i >= n || j >= n || k < 0 || k >= NY) return false; return vox[(j * n + i) * NY + k] !== 0; };

  /* ================= 我的小人偶 ================= */
  const SAVE = 'islands-walk'; let saved = null; try { saved = JSON.parse(sessionStorage.getItem(SAVE) || 'null'); } catch (e) {}
  let me = null, look = { kun: false, scarf: '#e0a632' }; try { look = { ...look, ...JSON.parse(localStorage.getItem('islands-walk-look') || '{}') }; } catch (e) {}
  const P = { st: 'dock', x: 0, z: 0, y: 0, yaw: 0, v: 0, phase: 0, on: 'isle', wave: 0, auto: null, land: 0, br: null };
  function dressMe() {
    const old = me; me = figure(look.kun ? K.kunMat : K.qianMat, '', look.kun, { pack: '#c98a4b', scarf: look.scarf });
    me.userData.noMerge = true; me.scale.setScalar(PLAYER_S);
    me.userData.legs = me.children[0].children.filter((o) => o.geometry === legGeo);
    if (old) { old.parent.add(me); me.position.copy(old.position); me.rotation.copy(old.rotation); old.parent.remove(old); } else scene.add(me);
  }
  dressMe();
  for (const s of HOME.map((k) => ST[k])) { voxelize(s); dress(s, (x, z, r) => colHit(s, x, z, r) || groundY(s, x, z) > 0.03); }

  // 島的側面近看是一片平的咖啡色：依高度和位置加上一層層的土、碎石和不整齊的草邊（只改顏色，不加模型）
  const NOISE = 'float wkH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat wkN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wkH(i), wkH(i + vec2(1.0, 0.0)), f.x), mix(wkH(i + vec2(0.0, 1.0)), wkH(i + vec2(1.0, 1.0)), f.x), f.y); }\n';
  const earthy = (m, body) => { m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wkP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwkP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wkP;\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n{ float h = wkP.y; vec2 q = vec2(wkP.x * 0.8 + wkP.z * 0.6, wkP.z * 0.8 - wkP.x * 0.6);\n' + body + '\n}'); }; m.customProgramCacheKey = () => body; m.needsUpdate = true; };
  const soilBody = `float a = q.x + q.y; float w = wkN(vec2(a * 0.55, h * 0.8)) * 0.7; float band = wkN(vec2(a * 0.12 + 3.0, (h + w) * 2.6)); diffuseColor.rgb *= 0.8 + 0.42 * band;
    vec2 c = vec2(a * 1.5, h * 2.1), ci = floor(c); vec2 cf = fract(c) - vec2(0.3 + 0.4 * wkH(ci), 0.3 + 0.4 * wkH(ci + 9.0)); float st = step(0.74, wkH(ci + 4.0)) * smoothstep(0.3, 0.22, length(cf * vec2(1.0, 1.35))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.36, 0.28) * (0.8 + 0.5 * wkH(ci + 2.0)), st * 0.85);
    float wet = smoothstep(-2.75 + 0.25 * wkN(vec2(a * 1.3, 1.0)), -3.2, h); diffuseColor.rgb *= 1.0 - 0.45 * wet;`;
  earthy(K.soilMat, soilBody); earthy(K.soilDarkMat, soilBody);
  earthy(K.grassSideMat, `float a = q.x + q.y; float e = -0.5 + 0.3 * wkN(vec2(a * 2.6, 0.0)) - 0.16 * wkN(vec2(a * 9.0, 4.0)); float k = smoothstep(e + 0.03, e - 0.03, h); diffuseColor.rgb *= 0.9 + 0.2 * wkN(vec2(a * 14.0, h * 1.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${K.soilMat.color.toArray().map((v) => v.toFixed(3)).join(',')}) * 0.78, k);`);

  /* ================= 天空、海 ================= */
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(340, 24, 14), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 d; void main(){ float h = clamp(normalize(d).y, 0.0, 1.0); vec3 c = mix(low, mid, smoothstep(0.0, 0.16, h)); c = mix(c, top, smoothstep(0.12, 0.75, h)); gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}' }));
  dome.renderOrder = -10; dome.frustumCulled = false; dome.userData.noMerge = true; scene.add(dome);
  // 遠方的積雲：幾張畫好的雲貼在天邊，慢慢飄
  const cloudTex = [0, 1, 2].map((q) => canvasTex(512, 256, (c) => { let sd = 77 + q * 131; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); c.clearRect(0, 0, 512, 256);
    const puffs = []; for (let i = 0; i < 26; i++) { const x = 70 + r() * 372, k = 1 - Math.abs(x - 256) / 230; puffs.push([x, 190 - r() * 110 * k, 26 + r() * 40 * (0.4 + k)]); }
    for (const [dx, dy, col] of [[0, 14, 'rgba(188,208,222,'], [0, 0, 'rgba(255,255,255,']]) for (const [x, y, rad] of puffs) { const g = c.createRadialGradient(x + dx - rad * 0.2, y + dy - rad * 0.3, rad * 0.1, x + dx, y + dy, rad); g.addColorStop(0, col + '0.95)'); g.addColorStop(0.72, col + '0.8)'); g.addColorStop(1, col + '0)'); c.fillStyle = g; c.beginPath(); c.arc(x + dx, y + dy, rad, 0, 7); c.fill(); }
    c.globalCompositeOperation = 'destination-out'; const fl = c.createLinearGradient(0, 176, 0, 236); fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = fl; c.fillRect(0, 170, 512, 86); }));
  const cloudG = new THREE.Group(); cloudG.userData.noMerge = true; scene.add(cloudG); const cloudMs = [];
  for (let i = 0; i < 9; i++) { const m = new THREE.MeshBasicMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, toneMapped: false }); cloudMs.push(m); const a = i * 0.7 + rnd() * 0.4, w = 70 + rnd() * 70, c = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), m); c.position.set(Math.sin(a) * 300, 34 + rnd() * 52, Math.cos(a) * 300); c.lookAt(0, c.position.y, 0); c.renderOrder = -9; cloudG.add(c); }
  // 海：俯瞰時一片平色就好看，貼近水面會空空的，所以疊上慢慢流動的水紋；遠處融進天邊
  const seaTex = canvasTex(512, 512, (c) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 512, 512); let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); c.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const x = r() * 512, y = r() * 512, L = 18 + r() * 52, dk = r() < 0.62; c.strokeStyle = dk ? `rgba(120,160,190,${0.18 + r() * 0.2})` : `rgba(255,255,255,1)`; if (!dk) c.strokeStyle = `rgba(226,240,246,${0.5 + r() * 0.4})`; c.lineWidth = 2 + r() * 4;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + dx + L / 2, y + dy - 5 - (i % 5), x + dx + L, y + dy); c.stroke(); } } }, true);
  seaTex.repeat.set(1400 / 11, 1400 / 11); seaTex.anisotropy = 4;
  const PAL = { top: ['#5fa9d8', '#141c3c'], mid: ['#a9d3e8', '#2a3565'], low: ['#e3f0ee', '#4a5486'] }, cT = new THREE.Color(), WARM = new THREE.Color('#ffb98a'), WARMT = new THREE.Color('#8f86c4');
  function sky() {
    const n = K.islandsNight(), w = K.islandsWarm();
    for (const k of ['top', 'mid', 'low']) { skyU[k].value.set(PAL[k][0]).lerp(cT.set(PAL[k][1]), n).lerp(k === 'top' ? WARMT : WARM, w * (k === 'low' ? 0.75 : 0.5)); }
    scene.fog.near = 45; scene.fog.far = 300; scene.fog.color.copy(skyU.low.value); scene.background.copy(skyU.low.value);
    for (const m of cloudMs) { m.color.set('#ffffff').lerp(cT.set('#4b5684'), n).lerp(cT.set('#ffd2b0'), w * 0.5); m.opacity = 0.92 - n * 0.35; }
  }

  // 浪花遠看是一片片小白圓，近看邊緣太硬：換成邊緣暈開的泡沫
  const foamTex = canvasTex(128, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); let sd = 9; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 40, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 7 + r() * 13, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.6, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); } });
  scene.traverse((o) => { const m = o.isMesh && !Array.isArray(o.material) && o.material; if (m && m.isMeshBasicMaterial && m.transparent && !m.depthWrite && /^(Circle|Plane)Geometry$/.test(o.geometry.type) && !m.map && m.color.getHex() === 0xffffff && o.position.y > -99) { m.alphaMap = foamTex; m.needsUpdate = true; } });

  /* ================= 航線：在海圖上找路，避開每座島、木橋、高鐵橋墩和別的棧橋，再磨成平滑的弧線 ================= */
  const segD = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(ax + dx * t - x, az + dz * t - z); };
  const piers = []; for (let q = -K.VL / 2 + 4; q < K.VL / 2; q += 9) piers.push([K.VNORMAL.x * 22 + K.VDIR.x * q, K.VNORMAL.z * 22 + K.VDIR.z * q]);
  function seaClear(x, z, skip = []) {   // 離最近障礙還有多遠（竹筏中心算起）
    let d = 1e9;
    for (const i of Object.values(islands)) d = Math.min(d, Math.hypot(i.x - x, i.z - z) - i.R);
    for (const [a, b] of K.bridges) d = Math.min(d, segD(x, z, a.x, a.z, b.x, b.z) - 1.1);
    for (const [a, b] of piers) d = Math.min(d, Math.hypot(a - x, b - z) - 0.9);
    for (const { landing: s } of Object.values(islands)) if (s && !skip.includes(s.key)) { const e = s.at(s.u3); d = Math.min(d, segD(x, z, s.isl.x, s.isl.z, e.x, e.z) - 1.8); }
    return d;
  }
  const landNear = (x, z) => { let d = 1e9; for (const i of Object.values(islands)) d = Math.min(d, Math.hypot(i.x - x, i.z - z) - i.R); for (const [a, b] of K.bridges) d = Math.min(d, segD(x, z, a.x, a.z, b.x, b.z) - 1.2); for (const [a, b] of piers) d = Math.min(d, Math.hypot(a - x, b - z) - 0.9); return d; };
  const routes = {};
  function route(from, to) {
    const id = from + '>' + to; if (routes[id]) return routes[id];
    const A = ST[from], B = ST[to], G = 2, N = 160, o = -N * G / 2;
    const out = (s) => { for (let d = 11; d > 2.5; d -= 0.5) { const p = s.at(s.u3 + RAFT_HALF + d); if (seaClear(p.x, p.z, [s.key]) > 3.5) return d; } return 2.5; };   // 直直離岸多遠才轉彎：對面有島就早一點轉
    const da = out(A), db = out(B), a0 = A.at(A.u3 + RAFT_HALF + da), b0 = B.at(B.u3 + RAFT_HALF + db);
    const cell = (p) => [Math.round((p.x - o) / G), Math.round((p.z - o) / G)], pt = (i, j) => [o + i * G, o + j * G];
    const cost = new Float32Array(N * N).fill(-1), dist = new Float64Array(N * N).fill(1e9), prev = new Int32Array(N * N).fill(-1);
    const costOf = (i, j) => { const q = j * N + i; if (cost[q] < 0) { const [x, z] = pt(i, j), d = seaClear(x, z); cost[q] = d < 3.4 ? 1e6 : 1 + Math.max(0, 8 - d) * 0.35; } return cost[q]; };
    const [ai, aj] = cell(a0), [bi, bj] = cell(b0), heap = [[0, aj * N + ai]]; dist[aj * N + ai] = 0;
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
    while (heap.length) { const [, q] = pop(), i = q % N, j = (q / N) | 0; if (i === bi && j === bj) break;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; const x = i + dx, z = j + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue; const c = x === bi && z === bj ? 1 : costOf(x, z); if (c > 1e5) continue; const nd = dist[q] + Math.hypot(dx, dz) * c, k = z * N + x; if (nd < dist[k]) { dist[k] = nd; prev[k] = q; push([nd + Math.hypot(x - bi, z - bj), k]); } } }
    let pts = [], q = bj * N + bi; while (q >= 0 && pts.length < 5000) { const [x, z] = pt(q % N, (q / N) | 0); pts.unshift([x, z]); q = prev[q]; }
    pts = pts.slice(1, -1);
    for (let k = 0; k < 14; k++) pts = pts.map((p, i) => { if (!i || i === pts.length - 1) return p; const nx = (pts[i - 1][0] + p[0] * 2 + pts[i + 1][0]) / 4, nz = (pts[i - 1][1] + p[1] * 2 + pts[i + 1][1]) / 4; return seaClear(nx, nz) > 3.4 ? [nx, nz] : p; });   // 磨平鋸齒，磨過頭會太靠近島的就不動
    const line = [A.berth, A.at(A.u3 + RAFT_HALF + da * 0.43), A.at(A.u3 + RAFT_HALF + da * 0.86)].map((p) => p.clone()); pts.filter((_, i) => i % 4 === 2).forEach(([x, z]) => { const p = new V3(x, 0, z); if (p.distanceTo(line[2]) > 5 && p.distanceTo(b0) > 5) line.push(p); });
    line.push(B.at(B.u3 + RAFT_HALF + db * 0.86), B.at(B.u3 + RAFT_HALF + db * 0.43), B.berth.clone());
    const curve = new THREE.CatmullRomCurve3(line, false, 'centripetal'); curve.arcLengthDivisions = 400;
    return (routes[id] = { curve, len: curve.getLength(), from, to });
  }

  /* ================= 竹筏 ================= */
  const R = { at: 'dock', sail: null, s: 0, v: 0, fast: false, yaw: 0, prevT: null, turn: 0 };
  const yawOf = (f) => Math.atan2(-f.x, -f.z);   // 筏頭是 -z
  raft.children.filter((o) => o.userData.arms && Math.abs(o.position.z) < 1).forEach((o) => { o.visible = false; });   // 篷子裡原本兩位乘客讓位；船夫留著
  // 剛靠岸時鏡頭在竹筏上方，篷子會擋住畫面下緣：人在岸上、鏡頭貼近篷子時讓它淡掉，走遠再回來
  const awning = raft.children.find((o) => o.isMesh && o.geometry.parameters.openEnded); awning.material = awning.material.clone(); let awnA = 1;
  const awningFade = (dt) => { const near = P.on !== 'raft' && awning.getWorldPosition(rl).distanceTo(C.pos) < 5.4; awnA = damp(awnA, near ? 0 : 1, 6, dt); const f = awnA < 0.98; if (f !== awning.material.transparent) { awning.material.transparent = f; awning.material.needsUpdate = true; } awning.material.opacity = f ? awnA : 1; awning.visible = awnA > 0.03; };
  const boatman = raft.children.find((o) => o.userData.arms && o.position.z > 1);
  const moor = (key) => { R.at = key; R.sail = null; R.s = R.v = 0; raft.position.copy(ST[key].berth); R.yaw = yawOf(ST[key].dir.clone().negate()); };
  const tan = new V3(), tan2 = new V3();
  function raftTick(t) {
    const dt = R.prevT == null ? 0 : clamp(t - R.prevT, 0, 0.05); R.prevT = t;
    if (R.sail) {
      const { curve, len } = R.sail, left = len - R.s, top = SAIL_V * (R.fast ? 2.4 : 1);
      const want = Math.min(top, 0.7 + R.s * 0.75, 0.45 + left * 0.55);   // 慢慢離岸、慢慢靠岸
      R.v = damp(R.v, want, 2.2, dt); R.v = Math.min(R.v, 0.45 + left * 0.6); R.s = Math.min(len, R.s + R.v * dt);
      curve.getPointAt(R.s / len, raft.position); curve.getTangentAt(clamp(R.s / len, 0.0005, 0.9995), tan);
      const fwd = yawOf(tan), back = yawOf(ST[R.sail.from].dir.clone().negate());
      const end = Math.min(14, len * 0.62);   // 先倒退離岸，再慢慢轉身；往哪邊轉在出發時決定，不會中途換邊
      let want2 = fwd;
      if (R.s < end) { const q = (R.s - 2.4) / (end - 2.4), k = ss(q), aim = yawOf(curve.getTangentAt(end / len, tan2)); if (R.turn == null) R.turn = wrap(aim - back); want2 = back + (R.turn + wrap(fwd - aim)) * k; } 
      R.yaw += clamp(wrap(want2 - R.yaw), -1.25 * dt, 1.25 * dt);   // 竹筏笨重：每秒最多轉 72 度，彎再急也不會甩尾
      if (len - R.s < 0.04) { const to = R.sail.to; moor(to); arrive(to); }
    }
    raft.position.y = -3.22 + Math.sin(t * 1.3) * 0.05;
    raft.rotation.y = R.yaw; raft.rotation.z = Math.sin(t * 0.9) * 0.02; raft.rotation.x = 0;
    raft.userData.flag.rotation.y = Math.sin(t * 3) * 0.25;
    if (raft.userData.punt(t, R.sail ? (R.fast ? 1.6 : 1) : 0) && R.sail && P.on === 'raft') snd('paddle');
    return true;
  }
  /* ================= 流程：上船 → 航行 → 靠岸 → 上岸 → 機關 ================= */
  const S = { mode: 'start', near: '', msg: '', played: false, tipT: 0 };   // mode：start 選人偶｜walk 走路｜auto 自動走幾步上下船｜sail 在船上｜game 遊戲中
  function board(to) {
    const s = ST[P.st]; closeSheet(); S.mode = 'auto'; S.dest = to; prep(to);
    const bow = raft.localToWorld(new V3(-0.1, RAFT_TOP, -1.5));
    P.auto = { pts: [s.at(s.u3 - 0.5, 0), bow], done: () => { raft.attach(me); me.position.set(-0.1, RAFT_TOP, -1.5); P.on = 'raft'; P.v = 0; S.mode = 'sail'; R.sail = route(P.st, to); R.turn = null; R.s = R.v = 0; R.fast = false; R.at = ''; me.rotation.set(0, Math.PI, 0); C.look = 0; C.lookP = 0; save(); ui(); snd('push'); } };
    ui();
  }
  function arrive(key) {
    need(key); P.st = key; const s = ST[key]; scene.attach(me); me.rotation.set(0, 0, 0); me.scale.setScalar(PLAYER_S);
    P.x = me.position.x; P.z = me.position.z; P.y = me.position.y; P.yaw = Math.atan2(-s.dir.x, -s.dir.z); C.yaw = P.yaw; P.on = 'isle'; C.trans = 2.4;
    S.mode = 'auto'; snd('dock'); if (key === 'gate') s.isl.members.forEach((f, i) => { if (f.userData.cone) f.userData.nextPop = clockT + 0.4 + i * 0.12; });   // 公關組拉拉炮歡迎
    P.auto = { pts: [s.at(s.u3 - 0.75, 0), s.at(s.u2 + 0.3, 0)], done: () => { P.on = 'isle'; S.mode = 'walk'; P.land = clockT; C.settle = 1.2; save(); ui(); } };
    ui();
  }
  const save = () => { try { sessionStorage.setItem(SAVE, JSON.stringify({ st: P.st, x: P.x, z: P.z, yaw: P.yaw, sail: S.mode === 'sail' || S.mode === 'fly' ? S.dest : '', played: S.played, go: S.go, at: Date.now() })); } catch (e) {} };
  function place(key, x, z, yaw) { if (me.parent !== scene) scene.attach(me); need(key); P.br = null; P.st = key; P.x = x; P.z = z; P.y = groundY(ST[key], x, z); P.yaw = yaw; P.v = 0; P.on = 'isle'; P.auto = null; me.scale.setScalar(PLAYER_S); me.position.set(x, P.y, z); me.rotation.set(0, yaw, 0); C.yaw = yaw; C.snap = true; }
  /* ================= 筋斗雲：從島上任何地方起飛，直直升上去、飛過海面、慢慢降在另一座島 ================= */
  const cloud = ALL ? makeCloud(K) : null, F = { t: 0, from: new V3(), to: null, len: 0, dur: 0, yaw: 0, hold: 0 }, HI = 17;
  function fly(to) {
    if (S.mode !== 'walk' || !ST[to] || to === P.st) return; closeSheet(); prep(to); S.mode = 'fly'; S.dest = to; S.near = ''; P.v = 0; P.br = null; P.on = 'cloud';
    const s = ST[to]; Object.assign(F, { t: 0, hold: 0, to: null, len: Math.hypot(s.isl.x - P.x, s.isl.z - P.z) }); F.from.set(P.x, P.y, P.z); F.dir = Math.atan2(s.isl.x - P.x, s.isl.z - P.z); F.yaw = P.yaw; C.look = C.lookP = 0;
    cloud.visible = true; cloud.scale.setScalar(0.01); save(); ui(); snd('push'); reset();
  }
  function flyTick(dt, t) {
    F.t += dt; const s = ST[S.dest]; if (!F.to && (s.col || F.t > 1)) { const q = need(S.dest).spawn; F.to = q; F.len = Math.hypot(q.x - F.from.x, q.z - F.from.z); F.dir = Math.atan2(q.x - F.from.x, q.z - F.from.z); F.dur = K.reduceMotion ? 0.1 : clamp(F.len / 17, 3.2, 9.5); F.t0 = Math.max(F.t, 0.9); }
    const UPT = 1.5, k = F.to ? clamp((F.t - F.t0) / F.dur, 0, 1) : 0, go = k * k * (3 - 2 * k), end = F.to ? F.t0 + F.dur : 1e9, dn = clamp((F.t - (end - 0.9)) / 1.9, 0, 1);
    const top = HI + (ALL && F.len < 40 ? -5 : 0), up = ss(F.t / (UPT + 0.6)), y0 = F.from.y, y1 = F.to ? groundY(s, F.to.x, F.to.z) : 0;
    const x = F.to ? F.from.x + (F.to.x - F.from.x) * go : F.from.x, z = F.to ? F.from.z + (F.to.z - F.from.z) * go : F.from.z, y = dn > 0 ? y1 + (top - y1) * (1 - ss(dn)) : y0 + (top - y0) * up;
    const aim = dn > 0.35 && F.to ? F.to.yaw : F.dir; F.yaw += wrap(aim - F.yaw) * (1 - Math.exp(-dt * 3.2)); P.yaw = F.yaw;
    const big = Math.min(ss(F.t / 0.45), 1 - ss((dn - 0.86) / 0.14)), ride = CLOUD_TOP * 0.92 * Math.min(1, ss(F.t / 0.5)) * (1 - ss((dn - 0.8) / 0.2));
    P.x = x; P.z = z; P.y = y + ride + Math.sin(t * 2.2) * 0.06 * (dn ? 0 : 1); me.position.set(P.x, P.y, P.z); me.rotation.set(0, F.yaw, 0); P.v = 0; gait(dt);
    cloud.scale.setScalar(Math.max(0.01, big) * 0.92); cloud.position.set(x, P.y - CLOUD_TOP * 0.92 * big, z); cloud.rotation.set(0, F.yaw, Math.sin(t * 1.3) * 0.05);
    if (dn >= 1) { cloud.visible = false; P.on = 'isle'; P.x = F.to.x; P.z = F.to.z; P.y = y1; S.mode = 'walk'; P.st = S.dest; S.here = P.land = clockT; C.settle = 1; C.yaw = F.yaw; C.trans = 1.6; if (ST[P.st].berth) moor(P.st); if (!canStand(ST[P.st], P.x, P.z)) unstick(ST[P.st]); save(); ui(); snd('grass', 2); }
  }
  /* 清淨菩提島的雲霧：人偶走進去，身邊和鏡頭前面的雲讓開，看得到自己和腳下的路；外圈的雲照舊 */
  if (ALL && islands.puti) islands.puti.group.traverse((o) => { const m = o.isPoints && o.material, q = m && m.uniforms; if (!q || !q.uProg || q.uWkA) return; q.uWkA = { value: P.pos3 = new V3(0, -99, 0) }; q.uWkB = { value: camera.position };
    m.vertexShader = m.vertexShader.replace('void main() {', 'uniform vec3 uWkA, uWkB; void main() {').replace('vShade = clamp(', 'if (uWkA.y > -50.0) { vec3 wq = (modelMatrix * vec4(p, 1.0)).xyz, ab = uWkB - uWkA; float wt = clamp(dot(wq - uWkA, ab) / max(dot(ab, ab), 0.01), 0.0, 1.0); vA *= mix(0.05, 1.0, smoothstep(2.4, 5.2, length(wq - uWkA - ab * wt))); } vShade = clamp('); m.needsUpdate = true; });
  /* 心魔島：七隻心魔繞著祭壇飄，原本會從人偶身上穿過去；靠近人偶時往上飄，從頭頂過去 */
  const imps = []; let impT = 0;
  function dodge(t) {
    if (!ALL || P.st !== 'xinmo' || !islands.xinmo) return; if (!imps.length) { if (t < impT) return; impT = t + 2; islands.xinmo.group.traverse((o) => { if (o.isGroup && o.children.some((c) => c.isSprite || c.isMesh && c.geometry.type === 'LatheGeometry' && Math.abs((c.geometry.boundingBox || (c.geometry.computeBoundingBox(), c.geometry.boundingBox)).max.x - 0.97) < 0.03)) imps.push(o); }); }
    for (const g of imps) { g.getWorldPosition(wp); const d = Math.hypot(wp.x - P.x, wp.z - P.z), y = P.y + 1.75; if (d < 3.6 && wp.y < y) g.position.y += (y - wp.y) * ss((3.6 - d) / 1.9); }
  }
  /* 遠處的小零件（人偶的眼睛、手、領巾…）在螢幕上不到兩個像素就先不畫：舞台島 80 位觀眾從遠處看要畫一千多次，手機會吃力。每一格只看一座島，輪流看 */
  const far = { L: Object.values(islands).filter((i) => i && i.group), i: 0 };
  function lod(t) {
    if (!ALL || !far.L.length) return; const isl = far.L[far.i++ % far.L.length], u = isl.group.userData;
    if (!u.wkFar || t - u.wkFarT > 9) { u.wkFarT = t; u.wkFar = []; isl.group.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o === me) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const e = o.matrixWorld.elements; u.wkFar.push([o, o.geometry.boundingSphere.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]))]); }); }
    const d = Math.max(0, Math.hypot(camera.position.x - isl.x, camera.position.z - isl.z, camera.position.y) - isl.R - 3), px = innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360), cut = d < 6 ? 0 : d * 1.1 / px;
    for (const [o, r] of u.wkFar) { const hide = o.layers.mask === 2; if (hide ? r > cut * 1.15 : r < cut) o.layers.set(hide ? 0 : 1); }
  }
  const lodOff = () => { for (const i of far.L) if (i.group.userData.wkFar) { for (const [o] of i.group.userData.wkFar) if (o.layers.mask === 2) o.layers.set(0); i.group.userData.wkFar = null; } };
  const deviceR = 6.6;   // 走到岩石堆前面（岩石本身半徑約 5）就能進去玩
  const deviceAt = K.fcIsl.mark.localToWorld(new V3(0, 0, -0.6));
  function nearWhat() {
    const s = ST[P.st], [u] = s.uv(P.x, P.z);
    if (u > s.u2 + 0.85) return 'raft';
    if (P.st === 'fuchen' && Math.hypot(P.x - deviceAt.x, P.z - deviceAt.z) < deviceR) return 'game';
    if (!ALL || P.br || P.on !== 'isle' || zone(s, P.x, P.z) !== 'isle') return '';
    const w = nearWho(s); who = w; return w ? 'who:' + w.sel : 'isle';
  }

  /* ================= 島上的互動：每座島都有一顆主鍵（看 MV、抽籤、看課程…），走近人偶變成打招呼；也可以直接點畫面上的東西。
     打開的是正式頁同一張資訊卡，開著的時候人偶停下來，點卡片外面就關掉 ================= */
  let who = null;
  function people(s) {   // 這座島上點得到的人（幹部、講師、點傳師、登島的學員）；報名資料會更新，隔幾秒重新找
    if (s.ppl && clockT - s.pplT < 5) return s.ppl; s.pplT = clockT; s.ppl = [];
    s.isl.group.traverse((o) => { const u = o.userData; if ((u.slot != null || u.teacher != null || u.master != null || u.person >= 0) && o.visible && !(o.parent && o.parent.userData.teacher != null && o.parent.userData.teacher === u.teacher)) { const w = K.card.who(u); if (w) s.ppl.push({ o, key: w[0], sel: w[1] }); } });
    return s.ppl;
  }
  let whoT = -1, whoAt = ''; function nearWho(s) { if (whoAt === s.key && Math.abs(clockT - whoT) < 0.12) return who; whoT = clockT; whoAt = s.key; let best = null, d0 = 2.1; for (const p of people(s)) { p.o.getWorldPosition(wp); const d = Math.hypot(wp.x - P.x, wp.z - P.z) - (who && who.sel === p.sel ? 0.3 : 0); if (d < d0) { d0 = d; best = p; } } return best; }
  const face = (o) => { o.getWorldPosition(wp); P.yaw = Math.atan2(wp.x - P.x, wp.z - P.z); C.settle = 1.2; C.idle = 2; };
  function openCard(fn) { if (S.mode !== 'walk') return; closeSheet(); fn(); K.stopTween(); syncCard(); const v = K.card.el.querySelector('#stFrame iframe'); K.card.el.classList.toggle('mv', !!v); }
  const greet = (p) => openCard(() => { face(p.o); K.card.open(p.key, p.sel); });
  const doing = () => (P.st === 'stage' && K.card.playing() ? ['⏹️', '停 MV'] : ACTS(P.st, K.card.kind(P.st)));
  function act() { if (P.st === 'stage' && K.card.playing()) { K.card.stop(); ui(); return; } const k = P.st, [, , f] = ACTS(k, K.card.kind(k)); openCard(() => (f === 'card' ? K.card.open(k) : K.card[f]())); }
  let formOn = false;   // 寫瓶中信、祈福卡、真心話的表單開著：人偶停著不走
  function syncCard() {
    const w = ALL && K.card.writing(); if (w !== formOn) { formOn = w; reset(); P.v = 0; }
    const on = ALL && S.mode !== 'game' && K.card.shown(); if (on === !!S.card) return; S.card = on; document.body.classList.toggle('walk-card', on); el.classList.toggle('carded', on); reset(); P.v = 0; if (on) K.card.el.querySelector('.pbody').scrollTop = 0; ui();
  }
  function tapScene(x, y) {
    if (!ALL || S.mode !== 'walk' || P.on !== 'isle') return; const h = K.card.hit(x, y, P.st); if (!h) return;
    if (h.t === 'map') openMap(); else if (h.t === 'who') { const w = K.card.who(h.u); if (w) greet({ o: h.o, key: w[0], sel: w[1] }); else act(); } else if (h.t === 'card') openCard(() => K.card.open(h.key, h.sel)); else if (h.t === 'isle') { const f = ACTS(P.st, K.card.kind(P.st))[2]; if (f === 'letter' || f === 'wish') openCard(() => K.card.open(P.st)); else act(); } else openCard(() => K.card[h.t]());
  }
  async function play() {
    if (S.mode !== 'walk') return; S.mode = 'game'; S.msg = ''; P.v = 0; save(); ui(); K.audioInit();
    // 站好、面向拂塵；雷擊炸出的碎石會繞開玩家站的位置，不會穿過去
    P.yaw = Math.atan2(deviceAt.x - P.x, deviceAt.z - P.z); const lp = K.fcIsl.mark.worldToLocal(new V3(P.x, 0, P.z)); const sts = K.statues(), mine = { x: lp.x, z: lp.z }; sts.push(mine);
    controls.target.set(P.x, P.y + 1.2, P.z);
    if (K.reduceMotion) {   // 減少動態效果：不演轉場，遊戲直接在同一頁打開，一樣回得到原位
      const el = document.createElement('div'); el.className = 'fcT show dim'; el.style.pointerEvents = 'auto'; const f = document.createElement('iframe'); f.allow = 'accelerometer; gyroscope; autoplay; fullscreen; web-share'; f.title = '拂塵試煉'; f.src = 'fuchen-game/?embed=1'; el.append(f); document.body.append(el);
      const T = K.fcT(); T.el = el; T.busy = true; setTimeout(() => { if (T.el) T.rafStop = true; }, 1300);
    } else K.fcEnter(new URL('fuchen-game/', document.baseURI).href);
    const wait = setInterval(() => { if (K.busy()) return; clearInterval(wait); const i = sts.indexOf(mine); if (i >= 0) sts.splice(i, 1); S.mode = 'walk'; S.played = true; S.backT = clockT; C.fromGame = true; controls.enabled = false; save(); ui(); }, 200);
  }

  /* ================= 鏡頭 ================= */
  const C = { yaw: 0, pitch: 0.36, look: 0, lookP: 0, dist: 6, pos: new V3(), tgt: new V3(), snap: true, idle: 9, settle: 0, fromGame: false, orb: 0 };
  const cw = new V3(), ct = new V3(), head = new V3(), wp = new V3();
  const lens = () => { if (camera.view && camera.view.enabled) camera.clearViewOffset(); const tall = innerWidth < innerHeight, f = tall ? 56 : 44; if (Math.abs(camera.fov - f) > 0.01 || camera.near !== 0.15 || camera.far !== 900) { camera.fov = f; camera.near = 0.15; camera.far = 900; camera.updateProjectionMatrix(); }
    const on = S.card ? 1 : 0; C.off = C.off == null ? 0 : C.off + (on - C.off) * 0.12; if (C.off > 0.004) { if (on) { const r = K.card.el.getBoundingClientRect(); C.ox = tall ? 0 : (innerWidth - r.left) / 2; C.oy = tall ? (innerHeight - r.top) * 0.42 : 0; } camera.setViewOffset(innerWidth, innerHeight, C.ox * C.off, C.oy * C.off, innerWidth, innerHeight); } };
  const rl = new V3();
  const raftHit = (x, y, z) => { if (Math.abs(x - raft.position.x) + Math.abs(z - raft.position.z) > 5) return false; raft.worldToLocal(rl.set(x, y, z)); return Math.abs(rl.x) < 1.5 && rl.z > -1.6 && rl.z < 2.2 && rl.y > -0.3 && rl.y < 2.9; };   // 靠岸的竹筏（篷子、船夫）
  function freeDist(s, hx, hy, hz, yaw, pitch, want) {   // 從頭部往鏡頭的方向走，碰到東西就停在前面
    const dx = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = -Math.cos(yaw) * Math.cos(pitch);
    const lx = Math.cos(yaw) * 0.5, lz = -Math.sin(yaw) * 0.5;   // 左右各多看半格寬：不讓石雕、柱子貼在鏡頭旁邊
    for (let d = 0.7; d <= want + 0.4; d += 0.12) { const x = hx + dx * d, y = hy + dy * d, z = hz + dz * d, w = Math.min(1, d / 2.5); if (camHit(s, x, y, z) || raftHit(x, y, z) || y < SEA_Y + 0.5 || (d > 1.6 && (camHit(s, x + lx * w, y, z + lz * w) || camHit(s, x - lx * w, y, z - lz * w)))) return Math.max(0.6, d - 0.45); }
    return want;
  }
  function cam(dt, t) {
    lens(); const tall = innerWidth < innerHeight;
    if (S.mode === 'start') {   // 開場：在渡口島前面慢慢晃，看得到自己的人偶和竹筏
      const s = ST.dock, a = s.ang + 0.42 + Math.sin(t * 0.12) * 0.1; me.getWorldPosition(wp);
      C.tgt.set(wp.x, wp.y + (tall ? -0.35 : 0.8), wp.z); const d = tall ? 7.4 : 6.2;
      C.pos.set(wp.x + Math.sin(a) * d, wp.y + 2.6, wp.z + Math.cos(a) * d); if (!tall) { C.tgt.x += Math.cos(a) * 1.9; C.tgt.z -= Math.sin(a) * 1.9; }
    } else if (P.on === 'cloud') {   // 在雲上：跟在後面偏高一點，看得到前面的島
      if (!drag.id && C.idle > 2.5) { const b = Math.exp(-dt * 0.8); C.look *= b; C.lookP *= b; }
      C.railYaw = C.railYaw == null || F.t < 0.05 ? C.yaw : C.railYaw + wrap(F.yaw - C.railYaw) * (1 - Math.exp(-dt * 1.7));
      const yaw = C.railYaw + C.look, d = tall ? 10.5 : 8.4, h = (tall ? 4.6 : 3.5) + C.lookP * 6; const hi = ss((P.y - 4) / 10), low = F.to ? ss((F.t - F.t0 - F.dur + 2.6) / 2.6) * hi : 0; cw.set(P.x - Math.sin(yaw) * d, P.y + h + 1.6 * low, P.z - Math.cos(yaw) * d); ct.set(P.x + Math.sin(yaw) * 4, P.y + (tall ? -0.6 : 0.2) - (tall ? 1.7 : 0.4) * hi - (tall ? 2.6 : 2.2) * low, P.z + Math.cos(yaw) * 4);   // 飛得高就往下看一點，快到的時候看得到要降落的島
      follow(cw, ct, dt, 5 + 6 * ss((F.t - 0.3) / 0.7)); C.yaw = yaw; C.snap = false;
    } else if (P.on === 'raft') {
      // 在船上：鏡頭在船尾斜後方、比篷子高，看得到自己、船夫和前面的海
      if (!drag.id) { const b = Math.exp(-dt * 0.5); if (C.idle > 2.5) { C.look *= b; C.lookP *= b; } }
      C.railYaw = C.railYaw == null || C.snap ? R.yaw : C.railYaw + wrap(R.yaw - C.railYaw) * (1 - Math.exp(-dt * 1.6));
      const side = tall ? -1.3 : -1.35, yaw = C.railYaw + side + C.look, d0 = tall ? 11.5 : 9.6; let d = d0;
      for (let q = 3; q <= d0; q += 0.4) if (landNear(raft.position.x + Math.sin(yaw) * q, raft.position.z + Math.cos(yaw) * q) < 0.7) { d = Math.max(3, q - 0.4); break; }   // 旁邊有島或橋：鏡頭拉近、抬高，不鑽進去
      C.rd = C.snap || C.rd == null || d < C.rd ? d : damp(C.rd, d, 1.6, dt); d = C.rd; const h = (tall ? 5.6 : 4.4) + (d0 - d) * 0.55 + C.lookP * 6;
      wp.copy(raft.position); cw.set(wp.x + Math.sin(yaw) * d, wp.y + h, wp.z + Math.cos(yaw) * d);
      ct.set(wp.x - Math.sin(yaw) * 2.2 - Math.sin(C.railYaw) * 1.7, wp.y + (tall ? 1.7 : 1.9), wp.z - Math.cos(yaw) * 2.2 - Math.cos(C.railYaw) * 1.7);
      follow(cw, ct, dt, 3.2);
      if (C.pos.y < 9) for (let k = 0; k < 40 && landNear(C.pos.x, C.pos.z) < 0.35; k++) { C.pos.x += (raft.position.x - C.pos.x) * 0.05; C.pos.z += (raft.position.z - C.pos.z) * 0.05; C.pos.y += 0.06; }   // 轉彎時鏡頭慢半拍也不切過島角
    } else {
      const s = ST[P.st], moving = P.v > 0.3;
      // 沒有拖曳、往前走時，鏡頭慢慢轉到背後；往鏡頭走過來時不轉，才不會天旋地轉
      if (!drag.id && C.idle > 0.9 && (moving || C.settle > 0)) { const d = wrap(P.yaw - C.yaw); if (Math.abs(d) < 2.3 || C.settle > 0) C.yaw += d * (1 - Math.exp(-dt * (C.settle > 0 ? 2.4 : 1.1 * Math.min(1, P.v / RUN_V)))); }
      C.settle = Math.max(0, C.settle - dt);
      head.set(P.x, me.position.y + 1.15, P.z); // 走近石中拂塵時退遠、抬高一點，整支拂塵才看得到
      const nr = P.st === 'fuchen' ? ss((11.5 - Math.hypot(P.x - deviceAt.x, P.z - deviceAt.z)) / 5) : 0; C.near = C.near == null || C.snap ? nr : damp(C.near, nr, 2, dt);
      const want = (tall ? 7.6 : 6) + C.near * (tall ? 2.6 : 2.4);
      // 背後有東西擋住：先試著把鏡頭抬高越過去，再不行才拉近
      const pit = C.pitch + C.near * (tall ? 0.04 : 0.24); let best = 0, bp = pit; for (const add of [0, 0.18, 0.36, 0.55, 0.75]) { const p = Math.min(1.25, pit + add), d = freeDist(s, head.x, head.y, head.z, C.yaw, p, want); if (d > best + 0.6) { best = d; bp = p; } if (d >= want * 0.8) break; }
      // 背貼著牆、頭上又有屋簷，抬高也沒用：鏡頭自己往空的那一邊繞
      if (best < 1.8) for (const off of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const d = freeDist(s, head.x, head.y, head.z, C.yaw + off, C.pitch + 0.15, want); if (d > best + 1) { C.yaw += C.snap ? off : Math.sign(off) * dt * 2.2; break; } }
      C.pUse = C.snap || C.pUse == null ? bp : damp(C.pUse, bp, 5, dt);
      const lim = freeDist(s, head.x, head.y, head.z, C.yaw, C.pUse, want); C.dist = C.snap || lim < C.dist ? lim : damp(C.dist, lim, 2.5, dt);
      const cp = Math.cos(C.pUse); C.tgt.set(head.x, head.y + 0.25, head.z);
      cw.set(head.x - Math.sin(C.yaw) * cp * C.dist, head.y + Math.sin(C.pUse) * C.dist + 0.1, head.z - Math.cos(C.yaw) * cp * C.dist);
      ct.set(head.x + Math.sin(C.yaw) * 1.2, head.y + 0.3 + C.near * (tall ? 1.5 : 1.3), head.z + Math.cos(C.yaw) * 1.2);
      if (C.trans > 0) { C.trans -= dt; follow(cw, ct, dt, 4); } else { C.pos.copy(cw); C.tgt.copy(ct); }
    }
    C.idle += dt; C.snap = false;
    camera.position.copy(C.pos); controls.target.copy(C.tgt); camera.lookAt(C.tgt);
  }
  function follow(p, q, dt, k) { if (C.snap) { C.pos.copy(p); C.tgt.copy(q); return; } const e = 1 - Math.exp(-dt * k); C.pos.lerp(p, e); C.tgt.lerp(q, e); }

  /* ================= 輸入：左邊搖桿（手指按下去的地方就是中心）、右邊拖曳轉頭、右下角大拇指弧形的按鍵；鍵盤也能玩 ================= */
  const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 }, drag = { id: null, x: 0, y: 0 }, keys = new Set();
  const el = document.createElement('div'); el.id = 'walkUI';
  el.innerHTML = `<div class="wk-pad" aria-label="走路和轉頭"></div>
    <div class="wk-top"><a class="wk-back" href="./" aria-label="回到俯瞰地圖">‹ 俯瞰地圖</a><div class="wk-say" role="status" aria-live="polite"></div><button class="wk-snd" type="button" aria-label="聲音開關"></button></div>
    <div class="wk-stick" aria-hidden="true"><i></i></div>
    <div class="wk-keys"><button type="button" class="wk-k wk-main" hidden></button><button type="button" class="wk-k wk-cam" aria-label="鏡頭轉到背後"><b>🎥</b><small>回正</small></button><button type="button" class="wk-k wk-fast" aria-pressed="false" hidden><b>⏩</b><small>快一點</small></button>${ALL ? '<button type="button" class="wk-k wk-fly" aria-label="搭筋斗雲去別座島" hidden><b>☁️</b><small>去別島</small></button>' : ''}</div>
    <div class="wk-sheet" role="dialog" aria-label="要去哪座島" hidden></div>
    <div class="wk-start" role="dialog" aria-label="選好小人偶出發"><h1>搭船走走看<small>全真群島・打樣</small></h1>
      <div class="wk-pick" role="group" aria-label="小人偶"><button type="button" data-kun="0">乾道</button><button type="button" data-kun="1">坤道</button></div>
      <div class="wk-scarf" role="group" aria-label="圍巾顏色">${[['#e0a632', '金黃'], ['#c0503f', '磚紅'], ['#3f8a6a', '玉綠'], ['#6a62b8', '藤紫']].map(([c, n]) => `<button type="button" data-c="${c}" style="--c:${c}" aria-label="${n}"></button>`).join('')}</div>
      <button type="button" class="wk-go">出發</button><button type="button" class="wk-resume" hidden>接著剛才走</button><p class="wk-ver">${VER}</p></div>`;
  document.body.append(el); document.body.classList.add('walk');
  if (ALL) {
    new MutationObserver(syncCard).observe(K.card.el, { attributes: true, attributeFilter: ['hidden'] });
    // 卡片裡的連結：進遊戲直接換頁（正式頁的轉場要用俯瞰的鏡頭），記住站在哪裡，回來接著走；「回到某某島」就搭筋斗雲過去；尋寶圖換成選島地圖
    addEventListener('click', (e) => {
      const q = (x) => e.target.closest && e.target.closest(x); if (!q('#panel')) return; const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      const b = q('.back[data-go]'), a = q('a[href]'); if (b && b.dataset.go !== P.st && ST[b.dataset.go]) { stop(); K.card.close(); syncCard(); fly(b.dataset.go); return; }
      if (q('[data-map]')) { stop(); K.card.close(); syncCard(); openMap(); return; }
      if (a && a.id !== 'stPlay' && a.target !== '_blank' && !a.href.startsWith(K.card.signup)) { stop(); S.go = 1; save(); location.href = a.href; }
    }, true);
    addEventListener('pageshow', () => { S.go = 0; });
  }
  const $ = (q) => el.querySelector(q), pad = $('.wk-pad'), knob = $('.wk-stick i'), stickEl = $('.wk-stick'), mainB = $('.wk-main'), fastB = $('.wk-fast'), say = $('.wk-say'), sheet = $('.wk-sheet');
  // iPhone：不放大、不選字、不跳選單
  for (const ev of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'dblclick', 'contextmenu']) el.addEventListener(ev, (e) => { if (ev === 'gesturestart' || !e.target.closest('a')) { if (e.cancelable && !(ev === 'touchstart' && e.target.closest('button'))) e.preventDefault(); } }, { passive: false });
  const tap = (b, fn) => { let down = false; b.addEventListener('pointerdown', (e) => { down = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) {} }); b.addEventListener('pointerup', (e) => { if (!down) return; down = false; b.classList.remove('on'); const r = b.getBoundingClientRect(); if (e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14) { K.audioInit(); fn(e); } }); b.addEventListener('pointercancel', () => { down = false; b.classList.remove('on'); }); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); K.audioInit(); fn(e); } }); };
  const SR = 52;
  pad.addEventListener('pointerdown', (e) => {
    const left = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.5 && e.clientY > innerHeight * 0.3;
    if (left && stick.id == null && P.on === 'isle') { stick.id = e.pointerId; stick.x0 = clamp(e.clientX, 70, innerWidth); stick.y0 = Math.min(e.clientY, innerHeight - 70); stick.x = stick.y = 0; stickEl.style.left = stick.x0 + 'px'; stickEl.style.top = stick.y0 + 'px'; stickEl.style.bottom = 'auto'; stickEl.classList.add('on'); moveStick(e); }
    else if (drag.id == null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; }
    try { pad.setPointerCapture(e.pointerId); } catch (x) {}
  });
  function moveStick(e) { let dx = e.clientX - stick.x0, dy = e.clientY - stick.y0; const d = Math.hypot(dx, dy) || 1, k = Math.min(1, SR / d); dx *= k; dy *= k; knob.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.min(1, d / SR); stick.x = m < 0.16 ? 0 : (dx / SR); stick.y = m < 0.16 ? 0 : (dy / SR); }
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) moveStick(e);
    else if (e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; C.idle = 0; if (P.on !== 'isle') { C.look = clamp(C.look - dx * 0.006, -2.9, 2.9); C.lookP = clamp(C.lookP + dy * 0.004, -0.45, 0.7); } else { C.yaw -= dx * 0.0062; C.pitch = clamp(C.pitch + dy * 0.0042, -0.02, 1.05); } }
  });
  const tp = { id: null, x: 0, y: 0, t: 0 };   // 輕點：沒移動、很快放開
  pad.addEventListener('pointerdown', (e) => { tp.id = tp.id == null && !S.card ? e.pointerId : null; tp.x = e.clientX; tp.y = e.clientY; tp.t = e.timeStamp; if (S.card) K.card.close(); });
  pad.addEventListener('pointermove', (e) => { if (e.pointerId === tp.id && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) > 9) tp.id = null; });
  pad.addEventListener('pointercancel', () => { tp.id = null; });
  pad.addEventListener('pointerup', (e) => { if (e.pointerId !== tp.id) return; tp.id = null; if (e.timeStamp - tp.t < 450) tapScene(e.clientX, e.clientY); });
  const lift = (e) => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; stickEl.classList.remove('on'); stickEl.style.left = stickEl.style.top = stickEl.style.bottom = ''; } if (e.pointerId === drag.id) drag.id = null; };
  pad.addEventListener('pointerup', lift); pad.addEventListener('pointercancel', lift);
  const reset = () => { stick.id = drag.id = null; stick.x = stick.y = 0; knob.style.transform = ''; stickEl.classList.remove('on'); stickEl.style.left = stickEl.style.top = stickEl.style.bottom = ''; keys.clear(); };
  addEventListener('blur', reset); document.addEventListener('visibilitychange', () => { reset(); if (document.hidden) save(); }); addEventListener('orientationchange', reset);
  addEventListener('keydown', (e) => { if (e.target.closest && e.target.closest('input,textarea,select')) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) { keys.add(k); if (k.startsWith('arrow')) e.preventDefault(); } if ((k === 'e' || k === ' ' || k === 'enter') && !mainB.hidden && S.mode === 'walk' && !e.repeat && sheet.hidden && !formOn && !S.card) { e.preventDefault(); mainB.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); } });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  // 聲音切到別的 App 回來會停：正式版會自己接回來，這裡每次碰畫面再確認一次
  el.addEventListener('pointerup', () => { if (K.SND.ctx && K.SND.ctx.state !== 'running' && (K.SND.sfx || K.SND.music)) K.audioInit(); }, true);

  tap($('.wk-cam'), () => { C.idle = 0; if (P.on !== 'isle') { C.look = C.lookP = 0; } else { C.settle = 0.9; C.idle = 2; C.pitch = 0.36; } });
  const flyB = $('.wk-fly'); if (flyB) tap(flyB, () => { if (S.mode === 'walk') openMap(); });
  tap(fastB, () => { R.fast = !R.fast; ui(); });
  tap(mainB, () => { if (S.mode !== 'walk') return; if (S.near === 'raft') openSheet(); else if (S.near === 'game') play(); else if (S.near.startsWith('who:') && who) greet(who); else if (S.near === 'isle') act(); });
  tap($('.wk-snd'), () => { const on = !(K.SND.sfx || K.SND.music); K.SND.sfx = K.SND.music = on; if (on) K.audioInit(); K.syncSound(); ui(); });
  // 選島地圖：每座島用自己的樣子當圖示，位置照群島的方位排開，點島就出發；onRaft＝在浮台上，有棧橋的搭竹筏，其他改搭筋斗雲
  let mapRaft = false;
  function openMap(onRaft = false) {
    mapRaft = !!onRaft; sheet.innerHTML = `<p>${mapRaft ? '搭竹筏去哪裡？' : '想去哪座島？'}</p><small>${mapRaft ? '有 🛶 的搭竹筏，其他搭筋斗雲' : '點一座島，搭筋斗雲過去'}</small><button type="button" data-to="" class="no" aria-label="先不要">✕</button><div class="wk-sea"></div>`;
    sheet.classList.add('map'); sheet.hidden = false; el.classList.add('sheeted'); tap(sheet.querySelector('.no'), closeSheet); drawMap(); reset(); sheet.tabIndex = -1; sheet.focus({ preventScroll: true });
  }
  function drawMap() {
    const sea = sheet.querySelector('.wk-sea'), W = sea.clientWidth, H = sea.clientHeight, L = MENU.flatMap(([, a]) => a).filter(([k]) => ST[k]), g = layout(L.map(([k]) => [ST[k].isl.x, ST[k].isl.z]), W, H), at = Object.fromEntries(L.map(([k], i) => [k, g.at[i]])), img = Math.min(g.w * 1.16, g.h - 14), f = THUMBS;
    sea.innerHTML = L.map(([k, n], i) => { const [x, y] = g.at[i], c = f.keys.indexOf(k), here = k === P.st; return `<button type="button" data-to="${k}" style="left:${(x - g.w / 2).toFixed(1)}px;top:${(y - g.h / 2).toFixed(1)}px;width:${g.w.toFixed(1)}px;height:${g.h.toFixed(1)}px" ${here ? 'disabled aria-current="true"' : ''} aria-label="${NAMES[k]}${here ? '，你在這裡' : ''}"><i style="width:${img}px;height:${img}px;background-image:url(${f.src});margin:0 ${((g.w - img) / 2).toFixed(1)}px;background-size:${f.cols * 100}% ${f.rows * 100}%;background-position:${(c % f.cols) / (f.cols - 1) * 100}% ${Math.floor(c / f.cols) / (f.rows - 1) * 100}%"></i><span>${here ? '📍' : ''}${n}</span>${mapRaft && ST[k].berth && !here ? '<em>🛶</em>' : ''}</button>`; }).join('');
    sea.querySelectorAll('button:not(:disabled)').forEach((b) => tap(b, () => { const k = b.dataset.to; if (mapRaft && ST[k].berth) board(k); else fly(k); }));
  }
  addEventListener('resize', () => { if (ALL && !sheet.hidden && sheet.classList.contains('map')) drawMap(); });
  function openSheet() {
    if (ALL) return openMap(true);
    const opts = Object.keys(ST).filter((k) => k !== P.st), first = P.st === 'dock' ? 'gate' : P.st === 'gate' ? 'fuchen' : 'gate'; opts.sort((a) => (a === first ? -1 : 1));
    sheet.innerHTML = `<p>搭竹筏去哪裡？</p>${opts.map((k, i) => `<button type="button" data-to="${k}" class="${i ? '' : 'first'}">${NAMES[k]}</button>`).join('')}<button type="button" data-to="" class="no">先不要</button>`; sheet.hidden = false; el.classList.add('sheeted');
    sheet.querySelectorAll('button').forEach((b) => tap(b, () => { if (b.dataset.to) board(b.dataset.to); else closeSheet(); })); reset(); sheet.querySelector('button').focus({ preventScroll: true });
  }
  function closeSheet() { sheet.hidden = true; sheet.classList.remove('map'); el.classList.remove('sheeted'); }
  const syncPick = () => { el.querySelectorAll('[data-kun]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.kun === '1') === look.kun))); el.querySelectorAll('[data-c]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === look.scarf))); };
  const pick = () => { try { localStorage.setItem('islands-walk-look', JSON.stringify(look)); } catch (e) {} dressMe(); syncPick(); };
  el.querySelectorAll('[data-kun]').forEach((b) => tap(b, () => { look.kun = b.dataset.kun === '1'; pick(); })); el.querySelectorAll('[data-c]').forEach((b) => tap(b, () => { look.scarf = b.dataset.c; pick(); }));
  function start(resume) {
    if (S.mode !== 'start') return; $('.wk-start').remove(); S.mode = 'walk'; S.startT = clockT;
    if (resume && saved && ST[saved.st]) { S.played = saved.played; if (saved.sail && ST[saved.sail]) saved.st = saved.sail; const s = need(saved.st), ok = !saved.sail && canStand(s, saved.x, saved.z); if (s.berth) moor(saved.st); if (ok) place(saved.st, saved.x, saved.z, saved.yaw); else if (s.inland) { const q = need(saved.st).spawn; place(saved.st, q.x, q.z, q.yaw); } else { const p = s.at(s.d0 + 1.2); place(saved.st, p.x, p.z, Math.atan2(-s.dir.x, -s.dir.z)); } }
    else { C.yaw = P.yaw = Math.atan2(ST.dock.dir.x, ST.dock.dir.z); C.trans = 1.6; }
    save(); ui();
  }
  if (ALL) { const im = new Image(); setTimeout(() => { im.src = THUMBS.src; }, 6000); if (saved && saved.go && Date.now() - saved.at < 2 * 3600e3) K.ready.then(() => setTimeout(() => start(true), 400)); }   // 從遊戲回來：全部載入好，直接站回原來的地方
  tap($('.wk-go'), () => start(false)); tap($('.wk-resume'), () => start(true)); if (saved && Date.now() - saved.at < 2 * 3600e3 && (saved.st !== 'dock' || saved.sail)) $('.wk-resume').hidden = false; syncPick();

  /* ================= 提示和按鍵 ================= */
  const uiState = { say: null, main: null };
  function ui() {
    const s = S.mode, at = s === 'walk' ? S.near : '', near = at === 'raft' || at === 'game' ? at : '';
    let msg = '';
    if (s === 'fly') msg = `飛往${NAMES[S.dest]}`; else if (s === 'sail') msg = R.sail ? `航向${NAMES[R.sail.to]}` : ''; else if (s === 'auto') msg = P.on === 'raft' ? `${NAMES[P.st]}到了` : '上船囉';
    else if (s === 'walk') { if (ALL && !near && (S.here || !HOME.includes(P.st))) msg = S.here ? NAMES[P.st] : ''; else if (near === 'raft') msg = P.st === 'dock' ? '竹筏到了' : '要出發了嗎？'; else if (near === 'game') msg = S.played ? '歡迎回來' : '石中拂塵就在眼前'; else msg = P.st === 'dock' ? '走到棧橋盡頭搭竹筏' : P.st === 'gate' ? '四處走走，搭竹筏繼續' : S.played ? '四處走走，搭竹筏回去' : '沿著踏石走到拂塵前'; }
    if (msg !== uiState.say) { uiState.say = msg; if (msg) say.textContent = msg; say.classList.toggle('on', !!msg); }
    const A = near === 'raft' ? ['🛶', '上船'] : near === 'game' ? ['🪶', '進去玩'] : at.startsWith('who:') ? ['👋', '打招呼'] : at === 'isle' ? doing() : ['', ''], m = A[0] + A[1]; if (m !== uiState.main) { uiState.main = m; mainB.hidden = !m; mainB.innerHTML = m ? `<b>${A[0]}</b><small>${A[1]}</small>` : ''; }
    fastB.hidden = s !== 'sail'; fastB.setAttribute('aria-pressed', String(R.fast)); $('.wk-snd').textContent = K.SND.sfx || K.SND.music ? '🔊' : '🔇';
    el.dataset.mode = s; stickEl.hidden = !(s === 'walk'); $('.wk-cam').hidden = !(s === 'walk' || s === 'sail' || s === 'fly'); if (flyB) flyB.hidden = s !== 'walk'; el.classList.toggle('gone', s === 'game');
  }

  /* ================= 腳步聲、划水聲 ================= */
  const sndOk = () => K.SND.ctx && K.SND.sfx && K.SND.ctx.state === 'running';
  function snd(k, x = 1) { if (!sndOk()) return; const t = K.SND.ctx.currentTime + 0.01, o = K.panTo(0);
    if (k === 'grass') K.noiseHit(t, o, { type: 'bandpass', f: 1500 + Math.random() * 500, q: 0.8, peak: 0.035 * x, dur: 0.09 }); else if (k === 'wood') { K.ping(t, o, 150 + Math.random() * 30, 0.1 * x, 0.08); K.noiseHit(t, o, { f: 700, q: 2, peak: 0.04 * x, dur: 0.05 }); }
    else if (k === 'paddle') K.noiseHit(t, o, { type: 'lowpass', f: 800, peak: 0.05 * x, attack: 0.18, dur: 0.7 }); else if (k === 'push') { K.ping(t, o, 120, 0.12, 0.15); K.noiseHit(t + 0.1, o, { type: 'lowpass', f: 700, peak: 0.08, attack: 0.3, dur: 1.1 }); } else if (k === 'dock') { K.ping(t, o, 105, 0.16, 0.2); K.ping(t + 0.16, o, 140, 0.08, 0.16); } }

  /* ================= 走路 ================= */
  function stepPlayer(dt, t) {
    const s = ST[P.st]; let ix = stick.x, iy = stick.y;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1; if (keys.has('d') || keys.has('arrowright')) ix += 1; if (keys.has('w') || keys.has('arrowup')) iy -= 1; if (keys.has('s') || keys.has('arrowdown')) iy += 1;
    let mag = Math.min(1, Math.hypot(ix, iy)), want = 0, dirYaw = P.yaw;
    if (P.auto) {   // 上船、上岸的那幾步自動走
      const q = P.auto.pts[0], dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz), st = Math.min(d, WALK_V * dt);
      if (d > 1e-4) { P.x += (dx / d) * st; P.z += (dz / d) * st; P.yaw += wrap(Math.atan2(dx, dz) - P.yaw) * (1 - Math.exp(-dt * 10)); } P.v = WALK_V;
      const [u] = s.uv(P.x, P.z), k = clamp((u - (s.u3 - 0.1)) / 0.5, 0, 1); P.y = damp(P.y, FLOAT_TOP + (raft.position.y + RAFT_TOP - FLOAT_TOP) * k, 18, dt); me.position.set(P.x, P.y, P.z);
      if (d - st < 0.03) { P.auto.pts.shift(); if (!P.auto.pts.length) { const f = P.auto.done; P.auto = null; P.v = 0; f(); if (P.on === 'raft') return; } }
    } else if (S.mode === 'walk' && sheet.hidden && !formOn && !S.card) {
      if (mag > 0.05) { dirYaw = C.yaw + Math.PI + Math.atan2(ix, iy); want = mag < 0.62 && !keys.size ? WALK_V * Math.max(0.45, mag / 0.62) : RUN_V; if (keys.has('shift')) want = WALK_V; }
      P.v = damp(P.v, want, want > P.v ? 9 : 14, dt); if (want) { const d = wrap(dirYaw - P.yaw); P.yaw += d * (1 - Math.exp(-dt * 11)); }
      const L = P.v * dt; if (L > 1e-4) { const n = Math.ceil(L / 0.08); for (let i = 0; i < n; i++) { let ok = false; const my = want ? dirYaw : P.yaw;
        for (const a of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.35, -1.35]) { const l = (L / n) * Math.cos(a), nx = P.x + Math.sin(my + a) * l, nz = P.z + Math.cos(my + a) * l; if (canStand(s, nx, nz)) { P.x = nx; P.z = nz; ok = true; break; } } if (!ok) { P.v *= 0.6; break; } } }
      if (!canStand(s, P.x, P.z)) unstick(s);   // 有新的訪客剛好出現在腳邊：讓到旁邊的空位
      if (ALL) crossing();
      P.y = damp(P.y, groundY(ST[P.st], P.x, P.z), P.br ? 60 : s.uv(P.x, P.z)[0] > s.u1 ? 60 : 16, dt); me.position.set(P.x, P.y, P.z);
    } else { P.v = damp(P.v, 0, 12, dt); if (S.mode !== 'start') me.position.set(P.x, P.y, P.z); }
    me.rotation.set(0, P.yaw, 0); gait(dt);
  }
  // 走到橋的中間，就算換到對面那座島；快到橋頭時先把對面量好
  function crossing() {
    const s = ST[P.st], b = s.brs.find((q) => { const [u, v] = q.uv(P.x, P.z); return u > -0.35 && u < q.len + 0.35 && Math.abs(v) < RAIL; }) || null; P.br = b;
    for (const q of s.brs) { const [u, v] = q.uv(P.x, P.z), d = q.a === s.key ? u : q.len - u; if (d > -7 && Math.abs(v) < 8) prep(q.a === s.key ? q.b : q.a); }
    if (!b) return; const [u] = b.uv(P.x, P.z), key = u < b.len / 2 ? b.a : b.b; if (key !== P.st) { need(key); P.st = key; S.here = clockT; ui(); }
  }
  function unstick(s) { for (let r = 0.1; r < 3; r += 0.1) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r; if (canStand(s, x, z)) { P.x = x; P.z = z; return; } } }
  function gait(dt) {   // 走路：兩隻腳前後擺、手反方向擺、身體輕輕上下；停下來就站好
    const u = me.userData, k = Math.min(1, P.v / WALK_V), before = Math.sin(P.phase); P.phase += dt * (P.v * 3.1); const sn = Math.sin(P.phase), sw = 0.62 * k;
    u.legs.forEach((l, i) => { const q = (i ? 1 : -1) * sn; l.rotation.x = -q * sw; l.position.z = 0.02 + q * 0.11 * k; l.position.y = 0.13 + Math.max(0, (i ? 1 : -1) * Math.cos(P.phase)) * 0.07 * k; });
    u.arms.forEach((a, i) => { a.rotation.x = (i ? 1 : -1) * sn * sw * 1.1; }); const b = me.children[0]; b.position.y = Math.abs(Math.cos(P.phase)) * 0.045 * k; b.rotation.z = sn * 0.035 * k; b.rotation.x = 0.05 * k * (P.v / RUN_V);
    if (k > 0.3 && before * sn < 0) { const [uu, v] = ST[P.st].uv(P.x, P.z); snd(P.br || (uu > ST[P.st].d0 - 0.75 && Math.abs(v) < FLOAT_HW) ? 'wood' : 'grass', k); }
  }

  /* ================= 地上的指引：下一個要去的地方有一圈光和上下跳的小箭頭 ================= */
  const mk = new THREE.Group(); mk.userData.noMerge = true; scene.add(mk); const mkM = new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: 0.9, depthWrite: false });
  const mkRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32).rotateX(-Math.PI / 2), mkM), mkCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 4).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: '#ffcf5a', emissive: '#a86c00' })); mk.add(mkRing, mkCone);
  const fcFront = K.fcIsl.mark.localToWorld(new V3(0, 0, 5.55));
  function marker(t) {
    const s = ST[P.st]; mk.visible = S.mode === 'walk' && S.near !== 'raft' && S.near !== 'game' && !s.inland && !P.br && (HOME.includes(P.st) || !ALL); if (!mk.visible) return; const p = P.st === 'fuchen' && !S.played ? fcFront : s.at(s.u2 + 1.1, 0, FLOAT_TOP);
    if (Math.hypot(p.x - P.x, p.z - P.z) < 2.6 || t - P.land < 4) { mk.visible = false; return; }
    mk.position.set(p.x, P.st === 'fuchen' && !S.played ? 0.17 : FLOAT_TOP + 0.03, p.z); mkRing.scale.setScalar(1 + Math.sin(t * 3) * 0.08); mkCone.position.y = 1.35 + Math.sin(t * 4) * 0.12; mkCone.rotation.y = t * 2;
  }

  /* ================= 每一幀 ================= */
  let clockT = 0;
  const sunOff = new V3(), shadowR = 34;
  Object.assign(K.sun.shadow.camera, { left: -shadowR, right: shadowR, top: shadowR, bottom: -shadowR, near: 1, far: 260 }); K.sun.shadow.camera.updateProjectionMatrix(); K.sun.shadow.bias = -0.0004; K.sun.shadow.normalBias = 0.03; S.here = 0; scene.add(K.sun.target);
  controls.enabled = false; controls.autoRotate = false; controls.minDistance = 0.1; controls.maxPolarAngle = Math.PI; controls.enableDamping = false;
  K.water.material.map = seaTex; K.water.material.needsUpdate = true;
  moor('dock'); { const s = ST.dock, p = s.at(s.d0 + 1.0); place('dock', p.x, p.z, s.ang); P.yaw = s.ang; me.rotation.y = P.yaw; }
  function frame(dt, t) {
    clockT = t; sky(); seaTex.offset.set(t * 0.006, Math.sin(t * 0.08) * 0.03 + t * 0.003); cloudG.rotation.y = t * 0.0015;
    if (S.mode === 'game') { if (camera.view && camera.view.enabled) camera.clearViewOffset(); dome.position.copy(camera.position); cloudG.position.set(camera.position.x, 0, camera.position.z); sunAt(P.x, P.z); if (!K.busy() || !C.held) C.held = true; C.trans = 1.4; C.pos.copy(camera.position); C.tgt.copy(controls.target); C.dist = 5; return true; }
    if (jobs.size) chores(S.mode === 'fly' || S.mode === 'sail' ? 9 : 5);
    if (S.here && t - S.here > 4) { S.here = 0; ui(); }
    if (P.on === 'cloud') flyTick(dt, t); else if (P.on === 'raft') { P.v = 0; gait(dt); me.children[0].rotation.x = 0; } else stepPlayer(dt, t);
    if (S.mode === 'walk') { const n = nearWhat(); const on = ALL && K.card.playing(); if (on && P.st !== 'stage') K.card.stop(); if (n !== S.near || P.st !== S.nearSt || on !== S.mv) { S.nearSt = P.st; S.mv = on; S.near = n; ui(); if (n === 'raft' || n === 'game') save(); } syncCard(); }
    if (P.pos3) P.pos3.set(P.x, S.mode !== 'game' && P.st === 'puti' && P.on !== 'raft' ? P.y + 1 : -99, P.z); dodge(t); lod(t); marker(t); cam(dt, t); awningFade(dt);
    dome.position.copy(camera.position); cloudG.position.set(camera.position.x, 0, camera.position.z);
    me.getWorldPosition(wp); sunAt(wp.x, wp.z);
    return true;
  }
  // 影子只算身邊這一區，近看才清楚；中心對齊影子圖的格子，走動時影子邊緣才不會一直抖
  const lz = new V3(), lx = new V3(), ly = new V3(), UP = new V3(0, 1, 0);
  function sunAt(x, z) {
    const w = K.islandsWarm(); sunOff.set(60 + ((K.islandsAM() ? 110 : -130) - 60) * w, 110 - 70 * w, 50); lz.copy(sunOff).normalize(); lx.crossVectors(UP, lz).normalize(); ly.crossVectors(lz, lx);
    const tx = (shadowR * 2) / K.sun.shadow.mapSize.x, p = wp.set(x, 0, z), a = Math.round(p.dot(lx) / tx) * tx, b = Math.round(p.dot(ly) / tx) * tx, c = p.dot(lz);
    K.sun.target.position.set(0, 0, 0).addScaledVector(lx, a).addScaledVector(ly, b).addScaledVector(lz, c); K.sun.position.copy(K.sun.target.position).add(sunOff);
  }
  ui();
  // 測試用：hold＝主迴圈先不動，由 sim(秒) 一格一格快轉（不畫畫面），再 shot() 畫一張
  let simT = null;
  const api = { VER, openIsle: () => openCard(() => K.card.open(P.st)), lodOff, K_sun: K.sun, openMap, tapScene, people, raft: (t) => (api.hold ? true : raftTick(t)), frame: (dt, t) => (api.hold ? true : frame(dt, t)), render: () => { if (!api.hold) renderer.render(scene, camera); }, hold: false,
    sim(sec, each) { if (simT == null) simT = clockT; const dt = 1 / 60; for (let i = 0; i < Math.round(sec * 60); i++) { simT += dt; raftTick(simT); frame(dt, simT); if (each && each(api) === false) return false; } return true; },
    shot() { sky(); if (S.mode !== 'game') { lens(); camera.position.copy(C.pos); camera.lookAt(C.tgt); } scene.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); }, S, P, R, C, ST, me: () => me, route, seaClear, landNear, canStand, colHit, folkHit, groundY, camHit, place, board, fly, prep, need, BR, ALL, HOME, NAMES, F, zone, start, play, stick, drag, moor, nearWhat, voxel: (s) => s, boatman, raftG: raft, scene, camera, renderer, deviceAt, fcFront };
  window.__walk = api;
  return api;
}
