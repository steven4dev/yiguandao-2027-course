/* 同心島・薪火相傳｜場景美術（v261224.2）
   斜俯視的暖色石板小鎮，全部原創。這裡只放「畫一次就存成圖」的東西：天空、遠山與山城（含燈塔）、
   後排街屋、石板地形、雲。render.js 每格只把這些圖貼上去，所以細節多也不會讓手機變慢。
   一格＝一公尺；人偶 0.8 格高。斜投影：深度 1 格 → 往右 0.32 格、往上 0.5 格。 */

export const DX = 0.32, DY = 0.5;

// 每一關一個時段（清晨 → 正午 → 午後 → 黃昏 → 傍晚點燈），薪火相傳越走越接近點燈的時刻
export const MOODS = [
  { name: '清晨', sky: ['#7fb4e2', '#b9d7ee', '#f3e6cc', '#f6e3bd'], sun: [0.16, 0.2, '#fff4d0'], haze: '#e8e4d6', far: '#a7b8cc', hill: ['#9fb98a', '#b6c99e'], light: 'rgba(255,236,200,0.06)', dusk: 0 },
  { name: '正午', sky: ['#5aa4e4', '#9fcdf0', '#e6f0e4', '#efe6c6'], sun: [0.5, 0.06, '#fffbe6'], haze: '#e3ebe6', far: '#9db3cc', hill: ['#93bd78', '#abcf8e'], light: 'rgba(255,250,230,0.04)', dusk: 0 },
  { name: '午後', sky: ['#6fa8dc', '#c3d8e8', '#f6dcb0', '#f4cd96'], sun: [0.78, 0.18, '#fff0c8'], haze: '#efdcc0', far: '#a9b3c6', hill: ['#a3b981', '#bac895'], light: 'rgba(255,214,150,0.08)', dusk: 0 },
  { name: '黃昏', sky: ['#6f8cc8', '#d9b4a8', '#f8c27e', '#f4a463'], sun: [0.82, 0.36, '#ffe1a0'], haze: '#f3c99a', far: '#a99bb0', hill: ['#a8a274', '#c0b083'], light: 'rgba(255,170,90,0.14)', dusk: 0.4 },
  { name: '傍晚', sky: ['#33406f', '#7a6596', '#e88f78', '#f6b977'], sun: [0.86, 0.5, '#ffc98a'], haze: '#c49aa0', far: '#7f7493', hill: ['#77806a', '#8e8f74'], light: 'rgba(255,140,90,0.16)', dusk: 1 },
];
// 1/1 協調者驗收：暗夜小巷、薪火相傳是夜裡（深藍天空、星星、暗的山丘、月光），燈只把附近照成暖色
export const NIGHT = { name: '夜', night: true, sky: ['#070b1f', '#0d1633', '#182544', '#22304f'], sun: [0.72, 0.12, '#cfd9ff'], haze: '#1b2440', far: '#1d2742', hill: ['#26342f', '#2e3d36'], light: 'rgba(120,140,220,0.05)', dusk: 1 };

export const rng = (seed) => { let s = (seed * 9301 + 49297) % 233280 || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const shade = (h, k) => { const [r, g, b] = hex(h), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `#${((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1)}`; };
export const mix = (a, b, k) => { const A = hex(a), B = hex(b), f = (i) => Math.round(A[i] * (1 - k) + B[i] * k); return `#${((1 << 24) | (f(0) << 16) | (f(1) << 8) | f(2)).toString(16).slice(1)}`; };
function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function quad(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); }
function glowAt(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function hazeOver(g, w, h, col, a) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, w, h); g.restore(); }

// ── 天空：漸層＋太陽光暈 ──
export function paintSky(g, w, h, m) {
  const gr = g.createLinearGradient(0, 0, 0, h); m.sky.forEach((c, i) => gr.addColorStop([0, 0.42, 0.74, 1][i], c));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const [sx, sy, sc] = m.sun; glowAt(g, sx * w, sy * h, h * 0.55, sc + '99'); glowAt(g, sx * w, sy * h, h * 0.12, sc);
  if (m.dusk > 0.8) { const r = rng(7); g.fillStyle = 'rgba(255,255,240,0.7)'; for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h * 0.35, s = r() * 1.6 + 0.4; g.fillRect(x, y, s, s); } }
}

// ── 雲：上亮下暗的一團（存成小圖，每格只貼） ──
export function paintCloud(g, w, h, seed, m) {
  const r = rng(seed), n = 5 + Math.floor(r() * 3), base = mix('#ffffff', m.sky[3], 0.35), top = mix('#ffffff', m.sun[2], 0.25), under = mix(m.sky[1], m.haze, 0.4);
  const blobs = []; for (let i = 0; i < n; i++) { const t = i / (n - 1); blobs.push([w * (0.15 + t * 0.7), h * (0.62 - Math.sin(t * Math.PI) * 0.22 + (r() - 0.5) * 0.08), h * (0.2 + Math.sin(t * Math.PI) * 0.18 + r() * 0.06)]); }
  g.fillStyle = under; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x, y + s * 0.18, s, 0, 7); g.fill(); }
  g.fillStyle = base; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x - s * 0.06, y, s * 0.94, 0, 7); g.fill(); }
  g.fillStyle = top; for (const [x, y, s] of blobs) { g.beginPath(); g.arc(x - s * 0.22, y - s * 0.22, s * 0.55, 0, 7); g.fill(); }
}

// ── 遠景：霧藍遠山＋山城（小屋一層一層往上、柏樹、步道）＋山頂的燈塔（這座島的地標） ──
export function paintFar(g, K, P, m) {   // 畫布寬 P 格、高 11 格；地平線在第 10 格
  const W = P * K, gy = 10 * K, r = rng(11);
  // 遠山
  for (let i = -1; i <= P / 9 + 1; i++) {
    const cx0 = (i * 9 + r() * 4) * K, hh = (3.2 + r() * 2.6) * K, ww = hh * 1.35;
    for (const dx of [-W, 0, W]) {
      g.fillStyle = m.far; quad(g, [cx0 + dx - ww, gy - K * 1.5, cx0 + dx, gy - K * 1.5 - hh, cx0 + dx + ww, gy - K * 1.5]); g.fill();
      g.fillStyle = mix(m.far, '#ffffff', 0.25); quad(g, [cx0 + dx, gy - K * 1.5 - hh, cx0 + dx + ww, gy - K * 1.5, cx0 + dx + ww * 0.3, gy - K * 1.5]); g.fill();
    }
  }
  hazeOver(g, W, 11 * K, m.haze, 0.35);
  // 山城所在的大山丘（左右接得起來：用整數週期的正弦）
  const hy = (x) => gy - K * (2.3 + 1.6 * Math.sin((x / W) * Math.PI * 2 * 2 + 0.6) + 1.2 * Math.sin((x / W) * Math.PI * 2 * 3 + 2.1) * 0.5 + 1.6 * Math.max(0, Math.sin((x / W) * Math.PI * 2 - 0.3)) + 3.2 * Math.exp(-(((x / K) - 15) ** 2) / 18));
  g.fillStyle = m.hill[0]; g.beginPath(); g.moveTo(0, 11 * K); for (let x = 0; x <= W; x += K / 4) g.lineTo(x, hy(x)); g.lineTo(W, 11 * K); g.fill();
  // 梯田線
  g.strokeStyle = shade(m.hill[0], 0.9); g.lineWidth = Math.max(1, K * 0.03);
  for (let k = 1; k < 5; k++) { g.beginPath(); for (let x = 0; x <= W; x += K / 3) { const y = hy(x) + k * K * 0.55 + Math.sin(x / K * 0.7 + k) * K * 0.08; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  // 山城小屋：沿著山坡一層一層往上，越高越小、越淡
  const walls = ['#f4ead8', '#efe0c6', '#f2e4d8', '#e9dcc8'], roofs = ['#c56a4c', '#b65a44', '#cf7a52', '#a8584a'];
  const hs = [];
  for (let i = 0; i < P * 1.6; i++) {
    const x = r() * W, top = hy(x), y = top + K * (0.4 + r() * 2.2), s = K * (0.55 + r() * 0.35) * (1 - (gy - y) / (K * 9) * 0.3), lit = m.dusk > 0.3 && r() < m.dusk * 0.8;
    if (y > gy - K * 0.2) continue; hs.push({ i, x, y, s, lit }); }
  hs.sort((a, b) => a.y - b.y);   // 遠的（山坡高處）先畫、近的後畫，前後才不會顛倒（12/24 協調者驗收：小屋互相穿插）
  for (const { i, x, y, s, lit } of hs) {
    for (const dx of [-W, 0, W]) {
      const X = x + dx; g.fillStyle = shade(walls[i & 3], 0.86); quad(g, [X + s, y - s * 0.75, X + s * 1.25, y - s * 0.95, X + s * 1.25, y - s * 0.2, X + s, y]); g.fill();
      g.fillStyle = walls[i & 3]; g.fillRect(X, y - s * 0.75, s, s * 0.75);
      { const rc = roofs[(i >> 1) & 3], e = y - s * 0.75, rx = X + s * 0.125, ry = e - s * 0.42;   // 人字屋頂（12/24 Steven：屋頂不要只做一邊）：前坡＋右邊山牆三角＋山牆上緣兩邊的屋簷
        g.fillStyle = shade(walls[i & 3], 0.8); quad(g, [X + s, e, X + s * 1.25, e - s * 0.2, X + s * 1.125, ry]); g.fill();
        g.strokeStyle = shade(rc, 0.72); g.lineWidth = Math.max(1, s * 0.07); g.beginPath(); g.moveTo(X + s * 1.125, ry); g.lineTo(X + s * 1.3, e - s * 0.17); g.stroke();
        g.fillStyle = rc; quad(g, [X - s * 0.08, e + s * 0.03, X + s * 1.08, e + s * 0.03, X + s * 1.08 + s * 0.125, ry, rx - s * 0.08, ry]); g.fill();
        g.fillStyle = shade(rc, 0.65); g.fillRect(rx - s * 0.08, ry - s * 0.03, s * 1.16, s * 0.05); }
      g.fillStyle = 'rgba(80,50,30,0.55)'; g.fillRect(X + s * 0.2, y - s * 0.5, s * 0.16, s * 0.2); g.fillRect(X + s * 0.6, y - s * 0.5, s * 0.16, s * 0.2);
      if (lit) { g.fillStyle = '#ffd27a'; g.fillRect(X + s * 0.2, y - s * 0.5, s * 0.16, s * 0.2); }
    }
  }
  // 柏樹
  for (let i = 0; i < P * 0.9; i++) { const x = r() * W, y = hy(x) + K * (0.3 + r() * 2.4); if (y > gy) continue; const h = K * (0.7 + r() * 0.6);
    for (const dx of [-W, 0, W]) { g.fillStyle = shade(m.hill[0], 0.62); g.beginPath(); g.ellipse(x + dx, y - h / 2, h * 0.18, h / 2, 0, 0, 7); g.fill(); } }
  // 燈塔：一個週期一座，在最高的山頭
  let bx = 0, by = 1e9; for (let x = K * 12; x < K * 18; x += K / 8) if (hy(x) < by) { by = hy(x); bx = x; }
  for (const dx of [-W, 0, W]) lighthouse(g, bx + dx, by + K * 0.1, K * 1.05, m);
  hazeOver(g, W, 11 * K, m.haze, 0.22);
  if (m.dusk > 0) glowAt(g, bx, by - K * 3.0, K * 2.0, `rgba(255,214,130,${0.5 * m.dusk + 0.15})`);
}
function lighthouse(g, x, y, K, m) {
  const h = K * 2.5, bw = K * 0.62, tw = K * 0.42;   // 12/24：跟山上的房子比例對齊（約三層樓高的屋子三倍）
  g.fillStyle = '#e9e2d2'; quad(g, [x - bw / 2, y, x + bw / 2, y, x + tw / 2, y - h, x - tw / 2, y - h]); g.fill();
  g.fillStyle = '#cfc5b0'; quad(g, [x + bw * 0.1, y, x + bw / 2, y, x + tw / 2, y - h, x + tw * 0.1, y - h]); g.fill();
  g.fillStyle = '#b9553f'; for (const t of [0.3, 0.62]) { const w0 = bw + (tw - bw) * t; g.fillRect(x - w0 / 2, y - h * t - K * 0.12, w0, K * 0.24); }
  g.fillStyle = '#5e4a3a'; g.fillRect(x - tw * 0.75, y - h - K * 0.08, tw * 1.5, K * 0.1);   // 迴廊
  g.fillStyle = m.dusk > 0.3 ? '#ffe08a' : '#f6e6b0'; g.fillRect(x - tw * 0.38, y - h - K * 0.5, tw * 0.76, K * 0.42);   // 燈室
  g.fillStyle = '#5e4a3a'; for (const k of [-0.38, 0, 0.38]) g.fillRect(x + tw * k - K * 0.02, y - h - K * 0.5, K * 0.04, K * 0.42);
  g.fillStyle = '#b9553f'; quad(g, [x - tw * 0.55, y - h - K * 0.5, x + tw * 0.55, y - h - K * 0.5, x, y - h - K * 0.95]); g.fill();
  glowAt(g, x, y - h - K * 0.3, K * 0.9, 'rgba(255,230,150,0.55)');
}

// ── 後排街屋：一排有變化的小屋（一或兩層、山牆朝前或側面、木構架、百葉窗、花箱、店面雨棚、煙囪），
//    屋與屋之間有樹、路燈、木桶、曬衣繩；畫完罩一層薄霧，讓前面的人跳出來 ──
export function paintTown(g, K, P, m, seed = 3) {   // 畫布寬 P 格、高 8.4 格；路面線在第 7 格
  const W = P * K, gy = 7 * K, r = rng(seed), chimneys = [];
  // 石板路
  const rd = g.createLinearGradient(0, gy, 0, 8.4 * K); rd.addColorStop(0, mix('#d8bf96', m.haze, 0.2)); rd.addColorStop(1, mix('#c9ab7e', m.haze, 0.1));
  g.fillStyle = rd; g.fillRect(0, gy - K * 0.05, W, 8.4 * K - gy);
  for (let j = 0; j < 4; j++) for (let x = (j % 2) * K * 0.2; x < W; x += K * 0.4) { g.fillStyle = j % 2 ? 'rgba(120,90,60,0.12)' : 'rgba(255,240,210,0.18)'; g.beginPath(); g.ellipse(x, gy + K * (0.18 + j * 0.3), K * 0.17, K * 0.07, 0, 0, 7); g.fill(); }
  // 排一排：屋、空檔（樹或小物）
  // 屋頂檢討會（12/24，建築與物理顧問主導）定的相接規則：
  //  ① 兩棟都是橫向人字屋頂（屋脊跟街平行）才連棟：共用一道界牆、間距 0，靠界牆那邊不出簷，屋頂收在牆邊；高低不同時低的屋頂收在高的那棟的界牆上，接縫壓一條泛水
  //  ② 只要有一棟是山牆朝前，兩棟之間就留巷子，寬度大於兩邊出簷加上側面退深（約 0.75 格），兩片斜面不會碰在一起，也就不會有沒有天溝的谷
  //  ③ 每棟畫完整：山牆朝前的兩片斜面都在；橫向屋頂的右邊山牆三角、屋脊收頭都在
  const LANE = 0.75; let x = LANE / 2; const items = []; let prev = null;
  while (x < P - 1.5) {
    if (r() < 0.26) { const w = 1.2 + r() * 0.8; items.push(['gap', x, w]); x += w; prev = null; continue; }
    const w = 2.4 + r() * 1.3, gable = r() < 0.45, join = !!(prev && !prev.o.gable && !gable);
    if (prev && !join) x += LANE;
    if (x + w > P - LANE / 2) break;
    const o = { gable, joinL: join, joinR: false }; if (join) prev.o.joinR = true;
    const it = ['house', x, w, o]; items.push(it); prev = { o }; x += w;
  }
  const gapW = P - x; if (gapW > 0.3) items.push(['gap', x, gapW]);
  // 樹先畫（在屋子後面也有一點）
  for (const [k, x0, w] of items) if (k === 'gap') { tree(g, (x0 + w * 0.5) * K, gy - K * 0.1, K * (0.75 + r() * 0.3), m, r); }
  for (const [k, x0, w, o] of items) {
    if (k === 'house') chimneys.push(...house(g, x0 * K, gy, w * K, K, m, r, o));
    else { const lx = (x0 + w * 0.2) * K; if (r() < 0.6) lampPost(g, lx, gy, K, m); else barrels(g, lx, gy, K, r); }
  }
  // 曬衣繩：挑兩棟中間有空檔的
  for (let i = 1; i < items.length - 1; i++) if (items[i][0] === 'gap' && items[i - 1][0] === 'house' && items[i + 1][0] === 'house' && r() < 0.5) {
    const a = items[i][1] * K, b = (items[i][1] + items[i][2]) * K, y = gy - K * 1.9;
    g.strokeStyle = '#6b5a48'; g.lineWidth = Math.max(1, K * 0.02); g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo((a + b) / 2, y + K * 0.25, b, y); g.stroke();
    const cols = ['#f4f1ea', '#e8a1a1', '#9cc5e0', '#f1d27a']; for (let k = 0; k < 3; k++) { const t = 0.25 + k * 0.25, cx0 = a + (b - a) * t, cy0 = y + K * 0.25 * 4 * t * (1 - t) * 0.5; g.fillStyle = cols[(k + i) & 3]; g.fillRect(cx0 - K * 0.13, cy0, K * 0.26, K * 0.32); }
  }
  // 屋前的花台、長椅（貼著路面）
  for (let i = 0; i < P * 0.6; i++) { const px = r() * W; if (r() < 0.5) planter(g, px, gy + K * 0.08, K, r); }
  hazeOver(g, W, 8.4 * K, m.haze, 0.26);
  return chimneys.map(([cx0, cy0]) => [cx0 / K, cy0 / K]);
}
function house(g, x, gy, w, K, m, r, o = {}) {
  const floors = r() < 0.5 ? 2 : 1, fh = K * 1.25, plinth = K * 0.32, h = floors * fh + plinth, top = gy - h;
  const walls = ['#f6ecd9', '#f1dfc0', '#f3e2d6', '#e6e2d2', '#f4e8c8'], roofs = ['#c35b3f', '#b54d3c', '#cf7448', '#a95a46', '#9a5a4a'], shut = ['#5f8a6a', '#5b7fa0', '#8a5a44', '#6f8f7c'];
  const wall = mix(walls[Math.floor(r() * walls.length)], m.haze, 0.06), roof = roofs[Math.floor(r() * roofs.length)], sh = shut[Math.floor(r() * shut.length)];
  const d = K * 0.95, dx = d * DX, dy = d * DY, gable = o.gable != null ? o.gable : r() < 0.45, timber = floors === 2 && r() < 0.4, chim = [];
  // 側牆（斜投影）
  g.fillStyle = shade(wall, 0.8); quad(g, [x + w, top, x + w + dx, top - dy, x + w + dx, gy - dy, x + w, gy]); g.fill();
  // 正牆
  g.fillStyle = wall; g.fillRect(x, top, w, h);
  // 牆角的光影：左亮右暗
  const wg = g.createLinearGradient(x, 0, x + w, 0); wg.addColorStop(0, 'rgba(255,250,235,0.18)'); wg.addColorStop(1, 'rgba(120,80,40,0.08)'); g.fillStyle = wg; g.fillRect(x, top, w, h);
  // 石砌牆腳
  g.fillStyle = '#b9a281'; g.fillRect(x, gy - plinth, w, plinth);
  g.fillStyle = '#cdb896'; for (let sx0 = x, k = 0; sx0 < x + w; k++) { const sw = K * (0.3 + r() * 0.25), y0 = gy - plinth + (k % 2 ? plinth * 0.5 : 0); g.fillRect(sx0 + 1, y0 + 1, Math.min(sw, x + w - sx0) - 2, plinth * 0.5 - 2); sx0 += sw; }
  // 木構架（兩層樓的上層）
  if (timber) { const y0 = top, y1 = top + fh; g.strokeStyle = '#6a4a30'; g.lineWidth = K * 0.07; g.strokeRect(x + K * 0.04, y0 + K * 0.04, w - K * 0.08, fh - K * 0.04);
    const n = Math.max(2, Math.round(w / (K * 0.9))); for (let k = 1; k < n; k++) { const px = x + w * k / n; g.beginPath(); g.moveTo(px, y0); g.lineTo(px, y1); g.stroke(); }
    g.beginPath(); g.moveTo(x, y1); g.lineTo(x + w * 0.5 / n, y0 + fh * 0.5); g.moveTo(x + w, y1); g.lineTo(x + w - w * 0.5 / n, y0 + fh * 0.5); g.stroke(); }
  else { g.fillStyle = shade(wall, 0.92); for (let k = 0; k < h / (K * 0.3) - 1; k++) { const y0 = top + k * K * 0.3; g.fillRect(x, y0, K * (k % 2 ? 0.18 : 0.26), K * 0.26); g.fillRect(x + w - K * (k % 2 ? 0.18 : 0.26), y0, K * (k % 2 ? 0.18 : 0.26), K * 0.26); } }   // 牆角隅石
  if (floors === 2) { g.fillStyle = shade(wall, 0.82); g.fillRect(x, top + fh - K * 0.06, w, K * 0.08); }   // 樓板線
  // 窗、門
  const nwin = Math.max(1, Math.floor(w / (K * 1.05)));
  for (let f = 0; f < floors; f++) {
    const fy = gy - plinth - (f + 1) * fh;
    for (let k = 0; k < nwin; k++) {
      const cxw = x + w * (k + 0.5) / nwin;
      if (f === 0 && k === Math.floor(nwin / 2)) { door(g, cxw, gy - plinth, K, m, r); continue; }
      if (f === 0 && r() < 0.35) { shopWindow(g, cxw, fy, fh, K, m, r); continue; }
      windowBox(g, cxw, fy + fh * 0.24, K, sh, m, f > 0 || r() < 0.4, r);
    }
  }
  if (nwin === 1) door(g, x + w * 0.5, gy - plinth, K, m, r);
  // 屋簷陰影
  const eg = g.createLinearGradient(0, top, 0, top + K * 0.28); eg.addColorStop(0, 'rgba(70,40,20,0.3)'); eg.addColorStop(1, 'rgba(70,40,20,0)'); g.fillStyle = eg; g.fillRect(x, top, w, K * 0.28);
  // 屋頂
  if (gable) gableRoof(g, x, top, w, K, roof, dx, dy, chim, r); else sideRoof(g, x, top, w, K, roof, dx, dy, chim, r, wall, o);
  return chim;
}
function windowBox(g, cx0, y, K, shutCol, m, box, r) {
  const ww = K * 0.46, wh = K * 0.6, x = cx0 - ww / 2;
  g.fillStyle = 'rgba(60,40,20,0.18)'; g.fillRect(x + K * 0.04, y + K * 0.04, ww, wh);
  g.fillStyle = '#f7f2e6'; g.fillRect(x - K * 0.05, y - K * 0.05, ww + K * 0.1, wh + K * 0.1);
  const gl = g.createLinearGradient(x, y, x + ww, y + wh); if (m.dusk > 0.5 && r() < 0.8) { gl.addColorStop(0, '#ffe39a'); gl.addColorStop(1, '#f5b25e'); } else { gl.addColorStop(0, '#cfe6f2'); gl.addColorStop(0.45, '#8fb6cf'); gl.addColorStop(1, '#5d7f9a'); }
  g.fillStyle = gl; g.fillRect(x, y, ww, wh);
  g.fillStyle = 'rgba(255,255,255,0.35)'; quad(g, [x, y + wh * 0.5, x + ww * 0.5, y, x + ww * 0.7, y, x, y + wh * 0.75]); g.fill();
  g.fillStyle = '#f7f2e6'; g.fillRect(cx0 - K * 0.02, y, K * 0.04, wh); g.fillRect(x, y + wh * 0.45, ww, K * 0.04);
  // 百葉窗
  for (const s of [-1, 1]) { const sx0 = s < 0 ? x - K * 0.05 - K * 0.24 : x + ww + K * 0.05; g.fillStyle = shutCol; g.fillRect(sx0, y - K * 0.04, K * 0.24, wh + K * 0.08); g.fillStyle = shade(shutCol, 0.78); for (let k = 1; k < 6; k++) g.fillRect(sx0 + K * 0.02, y + wh * k / 6 - K * 0.01, K * 0.2, Math.max(1, K * 0.02)); }
  // 窗台＋花箱
  g.fillStyle = '#d9cfbb'; g.fillRect(x - K * 0.1, y + wh + K * 0.03, ww + K * 0.2, K * 0.07);
  if (box) { g.fillStyle = '#8a5a34'; g.fillRect(x - K * 0.06, y + wh + K * 0.1, ww + K * 0.12, K * 0.14);
    g.fillStyle = '#5f8f3e'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + ww * (k / 4), y + wh + K * 0.09, K * 0.08, 0, 7); g.fill(); }
    const fc = ['#e8453c', '#ff8fb8', '#ffd24a', '#ffffff', '#b98ce0']; for (let k = 0; k < 5; k++) { g.fillStyle = fc[Math.floor(r() * fc.length)]; g.beginPath(); g.arc(x + ww * (0.05 + k * 0.22), y + wh + K * (0.04 + r() * 0.04), K * 0.045, 0, 7); g.fill(); } }
}
function door(g, cx0, gy, K, m, r) {
  const dw = K * 0.56, dh = K * 0.92, x = cx0 - dw / 2, y = gy - dh;
  g.fillStyle = '#cdbb9c'; g.fillRect(x - K * 0.16, gy - K * 0.02, dw + K * 0.32, K * 0.08);   // 台階
  g.fillStyle = '#d8c7a7'; g.beginPath(); g.moveTo(x - K * 0.07, gy); g.lineTo(x - K * 0.07, y + dw / 2); g.arc(cx0, y + dw / 2, dw / 2 + K * 0.07, Math.PI, 0); g.lineTo(x + dw + K * 0.07, gy); g.fill();
  const woods = ['#7a4a26', '#5d6f4a', '#4d6278', '#8a3e2e']; g.fillStyle = woods[Math.floor(r() * woods.length)];
  g.beginPath(); g.moveTo(x, gy); g.lineTo(x, y + dw / 2); g.arc(cx0, y + dw / 2, dw / 2, Math.PI, 0); g.lineTo(x + dw, gy); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = Math.max(1, K * 0.02); for (const k of [0.33, 0.66]) { g.beginPath(); g.moveTo(x + dw * k, y + K * 0.1); g.lineTo(x + dw * k, gy); g.stroke(); }
  g.fillStyle = '#e0b35a'; g.beginPath(); g.arc(x + dw * 0.78, y + dh * 0.58, K * 0.035, 0, 7); g.fill();
  // 門邊壁燈
  g.fillStyle = '#3e3328'; g.fillRect(x + dw + K * 0.12, y + K * 0.1, K * 0.05, K * 0.12); g.fillStyle = m.dusk > 0.3 ? '#ffe08a' : '#f3e4b8'; rr(g, x + dw + K * 0.08, y + K * 0.2, K * 0.13, K * 0.17, K * 0.03); g.fill();
  if (m.dusk > 0.3) glowAt(g, x + dw + K * 0.145, y + K * 0.28, K * 0.5, 'rgba(255,214,130,0.55)');
}
function shopWindow(g, cx0, fy, fh, K, m, r) {
  const w = K * 0.95, h = K * 0.6, x = cx0 - w / 2, y = fy + fh * 0.32;
  g.fillStyle = '#6a4a30'; g.fillRect(x - K * 0.05, y - K * 0.05, w + K * 0.1, h + K * 0.1);
  const gl = g.createLinearGradient(x, y, x, y + h); gl.addColorStop(0, m.dusk > 0.5 ? '#ffe2a0' : '#bcd7e4'); gl.addColorStop(1, m.dusk > 0.5 ? '#e9a35a' : '#6f8ea4'); g.fillStyle = gl; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(90,60,40,0.55)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + w * (0.25 + k * 0.25), y + h * 0.78, K * 0.08, Math.PI, 0); g.fill(); }   // 櫥窗裡的籃子、麵包
  g.fillStyle = '#f7f2e6'; g.fillRect(cx0 - K * 0.02, y, K * 0.04, h);
  // 條紋雨棚
  const cols = [['#c8553c', '#f6ead6'], ['#4f7fa6', '#f3efe4'], ['#5d8a5a', '#f6ecd8'], ['#d0a03a', '#fbf2dc']][Math.floor(r() * 4)];
  const ax = x - K * 0.18, aw = w + K * 0.36, ay = y - K * 0.32, n = 7;
  for (let k = 0; k < n; k++) { g.fillStyle = cols[k % 2]; quad(g, [ax + aw * k / n, ay, ax + aw * (k + 1) / n, ay, ax + aw * (k + 1) / n + K * 0.05, ay + K * 0.3, ax + aw * k / n + K * 0.05, ay + K * 0.3]); g.fill(); }
  g.fillStyle = cols[0]; for (let k = 0; k < n; k++) { g.beginPath(); g.arc(ax + K * 0.05 + aw * (k + 0.5) / n, ay + K * 0.3, aw / n / 2, 0, Math.PI); g.fill(); }
  g.fillStyle = 'rgba(60,30,10,0.18)'; g.fillRect(x - K * 0.05, ay + K * 0.36, w + K * 0.1, K * 0.1);
}
function roofTiles(g, x0, y0, x1, y1, dxr, dyr, K, roof) {
  // 從屋簷(y0)往上到屋脊(y1)一排排瓦；每排略往右上退（斜投影）
  const rows = Math.max(3, Math.round((y0 - y1) / (K * 0.17)));
  for (let k = rows - 1; k >= 0; k--) {
    const t = k / rows, y = y0 - (y0 - y1) * t, xa = x0 + dxr * t, xb = x1 + dxr * t, h = (y0 - y1) / rows;
    g.fillStyle = k % 2 ? roof : shade(roof, 0.94); g.fillRect(xa, y - h, xb - xa, h + 1);
    g.fillStyle = shade(roof, 0.72); g.fillRect(xa, y - Math.max(1, K * 0.025), xb - xa, Math.max(1, K * 0.025));
    g.fillStyle = shade(roof, 1.08); for (let sx0 = xa + (k % 2) * K * 0.1; sx0 < xb - K * 0.05; sx0 += K * 0.2) g.fillRect(sx0, y - h * 0.9, K * 0.03, h * 0.75);
  }
}
function sideRoof(g, x, top, w, K, roof, dx, dy, chim, r, wall, o = {}) {
  // 人字屋頂、屋脊在房子深度的一半（12/24 Steven：屋頂不要只做一邊）：看得到前坡、右邊山牆三角和山牆上緣兩邊的屋簷；後坡在屋脊後面本來就看不到
  const rh = K * 0.95, ov = K * 0.14, hx = dx / 2, oL = o.joinL ? 0 : ov, oR = o.joinR ? 0 : ov;   // 連棟那邊不出簷
  g.fillStyle = shade(wall, 0.74); quad(g, [x + w, top, x + w + dx, top - dy, x + w + hx, top - rh]); g.fill();   // 右邊山牆三角
  g.fillStyle = shade(roof, 0.62); quad(g, [x + w + hx, top - rh - K * 0.05, x + w + dx + ov * 0.6, top - dy + K * 0.04, x + w + dx + ov * 0.6, top - dy + K * 0.12, x + w + hx, top - rh + K * 0.05]); g.fill();   // 後坡的屋簷邊
  roofTiles(g, x - oL, top + K * 0.02, x + w + oR, top - rh, hx, dy, K, roof);
  g.fillStyle = shade(roof, 0.7); quad(g, [x + w + oR, top + K * 0.02, x + w + oR + hx, top - rh, x + w + oR + hx, top - rh + K * 0.08, x + w + oR, top + K * 0.1]); g.fill();   // 前坡的屋簷邊
  g.fillStyle = shade(roof, 0.6); g.fillRect(x - oL + hx, top - rh - K * 0.05, w + oL + oR, K * 0.07);   // 屋脊
  g.fillStyle = shade(roof, 0.55); g.fillRect(x - oL, top - K * 0.02, w + oL + oR, K * 0.07);   // 簷口
  if (o.joinL) { g.strokeStyle = shade(roof, 0.5); g.lineWidth = Math.max(1, K * 0.05); g.beginPath(); g.moveTo(x, top + K * 0.02); g.lineTo(x + hx, top - rh); g.stroke(); }   // 收在隔壁界牆上的泛水
  if (r() < 0.75) { const cx0 = x + w * (0.2 + r() * 0.6) + hx * 0.6, cy0 = top - rh * 0.65; chimney(g, cx0, cy0, K); chim.push([cx0 + K * 0.1, cy0 - K * 0.55]); }
  if (r() < 0.35) { const cx0 = x + w * 0.5 + hx * 0.4; g.fillStyle = '#f2e8d6'; g.fillRect(cx0 - K * 0.2, top - rh * 0.55, K * 0.4, K * 0.32); g.fillStyle = '#7fa2bb'; g.fillRect(cx0 - K * 0.12, top - rh * 0.5, K * 0.24, K * 0.22); g.fillStyle = shade(roof, 0.8); quad(g, [cx0 - K * 0.28, top - rh * 0.55, cx0 + K * 0.28, top - rh * 0.55, cx0, top - rh * 0.55 - K * 0.24]); g.fill(); }   // 老虎窗
}
function gableRoof(g, x, top, w, K, roof, dx, dy, chim, r) {
  const rh = K * (0.75 + w / K * 0.18), ov = K * 0.14, cx0 = x + w / 2, wall = '#f2e6d0';
  // 山牆三角（跟牆同色）＋圓窗
  { const ly = top + K * 0.06 - ov / (cx0 - x + ov) * (rh + K * 0.06);   // 山牆一路補到屋頂邊底下，不露出後面的山坡（12/24 協調者驗收）
    g.fillStyle = wall; quad(g, [x, top, x, ly, cx0, top - rh, x + w, ly, x + w, top]); g.fill(); }
  g.fillStyle = '#7fa2bb'; g.beginPath(); g.arc(cx0, top - rh * 0.4, K * 0.13, 0, 7); g.fill(); g.strokeStyle = '#f7f2e6'; g.lineWidth = K * 0.04; g.stroke();
  // 左邊斜屋面（12/24 Steven：屋頂不要只做一邊）：往後退，在山牆左上方露出一條，朝太陽比較亮
  g.fillStyle = shade(roof, 1.04); quad(g, [x - ov, top + K * 0.04, cx0, top - rh, cx0 + dx, top - rh - dy, x - ov + dx, top + K * 0.04 - dy]); g.fill();
  g.strokeStyle = shade(roof, 0.82); g.lineWidth = Math.max(1, K * 0.022); for (let k = 1; k < 5; k++) { const t = k / 5; g.beginPath(); g.moveTo(x - ov + (cx0 - x + ov) * t, top + K * 0.04 - (rh + K * 0.04) * t); g.lineTo(x - ov + (cx0 - x + ov) * t + dx, top + K * 0.04 - (rh + K * 0.04) * t - dy); g.stroke(); }
  // 斜屋面往後退（右邊）
  g.fillStyle = shade(roof, 0.85); quad(g, [cx0, top - rh, x + w + ov, top + K * 0.04, x + w + ov + dx, top + K * 0.04 - dy, cx0 + dx, top - rh - dy]); g.fill();
  g.strokeStyle = shade(roof, 0.7); g.lineWidth = Math.max(1, K * 0.025); for (let k = 1; k < 6; k++) { const t = k / 6; g.beginPath(); g.moveTo(cx0 + (x + w + ov - cx0) * t, top - rh + (rh + K * 0.04) * t); g.lineTo(cx0 + (x + w + ov - cx0) * t + dx, top - rh + (rh + K * 0.04) * t - dy); g.stroke(); }
  g.strokeStyle = shade(roof, 0.6); g.lineWidth = K * 0.08; g.beginPath(); g.moveTo(cx0, top - rh); g.lineTo(cx0 + dx, top - rh - dy); g.stroke();   // 屋脊往後
  // 前緣封簷板
  g.strokeStyle = shade(roof, 0.6); g.lineWidth = K * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - ov, top + K * 0.06); g.lineTo(cx0, top - rh); g.lineTo(x + w + ov, top + K * 0.06); g.stroke(); g.lineCap = 'butt';
  if (r() < 0.6) { const c0 = cx0 + w * 0.22 + dx * 0.5, c1 = top - rh * 0.5 - dy * 0.5; chimney(g, c0, c1, K); chim.push([c0 + K * 0.1, c1 - K * 0.55]); }
}
function chimney(g, x, y, K) {
  g.fillStyle = '#a45f44'; g.fillRect(x, y - K * 0.5, K * 0.22, K * 0.55); g.fillStyle = '#8a4a36'; g.fillRect(x + K * 0.15, y - K * 0.5, K * 0.07, K * 0.55);
  g.fillStyle = '#6e4636'; g.fillRect(x - K * 0.03, y - K * 0.56, K * 0.28, K * 0.08);
}
function tree(g, x, gy, s, m, r) {
  g.fillStyle = 'rgba(60,40,20,0.18)'; g.beginPath(); g.ellipse(x + s * 0.2, gy, s * 0.8, s * 0.16, 0, 0, 7); g.fill();
  g.fillStyle = '#6e4a2e'; quad(g, [x - s * 0.1, gy, x + s * 0.1, gy, x + s * 0.06, gy - s * 1.4, x - s * 0.06, gy - s * 1.4]); g.fill();
  const leaf = m.hill[0], dark = shade(mix(leaf, '#3d6a2a', 0.55), 0.9), mid = mix(leaf, '#5f9a3e', 0.6), hi = mix(leaf, '#c8e08a', 0.5);
  const blobs = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; blobs.push([x + Math.cos(a) * s * 0.55, gy - s * 2 + Math.sin(a) * s * 0.42, s * (0.5 + r() * 0.15)]); }
  blobs.push([x, gy - s * 2, s * 0.7]);
  g.fillStyle = dark; for (const [bx, by, br] of blobs) { g.beginPath(); g.arc(bx, by + s * 0.08, br, 0, 7); g.fill(); }
  g.fillStyle = mid; for (const [bx, by, br] of blobs) { g.beginPath(); g.arc(bx - br * 0.12, by - br * 0.1, br * 0.82, 0, 7); g.fill(); }
  g.fillStyle = hi; for (const [bx, by, br] of blobs) if (by < gy - s * 1.95 || bx < x) { g.beginPath(); g.arc(bx - br * 0.3, by - br * 0.32, br * 0.36, 0, 7); g.fill(); }
}
function lampPost(g, x, gy, K, m) {
  g.fillStyle = '#3e3328'; g.fillRect(x - K * 0.09, gy - K * 0.15, K * 0.18, K * 0.15); g.fillRect(x - K * 0.035, gy - K * 1.9, K * 0.07, K * 1.8);
  g.fillRect(x - K * 0.02, gy - K * 1.95, K * 0.3, K * 0.04); g.fillRect(x + K * 0.24, gy - K * 1.95, K * 0.03, K * 0.12);
  g.fillStyle = m.dusk > 0.3 ? '#ffe08a' : '#f3e6c0'; quad(g, [x + K * 0.16, gy - K * 1.82, x + K * 0.35, gy - K * 1.82, x + K * 0.32, gy - K * 1.55, x + K * 0.19, gy - K * 1.55]); g.fill();
  g.fillStyle = '#3e3328'; quad(g, [x + K * 0.13, gy - K * 1.82, x + K * 0.38, gy - K * 1.82, x + K * 0.255, gy - K * 1.95]); g.fill();
  if (m.dusk > 0.3) glowAt(g, x + K * 0.255, gy - K * 1.68, K * 0.9, `rgba(255,214,130,${0.6 * m.dusk})`);
}
function barrels(g, x, gy, K, r) {
  for (let k = 0; k < 2; k++) { const bx = x + k * K * 0.42, h = K * 0.5, w = K * 0.36;
    g.fillStyle = '#8a5a34'; rr(g, bx, gy - h, w, h, K * 0.08); g.fill(); g.fillStyle = '#6e4628'; g.fillRect(bx, gy - h * 0.8, w, K * 0.04); g.fillRect(bx, gy - h * 0.25, w, K * 0.04);
    g.fillStyle = 'rgba(255,230,190,0.25)'; g.fillRect(bx + w * 0.15, gy - h, w * 0.15, h); }
  g.fillStyle = '#b08350'; g.fillRect(x + K * 0.95, gy - K * 0.4, K * 0.45, K * 0.4); g.strokeStyle = '#7a5530'; g.lineWidth = Math.max(1, K * 0.025); g.strokeRect(x + K * 0.95, gy - K * 0.4, K * 0.45, K * 0.4);
  g.beginPath(); g.moveTo(x + K * 0.95, gy - K * 0.4); g.lineTo(x + K * 1.4, gy); g.stroke();
}
function planter(g, x, y, K, r) {
  g.fillStyle = '#a8743f'; g.fillRect(x - K * 0.22, y - K * 0.18, K * 0.44, K * 0.18); g.fillStyle = '#5f8f3e'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x - K * 0.18 + k * K * 0.12, y - K * 0.2, K * 0.08, 0, 7); g.fill(); }
  const fc = ['#e8453c', '#ff8fb8', '#ffd24a', '#ffffff']; for (let k = 0; k < 3; k++) { g.fillStyle = fc[Math.floor(r() * 4)]; g.beginPath(); g.arc(x - K * 0.14 + k * K * 0.14, y - K * 0.27, K * 0.04, 0, 7); g.fill(); }
}

// ── 地形：石板台階。正面是大小不一的砌石（有立體邊、偶爾青苔和裂縫），頂面是斜投影的石板地＋前後兩條草邊，
//    右側面比較暗；石牆頂有一條壓頂石，草從邊上垂下來 ──
export function paintTerrain(g, L, K, m, solidAt) {
  const at = (c, r) => solidAt(L, c, r), dx = K * DX, dy = K * DY, R = rng(5 + L.W);
  const stoneCols = ['#d9bd92', '#cfb084', '#dcc39b', '#c9a879', '#d4b78b'];
  // 右側面
  for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) {
    if (!at(c, r) || at(c + 1, r)) continue; const x = c * K + K, y = r * K;
    const sg = g.createLinearGradient(x, 0, x + dx, 0); sg.addColorStop(0, '#a98458'); sg.addColorStop(1, '#8f6c45');
    g.fillStyle = sg; quad(g, [x, y, x + dx, y - dy, x + dx, y + K - dy, x, y + K]); g.fill();
    g.strokeStyle = 'rgba(70,45,25,0.35)'; g.lineWidth = Math.max(1, K * 0.02); for (const k of [0.5, 1]) { g.beginPath(); g.moveTo(x, y + K * k); g.lineTo(x + dx, y + K * k - dy); g.stroke(); }
  }
  // 頂面：斜投影的石板（兩排、錯縫），越後面越暗一點；前後兩條草邊
  for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) {
    if (!at(c, r) || at(c, r - 1)) continue; const x = c * K, y = r * K;
    for (let j = 0; j < 2; j++) { const t0 = j / 2, t1 = (j + 1) / 2, offs = j ? 0.25 : 0.0;
      for (let k = -1; k < 3; k++) { const a = Math.max(0, (k * 0.5 + offs)), b = Math.min(1, (k + 1) * 0.5 + offs); if (b - a < 0.05) continue;
        const col = mix(stoneCols[Math.floor(R() * stoneCols.length)], '#efe2c4', 0.35 - j * 0.12);
        g.fillStyle = col; quad(g, [x + K * a + dx * t0, y - dy * t0, x + K * b + dx * t0, y - dy * t0, x + K * b + dx * t1, y - dy * t1, x + K * a + dx * t1, y - dy * t1]); g.fill();
        g.strokeStyle = 'rgba(120,90,55,0.55)'; g.lineWidth = Math.max(1, K * 0.018); g.stroke(); } }
    g.fillStyle = 'rgba(80,55,30,0.08)'; quad(g, [x + dx * 0.5, y - dy * 0.5, x + K + dx * 0.5, y - dy * 0.5, x + K + dx, y - dy, x + dx, y - dy]); g.fill();
    // 後緣草（貼著牆或空中都有）
    g.fillStyle = mix('#7fae4a', m.hill[0], 0.3); quad(g, [x + dx * 0.86, y - dy * 0.86, x + K + dx * 0.86, y - dy * 0.86, x + K + dx, y - dy, x + dx, y - dy]); g.fill();
    // 前緣草：一條草邊＋草葉
    g.fillStyle = '#7fb24a'; quad(g, [x, y, x + K, y, x + K + dx * 0.16, y - dy * 0.16, x + dx * 0.16, y - dy * 0.16]); g.fill();
    g.fillStyle = '#9ccc5e'; for (let k = 0; k < 7; k++) { const bx = x + K * (0.05 + k * 0.14) + dx * 0.08, bh = K * (0.06 + R() * 0.06); quad(g, [bx - K * 0.025, y - dy * 0.04, bx + K * 0.025, y - dy * 0.04, bx + K * 0.01, y - dy * 0.04 - bh]); g.fill(); }
    if (R() < 0.45) { const fc = ['#ffffff', '#ffd24a', '#ff8fb8', '#b98ce0'][Math.floor(R() * 4)], fx = x + K * (0.15 + R() * 0.7) + dx * 0.1; g.fillStyle = fc; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(fx + k * K * 0.05, y - dy * 0.12 - (k % 2) * K * 0.03, K * 0.028, 0, 7); g.fill(); } }
    if (R() < 0.25) { g.fillStyle = 'rgba(150,130,110,0.8)'; g.beginPath(); g.ellipse(x + K * (0.3 + R() * 0.5) + dx * 0.5, y - dy * 0.5, K * 0.05, K * 0.03, 0, 0, 7); g.fill(); }   // 小石子
  }
  // 正面：每一列找連續的實心段，砌兩層大小不一的石塊（跨格連續，不會一格一格像壁紙）
  for (let r = 1; r < L.H; r++) {
    let c = 0;
    while (c < L.W) {
      if (!at(c, r)) { c++; continue; }
      let e = c; while (e + 1 < L.W && at(e + 1, r)) e++;
      const x0 = c * K, x1 = (e + 1) * K, y = r * K;
      g.fillStyle = '#b09170'; g.fillRect(x0, y, x1 - x0, K + 0.5);   // 灰縫
      const courses = [0, 0.48 + (R() - 0.5) * 0.1, 1];
      for (let j = 0; j < 2; j++) {
        const ya = y + K * courses[j], yb = y + K * courses[j + 1];
        let sx0 = x0 + (j ? -K * (0.15 + R() * 0.2) : 0);
        while (sx0 < x1) {
          const sw = K * (0.38 + R() * 0.42), a = Math.max(x0, sx0), b = Math.min(x1, sx0 + sw); sx0 += sw;
          if (b - a < K * 0.06) continue;
          const col = stoneCols[Math.floor(R() * stoneCols.length)], dark = R() < 0.05, base = dark ? shade(col, 0.92) : col, pad = K * 0.025, rad = K * 0.07;
          g.fillStyle = shade(base, 0.8); rr(g, a + pad + K * 0.02, ya + pad + K * 0.02, b - a - pad * 2, yb - ya - pad * 2, rad); g.fill();   // 下右陰影
          g.fillStyle = mix(base, '#fff6e0', 0.35); rr(g, a + pad - K * 0.01, ya + pad - K * 0.01, b - a - pad * 2, yb - ya - pad * 2, rad); g.fill();   // 上左亮邊
          g.fillStyle = base; rr(g, a + pad + K * 0.006, ya + pad + K * 0.006, b - a - pad * 2 - K * 0.012, yb - ya - pad * 2 - K * 0.012, rad); g.fill();
          if (R() < 0.12) { g.strokeStyle = 'rgba(90,65,40,0.5)'; g.lineWidth = Math.max(1, K * 0.015); g.beginPath(); const cx0 = a + (b - a) * (0.3 + R() * 0.4); g.moveTo(cx0, ya + pad); g.lineTo(cx0 + K * 0.05, ya + (yb - ya) * 0.5); g.lineTo(cx0 - K * 0.02, yb - pad); g.stroke(); }
          if (j === 0 && !at(Math.floor((a + b) / 2 / K), r - 1) && R() < 0.3) { g.fillStyle = 'rgba(110,150,60,0.55)'; g.beginPath(); g.ellipse((a + b) / 2, ya + K * 0.08, (b - a) * 0.3, K * 0.06, 0, 0, 7); g.fill(); }   // 青苔
        }
      }
      // 壓頂石＋垂下來的草和藤
      for (let k = c; k <= e; k++) if (!at(k, r - 1)) {
        const x = k * K; g.fillStyle = '#e3cfa6'; g.fillRect(x, y, K + 0.5, K * 0.12); g.fillStyle = 'rgba(80,55,30,0.35)'; g.fillRect(x, y + K * 0.12, K + 0.5, K * 0.03);
        g.fillStyle = '#7fb24a'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + K * (0.1 + q * 0.2), y + K * 0.02, K * 0.06, 0, Math.PI); g.fill(); }
        if (R() < 0.22) { const vx = x + K * (0.2 + R() * 0.6), n = 2 + Math.floor(R() * 4); g.fillStyle = '#5f9a3e'; for (let q = 0; q < n; q++) { g.beginPath(); g.arc(vx + Math.sin(q) * K * 0.04, y + K * (0.18 + q * 0.12), K * 0.055, 0, 7); g.fill(); } }
      }
      // 左邊受光、右邊背光的邊線
      if (!at(c - 1, r)) { g.fillStyle = 'rgba(255,245,220,0.5)'; g.fillRect(x0, y, Math.max(1.5, K * 0.03), K); }
      if (!at(e + 1, r)) { g.fillStyle = 'rgba(70,45,25,0.45)'; g.fillRect(x1 - Math.max(1.5, K * 0.03), y, Math.max(1.5, K * 0.03), K); }
      c = e + 1;
    }
  }
  // 大片石牆的細節（12/24 場景美術師：第三關下半部一整片空牆）：
  // 離頂面越深越暗（有層次）、每隔幾格一根壁柱、腰線石；牆上散落小窗、壁龕、壁燈、排水口、布旗、垂藤
  const depth = (c, r) => { let d = 0; while (r - d - 1 >= 0 && at(c, r - d - 1)) d++; return d; };
  const R2 = rng(91 + L.W * 7 + L.H);
  for (let r = 1; r < L.H; r++) for (let c = 0; c < L.W; c++) {
    if (!at(c, r)) continue; const d = depth(c, r); if (d < 1) continue;
    const a0 = Math.min(0.3, (d - 1) * 0.07), a1 = Math.min(0.3, d * 0.07);
    const og = g.createLinearGradient(0, r * K, 0, r * K + K); og.addColorStop(0, `rgba(70,45,22,${a0})`); og.addColorStop(1, `rgba(70,45,22,${a1})`);
    g.fillStyle = og; g.fillRect(c * K, r * K, K + 0.5, K + 0.5);
  }
  const inner = (c, r) => at(c, r) && at(c - 1, r) && at(c + 1, r) && at(c, r + 1) && at(c, r - 1);
  const used = new Set(), mark = (c, r) => used.add(c + ',' + r), free = (c, r) => !used.has(c + ',' + r);
  // 壁柱：一段牆夠寬（≥7 格）就每 6 格立一根，從頂下來到底
  for (let c = 3; c < L.W - 3; c += 6) for (let r = 2; r < L.H; r++) {
    if (!(inner(c, r) && depth(c, r) === 1)) continue;
    let e = r; while (e + 1 < L.H && at(c, e + 1) && at(c - 1, e + 1) && at(c + 1, e + 1)) e++;
    if (e - r < 1) continue;
    const x = c * K + K * 0.28, w = K * 0.44, y0 = r * K, y1 = (e + 1) * K;
    g.fillStyle = 'rgba(70,45,25,0.22)'; g.fillRect(x + w, y0, K * 0.05, y1 - y0);
    g.fillStyle = '#d6bc94'; g.fillRect(x, y0, w, y1 - y0); g.fillStyle = 'rgba(255,245,220,0.35)'; g.fillRect(x, y0, Math.max(1, K * 0.03), y1 - y0);
    g.fillStyle = 'rgba(120,90,60,0.4)'; for (let y = y0 + K * 0.5; y < y1; y += K * 0.5) g.fillRect(x, y, w, Math.max(1, K * 0.02));
    for (let q = r; q <= e; q++) mark(c, q);
    break;
  }
  // 腰線石：深一層的地方拉一條橫向的突出石帶
  for (let r = 2; r < L.H; r++) { let c = 0; while (c < L.W) { if (!(at(c, r) && depth(c, r) === 2)) { c++; continue; } let e = c; while (e + 1 < L.W && at(e + 1, r) && depth(e + 1, r) === 2) e++; if (e - c >= 3) { const y = r * K + K * 0.02; g.fillStyle = 'rgba(70,45,25,0.3)'; g.fillRect(c * K, y + K * 0.1, (e - c + 1) * K, K * 0.04); g.fillStyle = '#e0c9a0'; g.fillRect(c * K, y, (e - c + 1) * K, K * 0.1); g.fillStyle = 'rgba(255,248,225,0.5)'; g.fillRect(c * K, y, (e - c + 1) * K, Math.max(1, K * 0.02)); } c = e + 1; } }
  const feat = (c, r, kind) => {
    const x = c * K, y = r * K;
    if (kind === 0) {   // 有鐵條的小窗，裡面透一點暖光
      const wx = x + K * 0.28, wy = y + K * 0.18, ww = K * 0.44, wh = K * 0.58;
      g.fillStyle = '#e3cfa6'; rr(g, wx - K * 0.06, wy - K * 0.06, ww + K * 0.12, wh + K * 0.14, K * 0.2); g.fill();
      const wg = g.createLinearGradient(0, wy, 0, wy + wh); wg.addColorStop(0, '#3b2a22'); wg.addColorStop(1, '#6e4a2e'); g.fillStyle = wg; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,200,110,0.35)'; g.fillRect(wx + ww * 0.15, wy + wh * 0.55, ww * 0.7, wh * 0.4);
      g.fillStyle = '#2a2420'; for (const k of [0.33, 0.66]) g.fillRect(wx + ww * k - K * 0.015, wy + K * 0.04, K * 0.03, wh - K * 0.04);
      g.fillStyle = '#c9a879'; g.fillRect(wx - K * 0.08, wy + wh, ww + K * 0.16, K * 0.07);   // 窗台
    } else if (kind === 1) {   // 壁龕：拱形凹槽裡放一盆花
      const nx = x + K * 0.22, ny = y + K * 0.12, nw = K * 0.56, nh = K * 0.72;
      g.fillStyle = '#e6d3ab'; rr(g, nx - K * 0.05, ny - K * 0.05, nw + K * 0.1, nh + K * 0.08, K * 0.3); g.fill();
      g.fillStyle = '#9c7a55'; g.beginPath(); g.moveTo(nx, ny + nh); g.lineTo(nx, ny + nw / 2); g.arc(nx + nw / 2, ny + nw / 2, nw / 2, Math.PI, 0); g.lineTo(nx + nw, ny + nh); g.closePath(); g.fill();
      g.fillStyle = 'rgba(60,40,22,0.35)'; g.fillRect(nx, ny + nw / 2, nw * 0.25, nh - nw / 2);
      g.fillStyle = '#c4643f'; g.beginPath(); g.moveTo(nx + nw * 0.3, ny + nh - K * 0.2); g.lineTo(nx + nw * 0.7, ny + nh - K * 0.2); g.lineTo(nx + nw * 0.63, ny + nh); g.lineTo(nx + nw * 0.37, ny + nh); g.closePath(); g.fill();
      g.fillStyle = '#5f9a3e'; for (const [ox, oy] of [[0.4, 0.32], [0.55, 0.28], [0.5, 0.38], [0.62, 0.36], [0.35, 0.4]]) { g.beginPath(); g.arc(nx + nw * ox, ny + nh - K * oy, K * 0.07, 0, 7); g.fill(); }
      g.fillStyle = ['#ff8fb8', '#ffd24a', '#ffffff'][c % 3]; for (const [ox, oy] of [[0.45, 0.42], [0.6, 0.4]]) { g.beginPath(); g.arc(nx + nw * ox, ny + nh - K * oy, K * 0.04, 0, 7); g.fill(); }
    } else if (kind === 2) {   // 鐵架壁燈（燈罩亮著，旁邊一圈暖光）
      const lx = x + K * 0.5, ly = y + K * 0.35;
      const gg = g.createRadialGradient(lx, ly + K * 0.1, 0, lx, ly + K * 0.1, K * 0.9); gg.addColorStop(0, 'rgba(255,214,140,0.42)'); gg.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = gg; g.fillRect(lx - K, ly - K * 0.8, K * 2, K * 1.8);
      g.strokeStyle = '#2f2a26'; g.lineWidth = Math.max(1.5, K * 0.04); g.beginPath(); g.moveTo(lx - K * 0.18, ly - K * 0.12); g.lineTo(lx, ly - K * 0.12); g.lineTo(lx, ly); g.stroke();
      g.fillStyle = '#2f2a26'; g.fillRect(lx - K * 0.22, ly - K * 0.2, K * 0.06, K * 0.2);
      g.fillStyle = '#ffd98a'; rr(g, lx - K * 0.09, ly, K * 0.18, K * 0.24, K * 0.04); g.fill(); g.fillStyle = '#2f2a26'; g.fillRect(lx - K * 0.12, ly - K * 0.02, K * 0.24, K * 0.05); g.fillRect(lx - K * 0.1, ly + K * 0.23, K * 0.2, K * 0.04);
    } else if (kind === 3) {   // 石雕排水口＋往下的水痕
      const px = x + K * 0.5, py = y + K * 0.22;
      g.fillStyle = 'rgba(70,90,80,0.18)'; g.fillRect(px - K * 0.06, py + K * 0.12, K * 0.12, K * 1.6);
      g.fillStyle = '#b8996e'; rr(g, px - K * 0.14, py - K * 0.06, K * 0.28, K * 0.16, K * 0.04); g.fill(); g.fillStyle = '#4a3a2c'; g.beginPath(); g.ellipse(px, py + K * 0.06, K * 0.06, K * 0.035, 0, 0, 7); g.fill();
    } else if (kind === 4) {   // 掛在牆上的長布旗（同心圓紋）
      const bx = x + K * 0.3, by = y + K * 0.02, bw = K * 0.4, bh = K * 1.3, col = ['#c0473a', '#3b7fa8', '#d69a2e'][(c + r) % 3];
      g.fillStyle = '#5a4030'; g.fillRect(bx - K * 0.06, by, bw + K * 0.12, K * 0.05);
      g.fillStyle = shade(col, 0.75); g.beginPath(); g.moveTo(bx + K * 0.03, by + K * 0.05); g.lineTo(bx + bw + K * 0.03, by + K * 0.05); g.lineTo(bx + bw + K * 0.03, by + bh + K * 0.02); g.lineTo(bx + bw / 2 + K * 0.03, by + bh - K * 0.14); g.lineTo(bx + K * 0.03, by + bh + K * 0.02); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(bx, by + K * 0.05); g.lineTo(bx + bw, by + K * 0.05); g.lineTo(bx + bw, by + bh); g.lineTo(bx + bw / 2, by + bh - K * 0.16); g.lineTo(bx, by + bh); g.fill();
      g.strokeStyle = '#f6e7c8'; g.lineWidth = Math.max(1, K * 0.03); for (const rr2 of [0.13, 0.07]) { g.beginPath(); g.arc(bx + bw / 2, by + bh * 0.4, K * rr2, 0, 7); g.stroke(); }
      g.fillStyle = '#f6e7c8'; g.fillRect(bx, by + K * 0.12, bw, K * 0.03);
    }
  };
  for (let r = 2; r < L.H - 1; r++) for (let c = 1; c < L.W - 1; c++) {
    if (!inner(c, r) || !free(c, r) || !free(c, r + 1)) continue; const d = depth(c, r); if (d < 1 || d > 6) continue;
    if ((c * 7 + r * 13) % 3 !== 0) continue; if (R2() < 0.3) continue;
    let near = false; for (let q = -2; q <= 2; q++) for (let w = -1; w <= 1; w++) if (used.has((c + q) + ',' + (r + w) + 'f')) near = true; if (near) continue;
    const kind = d === 1 ? [0, 2, 4, 1, 3][Math.floor(R2() * 5)] : d <= 3 ? [0, 1, 2, 3, 0][Math.floor(R2() * 5)] : [3, 1, 0][Math.floor(R2() * 3)];
    if (kind === 4 && !(at(c, r + 1) && at(c, r + 2))) continue;
    feat(c, r, kind); used.add(c + ',' + r + 'f'); mark(c, r); if (kind === 4) mark(c, r + 1);
  }
  // 大片牆頂垂下來的長藤
  for (let c = 1; c < L.W - 1; c++) for (let r = 2; r < L.H; r++) if (at(c, r) && !at(c, r - 1) && depth(c, r + 2) >= 2 && at(c, r + 2) && R2() < 0.16) {
    const vx = c * K + K * (0.2 + R2() * 0.6), n = 5 + Math.floor(R2() * 6); g.fillStyle = '#5f9a3e';
    for (let q = 0; q < n; q++) { g.beginPath(); g.arc(vx + Math.sin(q * 1.3) * K * 0.06, r * K + K * (0.2 + q * 0.14), K * (0.07 - q * 0.003), 0, 7); g.fill(); if (q % 2) { g.fillStyle = '#7fb24a'; g.beginPath(); g.arc(vx + Math.sin(q * 1.3) * K * 0.06 + K * 0.06, r * K + K * (0.22 + q * 0.14), K * 0.04, 0, 7); g.fill(); g.fillStyle = '#5f9a3e'; } }
  }
  // 越往下越暗（地面以下的石牆不搶眼），整體套上這個時段的光色
  const H = L.H * K, vg = g.createLinearGradient(0, K * 9, 0, H); vg.addColorStop(0, 'rgba(60,35,15,0)'); vg.addColorStop(1, 'rgba(60,35,15,0.28)');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = vg; g.fillRect(0, 0, L.W * K + K, H + K); g.fillStyle = m.light; g.fillRect(0, -K, L.W * K + K, H + 2 * K); g.restore();
}
