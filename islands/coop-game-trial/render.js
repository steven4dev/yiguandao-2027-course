/* 同心島・薪火相傳｜畫面（主畫面用；也能在 Node 用 @napi-rs/canvas 算預覽圖）
   createRenderer(ctx, G, { nameOf, colorOf, isOff }) → { resize(W, H), draw(t) }
   v261224.2：場景照 Steven 選的 B「斜俯視的暖色石板小鎮」（細節在 scene.js）：地形斜投影（看得到正面、頂面、側面）、背景暖色天空和紅瓦小屋；人和機關站在頂面中間，腳下有影子；
   人偶配色照荒誕派對，角色換成群島的豆子人偶（正面輪廓跟全真島學員同一條），
   鏡頭跟著大家拉近拉遠（只是畫面，碰撞和鏡頭邊界照 coop.js） */
import * as S from './scene.js';
import { BAL_HOLD } from './coop.js';
// 12/24 手機效能工程師：舊手機（Android 回報記憶體 2GB 以下或 2 核以下；iPhone 不回報，不會自動切）自動用省電畫質，背景快取只做 1 倍；網址加 ?low=1 也可以強制
const NAV = typeof navigator !== 'undefined' ? navigator : {};
export const LOW = (NAV.deviceMemory > 0 && NAV.deviceMemory <= 2) || (NAV.hardwareConcurrency > 0 && NAV.hardwareConcurrency <= 2) || (typeof location !== 'undefined' && /[?&]low=1/.test(location.search));
export function createRenderer(cx, G, { nameOf = () => '', colorOf = () => null, isOff = () => false, view = () => ({}), lobbyDolls = null } = {}) {
  const SAFE = () => { const v = view() || {}; return [v.safeL || 0, v.safeR || 0]; };   // 手機橫拿：瀏海、動態島那兩側不放提示
let W = 0, H = 0, TS = 40, visW = 24, camT = 0, zoomW = 0;   // TS：一格幾像素；visW：畫面看得到幾格寬；camT：畫面最上面是第幾列

// 場景照 Steven 選的 B：斜斜往下看的暖色石板小鎮（RO 的精神，畫面全部原創）。v261224.2 起細節都在 scene.js：
// 天空、遠山與山城（山頂燈塔）、後排街屋、石板地形、雲，都是「換關或換螢幕大小時畫一次存成圖」，每格只貼圖，手機不會變慢。
// 每一關一個時段：清晨 → 正午 → 午後 → 黃昏 → 傍晚點燈。
const { DX, DY } = S;
const Q = LOW ? 1 : Math.min(2, (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1);   // 高解析螢幕畫細一點（最多 2 倍）
const solidAt = (L, c, r) => r >= 1 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];   // 最上面一排是看不見的天花板，不算
function newCanvas(w, h) {
  try { const C = cx.canvas && cx.canvas.constructor; if (typeof C === 'function' && C !== Object && C !== Function) { const c = new C(w, h); if (c && c.getContext) return c; } } catch (e) { /* 瀏覽器不能 new，改用 document */ }
  try { if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; if (c.getContext && c.getContext('2d')) return c; } } catch (e) { /* 沒有第二張畫布就不畫背景圖 */ }
  return null;
}
let mood = S.MOODS[0], moodFor = -1;
const bg = { sky: null, far: null, town: null, clouds: [], chim: [] };
function strip(P, Hh, K, paint) { K = Math.max(6, Math.floor(K)); const c = newCanvas(Math.round(P * K), Math.round(Hh * K)); let meta = null; if (c) meta = paint(c.getContext('2d'), K); return { cv: c, K, P, Hh, meta }; }
function ensureBg(lv) {
  if (lv !== moodFor) { moodFor = lv; mood = S.MOODS[((lv % S.MOODS.length) + S.MOODS.length) % S.MOODS.length]; bg.sky = bg.far = bg.town = null; bg.clouds = []; tileFor = null; }
  const T0 = H / NEAR_H;   // 一格最大幾像素（鏡頭最近時）
  // 天空是柔和漸層，不必畫到高解析
  if (!bg.sky || bg.sky.w !== W || bg.sky.h !== H) { const c = newCanvas(Math.max(1, Math.round(W)), Math.max(1, Math.round(H))); if (c) S.paintSky(c.getContext('2d'), W, H, mood); bg.sky = { cv: c, w: W, h: H }; }
  if (!bg.far || bg.far.T0 !== T0) { bg.far = strip(48, 11, Math.min(T0 * Q * 0.6, 60, 4000 / 48), (g, K) => S.paintFar(g, K, 48, mood)); bg.far.T0 = T0; bg.far.fill = S.mix(mood.hill[0], mood.haze, 0.45); }
  if (!bg.town || bg.town.T0 !== T0) { bg.town = strip(30, 8.4, Math.min(T0 * Q, 100, 4000 / 30), (g, K) => S.paintTown(g, K, 30, mood, 3 + moodFor)); bg.town.T0 = T0; bg.chim = bg.town.meta || []; bg.town.fill = S.mix('#c9ab7e', mood.haze, 0.3); }
  if (!bg.clouds.length) for (let i = 0; i < 3; i++) { const K = Math.min(T0 * Q, 64), c = newCanvas(Math.round(6 * K), Math.round(2.4 * K)); if (c) S.paintCloud(c.getContext('2d'), c.width, c.height, 20 + i, mood); bg.clouds.push(c); }
}
function drawStrip(s, factor, groundRow, groundInStrip, k = 1) {   // 橫向接得起來的一長條圖，依視差捲動；k：遠景縮小（越遠越小）
  if (!s || !s.cv) return;
  const u = TS * k, pw = s.P * u, off = ((camL * factor * TS / u) % s.P + s.P) % s.P * u, y0 = groundRow * TS - groundInStrip * u;
  for (let x = -off; x < W; x += pw) cx.drawImage(s.cv, x, y0, pw + 1, s.Hh * u);
  const yb = y0 + s.Hh * u - 1; if (s.fill && yb < H) { cx.fillStyle = s.fill; cx.fillRect(0, yb, W, H - yb); }   // 直放螢幕：圖底下接同色，不露出空白
}
const clouds = Array.from({ length: 8 }, (_, i) => ({ x: i * 8.5 + Math.random() * 5, y: 0.5 + Math.random() * 2.4, s: 0.5 + Math.random() * 0.55, k: i % 3 }));
const birds = Array.from({ length: 4 }, (_, i) => ({ x: Math.random() * 40, y: 1.5 + Math.random() * 2, s: 0.8 + Math.random() * 0.5, ph: Math.random() * 6 }));
function drawSky(camL, t) {
  ensureBg(G.L ? G.level : 0);
  if (bg.sky.cv) cx.drawImage(bg.sky.cv, 0, 0, W, H); else S.paintSky(cx, W, H, mood);
  drawStrip(bg.far, 0.06, 8.7 - camT * 0.3, 10, 0.6);
  for (const c of clouds) { const img = bg.clouds[c.k]; if (!img) continue; const x = ((c.x - camL * 0.1 + t * 0.06) % 70 + 70) % 70 - 8; cx.drawImage(img, x * TS, (c.y - camT * 0.4) * TS, 6 * c.s * TS, 2.4 * c.s * TS); }
  if (mood.dusk < 0.9) { cx.strokeStyle = 'rgba(60,50,60,0.55)'; cx.lineWidth = Math.max(1.2, TS * 0.03); cx.lineCap = 'round';   // 飛過的小鳥
    for (const b of birds) { const x = ((b.x + t * 0.9 * b.s - camL * 0.15) % 46 + 46) % 46 - 3, y = b.y - camT * 0.4 + Math.sin(t + b.ph) * 0.15, f = Math.sin(t * 7 + b.ph) * 0.12, s = TS * 0.16 * b.s;
      cx.beginPath(); cx.moveTo((x - 0.18) * TS, (y - f) * TS); cx.quadraticCurveTo(x * TS - s * 0.4, y * TS - s * 0.5, x * TS, y * TS); cx.quadraticCurveTo(x * TS + s * 0.4, y * TS - s * 0.5, (x + 0.18) * TS, (y - f) * TS); cx.stroke(); } cx.lineCap = 'butt'; }
  const vy = camT * 0.6, ground = 10.6 - vy;
  drawStrip(bg.town, 0.35, ground, 7);
  // 煙囪的炊煙（每格畫幾團淡淡的煙）
  if (bg.town && bg.town.cv) { const P = 30, off = ((camL * 0.35) % P + P) % P;
    for (const [hx, hy] of bg.chim) for (let rep = -1; rep <= Math.ceil(W / TS / P); rep++) { const x = hx - off + rep * P; if (x < -2 || x > W / TS + 2) continue;
      for (let k = 0; k < 4; k++) { const ph = ((t * 0.35 + k * 0.25 + hx) % 1), px = (x + ph * 0.5 + Math.sin(t + k) * 0.05) * TS, py = (ground - 7 + hy - ph * 1.3) * TS;
        cx.fillStyle = `rgba(245,240,232,${(0.35 * (1 - ph)).toFixed(2)})`; cx.beginPath(); cx.arc(px, py, TS * (0.1 + ph * 0.22), 0, 7); cx.fill(); } } }
}
let tileCache = [], tileFor = null, tileW = 0;
function drawTiles(L) {
  const pad = 1;   // 圖上方多留一格給頂面
  if (tileFor !== L || tileW !== H) {
    tileFor = L; tileW = H; tileCache = [];
    const K = Math.max(24, Math.min(LOW ? 90 : 150, Math.round(H / NEAR_H * Q))), cols = Math.max(4, Math.floor(4000 / K) - 2);
    for (let c0 = 0; c0 < L.W; c0 += cols) {   // 太寬就切成幾塊（有些手機一張圖最寬 4096）
      const n = Math.min(cols, L.W - c0) + 1, cv2 = newCanvas(n * K, (L.H + pad) * K); if (!cv2) { tileCache = null; break; }
      const g = cv2.getContext('2d'); g.translate(-c0 * K, pad * K); S.paintTerrain(g, L, K, mood, solidAt); tileCache.push({ cv: cv2, c0, n });
    }
  }
  if (!tileCache) return;
  for (const ch of tileCache) { const x = (ch.c0 - camL) * TS; if (x > W || x + ch.n * TS < 0) continue; cx.drawImage(ch.cv, x, -pad * TS, ch.n * TS, (L.H + pad) * TS); }
}
// 影子：每個人正下方第一個踩得到的地方（地面、石頭、船、別人的頭）畫一個影子；離地越高越淡越小，跳起來也看得出會落在哪
function supportY(L, p) {
  let best = L.H + 2; const c0 = Math.floor(p.x + 0.02), c1 = Math.floor(p.x + p.w - 0.02), foot = p.y + p.h - 0.02;
  for (let c = c0; c <= c1; c++) for (let r = Math.max(1, Math.ceil(foot)); r < L.H; r++) if (solidAt(L, c, r)) { best = Math.min(best, r); break; }
  const over = (o) => o.x < p.x + p.w - 0.02 && o.x + o.w > p.x + 0.02;
  for (const q of G.players) if (q !== p && over(q) && q.y >= foot) best = Math.min(best, q.y);
  for (const b of L.boulders || []) if (over(b) && b.y >= foot) best = Math.min(best, b.y);
  const B = L.boat; if (B && over(B) && B.y >= foot) best = Math.min(best, B.y);
  return best;
}
function drawShadows(L) {
  for (const p of G.players) {
    const gy = supportY(L, p); if (gy > L.H) continue;
    const hgt = gy - (p.y + p.h), mid = sx(p.x + p.w / 2), k = Math.max(0.35, 1 - hgt * 0.18);
    cx.fillStyle = `rgba(60,40,20,${(0.32 * k).toFixed(2)})`; cx.beginPath(); cx.ellipse(mid, gy * TS, p.w * TS * 0.6 * k, TS * 0.12 * k, 0, 0, 7); cx.fill();
    if (hgt > 0.6) { cx.strokeStyle = 'rgba(60,40,20,0.25)'; cx.lineWidth = 2; cx.setLineDash([3, 5]); cx.beginPath(); cx.moveTo(mid, (p.y + p.h) * TS + 4); cx.lineTo(mid, gy * TS - 4); cx.stroke(); cx.setLineDash([]); }
  }
}
let camL = 0, camC = null, camLv = null;
const sx = (wx) => (wx - camL) * TS;
const UT = () => Math.min(TS, H / 8);   // 字的大小：鏡頭拉很近時字不跟著變超大（人偶放大、字維持好讀）
function roundRect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function glow(x, y, r, col) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, '#ffd27a00'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }

function drawDoor(L, t) {   // 終點：石砌門樓（拱門、木門、門樓小屋頂、燈籠），門開了木門往內推、裡面透出暖光
  if (L.doorX < 0) return;
  const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows), x = sx(L.doorX), top = r0 * TS, base = (r1 + 1) * TS;
  const tw = TS, tx = x, dh = Math.min(TS * 2.3, base - top - TS * 0.2), dw = TS * 0.74, dxs = TS * DX, dys = TS * DY;
  const g = cx.createLinearGradient(x, 0, x + TS * 4, 0); g.addColorStop(0, G.doorOpen ? '#ffe9a8aa' : '#ffe9a822'); g.addColorStop(1, '#ffe9a800');
  cx.fillStyle = g; cx.fillRect(x + TS, top, TS * 5, base - top);
  // 城牆：門那一欄從地面一路砌到最上面（12/24 模型合理性：原本門樓獨立在平台上，看起來可以繞過去）
  const wt = -TS * 4;
  cx.fillStyle = '#a98458'; cx.beginPath(); cx.moveTo(tx + tw, wt); cx.lineTo(tx + tw + dxs, wt - dys); cx.lineTo(tx + tw + dxs, base - dys); cx.lineTo(tx + tw, base); cx.fill();
  cx.fillStyle = '#d8c09a'; cx.fillRect(tx, wt, tw, base - wt);
  cx.fillStyle = 'rgba(120,90,60,0.35)'; for (let y = base - TS * 0.42, k = 0; y > wt; y -= TS * 0.42, k++) { cx.fillRect(tx, y, tw, Math.max(1, TS * 0.025)); for (let xx = tx + (k % 2) * TS * 0.25; xx < tx + tw; xx += TS * 0.5) cx.fillRect(xx, y, Math.max(1, TS * 0.025), TS * 0.42); }
  cx.fillStyle = 'rgba(255,245,220,0.45)'; cx.fillRect(tx, wt, Math.max(1.5, TS * 0.04), base - wt); cx.fillStyle = 'rgba(70,45,25,0.4)'; cx.fillRect(tx + tw - Math.max(1.5, TS * 0.04), wt, Math.max(1.5, TS * 0.04), base - wt);
  // 拱門上方的小雨簷
  { const ry = base - dh - TS * 0.32; cx.fillStyle = '#b54d3c'; cx.beginPath(); cx.moveTo(tx - TS * 0.12, ry + TS * 0.16); cx.lineTo(tx + tw + TS * 0.12, ry + TS * 0.16); cx.lineTo(tx + tw + dxs * 0.6, ry - dys * 0.4); cx.lineTo(tx + dxs * 0.6 - TS * 0.1, ry - dys * 0.4); cx.closePath(); cx.fill(); cx.fillStyle = '#8f3c30'; cx.fillRect(tx - TS * 0.12, ry + TS * 0.12, tw + TS * 0.24, TS * 0.07); }
  // 拱門洞
  const ax = x + TS / 2, ay = base - dh;
  const arch = () => { cx.beginPath(); cx.moveTo(ax - dw / 2, base); cx.lineTo(ax - dw / 2, ay + dw / 2); cx.arc(ax, ay + dw / 2, dw / 2, Math.PI, 0); cx.lineTo(ax + dw / 2, base); cx.closePath(); };
  cx.fillStyle = '#efe0c2'; cx.beginPath(); cx.moveTo(ax - dw / 2 - TS * 0.12, base); cx.lineTo(ax - dw / 2 - TS * 0.12, ay + dw / 2); cx.arc(ax, ay + dw / 2, dw / 2 + TS * 0.12, Math.PI, 0); cx.lineTo(ax + dw / 2 + TS * 0.12, base); cx.fill();
  cx.fillStyle = '#c9b48e'; cx.fillRect(ax - TS * 0.09, ay - TS * 0.14, TS * 0.18, TS * 0.2);   // 拱心石
  if (G.doorOpen) {
    const lg = cx.createLinearGradient(0, ay, 0, base); lg.addColorStop(0, '#fff3c4'); lg.addColorStop(1, '#ffc96a'); cx.fillStyle = lg; arch(); cx.fill();
    cx.fillStyle = '#7a4a26'; for (const s2 of [-1, 1]) { cx.beginPath(); cx.moveTo(ax + s2 * dw / 2, base); cx.lineTo(ax + s2 * dw / 2, ay + dw * 0.4); cx.lineTo(ax + s2 * dw * 0.3, ay + dw * 0.5); cx.lineTo(ax + s2 * dw * 0.3, base - TS * 0.08); cx.fill(); }
    glow(ax, base - TS, TS * 2.6, '#fff1b8cc');
  } else {
    cx.fillStyle = '#7a4a26'; arch(); cx.fill();
    cx.strokeStyle = 'rgba(40,20,10,0.4)'; cx.lineWidth = Math.max(1, TS * 0.025); for (let k = 1; k < 5; k++) { const xx = ax - dw / 2 + dw * k / 5; cx.beginPath(); cx.moveTo(xx, ay + (k === 2 || k === 3 ? 0 : TS * 0.15)); cx.lineTo(xx, base); cx.stroke(); }
    cx.fillStyle = '#4a3a30'; for (const yy of [ay + dh * 0.35, ay + dh * 0.78]) cx.fillRect(ax - dw / 2, yy, dw, TS * 0.07);
    cx.strokeStyle = '#d9a64a'; cx.lineWidth = Math.max(1.5, TS * 0.03); for (const s2 of [-1, 1]) { cx.beginPath(); cx.arc(ax + s2 * TS * 0.13, ay + dh * 0.58, TS * 0.06, 0, 7); cx.stroke(); }
    const pulse = 0.5 + 0.5 * Math.sin(t * 3); glow(ax, ay + dh * 0.58, TS * (0.5 + pulse * 0.25), '#ffd27a77');
  }
  // 門樓燈籠
  const ly = ay - TS * 0.55; cx.strokeStyle = '#3e3328'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(ax, ly - TS * 0.3); cx.lineTo(ax, ly - TS * 0.12); cx.stroke();
  cx.fillStyle = '#e0452f'; roundRect(ax - TS * 0.17, ly - TS * 0.14, TS * 0.34, TS * 0.36, TS * 0.12); cx.fill(); cx.fillStyle = '#ffcf5a'; roundRect(ax - TS * 0.08, ly - TS * 0.06, TS * 0.16, TS * 0.2, TS * 0.06); cx.fill();
  glow(ax, ly + TS * 0.04, TS * (G.doorOpen ? 1.4 : 0.8), '#ffd27a99');
}
function pointer(x, y, t, txt, col = '#e8453c') {
  const b = Math.sin(t * 5) * TS * 0.12;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - TS * 0.28, y - TS * 0.55 + b); cx.lineTo(x + TS * 0.28, y - TS * 0.55 + b); cx.lineTo(x, y - TS * 0.12 + b); cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.05); cx.stroke();
  if (txt) { cx.font = `800 ${Math.max(13, UT() * 0.34)}px sans-serif`; cx.textAlign = 'center'; cx.lineWidth = Math.max(3, TS * 0.1); cx.strokeStyle = '#fff'; cx.strokeText(txt, x, y - TS * 0.7 + b); cx.fillStyle = col; cx.fillText(txt, x, y - TS * 0.7 + b); }
}
function sidePointer(x, y, t, txt, col) {   // 往右指的箭頭（指著門），字在箭頭上面
  const b = Math.sin(t * 5) * TS * 0.1;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - TS * 0.5 + b, y - TS * 0.26); cx.lineTo(x - TS * 0.5 + b, y + TS * 0.26); cx.lineTo(x - TS * 0.08 + b, y); cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.05); cx.stroke();
  cx.font = `800 ${Math.max(13, UT() * 0.34)}px sans-serif`; cx.textAlign = 'right'; cx.lineWidth = Math.max(3, TS * 0.1); cx.strokeText(txt, x - TS * 0.1, y - TS * 0.42); cx.fillStyle = col; cx.fillText(txt, x - TS * 0.1, y - TS * 0.42); cx.textAlign = 'center';
}
function edgeY(right, y) {   // 箭頭跟同一邊的「畫面外的人」頭像疊到時，箭頭往下讓開
  const r = Math.max(20, Math.min(W, H) * 0.045);
  for (const p of offscreen) { if (p.inDoor) continue; const px = (p.x + p.w / 2 - camL) * TS; if ((px > W) !== right) continue; const py = Math.max(r + 24, Math.min(H - r - 40, (p.y + p.h / 2 - camT) * TS)); if (Math.abs(py - y) < r * 2.2) y = py + r * 2.4; }
  for (const l of labels) { const ly = l.y - camT * TS; if ((right ? l.x + l.w / 2 > W - TS * 3.2 : l.x - l.w / 2 < TS * 3.2) && Math.abs(ly - y) < TS * 0.8) y = ly + TS * 0.9; }   // 名字牌也讓開
  return Math.min(H - TS * 1.2, y);
}
function edgeArrow(wx, wy, t, txt) {   // 目標在畫面外：在畫面右（左）緣放一個箭頭指過去
  const [sl, sr] = SAFE(), right = sx(wx) > W, x = right ? W - TS * 0.5 - sr : TS * 0.5 + sl, y = edgeY(right, Math.max(TS * 1.5, Math.min(H - TS * 1.2, (wy - camT) * TS))) + camT * TS, b = Math.sin(t * 5) * TS * 0.1 * (right ? 1 : -1);
  cx.fillStyle = '#e8453c'; cx.beginPath(); const d = right ? 1 : -1; cx.moveTo(x + d * TS * 0.3 + b, y); cx.lineTo(x - d * TS * 0.2 + b, y - TS * 0.3); cx.lineTo(x - d * TS * 0.2 + b, y + TS * 0.3); cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.05); cx.stroke();
  cx.font = `800 ${Math.max(13, UT() * 0.34)}px sans-serif`; cx.textAlign = right ? 'right' : 'left'; cx.lineWidth = Math.max(3, TS * 0.1); cx.strokeText(txt, x - d * TS * 0.35, y + TS * 0.1); cx.fillStyle = '#e8453c'; cx.fillText(txt, x - d * TS * 0.35, y + TS * 0.1);
}
function drawPointers(L, t) {
  if (G.call) { const q = G.players.find((r) => r.id === G.call.to); if (q) pointer(sx(q.x + q.w / 2), q.y * TS - TS * 0.9, t, '', '#e8a93a'); }
  const off = (wx) => sx(wx) > W - TS * 0.2 || sx(wx) < TS * 0.2;
  if (L.lever && !L.lever.on && !G.ladderOn && off(L.lever.x + 0.5)) edgeArrow(L.lever.x + 0.5, L.lever.y, t, '開關在前面');
  else if (!G.doorOpen && L.doorX >= 0 && off(L.doorX + 0.5) && !(L.lever && !L.lever.on && !G.ladderOn) && !(L.boat && L.boat.x < L.boat.x1)) edgeArrow(L.doorX + 0.5, Math.max(...L.doorRows) - 1, t, '門在前面');
  if (L.lever && !L.lever.on && !G.ladderOn) pointer(sx(L.lever.x + 0.5), L.lever.y * TS, t, '踩這裡');
  if (G.botAsk && !G.players.some((q) => !q.bot && q.ground && Math.abs(q.x + q.w / 2 - G.botAsk.x) < 0.5 && Math.abs(q.y + q.h - (G.botAsk.y + 1)) < 0.4)) { if (off(G.botAsk.x)) edgeArrow(G.botAsk.x, G.botAsk.y, t, G.botAsk.t); else pointer(sx(G.botAsk.x), G.botAsk.y * TS, t, G.botAsk.t); }   // 12/27 電腦夥伴指給你看
  const l = G.lamp;
  if (!G.doorOpen && L.doorX >= 0 && l && l.holder != null && !l.gone) { const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows); pointer(sx(L.doorX + 0.5), Math.max(camT * TS + TS * 1.25, (r1 + 1) * TS - Math.min(TS * 2.3, (r1 - r0 + 1) * TS - TS * 0.2) - TS * 0.5), t, '燈帶來這裡', '#e8a93a'); }   // 12/24：門上方的城牆上（不壓門樓屋頂、也不擋旁邊的人名）
  if (G.doorOpen && L.doorX >= 0) { const r1 = Math.max(...L.doorRows); pointer(sx(L.doorX + 2), (r1 - 1) * TS, t, '大家都進來', '#3aa76d'); }
}
function drawLever(L) {   // 開關：石座＋黃銅拉桿，踩下去拉桿倒向另一邊、上面的燈亮起來
  if (!L.lever) return; const x = sx(L.lever.x), y = (L.lever.y + 1) * TS, on = L.lever.on, cxl = x + TS / 2;
  cx.fillStyle = '#a98458'; cx.fillRect(cxl - TS * 0.3, y - TS * 0.32, TS * 0.6, TS * 0.32); cx.fillStyle = '#d8c09a'; cx.fillRect(cxl - TS * 0.3, y - TS * 0.32, TS * 0.6, TS * 0.08);
  cx.strokeStyle = '#6a4a30'; cx.lineWidth = TS * 0.07; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(cxl, y - TS * 0.3); cx.lineTo(cxl + (on ? 0.3 : -0.3) * TS, y - TS * 0.78); cx.stroke(); cx.lineCap = 'butt';
  cx.fillStyle = '#d9a64a'; cx.beginPath(); cx.arc(cxl + (on ? 0.3 : -0.3) * TS, y - TS * 0.8, TS * 0.09, 0, 7); cx.fill();
  cx.fillStyle = on ? '#ffd27a' : '#c9b08a'; roundRect(cxl - TS * 0.12, y - TS * 0.46, TS * 0.24, TS * 0.14, 4); cx.fill();
  if (on) glow(cxl, y - TS * 0.4, TS, '#ffe08aaa');
}
function drawLadder(L) {
  for (const t of L.ladder) {
    const x = sx(t.c), y = t.r * TS;
    if (G.ladderOn) {   // 放下來的木箱台階：跟石板一樣斜投影
      const isL = (c, r) => L.ladder.some((q) => q.c === c && q.r === r) || solidAt(L, c, r), dx = TS * DX, dy = TS * DY;
      if (!isL(t.c + 1, t.r)) { cx.fillStyle = '#a8703a'; cx.beginPath(); cx.moveTo(x + TS, y); cx.lineTo(x + TS + dx, y - dy); cx.lineTo(x + TS + dx, y + TS - dy); cx.lineTo(x + TS, y + TS); cx.fill(); }
      if (!isL(t.c, t.r - 1)) { cx.fillStyle = '#e8b878'; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + TS, y); cx.lineTo(x + TS + dx, y - dy); cx.lineTo(x + dx, y - dy); cx.fill(); }
      cx.fillStyle = '#d99a52'; cx.fillRect(x, y, TS, TS); cx.strokeStyle = '#7a4a24'; cx.lineWidth = Math.max(1.5, TS * 0.04); cx.strokeRect(x, y, TS, TS);
      cx.fillStyle = '#b87a3a'; for (const k of [0.33, 0.66]) cx.fillRect(x + 2, y + TS * k, TS - 4, Math.max(1.5, TS * 0.04));
    }
    else { cx.strokeStyle = '#a8744588'; cx.setLineDash([5, 5]); cx.lineWidth = 2; cx.strokeRect(x + 3, y + 3, TS - 6, TS - 6); cx.setLineDash([]); }
  }
}
function drawGate(L, t) {
  if (!L.gate.length) return;
  const c = L.gate[0].c, x = sx(c);
  if (!G.gateOpen) {   // 柵門：一整排石柱，最下面兩格是木門；天秤平了整排收起來
    const r0 = Math.min(...L.gate.map((q) => q.r)), r1 = Math.max(...L.gate.map((q) => q.r)), y0 = r0 * TS, y1 = (r1 + 1) * TS;
    cx.fillStyle = '#a98458'; cx.beginPath(); cx.moveTo(x + TS * 0.85, y0); cx.lineTo(x + TS * 0.85 + TS * DX * 0.5, y0 - TS * DY * 0.5); cx.lineTo(x + TS * 0.85 + TS * DX * 0.5, y1 - TS * DY * 0.5); cx.lineTo(x + TS * 0.85, y1); cx.fill();
    cx.fillStyle = '#d6bc92'; cx.fillRect(x + TS * 0.15, y0, TS * 0.7, y1 - y0);
    cx.fillStyle = 'rgba(120,90,60,0.4)'; for (let y = y0, k = 0; y < y1; y += TS * 0.45, k++) { cx.fillRect(x + TS * 0.15, y, TS * 0.7, Math.max(1, TS * 0.025)); cx.fillRect(x + TS * (k % 2 ? 0.38 : 0.6), y, Math.max(1, TS * 0.025), TS * 0.45); }
    cx.fillStyle = '#e3cfa6'; cx.fillRect(x + TS * 0.08, y0 - TS * 0.12, TS * 0.84, TS * 0.16);
    const dy0 = y1 - TS * 1.9; cx.fillStyle = '#7a4a26'; cx.fillRect(x + TS * 0.22, dy0, TS * 0.56, TS * 1.9); cx.fillStyle = '#4a3a30'; for (const k of [0.3, 0.75]) cx.fillRect(x + TS * 0.22, dy0 + TS * 1.9 * k, TS * 0.56, TS * 0.07);
    cx.strokeStyle = 'rgba(40,20,10,0.4)'; cx.lineWidth = Math.max(1, TS * 0.02); for (const k of [0.4, 0.6]) { cx.beginPath(); cx.moveTo(x + TS * k, dy0); cx.lineTo(x + TS * k, y1); cx.stroke(); }
  }
  // 天秤：左右兩盤中間的橫桿，依兩邊人數傾斜
  const pl = L.panL, pr = L.panR; if (!pl.length || !pr.length) return;
  const lx = sx(pl[0].x + pl.length / 2), rx = sx(pr[0].x + pr.length / 2), mx = (lx + rx) / 2, my = TS * 7.2;
  const diff = (G.balL || 0) - (G.balR || 0), ang = G.gateOpen ? 0 : Math.max(-0.35, Math.min(0.35, diff * 0.12));
  cx.strokeStyle = '#8a5a2a'; cx.lineWidth = TS * 0.16; cx.beginPath(); cx.moveTo(mx, my); cx.lineTo(mx, TS * 12); cx.stroke();
  cx.save(); cx.translate(mx, my); cx.rotate(ang); cx.strokeStyle = '#c98a3a'; cx.lineWidth = TS * 0.14; cx.beginPath(); cx.moveTo(lx - mx, 0); cx.lineTo(rx - mx, 0); cx.stroke();
  cx.fillStyle = '#f1c65a'; cx.beginPath(); cx.arc(0, 0, TS * 0.22, 0, 7); cx.fill(); cx.restore();
  for (const [zone, cnt] of [[pl, G.balL || 0], [pr, G.balR || 0]]) {
    const x0 = sx(zone[0].x), w = zone.length * TS, y = 12 * TS - TS * 0.12;
    cx.fillStyle = '#e8b04a'; roundRect(x0 + 2, y, w - 4, TS * 0.16, 4); cx.fill();
    cx.fillStyle = '#3a2a1c'; cx.font = `700 ${TS * 0.45}px sans-serif`; cx.textAlign = 'center'; cx.fillText(String(cnt), x0 + w / 2, y + TS * 0.75);
  }
  if (!G.gateOpen) {   // 秤盤上方的提示：哪一邊還要幾個人（12/24 改善會議：新手看不懂「一樣多」要怎麼站）
    const l = G.balL || 0, r = G.balR || 0, n = G.players.length, K = (view() || {}).keys, m0 = cx.getTransform();
    const under = (zone) => { if (!K) return false; const kt = (K.t * m0.a - m0.f) / m0.d, kl = (K.l * m0.a - m0.e) / m0.a; return sx(zone[0].x) + zone.length * TS / 2 + TS > kl && 12 * TS + TS * 1.45 > kt; };
    const hidL = under(pl), hidR = under(pr);   // 手機橫拿：有一邊秤盤被右手按鍵蓋住，提示合在看得到的那一邊
    for (const [zone, me, other] of [[pl, l, r], [pr, r, l]]) {
      if ((zone === pl && hidL) || (zone === pr && hidR)) continue;
      const x0 = sx(zone[0].x), w = zone.length * TS; let y = 12 * TS + TS * 0.95;   // 放在秤盤下面的石牆上，不跟頭上的名字疊在一起
      const one = hidL || hidR, txt = one ? (n <= 1 ? (l + r === 0 ? '站上一個秤盤' : '') : l + r === 0 ? '站上秤盤' : l < r ? `左邊還要 ${r - l} 人` : l > r ? `右邊還要 ${l - r} 人` : '剛好！') : n <= 1 ? (me + other === 0 ? '站上一個秤盤' : '') : me === 0 && other === 0 ? '站上來' : me < other ? `還要 ${other - me} 人` : me > other ? `多 ${me - other} 人` : '剛好！';
      if (!txt) continue;
      cx.font = `800 ${Math.max(13, UT() * 0.36)}px sans-serif`; const tw = cx.measureText(txt).width + TS * 0.5, bh = Math.max(20, TS * 0.5);
      cx.fillStyle = one ? (l === r && l > 0 ? '#3aa76d' : '#e8a93a') : me < other || (me === 0 && other === 0) ? '#e8a93a' : me > other ? '#d9534f' : '#3aa76d';
      const px = Math.min(x0 + w / 2, (W - SAFE()[1] - 6) - m0.e / m0.a - tw / 2);   // 右邊不切出畫面
      roundRect(px - tw / 2, y, tw, bh, bh / 2); cx.fill(); cx.beginPath(); cx.moveTo(px - TS * 0.1, y); cx.lineTo(px, y - TS * 0.14); cx.lineTo(px + TS * 0.1, y); cx.fill();
      cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.fillText(txt, px, y + bh * 0.7);
    }
  }
  if (!G.gateOpen && G.balT > 0) { cx.fillStyle = '#fff8ea'; roundRect(mx - TS, my - TS * 1.1, TS * 2, TS * 0.3, 6); cx.fill(); cx.fillStyle = '#e8a93a'; roundRect(mx - TS, my - TS * 1.1, TS * 2 * Math.min(1, G.balT / BAL_HOLD), TS * 0.3, 6); cx.fill(); }
}
function drawBoulders(L) {
  // 12/31 簡易畫面也畫得出新機關：暗夜木板（照得到才畫）、吊台、火盆
  for (const k of L.planks || []) { if (!(L.plankOn && L.plankOn.has(k.c * 1000 + k.r))) continue; cx.fillStyle = '#b8864e'; cx.fillRect(sx(k.c), k.r * TS, TS, TS * 0.22); }
  for (const f of L.lifts || []) { cx.fillStyle = '#c99a5e'; cx.fillRect(sx(f.x), f.y * TS, f.w * TS, f.h * TS); cx.strokeStyle = '#d8c39a'; cx.lineWidth = Math.max(1, TS * 0.04); cx.beginPath(); for (const ex of [0.25, f.w - 0.25]) { cx.moveTo(sx(f.x + ex), f.y * TS); cx.lineTo(sx(f.x + ex), (f.y1 - 1.6) * TS); } cx.stroke(); }
  for (const F of L.fires || []) { cx.fillStyle = '#b8742e'; cx.fillRect(sx(F.x + 0.2), (F.y + 0.6) * TS, TS * 0.6, TS * 0.4); cx.fillStyle = '#ffb23a'; cx.beginPath(); cx.moveTo(sx(F.x + 0.5), (F.y - 0.1) * TS); cx.lineTo(sx(F.x + 0.78), (F.y + 0.6) * TS); cx.lineTo(sx(F.x + 0.22), (F.y + 0.6) * TS); cx.fill(); }
  for (const b of L.boulders) {
    const x = sx(b.x), y = b.y * TS, w = b.w * TS, h = b.h * TS;
    if (b.box) { cx.fillStyle = '#c8925a'; cx.fillRect(x, y, w, h); cx.strokeStyle = '#7a4a26'; cx.lineWidth = Math.max(2, TS * 0.08); cx.strokeRect(x + 2, y + 2, w - 4, h - 4); cx.beginPath(); cx.moveTo(x + 3, y + h - 3); cx.lineTo(x + w - 3, y + 3); cx.stroke(); continue; }
    cx.fillStyle = '#5a5148'; roundRect(x, y, w, h, TS * 0.62); cx.fill(); { const bgr = cx.createRadialGradient(x + w * 0.35, y + h * 0.3, TS * 0.1, x + w * 0.5, y + h * 0.5, w * 0.7); bgr.addColorStop(0, '#c9c2b4'); bgr.addColorStop(1, '#8a8276'); cx.fillStyle = bgr; } roundRect(x + 3, y + 3, w - 6, h - 6, TS * 0.58); cx.fill();
    cx.strokeStyle = 'rgba(60,50,40,0.5)'; cx.lineWidth = Math.max(1, TS * 0.03); cx.beginPath(); cx.moveTo(x + w * 0.6, y + h * 0.2); cx.lineTo(x + w * 0.66, y + h * 0.48); cx.lineTo(x + w * 0.58, y + h * 0.7); cx.stroke();
    cx.fillStyle = '#a9a69e'; cx.beginPath(); cx.ellipse(x + w * 0.38, y + h * 0.35, w * 0.22, h * 0.14, -0.4, 0, 7); cx.fill();
    cx.fillStyle = '#7fae5e'; cx.beginPath(); cx.ellipse(x + w * 0.5, y + TS * 0.15, w * 0.3, TS * 0.12, 0, 0, 7); cx.fill();
    // 需要幾個人一起推
    const ok = b.pushers >= b.need;
    cx.fillStyle = ok ? '#3aa76d' : '#fff8eae6'; roundRect(x + w / 2 - TS * 0.9, y - TS * 0.75, TS * 1.8, TS * 0.55, 10); cx.fill();
    cx.fillStyle = ok ? '#fff' : '#3a2a1c'; cx.font = `700 ${UT() * 0.4}px sans-serif`; cx.textAlign = 'center';
    cx.fillText(`${Math.min(b.pushers, b.need)}／${b.need} 人推`, x + w / 2, y - TS * 0.36);
  }
}
function drawBoat(L) {
  const B = L.boat; if (!B) return;
  const x = sx(B.x), y = B.y * TS, w = B.w * TS;
  cx.fillStyle = '#9a6a3c'; cx.strokeStyle = '#5a2a10'; cx.lineWidth = Math.max(2, TS * 0.06); cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(x - TS * 0.2, y); cx.lineTo(x + w + TS * 0.2, y); cx.lineTo(x + w - TS * 0.4, y + TS * 0.7); cx.lineTo(x + TS * 0.4, y + TS * 0.7); cx.closePath(); cx.fill(); cx.stroke();
  cx.strokeStyle = 'rgba(70,40,20,0.45)'; cx.lineWidth = Math.max(1, TS * 0.025); for (const k of [0.25, 0.45]) { cx.beginPath(); cx.moveTo(x - TS * 0.2 + TS * 0.6 * k / 0.7, y + TS * k); cx.lineTo(x + w + TS * 0.2 - TS * 0.6 * k / 0.7, y + TS * k); cx.stroke(); }
  cx.fillStyle = '#c4945e'; cx.fillRect(x - TS * 0.1, y, w + TS * 0.2, TS * 0.14); cx.fillStyle = '#e2b67e'; cx.fillRect(x - TS * 0.1, y, w + TS * 0.2, TS * 0.04);
  // 船頭桅杆（船到岸以前擋著）、船尾欄杆（船開了才升起）
  const rail = (rx, on, flag) => { if (!on) return; cx.fillStyle = '#7a4a24'; cx.fillRect(rx, y - TS * 3, TS * 0.12, TS * 3); if (flag) { cx.fillStyle = '#e8453c'; cx.beginPath(); cx.moveTo(rx, y - TS * 3); cx.lineTo(rx - TS * 0.9, y - TS * 2.7); cx.lineTo(rx, y - TS * 2.4); cx.closePath(); cx.fill(); } else { cx.fillRect(rx - TS * 0.3, y - TS * 0.7, TS * 0.42, TS * 0.08); } };
  rail(x + w - TS * 0.12, B.x < B.x1, true); rail(x, (B.moving || B.pauseT > 0) && B.x < B.x1, false);
  cx.fillStyle = '#fff8ea'; cx.font = `700 ${TS * 0.3}px sans-serif`; cx.textAlign = 'center'; cx.fillText('同心船', x + w / 2, y + TS * 0.33);
  // 幾個人上船了；船面站滿（5 格）還有人沒上，就提醒疊到夥伴頭上
  const n = G.players.length, a = B.aboard || 0;
  if (n && B.x < B.x1 && !B.moving) {
    const full = a >= Math.floor(B.w) && a < n, noLamp = a >= n && !B.lampOn, txt = noLamp ? '心燈還在岸上：帶上船才開' : full ? `船站滿了！還有 ${n - a} 人：疊到夥伴頭上` : `${a}／${n} 人上船`;
    cx.font = `700 ${UT() * 0.4}px sans-serif`; const tw = cx.measureText(txt).width + TS * 0.6;
    cx.fillStyle = noLamp ? '#e8a93a' : a >= n ? '#3aa76d' : full ? '#e8a93a' : '#fff8eae6'; const m = cx.getTransform(), dpr = W ? m.a : 1, topY = (Math.max(64, H * 0.16 + 30) * dpr - m.f) / m.d, py = Math.max(y - TS * 3.7, topY), pxc = Math.max((tw / 2 + 8 + SAFE()[0]) * 1, Math.min(W - tw / 2 - 8 - SAFE()[1], x + w / 2));   // 不鑽到右上按鈕、「門在前面」底下，也不切出畫面
    roundRect(pxc - tw / 2, py, tw, TS * 0.55, 10); cx.fill();
    cx.fillStyle = full || noLamp ? '#3a2410' : '#3a2a1c'; cx.fillText(txt, pxc, py + TS * 0.39);
  }
  // 船底的水
}
function drawWater(L, t) {   // 水面在船身一半的高度：船有吃水、船底泡在水裡（12/24 模型合理性：原本船底貼著水面）
  const runs = []; for (let c = 0; c < L.W; c++) if (!L.solid[12] || !L.solid[12][c]) { const r = runs[runs.length - 1]; if (r && r[1] === c - 1) r[1] = c; else runs.push([c, c]); }
  if (!L.boat) { for (const [a, b] of runs) ditch(L, t, a, b); return; }   // 12/25：一般關卡的水溝也畫水（之前只有船那一關有水，水溝看起來像黑洞）
  if (!runs.length) return;
  const c0 = runs[0][0], c1 = runs[runs.length - 1][1];
  const x0 = sx(c0), x1 = sx(c1 + 1), sy0 = 12.42 * TS;
  const wg = cx.createLinearGradient(0, sy0, 0, sy0 + TS * 2.5); wg.addColorStop(0, S.mix('#5fb4bc', mood.sky[2], 0.25) + 'e6'); wg.addColorStop(1, '#2f7f8cf2');
  cx.fillStyle = wg; cx.fillRect(x0, sy0, x1 - x0, H + 30 * TS);
  cx.fillStyle = 'rgba(255,240,210,0.6)'; cx.fillRect(x0, sy0, x1 - x0, Math.max(1.5, TS * 0.03));
  for (let x = x0; x < x1; x += TS) { const o = Math.sin(t * 2 + x / TS) * TS * 0.06; cx.fillRect(x, sy0 + TS * 0.2 + o, Math.min(TS * 0.6, x1 - x), 2); }
  const B = L.boat; if (B) { const bx = sx(B.x), bw = B.w * TS; cx.fillStyle = 'rgba(30,70,80,0.25)'; cx.beginPath(); cx.ellipse(bx + bw / 2, sy0 + TS * 0.12, bw * 0.6, TS * 0.12, 0, 0, 7); cx.fill(); }
}
function ditch(L, t, a, b) {   // 水溝：石砌的兩岸、水面低一點、水面上有光紋
  const x0 = sx(a), x1 = sx(b + 1), sy0 = 12.55 * TS;
  const wg = cx.createLinearGradient(0, sy0, 0, sy0 + TS * 1.6); wg.addColorStop(0, S.mix('#5fb4bc', mood.sky[2], 0.25) + 'f0'); wg.addColorStop(1, '#2a6f7af8');
  { const dg = cx.createLinearGradient(0, 12 * TS, 0, sy0); dg.addColorStop(0, '#7a6a58'); dg.addColorStop(1, '#3e342c'); cx.fillStyle = dg; cx.fillRect(x0, 12 * TS, x1 - x0, TS * 2.5); }   // 溝壁：上面亮、往下暗
  cx.fillStyle = wg; cx.fillRect(x0, sy0, x1 - x0, TS * 2);
  cx.fillStyle = 'rgba(255,240,210,0.55)'; cx.fillRect(x0, sy0, x1 - x0, Math.max(1.5, TS * 0.03));
  for (let x = x0; x < x1; x += TS * 0.7) { const o = Math.sin(t * 2.4 + x / TS * 1.7) * TS * 0.05; cx.fillRect(x + TS * 0.1, sy0 + TS * 0.22 + o, Math.min(TS * 0.36, x1 - x - TS * 0.1), 2); }
  cx.fillStyle = 'rgba(40,30,20,0.35)'; cx.fillRect(x0, 12 * TS, Math.max(2, TS * 0.08), TS * 2); cx.fillRect(x1 - Math.max(2, TS * 0.08), 12 * TS, Math.max(2, TS * 0.08), TS * 2);   // 兩岸石壁的陰影
}
function drawCheck(L, t) {   // 存檔點：鐵製路燈。拿燈的人走過去才點亮；沒點亮的是暗的
  const list = L.checks.length ? L.checks : [];
  if (!L.def.allRespawn) return;
  for (const c of list) {
    const x = sx(c.x + 0.5), y = (c.y + 1) * TS, on = c.lit;
    cx.fillStyle = '#3e3328'; cx.fillRect(x - TS * 0.12, y - TS * 0.18, TS * 0.24, TS * 0.18); cx.fillRect(x - TS * 0.04, y - TS * 1.9, TS * 0.08, TS * 1.75);
    cx.fillStyle = on ? '#ffd27a' : '#7d7466'; cx.beginPath(); cx.moveTo(x - TS * 0.16, y - TS * 2.2); cx.lineTo(x + TS * 0.16, y - TS * 2.2); cx.lineTo(x + TS * 0.12, y - TS * 1.85); cx.lineTo(x - TS * 0.12, y - TS * 1.85); cx.fill();
    cx.fillStyle = '#3e3328'; cx.beginPath(); cx.moveTo(x - TS * 0.22, y - TS * 2.2); cx.lineTo(x + TS * 0.22, y - TS * 2.2); cx.lineTo(x, y - TS * 2.4); cx.fill();
    if (on) glow(x, y - TS * 2, TS * 1.3, '#ffe39a99');
  }
}
// 壓板：每一組一個顏色，門上掛同樣顏色的牌子，看得出哪塊壓板開哪扇門（12/25 關卡檢討會）
const PLATE_COL = { x: '#e8453c', y: '#3a7fb8', z: '#3aa76d', w: '#9a5ec0', v: '#c98a3a' };
function plateSlab(z, on, col, t) {   // 石座上嵌一塊彩色壓板：沒人踩時凸起來、會呼吸發亮；踩下去沉下去、整塊亮起來（12/25 驗收：加高、加深、加框，人站上去也看得到）
  const x = sx(z.x), y = (z.y + 1) * TS, d = on ? TS * 0.08 : TS * 0.3, dx = TS * DX * 0.4, dy = TS * DY * 0.4, ol = Math.max(2, TS * 0.045), x0 = x - TS * 0.06, w = TS * 1.12;
  glow(x + TS / 2, y - TS * 0.15, TS * (on ? 1.1 : 0.8 + 0.1 * Math.sin(t * 3)), col + (on ? 'cc' : '66'));
  cx.fillStyle = '#3e3328'; cx.fillRect(x0 - TS * 0.04, y - TS * 0.07, w + TS * 0.08, TS * 0.09);   // 石座
  cx.fillStyle = shade(col, 0.55); cx.beginPath(); cx.moveTo(x0 + w, y - d); cx.lineTo(x0 + w + dx, y - d - dy); cx.lineTo(x0 + w + dx, y - dy); cx.lineTo(x0 + w, y); cx.closePath(); cx.fill();   // 側面
  cx.fillStyle = on ? mix(col, '#ffffff', 0.5) : mix(col, '#ffffff', 0.12); cx.beginPath(); cx.moveTo(x0, y - d); cx.lineTo(x0 + w, y - d); cx.lineTo(x0 + w + dx, y - d - dy); cx.lineTo(x0 + dx, y - d - dy); cx.closePath(); cx.fill();   // 頂面
  cx.fillStyle = on ? mix(col, '#ffffff', 0.25) : shade(col, 0.85); cx.fillRect(x0, y - d, w, d);   // 正面
  cx.strokeStyle = '#2b1d14'; cx.lineWidth = ol; cx.lineJoin = 'round';
  cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(x0, y - d); cx.lineTo(x0 + dx, y - d - dy); cx.lineTo(x0 + w + dx, y - d - dy); cx.lineTo(x0 + w + dx, y - dy); cx.lineTo(x0 + w, y); cx.closePath(); cx.stroke();
  cx.beginPath(); cx.moveTo(x0, y - d); cx.lineTo(x0 + w, y - d); cx.lineTo(x0 + w + dx, y - d - dy); cx.moveTo(x0 + w, y - d); cx.lineTo(x0 + w, y); cx.stroke();
  if (!on) { cx.fillStyle = '#fff8'; cx.fillRect(x0 + w * 0.3, y - d * 0.62, w * 0.4, Math.max(2, TS * 0.05)); }   // 凸起時的亮紋
  else { cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.04); cx.beginPath(); cx.moveTo(x0 + w * 0.3, y - TS * 0.04); cx.lineTo(x0 + w * 0.45, y - TS * 0.02); cx.lineTo(x0 + w * 0.7, y - TS * 0.07); cx.stroke(); }   // 踩下去：一個小勾
}
function drawPlates(L, t) {
  for (const z of L.plates) plateSlab(z, z.on, PLATE_COL[z.k] || '#c98a3a', t);
  for (const z of L.ladderPlate) plateSlab(z, G.ladderOn, PLATE_COL.v, t);
}
function drawPGates(L, t) {   // 壓板門：石框木門＋鐵條，門中間掛跟壓板同色的圓牌；打開時門板升進門楣，只剩門框
  const groups = {}; for (const g of L.pgates) (groups[g.c + ':' + g.k] ||= { c: g.c, k: g.k, rs: [] }).rs.push(g.r);
  for (const gr of Object.values(groups)) {
    const r0 = Math.min(...gr.rs), r1 = Math.max(...gr.rs), x = sx(gr.c), y0 = r0 * TS, y1 = (r1 + 1) * TS, open = !!G.pg[gr.k];
    const need = (L.gateNeed && L.gateNeed[gr.k]) || gr.k.toLowerCase(), cols = [...need].map((k) => PLATE_COL[k] || '#c98a3a');
    const fw = TS * 0.16, dx = TS * DX * 0.5, dy = TS * DY * 0.5;
    const top = r0 <= 1 ? y0 : y0 - TS * 0.25;
    cx.fillStyle = '#8a7a66'; cx.fillRect(x - TS * 0.04, top, fw, y1 - top); cx.fillRect(x + TS * 0.88, top, fw, y1 - top);   // 兩根石柱
    cx.fillStyle = '#a89780'; cx.beginPath(); cx.moveTo(x + TS * 0.88 + fw, top); cx.lineTo(x + TS * 0.88 + fw + dx, top - dy); cx.lineTo(x + TS * 0.88 + fw + dx, y1 - dy); cx.lineTo(x + TS * 0.88 + fw, y1); cx.fill();
    if (r0 > 1) { cx.fillStyle = '#6f604f'; cx.fillRect(x - TS * 0.1, top - TS * 0.18, TS * 1.22, TS * 0.22); }   // 門楣
    const hh = open ? Math.min(TS * 0.45, y1 - y0) : y1 - y0;   // 打開：門板收到上面只剩一截
    cx.fillStyle = '#9a6a3e'; cx.fillRect(x + TS * 0.12, y0, TS * 0.76, hh);
    cx.fillStyle = 'rgba(60,35,20,0.35)'; for (const k of [0.36, 0.62]) cx.fillRect(x + TS * (0.12 + 0.76 * k), y0, Math.max(1, TS * 0.025), hh);   // 木板縫
    cx.fillStyle = '#4a3a30'; for (let y = y0 + TS * 0.3; y < y0 + hh - TS * 0.1; y += TS * 0.9) cx.fillRect(x + TS * 0.12, y, TS * 0.76, Math.max(2, TS * 0.07));   // 鐵條
    cx.fillStyle = '#4a3a30'; cx.fillRect(x + TS * 0.12, y0 + hh - Math.max(2, TS * 0.06), TS * 0.76, Math.max(2, TS * 0.06));
    if (!open) {   // 門中間的圓牌：要哪幾種顏色的壓板一起踩
      const my = r1 - r0 >= 3 ? y1 - TS * 1.5 : (y0 + y1) / 2, n = cols.length;
      cols.forEach((col, i) => { const cy0 = my + (i - (n - 1) / 2) * TS * 0.5; cx.fillStyle = '#fff8ea'; cx.beginPath(); cx.arc(x + TS / 2, cy0, TS * 0.24, 0, 7); cx.fill(); cx.fillStyle = col; cx.beginPath(); cx.arc(x + TS / 2, cy0, TS * 0.18, 0, 7); cx.fill(); });
    }
    const hold = G.pgT && G.pgT[gr.k];   // 放開後門還開幾秒：門楣上的小計時條
    if (open && hold > 0 && L.def.gateHold) { const by = Math.max(top - TS * 0.55, camT * TS + TS * 0.3); cx.fillStyle = '#fff8ea'; roundRect(x - TS * 0.25, by, TS * 1.5, TS * 0.2, 4); cx.fill(); cx.fillStyle = '#e8a93a'; roundRect(x - TS * 0.25, by, TS * 1.5 * Math.min(1, hold / L.def.gateHold), TS * 0.2, 4); cx.fill(); }
  }
}
function drawLotus(L, t) {   // 同心印：藏在不好拿的地方的一朵蓮花，拿到就變成一圈光散掉
  const o = L.lotus; if (!o || o.got) return;
  const x = sx(o.x + 0.5), y = (o.y + 0.62) * TS + Math.sin(t * 2.2) * TS * 0.05, r = TS * 0.32;
  glow(x, y, TS * 0.9, '#ffd0e0aa');
  cx.fillStyle = '#4f9a5a'; cx.beginPath(); cx.ellipse(x, y + r * 0.55, r * 1.05, r * 0.25, 0, 0, 7); cx.fill();
  for (const [a, k, c] of [[-1.05, 0.85, '#f2a2bf'], [1.05, 0.85, '#f2a2bf'], [-0.55, 1, '#f7b8cf'], [0.55, 1, '#f7b8cf'], [0, 1.1, '#fcd3e2']]) {
    cx.save(); cx.translate(x, y + r * 0.45); cx.rotate(a * 0.55); cx.fillStyle = c; cx.beginPath(); cx.ellipse(0, -r * 0.5 * k, r * 0.28, r * 0.58 * k, 0, 0, 7); cx.fill(); cx.restore();
  }
  cx.fillStyle = '#ffd36a'; cx.beginPath(); cx.arc(x, y + r * 0.32, r * 0.16, 0, 7); cx.fill();
}
function drawLampTimer(L, t) {   // 第三關：燈在手上（或放在地上）的時間，用燈外面的一圈表示；快熄的時候閃
  const l = G.lamp, D = L.def; if (!l || l.gone || L.solo) return;
  let k = 0; if (l.holder != null && D.lampHand) k = l.handT / D.lampHand; else if (l.holder == null && l.taken && D.lampGround) k = l.groundT / D.lampGround;
  if (k <= 0) return;
  const h = l.holder != null ? G.players.find((p) => p.id === l.holder) : null;
  const x = h ? sx(h.x + h.w / 2) : sx(l.x + l.w / 2), y = h ? (h.y - 0.55) * TS : (l.y + l.h / 2) * TS, r = TS * 0.5;
  const warn = k > 0.75, on = !warn || Math.sin(t * 16) > -0.2;
  cx.lineWidth = Math.max(2.5, TS * 0.08); cx.strokeStyle = 'rgba(40,30,20,0.35)'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke();
  if (on) { cx.strokeStyle = warn ? '#e8453c' : '#ffd27a'; cx.beginPath(); cx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, k)), false); cx.stroke(); }
}
function drawLamp(t) {
  const l = G.lamp; if (!l || l.gone) return;
  const x = sx(l.x + l.w / 2), y = (l.y + l.h / 2) * TS, s = TS * 0.36, bob = l.holder == null ? Math.sin(t * 3) * TS * 0.05 : 0;
  glow(x, y + bob, TS * 1.6, '#ffe08acc');
  cx.fillStyle = '#e0452f'; roundRect(x - s, y - s * 1.1 + bob, s * 2, s * 2.2, s * 0.8); cx.fill();
  cx.fillStyle = '#ffcf5a'; roundRect(x - s * 0.55, y - s * 0.7 + bob, s * 1.1, s * 1.4, s * 0.5); cx.fill();
  cx.fillStyle = '#7a3a1c'; cx.fillRect(x - s * 0.7, y - s * 1.25 + bob, s * 1.4, s * 0.22); cx.fillRect(x - s * 0.7, y + s * 1.05 + bob, s * 1.4, s * 0.22);
  cx.strokeStyle = '#e8a93a'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, y + s * 1.25 + bob); cx.lineTo(x, y + s * 1.7 + bob); cx.stroke();
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
// 名字膠囊：擠在一起時往上錯開，不會疊在一起
const labels = [];
function drawLabels() {
  labels.sort((a, b) => b.y - a.y || a.x - b.x);
  const placed = [];
  for (const L of labels) {
    for (let k = 0; k < 6; k++) { const hit = placed.find((q) => Math.abs(q.x - L.x) < (q.w + L.w) / 2 + 2 && Math.abs(q.y - L.y) < L.fs * 1.35); if (!hit) break; L.y = hit.y - L.fs * 1.4; }
    placed.push(L);
    cx.font = `800 ${L.fs}px sans-serif`; cx.fillStyle = '#ffffffee'; cx.strokeStyle = L.col; cx.lineWidth = Math.max(2, L.fs * 0.14);
    roundRect(L.x - L.w / 2, L.y - L.fs * 0.95, L.w, L.fs * 1.3, L.fs * 0.65); cx.fill(); cx.stroke();
    cx.fillStyle = '#2c2f62'; cx.textAlign = 'center'; cx.fillText(L.nm, L.x, L.y);
  }
}
// 群島的豆子人偶：全真島學員的旋轉輪廓（半徑, 高）取正面剪影，高 1.42
const PROFILE = [[0, 0.16], [0.2, 0.17], [0.28, 0.22], [0.31, 0.32], [0.31, 0.45], [0.33, 0.55], [0.42, 0.66], [0.49, 0.8], [0.51, 0.96], [0.48, 1.12], [0.4, 1.26], [0.26, 1.36], [0.12, 1.41], [0, 1.42]];
function beanPath(cxp, footY, k) {   // k：每單位幾像素；腳底在 footY
  cx.beginPath();
  PROFILE.forEach(([r, y], i) => { const X = cxp + r * k, Y = footY - y * k; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); });
  for (let i = PROFILE.length - 1; i >= 0; i--) { const [r, y] = PROFILE[i]; cx.lineTo(cxp - r * k, footY - y * k); }
  cx.closePath();
}
function mix(hex, to, k) { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), f = (s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return `rgb(${f(16)},${f(8)},${f(0)})`; }
const PST = new Map();
function pstate(p, t) {   // 每個人偶的動作記憶：剛落地（壓扁一下）、拿到燈多久、扛人多久
  let s2 = PST.get(p.id); if (!s2) PST.set(p.id, s2 = { air: false, vy: 0, landAt: -9, lampAt: -9, hadLamp: false, carry: 0, lastT: t });
  const dt2 = Math.min(0.1, Math.max(0, t - s2.lastT)); s2.lastT = t;
  if (s2.air && p.ground && s2.vy > 5) s2.landAt = t; s2.air = !p.ground; s2.vy = p.vy;
  if (p.lamp && !s2.hadLamp) s2.lampAt = t; s2.hadLamp = p.lamp;
  const onMe = G.players.some((q) => q !== p && q.ground && q.ground.ref === p); s2.carry = onMe ? s2.carry + dt2 : 0;
  return { land: Math.max(0, 1 - (t - s2.landAt) / 0.18), lampT: t - s2.lampAt, carry: s2.carry };
}
function drawPlayer(p, t) {
  const x = sx(p.x), y = p.y * TS, w = p.w * TS, h = p.h * TS, moving = Math.abs(p.dx) > 0.001 && p.ground;
  const col = colorOf(p.id) || p.color, off = isOff(p.id);
  const k = h / 1.54, mid = x + w / 2, foot = y + h, bob = moving ? Math.abs(Math.sin(t * 14)) * TS * 0.04 : 0;   // 人偶畫的高度＝碰撞高度：疊羅漢時腳不會陷進下面那個人的頭
  const body = mix(col, '#ffffff', 0.45), line = shade(col, 0.55), lw = Math.max(1.5, TS * 0.05);
  // 角色動作（12/24 角色動畫師）：狀態 → 姿勢、表情、伸縮
  const ps = pstate(p, t), air = !p.ground, onMe = G.players.some((q) => q !== p && q.ground && q.ground.ref === p), onHead = p.ground && p.ground.kind === 'player';
  const push = p.pushing && p.pushing.kind === 'boulder', cheer = G.phase === 'clear', falling = air && p.vy > 7;
  let sy = 1; if (ps.land > 0) sy -= 0.14 * ps.land; if (air && p.vy < -2) sy += 0.06; if (onMe) sy -= 0.05; const sxk = 1 / Math.sqrt(sy);
  const lean = push ? p.pushDir * 0.14 : moving ? p.face * 0.06 : onHead ? Math.sin(t * 5 + p.id) * 0.05 : 0;
  // 腳下代表色光圈（荒誕派對）
  if (p.ground) { cx.fillStyle = col + '88'; cx.beginPath(); cx.ellipse(mid, foot - 1, w * 0.58, TS * 0.08, 0, 0, 7); cx.fill(); }
  cx.save(); if (off) cx.globalAlpha = 0.45;
  cx.translate(mid, foot); cx.rotate(lean); cx.scale(sxk, sy); cx.translate(-mid, -foot);
  // 腳（走路時一前一後；跳起來縮起來）
  const sw = moving ? Math.sin(t * 14) : 0, tuck = air ? k * 0.05 : 0;
  cx.fillStyle = shade(col, 0.8); for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(mid + d * k * 0.15 + d * sw * k * 0.08, foot - k * 0.09 - tuck, k * 0.12, k * 0.1, 0, 0, 7); cx.fill(); }
  const by = foot - k * 0.12 - bob;
  // 頭帶的兩條飄帶（在頭的後面，跑起來、跳起來會飄）
  { const bx0 = mid - p.face * k * 0.42, byy = by - k * 1.14, fl = moving || air ? 1 : 0.4, wv = Math.sin(t * 9 + p.id) * k * 0.06 * fl;
    cx.strokeStyle = col; cx.lineWidth = k * 0.08; cx.lineCap = 'round'; for (const o of [0, 1]) { cx.beginPath(); cx.moveTo(bx0, byy); cx.quadraticCurveTo(bx0 - p.face * k * (0.22 + o * 0.06), byy + k * (0.06 + o * 0.08) + wv, bx0 - p.face * k * (0.38 + o * 0.08) * (0.6 + fl * 0.4), byy + k * (0.16 + o * 0.1) - wv); cx.stroke(); } }
  // 身體：左上亮、右下暗的立體感＋描邊
  beanPath(mid, by, k);
  const bg = cx.createRadialGradient(mid - k * 0.22, by - k * 1.05, k * 0.08, mid, by - k * 0.6, k * 0.95); bg.addColorStop(0, mix(col, '#ffffff', 0.78)); bg.addColorStop(0.55, body); bg.addColorStop(1, mix(col, '#ffffff', 0.18));
  cx.fillStyle = bg; cx.fill(); cx.strokeStyle = line; cx.lineWidth = lw * 1.4; cx.stroke();
  cx.fillStyle = 'rgba(255,255,255,0.55)'; cx.beginPath(); cx.ellipse(mid - k * 0.24, by - k * 1.2, k * 0.12, k * 0.06, -0.5, 0, 7); cx.fill();   // 頭頂的反光
  // 手：拿燈舉高、扛人時往上撐、站在別人頭上張開手平衡、掉下去手舉高、過關揮手
  for (const d of [-1, 1]) {
    let rot = -d * 0.85 + (moving ? sw * 0.4 : 0);
    if (p.lamp) rot = d * 2.6; else if (onMe) rot = d * 2.3; else if (onHead) rot = d * (1.55 + Math.sin(t * 5 + p.id) * 0.2); else if (falling) rot = d * (2.4 + Math.sin(t * 20) * 0.3); else if (push) rot = d === p.pushDir ? d * 1.5 : -d * 0.5; else if (cheer) rot = d * (2.2 + Math.sin(t * 10 + d) * 0.4);
    cx.save(); cx.translate(mid + d * k * 0.3, by - k * 0.52); cx.rotate(rot);
    cx.fillStyle = body; cx.strokeStyle = line; cx.lineWidth = lw; cx.beginPath(); cx.ellipse(0, k * 0.15, k * 0.09, k * 0.16, 0, 0, 7); cx.fill(); cx.stroke(); cx.restore();
  }
  // 座位色頭帶
  cx.fillStyle = col; cx.beginPath(); cx.ellipse(mid, by - k * 1.14, k * 0.49, k * 0.07, 0, 0, 7); cx.fill();
  cx.strokeStyle = line; cx.lineWidth = lw * 0.8; cx.stroke();
  // 臉：平常黑色直立橢圓眼＋笑臉＋腮紅；用力推「＞＜」、掉下去「Ｏ」嘴、過關和接到燈瞇眼笑
  const fx = mid + p.face * k * 0.06, blink = (t + p.x) % 4 < 0.12, ey = by - k * 0.98, my = by - k * 0.9;
  const happy = cheer || (p.lamp && ps.lampT < 0.8);
  cx.fillStyle = '#1f1a1a'; cx.strokeStyle = '#1f1a1a'; cx.lineWidth = Math.max(1.2, k * 0.05); cx.lineCap = 'round';
  for (const d of [-1, 1]) {
    const ex = fx + d * k * 0.15;
    if (push || (onMe && ps.carry > 1.5)) { const q = d < 0 ? 1 : -1; cx.beginPath(); cx.moveTo(ex - q * k * 0.06, ey - k * 0.05); cx.lineTo(ex + q * k * 0.05, ey); cx.lineTo(ex - q * k * 0.06, ey + k * 0.05); cx.stroke(); }   // 用力的「＞＜」
    else if (happy) { cx.beginPath(); cx.arc(ex, ey + k * 0.03, k * 0.06, Math.PI * 1.1, Math.PI * 1.9); cx.stroke(); }
    else { cx.beginPath(); cx.ellipse(ex, ey, k * 0.06, blink ? 1 : k * 0.09, 0, 0, 7); cx.fill(); if (!blink) { cx.fillStyle = '#ffffff'; cx.beginPath(); cx.arc(ex - k * 0.02, ey - k * 0.04, k * 0.022, 0, 7); cx.fill(); cx.fillStyle = '#1f1a1a'; } }
  }
  if (falling) { cx.beginPath(); cx.ellipse(fx, my + k * 0.04, k * 0.06, k * 0.08, 0, 0, 7); cx.fill(); }
  else if (push) { cx.beginPath(); cx.moveTo(fx - k * 0.09, my + k * 0.03); cx.lineTo(fx + k * 0.09, my + k * 0.03); cx.stroke(); }
  else { cx.beginPath(); cx.arc(fx, my, k * (happy ? 0.13 : 0.11), 0.15 * Math.PI, 0.85 * Math.PI); cx.stroke(); }
  cx.fillStyle = '#f4a9b5cc'; for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(fx + d * k * 0.3, by - k * 0.86, k * 0.07, k * 0.045, 0, 0, 7); cx.fill(); }
  if (push || (onMe && ps.carry > 1.5)) { cx.fillStyle = '#9fd8f2'; cx.beginPath(); cx.moveTo(mid + p.face * -k * 0.42, by - k * 1.2); cx.quadraticCurveTo(mid + p.face * -k * 0.5, by - k * 1.05, mid + p.face * -k * 0.42, by - k * 1.02); cx.quadraticCurveTo(mid + p.face * -k * 0.34, by - k * 1.05, mid + p.face * -k * 0.42, by - k * 1.2); cx.fill(); }   // 汗珠
  if (p.lamp) { const lg = cx.createRadialGradient(fx, ey, 0, fx, ey, k * 0.6); lg.addColorStop(0, 'rgba(255,220,140,0.35)'); lg.addColorStop(1, 'rgba(255,220,140,0)'); cx.fillStyle = lg; cx.beginPath(); cx.arc(fx, ey, k * 0.6, 0, 7); cx.fill(); }   // 心燈照在臉上
  cx.restore();
  // 落地的小灰塵
  if (ps.land > 0.3) { cx.fillStyle = `rgba(230,215,190,${(ps.land * 0.7).toFixed(2)})`; for (const d of [-1, 1]) { cx.beginPath(); cx.arc(mid + d * k * (0.5 + (1 - ps.land) * 0.4), foot - k * 0.08, k * 0.08 * ps.land + 1, 0, 7); cx.fill(); } }
  // 名字：白底膠囊、座位色框
  const nm = nameOf(p.id), ny = p.lamp ? y - TS * 1.3 : y - TS * 0.42;
  const offS = offscreen.includes(p);   // 跑到畫面外的人：名字和泡泡改畫在邊緣頭像旁邊
  if (nm && !offS) { const fs = Math.max(13, UT() * 0.34); cx.font = `800 ${fs}px sans-serif`; const lw = cx.measureText(nm).width + fs * 0.9; labels.push({ nm, col, fs, x: Math.max(lw / 2 + 4 + SAFE()[0], Math.min(W - lw / 2 - 4 - SAFE()[1], mid)), y: ny, w: lw }); }   // 名字牌不切到畫面外
  // 電腦燈靈頭上的提示泡泡；拿燈的人叫夥伴回來接燈時也冒泡泡
  const call = G.call && G.call.from === p.id ? nameOf(G.call.to) + '，回來接燈！' : '';
  const hint = call || (G.hints && G.hints[p.id]);
  if (hint && !offS) {
    cx.font = `700 ${Math.max(13, UT() * 0.34)}px sans-serif`; const tw = cx.measureText(hint).width, bw = tw + TS * 0.5, bh = Math.max(20, TS * 0.55); let bx = Math.max(4 + SAFE()[0], Math.min(W - bw - 4 - SAFE()[1], x + w / 2 - bw / 2)); let by2 = ny - TS * 0.6 - bh; { const m = cx.getTransform(), top = (58 * m.a - m.f) / m.d; if (by2 < top) by2 = top; }   /* 不鑽到上面一排小按鈕底下 */ { const K = (view() || {}).keys, m = cx.getTransform(), dpr = m.a || 1; if (K) { const kt = (K.t * dpr - m.f) / m.d, kl = (K.l * dpr - m.e) / m.a, lft = (SAFE()[0] + 4) * dpr / m.a - m.e / m.a; if (bx + bw > kl && by2 + bh > kt) { if (kl - bw - 8 >= lft) bx = kl - bw - 8; else by2 = kt - bh - 8; } } }   // 手機橫拿：泡泡不鑽到右手按鍵底下
    cx.fillStyle = '#fffdf6'; cx.strokeStyle = line; cx.lineWidth = 2; roundRect(bx, by2, bw, bh, bh / 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(mid - TS * 0.1, by2 + bh); cx.lineTo(mid, by2 + bh + TS * 0.16); cx.lineTo(mid + TS * 0.1, by2 + bh); cx.fill();
    cx.fillStyle = '#2c2f62'; cx.textAlign = 'center'; cx.fillText(hint, bx + bw / 2, by2 + bh * 0.68);
  }
  if (off) { cx.font = `${TS * 0.3}px sans-serif`; cx.fillText('💤', x + w, y); }
}


// 鏡頭：跟著大家拉近（人少、靠得近就大一點），一定把每個人都框進來；最多看 G.viewW 格
// 12/24 第二次：Steven「人偶投影時還是偏小，為什麼不改善?」→ 鏡頭明顯拉近。
// 大家在一起時一個畫面高 5.8 格（原本 8.5 格），人偶佔畫面高度約 14%（原本約 9%）；
// 散開時才拉遠，最遠 9 格高；比這更散的人不硬塞進畫面，改在畫面邊緣顯示他的頭像、名字和方向（offscreen）。
const NEAR_H = 5.8, FAR_H = 9, NEAR_W = 8, FAR_W = 14;
let zoomTS = 0, offscreen = [];
function frameCam(L) {
  if (L !== camLv) { camLv = L; camC = null; zoomTS = 0; }   // 換關：鏡頭直接跳到大家身上
  const ps = G.players.length ? G.players : [{ x: G.camX, w: 0, y: 8, h: 0.8 }];
  // 鏡頭中心：大家的平均位置；拿燈的人一定在畫面裡
  const xs = ps.map((p) => p.x + (p.w || 0) / 2), avg = xs.reduce((a, b) => a + b, 0) / xs.length;
  let lo = Infinity, hi = -Infinity, ylo = Infinity, yhi = -Infinity;
  for (const p of ps) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x + (p.w || 0)); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y + (p.h || 0.8)); }
  const lamp = G.lamp; if (lamp && !lamp.gone && lamp.holder == null) { lo = Math.min(lo, lamp.x); hi = Math.max(hi, lamp.x + 1); }
  const goal = L.lever && !L.lever.on && !G.ladderOn ? L.lever.x + 1.5 : !G.doorOpen && L.doorX >= 0 ? L.doorX + 1.5 : null;
  if (goal != null && goal - hi < 5 && goal > lo - 5) { hi = Math.max(hi, goal); lo = Math.min(lo, goal - 1); }
  const land = W >= H, nearTS = land ? H / NEAR_H : W / NEAR_W, farTS = land ? H / FAR_H : W / FAR_W;
  const wantW = hi - lo + 4, wantH = yhi - ylo + 3.4;
  const target = Math.max(farTS, Math.min(nearTS, W / wantW, H / wantH));
  zoomTS = zoomTS ? zoomTS + (target - zoomTS) * 0.05 : target;
  TS = zoomTS; visW = W / TS; zoomW = visW;
  const visH = H / TS;
  let c = (hi - lo) <= visW - 1 ? (lo + hi) / 2 : avg;
  const holder = lamp && lamp.holder != null ? G.players.find((q) => q.id === lamp.holder) : null;
  if (holder) { const hx = holder.x + holder.w / 2; c = Math.max(hx - visW / 2 + 1.2, Math.min(hx + visW / 2 - 1.2, c)); }
  { const hum = G.players.filter((q) => !String(q.id).startsWith("c")), [svl, svr] = SAFE();   // 人跟電腦夥伴離太遠時（電腦拿著燈先走也一樣），先顧真人（不躲進瀏海、動態島那段）
    if (hum.length) { const mL = svl / TS + 1, mR = svr / TS + 1, hl = Math.min(...hum.map((q) => q.x)), hh = Math.max(...hum.map((q) => q.x + (q.w || 0)));
      if (hh - hl < visW - mL - mR) c = Math.max(hh - visW / 2 + mR, Math.min(hl + visW / 2 - mL, c)); } }
  { const K = (view() || {}).keys; if (K && G.players.length) { const kR = (W - K.l) / TS + 0.6, hum = G.players.filter((q) => !String(q.id).startsWith('c')), mL = SAFE()[0] / TS + 1;   // 手機橫拿：大家（含電腦夥伴）盡量站在右手按鍵左邊；做不到時真人優先
    const want = hi - visW / 2 + kR, lim = hum.length ? Math.min(...hum.map((q) => q.x)) + visW / 2 - mL : Infinity; if (c < want) c = Math.min(want, lim); } }
  camC = camC == null ? c : camC + (c - camC) * 0.08;
  camL = Math.max(0, Math.min(L.W - visW, camC - visW / 2));
  if (visW >= L.W) camL = (L.W - visW) / 2;
  let my = (ylo + yhi) / 2 - 0.6; if (holder) my = Math.max(holder.y - visH / 2 + 1.6, Math.min(holder.y + visH / 2 - 1.4, my));
  camT = visH >= 14 ? 14 - visH : Math.max(0, Math.min(14 - visH, my - visH / 2));
  offscreen = G.players.filter((p) => p.x + p.w < camL + 0.1 || p.x > camL + visW - 0.1 || p.y + p.h < camT + 0.1 || p.y > camT + visH - 0.1);
}
function drawOffscreen(t) {   // 不在畫面裡的人：畫面邊緣一顆圓頭像（座位色、豆子臉）＋名字＋往他那邊的箭頭
  const visH = H / TS, r = Math.max(20, Math.min(W, H) * 0.045);
  for (const p of offscreen) {
    if (p.inDoor) continue;
    const wx = p.x + p.w / 2, wy = p.y + p.h / 2, px = (wx - camL) * TS, py = (wy - camT) * TS;
    const [sl, sr] = SAFE(); let x = Math.max(r + 24 + sl, Math.min(W - r - 24 - sr, px)), y = Math.max(r + 24, Math.min(H - r - 40, py)); { const K = (view() || {}).keys; if (K && x + r > K.l && y + r * 1.9 > K.t) x = K.l - r - 16; }   /* 手機橫拿：頭像和名字不被右手按鍵壓住 */
    const col = colorOf(p.id) || p.color, ang = Math.atan2(py - y, px - x);
    cx.save(); cx.globalAlpha = isOff(p.id) ? 0.5 : 1;
    cx.fillStyle = col; cx.beginPath(); cx.moveTo(x + Math.cos(ang) * (r + 12), y + Math.sin(ang) * (r + 12)); cx.lineTo(x + Math.cos(ang + 0.5) * r, y + Math.sin(ang + 0.5) * r); cx.lineTo(x + Math.cos(ang - 0.5) * r, y + Math.sin(ang - 0.5) * r); cx.fill();
    cx.fillStyle = '#fff8ea'; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.lineWidth = Math.max(3, r * 0.14); cx.strokeStyle = col; cx.stroke();
    const k = r * 1.05; beanPath(x, y + r * 0.72, k); cx.fillStyle = mix(col, '#ffffff', 0.45); cx.fill(); cx.lineWidth = 2; cx.strokeStyle = shade(col, 0.55); cx.stroke();
    cx.fillStyle = col; cx.fillRect(x - k * 0.45, y + r * 0.72 - k * 1.19, k * 0.9, k * 0.1);
    cx.fillStyle = '#1f1a1a'; for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(x + d * k * 0.15, y + r * 0.72 - k * 0.98, k * 0.055, k * 0.08, 0, 0, 7); cx.fill(); }
    if (p.lamp) { cx.fillStyle = '#e8453c'; cx.beginPath(); cx.arc(x + r * 0.75, y - r * 0.7, r * 0.3, 0, 7); cx.fill(); cx.fillStyle = '#ffd98a'; cx.beginPath(); cx.arc(x + r * 0.75, y - r * 0.7, r * 0.15, 0, 7); cx.fill(); }
    const nm = nameOf(p.id); if (nm) { cx.font = `800 ${Math.max(12, r * 0.5)}px sans-serif`; cx.textAlign = 'center'; cx.lineWidth = 4; cx.strokeStyle = '#fff8ea'; cx.strokeText(nm, x, y + r + r * 0.6); cx.fillStyle = shade(col, 0.6); cx.fillText(nm, x, y + r + r * 0.6); }
    { const call = G.call && G.call.from === p.id ? nameOf(G.call.to) + '，回來接燈！' : '', hint = call || (G.hints && G.hints[p.id]);   // 畫面外的人的提示泡泡：貼在頭像旁邊（左邊放得下就放左邊，不然放上面）
      if (hint) { const fs = Math.max(13, UT() * 0.34); cx.font = `700 ${fs}px sans-serif`; const tw = cx.measureText(hint).width + fs * 1.2, bh = fs * 1.6; let bx = x - r - 14 - tw, by = y - bh / 2; if (bx < sl + 6) { bx = Math.max(sl + 6, Math.min(W - sr - 6 - tw, x - tw / 2)); by = y - r - 14 - bh; }
        cx.globalAlpha = 1; cx.fillStyle = '#fffdf6'; cx.strokeStyle = shade(col, 0.6); cx.lineWidth = 2; roundRect(bx, by, tw, bh, bh / 2); cx.fill(); cx.stroke(); cx.fillStyle = '#2c2f62'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(hint, bx + tw / 2, by + bh / 2 + 1); cx.textBaseline = 'alphabetic'; } }
    cx.restore();
  }
}
// 2D 的兩頁（12/24 第 5 輪）：門前站著人偶，第二頁是真的加入的人和名字牌（跟 3D 一樣看得出幾個人加入了）
function drawLobby2D(t, LD) {
  if (!LD) return;
  const { list, xC, gy, maxW, tags, empty } = LD, n = list.length, TS0 = TS;
  TS = Math.min(H / 7, maxW / Math.max(3, n * 1.25)); const gap = TS * 1.15;
  cx.save(); cx.translate(0, 0); labels.length = 0;
  list.forEach((e, i) => { const sxp = xC + (i - (n - 1) / 2) * gap, a = t - (e.joinT ?? -9), idle = (t * 0.25 + i * 0.37) % 1;
    const hop = a < 0.6 ? Math.sin(a / 0.6 * Math.PI) * 1.1 : idle < 0.08 ? Math.sin(idle / 0.08 * Math.PI) * 0.35 : 0;
    drawPlayer({ id: e.id, color: e.color, x: camL + sxp / TS - 0.4, y: gy / TS - 0.8 - hop, w: 0.8, h: 0.8, dx: 0, vx: 0, vy: 0, ground: hop > 0.01 ? null : { kind: 'ground' }, face: 1, lamp: false }, t); });
  if (tags) drawLabels(); labels.length = 0;
  if (!n && empty) { const fs = Math.max(14, H * 0.03); cx.font = `700 ${fs}px sans-serif`; const w = cx.measureText(empty).width + fs * 1.2, hh = fs * 1.6;
    cx.fillStyle = '#fffdf6ee'; roundRect(xC - w / 2, gy - hh, w, hh, hh / 2); cx.fill(); cx.strokeStyle = '#c9a46e'; cx.lineWidth = 2; cx.stroke(); cx.fillStyle = '#6b3d1c'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(empty, xC, gy - hh / 2 + 1); cx.textBaseline = 'alphabetic'; }
  cx.restore(); TS = TS0;
}
function draw(t, phase) {
  if (phase === 'lobby' || !G.L) { TS = H / 14; camT = 0; camC = null; zoomW = 0; zoomTS = 0; offscreen = []; camL = t * 0.6 % 40; const LD = lobbyDolls && lobbyDolls(); if (LD && LD.townY) camT = (10.6 - LD.townY / TS) / 0.6;   /* 直拿：小鎮的地面移到人偶腳下 */ drawSky(camL, t); camT = 0; drawLobby2D(t, LD); return; }
  const L = G.L; frameCam(L);
  drawSky(camL, t);
  cx.save(); cx.translate(0, -camT * TS);
  drawTiles(L); drawLadder(L);
  cx.translate(0, -TS * DY * 0.5);   // 人和機關站在台階頂面的中間深度（只往上抬，不往右偏，貼著牆時才不會畫進牆裡）
  drawCheck(L, t); drawDoor(L, t); drawLever(L); drawPlates(L, t); drawPGates(L, t); drawGate(L, t); drawBoulders(L); drawBoat(L); drawWater(L, t); drawLotus(L, t); drawShadows(L);
  labels.length = 0;
  for (const p of G.players) drawPlayer(p, t);
  drawLamp(t); drawLampTimer(L, t); drawLabels(); drawPointers(L, t);
  cx.restore();
  drawOffscreen(t);
  if (!G.players.length) { cx.fillStyle = '#3a2a1c'; cx.font = `700 ${TS * 0.6}px sans-serif`; cx.textAlign = 'center'; cx.fillText('還沒有人加入：手機掃大廳的 QR，或按鍵盤方向鍵', W / 2, H * 0.4); }
}
return { cam: () => ({ camL, camT, TS, DX, DY }), snap() { camC = null; zoomTS = 0; }, resize(w, h) { if (h !== H) tileFor = null; W = w; H = h; TS = H / 14; }, draw, get TS() { return TS; }, view: () => ({ w: visW, h: H / TS }), doll: 1, nameK: 0.3 };
}
