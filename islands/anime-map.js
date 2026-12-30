/* 群島正式頁（從上面看的地圖）換成動畫風。
   島上的樹、草、石頭、地面和建築的畫法都在 walk/anime/anime.js，跟搭船走走看用同一份，兩邊看起來才會一樣；這裡只補上地圖需要的部分：
   沒有小人偶在走路、鏡頭很遠、天空只有一個底色、影子要照到整片群島。
   網址加 ?style=old 可以看換之前的樣子。 */
import { createAnime } from './walk/anime/anime.js?v=v261230.7';

export function animeMap(K) {
  const { THREE, scene, camera, renderer, fcIsl, fcPlan, obstOf } = K, V3 = THREE.Vector3;
  const A = createAnime(K); A.plant();
  /* 天空：地圖的背景是一個顏色（跟著晝夜、霞光變），不用走路頁的天空球。給 anime.js 一個看不見的替身，霧的顏色一律等於背景色，海才會淡進天空 */
  const bg = { lerp() {}, get r() { return scene.background.r; }, get g() { return scene.background.g; }, get b() { return scene.background.b; } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.01, 3, 2), new THREE.ShaderMaterial({ uniforms: { top: { value: bg }, mid: { value: bg }, low: { value: bg } } }));
  dome.renderOrder = -10; dome.visible = false; dome.userData.noMerge = dome.userData.noGhibli = true; scene.add(dome);
  const center = new THREE.Object3D();   // 影子的範圍以群島中心為準
  // 拂塵淨心島的草要讓開石頭、石雕、拂塵
  const rocks = obstOf(fcIsl.mark).filter((o) => o.r), q = new V3();
  const colHit = (s, x, z, r) => { q.set(x, 0, z); fcIsl.mark.worldToLocal(q); return rocks.some((o) => Math.hypot(q.x - o.x, q.z - o.z) < o.r - 0.35 + r); };
  const before = new Set(scene.children);
  A.live({ ST: { fuchen: fcPlan }, P: { on: 'raft', st: '', x: 0, y: 0, z: 0 }, S: { mode: 'map' }, C: { pos: new V3() }, camHit: () => false, colHit, renderer, camera, me: () => center, place() {}, moor() {}, start() {} });
  // 走路頁的積雲是立在海平面上的，從上面看會浮在島的中間，拿掉
  for (const g of [...scene.children]) if (!before.has(g) && g.isGroup) scene.remove(g);
  // 點島的時候不用去量幾萬片葉子和草，點到樹幹、樹心、地面就算點到島
  const I = window.__anime; for (const im of I.leaves) im.raycast = () => {};
  const add = Array.prototype.push; for (const L of [I.grass, I.extra]) { for (const im of L) im.raycast = () => {}; L.push = function (...a) { for (const im of a) im.raycast = () => {}; return add.apply(this, a); }; }
  return { dressAll: A.dressAll, setLevel: I.setLevel, SITES: A.SITES };
}
