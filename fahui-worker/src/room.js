/* 法會小天使・多人房間（給 index.js 用；不依賴 Cloudflare，方便在 Node 直接測）
   - 一個房間 = 一個 Durable Object（名字是 5 碼房號），WebSocket 連線
   - 伺服器主控：用 game/fahui-sim.js（和單機同一份規則）每 50 毫秒算一拍，約每 0.1 秒把快照送給每支手機
   - 手機自己走路、每秒回報約 10 次位置（伺服器檢查不能瞬移）；拿東西、送東西、喊話都是一個小訊息，伺服器先確認人在旁邊才算
   - 斷線的小天使由電腦暫代（game/fahui-bot.js），15 秒內回來拿回座位
   - 開房要暗號（Worker secret PASS，不寫進檔案）；拿到房號或 LINE 邀請連結的人直接進房
   - 只存暱稱，不存任何個資；房間閒置 30 分鐘自動清掉 */
import { createSim, makeRng, SHOUTS, SPEED } from '../../game/fahui-sim.js';
import { createBot } from '../../game/fahui-bot.js';

export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 5, MAXP = 7, MAX_WATCHERS = 8, IDLE_MS = 30 * 60 * 1000, MAX_MSG = 400, TICK_MS = 50, SNAP_EVERY = 2;
export const TUNE = { patience: 2.5, timeScale: 2.5 };   // 和 3D 單機版一樣的難度
const CFG = (env) => ({ DC_GRACE: +env.DC_GRACE_MS || 15000 });
const R2 = (v) => Math.round(v * 100) / 100;
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': allowed(env, o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
export const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
export const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
const genCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LEN))].map((x) => ALPHABET[x % ALPHABET.length]).join('');
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>&"'\\]/g, '').trim().slice(0, 8) || '小天使';
// 暗號比對：長度不同也走完整流程，避免從回應時間猜出來；沒設定暗號時一律不通過
export const samePass = (a, b) => { a = String(a || ''); b = String(b || ''); if (!b) return false; let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; };

/* ───── Worker 入口（HTTP） ───── */
export async function handleFetch(req, env) {
  const url = new URL(req.url), c = cors(env, req);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
  if (url.pathname === '/api/create' && req.method === 'POST') {   // 開房要暗號（Q21）
    let body = {}; try { body = await req.json(); } catch (e) {}
    if (!samePass(body.pass, env.PASS)) return json({ error: 'bad_pass' }, 403, c);
    for (let i = 0; i < 8; i++) {
      const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', { method: 'POST' });
      if (r.status === 200) return json({ code }, 200, c);
    }
    return json({ error: 'busy' }, 503, c);
  }
  if (url.pathname === '/api/pass' && req.method === 'POST') {   // 只驗暗號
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
  if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'fahui-room', max: MAXP }, 200, c);
  return json({ error: 'not_found' }, 404, c);
}

/* 規則檔的事件要給誰：回傳 sim 裡的小天使編號，null＝大家都要 */
function eventTarget(k, a) {
  if (k === 'say') return a[0] && a[0].kind === 'me' ? a[0].pid : null;
  if (k === 'hint' || k === 'sfx') return a[1] ?? null;
  if (k === 'choice') return a[0];
  return null;
}
const NPC_KEYS = ['id', 'x', 'y', 'need', 'face', 'gender', 'state', 'wave', 'hidden', 'revealed', 'ask', 'limit', 'helper', 'crowd', 'gone', 'home', 'talking'];

/* ───── 房間（Durable Object）：Base 是 Cloudflare 的 DurableObject，測試時換成假的 ───── */
export const RoomBase = (Base) => class Room extends Base {
  constructor(ctx, env) { super(ctx, env); this.ctx = ctx; this.env = env; this.s = null; this.cfg = CFG(env); ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  async save() { await this.ctx.storage.put('s', this.s); await this.schedule(); }
  newState() { return { phase: 'lobby', host: null, mode: 'challenge', game: 0, roster: null, players: {}, touched: Date.now() }; }

  now() { return Date.now(); }
  list() { return Object.values(this.s.players).sort((a, b) => a.slot - b.slot); }
  byPid(pid) { return (pid && this.s.players[pid]) || null; }
  sockets() { return this.ctx.getWebSockets().filter((w) => w !== this.closing); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  online(pid) { return this.sockets().some((w) => this.att(w).pid === pid); }
  watchers() { return this.sockets().filter((w) => this.att(w).watch); }
  sendWs(w, obj) { try { w.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch (e) {} }
  hostSlot() { const h = this.byPid(this.s.host); return h ? h.slot : -1; }
  pickHost() { const s = this.s; if (s.host && this.byPid(s.host) && this.online(s.host)) return; const n = this.list().find((p) => this.online(p.pid)) || this.list()[0]; s.host = n ? n.pid : null; }
  simIdx(pid) { const r = this.s.roster; return r ? r.findIndex((q) => q.pid === pid) : -1; }

  lobby(forPid) {
    const s = this.s, me = this.byPid(forPid);
    return { t: 'state', phase: s.phase, mode: s.mode, game: s.game, host: this.hostSlot(), you: me ? me.slot : -1, me: me ? this.simIdx(me.pid) : -1,
      roster: s.roster ? s.roster.map((r) => ({ slot: r.slot, name: r.name })) : null,
      players: this.list().map((p) => ({ slot: p.slot, name: p.name, on: this.online(p.pid) })), watchers: this.watchers().length };
  }
  broadcast() { for (const w of this.sockets()) this.sendWs(w, this.lobby(this.att(w).pid)); }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') { if (this.s) return new Response('exists', { status: 409 }); this.s = this.newState(); await this.save(); return new Response('ok'); }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') { const n = this.list().length; return json({ exists: true, phase: this.s.phase, players: n, full: n >= MAXP }); }
    if (url.pathname === '/ws') { const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] }); }
    return new Response('not found', { status: 404 });
  }

  /* ───── 一局 ───── */
  runSim() {
    this.stopSim();
    const s = this.s, n = s.roster.length, seed = (Math.random() * 1e9) | 0;
    this.ev = []; this.sv = 0; this.svSent = new WeakMap();
    const sim = createSim({ level: 'temple', mode: s.mode, seed, players: n, tune: TUNE, reach: 2,
      emit: (k, ...a) => {
        if (k === 'spawn' || k === 'gone' || k === 'seat' || k === 'missed') this.sv++;   // 新朋友的固定資料變了，下一張快照要附上
        if (k === 'finish') this.result = a[0];
        if (this.ev.length < 200) this.ev.push({ to: eventTarget(k, a), e: [k, ...a] });
      } });
    this.sim = sim; this.simGame = s.game; this.result = null; this.last = this.now(); this.n = 0; this.overAt = 0;
    this.bots = sim.S.players.map((p, i) => createBot(sim, i, { seed: seed + i, tps: 3.3 }));
    this.ctl = sim.S.players.map(() => 'net');
    this.lastPos = sim.S.players.map((p) => ({ x: p.x, y: p.y, at: this.now() }));
    sim.start();
    this.timer = setInterval(() => { try { this.stepSim(); } catch (e) { this.stopSim(); } }, TICK_MS);
    this.flush(true);
  }
  stopSim() { if (this.timer) clearInterval(this.timer); this.timer = null; this.sim = null; this.bots = null; }
  stepSim(fixedDt) {
    const now = this.now(), sim = this.sim; if (!sim) return;
    let dt = fixedDt ?? Math.min(.15, (now - this.last) / 1000); this.last = now;
    const socks = this.sockets(); if (!socks.length && fixedDt == null) { this.stopSim(); this.backToLobby(); this.save(); return; }
    if (this.n++ % 10 === 0) this.checkCtl();
    while (dt > 0) {
      const d = Math.min(.05, dt);
      sim.update(d);
      for (let i = 0; i < this.bots.length; i++) if (this.ctl[i] === 'ai') this.bots[i].step(d);
      dt -= d;
    }
    if (this.n % SNAP_EVERY === 0 || this.ev.length) this.flush();
    if (sim.S.finished && !this.overAt) { this.overAt = now; this.flush(true); if (this.timer) clearInterval(this.timer); this.timer = null; }
  }
  // 斷線的人交給電腦代打，回來就還他
  checkCtl() {
    const on = new Set(this.sockets().map((w) => this.att(w).pid).filter(Boolean));
    this.s.roster.forEach((r, i) => {
      const want = on.has(r.pid) ? 'net' : 'ai';
      if (this.ctl[i] !== want) { this.ctl[i] = want; this.bots[i].reset(); const p = this.sim.S.players[i]; this.lastPos[i] = { x: p.x, y: p.y, at: this.now() }; this.ev.push({ to: null, e: ['ctl', i, want] }); }
    });
  }

  /* 快照：會動的東西每次都送；新朋友的長相、台詞這些只在有變的時候附上 */
  snap(withStatic) {
    const S = this.sim.S, sn = {
      t: 's', g: this.simGame, time: R2(S.time), wave: S.wave, hearts: S.hearts, total: S.total, missed: S.missed, locked: S.locked, boostWave: S.boostWave, running: S.running, finished: S.finished,
      p: S.players.map((p, i) => [R2(p.x), R2(p.y), p.hand, p.qty, p.follower ? p.follower.id : null, p.hearts, p.idle ? 1 : 0, this.ctl[i] === 'ai' ? 1 : 0]),
      n: S.npcs.filter((m) => !m.gone).map((m) => [m.id, m.x, m.y, m.state, R2(m.left || 0), R2(m.prog || 0), m.helper ?? null, m.revealed ? 1 : 0, m.need]),
      st: S.staff.map((x) => [x.id, x.x, x.y]),
    };
    if (withStatic) { sn.nd = S.npcs.filter((m) => !m.gone).map((m) => { const o = {}; for (const k of NPC_KEYS) if (m[k] !== undefined && m[k] !== null && m[k] !== false) o[k] = m[k]; return o; }); sn.waves = S.waves.map((w) => w.name); sn.roster = this.s.roster.map((r) => r.name); sn.mode = this.s.mode; }
    if (S.finished) { sn.result = this.result; sn.thanks = S.thanks; }
    return sn;
  }
  flush(force) {
    if (!this.sim) return;
    const ev = this.ev; this.ev = [];
    const base = this.snap(false), full = this.snap(true);
    const roster = this.s.roster;
    for (const w of this.sockets()) {
      const a = this.att(w), idx = a.watch ? -2 : roster.findIndex((r) => r.pid === a.pid);
      const need = force || this.svSent.get(w) !== this.sv;
      const msg = { ...(need ? full : base), you: idx, e: ev.filter((x) => x.to == null || x.to === idx).map((x) => x.e) };
      if (need) this.svSent.set(w, this.sv);
      this.sendWs(w, msg);
    }
    this.lastFull = full;
  }

  backToLobby() { this.stopSim(); this.overAt = 0; const s = this.s; s.phase = 'lobby'; s.roster = null; for (const [pid, p] of Object.entries(s.players)) if (p.gone) delete s.players[pid]; this.pickHost(); }

  /* 手機回報位置：不能比跑步快太多（含運動飲料 2 倍速）、不能走出地圖 */
  movePlayer(i, x, y, idle) {
    const sim = this.sim, L = this.lastPos[i], now = this.now();
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const rows = sim.L.MAP.length, cols = sim.L.MAP[0].length;
    if (x < 0 || y < 0 || x > cols - 1 || y > rows - 1 || sim.tileAt(Math.round(x), Math.round(y)) === '#') return false;
    const dt = Math.min(2, (now - L.at) / 1000), max = sim.speed(i) * dt * 1.5 + .8;
    if (Math.hypot(x - L.x, y - L.y) > max) return false;
    sim.move(i, x, y, idle); this.lastPos[i] = { x, y, at: now }; return true;
  }
  act(i, m) {
    const sim = this.sim, num = (v) => Number.isFinite(+v) ? Math.round(+v) : -1, str = (v) => typeof v === 'string' ? v.slice(0, 12) : '';
    switch (m.k) {
      case 'st': return sim.useStation(i, num(m.x), num(m.y));
      case 'ch': return sim.choose(i, m.v == null ? null : str(m.v));
      case 'npc': return sim.touchNpc(i, num(m.id));
      case 'staff': return sim.talkStaff(i, str(m.id));
      case 'seat': return sim.seat(i, num(m.x), num(m.y));
      case 'drop': return sim.drop(i);
      case 'deco': return sim.deco(i, str(m.id));
      case 'shout': return SHOUTS[m.v] ? sim.shout(i, m.v, m.id == null ? undefined : num(m.id)) : false;
    }
    return false;
  }

  async webSocketMessage(ws, raw) {
    if (!this.s) { ws.close(1011, 'no room'); return; }
    if (typeof raw !== 'string') return;
    if (raw.length > MAX_MSG) { ws.close(1009, 'too big'); return; }
    const a = this.att(ws), s = this.s;
    // 房間被重新啟動過（例如伺服器更新）：這一局已經不在了，大家回房間
    if (s.phase === 'game' && (!this.sim || this.simGame !== s.game)) { this.backToLobby(); await this.save(); this.broadcast(); }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    s.touched = Date.now();
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong', c: m.c }); return; }
    // 遊戲中最常見的兩種訊息先處理（不存檔）
    if ((m.t === 'm' || m.t === 'a') && s.phase === 'game' && this.sim && !a.watch) {
      const i = this.simIdx(a.pid); if (i < 0 || this.ctl[i] !== 'net') return;
      if (m.t === 'm') { if (!this.movePlayer(i, +m.x, +m.y, !!m.i)) { const p = this.sim.S.players[i]; this.sendWs(ws, { t: 'fix', x: R2(p.x), y: R2(p.y) }); } return; }
      this.act(i, m); if (this.ev.length) this.flush(); return;
    }
    if (m.t === 'join' && m.watch) {   // 投影畫面
      if (this.watchers().filter((w) => w !== ws).length >= MAX_WATCHERS) { this.sendWs(ws, { t: 'error', code: 'watch_full' }); return; }
      ws.serializeAttachment({ watch: true }); this.sendWs(ws, { t: 'welcome', watch: true }); this.broadcast(); if (this.sim) this.sendWs(ws, { ...(this.lastFull || this.snap(true)), you: -2, e: [] }); return;
    }
    if (m.t === 'join') {
      let p = m.pid && typeof m.pid === 'string' && s.players[m.pid] ? s.players[m.pid] : null;   // 斷線重連：用通行碼拿回原座位
      if (!p) {
        const used = this.list().map((q) => q.slot), slot = Array.from({ length: MAXP }, (_, i) => i).find((i) => !used.includes(i));
        if (slot === undefined) { this.sendWs(ws, { t: 'error', code: 'full' }); return; }
        const pid = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        p = s.players[pid] = { pid, slot, name: cleanName(m.name), dc: 0, gone: false };
      } else { p.dc = 0; p.gone = false; if (m.name) p.name = cleanName(m.name); }
      for (const w of this.sockets()) if (w !== ws && this.att(w).pid === p.pid) { try { w.close(1000, 'replaced'); } catch (e) {} }
      ws.serializeAttachment({ pid: p.pid });
      if (s.phase === 'lobby' || !s.host) this.pickHost();
      this.sendWs(ws, { t: 'welcome', pid: p.pid, slot: p.slot });
      await this.save(); this.broadcast();
      if (this.sim) { this.checkCtl(); this.sendWs(ws, { ...this.snap(true), you: this.simIdx(p.pid), e: [] }); this.svSent.set(ws, this.sv); }
      return;
    }
    if (a.watch) return;
    const me = this.byPid(a.pid); if (!me) return;
    const isHost = s.host === me.pid;
    if (m.t === 'name') { me.name = cleanName(m.name); await this.save(); this.broadcast(); return; }
    if (m.t === 'set' && isHost && s.phase === 'lobby') { if (m.mode === 'challenge' || m.mode === 'relax') s.mode = m.mode; await this.save(); this.broadcast(); return; }
    // 開始（或結算後再玩一局）：在線的人都上場；人數就是 sim 的 players，新朋友依人數增加
    if (m.t === 'start' && isHost && (s.phase === 'lobby' || (s.phase === 'game' && this.sim && this.sim.S.finished))) {
      const ps = this.list().filter((p) => this.online(p.pid) && !p.gone); if (!ps.length) return;
      s.phase = 'game'; s.game++; s.roster = ps.map((p) => ({ slot: p.slot, pid: p.pid, name: p.name }));
      await this.save(); this.broadcast(); this.runSim(); return;
    }
    if (m.t === 'end' && isHost && s.phase === 'game') { this.backToLobby(); await this.save(); this.broadcast(); return; }
    if (m.t === 'leave') {
      if (s.phase === 'lobby') delete s.players[me.pid]; else me.gone = true;
      try { ws.close(1000, 'bye'); } catch (e) {}
      if (isHost) { s.host = null; this.pickHost(); }
      await this.save(); this.broadcast(); return;
    }
  }

  async webSocketClose(ws) {
    if (!this.s) return; const a = this.att(ws); this.closing = ws;
    if (a.pid && this.byPid(a.pid) && !this.online(a.pid)) this.byPid(a.pid).dc = Date.now();
    if (this.s.phase === 'lobby') this.pickHost();
    else if (this.s.host === a.pid) { this.s.host = null; this.pickHost(); }
    if (this.sim) this.checkCtl();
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
    if (now - s.touched > IDLE_MS && !this.sockets().length) { this.stopSim(); await this.ctx.storage.deleteAll(); this.s = null; return; }
    if (now - s.touched > IDLE_MS) s.touched = now;
    let changed = false;
    for (const [pid, p] of Object.entries(s.players)) {
      if (!p.dc) continue;
      if (this.online(pid)) { p.dc = 0; continue; }
      if (now - p.dc < this.cfg.DC_GRACE) continue;
      changed = true; p.dc = 0;
      if (s.phase === 'lobby') delete s.players[pid]; else p.gone = true;   // 遊戲中：位子由電腦繼續代打到這局結束
      if (s.host === pid) { s.host = null; this.pickHost(); }
    }
    if (changed) { await this.save(); this.broadcast(); } else await this.schedule();
  }
};
