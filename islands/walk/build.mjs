// 沉浸式參觀（打樣）的頁面產生器：讀 ../index.html（正式的俯瞰版，一個位元組都不改），在指定的幾個地方接上 walk.js，寫成 walk/index.html。
// 正式版更新後重跑一次就會跟上：node islands/walk/build.mjs；找不到要接的地方會直接報錯，不會產生半套的頁面。
// node islands/walk/build.mjs --check：只檢查 walk/index.html 是不是最新的，不寫檔。
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(here, '../index.html'), 'utf8');
const VER = fs.readFileSync(path.join(here, 'walk.js'), 'utf8').match(/export const VER = '(v\d{6}\.\d+)'/)[1], ISLES = fs.readFileSync(path.join(here, 'walk.js'), 'utf8').match(/\.\/isles\.js\?v=(v[\d.]+)/)[1];
let out = src;
function patch(name, from, to) {
  const n = out.split(from).length - 1;
  if (n !== 1) throw new Error(`接點「${name}」在 islands/index.html 找到 ${n} 次（要剛好 1 次），正式版可能改過，請更新 build.mjs`);
  out = out.replace(from, () => to);
}
// 新年煙火秀（12/31～1/3）只在正式頁演：走路頁不載入、不倒數、天色也不變
function cut(name, a, b) { const i = out.indexOf(a), j = out.indexOf(b, i); if (i < 0 || j < 0 || out.indexOf(a, i + 1) >= 0) throw new Error(`接點「${name}」在 islands/index.html 找不到，請更新 build.mjs`); out = out.slice(0, i) + out.slice(j); }
cut('煙火樣式', '<link rel="stylesheet" href="newyear/show.css', '<script src="../game/qrcode.js" defer></script>');
{ const n = out.length; out = out.replace(/  <p class="count bottle-count" id="nyLine".*\n/, ''); if (out.length === n) throw new Error('接點「煙火重看」在 islands/index.html 找不到，請更新 build.mjs'); }
cut('煙火載入', '\nconst nyLoad = ', '\nconst animeFile = ');
cut('煙火開場', '\n/* ---------- 新年煙火秀：見 newyear/show.js', '\n/* ---------- 第一格之前的準備');
// 正式頁自己接了動畫風（anime-map.js）；走路頁先拿掉，留給 walk/anime/build.mjs 接走路專用的版本
{ const A = "\n/* ---------- 動畫風（Steven 12/31", B = '\n/* ---------- 第一格之前的準備', i = out.indexOf(A), j = out.indexOf(B, i); if (i < 0 || j < 0) throw new Error('接點「動畫風」在 islands/index.html 找不到，請更新 build.mjs'); out = out.slice(0, i) + out.slice(j); }
{ const n = out.length; out = out.replace(/\nconst animeFile = .*/, ''); if (out.length === n) throw new Error('接點「動畫風載入」在 islands/index.html 找不到，請更新 build.mjs'); }
// 載入畫面跟正式頁同一份：先下載的檔案換成走路頁用的，提示換成走路的
patch('先下載', '<link rel="modulepreload" href="anime-map.js?v=4">', `<link rel="modulepreload" href="walk/walk.js?v=${VER}">\n<link rel="modulepreload" href="walk/isles.js?v=${ISLES}">`);
{ const n = out.length; out = out.replace(/<link rel="modulepreload" href="walk\/anime\/[^\n]*\n/g, ''); if (out.length === n) throw new Error('接點「先下載動畫風」在 islands/index.html 找不到，請更新 build.mjs'); }
{ const a = out.indexOf('<i>島很多，第一次打開會久一點</i>'), b = out.indexOf('</div>', a); if (a < 0) throw new Error('接點「載入提示」在 islands/index.html 找不到，請更新 build.mjs'); out = out.slice(0, a) + '<i>島很多，第一次打開會久一點</i><i>左邊推著走，右邊轉頭看</i><i>走近小人偶，可以打招呼</i><i>回到竹筏上，就能去下一座島</i><i>打開地圖，點一座島就出發</i>' + out.slice(b); }
patch('動畫風合併前', '\n    if (ANIME) ANIME.dressAll();   // 動畫風：還沒換材質的建築先換完再合併', '');
patch('動畫風合併分組', 'ANIME && m.userData.mk ? m.userData.mk : (mutable.has(m)', '(mutable.has(m)');
patch('動畫風合併欄位', " && !(ANIME && o.material.userData.mk && (k === 'aL' || k === 'aC'))", '');
patch('動畫風減量 1', ' if (ANIME) ANIME.setLevel(1);', '');
patch('動畫風減量 2', ' if (ANIME) ANIME.setLevel(2);', '');
// 頁首：相對路徑仍然從 islands/ 算起；標題寫明是打樣；不掛桌面圖示的設定檔（免得加到主畫面時存成打樣頁）
patch('base', '<meta charset="UTF-8">', '<meta charset="UTF-8">\n<!-- 這個檔案由 walk/build.mjs 產生，請不要直接改 -->\n<base href="../">');
patch('標題', '<title>全真群島｜2027 全真社青</title>', '<title>全真群島・搭船走走看（打樣）</title>');
patch('分享標題', '<meta property="og:title" content="你登島了嗎？｜全真群島・2027 全真社青">', '<meta property="og:title" content="搭船走走看（打樣）｜全真群島">');
patch('manifest', '<link rel="manifest" href="islands.webmanifest?v=2">\n', '');
patch('樣式', '<style>\n  /* 版面：全螢幕 3D 群島', `<link rel="stylesheet" href="walk/walk.css?v=${VER}">\n<style>\n  /* 版面：全螢幕 3D 群島`);
patch('載入', "import { makeDragon } from './dragon.js';", `import { makeDragon } from './dragon.js';\nimport { createWalk } from './walk/walk.js?v=${VER}';\nvar WALK = null;`);
// 打樣頁不算進造訪統計
patch('統計', "const GOAT_CODE = 'quanzhen-islands';", "const GOAT_CODE = '';");
patch('徽章', 'function award(id) {\n  if (BS.got[id]) return;', 'function award(id) {\n  return;   // 打樣頁不頒徽章，留給正式版\n  if (BS.got[id]) return;');
// 記下木橋的位置（航線要避開）
// 竹筏：由打樣開，不跑原本的來回航班
patch('竹筏', 'const smooth = (x) => x * x * (3 - 2 * x);\nanimators.push((t) => {', 'const smooth = (x) => x * x * (3 - 2 * x);\nanimators.push((t) => {\n  if (WALK && WALK.raft(t)) return;');
patch('迎賓拉炮', 'if (raftPrevC < DWELL + LEG && c >= DWELL + LEG) {', 'if (!WALK && raftPrevC < DWELL + LEG && c >= DWELL + LEG) {');
// 俯瞰版的歡迎卡、網址跳島在這裡用不到
patch('歡迎卡', 'if (!seenHowto && !location.hash) later(() => nyAfter(showHowto), 900);', '');
patch('跳島', "openFromHash();\naddEventListener('hashchange', openFromHash);", '');
// 每一幀：俯瞰的鏡頭算完之後換成跟拍；直接畫到畫面上（不經過移軸），邊緣比較平滑也比較省
patch('寫字的表單', "const writeEl = $('write'),", "const FORMS = [...document.querySelectorAll('.write')], writeEl = $('write'),");
patch('送出後的提示', "tip.textContent = msg; tip.classList.add('on');", "tip.textContent = msg; tip.classList.add('on', 'say');");
patch('每一幀', '  if (NY) NY.frame(rawDt);\n  composer.render();\n  placeTags();', '  if (WALK && WALK.frame(dt, t)) WALK.render(); else { composer.render(); placeTags(); }');
patch('畫到畫面上', 'await warmUp(composer.renderTarget1);', 'await warmUp(null);');
patch('開場', '\ntry { controls.update(); await warmUp(', `
WALK = createWalk({
  THREE, scene, camera, renderer, composer, controls, islands, mesh, lam, canvasTex, figure, legGeo, qianMat, kunMat, hexEdge, raft, addObst, bubble, sun, water, waterShadow, soilMat, soilDarkMat, grassSideMat,
  TEMPLE, dockIsl, gateIsl, fcIsl, ROUTE_DIR, VNORMAL, VDIR, VL, DECK_Y, SND, audioInit, resumeAudio, noiseHit, ping, panTo, syncSound, mergeGeometries, reduceMotion, MOBILE, hits: [cadreHit, visitorHit],
  ready: READY, bridges: SPANS, FOV0, NEAR0, islandsNight: () => nightT, islandsWarm: () => warmT, islandsAM: () => skyAM, busy: () => !!(fcT && fcT.busy) || !!tween, stopTween: () => { tween = null; }, fcEnter: (h) => fcEnter(h), fcT: () => fcT, statues: () => FC_STATUES,
  // 島上的互動：跟正式頁同一張資訊卡、同一套點擊的東西
  card: {
    el: panel, open: (key, sel) => { const k = key === 'gate' ? 'g3' : key; select(k, sel || k); tween = null; }, close: () => setUI({ panel: 'closed' }), shown: () => { if (panelMode === 'mini') setUI({ panel: 'closed' }); return panelMode !== 'closed'; }, kind: (key) => islands[key] && islands[key].kind,
    mv: () => { stMV.want = true; select('stage'); tween = null; }, truth: () => { tvPlay(); tween = null; }, write: () => openTruthWrite(), letter: () => openWrite(), wish: () => openWrite(true),
    playing: () => { const f = document.getElementById('stFrame'); return !!(f && f.firstElementChild); }, stop: () => { const f = document.getElementById('stFrame'); if (f) f.innerHTML = ''; stMV.frame = stMV.playing = false; stMV.time = null; },   // MV 播著時關掉卡片會繼續唱，電視牆跟著跳；離開舞台島就停
    writing: () => FORMS.some((f) => !f.hidden), signup: SIGNUP_URL,
    // 這個人偶是誰：回傳 [哪座島的卡, 哪個人]
    who: (u) => u.slot != null ? [u.at || SLOTS[u.slot].key, 'm:' + u.slot] : u.person != null && u.person >= 0 && realPeople[u.person] ? [homeOf(realPeople[u.person]), 'p:' + u.person] : u.teacher != null && TEACHERS[u.teacher] ? [TEACHERS[u.teacher].key, 't:' + u.teacher] : u.master != null ? ['temple', 'd:' + u.master] : null,
    // 點畫面點到什麼；here＝人偶站的那座島，別座島不算
    hit: (x, y, here) => {
      ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); const on = (L) => ray.intersectObjects(L, false)[0];
      if (here === 'stage' && on(stageHit)) return { t: 'mv' }; if (here === 'truth' && on(truthHit)) return { t: 'truth' }; if (here === 'truth' && on(megaHit)) return { t: 'write' };
      if (here === 'zhongyi' && on(partyHit)) return { t: 'isle' };
      if (here === 'bottle') { for (const q of bottleIsl.signs) { const p = q.getWorldPosition(new THREE.Vector3()); if (ray.ray.distanceToPoint(p) < 0.75 && ray.ray.origin.distanceTo(p) < 25) return { t: 'letter' }; } const b = on(bottleHit); if (b) return { t: 'card', key: 'bottle', sel: b.object.userData.bottle >= 0 ? 'b:' + b.object.userData.bottle : 'bottle' }; }
      const mb = on(mapBoardHit); if (mb && mb.distance < 25) return { t: 'map' };
      const g = islands[here === 'gate' ? 'g3' : here], h = g && ray.intersectObject(g.group, true).find((q) => q.object.visible && !q.object.isPoints && !q.object.isSprite); if (!h) return null;
      for (let f = h.object; f; f = f.parent) if (f.userData && (f.userData.slot != null || f.userData.person != null || f.userData.teacher != null || f.userData.master != null)) return { t: 'who', u: f.userData, o: f };
      return h.object.isInstancedMesh || h.point.y < 0.3 ? null : { t: 'isle' };
    },
  },
});
try { controls.update(); await warmUp(`);
const file = path.join(here, 'index.html');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) { console.error('walk/index.html 不是最新的，請重跑 node islands/walk/build.mjs'); process.exit(1); }
  console.log('walk/index.html 是最新的', VER);
} else { fs.writeFileSync(file, out); console.log('已產生 walk/index.html', VER, (out.length / 1024).toFixed(0) + ' KB'); }
