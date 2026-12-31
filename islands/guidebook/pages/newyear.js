/* 跨年特輯：節目和時間對過 newyear/show.js、fireworks.js（2026/12/31 的版本）
   演出只到台灣時間 2027/1/3 24:00。過了以後，這兩頁自己換成回顧的說法 */
import { el, nb, pic, page } from './kit.js?v=v261231.10';
export const OVER = () => Date.now() >= Date.UTC(2027, 0, 3, 16) || new URLSearchParams(location.search).get('ny') === 'over';
const SHOW = [['ny-count', '開場', '倒數十秒', '天色暗下來，|霓虹數字從 10 數到 1。'], ['ny-fire', '0:00', '主島煙火', '菊花、牡丹、蓮花、垂柳，|其他島輪流接上。'], ['ny-water', '0:23', '希望島水舞', '29 支水柱跟著配樂跳，|高低都照音樂走。'], ['ny-stage', '0:57', '青春舞台燈光秀', '探照燈從舞台|一路打上夜空。'], ['ny-drone', '1:20', '無人機表演', '300 架小光點排出|2027、道院、夥伴和小船。'], ['ny-final', '2:03', '第二輪煙火', '無人機再排一次 2027，|所有的島一起收尾。']];
export const newyearPages = [
  { id: 'newyear', name: '跨年特輯', make: () => { const over = OVER(); return el(`<article class="page ny1" aria-label="跨年特輯">${pic('ny-poster', [1240, 1860], 620, '105vw', '全真島上空的跨年煙火和 2027', 'bleed')}
    <header><p class="where">跨年特輯</p><h2>${over ? '那三分鐘的夜空' : '群島跨年煙火'}</h2></header>
    <div class="when">${over ? `<p><b>已圓滿落幕</b></p><p>${nb('2026／12／31 到 2027／1／3，|每到整點，全群島一起放煙火。|沒趕上的，翻下一頁看完整節目。')}</p>` : `<p><b>12／31 到 1／3</b></p><p>${nb('打開群島就會開演，|一直開著的話，每到整點再演一場。|1／3 晚上 12 點結束。')}</p><a class="play" href="../" rel="noreferrer">去看煙火</a>`}</div></article>`); } },
  { id: 'newyear-2', name: '跨年節目單', make: (o) => { const over = OVER(); return page(o, 'ny2', '跨年節目單', `<header class="hd"><h2>三分鐘節目單</h2><p class="lead">${nb('數到零的那一刻開始算。|每一段都照配樂編排。')}</p></header>
    <ol class="prog">${SHOW.map(([k, t, n, s]) => `<li>${pic(k, [420, 840], 270, '92vw', n)}<p><time>${t}</time><b>${n}</b></p><span>${nb(s)}</span></li>`).join('')}</ol>
    <p class="hint">${over ? nb('圖都是演出時的實際畫面。') : nb('每場大約三分鐘。|第一次按一下畫面，就會有音樂。')}</p>`); } },
];
