// 新年煙火秀打樣頁的產生器：讀 ../index.html（正式頁，一個字都不改），接上 show.js，寫成 newyear/index.html。
// 正式頁更新後重跑：node islands/newyear/build.mjs；--check 只檢查是不是最新的。找不到要接的地方會直接報錯。
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const VER = fs.readFileSync(path.join(here, 'fireworks.js'), 'utf8').match(/export const VER = '(v\d{6}\.\d+)'/)[1];
for (const f of ['show.js', 'fireworks.js', 'dance.js']) for (const m of fs.readFileSync(path.join(here, f), 'utf8').matchAll(/\.js\?v=(v[\d.]+)'/g)) if (m[1] !== VER) throw new Error(`${f} 裡載入的版本是 ${m[1]}，要跟 ${VER} 一樣`);
let out = fs.readFileSync(path.join(here, '../index.html'), 'utf8');
function patch(name, from, to) {
  const n = typeof from === 'string' ? out.split(from).length - 1 : (out.match(new RegExp(from, 'g')) || []).length;
  if (n !== 1) throw new Error(`接點「${name}」在 islands/index.html 找到 ${n} 次（要剛好 1 次），正式頁可能改過，請更新 build.mjs`);
  out = out.replace(from, () => to);
}
/* ---- 只有打樣頁要的 ---- */
patch('base', '<meta charset="UTF-8">', '<meta charset="UTF-8">\n<!-- 這個檔案由 newyear/build.mjs 產生，請不要直接改 -->\n<meta name="robots" content="noindex">\n<base href="../">');
patch('標題', '<title>全真群島｜2027 全真社青</title>', '<title>全真群島・新年煙火秀（打樣）</title>');
patch('manifest', '<link rel="manifest" href="islands.webmanifest?v=2">\n', '');
patch('版本', /<span class="ver">v[\d.]+<\/span>/, `<span class="ver">${VER}・新年煙火秀打樣</span>`);
patch('統計', "const GOAT_CODE = 'quanzhen-islands';", "const GOAT_CODE = '';");   // 打樣頁不算進造訪統計
patch('造訪人次', "const add = location.hostname === 'steven4dev.github.io' && ", 'const add = false && ');
/* ---- 上架時正式頁也要接的 ---- */
// 一打開就決定要不要演開場：要演的話，歡迎卡和按鈕從第一格就先讓開，不會閃一下
patch('頁首', '</style>\n<script src="../game/qrcode.js"></script>', `</style>
<link rel="stylesheet" href="newyear/show.css?v=${VER}">
<script>
/* 新年煙火秀（12/31～1/3）：從分享連結直接去某座島或某張卡（網址有 # 或指定參數）、從小遊戲或走走看回來、按上一頁的人，不演開場 */
(function () { try {
  var q = new URLSearchParams(location.search), ny = q.get('ny'), t = Date.now(), at = ny === '1' || (t >= Date.UTC(2026, 11, 30, 16) && t < Date.UTC(2027, 0, 3, 16));
  var go = location.hash.length > 1 || ['jishi', 'puti', 'fuchen', 'chef', 'touhu', 'stage', 'omg', 'room', 'vs', 'from'].some(function (k) { return q.has(k); });
  var r = document.referrer && new URL(document.referrer), home = /\\/islands\\/(index\\.html)?$|\\/islands\\/newyear\\/(index\\.html)?$/, back = r && r.origin === location.origin && /\\/(islands|game|games)\\//.test(r.pathname) && !home.test(r.pathname);
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  if (!at || ny === '0' || ny === 'hour' || go || back || (nav && nav.type === 'back_forward')) return;
  window.__nyOpen = true; document.documentElement.classList.add('ny-show');
  setTimeout(function () { if (!window.__ny) { window.__nyOpen = false; document.documentElement.classList.remove('ny-show'); (window.__nyQ || []).forEach(function (f) { f(); }); } }, 20000);   // 3D 沒跑起來：把介面還給使用者
} catch (e) {} })();
</script>
<script src="../game/qrcode.js"></script>`);
patch('重看', '  <p class="count brand-next" id="brandNext"></p>\n', '  <p class="count brand-next" id="brandNext"></p>\n  <p class="count bottle-count" id="nyLine" role="button" tabindex="0" style="white-space:nowrap" hidden>🎆 新年煙火秀・<span class="go">再看一次 ›</span></p>\n');
patch('載入', "import { makeDragon } from './dragon.js';", `import { makeDragon } from './dragon.js';\nimport { createShow } from './newyear/show.js?v=${VER}';\nlet NY = null; const nyAfter = (f) => { if (window.__nyOpen) (window.__nyQ = window.__nyQ || []).push(f); else f(); };`);
patch('歡迎卡', 'if (!seenHowto && !location.hash) setTimeout(showHowto, 900);', 'if (!seenHowto && !location.hash) setTimeout(() => nyAfter(showHowto), 900);');
patch('按鈕名字', '\nsetTimeout(maybeTips, 1600);', '\nsetTimeout(() => nyAfter(maybeTips), 1600);');
patch('天色', "const sky = skyMode === 'auto' ? skyAt(m)", "const sky = NY && NY.dark ? { n: 1, w: 0, am: false } : skyMode === 'auto' ? skyAt(m)");
patch('深色', "const dark = skyMode === 'auto' ?", "const dark = NY && NY.dark ? true : skyMode === 'auto' ?");
patch('天色快慢', 'const stepN = dt / 0.6;', 'const stepN = dt / (NY && NY.slow ? 1.7 : 0.6);');
patch('量順暢度', 'if (qLevel >= Q_STEPS.length || t < 14) return;', 'if (qLevel >= Q_STEPS.length || t < 14) return;\n  if (NY && NY.slow) { fpsFrom = 0; return; }   // 煙火秀自己會調，演完再量群島');
patch('品牌卡', "const foldable = panelMode !== 'closed' || searching,", "const foldable = panelMode !== 'closed' || searching || !!(NY && NY.guide.on),");   // 引導小卡開著時，品牌卡先收合；點一下還是可以展開
patch('取景', "if (RIDE.on || BAL.on || window.__omView) {", "if (RIDE.on || BAL.on || window.__omView || (NY && NY.on)) {");
patch('點島', "renderer.domElement.addEventListener('pointerup', (e) => {\n  if (!downXY", "renderer.domElement.addEventListener('pointerup', (e) => {\n  if (NY && NY.on) return;   // 看煙火時點畫面只開聲音，不跳到島上\n  if (!downXY");
patch('輕音樂', 'SND.music ? 0.8 * duck : 0', 'SND.music && !(NY && NY.slow) ? 0.8 * duck : 0');   // 看秀時放交響樂，群島的輕音樂先停
// 切到別的 App 再回來沒聲音（Steven 12/31：「切換回瀏覽器的時候聲音消失」）：iPhone 的聲音引擎有時叫不醒，有時回報「正在播放」其實沒聲音。
// 離開過就記下來，回來後第一次放開手指時把聲音引擎整組換新（跟執禮之路、心魔島同一套做法）；正式頁和走走看用的是同一段程式，也有同樣的問題
patch('離開記下來', "  if (document.hidden) SND.ctx.suspend(); else resumeAudio();\n", "  if (document.hidden) { SND.stale = matchMedia('(pointer: coarse)').matches; SND.ctx.suspend(); } else resumeAudio();\n");
patch('被打斷', "ctx.addEventListener('statechange', () => { syncSoundHint();", "ctx.addEventListener('statechange', () => { if (ctx !== SND.ctx) return; if (ctx.state === 'interrupted') SND.stale = true; syncSoundHint();");
patch('回來再等一次點擊', "  if (SND.ctx.state !== 'running') { armWake(); SND.ctx.resume().then(syncSoundHint, () => {}); }\n", "  if (SND.stale) armWake();\n  if (SND.ctx.state !== 'running') { armWake(); SND.ctx.resume().then(syncSoundHint, () => {}); }\n");
patch('換新引擎', "  if (e && e.type === 'pointerdown' && e.pointerType !== 'mouse') return;\n  audioInit();\n", `  if (e && e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
  if (SND.stale && SND.ctx && !['perm', 'calib', 'blow'].includes(PT.phase)) {   // 開著麥克風時不換
    const old = SND.ctx; SND.stale = false; SND.ctx = null; for (const tr of trains) tr.userData.snd = null; jsWaterNode = null; RIDE.wind = null; try { old.close().catch(() => {}); } catch (err) {}
  }
  audioInit();
`);
patch('每一幀', '  composer.render();\n  placeTags();', '  if (NY) NY.frame(rawDt);\n  composer.render();\n  placeTags();');
patch('開場', '\ntick();\n', `
/* ---------- 新年煙火秀：見 newyear/show.js ---------- */
try {
  NY = createShow({ THREE, composer, scene, camera, renderer, islands, tops: Object.fromEntries(tags.filter((t) => islands[t.isl.key]).map((t) => [t.isl.key, t.h])), SND, noiseHit, ping, water, hemi, white: new THREE.Color('#ffffff'), MOBILE, reduceMotion, movers: [[lookout, 11, 18, 4], [kinto, 9, 4, 3]],
    target: controls.target, home: HOME_VIEW, brand, panel, tilt: [[hTilt, 'h', () => innerWidth], [vTilt, 'v', () => innerHeight]], night: () => nightT, level: () => qLevel, updateSky, measureFree,
    flyTo: (t, p, d, then) => { controls.autoRotateSpeed = 0.25; flyTo(t, p, d, then || null); }, pose: () => ({ t: controls.target.clone(), p: camera.position.clone(), spin: controls.autoRotate }), spin: () => { controls.autoRotate = true; }, refresh: () => setUI({}), touch: TOUCH,
    joined: () => !!BS.got.joined, join: () => openJoin(), play: () => { if (!navOpen) navOpen = new Set(); showNavPop(true); if (!navOpen.has('games')) navPop.querySelector('[data-tog=games]')?.click(); }, seen: () => { try { localStorage.setItem('islands-howto', '1'); } catch (e) {} },
    syncHint: () => syncSoundHint(), busy: () => !!(fcT.busy || fcT.rafStop) || RIDE.on || BAL.on || searching || panelMode === 'open', quiet: () => { showNavPop(false); showSoundPop(false); showRidePop(false); setUI({ panel: 'closed', dock: false }); } });
  NY.F.compile(); window.__ny = NY;
  const nyLine = document.getElementById('nyLine'), again = () => NY.start(); nyLine.hidden = !NY.inDates(Date.now()); setInterval(() => { nyLine.hidden = !NY.inDates(Date.now()); }, 30000);
  nyLine.addEventListener('click', (e) => { e.stopPropagation(); again(); }); nyLine.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); again(); } });
} catch (e) { console.error('煙火秀出錯，群島照常', e); NY = null; window.__nyfail = String(e); window.__nyOpen = false; document.documentElement.classList.remove('ny-show'); (window.__nyQ || []).forEach((f) => f()); }
tick();
`);
const file = path.join(here, 'index.html');
if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) { console.error('newyear/index.html 不是最新的，請重跑 node islands/newyear/build.mjs'); process.exit(1); } console.log('newyear/index.html 是最新的', VER); }
else { fs.writeFileSync(file, out); console.log('已產生 newyear/index.html', VER); }
