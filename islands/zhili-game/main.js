// 禮節島：執禮之路・主程式：介面、操作、遊戲迴圈、成績
import * as THREE from 'three';
import { buildCourse, homeCourse, newState, step, score, packLog, lampPos, segClockOf, HZ, BTN, SIM_VER, COURSE, cn } from './sim.js';
import { createRenderer } from './render.js';
import { createSfx } from './sfx.js';
import { CHAPTERS, MNEMO, SCRIPT, text, chars, G5, G3, G1, Q5, Q3 } from './data.js';
import * as net from './net.js';
import { initAccount, onAccount, accountState, loginLine, logout } from '../account.js?v=261225';

export const VER = 'v270101.1';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NUM = ['', '第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '終章'], LV = ['自己來', '看口訣', '跟著唸'];
const KEY = 'islands-zhili';
const save = Object.assign({ v: 1, g: '', prog: {}, best: null, pb: {}, plays: 0, ch: 1, lv: 2, snd: true, mus: true, rc: null }, (() => { try { const o = JSON.parse(localStorage.getItem(KEY)); return o && o.v === 1 ? o : {}; } catch (e) { return {}; } })());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const sfx = createSfx(); sfx.setOn(save.snd); sfx.setMusic(save.mus);
const fmt = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`; };
const passed = (ch, lv) => ((save.prog[ch] || 0) >> (2 - lv)) & 1;   // 第 0 位＝跟著唸、1＝看口訣、2＝自己來
const pips = (ch) => (ch === 7 ? (save.pb[COURSE] ? `<span class="stars">${fmt(save.pb[COURSE])}</span>` : '') : `<i class="pips">${[2, 1, 0].map((l) => `<i class="${passed(ch, l) ? 'on' : ''}"></i>`).join('')}</i>`);

// ───────── 畫面 ─────────
let R; const low = Q.has('low') || (navigator.deviceMemory && navigator.deviceMemory <= 2);
if (Q.has('safe')) document.body.classList.add('safe');
await Promise.all([document.fonts.load('900 40px ZhiliSong', '明明上帝'), document.fonts.load('40px ZhiliUI', '執禮')]).catch(() => {});
try { R = createRenderer(THREE, $('#cv'), { low, keep: Q.has('keep') }); } catch (e) { $('#load').innerHTML = '<div><b>禮節島<small>執禮之路</small></b><span>這個瀏覽器開不了 3D 畫面，請更新系統或換一台手機</span></div>'; throw e; }
$('#cv').addEventListener('webglcontextlost', (e) => { e.preventDefault(); panel('畫面中斷了', '<p>手機把畫面收回去了。<br>重新整理就好，進度都還在。</p>', [['重新整理', () => location.reload()]], { noX: 1 }); });
let vw = 0, vh = 0, port = false, cw = 1, ch0 = 1, G = null, mode = 'home', q = 1;
function layout() {
  vw = innerWidth; vh = innerHeight; port = vh > vw * 1.08; document.body.classList.toggle('port', port); const cs = getComputedStyle(document.body), st = parseFloat(cs.getPropertyValue('--st')) || (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px)'; document.body.append(d); const v = d.offsetHeight; d.remove(); return v; })();
  let w = vw, h = vh; if (port && mode === 'play') { const top = st + 54; const sb = parseFloat(cs.getPropertyValue('--sb')) || (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;bottom:0;height:env(safe-area-inset-bottom,0px)'; document.body.append(d); const v = d.offsetHeight; d.remove(); return v; })(); const av = vh - top - sb - 148; h = Math.round(Math.max(200, Math.min(vw * 1.02, (vh - top) * .62, av - 98))); document.body.style.setProperty('--jz', Math.round(Math.max(84, Math.min(112, av - h))) + 'px'); document.body.style.setProperty('--gt', top + 'px'); document.body.style.setProperty('--gh', h + 'px'); const jz = parseFloat(document.body.style.getPropertyValue('--jz')), room = vh - top - h - sb - 8 - jz - 64; document.body.style.setProperty('--pf', (room > 92 ? 18 : room > 71 ? 16 : 13.5) + 'px'); } else { document.body.style.setProperty('--gt', '0px'); document.body.style.setProperty('--gh', vh + 'px'); }
  // 橫的畫面：左邊空得下就把「背過的」直排在左邊，空不下（平板 4:3）就橫排在下面
  const free = ((10.1 * w / h - 12.2) / 2) * h / 10.1 - (parseFloat(cs.getPropertyValue('--sl')) || 0); document.body.classList.toggle('low', !port && free < (vh <= 394 ? 100 : 118));
  cw = w; ch0 = h; sharp(); padL = 0; R.snap(); if (mode === 'play') { hud(1); pads(); R.snap(); }
}
// 名號的牌要避開左上的章名、「背過」和右上的時間：把兩邊佔掉的寬度告訴鏡頭（一章裡只加不減，畫面才不會晃）
let padL = 0;
function pads() { if (port) return R.pads(0, 0); const r = (q) => $(q).getBoundingClientRect(), top = vh < 500, low = document.body.classList.contains('low'), pg = r('#pg'), fs = parseFloat(getComputedStyle($('#pg')).fontSize) || 13; padL = Math.max(padL, top ? r('#hl').right : 0, low ? 0 : Math.max(pg.width ? pg.right : 0, r('#hl').left + fs * 5.1 + (fs > 19 ? 38 : 24))); R.pads(padL + 4, top ? vw - r('#hT').left + 4 : 0); }
function sharp() { R.resize(cw, ch0, Math.min(devicePixelRatio || 1, low ? 1.25 : 2) * q); }
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));

// ───────── 按鍵與搖桿 ─────────
let bits = 0, kb = 0, tj = 0, ts = 0; const calc = () => { bits = kb | tj | ts; };
const KM = { ArrowLeft: 1, a: 1, A: 1, ArrowRight: 2, d: 2, D: 2, ArrowUp: 4, w: 4, W: 4, ' ': 4, ArrowDown: 8, s: 8, S: 8 };
addEventListener('keydown', (e) => { if (mode !== 'play' || !$('#pan').hidden) return; if (KM[e.key]) { kb |= KM[e.key]; calc(); e.preventDefault(); } if (e.key === 'Escape') menu(); });
addEventListener('keyup', (e) => { if (KM[e.key]) { kb &= ~KM[e.key]; calc(); } });
{
  const z = $('#zone'), t = $('#touch'), base = $('#base'), knob = $('#knob'), J = $('#bJ'); let id = null, ox = 0, oy = 0, dir = 0, far = 0;
  const put = (x, y) => { let dx = x - ox; if (dx > 34) { ox = x - 34; dx = 34; } else if (dx < -34) { ox = x + 34; dx = -34; } far = dir > 0 ? Math.max(far, x) : dir < 0 ? Math.min(far, x) : x; if (dir > 0 && far - x > 15) { dir = -1; ox = x + 12; far = x; } else if (dir < 0 && x - far > 15) { dir = 1; ox = x - 12; far = x; } else dir = dx > 9 ? 1 : dx < -9 ? -1 : 0; const dy = Math.max(-34, Math.min(34, y - oy)); ts = (dir > 0 ? 2 : dir < 0 ? 1 : 0) | (dy > 26 ? 8 : 0); base.style.left = ox + 'px'; base.style.top = oy + 'px'; knob.style.left = Math.max(ox - 34, Math.min(ox + 34, x)) + 'px'; knob.style.top = oy + dy + 'px'; calc(); };
  z.addEventListener('pointerdown', (e) => { if (id !== null) return; id = e.pointerId; ox = e.clientX; oy = e.clientY; dir = 0; far = ox; try { z.setPointerCapture(id); } catch (x) {} t.classList.add('use'); put(ox, oy); e.preventDefault(); });
  z.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e.clientX, e.clientY); }); const up = (e) => { if (e.pointerId !== id) return; id = null; ts = 0; dir = 0; t.classList.remove('use'); calc(); }; z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.addEventListener('lostpointercapture', up);
  const js = new Set(); const jd = (e) => { js.add(e.pointerId); tj = 4; J.classList.add('dn'); try { J.setPointerCapture(e.pointerId); } catch (x) {} calc(); e.preventDefault(); }, ju = (e) => { js.delete(e.pointerId); if (!js.size) { tj = 0; J.classList.remove('dn'); calc(); } }; J.addEventListener('pointerdown', jd); J.addEventListener('pointerup', ju); J.addEventListener('pointercancel', ju); J.addEventListener('lostpointercapture', ju);
  t.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (mode === 'play' && $('#pan').hidden) e.preventDefault(); }, { passive: false });
}
// iPhone 連點兩下會放大網頁，光擋 dblclick 不夠：300 毫秒內的第二下在手指離開時就擋掉；點到按鈕的話，按鈕照樣有反應
let tapT = 0; document.addEventListener('touchend', (e) => { const n = Date.now(), d = n - tapT; tapT = n; if (d > 300 || !e.cancelable || e.target.closest?.('input')) return; e.preventDefault(); const b = e.target.closest?.('button'); if (b && !b.disabled) b.click(); }, { passive: false });
document.addEventListener('dblclick', (e) => e.preventDefault()); document.addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('pointerdown', () => sfx.init(), true); for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, () => sfx.init(true), true); addEventListener('pageshow', (e) => { if (e.persisted) sfx.hush(false); });

// ───────── 面板 ─────────
let onX = null;
function panel(title, body, foot = [], o = {}) { $('#pT').textContent = title; $('#pB').innerHTML = body; const f = $('#pF'); f.innerHTML = ''; for (const [t, fn, c] of foot) { const b = document.createElement('button'); b.className = 'bt ' + (c || ''); b.textContent = t; b.onclick = () => { sfx.play('tap'); fn(b); }; f.append(b); } $('#pX').hidden = !!o.noX; onX = o.onX || null; $('#pan').hidden = false; $('#pB').scrollTop = 0; bits = kb = ts = tj = 0; }
const close = () => { $('#pan').hidden = true; }; $('#pX').onclick = () => { sfx.play('tap'); close(); if (onX) onX(); };
let tT = 0; const toast = (t, ms = 1500) => { const e = $('#toast'); e.innerHTML = t; e.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => e.classList.remove('on'), ms); };

// ───────── 首頁 ─────────
let H = null;
function home() {
  mode = 'home'; G = null; document.body.className = document.body.className.replace(/\bplay\b/, '').trim(); document.body.classList.add('home'); $('#home').hidden = false; $('#hud').hidden = $('#touch').hidden = true; close();
  const c = CHAPTERS[save.ch - 1]; $('#chN').textContent = NUM[save.ch] + (save.ch < 7 ? '・' + LV[save.lv] : '・計時'); $('#chT').textContent = c.name === '終章' ? '六段連走' : c.name; $('#chP').innerHTML = pips(save.ch); layout();
  const L = homeCourse(save.ch === 7 ? 6 : save.ch); L.gender = save.g || 'qian'; H = { L, S: newState(L), bow: 0 }; H.S.p.x = 13; R.setCourse(L); sfx.scene(save.ch === 7 ? 7 : save.ch);
}
const pickCh = (ch) => { save.ch = ch; if (ch < 7) { save.lv = [2, 1, 0].find((l) => !passed(ch, l)) ?? 0; } store(); };
function chapters() {
  const rows = CHAPTERS.map((c) => `<button class="row ${c.id === save.ch ? 'on' : ''}" data-c="${c.id}"><span class="n" style="background:${['#7cc36a', '#4e9a5c', '#4a68b4', '#e09a4a', '#6a55b0', '#e8877a', '#ffc83a'][c.id - 1]}">${c.id === 7 ? '終' : cn1(c.id)}</span><span class="m"><span class="t1"><b>${c.name}</b><span class="stars">${'★'.repeat(c.star)}</span>${pips(c.id)}</span><span>${c.learn}</span></span></button>`).join('');
  panel('選章節', rows); $('#pB').querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { sfx.play('tap'); pickCh(+b.dataset.c); if (save.ch === 7) { home(); return; } level(); }; });
}
const cn1 = (n) => '一二三四五六七'[n - 1];
const tk = (ch, h) => `${COURSE}-${ch}${h}`;   // 前六章每一遍各自的最佳，只跟自己比，不上榜
function level() { const c = CHAPTERS[save.ch - 1]; panel(c.name, `<p>${c.learn}。</p>` + [2, 1, 0].map((l) => `<button class="row ${l === save.lv ? 'on' : ''}" data-l="${l}"><span class="n" style="background:${['#f07f5c', '#4fa3e0', '#58b368'][l]}">${3 - l}</span><span class="m"><span class="t1"><b>${LV[l]}</b><span class="stars">${save.pb[tk(save.ch, l)] ? '最佳 ' + fmt(save.pb[tk(save.ch, l)]) : ''}</span><i class="pips"><i class="${passed(save.ch, l) ? 'on' : ''}"></i></i></span><span>${['沒有提示，全對才算背熟', '只給口訣字', '全文和下一盞燈都有提示'][l]}</span></span></button>`).join(''), [], { onX: home }); $('#pB').querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => { save.lv = +b.dataset.l; store(); sfx.play('tap'); home(); }; }); }
$('#bCh').onclick = () => { sfx.play('tap'); chapters(); };
$('#bGo').onclick = () => { sfx.play('tap'); go(); };
function go() {
  if (!save.g) return panel('先選一個', '<p>愿懺文的自稱不一樣，選好就能出發，之後可以在設定裡改。</p>', [['乾道（餘蘊）', () => { save.g = 'qian'; store(); close(); go(); }], ['坤道（信士）', () => { save.g = 'kun'; store(); close(); go(); }, 'w']]);
  if (save.ch === 7) return finalIntro(); start(save.ch, save.lv);
}
function finalIntro() { panel('終章・六段連走', `<p>從第一句背到最後一句，沒有提示。</p><p>每題同分，<b>全部答對才算滿分</b>。<br>滿分的人比時間。</p><p>跌倒、碰到雜念只花時間，不扣分。</p><p>中途不能暫停，切走時間照算。</p>`, [['開始挑戰', () => { close(); start(7, 0); }], ['先練習', () => { close(); chapters(); }, 'w']]); }
$('#bHow').onclick = () => { sfx.play('tap'); panel('怎麼玩', `<p><b>走：</b>左手推左右。<br><b>跳：</b>右手按大按鈕，按久跳高。<br><b>鍵盤：</b>方向鍵和空白鍵。</p><p><b>心燈：</b>走到燈的正下方，跳起來頂亮。<br>照口令的順序點。<br>點錯燈會散開，等它聚回來再試。</p><p><b>叩首燈：</b>左邊一叩，右邊十叩。<br>點到對的數字，走過光門就送出。</p><p><b>雜念：</b>從上面踩散，或跳過去。<br><b>石板：</b>站久會晃，晃了就換一塊。<br>掉下去會有雲送你回來。</p><p><b>三遍：</b>跟著唸、看口訣、自己來。<br>六章一直接下去，中間不停。<br>都熟了，再走終章。</p><p><b>計時：</b>每章都有，跟自己比。<br><b>英雄榜：</b>只排終章的時間。</p>`); };
$('#bSet').onclick = () => { sfx.play('tap'); settings(); };
const seg = (id, opts, cur) => `<span class="seg" id="${id}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${t}</button>`).join('')}</span>`;
function settings() {
  const a = accountState().acct; panel('設定', `<div class="sr"><span>自稱<br><small>影響愿懺文和人偶</small></span>${seg('sG', [['qian', '乾道'], ['kun', '坤道']], save.g || 'qian')}</div><div class="sr"><span>音效</span>${seg('sS', [[1, '開'], [0, '關']], +save.snd)}</div><div class="sr"><span>音樂</span>${seg('sM', [[1, '開'], [0, '關']], +save.mus)}</div><div class="sr"><span>LINE<br><small>${a ? '已登入' + (a.nm ? '：' + esc(a.nm) : '') : '登入才能上英雄榜'}</small></span><button class="bt ${a ? 'w' : 'g'}" id="sL">${a ? '登出' : '用 LINE 登入'}</button></div><div class="sr"><span>全真群島</span><a class="bt w" id="sIsle" href="../#zhili">回群島</a></div><p class="sm">${VER}</p>`, [], { onX: () => mode === 'home' && home() });
  const bind = (id, f) => $(id).querySelectorAll('button').forEach((b) => { b.onclick = () => { f(b.dataset.v); store(); settings(); sfx.play('tap'); }; }); bind('#sG', (v) => { save.g = v; }); bind('#sS', (v) => { save.snd = v === '1'; sfx.setOn(save.snd); }); bind('#sM', (v) => { save.mus = v === '1'; sfx.setMusic(save.mus); }); $('#sL').onclick = () => { if (a) { logout(); settings(); } else loginLine(); };
}
$('#bMe').onclick = () => { sfx.play('tap'); if (accountState().acct) settings(); else panel('LINE 登入', '<p>終章滿分的成績可以上英雄榜。<br>換手機也能取回進度。</p><p class="sm">不登入照樣能玩每一章。<br>榜上只會出現你自己取的名字。</p>', [['用 LINE 登入', () => loginLine(), 'g']]); };
onAccount((s) => { $('#meName').textContent = s.acct ? s.acct.nm || '已登入' : '用 LINE 登入'; $('#meFace').className = save.g === 'kun' ? 'kun' : ''; });

// ───────── 開口背 ─────────
$('#bRecite').onclick = () => { sfx.play('tap'); reciteIntro(); };
function reciteIntro() { panel('開口背', `<p>看上一句，自己唸出下一句。<br>唸完再對答案，這裡沒有選項。</p><p>全部說得出來，就是背起來了。</p>${save.rc ? `<p class="sm">上次卡住 ${save.rc} 句</p>` : ''}`, [['從頭背', () => recite(SCRIPT(save.g || 'qian'))], ['選一段', () => { panel('選一段', [1, 2, 3, 4, 5, 6].map((i) => `<button class="row" data-s="${i}"><span class="n" style="background:var(--b)">${cn1(i)}</span><span class="m"><b>${CHAPTERS[i - 1].sect}</b></span></button>`).join('')); $('#pB').querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { sfx.play('tap'); recite(SCRIPT(save.g || 'qian').filter((x) => x.s === +b.dataset.s)); }; }); }, 'w']]); }
const cl = (t) => t.split(/(?<=，)/).map((x) => `<span class="cl">${x}</span>`).join('');   // 長句只在逗號的地方換行
function recite(list) {
  let i = 0; const bad = []; const ask = () => { const it = list[i], pv = list[i - 1]; panel(`開口背 ${i + 1}／${list.length}`, `<div class="rc"><div class="q">${pv ? '上一句：' + cl(pv.t) + (pv.k ? `<span class="cl">　${pv.k}</span>` : '') : '第' + cn1(it.s) + '段開頭'}</div><div class="a">${it.per ? it.per + '獻香' : ''}　？</div><div class="q">把下一句${it.k ? '和幾叩首' : ''}唸出來</div></div>`, [['看答案', show]], { onX: null }); };
  const show = () => { const it = list[i]; panel(`開口背 ${i + 1}／${list.length}`, `<div class="rc"><div class="a">${cl(it.t)}</div><div class="k">${it.k || ''}</div>${it.m ? `<div class="q">口訣：${it.m}</div>` : ''}</div>`, [['唸對了', () => next(1), 'g'], ['卡住了', () => next(0), 'w']]); };
  const next = (ok) => { if (!ok) bad.push(list[i]); sfx.play(ok ? 'right' : 'wrong'); if (++i < list.length) ask(); else { if (list.length > 40) { save.rc = bad.length; store(); } panel(bad.length ? `卡住 ${bad.length} 句` : '全部背出來了', bad.length ? `<div class="miss">${bad.map((b) => `${cl(b.t)}${b.k ? '<span class="cl">　<i>' + b.k + '</i></span>' : ''}`).join('<br>')}</div>` : '<div class="rc"><div class="a">從頭到尾都說得出來</div></div>', bad.length ? [['只背卡住的', () => recite(bad.slice())], ['好', close, 'w']] : [['好', close]]); sfx.play(bad.length ? 'done' : 'fin'); } }; ask();
}

// ───────── 英雄榜 ─────────
$('#bBoard').onclick = () => { sfx.play('tap'); hall(); };
async function hall() {
  panel('英雄榜', '<p>讀取中</p>'); let d; try { d = await net.board(); } catch (e) { return panel('英雄榜', `<p>現在連不上英雄榜，等一下再試。</p>${save.pb[COURSE] ? `<p>你的最佳：${fmt(save.pb[COURSE])}</p>` : ''}`, [['再試一次', hall]]); }
  const rows = d.top.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i < 3 ? `<span class="t" style="background:${['#ffc83a', '#d5dbe6', '#e8a873'][i]}">${i + 1}</span>` : i + 1}</td><td>${esc(r.n)}</td><td>${fmt(r.ms)}</td></tr>`).join(''); const me = d.me;
  panel('英雄榜', `<p class="sm">終章全部答對的人，最快的排前面。</p>${rows ? `<table class="bd">${rows}</table>` : '<p>還沒有人滿分，第一個位置等你。</p>'}${me && me.rank > d.top.length ? `<p>你在第 ${me.rank} 名，${fmt(me.ms)}</p>` : ''}`, me ? [['改榜上名字', () => nameBox(me.n)], ['不要上榜', () => panel('不要上榜', '<p>你的名字和成績會從榜上拿掉。<br>之後再滿分，可以重新上榜。</p>', [['拿掉', async () => { try { await net.leave(); } catch (e) { toast('沒有連上，再試一次'); } hall(); }], ['取消', hall, 'w']]), 'w']] : net.loggedIn() ? [] : [['用 LINE 登入', () => loginLine(), 'g']]);
}
const NERR = { name: '名字要 1 到 8 個字', holy: '名號不能當榜上名字，換一個', bad: '這個名字不能用，換一個', auth: '登入過期了，請重新登入', gone: '這場成績已經過期', used: '這場已經登記過了' };
function nameBox(cur, onOk) { panel('榜上名字', `<p>大家都看得到，不必用本名。<br>最多 8 個字。</p><input type="text" id="nm" maxlength="8" value="${esc(cur || '')}"><p class="sm" id="ne"></p>`, [['確定', async (b) => { const v = $('#nm').value.trim(); if (!v) { $('#ne').textContent = NERR.name; return; } b.disabled = true; try { if (onOk) await onOk(v); else await net.rename(v); hall(); } catch (e) { b.disabled = false; $('#ne').textContent = NERR[e.code] || '沒有連上，再試一次'; } }]]); }
const PEND = 'zhili-claim';
function claimFlow(run, ms) {
  if (!net.loggedIn()) { try { localStorage.setItem(PEND, JSON.stringify({ id: run.id, k: run.k, ms, at: Date.now() })); } catch (e) {} return panel('登上英雄榜', `<p>滿分，${fmt(ms)}。<br>用 LINE 登入就能登記。<br>成績先幫你留一小時。</p>`, [['用 LINE 登入', () => loginLine(), 'g'], ['先不要', home, 'w']]); }
  nameBox('', async (v) => { await net.claim(run, v); try { localStorage.removeItem(PEND); } catch (e) {} });
}

// ───────── 開始一場 ─────────
async function start(ch, hint, opt = {}) {
  let run = null, seed = (Math.random() * 1e9) | 0; if (ch === 7 && !opt.local) { $('#load').hidden = false; $('#load').style.opacity = 1; $('#load span').textContent = '跟伺服器拿題目'; try { run = await net.startRun(save.g, SIM_VER); seed = run.seed; } catch (e) { $('#load').hidden = true; if (e.code === 'version') return panel('有新版本', '<p>重新整理後再挑戰，成績才能上榜。</p>', [['重新整理', () => location.reload()]]); return panel('連不上英雄榜', '<p>可以照樣玩，但這一場不能上榜。</p>', [['照樣玩', () => { close(); start(7, 0, { local: 1 }); }], ['再試一次', () => { close(); start(7, 0); }, 'w']]); } }
  if (Q.has('seed')) seed = +Q.get('seed');
  const o = { ch, hint, seed, gender: save.g || 'qian', chain: ch < 7 ? 1 : 0 }, L = buildCourse(o); G = { L, S: newState(L), o, run, log: [], lb: -1, lt: 0, acc: 0, px: 2.2, py: 0, cd: 3.2, pause: false, lost: 0, over: 0, hid: 0, sect: 0, ask: '', tut: 0, ci: 0, t0: 0, l0: 0, done: [] }; H = null;
  mode = 'play'; document.body.classList.remove('home'); document.body.classList.add('play'); $('#home').hidden = true; $('#hud').hidden = false; $('#touch').hidden = !(matchMedia('(pointer: coarse)').matches || Q.has('touch')); layout(); R.setCourse(L, { keys: hint > 0 }); sfx.scene(ch); sfx.reset(); $('#hN').textContent = NUM[ch] + (ch < 7 ? '・' + LV[hint] : ''); $('#load').hidden = true; save.plays++; store(); hud(true); last = performance.now(); net.beat;
}
// 練習是一章接一章走下去：現在走到哪一章、哪一遍
const cur = () => (G.L.chs ? G.L.chs[G.ci] : { ch: G.o.ch, hint: G.o.hint, i0: 0, i1: G.L.items.length });
// 走完一章：記進度和時間，在畫面下方說一聲，人繼續往前走
function chapterDone(end) {
  const c = cur(), S = G.S, R1 = S.res.slice(c.i0, c.i1), n = R1.length, ok = R1.filter((x) => x === 1).length, pts = ok === n ? 100 : Math.min(99, Math.floor(ok * 100 / n)), ms = Math.round((end >= 0 ? end : S.t * 1000 / HZ) - G.t0 + G.lost - G.l0);
  if (c.hint === 2 || (c.hint === 1 ? pts >= 80 : ok === n)) save.prog[c.ch] = (save.prog[c.ch] || 0) | (1 << (2 - c.hint));
  const k = tk(c.ch, c.hint), old = save.pb[k], rec = ok === n && (!old || ms < old); if (rec) save.pb[k] = ms; G.done.push({ ch: c.ch, hint: c.hint, pts, ms, rec }); G.t0 = S.t * 1000 / HZ; G.l0 = G.lost;
  if (G.ci < G.L.chs.length - 1) { const x = G.L.chs[++G.ci]; save.ch = x.ch; save.lv = x.hint; $('#hN').textContent = NUM[x.ch] + '・' + LV[x.hint]; $('#hN').classList.remove('pop'); void $('#hN').offsetWidth; $('#hN').classList.add('pop'); toast(`${CHAPTERS[c.ch - 1].name} ${pts} 分　${fmt(ms).slice(0, -2)}${rec && old ? '　最佳' : ''}`, 3200); sfx.play('done'); }
  store();
}
const missed = () => { const S = G.S, seen = new Set(); return G.L.items.filter((x, i) => S.res[i] === 2 && !seen.has(x.label) && seen.add(x.label)); };
function road() { return `${G.done.length ? `<div class="miss rd">${G.done.slice(-6).map((d) => `<span>${CHAPTERS[d.ch - 1].name}</span><span>${d.pts} 分</span><span>${fmt(d.ms).slice(0, -2)}</span>`).join('')}</div>` : ''}${missed().length ? `<p class="gap">要再背的：</p><div class="miss">${missed().map((x) => esc(x.label)).join('<br>')}</div>` : ''}`; }
function menu() { if (!G || G.over) return; const f = G.o.ch === 7; if (!f) G.pause = true; panel(f ? '時間還在走' : '休息一下', f ? '<p>終章不能暫停，時間照算。</p>' : `<p>${CHAPTERS[cur().ch - 1].learn}。</p>${road()}`, [['繼續', () => { close(); G.pause = false; }], [f ? '重來' : '這章重來', () => { const c = cur(); close(); start(c.ch, c.hint); }, 'w'], ['回首頁', home, 'w']], { onX: () => { if (G) G.pause = false; } }); }
$('#bPause').onclick = () => { sfx.play('tap'); menu(); };
document.addEventListener('visibilitychange', () => { sfx.hush(document.hidden); if (!G || G.over) return; if (document.hidden) { G.hid = performance.now(); if (G.o.ch !== 7) menu(); } else { if (G.o.ch === 7 && G.cd <= 0 && G.hid) G.lost += performance.now() - G.hid; G.hid = 0; last = performance.now(); } });

// ───────── 提示列 ─────────
const GRP = [[G5, 'g5'], [G3, 'g3'], [G1, 'g1'], [Q5, 'q5'], [Q3, 'q3']];
const keyed = (id) => chars(id).map((c) => (c.key ? `<u>${c.ch}</u>` : c.ch)).join('');
function askHTML() {
  const { L, S } = G, h = cur().hint, s = L.segs[S.si], A = s.arena, st = A && S.A[A.i];
  if (!A || st.done && !(A.kind === 'count')) {
    if (L.ch === 1 && h === 2 && G.ci === 0) { if (S.si === 0) return S.p.x < 7 ? '推左右走，按大按鈕跳' : '灰色的雜念，跳過去或踩散'; }
    if (L.ch === 7) return ''; let n = L.segs.slice(S.si).find((x) => x.arena && !S.A[x.arena.i].done); n = n && n.arena; if (!n || h === 0) return ''; const g = GRP.find(([l]) => n.steps.some((x) => l.includes(x.want))); return g && !n.cmd ? `<span class="sub">口訣</span> <b>${MNEMO[g[1]]}</b>` : '';
  }
  const c = segClockOf(S, S.si);
  if (A.kind === 'count') { const n = st.count; return `<span class="big">${A.ask}</span>　各幾叩首？<br>${h === 2 ? `<b>${cn(A.need)}叩首</b>　` : ''}已點 <span class="big">${n}</span> 叩${n ? '，往前走送出' : ''}`.replace(/(明明上帝|第.句|眾生免劫|消魔息考|真心懺悔)<\/span>　各/, '$1</span>　'); }
  if (A.kind === 'period') { const p = { zao: '早', wu: '午', wan: '晚' }[A.per]; return `現在是<span class="big">${p}獻香</span>，再叩求什麼？<br><span class="sub">${st.ans ? '已選「' + text(st.ans) + '」，往前走送出' : h === 2 ? (A.steps[0].want === 'none' ? '午不拜這一百叩首，直接往前走' : '老中大慈大悲　' + text(A.steps[0].want)) : h === 1 ? MNEMO.s6 : '不用點就直接往前走'}</span>`; }
  if (A.kind === 'sort') { const w = A.steps[Math.min(st.step, 2)]; return `<span class="big">${w.show}</span>　幾叩首？${h === 2 ? `<br><b>${text(w.want)}</b>` : ''}`; }
  if (A.kind === 'pair') { const w = A.steps[Math.min(st.step, 3)]; return `<span class="big">${w.show}</span>　後面接什麼？${h === 2 ? `<br><b>${text(w.want)}</b>` : ''}`; }
  const lead = A.mode === 'shuffle' ? (c < A.tShow ? '記住位置' : c < A.tOpen ? '看好換到哪裡' : '照順序點亮') : A.cmd ? '照口令順序點亮' : A.vow ? '照句子順序接起來' : '照順序點亮';
  if (h === 2) return `${A.steps.map((x, i) => (i < st.step ? `<s>${text(x.want)}</s>` : i === st.step ? `<b>${text(x.want)}</b>` : `<i class="nw">${keyed(x.want)}</i>`)).slice(Math.max(0, Math.min(st.step - 1, A.steps.length - 4))).slice(0, 4).join('　')}${A.mode === 'shuffle' ? `<br><span class="sub">${lead}</span>` : ''}`;
  if (h === 1) { const g = GRP.find(([l]) => A.steps.some((x) => l.includes(x.want))); const m = A.cmd ? lead : g ? `<b>${MNEMO[g[1]]}</b>` : /^v/.test(A.steps[0].want) ? `<b>${chars(A.steps.find((x) => chars(x.want).some((z) => z.key))?.want || '').filter((z) => z.key).map((z) => z.ch).join('')}</b>`.replace('<b></b>', lead) : lead; return m; }
  return lead;
}
// 背過的：照順序留在畫面上，走到下一段路也還在。只放已經點對的，沒點到的一律不寫，不會變成提示
const EACH = ['g5', 'g3', 'g1', 'q5', 'q3', 's5'];   // 一次問好幾位的才說「各」
function pgKey(A) { if (A.cmd) return 'cmd' + A.i; if (A.kind === 'pick') { const g = GRP.find(([l]) => A.steps.some((x) => l.includes(x.want))); if (g) return g[1]; if (/^v\d/.test(A.steps[0].want)) return A.steps[0].want.slice(0, 2); if (A.steps[0].want === 'cdqian') return 's5'; return 'a' + A.i; } return A.kind === 'count' ? '' : 'a' + A.i; }
function pgHTML() {
  const { L, S } = G; let cur = -1; for (let i = S.si; i >= 0; i--) if (L.segs[i].arena) { cur = L.segs[i].arena.i; break; } if (cur < 0) return ''; let hd = cur; const ck = L.arenas[cur].kind === 'count' && L.arenas[cur].key; if (ck) { const j = L.arenas.slice(0, cur).findLastIndex((x) => pgKey(x) === ck); if (j >= 0) hd = j; } while (hd > 0 && !pgKey(L.arenas[hd])) hd--; const k = pgKey(L.arenas[hd]); if (!k) return ''; let a = hd; while (a > 0 && (pgKey(L.arenas[a - 1]) === k)) a--;
  let out = '', n = 0, all = 0; const li = (t, x) => `<i class="${S.res[x.item] === 2 ? 'no' : ''}">${t}</i>`;
  for (let i = a; i < L.arenas.length && (i <= hd || pgKey(L.arenas[i]) === k); i++) { const A = L.arenas[i], st = S.A[i]; if (A.kind === 'period') { const w = A.steps[0]; if (st.done && S.res[w.item] === 1) { out += li(w.want === 'none' ? '午獻香　不拜' : text(w.want), w); } continue; } all += A.steps.length; A.steps.forEach((x, j) => { if (j < st.step) { n++; out += li(A.kind === 'sort' || A.kind === 'pair' ? L.items[x.item].label : text(x.want), x); } }); if (i === cur && !st.done && !(A.mode === 'shuffle' && segClockOf(S, S.si) < A.tOpen)) out += '<em>？</em>'; }
  const C = L.arenas[cur]; if (C.kind === 'count' && S.A[cur].done && S.res[C.steps[0].item] === 1) out += `<b>${EACH.includes(C.key) ? '各' : ''}${cn(C.need)}叩首</b>`;
  return out ? `<span>${all > 1 ? `背過 ${n}／${all}` : '背過'}</span>${out}` : '';
}
// 往右走的箭頭：這一題接完（光門開了）就出現；走在路上停太久也提醒一下
function arrow(dt) {
  const { L, S } = G, s = L.segs[S.si], A = s.arena, st = A && S.A[A.i], e = $('#nx'), p = S.p; G.idle = Math.abs(p.vx) > .8 || !p.on ? 0 : (G.idle || 0) + dt; const on = !!(S.fin < 0 && !(G.cd > 0) && !G.pause && !p.fall && (A ? st.done || st.count > 0 && G.idle > .5 || !!st.ans : s.kind !== 'end' && G.idle > (S.si ? 2.5 : 1.2)));
  if (e.hidden === on) e.hidden = !on; if (!on) return; const x1 = A ? A.x1 - .5 : R.view.cx + 99, gy = A ? (s.solids[s.solids.length - 1].y1 || 0) : 0, [x, y] = R.toScreen(x1, gy + 1.25), w = e.offsetWidth || 60, top = parseFloat(document.body.style.getPropertyValue('--gt')) || 0; const ty = Math.round(top + y - e.offsetHeight / 2); let tx = Math.min(vw - w - 14, x - w / 2); if (!$('#touch').hidden) { const b = $('#bJ'), l = b.offsetLeft, t = b.offsetTop; if (ty + e.offsetHeight > t && ty < t + b.offsetHeight && tx + w + 16 > l) tx = l - w - 16; } e.style.transform = `translate(${Math.round(tx)}px, ${ty}px)`;   // 不壓到跳躍鍵
 
}
let hk = '', pk = '';
// 一句話一行，不斷行：放不下先把字縮小一點；背過的還是放不下，就只留最近的幾位
function oneLine(e, min, drop) { e.style.fontSize = ''; const room = e.clientWidth - parseFloat(getComputedStyle(e).paddingLeft) - parseFloat(getComputedStyle(e).paddingRight), w = () => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; }, f = parseFloat(getComputedStyle(e).fontSize), n = w(); if (n <= room + .5) return; e.style.fontSize = Math.max(min, Math.floor(f * room / n * 10) / 10 - .1) + 'px'; if (!drop || w() <= room + .5) return; const s = document.createElement('u'); s.textContent = '…'; for (let k = 0; k < 12 && w() > room + .5; k++) { const i = e.querySelector('i'); if (!i) break; k ? i.remove() : i.replaceWith(s); } e.style.fontSize = Math.min(f, Math.floor(min * room / w() * 10) / 10 - .1) + 'px'; if (w() > room + .5) e.style.fontSize = min + 'px'; }
function hud(force) { if (!G) return; const a = askHTML(); if (a !== G.ask || force) { $('#ask').innerHTML = a; G.ask = a; if (a) oneLine($('#ask'), 13); if (port) document.body.style.setProperty('--ah', (a ? $('#ask').offsetHeight + 12 : 12) + 'px'); } const g = pgHTML(); if (g !== pk || force) { pk = g; $('#pg').innerHTML = g; if (g && (port || document.body.classList.contains('low'))) oneLine($('#pg'), 14, 1); else $('#pg').style.fontSize = ''; pads(); } const c = cur(), all = c.i1 - c.i0, done = G.S.res.slice(c.i0, c.i1).filter((x) => x).length, k = G.ci + ':' + done + '/' + all; if (k !== hk || force) { hk = k; $('#hB i').style.width = done * 100 / all + '%'; } $('#hT').textContent = fmt(G.S.fin >= 0 && G.L.chs ? G.done.at(-1).ms : Math.max(0, (G.S.fin >= 0 ? G.S.fin : G.S.t * 1000 / HZ) - G.t0 + G.lost - G.l0)).slice(0, -2); }

// ───────── 遊戲裡發生的事 ─────────
function onEv(e) {
  const { L, S } = G; R.event(e, S); const n = e[0];
  if (n === 'seg') { G.idle = 0; const s = L.segs[e[1]]; if (L.chs && G.ci < L.chs.length - 1 && e[1] >= L.chs[G.ci + 1].s0) chapterDone(-1); if (s.biome !== G.sect) { G.sect = s.biome; (G.sp ||= []).push(S.t); sfx.scene(s.biome); if (G.run) net.beat(G.run, S.t); } }
  else if (n === 'count') { sfx.play('count', e[3] >= 10 ? 4 + e[3] / 10 : e[3]); R.flash(e[1], e[2]); }
  else if (n === 'wrong') { sfx.play('wrong'); const w = L.arenas[e[1]].steps[S.A[e[1]].step]; toast(cur().hint ? `不是這一盞，下一個是「${text(w.want).slice(0, 1)}」開頭` : '不是這一盞，再想想'); }
  else if (n === 'retry') { sfx.play('wrong'); const A = L.arenas[e[1]]; toast(A.kind === 'count' ? `不對，${A.ask}是${cn(A.need)}叩首` : A.steps[0].want === 'none' ? '午獻香不拜這一百叩首' : `應該是「${text(A.steps[0].want)}」`, 2200); }
  else if (n === 'miss') sfx.play('wrong'); else if (n === 'ans') sfx.play('right'); else if (n === 'done' || n === 'pass') sfx.play('done'); else if (n === 'crumble') sfx.play('land'); else if (n === 'shake' || n === 'gate') { /* 沒有聲音 */ } else if (n === 'land') { if (e[1] < -6) sfx.play('land'); } else if (n === 'fin') { sfx.play('fin'); if (L.chs) chapterDone(S.fin); G.over = performance.now(); } else if (n === 'bump' || n === 'bonk') sfx.play('land'); else sfx.play(n);
}
// 六段各花多久：直播主和想衝榜的人看哪一段還能再快
function splits() { const a = (G.sp || []).map((t) => t * 1000 / HZ); if (a.length !== 6) return ''; a[0] = 0; const d = a.map((t, i) => (i < 5 ? a[i + 1] : G.S.fin) - t), mx = d.indexOf(Math.max(...d)); return `<div class="sps">${d.map((t, i) => `<span class="${i === mx ? 'mx' : ''}">${CHAPTERS[i].name}<b>${fmt(t).slice(0, -2)}</b></span>`).join('')}</div><p class="sm">黃色是花最久的一段。</p>`; }
function result() {
  const { L, S, o, run } = G, r = score(S), ms = S.fin + Math.round(G.lost), miss = L.items.filter((_, i) => S.res[i] === 2), list = miss.length ? `<p>要再背的：</p><div class="miss">${miss.map((m) => (o.ch === 7 ? `<i>第${cn1(m.sect)}段</i>　` : '') + esc(m.label)).join('<br>')}</div>` : '';
  if (L.chs) {   // 三遍都走到底了
    save.ch = 7; store(); return panel(L.chs.length >= 6 ? '六章都走完了' : '走到第六章了', `<p>${L.chs.length >= 6 ? '一路走到第六章的自己來了。' : `這次從${NUM[L.chs[0].ch]}開始走。`}</p>${road()}`, [['挑戰終章', () => { home(); finalIntro(); }], ['再走一遍', () => { close(); start(1, 0); }, 'w'], ['回首頁', home, 'w']], { noX: 1 });
  }
  if (r.perfect && (!save.pb[COURSE] || ms < save.pb[COURSE])) save.pb[COURSE] = ms; store();
  const head = `<div class="scr2"><div><b>${r.pts}</b>分</div><div><b>${fmt(ms)}</b>時間</div></div>${splits()}`, foot = [['再挑戰', () => { close(); start(7, 0); }, 'w'], ['回首頁', home, 'w']];
  if (!r.perfect) return panel('背完一遍了', `${head}<p>答對 ${r.ok}／${r.n}，全對才能上英雄榜。</p>${list}`, [['開口背', () => { home(); reciteIntro(); }], ...foot], { noX: 1 });
  if (!run) return panel('滿分', `${head}<p>這一場沒有連線，成績留在這支手機。</p>`, foot, { noX: 1 });
  const send = async () => { panel('滿分', `${head}<p>伺服器正在重跑一次，核對成績。</p>`, [], { noX: 1 }); try { const j = await net.finishRun(run, packLog(G ? G.log : save.log), G ? G.lost : 0); if (!j.perfect) return panel('滿分', `${head}<p>伺服器算出來跟手機不一樣。<br>這一場不能上榜。</p>`, foot, { noX: 1 }); panel('滿分', `<div class="scr2"><div><b>100</b>分</div><div><b>${fmt(j.ms)}</b>時間</div></div><p>核對好了${j.rank ? `，目前可以排第 ${j.rank} 名` : ''}。</p>`, [['登上英雄榜', () => claimFlow(run, j.ms)], ...foot], { noX: 1 }); } catch (e) { panel('滿分', `${head}<p>${{ late: '送出的時間太晚，這一場不能上榜。', slow: '這台裝置跑得比計時慢太多。<br>這一場不能上榜。', used: '這一場已經送過了。' }[e.code] || '成績還沒送出去，請確認網路。'}</p>`, e.code ? foot : [['再送一次', send], ...foot], { noX: 1 }); } }; send();
}

// ───────── 迴圈：物理每秒固定 120 步，畫面照螢幕更新率 ─────────
let last = performance.now(), slow = 0, fT = 0, fN = 0;
function frame(now) {
  requestAnimationFrame(frame); let dt = (now - last) / 1000; last = now; if (dt <= 0) return; const rd = Math.min(dt, .05);
  // 跑不動就自動降低解析度。要在畫這一格之前改：改尺寸會清空畫布，畫完才改就會閃一下空白
  fT += dt; if (++fN >= 90) { const f = fN / fT; if (f < 42 && q > .5 && !document.hidden) { if (++slow >= 2) { q = Math.max(.5, q - .2); slow = 0; sharp(); } } else slow = 0; fT = fN = 0; }
  if (mode === 'play' && G) {
    const { L, S } = G;
    if (G.cd > 0 && !G.pause) { const a = Math.ceil(G.cd - .2); G.cd -= Math.min(dt, .1); const b = Math.ceil(G.cd - .2), e = $('#cd'); if (a !== b || !e.textContent && G.cd > 0) { if (G.cd > .2) { e.textContent = b; sfx.play('tick'); } else { e.textContent = ''; sfx.play('go'); } } if (G.cd <= 0) { e.textContent = ''; dt = 0; } }
    else if (!G.pause && S.fin < 0) {
      if (dt > .25) { G.lost += (dt - .25) * 1000; dt = .25; } G.acc += dt; const D = 1 / HZ;
      while (G.acc >= D && S.fin < 0) { G.acc -= D; G.px = S.p.x; G.py = S.p.y; if (bits !== G.lb) { G.log.push([S.t - G.lt, bits]); G.lt = S.t; G.lb = bits; } step(L, S, bits); if (S.ev.length) { for (const e of S.ev.splice(0)) onEv(e); } }
      if (Q.has('auto') && G.bot) { /* 測試用自動操作在外面設定 */ }
    }
    if (G.over && now - G.over > 1700 && !G.shown) { G.shown = 1; result(); }
    if (S.fin >= 0) { G.px = S.p.x; G.py = S.p.y; } R.draw(S, S.fin >= 0 || G.pause ? 1 : G.acc * HZ, rd, { px: G.px, py: G.py }); hud(); arrow(rd);
  } else if (H) { const a = vw / vh; H.bow = Math.max(0, H.bow - rd); R.draw(H.S, 1, rd, { env: save.ch === 7 ? 'dusk' : 0, home: port ? { x: H.S.p.x, H: vh < 600 ? 10.6 : 9, cy: vh < 600 ? -.42 : .3, ry: .12 } : { x: H.S.p.x + (a > 1.9 ? 1.2 : .4), H: 5.9, cy: a > 1.9 ? 1.05 : 1.45, ry: .12 }, pose: H.bow > 0 ? 'bow' : 'idle' }); }
}
$('#cv').addEventListener('pointerdown', () => { if (H) H.bow = 1.2; });
$('#ver').textContent = VER; initAccount(); home(); requestAnimationFrame(frame);
setTimeout(() => { $('#load').style.opacity = 0; setTimeout(() => { $('#load').hidden = true; }, 420); }, 60);
// 從 LINE 登入回來：還有一場滿分等著登記
try { const p = JSON.parse(localStorage.getItem(PEND) || 'null'); if (p && Date.now() - p.at < 3600e3) { if (net.loggedIn()) setTimeout(() => claimFlow(p, p.ms), 700); } else if (p) localStorage.removeItem(PEND); } catch (e) {}
if (Q.has('ch')) { save.g ||= 'qian'; start(+Q.get('ch'), Q.has('hint') ? +Q.get('hint') : 2, { local: 1 }); }
window.__zhili = { get G() { return G; }, get save() { return save; }, R, start, home, result, onEv, setBits: (b) => { kb = b; calc(); }, panel, claimFlow, hall, lampPos, BTN };
