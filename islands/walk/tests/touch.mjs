// 島上的互動、點兩下不放大：每座島真的用觸控按主鍵、點人偶，看資訊卡有沒有開對、關掉後能不能繼續走。
//   NODE_LIB=…/lib.mjs node islands/walk/tests/touch.mjs isles 0/4｜taps
import { pathToFileURL } from 'url';
const { serve, launch, newPage, sleep } = await import(pathToFileURL(process.env.NODE_LIB).href), what = process.argv[2] || 'taps', [part, parts] = (process.argv[3] || '0/1').split('/').map(Number);
const port = 20000 + process.pid % 9000, s = await serve(port), b = await launch(), p = await newPage(b, +process.env.W || 402, +process.env.H || 874); let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const base = `http://localhost:${port}/yiguandao-2027-course/islands/`, tap = async (q) => { const r = await p.evaluate((q) => { const e = typeof q === 'string' ? document.querySelector(q) : null; if (!e) return null; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y); return r.width && (h === e || e.contains(h)) ? [x, y] : null; }, q); if (r) await p.touchscreen.tap(...r); return !!r; };
await p.evaluateOnNewDocument(() => { const R = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => R((t) => { if (window.__stop) return; f(t); }); });
if (what === 'isles') {
  await p.goto(base + 'walk/anime/?t=10:00&q=3', { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__walk', { timeout: 60000 }); await p.evaluate(() => { __walk.start(false); __walk.hold = true; __walk.sim(2); }); await sleep(3000); await p.evaluate(() => { window.__stop = true; });
  const keys = (await p.evaluate(() => Object.keys(__walk.ST))).filter((_, i) => i % parts === part);
  for (const k of keys) {
    await p.evaluate((k) => { const W = __walk, q = W.need(k).spawn; W.place(k, q.x, q.z, q.yaw); W.S.mode = 'walk'; W.sim(1); }, k);
    const label = await p.evaluate(() => (document.querySelector('.wk-main').hidden ? '' : document.querySelector('.wk-main').innerText.replace(/\s+/g, ''))), hit = await tap('.wk-main'); await p.evaluate(() => __walk.sim(0.3));
    const card = () => p.evaluate(() => { const e = document.querySelector('#panel'), r = e.getBoundingClientRect(); return { on: !e.hidden && r.width > 200 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.top >= 0, h: e.querySelector('h2')?.textContent || '', wide: e.querySelector('.pbody').scrollWidth - e.querySelector('.pbody').clientWidth }; }), c = await card();
    const still = await p.evaluate(() => { const W = __walk, x = W.P.x, z = W.P.z; W.stick.y = -1; W.sim(0.5); W.stick.y = 0; return Math.hypot(W.P.x - x, W.P.z - z) < 0.05; }); const shut = await tap('#panelClose'); await p.evaluate(() => __walk.sim(0.3)); const gone = !(await card()).on;
    // 走到這座島每一個點得到的人旁邊：主鍵變成打招呼，按下去是他的卡
    const L = await p.evaluate(() => { const W = __walk, V = W.camera.position.constructor; W.clean = 0; return W.people(W.ST[W.P.st]).slice(0, 4).map((q) => { const v = q.o.getWorldPosition(new V()); for (let r = 1.0; r < 1.95; r += 0.15) for (let a = 0; a < 16; a++) { const x = v.x + Math.sin(a * 0.3927) * r, z = v.z + Math.cos(a * 0.3927) * r; if (W.canStand(W.ST[W.P.st], x, z)) return [q.sel, x, z]; } return [q.sel, null]; }); }); let met = 0, no = [];
    for (const [sel, x, z] of L) { if (x == null) { no.push(sel + ' 站不到旁邊'); continue; } await p.evaluate((k, x, z) => { __walk.place(k, x, z, 0); __walk.S.mode = 'walk'; __walk.sim(0.2); }, k, x, z); const t = await p.evaluate(() => document.querySelector('.wk-main').innerText.replace(/\s+/g, '')); await tap('.wk-main'); await p.evaluate(() => __walk.sim(0.2)); const d = await card(); if (/打招呼/.test(t) && d.on && d.h) met++; else no.push(sel + t + JSON.stringify(d)); await tap('#panelClose'); await p.evaluate(() => __walk.sim(0.2)); }
    // 直接點畫面：在島上對著四面八方點 24 個位置，至少有一個打得開東西
    const seen = await p.evaluate((k) => { const W = __walk, q = W.ST[k].spawn; W.place(k, q.x, q.z, q.yaw); W.S.mode = 'walk'; W.sim(1.2); W.camera.position.copy(W.C.pos); W.camera.lookAt(W.C.tgt); W.scene.updateMatrixWorld(); let n = 0; for (let i = 0; i < 24; i++) { W.tapScene(innerWidth * (0.15 + 0.14 * (i % 6)), innerHeight * (0.2 + 0.1 * Math.floor(i / 6))); W.sim(0.05); document.querySelectorAll('.write:not([hidden])').forEach((q) => { q.hidden = true; n++; }); if (W.S.card) { n++; document.querySelector('#panelClose').click(); W.sim(0.05); } const no = document.querySelector('.wk-sheet .no'); if (no && !document.querySelector('.wk-sheet').hidden) { n++; no.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); } } return n; }, k);
    ok(label && hit && c.on && c.h && c.wide <= 0 && still && shut && gone && seen > 0 && !no.length, `${k} 主鍵「${label}」開「${c.h}」${c.on ? '' : ' 卡片沒出現'}${c.wide > 0 ? ' 卡片太寬 ' + c.wide : ''}${still ? '' : ' 開卡時還在走'}${gone ? '' : ' 關不掉'}　打招呼 ${met}/${L.length} ${no.join('，')}　點畫面有反應 ${seen}/24`);
  }
} else {
  // 點兩下：第二下的觸控要被擋掉（iPhone 才不會放大），而且連點按鈕要算兩次
  for (const [n, u, list] of [['正式頁', '', ['#stage canvas', '#dockChip', '#brandToggle', '.mapctl .icon', '#panelBody']], ['走走看', 'walk/anime/?t=10:00&q=3', ['.wk-pad', '.wk-cam', '.wk-say', '.wk-snd', '#panelBody']]].filter((_, i) => parts === 1 || i === part)) {
    await p.goto(base + u, { waitUntil: 'domcontentloaded' }); await sleep(9000); await p.evaluate((w) => { if (w) { __walk.start(false); } document.querySelectorAll('#howto button').forEach((q) => q.click()); }, !!u); await sleep(800); await p.evaluate(() => { window.__stop = true; });
    await p.evaluate(() => { window.__log = []; for (const t of ['touchstart', 'touchend', 'click']) addEventListener(t, (e) => setTimeout(() => __log.push([t, e.defaultPrevented, e.isTrusted]), 0), true); });
    for (const q of list) {
      if (q === '#panelBody') { if (u) await p.evaluate(() => { const W = __walk; W.need('stage'); W.place('stage', W.ST.stage.spawn.x, W.ST.stage.spawn.z, 0); W.S.mode = 'walk'; }), await sleep(1500), await tap('.wk-main'); else await p.evaluate(() => document.querySelector('#labels .tag')?.click()); await sleep(2500); }
      const r = await p.evaluate((q) => { const e = document.querySelector(q); __log.length = 0; if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + Math.min(r.width / 2, 150), r.top + Math.min(r.height / 2, 60)] : null; }, q); if (!r) { console.log('  略過', n, q, '（這個大小沒有顯示）'); continue; }
      const cdp = await p.createCDPSession(), t0 = Date.now() / 1000; await Promise.all([['touchStart', 0], ['touchEnd', 0.05], ['touchStart', 0.16], ['touchEnd', 0.21]].map(([type, dt]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: r[0], y: r[1] }] : [], timestamp: t0 + dt }))); await sleep(700); const L = await p.evaluate(() => __log), S = L.filter((l) => l[0] === 'touchstart'), E = L.filter((l) => l[0] === 'touchend'); ok(S.length === 2 && E.length === 2 && (S[1][1] || E[1][1]), `${n} ${q} 第二下擋住了 ${JSON.stringify(L.map((l) => l.slice(0, 2).join(':')))}`);
    }
    ok(await p.evaluate(() => (visualViewport.scale === 1)), n + ' 沒有放大');
  }
}
ok(!p.errs.length, '沒有錯誤 ' + p.errs.slice(0, 3).join(' | ').slice(0, 500)); await b.close(); process.exit(bad ? 1 : 0);
