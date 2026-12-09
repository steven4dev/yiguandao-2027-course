/* 角色包：基本款的畫面（人偶配件、七區布景、招式特效、選角說明）
   規則在同資料夾的 rules.js；共用的人偶身形、島嶼、特效工具在 ../../index.html */
import * as THREE from 'three';
import { CR0 } from '../../sim.js?v=71';
import { boomPath, bigBoomPath } from './rules.js?v=71';

/* ───────── 島嶼 ───────── */
// 0 道場擂台、1 竹林、2 摔角場、3 冰原、4 大草原、5 城堡、6 火山口
export const zoneCol = [0xd8a874, 0x5f9e4a, 0xe0962a, 0xbfe8ff, 0xc8d860, 0x9aa6bc, 0xd9643a];
export const zoneMix = i => i === 3 ? .55 : i === 6 ? .35 : .25;
export const centerTop = 0xe8c48a;   // 中央：道場的木地板
export const centerRock = 0xb9a07a;
export const scatterTint = [0xc9a06a, 0x4f9a3e, 0x58bd4e, 0xd8f2ff, 0x7cbf3a, 0x58bd4e, 0x8a6a4a];
export const scatterTree = i => i === 3 ? 0xd8f2ff : i === 6 ? 0x8a6a4a : 0x58bd4e;
// 中央擂台：木地板＋紅白邊線
export function centerFloor(mesh, top, K) {
  const { boxU } = K;
  for (let k = -9; k <= 9; k++) { const w = 2 * Math.sqrt(Math.max(0, (CR0 - .1) ** 2 - (k * 1.2 + .6) ** 2)); if (w < .5) continue; const ln = new THREE.Mesh(boxU, new THREE.MeshLambertMaterial({ color: 0xc99a62 })); ln.scale.set(w, .02, .09); ln.position.set(0, top + .02, k * 1.2 + .6); mesh.add(ln); }
  for (const [r0, r1, c] of [[CR0 - .55, CR0 - .3, 0xd62828], [CR0 - .3, CR0 - .15, 0xffffff]]) { const rg = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshLambertMaterial({ color: c })); rg.rotation.x = -Math.PI / 2; rg.position.y = top + .03; mesh.add(rg); }
}
export const spin = [];   // 會自己動的布景（火山口的岩漿泡泡）
export function tick(T, dt) { for (const [b, k] of spin) { b.position.y = .25 + Math.abs(Math.sin(T * 2 + k)) * .35; b.scale.setScalar(.25 + Math.abs(Math.sin(T * 2 + k)) * .12); } }
// 每區的布景：出生點在該區中線（偏移 0）半徑約 9.5 的地方，中線上不放東西，留路通往中央
export function decorate(i, g, K) {
  const { pz, pole, blob, glow, slab, put, cylU, LM, boxU, octU, tree, rock, bush, palm, bamboo, rr, reg, tallReg } = K;
  if (i === 0) {   // 道場擂台：四角柱＋圍繩、正中央一個太極標記
    for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2 + Math.PI / 4, x = Math.cos(t) * 5.2, z = Math.sin(t) * 5.2; pole(g, 0xd62828, x, .93, z, .3, 1.86); reg(g, x, z, .45); pole(g, 0xffffff, x, 1.88, z, .34, .08); /* 柱子比人高（布景放大 1.6 倍，人高約 1.3），繩子拉在人頭上面 */ }
    for (let k = 0; k < 4; k++) { const t0 = k * Math.PI / 2 + Math.PI / 4, t1 = t0 + Math.PI / 2, x0 = Math.cos(t0) * 5.2, z0 = Math.sin(t0) * 5.2, x1 = Math.cos(t1) * 5.2, z1 = Math.sin(t1) * 5.2, L = Math.hypot(x1 - x0, z1 - z0);
      for (const y of [1.47, 1.72]) put(boxU, LM(y > 1.6 ? 0xffffff : 0xd62828), g, (x0 + x1) / 2, y, (z0 + z1) / 2, .06, .06, L, { ry: Math.atan2(x1 - x0, z1 - z0) }); }
    for (const [r, c, y] of [[1.2, 0xd62828, .07], [.95, 0xffffff, .075], [.7, 0xd62828, .08]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshLambertMaterial({ color: c })); m.rotation.x = -Math.PI / 2; m.position.y = y; g.add(m); }   // 正中央的道場標誌
    return;
  }
  if (i === 1) {   // 影忍的竹林：一叢叢竹子、石燈籠
    for (const [rad, off, s] of [[11.6, -20, 1.2], [12.2, 14, 1.3], [8.4, -24, 1], [7.2, 22, .9], [10.6, 30, 1.1], [12.6, -2, 1.2]]) { const [x, z] = pz(1, rad, off); bamboo(g, x, z, s); }
    for (const off of [-12, 12]) { const [x, z] = pz(1, 7.4, off); pole(g, 0x9a9a9a, x, .45, z, .14, .9); reg(g, x, z, .45); slab(g, 0xb0b0b0, x, 1.05, z, .6, .4, .6); glow(g, 0xffe08a, boxU, x, 1.05, z, .3, .25, .62); slab(g, 0x8a8a8a, x, 1.35, z, .85, .12, .85); }
    return;
  }
  if (i === 2) {   // 大力士的摔角場：輪胎堆、啞鈴、沙包
    for (const [rad, off] of [[11.4, -18], [11.8, 18]]) { const [x, z] = pz(2, rad, off); reg(g, x, z, 1.0); for (let k = 0; k < 3; k++) put(new THREE.TorusGeometry(.75, .3, 8, 18), LM(0x2a2a2a), g, x, .3 + k * .55, z, 1, 1, 1, { rx: Math.PI / 2 }); }
    for (const off of [-26, 26]) { const [x, z] = pz(2, 8, off); pole(g, 0x8a8a8a, x, .3, z, .07, 1.6, { rz: Math.PI / 2 }); for (const d of [-.8, .8]) put(cylU, LM(0x3a3a3a), g, x + d, .3, z, .35, .2, .35, { rz: Math.PI / 2 }); reg(g, x, z, .8); }
    { const [x, z] = pz(2, 12.6, 0); pole(g, 0x6a4a2a, x, 2, z, .08, 4); const bag = pole(g, 0xc8283a, x, 1.6, z + .1, .45, 1.6); reg(g, x, z, .6); tallReg(g, bag, x, z, 2.4, 1.2); }
    return;
  }
  if (i === 3) {   // 冰法師的冰原：冰晶柱、雪堆
    for (const [rad, off, s] of [[11.5, -16, 1.2], [12.2, 12, 1.4], [8.2, -26, .9], [8.6, 24, 1], [10.4, -34, .8]]) { const [x, z] = pz(3, rad, off); reg(g, x, z, .7 * s); for (let k = 0; k < 3; k++) { const c = put(octU, new THREE.MeshLambertMaterial({ color: k ? 0xbff4ff : 0x8fdcff, transparent: true, opacity: .85 }), g, x + (k - 1) * .45 * s, .9 * s, z + (k % 2) * .3, .35 * s, (1.2 - k * .2) * s, .35 * s); c.rotation.z = (k - 1) * .25; } }
    for (const [rad, off] of [[12.6, 2], [9.8, 34]]) { const [x, z] = pz(3, rad, off); blob(g, 0xffffff, x, .25, z, 1.1, .45); reg(g, x, z, .9); }
    return;
  }
  if (i === 4) {   // 回力鏢手的大草原：椰子樹、高草叢、標靶
    for (const [rad, off, s] of [[11.8, -18, 1.3], [12.2, 20, 1.4], [8.6, 30, 1.1]]) { const [x, z] = pz(4, rad, off); palm(g, x, z, s, rr(.2, .4)); }
    for (const [rad, off] of [[8.4, -24], [10.6, -34], [12.6, 2]]) { const [x, z] = pz(4, rad, off); bush(g, x, z, 0x9cc83a, 1.1); }
    { const [x, z] = pz(4, 7, 16); pole(g, 0x8a5a44, x, .6, z, .07, 1.2); reg(g, x, z, .5); for (const [r, c] of [[.6, 0xffffff], [.42, 0xd62828], [.24, 0xffffff], [.1, 0xd62828]]) put(cylU, LM(c), g, x, 1.4, z + .05 * (1 - r), r, .04, r, { rx: Math.PI / 2 }); }
    return;
  }
  if (i === 5) {   // 盾衛的城堡：石牆、小塔、旗子
    for (const [rad, off] of [[12, -16], [12, 16]]) { const [x, z] = pz(5, rad, off); const t = pole(g, 0x9aa6bc, x, 1.4, z, .9, 2.8); reg(g, x, z, 1.0); tallReg(g, t, x, z, 2.8, 1.8); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; slab(g, 0x8a96ac, x + Math.cos(a) * .75, 3, z + Math.sin(a) * .75, .35, .4, .35); } pole(g, 0x6a4a2a, x, 3.8, z, .04, 1.6); slab(g, 0xc8283a, x + .3, 4.2, z, .6, .4, .04); }
    for (const [rad, off] of [[8.4, -26], [8.6, 26]]) { const [x, z] = pz(5, rad, off); const w = slab(g, 0xa8b2c6, x, .6, z, 1.8, 1.2, .5, { ry: rr(-.5, .5) }); reg(g, x - .5, z, .5); reg(g, x + .5, z, .5); }
    return;
  }
  if (i === 6) {   // 炎拳的火山口：黑色岩石、岩漿池（不會擋路）、冒出來的岩漿泡泡
    for (const [rad, off, s] of [[11.6, -16, 1.2], [12.2, 16, 1.3], [8.4, -28, .9], [9.6, 30, 1]]) { const [x, z] = pz(6, rad, off); rock(g, x, z, s, 0x4a3a3a); }
    for (const [rad, off] of [[12.4, 0], [8.2, 14]]) { const [x, z] = pz(6, rad, off); const p = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), new THREE.MeshBasicMaterial({ color: 0xff7a1a })); p.rotation.x = -Math.PI / 2; p.position.set(x, .06, z); g.add(p);
      for (let k = 0; k < 2; k++) { const b = glow(g, 0xffc23a, new THREE.SphereGeometry(1, 10, 8), x + (k - .5) * .6, .3, z, .25, .25, .25); spin.push([b, k * 1.7 + rad]); } }
    return;
  }
}

/* ───────── 人偶 ───────── */
export const bodyCol = { fist: '#ffd9cf', ninja: '#d8d6f0', brute: '#fbe0b0', ice: '#cfeefc', boom: '#d6f2c8', shield: '#dbe4f2', fire: '#ffd8bf' };
function boomShape(p, s, mat) {
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); b.scale.set(.6 * s, .08 * s, .14 * s); b.position.set(sx * .2 * s, 0, -.12 * s); b.rotation.y = sx * .55; b.castShadow = true; p.add(b); }
  return p;
}
// 每個角色的招牌配件與固定姿勢（D：共用的人偶零件與工具）
const SHIELD_FACE = 1.2;   // 盾衛側身持盾：盾面朝左前方轉多少（弧度）；轉越多離大頭越遠
export function dress(id, D) {
  const { g, arms, mesh, lam, inkMat, smile, brow, armPose, ud, dotGeo, robeGeo, coneU, boxU, band } = D;
  const octU = new THREE.OctahedronGeometry(1), basic = (c, x = {}) => new THREE.MeshBasicMaterial({ color: c, ...x });
  ud.id = id; ud.smile = smile;
  // 出招臉：發招時笑臉換成張嘴大吼（影忍戴面罩，不換）
  if (id !== 'ninja') { const m = new THREE.Group(); m.position.set(0, .85, .47); m.rotation.x = -.15; m.visible = false; g.add(m); mesh(dotGeo, inkMat, 0, 0, 0, m).scale.set(.12, .1, .05); mesh(dotGeo, lam('#ff7a8a'), 0, -.04, .02, m).scale.set(.07, .04, .04); ud.mouth = m; }
  if (id === 'fist') {   // 熱血拳士：白色道服、黑帶、紅頭帶飄兩條尾巴
    const w = lam('#ffffff'); mesh(robeGeo, w, 0, 0, 0); for (const a of arms) mesh(new THREE.CylinderGeometry(.1, .15, .2, 12), w, 0, -.08, 0, a);
    mesh(new THREE.TorusGeometry(.35, .04, 6, 24), inkMat, 0, .4, 0).rotation.x = Math.PI / 2;
    band(1.24, .045, lam('#d62828'), -.12);   // 頭帶貼著頭繞一圈，前低後高
    ud.tails = [-1, 1].map(sx => { const t = mesh(boxU, lam('#d62828'), sx * .08, 1.27, -.48); t.scale.set(.07, .03, .34); t.rotation.y = sx * .35; return t; });
    brow(.2);
  }
  if (id === 'ninja') {   // 影忍：深色頭巾、遮住下半臉的面罩、紅圍巾、反手短刀
    const dk = lam('#34334f'); const cap = mesh(new THREE.SphereGeometry(.53, 24, 12, 0, Math.PI * 2, 0, 1.5), dk, 0, .96, -.02); cap.rotation.x = -.35;
    smile.visible = false; mesh(new THREE.SphereGeometry(.515, 24, 10, -1.25, 2.5, 1.7, .75), dk, 0, .96, 0);
    band(.62, .06, lam('#c8283a'));
    ud.tails = [mesh(boxU, lam('#c8283a'), -.15, .6, -.52)]; ud.tails[0].scale.set(.09, .04, .4);
    const k = new THREE.Group(); k.position.set(0, -.28, .02); arms[1].add(k); mesh(boxU, lam('#dfe6ee'), 0, -.12, 0, k).scale.set(.03, .26, .07); mesh(boxU, lam('#4a3020'), 0, .04, 0, k).scale.set(.05, .1, .05);
    brow(-.25);
  }
  if (id === 'brute') {   // 鐵拳大力士：摔角面具、冠軍金腰帶、怒眉、雙手握拳舉起；身形大一號
    g.scale.multiplyScalar(1.15);
    const mk = lam('#e0962a'); const cap = mesh(new THREE.SphereGeometry(.53, 24, 12, 0, Math.PI * 2, 0, 1.25), mk, 0, .95, 0); cap.rotation.x = -.25;
    mesh(boxU, lam('#ffffff'), 0, 1.33, .02).scale.set(.08, .1, .55);
    for (const sx of [-1, 1]) mesh(dotGeo, lam('#ffffff'), sx * .15, 1.0, .455).scale.set(.1, .12, .04);
    mesh(new THREE.TorusGeometry(.35, .075, 6, 24), lam('#f2c230'), 0, .36, 0).rotation.x = Math.PI / 2;
    mesh(boxU, lam('#f2c230'), 0, .37, .36).scale.set(.26, .18, .06); mesh(dotGeo, lam('#c8283a'), 0, .37, .4).scale.set(.06, .06, .02);
    brow(.4); armPose(0, -.4, -2.1); armPose(1, -.4, 2.1);
  }
  if (id === 'ice') {   // 冰晶法師：尖帽、淺藍法袍、冰晶法杖
    const bl = lam('#7cc8ec'); mesh(robeGeo, bl, 0, 0, 0);
    mesh(new THREE.CylinderGeometry(.62, .62, .04, 28), bl, 0, 1.22, 0); const h = mesh(coneU, bl, 0, 1.62, -.03); h.scale.set(.56, .92, .56); h.rotation.z = -.12;   // 帽子要比頭頂寬，否則頭會從帽子側面穿出來，看起來像破洞
    for (const a of arms) mesh(new THREE.CylinderGeometry(.1, .16, .24, 12), bl, 0, -.12, 0, a);
    const st = new THREE.Group(); st.position.set(.06, -.28, .1); st.rotation.set(.25, 0, -.85); arms[1].add(st);   // 法杖抵銷手臂的斜度，直立拿在身體外側
    mesh(new THREE.CylinderGeometry(.02, .025, .9, 6), lam('#e8f6ff'), 0, .1, 0, st); ud.gem = mesh(octU, basic('#bff4ff'), 0, .62, 0, st); ud.gem.scale.set(.09, .14, .09);
    armPose(1, -.25, .85);
  }
  if (id === 'boom') {   // 回力鏢手：反戴棒球帽、手上回力鏢
    const gr = lam('#58b947'); const cap = mesh(new THREE.SphereGeometry(.5, 24, 12, 0, Math.PI * 2, 0, 1.4), gr, 0, 1.0, 0); cap.rotation.x = .1;
    mesh(boxU, gr, 0, 1.12, -.5).scale.set(.42, .03, .3);
    const b = new THREE.Group(); b.position.set(0, -.3, .05); b.rotation.set(Math.PI / 2, 0, 0); arms[1].add(b); boomShape(b, .5, lam('#f2c230')); ud.hand = b;
    armPose(1, -.6, .7); smile.scale.set(1.4, 1.2, 1);
  }
  if (id === 'shield') {   // 盾衛：鋼盔＋紅冠、左手大塔盾
    const st = lam('#9fb0c8'); const cap = mesh(new THREE.SphereGeometry(.54, 24, 12, 0, Math.PI * 2, 0, 1.35), st, 0, .95, 0); cap.rotation.x = -.15;
    mesh(boxU, lam('#c8283a'), 0, 1.5, -.02).scale.set(.06, .2, .6);
    // 盾真的握在左手上（掛在手臂底下，跟著手走），手往外伸，盾面朝左前方，不會插進頭、也不會浮在空中
    armPose(0, -.25, -.65); arms[0].updateMatrix();
    const sh = new THREE.Group(), aq = arms[0].quaternion.clone().invert(), want = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -SHIELD_FACE, 0));
    sh.quaternion.copy(aq).multiply(want); sh.scale.setScalar(.85);
    const off = new THREE.Vector3(-Math.sin(SHIELD_FACE) * .06, .2, Math.cos(SHIELD_FACE) * .06).applyQuaternion(aq);   // 握把在盾背面偏下
    sh.position.set(0, -.31, 0).add(off); arms[0].add(sh); ud.shield = sh;
    mesh(boxU, lam('#6f86b0'), 0, 0, 0, sh).scale.set(.62, .95, .07); mesh(boxU, lam('#f2c230'), 0, 0, .04, sh).scale.set(.5, .83, .02); mesh(boxU, lam('#6f86b0'), 0, 0, .05, sh).scale.set(.44, .77, .02);
    mesh(octU, lam('#f2c230'), 0, .05, .07, sh).scale.set(.12, .16, .03);
    brow(.15);
  }
  if (id === 'fire') {   // 炎拳：火焰色刺刺頭、拳頭上燒著火
    const hr = lam('#ff6a1a'); const cap = mesh(new THREE.SphereGeometry(.52, 24, 12, 0, Math.PI * 2, 0, 1.3), hr, 0, .97, -.03); cap.rotation.x = -.3;
    for (const [x, z, rz, rx] of [[-.22, .1, .6, .3], [-.08, .2, .2, .5], [.08, .2, -.2, .5], [.22, .1, -.6, .3], [0, -.1, 0, -.3], [-.15, -.2, .4, -.5], [.15, -.2, -.4, -.5]]) { const s = mesh(coneU, hr, x, 1.42 - Math.abs(x) * .3, z); s.scale.set(.12, .32, .12); s.rotation.set(rx, 0, rz); }
    ud.flame = new THREE.Group(); ud.flame.position.set(0, -.3, 0); arms[1].add(ud.flame);
    for (const [c, s, y] of [[0xff7a1a, .14, .02], [0xffd23a, .08, 0]]) mesh(coneU, basic(c, { transparent: true, opacity: .9 }), 0, -.12 + y, 0, ud.flame).scale.set(s, .3, s);
    ud.flame.rotation.x = Math.PI; brow(.3);
  }
}
// 配件的待機小動作
// 出招時的姿勢（照打樣）：k＝普攻 0／大招 1，e＝出招後經過幾秒；回傳這個姿勢要維持幾秒
const ACT_LEN = { fist: [.5, .95], ninja: [.4, 1.1], brute: [.6, .9], ice: [.5, .8], boom: [1.1, 1.9], shield: [.45, .8], fire: [.5, 1.4] };
function actPose(u, k, e) {
  const A = (i, rx, rz) => u.arms[i].rotation.set(rx, 0, rz), id = u.id;
  if (id === 'fist') { if (!k) { if (e < .18) { A(0, .5, -.3); A(1, .5, .3); } else { A(0, -1.5, -.15); A(1, -1.5, .15); } } else { A(1, -3, .2); A(0, -.6, -1.2); if (e > .2 && e < .8) u.g.rotation.y = (e - .2) * 22; } }
  if (id === 'ninja') { if (!k) { if (e > .08) A(1, -1.2, 1.2); } else if (e > .6) A(1, -1.2, Math.floor(e * 9) % 2 ? -.3 : 1.3); }
  if (id === 'brute') { if (!k) { if (e < .35) { A(1, .9, .6); u.g.rotation.x = -.15; } else A(1, -1.6, .1); } else { if (e < .3) { A(0, -3, -.3); A(1, -3, .3); } else { A(0, -1.4, -.3); A(1, -1.4, .3); u.g.rotation.x = .25; } } }
  if (id === 'ice') A(1, k ? -2.8 : -1.4, .3);
  if (id === 'boom') { if (!k) A(1, e < .12 ? -1.5 : 0, e < .12 ? .3 : .9); else A(1, e < .15 ? -2.2 : -.6, .6); if (u.hand) u.hand.visible = e < .12; }
  if (id === 'shield') { if (!k) u.g.rotation.y = e < .1 ? e / .1 * .9 : e < .35 ? .9 : Math.max(0, .9 - (e - .35) / .2 * .9); if (k) A(1, -2.4, .4); }   // 盾擊：側身，用拿盾那一側撞過去
  if (id === 'fire') { if (!k) A(1, -1.6, .1); else if (e < .7) { A(0, -.4, -1.6); A(1, -2.6, .4); } else { A(0, -1.4, -.6); A(1, -1.4, .6); } }
}
export function pose(u, walk, t) {
  const now = performance.now() / 1000, a = u.act, e = a ? now - a.t0 : 9, on = a && e < ACT_LEN[u.id][a.k];
  u.g.rotation.y = 0; if (u.hand) u.hand.visible = true; 
  if (u.mouth) { u.mouth.visible = !!on; u.smile.visible = !on; }
  if (on) actPose(u, a.k, e); else if (a) u.act = null;
  if (u.tails) u.tails.forEach((x, i) => x.rotation.x = Math.sin(t * 7 + i) * .25 + (walk ? .3 : 0));
  if (u.flame) u.flame.scale.set(1 + Math.sin(t * 23) * .12, 1 + Math.sin(t * 17) * .2, 1);
  if (u.gem) u.gem.rotation.y = t * 2;
}

/* ───────── 選角說明 ───────── */
// 招式表（？說明裡的「招式表」）：每個角色 [普攻說明, 大招說明]，跟著規則改
export const moves = {
  fist: ['雙手一收一推，射出拖著速度線的氣功彈，射程遠、收招快，還會穿過去打中後面的人。', '衝上前捲著螺旋火焰垂直升空，起跳瞬間無敵，把貼臉的人打上天。'],
  ninja: ['往前短衝刺一刀，從背後砍中傷害加倍。', '目標腳下先亮紅圈預警，瞬移到他背後連斬，最後一刀擊飛。'],
  brute: ['蓄力後揮出重拳，蓄力時不會被打退、打暈，把人水平轟飛。', '一拳擊地，新月形能量刃貼地往前竄，打到的人腳下噴出光柱被掀上天。'],
  ice: ['在前方落下一陣冰錐，打中的人移動變慢。', '以自己為中心展開冰陣，範圍內全部凍住 1.4 秒（凍住時不會被擊飛）。'],
  boom: ['射出回力鏢再飛回手上，去程、回程都能打中。', '丟出巨大回力鏢繞場一圈，沿路的人全部打飛。'],
  shield: ['舉盾往前一撞把人撞暈，之後 1 秒內正面打來的攻擊全部擋掉。', '前方製造黑洞，把附近的人全吸到中心，再一口氣炸開。'],
  fire: ['一拳打出 4 團往前推進的火焰，一團比一團大；最後一團在地上燒一下，火還能把冰融掉。', '先讓火焰旋渦捲住全身，再往前炸出扇形烈焰大浪，把前方一片的人推出去。'],
};
export const desc = {
  fist: '均衡型・新手首選。遠可放氣功波消耗，近有無敵升空斬反殺，沒有明顯弱點。',
  ninja: '突進刺客型。速度最快，突刺從背後砍中傷害加倍；大招瞬移到人背後連斬。',
  brute: '力量型・近戰霸主。走得慢但重拳蓄力時不會被打退；大招地極波貼地竄出把人掀上天。',
  ice: '控場型。冰錐讓人變慢，大招冰凍領域把周圍的人全部凍住；怕被貼身。',
  boom: '遠程型。回力鏢飛出去還會飛回來，去回都能打；大招巨型回力鏢繞一大圈。',
  shield: '坦克型・防守反擊。盾擊時正面打不動；大招引力黑洞把人吸過來再炸開。',
  fire: '火焰型・中距離壓制。火焰拳一拳打出四團往前推進、越燒越大的火焰，最後一團會在地上燒一下，火還能把冰融掉；大招烈焰大波往前橫掃。'
};

/* ───────── 招式特效（sim.js 用 emit 丟出代號；K：共用的特效工具） ───────── */
let FX = null;   // makeFx 拿到的特效工具（飛行物的拖尾也要用）
const qShell = new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: .75 }), qCore = new THREE.MeshBasicMaterial({ color: 0xffffff }), qLine = [0x5cc8ff, 0xbff0ff].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8 }));
// 拳士的氣功波（照打樣）：拉長的藍色彈體、白色核心，後面拖 6 條速度線，一路掉光點
export function projMesh(col) {
  if (col !== 0x5cc8ff) return null;
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin); const sph = new THREE.SphereGeometry(1, 16, 12), box = new THREE.BoxGeometry(1, 1, 1);
  const shell = new THREE.Mesh(sph, qShell); shell.scale.set(.62, .62, .85); spin.add(shell); const core = new THREE.Mesh(sph, qCore); core.scale.set(.36, .36, .5); spin.add(core);
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(box, qLine[i % 2]); const a = i * 1.05; l.position.set(Math.cos(a) * .42, Math.sin(a) * .42, -.7 - (i % 3) * .25); l.scale.set(.05, .05, .9 + (i % 3) * .4); spin.add(l); }
  g.position.y = 1.3; g.userData.tick = m => { spin.rotation.z += .1; m.position.y = 1.3;
    if (FX && Math.random() < .7) { const p = new THREE.Mesh(FX.sphG, new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: .6 })); p.position.set(m.position.x + (Math.random() - .5) * .6, 1.3 + (Math.random() - .5) * .6, m.position.z + (Math.random() - .5) * .6); FX.addFx(p, .3, (f, k) => { p.scale.setScalar(.14 * (1 - k)); p.material.opacity = .6 * (1 - k); }); } };
  return g;
}
export function makeFx(K) {
  const { G, S, scene, rnd, ground, addFx, discFx, ringFx, burst, sphG, boxGeo } = K; FX = K;
  // 出招：人偶換姿勢、張嘴；拳士普攻先在手前聚一顆氣
  function fxAct(i, k) {
    const c = G.chars[i]; if (!c || !c.mesh) return; c.mesh.userData.act = { k, t0: performance.now() / 1000 };
    if (c.def.id === 'fist' && !k) { const m = new THREE.Mesh(sphG, basic(0x7fd8ff, { opacity: .8 })); addFx(m, .2, (f, kk) => { m.position.set(c.mesh.position.x + c.fx * .7, 1.3, c.mesh.position.z + c.fz * .7); m.scale.setScalar(.15 + kk * .3); }); }
  }
  // 殘影：複製一份人偶身體，半透明慢慢淡掉
  function ghost(c, col) {
    const u = c.mesh.userData, b = u.body.clone(); b.traverse(o => { if (o.isMesh) { o.material = basic(col, { opacity: .45 }); o.castShadow = false; } });
    b.position.copy(c.mesh.position); b.rotation.y = c.mesh.rotation.y; addFx(b, .4, (f, k) => b.traverse(o => { if (o.isMesh) o.material.opacity = .45 * (1 - k); }));
  }
  const basic = (c, x = {}) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, ...x });
  const coneG = new THREE.ConeGeometry(1, 1, 10), octG = new THREE.OctahedronGeometry(1);
  // 一道從地面往上衝的光柱
  function pillar(x, z, col, h = 7, life = .7, r = .9) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.25, 1, 20, 1, true), basic(col, { opacity: .85, side: THREE.DoubleSide })); m.position.set(x, 0, z);
    addFx(m, life, (f, k) => { const hh = Math.min(1, k * 4) * h; m.scale.set(1 + k * .6, hh, 1 + k * .6); m.position.y = hh / 2; m.material.opacity = .85 * (1 - k); });
  }
  // 一圈火舌
  function flames(x, z, n, r, life, hMax = 2.4) {
    for (let i = 0; i < n; i++) { const f = new THREE.Mesh(coneG, basic(i % 2 ? 0xffc23a : 0xff6a1a, { opacity: .95 })); const a = i * 6.28 / n + rnd(-.2, .2), rr = r * rnd(.6, 1.1); f.position.set(x + Math.cos(a) * rr, 0, z + Math.sin(a) * rr);
      addFx(f, life, (o, k) => { const h = Math.sin(Math.min(1, k * 1.2) * Math.PI) * (hMax * rnd(.7, 1)); f.scale.set(.28, Math.max(.05, h), .28); f.position.y = h / 2; f.material.opacity = .95 * (1 - k * .6); }); }
  }
  // 影忍突刺：身後拖一道殘影線＋前方一道白色刀光
  function fxNinjaSlash(x, z, fx, fz, i) {
    const c = G.chars[i]; if (c && c.mesh) { let n = 0; addFx(new THREE.Group(), .24, (f, k) => { if (k * 4 > n && n < 4) { n++; ghost(c, 0x5b5a8a); } }); }   // 衝刺途中留下一串殘影
    const m = new THREE.Mesh(boxGeo, basic(0x5b5a8a, { opacity: .5 })); m.scale.set(.5, 1.4, 2.6); m.position.set(x + fx * 1.3, 1, z + fz * 1.3); m.rotation.y = Math.atan2(fx, fz);
    addFx(m, .3, (f, k) => { m.material.opacity = .5 * (1 - k); });
    const s = new THREE.Mesh(new THREE.TorusGeometry(1.2, .08, 6, 24, Math.PI * .8), basic(0xffffff, { opacity: .95 })); s.position.set(x + fx * 2.4, 1.1, z + fz * 2.4); s.rotation.set(Math.PI / 2, 0, Math.atan2(fz, fx) + Math.PI * .6);
    addFx(s, .28, (f, k) => { s.material.opacity = .95 * (1 - k); s.scale.setScalar(1 + k * .4); });
  }
  // 大力士重拳打中：橘色衝擊圈
  function fxBruteHit(x, z) { ringFx(x, z, .5, 3, 0xffb347, .35, 1.2); burst(x, z, 0xffb347, 10, 1.2, 6); }
  // 冰錐：一圈淡藍預警，接著一陣冰錐從天上落下
  function fxIceCone(x, z) {
    discFx(x, z, 1.9, 0xbff4ff, .7, .45);
    for (let i = 0; i < 7; i++) { const sp = new THREE.Mesh(octG, new THREE.MeshLambertMaterial({ color: 0xbff4ff, transparent: true, opacity: .9 })); sp.scale.set(.16, .55, .16); const px = x + rnd(-1.3, 1.3), pz = z + rnd(-1.3, 1.3), d = .05 + i * .04; sp.position.set(px, 9, pz);
      addFx(sp, .7, (f, k) => { const s = Math.max(0, k * .7 - d) / .3; sp.position.y = Math.max(.4, 9 - s * 9); if (sp.position.y <= .41 && !f.b) { f.b = 1; burst(px, pz, 0xbff4ff, 4, .5, 3); } if (k > .85) sp.material.opacity = (1 - k) * 6; }); }
  }
  // 回力鏢（普攻）：照規則的同一條路線飛
  const boomMat = new THREE.MeshLambertMaterial({ color: 0xf2c230 }), bigBoomMat = new THREE.MeshLambertMaterial({ color: 0xffde59 });
  function fxBoom(x, z, fx, fz, L, T) {
    const g = boomShape(new THREE.Group(), 1.1, boomMat);
    addFx(g, T, (f, k) => { const [px, pz] = boomPath(x, z, fx, fz, L, k); g.position.set(px, 1.3, pz); g.rotation.y = k * 40; });
  }
  function fxBigBoom(x, z, fx, fz, R, T) {
    const g = boomShape(new THREE.Group(), 3.2, bigBoomMat);
    addFx(g, T, (f, k) => { const [px, pz] = bigBoomPath(x, z, fx, fz, R, k); g.position.set(px, 1.5, pz); g.rotation.y = k * 30; if (Math.random() < .5) burst(px, pz, 0xffde59, 1, 1.5, 2); });
  }
  // 盾擊：盾牌前方一道藍白衝擊弧
  function fxShieldBash(x, z, fx, fz) {
    const s = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 24, 1, -.9, 1.8), basic(0xcfe0ff, { opacity: .9, side: THREE.DoubleSide })); s.rotation.x = -Math.PI / 2; s.position.set(x + fx * .8, 1, z + fz * .8); s.rotation.z = Math.atan2(-fz, fx);
    addFx(s, .35, (f, k) => { s.material.opacity = .9 * (1 - k); s.position.set(x + fx * (.8 + k * 1.5), 1, z + fz * (.8 + k * 1.5)); });
  }
  // 炎拳：地面燒起來
  // 火焰拳：一團往前推進的火焰（r 越大火越大、越高）
  function fxFireChain(x, z, r) {
    discFx(x, z, r * 1.1, 0xff5a1a, .5, .5);
    const core = new THREE.Mesh(sphG, basic(0xffa53a, { opacity: .95 })), hot = new THREE.Mesh(sphG, basic(0xffe36b, { opacity: .95 }));   // 中間一團火球：外橘內黃，往上鼓起再散掉
    core.position.set(x, 0, z); hot.position.set(x, 0, z);
    addFx(core, .42, (o, k) => { const s = r * (.55 + k * .5); core.scale.set(s, s * 1.25, s); core.position.y = .35 + k * 1.1 * r; core.material.opacity = .95 * (1 - k); });
    addFx(hot, .3, (o, k) => { const s = r * (.35 + k * .3); hot.scale.set(s, s * 1.3, s); hot.position.y = .4 + k * 1.1 * r; hot.material.opacity = .95 * (1 - k); });
    const n = Math.round(5 + r * 4), H = .9 + r * 1.3;   // 一圈火舌：越後面的那團越寬、越高
    for (let i = 0; i < n; i++) { const f = new THREE.Mesh(coneG, basic(i % 2 ? 0xffc23a : 0xff6a1a, { opacity: .95 })), a = i * 6.28 / n + rnd(-.2, .2), rr = r * rnd(.35, .8), w = .26 + r * .16, hm = H * rnd(.7, 1);
      f.position.set(x + Math.cos(a) * rr, 0, z + Math.sin(a) * rr);
      addFx(f, .45, (o, k) => { const h = Math.sin(Math.min(1, k * 1.25) * Math.PI) * hm; f.scale.set(w, Math.max(.05, h), w); f.position.y = h / 2; f.material.opacity = .95 * (1 - k * .6); }); }
    burst(x, z, 0xffa53a, 6, 1, 4);
  }
  function fxFireFloor(x, z, life) { discFx(x, z, 1.3, 0xff5a1a, life, .35); flames(x, z, 7, 1.1, life, 1.4); }
  // 升空無敵斬：螺旋火焰往上捲＋金色光柱
  function fxFistUlt(x, z, i) {
    const c = G.chars[i]; if (c && c.mesh) { ghost(c, 0xffd23a); addFx(new THREE.Group(), .55, (f, k) => { const p = c.mesh.position, T = performance.now() / 1000;   // 螺旋火焰：繞著身體往上捲
      for (let j = 0; j < 3; j++) { const a = T * 26 + j * 2.09, fl = new THREE.Mesh(sphG, basic([0xff6a1a, 0xffa53a, 0xffe36b][j], { opacity: .9 })); fl.position.set(p.x + Math.cos(a) * .95, p.y + 1 + Math.sin(T * 9 + j) * .3, p.z + Math.sin(a) * .95);
        addFx(fl, .45, (o, kk) => { fl.scale.setScalar(.3 * (1 - kk) + .05); fl.position.y += .02; fl.material.opacity = .9 * (1 - kk); }); } }); }
    { const a = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 20, 1, true), basic(0xffe36b, { opacity: .4, side: THREE.DoubleSide })); a.position.set(x, 2.5, z); addFx(a, .6, (f, kk) => { a.material.opacity = .4 * (1 - kk); a.scale.set(1 + kk * .5, 1, 1 + kk * .5); }); }
    pillar(x, z, 0xffe36b, 6, .7, 1.1);
    for (let i = 0; i < 18; i++) { const f = new THREE.Mesh(sphG, basic([0xff6a1a, 0xffa53a, 0xffe36b][i % 3], { opacity: .9 })); const a0 = i * .7;
      addFx(f, .7, (o, k) => { const a = a0 + k * 12; f.position.set(x + Math.cos(a) * 1, .3 + k * 5 + (i % 3) * .3, z + Math.sin(a) * 1); f.scale.setScalar(.3 * (1 - k) + .06); f.material.opacity = .9 * (1 - k); }); }
  }
  // 瞬移斬：紅圈預警、黑煙瞬移、四道交叉刀光
  function fxNinjaWarn(x, z) { const r = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), basic(0xff3040, { opacity: .95, side: THREE.DoubleSide })); r.rotation.x = -Math.PI / 2; r.position.set(x, .08, z); addFx(r, .55, (f, k) => { r.scale.setScalar(1.6 - k * .6); }); }
  function fxNinjaVanish(x, z) { burst(x, z, 0x34334f, 14, 1, 5); }
  function fxNinjaCuts(x, z) {
    for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(boxGeo, basic(0xffffff, { opacity: 0 })); s.scale.set(.08, .08, 2.6); s.position.set(x, 1.2, z); s.rotation.set(rnd(-.5, .5), i * .8, rnd(-.3, .3)); const on = i * .1;
      addFx(s, .5, (f, k) => { const t = k * .5 - on; s.material.opacity = t < 0 ? 0 : Math.max(0, 1 - t * 6); }); }
  }
  // 地極波：新月形能量刃貼地往前竄
  function fxBruteWave(x, z, fx, fz, L, T) {
    ringFx(x + fx, z + fz, .5, 3.5, 0xb48cff, .5); burst(x + fx, z + fz, 0xb48cff, 10, .3, 5);
    const w = new THREE.Group(); w.rotation.y = Math.atan2(fx, fz);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(1.3, .18, 8, 32, Math.PI), basic(0x9a6cff, { opacity: .85 }))); w.add(new THREE.Mesh(new THREE.TorusGeometry(1.12, .08, 6, 32, Math.PI), basic(0xffffff, { opacity: 1 })));
    w.children.forEach(m => { m.rotation.z = 0; });
    addFx(w, T, (f, k) => { const p = k * L; w.position.set(x + fx * p, 0, z + fz * p); w.scale.setScalar(1 + Math.sin(k * 60) * .06); if (Math.random() < .6) burst(w.position.x, w.position.z, Math.random() < .5 ? 0xd8c2ff : 0x9a6cff, 1, .2, 3); if (k > .9) w.children.forEach(m => m.material.opacity = (1 - k) * 8); });
  }
  function fxBrutePillar(x, z) { pillar(x, z, 0xfff3d0, 7, .7, .9); flames(x, z, 9, 1.2, .6, 3); }
  // 冰凍領域：冰陣從腳下展開，被凍住的人包在冰塊裡（冰塊由人偶自己的狀態外殼顯示）
  function fxIceField(x, z, R) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(1, 48), basic(0xbff4ff, { opacity: .38 })); d.rotation.x = -Math.PI / 2; d.position.set(x, .07, z);
    addFx(d, 2.2, (f, k) => { d.scale.setScalar(Math.min(1, k * 4) * R); d.material.opacity = .38 * (k > .8 ? (1 - k) * 5 : 1); });
    ringFx(x, z, 1, R, 0xffffff, .55);
    for (let i = 0; i < 16; i++) { const a = i * .39, r = R * rnd(.3, .95), sp = new THREE.Mesh(octG, new THREE.MeshLambertMaterial({ color: 0xbff4ff, transparent: true, opacity: .9 })); sp.position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
      addFx(sp, 1.6, (f, k) => { const h = Math.min(1, Math.max(0, k * 4 - .8)) * 1.3; sp.scale.set(.25, Math.max(.01, h), .25); sp.position.y = h / 2; if (k > .8) sp.material.opacity = (1 - k) * 4.5; }); }
  }
  // 引力黑洞：黑色球＋紫色旋轉環，結束時炸開（炸開的圈由規則那邊的 ringFx 演）
  function fxBlackHole(x, z, T) {
    const h = new THREE.Mesh(sphG, new THREE.MeshBasicMaterial({ color: 0x14101f })); h.position.set(x, 1.3, z);
    addFx(h, T, (f, k) => h.scale.setScalar(k < .1 ? k * 9 : k > .92 ? (1 - k) * 11 : .9));
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * .5, .06, 6, 40), basic(0xa070ff, { opacity: .75 })); r.position.set(x, 1.3, z); r.rotation.x = Math.PI / 2 - .4;
      addFx(r, T, (f, k) => { r.rotation.z = k * (3 - i) * 9; r.scale.setScalar(1.4 - k * .8); r.material.opacity = .75 * (1 - k * .5); }); }
    for (let i = 0; i < 24; i++) { const p = new THREE.Mesh(sphG, basic(0xd8b4ff, { opacity: .8 })); const a = rnd(0, 6.28), r0 = rnd(3, 6), on = rnd(0, .7);
      addFx(p, T, (f, k) => { const t = Math.max(0, Math.min(1, (k - on) * 3)); const r = r0 * (1 - t), aa = a + t * 3; p.position.set(x + Math.cos(aa) * r, 1.3 + (1 - t) * .5, z + Math.sin(aa) * r); p.scale.setScalar(.1); p.material.opacity = t >= 1 || k < on ? 0 : .8; }); }
  }
  // 烈焰大波：先火焰旋渦捲住全身，再往前炸出扇形大浪
  function fxFireVortex(x, z, i) {
    const c = G.chars[i]; if (c && c.mesh) { x = c.mesh.position.x; z = c.mesh.position.z; }
    for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(sphG, basic([0xff4a1a, 0xff7a1a, 0xffa53a, 0xffe36b][i % 4], { opacity: .9 })), a0 = rnd(0, 6.28), r0 = rnd(1, 1.4), on = rnd(0, .4);
      addFx(f, .7 + on, (o, k) => { const t = Math.max(0, (k * (.7 + on) - on) / .7); if (t <= 0) { f.visible = false; return; } f.visible = true; const a = a0 + t * 7; f.position.set(x + Math.cos(a) * r0 * (1 + t * .3), .2 + t * 3, z + Math.sin(a) * r0 * (1 + t * .3)); f.scale.setScalar(.32 * (1 - t) + .06); f.material.opacity = .9 * (1 - t); }); }
  }
  function fxFireWave(x, z, fx, fz, L) {
    ringFx(x, z, .5, 4, 0xffa53a, .4, .5); burst(x, z, 0xff7a1a, 16, 1.2, 7);
    const w = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40, 1, -.75, 1.5), basic(0xff6a1a, { opacity: 1, side: THREE.DoubleSide })); w.rotation.x = -Math.PI / 2; w.rotation.z = Math.atan2(-fz, fx); w.position.set(x, .3, z);
    addFx(w, .9, (f, k) => { w.scale.setScalar(1 + k * L); w.material.opacity = 1 - k * .8; });
    const w2 = new THREE.Mesh(new THREE.RingGeometry(.7, 1, 40, 1, -.75, 1.5), basic(0xffd23a, { opacity: .8, side: THREE.DoubleSide })); w2.rotation.x = -Math.PI / 2; w2.rotation.z = Math.atan2(-fz, fx); w2.position.set(x, .35, z);
    addFx(w2, .9, (f, k) => { w2.scale.setScalar(.7 + k * L); w2.material.opacity = .8 * (1 - k); });
    const base = Math.atan2(fz, fx); let last = -1;   // 火舌跟著浪頭往前推
    addFx(new THREE.Group(), .85, (f, k) => { const step = Math.floor(k * 18); if (step === last) return; last = step; const R = 1 + k * L;
      for (let i = 0; i < 4; i++) { const a = base + (Math.random() - .5) * 1.3, fl = new THREE.Mesh(coneG, basic(Math.random() < .5 ? 0xff6a1a : 0xffd23a, { opacity: 1 })); fl.position.set(x + Math.cos(a) * R, .5, z + Math.sin(a) * R);
        addFx(fl, .45, (o, kk) => { fl.scale.set(.4, 1.8 * (1 - kk) + .1, .4); fl.position.y = .9 * (1 - kk) + .05; fl.material.opacity = 1 - kk; }); } });
  }
  return { an: fxAct, ns: fxNinjaSlash, bh: fxBruteHit, ic: fxIceCone, bo: fxBoom, bu: fxBigBoom, sb: fxShieldBash, ff: fxFireFloor, fc: fxFireChain, fu: fxFistUlt,
    nw: fxNinjaWarn, nv: fxNinjaVanish, nk: fxNinjaCuts, bw: fxBruteWave, bp: fxBrutePillar, iu: fxIceField, bk: fxBlackHole, fv: fxFireVortex, fw: fxFireWave };
}
