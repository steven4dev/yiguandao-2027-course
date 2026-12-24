/* 同心島・薪火相傳｜遊戲規則（主畫面跑；不碰畫面，Node 也能直接測）
   原創 2D 橫向合作過關：每支手機一隻小燈靈，大家一起把「心燈」送到門口，全員進門才算過關。
   座標以「格」為單位，y 往下為正。每關 14 格高。
   按鍵位元：1 左、2 右、4 跳、8 動作（拿燈、傳燈、放燈） */

export const VER = 'v261224.15';
export const MAXP = 6;
export const BTN = { L: 1, R: 2, J: 4, A: 8 };
export const PHYS = { g: 40, run: 6, jumpH: 2.5, lampJumpH: 1.3, maxFall: 22, pw: 0.8, ph: 0.8, reach: 3.2, pushSpeed: 2.2, boatSpeed: 2.6 };
export const COLORS = ['#ff8f6b', '#5fc7a3', '#ffc94d', '#8fa8ff', '#f27fb8', '#a6d65a'];
export const COLOR_NAMES = ['橘', '綠', '黃', '藍', '粉', '青'];

/* 地圖記號
   #  地面、牆           1  只有一個人玩時才出現的小台階
   S  出發點             K  心燈（鑰匙）
   D  門（整欄，拿心燈碰到就開）  E  終點區（全員站進來就過關）
   L  繩梯開關（踩到就放下 r 台階）  r  放下的台階
   B  大石頭（2×2，要好幾個人一起推；一個人玩時沒有石頭，改走 1 台階）
   P  天秤左盤  Q  天秤右盤  g  天秤門（兩邊人數一樣多、站 1.5 秒就打開）
   M  同心船起點（5 格寬）  m  同心船終點（船的左緣停在這一格）
   C  路燈（存檔點）  */
export const LEVELS = [
  {
    key: 'ladder', name: '第一關・搭人梯', word: '互助', tip: '牆太高了！一個人站到夥伴頭上，跳上去踩開關，放下繩梯讓大家上來。',
    map: [
      '########################################',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................DEEEEE#',
      '#................................DEEEEE#',
      '#........................L.......DEEEEE#',
      '#.....................##################',
      '#....................r##################',
      '#.S.......K.........rr##################',
      '########################################',
      '########################################',
    ],
  },
  {
    key: 'boulder', name: '第二關・合力推石', word: '同心', tip: '大石頭要好幾個人一起推才推得動。推到高台旁邊當墊腳石；拿著心燈跳不高，就把燈傳給上面的人。',
    map: [
      '########################################',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................DEEEEE#',
      '#................................DEEEEE#',
      '#......................#################',
      '#....................11#################',
      '#........BB.........111#################',
      '#.S..K...BB........1111#################',
      '########################################',
      '########################################',
    ],
  },
  {
    key: 'relay', name: '第三關・傳燈', word: '傳承', tip: '拿著心燈只能跳一格高。先上去的人伸手接，按「動作」把燈傳給他，一階一階往上送。',
    map: [
      '########################################',
      '#..............................D.......#',
      '#..............................DEEEEEEE#',
      '#..............................DEEEEEEE#',
      '#.........................##############',
      '#........................1##############',
      '#....................###################',
      '#...................1###################',
      '#...............########################',
      '#..............1########################',
      '#..........#############################',
      '#.S..K....1#############################',
      '########################################',
      '########################################',
    ],
  },
  {
    key: 'balance', name: '第四關・天秤橋', word: '中道', tip: '兩邊秤盤上的人一樣多，天秤平了，門才會打開。',
    map: [
      '########################################',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........D......#',
      '#...................g...........DEEEEEE#',
      '#.S.K.PPPP...QQQQ...g...........DEEEEEE#',
      '########################################',
      '########################################',
    ],
  },
  {
    key: 'boat', name: '第五關・一個都不能少', word: '同舟', tip: '同心船要大家都上船才會開。有人掉下水，大家會把他拉回船上，船停一下再走。',
    allRespawn: true,
    map: [
      '########################################',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................D.....#',
      '#................................DEEEEE#',
      '#.SC.K...M................m......DEEEEE#',
      '#########......................#########',
      '#########......................#########',
    ],
  },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EPS = 1e-6;   // 小數誤差：只差 0.000001 格的「重疊」不算，不然會卡在別人肩膀邊緣浮在半空中
const overlap = (a, b) => a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
const jumpV = (h) => Math.sqrt(2 * PHYS.g * h);
export const needToPush = (n) => (n <= 1 ? 1 : Math.max(2, Math.ceil(n / 2)));
export const BAL_HOLD = 1.0;   // 天秤要平穩幾秒門才開（12/24 改善會議：1.5 → 1.0，6 個人時才不會一晃就重來）
export const balanced = (l, r, n) => (n <= 1 ? l + r === 1 : l === r && l >= 1);

/* 把地圖字串讀成關卡資料（依人數決定「1」台階在不在） */
export function parseLevel(def, n) {
  const rows = def.map.map((r) => r.padEnd(40, '#').slice(0, 40));
  const H = rows.length, W = rows[0].length;
  const L = { def, W, H, solid: [], extra: [], spawn: { x: 2, y: 11 }, lampHome: null, doorX: -1, doorRows: [], end: [], lever: null, ladder: [], boulders: [], panL: [], panR: [], gate: [], boat: null };
  for (let r = 0; r < H; r++) {
    L.solid.push([]);
    for (let c = 0; c < W; c++) {
      const ch = rows[r][c];
      let s = ch === '#' || (ch === '1' && n <= 1);
      if (ch === 'S') L.spawn = { x: c, y: r };
      if (ch === 'C') L.check = { x: c, y: r };
      if (ch === 'K') L.lampHome = { x: c + 0.15, y: r + 0.3 };
      if (ch === 'D') { L.doorX = c; L.doorRows.push(r); }
      if (ch === 'E') L.end.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'L') L.lever = { x: c, y: r, w: 1, h: 1, on: false };
      if (ch === 'r') L.ladder.push({ c, r });
      if (ch === 'B' && n > 1 && rows[r][c - 1] !== 'B' && (r === 0 || rows[r - 1][c] !== 'B')) L.boulders.push({ x: c, y: r, x0: c, y0: r, w: 2, h: 2, vx: 0, vy: 0, need: needToPush(n), pushers: 0, push: 0 });
      if (ch === 'P') L.panL.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'Q') L.panR.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'g') L.gate.push({ c, r });
      if (ch === 'M') L.boat = { x: c, y: r + 1, w: 5, h: 0.45, x0: c, x1: c, dx: 0, moving: false };   // 船面和地面一樣高，走得上去
      if (ch === 'm' && L.boat) L.boat.x1 = c;
      L.solid[r].push(s);
    }
  }
  if (L.boat) { for (let r = 0; r < H; r++) { const c = rows[r].indexOf('m'); if (c >= 0) L.boat.x1 = c; } }
  if (L.boat && n >= 6) { L.boat.w = 6; L.boat.x1 -= 1; }   // 6 個人：船加長一格，大家都站得下（到岸時船頭還是貼著對岸）
  if (!L.check) L.check = { ...L.spawn };
  return L;
}

/* ───── 一場遊戲 ───── */
export function createGame(opt = {}) {
  const G = {
    level: 0, L: null, players: [], lamp: null, events: [], t: 0, phase: 'play', clearT: 0, doorOpen: false, gateOpen: false, balT: 0, deaths: 0, stats: {},
    viewW: opt.viewW || 24, camX: 0, n: 0, ladderOn: false, done: false,
  };
  const emit = (k, d = {}) => G.events.push({ k, ...d });

  function playerIds() { return G.players.map((p) => p.id); }
  function mkPlayer(id, color, name) { return { id, color, name: name || '', x: 0, y: 0, w: PHYS.pw, h: PHYS.ph, vx: 0, vy: 0, ground: null, dx: 0, face: 1, btn: 0, prev: 0, coyote: 0, buf: 0, lamp: false, pushDir: 0, idle: 0 }; }

  function placeAtCheck(p, i) {
    const c = G.L.check; p.x = c.x + 0.1 + (i % 5) * 0.9; p.y = c.y + 1 - p.h - (i >= 5 ? 1 : 0); p.vx = 0; p.vy = 0; p.ground = null;
  }
  function resetLamp() { G.lamp = { x: G.L.lampHome.x, y: G.L.lampHome.y, w: 0.7, h: 0.7, vy: 0, holder: null }; }

  G.startLevel = (i) => {
    G.level = clamp(i, 0, LEVELS.length - 1); G.n = Math.max(1, G.players.length);
    G.L = parseLevel(LEVELS[G.level], G.n);
    G.doorOpen = false; G.gateOpen = false; G.balT = 0; G.call = null; G.ladderOn = G.n <= 1 && G.L.ladder.length > 0;   // 一個人玩：繩梯一開始就放好
    G.clearT = 0; G.phase = 'play'; G.t = 0;   // 12/24：這一句原本接在上一行的註解後面被吃掉，過完第一關會每一格都再跳一關
    G.players.forEach((p, k) => { p.lamp = false; placeAtCheck(p, k); }); G.stats = {};
    resetLamp(); G.camX = G.players.length ? avgX() : G.L.spawn.x + 6; G.camX = clampCam(G.camX);
    emit('level', { i: G.level });
  };
  G.addPlayer = (id, color, name) => {
    if (G.players.some((p) => p.id === id) || G.players.length >= MAXP) return null;
    const p = mkPlayer(id, color, name); G.players.push(p);
    if (G.L) { const near = G.players.filter((q) => q !== p); if (near.length) { const q = near[0]; p.x = clamp(q.x, 1.1, G.L.W - 2); p.y = q.y - 1.2; } else placeAtCheck(p, 0); }
    return p;
  };
  G.removePlayer = (id) => {
    const i = G.players.findIndex((p) => p.id === id); if (i < 0) return;
    const p = G.players[i]; if (p.lamp) dropLamp(p);
    G.players.splice(i, 1); for (const q of G.players) if (q.ground === p) q.ground = null;
  };
  G.setInput = (id, bits) => { const p = G.players.find((q) => q.id === id); if (p) p.btn = bits & 15; };

  /* 碰撞：地圖格子＋動態物件 */
  function tileSolid(c, r) {
    const L = G.L; if (c < 0 || c >= L.W) return true; if (r < 0) return true; if (r >= L.H) return false;
    if (L.solid[r][c]) return true;
    if (c === L.doorX && !G.doorOpen && L.doorRows.includes(r)) return true;
    if (!G.gateOpen && L.gate.some((g) => g.c === c && g.r === r)) return true;
    if (G.ladderOn && L.ladder.some((g) => g.c === c && g.r === r)) return true;
    return false;
  }
  function solidsNear(a, self) {
    const out = [], L = G.L;
    const c0 = Math.floor(a.x) - 1, c1 = Math.floor(a.x + a.w) + 1, r0 = Math.floor(a.y) - 1, r1 = Math.floor(a.y + a.h) + 1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileSolid(c, r)) out.push({ x: c, y: r, w: 1, h: 1, kind: 'tile' });
    for (const b of L.boulders) if (b !== self) out.push({ x: b.x, y: b.y, w: b.w, h: b.h, kind: 'boulder', ref: b });
    if (L.boat && L.boat !== self) {
      const B = L.boat; out.push({ x: B.x, y: B.y, w: B.w, h: B.h, kind: 'boat', ref: B });
      // 船頭的桅杆：船到岸以前擋住，跑太快也不會衝下水；船開了船尾也升起欄杆
      if (B.x < B.x1) out.push({ x: B.x + B.w - 0.12, y: B.y - 6, w: 0.12, h: 6, kind: 'rail', ref: B });   // 欄杆只擋左右，頂上不能站（moveY、腳下判定都不算欄杆）
      if ((B.moving || B.pauseT > 0 || (B.x > B.x0 + 0.05 && !B.ashore)) && B.x < B.x1) out.push({ x: B.x, y: B.y - 6, w: 0.12, h: 6, kind: 'rail', ref: B });   // 船離岸後船尾欄杆一直在（12/24：新手在船尾退一步就掉水）；只有真的有人還站在岸上才放下來讓他跳上船
    }
    if (self && self.id !== undefined) for (const q of G.players) if (q !== self) out.push({ x: q.x, y: q.y, w: q.w, h: q.h, kind: 'player', ref: q });
    return out;
  }
  // 只擋「移動前沒重疊、移動後才撞上」的東西；本來就卡在一起的不硬推（不會被推到天上）
  // 12/24 建築與物理顧問：原本「這一步之前就已經重疊的牆就不擋」，被別人推進牆裡 0.001 格的人就能直接走進石牆。
  // 改成重疊不到 0.06 格的（擦到邊）照樣擋；真的整個卡在裡面才放他出來。
  const deep = (a, b) => Math.min(a.x + a.w - b.x, b.x + b.w - a.x, a.y + a.h - b.y, b.y + b.h - a.y) > 0.06;
  function moveX(a, dx) {
    if (!dx) return null; const before = { x: a.x, y: a.y, w: a.w, h: a.h }; a.x += dx; let hit = null;
    for (const s of solidsNear(a, a)) if (overlap(a, s) && !deep(before, s)) { if (dx > 0) { if (s.x - a.w < a.x) a.x = s.x - a.w; } else if (s.x + s.w > a.x) a.x = s.x + s.w; hit = s; }
    return hit;
  }
  function moveY(a, dy) {
    if (!dy) return null; const before = { x: a.x, y: a.y, w: a.w, h: a.h }; a.y += dy; let hit = null;
    for (const s of solidsNear(a, a)) if (s.kind !== 'rail' && overlap(a, s) && !deep(before, s)) { if (dy > 0) { if (s.y - a.h < a.y) a.y = s.y - a.h; } else if (s.y + s.h > a.y) a.y = s.y + s.h; hit = s; }
    return hit;
  }
  function groundUnder(a) {   // 腳下踩著什麼（離 0.02 格內）
    const probe = { x: a.x + 0.02, y: a.y + a.h, w: a.w - 0.04, h: 0.04 };
    let best = null;
    for (const s of solidsNear(a, a)) if (s.kind !== 'rail' && overlap(probe, s) && Math.abs(s.y - (a.y + a.h)) < 0.05) { if (!best || s.kind !== 'tile') best = s; }
    return best;
  }
  const avgX = () => G.players.reduce((s, p) => s + p.x + p.w / 2, 0) / Math.max(1, G.players.length);
  const clampCam = (x) => clamp(x, G.viewW / 2, Math.max(G.viewW / 2, G.L.W - G.viewW / 2));

  // 這一關每個人幫了多少忙（過關時頒小獎）：被踩幾秒、傳燈幾次、推石頭幾秒
  const st = (p) => (G.stats[p.id] || (G.stats[p.id] = { carry: 0, pass: 0, push: 0 }));
  function awards() {
    const best = (k, min) => { let id = null, v = min; for (const p of G.players) { const x = (G.stats[p.id] || {})[k] || 0; if (x > v) { v = x; id = p.id; } } return id; };
    const out = [], c = best('carry', 0.4), ps = best('pass', 0), pu = best('push', 1);
    if (c != null) out.push({ k: 'carry', id: c, title: '最佳墊腳石' });
    if (ps != null) out.push({ k: 'pass', id: ps, title: '傳燈王' });
    if (pu != null) out.push({ k: 'push', id: pu, title: '大力士' });
    return out;
  }
  function dropLamp(p) { p.lamp = false; G.lamp.holder = null; G.lamp.x = p.x + p.w / 2 - G.lamp.w / 2 + p.face * 0.6; G.lamp.y = p.y; G.lamp.vy = -3; emit('drop', { id: p.id }); }
  function doAction(p) {
    if (p.lamp) {
      // 傳燈：給 3 格內最近的夥伴（上面的人優先）；沒人就放下
      let best = null, bd = 1e9;
      for (const q of G.players) if (q !== p) {
        const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > PHYS.reach) continue;
        const score = d - (q.y < p.y - 0.3 ? 1.5 : 0); if (score < bd) { bd = score; best = q; }
      }
      if (best) { p.lamp = false; best.lamp = true; G.lamp.holder = best.id; st(p).pass++; G.call = null; emit('pass', { from: p.id, to: best.id }); }
      else {   // 附近沒有人可以接：燈留在手上（手滑不會把燈弄掉），改成「叫最近的夥伴回來接燈」
        let near = null, nd = 1e9; for (const q of G.players) if (q !== p) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < nd) { nd = d; near = q; } }
        G.call = near ? { from: p.id, to: near.id, t: G.t } : null;
        emit('nopass', { id: p.id, to: near ? near.id : null });
      }
      return;
    }
    const l = G.lamp;
    if (l && l.holder == null && !l.gone && Math.hypot(l.x + l.w / 2 - (p.x + p.w / 2), l.y + l.h / 2 - (p.y + p.h / 2)) < 1.3) { p.lamp = true; l.holder = p.id; emit('pick', { id: p.id }); }
  }

  // 動作鍵現在按下去會做什麼（給手機搖桿和觸控鍵換大圖示用）：pass 傳燈、call 叫人回來接、pick 拿燈、none 沒事
  G.actionOf = (p) => {
    if (!p) return 'none';
    if (p.lamp) return G.players.some((q) => q !== p && Math.hypot(q.x - p.x, q.y - p.y) <= PHYS.reach) ? 'pass' : 'call';
    const l = G.lamp;
    return l && l.holder == null && !l.gone && Math.hypot(l.x + l.w / 2 - (p.x + p.w / 2), l.y + l.h / 2 - (p.y + p.h / 2)) < 1.3 ? 'pick' : 'none';
  };
  function respawnAll() {
    G.deaths++; emit('fall', { all: true });
    if (G.lamp.holder != null) { const h = G.players.find((q) => q.id === G.lamp.holder); if (h) h.lamp = false; }
    resetLamp();
    if (G.L.boat) { G.L.boat.x = G.L.boat.x0; G.L.boat.moving = false; }
    G.players.forEach((p, k) => placeAtCheck(p, k));
    G.camX = clampCam(avgX());
  }
  // 同心船：掉下水的人被拉回船上（不再全隊重來；船停 1.2 秒等他站穩）
  function rescueToBoat(p) {
    const B = G.L.boat; G.deaths++; emit('fall', { id: p.id, rescue: true });
    const k = G.players.indexOf(p) % 4; p.x = B.x + 0.6 + k * 1.0; p.y = B.y - p.h - 1.4; p.vx = 0; p.vy = 0; p.ground = null;
    B.pauseT = 1.2;
  }
  function respawnOne(p) {
    G.deaths++; emit('fall', { id: p.id });
    if (p.lamp) { p.lamp = false; resetLamp(); }
    const others = G.players.filter((q) => q !== p && q.ground);
    placeAtCheck(p, 0);
    if (others.length) { const q = others[0]; p.x = q.x; p.y = q.y - 1.5; }
  }

  G.step = (dt) => {
    if (!G.L) return;
    dt = Math.min(dt, 1 / 30); G.t += dt;
    const L = G.L, n = G.players.length;
    if (G.phase === 'clear') { G.clearT += dt; if (G.clearT > 3.2) { if (G.level < LEVELS.length - 1) G.startLevel(G.level + 1); else if (!G.done) { G.done = true; G.phase = 'done'; emit('alldone'); } } return; }
    if (G.phase === 'done') return;

    // ── 大石頭：上一拍有足夠的人一起推才動 ──
    for (const b of L.boulders) {
      b.vx = b.pushers >= b.need ? b.push * PHYS.pushSpeed : 0;
      const before = b.x; moveX(b, b.vx * dt); b.dx = b.x - before;
      b.vy = Math.min(b.vy + PHYS.g * dt, PHYS.maxFall); const hy = moveY(b, b.vy * dt); if (hy) b.vy = 0;
      if (b.y > L.H + 4) { b.x = b.x0; b.y = b.y0; b.vy = 0; emit('boulderback'); }
    }
    // ── 同心船：全員都在船上（站在船上或疊在船上的人頭上）才開 ──
    if (L.boat) {
      const B = L.boat, overDeck = (p) => p.x + p.w / 2 > B.x && p.x + p.w / 2 < B.x + B.w && p.y + p.h <= B.y + 0.05 && p.y + p.h > B.y - 4, onBoat = (p, depth = 0) => { if (depth > 8) return false; if (!p.ground) return !!p.wasAboard && overDeck(p);   // 本來在船上、跳起來還在船的上方，也算在船上（船不會一跳就停）
         if (p.ground.kind === 'boat') return true; return p.ground.kind === 'player' && onBoat(p.ground.ref, depth + 1); };
      const flags = G.players.map((p) => onBoat(p)); G.players.forEach((p, i) => { p.wasAboard = flags[i]; }); const lp = G.lamp, lampOn = !lp || lp.gone || (lp.holder != null ? flags[G.players.findIndex((q) => q.id === lp.holder)] : lp.x + lp.w / 2 > B.x && lp.x + lp.w / 2 < B.x + B.w && Math.abs(lp.y + lp.h - B.y) < 0.6);
      B.ashore = G.players.some((p, i) => !flags[i] && p.ground && p.ground.kind === 'tile' && p.x + p.w <= B.x + 0.05);
      B.lampOn = !!lampOn;   // 12/24 改善會議：心燈也要上船，船才開（大家都上船卻把燈留在岸上，到對岸就開不了門）
      const all = n > 0 && flags.every(Boolean) && B.lampOn; B.all = all; B.aboard = flags.filter(Boolean).length;
      const before = B.x;
      if (B.pauseT > 0) B.pauseT -= dt;
      if (all && B.x < B.x1 && !(B.pauseT > 0)) { B.x = Math.min(B.x1, B.x + PHYS.boatSpeed * dt); if (!B.moving) emit('boat'); B.moving = true; } else B.moving = false;
      B.dx = B.x - before;
      // 船尾欄杆跟著船往前，會碰到站在船尾的人：把他往船裡推，不讓欄杆從人身上穿過去（人不會被留在水面上）
      if (B.dx > 0) for (const p of G.players) if (p.wasAboard && p.x < B.x + 0.12 && p.x + p.w > B.x - 0.6) p.x = B.x + 0.13;
    }

    // ── 小燈靈：從最底下的開始動（被踩的人先動，站在頭上的跟著被載走） ──
    const order = [...G.players].sort((a, b) => (b.y + b.h) - (a.y + a.h));
    for (const p of order) {
      const btn = p.btn, pressed = btn & ~p.prev; p.prev = btn;
      let dir = (btn & BTN.R ? 1 : 0) - (btn & BTN.L ? 1 : 0);
      if (dir) p.face = dir;
      p.idle = btn ? 0 : p.idle + dt;
      if (pressed & BTN.A) doAction(p);
      // 載著走：腳下那個東西這一拍動了多少
      let carry = 0;
      if (p.ground) { const g = p.ground.ref; if (g && typeof g.dx === 'number') carry = g.dx; }
      const before = p.x;
      p.vx = dir * PHYS.run;
      const hitX = moveX(p, p.vx * dt + carry);
      p.pushDir = 0; p.pushing = null;
      if (hitX && dir && p.ground) { p.pushDir = dir; p.pushing = hitX; }
      // 跳：落地前 0.08 秒內也能跳；提早 0.1 秒按也算
      if (pressed & BTN.J) p.buf = 0.1; else p.buf = Math.max(0, p.buf - dt);
      p.coyote = p.ground ? 0.08 : Math.max(0, p.coyote - dt);
      if (p.buf > 0 && p.coyote > 0) { p.vy = -jumpV(p.lamp ? PHYS.lampJumpH : PHYS.jumpH) - 0.4; p.buf = 0; p.coyote = 0; p.ground = null; emit('jump', { id: p.id }); }
      if (!(btn & BTN.J) && p.vy < -4) p.vy = -4;   // 早放開跳得低一點
      p.vy = Math.min(p.vy + PHYS.g * dt, PHYS.maxFall);
      let carryY = 0; if (p.ground && p.ground.ref && p.ground.kind === 'player') carryY = 0;
      const hitY = moveY(p, p.vy * dt + carryY);
      if (hitY) { if (p.vy > 0) { if (p.vy > 6 && hitY.kind === 'player') emit('stack', { id: p.id }); p.vy = 0; } else p.vy = 0; }
      p.ground = groundUnder(p);
      p.dx = p.x - before;
    }
    for (const p of G.players) { if (p.ground && p.ground.kind === 'player') st(p.ground.ref).carry += dt; if (p.pushing && p.pushing.kind === 'boulder') st(p).push += dt; }
    // 鏡頭：大家的中間；跑太遠的人被鏡頭邊緣擋住（大家要一起走）
    if (n) {
      G.camX += (clampCam(avgX()) - G.camX) * Math.min(1, dt * 4);
      const lo = G.camX - G.viewW / 2 + 0.15, hi = G.camX + G.viewW / 2 - 0.15;
      for (const p of G.players) { if (p.x < lo) p.x = lo; if (p.x + p.w > hi) p.x = hi - p.w; }
    }

    // ── 推石頭：從石頭的那一面往外數連在一起、同方向推的人 ──
    for (const b of L.boulders) {
      let best = 0, bdir = 0;
      for (const d of [1, -1]) {
        let face = d > 0 ? b.x : b.x + b.w, cnt = 0, frontier = [face];
        const used = new Set();
        for (let guard = 0; guard < 8 && frontier.length; guard++) {
          const next = [];
          for (const p of G.players) {
            if (used.has(p) || p.pushDir !== d || !p.ground) continue;
            if (p.y + p.h <= b.y + 0.05 || p.y >= b.y + b.h) continue;   // 要和石頭同一層
            const edge = d > 0 ? p.x + p.w : p.x;
            if (frontier.some((f) => Math.abs(edge - f) < 0.08)) { used.add(p); cnt++; next.push(d > 0 ? p.x : p.x + p.w); }
          }
          frontier = next;
        }
        if (cnt > best) { best = cnt; bdir = d; }
      }
      if (best !== b.pushers && best) emit('push', { cnt: best, need: b.need });
      b.pushers = best; b.push = bdir;
    }

    // ── 心燈 ──
    const l = G.lamp;
    if (l.holder != null) { const h = G.players.find((q) => q.id === l.holder); if (h) { l.x = h.x + h.w / 2 - l.w / 2; l.y = h.y - l.h - 0.05; } else l.holder = null; }
    else { l.vy = Math.min(l.vy + PHYS.g * dt, PHYS.maxFall); const hy = moveY(l, l.vy * dt); if (hy) l.vy = 0; if (l.y > L.H + 2) { resetLamp(); emit('lampback'); } }
    // 開門：拿著心燈碰到門
    if (!G.doorOpen && l.holder != null && L.doorX >= 0) {
      const h = G.players.find((q) => q.id === l.holder);
      const door = { x: L.doorX - 0.1, y: Math.min(...L.doorRows), w: 1.2, h: L.doorRows.length };
      if (h && overlap(h, door)) { G.doorOpen = true; h.lamp = false; l.holder = null; l.gone = true; l.x = -99; l.y = -99; l.vy = 0; emit('door'); }
    }
    if (l.gone) { l.x = -99; l.y = -99; l.vy = 0; }
    if (G.call && (G.t - G.call.t > 10 || l.holder !== G.call.from || !G.players.some((q) => q.id === G.call.to))) G.call = null;   // 叫人回來：10 秒、或燈傳出去了就結束
    // 繩梯開關
    if (L.lever && !L.lever.on && G.players.some((p) => overlap(p, L.lever))) {
      G.ladderOn = true; L.lever.on = true; emit('ladder');
      const steps = [...L.ladder].sort((a, b) => b.r - a.r);   // 由下往上抬，抬完再檢查上面那一階
      for (const p of G.players) for (let k = 0; k < 3; k++) for (const t of steps) { const box = { x: t.c, y: t.r, w: 1, h: 1 }; if (overlap(p, box)) { p.y = t.r - p.h; p.vy = 0; } }   // 站在台階位置的人被抬到台階上，不會卡進去
    }
    // 天秤
    if (L.panL.length && !G.gateOpen) {
      const on = (zone) => G.players.filter((p) => p.ground && zone.some((z) => p.x + p.w / 2 >= z.x && p.x + p.w / 2 <= z.x + 1 && Math.abs(p.y + p.h - (z.y + 1)) < 0.1)).length;
      G.balL = on(L.panL); G.balR = on(L.panR);
      if (balanced(G.balL, G.balR, n)) { G.balT += dt; if (G.balT >= BAL_HOLD) { G.gateOpen = true; emit('gate'); } } else G.balT = Math.max(0, G.balT - dt);   // 有人晃一下下不會整個歸零，慢慢退回去
    }
    // 掉下去
    const fallen = G.players.filter((p) => p.y > L.H + 1.5);
    if (fallen.length) { if (L.boat) fallen.forEach(rescueToBoat); else if (L.def.allRespawn) respawnAll(); else fallen.forEach(respawnOne); }
    // 路燈存檔點
    // 過關：門開了、全員都走進門裡
    if (G.doorOpen && n && G.players.every((p) => p.x >= L.doorX + 1)) { G.phase = 'clear'; G.clearT = 0; emit('clear', { i: G.level, awards: awards() }); }
  };

  G.snapshot = () => ({ level: G.level, phase: G.phase, players: G.players.map((p) => ({ id: p.id, x: p.x, y: p.y, lamp: p.lamp })), doorOpen: G.doorOpen, gateOpen: G.gateOpen, ladderOn: G.ladderOn });
  return G;
}
