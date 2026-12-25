// 安全：正式網站上，會送出 LINE 登入憑證的程式不能從網址參數決定送到哪台伺服器。node account-worker/test/client-url.test.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../islands'), rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? '✅ ' : '❌ ') + m); };
const cut = (src, from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); if (i < 0 || j < 0) throw new Error('找不到 ' + from); return src.slice(i, j + to.length); };
const run = (code, ret, hostname, search) => new Function('location', code + `\nreturn ${ret};`)({ hostname, search }); const LIVE = 'steven4dev.github.io';
const A = cut(rd('account.js'), 'const LOCAL', "workers.dev';").replace('export ', ''), acc = (h, s) => run(A, 'ACCOUNT_API', h, s), AP = 'https://islands-account.yiguandao2027.workers.dev';
ok(acc(LIVE, '?acctapi=https://evil.example') === AP && acc(LIVE, '') === AP, '帳號：正式網站帶 ?acctapi= 也只連正式伺服器'); ok(acc('localhost', '?acctapi=http://localhost:9') === 'http://localhost:9' && acc('localhost', '') === 'http://localhost:8788', '帳號：本機測試可以指定');
const P = cut(rd('xuan-guan-rpg/index.html'), 'const PRES = (() => {', '})();'), pr = (h, s) => run(P, 'PRES', h, s), DP = 'wss://xuanguan-presence.yiguandao2027.workers.dev/ws';
ok(pr(LIVE, '?presence=wss://evil.example/ws').url === DP && pr(LIVE, '').url === DP, '玄關錄同修在線：正式網站帶 ?presence=wss:// 也只連正式伺服器'); ok(pr(LIVE, '?presence=0').on === false, '玄關錄：?presence=0 照樣能關'); ok(pr('localhost', '?presence=ws://localhost:8788/ws').url === 'ws://localhost:8788/ws', '玄關錄：本機測試可以指定');
const N = cut(rd('zhili-game/net.js'), 'const LOCAL', "workers.dev';").replace('export ', ''); ok(run(N, 'API', LIVE, '?api=https://evil.example') === 'https://zhili-board.yiguandao2027.workers.dev', '執禮之路英雄榜：同上');
// 每一頁載入的 account.js 都是同一個版本編號（同頁兩種寫法會變成兩份登入狀態）
const seen = new Set(), walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(js|html)$/.test(e.name)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:from |import\(|href=)['"]\.{1,2}\/account\.js([^'"]*)['"]/g)) seen.add(m[1]); } }; walk(ROOT); ok(seen.size === 1 && [...seen][0].startsWith('?v='), 'account.js 版本編號全站一致：' + [...seen]);
process.exitCode = bad ? 1 : 0;
