/* 課程年曆：日期、主題、講師都照 repo 公開的課程資料（首頁、2027.ics、群島的 COURSES） */
import { nb, pic, isle, page, go, tips } from './kit.js?v=v261231.10';
/* 哪一天：[島, 島名, 月, 日, 名稱, 一句話, 種類] */
export const DAYS = [
  ['c1', '好玩島', 3, 27, '好好玩', '重新找回生活的樂趣', '專題・開班'], ['c2', '好愛島', 4, 24, '好好愛', '喜歡別人之前，先搞懂自己', '專題'], ['c3', '春遊島', 5, 29, '戶外聯誼', '一起出門走走', '聯誼'],
  ['c4', '好賺島', 6, 26, '好好賺', '不一定要有錢，|先學會理財', '專題'], ['c5', '法會島', 8, 28, '新道親法會', '志工陪伴體驗', '法會'], ['c6', '重啟島', 10, 2, '人生重開機', '人生卡關的時候，|你會怎麼辦', '專題'],
  ['c7', '秋遊島', 10, 30, '戶外聯誼', '秋天再走一趟', '聯誼'], ['c8', '走走島', 11, 27, '出去走走', '世界這麼大，|別只活在自己的日常', '專題'], ['c9', '歡樂島', 12, 25, '活成自己喜歡的樣子', '人生不是交作業', '專題・結班']];
const FLOW = [['09:30', '古典瑜伽', '30 分鐘，先把身體打開'], ['10:00', '早午餐', '休息 20 分鐘'], ['10:20', '智慧引路', '10 分鐘，把心靜下來'], ['10:30', '觀點分享', '90 分鐘，這堂課的主題'], ['12:00', '午餐', '吃飯、聊聊天'], ['13:00', '下午活動', '80 分鐘，手作、體驗或料理'], ['14:20', '溫暖結語', '14:30 結束']];
const six = { c1: ['天定 鄭名翔 講師', '迎新聯誼', '', '這天沒有瑜伽，09:00 報到，先開班、認識幹部。'], c2: ['天曉 李寶莉 講師', '藝術氣球', '全真 林鈺蓉 講師', ''], c4: ['全真 楊峰誌 助理', '生命靈數', '全真 朱宸慧 講師', ''], c6: ['全真 何珈貞 講師', 'V・翻轉後的人生', '天曉 林信宏 講師', ''], c8: ['全真 何思諺 講師', '蔬食料理王', '啟化 蘇毓婷 講師', ''], c9: ['全真 鄔明清 講師', '結班聯誼', '', ''] };
const card = (k) => { const d = DAYS.find((x) => x[0] === k), s = six[k]; return `<li>${isle(k, d[1], 172, '92vw')}<div><p class="date"><b>${d[2]}／${d[3]}</b>星期六　${d[1]}</p><h3>${d[4]}</h3><p class="sub">${d[5].replace('|', '')}</p><p>觀點分享　${s[0]}</p><p>下午活動　${s[1]}${s[2] ? `　${s[2]}` : ''}</p>${s[3] ? `<p class="hint">${s[3]}</p>` : ''}</div></li>`; };

const mini = (o, m) => page(o, `mini ${m.key}`, m.name, `
  <header class="hd"><p class="where">${m.where}</p><h2>${m.name}</h2><p class="motto"><span>${m.motto}</span></p></header>
  <div class="split"><figure class="ph">${pic('p-' + m.key, [424, 640], 210, '46vw', m.alt)}</figure><div><p class="lead">${nb(m.lead)}</p>${m.side}<a class="play" href="${m.href}">馬上玩</a>${m.tips}</div></div>${m.html}`);
const fahui = { key: 'fahui', name: '法會小天使', where: '法會島　8／28', motto: '照顧第一次來的新朋友', alt: '法會小天使實際畫面', href: '../../game/fahui-angel-25d.html?v=2', lead: '法會這天，|你是小天使。|誰頭上冒出泡泡，|就走過去幫他。',
  side: `<ul class="dl"><li><b>一局</b>約 3 分鐘，三個時段</li><li><b>挑戰</b>有時間條，最高五顆星</li><li><b>輕鬆</b>不限時，慢慢照顧</li></ul>`,
  html: `<section><h3>泡泡對照表</h3><ol class="bub">${[['口渴', '紙杯＋溫水'], ['胃不舒服', '紙杯＋熱水'], ['想喝拿鐵', '美式＋鮮奶'], ['想睡覺', '美式或咖啡糖'], ['覺得冷', '備品區的薄外套'], ['抄重點', '文具櫃的筆記本'], ['沒吃早餐', '煎餃兩顆'], ['找座位', '帶到發亮的空椅子'], ['有點緊張', '站在旁邊陪兩秒']].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol></section>`,
  tips: tips([['備品區每段都會鎖', '先找戴橘色帽子的|總務組學長拿鑰匙，|紙杯和外套才拿得到。'], ['看看角落', '有一位朋友|不會冒泡泡，|要主動走近|才會發現。']]) };
const xianyi = { key: 'xianyi', name: '褪下仙衣', where: '歡樂島　12／25', motto: '八十億分之一', alt: '褪下仙衣實際畫面', href: '../../game/xianyi.html?v=6', lead: '下凡抽籤，走完一生。|名利帶不走，|這一生，|你帶走了什麼？',
  side: `<ul class="dl"><li><b>時間</b>約 12 分鐘，可以暫停</li><li><b>速度</b>0.5 到 8 倍，自己調</li><li><b>紀錄</b>只存在你的手機</li></ul>`,
  html: `<section><h3>六個章節，就是六場專題</h3><ol class="chap">${['c1', 'c2', 'c4', 'c6', 'c8', 'c9'].map((k) => { const d = DAYS.find((x) => x[0] === k); return `<li><b>${d[2]}／${d[3]}</b><span>${d[4]}</span></li>`; }).join('')}</ol><p class="hint">上課前先玩一輪，上課時會想起自己選過什麼。</p></section>`,
  tips: tips([['不用急著選對', '每次抽到的人生|都不一樣，|沒有標準答案。'], ['結局先不說', '請親自|下凡走一趟，|再跟朋友聊聊|你帶走了什麼。']]) };

const KIND = { 專題: 'k1', 聯誼: 'k2', 法會: 'k3' };
export const coursePages = [
  { id: 'fahui', name: '法會小天使', make: (o) => mini(o, fahui) }, { id: 'xianyi', name: '褪下仙衣', make: (o) => mini(o, xianyi) },
  { id: 'year', name: '課程年曆', make: (o) => page(o, 'cal', '課程年曆', `
    <header class="hd"><p class="where">2027 全真社青班</p><h2>一年九次相聚</h2><p class="lead">${nb('六場專題、|兩次戶外聯誼、|一場新道親法會，|都在星期六。')}</p></header>
    <ol class="days">${DAYS.map(([k, isl, m, d, t, s, kd]) => `<li class="${KIND[kd.slice(0, 2)]}">${pic('s-' + k, [150, 300], 96, '24vw', isl)}<p class="date"><b>${m}<i>／</i>${d}</b><small>${isl}</small></p><div><h3>${t}</h3><p>${nb(s)}</p></div><em>${kd}</em></li>`).join('')}</ol>`) },
  { id: 'day', name: '怎麼上課、怎麼報名', make: (o) => page(o, 'cal day', '怎麼上課、怎麼報名', `
    <section><h2>專題這天怎麼過</h2><ol class="flow-day">${FLOW.map(([t, b, s]) => `<li><time>${t}</time><b>${b}</b><span>${s}</span></li>`).join('')}</ol><p class="hint">3／27 是開班日，09:00 報到，早上先開班、認識幹部。</p></section>
    <section class="info"><h2>簡章速讀</h2><dl><dt>適合誰</dt><dd>${nb('26 到 45 歲，|想認識自己、|也想交朋友的你')}</dd><dt>時間</dt><dd>專題課 09:30 到 14:30</dd><dt>地點</dt><dd>全真道院<br>桃園市龜山區萬壽路 789 號</dd><dt>聯誼、法會</dt><dd>${nb('時間和集合地點，|請問你的講師或介紹人')}</dd><dt>怎麼報名</dt><dd>到渡口島填一張登島船票</dd></dl>${go('join', '看報名怎麼填', 'play')}</section>`) },
  { id: 'six-1', name: '六場專題', make: (o) => page(o, 'cal six-p', '六場專題（上）', `<header class="hd"><h2>六場專題</h2><p class="lead">${nb('早上聊一個|你我都會遇到的生活關卡，|下午動手玩。')}</p></header><ol class="six-l">${['c1', 'c2', 'c4'].map(card).join('')}</ol>`) },
  { id: 'six-2', name: '六場專題', make: (o) => page(o, 'cal six-p', '六場專題（下）', `<ol class="six-l">${['c6', 'c8', 'c9'].map(card).join('')}</ol><section class="trio"><h3>還有三次，不坐在教室裡</h3><ul>${[['c3', '5／29', '春季戶外聯誼'], ['c5', '8／28', '新道親法會'], ['c7', '10／30', '秋季戶外聯誼']].map(([k, d, t]) => `<li>${isle(k, t, 176, '30vw')}<b>${d}</b><span>${t}</span></li>`).join('')}</ul></section>`) },
];
