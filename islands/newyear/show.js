/* 全真群島・新年煙火秀的總指揮
   Steven 12/31：「任何時刻進來……讓他暗下來，然後進行倒數，畫面正中間要一個 10 9 8 7 的倒數，類似跨年晚會的大螢幕……時間到以後各島就會開始釋放煙火」
                「連續這幾天只要在整點時刻的時候有表演秀就好了」「我希望有無人機表演秀，也有煙火秀」
                「不用設置略過，倒是可以在煙火結束後……設計一個引導玩家跟引導報名」
   一場＝天色暗下來（約 2 秒）→ 大大的數字倒數 10 秒 → 各島齊放 → 主島煙火 → 無人機 → 一起收尾 → 小船飛向夜空 → 天色慢慢亮回來 → 開場那一次，最後跳出引導小卡。約 55 秒。
   開場：打開頁面、畫面順了就演；從小遊戲或走走看回來、按上一頁、從分享連結直接去某座島的人不演（在 index.html 的頁首決定，window.__nyOpen）。
   整點：頁面一直開著的人，整點再看一場；正在寫信、看資訊卡、搭乘或搜尋時不打擾；4 分鐘內剛看過也不重演。
   日期：台灣時間 2026/12/31 00:00 到 2027/1/3 24:00；過了就什麼都不做。
   網址（測試用）：?ny=1 不看日期｜?ny=hour 不演開場，打開 25 秒後當成整點｜?ny=0 整個關掉。 */
import { createFireworks, VER } from './fireworks.js?v=v261231.3';
export { VER };
const FROM = Date.UTC(2026, 11, 30, 16), TO = Date.UTC(2027, 0, 3, 16);   // 台灣時間換成 UTC
const NEWYEAR = Date.UTC(2026, 11, 31, 16), GAP = 4 * 60000, COUNT = 10;

export function createShow(K) {
  const { camera, target, reduceMotion: soft, SND, ping } = K, $ = (id) => document.getElementById(id), root = document.documentElement;
  const q = new URLSearchParams(location.search).get('ny'), forced = q === '1' || q === 'hour';
  const inDates = (ms) => q !== '0' && (forced || (ms >= FROM && ms < TO));
  const F = createFireworks({ ...K, soft });
  const S = { on: false, phase: '', t: 0, dark: false, k: 0, zeroAt: 0, last: -1e12, touched: false, n: -1, q: [], end: 0 };
  let opening = !!window.__nyOpen && inDates(Date.now()), hourAt = q === 'hour' ? performance.now() + 25000 : 0, lastHour = 0;

  /* ---------- 倒數：大大的數字直接浮在夜空裡，沒有外框（Steven 12/31：「倒數不要有外框，感覺很像一個視窗」）。數字是一顆一顆的燈排成的，跟無人機、煙火同一種感覺 ---------- */
  const ui = document.createElement('div'); ui.id = 'nyShow';
  ui.innerHTML = '<div class="ny-wall" aria-hidden="true"><p class="ny-top"></p><canvas></canvas></div><p class="ny-say" role="status" aria-live="polite"></p>';
  document.body.appendChild(ui);
  const wall = ui.querySelector('.ny-wall'), cv = ui.querySelector('canvas'), top = ui.querySelector('.ny-top'), say = ui.querySelector('.ny-say'), g = cv.getContext('2d');
  const mask = document.createElement('canvas'), mg = mask.getContext('2d', { willReadFrequently: true });
  let led = null;
  function fit() {
    const W = innerWidth, H = innerHeight, tall = H > W, w = Math.round(tall ? W : Math.min(W, H * 1.5)), h = Math.round(tall ? W * 0.86 : H * (H < 500 ? 0.74 : 0.66)), dpr = Math.min(devicePixelRatio || 1, 2), p = tall ? W / 62 : h / 44, cols = Math.floor(w / p), rows = Math.floor(h / p);
    cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; mask.width = cols; mask.height = rows;
    const dot = (a, b, c) => { const e = document.createElement('canvas'), s = Math.ceil(p * dpr * 3.4); e.width = e.height = s; const x = e.getContext('2d'), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, a); gr.addColorStop(0.19, b); gr.addColorStop(0.25, c); gr.addColorStop(1, 'rgba(255,120,20,0)'); x.fillStyle = gr; x.fillRect(0, 0, s, s); return e; };
    led = { p: p * dpr, cols, rows, gold: [dot('#fff6d8', '#ffe08c', 'rgba(255,190,80,0.2)'), dot('#ffedb4', '#ffc648', 'rgba(255,160,40,0.2)'), dot('#ffdc8c', '#ff9f2e', 'rgba(255,120,30,0.2)')], hot: dot('#ffffff', '#ffe9a8', 'rgba(255,200,90,0.34)'), txt: '' };
  }
  function glyph(txt) {   // 字先寫在很小的畫布上，一格就是一顆燈
    const { cols, rows } = led; mg.clearRect(0, 0, cols, rows); mg.fillStyle = '#fff'; mg.textAlign = 'center'; mg.textBaseline = 'alphabetic';
    const font = (s) => `900 ${s}px "Arial Black", "Avenir-Black", "Helvetica Neue", Arial, sans-serif`; let s = rows * 1.12; mg.font = font(s); const m = mg.measureText(txt), w = m.width, k = Math.min(1, (cols - 8) / w), hh = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * k, k2 = Math.min(1, (rows - 6) / hh) * k;
    mg.font = font(s * k2); const m2 = mg.measureText(txt); mg.fillText(txt, cols / 2, rows / 2 + (m2.actualBoundingBoxAscent - m2.actualBoundingBoxDescent) / 2); const d = mg.getImageData(0, 0, cols, rows).data; led.on = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (d[(y * cols + x) * 4 + 3] > 120) led.on.push([x + 0.5, y + 0.5, Math.random() * 6.3]); led.txt = txt;
  }
  function draw(txt, u) {   // u：這個數字出現多久（秒）。一出來亮一下、微微放大，快換下一個時往外散開淡掉
    if (!led) fit(); if (led.txt !== txt) glyph(txt); const { p, on } = led, H = led.hot.width / 2, y0 = Math.min(...on.map((o) => o[1])), yh = Math.max(1, Math.max(...on.map((o) => o[1])) - y0), cx = cv.width / 2, cy = cv.height / 2; g.clearRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
    const long = txt.length > 2, inn = soft ? 1 : 1 - Math.pow(1 - Math.min(1, u / 0.2), 3), out = soft || long ? 0 : Math.max(0, (u - 0.72) / 0.28), z = soft ? 1 : 0.86 + 0.14 * inn + out * 0.1, flash = soft ? 0 : Math.max(0, 1 - u / 0.45);
    g.globalAlpha = inn * (1 - out * out);
    for (const [x, y, r] of on) { const X = (x * p - cx) * z + cx + Math.sin(r) * out * p * 2.4, Y = (y * p - cy) * z + cy + Math.cos(r) * out * p * 2.4; g.drawImage(flash > 0.3 ? led.hot : led.gold[Math.min(2, Math.floor(((y - y0) / yh) * 2.4 + ((r * 7) % 1) * 0.6))], X - H, Y - H); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  addEventListener('resize', () => { led = null; S.n = -1; });

  /* ---------- 聲音：每秒一聲輕輕的提示，跟著「音效」開關；沒點過畫面就沒有聲音，畫面照樣演 ---------- */
  const beep = (f, v, d) => { if (F.sound.playing) return;   /* 配樂裡已經有每秒一記的鼓 */ if (SND.ctx && SND.sfx && SND.ctx.state === 'running' && !document.hidden) ping(SND.ctx.currentTime + 0.02, F.sound.out(), f, v * 2, d); };

  /* 還沒有聲音時，演出中的提示放大、寫清楚；演完還給群島原本那一句 */
  const tip = $('soundHint'), tipWas = tip ? tip.textContent : ''; let tipOn = false;
  function hint() { const v = S.on && S.phase !== 'out'; if (!tip || v === tipOn) return; tipOn = v; tip.textContent = v ? '🔊 點一下，打開煙火聲和音樂' : tipWas; }
  /* ---------- 會不會打擾到人 ---------- */
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const busy = () => K.busy() || [...document.querySelectorAll('[role=dialog]:not([hidden])')].some((e) => !ui.contains(e) && shown(e)) || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');

  function start(zeroIn = 0, first = false) {   // zeroIn：整點那場，幾秒後要剛好數到零
    if (S.on && S.phase !== 'out') return; S.on = true; S.first = first; S.phase = 'dim'; guide.hide(); S.t = 0; S.touched = false; S.q = []; S.n = -1; S.dimFor = zeroIn ? Math.max(0.6, zeroIn - COUNT) : K.night() > 0.7 ? 1 : 2.2; S.dark = true; S.home = K.pose(); led = null;
    root.classList.add('ny-show'); ui.className = 'on'; wall.className = 'ny-wall'; S.eve = Date.now() < NEWYEAR; top.textContent = S.eve ? '一起倒數，迎接 2027' : '一起倒數，新年快樂';   /* 開演那一刻還在 12/31，就說迎接 2027 */ say.textContent = '新年煙火秀，倒數 10 秒'; K.quiet(); K.updateSky(); K.measureFree(); F.sound.load();
    const v = view(); if (!soft) K.flyTo(v.t, v.p, Math.min(2.6, S.dimFor + 0.8)); F.begin();
  }
  /* 看秀的鏡頭：壓低一點、抬頭一點，全真島上空留給煙火；方位跟原本打開群島時一樣 */
  function view() {
    const tall = innerWidth < innerHeight, h = K.home, az = Math.atan2(h.pos.x - h.target.x, h.pos.z - h.target.z), el = ((tall ? 21 : 15) * Math.PI) / 180, d = tall ? 440 : 226, t = h.target.clone(); t.y = tall ? 33 : 22;
    const p = t.clone(); p.x += Math.sin(az) * Math.cos(el) * d; p.z += Math.cos(az) * Math.cos(el) * d; p.y += Math.sin(el) * d; return { t, p };
  }
  const at = (t, f) => S.q.push([t, f]);
  function zero() {
    S.phase = 'go'; S.t = 0; top.textContent = S.eve ? '新年快樂' : '歡迎來到新的一年'; say.textContent = '煙火秀開始'; S.n = '2027'; S.nAt = 0; wall.classList.add('party'); beep(1047, 0.06, 1.2); beep(1319, 0.04, 1.2);
    S.end = F.script(at); at(2.3, () => wall.classList.add('off'));
  }
  function stop(fast) {   // fast：頁面切走、有別的事要忙，提早收掉
    if (!S.on || S.phase === 'out') return; S.phase = 'out'; S.cut = !!fast; S.t = 0; S.q = []; S.dark = false; F.finish(fast); wall.classList.add('off'); ui.classList.remove('on'); root.classList.remove('ny-show'); window.__nyOpen = false; K.updateSky(); K.measureFree(); S.last = Date.now();
    if (!S.touched && !soft) { const h = S.home; K.flyTo(h.t, h.p, fast ? 1.4 : 2.4, () => { if (h.spin) K.spin(); }); }
    if (S.first && !fast) { window.__nyQ = []; guide.show(); return; }   // 引導小卡已經把第一次的操作說明合在一起，不再跳第二張
    const L = window.__nyQ || []; window.__nyQ = []; setTimeout(() => L.forEach((f) => { try { f(); } catch (e) {} }), 700);
  }
  addEventListener('keydown', (e) => { if (!S.on || S.phase === 'out') return; if (/^Arrow|^Escape$/.test(e.key)) e.stopImmediatePropagation(); }, true);
  addEventListener('pointerdown', (e) => { if (S.on && !ui.contains(e.target)) S.touched = true; }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.on && S.zeroAt && S.phase !== 'go') stop(true); });

  /* ---------- 引導小卡：煙火演完，一起去玩、也可以報名。已經報過名的人（有「登島成功」徽章）就不再催，改成引導去玩 ---------- */
  const guide = (() => {
    const el = document.createElement('div'); el.id = 'nyGuide'; el.className = 'card'; el.hidden = true; el.setAttribute('role', 'region'); el.setAttribute('aria-label', '接下來去哪裡'); document.body.appendChild(el);
    const G = { on: false }, hide = () => { if (!G.on) return; el.classList.remove('on'); root.classList.remove('ny-guide'); G.on = false; K.refresh(); setTimeout(() => { if (!G.on) el.hidden = true; }, 350); K.seen(); };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-ny]'); if (!b) return; const a = b.dataset.ny; hide(); if (a === 'join') K.join(); if (a === 'play') K.play(); if (a === 'again') start(); });
    new MutationObserver(() => { if (!K.panel.hidden) hide(); }).observe(K.panel, { attributes: true, attributeFilter: ['hidden'] });   // 點了島、資訊卡打開，小卡就收掉
    const boat = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5h18l-2.2 4H5.2z"/><path d="M12 16.5V4l6 8.5h-6"/></svg>';
    return { el, hide, get on() { return G.on; }, show() {
      const mine = K.joined(), walk = `<a class="ny-b${mine ? ' main' : ''}" href="walk/anime/" data-ny="walk">${mine ? boat + '搭船走走看' : '先逛逛'}</a>`;
      el.innerHTML = `<button type="button" class="icon sm ny-x" data-ny="x" aria-label="關閉"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
        <b>${mine ? '新年快樂，歡迎回島上' : '新年快樂，一起登島吧'}</b><p>${mine ? '今年也攜手同行，先去島上玩一圈' : '2027 每月一天，我們攜手同行'}</p>
        <div class="ny-btns">${mine ? walk + '<button type="button" class="ny-b" data-ny="play">玩小遊戲</button>' : `<button type="button" class="ny-b main" data-ny="join">${boat}我要登島</button>` + walk}</div>
        <div class="ny-foot"><small>${K.touch ? '一指旋轉，兩指縮放，點島看介紹' : '拖曳旋轉，滾輪縮放，點島看介紹'}</small><button type="button" data-ny="again">再看一次 ›</button></div>`;
      G.on = true; K.refresh(); el.hidden = false; root.classList.add('ny-guide');   // 品牌卡先收成小膠囊，小卡關掉就照原本的規則打開
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    } };
  })();

  /* 打開頁面後，等畫面順了才開始：連續 12 格都不太慢；最多等 5 秒 */
  let ok = 0, age = 0;
  function waitSmooth(raw) { age += Math.min(raw, 0.5); ok = raw < 0.09 ? ok + 1 : 0; if ((age > 0.8 && ok >= 12) || age > 5) { opening = false; if (busy()) { window.__nyOpen = true; S.on = true; S.home = K.pose(); S.touched = true; stop(true); } else start(0, true); } }
  function checkHour() {
    const now = Date.now(); let left;
    if (hourAt) { left = (hourAt - performance.now()) / 1000; if (left < -1) hourAt = 0; } else { const next = Math.ceil(now / 3600000) * 3600000; left = (next - now) / 1000; if (next === lastHour || !inDates(next)) return; if (left < 12.4) lastHour = next; }
    if (left > 12.4 || left < COUNT + 0.6 || S.on || document.hidden || now - S.last < GAP || busy()) return; hourAt = 0; S.zeroAt = performance.now() + left * 1000; start(left);
  }

  let wasOn = false;
  const cap = (raw) => Math.min(raw, 0.25);   // 卡一下就等一下，數字不會跳過去
  return {
    F, S, K, start, stop, guide, get on() { return S.on && S.phase !== 'out'; }, get dark() { return S.dark; }, get slow() { return S.on; }, get opening() { return opening; }, inDates, view,
    frame(raw) {
      if (opening) waitSmooth(raw); else checkHour();
      F.decor(inDates(Date.now()));
      if (S.on) {
        const dt = cap(raw); S.t += dt;
        if (S.phase === 'dim') { if (S.zeroAt ? performance.now() >= S.zeroAt - COUNT * 1000 : S.t >= S.dimFor) { S.phase = 'count'; S.t = 0; wall.classList.add('in'); } }
        if (S.phase === 'count') { if (S.zeroAt) S.t = COUNT - (S.zeroAt - performance.now()) / 1000; const n = Math.max(1, Math.min(COUNT, Math.ceil(COUNT - S.t))), u = S.t - (COUNT - n);
          if (n !== S.n) { S.n = n; S.nAt = 0; beep(n <= 3 ? 880 : 660, 0.045, 0.25); }
          if (S.t >= COUNT) { S.zeroAt = 0; zero(); } else draw(String(n), u); }
        if (S.phase === 'go') { if (S.t < 2.6) draw('2027', S.t); for (let i = 0; i < S.q.length; i++) if (S.q[i][0] <= S.t) { const f = S.q[i][1]; S.q.splice(i--, 1); f(); } if (S.t >= S.end) stop(false); }
        if (S.phase === 'out' && S.t > 6) { S.on = false; F.clear(); }
      }
      F.sound.sync(S.phase === 'count' ? S.t : S.phase === 'go' ? COUNT + S.t : S.phase === 'dim' ? S.t - (S.zeroAt ? (S.zeroAt - performance.now()) / 1000 - COUNT + S.t : S.dimFor) : S.phase === 'out' && S.on && !S.cut ? 1e3 : null);
      hint();
      S.k += ((S.dark ? 1 : 0) - S.k) * (1 - Math.exp(-raw * 2.4)); if (!S.dark && S.k < 0.004) S.k = 0;
      if (S.on || S.k > 0 || wasOn) F.frame(raw, S.k); wasOn = S.on || S.k > 0;   // 最後多叫一次，把霧和移軸還原
    },
  };
}
