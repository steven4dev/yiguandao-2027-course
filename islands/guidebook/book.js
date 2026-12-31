/* 翻書的骨架：頁面內容在 pages.js 和 pages/*.js，這裡只管怎麼翻、哪幾頁要先準備好
   書（電腦、平板橫拿）：左右兩頁、一張一張翻；一次一頁（手機、平板直拿）：左右滑，頁內可以上下捲 */
import { PAGES, VER } from './pages.js?v=v261231.10';
const $ = (id) => document.getElementById(id), strip = $('strip'), book = $('book'), spread = $('spread'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const N = PAGES.length, END = N / 2, NEAR = { book: 1, strip: 2 };   // 只準備前後各一次翻頁的內容，圖也就只載入附近的
document.documentElement.dataset.ver = VER;

/* 手機上，摺頁（cont）不重複：兩頁合成一頁 */
const SOLO = PAGES.map((p, i) => i).filter((i) => !PAGES[i].cont), soloOf = (i) => SOLO.indexOf(PAGES[i].cont ? i - 1 : i);
const idAt = (h) => Math.max(0, PAGES.findIndex((p) => p.id === h));
let mode = '', page = idAt(location.hash.slice(1)), slots = [], leaves = [], view = 0, busy = 0;
const viewOf = (p) => Math.ceil(p / 2), scaleOf = () => Math.min((innerWidth - 128) / 1240, (innerHeight - 24) / 800);

function fill(i, on) {   // 第 i 頁：需要時才把內容放進去，離遠了就收掉
  const s = slots[i]; if (!s || !!s.firstChild === on) return;
  if (!on) return s.replaceChildren();
  s.append(PAGES[i].make({ tall: mode === 'strip', no: i, pages: PAGES })); if (mode === 'book') sizes(s);
}
const sizes = (el) => { const k = scaleOf(); el.querySelectorAll('img[data-w]').forEach((i) => { i.sizes = Math.ceil(i.dataset.w * k) + 'px'; }); };   // 書會放大縮小，圖照放大後的寬度挑大小
function near() {
  if (mode === 'strip') { const at = soloOf(page); SOLO.forEach((i, k) => fill(i, Math.abs(k - at) <= NEAR.strip)); }
  else { slots.forEach((s, i) => fill(i, Math.abs(viewOf(i) - view) <= NEAR.book)); leaves.forEach((l, i) => { l.hidden = i < view - 2 || i > view + 1; }); }
}

function build() {
  const want = innerWidth > innerHeight && scaleOf() >= 0.68 ? 'book' : 'strip';
  if (want !== mode) {
    mode = want; document.body.classList.toggle('book', mode === 'book'); book.hidden = mode !== 'book'; strip.hidden = mode === 'book'; strip.replaceChildren(); spread.replaceChildren(); leaves = [];
    slots = PAGES.map((p, i) => { const d = document.createElement('div'); d.className = 'slot'; d.dataset.id = p.id; return d; });
    if (mode === 'strip') strip.append(...SOLO.map((i) => slots[i]));
    else {
      const shade = document.createElement('div'); shade.id = 'shade'; spread.append(shade);   // 整本書的影子只有一片，不然右頁的影子會蓋到左頁
      leaves = Array.from({ length: END }, (_, i) => { const l = document.createElement('div'); l.className = 'leaf'; for (const k of [0, 1]) { const f = document.createElement('div'); f.className = 'face' + (k ? ' back' : '') + (i + k === 0 || i * 2 + k === N - 1 ? ' cv' : '') + (PAGES[i * 2 + k].fold ? ' fold' : ''); f.append(slots[i * 2 + k]); l.append(f); } spread.append(l); return l; });
      view = viewOf(page); lay(true);
    }
  }
  if (mode === 'book') { book.style.zoom = scaleOf(); sizes(spread); }   // 用 zoom 不用 scale，字才不會糊
  document.body.classList.add('still'); show(page, true); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('still')));
}
function lay(order) {   // 每張紙翻到哪一邊；order：照順序疊好
  leaves.forEach((l, i) => { l.classList.toggle('on', i < view); if (order) l.style.zIndex = i < view ? i + 1 : 2 * END - i; [...l.children].forEach((f, k) => { f.inert = !(k ? i === view - 1 : i === view); }); });
  spread.style.transform = `translateX(${view === 0 ? -25 : view === END ? 25 : 0}%)`; $('shade').style.inset = view === 0 ? '0 0 0 50%' : view === END ? '0 50% 0 0' : '0';
}
function paint() {
  const at = mode === 'book' ? view : soloOf(page), end = mode === 'book' ? END : SOLO.length - 1, P = PAGES[page];
  document.querySelectorAll('#prev,[data-go=prev]').forEach((b) => { b.disabled = at === 0; }); document.querySelectorAll('#next,[data-go=next]').forEach((b) => { b.disabled = at === end; });
  $('where').textContent = P.name; $('num').textContent = `${page + 1}／${N}`; $('live').textContent = `${P.name}`;
  history.replaceState(null, '', page ? '#' + P.id : location.pathname + location.search);
}
function show(p, now) {
  p = Math.max(0, Math.min(N - 1, p));
  if (mode === 'strip') {
    if (PAGES[p].cont) p--; const far = Math.abs(soloOf(p) - soloOf(page)) > 1; page = p; near(); const x = soloOf(page) * strip.clientWidth, jump = now || far || calm.matches;
    if (jump) { strip.style.scrollSnapType = 'none'; strip.scrollTo({ left: x, behavior: 'instant' }); requestAnimationFrame(() => { strip.style.scrollSnapType = ''; }); } else strip.scrollTo({ left: x, behavior: 'smooth' });
    if (!now) slots[page].scrollTop = 0;
  } else {
    const was = view, to = viewOf(p); page = p; clearTimeout(busy);
    if (!now && !calm.matches && to !== was) {
      const d = Math.sign(to - was);
      if (Math.abs(to - was) > 1) { document.body.classList.add('still'); view = to - d; lay(true); near(); void spread.offsetWidth; document.body.classList.remove('still'); }   // 跳很遠：先到隔壁，再翻最後一張
      view = to; near(); const l = leaves[d > 0 ? view - 1 : view]; l.hidden = false; l.style.zIndex = 3 * END; lay(false); busy = setTimeout(() => { lay(true); near(); }, 820);
    } else { view = to; lay(true); near(); }
  }
  paint();
}
const step = (d) => { if (mode === 'book') { const v = Math.max(0, Math.min(END, view + d)); if (v !== view) show(v ? v * 2 - 1 : 0); } else { const k = Math.max(0, Math.min(SOLO.length - 1, soloOf(page) + d)); show(SOLO[k]); } };
let sc = 0; strip.addEventListener('scroll', () => { if (mode !== 'strip') return; clearTimeout(sc); sc = setTimeout(() => { const p = SOLO[Math.round(strip.scrollLeft / strip.clientWidth)]; if (mode === 'strip' && p !== undefined && p !== page) { page = p; near(); paint(); } }, 110); }, { passive: true });

/* ── 操作 ── */
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-page]');
  if (go) { e.preventDefault(); return show(idAt(go.dataset.page)); }
  if (e.target.closest('#prev,[data-go=prev]')) return step(-1); if (e.target.closest('#next,[data-go=next]')) return step(1);
  if (mode === 'book' && !e.target.closest('a,button')) { const f = e.target.closest('.face'); if (f) step(f.classList.contains('back') ? -1 : 1); }   // 點書頁：左頁往回、右頁往後
});
addEventListener('keydown', (e) => { const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); step(d); } else if (e.key === 'Home') show(0); else if (e.key === 'End') show(N - 1); });
let sx = null; addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
let lt = 0; addEventListener('touchend', (e) => {
  if (mode === 'book' && sx != null) { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); }
  const n = Date.now(); if (n - lt < 320 && !e.target.closest('a,button')) e.preventDefault(); lt = n;   // 點兩下不放大網頁
}, { passive: false });
addEventListener('contextmenu', (e) => { if (e.target.closest('img')) e.preventDefault(); });
addEventListener('hashchange', () => { const p = idAt(location.hash.slice(1)); if (p !== page) show(p); });
addEventListener('resize', build); build();
document.documentElement.dataset.ready = '1';
