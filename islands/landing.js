/* 上岸的棧橋：木棧橋 → 有扶手的階梯 → 水邊的浮台，竹筏靠在浮台外側。
   群島正式頁（index.html）和搭船走走看（walk/）用同一份，兩邊的場景才會一樣。
   座標：島的 group 只有平移、沒有旋轉；島面 y=0、海面 y=-3.4；u＝從島中心往海的距離，v＝左右。 */
export const DECK_LEN = 3.2, DECK_HW = 1.15, DECK_TOP = 0.13;      // 棧橋：從島邊伸出 3.2，半寬 1.15
export const STEPS = 14, STAIR_LEN = 5.4, FLOAT_TOP = -2.92;       // 階梯：14 階走到水邊的浮台
export const FLOAT_LEN = 2.6, FLOAT_HW = 1.7;
export const RAFT_HALF = 2.12;                                     // 竹筏半長
const SEEDS = { dock: 20261229, gate: 7071227, fuchen: 5309, bottle: 11027, jishi: 32089, touhu: 40507, stage: 61603, omg: 70901, xinmo: 83117, xuanguan: 90523, truth: 15401, zhongyi: 27737, tongxin: 44893, zhili: 58211, rixing: 66103 };   // 固定種子：每次打開都長一樣，每座長得不一樣

/* 一座島的上岸點：各段離島中心多遠、換算座標、竹筏停在哪裡 */
export function landingPlan(THREE, key, isl, toward, hexEdge) {
  // toward 是大概的方向；從正上方看，棧橋一律從最靠近的那條邊正中間、垂直接出去（六角形的邊朝向 60 度的倍數）
  const V3 = THREE.Vector3, ang = Math.round(Math.atan2(toward.x, toward.z) / (Math.PI / 3)) * (Math.PI / 3), dir = new V3(Math.sin(ang), 0, Math.cos(ang)), d0 = hexEdge(isl.R, ang) - 0.4;
  const s = { key, isl, dir, ang, d0, u1: d0 + DECK_LEN };
  s.u2 = s.u1 + STAIR_LEN; s.u3 = s.u2 + FLOAT_LEN;
  s.side = new V3(dir.z, 0, -dir.x);
  s.at = (u, v = 0, y = 0) => new V3(isl.x + dir.x * u + s.side.x * v, y, isl.z + dir.z * u + s.side.z * v);
  s.uv = (x, z) => { const dx = x - isl.x, dz = z - isl.z; return [dx * dir.x + dz * dir.z, dx * s.side.x + dz * s.side.z]; };
  s.berth = s.at(s.u3 + RAFT_HALF + 0.14);                  // 竹筏靠岸時的中心：筏身離浮台 0.14，不插進去
  return s;
}

/* 用了幾年的樣子：板子長短不一、補過、有青苔 */
export function landingMats(lam) {
  return {
    wood: [lam('#a87d55'), lam('#9b724c'), lam('#b48a60'), lam('#8f6a48')], fresh: lam('#cfa574'), dark: lam('#6d4c33'), post: lam('#7a583c'), rope: lam('#d8c49a'), moss: lam('#7f9a55'),
    barrel: lam('#7c6a4a'), hoop: lam('#5a5348'),
  };
}
export function buildLanding({ THREE, scene, mesh, lam, M = landingMats(lam) }, s) {
  const V3 = THREE.Vector3, boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  let seed = SEEDS[s.key] || 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function rope(g, a, b, sag, r = 0.035) {
    const m = a.clone().add(b).multiplyScalar(0.5); m.y -= sag;
    return mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 8, r, 5), M.rope, 0, 0, 0, g, false);
  }
  const g = new THREE.Group(); g.position.set(s.isl.x, 0, s.isl.z); g.rotation.y = s.ang; scene.add(g); s.group = g;   // 區域座標：+z 往海、x 左右
  // 橫板一片一片鋪：每片寬窄、顏色、角度有一點不同；其中一片斷了一角、一片是新補的
  const planks = (z0, z1, hw, top, broken, fresh) => {
    const n = Math.round((z1 - z0) / 0.3), w = (z1 - z0) / n;
    for (let i = 0; i < n; i++) {
      const z = z0 + (i + 0.5) * w, br = i === broken, L = hw * 2 + (rnd() - 0.5) * 0.12;
      const m = mesh(boxG(br ? L - 0.34 : L, 0.09, w - 0.035), i === fresh ? M.fresh : M.wood[(rnd() * 4) | 0], br ? -0.17 : (rnd() - 0.5) * 0.05, top - 0.045 - rnd() * 0.008, z, g);
      m.rotation.y = (rnd() - 0.5) * 0.02;
      if (rnd() < 0.18) { const ms = mesh(boxG(0.2 + rnd() * 0.25, 0.02, w - 0.06), M.moss, (rnd() < 0.5 ? -1 : 1) * (hw - 0.2), top + 0.002, z, g, false); ms.rotation.y = rnd() * 0.3; }
    }
  };
  planks(s.d0 - 0.75, s.u1, DECK_HW, DECK_TOP, 5, 8);
  for (const x of [-0.85, 0.85]) mesh(boxG(0.14, 0.16, DECK_LEN + 0.5), M.dark, x, DECK_TOP - 0.17, s.d0 + DECK_LEN / 2 - 0.1, g);   // 底下的縱樑
  for (const x of [-0.85, 0.85]) for (const z of [s.d0 + 0.9, s.u1 - 0.12]) { const p = mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.9, 7), M.post, x, DECK_TOP - 0.25 - 1.95, z, g); p.rotation.z = (rnd() - 0.5) * 0.03; }
  // 階梯：兩側斜樑＋踏板，踏板下面透空
  const rise = (DECK_TOP - FLOAT_TOP) / STEPS, run = STAIR_LEN / STEPS;
  for (let i = 1; i < STEPS; i++) mesh(boxG(2.0 + (rnd() - 0.5) * 0.05, 0.08, run + 0.05), i === 8 ? M.fresh : M.wood[(rnd() * 4) | 0], 0, DECK_TOP - i * rise - 0.04, s.u1 + (i - 0.5) * run, g);
  const L = Math.hypot(STAIR_LEN, DECK_TOP - FLOAT_TOP), tilt = Math.atan2(DECK_TOP - FLOAT_TOP, STAIR_LEN);
  for (const x of [-1.05, 1.05]) { const b = mesh(boxG(0.1, 0.3, L + 0.15), M.dark, x, (DECK_TOP + FLOAT_TOP) / 2 - 0.12, (s.u1 + s.u2) / 2, g); b.rotation.x = tilt; }
  // 浮台：底下四個木桶浮著，上面鋪板
  planks(s.u2, s.u3, FLOAT_HW, FLOAT_TOP, 2, 6);
  for (const z of [s.u2 + 0.15, s.u3 - 0.15]) mesh(boxG(FLOAT_HW * 2, 0.16, 0.16), M.dark, 0, FLOAT_TOP - 0.17, z, g);
  for (const x of [-1.15, 1.15]) for (const z of [s.u2 + 0.7, s.u3 - 0.7]) { const b = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10), M.barrel, x, FLOAT_TOP - 0.42, z, g); b.rotation.x = Math.PI / 2; for (const dz of [-0.3, 0.3]) { const h = mesh(new THREE.TorusGeometry(0.325, 0.025, 5, 14), M.hoop, x, FLOAT_TOP - 0.42, z + dz, g, false); h.rotation.z = 0.1; } }
  // 欄杆柱和麻繩：棧橋兩側、階梯兩側、浮台兩側；繩子有一段鬆了垂下來
  for (const sx of [-1, 1]) {
    const X = DECK_HW - 0.07, tops = [];
    const post = (z, y, h = 0.85, x = X) => { const p = mesh(new THREE.CylinderGeometry(0.055, 0.07, h, 7), M.post, sx * x, y + h / 2, z, g); p.rotation.z = (rnd() - 0.5) * 0.06; mesh(new THREE.SphereGeometry(0.075, 7, 5), M.post, sx * x, y + h, z, g, false); tops.push(new V3(sx * x, y + h - 0.1, z)); };
    post(s.d0 + 0.5, DECK_TOP); post(s.d0 + 1.9, DECK_TOP); post(s.u1 - 0.1, DECK_TOP);
    for (const k of [5, 10]) post(s.u1 + (k - 0.5) * run, DECK_TOP - k * rise);
    post(s.u2 + 0.12, FLOAT_TOP, 0.85, DECK_HW - 0.07);
    for (let i = 1; i < tops.length; i++) rope(g, tops[i - 1], tops[i], sx > 0 && i === 2 ? 0.34 : 0.12);
    // 浮台外側的繫船柱，繞著幾圈繩子
    const bx = sx * (FLOAT_HW - 0.22), bz = s.u3 - 0.28;
    mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.62, 8), M.post, bx, FLOAT_TOP + 0.31, bz, g);
    for (let k = 0; k < 3; k++) { const r = mesh(new THREE.TorusGeometry(0.14, 0.032, 5, 14), M.rope, bx, FLOAT_TOP + 0.2 + k * 0.06, bz, g, false); r.rotation.x = Math.PI / 2 + (rnd() - 0.5) * 0.2; }
  }
  // 角落的雜物：一圈繩、一口木箱、一張補到一半的網（都在走道外）
  const coil = -1; for (let k = 0; k < 3; k++) { const r = mesh(new THREE.TorusGeometry(0.2 - k * 0.03, 0.035, 5, 16), M.rope, coil * (FLOAT_HW - 0.32), FLOAT_TOP + 0.035 + k * 0.05, s.u2 + 0.55, g, false); r.rotation.x = Math.PI / 2; }
  const cr = new THREE.Group(); cr.position.set(FLOAT_HW - 0.36, FLOAT_TOP, s.u2 + 0.5); cr.rotation.y = 0.2; g.add(cr);
  mesh(boxG(0.5, 0.4, 0.5), M.wood[2], 0, 0.2, 0, cr); for (const y of [0.06, 0.34]) mesh(boxG(0.53, 0.05, 0.53), M.dark, 0, y, 0, cr, false);
  return g;
}

/* 船伕撐篙：站在船尾左邊、面向左前方（搭船時鏡頭在左後方，才看得到竹篙），雙手握竹篙插進水裡往後撐，撐到底提起來、往前送，再插下去。
   回傳 punt(t, k)：k＝撐多快（0＝停著，竹篙直直插在船邊；1＝一般）。竹筏的座標：船頭 -z、筏面 y=0.21、水面約 y=-0.18。
   正式頁和搭船走走看用同一份。foam＝水花的顏色（晚上會變暗）。 */
export const POLE_LEN = 3.4;
export function makePunt(THREE, raft, man, pole, foam) {
  const V3 = THREE.Vector3, UP = new V3(0, 1, 0), hand = new V3(), tip = new V3(), dir = new V3(), a = new V3(), q = new THREE.Quaternion(), ss = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, mix = (x, y, k) => x + (y - x) * k;
  man.position.set(-0.7, 0.2, 1.32); const YAW = Math.PI + 0.95; man.rotation.y = YAW;   // 身體轉向左前方，兩隻手都搆得到竹篙
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.17, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); ring.material.color = foam; ring.renderOrder = 2; ring.userData.noMerge = true; raft.add(ring);
  let ph = 0, was = null, w = 0, seen = 0;
  const punt = (t, k = 1) => {
    const dt = was == null ? 0 : Math.min(0.1, Math.max(0, t - was)); was = t; w += ((k > 0.02 ? 1 : 0) - w) * (1 - Math.exp(-dt * 3)); const old = ph; ph = (ph + dt * k / 3.1) % 1;
    // 0～0.52 插著往後撐；～0.66 提起來；～0.88 往前送；～1 再插下去
    const push = ph < 0.52 ? ss(ph / 0.52) : 1 - ss((ph - 0.6) / 0.3), up = ph < 0.52 ? 0 : ph < 0.66 ? ss((ph - 0.52) / 0.14) : ph < 0.86 ? 1 : 1 - ss((ph - 0.86) / 0.14);
    tip.set(-1.56, mix(-1.55, 0.02, up * w), mix(0.95, mix(0.45, 2.75, push), w)); hand.set(-1.36, 0.94 + 0.16 * up * w, 1.02 + 0.1 * (push - 0.5) * w);
    dir.copy(hand).sub(tip).normalize(); pole.position.copy(tip).addScaledVector(dir, POLE_LEN / 2); pole.quaternion.setFromUnitVectors(UP, dir);
    man.rotation.set(0, YAW, 0); man.rotateX((push * (1 - up) * 0.16 - 0.04) * w);   // 往後撐的時候身體往前壓
    man.updateMatrix(); const g = man.children[0]; g.updateMatrix();
    man.userData.arms.forEach((sh, i) => {   // 兩隻手一上一下握在竹篙上，手臂伸到剛好握住
      a.copy(hand).addScaledVector(dir, i ? -0.13 : 0.13).applyMatrix4(q.m.copy(man.matrix).multiply(g.matrix).invert()).sub(sh.position); const d = a.length(); sh.quaternion.setFromUnitVectors(UP, a.divideScalar(-d)); sh.scale.set(1, Math.max(1, d / 0.29), 1); });
    const s = (-0.18 - tip.y) / dir.y; if (s > 0) ring.position.set(tip.x + dir.x * s, -0.11, tip.z + dir.z * s); seen += ((s > 0 ? 0.6 * w + 0.12 : 0) - seen) * (1 - Math.exp(-dt * 9)); ring.material.opacity = seen; ring.scale.setScalar(1 + ((t * 1.7) % 1) * 0.8); ring.visible = seen > 0.02;
    return ph < old;   // 剛插下去的那一刻：走走看拿來放划水聲
  };
  q.m = new THREE.Matrix4(); punt(0, 0); return punt;
}
