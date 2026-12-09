/* 造訪統計（跟全真群島同一套 GoatCounter，網站代號 quanzhen-islands）：不用 Cookie、不追蹤個人。
   給島上的獨立頁面（遊戲、報名頁）共用：在 <head> 加一行 <script src="…/islands/stats.js" async></script> 就會記一筆瀏覽人次。
   只在正式網站計算：本機測試、測試參數（?bot ?god ?t=）、在別的網址開都不算；
   自己不想被算進去，用手機打開一次群島 islands/#toggle-goatcounter。 */
(function () {
  var Q = new URLSearchParams(location.search);
  if (location.hostname !== 'steven4dev.github.io' || Q.has('bot') || Q.has('god') || (+Q.get('t') || 0) > 0) return;
  var sc = document.createElement('script');
  sc.async = true; sc.src = 'https://gc.zgo.at/count.js';
  sc.dataset.goatcounter = 'https://quanzhen-islands.goatcounter.com/count';
  document.head.appendChild(sc);
})();

/* 累計人次（選用）：script 標籤加 data-hits="頁面代號" data-label="顯示名稱"，再用 data-after（接在某元素後面）或 data-into（放進某元素最後面）指定位置。
   Hits（hits.sh）計數小圖，每打開一次加 1，顯示的數字從 100 起跳（真實人次 + 100）；只在正式網站計算，圖載不到就整行不顯示。 */
(function () {
  var me = document.currentScript;
  if (!me || !me.dataset.hits) return;
  var Q = new URLSearchParams(location.search);
  if (location.hostname !== 'steven4dev.github.io' || Q.has('bot') || Q.has('god') || (+Q.get('t') || 0) > 0) return;
  var d = me.dataset;
  function put() {
    var el = document.querySelector(d.after || d.into);
    if (!el) return;
    var p = document.createElement('p'), im = new Image();
    p.hidden = true;
    p.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:6px;margin:6px 0 0;font-size:12px;opacity:.75;color:inherit';
    p.appendChild(document.createTextNode('👣 已經有 '));
    im.alt = '累計人次'; im.height = 16; im.style.cssText = 'height:16px;border-radius:4px';
    p.appendChild(im);
    p.appendChild(document.createTextNode(' 來玩過' + (d.label || '')));
    im.onload = function () { p.hidden = false; };
    im.src = 'https://hits.sh/steven4dev.github.io/yiguandao-2027-course/islands/' + d.hits + '.svg?style=flat-square&label=%E4%BA%BA%E6%AC%A1&color=d9a43a&labelColor=3a3f5a&extraCount=100';
    if (d.after) el.insertAdjacentElement('afterend', p); else el.appendChild(p);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
