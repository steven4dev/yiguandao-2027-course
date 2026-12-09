/* 角色包：龍選的畫面（人偶配件、七區布景、大招特效、選角說明）
   規則在同資料夾的 rules.js；共用的人偶身形、島嶼、特效工具在 ../../index.html */
import * as THREE from 'three';
import { CR0 } from '../../sim.js?v=64';

/* ───────── 島嶼 ───────── */
export const zoneCol = [0x6b4a34, 0x5d8ad8, 0xf2a6c6, 0x7fbf5a, 0xd96a54, 0xd9b04a, 0x8f6ad6];   // 七區地面的代表色（中央以外跟草地混色）
export const zoneMix = i => i === 2 ? .08 : .3;
export const centerTop = 0xd8a874;   // 中央：醬油工廠的木地板
export const centerRock = 0xb9a07a;
export const scatterTint = [0xc9a06a, 0x58bd4e, 0xff9cc4, 0x4aa84a, 0x58bd4e, 0x3f9a52, 0x58bd4e];
export const scatterTree = i => i === 2 ? 0xff9cc4 : 0x58bd4e;
// 中央地台上的木板紋和外圈（mesh：中央地台，top：地台頂面的高度）
export function centerFloor(mesh, top, K) {
  const { boxU } = K;
  const D2 = top;
  for (let k = -9; k <= 9; k++) { const w = 2 * Math.sqrt(Math.max(0, (CR0 - .1) ** 2 - (k * 1.2 + .6) ** 2)); if (w < .5) continue; const ln = new THREE.Mesh(boxU, new THREE.MeshLambertMaterial({ color: 0xb88654 })); ln.scale.set(w, .02, .09); ln.position.set(0, D2 + .01, k * 1.2 + .6); mesh.add(ln); }
  for (const [r0, r1, c] of [[CR0 - .45, CR0 - .2, 0x9a6a44]]) { const rg = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshLambertMaterial({ color: c })); rg.rotation.x = -Math.PI / 2; rg.position.y = D2 + .03; mesh.add(rg); }
}
export const spin = [];   // 會自己轉的布景（法師神壇的水晶）
export function tick(T, dt) { for (const cr of spin) { cr.rotation.y += dt; cr.position.y = 1.7 + Math.sin(T * 2) * .15; } }
export function decorate(i, g, K) {
  const { pz, pole, blob, glow, slab, put, cylU, LM, boxU, octU, tree, flowerBed, rock, bush, rr, reg, tallReg, after0 } = K;
  if (i === 0) { // 醬油工廠
    for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4 + .3, x = Math.cos(t) * 5.1, z = Math.sin(t) * 5.1; pole(g, 0x4a2e1e, x, .45, z, .38, .9); reg(g, x, z, .55); pole(g, 0x7a5236, x, .95, z, .3, .1); pole(g, 0xd04a3a, x, 1.04, z, .1, .1); }
    slab(g, 0x5a3a28, 0, .05, 0, 1.6, .1, 1.6, { ry: .785 }); return;
  }
  if (i === 1) { // 公審員的直播攝影棚（後方）
    let [x, z] = pz(1, 11.2, -13); pole(g, 0x444b66, x, 1.6, z, .08, 3.2); reg(g, x, z, .35); const rl = glow(g, 0xffffff, new THREE.TorusGeometry(.8, .13, 8, 20), x, 3.3, z, 1, 1, 1); rl.rotation.x = .25;
    [x, z] = pz(1, 12.4, 9); const s = slab(g, 0x28324f, x, 1.9, z, 5.2, 2.8, .35); for (const dx of [-2, 0, 2]) reg(g, x + dx, z, 1.1); tallReg(g, s, x, z, 3.3, 3.2); tallReg(g, glow(g, 0x4ac8ff, boxU, x, 1.9, z + .2, 4.6, 2.3, .05), x, z, 3.3, 3.2);
    for (const o of [-22, 20]) { [x, z] = pz(1, 8.8, o); pole(g, 0x444b66, x, .7, z, .07, 1.4); reg(g, x, z, .6); const cb = slab(g, 0x30344a, x, 1.55, z, .7, .55, .9); cb.rotation.y = .3; put(cylU, LM(0xcfd6e6), g, x + .1, 1.55, z + .55, .22, .3, .22, { rx: Math.PI / 2 }); }
    for (let k = 0; k < 4; k++) { [x, z] = pz(1, 6.6 + (k % 2) * .8, -26 + k * 17); slab(g, [0xff6b8a, 0xffd24a, 0x6bd0ff, 0x9a7bff][k], x, .3, z, .8, .6, .8); reg(g, x, z, .55); }
    return;
  }
  if (i === 2) { // 小粉紅的粉紅花園
    let [x, z] = pz(2, 12.2, -14); tree(g, x, z, 0xff8fb8, 1.15); [x, z] = pz(2, 11.5, 15); tree(g, x, z, 0xff9cc4, .95);
    flowerBed(g, ...pz(2, 8.6, -14), [0xff6fa8, 0xffffff, 0xffd24a]); flowerBed(g, ...pz(2, 8.4, 15), [0xffffff, 0xff8fb8, 0xb08fff]); flowerBed(g, ...pz(2, 10.8, 0), [0xff6fa8, 0xffffff]);
    [x, z] = pz(2, 7.4, 0); pole(g, 0xffffff, x - 1.1, 1.1, z, .13, 2.2); pole(g, 0xffffff, x + 1.1, 1.1, z, .13, 2.2); reg(g, x - 1.1, z, .25); reg(g, x + 1.1, z, .25); glow(g, 0xffd0e4, new THREE.TorusGeometry(1.1, .1, 8, 18, Math.PI), x, 2.2, z, 1, 1, 1); return;
  }
  if (i === 3) { // 鼻毛怪的鼻毛森林
    for (let k = 0; k < 7; k++) {
      // 出生點在這區正中線上：鼻毛叢不能擋在中線，留一條路通往中央（布景規則：不能把人困住）
      const rad = rr(7, 12.2); let off = rr(-24, 24); const need = Math.asin(Math.min(1, 2.6 / rad)) * 180 / Math.PI; if (Math.abs(off) < need) off = (off < 0 ? -1 : 1) * need;
      const [x, z] = pz(3, rad, off); reg(g, x, z, 1.0); const n = 5; for (let b = 0; b < n; b++) { const h = rr(1.2, 2.4), bx = x + rr(-.6, .6), bz = z + rr(-.6, .6), tilt = rr(-.3, .3); pole(g, 0x1a1a1a, bx, h / 2, bz, .06, h, { rz: tilt }); blob(g, 0xe9c9a2, bx - Math.sin(tilt) * h / 2 * 1.0, h, bz, .14, 1); } blob(g, 0xe9c9a2, x, .15, z, .5, .35); }
    rock(g, ...pz(3, 8.2, 12), 1, 0x7fb98a); bush(g, ...pz(3, 11.8, -20)); bush(g, ...pz(3, 11, 22), 0x4aa84a, .8); return;
  }
  if (i === 4) { // 惡婆婆的傳統市場
    for (const o of [-19, 19]) {
      const [x, z] = pz(4, 11.2, o), st = new THREE.Group(); st.position.set(x, 0, z); st.rotation.y = Math.atan2(-x, -z); g.add(st); after0(() => tallReg(g, st, x, z, 2.9, 2.2));
      slab(st, 0x9a6a44, 0, .5, 0, 2.6, 1, 1.3); for (const sx of [-.8, .8]) reg(g, x + Math.cos(st.rotation.y) * sx, z - Math.sin(st.rotation.y) * sx, .9); for (const px of [-1.2, 1.2]) pole(st, 0x7a5232, px, 1.6, -.55, .07, 2.2);
      for (let k = 0; k < 5; k++) slab(st, k % 2 ? 0xffffff : (o < 0 ? 0xe5493a : 0xf2b53a), -1.2 + k * .6, 2.75 - .0, -.1, .6, .1, 1.5, { rx: -.25 });
      for (let k = 0; k < 5; k++) blob(st, [0xff6b4a, 0xffd24a, 0x7bd05a, 0xff9a4a, 0xd04a7a][k], -.9 + k * .45, 1.15, .1, .21, 1);
    }
    blob(g, 0xe5493a, ...(() => { const [x, z] = pz(4, 7.4, 0); return [x, .35, z]; })(), .45, .9); reg(g, ...pz(4, 7.4, 0), .45); for (let k = 0; k < 3; k++) { const [cx2, cz2] = pz(4, 11.6, -4 + k * 6); reg(g, cx2, cz2, .6); }
    for (let k = 0; k < 3; k++) slab(g, 0xd9b36a, ...(() => { const [x, z] = pz(4, 11.6, -4 + k * 6); return [x, .4, z]; })(), .8, .8, .8);
    bush(g, ...pz(4, 12, 24), 0x58bd4e, .8); return;
  }
  if (i === 5) { // 長輩的榕樹茶桌
    let [x, z] = pz(5, 12.4, -22); tree(g, x, z, 0x3f9a52, 1.0); reg(g, x, z, 1.5); for (let k = 0; k < 5; k++) pole(g, 0x7a5232, x + rr(-1.4, 1.4), 1.3, z + rr(-1, 1), .04, 1.6);
    [x, z] = pz(5, 8.6, 10); pole(g, 0xb9b9b9, x, .45, z, 1.2, .9); reg(g, x, z, 1.3); pole(g, 0xd9d9d9, x, .95, z, 1.25, .1);
    blob(g, 0x4a8a6a, x - .3, 1.3, z, .32, .85); pole(g, 0x4a8a6a, x + .1, 1.35, z, .05, .3, { rz: -1 }); slab(g, 0xe8d3a0, x + .5, 1.03, z + .35, .6, .04, .6);
    for (const [a, b] of [[-1.7, 0], [1.4, 1.2], [.2, -1.7]]) { pole(g, 0x8a6a44, x + a, .3, z + b, .38, .6); reg(g, x + a, z + b, .45); }
    bush(g, ...pz(5, 11.6, 22), 0x58bd4e); return;
  }
  if (i === 6) { // 法師的靈數神壇
    const [cx, cz] = pz(6, 9.2, 0), root = new THREE.Group(); root.position.set(cx, 0, cz); g.add(root);
    for (let k = 0; k < 9; k++) slab(root, k % 2 ? 0xb9a2ff : 0x7a55d8, (k % 3 - 1) * 1.25, .06, (Math.floor(k / 3) - 1) * 1.25, 1.15, .12, 1.15);
    const cr = glow(root, 0xd8f0ff, octU, 0, 1.7, 0, .5, .75, .5); spin.push(cr); reg(g, cx, cz, .5);   /* 飄在頭的高度，不能讓人穿過去 */
    for (const o of [-20, 20]) { const [x, z] = pz(6, 11, o); slab(g, 0x6a5a9a, x, 1.2, z, .7, 2.4, .7); reg(g, x, z, .55); glow(g, 0xffe36b, octU, x, 2.7, z, .3, .4, .3); }
    rock(g, ...pz(6, 7, -24), .8, 0xa896e8); bush(g, ...pz(6, 12.4, 10), 0x58bd4e, .8);
  }
}

/* ───────── 人偶 ───────── */
// 雞蛋花花瓣：橢圓，花瓣根部白色、往花瓣尖漸層成淺粉紅
const PETAL = (() => { const gg = new THREE.CircleGeometry(1, 20); gg.translate(0, 1, 0); gg.scale(0.1, 0.125, 1); const p = gg.attributes.position, col = [], a = new THREE.Color('#ffffff'), b = new THREE.Color('#ffa9c9'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const k = Math.min(1, p.getY(i) / 0.25); c.copy(a).lerp(b, Math.pow(k, 0.8)); col.push(c.r, c.g, c.b); } gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return gg; })();
const petalMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export const bodyCol = { soy: '#d9c9f5', judge: '#b3d4f2', pinky: '#ffb0cf', nose: '#c9eab0', grandma: '#f4b8a8', elder: '#f6dc9a', mage: '#f8cfd9' };
// 每個角色的招牌配件與固定姿勢（D：共用的人偶零件與工具）
export function dress(id, D) {
  const { g, arms, mesh, lam, inkMat, smile, brow, armPose, ud, dotGeo, robeGeo, coneU, boxU, band } = D;
  if (id === 'soy') {   // 打醬油：頭頂迷你醬油瓶蓋、身上掛古早味醬油壺、一臉事不關己（嘴巴一條線）
    smile.visible = false; mesh(new THREE.BoxGeometry(0.14, 0.024, 0.02), inkMat, 0, 0.87, 0.5);
    const fl = new THREE.Group(); fl.position.set(0.25 + 0.019, 1.3 + 0.041, 0.3 + 0.022); fl.rotation.set(-0.45, 0.25, -0.3); g.add(fl);   // 頭上一朵淺粉紅雞蛋花：花心白、往外漸層成粉紅；沿頭頂表面往外推一點，花瓣才不會陷進頭裡
    for (let i = 0; i < 5; i++) { const pt = new THREE.Mesh(PETAL, petalMat); pt.rotation.set(0, 0, i * 1.2566); pt.rotateY(0.28); pt.position.z = i * 0.004; fl.add(pt); }
    mesh(dotGeo, lam('#ffffff'), 0, 0, 0.03, fl).scale.set(0.045, 0.045, 0.025);
    const jug = new THREE.Group(); jug.position.set(0.38, 0.38, 0.12); jug.rotation.z = -0.2; g.add(jug);
    mesh(new THREE.SphereGeometry(0.15, 14, 10), lam('#3a2216'), 0, 0, 0, jug).scale.set(1, 1.2, 1); mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), lam('#3a2216'), 0, 0.2, 0, jug);
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10), lam('#c0392b'), 0, 0.27, 0, jug); mesh(new THREE.BoxGeometry(0.14, 0.12, 0.02), lam('#fff0c0'), 0, 0, 0.14, jug);
    band(0.62, 0.02, lam('#8a5a3c'), 0.68, Math.PI / 2);   // 斜背帶，貼著身體
  }
  if (id === 'judge') {   // 公審員：厚底黑框眼鏡、右手大聲公
    for (const sx of [-1, 1]) mesh(new THREE.TorusGeometry(0.1, 0.028, 8, 16), inkMat, sx * 0.15, 0.99, 0.5).rotation.y = sx * 0.3;
    mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), inkMat, 0, 1.01, 0.52); brow(0.15);
    armPose(1, -1.3, 0.25);
    // 大聲公（照實物）：白色喇叭口＋深灰橡膠邊、裡面藍色喇叭芯、白色機身＋藍色後蓋、下方藍色槍型握把
    // 這個群組掛在右手末端：本地 -y＝喇叭口朝前，本地 -z＝朝下（握把方向）
    const mg = new THREE.Group(); mg.position.set(0, -0.26, 0.1); arms[1].add(mg);
    const mW = lam('#f4f6f8'), mB = lam('#2f63d8'), mIn = lam('#d6dbe2', { side: THREE.BackSide }), mRim = lam('#3a3f48');
    mesh(new THREE.CylinderGeometry(0.075, 0.2, 0.24, 20, 1, true), mW, 0, -0.2, 0, mg);   // 喇叭口外側
    mesh(new THREE.CylinderGeometry(0.073, 0.195, 0.235, 20, 1, true), mIn, 0, -0.2, 0, mg);   // 喇叭口內側（淺灰）
    mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 24), mRim, 0, -0.32, 0, mg).rotation.x = Math.PI / 2;   // 橡膠邊
    mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.07, 14), mB, 0, -0.12, 0, mg);   // 藍色喇叭芯
    mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 16), mW, 0, -0.02, 0, mg);   // 白色機身
    mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.07, 16), mB, 0, 0.08, 0, mg);   // 藍色後蓋
    const gr = mesh(new THREE.BoxGeometry(0.06, 0.07, 0.17), mB, 0, 0.03, -0.13, mg); gr.rotation.x = -0.35;   // 握把
    mesh(new THREE.BoxGeometry(0.03, 0.035, 0.05), mB, 0, -0.035, -0.08, mg);   // 扳機
  }
  if (id === 'pinky') {   // 小粉紅：全身粉嫩、頭上小花＋光環
    const hairM = lam('#3b2a26');   // 男生：短刺蝟頭、粗眉毛、藍色領結
    const cap = mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hairM, 0, 1.12, -0.06); cap.scale.set(0.5, 0.36, 0.5); cap.rotation.x = -0.32;
    for (const [x, z, rz, rx] of [[-0.2, 0.18, 0.7, 0.5], [-0.07, 0.24, 0.25, 0.7], [0.07, 0.24, -0.25, 0.7], [0.2, 0.18, -0.7, 0.5], [-0.12, -0.02, 0.4, -0.2], [0.12, -0.02, -0.4, -0.2], [0, 0.08, 0, 0.2]]) { const sp = mesh(coneU, hairM, x, 1.47 - Math.abs(x) * 0.35, z); sp.scale.set(0.1, 0.26, 0.1); sp.rotation.set(rx, 0, rz); }
    for (const sx of [-1, 1]) { const b = mesh(boxU, hairM, sx * 0.15, 1.11, 0.47); b.scale.set(0.15, 0.045, 0.03); b.rotation.set(0, sx * 0.3, sx * -0.08); }
    for (const sx of [-1, 1]) { const w = mesh(coneU, lam('#3b6fd8'), sx * 0.075, 0.62, 0.41); w.scale.set(0.06, 0.1, 0.03); w.rotation.z = sx * Math.PI / 2; }
    mesh(dotGeo, lam('#2c55b0'), 0, 0.62, 0.43).scale.set(0.035, 0.035, 0.025);
    const halo = mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffe36b' }), 0, 1.74, 0); halo.rotation.x = Math.PI / 2; ud.halo = halo;
  }
  if (id === 'nose') {   // 鼻毛怪：淺綠膚色、鼻子＋兩撮會飄的長鼻毛
    mesh(dotGeo, lam('#b4dc96'), 0, 0.92, 0.5).scale.set(0.09, 0.08, 0.08);
    ud.hairs = [-1, 1].map(sx => { const h = new THREE.Group(); h.position.set(sx * 0.04, 0.87, 0.55); g.add(h); mesh(new THREE.CylinderGeometry(0.014, 0.008, 0.34, 5), inkMat, 0, -0.16, 0, h); h.rotation.set(0.4, 0, sx * 0.35); h.userData.sx = sx; return h; });
  }
  if (id === 'grandma') {   // 惡婆婆：捲捲頭＋髮捲、皺眉、雙手插腰
    const hair = lam('#5a4a52');
    mesh(new THREE.SphereGeometry(0.47, 24, 12, 0, Math.PI * 2, 0, 1.15), hair, 0, 0.96, -0.02);   // 頭頂先鋪一層髮底，捲子之間不會露出頭皮
    for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2, r = 0.42; mesh(dotGeo, hair, Math.cos(a) * r, 1.2 + (k % 2) * 0.04, Math.sin(a) * r - 0.04).scale.setScalar(0.15); }   // 外圈一圈捲子
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + .4, r = 0.26; mesh(dotGeo, hair, Math.cos(a) * r, 1.36, Math.sin(a) * r - 0.04).scale.setScalar(0.15); }   // 內圈
    mesh(dotGeo, hair, 0, 1.45, -0.04).scale.setScalar(0.15);   // 頭頂正中央
    for (const x of [-0.16, 0.16]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), lam('#ff9ac4'), x, 1.32, 0.3).rotation.z = Math.PI / 2;
    brow(0.35);
    armPose(0, 0, -1.9); armPose(1, 0, 1.9); ud.tipToe = true;
  }
  if (id === 'elder') {   // 長輩：花襯衫、遮陽帽、雙手背在身後
    const shirt = lam('#e5493a');
    mesh(robeGeo, shirt, 0, 0, 0); for (let k = 0; k < 12; k++) { const a = k * 0.52 + 0.2, y = 0.16 + (k % 3) * 0.13; mesh(dotGeo, lam(k % 2 ? '#ffffff' : '#ffd24a'), Math.sin(a) * (0.43 - y * 0.18), y, Math.cos(a) * (0.43 - y * 0.18)).scale.setScalar(0.045); }
    for (const a of arms) mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.2, 12), shirt, 0, -0.1, 0, a);
    mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.035, 28), lam('#f5e8b8'), 0, 1.24, 0); mesh(dotGeo, lam('#f5e8b8'), 0, 1.25, 0).scale.set(0.43, 0.3, 0.43); mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.07, 24), lam('#6a5a3a'), 0, 1.27, 0);
    brow(0.18, 1.12);
    armPose(0, 0.9, -0.5); armPose(1, 0.9, 0.5);
  }
  if (id === 'mage') {   // 法師＝生命靈數講師：照搬群島上的妙麗裝扮（蓬蓬棕色捲髮、黑袍、紅金領帶與圍巾、右手魔杖）
    const hair = lam('#7a4b30'), robe = lam('#24232b'), red = lam('#9b1c1f'), gold = lam('#e8b53a'), white = lam('#ffffff');
    mesh(new THREE.SphereGeometry(0.55, 28, 16, 0, Math.PI * 2, 0, 1.75), hair, 0, 0.97, -0.02).rotation.x = -0.6;
    for (const [x, y, z, sx, sy, rz] of [[-0.25, 1.17, 0.38, 0.2, 0.1, 0.5], [-0.03, 1.22, 0.44, 0.22, 0.09, 0.32], [0.2, 1.21, 0.41, 0.17, 0.09, 0.15], [0.36, 1.12, 0.3, 0.12, 0.13, -0.5]]) { const b = mesh(dotGeo, hair, x, y, z); b.scale.set(sx, sy, 0.1); b.rotation.z = rz; }
    for (const sx of [-1, 1]) for (const [z, n] of [[0.14, 3], [-0.14, 4]]) for (let k = 0; k < n; k++) { const lock = mesh(dotGeo, hair, sx * (0.46 + k * 0.035 + (k % 2) * 0.03), 0.98 - k * 0.15, z - k * 0.02); lock.scale.set(0.15, 0.19, 0.15); lock.rotation.z = sx * (k % 2 ? -0.25 : 0.15); }
    for (const x of [-0.26, 0, 0.26]) for (let k = 0; k < 4; k++) mesh(dotGeo, hair, x * (1 + k * 0.12) + (k % 2) * 0.03, 0.96 - k * 0.15, -0.4 + k * 0.01).scale.set(0.19, 0.19, 0.14);
    mesh(robeGeo, robe, 0, 0, 0);
    for (const a of arms) mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.26, 12), robe, 0, -0.16, 0, a);
    for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.1, 0.24, 0.03), white, sx * 0.07, 0.47, 0.33).rotation.z = sx * 0.45;
    mesh(new THREE.BoxGeometry(0.07, 0.24, 0.03), red, 0, 0.42, 0.35); for (const y of [0.36, 0.46]) mesh(new THREE.BoxGeometry(0.075, 0.025, 0.035), gold, 0, y, 0.355);
    mesh(new THREE.BoxGeometry(0.1, 0.12, 0.02), red, -0.2, 0.42, 0.33).rotation.y = -0.4; mesh(dotGeo, gold, -0.2, 0.43, 0.345).scale.set(0.03, 0.035, 0.01);
    band(0.6, 0.065, red);
    for (const [x, z, rz] of [[0.14, 0.33, 0.15], [0.26, 0.28, 0.3]]) { const end = new THREE.Group(); end.position.set(x, 0.42, z); end.rotation.z = rz; g.add(end); mesh(new THREE.BoxGeometry(0.1, 0.3, 0.04), red, 0, 0, 0, end); for (const y of [-0.06, 0.06]) mesh(new THREE.BoxGeometry(0.105, 0.035, 0.045), gold, 0, y, 0, end); }
    const wand = new THREE.Group(); wand.position.set(0, -0.3, 0.04); wand.rotation.x = -1.2; arms[1].add(wand);
    mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.42, 6), gold, 0, -0.2, 0, wand); ud.spark = mesh(dotGeo, new THREE.MeshBasicMaterial({ color: '#fff3a8' }), 0, -0.42, 0, wand); ud.spark.scale.setScalar(0.05);
    armPose(1, -0.5, 0.6);
  }
}
// 配件的待機小動作
export function pose(u, walk, t) {
  if (u.tipToe) {   // 惡婆婆踮腳比高：身體往上拉、腳伸直墊起來、下巴抬高（俯視對方）
    const e = u.tip ? performance.now() / 1000 - u.tip : 9, k = e < .1 ? e / .1 : e < .5 ? 1 : e < .65 ? 1 - (e - .5) / .15 : 0, lift = .11 * k;
    u.g.rotation.order = 'YXZ'; u.g.rotation.y = Math.PI / 2 * k; u.g.rotation.x = -.12 * k;   // 側身、下巴抬高
    u.g.position.y += lift; u.legs.forEach(h => h.scale.y = 1 + lift / u.g.scale.y / .3);   // 只踮一點點，腳尖還踩在地上
  }
  if (u.hairs) u.hairs.forEach(h => { h.rotation.z = h.userData.sx * 0.35 + Math.sin(t * 9 + h.userData.sx) * 0.25; h.rotation.x = 0.4 + (walk ? 0.4 : 0); });
  if (u.halo) u.halo.position.y = 1.74 + Math.sin(t * 3) * 0.03;
  if (u.spark) u.spark.scale.setScalar(0.05 + Math.sin(t * 8) * 0.015);
}

/* ───────── 選角說明 ───────── */
// 招式表（？說明裡的「招式表」）：每個角色 [普攻說明, 大招說明]，跟著規則改
export const moves = {
  soy: ['往前潑出一整片醬油，被潑到的人變慢、眼前一片黑。', '醬油海嘯從中間往外淹沒全場，沖到的人腳底打滑、看不清楚。'],
  judge: ['拿大聲公喊「這樣不公平！」，前方扇形內的人蹲地咬手指（暈眩）。', '指向最近的人，叫來一群白色人偶圍著他指指點點，嚇到發抖。'],
  pinky: ['瞬間移動貼到對方耳邊說悄悄話，讓他愣住；身邊沒人時就往前瞬移。', '全場的人都內疚到不由自主往外走。'],
  nose: ['直線射出鼻毛標槍，又快又遠，打中的人會暈一下。', '跳起來萬毛齊發，鼻毛暴雨砸向每個人和島上各處。'],
  grandma: ['快速貼到最近的人身旁，側身踮腳比高，「哼！」一聲把周圍的人震退。', '瞬移到最近的人面前逼問「誰比較像婆婆？」，讓他跪地說不出話。'],
  elder: ['搖頭「嘖嘖嘖」，前方的人被唸到變遲緩、往後退。', '掀起一道大海嘯橫掃整座島，把年輕人捲出場外。'],
  mage: ['射出一發星光，打中的人變成水晶球動不了。', '盯住最近的人，沒及時衝刺閃開就會被冰凍，接著碎裂重擊。'],
};
export const desc = {
  soy: '一臉事不關己的呆萌。潑醬油讓人變慢又看不清，大招醬油海嘯淹沒全場。',
  judge: '佔領道德制高點。一指讓人蹲地咬手指，大招叫來一群白色人偶把人團團圍住，指指點點，嚇到發抖。',
  pinky: '看似無害的粉紅微笑。瞬間移動貼耳情勒，大招讓全場內疚往外走。',
  nose: '鼻毛是標槍。直線快速投擲，大招萬毛齊發，鼻毛暴雨覆蓋全場。',
  grandma: '雙手插腰，威壓十足。踮腳震退對手，大招逼問誰比較像婆婆，讓人跪下。',
  elder: '背著手開始說教。搖頭讓人變遲緩，大招掀起海嘯把年輕人捲出場外。',
  mage: '生命靈數講師。一發星光把人變成水晶球，大招看破紅塵，冰凍後碎裂。'
};

/* ───────── 大招特效（sim.js 用 emit 丟出代號；K：共用的特效工具） ───────── */
export function makeFx(K) {
  const { G, S, HEXV, scene, rnd, ground, addFx, discFx, burst, sphG, boxGeo, personGeo, legGeo, limbGeo, dotGeo, inkMat } = K;
  // 大招的純畫面部分（房主和其他人的畫面都用同一份）；傷害判定只在房主那邊另外接上
  function fxNoseRain(...flat) {
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const x = flat[i], z = flat[i + 1]; discFx(x, z, 2.6, 0x111111, 1.4, .55);
      const h = new THREE.Mesh(new THREE.CylinderGeometry(.15, .15, 6, 8), new THREE.MeshLambertMaterial({ color: 0x111111 })); h.position.set(x, 14, z);
      addFx(h, 1.4, (f, k) => { h.position.y = 14 - Math.min(1, k * 1.15) * 12; });
    }
  }
  function fxSoyWave() {
    const w = discFx(0, 0, 1, 0x1f0f08, 3.2, .75), f = G.fx[G.fx.length - 1];
    f.upd = (ff, k) => { const r = Math.min(1, k * 1.25) * 18 * S; ff.r = r; w.scale.set(r, r, 1); w.material.opacity = .75 * (1 - Math.max(0, k - .7) / .3); }; f.r = 0; return f;
  }
  const soyMat = new THREE.MeshLambertMaterial({ color: 0x3a1a0c, emissive: 0x1a0904 });
  function fxSoySplash(x0, z0, dx, dz) {
    const px = -dz, pz = dx, sx = x0 + dx * .9, sz = z0 + dz * .9;
    for (let k = 0; k < 16; k++) {   // 醬油滴：往前呈扇形噴出、有重力，落地變一小灘
      const m = new THREE.Mesh(sphG, soyMat); const r = rnd(.09, .2); m.scale.set(r, r, r * 1.8); m.position.set(sx, 1.25, sz);
      const sp = rnd(7, 13), side = rnd(-1, 1) * 3.2; let vx = dx * sp + px * side, vz = dz * sp + pz * side, vy = rnd(1.5, 4.5), y = 1.25, landed = false;
      m.rotation.y = Math.atan2(vx, vz);
      addFx(m, .9, (f, kk) => {
        if (landed) return; const dt = 1 / 60; vy -= 25 * dt; m.position.x += vx * dt; m.position.z += vz * dt; y += vy * dt; m.position.y = y; m.rotation.x = -Math.atan2(vy, Math.hypot(vx, vz));
        if (y <= .08) { landed = true; m.visible = false; if (ground(m.position.x, m.position.z)) discFx(m.position.x, m.position.z, r * rnd(2.5, 4), 0x2a1408, 2.2, .75); }
      });
    }
    const m = new THREE.Mesh(sphG, soyMat); m.position.set(sx, 1.2, sz); m.rotation.y = Math.atan2(dx, dz);   // 出手那一瞬間的一大片醬油
    addFx(m, .25, (f, kk) => { m.scale.set(.3 + kk * .9, .12, .4 + kk * 1.6); m.position.set(sx + dx * kk * 2.2, 1.2 - kk * .5, sz + dz * kk * 2.2); });
    discFx(x0 + dx * 4.2, z0 + dz * 4.2, 1.4, 0x2a1408, 2.4, .6);
  }
  function fxSoyHit(x, z) { for (let k = 0; k < 8; k++) { const a = rnd(0, 6.28); discFx(x + Math.cos(a) * rnd(.3, 1.2), z + Math.sin(a) * rnd(.3, 1.2), rnd(.25, .5), 0x2a1408, 2, .7); } burst(x, z, 0x3a1a0c, 8, 1.2, 4); }
  // 公審員大招：一群白色人偶從地面冒出來把人團團圍住，伸手指指點點，嘴巴冒出亂碼罵人的話，飄上去慢慢消失
  const mobMat = new THREE.MeshLambertMaterial({ color: 0xf6f6f2, emissive: 0x222222 }), mobLine = new THREE.MeshBasicMaterial({ color: 0x8a8f99, side: THREE.BackSide }), mobMouth = new THREE.MeshBasicMaterial({ color: 0x3a2228 });
  const MOB_SYM = '#@$%&*!?~^×＃！？', MOB_COL = ['#2b2b33', '#c8283a', '#3a4a8a', '#5a5a66'];
  function mobWord(x, y, z) {
    let t = ''; const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) t += MOB_SYM[Math.floor(Math.random() * MOB_SYM.length)];
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const g = cv.getContext('2d');
    g.font = '900 64px "Noto Sans TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 12; g.strokeStyle = '#fff'; g.strokeText(t, 128, 50); g.fillStyle = MOB_COL[Math.floor(Math.random() * MOB_COL.length)]; g.fillText(t, 128, 50);
    const tex = new THREE.CanvasTexture(cv), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const w = rnd(1.3, 1.8); sp.scale.set(w * 2.6, w, 1); sp.position.set(x, y, z); sp.renderOrder = 5; const dx = rnd(-.3, .3);
    addFx(sp, 1.6, (f, k) => { sp.position.set(x + dx * k, y + k * 1.3, z); sp.material.opacity = k < .12 ? k / .12 : 1 - Math.pow((k - .12) / .88, 1.6); if (k >= 1) { tex.dispose(); sp.material.dispose(); } });
  }
  function mobDoll() {   // 跟角色同一個 Q 版人偶身形、同樣大小，只是全白、沒有臉紅、嘴巴張開
    const root = new THREE.Group(), body = new THREE.Group(), g = new THREE.Group(); root.add(body); body.add(g); g.scale.setScalar(1.45);
    const mesh = (geo, m, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    mesh(personGeo, mobMat, 0, 0, 0);
    const ol = mesh(personGeo, mobLine, 0, -0.01, 0); ol.scale.set(1.05, 1.03, 1.05); ol.castShadow = false;
    for (const sx of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(sx * 0.15, 0.26, 0.02); g.add(hip); mesh(legGeo, mobMat, 0, -0.13, 0, hip).rotation.z = sx * 0.2; }
    for (const sx of [-1, 1]) { const e = mesh(dotGeo, inkMat, sx * 0.15, 1.0, 0.48); e.scale.set(0.05, 0.06, 0.03); e.rotation.y = sx * 0.3; }
    for (const sx of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.13, 0.03, 0.02), inkMat, sx * 0.15, 1.1, 0.47); b.rotation.set(0, sx * 0.3, -sx * 0.35); }   // 皺眉
    const mouth = mesh(dotGeo, mobMouth, 0, 0.86, 0.5); mouth.scale.set(0.08, 0.06, 0.03);
    const point = new THREE.Group(); point.position.set(0.3, 0.52, 0.02); g.add(point);   // 右手往前伸直、食指指著人
    mesh(limbGeo, mobMat, 0, -0.14, 0, point); mesh(new THREE.CapsuleGeometry(0.035, 0.1, 3, 8), mobMat, 0, -0.32, 0, point);
    const hip = new THREE.Group(); hip.position.set(-0.3, 0.52, 0); hip.rotation.set(0.2, 0, -0.4); g.add(hip); mesh(limbGeo, mobMat, 0, -0.14, 0, hip);   // 左手插腰
    return { root, body, point, mouth };
  }
  function fxCams(x, z) {
    const N = 6, L = 3.6, a0 = rnd(0, 6.28);
    for (let k = 0; k < N; k++) {
      const a = a0 + k * 6.283 / N + rnd(-.12, .12), r = rnd(2.2, 2.6), cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
      const d = mobDoll(), g = d.root; g.position.set(cx, 0, cz); g.rotation.y = Math.atan2(x - cx, z - cz);
      const delay = k * .08, ph = rnd(0, 6.28), sp = rnd(9, 13); let next = delay + rnd(.2, .5);
      addFx(g, L, (f, kk) => {
        const t = kk * L, e = Math.min(1, Math.max(0, (t - delay) / .3)), out = Math.min(1, Math.max(0, (L - t) / .35));
        const q = e - 1, s = (1 + 2.7 * q * q * q + 1.7 * q * q) * out;   // 從地上冒出來彈一下、最後縮回去
        g.scale.setScalar(Math.max(.001, s)); g.position.y = (1 - e) * -.8;
        const j = Math.sin(t * sp + ph);
        d.point.rotation.set(-1.45 + j * .25, 0, -.12);   // 手指一戳一戳
        d.body.rotation.x = .1 + Math.max(0, j) * .1; d.body.rotation.y = Math.sin(t * 2 + ph) * .12; d.body.position.y = Math.abs(Math.sin(t * 7 + ph)) * .06;
        d.mouth.scale.y = .03 + Math.abs(Math.sin(t * 18 + ph)) * .06;   // 嘴巴念個不停
        if (t > next && out > .5 && e >= 1) { next = t + rnd(.45, .8); mobWord(cx + rnd(-.2, .2), 2.4, cz + rnd(-.2, .2)); }
      });
    }
  }
  function fxElderWave(dx, dz) {
    const m = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: .55 })); const WL = HEXV * 2 + 16; m.scale.set(3, 2.4, WL); m.rotation.y = Math.atan2(dx, dz);
    addFx(m, 3, (f, k) => { const p = -WL / 2 + k * WL; f.p = p; m.position.set(dx * p, 1.1, dz * p); m.material.opacity = .55 * (1 - Math.max(0, k - .8) / .2); });
    const f = G.fx[G.fx.length - 1]; f.p = -WL / 2; return f;
  }
  // 公審員普通招：大聲公的聲波，畫成手機 Wi-Fi 圖示的樣子——出口一個小圓點，外面小、中、大三道一樣粗、圓頭的弧線
  // 由近到遠依序冒出，再由近到遠依序消失
  const WIFI = .7;   // 弧線左右各張開 0.7 弧度（約 40 度）
  const wifiMat = (col) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  function wifiPart(geo, x, z, ang, col, on, off, life, extra) {
    const g = new THREE.Group(), mat = wifiMat(col); g.position.set(x, 1.05, z); g.rotation.y = ang;
    for (const [gg, px, pz] of geo) { const m = new THREE.Mesh(gg, mat); m.rotation.x = -Math.PI / 2; m.position.set(px, 0, pz); g.add(m); }
    addFx(g, life, (f, k) => { const s = k * life; if (s < on) return; const p = Math.min(1, (s - on) / .06); mat.opacity = s < off ? .95 * p : .95 * Math.max(0, 1 - (s - off) / .12); });
    if (extra) extra(g);
  }
  function fxMegaphone(x, z, fx, fz, L) {
    // 比例照手機圖示：弧線粗細＝空隙寬度（T），小圓點半徑 0.6T；圓點、空隙、弧線…一路排到攻擊距離
    const T = (L - .5) / 6.6, D0 = .6 * T, ang = Math.atan2(-fz, fx), ox = x + fx * .5, oz = z + fz * .5, cap = new THREE.CircleGeometry(T / 2, 14), THICK = T;
    const life = .2 + .3 + .12 + .1;
    wifiPart([[new THREE.CircleGeometry(D0, 16), 0, 0]], ox, oz, ang, 0x5aa8ff, 0, .3, life);   // 出口的小圓點
    for (let n = 0; n < 3; n++) {
      const R = D0 + (n + 1) * 2 * T, on = .1 + n * .1, off = on + .3, mid = R - THICK / 2;
      const arc = new THREE.RingGeometry(R - THICK, R, 32, 1, -WIFI, WIFI * 2);
      // 圓頭：弧線兩端各補一個半圓（在群組座標裡，x 是前方、z 是側邊）
      const geo = [[arc, 0, 0], [cap, Math.cos(WIFI) * mid, Math.sin(WIFI) * mid], [cap, Math.cos(WIFI) * mid, -Math.sin(WIFI) * mid]];
      wifiPart(geo, ox, oz, ang, n === 1 ? 0xffffff : 0x5aa8ff, on, off, on + .3 + .12);
    }
  }
  function fxTiptoe(i) { const c = G.chars[i]; if (c && c.mesh) c.mesh.userData.tip = performance.now() / 1000; }
  return { gt: fxTiptoe, jw: fxMegaphone, nu: fxNoseRain, sw: fxSoyWave, ss: fxSoySplash, sh: fxSoyHit, jc: fxCams, ew: fxElderWave };
}
