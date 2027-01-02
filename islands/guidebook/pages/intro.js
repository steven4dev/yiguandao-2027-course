import { el, nb, pic, isle, page, pageNo, go, tips } from './kit.js?v=v270102.1';
import { AREAS, WIDE, TALL } from '../map-data.js?v=3';
import { cover } from './cover.js?v=v270102.1';
/* 島名不壓在書縫上：這幾座剛好在正中間，名牌往旁邊挪一點 */
const NUDGE = { temple: 3.4, dock: 2.6, truth: -2.2, c5: .7, c9: .8, gate: -.6, p8: -1.1, chef: 1.2 };
const TNUDGE = { p4: -1.4, g6: -2.2 };   // 手機的編號圓點擠在一起的，往旁邊挪一點
/* 每座島翻到哪一頁 */
export const WHERE = { temple: 'what', gate: 'team', dock: 'join', hope: 'hope', yoga: 'after', bottle: 'words', truth: 'words', stage: 'hope', zhongyi: 'far', newisle: 'far', c1: 'six-1', c2: 'six-1', c4: 'six-1', c3: 'six-2', c5: 'fahui', c6: 'six-2', c7: 'six-2', c8: 'six-2', c9: 'xianyi', p2: 'after', p4: 'after', p6: 'after', p8: 'after', g1: 'team', g2: 'team', g4: 'team', g5: 'team-2', g6: 'team-2', g7: 'team-2', g8: 'team-2' };
const star = ['xinmo', 'fuchen', 'touhu', 'chef', 'xuanguan', 'omg', 'jishi', 'puti', 'tongxin', 'zhili', 'rixing'];
const CN = '〇一二三四五六七八九十'.split('').concat('十一', '十二');

/* 翻開第一個跨頁：先回答「全真群島是什麼？」 */
const what1 = () => el(`<article class="page what w1" aria-label="全真群島是什麼">${pic('what', [1240, 2200], 620, '105vw', '全真島：中間是全真道院，廣場上站滿已經登島的夥伴', 'bleed')}
  <div class="say"><p>${nb('如果因為覺得|來佛堂上課很無聊，')}</p><p class="big">${nb('就和我們一起')}</p><p class="big hot">${nb('讓這件事變得有趣，|變得有意義吧')}</p></div></article>`);
const what2 = (o) => page(o, 'what w2', '全真群島是什麼', `<h2>全真群島是什麼？</h2>
  <p class="ans">${nb('它是 2027 全真社青班|<b>走得進去的招生簡章</b>。')}</p>
  <ol class="three">
    <li>${isle('c1', '好玩島', 150, '30vw')}<div><b>一座島，一堂課</b><p>${nb('2027 年九次相聚，|排成九座島。|點開就看得到|日期、主題和講師。')}</p></div></li>
    <li>${isle('xuanguan', '玄關錄島', 150, '30vw')}<div><b>小遊戲，是路上的驚喜</b><p>${nb('不用報名就能玩。|玩著玩著，|就認識了道場和這群夥伴。')}</p></div></li>
    <li>${isle('dock', '渡口島', 150, '30vw')}<div><b>想參加，到渡口島登船</b><p>${nb('填好登島船票就完成預約，|之後會有專人跟你聯繫。')}</p></div></li>
  </ol>
  <div class="quick"><p>${nb('26 到 45 歲|專題課 09:30 到 14:30|桃園龜山 全真道院')}</p><div>${go('year', '看課程年曆', 'play')}${go('join', '怎麼報名', 'play alt')}</div></div>`);

function map(o) {
  const tall = o.tall, P = tall ? TALL : WIDE;
  const p = el(`<article class="page map" aria-label="全島大地圖"><div class="sea"><img class="aerial" alt="" draggable="false" data-w="1240"><div class="pins"></div></div><header class="mhead"><h2>全島大地圖</h2><p>點島名，直接翻到那一頁。</p></header><div class="legend"></div><p class="note">金色的${CN[star.length]}座是遊戲島。廣場上的小人偶是示意。</p></article>`), pins = p.querySelector('.pins'), legend = p.querySelector('.legend'), im = p.querySelector('.aerial');
  if (tall) { im.sizes = 'min(112vw, 83vh)'; im.srcset = 'img/map-tall-1320.webp?v=2 1320w, img/map-tall-1906.webp?v=2 1906w'; } else { im.sizes = '1240px'; im.srcset = 'img/map-wide-1240.webp?v=2 1240w, img/map-wide-2480.webp?v=2 2480w, img/map-wide-4400.webp?v=2 4400w'; }
  let n = 0;
  for (const [title, color, list] of AREAS) {
    const h = document.createElement('h3'), idx = document.createElement('div'); h.textContent = `${title} ${list.length} 座`; h.style.setProperty('--c', color); idx.className = title === '外海' ? 'idx wide' : 'idx'; idx.style.setProperty('--c', color); legend.append(h, idx);
    for (const [k, name] of list) {
      n++; const hit = star.includes(k), to = hit ? k : WHERE[k], b = document.createElement('button'), x = P[k][0] + ((tall ? TNUDGE : NUDGE)[k] || 0); b.className = hit ? 'pin go' : 'pin'; b.style.cssText = `left:${x}%;top:${P[k][1]}%;--c:${color}`; b.dataset.page = to; b.dataset.isle = k;
      b.textContent = tall ? n : name; b.setAttribute('aria-label', `${name}，翻到第 ${pageNo(o, to)} 頁`); pins.append(b);
      if (tall) { const t = document.createElement('button'); t.innerHTML = `<i>${n}</i>${name.replace('真心話冒險島', '真心話島')}`; t.dataset.page = to; if (hit) t.className = 'go'; idx.append(t); }
    }
  }
  return p;
}

const TOC = [[['先認識群島', ['what', 'map', 'start']], ['2027 課程', ['year', 'day', 'six-1', 'join']], ['其他的島', ['words', 'hope', 'after', 'far', 'team', 'badges']]], [['跨年特輯', ['newyear']], ['遊戲島攻略', ['xinmo', 'fuchen', 'touhu', 'chef', 'xuanguan', 'omg', 'jishi', 'puti', 'tongxin', 'zhili', 'rixing']], ['課程裡的小遊戲', ['fahui', 'xianyi']]]];
const toc = (o) => page(o, 'toc', '目錄', `<header class="hd"><h2>目錄</h2></header><div class="cols">${TOC.map((col) => `<div>${col.map(([t, ids]) => `<section><h3>${t}</h3><ol>${ids.map((id) => `<li><button data-page="${id}"><span>${o.pages.find((p) => p.id === id).name}</span><b>${pageNo(o, id)}</b></button></li>`).join('')}</ol></section>`).join('')}</div>`).join('')}</div>`);

const start = (o) => page(o, 'start', '新手登島', `<header class="hd"><p class="where">第一次來，先看這頁</p><h2>新手登島</h2></header>
  <div class="split"><figure class="ph">${pic('home', [424, 640], 220, '52vw', '手機打開全真群島的畫面')}<i style="left:76%;top:10%">1</i><i style="left:27%;top:70%">2</i><i style="left:50%;top:88.5%">3</i></figure>
  <ol class="keys tall"><li><b>右上角六顆按鈕</b><span>${nb('目錄、搜尋、搭乘、|徽章、設定、回起點')}</span></li><li><b>轉一轉、點一點</b><span>${nb('一指旋轉，兩指縮放，|點島看介紹')}</span></li><li><b>時光捲軸</b><span>${nb('換一天，|看看那天的群島')}</span></li></ol></div>
  <section><h3>四種逛法</h3><ol class="ways">${[['慢慢看', '從右上角「目錄」挑一座島'], ['找自己', '按搜尋打名字，|鏡頭會飛到你的小人偶'], ['坐著逛', '搭筋斗雲或熱氣球，繞群島一圈'], ['走著逛', '搭船走走看，上岸用搖桿走路']].map(([b, s], i) => `<li><i>${i + 1}</i><b>${b}</b><span>${nb(s)}</span></li>`).join('')}</ol></section>
  ${tips([['手機先開聲音', '每座島|都有自己的聲音，|點進去才聽得到。'], ['晚上再來一次', '天黑後|燈會亮起來，|島上是另一個樣子。'], ['想留下紀錄', '用 LINE 登入，|換手機|徽章也不會不見。']])}`);

export const introPages = [{ id: 'cover', name: '封面', make: cover }, { id: 'what', name: '全真群島是什麼', make: what1 }, { id: 'what-2', name: '全真群島是什麼', make: what2 }, { id: 'map', name: '全島大地圖', make: map, fold: 1 }, { id: 'map-2', name: '全島大地圖', make: map, fold: 1, cont: 1 }, { id: 'toc', name: '目錄', make: toc }, { id: 'start', name: '新手登島', make: start }];
