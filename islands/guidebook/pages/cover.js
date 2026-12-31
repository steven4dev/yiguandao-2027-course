/* 封面：內容定稿後，從書裡挑四個亮點放上來（課程、遊戲島、跨年、報名） */
import { el, nb } from './kit.js?v=v261231.10'; import { OVER } from './newyear.js?v=v261231.10'; import { VER } from '../ver.js?v=v261231.10';
const HI = () => [['c1', 'year', '一年九次相聚', '3／27 開班'], ['game', 'xinmo', '八座遊戲島', '攻略全收錄'], ['ny', 'newyear', '跨年煙火', OVER() ? '精彩回顧' : '12／31 到 1／3'], ['dock', 'join', '登船報名', '26 到 45 歲']];
export const cover = () => el(`<article class="page cover nc" aria-label="封面">
  <picture><source media="(orientation:landscape) and (max-height:559px)" srcset="img/cv-land-1480.webp 1480w, img/cv-land-2400.webp 2400w" sizes="100vw"><source media="(orientation:portrait)" srcset="img/cv-tall-840.webp 840w, img/cv-tall-1320.webp 1320w" sizes="105vw"><img class="bleed" data-w="620" srcset="img/cv-book-1240.webp 1240w, img/cv-book-2200.webp 2200w" sizes="620px" src="img/cv-book-1240.webp" alt="從空中看全真群島：全真道院的廣場上站滿夥伴，木橋接到四周的小島" draggable="false"></picture>
  <header class="mast"><p class="issue"><b>2027 全真社青班</b><span>走得進去的招生簡章</span></p><h1>全真群島</h1><p class="sub"><span>完全攻略手冊</span></p></header>
  <div class="ncf"><p class="slo"><small>${nb('如果因為覺得|來佛堂上課很無聊，')}</small><b>${nb('就和我們一起|讓這件事變得有趣，|變得有意義吧')}</b></p>
  <ul class="hi">${HI().map(([k, id, t, s]) => `<li><a href="#${id}" data-page="${id}"><img src="img/hi-${k}-320.webp?v=2" srcset="img/hi-${k}-320.webp?v=2 320w, img/hi-${k}-480.webp?v=2 480w" sizes="160px" alt="" draggable="false"><span><b>${t}</b><i>${s}</i></span></a></li>`).join('')}</ul></div>
  <p class="proof"><span class="ver">${VER}</span></p></article>`);
