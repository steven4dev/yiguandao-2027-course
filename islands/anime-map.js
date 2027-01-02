/* 群島正式頁（從上面看的地圖）換成動畫風。
   島上的樹、草、石頭、地面和建築的畫法都在 walk/anime/anime.js，跟搭船走走看用同一份，兩邊看起來才會一樣；這裡只補上地圖需要的部分：
   沒有小人偶在走路、鏡頭很遠、天空只有一個底色、影子要照到整片群島。
   網址加 ?style=old 可以看換之前的樣子。 */
import { createAnime } from './walk/anime/anime.js?v=v270102.1';

/* rest(哪一段, 第幾個, 共幾個)：做完一小段就讓載入畫面動一下 */
export async function animeMap(K) {
  const { rest, THREE, scene, camera, renderer, fcIsl, fcPlan, obstOf } = K, V3 = THREE.Vector3;
  const A = createAnime(K); for (const s of A.plantSteps()) await rest(...s);
  /* 天空：地圖的背景是一個顏色（跟著晝夜、霞光變），不用走路頁的天空球。給 anime.js 一個看不見的替身，霧的顏色一律等於背景色，海才會淡進天空 */
  const bg = { lerp() {}, get r() { return scene.background.r; }, get g() { return scene.background.g; }, get b() { return scene.background.b; } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.01, 3, 2), new THREE.ShaderMaterial({ uniforms: { top: { value: bg }, mid: { value: bg }, low: { value: bg } } }));
  dome.renderOrder = -10; dome.visible = false; dome.userData.noMerge = dome.userData.noGhibli = true; scene.add(dome);
  const center = new THREE.Object3D();   // 影子的範圍以群島中心為準
  // 拂塵淨心島的草要讓開石頭、石雕、拂塵
  const rocks = obstOf(fcIsl.mark).filter((o) => o.r), q = new V3();
  const colHit = (s, x, z, r) => { q.set(x, 0, z); fcIsl.mark.worldToLocal(q); return rocks.some((o) => Math.hypot(q.x - o.x, q.z - o.z) < o.r - 0.35 + r); };
  const before = new Set(scene.children);
  for (const s of A.liveSteps({ ST: { fuchen: fcPlan }, P: { on: 'raft', st: '', x: 0, y: 0, z: 0 }, S: { mode: 'map' }, C: { pos: new V3() }, camHit: () => false, colHit, renderer: { compile() {} }, camera, me: () => center, place() {}, moor() {}, start() {} })) await rest(...s);
  // 走路頁的積雲是立在海平面上的，從上面看會浮在島的中間，拿掉
  for (const g of [...scene.children]) if (!before.has(g) && g.isGroup) scene.remove(g);
  const I = window.__anime, uLod = { value: 1 }, seen = new WeakSet();
  /* 粗葉子和細葉子照「看起來多近」切換。地圖的鏡頭是望遠的（視角 30 度），同樣的距離看起來比走路時近很多，所以距離要先打折再判斷，拉近任何一座島才會是細葉 */
  const near = new V3(); near.distanceTo = function (p) { return V3.prototype.distanceTo.call(this, p) * uLod.value; };
  const eye = { position: near }, each = scene.onBeforeRender;
  scene.onBeforeRender = (rd, sc, cam) => { uLod.value = Math.tan(cam.fov * Math.PI / 360) / Math.tan((cam.aspect < 1 ? 56 : 44) * Math.PI / 360); near.copy(cam.position); each(rd, sc, eye); };
  const tune = (im) => {
    im.raycast = () => {};   // 點島的時候不用去量幾萬片葉子和草，點到樹幹、樹心、地面就算點到島
    const m = im.material; if (seen.has(m) || !m.isShaderMaterial || !m.vertexShader.includes('distance(o, cameraPosition)')) return; seen.add(m);
    m.uniforms.uLod = uLod; m.vertexShader = 'uniform float uLod;\n' + m.vertexShader.replaceAll('distance(o, cameraPosition)', '(distance(o, cameraPosition) * uLod)'); m.needsUpdate = true;
  };
  const add = Array.prototype.push; for (const L of [I.leaves, I.grass, I.extra]) { L.forEach(tune); L.push = function (...a) { a.forEach(tune); return add.apply(this, a); }; }
  for (const o of A.SITES) { try { renderer.compile(o.root, camera, scene); } catch (e) {} await rest('grass', A.SITES.length, A.SITES.length); }   // 先把著色器編好，拉近時才不會頓一下
  I.tuned = () => uLod.value;
  return { dressAll: A.dressAll, setLevel: I.setLevel, first: I.first, SITES: A.SITES };
}
