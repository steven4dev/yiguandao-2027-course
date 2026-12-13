import './env.mjs';
process.on('unhandledRejection', () => {});
process.on('uncaughtException', (e) => { console.error('UNCAUGHT', e && e.message); });
const DUR = +(process.env.DUR || 90), FPS = +(process.env.FPS || 20);
await import('./build/islands/main.mjs');
await new Promise((r) => setTimeout(r, 4000));   // 讓荒誕派對島等非同步載入的東西長出來
const H = globalThis.__H, { THREE, scene, animators, walkers } = H;
if (process.env.CROWD) {
  const fake = (n) => Array.from({ length: n }, (_, k) => ({ g: k % 2 ? '坤道' : '乾道', uids: [], isCadre: false, m: '測試' + k, date: '2026-12-01' }));
  try { H.syncPlaza(fake(+process.env.CROWD)); } catch (e) { console.error('plaza', e.message); }
  try { H.syncVisitors(fake(24)); } catch (e) { console.error('vis', e.message); }
  for (const k of Object.keys(H.islands)) { const isl = H.islands[k]; if (isl.crowd) { try { H.syncCrowd(isl, /^c/.test(k) ? 40 : 16); } catch (e) { console.error('crowd', k, e.message); } } }
  console.error('walkers', walkers.length);
}
scene.updateMatrixWorld(true);

// 所有島（userData.isle）
const isles = [];
scene.traverse((o) => { if (o.userData && o.userData.isle && o.isGroup && !isles.find((x) => x.g === o)) isles.push({ g: o, key: o.userData.isle.key || o.userData.isle, name: o.userData.isle.name }); });
const isleOf = (o) => { for (let x = o; x; x = x.parent) { const i = isles.find((q) => q.g === x); if (i) return i; } return null; };

// 收集所有 Object3D 的世界座標快照
const nodes = [];
for (const i of isles) i.g.traverse((o) => { if (o !== i.g) nodes.push(o); });
const v = new THREE.Vector3();
const snap = () => nodes.map((o) => { o.getWorldPosition(v); return [v.x, v.y, v.z]; });
const runFrame = (t) => {
  for (const a of animators) { try { a(t); } catch (e) { } }
  for (const p of walkers) {
    const u = p.userData; if (u.focusT != null) continue;
    p.scale.setScalar(u.grow || 1);
    p.position.y = Math.abs(Math.sin(t * 3 * u.speed + u.phase)) * 0.08;
    p.position.x = u.home.x + Math.sin(t * 0.3 * u.speed + u.phase) * u.roam;
  }
  scene.updateMatrixWorld(true);
};
// 第一輪：找會移動的東西（水平位移範圍 > 0.35）
const mn = nodes.map(() => [1e9, 1e9]), mx = nodes.map(() => [-1e9, -1e9]);
for (let f = 0; f <= DUR * 4; f++) {
  runFrame(f / 4);
  const s = snap();
  s.forEach((p, k) => { mn[k][0] = Math.min(mn[k][0], p[0]); mn[k][1] = Math.min(mn[k][1], p[2]); mx[k][0] = Math.max(mx[k][0], p[0]); mx[k][1] = Math.max(mx[k][1], p[2]); });
}
const moves = new Set(nodes.filter((o, k) => Math.max(mx[k][0] - mn[k][0], mx[k][1] - mn[k][1]) > 0.35));
// 只留最上層會動的（父層不動）
const movers = [...moves].filter((o) => !moves.has(o.parent));
for (const w of walkers) if (!movers.includes(w)) movers.push(w);   // 站著不動的人偶也要檢查
console.error('isles', isles.length, 'nodes', nodes.length, 'movers', movers.length);
const isFig = (o) => !!(o.userData && o.userData.body);
const isUnder = (o, set) => { for (let x = o; x; x = x.parent) if (set.has(x)) return true; return false; };
const moverSet = new Set(movers);

// 靜態實體：島上不在移動物底下的 mesh，世界座標 AABB
const box = new THREE.Box3();
const solids = [];
for (const i of isles) i.g.traverse((o) => {
  if (!o.isMesh || isUnder(o, moverSet)) return;
  let vis = true; for (let x = o; x; x = x.parent) if (x.visible === false) { vis = false; break; }
  if (!vis) return;
  if (o.material && (o.material.transparent && o.material.opacity < 0.2)) return;
  box.setFromObject(o);
  if (box.isEmpty()) return;
  const sz = box.getSize(new THREE.Vector3());
  solids.push({ o, isle: i, b: box.clone(), sz });
});
const bySolid = new Map(); for (const s of solids) { if (!bySolid.has(s.isle)) bySolid.set(s.isle, []); bySolid.get(s.isle).push(s); }
// 島面高度
const report = [];
const lp = new THREE.Vector3();
for (const m of movers) {
  const isle = isleOf(m); if (!isle) continue;
  report.push({ m, isle, fig: isFig(m) || !!m.getObjectByProperty && (() => { let f = false; m.traverse((x) => { if (x.userData && x.userData.body) f = true; }); return f; })(), hits: new Map(), frames: 0, ymin: 1e9, ymax: -1e9, path: [] });
}
const mb = new THREE.Box3();
let pen = 0;
const inv = new THREE.Matrix4(), q = new THREE.Vector3(), wsc = new THREE.Vector3();
// 把人偶中心換到物件自己的座標系，用物件真正的形狀（盒子、圓柱、圓錐、球）算穿進去多深（世界單位）
function exactPen(o, x, z, foot, head, rad) {
  const geo = o.geometry; if (!geo) return 0;
  if (!geo.boundingBox) geo.computeBoundingBox();
  inv.copy(o.matrixWorld).invert(); o.getWorldScale(wsc);
  const sc = (Math.abs(wsc.x) + Math.abs(wsc.z)) / 2 || 1;
  const bb = geo.boundingBox, type = geo.type, P = geo.parameters || {};
  let best = 0;
  for (let k = 0; k < 4; k++) {
    const y = foot + 0.22 + (head - foot - 0.3) * (k / 3);
    q.set(x, y, z).applyMatrix4(inv);
    const lr = rad / sc;
    if (q.y < bb.min.y - 0.02 || q.y > bb.max.y + 0.02) continue;
    let pd = 0;
    if (/Cylinder|Cone|Sphere|Icosahedron|Dodecahedron|Octahedron|Lathe|Capsule|Torus/.test(type)) {
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, H = bb.max.y - bb.min.y || 1;
      const R0 = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
      let Ry = R0, f = (q.y - bb.min.y) / H;
      if (type === 'ConeGeometry') Ry = R0 * (1 - f);
      else if (type === 'CylinderGeometry' && P.radiusTop != null) Ry = P.radiusBottom + (P.radiusTop - P.radiusBottom) * f;
      else if (/Sphere|Icosahedron|Dodecahedron|Octahedron/.test(type)) { const cy = (bb.min.y + bb.max.y) / 2, ry = H / 2; Ry = R0 * Math.sqrt(Math.max(0, 1 - ((q.y - cy) / ry) ** 2)); }
      const dist = Math.hypot(q.x - cx, q.z - cz);
      if (type === 'TorusGeometry') pd = 0;   // 圈圈（多半是地上的環）不算
      else pd = Ry + lr - dist;
    } else {
      const dx = Math.max(bb.min.x - q.x, 0, q.x - bb.max.x), dz = Math.max(bb.min.z - q.z, 0, q.z - bb.max.z);
      const inside = dx === 0 && dz === 0;
      pd = inside ? lr + Math.min(q.x - bb.min.x, bb.max.x - q.x, q.z - bb.min.z, bb.max.z - q.z) : lr - Math.hypot(dx, dz);
    }
    best = Math.max(best, pd * sc);
  }
  return best;
}
const figR = (m) => { const s = new THREE.Vector3(); m.getWorldScale(s); return 0.3 * Math.max(s.x, s.z); };
const groundY = (isle) => isle.g.getWorldPosition(new THREE.Vector3()).y;
// 第二輪：逐格檢查
for (let f = 0; f <= DUR * FPS; f++) {
  const t = 1000 + f / FPS;   // 換一段時間，避開第一輪
  runFrame(t);
  for (const r of report) {
    let vis = true; for (let x = r.m; x; x = x.parent) if (x.visible === false) { vis = false; break; }
    if (!vis) continue;
    r.m.getWorldPosition(lp);
    const gy = groundY(r.isle), y = lp.y - gy;
    r.ymin = Math.min(r.ymin, y); r.ymax = Math.max(r.ymax, y);
    if (f % FPS === 0) r.path.push([+(lp.x - r.isle.g.position.x).toFixed(2), +(lp.z - r.isle.g.position.z).toFixed(2), +y.toFixed(2)]);
    r.frames++;
    mb.setFromObject(r.m); if (mb.isEmpty()) continue;
    const msz = mb.getSize(new THREE.Vector3());
    const rad = r.fig ? figR(r.m) : Math.max(0.05, 0.42 * Math.min(msz.x, msz.z));
    lp.x = (mb.min.x + mb.max.x) / 2; lp.z = (mb.min.z + mb.max.z) / 2;
    const foot = mb.min.y, head = mb.max.y;
    for (const s of (bySolid.get(r.isle) || [])) {
      const b = s.b;
      if (b.max.y < foot + 0.2 || b.min.y > head - 0.1) continue;   // 太矮（地板、踏得過去）或比頭還高
      if (s.sz.y < 0.25) continue;
      if (s.sz.x > 14 && s.sz.z > 14) continue;   // 島的底座
      const cx = Math.max(b.min.x, Math.min(lp.x, b.max.x)), cz = Math.max(b.min.z, Math.min(lp.z, b.max.z));
      const d = Math.hypot(lp.x - cx, lp.z - cz);
      if (d < rad - 0.05 && (pen = exactPen(s.o, lp.x, lp.z, foot, head, rad)) > 0.1) {
        // 歸到上層物件
        let top = s.o; while (top.parent && top.parent !== r.isle.g && !(top.parent.userData && top.parent.userData.isMark) && top.parent.parent !== r.isle.g) top = top.parent;
        const key = s.o;
        const h = r.hits.get(key) || { n: 0, s, top, pen: 0 };
        h.n++; h.pen = Math.max(h.pen, pen); r.hits.set(key, h);
      }
    }
  }
}
const desc = (o) => {
  const g = o.geometry ? o.geometry.type.replace('Geometry', '') : o.type;
  const c = o.material && o.material.color ? '#' + o.material.color.getHexString() : '';
  return g + c;
};
const out = report.map((r) => {
  const hits = [...r.hits.values()].sort((a, b) => b.n - a.n).map((h) => {
    const c = h.s.b.getCenter(new THREE.Vector3());
    const ob = H.obstOf(r.isle.g).filter((o) => !o.ring), cx0 = c.x - r.isle.g.position.x, cz0 = c.z - r.isle.g.position.z; const reg = ob.some((o) => o.r != null ? Math.hypot(o.x - cx0, o.z - cz0) < o.r + 0.05 : cx0 >= o.x0 - 0.05 && cx0 <= o.x1 + 0.05 && cz0 >= o.z0 - 0.05 && cz0 <= o.z1 + 0.05 && !(o === r.m.userData.obst));
    return { reg, what: desc(h.s.o), at: [+(c.x - r.isle.g.position.x).toFixed(1), +(c.z - r.isle.g.position.z).toFixed(1)], size: [+h.s.sz.x.toFixed(2), +h.s.sz.y.toFixed(2), +h.s.sz.z.toFixed(2)], miny: +(h.s.b.min.y - groundY(r.isle)).toFixed(2), pct: +(100 * h.n / Math.max(1, r.frames)).toFixed(1), pen: +h.pen.toFixed(2), fig: !!(h.s.o.parent && (() => { let f = false; for (let x = h.s.o; x && x !== r.isle.g; x = x.parent) if (x.userData && x.userData.body) f = true; return f; })()) };
  });
  return { isle: r.isle.key, name: r.isle.name, fig: r.fig, type: r.m.type, kids: r.m.children.length, label: r.m.name || '', tname: (r.m.userData && r.m.userData.teacher) || '', walker: walkers.includes(r.m), home: r.m.userData.home ? [+r.m.userData.home.x.toFixed(2), +r.m.userData.home.z.toFixed(2)] : null, roam: r.m.userData.roam, master: !!(r.m.userData && r.m.userData.master), ud: Object.keys(r.m.userData || {}).slice(0, 8).join(','), y: [+r.ymin.toFixed(2), +r.ymax.toFixed(2)], pos: r.path[0], groundFrames: r.frames, path: r.path.filter((_, k) => k % 5 === 0).slice(0, 8), hits: hits.slice(0, 12) };
});
import('fs').then((fs) => { fs.writeFileSync(new URL('./scan.json', import.meta.url), JSON.stringify({ isles: isles.map((i) => ({ key: i.key, name: i.name, x: i.g.position.x, z: i.g.position.z, rot: i.g.rotation.y, scale: i.g.scale.x })), movers: out }, null, 1)); console.error('done'); process.exit(0); });
