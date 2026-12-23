/* 同心島・燈燈相傳｜畫面（主畫面用；也能在 Node 用 @napi-rs/canvas 算預覽圖）
   createRenderer(ctx, G, { nameOf, colorOf, isOff }) → { resize(W, H), draw(t) }
   v261224：場景照 Steven 選的 B「斜俯視的暖色石板小鎮」：地形斜投影（看得到正面、頂面、側面）、背景暖色天空和紅瓦小屋；人和機關站在頂面中間，腳下有影子；
   人偶配色照荒誕派對，角色換成群島的豆子人偶（正面輪廓跟全真島學員同一條），
   鏡頭跟著大家拉近拉遠（只是畫面，碰撞和鏡頭邊界照 coop.js） */
export function createRenderer(cx, G, { nameOf = () => '', colorOf = () => null, isOff = () => false } = {}) {
let W = 0, H = 0, TS = 40, visW = 24, camT = 0, zoomW = 0;   // TS：一格幾像素；visW：畫面看得到幾格寬；camT：畫面最上面是第幾列

// 場景照 Steven 選的 B：斜斜往下看的暖色石板小鎮（RO 的精神，畫面全部原創）。
// 用「斜投影」畫：每塊地看得到正面、頂面、右側面，正面仍是正的，所以高低、誰疊在誰頭上照樣一眼看得出來；
// 全部是 2D，整關地形先畫進一張圖，手機當主畫面也順。
const DX = 0.32, DY = 0.5;
let skyImg = null;   // 頂面往右上退多少格（深度）
// 背景：暖色的天、霧裡的遠丘和圓樹、後排的白牆紅瓦小屋（窗台花箱）、木柵欄、路燈
const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i * 11 + Math.random() * 5, y: 0.8 + Math.random() * 2.6, s: 0.9 + Math.random() * 1.2 }));
const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function drawSky(camL, t) {
  const paintSky = (g0) => { const g = g0.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fc3ea'); g.addColorStop(0.45, '#cfe0e8'); g.addColorStop(0.75, '#f8dfb4'); g.addColorStop(1, '#f6d3a0'); g0.fillStyle = g; g0.fillRect(0, 0, W, H); };
  if (!skyImg || skyImg.width !== W || skyImg.height !== H) { skyImg = newCanvas(W, H); if (skyImg) paintSky(skyImg.getContext('2d')); }   // 天空漸層算一次存成圖（每格重算漸層最花時間）
  if (skyImg) cx.drawImage(skyImg, 0, 0); else paintSky(cx);
  for (const c of clouds) { const x = ((c.x - camL * 0.12 + t * 0.06) % 70 + 70) % 70 - 5; cloud(x * TS, (c.y - camT * 0.5) * TS, c.s * TS); }
  const vy = camT * 0.6;
  farHills(camL * 0.12, 9.2 - vy, (10.6 - vy) * TS);
  town(camL * 0.35, 10.6 - vy);
  const hb = (10.6 - vy - 3.2) * TS; cx.fillStyle = 'rgba(250,236,212,0.3)'; cx.fillRect(0, hb, W, 4 * TS);   // 只罩小屋那一條   // 後排小鎮罩一層薄霧，前面的人才跳出來
}
function cloud(x, y, s) {
  cx.fillStyle = '#f6e6d2'; cx.beginPath(); cx.ellipse(x, y + s * 0.1, s * 1.3, s * 0.38, 0, 0, 7); cx.fill();
  cx.fillStyle = '#fffaf2'; cx.beginPath(); cx.ellipse(x, y, s * 1.25, s * 0.38, 0, 0, 7); cx.ellipse(x - s * 0.6, y + s * 0.02, s * 0.65, s * 0.32, 0, 0, 7); cx.ellipse(x + s * 0.5, y - s * 0.12, s * 0.7, s * 0.42, 0, 0, 7); cx.fill();
}
function farHills(off, base, bot) {
  const hy = (wx) => (base - 1.2 * (0.6 + 0.4 * Math.sin(wx * 0.29) * Math.cos(wx * 0.11))) * TS;
  cx.fillStyle = '#b9c99a'; cx.beginPath(); cx.moveTo(0, bot); for (let x = 0; x <= W + 10; x += 12) cx.lineTo(x, hy(x / TS + off)); cx.lineTo(W, bot); cx.fill();
  const sp = 2.6, i0 = Math.floor(off / sp) - 1, i1 = i0 + Math.ceil(W / TS / sp) + 2;
  for (let i = i0; i <= i1; i++) { if (rnd(i) < 0.4) continue; const wx = i * sp + rnd(i + 2), x = (wx - off) * TS, y = hy(wx) + TS * 0.2, r = TS * (0.45 + rnd(i + 4) * 0.3);
    cx.fillStyle = '#a3b884'; cx.beginPath(); cx.arc(x, y - r * 0.8, r, 0, 7); cx.fill(); }
  const hz = cx.createLinearGradient(0, base * TS - TS * 2, 0, base * TS + TS); hz.addColorStop(0, '#f8dfb400'); hz.addColorStop(1, '#f8dfb4aa'); cx.fillStyle = hz; cx.fillRect(0, base * TS - TS * 2, W, TS * 3);
}
function town(off, base) {   // 後排小鎮：一棟一棟斜投影的小屋，屋前一排木柵欄和路燈
  const by = base * TS, gy = by;
  cx.fillStyle = '#d7b98a'; cx.fillRect(0, gy, W, H - gy);   // 小鎮的石板路面（後排）
  cx.fillStyle = '#cdae7e'; for (let x = ((-off * TS) % (TS * 0.9) + TS * 0.9) % (TS * 0.9) - TS; x < W; x += TS * 0.9) cx.fillRect(x, gy + TS * 0.25, TS * 0.6, Math.max(2, TS * 0.05));
  const sp = 4.2, i0 = Math.floor(off / sp) - 1, i1 = i0 + Math.ceil(W / TS / sp) + 2;
  for (let i = i0; i <= i1; i++) {
    const wx = i * sp + rnd(i) * 0.8, x = (wx - off) * TS;
    if (rnd(i + 7) < 0.22) { tree(x + TS * 1.4, gy, TS * 0.9); continue; }
    house(x, gy, TS * (2.4 + rnd(i + 1) * 0.8), TS * (1.7 + rnd(i + 3) * 0.6), i);
  }
  // 木柵欄
  const fy = gy + TS * 0.55; cx.fillStyle = '#9a6a3c';
  for (let x = ((-off * TS) % (TS * 0.4) + TS * 0.4) % (TS * 0.4) - TS * 0.4; x < W; x += TS * 0.4) roundRect(x, fy - TS * 0.5, TS * 0.12, TS * 0.55, 3), cx.fill();
  cx.fillRect(0, fy - TS * 0.38, W, TS * 0.07); cx.fillRect(0, fy - TS * 0.18, W, TS * 0.07);
  // 路燈
  const lp = 9, j0 = Math.floor(off / lp) - 1, j1 = j0 + Math.ceil(W / TS / lp) + 2;
  for (let j = j0; j <= j1; j++) { const x = (j * lp + 2.2 - off) * TS; cx.fillStyle = '#5e4630'; cx.fillRect(x - TS * 0.05, gy - TS * 1.7, TS * 0.1, TS * 1.9);
    cx.fillStyle = '#5e4630'; cx.fillRect(x - TS * 0.18, gy - TS * 1.85, TS * 0.36, TS * 0.08); glow(x, gy - TS * 1.62, TS * 0.7, '#ffe3a066'); cx.fillStyle = '#ffe9a8'; roundRect(x - TS * 0.12, gy - TS * 1.78, TS * 0.24, TS * 0.3, 4); cx.fill(); }
}
function house(x, gy, w, h, i) {
  const d = TS * 0.9, dx = d * DX / DY * 0.6, dy = d * 0.6, roofs = ['#c8553c', '#d2733c', '#b84a3a', '#c9643a'], walls = ['#fbf1e0', '#f6e6cc', '#fff6e8'];
  const roof = roofs[i & 3], wall = walls[i % 3], top = gy - h;
  cx.fillStyle = '#e2cfae'; cx.beginPath(); cx.moveTo(x + w, top); cx.lineTo(x + w + dx, top - dy); cx.lineTo(x + w + dx, gy - dy); cx.lineTo(x + w, gy); cx.fill();   // 右側牆
  cx.fillStyle = wall; cx.fillRect(x, top, w, h);
  cx.strokeStyle = '#a8875c'; cx.lineWidth = Math.max(1, TS * 0.03); cx.strokeRect(x, top, w, h);
  // 斜屋頂：前面一片斜坡（往後退），屋簷一排瓦
  const rh = TS * 0.9; cx.fillStyle = roof; cx.beginPath(); cx.moveTo(x - TS * 0.15, top); cx.lineTo(x + w + TS * 0.15, top); cx.lineTo(x + w + dx, top - rh); cx.lineTo(x + dx - TS * 0.1, top - rh); cx.closePath(); cx.fill();
  cx.fillStyle = shade(roof, 0.8); for (let k = 1; k < 4; k++) { const yy = top - rh * k / 4; cx.fillRect(x - TS * 0.15 + dx * k / 4, yy, w + TS * 0.3 - TS * 0.05 * k, Math.max(1.5, TS * 0.04)); }
  cx.fillStyle = shade(roof, 0.7); cx.fillRect(x - TS * 0.15, top - TS * 0.04, w + TS * 0.3, TS * 0.1);
  if (i % 3 === 1) { cx.fillStyle = '#9a7a5a'; cx.fillRect(x + w * 0.7 + dx * 0.6, top - rh - TS * 0.35, TS * 0.22, TS * 0.5); }   // 煙囪
  // 木窗＋花箱、木門
  const ww = TS * 0.46, wy = top + h * 0.22;
  for (const fx of [0.2, 0.62]) { const wx2 = x + w * fx; cx.fillStyle = '#7a4a24'; cx.fillRect(wx2, wy, ww, ww); cx.fillStyle = '#9fd0e6'; cx.fillRect(wx2 + 3, wy + 3, ww - 6, ww - 6); cx.fillStyle = '#7a4a24'; cx.fillRect(wx2 + ww / 2 - 1, wy, 2, ww);
    cx.fillStyle = '#a86a3a'; cx.fillRect(wx2 - TS * 0.05, wy + ww, ww + TS * 0.1, TS * 0.12); for (let k = 0; k < 3; k++) { cx.fillStyle = ['#e8453c', '#ffd24a', '#ff7ab0'][(k + i) % 3]; cx.beginPath(); cx.arc(wx2 + ww * (0.2 + k * 0.3), wy + ww - TS * 0.01, TS * 0.07, 0, 7); cx.fill(); } }
  cx.fillStyle = '#7a4a24'; roundRect(x + w * 0.42, gy - h * 0.42, TS * 0.42, h * 0.42, TS * 0.18); cx.fill();
}
function tree(x, gy, r) { cx.fillStyle = '#7a5230'; cx.fillRect(x - r * 0.1, gy - r * 1.3, r * 0.2, r * 1.3); cx.fillStyle = '#6e9e4a'; cx.beginPath(); cx.arc(x, gy - r * 1.7, r, 0, 7); cx.fill(); cx.fillStyle = '#88b85c'; cx.beginPath(); cx.arc(x - r * 0.3, gy - r * 1.95, r * 0.5, 0, 7); cx.fill(); }
// 地形：石板台階。正面是砌石、頂面是草皮邊的石板、右側面比較暗
const solidAt = (L, c, r) => r >= 1 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];   // 最上面一排是看不見的天花板，不算
function newCanvas(w, h) {
  try { const C = cx.canvas && cx.canvas.constructor; if (typeof C === 'function' && C !== Object && C !== Function) { const c = new C(w, h); if (c && c.getContext) return c; } } catch (e) { /* 瀏覽器不能 new，改用 document */ }
  try { if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; if (c.getContext && c.getContext('2d')) return c; } } catch (e) { /* 沒有第二張畫布就直接畫 */ }
  return null;
}
let tileCache = null, tileFor = null;
function stones(g, x, y, w, h, K, seed) {   // 正面砌石：一排排圓角石塊，錯縫
  const rows = 2, sh = h / rows;
  for (let j = 0; j < rows; j++) { const off = ((seed + j) % 2) * K * 0.25; for (let k = -1; k < 3; k++) { const sx0 = x + k * K * 0.5 + off, sx1 = Math.min(x + w, sx0 + K * 0.5); const a = Math.max(x, sx0); if (sx1 - a < K * 0.08) continue;
    g.fillStyle = ['#e3c79c', '#d8b98a', '#dec092'][(seed + j + k + 3) % 3]; roundRectOn(g, a + K * 0.02, y + j * sh + K * 0.02, sx1 - a - K * 0.04, sh - K * 0.04, K * 0.08); g.fill(); } }
}
function paintTiles(g, L, K, c0 = 0, c1 = L.W - 1) {
  const at = (c, r) => solidAt(L, c, r), dx = K * DX, dy = K * DY, ol = Math.max(1.5, K * 0.035);
  for (let r = 1; r < L.H; r++) for (let c = c0; c <= c1; c++) {   // 右側面
    if (!at(c, r) || at(c + 1, r)) continue; const x = c * K + K, y = r * K;
    g.fillStyle = '#b48a5a'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y - dy); g.lineTo(x + dx, y + K - dy); g.lineTo(x, y + K); g.closePath(); g.fill();
    g.strokeStyle = '#7a5530'; g.lineWidth = ol; g.stroke();
  }
  for (let r = 1; r < L.H; r++) for (let c = c0; c <= c1; c++) {   // 頂面：石板＋前緣一圈草
    if (!at(c, r) || at(c, r - 1)) continue; const x = c * K, y = r * K;
    g.fillStyle = '#e9d3a8'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + K, y); g.lineTo(x + K + dx, y - dy); g.lineTo(x + dx, y - dy); g.closePath(); g.fill();
    g.strokeStyle = '#c9ab78'; g.lineWidth = Math.max(1, K * 0.02); g.beginPath(); g.moveTo(x + dx * 0.5, y - dy * 0.5); g.lineTo(x + K + dx * 0.5, y - dy * 0.5); g.moveTo(x + K * 0.5, y); g.lineTo(x + K * 0.5 + dx, y - dy); g.stroke();
    g.fillStyle = '#8fbf5a'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + K, y); g.lineTo(x + K + dx * 0.28, y - dy * 0.28); g.lineTo(x + dx * 0.28, y - dy * 0.28); g.closePath(); g.fill();
    g.fillStyle = '#a9d36e'; for (let k = 0; k < 3; k++) g.fillRect(x + K * (0.12 + k * 0.32) + dx * 0.1, y - dy * 0.18, K * 0.1, Math.max(1.5, K * 0.03));
    if ((c * 5 + r) % 4 === 0) { g.fillStyle = ['#ff7ab0', '#ffd24a', '#ffffff'][c % 3]; g.beginPath(); g.arc(x + K * 0.7 + dx * 0.2, y - dy * 0.2, K * 0.04, 0, 7); g.fill(); }
    g.strokeStyle = '#7a5530'; g.lineWidth = ol; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y - dy); g.lineTo(x + K + dx, y - dy); g.lineTo(x + K, y); g.stroke();
  }
  for (let r = 1; r < L.H; r++) for (let c = c0; c <= c1; c++) {   // 正面
    if (!at(c, r)) continue; const x = c * K, y = r * K;
    g.fillStyle = '#c9a374'; g.fillRect(x, y, K + 0.5, K + 0.5); stones(g, x, y, K, K, K, c + r * 3);
    if (!at(c, r - 1)) { g.fillStyle = '#6fa63e'; g.fillRect(x, y, K + 0.5, K * 0.12); g.fillStyle = '#8fbf5a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + K * (0.12 + k * 0.25), y + K * 0.12, K * 0.08, K * 0.06, 0, 0, Math.PI); g.fill(); } }
    g.strokeStyle = '#7a5530'; g.lineWidth = ol; g.beginPath();
    if (!at(c - 1, r)) { g.moveTo(x, y); g.lineTo(x, y + K); }
    if (!at(c + 1, r)) { g.moveTo(x + K, y); g.lineTo(x + K, y + K); }
    if (!at(c, r - 1)) { g.moveTo(x, y); g.lineTo(x + K, y); }
    if (!at(c, r + 1)) { g.moveTo(x, y + K); g.lineTo(x + K, y + K); }
    g.stroke();
  }
}
function roundRectOn(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawTiles(L) {
  const pad = 1;   // 圖上方多留一格給頂面
  if (tileFor !== L) {
    tileFor = L; const K = Math.max(32, Math.min(96, Math.floor(4096 / (L.W + pad)), Math.round(H / 9.5)));
    tileCache = newCanvas((L.W + pad) * K, (L.H + pad) * K);
    if (tileCache) { tileCache.K = K; const g = tileCache.getContext('2d'); g.translate(0, pad * K); paintTiles(g, L, K); }
  }
  if (tileCache) { cx.drawImage(tileCache, -camL * TS, -pad * TS, (L.W + pad) * TS, (L.H + pad) * TS); return; }
  cx.save(); cx.translate(-camL * TS, 0); cx.scale(TS / 64, TS / 64);   // 沒有第二張畫布（測試用的假畫布）：直接畫看得到的那幾欄
  paintTiles(cx, L, 64, Math.max(0, Math.floor(camL)), Math.min(L.W - 1, Math.ceil(camL + visW))); cx.restore();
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
let camL = 0, camC = null;
const sx = (wx) => (wx - camL) * TS;
function roundRect(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function glow(x, y, r, col) { const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, '#ffd27a00'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }

function drawDoor(L, t) {
  if (L.doorX < 0) return;
  const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows), x = sx(L.doorX), y = r0 * TS, h = (r1 - r0 + 1) * TS;
  // 門後的終點區：柔光
  const g = cx.createLinearGradient(x, 0, x + TS * 4, 0); g.addColorStop(0, G.doorOpen ? '#ffe9a8aa' : '#ffe9a833'); g.addColorStop(1, '#ffe9a800');
  cx.fillStyle = g; cx.fillRect(x + TS, y, TS * 5, h);
  if (G.doorOpen) { cx.strokeStyle = '#e8a93a'; cx.lineWidth = 3; cx.setLineDash([6, 6]); cx.strokeRect(x + 2, y + 2, TS - 4, h - 4); cx.setLineDash([]); glow(x + TS / 2, y + h - TS, TS * 2.5, '#fff1b8cc'); return; }
  cx.fillStyle = '#b8452f'; cx.fillRect(x + 2, y, TS - 4, h);
  cx.fillStyle = '#9a3424'; for (let k = 0; k < (r1 - r0 + 1); k++) cx.fillRect(x + 2, y + k * TS + TS * 0.45, TS - 4, 3);
  cx.fillStyle = '#f1c65a'; cx.beginPath(); cx.arc(x + TS / 2, y + h - TS * 1.3, TS * 0.18, 0, 7); cx.fill();
  // 鎖孔：等心燈
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  glow(x + TS / 2, y + h - TS * 1.3, TS * (0.6 + pulse * 0.3), '#ffd27a88');
}
// 場景裡的提示箭頭：第一次玩的人不用讀字也知道要去哪（踩開關、把燈帶到門）
function pointer(x, y, t, txt, col = '#e8453c') {
  const b = Math.sin(t * 5) * TS * 0.12;
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(x - TS * 0.28, y - TS * 0.55 + b); cx.lineTo(x + TS * 0.28, y - TS * 0.55 + b); cx.lineTo(x, y - TS * 0.12 + b); cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.05); cx.stroke();
  if (txt) { cx.font = `800 ${Math.max(13, TS * 0.3)}px sans-serif`; cx.textAlign = 'center'; cx.lineWidth = Math.max(3, TS * 0.1); cx.strokeStyle = '#fff'; cx.strokeText(txt, x, y - TS * 0.7 + b); cx.fillStyle = col; cx.fillText(txt, x, y - TS * 0.7 + b); }
}
function edgeArrow(wx, wy, t, txt) {   // 目標在畫面外：在畫面右（左）緣放一個箭頭指過去
  const right = sx(wx) > W, x = right ? W - TS * 0.5 : TS * 0.5, y = Math.max(TS * 1.5, Math.min(H - TS * 1.2, (wy - camT) * TS)) + camT * TS, b = Math.sin(t * 5) * TS * 0.1 * (right ? 1 : -1);
  cx.fillStyle = '#e8453c'; cx.beginPath(); const d = right ? 1 : -1; cx.moveTo(x + d * TS * 0.3 + b, y); cx.lineTo(x - d * TS * 0.2 + b, y - TS * 0.3); cx.lineTo(x - d * TS * 0.2 + b, y + TS * 0.3); cx.closePath(); cx.fill();
  cx.strokeStyle = '#fff'; cx.lineWidth = Math.max(2, TS * 0.05); cx.stroke();
  cx.font = `800 ${Math.max(13, TS * 0.3)}px sans-serif`; cx.textAlign = right ? 'right' : 'left'; cx.lineWidth = Math.max(3, TS * 0.1); cx.strokeText(txt, x - d * TS * 0.35, y + TS * 0.1); cx.fillStyle = '#e8453c'; cx.fillText(txt, x - d * TS * 0.35, y + TS * 0.1);
}
function drawPointers(L, t) {
  if (G.call) { const q = G.players.find((r) => r.id === G.call.to); if (q) pointer(sx(q.x + q.w / 2), q.y * TS - TS * 0.9, t, '', '#e8a93a'); }
  const off = (wx) => sx(wx) > W - TS * 0.2 || sx(wx) < TS * 0.2;
  if (L.lever && !L.lever.on && !G.ladderOn && off(L.lever.x + 0.5)) edgeArrow(L.lever.x + 0.5, L.lever.y, t, '開關在前面');
  else if (!G.doorOpen && L.doorX >= 0 && off(L.doorX + 0.5) && !(L.lever && !L.lever.on && !G.ladderOn)) edgeArrow(L.doorX + 0.5, Math.max(...L.doorRows) - 1, t, '門在前面');
  if (L.lever && !L.lever.on && !G.ladderOn) pointer(sx(L.lever.x + 0.5), L.lever.y * TS, t, '踩這裡');
  const l = G.lamp;
  if (!G.doorOpen && L.doorX >= 0 && l && l.holder != null && !l.gone) { const r0 = Math.min(...L.doorRows), r1 = Math.max(...L.doorRows); pointer(sx(L.doorX + 0.5), (r1 - 1) * TS, t, '燈帶來這裡', '#e8a93a'); }
  if (G.doorOpen && L.doorX >= 0) { const r1 = Math.max(...L.doorRows); pointer(sx(L.doorX + 2), (r1 - 1) * TS, t, '大家都進來', '#3aa76d'); }
}
function drawLever(L) {
  if (!L.lever) return; const x = sx(L.lever.x), y = L.lever.y * TS;
  cx.fillStyle = '#6b4a2a'; cx.fillRect(x + TS * 0.44, y + TS * 0.25, TS * 0.12, TS * 0.75);
  cx.fillStyle = L.lever.on ? '#ffd27a' : '#c9b08a'; roundRect(x + TS * 0.25, y + TS * 0.05, TS * 0.5, TS * 0.32, 6); cx.fill();
  if (L.lever.on) glow(x + TS / 2, y + TS * 0.2, TS, '#ffe08aaa');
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
  if (!G.gateOpen) { for (const g of L.gate) { const y = g.r * TS; cx.fillStyle = '#2f5a1c'; roundRect(x + TS * 0.16, y, TS * 0.68, TS + 1, TS * 0.12); cx.fill(); cx.fillStyle = '#7fc85a'; roundRect(x + TS * 0.22, y + 3, TS * 0.56, TS - 5, TS * 0.1); cx.fill(); cx.fillStyle = '#b6ec8a'; cx.fillRect(x + TS * 0.3, y + TS * 0.15, TS * 0.08, TS * 0.6); } }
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
  if (!G.gateOpen && G.balT > 0) { cx.fillStyle = '#fff8ea'; roundRect(mx - TS, my - TS * 1.1, TS * 2, TS * 0.3, 6); cx.fill(); cx.fillStyle = '#e8a93a'; roundRect(mx - TS, my - TS * 1.1, TS * 2 * Math.min(1, G.balT / 1.5), TS * 0.3, 6); cx.fill(); }
}
function drawBoulders(L) {
  for (const b of L.boulders) {
    const x = sx(b.x), y = b.y * TS, w = b.w * TS, h = b.h * TS;
    cx.fillStyle = '#4a4640'; roundRect(x, y, w, h, TS * 0.62); cx.fill(); cx.fillStyle = '#9d9a92'; roundRect(x + 3, y + 3, w - 6, h - 6, TS * 0.58); cx.fill();
    cx.fillStyle = '#a9a69e'; cx.beginPath(); cx.ellipse(x + w * 0.38, y + h * 0.35, w * 0.22, h * 0.14, -0.4, 0, 7); cx.fill();
    cx.fillStyle = '#7fae5e'; cx.beginPath(); cx.ellipse(x + w * 0.5, y + TS * 0.15, w * 0.3, TS * 0.12, 0, 0, 7); cx.fill();
    // 需要幾個人一起推
    const ok = b.pushers >= b.need;
    cx.fillStyle = ok ? '#3aa76d' : '#fff8eae6'; roundRect(x + w / 2 - TS * 0.9, y - TS * 0.75, TS * 1.8, TS * 0.55, 10); cx.fill();
    cx.fillStyle = ok ? '#fff' : '#3a2a1c'; cx.font = `700 ${TS * 0.34}px sans-serif`; cx.textAlign = 'center';
    cx.fillText(`${Math.min(b.pushers, b.need)}／${b.need} 人推`, x + w / 2, y - TS * 0.36);
  }
}
function drawBoat(L) {
  const B = L.boat; if (!B) return;
  const x = sx(B.x), y = B.y * TS, w = B.w * TS;
  cx.fillStyle = '#9a6a3c'; cx.strokeStyle = '#5a2a10'; cx.lineWidth = Math.max(2, TS * 0.06); cx.lineJoin = 'round'; cx.beginPath(); cx.moveTo(x - TS * 0.2, y); cx.lineTo(x + w + TS * 0.2, y); cx.lineTo(x + w - TS * 0.4, y + TS * 0.7); cx.lineTo(x + TS * 0.4, y + TS * 0.7); cx.closePath(); cx.fill(); cx.stroke();
  cx.fillStyle = '#c4945e'; cx.fillRect(x - TS * 0.1, y, w + TS * 0.2, TS * 0.14);
  // 船頭桅杆（船到岸以前擋著）、船尾欄杆（船開了才升起）
  const rail = (rx, on, flag) => { if (!on) return; cx.fillStyle = '#7a4a24'; cx.fillRect(rx, y - TS * 3, TS * 0.12, TS * 3); if (flag) { cx.fillStyle = '#e8453c'; cx.beginPath(); cx.moveTo(rx, y - TS * 3); cx.lineTo(rx - TS * 0.9, y - TS * 2.7); cx.lineTo(rx, y - TS * 2.4); cx.closePath(); cx.fill(); } else { cx.fillRect(rx - TS * 0.3, y - TS * 0.7, TS * 0.42, TS * 0.08); } };
  rail(x + w - TS * 0.12, B.x < B.x1, true); rail(x, (B.moving || B.pauseT > 0) && B.x < B.x1, false);
  cx.fillStyle = '#fff8ea'; cx.font = `700 ${TS * 0.3}px sans-serif`; cx.textAlign = 'center'; cx.fillText('同心船', x + w / 2, y + TS * 0.5);
  // 幾個人上船了；船面站滿（5 格）還有人沒上，就提醒疊到夥伴頭上
  const n = G.players.length, a = B.aboard || 0;
  if (n && B.x < B.x1 && !B.moving) {
    const full = a >= Math.floor(B.w) && a < n, txt = full ? `船站滿了！還有 ${n - a} 人：疊到夥伴頭上` : `${a}／${n} 人上船`;
    cx.font = `700 ${TS * 0.34}px sans-serif`; const tw = cx.measureText(txt).width + TS * 0.6;
    cx.fillStyle = a >= n ? '#3aa76d' : full ? '#e8a93a' : '#fff8eae6'; roundRect(x + w / 2 - tw / 2, y - TS * 3.7, tw, TS * 0.55, 10); cx.fill();
    cx.fillStyle = full ? '#3a2410' : '#3a2a1c'; cx.fillText(txt, x + w / 2, y - TS * 3.31);
  }
  // 船底的水
}
function drawWater(L, t) {
  if (!L.boat) return;
  cx.fillStyle = '#4fa6b0'; cx.fillRect(0, 12.6 * TS, W, H + 30 * TS); cx.fillStyle = '#8fd8dc';
  for (let x = 0; x < W; x += TS) { const o = Math.sin(t * 2 + x / TS) * TS * 0.08; cx.fillRect(x, 12.6 * TS + o, TS * 0.6, 3); }
}
function drawCheck(L) {
  if (!L.check || L.check === L.spawn || !L.def.allRespawn) return;
  const x = sx(L.check.x + 0.5), y = (L.check.y + 1) * TS;
  cx.fillStyle = '#5a4030'; cx.fillRect(x - 3, y - TS * 1.8, 6, TS * 1.8);
  cx.fillStyle = '#ffd27a'; roundRect(x - TS * 0.22, y - TS * 2.2, TS * 0.44, TS * 0.45, 6); cx.fill(); glow(x, y - TS * 2, TS * 1.2, '#ffe39a99');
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
function drawPlayer(p, t) {
  const x = sx(p.x), y = p.y * TS, w = p.w * TS, h = p.h * TS, moving = Math.abs(p.dx) > 0.001 && p.ground;
  const col = colorOf(p.id) || p.color, off = isOff(p.id);
  const k = h * 1.12 / 1.42, mid = x + w / 2, foot = y + h, bob = moving ? Math.abs(Math.sin(t * 14)) * TS * 0.05 : 0;
  const body = mix(col, '#ffffff', 0.45), line = shade(col, 0.55), lw = Math.max(1.5, TS * 0.05);
  // 腳下代表色光圈（荒誕派對）
  if (p.ground) { cx.fillStyle = col + '88'; cx.beginPath(); cx.ellipse(mid, foot - 1, w * 0.62, TS * 0.09, 0, 0, 7); cx.fill(); }
  cx.save(); if (off) cx.globalAlpha = 0.45;
  // 腳（走路時一前一後）
  const sw = moving ? Math.sin(t * 14) : 0;
  cx.fillStyle = shade(col, 0.8); for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(mid + d * k * 0.15 + d * sw * k * 0.08, foot - k * 0.09, k * 0.12, k * 0.1, 0, 0, 7); cx.fill(); }
  // 身體＋描邊
  beanPath(mid, foot - k * 0.12 - bob, k); cx.fillStyle = body; cx.fill(); cx.strokeStyle = line; cx.lineWidth = lw * 1.4; cx.stroke();
  // 手（拿燈時舉高）
  const by = foot - k * 0.12 - bob;
  for (const d of [-1, 1]) {
    cx.save(); cx.translate(mid + d * k * 0.3, by - k * 0.52); cx.rotate(p.lamp ? d * 2.6 : -d * 0.85 + (moving ? sw * 0.4 : 0));
    cx.fillStyle = body; cx.strokeStyle = line; cx.lineWidth = lw; cx.beginPath(); cx.ellipse(0, k * 0.15, k * 0.09, k * 0.16, 0, 0, 7); cx.fill(); cx.stroke(); cx.restore();
  }
  // 座位色頭帶
  cx.fillStyle = col; cx.beginPath(); cx.ellipse(mid, by - k * 1.14, k * 0.49, k * 0.07, 0, 0, 7); cx.fill();
  cx.strokeStyle = line; cx.lineWidth = lw * 0.8; cx.stroke();
  // 臉：黑色直立橢圓眼、笑臉、腮紅（跟著面向偏一點）
  const fx = mid + p.face * k * 0.06, blink = (t + p.x) % 4 < 0.12;
  cx.fillStyle = '#1f1a1a';
  for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(fx + d * k * 0.15, by - k * 0.98, k * 0.06, blink ? 1 : k * 0.09, 0, 0, 7); cx.fill(); }
  cx.strokeStyle = '#1f1a1a'; cx.lineWidth = Math.max(1.2, k * 0.045); cx.lineCap = 'round'; cx.beginPath(); cx.arc(fx, by - k * 0.9, k * 0.11, 0.15 * Math.PI, 0.85 * Math.PI); cx.stroke();
  cx.fillStyle = '#f4a9b5cc'; for (const d of [-1, 1]) { cx.beginPath(); cx.ellipse(fx + d * k * 0.3, by - k * 0.86, k * 0.07, k * 0.045, 0, 0, 7); cx.fill(); }
  cx.restore();
  // 名字：白底膠囊、座位色框
  const nm = nameOf(p.id), ny = p.lamp ? y - TS * 1.3 : y - TS * 0.42;
  if (nm) { const fs = Math.max(13, TS * 0.3); cx.font = `800 ${fs}px sans-serif`; labels.push({ nm, col, fs, x: mid, y: ny, w: cx.measureText(nm).width + fs * 0.9 }); }
  // 電腦燈靈頭上的提示泡泡；拿燈的人叫夥伴回來接燈時也冒泡泡
  const call = G.call && G.call.from === p.id ? nameOf(G.call.to) + '，回來接燈！' : '';
  const hint = call || (G.hints && G.hints[p.id]);
  if (hint) {
    cx.font = `700 ${Math.max(13, TS * 0.3)}px sans-serif`; const tw = cx.measureText(hint).width, bw = tw + TS * 0.5, bh = Math.max(20, TS * 0.55), bx = Math.max(4, Math.min(W - bw - 4, x + w / 2 - bw / 2)), by2 = ny - TS * 0.6 - bh;
    cx.fillStyle = '#fffdf6'; cx.strokeStyle = line; cx.lineWidth = 2; roundRect(bx, by2, bw, bh, bh / 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(mid - TS * 0.1, by2 + bh); cx.lineTo(mid, by2 + bh + TS * 0.16); cx.lineTo(mid + TS * 0.1, by2 + bh); cx.fill();
    cx.fillStyle = '#2c2f62'; cx.textAlign = 'center'; cx.fillText(hint, bx + bw / 2, by2 + bh * 0.68);
  }
  if (off) { cx.font = `${TS * 0.3}px sans-serif`; cx.fillText('💤', x + w, y); }
}


// 鏡頭：跟著大家拉近（人少、靠得近就大一點），一定把每個人都框進來；最多看 G.viewW 格
const MINW = 13, MINH = 9.5;
function frameCam(L) {
  const ps = G.players.length ? G.players : [{ x: G.camX, w: 0, y: 8 }];
  let lo = Infinity, hi = -Infinity, ylo = Infinity, yhi = -Infinity;
  for (const p of ps) { lo = Math.min(lo, p.x); hi = Math.max(hi, p.x + (p.w || 0)); ylo = Math.min(ylo, p.y); yhi = Math.max(yhi, p.y + 1); }
  const lamp = G.lamp; if (lamp && !lamp.gone && lamp.holder == null) { lo = Math.min(lo, lamp.x); hi = Math.max(hi, lamp.x + 1); }
  // 下一個目標（開關、門）也框進來，拉近時才不會看不到要去哪；最多到 G.viewW 格寬
  const goal = L.lever && !L.lever.on && !G.ladderOn ? L.lever.x + 1.5 : !G.doorOpen && L.doorX >= 0 ? L.doorX + 1.5 : null;
  if (goal != null && goal - hi < 7 && goal > lo - 7) { hi = Math.max(hi, goal); lo = Math.min(lo, goal - 1); }   // 快到了才框進來；還很遠就在畫面邊緣放箭頭
  const want = Math.max(MINW, Math.min(G.viewW, hi - lo + 9));
  zoomW = zoomW ? zoomW + (want - zoomW) * 0.04 : want;
  TS = Math.min(W / zoomW, H / MINH); visW = W / TS;
  const visH = H / TS, c = (lo + hi) / 2;
  camC = camC == null ? c : camC + (c - camC) * 0.08;
  camL = Math.max(0, Math.min(L.W - visW, camC - visW / 2));
  if (visW >= L.W) camL = (L.W - visW) / 2;
  const my = (ylo + yhi) / 2 - 1;
  camT = visH >= 14 ? 14 - visH : Math.max(0, Math.min(14 - visH, my - visH / 2));
}
function draw(t, phase) {
  if (phase === 'lobby' || !G.L) { TS = H / 14; camT = 0; camC = null; zoomW = 0; camL = t * 0.6 % 40; drawSky(camL, t); return; }
  const L = G.L; frameCam(L);
  drawSky(camL, t);
  cx.save(); cx.translate(0, -camT * TS);
  drawWater(L, t); drawTiles(L); drawLadder(L);
  cx.translate(TS * DX * 0.5, -TS * DY * 0.5);   // 人和機關站在台階頂面的中間（深度一半）
  drawCheck(L); drawDoor(L, t); drawLever(L); drawGate(L, t); drawBoulders(L); drawBoat(L); drawShadows(L);
  labels.length = 0;
  for (const p of G.players) drawPlayer(p, t);
  drawLamp(t); drawLabels(); drawPointers(L, t);
  cx.restore();
  if (!G.players.length) { cx.fillStyle = '#3a2a1c'; cx.font = `700 ${TS * 0.6}px sans-serif`; cx.textAlign = 'center'; cx.fillText('還沒有人加入：手機掃大廳的 QR，或按鍵盤方向鍵', W / 2, H * 0.4); }
}
return { resize(w, h) { if (h !== H) tileFor = null; W = w; H = h; TS = H / 14; }, draw, get TS() { return TS; }, view: () => ({ w: visW, h: H / TS }), doll: 1.12, nameK: 0.3 };
}
