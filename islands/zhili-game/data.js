// 上執禮口令：全遊戲（手機、伺服器、測試）只看這一份。要改字只改這裡。
// 來源：Notion〈每日燒香禮｜上執禮背誦筆記〉。[ ] 裡面的是口訣字。
// 待確認（Steven 12/31 跟學術組長確認）：「各位法律主」或「各位法律祖」。「老中」的「中」代替口令表的特殊寫法。
const T = {
  // 換段口令
  qi: '起', zuoyi: '作揖', gui: '跪', kouqiu: '叩求', zaikouqiu: '再叩求', guidu: '跪讀愿懺文', jugong: '鞠躬',
  zao_end: '早獻香禮畢', wu_end: '午獻香禮畢', wan_end: '晚獻香禮畢',
  // 第 1 段
  mmsd: '明明上帝',
  // 第 2 段 五叩首 9 位
  tian: '[天]地君親師', zhu: '[諸]天神聖', mi: '[彌]勒祖師', nan: '[南]海古佛', wu: '[五]教聖人', huo: '[活]佛師尊', yue: '[月]慧菩薩', fa: '各位[法]律主', chang: '[長]生大帝',
  // 三叩首 7 位
  zaojun: '[灶]君', shizun: '[師]尊', shimu: '[師]母', yuan: '鎮殿[元]帥', jiang: '鎮殿[將]軍', jiao: '[教]化菩薩', xian: '各位大[仙]',
  // 一叩首 5 位
  dao: '[道]長', qian: '[前]人', dian: '[點]傳師', yin: '[引]保師', zu: '自己[祖]先',
  // 第 3 段 愿懺文（拆成小段；○○○ 是自己的名字）
  v1qian: '餘蘊○○○', v1kun: '信士○○○', v1b: '虔心跪在', v1c: '明明上帝蓮下', v1d: '幸[受真傳]',
  v2a: '彌勒祖師', v2b: '妙法無邊', v2c: '護庇眾生', v2d: '懺悔佛前', v2e: '[改過]自新', v2f: '同註天盤',
  v3a: '凡係佛堂', v3b: '顛倒錯亂', v3c: '望祈祖師', v3d: '[赦罪]容寬',
  v4a: '南無阿彌', v4b: '[十佛]', v4c: '天元', v4x: '陀佛',
  // 第 4 段
  lz: '老中大慈大悲', mianjie: '眾生免劫',
  jin: '[金]公祖師', ran: '[天]然古佛', zhong: '[中]華聖母',
  kao: '[考]試院長', li: '慈[離]大仙', hua: '慈[化]真君', you: '慈[佑]帝君', zheng: '慈[正]天君', zhang: '[張]老前人', yuanq: '[袁]前人',
  // 第 5 段
  cdqian: '成道[前]人', cddian: '成道[點]傳師',
  // 第 6 段
  xiaomo: '[消魔息考]', zhenxin: '[真心懺悔]',
  // 配對用的稱呼
  t_dx: '大仙', t_zj: '真君', t_dj: '帝君', t_tj: '天君',
  k5: '五叩首', k3: '三叩首', k1: '一叩首',
};
export const text = (id) => (T[id] || id).replace(/[[\]]/g, '');
// 把文字拆成 [{ch, key}]，key＝口訣字（畫成紅色）
export const chars = (id) => { const o = []; let k = false; for (const c of T[id] || id) { if (c === '[') k = true; else if (c === ']') k = false; else o.push({ ch: c, key: k }); } return o; };
export const ids = Object.keys(T);

export const G5 = ['tian', 'zhu', 'mi', 'nan', 'wu', 'huo', 'yue', 'fa', 'chang'];
export const G3 = ['zaojun', 'shizun', 'shimu', 'yuan', 'jiang', 'jiao', 'xian'];
export const G1 = ['dao', 'qian', 'dian', 'yin', 'zu'];
export const Q5 = ['jin', 'ran', 'zhong'];
export const Q3 = ['kao', 'li', 'hua', 'you', 'zheng', 'zhang', 'yuanq'];

export const MNEMO = {
  g5: '天諸彌　南五　活月　法長', g3: '灶　師師　元將　教仙', g1: '道前點引祖',
  v: '受真傳　改過　赦罪　十佛', q5: '金　天　中', q3: '考　離化佑正　張袁', s5: '前　點', s6: '早消魔　午不拜　晚真心',
};
// 章名、地點、學什麼
export const CHAPTERS = [
  { id: 1, name: '晨光草原', sect: '明明上帝', star: 1, learn: '作揖、跪，明明上帝十叩首' },
  { id: 2, name: '參天古道', sect: '九五、七三、五一', star: 4, learn: '九位五叩、七位三叩、五位一叩' },
  { id: 3, name: '月下竹院', sect: '愿懺文', star: 4, learn: '四句愿懺文，三、三、十、十' },
  { id: 4, name: '雲海棧道', sect: '叩求', star: 5, learn: '一百叩首、三位五叩、七位三叩' },
  { id: 5, name: '星河石橋', sect: '兩位成道', star: 3, learn: '成道前人、成道點傳師，分清楚各幾叩' },
  { id: 6, name: '晨昏之門', sect: '再叩求、禮畢', star: 4, learn: '早消魔息考、午不拜、晚真心懺悔' },
  { id: 7, name: '終章', sect: '六段連走', star: 6, learn: '從頭到尾沒有提示，計時上英雄榜' },
];

// 開口背：整套口令照順序。k＝叩首；per＝只在早／晚喊
export const SCRIPT = (gender = 'qian') => [
  { s: 1, t: '作揖　跪' }, { s: 1, t: text('mmsd'), k: '十叩首' },
  { s: 2, t: '起　作揖　跪' }, ...G5.map((i) => ({ s: 2, t: text(i), k: '五叩首', m: MNEMO.g5 })), ...G3.map((i) => ({ s: 2, t: text(i), k: '三叩首', m: MNEMO.g3 })), ...G1.map((i) => ({ s: 2, t: text(i), k: '一叩首', m: MNEMO.g1 })),
  { s: 3, t: text('guidu') },
  { s: 3, t: `${text(gender === 'kun' ? 'v1kun' : 'v1qian')}　虔心跪在，明明上帝蓮下，幸受真傳`, k: '三叩首' },
  { s: 3, t: '彌勒祖師妙法無邊，護庇眾生，懺悔佛前，改過自新，同註天盤', k: '三叩首' },
  { s: 3, t: '凡係佛堂顛倒錯亂，望祈祖師赦罪容寬', k: '十叩首' }, { s: 3, t: '南無阿彌十佛天元', k: '十叩首' },
  { s: 4, t: '起　作揖　跪　叩求' }, { s: 4, t: '老中大慈大悲，眾生免劫', k: '一百叩首' },
  ...Q5.map((i) => ({ s: 4, t: text(i), k: '五叩首', m: MNEMO.q5 })), ...Q3.map((i) => ({ s: 4, t: text(i), k: '三叩首', m: MNEMO.q3 })),
  { s: 5, t: '起　作揖　跪' }, { s: 5, t: text('cdqian'), k: '一叩首' }, { s: 5, t: text('cddian'), k: '一叩首' },
  { s: 6, t: '起　作揖　跪　再叩求' }, { s: 6, t: '老中大慈大悲　消魔息考', k: '一百叩首', per: '早' }, { s: 6, t: '老中大慈大悲　真心懺悔', k: '一百叩首', per: '晚' },
  { s: 6, t: '起　作揖　早（午／晚）獻香禮畢　鞠躬' },
];
