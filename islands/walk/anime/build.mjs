// 動畫風打樣的頁面產生器：讀 ../index.html（搭船走走看，只讀不改），接上 anime.js，寫成 walk/anime/index.html。
// 走走看重新產生之後，這裡再跑一次就會跟上：node islands/walk/anime/build.mjs；找不到要接的地方會直接報錯。
// node islands/walk/anime/build.mjs --check：只檢查是不是最新的，不寫檔。
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const VER = fs.readFileSync(path.join(here, 'anime.js'), 'utf8').match(/export const VER = '(v\d{6}\.\d+)'/)[1];
for (const f of ['houses', 'props']) if (!fs.readFileSync(path.join(here, 'anime.js'), 'utf8').includes(`./${f}.js?v=${VER}'`)) throw new Error(`anime.js 引入 ${f}.js 的版本要跟 VER 一樣，不然手機會拿到舊檔`);
let out = fs.readFileSync(path.join(here, '../index.html'), 'utf8');
function patch(name, from, to) {
  const n = out.split(from).length - 1;
  if (n !== 1) throw new Error(`接點「${name}」在 walk/index.html 找到 ${n} 次（要剛好 1 次），請更新 anime/build.mjs`);
  out = out.replace(from, () => to);
}
patch('註記', '<!-- 這個檔案由 walk/build.mjs 產生，請不要直接改 -->', '<!-- 這個檔案由 walk/anime/build.mjs 產生，請不要直接改 -->');
patch('base', '<base href="../">', '<base href="../../">');
patch('標題', '<title>全真群島・搭船走走看（打樣）</title>', '<title>全真群島・搭船走走看</title>');
patch('分享標題', '<meta property="og:title" content="搭船走走看（打樣）｜全真群島">', '<meta property="og:title" content="搭船走走看｜全真群島">');
patch('載入', "import { makeDragon } from './dragon.js';", `import { makeDragon } from './dragon.js';\nimport { createAnime } from './walk/anime/anime.js?v=${VER}';`);
// 木橋接在哪一邊：新的群島有 ROADS 表，舊的只有走路頁記下來的兩頭
const BR = /\nconst ROADS = \[/.test(out) ? 'roads: ROADS, bridges: []' : 'roads: null, bridges: WALK_BRIDGES';
patch('開場', '\nWALK = createWalk({', '\nconst ANIME = createAnime({ THREE, scene, mesh, hexEdge, fcIsl, dockIsl, gateIsl, islands, ROUTE_DIR, ' + BR + ', addObst, obstOf, canvasTex, mergeGeometries, sun, reduceMotion, islandsNight: () => nightT, islandsWarm: () => warmT });\nfor (const s of ANIME.plantSteps()) await rest(...s);\nWALK = createWalk({ allIsles: true, roads: ROADS, edgeAt, kintoCloud: () => kinto.userData.cloud.clone(),');
// 讀經會考的拱門（只有 2027/1/2）：等樹種好才立起來，樹的位置跟平常一樣
{ const A = '\n/* ---------- 讀經會考當天', B = '/* ---------- 會考拱門到這裡 ---------- */\n', i = out.indexOf(A), j = out.indexOf(B, i); if (i < 0 || j < 0) throw new Error('接點「會考拱門」在 walk/index.html 找不到，請更新 anime/build.mjs'); const t = out.slice(i, j + B.length); out = out.slice(0, i) + '\n' + out.slice(j + B.length); patch('會考拱門', '\nWALK = createWalk({', t + 'WALK = createWalk({'); }
patch('種草', '\n});\ntry { controls.update(); await warmUp(', '\n});\nfor (const s of ANIME.liveSteps(WALK)) await rest(...s);\ntry { controls.update(); await warmUp(');
patch('先下載', '<link rel="modulepreload" href="walk/walk.js', ['anime', 'houses', 'props'].map((f) => `<link rel="modulepreload" href="walk/anime/${f}.js?v=${VER}">\n`).join('') + '<link rel="modulepreload" href="walk/walk.js');
// 頁面把不會動的零件合併成一塊時：換過材質的零件要留住自己的兩份資料，而且不管原本什麼顏色都併在一起
patch('合併前', '\n    clearInterval(timer);\n', '\n    clearInterval(timer); ANIME.dressAll();\n');
patch('合併分組', "const matKey = (m) => (mutable.has(m)", "const matKey = (m) => m.userData.mk ? m.userData.mk : (mutable.has(m)");
patch('合併欄位', "if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);", "if (k !== 'position' && k !== 'normal' && !(o.material.userData.mk && (k === 'aL' || k === 'aC'))) g.deleteAttribute(k);");
const file = path.join(here, 'index.html');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) { console.error('walk/anime/index.html 不是最新的，請重跑 node islands/walk/anime/build.mjs'); process.exit(1); }
  console.log('walk/anime/index.html 是最新的', VER);
} else { fs.writeFileSync(file, out); console.log('已產生 walk/anime/index.html', VER, (out.length / 1024).toFixed(0) + ' KB'); }
