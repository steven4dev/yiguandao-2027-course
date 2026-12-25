// 執禮之路・英雄榜：發題目種子、把整場按鍵重跑一次驗證、一個 LINE 帳號留一筆最好的成績。
// 隱私：不存 LINE 名字、頭像、email；只存自己取的榜上名字和帳號伺服器給的匿名代號。
import { DurableObject } from 'cloudflare:workers';
import { judge, checkName, order, SEEDS, SIM_VER, COURSE, PAST, KEEP, MAXLOG } from './rules.js';

const origins = (env) => (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const rand = (n = 18) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, (c) => ({ '+': '-', '/': '_', '=': '' }[c]));
async function whois(env, t) { if (typeof t !== 'string' || !t || t.length > 2000) return ''; try { const r = await env.ACCOUNT.fetch('https://islands-account/api/whoami', { method: 'POST', body: JSON.stringify({ t }) }); if (!r.ok) return ''; const j = await r.json(); return typeof j.who === 'string' ? j.who.slice(0, 40) : ''; } catch (e) { return ''; } }

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname, o = req.headers.get('Origin'), okO = o && origins(env).includes(o);
    const H = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...(okO ? { 'Access-Control-Allow-Origin': o, Vary: 'Origin' } : {}) }, send = (x, s = 200) => new Response(JSON.stringify(x), { status: s, headers: H });
    if (p === '/health') return send({ ok: true, sim: SIM_VER, course: COURSE, seeds: SEEDS.length, account: !!env.ACCOUNT });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400' } });
    if (req.method !== 'POST') return send({ error: 'method' }, 405); if (!okO) return send({ error: 'origin' }, 403);
    const raw = await req.text(); if (raw.length > MAXLOG + 4096) return send({ error: 'big' }, 413); let b; try { b = JSON.parse(raw); } catch (e) { return send({ error: 'json' }, 400); } if (!b || typeof b !== 'object') return send({ error: 'json' }, 400);
    const board = env.BOARD.get(env.BOARD.idFromName(COURSE)), run = () => (/^[\w-]{20,40}$/.test(b.id || '') ? env.RUNS.get(env.RUNS.idFromName(b.id)) : null);
    if (p === '/api/start') {
      if (b.sim !== SIM_VER) return send({ error: 'version' }, 409); const ip = req.headers.get('CF-Connecting-IP') || 'local'; if (!(await env.RATE.get(env.RATE.idFromName(ip)).hit())) return send({ error: 'rate' }, 429);
      const id = rand(), k = rand(), seed = SEEDS[crypto.getRandomValues(new Uint32Array(1))[0] % SEEDS.length]; await env.RUNS.get(env.RUNS.idFromName(id)).open({ k, seed, gender: b.gender === 'kun' ? 'kun' : 'qian' }); return send({ id, k, seed });
    }
    if (p === '/api/beat') { const r = run(); if (!r) return send({ error: 'gone' }, 404); return send(await r.beat(b.k, b.t | 0)); }
    if (p === '/api/finish') { const r = run(); if (!r) return send({ error: 'gone' }, 404); if (typeof b.log !== 'string' || b.log.length > MAXLOG) return send({ error: 'log' }, 400); const j = await r.finish(b.k, b.log, b.lost); if (j.error) return send(j, 409); if (j.perfect) j.rank = await board.rankOf(j.ms, Date.now()); return send(j); }
    if (p === '/api/claim') { const who = await whois(env, b.t); if (!who) return send({ error: 'auth' }, 401); const n = checkName(b.name); if (n.err) return send({ error: n.err }, 400); const r = run(); if (!r) return send({ error: 'gone' }, 404); const j = await r.take(b.k, who); if (j.error) return send(j, 409); return send(await board.put(who, n.name, j.ms, j.at)); }
    if (p === '/api/board') { const who = b.t ? await whois(env, b.t) : ''; return send(await board.list(who, (env.HIDE || '').split(',').map((s) => s.trim()).filter(Boolean))); }
    if (p === '/api/name') { const who = await whois(env, b.t); if (!who) return send({ error: 'auth' }, 401); const n = checkName(b.name); if (n.err) return send({ error: n.err }, 400); return send(await board.rename(who, n.name)); }
    if (p === '/api/leave') { const who = await whois(env, b.t); if (!who) return send({ error: 'auth' }, 401); for (const c of PAST) await env.BOARD.get(env.BOARD.idFromName(c)).leave(who); return send(await board.leave(who)); }
    return send({ error: 'path' }, 404);
  },
};

// 一場挑戰：發題時間、途中報到、驗過的成績。只能交一次；一小時後自動清掉
export class Run extends DurableObject {
  async open(o) { await this.ctx.storage.put('r', { ...o, t0: Date.now(), beats: [] }); await this.ctx.storage.setAlarm(Date.now() + 2 * KEEP); }
  async beat(k, t) { const r = await this.ctx.storage.get('r'); if (!r || r.k !== k || r.res) return { ok: false }; if (r.beats.length < 12 && t > 0 && (!r.beats.length || t > r.beats.at(-1)[0])) { r.beats.push([t, Date.now()]); await this.ctx.storage.put('r', r); } return { ok: true }; }
  async finish(k, log, lost) {
    const now = Date.now(), r = await this.ctx.storage.get('r'); if (!r || r.k !== k) return { error: 'gone' }; if (r.res) return r.log === log ? r.res : { error: 'used' };   // 網路斷掉重送同一份：回同一個結果
    const j = judge({ seed: r.seed, gender: r.gender, log, lost, t0: r.t0, now, beats: r.beats }); if (j.err) return { error: j.err };
    r.res = j; r.at = now; r.log = log.length < 100e3 ? log : ''; await this.ctx.storage.put('r', r); return j;
  }
  async take(k, who) { const r = await this.ctx.storage.get('r'); if (!r || r.k !== k || !r.res || !r.res.perfect) return { error: 'gone' }; if (r.by && r.by !== who) return { error: 'used' }; r.by = who; await this.ctx.storage.put('r', r); return { ms: r.res.ms, at: r.at }; }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
// 榜：一個帳號一筆最好的成績
export class Board extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS b (who TEXT PRIMARY KEY, pid TEXT, name TEXT, ms INTEGER, at INTEGER)'); ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS bi ON b (ms, at)'); }
  one(who) { return this.ctx.storage.sql.exec('SELECT * FROM b WHERE who = ?', who).toArray()[0]; }
  rankOf(ms, at) { return this.ctx.storage.sql.exec('SELECT COUNT(*) AS n FROM b WHERE ms < ? OR (ms = ? AND at < ?)', ms, ms, at).one().n + 1; }
  put(who, name, ms, at) { const c = this.one(who); if (!c) this.ctx.storage.sql.exec('INSERT INTO b VALUES (?, ?, ?, ?, ?)', who, rand(6), name, ms, at); else if (order({ ms, at }, c) < 0) this.ctx.storage.sql.exec('UPDATE b SET name = ?, ms = ?, at = ? WHERE who = ?', name, ms, at, who); else this.ctx.storage.sql.exec('UPDATE b SET name = ? WHERE who = ?', name, who); const n = this.one(who); return { ok: true, ms: n.ms, rank: this.rankOf(n.ms, n.at) }; }
  rename(who, name) { this.ctx.storage.sql.exec('UPDATE b SET name = ? WHERE who = ?', name, who); return { ok: true }; }
  leave(who) { this.ctx.storage.sql.exec('DELETE FROM b WHERE who = ?', who); return { ok: true }; }
  list(who, hide) { const all = this.ctx.storage.sql.exec('SELECT * FROM b ORDER BY ms, at LIMIT 80').toArray().filter((r) => !hide.includes(r.pid)).slice(0, 50), m = who && this.one(who); return { top: all.map((r) => ({ n: r.name, ms: r.ms, p: r.pid, me: r.who === who || undefined })), me: m && !hide.includes(m.pid) ? { n: m.name, ms: m.ms, rank: this.rankOf(m.ms, m.at) } : null }; }
}
// 同一個網路位址 10 分鐘最多開 40 場
export class Rate extends DurableObject { n = 0; t = 0; hit() { const now = Date.now(); if (now - this.t > 600e3) { this.t = now; this.n = 0; } return ++this.n <= 40; } }
