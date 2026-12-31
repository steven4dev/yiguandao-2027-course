import { WEPS, MOBS, ULTS } from './data.js?v=1';
import { AREAS, WIDE, TALL } from './map-data.js?v=2';
const VER = 'v261231.2', LAST = 3, $ = (id) => document.getElementById(id), tpl = (id) => $(id).content.firstElementChild.cloneNode(true);
const FOLIO = ['', '02－03', '04', '05'], HASH = ['', 'map', 'xinmo', 'guide'];
const strip = $('strip'), book = $('book'), spread = $('spread'), calm = matchMedia('(prefers-reduced-motion: reduce)');

// 島名不壓在書縫上：這幾座剛好在正中間，名牌往旁邊挪一點
const NUDGE = { temple: 3.4, dock: 2.6, truth: -2.2, c5: .7, c9: .8, gate: -.6 };

/* ── 內容 ── */
function cover() { const p = tpl('t-cover'); p.querySelector('.ver').textContent = VER; return p; }
function map(tall) {
  const p = tpl('t-map'), P = tall ? TALL : WIDE, pins = p.querySelector('.pins'), legend = p.querySelector('.legend'); let n = 0;
  const im = p.querySelector('.aerial'); im.dataset.w = 1240; if (tall) { im.sizes = 'min(112vw, 83vh)'; im.srcset = 'img/map-tall-1320.webp 1320w, img/map-tall-1906.webp 1906w'; } else { im.sizes = '1240px'; im.srcset = 'img/map-wide-1240.webp 1240w, img/map-wide-2480.webp 2480w, img/map-wide-4400.webp 4400w'; }
  for (const [title, color, list] of AREAS) {
    const h = document.createElement('h3'), idx = document.createElement('div'); h.textContent = `${title} ${list.length} 座`; h.style.setProperty('--c', color); idx.className = title === '外海' ? 'idx wide' : 'idx'; idx.style.setProperty('--c', color); legend.append(h, idx);
    for (const [k, name] of list) {
      n++; const go = k === 'xinmo', b = document.createElement('button'), [x, y] = [P[k][0] + (tall ? 0 : NUDGE[k] || 0), P[k][1]]; b.className = go ? 'pin go' : 'pin'; b.style.cssText = `left:${x}%;top:${y}%;--c:${color}`; b.dataset.isle = k; b.dataset.name = name;
      b.innerHTML = go ? `${name}<small>P.04</small>` : tall ? n : name; b.setAttribute('aria-label', go ? `${name}，翻到第 4 頁` : `${name}，整本再收錄`); if (go) b.dataset.page = 2; pins.append(b);
      if (tall) { const t = document.createElement('button'); t.innerHTML = `<i>${n}</i>${name.replace('真心話冒險島', '真心話島')}`; t.dataset.isle = k; t.dataset.name = name; if (go) { t.className = 'go'; t.dataset.page = 2; t.insertAdjacentHTML('beforeend', ' <small>P.04</small>'); } idx.append(t); }
    }
  }
  return p;
}
function left() {
  const p = tpl('t-xl'); p.querySelector('.mobs').innerHTML = MOBS.map(([k, n, t, d]) => `<li><img src="img/m-${k}.webp" alt="${n}" draggable="false"><time>${t}</time>${n.length > 1 ? n : n + '魔'}<br>${d}</li>`).join('');
  p.querySelector('.folio').textContent = `${FOLIO[2]}　心魔島`; return p;
}
function right() {
  const p = tpl('t-xr');
  p.querySelector('.wep').innerHTML = WEPS.map(([z, n, d, ic, pn, en, ed, c]) => `<li style="--c:${c}"><span class="z">${z}</span><span class="n"><b>${n}</b><small>${d}</small></span><span class="p">＋${ic} ${pn}</span><span class="e"><b>${en}</b><small>${ed}</small></span></li>`).join('');
  p.querySelector('.ult').innerHTML = ULTS.map(([z, a, n, d, c], i) => `<li style="--c:${c}"><img src="img/ult-${i}.webp" alt="${a}的大招畫面：${n}" draggable="false"><b>${a}</b>${n}<br>${d.map((x) => `<i>${x}</i>`).join('')}</li>`).join('');
  p.querySelector('.folio').textContent = `十分鐘攻略　${FOLIO[3]}`; return p;
}

/* ── 兩種翻法：mode = 'book'（左右兩頁）或 'strip'（一次一頁） ── */
let mode = '', page = Math.max(0, HASH.indexOf(location.hash.slice(1))), leaves = [], view = 0, busy = 0;
const viewOf = (p) => (p === 0 ? 0 : p === 1 ? 1 : 2), scaleOf = () => Math.min((innerWidth - 128) / 1240, (innerHeight - 24) / 800);
const face = (cls, el) => { const f = document.createElement('div'); f.className = 'face ' + cls; f.append(el); return f; };
function build() {
  const want = innerWidth > innerHeight && scaleOf() >= 0.68 ? 'book' : 'strip';
  if (want !== mode) {
    mode = want; document.body.classList.toggle('book', mode === 'book'); book.hidden = mode !== 'book'; strip.hidden = mode === 'book'; strip.replaceChildren(); spread.replaceChildren(); leaves = [];
    if (mode === 'strip') strip.append(cover(), map(true), left(), right());
    else {
      leaves = [['cv', cover(), map()], ['', map(), left()], ['', right(), null]].map(([c, a, b]) => { const l = document.createElement('div'); l.className = 'leaf'; l.append(face(c, a)); if (b) l.append(face('back', b)); spread.append(l); return l; }); const s = document.createElement('div'); s.id = 'shade'; spread.prepend(s);
    }
  }
  if (mode === 'book') { const k = scaleOf(); book.style.zoom = k; book.querySelectorAll('img[data-w]').forEach((i) => { i.sizes = Math.ceil(i.dataset.w * k) + 'px'; }); }   // 用 zoom 不用 scale，字才不會糊；圖照放大後的寬度挑大小
  document.body.classList.add('still'); show(page, true); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('still')));
}
function paint() {
  document.querySelectorAll('#tabs button').forEach((b) => { +b.dataset.page === page ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  const at = mode === 'book' ? view : page, end = mode === 'book' ? 2 : LAST;
  document.querySelectorAll('#prev,[data-go=prev]').forEach((b) => { b.disabled = at === 0; }); document.querySelectorAll('#next,[data-go=next]').forEach((b) => { b.disabled = at === end; });
  history.replaceState(null, '', page ? '#' + HASH[page] : location.pathname + location.search);
}
function show(p, now) {
  page = Math.max(0, Math.min(LAST, p));
  if (mode === 'strip') { const x = page * strip.clientWidth; now ? (strip.style.scrollSnapType = 'none', strip.scrollTo({ left: x, behavior: 'instant' }), requestAnimationFrame(() => { strip.style.scrollSnapType = ''; })) : strip.scrollTo({ left: x, behavior: calm.matches ? 'instant' : 'smooth' }); }
  else {
    const was = view; view = viewOf(page); spread.style.transform = `translateX(${view ? 0 : -25}%)`; $('shade').style.inset = view ? '0' : '0 0 0 50%';
    const order = () => leaves.forEach((l, i) => { l.style.zIndex = i < view ? i + 1 : 10 - i; });
    // 翻的那幾張先疊到最上面，翻完再照順序放回去
    leaves.forEach((l, i) => { const on = i < view; if (on !== l.classList.contains('on')) l.style.zIndex = on ? 30 - i : 20 + i; l.classList.toggle('on', on); });
    leaves.forEach((l, i) => [...l.children].forEach((f, k) => { f.inert = !(k ? i === view - 1 : i === view); }));
    clearTimeout(busy); if (now || was === view || calm.matches) order(); else busy = setTimeout(order, 820);
  }
  paint();
}
const step = (d) => show(mode === 'book' ? [0, 1, 2][Math.max(0, Math.min(2, view + d))] : page + d);
let sc = 0; strip.addEventListener('scroll', () => { clearTimeout(sc); sc = setTimeout(() => { const p = Math.round(strip.scrollLeft / strip.clientWidth); if (p !== page && mode === 'strip') { page = p; paint(); } }, 90); }, { passive: true });

/* ── 操作 ── */
let tt = 0; const toast = (s) => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 1600); };
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-page]'), isle = e.target.closest('[data-isle]');
  if (go) { e.preventDefault(); return show(+go.dataset.page); }
  if (isle) return toast(`${isle.dataset.name}，整本再收錄`);
  if (e.target.closest('#prev,[data-go=prev]')) return step(-1); if (e.target.closest('#next,[data-go=next]')) return step(1);
  if (mode === 'book' && !e.target.closest('a,button')) { const f = e.target.closest('.face'); if (f) step(f.classList.contains('back') ? -1 : 1); }   // 點書頁：左頁往回、右頁往後
});
addEventListener('keydown', (e) => { const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); step(d); } else if (e.key === 'Home') show(0); else if (e.key === 'End') show(LAST); });
let sx = null; addEventListener('touchstart', (e) => { sx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
let lt = 0; addEventListener('touchend', (e) => {
  if (mode === 'book' && sx != null) { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1); }
  const n = Date.now(); if (n - lt < 320 && !e.target.closest('a,button')) e.preventDefault(); lt = n;   // 點兩下不放大網頁
}, { passive: false });
addEventListener('contextmenu', (e) => { if (e.target.closest('img')) e.preventDefault(); });
addEventListener('hashchange', () => { const p = HASH.indexOf(location.hash.slice(1)); if (p >= 0 && p !== page) show(p); });
addEventListener('resize', build); build();
document.documentElement.dataset.ready = '1';
