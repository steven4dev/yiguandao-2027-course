// 載入畫面的測試。跑法：NODE_LIB=/某處/lib.mjs node islands/tests/loading.mjs files|moving|storm|css|art|net|gl|err|slow|ny|song|link|walk
// lib.mjs 要有 open/sleep：open(寬, 高, { url, cpu, net, soft, ref, now, cfg: { edit, hang, fail, cssDelay } })，旁邊裝 puppeteer-core、@sparticuz/chromium、three@0.160.0
import fs from 'fs';
const what = process.argv[2], arg = process.argv[3] || ''; let bad = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) bad++; };
const isl = new URL('../', import.meta.url), rd = (f) => fs.readFileSync(new URL(f, isl), 'utf8'), DAY = Date.parse('2027-01-08T10:20:00+08:00'), NY = Date.parse('2026-12-31T14:20:00+08:00');
if (what === 'files') {
  for (const f of ['index.html', 'walk/index.html', 'walk/anime/index.html']) {
    const t = rd(f), im = t.indexOf('<script type="importmap">'), mp = t.indexOf('<link rel="modulepreload"'); ok(im > 0 && im < mp, `${f}：importmap 在先下載的檔案前面`); ok(t.indexOf('id="load"') < t.indexOf('id="stage"'), `${f}：載入畫面在 <body> 最前面`);
    const L = [...t.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https/.test(u)), src = (u) => u.replace(/\?.*/, ''), all = [t, ...L.map((u) => rd(src(u)))].join('\n');
    for (const u of L) if (!all.includes(u.split('/').pop() + "'")) ok(false, `${f}：先下載 ${u}，可是沒有人 import 這個版次`); ok(L.length >= 6, `${f}：先下載 ${L.length} 個自己的檔案，版次都對`);
    const n = +t.match(/const BUILD_N = (\d+)/)[1], c = t.split("await rest('build', ++built, BUILD_N);").length - 1; ok(n === c, `${f}：蓋島分 ${c} 段，BUILD_N 是 ${n}`);
    ok(!/<link rel="stylesheet"(?![^>]*data-late)[^>]*(https|truth-hand|newyear)/.test(t), `${f}：沒有會擋住第一個畫面的樣式表`);
  }
  const v = rd('newyear/fireworks.js').match(/VER = '(v[\d.]+)'/)[1]; ok(rd('index.html').includes(`'newyear/' + f + '?v=${v}'`), `煙火秀先下載的版次是 ${v}`); process.exit(bad ? 1 : 0);
}
const { open, sleep } = await import(process.env.NODE_LIB), W = +process.env.W || 402, H = +process.env.H || 874, url = process.env.PAGE || '';
const over = (p, ms = 55000) => p.waitForFunction('window.__load && __load.over', { timeout: ms, polling: 200 }).then(() => true, () => false);
const end = async (p) => { if (p.errs.length) ok(false, '頁面錯誤 ' + [...new Set(p.errs.map((e) => e.split('\n').slice(0, 2).join(' ').replace(/http:\S*\/islands\//, '')))].join('｜')); process.exit(bad ? 1 : 0); };
const ui = (p) => p.evaluate(() => { const v = (id) => { const e = document.getElementById(id); return e && e.getClientRects().length ? e.textContent : ''; }, b = document.getElementById('ldAgain'), r = b && b.getBoundingClientRect(); return { why: v('ldWhy'), now: v('ldNow'), btn: v('ldAgain'), hit: !!r && r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b, in: !!r && r.bottom <= innerHeight, wide: [...document.querySelectorAll('#load p, #load i, #load b, #load button')].filter((e) => { const q = document.createRange(); q.selectNodeContents(e); const c = q.getBoundingClientRect(); return c.width && (c.left < 0 || c.right > innerWidth); }).map((e) => e.textContent) }; });
if (what === 'moving') {   // 主執行緒塞住 3 秒，用合成器錄影數一數畫面有沒有繼續變
  const p = await open(W, H, { url, now: DAY, soft: arg === 'soft', cfg: { edit: (t) => t.replace("await rest('build', ++built, BUILD_N);", "await new Promise((r) => setTimeout(r, 400)); { const n = () => performance.timeOrigin + performance.now(), a = n(); console.log('b0', a); while (n() - a < 3000); console.log('b1', n()); }") } });
  const F = [], B = {}; p.on('console', (m) => { const a = m.text().split(' '); if (/^b[01]$/.test(a[0])) B[a[0]] = +a[1]; }); p.cdp.on('Page.screencastFrame', (f) => { F.push([f.metadata.timestamp * 1000, f.data]); p.cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await p.cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); p.go(); for (let i = 0; i < 80 && !B.b1; i++) await sleep(250); const L = F.filter(([t]) => t > B.b0 + 100 && t < B.b1 - 50), n = new Set(L.map((x) => x[1])).size; ok(n > 20, `主執行緒停住 3 秒，期間畫出 ${n} 張不一樣的畫面`); await end(p);
}
if (what === 'storm') {   // 每一次讓畫面動的空檔，都亂按、轉螢幕、切走再回來：蓋到一半的程式不能出錯
  const p = await open(W, H, { url, now: arg === 'ny' ? NY : DAY, cfg: { edit: (t) => t.replace('performance.now() - restAt > 90', 'true').replace('const paint = () => ', "const paint = async () => { window.__n = (window.__n || 0) + 1; for (const e of ['resize', 'focus', 'pageshow', 'pointerdown', 'pointermove', 'pointerup', 'blur', 'orientationchange']) (e[0] === 'p' && e !== 'pageshow' ? document.body : window).dispatchEvent(new Event(e, { bubbles: true })); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); for (const key of ['Escape', 'ArrowLeft', 'Tab']) dispatchEvent(new KeyboardEvent('keydown', { key })); await new Promise((r) => setTimeout(r, 12)); return paint0(); }; const paint0 = () => ") } });
  p.go(); ok(await over(p), '載入完成'); console.log('空檔', await p.evaluate('__n')); await sleep(1500); await end(p);
}
if (what === 'css') { const p = await open(W, H, { url, now: DAY, cfg: { hang: /gfonts/ } }); p.go(); await sleep(1500); const fp = await p.evaluate(() => performance.getEntriesByType('paint')[0]?.startTime | 0); ok(fp > 0 && fp < 1200, `字型檔一直不來，第一個畫面 ${fp} 毫秒就出現`); ok(await over(p), '照樣打開'); await end(p); }
if (what === 'art') {   // 島和竹筏的圖：三頁都拿得到；一直不來也照樣有海、有字、打得開
  const q = await open(W, H, { url, now: NY }), got = new Set(), three = !url;   // 走走看沒有新年開場，白天只要兩張
  q.on('response', (r) => { if (/loading\/.*webp/.test(r.url())) got.add(r.url().split('/').pop().split('?')[0] + ' ' + r.status()); }); q.go(); await q.waitForFunction("/pic/.test(load.className) && /raft/.test(load.className)" + (three ? ' && /pin/.test(load.className)' : ''), { timeout: 20000 }).then(() => ok(true, '要用的圖都到了'), () => ok(false, '圖沒有到')); console.log([...got]); ok([...got].every((x) => x.endsWith('200')) && got.size === (three ? 3 : 2), '沒有找不到的圖'); await q.end();
  const p = await open(W, H, { url, now: DAY, cfg: { hang: /loading\/.*webp/ } }); p.go(); await sleep(1500); ok((await ui(p)).now.length > 2, '圖一直不來，文字照樣在'); ok(await over(p), '照樣打開'); await end(p);
}
if (what === 'net' || what === 'gl' || what === 'err' || what === 'slow') {
  const C = { net: { fail: /three\.module/ }, slow: { hang: /OrbitControls/ }, gl: {}, err: { edit: (t) => t.replace("await rest('plant'", "throw 1; await rest('plant'").replace("const ringPool = [];", "const ringPool = []; throw new Error('測試：故意停掉');") } }[what];
  const p = await open(W, H, { url, now: NY, cfg: C, init: what === 'gl' ? () => { HTMLCanvasElement.prototype.getContext = ((g) => function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); })(HTMLCanvasElement.prototype.getContext); } : undefined });
  p.go(); let u = {}; const t0 = Date.now(); for (let i = 0; i < 160 && !u.btn; i++) { await sleep(250); u = await ui(p).catch(() => ({})); } console.log(((Date.now() - t0) / 1000).toFixed(1) + ' 秒', u); ok(u.btn === '重新整理' && u.hit && u.in, '有說明和按得到的「重新整理」'); ok(!u.wide.length, '文字沒有超出畫面'); ok(u.why.length > 4, u.now + '／' + u.why);
  if (process.env.PNG) fs.writeFileSync(process.env.PNG, await p.screenshot()); process.exit(bad ? 1 : 0);
}
if (what === 'ny' || what === 'song') {   // 新年開場：收起來的那一刻天已經是暗的；配樂一直載不到也照樣倒數
  const p = await open(W, H, { now: NY, cfg: what === 'song' ? { hang: /score\.mp3/ } : {} }); p.go(); ok(await over(p, 58000), '載入完成'); const s = await p.evaluate(() => ({ th: document.documentElement.dataset.theme, ph: __ny.S.phase, on: __ny.on, k: __ny.S.k, open: __nyOpen })); console.log(s); ok(s.on && s.th === 'dark' && s.k > 0.99, '收起來時煙火秀已經開始，天是暗的');
  if (what === 'song') ok(await p.waitForFunction("__ny.S.phase === 'count' || __ny.S.phase === 'go'", { timeout: 40000 }).then(() => true, () => false), '配樂沒有來，照樣倒數'); await end(p);
}
if (what === 'link') {   // 分享連結、從小遊戲回來：直接到目的地
  const C = { isle: { url: '#c5' }, teacher: { url: '#t-wu-mingqing' }, join: { url: '#join' }, game: { ref: 'chef-game/' }, param: { url: '?from=x' } }[arg], p = await open(W, H, { now: NY, ...C }); p.go(); ok(await over(p, 58000), '載入完成'); await p.waitForFunction("!document.getElementById('load')", { timeout: 20000 }).catch(() => {}); await sleep(1500); const s = await p.evaluate(() => ({ panel: !document.getElementById('panel').hidden, join: !document.getElementById('join').hidden, ny: !!(window.__ny && __ny.on), hid: document.documentElement.classList.contains('ny-show'), gone: !document.getElementById('load') })); console.log(s);
  ok(!s.ny && !s.hid, '沒有演開場'); ok(s.gone, '載入畫面收掉了'); if (arg === 'isle' || arg === 'teacher') ok(s.panel, '目的地的資訊卡打開了'); if (arg === 'join') ok(s.join, '船票卡打開了'); await end(p);
}
