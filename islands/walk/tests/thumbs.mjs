// 選島地圖的圖示：每座島從斜上方各拍一張（透明背景），拼成 walk/isles.webp。島的樣子改了再跑一次，並把 isles.js 裡 THUMBS 的 ?v= 加一。
//   NODE_LIB=…/lib.mjs node islands/walk/tests/thumbs.mjs
import fs from 'fs'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url';
const { serve, launch, newPage, sleep } = await import(pathToFileURL(process.env.NODE_LIB).href), port = 20000 + process.pid % 9000, s = await serve(port), b = await launch(), p = await newPage(b, 400, 400), Q = 160;
const { THUMBS } = await import('../isles.js');
await p.goto(`http://localhost:${port}/yiguandao-2027-course/islands/walk/anime/?t=10:00&q=1&exam=0`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__walk && window.__load && __load.over', { timeout: 60000 });
await p.evaluate(() => { __walk.start(false); __anime.flush(); __walk.hold = true; __walk.sim(1); }); await sleep(9000);
const url = await p.evaluate(async (T, Q) => {
  const W = __walk, { scene, renderer: R, camera: cam, ST } = W, V = cam.position.constructor, out = document.createElement('canvas'); out.width = T.cols * Q; out.height = T.rows * Q; const o = out.getContext('2d'), tmp = document.createElement('canvas'), N = 480; tmp.width = tmp.height = N; const c = tmp.getContext('2d', { willReadFrequently: true });
  // 其他島靠鏡頭的近遠平面切掉；海面、天空、雲先藏起來
  const seen = []; scene.children.forEach((q) => { q.updateWorldMatrix(true, true); let big = false; q.traverse((m) => { if (m.isMesh && !m.isInstancedMesh) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (m.geometry.boundingSphere.radius * m.getWorldScale(new V()).x > 120) big = true; } if (m.isPoints || m.isSprite) seen.push(m); }); if (big || q.renderOrder < -5) seen.push(q); }); seen.forEach((q) => { q.visible = false; });
  const bg = scene.background; scene.background = null; if (scene.fog) { scene.fog.near = 5e3; scene.fog.far = 9e3; if ('density' in scene.fog) scene.fog.density = 0; } W.me().visible = false; R.setPixelRatio(1); R.setSize(N, N, false); cam.clearViewOffset(); cam.fov = 20; cam.aspect = 1; R.shadowMap.autoUpdate = true;
  // 只留跟畫面中間連在一起的那座島，旁邊探進來的別座島拿掉
  const keep = (D, N) => { const ok = new Uint8Array(N * N), q = []; for (let y = N * 0.45 | 0; y < N * 0.6; y++) { const j = y * N + (N >> 1); if (D[j * 4 + 3] > 60) { ok[j] = 1; q.push(j); } } while (q.length) { const j = q.pop(), x = j % N, y = j / N | 0; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const X = x + a, Y = y + b, k = Y * N + X; if (X >= 0 && Y >= 0 && X < N && Y < N && !ok[k] && D[k * 4 + 3] > 60) { ok[k] = 1; q.push(k); } } } for (let j = 0; j < N * N; j++) if (!ok[j]) { let near = 0; for (const e of [-1, 1, -N, N]) if (ok[j + e]) near = 1; if (!near) D[j * 4 + 3] = 0; } };
  for (let i = 0; i < T.keys.length; i++) {
    const k = T.keys[i], s = ST[k]; s.isl.group.traverse((q) => { if (!q.isPoints && !q.isSprite) q.layers.enable(0); });
    const Rr = s.isl.R, d = Rr * 6.7, az = 0.42, el = 0.6, C = new V(s.isl.x, Rr * 0.2, s.isl.z); cam.position.set(C.x + Math.sin(az) * Math.cos(el) * d, C.y + Math.sin(el) * d, C.z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(C); cam.near = d - Rr * 1.5; cam.far = d + Rr * 1.5; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const L = W.K_sun; L.target.position.set(C.x, 0, C.z); L.position.set(C.x + 40, 90, C.z + 60); L.target.updateMatrixWorld(); L.updateMatrixWorld();
    const shot = (hex) => { R.setClearColor(hex, 1); R.shadowMap.needsUpdate = true; R.render(scene, cam); c.clearRect(0, 0, N, N); c.drawImage(R.domElement, 0, 0, N, N); return c.getImageData(0, 0, N, N); };
    const A = shot(0x000000), B = shot(0xffffff); for (let j = 0; j < A.data.length; j += 4) { const a = 255 - Math.max(0, Math.min(255, B.data[j + 1] - A.data[j + 1])); A.data[j + 3] = a; if (a) for (let q = 0; q < 3; q++) A.data[j + q] = Math.min(255, A.data[j + q] * 255 / a); } keep(A.data, N); c.putImageData(A, 0, 0);
    o.imageSmoothingQuality = 'high'; o.drawImage(tmp, 0, 0, N, N, (i % T.cols) * Q, Math.floor(i / T.cols) * Q, Q, Q);
  } return out.toDataURL('image/webp', 0.86);
}, THUMBS, Q);
const f = path.join(path.dirname(fileURLToPath(import.meta.url)), '../isles.webp'); fs.writeFileSync(process.argv[2] || f, Buffer.from(url.split(',')[1], 'base64')); console.log(url.length * 0.75 / 1024 | 0, 'KB', p.errs.slice(0, 2)); await b.close(); process.exit(0);
