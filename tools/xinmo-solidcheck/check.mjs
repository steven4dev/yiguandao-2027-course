import fs from 'fs';
const html = fs.readFileSync(process.argv[2], 'utf8');
const a = html.indexOf('const hsh = '), b = html.indexOf('/* ═════════════ 八德');
let code = html.slice(a, b).replace(/function decor\(now\) \{[\s\S]*?\n\}\n/, '');
const P = { x: 0, y: 0, r: 14, mx: 0, my: 0 }; const S = { spd: 1.6 };
const mod = new Function('P', 'S', 'const RGB = () => [0,0,0];' + code + '; return { hsh, eachRock, hasLamp, solidsNear, pushOut, steerAround, moveP, inSolid, BODY_R };')(P, S);
const { solidsNear, pushOut, steerAround, moveP } = mod, R0 = mod.BODY_R;
console.log('玩家身體半徑', R0);
// 真形狀（不靠 pushOut 自己的公式）：岩石 = 模型寬度的橢圓，石燈 = 圓
function pen(x, y) { let worst = 0; solidsNear(x, y, R0, (cx, cy, ea, eb, an) => { const A = ea + R0, B = eb + R0, dx = x - cx, dy = y - cy, c = Math.cos(an), s = Math.sin(an), lx = c * dx - s * dy, ly = s * dx + c * dy, q = (lx / A) ** 2 + (ly / B) ** 2; if (q < 1) worst = Math.max(worst, (1 - Math.sqrt(q)) * Math.min(A, B)); }); return worst; }
let rng = 12345; const R = () => ((rng = (rng * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
// 1) 隨機走：前後對照
for (const fix of [false, true]) {
  let through = 0, maxPen = 0, steps = 0;
  for (let w = 0; w < 400; w++) {
    P.x = (R() - 0.5) * 20000; P.y = (R() - 0.5) * 20000; pushOut(P, R0);
    let a = R() * 6.283;
    for (let i = 0; i < 3000; i++) {
      if (R() < 0.01) a = R() * 6.283;
      const dt = R() < 0.1 ? 0.05 : 1 / 60, sp = 175 * 1.6 * dt; P.mx = Math.cos(a); P.my = Math.sin(a); const ox = P.x, oy = P.y; P.x += P.mx * sp; P.y += P.my * sp; if (fix) moveP(ox, oy);
      const p = pen(P.x, P.y); if (p > 0.5) through++; maxPen = Math.max(maxPen, p); steps++;
    }
  }
  console.log(fix ? '修正後' : '修正前', '步數', steps, '穿進擺設的步數', through, '最深', maxPen.toFixed(1));
}
// 2) 頂著擺設推：不能卡死（換方向就走得開）
{ let stuck = 0, n = 0;
  solidsNear(0, 0, 6000, (cx, cy, ea) => { n++; for (let t = 0; t < 8; t++) { const a = t * 0.785; P.x = cx - Math.cos(a) * (ea + 60); P.y = cy - Math.sin(a) * (ea + 60);
    for (let i = 0; i < 120; i++) { P.mx = Math.cos(a); P.my = Math.sin(a); const ox = P.x, oy = P.y; P.x += Math.cos(a) * 3; P.y += Math.sin(a) * 3; moveP(ox, oy); }
    const x0 = P.x, y0 = P.y; for (let i = 0; i < 60; i++) { P.x -= Math.cos(a) * 3; P.y -= Math.sin(a) * 3; pushOut(P, R0); } if (Math.hypot(P.x - x0, P.y - y0) < 100) stuck++; } });
  console.log('擺設數', n, '頂住後倒退走不開的次數', stuck); }
// 3) 死角：格點洪水填充，找出被擺設圍住、走不出去的小空地
{ const S = 6, L = 12000, N = Math.round(2 * L / S), free = new Uint8Array(N * N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -L + i * S, y = -L + j * S; let ok = 1; solidsNear(x, y, R0, (cx, cy, ea, eb, an) => { if (!ok) return; const A = ea + R0, B = eb + R0, dx = x - cx, dy = y - cy, c = Math.cos(an), s = Math.sin(an), lx = c * dx - s * dy, ly = s * dx + c * dy; if ((lx / A) ** 2 + (ly / B) ** 2 < 1) ok = 0; }); free[i * N + j] = ok; }
  const lab = new Int32Array(N * N), sizes = []; let id = 0;
  for (let k = 0; k < N * N; k++) if (free[k] && !lab[k]) { id++; let sz = 0; const st = [k]; lab[k] = id; while (st.length) { const c = st.pop(); sz++; const i = (c / N) | 0, j = c % N; for (const [di, dj] of [[1,0],[-1,0],[0,1],[0,-1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = a * N + b; if (free[q] && !lab[q]) { lab[q] = id; st.push(q); } } } sizes.push(sz); }
  sizes.sort((a, b) => b - a); console.log('可走區塊數', sizes.length, '最大', sizes[0], '其他（被圍住的空地）', sizes.slice(1, 6)); }
// 4) 出生點
for (const [x, y, n] of [[0, 0, '單機起點'], [-80, -40, '連線1'], [80, -40, '連線2'], [-80, 60, '連線3'], [80, 60, '連線4'], [0, 330, '標題畫面']]) console.log(n, '碰到擺設深度', pen(x, y).toFixed(1));
// 5) 自動打怪：朝遠方目標走，看會不會原地踏步
{ let stall = 0, runs = 0;
  for (let w = 0; w < 1000; w++) { runs++; P.esc = 0; P.stk = 0; P.x = (R() - 0.5) * 16000; P.y = (R() - 0.5) * 16000; pushOut(P, R0); const tx = P.x + (R() - 0.5) * 4000, ty = P.y + (R() - 0.5) * 4000; let still = 0, bad = false;
    for (let i = 0; i < 2400; i++) { const dx = tx - P.x, dy = ty - P.y, d = Math.hypot(dx, dy); if (d < 30) break; const dt = 1 / 60; let [mx, my] = steerAround(dx / d, dy / d);
      if (P.esc > 0) { P.esc -= dt; const c = Math.cos(P.escA), s = Math.sin(P.escA); [mx, my] = [mx * c - my * s, mx * s + my * c]; }   // 跟遊戲裡 update() 同一套脫困
      P.mx = mx; P.my = my; const x0 = P.x, y0 = P.y; P.x += mx * 175 * dt; P.y += my * 175 * dt; moveP(x0, y0);
      const mv = Math.hypot(P.x - x0, P.y - y0);
      if (mv < 175 * dt * 0.2) { P.stk = (P.stk || 0) + dt; if (P.stk > 0.3) { P.stk = 0; P.esc = 0.6; P.escA = (R() < 0.5 ? -1 : 1) * 1.9; } } else P.stk = 0;
      if (mv < 0.3) { if (++still > 60) bad = true; } else still = 0; }
    if (bad) stall++; }
  console.log('自動走路', runs, '次，原地踏步超過 1 秒', stall); }
// 6) 斜斜撞上去會沿邊滑過：每個擺設從 8 個方向、偏中心 0.4 倍半徑撞過去，看能不能通過
{ let pass = 0, n = 0;
  solidsNear(0, 0, 4000, (cx, cy, ea) => { for (let t = 0; t < 8; t++) { n++; const a = t * 0.785, ox = -Math.sin(a) * ea * 0.4, oy = Math.cos(a) * ea * 0.4;
    P.x = cx + ox - Math.cos(a) * (ea + 30); P.y = cy + oy - Math.sin(a) * (ea + 30);
    for (let i = 0; i < 60; i++) { P.mx = Math.cos(a); P.my = Math.sin(a); const x0 = P.x, y0 = P.y; P.x += P.mx * 2.9; P.y += P.my * 2.9; moveP(x0, y0); }
    if ((P.x - cx) * Math.cos(a) + (P.y - cy) * Math.sin(a) > 0) pass++; } });
  console.log('偏一點撞上去', n, '次，有滑過去', pass); }
