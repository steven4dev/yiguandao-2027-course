/* 房間伺服器（Cloudflare Worker + Durable Objects）
   - 一個房間 = 一個 Durable Object（名字是 5 碼房號），WebSocket 連線，使用休眠 API
   - 整場比賽由這裡跑（伺服器主控）：每 33 毫秒用 sim.js（和手機單機同一份規則）算一拍，
     把快照送給每支手機；手機只送操作、收快照。誰的網路慢都只影響自己，不會拖累別人
   - 斷線的玩家交給電腦 AI 代打，回來就還給他
   - 揪團（開島）不用暗號；拿到島號或邀請連結的人直接上島（PASS 只剩入口頁驗證用）
   - 只存暱稱與角色，不存任何個資；房間閒置 30 分鐘自動清掉 */
import { DurableObject } from 'cloudflare:workers';
import { createSim } from '../../islands/omg/play/sim.js';
import LONGXUAN from '../../islands/omg/play/packs/longxuan/rules.js';
// 角色包：每座島開島時決定用哪一包（之後的角色包加在這裡）
import BASE from '../../islands/omg/play/packs/base/rules.js';
const PACKS = { longxuan: LONGXUAN, base: BASE }, DEF_PACK = 'longxuan';
const packOf = (s) => PACKS[s && s.pack] || PACKS[DEF_PACK];
// 上島人次之外，另外幫全真群島記「累計造訪人次」（每打開一次群島加 1，只存數字）
const EXTRA_STATS = ['islands'];

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LEN = 5, MAXP = 7, MAX_WATCHERS = 8, IDLE_MS = 30 * 60 * 1000, MAX_MSG = 600, TICK_MS = 33, OVER_KEEP_MS = 8000;
const CFG = (env) => ({ DC_GRACE: +env.DC_GRACE_MS || 15000 });
const R2 = (v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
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
      // 揪團不用暗號：拿到這個遊戲連結的都是群組自己人
      const pack = PACKS[body.pack] ? body.pack : DEF_PACK;
      for (let i = 0; i < 8; i++) {
        const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init?pack=' + pack, { method: 'POST' });
        if (r.status === 200) return json({ code }, 200, c);
      }
      return json({ error: 'busy' }, 503, c);
    }
    if (url.pathname === '/api/pass' && req.method === 'POST') {   // 只驗暗號（入口頁用）
      let body = {}; try { body = await req.json(); } catch (e) {}
      return samePass(body.pass, env.PASS) ? json({ ok: true }, 200, c) : json({ ok: false }, 403, c);
    }
    if (url.pathname === '/api/stats') {   // 上島人次：每款各自累計（只存數字，不存任何人的資料）
      const stub = env.ROOMS.get(env.ROOMS.idFromName('#stats'));
      let r;
      if (req.method === 'POST') {
        if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden' }, 403, c);
        let body = {}; try { body = await req.json(); } catch (e) {}
        r = await stub.fetch('https://room/stat-add?pack=' + (PACKS[body.pack] || EXTRA_STATS.includes(body.pack) ? body.pack : DEF_PACK), { method: 'POST' });
      } else r = await stub.fetch('https://room/stat');
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...c } });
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
  newState(pack) { return { pack: PACKS[pack] ? pack : DEF_PACK, phase: 'lobby', host: null, total: 4, tm: 0, hp: 3, win: 5, roster: null, game: 0, players: {}, touched: Date.now() }; }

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
    return { t: 'state', pack: s.pack || DEF_PACK, phase: s.phase, game: s.game, total: s.total, tm: s.tm === 2 || s.tm === 3 ? s.tm : 0, hp: s.hp === 5 ? 5 : 3, win: s.win === 3 ? 3 : 5, host: this.hostSlot(), you: me ? me.slot : -1, roster: s.roster,
      players: this.list().map((p) => ({ slot: p.slot, name: p.name, ch: p.ch, on: this.online(p.pid) })), watchers: this.watchers().length };
  }
  broadcast() { for (const w of this.sockets()) this.sendWs(w, this.snapshot(this.att(w).pid)); }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/stat') return json((await this.ctx.storage.get('stats')) || {});
    if (url.pathname === '/stat-add') { const k = url.searchParams.get('pack'), st = (await this.ctx.storage.get('stats')) || {}; st[k] = (st[k] || 0) + 1; await this.ctx.storage.put('stats', st); return json(st); }
    if (url.pathname === '/init') { if (this.s) return new Response('exists', { status: 409 }); this.s = this.newState(url.searchParams.get('pack')); await this.save(); return new Response('ok'); }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') { const n = this.list().length; return json({ exists: true, pack: this.s.pack || DEF_PACK, phase: this.s.phase, players: n, full: n >= MAXP }); }
    if (url.pathname === '/ws') { const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] }); }
    return new Response('not found', { status: 404 });
  }

  /* ───── 比賽主迴圈 ───── */
  runSim() {
    this.stopSim();
    const s = this.s, P = packOf(s), def = (id) => P.roster.find((r) => r.id === id) || P.roster[0];
    const taken = s.roster.map((r) => r.ch), bots = P.roster.map((r) => r.id).filter((c) => !taken.includes(c)).sort(() => Math.random() - .5).slice(0, Math.max(0, s.total - s.roster.length));
    const G = { phase: 'menu', chars: [], projs: [], timers: [], fields: [], fx: [], maxf: s.hp === 5 ? 5 : 3, win: s.win === 3 ? 3 : 5 }, zones = Array.from({ length: 7 }, () => ({ state: 'ok', sinkT: 0, warnT: 0 }));
    this.ev = []; this.overAt = 0;
    const sim = createSim(G, { pack: P, zones, online: true, emit: (n, ...a) => { if (this.ev.length < 150) this.ev.push([n, ...a.map(R2)]); }, over: () => { this.overAt = Date.now(); } });
    const tm = s.tm === 2 || s.tm === 3 ? s.tm : 0, ros = s.roster.slice().sort((a, b) => a.slot - b.slot);   // 團隊模式：依座位順序輪流分紅、藍隊，電腦補到兩隊一樣多
    const hum = ros.map((r, i) => ({ def: def(r.ch), own: r.slot, name: r.name, ctl: 'net', team: tm ? i % 2 : -1 }));
    const cnt = [0, 1].map((t) => hum.filter((h) => h.team === t).length);
    sim.newMatch([...hum, ...bots.map((id) => { let team = -1; if (tm) { team = cnt[0] <= cnt[1] ? 0 : 1; cnt[team]++; } return { def: def(id), team }; })]);
    sim.startRound();
    this.sim = sim; this.G = G; this.simGame = s.game; this.last = Date.now(); this.n = 0;
    this.timer = setInterval(() => { try { this.stepSim(); } catch (e) { this.stopSim(); } }, TICK_MS);
  }
  stopSim() { if (this.timer) clearInterval(this.timer); this.timer = null; this.sim = null; this.G = null; }
  stepSim() {
    const now = Date.now(), G = this.G; let dt = Math.min(.1, (now - this.last) / 1000); this.last = now;
    const socks = this.sockets(); if (!socks.length) { this.stopSim(); this.backToLobby(); this.save(); return; }
    if (this.n++ % 10 === 0) {   // 斷線的人交給電腦代打
      const on = new Set(socks.map((w) => this.att(w).pid).filter(Boolean)), bySlot = {};
      for (const p of this.list()) bySlot[p.slot] = p.pid;
      for (const c of G.chars) if (c.own >= 0) { const want = on.has(bySlot[c.own]) ? 'net' : 'ai'; if (c.ctl !== want) { c.ctl = want; c.input.mx = c.input.mz = 0; c.input.atk = false; } }
    }
    while (dt > 0) { const d = Math.min(.05, dt); this.sim.tick(d); dt -= d; }
    const msg = JSON.stringify(this.sim.snapshot(this.ev)); this.ev = []; this.lastSnap = msg;
    for (const w of socks) this.sendWs(w, msg);
    if (G.phase === 'over' && this.overAt && now - this.overAt > OVER_KEEP_MS) { this.timer && clearInterval(this.timer); this.timer = null; }   // 成績出來了：停下來，留著最後一張快照
  }

  backToLobby() { this.stopSim(); this.lastSnap = null; const s = this.s; s.phase = 'lobby'; s.roster = null; for (const [pid, p] of Object.entries(s.players)) if (p.gone) delete s.players[pid]; this.pickHost(); }

  async webSocketMessage(ws, raw) {
    if (!this.s) { ws.close(1011, 'no room'); return; }
    if (typeof raw !== 'string') return;
    const a = this.att(ws), s = this.s;
    // 島被重新啟動過（例如伺服器更新）：比賽已經不在了，大家回島上集合
    if (s.phase === 'game' && (!this.sim || this.simGame !== s.game)) { this.backToLobby(); await this.save(); this.broadcast(); }
    if (raw.length > MAX_MSG) { ws.close(1009, 'too big'); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    s.touched = Date.now();
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong', c: m.c }); return; }
    if (m.t === 'join' && m.watch) {
      if (this.watchers().filter((w) => w !== ws).length >= MAX_WATCHERS) { this.sendWs(ws, { t: 'error', code: 'watch_full' }); return; }
      ws.serializeAttachment({ watch: true }); this.sendWs(ws, { t: 'welcome', watch: true }); this.broadcast(); if (this.lastSnap) this.sendWs(ws, this.lastSnap); return;
    }
    if (m.t === 'join') {
      let p = m.pid && s.players[m.pid] ? s.players[m.pid] : null;   // 斷線重連：用通行碼拿回原座位
      if (!p) {
        const used = this.list().map((q) => q.slot), slot = Array.from({ length: MAXP }, (_, i) => i).find((i) => !used.includes(i));
        if (slot === undefined) { this.sendWs(ws, { t: 'error', code: 'full' }); return; }
        const CH = packOf(s).roster.map((r) => r.id), taken = this.list().map((q) => q.ch), want = CH.includes(m.ch) && !taken.includes(m.ch) ? m.ch : CH.find((c) => !taken.includes(c));
        const pid = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        p = s.players[pid] = { pid, slot, name: cleanName(m.name), ch: want, dc: 0, gone: false };
      } else { p.dc = 0; p.gone = false; if (m.name) p.name = cleanName(m.name); }
      for (const w of this.sockets()) if (w !== ws && this.att(w).pid === p.pid) { try { w.close(1000, 'replaced'); } catch (e) {} }
      ws.serializeAttachment({ pid: p.pid });
      if (s.phase === 'lobby' || !s.host) this.pickHost();
      this.sendWs(ws, { t: 'welcome', pid: p.pid, slot: p.slot });
      await this.save(); this.broadcast(); if (this.lastSnap) this.sendWs(ws, this.lastSnap); return;
    }
    if (a.watch) return;
    const me = this.byPid(a.pid); if (!me) return;
    const isHost = s.host === me.pid;
    if (m.t === 'pick' && s.phase === 'lobby') {
      if (packOf(s).roster.some((r) => r.id === m.ch) && !this.list().some((q) => q !== me && q.ch === m.ch)) me.ch = m.ch;
      else this.sendWs(ws, { t: 'error', code: 'taken' });
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'name') { me.name = cleanName(m.name); await this.save(); this.broadcast(); return; }
    if (m.t === 'set' && isHost && s.phase === 'lobby') { if ((m.tm === 0 || m.tm === 2 || m.tm === 3) && !(m.tm && this.list().length > m.tm * 2)) s.tm = m.tm; const n = m.total | 0; if (s.tm) s.total = s.tm * 2; else if (n >= 2 && n <= MAXP) s.total = n; if (m.hp === 3 || m.hp === 5) s.hp = m.hp; if (m.win === 3 || m.win === 5) s.win = m.win; await this.save(); this.broadcast(); return; }
    if (m.t === 'start' && isHost && s.phase === 'lobby') {
      const ps = this.list().filter((p) => this.online(p.pid)); if (!ps.length) return;
      s.phase = 'game'; s.game++; s.roster = ps.map((p) => ({ slot: p.slot, ch: p.ch, name: p.name })); if (s.tm && ps.length > s.tm * 2) s.tm = 0; s.total = s.tm ? s.tm * 2 : Math.max(s.total, ps.length);
      this.runSim(); await this.save(); this.broadcast(); return;
    }
    if (m.t === 'end' && isHost && s.phase === 'game') { this.backToLobby(); await this.save(); this.broadcast(); return; }
    // 操作：直接套到自己的角色上（n：操作序號，放進快照回傳給本人量延遲）
    if (m.t === 'i' && s.phase === 'game' && this.sim) {
      const c = this.G.chars.find((q) => q.own === me.slot); if (!c) return;
      const f = (v) => { v = Math.round((+v || 0) * 100) / 100; return v < -1 ? -1 : v > 1 ? 1 : v; };
      c.ctl = 'net'; c.ack = (m.n >>> 0) % 1e9; c.input.mx = f(m.x); c.input.mz = f(m.z); c.input.ax = f(m.ax); c.input.az = f(m.az); c.input.atk = !!m.a; if (m.d) c.input.dash = true; if (m.u) c.input.ult = true;
      return;
    }
    if (m.t === 'leave') {
      if (s.phase === 'lobby') delete s.players[me.pid]; else me.gone = true;
      try { ws.close(1000, 'bye'); } catch (e) {}
      if (isHost) { s.host = null; this.pickHost(); }   // 比賽照打，島主換人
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
    for (const p of this.list()) if (p.dc) at = Math.min(at, p.dc + this.cfg.DC_GRACE);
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
      if (now - p.dc < this.cfg.DC_GRACE) continue;
      changed = true; p.dc = 0;
      if (s.phase === 'lobby') delete s.players[pid];
      else p.gone = true;
      if (s.host === pid) { s.host = null; this.pickHost(); }
    }
    if (changed) { await this.save(); this.broadcast(); } else await this.schedule();
  }
}
