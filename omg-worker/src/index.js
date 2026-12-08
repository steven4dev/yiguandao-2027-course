/* 房間伺服器（Cloudflare Worker + Durable Objects）
   - 一個房間 = 一個 Durable Object（名字是 5 碼房號），WebSocket 連線，使用休眠 API
   - 房主的瀏覽器跑整場遊戲（含電腦角色），其他人只送操作、收畫面快照；伺服器只管座位、選角、轉送、斷線
   - 開房要暗號（Worker secret：PASS，不寫在程式碼裡）；拿到房號或邀請連結的人直接進房
   - 只存暱稱與角色，不存任何個資；房間閒置 30 分鐘自動清掉 */
import { DurableObject } from 'cloudflare:workers';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LEN = 5, MAXP = 6, MAX_WATCHERS = 8, IDLE_MS = 30 * 60 * 1000, MAX_MSG = 600, MAX_SNAP = 16000;
const CHARS = ['soy', 'judge', 'pinky', 'nose', 'grandma', 'elder', 'mage'];
const CFG = (env) => ({ DC_GRACE: +env.DC_GRACE_MS || 15000, HOST_GRACE: +env.HOST_GRACE_MS || 8000 });
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': allowed(env, o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
const genCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LEN))].map((x) => ALPHABET[x % ALPHABET.length]).join('');
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, 10) || '玩家';
// 暗號比對：長度不同也走完整流程，避免從回應時間猜出來
const samePass = (a, b) => { a = String(a || ''); b = String(b || ''); if (!b) return false; let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    if (url.pathname === '/api/create' && req.method === 'POST') {
      let body = {}; try { body = await req.json(); } catch (e) {}
      if (!samePass(body.pass, env.PASS)) return json({ error: 'pass' }, 403, c);
      for (let i = 0; i < 8; i++) {
        const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', { method: 'POST' });
        if (r.status === 200) return json({ code }, 200, c);
      }
      return json({ error: 'busy' }, 503, c);
    }
    if (url.pathname === '/api/pass' && req.method === 'POST') {   // 只驗暗號（入口頁用）
      let body = {}; try { body = await req.json(); } catch (e) {}
      return samePass(body.pass, env.PASS) ? json({ ok: true }, 200, c) : json({ ok: false }, 403, c);
    }
    const m = url.pathname.match(/^\/api\/room\/([A-Za-z0-9]{3,8})(\/ws)?$/);
    if (m) {
      const code = normCode(m[1]); if (code.length !== CODE_LEN) return json({ error: 'bad_code' }, 400, c);
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      if (m[2] === '/ws') {
        if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
        if (!allowed(env, req.headers.get('Origin'))) return new Response('forbidden origin', { status: 403 });
        return stub.fetch('https://room/ws', req);
      }
      const r = await stub.fetch('https://room/info'); return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...c } });
    }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'omg-room' }, 200, c);
    return json({ error: 'not_found' }, 404, c);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.s = null; this.cfg = CFG(env); ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  async save() { await this.ctx.storage.put('s', this.s); await this.schedule(); }
  newState() { return { phase: 'lobby', host: null, total: 4, roster: null, game: 0, players: {}, touched: Date.now() }; }

  list() { return Object.values(this.s.players).sort((a, b) => a.slot - b.slot); }
  byPid(pid) { return this.s.players[pid] || null; }
  sockets() { return this.ctx.getWebSockets().filter((w) => w !== this.closing); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  online(pid) { return this.sockets().some((w) => this.att(w).pid === pid); }
  watchers() { return this.sockets().filter((w) => this.att(w).watch); }
  sendWs(w, obj) { try { w.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch (e) {} }
  sendPid(pid, obj) { for (const w of this.sockets()) if (this.att(w).pid === pid) this.sendWs(w, obj); }
  hostSlot() { const h = this.byPid(this.s.host); return h ? h.slot : -1; }
  // 房主不在線：交給下一位在線的玩家
  pickHost() { const s = this.s; if (s.host && this.byPid(s.host) && this.online(s.host)) return; const n = this.list().find((p) => this.online(p.pid)) || this.list()[0]; s.host = n ? n.pid : null; }

  snapshot(forPid) {
    const s = this.s, me = forPid ? this.byPid(forPid) : null;
    return { t: 'state', phase: s.phase, game: s.game, total: s.total, host: this.hostSlot(), you: me ? me.slot : -1, roster: s.roster,
      players: this.list().map((p) => ({ slot: p.slot, name: p.name, ch: p.ch, on: this.online(p.pid) })), watchers: this.watchers().length };
  }
  broadcast() { for (const w of this.sockets()) this.sendWs(w, this.snapshot(this.att(w).pid)); }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') { if (this.s) return new Response('exists', { status: 409 }); this.s = this.newState(); await this.save(); return new Response('ok'); }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') { const n = this.list().length; return json({ exists: true, phase: this.s.phase, players: n, full: n >= MAXP }); }
    if (url.pathname === '/ws') { const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] }); }
    return new Response('not found', { status: 404 });
  }

  backToLobby() { const s = this.s; s.phase = 'lobby'; s.roster = null; for (const [pid, p] of Object.entries(s.players)) if (p.gone) delete s.players[pid]; this.pickHost(); }

  async webSocketMessage(ws, raw) {
    if (!this.s) { ws.close(1011, 'no room'); return; }
    if (typeof raw !== 'string') return;
    const a = this.att(ws), s = this.s;
    // 房主送出的畫面快照：原封不動轉給其他人（不解析，省時間）
    if (raw.startsWith('{"t":"g"')) {
      if (raw.length > MAX_SNAP || !a.pid || a.pid !== s.host || s.phase !== 'game') return;
      for (const w of this.sockets()) if (this.att(w).pid !== a.pid) this.sendWs(w, raw);
      return;
    }
    if (raw.length > MAX_MSG) { ws.close(1009, 'too big'); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    s.touched = Date.now();
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong', c: m.c }); return; }
    if (m.t === 'join' && m.watch) {
      if (this.watchers().filter((w) => w !== ws).length >= MAX_WATCHERS) { this.sendWs(ws, { t: 'error', code: 'watch_full' }); return; }
      ws.serializeAttachment({ watch: true }); this.sendWs(ws, { t: 'welcome', watch: true }); this.broadcast(); return;
    }
    if (m.t === 'join') {
      let p = m.pid && s.players[m.pid] ? s.players[m.pid] : null;   // 斷線重連：用通行碼拿回原座位
      if (!p) {
        const used = this.list().map((q) => q.slot), slot = [0, 1, 2, 3, 4, 5].find((i) => !used.includes(i));
        if (slot === undefined) { this.sendWs(ws, { t: 'error', code: 'full' }); return; }
        const taken = this.list().map((q) => q.ch), want = CHARS.includes(m.ch) && !taken.includes(m.ch) ? m.ch : CHARS.find((c) => !taken.includes(c));
        const pid = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        p = s.players[pid] = { pid, slot, name: cleanName(m.name), ch: want, dc: 0, gone: false };
      } else { p.dc = 0; p.gone = false; if (m.name) p.name = cleanName(m.name); }
      for (const w of this.sockets()) if (w !== ws && this.att(w).pid === p.pid) { try { w.close(1000, 'replaced'); } catch (e) {} }
      ws.serializeAttachment({ pid: p.pid });
      if (s.phase === 'lobby' || !s.host) this.pickHost();   // 遊戲中房主只是短暫斷線：不換人（房主的瀏覽器在跑整場遊戲）
      this.sendWs(ws, { t: 'welcome', pid: p.pid, slot: p.slot });
      await this.save(); this.broadcast(); return;
    }
    if (a.watch) return;
    const me = this.byPid(a.pid); if (!me) return;
    const isHost = s.host === me.pid;
    if (m.t === 'pick' && s.phase === 'lobby') {
      if (CHARS.includes(m.ch) && !this.list().some((q) => q !== me && q.ch === m.ch)) me.ch = m.ch;
      else this.sendWs(ws, { t: 'error', code: 'taken' });
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'name') { me.name = cleanName(m.name); await this.save(); this.broadcast(); return; }
    if (m.t === 'set' && isHost && s.phase === 'lobby') { const n = m.total | 0; if (n >= 2 && n <= MAXP) s.total = n; await this.save(); this.broadcast(); return; }
    if (m.t === 'start' && isHost && s.phase === 'lobby') {
      const ps = this.list().filter((p) => this.online(p.pid)); if (!ps.length) return;
      s.phase = 'game'; s.game++; s.roster = ps.map((p) => ({ slot: p.slot, ch: p.ch, name: p.name })); s.total = Math.max(s.total, ps.length);
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'end' && isHost && s.phase === 'game') { this.backToLobby(); await this.save(); this.broadcast(); return; }
    // 操作：轉給房主
    if (m.t === 'i' && s.phase === 'game' && !isHost && s.roster && s.roster.some((r) => r.slot === me.slot)) {
      const f = (v) => { v = Math.round((+v || 0) * 100) / 100; return v < -1 ? -1 : v > 1 ? 1 : v; };
      this.sendPid(s.host, { t: 'i', s: me.slot, x: f(m.x), z: f(m.z), a: m.a ? 1 : 0, d: m.d ? 1 : 0, u: m.u ? 1 : 0 });
      return;
    }
    if (m.t === 'leave') {
      if (s.phase === 'lobby') delete s.players[me.pid]; else me.gone = true;
      try { ws.close(1000, 'bye'); } catch (e) {}
      if (isHost) { s.host = null; if (s.phase === 'game') this.backToLobby(); else this.pickHost(); }
      await this.save(); this.broadcast(); return;
    }
  }

  async webSocketClose(ws) {
    if (!this.s) return; const a = this.att(ws); this.closing = ws;
    if (a.pid && this.byPid(a.pid) && !this.online(a.pid)) this.byPid(a.pid).dc = Date.now();
    if (this.s.phase === 'lobby') this.pickHost();
    await this.save(); this.broadcast(); this.closing = null;
  }
  async webSocketError(ws) { await this.webSocketClose(ws); }

  async schedule() {
    const s = this.s; if (!s) return; let at = s.touched + IDLE_MS;
    for (const p of this.list()) if (p.dc) at = Math.min(at, p.dc + (p.pid === s.host && s.phase === 'game' ? this.cfg.HOST_GRACE : this.cfg.DC_GRACE));
    await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 200));
  }
  async alarm() {
    const s = this.s; if (!s) return; const now = Date.now();
    if (now - s.touched > IDLE_MS && !this.sockets().length) { await this.ctx.storage.deleteAll(); this.s = null; return; }
    if (now - s.touched > IDLE_MS) s.touched = now;
    let changed = false;
    for (const [pid, p] of Object.entries(s.players)) {
      if (!p.dc) continue;
      if (this.online(pid)) { p.dc = 0; continue; }
      const grace = pid === s.host && s.phase === 'game' ? this.cfg.HOST_GRACE : this.cfg.DC_GRACE;
      if (now - p.dc < grace) continue;
      changed = true; p.dc = 0;
      if (pid === s.host && s.phase === 'game') { p.gone = true; s.host = null; this.backToLobby(); }   // 房主斷線太久：這場結束，回房間
      else if (s.phase === 'lobby') delete s.players[pid];
      else p.gone = true;
      if (s.host === pid) { s.host = null; this.pickHost(); }
    }
    if (changed) { await this.save(); this.broadcast(); } else await this.schedule();
  }
}
