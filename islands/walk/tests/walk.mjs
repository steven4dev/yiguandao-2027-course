// 沉浸式參觀打樣的測試：在真的瀏覽器裡打開 walk/index.html，用快轉的方式走完整段路，量有沒有穿模、會不會卡住、回不回得到原位。
// 跑法：先 npm i puppeteer-core @sparticuz/chromium three@0.160.0（放哪裡都可以），再
//   NODE_LIB=那個資料夾/lib.mjs node islands/walk/tests/walk.mjs [flow|bots|route|perf|game]
import { pathToFileURL } from 'url';
const { serve, launch, newPage, sleep } = await import(pathToFileURL(process.env.NODE_LIB).href);
const what = process.argv[2] || 'flow', port = 8300 + Math.floor(Math.random() * 600);
const s = await serve(port), b = await launch(), pg = await newPage(b, +process.env.W || 402, +process.env.H || 874, { dpr: 1 });
let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const base = `http://localhost:${port}/yiguandao-2027-course/islands/`;
const open = async (u = 'walk/?t=10:00') => { await pg.goto(base + u, { waitUntil: 'domcontentloaded', timeout: 60000 }); if (u.startsWith('walk')) await pg.waitForFunction('window.__walk && window.__load && __load.over', { timeout: 60000 }); };
await open();
// 每個站位量「身體輪廓裡有沒有別人的模型」：把模型表面密密麻麻取點，跟人偶的外形比，不靠走路用的那張格子
const geo = () => { const W = window.__walk, V = W.me().position.constructor, prof = [[0.2, 0.17], [0.28, 0.22], [0.45, 0.31], [0.55, 0.33], [0.66, 0.42], [0.8, 0.49], [0.96, 0.51], [1.1, 0.48], [1.25, 0.34], [1.4, 0.12]].map(([y, r]) => [y * 0.66 * 1.4, r * 0.66 * 1.4]);
  const rad = (y) => { if (y < prof[0][0] || y > prof[9][0]) return 0; for (let i = 1; i < 10; i++) if (y <= prof[i][0]) { const [y0, r0] = prof[i - 1], [y1, r1] = prof[i]; return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  W.cloud = {}; const build = (s) => {   // 每座島走到了才取點（動畫風那一頁有 38 座）
    const H = new Map(), a = new V(), c = new V(), d = new V(), p = new V(); const put = () => { const k = Math.floor(p.x / 0.5) * 4096 + Math.floor(p.z / 0.5); if (!H.has(k)) H.set(k, []); H.get(k).push(p.x, p.y, p.z); };
    const walk = (o) => { if (!o.visible || (o.userData.arms && o !== s.isl.group) || o === s.isl.flowers) return; if (o.isMesh && !o.isInstancedMesh && !(o.material.transparent && o.material.opacity < 0.6) && !o.material.map?.isVideoTexture) { const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; o.updateWorldMatrix(true, false);
      for (let t = 0; t < n; t += 3) { const g = (v, k) => v.fromBufferAttribute(P, I ? I.getX(t + k) : t + k).applyMatrix4(o.matrixWorld); g(a, 0); g(c, 1); g(d, 2); if (Math.max(a.y, c.y, d.y) < -3.3 || Math.min(a.y, c.y, d.y) > 1.6) continue; const m = Math.min(60, Math.ceil(Math.max(a.distanceTo(c), c.distanceTo(d), d.distanceTo(a)) / 0.08) || 1); for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m; p.set(a.x + (c.x - a.x) * u + (d.x - a.x) * v, a.y + (c.y - a.y) * u + (d.y - a.y) * v, a.z + (c.z - a.z) * u + (d.z - a.z) * v); put(); } } } for (const h of o.children) walk(h); };
    walk(s.isl.group); if (s.group) walk(s.group); for (const q of s.brs || []) if (q.group) walk(q.group); return (W.cloud[s.key] = H); };
  W.pen = () => { const { P } = W, H = W.cloud[P.st] || build(W.ST[P.st]); let worst = 0, at = null; for (let i = Math.floor((P.x - 0.5) / 0.5); i <= Math.floor((P.x + 0.5) / 0.5); i++) for (let j = Math.floor((P.z - 0.5) / 0.5); j <= Math.floor((P.z + 0.5) / 0.5); j++) { const L = H.get(i * 4096 + j); if (!L) continue; for (let k = 0; k < L.length; k += 3) { const r = rad(L[k + 1] - P.y); if (!r) continue; const q = r - Math.hypot(L[k] - P.x, L[k + 2] - P.z); if (q > worst) { worst = q; at = [L[k], L[k + 1], L[k + 2]].map((v) => +v.toFixed(2)); } } } 
    for (const f of W.ST[P.st].isl.group.children) if (f.userData.arms) { const v = f.getWorldPosition(new V()), q = 0.47 + 0.337 * f.scale.x - Math.hypot(v.x - P.x, v.z - P.z); if (q > worst) { worst = q; at = 'figure'; } } return [worst, at]; }; };
if (what === 'flow') {   // 用搖桿一路走完：渡口島 → 迎賓島 → 拂塵淨心島 → 機關前
  await pg.evaluate(geo);
  const r = await pg.evaluate(() => { const W = __walk, out = {}; W.hold = true; W.start(false); W.sim(2);
    let worst = 0, at = null; const watch = () => { if (W.P.on !== 'raft' && W.S.mode === 'walk') { const [q, a] = W.pen(); if (q > worst) { worst = q; at = [W.P.st, W.P.x.toFixed(1), W.P.z.toFixed(1), a]; } } };
    const go = (x, z, sec, until) => { let t = 0; while (t < sec) { const dx = x - W.P.x, dz = z - W.P.z; if (until ? until() : Math.hypot(dx, dz) < 0.35) { W.stick.x = W.stick.y = 0; return +t.toFixed(1); } const a = Math.atan2(dx, dz) - W.C.yaw; W.stick.x = -Math.sin(a); W.stick.y = -Math.cos(a); W.sim(0.1, watch); t += 0.1; } W.stick.x = W.stick.y = 0; return '沒走到'; };
    const pier = (k) => W.ST[k].at(W.ST[k].u2 + 1.4); let p = pier('dock'); out.走到竹筏 = go(p.x, p.z, 20, () => W.S.near === 'raft');
    const sail = (to) => { W.board(to); let t = 0; while (t < 90 && !(W.P.st === to && W.S.mode === 'walk')) { W.sim(0.5); t += 0.5; } return t; };
    out.航行到迎賓島 = sail('gate'); const G = W.ST.gate; p = G.at(G.d0 - 1.3); out.爬上迎賓島 = go(p.x, p.z, 20); p = pier('gate'); out.走回竹筏 = go(p.x, p.z, 20, () => W.S.near === 'raft');
    out.航行到拂塵島 = sail('fuchen'); const F = W.ST.fuchen; p = F.at(F.d0 - 0.6); out.爬上拂塵島 = go(p.x, p.z, 20); out.走到機關前 = go(W.fcFront.x, W.fcFront.z, 20, () => W.S.near === 'game'); out.near = W.S.near; out.主鍵 = document.querySelector('.wk-main').innerText.replace(/\s+/g, '');
    out.worst = +worst.toFixed(3); out.at = at; return out; });
  console.log(r); for (const [k, v] of Object.entries(r)) if (typeof v === 'string' && v === '沒走到') ok(false, k); ok(r.near === 'game', '走得到機關前'); ok(r.主鍵.includes('進去玩'), '主鍵出現「進去玩」'); ok(r.worst < 0.04, `全程人偶碰進模型最深 ${r.worst}（${JSON.stringify(r.at)}）`);
}
if (what === 'bots') {   // 每座島放 5 個亂走的人，各走 40 秒，量穿模、有沒有走出島、有沒有卡死
  await pg.evaluate(geo); const only = process.argv[3];
  const r = await pg.evaluate((only) => { const W = __walk, out = {}; W.hold = true; W.start(false); W.sim(2); W.S.mode = 'walk'; const el = document.querySelector('.wk-main'); 
    for (const s of Object.values(W.ST)) { if (only && s.key !== only) continue; W.moor(s.key); let worst = 0, at = null, off = 0, stuck = 0, n = 0, camIn = 0, camAt = null; const seen = new Set();
      for (let b = 0; b < 5; b++) { const p = s.at(s.d0 - 0.4); W.place(s.key, p.x, p.z, b); let ang = b * 1.3; for (let k = 0; k < 40; k++) { if (Math.random() < 0.5) ang += (Math.random() - 0.5) * 2.6; const x0 = W.P.x, z0 = W.P.z;
        W.sim(1, () => { const a = ang - W.C.yaw; W.stick.x = -Math.sin(a); W.stick.y = -Math.cos(a); if (++n % 6 === 0) { const [q, h] = W.pen(); if (q > worst) { worst = q; at = [W.P.x.toFixed(2), W.P.z.toFixed(2), h]; } const now = W.ST[W.P.st]; if (!W.canStand(now, W.P.x, W.P.z)) off++; const c = W.camera.position; if (W.camHit(now, c.x, c.y, c.z)) { camIn++; camAt = [c.x, c.y, c.z].map((v) => +v.toFixed(2)); } seen.add(Math.round((W.P.x - s.isl.x) / 1.5) + ',' + Math.round((W.P.z - s.isl.z) / 1.5)); } });
        if (Math.hypot(W.P.x - x0, W.P.z - z0) < 0.05) { stuck++; ang += Math.PI * (0.6 + Math.random() * 0.8); } } W.stick.x = W.stick.y = 0; }
      out[s.name] = { 穿進最深: +worst.toFixed(3), at, 站在不該站的地方: off, 原地頂著: stuck, 走過幾格: seen.size, 鏡頭鑽進模型: camIn, camAt, 檢查次數: Math.round(n / 6) }; } return out; }, only);
  console.log(JSON.stringify(r, null, 1)); for (const [k, v] of Object.entries(r)) { ok(v.穿進最深 < 0.04, `${k}：穿模最深 ${v.穿進最深}`); ok(!v.站在不該站的地方, `${k}：沒有走出範圍`); ok(v.鏡頭鑽進模型 < v.檢查次數 * 0.01, `${k}：鏡頭鑽進模型 ${v.鏡頭鑽進模型}/${v.檢查次數}`); }
}
if (what === 'route') {   // 六條航線：竹筏四角離島、橋、橋墩多遠；鏡頭有沒有鑽進別的島；靠岸有沒有撞到浮台
  const r = await pg.evaluate(() => { const W = __walk, out = {}; W.hold = true; W.start(false); W.sim(2);
    for (const [a, b] of [['dock', 'gate'], ['gate', 'fuchen'], ['fuchen', 'dock'], ['dock', 'fuchen'], ['fuchen', 'gate'], ['gate', 'dock']]) { W.moor(a); const s = W.ST[a], p = s.at(s.u2 + 1.4); W.place(a, p.x, p.z, 0); W.S.mode = 'walk'; W.sim(0.2); W.board(b); let hull = 99, cam = 99, t = 0, jump = 0, px = null, turn = 0, py = null, floatGap = 99;
      W.sim(120, () => { if (W.P.st === b && W.S.mode === 'walk') return false; t += 1 / 60; const R = W.raftG; if (W.R.sail) { for (const [x, z] of [[1.1, 2.12], [-1.1, 2.12], [1.1, -2.12], [-1.1, -2.12]]) { const q = R.localToWorld(new R.position.constructor(x, 0, z)); hull = Math.min(hull, W.seaClear(q.x, q.z, [a, b])); for (const k of [a, b]) { const S = W.ST[k], [u, v] = S.uv(q.x, q.z); if (Math.abs(v) < 1.7) floatGap = Math.min(floatGap, u - S.u3); } } const c = W.camera.position; if (c.y < 9) cam = Math.min(cam, W.landNear(c.x, c.z)); if (px) jump = Math.max(jump, Math.hypot(R.position.x - px[0], R.position.z - px[1]) * 60); px = [R.position.x, R.position.z]; if (py != null) turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(W.R.yaw - py), Math.cos(W.R.yaw - py))) * 60 * 57.3); py = W.R.yaw; } });
      out[a + '→' + b] = { 秒: +t.toFixed(0), 筏身離最近的東西: +hull.toFixed(2), 鏡頭離最近的島: +cam.toFixed(2), 最快: +jump.toFixed(1), 最快轉彎度每秒: +turn.toFixed(0), 離浮台: +floatGap.toFixed(2), 到了: W.P.st === b }; } return out; });
  console.log(r); for (const [k, v] of Object.entries(r)) { ok(v.到了, `${k} 到得了，${v.秒} 秒`); ok(v.筏身離最近的東西 > 0.6, `${k} 筏身最近 ${v.筏身離最近的東西}`); ok(v.鏡頭離最近的島 > 0.2, `${k} 鏡頭最近 ${v.鏡頭離最近的島}`); ok(v.離浮台 > 0, `${k} 沒撞進浮台 ${v.離浮台}`); }
}
if (what === 'game') {   // 走到機關前按「進去玩」，真的進到拂塵試煉，按回島後站在原來的地方
  await pg.evaluate(() => { const W = __walk; W.start(false); W.moor('fuchen'); W.place('fuchen', W.fcFront.x, W.fcFront.z, Math.PI); }); await pg.waitForFunction(() => __walk.S.near === 'game', { timeout: 20000 });
  const a = await pg.evaluate(() => { const W = __walk, q = [W.P.x, W.P.z]; const el = document.querySelector('.wk-main'), r = el.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, clientX: r.left + 40, clientY: r.top + 40 }; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o)); return q; });
  ok((await pg.evaluate(() => __walk.S.mode)) === 'game', '按「進去玩」開始轉場'); const t0 = Date.now();
  await pg.waitForFunction(() => document.querySelector('.fcT.show iframe'), { timeout: 60000, polling: 500 }); ok(true, `遊戲在同一頁打開（${((Date.now() - t0) / 1000).toFixed(0)} 秒，這裡沒有顯示卡所以慢）`);
  const f = pg.frames().find((x) => x.url().includes('fuchen-game')); ok(!!f && f.url().includes('embed=1'), '是嵌在群島頁裡的拂塵試煉'); await sleep(2500); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-game.png' });
  await f.evaluate(() => window.parent.postMessage({ fuchen: 'leave' }, location.origin)); await pg.waitForFunction(() => __walk.S.mode === 'walk' && !document.querySelector('.fcT iframe'), { timeout: 60000, polling: 300 });
  const z = await pg.evaluate(() => { const W = __walk; return [W.P.x, W.P.z, W.S.played, document.querySelector('.wk-say').textContent, W.controls ? 0 : 0, W.camera.fov]; }); ok(Math.hypot(z[0] - a[0], z[1] - a[1]) < 0.01, '回來站在原來的地方'); ok(z[3] === '歡迎回來', '提示：' + z[3]);
  await pg.evaluate(() => { __walk.hold = true; __walk.sim(3); __walk.shot(); }); if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT + '-back.png' });
  const m = await pg.evaluate(() => { const W = __walk, x = W.P.x; W.stick.y = 1; W.sim(1); W.stick.y = 0; return Math.hypot(W.P.x - x, W.P.z - W.fcFront.z); }); ok(m > 0.8, '回來之後還能繼續走 ' + m.toFixed(1));
}
if (what === 'input') {   // 用真的觸控：左邊推搖桿走路、右邊拖曳轉頭、按鍵選島上船、快一點；每個字都沒有被切掉或換行
  const cdp = await pg.createCDPSession(), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const tap = async (q) => { const p = await pg.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q); await T('touchStart', [[...p, 9]]); await sleep(60); await T('touchEnd', []); await sleep(300); };
  const lines = async (n) => { const r = await pg.evaluate(() => [...document.querySelectorAll('#walkUI button, #walkUI a, #walkUI h1, #walkUI p, .wk-say')].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && e.textContent.trim()).map((e) => (e.closest('.wk-sea') && e.querySelector('span')) || e).map((e) => { const b = e.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e); const c = g.getBoundingClientRect(); const tw = document.createTreeWalker(e, 4); let wrap = false, t; while ((t = tw.nextNode())) { const q = document.createRange(); q.selectNodeContents(t); if (new Set([...q.getClientRects()].map((x) => Math.round(x.top))).size > 1) wrap = true; } const cs = getComputedStyle(e); return { t: e.textContent.trim().slice(0, 12), wrap, out: b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight, clip: c.width > b.width + 1, col: cs.color }; }).filter((x) => x.wrap || x.out || x.clip)); ok(!r.length, n + '：沒有換行、切字、出界 ' + JSON.stringify(r)); };
  await lines('選人偶'); await tap('[data-kun="1"]'); ok(await pg.evaluate(() => !!__walk.me().userData.flower), '選坤道，人偶換成有小花的'); await tap('.wk-go'); ok((await pg.evaluate(() => __walk.S.mode)) === 'walk', '按「出發」'); await sleep(1500); await lines('走路');
  const H = +process.env.H || 874, Wd = +process.env.W || 402, a = await pg.evaluate(() => [__walk.P.x, __walk.P.z, __walk.C.yaw]);
  await T('touchStart', [[80, H - 100, 1]]); await T('touchMove', [[80, H - 160, 1]]); await sleep(6000); const b2 = await pg.evaluate(() => [__walk.P.x, __walk.P.z, __walk.stick.y]); ok(b2[2] < -0.9 && Math.hypot(b2[0] - a[0], b2[1] - a[1]) > 0.5, '左手推搖桿往前走 ' + Math.hypot(b2[0] - a[0], b2[1] - a[1]).toFixed(1));
  await T('touchStart', [[80, H - 160, 1], [Wd - 60, H * 0.45, 2]]); await T('touchMove', [[80, H - 160, 1], [Wd - 150, H * 0.45, 2]]); await sleep(400); const y1 = await pg.evaluate(() => [__walk.C.yaw, __walk.stick.y]); ok(Math.abs(y1[0] - a[2]) > 0.3 && y1[1] < -0.9, '走路同時右手拖曳轉頭'); await T('touchEnd', []); await sleep(300); ok(await pg.evaluate(() => __walk.stick.y === 0), '放開就停');
  await pg.evaluate(() => { const W = __walk, s = W.ST.dock, p = s.at(s.u2 + 1.4); W.place('dock', p.x, p.z, s.ang); }); await pg.waitForFunction(() => __walk.S.near === 'raft', { timeout: 15000 }); await lines('要上船'); await tap('.wk-main'); await lines('選目的地'); await tap(await pg.evaluate(() => document.querySelector('.wk-sheet .first') ? '.wk-sheet .first' : '.wk-sheet [data-to="gate"]')); await pg.waitForFunction(() => __walk.S.mode === 'sail', { timeout: 60000 }); ok(true, '選迎賓島，走上竹筏出發'); await sleep(600); await lines('船上'); await tap('.wk-fast'); ok(await pg.evaluate(() => __walk.R.fast), '快一點');
  ok(await pg.evaluate(() => { const e = document.querySelector('.wk-pad'), c = getComputedStyle(e); return c.touchAction === 'none' && visualViewport.scale === 1; }), '連點不會放大網頁');
}
if (what === 'perf') {   // 畫一格要送幾次、幾個三角形：跟現在的俯瞰版比（都等靜態合併做完）
  const info = async (n) => { const q = await pg.evaluate(() => { const r = window.__walk ? __walk.renderer : null; return r && [r.info.render.calls, r.info.render.triangles]; }); return q; };
  await pg.evaluate(() => { const W = __walk; W.start(false); W.renderer.info.autoReset = false; }); await sleep(36000); const out = {};
  const one = (k, f) => pg.evaluate((k, f) => { const W = __walk; W.hold = true; (0, eval)('(' + f + ')')(W); W.sim(2.5); const I = W.renderer.info; W.renderer.shadowMap.needsUpdate = false; const save = W.renderer.shadowMap.needsUpdate; I.reset(); W.scene.updateMatrixWorld(); W.camera.position.copy(W.C.pos); W.camera.lookAt(W.C.tgt); W.renderer.render(W.scene, W.camera); const a = [I.render.calls, I.render.triangles]; I.reset(); W.renderer.shadowMap.needsUpdate = true; W.renderer.render(W.scene, W.camera); return { 每格: a[0], 三角形: a[1], 更新影子那格: I.render.calls, 影子格三角形: I.render.triangles }; }, k, f.toString());
  out.渡口島 = await one('a', (W) => { const s = W.ST.dock, p = s.at(s.d0 + 1); W.place('dock', p.x, p.z, s.ang); });
  out.迎賓島看全真島 = await one('b', (W) => { const s = W.ST.gate; W.moor('gate'); const p = s.at(s.d0 - 1.2); W.place('gate', p.x, p.z, s.ang + Math.PI); });
  out.拂塵機關前 = await one('c', (W) => { W.moor('fuchen'); W.place('fuchen', W.fcFront.x, W.fcFront.z, Math.PI); });
  console.log(out);
}
if (pg.errs.length) { ok(false, '頁面有錯誤'); console.log(pg.errs.slice(0, 5)); } else ok(true, '頁面沒有錯誤');
await b.close(); s.close(); process.exit(bad ? 1 : 0);
