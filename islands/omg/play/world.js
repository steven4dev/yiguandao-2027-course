/* 荒誕派對的「世界」：六角島（七區地台＋布景）和 Q 版人偶。
   遊戲（index.html）和全真群島上的荒誕派對島（islands/index.html）共用這一份，群島上看到的島和角色就是遊戲裡的同一套。
   createWorld(LOOK, world)：LOOK＝角色包的畫面（packs/<包>/look.js），world＝要把島放進去的場景或群組。
   布景用固定的隨機種子排（ISLAND_SEED），每次建出來的石頭樹木位置都一樣，跟 sim.js 的碰撞資料一致。 */
import * as THREE from 'three';
import { S, APO, HEXV, CR0, ZANG, hexD, zoneAt, ISLAND_SEED } from './sim.js?v=74';

export function createWorld(LOOK, world) {
  const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const _m = {};
  const LM = col => _m['l' + col] || (_m['l' + col] = new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
  const TM = col => _m['t' + col] || (_m['t' + col] = new THREE.MeshToonMaterial({ color: col, gradientMap: toonGrad }));
  const ico = new THREE.IcosahedronGeometry(1, 1), cylU = new THREE.CylinderGeometry(1, 1, 1, 12), boxU = new THREE.BoxGeometry(1, 1, 1);
  const coneU = new THREE.ConeGeometry(1, 1, 12), sphG = new THREE.SphereGeometry(1, 20, 14), octU = new THREE.OctahedronGeometry(1);
  const lighten = (c, k = .45) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k).getHex();
  const darken = (c, k = .7) => new THREE.Color(c).multiplyScalar(k).getHex();
  function put(geo, mat, p, x, y, z, sx, sy, sz, o = {}) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
    if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = o.cs !== false; m.receiveShadow = true; p.add(m); return m;
  }
  const blob = (p, col, x, y, z, r, sy = 1, o) => put(ico, LM(col), p, x, y, z, r, r * sy, r, o);
  const pole = (p, col, x, y, z, r, h, o) => put(cylU, LM(col), p, x, y, z, r, h, r, o);
  const slab = (p, col, x, y, z, w, h, d, o) => put(boxU, LM(col), p, x, y, z, w, h, d, o);
  const cone = (p, col, x, y, z, r, h, o) => put(coneU, LM(col), p, x, y, z, r, h, r, o);
  const glow = (p, col, geo, x, y, z, sx, sy, sz, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz; p.add(m); return m; };
  const rr = (a, b) => a + Math.random() * (b - a);
  const faceCenter = m => { m.rotation.y = Math.atan2(-m.position.x, -m.position.z); };
  const PS = 1.6;   // 布景整組放大 1.6 倍，所以布景座標 ×(S/PS)
  const pz = (i, rad, off = 0) => { const a = (ZANG[i] + off) * Math.PI / 180; return [Math.cos(a) * rad * S / PS, -Math.sin(a) * rad * S / PS]; };
  const pw = (i, rad, off = 0) => { const a = (ZANG[i] + off) * Math.PI / 180; return [Math.cos(a) * rad * S, -Math.sin(a) * rad * S]; };


  /* 道具：樹、棕櫚、竹子、石頭 */
  const TALL = [];   // 會擋住後方角色的高物件
  function tallReg(p, obj, x, z, h, w) { const sc = p.userData.sc || 1; obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; } }); TALL.push({ obj, x: x * sc, z: z * sc, h: h * sc, w: w * sc, op: 1 }); }
  const OBS = [];   // 實心物件（圓形碰撞）：座標已換算成世界座標，跟著所在區沉沒
  function reg(p, x, z, r) { const sc = p.userData.sc || 1; OBS.push({ x: x * sc, z: z * sc, r: r * sc, zi: p.userData.zone }); }
  function tree(p, x, z, col, s = 1) { reg(p, x, z, .6 * s); const t = new THREE.Group(); p.add(t); pole(t, 0x8a5a44, x, 1.1 * s, z, .28 * s, 2.2 * s); blob(t, col, x, 3.0 * s, z, 1.5 * s, .85); blob(t, lighten(col, .12), x + .95 * s, 2.5 * s, z + .3 * s, 1.0 * s, .85); blob(t, darken(col, .92), x - .85 * s, 2.6 * s, z - .2 * s, 1.1 * s, .8); tallReg(p, t, x, z, 4.2 * s, 2.3 * s); }
  function palm(p, x, z, s = 1, lean = .3) { reg(p, x, z, .5 * s);
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rr(0, 6.28); p.add(g);
    for (let k = 0; k < 4; k++) pole(g, 0xc19a64, lean * (k + .5) * .38 * s, (.5 + k) * s, 0, (.27 - k * .025) * s, 1.05 * s, { rz: -lean * .38 });
    const tx = lean * 1.5 * s, ty = 4.05 * s;
    for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7, f = new THREE.Group(); f.position.set(tx, ty, 0); f.rotation.y = -a; g.add(f); blob(f, k % 2 ? 0x45b84e : 0x3aa346, 1.0 * s, -.12 * s, 0, 1, .09, { rz: -.35 }).scale.set(1.5 * s, .12 * s, .42 * s); }
    blob(g, 0x6b4a2e, tx, ty - .3 * s, .15 * s, .2 * s); blob(g, 0x6b4a2e, tx + .2 * s, ty - .35 * s, -.15 * s, .2 * s);
    tallReg(p, g, x, z, 4.6 * s, 2.4 * s);
  }
  function bamboo(p, x, z, s = 1) { reg(p, x, z, .9 * s); const q = p; p = new THREE.Group(); q.add(p);
    for (let k = 0; k < 5; k++) {
      const bx = x + rr(-.5, .5), bz = z + rr(-.5, .5), h = rr(2.8, 4.4) * s;
      pole(p, 0x7cc36a, bx, h / 2, bz, .14 * s, h); for (let n = 1; n < 4; n++) pole(p, 0x58a04c, bx, h * n / 4, bz, .17 * s, .09 * s);
      cone(p, 0x6cb85e, bx + .25, h - .3, bz, .3, .55, { rz: -1.2 });
    }
    tallReg(q, p, x, z, 4.2 * s, 1.3 * s);
  }
  function rock(p, x, z, s = 1, col = 0x9a96e0) { reg(p, x, z, .95 * s); reg(p, x + .8 * s, z + .4 * s, .5 * s); blob(p, col, x, .5 * s, z, .95 * s, .75, { ry: rr(0, 6) }); blob(p, lighten(col, .15), x + .8 * s, .3 * s, z + .4 * s, .5 * s, .7, { ry: rr(0, 6) }); }
  function bush(p, x, z, col = 0x58bd4e, s = 1) { reg(p, x, z, .8 * s); reg(p, x + .6 * s, z + .2 * s, .5 * s); blob(p, col, x, .5 * s, z, .8 * s, .8); blob(p, lighten(col, .15), x + .6 * s, .35 * s, z + .2 * s, .5 * s, .8); }
  function flowerBed(p, x, z, cols) { blob(p, 0x5db548, x, .12, z, 1.3, .18); for (let k = 0; k < 9; k++) blob(p, cols[k % cols.length], x + rr(-.9, .9), .35, z + rr(-.7, .7), .17, 1); }

  /* 地面細節：淺色色斑 + 草叢 */
  function groundDetail(i, g) {
    const spot = () => { for (let n = 0; n < 40; n++) { const r = Math.sqrt(Math.random()) * HEXV, a = rr(0, 6.28), x = Math.cos(a) * r, z = Math.sin(a) * r; if (zoneAt(x, z) === i && hexD(x, z) < APO - .7 && (i !== 0 || r < CR0 - .5)) return [x, z]; } return null; };
    const dummy = new THREE.Object3D();
    const pg = new THREE.CircleGeometry(1, 14), pm = new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ color: 0xffffff }), 12 * S * S);
    let n = 0;
    for (let k = 0; k < (i === 0 ? 0 : 12 * S * S); k++) { const s = spot(); if (!s) continue; dummy.position.set(s[0], .03 + k * .001, s[1]); dummy.rotation.set(-Math.PI / 2, 0, 0); const sc = rr(.8, 2.3); dummy.scale.set(sc, sc * rr(.6, 1), 1); dummy.updateMatrix(); pm.setMatrixAt(n, dummy.matrix); pm.setColorAt(n, new THREE.Color(i === 0 ? 0x7a553c : [0xc4ee82, 0x8fd04e][k % 2]).multiplyScalar(rr(.95, 1.08))); n++; }
    pm.count = n; pm.receiveShadow = true; g.add(pm);
    if (i === 0) return;
    const tm = new THREE.InstancedMesh(coneU, LM(0x5fb946), 40 * S * S); n = 0;
    for (let k = 0; k < 40 * S * S; k++) { const s = spot(); if (!s) continue; for (let b = 0; b < 1; b++) { dummy.position.set(s[0], .2, s[1]); dummy.rotation.set(rr(-.3, .3), rr(0, 6), rr(-.3, .3)); dummy.scale.set(.1, .45, .1); dummy.updateMatrix(); tm.setMatrixAt(n++, dummy.matrix); } }
    tm.count = n; tm.castShadow = false; g.add(tm);
  }

  /* 七區主題布景（高的東西只放在畫面後方，不擋住角色） */
  const _post = []; const after0 = f => _post.push(f);
  const LK = { THREE, pz, pole, blob, glow, slab, put, cylU, LM, boxU, octU, tree, flowerBed, rock, bush, palm, bamboo, rr, reg, tallReg, after0, lighten, darken };   // 給角色包布景用的工具
  const decorate = (i, g) => LOOK.decorate(i, g, LK);
  function scatter(i, g) {
    const spot = () => { for (let n = 0; n < 40; n++) { const r = Math.sqrt(Math.random()) * HEXV, a = rr(0, 6.28), x = Math.cos(a) * r, z = Math.sin(a) * r; if (zoneAt(x, z) === i && hexD(x, z) < APO - 1.2 && (i !== 0 || r < CR0 - 1.5)) return [x, z]; } return null; };
    const tint = LOOK.scatterTint[i];
    for (let k = 0; k < (i === 0 ? 4 : 14); k++) {
      const sp = spot(); if (!sp) continue; const [x, z] = sp, t = Math.random();
      if (i === 0) { rock(g, x, z, rr(.7, 1.1), LOOK.centerRock); continue; }
      if (t < .3) bush(g, x, z, tint, rr(.9, 1.4)); else if (t < .55) rock(g, x, z, rr(.7, 1.2)); else if (t < .8) flowerBed(g, x, z, [0xffffff, 0xffd24a, 0xff7ab0, 0xb08fff]); else if (z < -APO * .45) tree(g, x, z, LOOK.scatterTree(i), rr(.9, 1.3)); else bush(g, x, z, tint, 1);
    }
  }
  function vertexProps() {
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, x = Math.cos(a) * (HEXV - 1.5), z = -Math.sin(a) * (HEXV - 1.5), zi = zoneAt(x * .97, z * .97) || 1, g = zones[zi].props;
      if (z > -3 * S) { rock(g, x, z, 1.0); bush(g, x * .95 + 1, z * .95 - .6, 0x58bd4e, 1); continue; }
      if (k % 2) palm(g, x, z, 1.7, rr(.2, .4)); else bamboo(g, x, z, 1.6); rock(g, x * .96 + 1.2, z * .96 + 1.8, .9);
    }
  }

  /* 六角島：七塊厚實的草皮地台，側面是紫藍色岩壁 */
  const zones = [];
  const GRASS = 0x9fdc5c;
  function buildIsland() {
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x8480cc, flatShading: true });
    const D = 3;
    for (let i = 0; i <= 6; i++) {
      const topCol = i === 0 ? new THREE.Color(LOOK.centerTop) : new THREE.Color(GRASS).lerp(new THREE.Color(LOOK.zoneCol[i]), LOOK.zoneMix(i));
      const mat = new THREE.MeshLambertMaterial({ color: topCol });
      let mesh;
      if (i === 0) {
        mesh = new THREE.Mesh(new THREE.CylinderGeometry(CR0 - .04, CR0 - .04, D, 48), [sideMat, mat, sideMat]); mesh.position.y = -D / 2;
        LOOK.centerFloor(mesh, D / 2, LK);
      } else {
        const a = ZANG[i] * Math.PI / 180, sh = new THREE.Shape(), rIn = CR0 + .04, rOut = HEXV, tA = a + Math.PI / 6, tB = a - Math.PI / 6;
        sh.moveTo(Math.cos(tA) * rIn, Math.sin(tA) * rIn); sh.lineTo(Math.cos(tA) * rOut, Math.sin(tA) * rOut); sh.lineTo(Math.cos(tB) * rOut, Math.sin(tB) * rOut);
        for (let k = 0; k <= 10; k++) { const t = tB + k * Math.PI / 30; sh.lineTo(Math.cos(t) * rIn, Math.sin(t) * rIn); }
        mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }), [mat, sideMat]); mesh.rotation.x = -Math.PI / 2; mesh.position.y = -D;
      }
      mesh.receiveShadow = true; world.add(mesh);
      const props = new THREE.Group(); props.userData = { sc: 1, zone: i }; world.add(props);
      zones.push({ i, mesh, mat, baseY: mesh.position.y, state: 'ok', warnT: 0, sinkT: 0, props });
    }
    for (let i = 0; i <= 6; i++) {
      groundDetail(i, zones[i].props);
      const d = new THREE.Group(); d.scale.setScalar(PS); d.userData = { sc: PS, zone: i }; zones[i].props.add(d); decorate(i, d);
      scatter(i, zones[i].props);
    }
    vertexProps(); _post.forEach(f => f()); _post.length = 0;
  }
  { // 布景用固定的隨機種子排：每支手機、伺服器上的石頭樹木位置都一樣（碰撞才會一致）
    const r0 = Math.random; let a = ISLAND_SEED >>> 0;
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { buildIsland(); } finally { Math.random = r0; }
  }

  /* ───────── 人偶：全真群島的 Q 版人偶（造型照搬 islands/index.html 的 figure()／心魔島的 makeFigure()）
     豆子頭和身體連成一體、短短圓圓的手腳、黑色直立橢圓眼睛＋笑臉＋淡淡腮紅；每個角色換成自己代表色的粉彩版，再加招牌配件 ───────── */
  const PERSON_PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]].map(([r, y]) => new THREE.Vector2(r, y));
  const personGeo = new THREE.LatheGeometry(PERSON_PROFILE, 48);
  const limbGeo = new THREE.CapsuleGeometry(0.09, 0.16, 4, 10), legGeo = new THREE.CapsuleGeometry(0.11, 0.12, 4, 10);
  const dotGeo = new THREE.SphereGeometry(1, 14, 10), smileGeo = new THREE.TorusGeometry(0.12, 0.026, 6, 16, Math.PI);
  const robeGeo = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.44, 0.05], [0.38, 0.3], [0.33, 0.5], [0.34, 0.58], [0, 0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const lam = (color, x = {}) => new THREE.MeshLambertMaterial({ color, ...x });
  const inkMat = lam('#1f1a1a'), blushMat = lam('#f4a9b5', { transparent: true, opacity: 0.75 });
  const ARM_REST = 0.9;
  const RING_Y = .22;   // 腳下光圈／影子的高度：比所有地毯、地面花紋（最高約 .19）都高，永遠蓋在上面
  // 身體在高度 y 的半徑（身體是旋轉體）；配件照這個貼著身體外面放，才不會陷進去
  const bodyR = y => { const P = PERSON_PROFILE; if (y <= P[0].y) return P[0].x; for (let i = 1; i < P.length; i++) if (y <= P[i].y) { const a = P[i - 1], b = P[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1); } return 0; };
  // 圍在身上的一圈（頭帶、圍巾、腰帶、斜背帶）：y = y0 + s ×（往 dir 方向的距離），每一點都貼在身體外面 tube 的距離
  function bandGeo(y0, tube, s = 0, dir = 0, pad = 1) {
    const pts = [];
    for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2, sx = Math.sin(t), cz = Math.cos(t); let r = bodyR(y0), y = y0; for (let k = 0; k < 4; k++) { y = y0 + s * r * (cz * Math.cos(dir) + sx * Math.sin(dir)); r = bodyR(y) + tube * pad; } pts.push(new THREE.Vector3(r * sx, y, r * cz)); }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, tube, 8, true);
  }
  // 戰場的光偏暖、地面反射偏綠，淡紫、淡藍會被吃成灰色；照選角畫面（白光）實測的差距反向補回去
  const sceneTint = c => { const h = new THREE.Color(c).getHex(), f = (v, k) => Math.min(255, Math.round(v * k)); return (f(h >> 16 & 255, .89) << 16) | (f(h >> 8 & 255, .91) << 8) | f(h & 255, 1.03); };
  function makeDoll(def, add = true) {
    const root = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group(); root.add(rig); rig.add(body);
    const g = new THREE.Group(); g.scale.setScalar(1.45); body.add(g);   // 吉祥物原始高 1.42，放大到約 2.06
    const id = def.id, bodyMat = lam(add ? sceneTint(LOOK.bodyCol[id]) : LOOK.bodyCol[id]);   // 放進戰場的人偶先抵銷場景的暖色光，看起來才跟選角畫面同一個顏色
    const mesh = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
    mesh(personGeo, bodyMat, 0, 0, 0);
    const ol = mesh(personGeo, new THREE.MeshBasicMaterial({ color: darken(def.color, .5), side: THREE.BackSide }), 0, -0.01, 0); ol.scale.set(1.05, 1.03, 1.05);
    const legs = [-1, 1].map(sx => { const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.26, 0.02); g.add(hip); const l = mesh(legGeo, bodyMat, 0, -0.13, 0, hip); l.rotation.z = sx * 0.2; return hip; });
    const arms = [-1, 1].map(sx => { const sh = new THREE.Group(); sh.position.set(sx * 0.3, 0.52, 0); sh.rotation.z = sx * ARM_REST; g.add(sh); mesh(limbGeo, bodyMat, 0, -0.14, 0, sh); sh.userData = { rx: 0, rz: sx * ARM_REST, swing: 1 }; return sh; });
    const eyes = [];
    for (const sx of [-1, 1]) {
      const e = mesh(dotGeo, inkMat, sx * 0.15, 0.99, 0.48); e.scale.set(0.052, 0.078, 0.03); e.rotation.y = sx * 0.3; eyes.push(e);
      const b = mesh(dotGeo, blushMat, sx * 0.3, 0.88, 0.41); b.scale.set(0.06, 0.04, 0.02); b.rotation.y = sx * 0.6;
    }
    const smile = mesh(smileGeo, inkMat, 0, 0.88, 0.5); smile.rotation.set(-0.15, 0, Math.PI); smile.scale.set(1.15, 0.85, 1);
    const armPose = (i, rx, rz, swing = 0) => { const a = arms[i]; a.rotation.set(rx, 0, rz); a.userData = { rx, rz, swing }; };
    const brow = (tilt, y = 1.1) => { for (const sx of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.12, 0.025, 0.02), inkMat, sx * 0.15, y, 0.47); b.rotation.set(0, sx * 0.3, sx * tilt); } };
    const ud = {};
    LOOK.dress(id, { THREE, g, arms, mesh, lam, inkMat, smile, brow, armPose, ud, dotGeo, robeGeo, coneU, boxU, bodyR, band: (y, tube, m, s, dir, pad) => mesh(bandGeo(y, tube, s, dir, pad), m, 0, 0, 0) });
    // 腳下代表色光圈＋面向箭頭、淡影；狀態外殼（水晶球、冰塊）
    const col = def.color;
    const ring = new THREE.Mesh(new THREE.RingGeometry(.95, 1.18, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .95, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = RING_Y; root.add(ring);
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 3), new THREE.MeshBasicMaterial({ color: col })); arrow.rotation.x = Math.PI / 2; arrow.scale.set(1, 1, .25); arrow.position.set(0, RING_Y + .01, 1.5); root.add(arrow);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(.8, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .14 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = RING_Y - .01; root.add(shadow);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.25, 20, 14), new THREE.MeshPhongMaterial({ color: 0xbfe6ff, transparent: true, opacity: .42, shininess: 90 })); ball.position.y = 1.05; ball.scale.setScalar(1.25); ball.visible = false; root.add(ball);
    const ice = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 1.7), new THREE.MeshPhongMaterial({ color: 0xaee8ff, transparent: true, opacity: .6 })); ice.position.y = 1.25; ice.scale.set(1.15, 1.3, 1.15); ice.visible = false; root.add(ice);
    root.traverse(o => { if (o.isMesh) o.castShadow = ![ring, arrow, shadow, ball, ice].includes(o); });
    root.userData = { body, g, legs, arms, ball, ice, ring, arrow, shadow, eyes, ...ud };
    if (add) world.add(root); return root;
  }
  // 走路：腳前後擺、手反向擺（有固定姿勢的手只輕輕晃），身體一顛一顛
  function poseDoll(u, walk, ph, t) {
    const sw = Math.sin(ph);
    u.legs[0].rotation.x = walk ? sw * 0.7 : 0; u.legs[1].rotation.x = walk ? -sw * 0.7 : 0;
    u.arms.forEach((a, i) => { const d = a.userData, s = i ? 1 : -1; a.rotation.x = d.rx + (walk ? -s * sw * 0.8 * d.swing : s * Math.sin(t * 2) * 0.08); a.rotation.z = d.rz; });
    u.g.position.y = walk ? Math.abs(Math.cos(ph)) * 0.05 : (Math.sin(t * 3) + 1) * 0.012;
    u.g.rotation.x = walk ? 0.08 : 0; u.g.rotation.z = walk ? sw * 0.05 : 0;
    LOOK.pose(u, walk, t);
  }
  return { toonGrad, _m, LM, TM, ico, cylU, boxU, coneU, sphG, octU, lighten, darken, put, blob, pole, slab, cone, glow, rr, faceCenter, PS, pz, pw, TALL, tallReg, OBS, reg, tree, palm, bamboo, rock, bush, flowerBed, groundDetail, _post, after0, LK, decorate, scatter, vertexProps, zones, GRASS, buildIsland, PERSON_PROFILE, personGeo, limbGeo, legGeo, dotGeo, smileGeo, robeGeo, lam, inkMat, blushMat, ARM_REST, RING_Y, bodyR, bandGeo, sceneTint, makeDoll, poseDoll };
}
