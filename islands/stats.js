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
