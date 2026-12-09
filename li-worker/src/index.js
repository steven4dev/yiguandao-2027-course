/* 禮的偵探・搶答伺服器
   - 一場搶答 = 一個 Durable Object（名字是 4 碼場號），WebSocket 連線，使用休眠 API
   - 投影的電腦是「主持」（建場時拿到 hostKey，重新整理後用它拿回主持權）；每位同修用手機選組別、按搶答
   - 伺服器只管：誰先按（以伺服器收到的先後為準）、搶答順序、各組分數
   - 不存任何個資，只存暱稱與組別；閒置 6 小時自動清掉
   階段 phase：idle（還沒開放）→ armed（開放搶答）→ answer（有人搶到，等主持判定）
   主持按「下一位」把答題權交給第二個按的組；都輪完了回到 armed，讓還沒按的組繼續搶 */
import { DurableObject } from 'cloudflare:workers';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 去掉容易看錯的 I、O、0、1
const CODE_LEN = 4, MAX_TEAMS = 8, MAX_SOCKETS = 120, IDLE_MS = 6 * 60 * 60 * 1000, MAX_MSG = 600;
const EARLY_LOCK = (env) => +env.EARLY_LOCK_MS || 1500;   // 還沒開放就按：鎖 1.5 秒（防止一直狂按）
const cors = (env, req) => { const o = req.headers.get('Origin') || '', ok = allowed(env, o); return { 'Access-Control-Allow-Origin': ok ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra } });
const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
const rand = (n, abc = ALPHABET) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => abc[x % abc.length]).join('');
const cleanName = (s, def = '') => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12) || def;
const int = (v, lo, hi) => { v = Math.round(+v || 0); return v < lo ? lo : v > hi ? hi : v; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    if (url.pathname === '/api/create' && req.method === 'POST') {
      if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden' }, 403, c);
      for (let i = 0; i < 8; i++) {
        const code = rand(CODE_LEN), stub = env.ROOMS.get(env.ROOMS.idFromName(code)), r = await stub.fetch('https://room/init', { method: 'POST' });
        if (r.status === 200) { const { hostKey } = await r.json(); return json({ code, hostKey }, 200, c); }
      }
      return json({ error: 'busy' }, 503, c);
    }
    const m = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{2,8})(\/ws)?$/);
    if (m) {
      const code = normCode(m[1]); if (code.length !== CODE_LEN) return json({ error: 'bad_code' }, 400, c);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      if (m[2] === '/ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
        if (!allowed(env, req.headers.get('Origin'))) return new Response('forbidden origin', { status: 403 });
        return stub.fetch('https://room/ws', req);
      }
      const r = await stub.fetch('https://room/info'); return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...c } });
    }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'li-room' }, 200, c);
    return json({ error: 'not_found' }, 404, c);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.s = null; ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  async save() { this.s.touched = Date.now(); await this.ctx.storage.put('s', this.s); await this.ctx.storage.setAlarm(Date.now() + IDLE_MS); }
  newState(hostKey) {
    return { hostKey, phase: 'idle', round: 0, armedAt: 0, queue: [], cur: 0, players: {},
      teams: Array.from({ length: 4 }, (_, i) => ({ name: '', score: 0 })), touched: Date.now() };
  }

  sockets() { return this.ctx.getWebSockets(); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  send(w, obj) { try { w.send(JSON.stringify(obj)); } catch (e) {} }
  // 每組在線上的手機數（主持畫面顯示「第 2 組：3 支手機」）
  online() {
    const n = this.s.teams.map(() => 0);
    for (const w of this.sockets()) { if (w === this.closing) continue; const a = this.att(w); if (a.pid && this.s.players[a.pid]) { const t = this.s.players[a.pid].team; if (t >= 0 && t < n.length) n[t]++; } }
    return n;
  }
  snapshot(pid) {
    const s = this.s, me = pid ? s.players[pid] : null, on = this.online();
    return { t: 'state', phase: s.phase, round: s.round, cur: s.cur, queue: s.queue,
      teams: s.teams.map((t, i) => ({ name: t.name, score: t.score, online: on[i] })),
      you: me ? { team: me.team, name: me.name } : null };
  }
  broadcast() { for (const w of this.sockets()) if (w !== this.closing) this.send(w, this.snapshot(this.att(w).pid)); }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.s) return new Response('exists', { status: 409 });
      this.s = this.newState(rand(16)); await this.save(); return json({ hostKey: this.s.hostKey });
    }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') return json({ exists: true, teams: this.s.teams.length, phase: this.s.phase });
    if (url.pathname === '/ws') {
      if (this.sockets().length >= MAX_SOCKETS) return new Response('full', { status: 503 });
      const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return new Response('not found', { status: 404 });
  }

  async webSocketMessage(ws, raw) {
    if (!this.s || typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const now = Date.now(), a = this.att(ws), s = this.s;
    if (m.t === 'ping') return this.send(ws, { t: 'pong', c: m.c, now });

    // ── 主持 ──
    if (m.t === 'host') {
      if (m.key !== s.hostKey) return this.send(ws, { t: 'error', code: 'bad_key' });
      ws.serializeAttachment({ ...a, host: true }); this.send(ws, { t: 'welcome', host: true }); return this.send(ws, this.snapshot());
    }
    if (a.host) {
      let changed = true;
      if (m.t === 'teams') {   // 設定組數與組名（已經有的分數保留）
        const n = int(m.n, 2, MAX_TEAMS), names = Array.isArray(m.names) ? m.names : [];
        s.teams = Array.from({ length: n }, (_, i) => ({ name: cleanName(names[i]), score: s.teams[i] ? s.teams[i].score : 0 }));
        for (const p of Object.values(s.players)) if (p.team >= n) p.team = -1;
        s.queue = s.queue.filter((q) => q.team < n); if (s.cur >= s.queue.length) s.cur = 0;
      } else if (m.t === 'arm') { s.phase = 'armed'; s.round++; s.armedAt = now; s.queue = []; s.cur = 0; }
      else if (m.t === 'close') { s.phase = 'idle'; }
      else if (m.t === 'next') {   // 答錯：換下一個搶到的組；都輪完了就繼續開放給還沒按的組
        if (s.phase === 'answer') { s.cur++; if (s.cur >= s.queue.length) s.phase = 'armed'; }
      } else if (m.t === 'score') { const t = s.teams[int(m.team, 0, s.teams.length - 1)]; t.score = int(t.score + int(m.d, -10, 10), -99, 999); }
      else if (m.t === 'resetScores') { for (const t of s.teams) t.score = 0; s.phase = 'idle'; s.queue = []; s.cur = 0; }
      else changed = false;
      if (changed) { await this.save(); this.broadcast(); }
      return;
    }

    // ── 同修（手機）──
    if (m.t === 'join') {
      let pid = typeof m.pid === 'string' && s.players[m.pid] ? m.pid : null;
      if (!pid) { if (Object.keys(s.players).length >= 400) return this.send(ws, { t: 'error', code: 'full' }); pid = rand(12); }
      const team = Number.isInteger(m.team) && m.team >= 0 && m.team < s.teams.length ? m.team : (s.players[pid] ? s.players[pid].team : -1);
      s.players[pid] = { team, name: cleanName(m.name, s.players[pid] ? s.players[pid].name : '同修'), early: s.players[pid] ? s.players[pid].early || 0 : 0 };
      ws.serializeAttachment({ pid }); this.send(ws, { t: 'welcome', pid });
      await this.save(); this.broadcast(); return;
    }
    const p = a.pid ? s.players[a.pid] : null;
    if (!p) return;
    if (m.t === 'buzz') {
      if (p.team < 0) return this.send(ws, { t: 'error', code: 'no_team' });
      if (now < (p.early || 0)) return this.send(ws, { t: 'buzzed', ok: false, why: 'locked', wait: p.early - now });
      if (s.phase === 'idle') { p.early = now + EARLY_LOCK(this.env); await this.save(); return this.send(ws, { t: 'buzzed', ok: false, why: 'early', wait: EARLY_LOCK(this.env) }); }
      const have = s.queue.findIndex((q) => q.team === p.team);
      if (have >= 0) return this.send(ws, { t: 'buzzed', ok: false, why: 'team', order: have });   // 同組已經有人按了
      s.queue.push({ team: p.team, name: p.name, ms: now - s.armedAt });
      if (s.phase === 'armed') { s.phase = 'answer'; s.cur = s.queue.length - 1; }
      this.send(ws, { t: 'buzzed', ok: true, order: s.queue.length - 1 });
      await this.save(); this.broadcast(); return;
    }
  }
  async webSocketClose(ws) { this.closing = ws; try { ws.close(); } catch (e) {} if (this.s) this.broadcast(); this.closing = null; }
  async webSocketError(ws) { await this.webSocketClose(ws); }
  async alarm() {
    if (!this.s) return;
    if (Date.now() - this.s.touched >= IDLE_MS && this.sockets().length === 0) { await this.ctx.storage.deleteAll(); this.s = null; }
    else await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
  }
}
