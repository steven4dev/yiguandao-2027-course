/* 同心島・薪火相傳｜遊戲規則（主畫面跑；不碰畫面，Node 也能直接測）
   原創 2D 橫向合作過關：每支手機一隻小燈靈，大家一起把「心燈」送到門口，全員進門才算過關。
   座標以「格」為單位，y 往下為正。每關 14 格高。
   按鍵位元：1 左、2 右、4 跳、8 動作（拿燈、傳燈、放燈） */

export const VER = 'v261231.1';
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
   C  路燈（存檔點：拿著心燈經過就點亮，之後全隊重來從這裡開始）
   v  繩梯壓板（有人站著繩梯 r 才放下來，人一走就收起來）
   x y z w  壓板；X Y Z  壓板門（def.plates 說哪個門要哪些壓板同時有人站；def.gateHold 秒：放開後門還開多久）
   O  蓮花（藏起來的同心印，碰到就拿到）
   12/31 新關卡：W 木箱（1×1，一個人就推得動，上了秤盤算一份重量）  ~ 木板橋（心燈照得到才踩得上去）
   U 吊台（一整排是一座，平常貼著這一格地面，最高升到 def.liftTop）  F 火盆（碰到就點亮自己的燈，第十一關） */
export const LEVELS = [
  {
    key: 'ladder', name: '第一關・搭人梯', word: '互助', goal: '把心燈送到最上面的門口', par: 75, allRespawn: true, spots: 6,
    tip: '牆太高就踩夥伴的頭；拿燈跳不高就把燈傳上去；站在上面的人可以按「動作」拉下面的人一把。',
    hints: [
      [(G) => !G.lamp.taken, '按「動作」把心燈拿起來'],
      [(G) => G.maxX < 16, '拿著燈跳不過水溝就傳給對岸的人；牆太高就踩夥伴的頭'],
      [(G) => G.maxX < 26, '有人站在壓板上，繩梯才會放下來；最後一個人請上面的人按「動作」拉一把'],
      [(G) => true, '拿著心燈碰門，門就開了'],
    ],
    map: [
      '################################################',
      '#.........................................D....#',
      '#.........................................D....#',
      '#.........................................D....#',
      '#..................O......................DEEEE#',
      '#.........................................DEEEE#',
      '#..........................r####################',
      '#.........................rr####################',
      '#....................v...rrr####################',
      '#................###############################',
      '#...............1###############################',
      '#.S.........K..11###############################',
      '########.#######################################',
      '########.#######################################',
    ],
  },
  {
    key: 'boulder', name: '第二關・合力推石', word: '同心', goal: '把心燈送到高台上的門口', par: 90, allRespawn: true, gateHold: 5, plates: { X: 'x' },
    tip: '石頭要好幾個人一起推；一顆可以填水溝，一顆可以當墊腳石。',
    hints: [
      [(G) => !G.lamp.taken, '按「動作」把心燈拿起來'],
      [(G) => G.L.boulders[0] && G.L.boulders[0].y < 11, '大家一起把第一顆石頭推進水溝，變成橋'],
      [(G) => G.L.boulders[1] && G.L.boulders[1].x < 25, '踩一下壓板，門會開 5 秒：趕快一起把石頭推出去'],
      [(G) => G.maxX < 30, '把石頭推到高牆邊當墊腳石，拿燈的人跳不上去就把燈傳上去'],
      [(G) => true, '拿著心燈碰門，門就開了'],
    ],
    map: [
      '################################################',
      '#.......................................D......#',
      '#.......................................D......#',
      '#.......................................D......#',
      '#.......................................D......#',
      '#.......................................D......#',
      '#.......................................DEEEEEE#',
      '#..O....................................DEEEEEE#',
      '#.............................##################',
      '#............................1##################',
      '#.....BB.............BB.X...11##################',
      '#.S.K.BB.........Cx..BB.X..111##################',
      '############1111################################',
      '############1111################################',
    ],
  },
  {
    key: 'relay', name: '第三關・傳燈', word: '傳承', goal: '燈不能停在一個人手上，一路傳到門口', par: 90, allRespawn: true, lampHand: 20, lampGround: 6,
    tip: '心燈在同一個人手上最多 20 秒，放在地上 6 秒就熄。台階太高、水太寬，就邊跳邊傳。',
    hints: [
      [(G) => !G.lamp.taken, '按「動作」把心燈拿起來'],
      [(G) => G.maxX < 31, '拿燈只能跳一格高：先爬上去的人伸手接燈'],
      [(G) => true, '一人站一根石柱，把燈一根一根傳過去'],
    ],
    map: [
      '########################################################',
      '#.................................................D....#',
      '#.................................................D....#',
      '#.................................................D....#',
      '#....................####.............O...........D....#',
      '#...................1####.........................D....#',
      '#................##########.......................D....#',
      '#...............1##########.......................D....#',
      '#............################.....................D....#',
      '#...........1################..........#..........D....#',
      '#........######################.......1#..........DEEEE#',
      '#.S.K...1######################..C...###..........DEEEE#',
      '########################################..##############',
      '########################################..##############',
    ],
  },
  {
    key: 'plates', name: '第四關・壓板接力', word: '接力', goal: '三扇門，三種開法，一個都不能留下', par: 120, allRespawn: true,
    tip: '有人站在壓板上門才開，一離開就關。走在前面的人，要回頭幫後面的人開門。',
    plates: { X: 'x', Y: 'y', Z: (n) => (n >= 4 ? 'zw' : 'z') },
    hints: [
      [(G) => !G.lamp.taken, '按「動作」把心燈拿起來'],
      [(G) => G.maxX < 13, '一個人站壓板，其他人先過門；過去的人站門後的壓板，讓他也過來'],
      [(G) => G.maxX < 34, '這扇門的壓板在門後面：先疊人翻過去，再踩壓板'],
      [(G) => G.maxX < 47, (G) => (G.n >= 4 ? '人多的時候，兩塊壓板要同時有人站' : '一樣：站壓板、過門、回頭幫忙')],
      [(G) => true, '拿著心燈碰門，門就開了'],
    ],
    map: [
      '##########################################################',
      '#...........X.................................Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X....................O............Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X.................................Z......D...#',
      '#...........X....................Y............Z......D...#',
      '#...........X....................Y............Z......DEEE#',
      '#.S.K...x...X...x.C..............Y...y...z.w..Z..z.w.DEEE#',
      '####################..####################################',
      '####################..####################################',
    ],
  },
  {
    key: 'balance', name: '第五關・天秤橋', word: '中道', goal: '讓天秤平衡，打開大門', tip: '兩邊秤盤一樣重，天秤平了，門才會打開。人不夠重，就推木箱上去補。', par: 75,
    panNeed: (n) => (n <= 1 ? 1 : Math.min(3, Math.floor((n + 2) / 2))),   /* 12/31：每邊要多重（一人或一個木箱算 1）；人數不夠重就要推木箱上去補 */
    hints: [[(G) => !G.gateOpen, (G) => `兩邊秤盤都要有 ${G.panK} 份重量，木箱也算一份`], [(G) => true, '拿著心燈碰門，門就開了']],
    map: [
      '################################################',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g....O.......D......#',
      '#..........................g............D......#',
      '#..........................g............D......#',
      '#..........................g............DEEEEEE#',
      '#.S.K..W.W..PPPP...QQQQ#...g............DEEEEEE#',
      '################################################',
      '################################################',
    ],
  },
  {
    key: 'dark', name: '第六關・暗夜小巷', word: '照亮', goal: '天黑了，靠心燈照路走到門口', tip: '只有心燈周圍看得到路，木板橋也只有燈照到才走得上去。大家跟緊拿燈的人；台階太高就把燈傳上去。', par: 100, allRespawn: true,
    dark: 4.2,   /* 心燈照得到的距離（格）：木板橋 ~ 在這個距離內才踩得到 */
    hints: [[(G) => G.maxX < 18, '跟緊拿燈的人，燈照到的木板才走得上去'], [(G) => true, '台階太高、拿著燈跳不上去：先把燈交給夥伴，自己上去再接燈']],
    map: [
      '################################################################',
      '#.........................................................D....#',
      '#.........................................................D....#',
      '#.........................................................D....#',
      '#.........................................................D....#',
      '#.........................................................D....#',
      '#..........................................O..............D....#',
      '#.........................................................D....#',
      '#.........................................................DEEEE#',
      '#.....................................C...................DEEEE#',
      '#......................#######~~~~~~#####......#####~~~~########',
      '#.S.K..............C..1#######......#####.....1#####....########',
      '##########~~~~~~~#############......################....########',
      '##########.......#############......################....########',
    ],
  },
  {
    key: 'lift', name: '第七關・滑輪吊台', word: '同步', goal: '坐吊台上高台，把心燈送到門口', tip: '吊台上的人全部同時跳起來，吊台就往上升一段；有人沒跳，吊台就停住。一座站不下，就分兩座。', par: 90,
    liftTop: 5,   /* 吊台最高升到哪（地面高度）；沒人站的吊台 2.5 秒後慢慢降回地面 */
    hints: [[(G) => G.maxX < 16, '站上吊台，大家同時跳起來，吊台就往上升'], [(G) => true, '拿著心燈碰門，門就開了']],
    map: [
      '############################################',
      '#.................................D........#',
      '#........................O........D........#',
      '#.................................DEEEEEEEE#',
      '#.................................DEEEEEEEE#',
      '#...........#...############################',
      '#...............############################',
      '#...............############################',
      '#...............############################',
      '#...............############################',
      '#...............############################',
      '#.S.K...........############################',
      '#########UUU#uuu############################',
      '############################################',
    ],
  },
  {
    key: 'boat', name: '第八關・同心船', word: '同舟', goal: '大家一起坐船到對岸', tip: '大家都上船，船才會開。浮木撞上來的時候大家一起跳；經過低橋的時候大家都不要跳。有一個人掉下水，全船回到岸邊重來。', par: 90,
    allRespawn: true, boatReset: true,
    hazards: [{ k: 'log', x: 24 }, { k: 'bridge', x: 34 }, { k: 'log', x: 44 }],   /* 12/31：船頭碰到 x 的時候：浮木（站在船上的人被撞下水）、低橋（跳起來、疊高的人撞到橋） */
    hints: [[(G) => G.L.boat.x < G.L.boat.x0 + 0.5, '心燈和每個人都要上船，船才會開'], [(G) => G.L.boat.x < G.L.boat.x1, '浮木來了一起跳，低橋來了都別跳'], [(G) => true, '拿著心燈碰門，門就開了']],
    map: [
      '######################################################################',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#...................................O.........................D......#',
      '#.............................................................D......#',
      '#.............................................................D......#',
      '#.............................................................DEEEEEE#',
      '#.SC.K...M.........................................m..........DEEEEEE#',
      '#########...............................................##############',
      '#########...............................................##############',
    ],
  },
  {
    key: 'wind', name: '第九關・風口', word: '守護', goal: '頂著大風，把心燈送到門口', tip: '大風吹來的時候，拿燈的人前面要有人（或石頭）擋著，燈才不會被吹熄。風停了再一起往前走。', par: 100, allRespawn: true,
    wind: { x0: 9, x1: 57, period: 5, warn: 1.3, gust: 1.6, push: 4.5 },   /* 每 5 秒一陣風：先 1.3 秒預告，再吹 1.6 秒；沒被擋住的人往左推 */
    hints: [[(G) => true, '風要來了就停下來，拿燈的人躲在夥伴或石頭後面']],
    map: [
      '##################################################################',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#.........................................................D......#',
      '#....................................O....................D......#',
      '#.........................................................D......#',
      '#.........................................................DEEEEEE#',
      '#.S.K..........#.......#......C..#.......#.......#........DEEEEEE#',
      '###########################..###############..####################',
      '###########################..###############..####################',
    ],
  },
  {
    key: 'bell', name: '第十關・鐘樓', word: '有恆', goal: '一層一層往上爬，鐘響以前點亮每一層的路燈', tip: '鐘樓有四層：壓板門、吊台、傳燈的台階、天秤。每一層點亮路燈，鐘就重新計時；鐘響了，回到上一盞路燈。', par: 240, allRespawn: true,
    bell: 100, liftTop: 7, plates: { X: 'x' }, panNeed: (n) => (n <= 1 ? 1 : Math.min(3, Math.floor((n + 2) / 2))),   /* 12/31：每一層 100 秒；長關，路燈就是存檔點 */
    hints: [
      [(G) => G.maxX < 14, '一個人站壓板，其他人先過門；過去的人站門後的壓板'],
      [(G) => G.maxX < 28, '站上吊台，大家同時跳起來，吊台就往上升'],
      [(G) => G.maxX < 45, '台階太高、拿著燈跳不上去：先把燈交給夥伴，自己上去再接燈'],
      [(G) => !G.gateOpen, (G) => `兩邊秤盤都要有 ${G.panK} 份重量，木箱也算一份`],
      [(G) => true, '拿著心燈碰門，門就開了'],
    ],
    map: [
      '####################################################################################',
      '#...........X...................................................g.........D........#',
      '#...........X............................O......................g.........D........#',
      '#...........X...................................................g.........D........#',
      '#...........X........................C..........................g.........D........#',
      '#...........X......................##########...................g.........DEEEEEEEE#',
      '#...........X.................C...1##########..W.W.PPPP..QQQQ#..g.........DEEEEEEEE#',
      '#...........X...............########################################################',
      '#...........X...............########################################################',
      '#...........X...............########################################################',
      '#...........X...............########################################################',
      '#.S.K....x..X..x.C..........########################################################',
      '#####################UUUUUUU########################################################',
      '####################################################################################',
    ],
  },
  {
    key: 'fire', name: '第十一關・薪火相傳', word: '薪傳', goal: '每個人都點亮自己的燈，一起走進門', tip: '先碰火盆點亮自己的燈；點亮的人碰到沒點亮的人，就幫他點亮。風會吹熄沒被擋住的燈，熄了就回頭幫他再點一次。全員點亮，門才會開。', par: 150, allRespawn: true,
    ownLamps: true, dark: 3.6, wind: { x0: 22, x1: 60, period: 5.5, warn: 1.3, gust: 1.5, push: 4 },
    hints: [[(G) => G.players.some((p) => !p.lit), '還有人的燈沒點亮：點亮的人走過去碰他一下'], [(G) => true, '全員點亮了：一起走進門']],
    map: [
      '######################################################################################',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#............................................................................D.......#',
      '#...............................................O............................D.......#',
      '#............................................................................D.......#',
      '#............................................................................DEEEEEEE#',
      '#.S..F.............C........#.......#.......#.......#.................C......DEEEEEEE#',
      '##########~~~~~~~#######################..####################~~~~~~##################',
      '##########.......#######################..####################......##################',
    ],
  },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const EPS = 1e-6;   // 小數誤差：只差 0.000001 格的「重疊」不算，不然會卡在別人肩膀邊緣浮在半空中
const overlap = (a, b) => a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
const jumpV = (h) => Math.sqrt(2 * PHYS.g * h);
export const needToPush = (n) => (n <= 1 ? 1 : Math.max(2, Math.ceil(n / 2)));
export const HINT_AFTER = 40;   // 卡住幾秒才出提示（12/25 關卡檢討會）
export const BAL_HOLD = 1.0;   // 天秤要平穩幾秒門才開（12/24 改善會議：1.5 → 1.0，6 個人時才不會一晃就重來）
export const LIFT_UP = 6, LIFT_DOWN = 3;   // 12/31 吊台：大家一起跳起來時每秒升幾格；沒人時每秒降幾格
export const balanced = (l, r, n) => (n <= 1 ? l + r === 1 : l === r && l >= 1);

/* 把地圖字串讀成關卡資料（依人數決定「1」台階在不在） */
export function parseLevel(def, n) {
  const MW = Math.max(40, ...def.map.map((r) => r.length));   // 12/25 起關卡可以比 40 格寬
  const rows = def.map.map((r) => r.padEnd(MW, '#').slice(0, MW));
  const H = rows.length, W = rows[0].length;
  const L = { def, W, H, solid: [], extra: [], spawn: { x: 2, y: 11 }, lampHome: null, doorX: -1, doorRows: [], end: [], lever: null, ladder: [], boulders: [], panL: [], panR: [], gate: [], boat: null, plates: [], pgates: [], checks: [], lotus: null, ladderPlate: [], planks: [], plankSet: new Set(), plankOn: new Set(), lifts: [], fires: [], hazards: (def.hazards || []).map((h) => ({ ...h, done: false, t: -1 })) };
  for (let r = 0; r < H; r++) {
    L.solid.push([]);
    for (let c = 0; c < W; c++) {
      const ch = rows[r][c];
      let s = ch === '#' || (ch === '1' && n <= 1) || ch === 'U' || ch === 'u';   // 12/31 吊台底下是地面（吊台升上去以後地上不會留一個洞）
      if (ch === 'S') L.spawn = { x: c, y: r };
      if (ch === 'C') L.checks.push({ x: c, y: r, lit: false });
      if (ch === 'K') L.lampHome = { x: c + 0.15, y: r + 0.3 };
      if (ch === 'D') { L.doorX = c; L.doorRows.push(r); }
      if (ch === 'E') L.end.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'L') L.lever = { x: c, y: r, w: 1, h: 1, on: false };
      if (ch === 'r') L.ladder.push({ c, r });
      if (ch === 'B' && n > 1 && rows[r][c - 1] !== 'B' && (r === 0 || rows[r - 1][c] !== 'B')) L.boulders.push({ x: c, y: r, x0: c, y0: r, w: 2, h: 2, vx: 0, vy: 0, need: needToPush(n), pushers: 0, push: 0 });
      if (ch === 'W') L.boulders.push({ x: c, y: r, x0: c, y0: r, w: 1, h: 1, vx: 0, vy: 0, need: 1, pushers: 0, push: 0, box: true });   // 12/31 木箱：一個人推得動
      if (ch === '~') { L.planks.push({ c, r }); L.plankSet.add(c * 1000 + r); }
      if (ch === 'F') L.fires.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'P') L.panL.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'Q') L.panR.push({ x: c, y: r, w: 1, h: 1 });
      if (ch === 'g') L.gate.push({ c, r });
      if (ch === 'v') L.ladderPlate.push({ x: c, y: r, w: 1, h: 1 });
      if ('xyzw'.includes(ch) && ch !== '.') L.plates.push({ x: c, y: r, w: 1, h: 1, k: ch, on: false });
      if ('XYZ'.includes(ch) && ch !== '.') L.pgates.push({ c, r, k: ch });
      if (ch === 'O') L.lotus = { x: c, y: r, w: 1, h: 1, got: false };
      if (ch === 'M') L.boat = { x: c, y: r + 1, w: 5, h: 0.45, x0: c, x1: c, dx: 0, moving: false };   // 船面和地面一樣高，走得上去
      if (ch === 'm' && L.boat) L.boat.x1 = c;
      L.solid[r].push(s);
    }
  }
  if (L.boat) { for (let r = 0; r < H; r++) { const c = rows[r].indexOf('m'); if (c >= 0) L.boat.x1 = c; } }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if ('Uu'.includes(rows[r][c]) && rows[r][c - 1] !== rows[r][c]) {   // 吊台：一整排 U（或 u，兩座並排時）是一座；頂面跟這一列的地面一樣高
    let w = 0; while (rows[r][c + w] === rows[r][c]) w++;
    L.lifts.push({ x: c, w, y: r, h: 0.4, y0: r, y1: def.liftTop != null ? def.liftTop : r - 4, dx: 0, dy: 0, idleT: 0, riders: 0, grounded: 0 });
  }
  if (L.boat && n >= 6) { L.boat.w = 6; L.boat.x1 -= 1; }   // 6 個人：船加長一格，大家都站得下（到岸時船頭還是貼著對岸）
  L.checks.sort((a, b) => a.x - b.x);
  // 只有一個人玩、又沒有電腦夥伴：壓板門、繩梯都一直開著（不然一個人過不去）
  L.solo = n <= 1;
  L.check = { ...L.spawn, lamp: L.lampHome ? { ...L.lampHome } : null };
  if (L.boat && L.checks.length) { L.check = { ...L.checks[0], lamp: L.lampHome ? { ...L.lampHome } : null }; L.checks[0].lit = true; }   // 第六關：路燈就在出發點旁邊
  // 每扇壓板門要哪幾種壓板（同時有人站）
  L.gateNeed = {}; for (const [k, v] of Object.entries(L.def.plates || {})) L.gateNeed[k] = typeof v === 'function' ? v(n) : v;
  return L;
}

/* ───── 一場遊戲 ───── */
export function createGame(opt = {}) {
  const G = {
    level: 0, L: null, players: [], lamp: null, events: [], t: 0, phase: 'play', clearT: 0, doorOpen: false, gateOpen: false, balT: 0, deaths: 0, stats: {},
    viewW: opt.viewW || 24, camX: 0, n: 0, ladderOn: false, done: false,
    hintsOn: true, hint: null, progT: 0, hintT: 0, maxX: 0, lampOuts: 0, seals: [],
  };
  // 有進展的事件：卡在同一處超過 HINT_AFTER 秒才出提示（12/25 關卡檢討會：開頭只說目標，不說解法）
  const PROG = new Set(['pick', 'pass', 'ladder', 'gate', 'pgate', 'door', 'pull', 'lit', 'lotus', 'boulderin', 'plate']);
  const emit = (k, d = {}) => { G.events.push({ k, ...d }); if (PROG.has(k)) { G.progT = G.t; if (G.hint) G.hint = null; } };

  function playerIds() { return G.players.map((p) => p.id); }
  function mkPlayer(id, color, name) { return { id, color, name: name || '', x: 0, y: 0, w: PHYS.pw, h: PHYS.ph, vx: 0, vy: 0, ground: null, dx: 0, face: 1, btn: 0, prev: 0, coyote: 0, buf: 0, lamp: false, pushDir: 0, idle: 0, pull: null }; }

  const spawnOrder = () => [...G.players].sort((a, b) => (b.bot ? 1 : 0) - (a.bot ? 1 : 0));   // 電腦夥伴排在左邊（後面），真人在前面，才不會一開始就擋路
  function placeAtCheck(p, i) {   // 12/25：路燈在水邊時，大家排在路燈左右有地的地方（不會一出生就在水上）
    const c = G.L.check, spots = [];
    for (let k = 0, mx = G.L.def.spots || 5; spots.length < mx && k < 11; k++) {   // 12/25：第一關最多排 6 個位置（6 個人回起點不會疊在頭上）
      const off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2), x = c.x + 0.1 + off * 0.9;
      const col = Math.floor(x + 0.4), r = c.y + 1;
      const c0 = Math.floor(x), c1 = Math.floor(x + PHYS.pw - 0.01);   // 12/31：人偶左右兩邊都不能在牆裡（風口的擋風石頭旁邊）
      if (col >= 1 && col < G.L.W - 1 && G.L.solid[r] && G.L.solid[r][col] && !G.L.solid[c.y][col] && !G.L.solid[c.y][c0] && !G.L.solid[c.y][c1]) spots.push(x);
    }
    if (!spots.length) spots.push(c.x + 0.1);
    spots.sort((a, b) => a - b);
    p.x = spots[i % spots.length]; p.y = c.y + 1 - p.h - Math.floor(i / spots.length) * 1; p.vx = 0; p.vy = 0; p.ground = null;
  }
  function resetLamp() { const h = (G.L.check && G.L.check.lamp) || G.L.lampHome || { x: -99, y: -99 }; G.lamp = { x: h.x, y: h.y, w: 0.7, h: 0.7, vy: 0, holder: null, taken: false, groundT: 0, handT: 0, gone: !!G.L.def.ownLamps }; }

  G.startLevel = (i) => {
    G.level = clamp(i, 0, LEVELS.length - 1); G.n = Math.max(1, G.players.length);
    G.L = parseLevel(LEVELS[G.level], G.n);
    G.doorOpen = false; G.gateOpen = false; G.balT = 0; G.call = null; G.ladderOn = G.n <= 1 && G.L.ladder.length > 0;   // 一個人玩：繩梯一開始就放好
    G.pg = {}; G.pgT = {}; G.hint = null; G.progT = 0; G.hintT = 0; G.maxX = 0; G.deaths = 0; G.lampOuts = 0; G.seals = [];
    G.clearT = 0; G.phase = 'play'; G.t = 0; G.windT = -3; G.gust = null; G.boatCue = null; G.flameT = 0; G.bellT = LEVELS[G.level].bell || 0; G.bells = 0;
    for (const p of G.players) { p.lit = false; p.knock = null; p.flameT = 0; p.exposed = false; }   // 12/24：這一句原本接在上一行的註解後面被吃掉，過完第一關會每一格都再跳一關
    spawnOrder().forEach((p, k) => { p.lamp = false; placeAtCheck(p, k); }); G.stats = {};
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
  G.solidAt = (c, r) => tileSolid(c, r);   // 給電腦燈靈、測試看地形
  G.pullTargetOf = (p) => pullTarget(p);
  G.setInput = (id, bits) => { const p = G.players.find((q) => q.id === id); if (p) p.btn = bits & 15; };

  /* 碰撞：地圖格子＋動態物件 */
  function tileSolid(c, r) {
    const L = G.L; if (c < 0 || c >= L.W) return true; if (r < 0) return true; if (r >= L.H) return false;
    if (L.solid[r][c]) return true;
    if (L.planks.length && L.plankOn.has(c * 1000 + r)) return true;   // 木板橋：被燈照到（或有人正站在上面）才踩得上去
    if (c === L.doorX && !G.doorOpen && L.doorRows.includes(r)) return true;
    if (!G.gateOpen && L.gate.some((g) => g.c === c && g.r === r)) return true;
    if (G.ladderOn && L.ladder.some((g) => g.c === c && g.r === r)) return true;
    if (L.pgates.length && L.pgates.some((g) => g.c === c && g.r === r && !G.pg[g.k])) return true;
    return false;
  }
  function solidsNear(a, self) {
    const out = [], L = G.L;
    const c0 = Math.floor(a.x) - 1, c1 = Math.floor(a.x + a.w) + 1, r0 = Math.floor(a.y) - 1, r1 = Math.floor(a.y + a.h) + 1;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileSolid(c, r)) out.push({ x: c, y: r, w: 1, h: 1, kind: 'tile' });
    for (const b of L.boulders) if (b !== self) out.push({ x: b.x, y: b.y, w: b.w, h: b.h, kind: 'boulder', ref: b });
    for (const f of L.lifts) if (f !== self) out.push({ x: f.x, y: f.y, w: f.w, h: f.h, kind: 'lift', ref: f });
    if (L.boat && L.boat !== self) {
      const B = L.boat; out.push({ x: B.x, y: B.y, w: B.w, h: B.h, kind: 'boat', ref: B });
      // 船頭的桅杆：船到岸以前擋住，跑太快也不會衝下水；船開了船尾也升起欄杆
      if (B.x < B.x1) out.push({ x: B.x + B.w - 0.12, y: B.y - 6, w: 0.12, h: 6, kind: 'rail', ref: B });   // 欄杆只擋左右，頂上不能站（moveY、腳下判定都不算欄杆）
      if ((B.moving || B.pauseT > 0 || (B.x > B.x0 + 0.05 && !B.ashore)) && B.x < B.x1) out.push({ x: B.x, y: B.y - 6, w: 0.12, h: 6, kind: 'rail', ref: B });   // 船離岸後船尾欄杆一直在（12/24：新手在船尾退一步就掉水）；只有真的有人還站在岸上才放下來讓他跳上船
    }
    if (self && self.id !== undefined) for (const q of G.players) if (q !== self) out.push({ x: q.x, y: q.y, w: q.w, h: q.h, kind: 'player', ref: q });
    else if (self && self.need !== undefined) for (const q of G.players) if (!q.pull) out.push({ x: q.x, y: q.y, w: q.w, h: q.h, kind: 'player', ref: q });   // 12/25：石頭被人擋住，不會從人身上推過去
    return out;
  }
  // 只擋「移動前沒重疊、移動後才撞上」的東西；本來就卡在一起的不硬推（不會被推到天上）
  // 12/24 建築與物理顧問：原本「這一步之前就已經重疊的牆就不擋」，被別人推進牆裡 0.001 格的人就能直接走進石牆。
  // 改成重疊不到 0.06 格的（擦到邊）照樣擋；真的整個卡在裡面才放他出來。
  const deep = (a, b) => Math.min(a.x + a.w - b.x, b.x + b.w - a.x, a.y + a.h - b.y, b.y + b.h - a.y) > 0.06;
  function moveX(a, dx) {
    if (!dx) return null; const before = { x: a.x, y: a.y, w: a.w, h: a.h }; a.x += dx; let hit = null;
    for (const s of solidsNear(a, a)) if (overlap(a, s) && !deep(before, s) && (dx > 0 ? s.x >= before.x + before.w - 0.1 : s.x + s.w <= before.x + 0.1)) { if (dx > 0) { if (s.x - a.w < a.x) a.x = Math.max(before.x, s.x - a.w); } else if (s.x + s.w > a.x) a.x = Math.min(before.x, s.x + s.w); hit = s; }   /* 12/25：只擋在走的那一邊的東西，而且最多停在原地（擋你的東西不會把你往後推進牆裡） */
    return hit;
  }
  function moveY(a, dy) {
    if (!dy) return null; const before = { x: a.x, y: a.y, w: a.w, h: a.h }; a.y += dy; let hit = null;
    for (const s of solidsNear(a, a)) if (s.kind !== 'rail' && overlap(a, s) && !deep(before, s) && (dy > 0 ? s.y >= before.y + before.h - 0.1 : s.y + s.h <= before.y + 0.1) && (s.kind === 'tile' || Math.min(a.x + a.w - s.x, s.x + s.w - a.x) > 0.12)) { /* 12/25：只擋在走的那一邊的東西；只是側邊擦到石頭、別人的，不算上下碰撞（不會被壓到地底下） */ if (dy > 0) { if (s.y - a.h < a.y) a.y = Math.max(before.y, s.y - a.h); } else if (s.y + s.h > a.y) a.y = Math.min(before.y, s.y + s.h); hit = s; }
    return hit;
  }
  function groundUnder(a) {   // 腳下踩著什麼（離 0.02 格內）
    const probe = { x: a.x + 0.004, y: a.y + a.h, w: a.w - 0.008, h: 0.04 };   // 12/27：只有一點點腳尖踩在牆邊也算站著（原本內縮 0.02，踩邊邊 0.02 格內會卡在半空、不能跳）
    let best = null;
    for (const s of solidsNear(a, a)) if (s.kind !== 'rail' && overlap(probe, s) && Math.abs(s.y - (a.y + a.h)) < 0.05) { if (!best || s.kind !== 'tile') best = s; }
    return best;
  }
  /* 12/31 新機關的小工具 */
  function lightSources() {   // 照得到木板橋的光：心燈（拿著或放在地上）；第十一關是每個點亮的人
    if (G.L.def.ownLamps) return G.players.filter((q) => q.lit).map((q) => ({ x: q.x + q.w / 2, y: q.y + 0.2 }));
    const l = G.lamp; return l && !l.gone ? [{ x: l.x + l.w / 2, y: l.y + l.h / 2 }] : [];
  }
  const inWind = (a) => { const Wd = G.L.def.wind, c = a.x + a.w / 2; return !!Wd && c >= Wd.x0 && c <= Wd.x1; };
  function sheltered(a) {   // 風從右邊吹來：右手邊一格內有牆（擋得住身體）或有人擋著
    const r0 = Math.floor(a.y + 0.2), r1 = Math.floor(a.y + a.h - 0.2), c0 = Math.floor(a.x + a.w + 0.02), c1 = Math.floor(a.x + a.w + 0.95);
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) if (tileSolid(c, r)) return true;
    return G.players.some((q) => q !== a && q.x >= a.x + a.w - 0.2 && q.x <= a.x + a.w + 0.95 && q.y < a.y + a.h - 0.3 && q.y + q.h > a.y + 0.3);
  }
  function knock(p, why) { p.knock = { vx: -2.6, why }; p.vy = -6; p.ground = null; if (p.lamp) { p.lamp = false; G.lamp.holder = null; G.lamp.x = p.x; G.lamp.y = p.y; G.lamp.vy = -4; } emit('knock', { id: p.id, why }); }
  function panWeight(zone) {   // 秤盤上有多重：站在上面的人（疊在別人頭上、站在木箱上的也算）＋木箱
    const inZ = (x, yb) => zone.some((z) => x >= z.x && x <= z.x + 1 && Math.abs(yb - (z.y + 1)) < 0.12);
    const boxOn = (b) => b.box && inZ(b.x + b.w / 2, b.y + b.h);
    const sup = (q, d = 0) => { if (d > 8 || !q.ground || q.pull) return false; const g = q.ground; if (g.kind === 'tile') return inZ(q.x + q.w / 2, q.y + q.h); if (g.kind === 'boulder') return boxOn(g.ref); if (g.kind === 'player') return sup(g.ref, d + 1); return false; };
    return G.L.boulders.filter(boxOn).length + G.players.filter((q) => sup(q)).length;
  }
  G.panWeight = (side) => panWeight(side === 'L' ? G.L.panL : G.L.panR);
  G.isSheltered = (p) => sheltered(p);
  const avgX = () => G.players.reduce((s, p) => s + p.x + p.w / 2, 0) / Math.max(1, G.players.length);
  const clampCam = (x) => clamp(x, G.viewW / 2, Math.max(G.viewW / 2, G.L.W - G.viewW / 2));

  // 這一關每個人幫了多少忙（過關時頒小獎）：被踩幾秒、傳燈幾次、推石頭幾秒
  const st = (p) => (G.stats[p.id] || (G.stats[p.id] = { carry: 0, pass: 0, push: 0, pull: 0 }));
  function awards() {
    const best = (k, min) => { let id = null, v = min; for (const p of G.players) { const x = (G.stats[p.id] || {})[k] || 0; if (x > v) { v = x; id = p.id; } } return id; };
    const out = [], c = best('carry', 0.4), ps = best('pass', 0), pu = best('push', 1), pl = best('pull', 0);
    if (c != null) out.push({ k: 'carry', id: c, title: '最佳墊腳石' });
    if (pl != null) out.push({ k: 'pull', id: pl, title: '最佳拉手' });
    if (ps != null) out.push({ k: 'pass', id: ps, title: '傳燈王' });
    if (pu != null) out.push({ k: 'push', id: pu, title: '大力士' });
    return out;
  }
  function dropLamp(p) { p.lamp = false; G.lamp.holder = null; G.lamp.x = p.x + p.w / 2 - G.lamp.w / 2 + p.face * 0.6; G.lamp.y = p.y; G.lamp.vy = -3; emit('drop', { id: p.id }); }
  /* 拉一把（12/25）：站在高處的人，對下面 3.4 格內、左右 1.9 格內的夥伴按「動作」，把他拉到自己旁邊 */
  const PULL_UP = 3.4, PULL_SIDE = 1.9;
  function pullTarget(p) {
    if (!p.ground || p.pull) return null;
    const feet = p.y + p.h; let best = null, bd = 1e9;
    for (const q of G.players) {
      if (q === p || q.pull) continue;
      const dy = q.y + q.h - feet, dx = Math.abs(q.x + q.w / 2 - (p.x + p.w / 2));
      if (dy < 0.6 || dy > PULL_UP || dx > PULL_SIDE) continue;
      if (q.ground && q.ground.kind === 'player' && q.ground.ref === p) continue;
      if (dx + dy * 0.3 < bd) { bd = dx + dy * 0.3; best = q; }
    }
    if (!best) return null;
    const spot = pullSpot(p, best); if (!spot || !pullPathFree(best, spot)) return null;
    return { q: best, spot };
  }
  function pullPathFree(q, spot) {   // 拉上來的路線（先往上、再往旁邊）不能穿過牆
    const up = spot.y - 0.25, hitT = (box) => solidsNear(box, q).some((s) => s.kind === 'tile' && overlap(box, s));
    for (let k = 0; k <= 8; k++) { const y = q.y + (up - q.y) * k / 8; if (hitT({ x: q.x + 0.03, y, w: q.w - 0.06, h: q.h })) return false; }
    for (let k = 0; k <= 8; k++) { const x = q.x + (spot.x - q.x) * k / 8; if (hitT({ x: x + 0.03, y: up, w: q.w - 0.06, h: q.h })) return false; }
    return true;
  }
  function pullSpot(p, q) {   // 拉上來要放在哪：拉的人旁邊、腳下有東西踩、不跟別人疊在一起的位置，越靠近被拉的人越好
    const side = q.x + q.w / 2 < p.x + p.w / 2 ? -1 : 1, cands = [];
    for (let k = 0; k <= 12; k++) for (const sgn of [side, -side]) cands.push(p.x + sgn * (0.82 + k * 0.08));
    for (const x of cands) {
      const box = { x, y: p.y, w: q.w, h: q.h };
      if (x < 0.02 || x + q.w > G.L.W - 0.02) continue;
      if (solidsNear(box, q).some((s) => s.kind !== 'rail' && overlap(box, s))) continue;
      if (groundUnder({ x: x + q.w * 0.25, y: p.y, w: q.w * 0.5, h: q.h })) return { x, y: p.y };   // 腳下一半以上要有地（不會被放在邊緣懸空）
    }
    return null;
  }
  function doAction(p) {
    if (p.lamp) {
      // 傳燈：給 3 格內最近的夥伴（上面的人優先）；沒人就放下
      let best = null, bd = 1e9;
      const pref = p.passPref != null && G.players.find((q) => q.id === p.passPref && q !== p && !q.pull && Math.hypot(q.x - p.x, q.y - p.y) <= PHYS.reach);
      if (pref) { p.lamp = false; pref.lamp = true; G.lamp.holder = pref.id; G.lamp.handT = 0; st(p).pass++; G.call = null; emit('pass', { from: p.id, to: pref.id }); return; }   // 電腦夥伴：指定傳給誰
      for (const q of G.players) if (q !== p && !q.pull) {
        const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > PHYS.reach) continue;
        const score = d - (q.y < p.y - 0.3 ? 1.5 : 0); if (score < bd) { bd = score; best = q; }
      }
      // 12/25：附近沒有更高的人、又有人可以拉：先拉他上來（不會把燈往下傳）；12/27：旁邊同一層的人也一樣，你按動作是要拉人，燈不會被旁邊的人拿走
      if (!best || best.y > p.y - 0.3) { const pt = pullTarget(p); if (pt) { const q = pt.q; q.pull = { fx: q.x, fy: q.y, tx: pt.spot.x, ty: pt.spot.y, t: 0, by: p.id }; q.vx = 0; q.vy = 0; q.ground = null; st(p).pull++; emit('pull', { from: p.id, to: q.id }); return; } }
      if (best) { p.lamp = false; best.lamp = true; G.lamp.holder = best.id; G.lamp.handT = 0; st(p).pass++; G.call = null; emit('pass', { from: p.id, to: best.id }); }
      else {   // 附近沒有人可以接：燈留在手上（手滑不會把燈弄掉），改成「叫最近的夥伴回來接燈」
        let near = null, nd = 1e9; for (const q of G.players) if (q !== p) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < nd) { nd = d; near = q; } }
        G.call = near ? { from: p.id, to: near.id, t: G.t } : null;
        emit('nopass', { id: p.id, to: near ? near.id : null });
      }
      return;
    }
    const l = G.lamp;
    if (l && l.holder == null && !l.gone && Math.hypot(l.x + l.w / 2 - (p.x + p.w / 2), l.y + l.h / 2 - (p.y + p.h / 2)) < 1.3) { p.lamp = true; l.holder = p.id; l.taken = true; l.groundT = 0; l.handT = 0; emit('pick', { id: p.id }); return; }
    const pt = pullTarget(p);
    if (pt) { const q = pt.q; q.pull = { fx: q.x, fy: q.y, tx: pt.spot.x, ty: pt.spot.y, t: 0, by: p.id }; q.vx = 0; q.vy = 0; q.ground = null; st(p).pull++; emit('pull', { from: p.id, to: q.id }); }
  }

  // 動作鍵現在按下去會做什麼（給手機搖桿和觸控鍵換大圖示用）：pass 傳燈、call 叫人回來接、pick 拿燈、none 沒事
  G.actionOf = (p) => {
    if (!p) return 'none';
    if (p.lamp) { const near = G.players.filter((q) => q !== p && Math.hypot(q.x - p.x, q.y - p.y) <= PHYS.reach); if (near.every((q) => q.y > p.y - 0.3) && pullTarget(p)) return 'pull'; return near.length ? 'pass' : 'call'; }
    const l = G.lamp;
    if (l && l.holder == null && !l.gone && Math.hypot(l.x + l.w / 2 - (p.x + p.w / 2), l.y + l.h / 2 - (p.y + p.h / 2)) < 1.3) return 'pick';
    return pullTarget(p) ? 'pull' : 'none';
  };
  function respawnAll(why = 'fall') {   // 全隊回上一盞點亮的路燈（12/25：掉進水、心燈熄了都一樣）
    if (why === 'out') G.lampOuts++; else if (why === 'bell') G.bells++; else G.deaths++;
    G.respawned = (G.respawned || 0) + 1;
    emit(why === 'out' ? 'lampout' : why === 'bell' ? 'bellrang' : 'fall', { all: true });
    if (G.lamp.holder != null) { const h = G.players.find((q) => q.id === G.lamp.holder); if (h) h.lamp = false; }
    if (!G.lamp.gone) resetLamp();
    if (G.L.boat) { G.L.boat.x = G.L.boat.x0; G.L.boat.moving = false; G.L.boat.pauseT = 0; }
    for (const z of G.L.hazards) { z.done = false; z.t = -1; } G.boatCue = null;
    for (const p of G.players) { p.knock = null; p.flameT = 0; }
    if (G.L.def.wind) G.windT = -2;   // 重來：先給 2 秒沒風
    if (G.L.def.bell) G.bellT = G.L.def.bell;
    spawnOrder().forEach((p, k) => { p.pull = null; placeAtCheck(p, k); });
    G.call = null; G.camX = clampCam(avgX());
  }
  function backToLamp(p) {   // 沒拿燈的人掉下去：一個人回到上一盞點亮的路燈
    G.deaths++; emit('fall', { id: p.id, alone: true }); p.lit = false; p.knock = null;
    p.pull = null; placeAtCheck(p, G.players.filter((q) => q !== p && Math.abs(q.x - G.L.check.x) < 3).length);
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

  function liftOntoSteps() {   // 站在台階位置的人被抬到台階上，不會卡進去
    const steps = [...G.L.ladder].sort((a, b) => b.r - a.r);   // 由下往上抬，抬完再檢查上面那一階
    for (const p of G.players) for (let k = 0; k < 3; k++) for (const t of steps) { const box = { x: t.c, y: t.r, w: 1, h: 1 }; if (overlap(p, box)) { p.y = t.r - p.h; p.vy = 0; } }
  }
  G.step = (dt) => {
    if (!G.L) return;
    dt = Math.min(dt, 1 / 30); G.t += dt;
    const L = G.L, n = G.players.length;
    if (G.phase === 'clear') { G.clearT += dt; if (G.clearT > 3.2) { if (G.level < LEVELS.length - 1) G.startLevel(G.level + 1); else if (!G.done) { G.done = true; G.phase = 'done'; emit('alldone'); } } return; }
    if (G.phase === 'done') return;
    if (L.def.bell) { G.bellT -= dt; if (G.bellT <= 0) { respawnAll('bell'); return; } }   // 12/31 鐘樓：鐘響之前要點亮下一盞路燈，不然回到上一盞路燈重來

    // ── 大石頭：上一拍有足夠的人一起推才動 ──
    // 木箱、石頭：從推的方向最前面的那個先動（後面的木箱推著前面的，一起往前）
    for (const b of [...L.boulders].sort((a, c) => (c.push || 0) * c.x - (a.push || 0) * a.x)) {
      b.vx = b.pushers >= b.need ? b.push * PHYS.pushSpeed : 0;
      const before = b.x; moveX(b, b.vx * dt); b.dx = b.x - before;
      b.vy = Math.min(b.vy + PHYS.g * dt, PHYS.maxFall); const hy = moveY(b, b.vy * dt); if (hy) b.vy = 0;
      if (b.y >= L.H - b.h) { b.y = L.H - b.h; b.vy = 0; if (!b.inPit) { b.inPit = true; emit('boulderin'); } }   // 掉進水溝：沉到溝底，石頭頂和地面一樣高，變成橋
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
      // 12/31 浮木、低橋：船頭碰到浮木那一下（和 0.15 秒後），站在船上的人被撞下水；經過低橋時，跳起來或疊高的人撞到橋
      if (L.hazards.length) {
        const bow = B.x + B.w; let cue = null;
        for (const z of L.hazards) {
          if (z.done) continue;
          if (z.k === 'log') {
            if (bow >= z.x && z.t < 0) { z.t = 0; emit('log'); }
            if (z.t >= 0) { const t0 = z.t; z.t += dt; if (t0 === 0 || (t0 < 0.15 && z.t >= 0.15)) for (let i = 0; i < G.players.length; i++) { const q = G.players[i]; if (flags[i] && q.ground && !q.knock) knock(q, 'log'); } if (z.t >= 0.15) z.done = true; }
          } else if (z.k === 'bridge') {
            if (bow >= z.x) { if (z.t < 0) { z.t = 0; emit('bridge'); } for (const q of G.players) if (!q.knock && q.wasAboard && q.x + q.w > z.x && q.x < z.x + 1.2 && q.y + q.h < B.y - 0.45) knock(q, 'bridge'); }
            if (B.x > z.x + 1.3) z.done = true;
          }
          if (!cue && !z.done) cue = { k: z.k, dist: z.x - bow, t: (z.x - bow) / PHYS.boatSpeed, x: z.x, on: z.t >= 0 };
        }
        G.boatCue = cue && cue.dist < 9 ? cue : null;
      }
    }

    // ── 12/31 木板橋：心燈（第十一關：點亮的人）照得到的木板才在；有人站著的那塊不會消失 ──
    if (L.planks.length) {
      const R = L.def.dark || 4, srcs = lightSources(), on = new Set(), seen = L.plankSeen || (L.plankSeen = new Map());
      for (const k of L.planks) { const key = k.c * 1000 + k.r; if (G.doorOpen || srcs.some((q) => Math.abs(q.x - (k.c + 0.5)) <= R && Math.abs(q.y - (k.r + 0.5)) <= R * 0.8)) seen.set(key, G.t); if (G.t - (seen.get(key) ?? -9) < 1.5) on.add(key); }   // 燈走開以後木板還亮 1.5 秒；門開了，屋裡的光照亮整條巷子
      for (const q of G.players) if (q.ground && q.ground.kind === 'tile' && L.plankSet.has(q.ground.x * 1000 + q.ground.y)) on.add(q.ground.x * 1000 + q.ground.y);
      L.plankOn = on;
    }
    // ── 12/31 吊台：站在上面的人全部同時跳起來（沒有人踩著），吊台往上升；有人站著就停住；沒人在上面 2.5 秒後慢慢降回地面 ──
    for (const f of L.lifts) {
      const over = (q) => !q.pull && !q.knock && q.x + q.w / 2 >= f.x && q.x + q.w / 2 <= f.x + f.w && q.y + q.h <= f.y + 0.1 && q.y + q.h >= f.y - 3.8 && !(q.ground && q.ground.kind === 'tile' && Math.abs(q.y + q.h - f.y) > 0.15);   // 站在吊台上方高處地面的人不算
      const onLift = (q, d = 0) => d < 8 && !!q.ground && (q.ground.ref === f || (q.ground.kind === 'player' && onLift(q.ground.ref, d + 1)));
      const riders = G.players.filter(over), grounded = riders.filter((q) => onLift(q));
      f.riders = riders.length; f.grounded = grounded.length;
      const before = f.y;
      if (riders.length && !grounded.length && f.y > f.y1 + 1e-6) { f.y = Math.max(f.y1, f.y - LIFT_UP * dt); f.idleT = 0; if (!f.rising) emit('liftup'); f.rising = true; }
      else {
        f.rising = false;
        if (riders.length) f.idleT = 0;
        else { f.idleT += dt; if (f.idleT > 2.5 && f.y < f.y0) { const ny = Math.min(f.y0, f.y + LIFT_DOWN * dt), bx = { x: f.x, y: ny, w: f.w, h: f.h }; const under = G.players.filter((q) => overlap(q, bx));
          for (const q of under) { const d = q.x + q.w / 2 < f.x + f.w / 2 ? -1 : 1, x0 = q.x; moveX(q, d * 3 * dt); if (Math.abs(q.x - x0) < 1e-4) moveX(q, -d * 3 * dt); }   // 吊台降下來：把底下的人輕輕推開（那邊是牆就推另一邊）
          const still = G.players.filter((q) => overlap(q, bx));
          if (!still.length) { f.y = ny; f.blockT = 0; } else if ((f.blockT = (f.blockT || 0) + dt) > 1.2) { for (const q of still) { q.y = f.y - q.h; q.vy = 0; q.x = clamp(q.x, f.x + 0.02, f.x + f.w - q.w - 0.02); q.ground = null; } f.blockT = 0; }   // 推不開（牆邊、被鏡頭擋住）：吊台把他托上來，一起降下去
        } }
      }
      if (f.y > f.y1 && f.y - f.y1 < 0.5 && riders.length) { const d = f.y - f.y1; f.y = f.y1; for (const q of grounded) q.y -= d; }   // 差一點點到頂：卡上去（不會停在比高台低一點點的地方，走不上去）
      f.dy = f.y - before; f.top = f.y <= f.y1 + 0.02;
      if (f.dy < 0) for (const q of G.players) {   // 升上來的吊台把跳在空中的人接住
        if (q.pull || q.knock || q.x + q.w <= f.x + 0.05 || q.x >= f.x + f.w - 0.05) continue;
        const ft = q.y + q.h; if (ft > f.y - 0.001 && ft < before + 0.25) { q.y = f.y - q.h; if (q.vy > 0) q.vy = 0; }
        if (q.x + q.w / 2 >= f.x && q.x + q.w / 2 <= f.x + f.w && q.y + q.h <= f.y + 0.05 && q.y + q.h > f.y - 3.8) q.x = clamp(q.x, f.x + 0.02, f.x + f.w - q.w - 0.02);   // 吊台離開地面：站在邊邊的人收進吊台裡（不會頭頂著旁邊的牆跳不起來）
      }
    }

    // ── 小燈靈：從最底下的開始動（被踩的人先動，站在頭上的跟著被載走） ──
    const order = [...G.players].sort((a, b) => (b.y + b.h) - (a.y + a.h));
    for (const p of order) {
      if (p.pull) {   // 被拉上來：0.35 秒畫一道弧線到拉的人旁邊，這段時間不能動
        // 先直直往上拉到比拉的人的腳高一點，再往旁邊放下（路線不穿過牆角）
        const u = p.pull; u.t = Math.min(1, u.t + dt / 0.4); const before = p.x, k1 = Math.min(1, u.t / 0.55), k2 = Math.max(0, (u.t - 0.55) / 0.45), up = u.ty - 0.25;
        p.x = u.fx + (u.tx - u.fx) * (k2 * (2 - k2)); p.y = u.t < 0.55 ? u.fy + (up - u.fy) * (k1 * (2 - k1)) : up + (u.ty - up) * k2; p.vx = 0; p.vy = 0; p.dx = p.x - before; p.ground = null; p.prev = p.btn;
        if (u.t >= 1) { p.x = u.tx; p.y = u.ty; p.pull = null; p.ground = groundUnder(p); }
        continue;
      }
      if (p.knock) { p.vy = Math.min(p.vy + PHYS.g * dt, PHYS.maxFall); p.x += p.knock.vx * dt; p.y += p.vy * dt; p.dx = p.knock.vx * dt; p.ground = null; p.prev = p.btn; continue; }   // 被浮木、低橋撞下船：往後翻下水
      const btn = p.btn, pressed = btn & ~p.prev; p.prev = btn;
      let dir = (btn & BTN.R ? 1 : 0) - (btn & BTN.L ? 1 : 0);
      if (dir) p.face = dir;
      p.idle = btn ? 0 : p.idle + dt;
      if (pressed & BTN.A) doAction(p);
      // 載著走：腳下那個東西這一拍動了多少
      let carry = 0;
      if (p.ground) { const g = p.ground.ref; if (g && typeof g.dx === 'number') carry = g.dx; }
      else if (L.boat && p.wasAboard && L.def.hazards) carry = L.boat.dx;   // 12/31 在開動的船上跳起來：人跟著船一起往前（不會落到船後面）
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
    // 12/31 卡進木箱裡的人推出來（往上站到箱子上、或推到比較近的那一邊）
    for (const b of L.boulders) if (b.box) for (const p of G.players) {
      if (p.pull || p.knock || !overlap(p, b)) continue;
      const pl = p.x + p.w - b.x, pr = b.x + b.w - p.x, pu = p.y + p.h - b.y;
      if (Math.min(pl, pr, pu) < 0.05) continue;
      const blk = () => solidsNear(p, p).some((q) => (q.kind === 'tile' || (q.kind === 'boulder' && q.ref !== b)) && overlap(p, q));   // 旁邊是牆或另一個木箱（被兩個木箱夾住）：站到箱子上
      if (pu <= 0.4) { p.y = b.y - p.h; if (p.vy > 0) p.vy = 0; } else if (pl < pr) { const st0 = p.x; p.x = b.x - p.w; if (blk()) { p.x = st0; p.y = b.y - p.h; } } else { const st0 = p.x; p.x = b.x + b.w; if (blk()) { p.x = st0; p.y = b.y - p.h; } }
      p.ground = groundUnder(p);
    }
    for (const p of G.players) { if (p.ground && p.ground.kind === 'player') st(p.ground.ref).carry += dt; if (p.pushing && p.pushing.kind === 'boulder') st(p).push += dt; }
    // 鏡頭：大家的中間；跑太遠的人被鏡頭邊緣擋住（大家要一起走）
    if (n) {
      G.camX += (clampCam(avgX()) - G.camX) * Math.min(1, dt * 4);
      const lo = G.camX - G.viewW / 2 + 0.15, hi = G.camX + G.viewW / 2 - 0.15;
      const shove = (p, d) => { while (Math.abs(d) > 1e-6) { const st = clamp(d, -0.4, 0.4); if (moveX(p, st)) break; d -= st; } };   // 一小步一小步推，才不會一次跳過一整格牆
      for (const p of G.players) { if (p.pull) continue; if (p.x < lo) shove(p, lo - p.x); if (p.x + p.w > hi) shove(p, hi - p.w - p.x); }   // 12/25：被鏡頭邊緣推的時候也會被牆擋住（不會被推進石牆）
    }

    // ── 推石頭：從石頭的那一面往外數連在一起、同方向推的人 ──
    for (const b of L.boulders) {
      let best = 0, bdir = 0;
      for (const d of [1, -1]) {
        if (b.box && d < 0) continue;   // 12/31 木箱只推得動往前（右邊）：不會被推回去卡在牆邊，誰也推不出來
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
    for (let it = 0; it < 4; it++) for (const b of L.boulders) if (b.box && b.pushers >= b.need && b.push) for (const c of L.boulders) {   // 12/31 推著的木箱頂到下一個木箱：一起推
      if (c === b || !c.box || c.pushers >= c.need || Math.abs(c.y - b.y) > 0.1) continue;
      if (b.push > 0 ? Math.abs(c.x - (b.x + b.w)) < 0.08 : Math.abs(c.x + c.w - b.x) < 0.08) { c.pushers = b.pushers; c.push = b.push; }
    }
    // ── 12/31 風口：先預告，再吹一陣；沒被擋住的人往左推，拿燈的人被吹到燈就熄 ──
    if (L.def.wind) {
      const Wd = L.def.wind; G.windT += dt; const ph = ((G.windT % Wd.period) + Wd.period) % Wd.period, gs = Wd.period - Wd.gust, ws = gs - Wd.warn;
      G.gust = { warn: G.windT >= 0 && ph >= ws && ph < gs, on: G.windT >= 0 && ph >= gs, until: G.windT < 0 ? ws - G.windT : ph < ws ? ws - ph : ph < gs ? gs - ph : 0 };
      for (const p of G.players) {
        p.exposed = G.gust.on && !p.pull && !p.knock && inWind(p) && !sheltered(p);
        if (p.exposed) { const st0 = -Wd.push * dt; moveX(p, st0); }
      }
      if (G.gust.on) {
        const l2 = G.lamp, h2 = l2.holder != null ? G.players.find((q) => q.id === l2.holder) : null;
        const bare = !l2.gone && (h2 ? h2.exposed : (l2.taken || true) && inWind({ x: l2.x, y: l2.y, w: l2.w, h: l2.h }) && !sheltered({ x: l2.x, y: l2.y, w: l2.w, h: l2.h, id: -1 }));
        if (L.def.ownLamps) { for (const p of G.players) if (p.lit && p.exposed) { p.flameT = (p.flameT || 0) + dt; if (p.flameT > 0.3) { p.lit = false; p.flameT = 0; G.lampOuts++; emit('blowout', { id: p.id }); } } }
        else if (bare) { G.flameT = (G.flameT || 0) + dt; if (G.flameT > 0.3) { G.flameT = 0; respawnAll('out'); return; } } else G.flameT = Math.max(0, (G.flameT || 0) - dt);
      } else { G.flameT = 0; for (const p of G.players) p.flameT = 0; }
    }

    // ── 心燈 ──
    const l = G.lamp;
    if (l.holder != null) { const h = G.players.find((q) => q.id === l.holder); if (h) { l.x = h.x + h.w / 2 - l.w / 2; l.y = h.y - l.h - 0.05; } else l.holder = null; }
    else { l.vy = Math.min(l.vy + PHYS.g * dt, PHYS.maxFall); const hy = moveY(l, l.vy * dt); if (hy) l.vy = 0; if (l.y > L.H + 2) { if (L.def.allRespawn && !L.boat) { respawnAll('out'); return; } resetLamp(); emit('lampback'); } }
    // 心燈會熄（第三關）：在同一個人手上太久、放在地上太久
    if (!l.gone && l.taken) {
      if (l.holder != null) { l.handT += dt; l.groundT = 0; } else { l.groundT += dt; l.handT = 0; }
      if ((L.def.lampHand && !L.solo && l.handT >= L.def.lampHand) || (L.def.lampGround && l.groundT >= L.def.lampGround)) { respawnAll('out'); return; }
    }
    // 12/31 第十一關：每人一盞燈。碰到火盆（或點亮的路燈）就點亮；點亮的人碰到沒點亮的人，幫他點亮；全員點亮、有人碰到門，門就開
    if (L.def.ownLamps) {
      const near = (a, b2, d) => Math.abs(a.x + a.w / 2 - (b2.x + b2.w / 2)) < d && Math.abs(a.y + a.h / 2 - (b2.y + b2.h / 2)) < d;
      for (const p of G.players) if (!p.lit && !p.knock && (L.fires.some((f) => near(p, f, 1.0)) || L.checks.some((c) => c.lit && near(p, { x: c.x, y: c.y, w: 1, h: 1 }, 1.0)))) { p.lit = true; emit('light', { id: p.id }); }
      for (const p of G.players) if (p.lit) for (const q of G.players) if (q !== p && !q.lit && !q.pull && near(p, q, 1.15)) { q.lit = true; st(p).pass++; emit('light', { id: q.id, by: p.id }); }
      if (!G.doorOpen && L.doorX >= 0 && G.players.length && G.players.every((p) => p.lit)) {
        const door = { x: L.doorX - 0.1, y: Math.min(...L.doorRows), w: 1.2, h: L.doorRows.length };
        if (G.players.some((p) => overlap(p, door))) { G.doorOpen = true; emit('door'); }
      }
      for (const c of L.checks) if (!c.lit && G.players.some((p) => p.lit && p.x + p.w / 2 >= c.x + 0.2 && Math.abs(p.y + p.h - (c.y + 1)) < 3)) { c.lit = true; L.check = { x: c.x, y: c.y, lamp: null, litByLamp: true }; emit('lit', { x: c.x }); }
    }
    // 開門：拿著心燈碰到門
    if (!G.doorOpen && l.holder != null && L.doorX >= 0) {
      const h = G.players.find((q) => q.id === l.holder);
      const door = { x: L.doorX - 0.1, y: Math.min(...L.doorRows), w: 1.2, h: L.doorRows.length };
      if (h && overlap(h, door)) { G.doorOpen = true; h.lamp = false; l.holder = null; l.gone = true; l.x = -99; l.y = -99; l.vy = 0; emit('door'); }
    }
    if (l.gone) { l.x = -99; l.y = -99; l.vy = 0; }
    if (G.call && (G.t - G.call.t > 10 || l.holder !== G.call.from || !G.players.some((q) => q.id === G.call.to))) G.call = null;   // 叫人回來：10 秒、或燈傳出去了就結束
    // 繩梯開關
    if (L.lever && !L.lever.on && G.players.some((p) => overlap(p, L.lever))) { G.ladderOn = true; L.lever.on = true; emit('ladder'); liftOntoSteps(); }
    // 天秤
    if (L.panL.length && !G.gateOpen) {
      const K = L.def.panNeed ? L.def.panNeed(n) : 1; G.panK = K;
      G.balL = panWeight(L.panL); G.balR = panWeight(L.panR);
      if (L.def.panNeed ? (n <= 1 ? G.balL + G.balR >= 1 : G.balL === G.balR && G.balL >= K) : balanced(G.balL, G.balR, n)) { G.balT += dt; if (G.balT >= BAL_HOLD) { G.gateOpen = true; emit('gate'); } } else G.balT = Math.max(0, G.balT - dt);   // 有人晃一下下不會整個歸零，慢慢退回去
    }
    // 掉下去
    const fallen = G.players.filter((p) => p.y > L.H + 1.5);
    // 12/25 打樣試玩：拿燈的人掉下去（燈也掉了）才全隊回路燈；沒拿燈的人掉下去，自己回到上一盞點亮的路燈（6 個人時不會一直全隊重來）
    if (fallen.length) { if (L.boat && !L.def.boatReset) fallen.forEach(rescueToBoat); else if (L.def.boatReset) { respawnAll(); return; } else if (L.def.allRespawn) { if (fallen.some((p) => p.lamp)) { respawnAll(); return; } fallen.forEach(backToLamp); } else fallen.forEach(respawnOne); }
    // 路燈存檔點：拿著心燈走過路燈就點亮，之後全隊重來從這裡開始
    if (l.holder != null) {
      const h = G.players.find((q) => q.id === l.holder);
      for (const c of L.checks) if (!c.lit && h && h.x + h.w / 2 >= c.x + 0.2 && Math.abs(h.y + h.h - (c.y + 1)) < 3) {
        c.lit = true; L.check = { x: c.x, y: c.y, lamp: { x: c.x + 0.9, y: c.y + 0.3 }, litByLamp: true }; emit('lit', { x: c.x }); if (L.def.bell) G.bellT = L.def.bell;
      }
    }
    // 蓮花（同心印）
    if (L.lotus && !L.lotus.got) { const q = G.players.find((p) => overlap(p, L.lotus)); if (q) { L.lotus.got = true; emit('lotus', { id: q.id }); } }
    // 壓板：腳踩在壓板那一格上（或石頭壓著）
    if (L.plates.length || L.ladderPlate.length) {
      const pressedBy = (z) => G.players.some((p) => !p.pull && p.ground && p.x + p.w / 2 >= z.x && p.x + p.w / 2 <= z.x + 1 && Math.abs(p.y + p.h - (z.y + 1)) < 0.12) || L.boulders.some((b) => b.x < z.x + 0.8 && b.x + b.w > z.x + 0.2 && Math.abs(b.y + b.h - (z.y + 1)) < 0.12);
      for (const z of L.plates) { const on = pressedBy(z); if (on && !z.on) emit('plate', { which: z.k }); z.on = on; }
      for (const [gk, need] of Object.entries(L.gateNeed)) {
        const ok = L.solo || [...need].every((k) => L.plates.some((z) => z.k === k && z.on));
        if (ok) G.pgT[gk] = L.def.gateHold || 0; else G.pgT[gk] = Math.max(0, (G.pgT[gk] || 0) - dt);
        const inGate = G.pg[gk] && L.pgates.some((g) => g.k === gk && (G.players.some((p) => overlap(p, { x: g.c, y: g.r, w: 1, h: 1 })) || L.boulders.some((b) => overlap(b, { x: g.c, y: g.r, w: 1, h: 1 }))));   // 有人（或石頭）站在門口：門不會關下來壓到人
        const open = !!(ok || G.pgT[gk] > 0 || inGate); if (open && !G.pg[gk]) emit('pgate', { which: gk }); G.pg[gk] = open;
      }
      if (L.ladderPlate.length) { const on = L.solo || L.ladderPlate.some(pressedBy); if (on && !G.ladderOn) { emit('ladder'); liftOntoSteps(); } G.ladderOn = on; L.ladderPlate.forEach((z) => (z.on = on)); }
    }
    G.maxX = Math.max(G.maxX, ...G.players.map((p) => p.x + p.w / 2));
    // 提示：卡在同一處超過 40 秒才出一句（設定裡可以關掉）
    if (G.hintsOn && L.def.hints && !G.hint && G.t - Math.max(G.progT, G.hintT) > HINT_AFTER) {
      const h = L.def.hints.find(([c]) => c(G)); if (h) { const text = typeof h[1] === 'function' ? h[1](G) : h[1]; G.hint = { text, t: G.t }; G.hintT = G.t; emit('hint', { text }); }
    }
    if (G.hint && G.t - G.hint.t > 12) G.hint = null;
    // 過關：門開了、全員都走進門裡
    if (G.doorOpen && n && G.players.every((p) => p.x >= L.doorX + 1)) {
      G.phase = 'clear'; G.clearT = 0;
      // 同心印：時間內過關、沒人掉下去（燈也沒熄）、找到蓮花
      G.seals = [{ k: 'time', title: `${L.def.par || 90} 秒內`, ok: G.t <= (L.def.par || 90) }, { k: 'safe', title: '沒人掉下去', ok: G.deaths === 0 && G.lampOuts === 0 }, { k: 'lotus', title: '找到蓮花', ok: !!(L.lotus && L.lotus.got) }];
      emit('clear', { i: G.level, awards: awards(), seals: G.seals, sec: G.t });
    }
  };

  G.snapshot = () => ({ level: G.level, phase: G.phase, players: G.players.map((p) => ({ id: p.id, x: p.x, y: p.y, lamp: p.lamp })), doorOpen: G.doorOpen, gateOpen: G.gateOpen, ladderOn: G.ladderOn });
  return G;
}
