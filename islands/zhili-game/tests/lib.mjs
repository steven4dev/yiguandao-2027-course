// 開瀏覽器測試用的共用工具：不用開伺服器，也不連外網，網頁檔案直接從 repo 讀。
// 第一次先裝：npm i --prefix islands/zhili-game/tests --no-save playwright-core @sparticuz/chromium three@0.160.0
import { chromium } from 'playwright-core'; import sc from '@sparticuz/chromium'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const HERE = path.dirname(fileURLToPath(import.meta.url)), THREE = path.join(path.dirname(createRequire(import.meta.url).resolve('three')), 'three.module.min.js');
export const ROOT = process.env.ROOT ? path.resolve(process.env.ROOT) : path.resolve(HERE, '../../..');   // ROOT=別的資料夾，可以測另一份 repo
const MT = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', woff2: 'font/woff2', png: 'image/png', json: 'application/json', css: 'text/css', webmanifest: 'application/json' };
export async function browser() { return chromium.launch({ executablePath: process.env.CHROME || await sc.executablePath(), args: [...sc.args.filter((a) => !/single-process|no-zygote/.test(a)), '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], headless: true }); }
export async function page(b, w, h, o = {}) {
  const ph = Math.min(w, h) <= 500, cx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: o.dpr || (ph ? 2 : 1), isMobile: ph, hasTouch: !!(ph || o.touch) }), pg = await cx.newPage();
  await pg.route('**/*', (r) => { const u = new URL(r.request().url());
    if (u.host === 'localhost:8765') { let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ contentType: MT[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); }
    if (/three@0\.160\.0\/build\/three\.module(\.min)?\.js/.test(u.href)) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(THREE) });
    if (o.api) { const x = o.api(u, r.request()); if (x) return r.fulfill(x); } return r.abort(); });
  pg.on('pageerror', (e) => console.log('PAGEERR', String(e.stack || e).slice(0, 500))); return pg;
}
