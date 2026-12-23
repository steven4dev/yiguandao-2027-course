/* 同心島・燈燈相傳｜畫面（主畫面用；也能在 Node 用 @napi-rs/canvas 算預覽圖）
   createRenderer(ctx, G, { nameOf, colorOf, isOff }) → { resize(W, H), draw(t) }
   v261224：配色照荒誕派對（亮天空、藍綠海、亮草綠、描邊），角色換成群島的豆子人偶（正面輪廓跟全真島學員同一條），
   鏡頭跟著大家拉近拉遠（只是畫面，碰撞和鏡頭邊界照 coop.js） */
export function createRenderer(cx, G, { nameOf = () => '', colorOf = () => null, isOff = () => false } = {}) {
let W = 0, H = 0, TS = 40, visW = 24, camT = 0, zoomW = 0;   // TS：一格幾像素；visW：畫面看得到幾格寬；camT：畫面最上面是第幾列

// 背景：宮崎駿風的暖色天空、遠山、雲
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 9 + Math.random() * 5, y: 1 + Math.random() * 3.5, s: 1 + Math.random() * 1.4 }));
function drawSky(camL, t) {
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#5fc6ee'); g.addColorStop(0.55, '#a9e4f7'); g.addColorStop(1, '#e4f8ff');
  cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (const c of clouds) { const x = ((c.x - camL * 0.15 + t * 0.08) % 70 + 70) % 70 - 5; cloud(x * TS, (c.y - camT * 0.5) * TS, c.s * TS); }
  // 遠方藍綠色的海＋小島（荒誕派對的海色）
  const seaY = (8.2 - camT * 0.85) * TS; cx.fillStyle = '#5eb1b1'; cx.fillRect(0, seaY, W, H - seaY);
  cx.fillStyle = '#7fcaca'; for (let x = ((-camL * 0.4 * TS) % (TS * 2) + TS * 2) % (TS * 2) - TS * 2; x < W; x += TS * 2) cx.fillRect(x, seaY + TS * 0.35, TS * 0.8, Math.max(2, TS * 0.05));
  hills(camL * 0.3, 8.4 - camT * 0.85, '#8fd06a', 1.6, 0.31, seaY + TS * 0.4); hills(camL * 0.5, 9.6 - camT * 0.85, '#76c04f', 1.4, 0.47, seaY + TS * 1.6);
}
function cloud(x, y, s) { cx.fillStyle = '#ffffff'; cx.beginPath(); cx.ellipse(x, y, s * 1.3, s * 0.45, 0, 0, 7); cx.ellipse(x - s * 0.7, y + s * 0.1, s * 0.7, s * 0.35, 0, 0, 7); cx.ellipse(x + s * 0.6, y - s * 0.15, s * 0.8, s * 0.45, 0, 0, 7); cx.fill(); }
function hills(off, base, col, amp, freq, foot) {   // 海上的小島：只畫隆起的地方
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(0, foot);
  for (let x = 0; x <= W + 10; x += 10) { const wx = x / TS + off, k = Math.sin(wx * freq) * Math.cos(wx * freq * 0.37); cx.lineTo(x, Math.min(foot, (base - amp * Math.max(0, k)) * TS)); }
  cx.lineTo(W, foot); cx.fill();
}
const solidAt = (L, c, r) => r >= 0 && r < L.H && c >= 0 && c < L.W && L.solid[r][c];
function drawTiles(L) {
  const c0 = Math.max(0, Math.floor(camL)), c1 = Math.min(L.W - 1, Math.ceil(camL + visW));
  for (let r = 1; r < L.H; r++) for (let c = c0; c <= c1; c++) {   // 最上面一排是看不見的天花板，不畫
    if (!L.solid[r][c]) continue;
    const x = sx(c), y = r * TS, top = !solidAt(L, c, r - 1);
    cx.fillStyle = top ? '#e8bd82' : ((c + r) % 2 ? '#dcae72' : '#e2b57a');
    cx.fillRect(x, y, TS + 1, TS + 1);
    if (top && r > 0) {   // 亮草皮＋深色描邊（荒誕派對的草色）
      cx.fillStyle = '#9fdc5c'; cx.fillRect(x, y, TS + 1, TS * 0.26);
      cx.fillStyle = '#5f9e2e'; cx.fillRect(x, y + TS * 0.26, TS + 1, Math.max(2, TS * 0.06)); cx.fillRect(x, y, TS + 1, Math.max(2, TS * 0.05));
      if ((c * 5 + r) % 3 === 0) { cx.fillStyle = '#c4f08a'; cx.fillRect(x + TS * 0.2, y + TS * 0.08, TS * 0.08, TS * 0.1); cx.fillRect(x + TS * 0.62, y + TS * 0.1, TS * 0.08, TS * 0.08); }
    }
    if (!solidAt(L, c - 1, r)) { cx.fillStyle = '#9a6a3c'; cx.fillRect(x, y, Math.max(2, TS * 0.05), TS + 1); }
    if (!solidAt(L, c + 1, r)) { cx.fillStyle = '#9a6a3c'; cx.fillRect(x + TS - Math.max(2, TS * 0.05), y, Math.max(2, TS * 0.05), TS + 1); }
    if (!top && (c * 7 + r * 3) % 5 === 0) { cx.fillStyle = '#c9955c'; cx.beginPath(); cx.ellipse(x + TS * 0.5, y + TS * 0.55, TS * 0.18, TS * 0.11, 0, 0, 7); cx.fill(); }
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
    if (G.ladderOn) { cx.fillStyle = '#a87445'; cx.fillRect(x, y, TS + 1, TS + 1); cx.fillStyle = '#c99358'; cx.fillRect(x, y, TS + 1, TS * 0.25); cx.strokeStyle = '#7a5230'; cx.lineWidth = 2; cx.strokeRect(x + 1, y + 1, TS - 2, TS - 2); }
    else { cx.strokeStyle = '#a8744588'; cx.setLineDash([5, 5]); cx.lineWidth = 2; cx.strokeRect(x + 3, y + 3, TS - 6, TS - 6); cx.setLineDash([]); }
  }
}
function drawGate(L, t) {
  if (!L.gate.length) return;
  const c = L.gate[0].c, x = sx(c);
  if (!G.gateOpen) { for (const g of L.gate) { const y = g.r * TS; cx.fillStyle = '#7fa65a'; cx.fillRect(x + TS * 0.2, y, TS * 0.6, TS + 1); cx.fillStyle = '#5d8a40'; cx.fillRect(x + TS * 0.2, y + TS * 0.45, TS * 0.6, 3); } }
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
    cx.fillStyle = '#8d8a83'; roundRect(x + 2, y + 2, w - 4, h - 2, TS * 0.6); cx.fill();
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
  cx.fillStyle = '#9a6a3c'; cx.beginPath(); cx.moveTo(x - TS * 0.2, y); cx.lineTo(x + w + TS * 0.2, y); cx.lineTo(x + w - TS * 0.4, y + TS * 0.7); cx.lineTo(x + TS * 0.4, y + TS * 0.7); cx.closePath(); cx.fill();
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
  drawWater(L, t); drawCheck(L); drawDoor(L, t); drawTiles(L); drawLadder(L); drawLever(L); drawGate(L, t); drawBoulders(L); drawBoat(L);
  labels.length = 0;
  for (const p of G.players) drawPlayer(p, t);
  drawLamp(t); drawLabels(); drawPointers(L, t);
  cx.restore();
  if (!G.players.length) { cx.fillStyle = '#3a2a1c'; cx.font = `700 ${TS * 0.6}px sans-serif`; cx.textAlign = 'center'; cx.fillText('還沒有人加入：手機掃大廳的 QR，或按鍵盤方向鍵', W / 2, H * 0.4); }
}
return { resize(w, h) { W = w; H = h; TS = H / 14; }, draw, get TS() { return TS; }, view: () => ({ w: visW, h: H / TS }), doll: 1.12, nameK: 0.3 };
}
