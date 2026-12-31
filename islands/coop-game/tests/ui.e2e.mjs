// 起始畫面兩頁流程的真瀏覽器測試（12/24 v261224.14）：實際開 Chromium 點按鈕，看哪一頁顯示、按得到、網址對不對。
// 用法：BASE=http://localhost:8791/islands/coop-game/ CHROME=<chromium 路徑> PW=<playwright-core 路徑> node tests/ui.e2e.mjs
// 本機沒有網路也能跑：three.js、字體、連線伺服器都擋掉或換本機檔（THREE=<three.module.js 路徑>）。
import fs from 'node:fs';
const { chromium } = await import(process.env.PW || 'playwright-core');
const BASE = process.env.BASE || 'http://localhost:8791/islands/coop-game/';
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--use-gl=swiftshader', '--ignore-gpu-blocklist'], headless: true });
async function open(url, vp, phone = false) {
  const pg = await b.newPage({ viewport: vp, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1 });
  if (process.env.THREE) await pg.route(/three@0\.160\.0\/build\/three\.module\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.THREE) }));
  await pg.route(/naikaifont|workers\.dev|fonts\.g/, (r) => r.abort());
  pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(String(e)));
  await pg.goto(BASE + url, { waitUntil: 'load' }); await pg.waitForTimeout(800); return pg;
}
const vis = (pg, s) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; }, s);
const hit = (pg, s) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); }, s);   // 按鈕中心沒被別的東西蓋住
const page = (pg) => pg.evaluate(() => window.__coop.page);

for (const [mode, q] of [['3D', '?keep3d=1'], ['簡易畫面（開不了 3D 時）', '?2d=1']]) {   // 12/25 只要 3D：預設就是 3D；?2d=1 只用來檢查退回時的畫面
  // ── 投影／平板：第一頁 → 多人 → QR 頁 → 返回 → 再按多人 → 開始 → 玩 → 回大廳
  for (const vp of [{ width: 1920, height: 1080 }, { width: 1024, height: 768 }]) {
    const tag = `${mode} ${vp.width}×${vp.height}`, pg = await open(q, vp);
    ok(await page(pg) === 'home' && await vis(pg, '#bMulti') && await vis(pg, '#bSolo') && !await vis(pg, '#qr'), `${tag} 第一頁只有「多人一起玩」「一個人玩」，看不到 QR`);
    ok(await hit(pg, '#bMulti') && await hit(pg, '#bSolo') && await hit(pg, '#bSet1'), `${tag} 第一頁三顆按鈕沒被蓋住`);
    await pg.click('#bMulti'); await pg.waitForTimeout(200);
    ok(await page(pg) === 'lobby' && await vis(pg, '#qr') && await vis(pg, '#code') && await vis(pg, '#bStart') && !await vis(pg, '#bMulti'), `${tag} 按「多人一起玩」→ 第二頁有 QR、場次碼、開始`);
    ok(await hit(pg, '#bBack') && await hit(pg, '#bStart') && await hit(pg, '#bSet2'), `${tag} 第二頁返回、開始、設定沒被蓋住`);
    ok(await pg.evaluate(() => document.querySelector('#bStart').disabled), `${tag} 還沒人加入時開始鈕不能按`);
    await pg.click('#bBack'); await pg.waitForTimeout(200);
    ok(await page(pg) === 'home' && await vis(pg, '#bMulti') && !await vis(pg, '#qr'), `${tag} 返回 → 回第一頁`);
    await pg.click('#bMulti'); await pg.waitForTimeout(200);
    ok(await page(pg) === 'lobby' && await vis(pg, '#qr'), `${tag} 返回後再按「多人一起玩」→ 又回到 QR 頁`);
    await pg.evaluate(() => { window.__coop.addSeat(1, '小紅', 'p2p'); window.__coop.addSeat(2, '小綠', 'ws'); }); await pg.waitForTimeout(300);
    ok(!await pg.evaluate(() => document.querySelector('#bStart').disabled), `${tag} 兩支手機加入後開始鈕可以按`);
    await pg.click('#bSet2'); await pg.waitForTimeout(150);
    ok(await vis(pg, '#settings') && await hit(pg, '#bSetX'), `${tag} 設定面板打得開、關閉鈕按得到`);
    await pg.click('#botSeg button[data-v="0"]'); await pg.click('#bSetX'); await pg.waitForTimeout(150);
    ok(!await vis(pg, '#settings'), `${tag} 設定面板關得掉`);
    await pg.click('#bStart'); await pg.waitForTimeout(600);
    ok(await pg.evaluate(() => !!window.__coop.G.L && window.__coop.G.players.length === 2), `${tag} 開始 → 進第一關，兩個人都在（電腦夥伴設 0 就沒有電腦）`);
    ok(!await vis(pg, '#home') && !await vis(pg, '#lobby'), `${tag} 玩的時候兩頁都收起來`);
    await pg.evaluate(() => window.__coop.backToLobby()); await pg.waitForTimeout(300);
    ok(await page(pg) === 'lobby' && await vis(pg, '#qr'), `${tag} 有手機在時「回大廳」回到 QR 頁（大家不用重掃）`);
    ok(pg.errs.length === 0, `${tag} 沒有程式錯誤` + (pg.errs.length ? '：' + pg.errs[0] : ''));
    await pg.close();
  }
  // ── 一個人玩：直接開始，配一隻電腦；回大廳回第一頁
  { const pg = await open(q, { width: 1280, height: 720 });
    await pg.click('#bSolo'); await pg.waitForTimeout(600);
    const ids = await pg.evaluate(() => window.__coop.G.players.map((p) => String(p.id)));
    ok(ids.length === 2 && ids.some((i) => i.startsWith('k')) && ids.some((i) => i.startsWith('c')), `${mode} 一個人玩：鍵盤一人＋電腦夥伴一隻，直接開始（${ids.join(',')}）`);
    await pg.evaluate(() => window.__coop.backToLobby()); await pg.waitForTimeout(300);
    ok(await page(pg) === 'home', `${mode} 一個人玩完「回大廳」→ 回第一頁`);
    ok(pg.errs.length === 0, `${mode} 一個人玩沒有程式錯誤` + (pg.errs.length ? '：' + pg.errs[0] : '')); await pg.close(); }
  // ── 手機（iPhone 17 Pro 的 Safari 可見範圍、小手機）：第一頁 → 多人 → 輸入場次碼 → 進搖桿；當主畫面；返回
  for (const vp of [{ width: 402, height: 680 }, { width: 375, height: 553 }, { width: 874, height: 370 }]) {
    const tag = `${mode} 手機 ${vp.width}×${vp.height}`, pg = await open(q, vp, true);
    ok(await page(pg) === 'home' && await hit(pg, '#bMulti') && await hit(pg, '#bSolo'), `${tag} 第一頁兩顆大按鈕按得到`);
    ok(await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.documentElement.scrollHeight <= innerHeight + 1), `${tag} 畫面不會左右、上下捲動`);
    await pg.click('#bMulti'); await pg.waitForTimeout(200);
    ok(await page(pg) === 'join' && await vis(pg, '#jKp') && !await vis(pg, '#qr'), `${tag} 手機按「多人一起玩」→ 輸入場次碼（不是 QR）`);
    for (const k of ['1', '2', '3', '9', 'del', '4']) await pg.click(`#jKp button[data-k="${k}"]`);
    ok(await pg.evaluate(() => [...document.querySelectorAll('#jBoxes b')].map((e) => e.textContent).join('')) === '1234', `${tag} 數字鍵和刪除：輸入 1234`);
    ok(await hit(pg, '#jGo') && await hit(pg, '#jHost') && await hit(pg, '#jBack') && await hit(pg, '#jName'), `${tag} 加入、當主畫面、返回、暱稱都按得到`);
    await pg.click('#jHost'); await pg.waitForTimeout(250);
    ok(await page(pg) === 'lobby' && await vis(pg, '#qr') && await hit(pg, '#bBack'), `${tag} 「沒有大螢幕？當主畫面」→ 這支手機顯示 QR`);
    await pg.click('#bBack'); await pg.waitForTimeout(200);
    ok(await page(pg) === 'home', `${tag} 當主畫面再返回 → 第一頁`);
    await pg.click('#bMulti'); await pg.waitForTimeout(200);
    await pg.fill('#jName', '阿明'); for (const k of ['4', '8', '2', '7']) await pg.click(`#jKp button[data-k="${k}"]`);
    await Promise.all([pg.waitForURL(/pad\.html\?c=4827/, { timeout: 5000 }).catch(() => {}), pg.click('#jGo')]);
    ok(/pad\.html\?c=4827/.test(pg.url()), `${tag} 按加入 → 進搖桿頁 pad.html?c=4827`);
    ok(await pg.evaluate(() => localStorage.getItem('coop-name')) === '阿明', `${tag} 暱稱有記住`);
    ok(pg.errs.length === 0, `${tag} 沒有程式錯誤` + (pg.errs.length ? '：' + pg.errs[0] : ''));
    await pg.close();
  }
}
// ── 舊網址都還能用
{ const pg = await open('pad.html?c=4827', { width: 402, height: 680 }, true);
  await pg.evaluate(() => localStorage.setItem('coop-name', '阿明')); await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(1500);
  const st = await pg.evaluate(() => ({ code: document.querySelector('#code').value, name: document.querySelector('#name').value, err: document.querySelector('#err').textContent }));
  ok(st.code === '4827' && st.name === '阿明' && st.err !== '', `掃 QR 的網址（pad.html?c=場次碼）帶入場次碼和記住的暱稱，馬上去連線（這台測試機沒網路，所以顯示：${st.err}）`); await pg.close(); }
for (const [u, sel] of [['', '#bMulti'], ['pad.html', '#code']]) { const pg = await open(u, { width: 402, height: 680 }, true); await pg.waitForTimeout(300);   // 手機上點兩下不要放大網頁（12/24）
  const ta = await pg.evaluate((s) => ({ b: getComputedStyle(document.body).touchAction, e: getComputedStyle(document.querySelector(s)).touchAction, v: document.querySelector('meta[name=viewport]').content }), sel);
  ok(ta.b === 'none' && ta.e === 'none' && /user-scalable=no/.test(ta.v), `${u || '主畫面'} 整頁 touch-action: none（${ta.b}／${ta.e}）`);
  // 點兩下：第二下 touchend 被擋掉（不放大），按鈕照樣有反應
  const r = await pg.evaluate((s) => { const el = document.querySelector(s), bb = el.getBoundingClientRect(), x = bb.left + bb.width / 2, y = bb.top + bb.height / 2; let clicks = 0; el.addEventListener('click', () => clicks++);
    const te = () => { const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); const ev = new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [t] }); el.dispatchEvent(ev); return ev.defaultPrevented; };
    const p1 = te(); const p2 = te(); const g = new Event('gesturestart', { cancelable: true }); document.dispatchEvent(g); return { p1, p2, clicks, g: g.defaultPrevented }; }, u ? '#start' : sel);   // 搖桿頁測「加入」鈕（輸入框本來就不攔，打字照常）
  ok(!r.p1 && r.p2 && r.g && r.clicks === 1, `${u || '主畫面'} 第二下被擋掉不放大、兩指縮放擋掉、按鈕補一次點擊（${JSON.stringify(r)}）`); await pg.close(); }
{ const pg = await open('', { width: 874, height: 402 }, true); await pg.waitForTimeout(1500);
  ok(await pg.evaluate(() => document.body.classList.contains('l3d') && !!window.__coop.R3), '不加參數打開就是 3D（iPhone 橫拿 874×402）'); await pg.close(); }
{ const pg = await b.newPage({ viewport: { width: 874, height: 402 }, isMobile: true, hasTouch: true });
  await pg.route(/three@0\.160\.0/, (r) => r.abort()); await pg.route(/naikaifont|workers\.dev|fonts\.g/, (r) => r.abort());
  await pg.goto(BASE, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
  const n = await pg.evaluate(() => { const e = document.getElementById('note3d'); return e ? e.textContent : ''; });
  ok(/簡易畫面/.test(n) && await vis(pg, '#note3d') && await vis(pg, '#bMulti') && !await pg.evaluate(() => document.body.classList.contains('l3d')), `three.js 載不到：上方說明「${n}」，第一頁照樣能按`); await pg.close(); }
{ const pg = await b.newPage({ viewport: { width: 874, height: 402 }, isMobile: true, hasTouch: true });
  await pg.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
  if (process.env.THREE) await pg.route(/three@0\.160\.0\/build\/three\.module\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.THREE) }));
  await pg.route(/naikaifont|workers\.dev|fonts\.g/, (r) => r.abort());
  await pg.goto(BASE, { waitUntil: 'load' }); await pg.waitForTimeout(1500);
  const n = await pg.evaluate(() => { const e = document.getElementById('note3d'); return e ? e.textContent : ''; });
  ok(/簡易畫面/.test(n) && await vis(pg, '#bSolo'), `裝置沒有 WebGL：上方說明「${n}」，第一頁照樣能按`);
  await pg.click('#bSolo'); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => !!window.__coop.G.L), '沒有 WebGL 也能開始玩（簡易畫面）'); await pg.close(); }
{ const pg = await open('', { width: 874, height: 370 }, true); await pg.click('#bSet1'); await pg.waitForTimeout(300);   // 手機橫拿：設定面板放不下要能捲，手指落在裡面任何一列都要能捲（12/25 協調者）
  const r = await pg.evaluate(() => { const pn = document.querySelector('#settings .pn'), all = [pn, ...pn.querySelectorAll('*')], bad = all.filter((e) => !/pan-y|auto/.test(getComputedStyle(e).touchAction)).map((e) => e.id || e.className || e.tagName);
    return { n: all.length, bad, over: pn.scrollHeight > pn.clientHeight, oy: getComputedStyle(pn).overflowY }; });
  ok(r.bad.length === 0 && /auto|scroll/.test(r.oy), `874×370 設定面板裡 ${r.n} 個元素的 touch-action 都含 pan-y、面板可捲（放不下：${r.over}；不含的：${r.bad.join(',') || '無'}）`); await pg.close(); }
// 12/28 Steven：「互動操作的按鈕為什麼不排在右下角方便大拇指操作的人體工學弧形？」一個人玩的觸控鍵：跳在右下角，拿燈和三顆指揮鍵沿著弧線往上；都在安全區內、不互相重疊、字不斷行、按得到
for (const [vp, safe, phone] of [[{ width: 874, height: 402 }, 62, true], [{ width: 812, height: 375 }, 44, true], [{ width: 1180, height: 820 }, 0, false]]) {
  const pg = await b.newPage({ viewport: vp, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  if (process.env.THREE) await pg.route(/three@0\.160\.0\/build\/three\.module\.js/, (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(process.env.THREE) }));
  await pg.route(/naikaifont|workers\.dev|fonts\.g/, (r) => r.abort()); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(String(e)));
  await pg.goto(BASE + (safe ? '?safe=' + safe : ''), { waitUntil: 'load' }); await pg.waitForTimeout(800); await pg.click('#bSolo'); await pg.waitForTimeout(900);
  const r = await pg.evaluate((safe) => {
    const sel = ['#tJ', '#tA', '#cmdBar [data-c="follow"]', '#cmdBar [data-c="stay"]', '#cmdBar [data-c="catch"]'], rs = sel.map((q) => document.querySelector(q).getBoundingClientRect());
    const W = innerWidth, H = innerHeight, c = (r) => [r.left + r.width / 2, r.top + r.height / 2], J = c(rs[0]);
    const inSafe = rs.every((r) => r.width > 0 && r.left >= 0 && r.right <= W - safe + 0.5 && r.bottom <= H && r.top >= 0);
    let overlap = 0; for (let i = 0; i < rs.length; i++) for (let k = i + 1; k < rs.length; k++) { const [a, b2] = [c(rs[i]), c(rs[k])]; if (Math.hypot(a[0] - b2[0], a[1] - b2[1]) < (rs[i].width + rs[k].width) / 2 - 0.5) overlap++; }
    const ang = rs.slice(1).map((r) => { const [x, y] = c(r); return Math.round(Math.atan2(J[1] - y, x - J[0]) * 180 / Math.PI); });   // 從「跳」看過去的角度（180＝正左邊、90＝正上方）
    const lines = [...document.querySelectorAll('#cmdBar button')].map((e) => { const rg = document.createRange(); rg.selectNodeContents(e.firstChild); return new Set([...rg.getClientRects()].map((q) => Math.round(q.top))).size; });
    const hitOk = sel.every((q) => { const e = document.querySelector(q), b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return t && (t === e || e.contains(t)); });
    const jumpCorner = rs.every((r, i) => i === 0 || c(r)[0] < J[0] + r.width) && rs.every((r, i) => i === 0 || c(r)[1] <= J[1] + 1);
    return { inSafe, overlap, ang, lines, hitOk, jumpCorner, top: document.body.classList.contains('tkeys') };
  }, safe);
  const fan = r.ang.every((a, i) => i === 0 || a < r.ang[i - 1]);
  ok(r.top && r.inSafe && r.overlap === 0 && r.lines.every((n) => n === 1) && r.hitOk && r.jumpCorner && fan, `${vp.width}×${vp.height} 一個人玩的觸控鍵沿著右下角的弧線（從跳看過去：拿燈、跟我來、站這裡、接燈 = ${r.ang.join('°、')}°），在安全區內、不重疊、字一行、按得到`);
  ok(pg.errs.length === 0, `${vp.width}×${vp.height} 觸控鍵弧線沒有程式錯誤` + (pg.errs.length ? '：' + pg.errs[0] : '')); await pg.close();
}
for (const q of ['?3d=1', '?fps=1', '?low=1', '?3d=1&low=1']) { const pg = await open(q, { width: 1280, height: 720 }); await pg.waitForTimeout(500);
  ok(pg.errs.length === 0 && await vis(pg, '#bMulti'), `舊網址 ${q} 打得開、第一頁正常`); await pg.close(); }
await b.close();
console.log(process.exitCode ? '\n有沒過的項目' : '\n全部通過');
