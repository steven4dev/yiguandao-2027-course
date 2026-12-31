// 新年煙火秀測試用：打開頁面、自己控制時間。跑法見 show.mjs
import { pathToFileURL } from 'url'; const { serve, launch, newPage, sleep } = await import(pathToFileURL(process.env.NODE_LIB).href);
export { sleep };
/* 打開頁面 → stop() 停住畫面迴圈 → 之後時間由測試給：run(秒) 只跑動畫不畫圖（快轉），tick() 畫一格 */
export async function open(w, h, { q = '', page = '', dpr = 1, touch = w < 1000, init, hash = '', over = false, ask = false, ref, store = { 'islands-howto': '1' }, now } = {}) {
  const port = 9000 + Math.floor(Math.random() * 20000), s = await serve(port), b = await launch(), p = await newPage(b, w, h, { dpr, touch }); if (process.env.SOFT) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.evaluateOnNewDocument((store, now) => { try { for (const k in store) localStorage.setItem(k, store[k]); } catch (e) {}
    const pn = performance.now.bind(performance), dn = Date.now, shift = now ? now - dn() : 0; window.__vt = null; performance.now = () => __vt ?? pn(); const D = Date; const vnow = () => (__vt == null ? dn() : window.__d0 + (__vt - window.__v0)) + shift;
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(vnow()); } static now() { return vnow(); } };
    window.__freeze = () => { window.__v0 = pn(); window.__d0 = dn(); window.__vt = window.__v0; };
    const R = window.requestAnimationFrame.bind(window); window.__raf = { stop: false }; window.requestAnimationFrame = (f) => __raf.stop && /composer|rafStop/.test(String(f)) ? (__raf.tick = f, 0) : R(f); }, store, now);
  // ask：假裝瀏覽器還不准出聲音（iPhone 就是這樣），載入畫面會停在大按鈕；平常測試當作准許，直接開演
  await p.evaluateOnNewDocument((ask) => { const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (this.src.startsWith('data:')) return ask ? Promise.reject(new DOMException('no', 'NotAllowedError')) : Promise.resolve(); return play.call(this); }; }, ask);
  if (init) await p.evaluateOnNewDocument(init);
  p.base = `http://localhost:${port}/yiguandao-2027-course/islands/`; p.browser2 = b;
  await p.goto(`${p.base}${page}${q ? '?' + q : ''}${hash}`, { waitUntil: 'domcontentloaded', referer: ref ? p.base + ref : undefined });
  await p.waitForSelector('#labels .tag', { timeout: 30000 }).catch((e) => { console.log('沒跑起來', p.errs); process.exit(1); }); if (!page) await p.waitForFunction('window.__ny || window.__nyfail || window.__nyoff', { timeout: 60000 });
  if (over) await p.waitForFunction('window.__load && __load.over', { timeout: 60000 });   // 要點畫面的測試：等載入畫面收起來（它會擋住點擊）
  p.close2 = async () => { await b.close(); s.close(); };
  p.stop = async () => { await p.evaluate(() => { __raf.stop = true; }); await p.waitForFunction('__raf.tick', { timeout: 60000 }); await p.evaluate(() => { __freeze(); __ny.F.dbg.K.noGauge = true; __ny.K.SND.music = false; const c = __ny.K.composer; c.__r = c.render.bind(c); }); };
  p.run = (sec, dt = 0.05) => p.evaluate((sec, dt) => { const c = __ny.K.composer; c.render = () => {}; for (let t = 0; t < sec - 1e-6; t += dt) { __vt += dt * 1000; const f = __raf.tick; f(__vt); } c.render = c.__r; }, sec, dt);
  p.tick = () => p.evaluate(() => { __vt += 16; const f = __raf.tick; f(__vt); });
  return p;
}
