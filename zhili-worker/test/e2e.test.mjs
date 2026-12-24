// 真的開一台本機伺服器測一整場：node zhili-worker/test/e2e.test.mjs（約 4 分鐘，因為伺服器會核對真實時間）
// 先開：wrangler dev -c zhili-worker/wrangler.toml -c account-worker/wrangler.toml --port 8792 --local（account-worker/.dev.vars 放測試用金鑰）
import { play } from '../../islands/zhili-game/tests/run.mjs';
import { SIM_VER, HZ, buildCourse } from '../../islands/zhili-game/sim.js';
const API = process.env.API || 'http://localhost:8792', KEY = process.env.KEY || 'test-session-key-local', O = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x) => { c ? pass++ : fail++; console.log((c ? '✅ ' : '❌ ') + m, c ? '' : JSON.stringify(x)); };
const post = async (p, b, o = O) => { const go = () => fetch(API + p, { method: 'POST', headers: { Origin: o }, body: typeof b === 'string' ? b : JSON.stringify(b) }), r = await go().catch(go); return { s: r.status, ...(await r.json()) }; };
const b64 = (x) => Buffer.from(x).toString('base64url'), key = await crypto.subtle.importKey('raw', new TextEncoder().encode(KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const token = async (u) => { const p = b64(JSON.stringify({ u, e: Date.now() + 9e6 })); return p + '.' + b64(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(p)))); };
const A = await token('t-a' + Date.now()), B = await token('t-b' + Date.now()), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
ok((await fetch(API + '/health').then((r) => r.json())).account, '伺服器活著，接得到帳號伺服器');
ok((await post('/api/start', { sim: SIM_VER }, 'https://evil.example')).s === 403, '別的網站不能用'); ok((await post('/api/start', { sim: 999 })).error === 'version', '舊版本：請重新整理'); ok((await post('/api/start', '{')).s === 400, '壞掉的內容');
const bad = await post('/api/start', { sim: SIM_VER, gender: 'qian' }); ok((await post('/api/finish', { id: bad.id, k: bad.k, log: '1A5B', lost: 0 })).error === 'log', '沒走完的紀錄：拒收'); ok((await post('/api/claim', { id: bad.id, k: bad.k, t: A, name: '小明' })).error === 'gone', '沒有滿分：不能登記');
const run = await post('/api/start', { sim: SIM_VER, gender: 'kun' }); ok(run.id && run.k && run.seed, '發題目種子 ' + run.seed); const t0 = Date.now();
const g = play({ ch: 7, hint: 0, seed: run.seed, gender: 'kun' }); ok(g.perfect, `機器人滿分 ${(g.ms / 1000).toFixed(3)} 秒（算了 ${((Date.now() - t0) / 1000).toFixed(0)} 秒）`);
ok((await post('/api/finish', { id: run.id, k: run.k, log: g.log, lost: 0 })).error === 'fast', '太快交：拒收');
const T = Math.round(g.ms / 1000 * HZ); for (const f of [.3, .55, .8]) { const at = t0 + 3300 + g.ms * f - Date.now(); if (at > 0) await sleep(at); await post('/api/beat', { id: run.id, k: run.k, t: Math.round(T * f) }); }
await sleep(Math.max(0, t0 + 3500 + g.ms - Date.now())); const h0 = Date.now(), j = await post('/api/finish', { id: run.id, k: run.k, log: g.log, lost: 0 }); ok(j.perfect && j.ms === g.ms && j.rank >= 1, `真實時間到了再交：收下，伺服器重跑 ${Date.now() - h0} 毫秒`, j);
ok((await post('/api/finish', { id: run.id, k: run.k, log: g.log, lost: 0 })).ms === g.ms, '網路斷掉重送：同一個結果'); ok((await post('/api/finish', { id: run.id, k: run.k, log: g.log + '1A', lost: 0 })).error === 'used', '換一份再交：拒收');
ok((await post('/api/claim', { id: run.id, k: run.k, t: 'x.y', name: '小明' })).error === 'auth', '沒登入：不能上榜'); ok((await post('/api/claim', { id: run.id, k: run.k, t: A, name: '明明上帝' })).error === 'holy', '名號不能當名字');
const c = await post('/api/claim', { id: run.id, k: run.k, t: A, name: '測試員' }); ok(c.ok && c.ms === g.ms, '上榜', c); ok((await post('/api/claim', { id: run.id, k: run.k, t: B, name: '別人' })).error === 'used', '同一場不能給第二個帳號');
let l = await post('/api/board', { t: A }); ok(l.top.some((r) => r.me && r.n === '測試員') && l.me.rank >= 1 && !JSON.stringify(l).includes('t-a'), '榜上看得到自己，沒有帳號資料'); ok(!(await post('/api/board', {})).me, '沒登入也能看榜');
await post('/api/name', { t: A, name: '改名了' }); l = await post('/api/board', { t: A }); ok(l.me.n === '改名了', '改名字'); await post('/api/leave', { t: A }); ok(!(await post('/api/board', { t: A })).me, '不要上榜：拿掉');
let n = 0; for (let i = 0; i < 45; i++) if ((await post('/api/start', { sim: SIM_VER })).error === 'rate') n++; ok(n > 0, '同一個地方短時間開太多場：擋下');
console.log(`${pass} 過，${fail} 沒過`); process.exitCode = fail ? 1 : 0;
