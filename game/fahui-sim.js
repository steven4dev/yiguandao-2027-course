/* 法會小天使・遊戲規則（不畫任何東西）
   來源：game/fahui-angel-25d.html 的規則原封不動搬過來（需求、波次、計分、稱號、台詞）。
   用途：3D 版在手機上直接跑；之後多人版的房間伺服器（fahui-room）也跑這同一份，規則不會分岔。
   - 這裡只管：出題、新朋友、需求、站點、學長、計時與錯過、波次、星等與稱號
   - 畫面要演的東西（台詞、音效、提示、波次大字、選單）一律用 emit(代號, ...參數) 丟出去
   - 走路、鏡頭、裝飾都是畫面的事；畫面每幀用 sim.move() 回報玩家位置
   驗證：node game/tests/fahui-sim.test.mjs（和 2.5D 比對出題與資料表，再讓機器人自動玩幾百局）
   改規則時：2.5D 與這份要一起改（見 fahui-angel-SPEC.md 第 16 節） */

/* ───────── 資料表（從 2.5D 原封不動搬來） ───────── */

// R 報到台  S 文具櫃  T 飲水機  K 咖啡機  M 冰箱  B 備品區  F 餐點區  L 休息區  U 男廁  V 女廁  c 座位  x 餐桌  E 入口
// 固定物件之間至少隔兩格、走道與門口兩格寬：任何一格被人站住，都不會擋死通往物件的路
// 依裝置出地圖：手機用直式小地圖，電腦用有隔間、餐桌的大地圖，需求也比較多
export const LEVELS = {
  mobile: {
    name: '手機版', patience: 1.35, timeScale: 1.4, stepBase: 19,
    map: [
      '###########',
      '#R...E...S#',
      '#.........#',
      '#.........#',
      '#.c..c..c.#',
      '#.........#',
      '#.........#',
      '#.c..c..c.#',
      '#.........#',
      '#.........#',
      '#T...K...B#',
      '#.........#',
      '#.........#',
      '#F...M...L#',
      '#.........#',
      '#.........#',
      '#U.......V#',
      '###########',
    ],
    staff: [[3, 2], [7, 11], [5, 15]],
    spots: { start: [5, 8], entrance: [5, 1], greet: [7, 1], comfort: [8, 13], hiddens: [[1, 14], [9, 8]] },
    zones: [
      { x0: 1, x1: 9, y0: 1, y1: 1, a: '#FFF8E6', b: '#FCF1D8' },
      { x0: 1, x1: 9, y0: 2, y1: 9, a: '#EAF4FB', b: '#E1EEF8', name: '教室', lx: 5.5, ly: 2.5 },
      { x0: 1, x1: 9, y0: 10, y1: 12, a: '#ECF7F0', b: '#E2F2E8', name: '飲料吧・備品', lx: 5.5, ly: 11.5 },
      { x0: 1, x1: 9, y0: 13, y1: 16, a: '#FDF3EA', b: '#F8EADC', name: '用餐・休息・洗手間', lx: 5.5, ly: 14.5 },
    ],
  },
  /* 全真道院 1 樓（3D 版用）：照道院 1 樓平面圖，一格約 1.25 公尺。大講堂當教室（椅子面向講臺），
     正前方中間是大門（外觀兩道樓梯中間、平台正下方），右邊講堂是飲料吧＋用餐休息，儲藏室＝備品區，
     洗手間在左上角（坤道盥洗室＝女廁、無障礙廁所＝男廁），從大講堂左上角的走廊過去。其他房間畫出來但進不去 */
  temple: {
    name: '全真道院 1 樓', patience: 1.35, timeScale: 1.4, stepBase: 19,
    map: [
      '#######################',
      '#######################',
      '###VS##################',
      '###...############B#U##',
      '##...................T#',
      '##...c..c..c..c.......#',
      '##...................M#',
      '##....................#',
      '##...c..c..c..c.......#',
      '##...................L#',
      '##.........E.R...F.K.##',
      '#######################',
    ],
    staff: [[3, 9], [19, 7], [17, 9]],   // v19：公關不站講臺正前方，改站左邊牆旁
    spots: { start: [11, 7], entrance: [13, 9], greet: [7, 9], comfort: [20, 9], hiddens: [[4, 10], [17, 6]],
      /* 多人版：人多時多出來的新朋友站在這幾處附近（休閒角前排、右邊空地），單人版用不到 */
      stand: [[2, 5], [2, 8], [16, 5], [18, 5], [16, 8], [18, 8]] },
    /* 只有 3D 用：大門三格、東邊冰箱和休息區中間的兩格側門（規則上是牆，畫面上開門）。
       v18：大講堂和右邊中間的屏風拿掉、整個打通；男廁和備品往後退一格（貼北牆），右邊多出一排空間。
       v19：女廁往內退一格（兩邊有牆，跟男廁一樣）、左牆往後退一格（去女廁的通道兩格寬）、飲水機往上一格到右上角（跟冰箱隔一格）、文具櫃搬到女廁旁、面向走廊；走廊盡頭留一扇門通往音控室（之後連線版的音控工作）；公關改站左邊 */
    doors: [[10, 11], [11, 11], [12, 11], [22, 7], [22, 8]],
    lounge: { x0: 1, x1: 1, y0: 4, y1: 10 },   // 只有 3D 用：左邊休閒角靠牆那一行放沙發（規則上是牆），前面那一行走得到
    zones: [
      { x0: 1, x1: 2, y0: 4, y1: 10, a: '#F6EBDD', b: '#F1E3D1', name: '休閒角', lx: 1.5, ly: 7 },
      { x0: 3, x1: 15, y0: 4, y1: 10, a: '#EAF4FB', b: '#E1EEF8', name: '大講堂', lx: 7.5, ly: 6.5 },
      { x0: 16, x1: 21, y0: 4, y1: 10, a: '#ECF7F0', b: '#E2F2E8', name: '飲料吧・用餐休息', lx: 19, ly: 7 },
      { x0: 3, x1: 5, y0: 3, y1: 3, a: '#FDF3EA', b: '#F8EADC', name: '女廁・音控室', lx: 4, ly: 3 },
    ],
    rooms: [
      { x0: 8, x1: 14, y0: 1, y1: 3, name: '講臺', kind: 'stage' },
      { x0: 15, x1: 21, y0: 1, y1: 2, name: '講堂' },
      { x0: 1, x1: 2, y0: 3, y1: 3, name: '無障礙廁所' },
      { x0: 5, x1: 7, y0: 1, y1: 2, name: '辦公室' },
      { x0: 6, x1: 7, y0: 3, y1: 3, name: '音控室' },
      { x0: 16, x1: 19, y0: 3, y1: 3, name: '儲藏室' },
      { x0: 21, x1: 21, y0: 10, y1: 10, name: '電梯', kind: 'lift' },
    ],
  },
  desktop: {
    name: '電腦版', patience: 2.5, timeScale: 2.2, stepBase: 37,
    map: [
      '########################',
      '#R...E........#...S....#',
      '#.............#........#',
      '#.............#........#',
      '#.c..c..c..c...........#',
      '#......................#',
      '#.............#.......B#',
      '#.c..c..c..c..#........#',
      '#.............#........#',
      '###..#####..######..####',
      '#T...K..M.............L#',
      '#......................#',
      '#..............x..x....#',
      '#U..........F.........V#',
      '########################',
    ],
    staff: [[3, 2], [19, 3], [13, 12]],
    spots: { start: [7, 5], entrance: [5, 1], greet: [7, 1], greet2: [9, 1], comfort: [21, 12], hiddens: [[22, 8], [17, 13], [1, 7]] },
    zones: [
      { x0: 1, x1: 13, y0: 1, y1: 1, a: '#FFF8E6', b: '#FCF1D8' },
      { x0: 1, x1: 13, y0: 2, y1: 8, a: '#EAF4FB', b: '#E1EEF8', name: '教室', lx: 7, ly: 5.5 },
      { x0: 15, x1: 22, y0: 1, y1: 8, a: '#ECF7F0', b: '#E2F2E8', name: '備品室', lx: 18.5, ly: 4.5 },
      { x0: 1, x1: 9, y0: 10, y1: 13, a: '#ECF7F0', b: '#E2F2E8', name: '飲料吧', lx: 5, ly: 11.5 },
      { x0: 10, x1: 22, y0: 10, y1: 13, a: '#FDF3EA', b: '#F8EADC', name: '用餐・休息・洗手間', lx: 16.5, ly: 10.5 },
    ],
  },
};

export const STATIONS = {
  R: { name: '報到台', icon: '🖊️', color: '#D97706' },
  S: { name: '文具櫃', icon: '📚', color: '#0284C7' },
  T: { name: '飲水機', icon: '🚰', color: '#0D9488' },
  K: { name: '咖啡機', icon: '☕', color: '#92400E' },
  M: { name: '冰箱', icon: '🥛', color: '#0EA5E9' },
  B: { name: '備品區', icon: '🧺', color: '#059669' },
  F: { name: '餐點區', icon: '🍱', color: '#EA580C' },
  L: { name: '休息區', icon: '🛋️', color: '#7C3AED' },
  U: { name: '男廁', icon: '🚹', color: '#2563EB' },
  V: { name: '女廁', icon: '🚺', color: '#DB2777' },
};
export const ITEMS = {
  note: { e: '📝', n: '筆記本' }, warm: { e: '💧', n: '溫開水' }, hot: { e: '♨️', n: '熱開水' }, coat: { e: '🧥', n: '薄外套' },
  cup: { e: '🥤', n: '空紙杯' }, tea: { e: '🍵', n: '熱茶' }, bento: { e: '🍱', n: '素便當' }, key: { e: '🔑', n: '鑰匙' },
  americano: { e: '☕', n: '美式咖啡' }, milk: { e: '🥛', n: '鮮奶' }, latte: { e: '☕🥛', n: '拿鐵' },
  candy: { e: '🍬', n: '咖啡糖' }, bao: { e: '🥟', n: '植物肉煎餃' },
};
export const NEEDS = {
  guide:   { e: '🧭', ask: '請問…我的座位在哪裡？', hint: '先走到他身邊讓他跟著你，再點一張發亮的空椅子。' },
  note:    { e: '📝', item: 'note', ask: '我想抄重點，有筆記本嗎？', hint: '筆記本在文具櫃（入口那面牆邊、擺著彩色筆記本的木櫃）。' },
  water:   { e: '💧', item: 'warm', ask: '有點口渴，可以給我一杯水嗎？', hint: '溫開水：備品區拿紙杯 → 飲水機選「溫水」。', wrong: { hot: '太燙了！我想喝溫的就好。' } },
  hotwater:{ e: '♨️', item: 'hot', ask: '胃有點不舒服，想喝杯熱開水。', hint: '熱開水：備品區拿紙杯 → 飲水機選「熱水」。', wrong: { warm: '溫的不夠暖…想要熱一點的。' } },
  toilet:  { e: '🚻', ask: '請問洗手間在哪裡？', hint: '讓他跟著你，帶到對的洗手間：女廁是粉紅門 🚺、男廁是藍門 🚹。' },
  coat:    { e: '🧥', item: 'coat', ask: '冷氣好強，有點冷…', hint: '薄外套在備品區（放彩色籃子的木架）；鎖著的話，找總務組拿鑰匙。' },
  tea:     { e: '🍵', item: 'tea', ask: '想喝杯熱茶暖暖身子。', hint: '熱茶：備品區拿紙杯 → 飲水機選「熱茶」。' },
  latte:   { e: '☕🥛', item: 'latte', ask: '好想喝一杯熱拿鐵～', hint: '拿鐵＝美式＋鮮奶：備品區拿紙杯，咖啡機裝美式，再到冰箱加鮮奶（順序反過來也可以）。' },
  sleepy:  { e: '😪', items: ['candy', 'americano'], ask: '昨晚加班到好晚…好想睡…', hint: '幫他提神：備品區有咖啡糖，或是泡一杯美式咖啡給他。' },
  greet:   { e: '👋', ask: '（剛到會場，有點不知所措…）', hint: '剛到的朋友，先走過去打聲招呼、關心一下。' },
  coffee:  { e: '☕', item: 'americano', ask: '想來杯美式咖啡～', hint: '美式：備品區拿紙杯，再到咖啡機裝。' },
  bao:     { e: '🥟', item: 'bao', qty: 2, ask: '還沒吃早餐，肚子有點餓…', hint: '餐點區（擺著盤子的桌子）有植物肉煎餃，拿兩顆給他（點兩次）。' },
  comfort: { e: '😟', ask: '第一次來，有點緊張…', hint: '走到休息區那位朋友身邊，靜靜陪他一下就好。' },
  bento:   { e: '🍱', item: 'bento', ask: '午餐在哪裡拿呢？', hint: '便當在餐點區（擺著盤子的桌子）。' },
};
// 每種需求有好幾句心聲，同一局不重複，讓玩家看見每一次幫忙都不一樣
export const THANKS = {
  guide: [
    '有你帶路，我就不慌了。',
    '第一次來找不到位子，還好有你。',
    '這個位子看得好清楚，謝謝你幫我找。',
    '一進門就有人帶，覺得被歡迎了。',
  ],
  note: [
    '我會把今天的感動都記下來！',
    '有筆記本，重點都抄下來了！',
    '回家要好好再讀一遍，謝謝你。',
    '剛剛那段話好感動，幸好來得及寫下來。',
    '連筆記本都幫我準備，好貼心。',
    '有地方寫字，聽課更專心了。',
    '這本筆記，要拿來記今天的收穫。',
  ],
  water: [
    '這杯溫水好暖，謝謝你注意到我。',
    '喉嚨舒服多了，溫度剛剛好！',
    '你怎麼知道我正口渴，謝謝！',
    '剛剛講到一半就渴了，這杯水來得正好。',
    '不冷不燙，喝起來好舒服。',
    '一路趕過來都沒喝水，終於解渴了。',
    '你倒的水溫溫的，好像家人倒的一樣。',
    '本來不好意思麻煩人，謝謝你先想到。',
    '喝了水，聲音都回來了，等等可以大聲念了。',
  ],
  coat: [
    '不冷了，連心都暖了。',
    '外套好暖，謝謝你的細心。',
    '剛剛一直在發抖，現在好多了。',
    '你連冷氣太強都注意到，好細心。',
  ],
  tea: [
    '這杯熱茶，我會記很久。',
    '熱茶的香氣，讓我放鬆下來了。',
    '暖暖一杯茶，整個人都舒服了。',
    '捧著熱茶，手都暖起來了。',
    '泡得剛剛好，不會太濃。',
    '喝一口茶，心也跟著靜下來了。',
    '這個茶香，讓我想起阿嬤家。',
  ],
  comfort: [
    '有你陪著，我不緊張了。',
    '原來有人陪，就不那麼害怕了。',
    '謝謝你沒有多問，只是陪著我。',
    '心跳慢下來了，好像可以放心待下來。',
  ],
  bento: [
    '吃飽了，覺得被好好照顧。',
    '素便當好好吃，謝謝你幫我拿！',
    '肚子飽飽，心也滿滿的。',
    '沒想到素食這麼好吃，下次還想來。',
    '有人幫忙拿便當，好像回到家一樣。',
    '菜色好豐富，每一口都吃得到用心。',
  ],
  hidden: [
    '謝謝你走過來，我以為沒人會發現我。',
    '我不好意思開口，還好你看見我了。',
    '你主動來問我，我好感動。',
    '一個人坐在角落有點孤單，謝謝你過來。',
  ],
  hotwater: [
    '熱熱的喝下去，胃舒服多了。',
    '一杯熱開水，整個人暖起來了。',
    '就是要這麼熱才舒服，謝謝你。',
    '胃不再悶悶的了，好險有你。',
    '小口小口喝，整個人慢慢放鬆了。',
    '肚子暖了，終於可以專心聽課了。',
  ],
  toilet: [
    '呼～得救了，謝謝你帶路！',
    '還好有你，不然我真的找不到。',
    '謝謝你，差點就來不及了！',
    '原來在這裡，我剛剛繞了好久。',
    '你帶得好快，太感謝了！',
    '幸好有人帶，不然我不好意思問。',
    '找到了！謝謝你陪我走一趟。',
  ],
  latte: [
    '這杯拿鐵剛剛好，你好會調！',
    '奶泡香香的，好療癒～',
    '比外面買的還好喝耶！',
    '咖啡加牛奶的比例剛好，好順口。',
    '有拿鐵陪著，下午也有精神了。',
    '溫溫的拿鐵，喝起來好安心。',
  ],
  bao: [
    '熱騰騰的植物肉煎餃，好幸福！',
    '兩顆剛剛好，終於有力氣了！',
    '早上沒吃就出門，這兩顆救了我。',
    '外皮好酥，吃了整個人都醒了。',
  ],
  coffee: [
    '好香的美式，謝謝你！',
    '一口美式，腦袋都清醒了。',
    '黑咖啡就是我要的味道。',
    '香氣好濃，聞著就有精神。',
    '有這杯咖啡，下一堂課沒問題了。',
    '剛好需要一點咖啡因，你懂我！',
    '溫度剛好，一口氣喝了半杯。',
  ],
  candy: [
    '咖啡糖好有效，醒了醒了！',
    '一顆咖啡糖，眼睛都亮起來了。',
    '甜甜的又提神，這個好！',
  ],
  americano: [
    '一杯美式，精神都回來了！',
    '喝完美式，瞌睡蟲都跑掉了。',
    '苦苦的剛好把我叫醒，謝謝你。',
  ],
};

export const FACES = [['👩', 'f'], ['👨', 'm'], ['👩‍🦰', 'f'], ['🧔', 'm'], ['👱‍♀️', 'f'], ['👨‍🦱', 'm'], ['👩‍🦱', 'f'], ['👨‍🦰', 'm']];
// 每一局隨機出題：保留「報到 → 課間 → 午餐」的劇情，需求、人數、台詞、插單時間、隱藏角落都隨機
export const ASKS = {
  water:  ['有點口渴，可以給我一杯溫開水嗎？', '講了好多話，喉嚨好乾…想喝溫水。', '可以幫我倒杯溫開水嗎？'],
  hotwater: ['胃有點不舒服，想喝杯熱開水。', '冷氣好強，想喝熱開水暖一下。'],
  toilet: ['請問洗手間在哪裡？', '不好意思…想去一下洗手間。'],
  note:   ['我想抄重點，有筆記本嗎？', '有紙可以寫嗎？想記下來。', '筆記本可以借我一本嗎？'],
  tea:    ['想喝杯熱茶暖暖身子。', '有熱茶嗎？想暖暖胃。'],
  coffee: ['想來杯美式咖啡～', '有黑咖啡嗎？提提神。'],
  latte:  ['好想喝一杯熱拿鐵～', '可以幫我做杯拿鐵嗎？'],
  coat:   ['冷氣好強，有點冷…', '好冷喔，有外套可以借嗎？'],
  sleepy: ['昨晚加班到好晚…好想睡…', '眼皮好重…撐不住了…'],
  bento:  ['肚子餓了，午餐在哪裡拿呢？', '午餐時間到了嗎？好餓～'],
};
// 挑戰模式：每個需求能等幾秒（越複雜給越久）
export const PATIENCE = { toilet: 26, hotwater: 30, guide: 24, greet: 20, bao: 32, note: 20, water: 26, coat: 36, latte: 40, sleepy: 28,
                   comfort: 24, bento: 28, tea: 32, coffee: 32, hidden: 45 };
export const STAFF = [
  { id: 'pr',   label: '公關', name: '公關禮節組', face: '👩‍💼', x: 2, y: 1 },
  { id: 'gen',  label: '總務', name: '總務組',     face: '👷', x: 6, y: 8 },
  { id: 'care', label: '輔導', name: '輔導組',     face: '👨‍🏫', x: 4, y: 11 },
];
export const STAR_WORDS = { 5: '每一位都被你照顧到了！🏆', 4: '幾乎沒有漏掉任何人，好厲害！', 3: '大家都感受到你的用心了。',
                     2: '你已經幫到一半以上的人，很棒！', 1: '願意走進來幫忙，就是最好的開始。' };
export const STEP_WORDS = {
  precise: ['每一步都走在刀口上，路線規劃得超漂亮！', '繞路？不存在的。', '走最少的路，幫最多的人。'],
  steady:  ['步伐穩穩的，該去的地方都到了。', '走得剛剛好，不急也不亂。', '一步一步，把心意送到每個人手上。'],
  roam:    ['你走遍了整個會場，到處都有你的腳印！', '這麼勤快，會場每個角落都認得你了。', '多走的每一步，都是多一分關心。'],
};

/* ───────── 亂數：給種子就能重播同一局（測試、比對、多人伺服器都靠它） ───────── */
export function makeRng(seed) {
  if (seed == null) return Math.random;
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function tools(rng) {
  const rnd = (a, b) => a + rng() * (b - a);
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return { rnd, pick, shuffle };
}

/* ───────── 地圖 ───────── */
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const CLAIM_SEC = 25;   // 多人版：掛名「正在幫忙」幾秒沒進展就拿掉
export const SHOUTS = { key: '我去拿鑰匙！', mine: '這位交給我', help: '需要幫忙', thanks: '謝謝夥伴 🙏' };   // 多人版快捷喊話（Q28）
export const SPEED = 7;   // 每秒走幾格（2.5D 的速度，3D 換算成同樣的節奏）
export function parseLevel(name) {
  const LV = LEVELS[name], MAP = LV.map, seats = [], stations = [];
  MAP.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'c') seats.push([x, y]); if (STATIONS[c]) stations.push({ c, x, y }); }));
  return { name, LV, MAP, COLS: MAP[0].length, ROWS: MAP.length, SPOTS: LV.spots, seats, stations };
}

/* ───────── 出題：和 2.5D 的 buildWaves 一模一樣（同一個亂數序列出同一組題目） ───────── */
export function buildWaves(level, mode, rng = Math.random, players = 1) {
  const { rnd, pick, shuffle } = tools(rng);
  const SPOTS = LEVELS[level].spots;
  const desk = level === 'desktop', ch = mode === 'challenge';
  const used = {}, CAP = 3;
  const ok = n => (used[n] || 0) < CAP;
  const mark = n => { used[n] = (used[n] || 0) + 1; return n; };
  const take = pool => { const c = pool.filter(ok); return mark(pick(c.length ? c : pool)); };
  const takeMany = (pool, k) => { const out = []; for (const n of shuffle(pool)) { if (out.length >= k) break; if (ok(n)) out.push(mark(n)); } return out; };
  const extras = (pool, n, from, to) => ch
    ? Array.from({ length: n }, () => ({ need: take(pool), renew: true, delay: rnd(from, to) })).sort((a, b) => a.delay - b.delay) : [];
  const w1 = [{ need: 'guide', at: 'entrance' }, { need: 'greet', at: 'greet' }];
  if (desk) w1.push({ need: 'greet', at: 'greet2' });
  takeMany(['note', 'water', 'tea', 'coffee', 'hotwater', 'note', 'water'], desk ? 3 : 2).forEach(need => w1.push({ need, seat: true }));
  w1.push(...extras(['water', 'toilet', 'hotwater', 'note'], 1, 10, 20));
  const mustB = take(['coat', 'latte', 'sleepy']);
  const w2 = [mustB, ...takeMany(['coat', 'latte', 'sleepy', 'tea', 'coffee', 'note', 'water', 'hotwater'].filter(n => n !== mustB), desk ? 3 : 2)]
    .map(need => ({ need, seat: true }));
  w2.push(rng() < .75 ? { need: 'comfort', at: 'comfort' } : { need: take(['water', 'note', 'coffee']), renew: true });
  w2.push({ need: mark('toilet'), renew: true });
  w2.push(...extras(['note', 'coffee', 'water', 'tea', 'latte', 'toilet', 'hotwater'], 2, 8, 26));
  const w3 = [{ need: 'bento', renew: true }];
  if (desk) w3.push({ need: 'bento', renew: true });
  w3.push({ need: take(['tea', 'latte', 'coffee', 'water', 'hotwater', 'toilet']), renew: true });
  w3.push({ need: 'bento', at: pick(SPOTS.hiddens), hidden: true, ask: '（小聲）我…還沒拿到便當，不好意思開口…' });
  w3.push(...extras(['latte', 'water', 'tea', 'coffee', 'toilet', 'hotwater'], desk ? 3 : 2, 8, 28));
  if (players > 1 && SPOTS.stand) addCrowd([w1, w2, w3], players, ch, rng);
  return [
    { name: '報到時間', intro: '新朋友陸續報到了！剛到的朋友記得先打聲招呼。備品區鎖著，要用先找總務組拿鑰匙。', lock: true, npcs: w1 },
    { name: '課間休息', intro: '下課了！飲料吧可以泡咖啡、調拿鐵。備品區又鎖上了，記得找總務組。', lock: true, npcs: w2 },
    { name: '用餐時間', intro: '開飯囉！早上認識的朋友又有新需要了，也看看角落。備品區再次上鎖。', lock: true, npcs: w3 },
  ];
}
/* 多人版：依人數加新朋友（單人不呼叫，亂數順序不變，跟 2.5D 一樣）
   每波多 round(原本人數 × 倍數)：2 人 ×0.6、3 人 ×1.2、4 人 ×1.8，之後每多一人 +0.35（7 人 ×2.85），每波最多 12 位。
   多出來的人站在 stand 附近；挑戰模式陸續走進來（delay），輕鬆模式一開始就在。 */
export const crowdFactor = n => .6 * Math.min(n - 1, 3) + .35 * Math.max(0, n - 4);
const CROWD = [['note', 'water', 'tea', 'coffee', 'hotwater', 'bao'],
  ['coat', 'latte', 'sleepy', 'tea', 'coffee', 'note', 'water', 'hotwater', 'toilet'],
  ['bento', 'bento', 'tea', 'latte', 'coffee', 'water', 'hotwater', 'toilet']];
function addCrowd(ws, players, ch, rng) {
  const { pick, rnd } = tools(rng);
  ws.forEach((w, i) => {
    const k = Math.min(12, Math.round(w.length * crowdFactor(players)));
    const extra = Array.from({ length: k }, (_, j) => ({ need: pick(CROWD[i]), at: 'stand', crowd: true, ...(ch ? { delay: rnd(2, 8) + j * rnd(2.5, 4.5) } : {}) }));
    w.push(...extra);
  });
}
export const totalFor = waves => waves.reduce((s, w) => s + w.npcs.length, 0);

/* ───────── 結算：星等、稱號、步數評語（和 2.5D 相同的門檻） ───────── */
export function starsOf(mode, missed, hearts, total) {
  if (mode !== 'challenge') return 0;
  if (missed === 0) return 5;
  const r = hearts / Math.max(1, total);
  return r >= .9 ? 4 : r >= .75 ? 3 : r >= .5 ? 2 : 1;
}
export const starStr = n => '★'.repeat(n) + '☆'.repeat(5 - n);
export const stepEffOf = (steps, hearts, stepBase) => (steps / Math.max(1, hearts)) / stepBase;
/* r：{ stars, hiddenEarly, hearts, total, steps, hints, sec }，LV：關卡（stepBase、timeScale） */
export function angelTitle(r, LV) {
  const eff = stepEffOf(r.steps, r.hearts, LV.stepBase), ratio = r.hearts / Math.max(1, r.total);
  if (r.stars === 5) return { e: '🏆', name: '全能小天使', desc: '同時照顧好每一個人，你是會場的定心丸。' };
  if (r.hiddenEarly) return { e: '🔍', name: '細心小天使', desc: '你看見了那個沒說出口的需要。' };
  if (r.hearts && eff <= 1.15 && ratio >= .9) return { e: '🗺️', name: '路線小天使', desc: '最短的路，送出最暖的心意。' };
  if (r.sec <= 100 * LV.timeScale) return { e: '🍃', name: '疾風小天使', desc: '需要出現的那一刻，你已經在路上。' };
  if (r.hints >= 3) return { e: '🤝', name: '同行小天使', desc: '懂得請教夥伴，一群人走得更遠。' };
  if (r.hearts && eff >= 1.6) return { e: '👟', name: '勤走小天使', desc: '哪裡需要你，你就走到哪裡。' };
  if (r.sec >= 240 * LV.timeScale) return { e: '🌿', name: '從容小天使', desc: '不疾不徐，把每份心意都送得穩穩的。' };
  return { e: '☀️', name: '溫暖小天使', desc: '你的每一步，都讓會場更暖一點。' };
}
export function stepWordKey(steps, hearts, stepBase) {
  if (!hearts) return null;
  const e = stepEffOf(steps, hearts, stepBase);
  return e <= 1.15 ? 'precise' : e <= 1.6 ? 'steady' : 'roam';
}
export function distanceText(steps) {
  const m = Math.round(steps * .6), laps = Math.floor(m / 400);
  return `走了 ${steps} 步，約 ${m} 公尺` + (laps === 1 ? '，差不多繞操場一圈了！' : laps > 1 ? `，差不多繞操場 ${laps} 圈了！` : '');
}
export const timeText = sec => { const m = Math.floor(sec / 60), s = sec % 60; return m ? `${m} 分 ${s} 秒` : `${s} 秒`; };

/* ───────── 一局 ─────────
   o：{ level：'mobile'｜'desktop'，mode：'challenge'｜'relax'，seed：數字（不給就用 Math.random），
        players：幾位小天使（預設 1；多人版用），emit(代號, ...參數)：畫面要演的東西 }
   emit 代號：
     say(who, text)       who＝{kind:'npc',id}｜{kind:'staff',id}｜{kind:'me',pid}｜null
     hint(text, pid?)     提示列         sfx(name, pid?)  音效：pick yay no pop unlock wave end drop
     banner(sub, title)   波次大字       wave(i)          新的一波開始
     hearts()             溫暖值變了     hand(pid)        手上東西變了
     choice(pid, station, title, opts)   跳出選單（opts＝[[item, label], ...]），玩家選完呼叫 sim.choose
     hi(npcId, sec)       標出某位新朋友  spawn(npcId)     有新朋友出現（或座位上的朋友有新需求）
     done(npcId, pid)     完成           missed(npcId)    錯過、學長接手
     seat(npcId, x, y)    帶位入座       boost(pid)       喝了運動飲料
     finish(result)       結算
   多人版另有：gone(id) 加的新朋友離開（畫面要藏起來）　unlocked(pid) 誰打開了備品區　shout(pid, k, npcId?) 快捷喊話（SHOUTS）
     新朋友 n.helper＝正在幫忙的小天使（pid 或 null），n.crowd＝人多時多出來、站著的新朋友
   位置：格子座標（整數是格子中央，3D 可以給小數）。玩家位置由畫面每幀回報 sim.move(pid, x, y)。
   reach：離目標幾格內才能互動（預設 1.5；3D 可以斜著站，給大一點）
   tune：覆蓋關卡的 patience（等待倍率）、timeScale（稱號時間倍率）、stepBase；3D 走得比 2.5D 慢，用它調難度 */
export function createSim(o = {}) {
  const level = o.level || 'mobile', L = parseLevel(level), LV = { ...L.LV, ...(o.tune || {}) }, REACH = o.reach || 1.5, MAP = L.MAP, SPOTS = L.SPOTS;
  const rng = makeRng(o.seed), { rnd, pick } = tools(rng);
  const emit = (...a) => o.emit && o.emit(...a);
  const mode = o.mode === 'relax' ? 'relax' : 'challenge';
  const nP = Math.max(1, o.players || 1);
  const start = SPOTS.start;

  const S = {
    level, mode, running: false, finished: false, time: 0, wave: -1, waveT: 0, nextWaveAt: null,
    waves: buildWaves(level, mode, rng, nP), queue: [], npcs: [], locked: false,
    hearts: 0, total: 0, missed: 0, thanks: [], faceIdx: 0, hiddenHinted: false, careHint: false, hiddenEarly: false, boostWave: -1,
    staff: STAFF.map((st, i) => ({ ...st, x: LV.staff[i][0], y: LV.staff[i][1], hx: LV.staff[i][0], hy: LV.staff[i][1], next: 1 + rng() * 2 })),
    nP, players: Array.from({ length: nP }, (_, i) => ({ id: i, x: start[0], y: start[1], tx: start[0], ty: start[1], idle: true,
      hand: null, qty: 0, follower: null, steps: 0, hints: 0, wrong: 0, items: 0, hearts: 0, distract: 0, shouts: 0 })),
    timers: [],
  };
  S.total = totalFor(S.waves);
  let npcSeq = 0;
  const after = (s, fn) => S.timers.push({ at: S.time + s, fn });

  /* 地圖查詢 */
  const tileAt = (x, y) => (MAP[y] || '')[x] || '#';
  const solidTile = (x, y) => { const c = tileAt(x, y); return c !== '.' && c !== 'E'; };
  const tileOf = p => [Math.round(p.x), Math.round(p.y)];
  const staffAt = (x, y) => S.staff.find(s => s.x === x && s.y === y);
  const npcAt = (x, y) => S.npcs.find(n => n.state !== 'following' && n.x === x && n.y === y);
  const walkable = (x, y) => !solidTile(x, y) && !staffAt(x, y) && !npcAt(x, y);
  const near = (p, x, y, r = REACH) => Math.hypot(p.x - x, p.y - y) <= r;
  const freeSeats = () => L.seats.filter(([x, y]) => !npcAt(x, y) && !S.npcs.some(n => n.home && n.home[0] === x && n.home[1] === y));
  function freeNear(x, y) {
    const occupied = (a, b) => S.players.some(p => { const [px, py] = tileOf(p); return px === a && py === b; });
    const ok = (a, b) => walkable(a, b) && !occupied(a, b) && (S.nP < 2 || keepsOpen(a, b));
    if (ok(x, y)) return [x, y];
    for (let r = 1; r < 4; r++) for (const [dx, dy] of DIRS) {
      const nx = x + dx * r, ny = y + dy * r;
      if (ok(nx, ny)) return [nx, ny];
    }
    if (S.nP > 1) { if (!occupied(x, y) && walkable(x, y)) return [x, y]; for (let r = 1; r < 4; r++) for (const [dx, dy] of DIRS) if (walkable(x + dx * r, y + dy * r) && !occupied(x + dx * r, y + dy * r)) return [x + dx * r, y + dy * r]; }
    return [x, y];
  }
  /* 多人版：多出來的新朋友找一格站（stand 附近、九宮格內），不擋站點、不貼著別人；都滿了回 null（等一下再來） */
  function freeStand() {
    const stationNear = (x, y) => L.stations.some(st => Math.abs(st.x - x) <= 1 && Math.abs(st.y - y) <= 1);
    const taken = (x, y) => S.players.some(p => { const [px, py] = tileOf(p); return px === x && py === y; }) || S.npcs.some(n => n.state !== 'following' && Math.abs(n.x - x) + Math.abs(n.y - y) < 2);
    const opts = [];
    for (const [sx, sy] of SPOTS.stand || []) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = sx + dx, y = sy + dy;
      if (tileAt(x, y) === '.' && walkable(x, y) && !reserved(x, y) && !stationNear(x, y) && !taken(x, y) && !opts.some(o => o[0] === x && o[1] === y)) opts.push([x, y]);
    }
    const ok = opts.filter(([x, y]) => keepsOpen(x, y));
    return ok.length ? ok[Math.floor(rng() * ok.length)] : null;
  }
  /* 多人版：(x, y) 被站住之後，其他能走的格子還連在一起嗎？（不讓新朋友＋執事把小天使圍在角落出不來） */
  function keepsOpen(bx, by, ux, uy) {
    const free = (x, y) => !(x === bx && y === by) && (walkable(x, y) || (x === ux && y === uy && !solidTile(x, y) && !npcAt(x, y)));
    let all = 0, first = null;
    for (let y = 0; y < MAP.length; y++) for (let x = 0; x < MAP[y].length; x++) if (free(x, y)) { all++; first = first || [x, y]; }
    if (!first) return false;
    const seen = new Set([first.join(',')]), q = [first];
    while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!seen.has(k) && free(nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
    return seen.size === all;
  }
  /* 多人版：小天使從起點附近錯開出發 */
  if (nP > 1) {
    const offs = [[0, 0], [1, 0], [-1, 0], [0, -1], [2, 0], [-2, 0], [1, -1], [-1, -1], [3, 0], [-3, 0]];
    let k = 0;
    for (const p of S.players) {
      while (k < offs.length && !walkable(start[0] + offs[k][0], start[1] + offs[k][1])) k++;
      const o = offs[k++] || [0, 0];
      p.x = p.tx = start[0] + o[0]; p.y = p.ty = start[1] + o[1];
    }
  }
  const openCount = (x, y) => DIRS.filter(([dx, dy]) => !solidTile(x + dx, y + dy)).length;
  const reserved = (x, y) => [SPOTS.entrance, SPOTS.greet, SPOTS.greet2, SPOTS.comfort, ...SPOTS.hiddens].filter(Boolean).some(([a, b]) => a === x && b === y);

  /* 台詞 */
  const askFor = need => ASKS[need] ? pick(ASKS[need]) : NEEDS[need].ask;
  function thankLine(key) {
    const opts = THANKS[key] || ['謝謝你！'];
    const fresh = opts.filter(l => !S.thanks.some(t => t.line === l));
    return pick(fresh.length ? fresh : opts);
  }
  const npcWho = n => ({ kind: 'npc', id: n.id });
  const staffWho = st => ({ kind: 'staff', id: st.id });
  const meSay = (p, text) => emit('say', { kind: 'me', pid: p.id }, text);
  const sfx = (name, p) => emit('sfx', name, p ? p.id : undefined);
  const hint = (t, p) => emit('hint', t, p ? p.id : undefined);

  /* 新朋友 */
  const limitFor = (need, hidden) => mode === 'challenge' ? Math.round(PATIENCE[hidden ? 'hidden' : need] * LV.patience) : 0;
  const waveNpcs = () => S.npcs.filter(n => n.wave === S.wave);
  function spawnNpc(d, i) {
    if (d.renew) {
      const pool = S.npcs.filter(n => (n.state === 'done' || n.state === 'missed') && !n.hidden && tileAt(n.x, n.y) === 'c');
      if (pool.length) {
        const n = pool[Math.floor(rng() * pool.length)];
        const limit = limitFor(d.need);
        Object.assign(n, { need: d.need, state: 'wait', wave: i, ask: d.ask || askFor(d.need), born: S.time, prog: 0, renewed: true, limit, left: limit, helper: null });
        emit('spawn', n.id);
        return true;
      }
      if (d.delay) return false;
    }
    let pos;
    if (d.seat || d.renew) { const fs = freeSeats(); if (!fs.length) return false; pos = fs[Math.floor(rng() * fs.length)]; }
    else if (d.at === 'stand') { pos = freeStand(); if (!pos) return false; }
    else { const sp = Array.isArray(d.at) ? d.at : SPOTS[d.at]; if (!sp) return false; pos = freeNear(...sp); }
    const limit = limitFor(d.need, d.hidden);
    const f = FACES[S.faceIdx++ % FACES.length];
    const n = { id: ++npcSeq, x: pos[0], y: pos[1], need: d.need, face: f[0], gender: f[1], state: 'wait', wave: i,
      hidden: !!d.hidden, revealed: !d.hidden, ask: d.ask || askFor(d.need), born: S.time, spawn: S.time, prog: 0, limit, left: limit, helper: null, crowd: !!d.crowd };
    S.npcs.push(n);
    emit('spawn', n.id);
    return true;
  }
  function startWave(i) {
    S.wave = i; S.waveT = 0; S.nextWaveAt = null; S.hiddenHinted = false;
    const w = S.waves[i];
    if (w.lock) { S.locked = true; if (i > 0) after(1.7, () => emit('say', staffWho(S.staff[1]), '🔒 新的時段開始，我先把備品區鎖上囉！')); }
    for (const d of w.npcs) {
      if (d.delay) { if (mode === 'challenge') S.queue.push({ at: S.time + d.delay, d, wave: i }); continue; }
      if (!spawnNpc(d, i)) S.total--;
    }
    emit('hearts'); emit('wave', i); emit('banner', `第 ${i + 1} 波`, w.name);
    if (i > 0) sfx('wave');
    hint(w.intro + (mode === 'challenge' && i === 0 ? ' 泡泡上的時間條跑完前要完成喔！' : ''));
  }
  function checkWaveEnd() {
    const settled = waveNpcs().every(m => m.state === 'done' || m.state === 'missed');
    if (settled && !S.queue.some(q => q.wave === S.wave && !q.done)) { S.nextWaveAt = S.time + 1.3; return true; }
    return false;
  }
  function miss(n) {
    n.state = 'missed'; S.missed++; n.helper = null; leaveLater(n);
    for (const p of S.players) if (p.follower === n) p.follower = null;
    sfx('no');
    emit('missed', n.id);
    emit('say', staffWho(S.staff[0]), '這位朋友我先接手照顧，你去幫其他人吧！');
    hint('沒關係，學長先接手了。一起繼續照顧其他人！');
    checkWaveEnd();
  }
  function complete(n, p, used) {
    if (S.nP > 1) n.helper = null;
    n.state = 'done'; n.doneAt = S.time; n.helped = true; n.helpedBy = p.id;
    S.hearts++; p.hearts++; emit('hearts'); sfx('yay');
    const line = thankLine(n.hidden ? 'hidden' : n.need === 'sleepy' ? used : n.need);
    S.thanks.push({ face: n.face, line, hidden: n.hidden, what: NEEDS[n.need].e, pid: p.id });
    if (used) p.items++;
    emit('done', n.id, p.id);
    emit('say', npcWho(n), line);
    leaveLater(n);
    if (!checkWaveEnd()) {
      const left = waveNpcs().filter(m => m.state === 'wait' && m.revealed);
      hint(left.length ? '還有人需要幫忙，看看誰頭上有泡泡。' : '泡泡都處理完了…真的每個人都照顧到了嗎？');
    }
  }
  /* 多人版加的新朋友照顧好（或錯過）之後走去大殿，讓出站的位置給下一位 */
  function leaveLater(n) { if (n.crowd) after(3, () => { n.gone = true; n.x = n.y = -9; emit('gone', n.id); }); }
  const noteReveal = () => { if (!S.hiddenHinted && !S.careHint) S.hiddenEarly = true; };

  /* 手上的東西 */
  function give(p, item) {
    if (item === 'bao' && p.hand === 'bao') {
      if (p.qty >= 2) return meSay(p, '兩顆植物肉煎餃剛剛好，快送過去吧！');
      p.qty = 2; emit('hand', p.id); sfx('pick', p);
      return meSay(p, '再拿一顆！🥟 植物肉煎餃 ×2');
    }
    if (p.hand === item) return meSay(p, `手上已經有${ITEMS[item].n}了。`);
    const old = p.hand;
    p.hand = item; p.qty = 1; emit('hand', p.id); sfx('pick', p);
    if (old) meSay(p, `${ITEMS[old].e}${ITEMS[old].n}${old === 'key' ? '先還給總務組' : '放回去'}，換成 ${ITEMS[item].e} ${ITEMS[item].n}`);
    else if (item === 'bao') meSay(p, '拿到 🥟 植物肉煎餃 ×1（再點一次可以多拿一顆）');
    else meSay(p, `拿到 ${ITEMS[item].e} ${ITEMS[item].n}`);
  }
  function brew(p, to, msg) { p.hand = to; p.qty = 1; emit('hand', p.id); sfx('unlock', p); meSay(p, msg); }
  const SUPPLIES = [['coat', '🧥 薄外套'], ['cup', '🥤 空紙杯'], ['candy', '🍬 咖啡糖']];
  const TAP = [['warm', '💧 溫水'], ['hot', '♨️ 熱水'], ['tea', '🍵 熱茶']];
  const pendingChoice = new Map();   // pid → 站點代號（選單開著時才能選）
  function openChoice(p, c, title, opts) { pendingChoice.set(p.id, c); emit('choice', p.id, c, title, opts); }

  /* 站點 */
  function useStation(p, c) {
    switch (c) {
      case 'R': return talkStaff(p, S.staff[0]);
      case 'S': return give(p, 'note');
      case 'T':
        if (['warm', 'hot', 'tea'].includes(p.hand)) return meSay(p, `${ITEMS[p.hand].n}已經裝好了，快送過去吧！`);
        if (p.hand !== 'cup') { sfx('no', p); return meSay(p, '飲水機：每種飲料都要先到備品區拿一個空紙杯。'); }
        return openChoice(p, 'T', '🚰 飲水機：要裝什麼？', TAP);
      case 'B':
        if (S.locked) {
          if (p.hand === 'key') { S.locked = false; p.hand = null; emit('hand', p.id); sfx('unlock', p); meSay(p, '🔓 備品區打開了！'); emit('unlocked', p.id); return openChoice(p, 'B', '🧺 備品區：要拿哪一樣？', SUPPLIES); }
          sfx('no', p); return meSay(p, '🔒 備品區鎖住了，去找總務組拿鑰匙。');
        }
        return openChoice(p, 'B', '🧺 備品區：要拿哪一樣？', SUPPLIES);
      case 'F': return give(p, S.wave < 2 ? 'bao' : 'bento');
      case 'K':
        if (p.hand === 'cup') return brew(p, 'americano', '☕ 美式咖啡好了，香！');
        if (p.hand === 'milk') return brew(p, 'latte', '☕🥛 鮮奶加美式，拿鐵完成！');
        if (p.hand === 'americano') return meSay(p, '已經是美式了。想做拿鐵，到冰箱加鮮奶。');
        if (p.hand === 'latte') return meSay(p, '拿鐵已經好了，快送過去吧！');
        sfx('no', p); return meSay(p, '咖啡機：先到備品區拿一個空紙杯來裝。');
      case 'M':
        if (p.hand === 'americano') return brew(p, 'latte', '☕🥛 美式加鮮奶，拿鐵完成！');
        if (p.hand === 'cup') return brew(p, 'milk', '🥛 裝了一杯鮮奶。再去咖啡機加美式，就是拿鐵。');
        if (p.hand === 'milk' || p.hand === 'latte') return meSay(p, '已經加過鮮奶了。');
        sfx('no', p); return meSay(p, '冰箱裡有鮮奶：拿紙杯或美式咖啡過來裝。');
      case 'L': return meSay(p, '休息區：累了可以來這裡坐一下。');
      case 'U': case 'V': {
        const n = p.follower;
        if (!n || n.need !== 'toilet') return meSay(p, c === 'U' ? '🚹 男廁' : '🚺 女廁');
        if ((c === 'U') !== (n.gender === 'm')) { sfx('no', p); p.wrong++; return emit('say', npcWho(n), c === 'U' ? '這是男廁耶…我要去女廁 🚺' : '這是女廁耶…我要去男廁 🚹'); }
        p.follower = null;
        n.x = n.home[0]; n.y = n.home[1]; n.home = null; n.state = 'wait';
        return complete(n, p);
      }
    }
  }
  function choose(p, item) {
    const c = pendingChoice.get(p.id); pendingChoice.delete(p.id);
    if (!c || !item) return false;
    if (c === 'B') { if (!SUPPLIES.some(s => s[0] === item)) return false; give(p, item); return true; }
    if (c === 'T') {
      if (!TAP.some(s => s[0] === item) || p.hand !== 'cup') return false;
      brew(p, item, { warm: '💧 溫開水裝好了，入口剛剛好。', hot: '♨️ 熱開水裝好了，小心燙！', tea: '🍵 熱茶泡好了，小心燙！' }[item]);
      return true;
    }
    return false;
  }

  /* 學長 */
  function firstUnmet() {
    return waveNpcs().filter(n => n.state !== 'done' && n.revealed).sort((a, b) => a.born - b.born)[0];
  }
  function talkStaff(p, st) {
    if (st.id !== 'gen') p.hints++;
    const say = t => emit('say', staffWho(st), t);
    if (st.id === 'pr') {
      const n = firstUnmet();
      if (n) { emit('hi', n.id, 3); return say(NEEDS[n.need].hint); }
      const hidden = waveNpcs().find(m => !m.revealed);
      if (hidden) { S.careHint = true; return say('再看看四周，是不是還有人沒被照顧到？輔導組可能知道喔。'); }
      return say('大家都照顧到了，辛苦了！');
    }
    if (st.id === 'gen') {
      if (S.locked && p.hand !== 'key') {
        const old = p.hand;
        p.hand = 'key'; p.qty = 1; emit('hand', p.id); sfx('pick', p);
        return say(old ? `${ITEMS[old].n}我幫你放回去，🔑 鑰匙給你！` : '🔑 備品區鑰匙給你，用完櫃子就開著囉！');
      }
      return say('物資不夠隨時跟我說！');
    }
    if (st.id === 'care') {
      const hidden = waveNpcs().find(m => !m.revealed);
      if (hidden) { S.careHint = true; emit('hi', hidden.id, 4); return say('角落那位朋友，好像一直沒開口…我幫你標出來了，去關心一下吧。'); }
      return say('有人緊張的話，陪在身邊就好。主動關心，是輔導組的日常～');
    }
  }
  function wanderStaff() {
    for (const st of S.staff) {
      if (S.time < st.next) continue;
      st.next = S.time + rnd(1.5, 4);
      // 多人版：執事站的位置把別人圍住了，就算有小天使在旁邊也要讓開
      const stuck = S.nP > 1 && !keepsOpen(-1, -1);
      if (!stuck && S.players.some(p => near(p, st.x, st.y, 1.5))) continue;
      const opts = DIRS.map(([dx, dy]) => [st.x + dx, st.y + dy]).filter(([x, y]) =>
        walkable(x, y) && Math.abs(x - st.hx) + Math.abs(y - st.hy) <= 2 && openCount(x, y) >= 3 && !reserved(x, y) &&
        !S.players.some(p => { const [px, py] = tileOf(p); return (px === x && py === y) || (p.tx === x && p.ty === y); }) &&
        (S.nP < 2 || keepsOpen(x, y, st.x, st.y)));
      if (opts.length) { const [x, y] = opts[Math.floor(rng() * opts.length)]; st.x = x; st.y = y; }
    }
  }

  /* 多人版「某某正在幫忙」：找過他、問過需要、送錯東西的那位就掛名；完成、錯過或 CLAIM_SEC 秒沒進展就拿掉。
     掛名只是提醒：別人先送到一樣算完成（先送到的人完成，後到的人東西留在手上） */
  function claim(n, p) {
    if (S.nP < 2 || n.state !== 'wait') return;
    if (n.helper == null || n.helper === p.id || S.time - (n.helpAt || 0) > CLAIM_SEC) { n.helper = p.id; n.helpAt = S.time; }
  }

  /* 新朋友 */
  function touchNpc(p, n) {
    if (n.state === 'done') return emit('say', npcWho(n), '今天收穫好多，謝謝你～');
    if (n.state === 'missed') return emit('say', npcWho(n), '學長已經照顧我了，謝謝你～');
    if (n.state === 'following') return;
    if (!n.revealed) { n.revealed = true; n.born = S.time; noteReveal(); sfx('pop', p); return emit('say', npcWho(n), n.ask); }
    const nd = NEEDS[n.need];
    if (n.need === 'guide') {
      if (p.follower) return;
      n.state = 'following'; p.follower = n; n.helper = p.id;
      emit('say', npcWho(n), '謝謝！我跟著你走～');
      return hint('點一張發金光的空椅子，帶他入座。', p);
    }
    if (n.need === 'comfort') { claim(n, p); emit('say', npcWho(n), n.ask); return hint('站在他身邊別走開，陪他一下下。', p); }
    if (n.need === 'toilet') {
      if (p.follower) return emit('say', npcWho(n), '你正在帶另一位朋友，等等再麻煩你～');
      n.home = [n.x, n.y]; n.state = 'following'; p.follower = n; n.helper = p.id;
      emit('say', npcWho(n), n.gender === 'm' ? '謝謝！麻煩帶我去男廁 🚹' : '謝謝！麻煩帶我去女廁 🚺');
      return hint(n.gender === 'm' ? '帶他到藍門的男廁 🚹（會發光的那間），點一下廁所。' : '帶她到粉紅門的女廁 🚺（會發光的那間），點一下廁所。', p);
    }
    if (n.need === 'greet') {
      if (n.talking) return;
      claim(n, p);
      meSay(p, '你：早安，歡迎你來！吃過早餐了嗎？');
      const r = rng();
      const [need, ask] = r < .6 ? ['bao', pick(['還沒耶…早上趕著出門。', '還沒，肚子正在叫…'])]
        : r < .8 ? ['water', '吃過了！不過一路趕來有點渴，想喝溫水…'] : ['coffee', '吃過了～不過好想來杯咖啡！'];
      n.need = need; n.ask = ask; n.born = S.time; n.talking = true; n.limit = n.left = limitFor(need);
      after(1.5, () => { n.talking = false; emit('say', npcWho(n), n.ask); hint(NEEDS[need].hint, p); });
      return;
    }
    const ok = nd.items || [nd.item];
    if (ok.includes(p.hand)) {
      if (nd.qty && p.qty < nd.qty) { claim(n, p); return emit('say', npcWho(n), '謝謝！不過一顆好像不太夠…可以再一顆嗎？'); }
      const used = p.hand;
      p.hand = null; p.qty = 0; emit('hand', p.id); return complete(n, p, used);
    }
    claim(n, p);
    const want = ok.map(k => ITEMS[k].e + ITEMS[k].n).join('或');
    if (p.hand && nd.wrong && nd.wrong[p.hand]) { sfx('no', p); p.wrong++; return emit('say', npcWho(n), nd.wrong[p.hand]); }
    if (p.hand) { sfx('no', p); p.wrong++; return emit('say', npcWho(n), `這是${ITEMS[p.hand].n}…我需要的是${want}。`); }
    emit('say', npcWho(n), n.ask); hint(nd.hint, p);
  }
  function seatFollower(p, x, y) {
    const n = p.follower;
    if (!n || n.need === 'toilet' || tileAt(x, y) !== 'c' || npcAt(x, y)) return false;
    n.x = x; n.y = y; n.state = 'wait';
    p.follower = null;
    emit('seat', n.id, x, y);
    complete(n, p);
    return true;
  }

  /* 對外的操作：每個都先確認人在旁邊（伺服器版不信任手機） */
  const P = pid => S.players[pid | 0];
  const live = () => S.running && !S.finished;
  const api = {
    S, L, LV, rng,
    tileAt, walkable, solidTile, staffAt, npcAt, freeSeats, waveNpcs,
    start() { S.running = true; startWave(0); },
    /* 畫面回報玩家位置；idle＝站著沒動（陪伴緊張的朋友要站著） */
    move(pid, x, y, idle = false) {
      const p = P(pid); if (!p) return;
      const [ox, oy] = tileOf(p);
      p.x = x; p.y = y; p.idle = idle;
      const [nx, ny] = tileOf(p);
      if (nx !== ox || ny !== oy) {
        p.steps += Math.abs(nx - ox) + Math.abs(ny - oy);
        if (p.follower) { p.follower.x = ox; p.follower.y = oy; }
      }
    },
    /* 下一步要去哪一格（給 2.5D 式的格子移動用，學長閒晃時會避開） */
    target(pid, x, y) { const p = P(pid); if (p) { p.tx = x; p.ty = y; } },
    speed(pid) { return SPEED * (S.boostWave === S.wave ? 2 : 1); },
    useStation(pid, x, y) {
      const p = P(pid), c = tileAt(x, y);
      if (!live() || !p || !STATIONS[c] || !near(p, x, y)) return false;
      useStation(p, c); return true;
    },
    /* 多人版：電腦代打要去幫某位新朋友時先掛名（不喊話） */
    mark(pid, npcId) { const p = P(pid), n = S.npcs.find(m => m.id === npcId); if (live() && p && n) claim(n, p); },
    choose(pid, item) { const p = P(pid); return !!(live() && p && choose(p, item)); },
    talkStaff(pid, id) {
      const p = P(pid), st = S.staff.find(s => s.id === id);
      if (!live() || !p || !st || !near(p, st.x, st.y)) return false;
      talkStaff(p, st); return true;
    },
    touchNpc(pid, id) {
      const p = P(pid), n = S.npcs.find(m => m.id === id);
      if (!live() || !p || !n || !near(p, n.x, n.y)) return false;
      touchNpc(p, n); return true;
    },
    seat(pid, x, y) { const p = P(pid); return !!(live() && p && near(p, x, y) && seatFollower(p, x, y)); },
    /* 把手上的東西放回去 */
    drop(pid) {
      const p = P(pid); if (!live() || !p) return false;
      if (!p.hand) { meSay(p, '手上空空的，去櫃子拿點東西吧。'); return false; }
      meSay(p, `${ITEMS[p.hand].e}${ITEMS[p.hand].n}放回去了。`);
      p.hand = null; p.qty = 0; emit('hand', p.id); sfx('drop', p); return true;
    },
    /* 多人版快捷喊話：k＝SHOUTS 的代號；mine（這位交給我）可以帶新朋友 id 掛名。每人 1.5 秒一次 */
    shout(pid, k, npcId) {
      const p = P(pid); if (!live() || !p || !SHOUTS[k]) return false;
      if (S.time - (p.shoutAt ?? -9) < 1.5) return false;
      p.shoutAt = S.time; p.shouts++;
      if (k === 'mine' && npcId != null) { const n = S.npcs.find(m => m.id === npcId); if (n) { n.helper = null; claim(n, p); } }
      emit('shout', p.id, k, npcId ?? null); return true;
    },
    /* 屋外裝飾：分心次數；vend＝隱藏運動飲料（每波一罐，2 倍速） */
    deco(pid, id) {
      const p = P(pid); if (!live() || !p) return false;
      p.distract++;
      if (id === 'vend' && S.boostWave !== S.wave) { S.boostWave = S.wave; emit('boost', p.id); return true; }
      return false;
    },
    update(dt) {
      if (!live()) return;
      S.time += dt; S.waveT += dt;
      for (const t of S.timers) if (S.time >= t.at) { t.done = true; t.fn(); }
      S.timers = S.timers.filter(t => !t.done);
      if (!live()) return;
      wanderStaff();
      for (const n of S.npcs) {
        if (n.state !== 'wait') continue;
        if (S.nP > 1 && n.helper != null && S.time - (n.helpAt || 0) > CLAIM_SEC) n.helper = null;
        if (!n.revealed && S.players.some(p => { const [px, py] = tileOf(p); return Math.abs(n.x - px) + Math.abs(n.y - py) <= 2; })) {
          n.revealed = true; n.born = S.time; noteReveal(); sfx('pop'); emit('say', npcWho(n), n.ask);
        }
        if (n.limit && n.wave === S.wave && !n.talking) {
          n.left -= dt;
          if (n.left <= 0) { miss(n); continue; }
        }
        if (n.need === 'comfort') {
          const by = S.players.find(p => p.idle && near(p, n.x, n.y, 1.25));
          if (by) n.prog += dt / 2;
          else n.prog = Math.max(0, n.prog - dt * .6);
          if (n.prog >= 1) complete(n, by || S.players[0]);
        }
      }
      for (const q of S.queue) {
        if (q.wave !== S.wave || S.time < q.at) continue;
        if (spawnNpc(q.d, q.wave)) { q.done = true; sfx('pop'); hint('又有人需要幫忙了！同時照顧好幾位，先挑快來不及的。'); }
        else if (waveNpcs().every(m => m.state === 'done' || m.state === 'missed')) { q.done = true; S.total--; emit('hearts'); checkWaveEnd(); }
        else q.at = S.time + 2;
      }
      S.queue = S.queue.filter(q => !q.done);
      if (S.wave === 2 && !S.hiddenHinted && S.waveT > 20 && waveNpcs().some(n => !n.revealed)) {
        S.hiddenHinted = true;
        hint('好像有一位朋友躲在角落一直沒開口…四處看看？也可以問問輔導組。');
      }
      if (S.nextWaveAt !== null && S.time >= S.nextWaveAt) {
        S.nextWaveAt = null;
        if (S.wave + 1 < S.waves.length) startWave(S.wave + 1);
        else after(.6, finish);
      }
    },
    result: null,
  };

  /* 結算：全隊星等＋每個人自己的稱號（單人時就是 2.5D 的結果） */
  function finish() {
    if (S.finished) return;
    S.running = false; S.finished = true;
    sfx('end');
    const sec = Math.max(1, Math.round(S.time));
    const stars = starsOf(mode, S.missed, S.hearts, S.total);
    const steps = S.players.reduce((s, p) => s + p.steps, 0), items = S.players.reduce((s, p) => s + p.items, 0);
    const solo = S.players.length === 1;
    const per = S.players.map(p => {
      const r = { stars, hiddenEarly: S.hiddenEarly, hearts: solo ? S.hearts : p.hearts, total: S.total, steps: p.steps, hints: p.hints, sec };
      const k = stepWordKey(r.steps, r.hearts, LV.stepBase);
      return { pid: p.id, title: angelTitle(r, LV), hearts: r.hearts, steps: p.steps, items: p.items, hints: p.hints, wrong: p.wrong, distract: p.distract, shouts: p.shouts,
        stepWord: k ? pick(STEP_WORDS[k]) : '下次一起走進會場，看看誰需要幫忙吧！', distance: distanceText(p.steps), meters: Math.round(p.steps * .6) };
    });
    const seen = new Set();
    let thanks = [...S.thanks].sort((a, b) => (b.hidden - a.hidden) || (rng() - .5)).filter(t => !seen.has(t.line) && seen.add(t.line)).slice(0, 3);
    if (!thanks.length) thanks = [{ face: '👩‍💼', line: '謝謝你今天一起來服務！' }];
    api.result = {
      level, levelName: LV.name, mode, sec, stars, starWord: stars ? STAR_WORDS[stars] : '', hearts: S.hearts, total: S.total, missed: S.missed,
      people: S.npcs.filter(n => n.helped).length, steps, items, thanks, players: per, title: per[0].title,
    };
    emit('finish', api.result);
  }
  api.finish = finish;
  return api;
}
