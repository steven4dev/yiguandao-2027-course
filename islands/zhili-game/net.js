// 執禮之路・英雄榜連線。伺服器在 zhili-worker/（發題目種子、重跑整場驗證、記榜）；身分沿用群島的 LINE 登入。
import { accountState } from '../account.js?v=261225';
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// 網址參數 ?api= 只有本機測試能用：正式網站若也吃，別人傳一個連結就能把登入憑證騙走
export const API = LOCAL ? new URLSearchParams(location.search).get('api') || 'http://localhost:8792' : 'https://zhili-board.yiguandao2027.workers.dev';
async function post(path, body, ms = 9000, keepalive = false) {
  const c = new AbortController(), k = setTimeout(() => c.abort(), ms); try { const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body), signal: c.signal, credentials: 'omit', keepalive }); let j = {}; try { j = await r.json(); } catch (e) {} if (!r.ok) { const e = new Error(j.error || 'http' + r.status); e.code = j.error; throw e; } return j; } finally { clearTimeout(k); }
}
const tok = () => { const a = accountState().acct; return a ? a.t : ''; };
export const startRun = (gender, sim) => post('/api/start', { gender, sim }, 6000);
export const beat = (run, tick) => post('/api/beat', { id: run.id, k: run.k, t: tick }, 5000).catch(() => {});
export const finishRun = (run, log, lost) => post('/api/finish', { id: run.id, k: run.k, log, lost: Math.round(lost) }, 20000);
export const claim = (run, name) => post('/api/claim', { id: run.id, k: run.k, t: tok(), name });
export const board = () => post('/api/board', { t: tok() });
export const rename = (name) => post('/api/name', { t: tok(), name });
export const leave = () => post('/api/leave', { t: tok() });
export const loggedIn = () => !!tok();
