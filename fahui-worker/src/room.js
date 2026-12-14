/* 法會小天使・多人房間（給 index.js 用；不依賴 Cloudflare，方便在 Node 直接測）
   - 一個房間 = 一個 Durable Object（名字是 5 碼房號），WebSocket 連線
   - 伺服器主控：用 game/fahui-sim.js（和單機同一份規則）每 50 毫秒算一拍，約每 0.1 秒把快照送給每支手機
   - 手機自己走路、每秒回報約 10 次位置（伺服器檢查不能瞬移）；拿東西、送東西、喊話都是一個小訊息，伺服器先確認人在旁邊才算
   - 斷線的小天使由電腦暫代（game/fahui-bot.js），15 秒內回來拿回座位
   - 12/14 晚 Steven 選「A＋B」，不用開房間：
     A 會場：按「進入會場」由 /api/quick 自動湊一場（先到的人等 20 秒、滿 7 人 3 秒就開始），跑完結算 12 秒自動開下一場，中途來的下一場上場
     B 上課場：大螢幕按「上課用」由 /api/class 開一場，拿到講師鑰匙 hk；大螢幕顯示 QR，學員掃了加入，只有大螢幕能按開始
   - 舊的房間（/api/create、房主按開始）還留著，舊連結照樣能用
   - 只存暱稱，不存任何個資；房間閒置 30 分鐘自動清掉 */
import { createSim, makeRng, SHOUTS, SPEED } from '../../game/fahui-sim.js';
import { createBot } from '../../game/fahui-bot.js';

export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 5, MAXP = 7, MAX_WATCHERS = 8, IDLE_MS = 30 * 60 * 1000, MAX_MSG = 400, TICK_MS = 50, SNAP_EVERY = 2;
export const LOBBY_MS = 20000, FULL_MS = 3000, AFTER_MS = 12000, HUB = '_HUB', MAX_HALLS = 12;   // 會場：等人、滿人、結算後下一場；分場員記得的會場數
export const TUNE = { patience: 2.5, timeScale: 2.5 };   // 和 3D 單機版一樣的難度
const CFG = (env) => ({ DC_GRACE: +env.DC_GRACE_MS || 15000 });
const R2 = (v) => Math.round(v * 100) / 100;
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': allowed(env, o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
export const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
export const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
const genCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LEN))].map((x) => ALPHABET[x % ALPHABET.length]).join('');
const genKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>&"'\\]/g, '').trim().slice(0, 8) || '小天使';

/* ───── Worker 入口（HTTP） ───── */
export async function handleFetch(req, env) {
  const url = new URL(req.url), c = cors(env, req);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
  if (url.pathname === '/api/create' && req.method === 'POST') {   // 人人都能開房（Steven 12/14：「不用暗號」，比照荒誕派對）
    if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden_origin' }, 403, c);   // 只接受正式網站來的開房
    for (let i = 0; i < 8; i++) {
      const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', { method: 'POST' });
      if (r.status === 200) return json({ code }, 200, c);
    }
    return json({ error: 'busy' }, 503, c);
  }
  // A 會場：分場員（同一個 Room 類別、名字固定 _HUB 的 Durable Object）挑一個會場給你
  if (url.pathname === '/api/quick' && req.method === 'POST') {
    if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden_origin' }, 403, c);
    const r = await env.ROOMS.get(env.ROOMS.idFromName(HUB)).fetch('https://room/quick', { method: 'POST' });
    const j = await r.json().catch(() => ({})); return j.code ? json({ code: j.code }, 200, c) : json({ error: 'busy' }, 503, c);
  }
  // B 上課場：開一場，回傳場次碼和講師鑰匙（只有拿著鑰匙的大螢幕能按開始）
  if (url.pathname === '/api/class' && req.method === 'POST') {
    if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden_origin' }, 403, c);
    const hk = genKey(), code = await newHall(env, { kind: 'class', hk });
    return code ? json({ code, hk }, 200, c) : json({ error: 'busy' }, 503, c);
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

async function newHall(env, opt) {
  for (let i = 0; i < 8; i++) {
    const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', { method: 'POST', body: JSON.stringify(opt), headers: { 'Content-Type': 'application/json' } });
    if (r.status === 200) return code;
  }
  return null;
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
  newState(o = {}) { return { kind: o.kind === 'pub' || o.kind === 'class' ? o.kind : 'room', hk: o.kind === 'class' && typeof o.hk === 'string' ? o.hk.slice(0, 64) : null, phase: 'lobby', host: null, mode: 'challenge', game: 0, roster: null, players: {}, touched: this.now(), startAt: 0, nextAt: 0 }; }
  kind() { return (this.s && this.s.kind) || 'room'; }

  now() { return Date.now(); }
  list() { return Object.values(this.s.players).sort((a, b) => a.slot - b.slot); }
  byPid(pid) { return (pid && this.s.players[pid]) || null; }
  sockets() { return this.ctx.getWebSockets().filter((w) => w !== this.closing); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  online(pid) { return this.sockets().some((w) => this.att(w).pid === pid); }
  watchers() { return this.sockets().filter((w) => this.att(w).watch); }
  sendWs(w, obj) { try { w.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch (e) {} }
  hostSlot() { const h = this.byPid(this.s.host); return h ? h.slot : -1; }
  pickHost() { const s = this.s; if (this.kind() !== 'room') { s.host = null; return; } if (s.host && this.byPid(s.host) && this.online(s.host)) return; const n = this.list().find((p) => this.online(p.pid)) || this.list()[0]; s.host = n ? n.pid : null; }
  simIdx(pid) { const r = this.s.roster; return r ? r.findIndex((q) => q.pid === pid) : -1; }

  onlineCount() { return this.list().filter((p) => this.online(p.pid) && !p.gone).length; }
  lobby(forPid, ctl) {
    const s = this.s, me = this.byPid(forPid), now = this.now();
    return { t: 'state', kind: this.kind(), ctl: !!ctl, startIn: s.startAt ? Math.max(0, s.startAt - now) : 0, nextIn: s.nextAt ? Math.max(0, s.nextAt - now) : 0, phase: s.phase, mode: s.mode, game: s.game, host: this.hostSlot(), you: me ? me.slot : -1, me: me ? this.simIdx(me.pid) : -1,
      roster: s.roster ? s.roster.map((r) => ({ slot: r.slot, name: r.name })) : null,
      players: this.list().map((p) => ({ slot: p.slot, name: p.name, on: this.online(p.pid) })), watchers: this.watchers().length };
  }
  broadcast() { for (const w of this.sockets()) { const a = this.att(w); this.sendWs(w, this.lobby(a.pid, a.ctl)); } }
  // 會場：有人在就倒數 20 秒開始，滿 7 人縮成 3 秒；沒人就停
  armPub() {
    const s = this.s; if (this.kind() !== 'pub' || s.phase !== 'lobby') return;
    const on = this.onlineCount(), now = this.now();
    if (!on) { s.startAt = 0; return; }
    if (!s.startAt) s.startAt = now + LOBBY_MS;
    if (on >= MAXP) s.startAt = Math.min(s.startAt, now + FULL_MS);
  }
  // 開始一局（房主／講師按開始、會場倒數到了、結算後下一場）：在線的人都上場，離開的人清掉
  async startGame(auto) {
    const s = this.s; for (const [pid, p] of Object.entries(s.players)) if (p.gone && !this.online(pid)) delete s.players[pid];
    let ps = this.list().filter((p) => this.online(p.pid));
    // 會場自動開下一場：上一場完全沒動的人（手機放著就走開）這一場先在旁邊看，下一場再上場，不佔位子也不讓新朋友變多
    if (auto && this.moved && s.roster) { const was = new Set(s.roster.map((r) => r.pid)); ps = ps.filter((p) => !was.has(p.pid) || this.moved.has(p.pid)); }
    if (!ps.length) return false;
    s.phase = 'game'; s.game++; s.roster = ps.map((p) => ({ slot: p.slot, pid: p.pid, name: p.name })); s.startAt = 0; s.nextAt = 0;
    await this.save(); this.broadcast(); this.runSim(); return true;
  }
  // 會場的一局結束：12 秒後自動開下一場（用 alarm，伺服器睡著也會醒來開）
  async afterFinish() {
    if (this.kind() !== 'pub' || !this.s) return;
    this.s.nextAt = this.now() + AFTER_MS; await this.save(); this.broadcast();
  }
  // 分場員：先找正在等人的會場（人最多的那個），再來是剛結算、馬上開下一場的；都在玩就開新的一場，不讓人等一整局
  async hubQuick() {
    const halls = (await this.ctx.storage.get('halls')) || [], keep = []; let best = null;
    for (const code of halls) {
      let j = null; try { const r = await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).fetch('https://room/info'); if (r.status === 200) j = await r.json(); } catch (e) {}
      if (!j || !j.exists || j.kind !== 'pub') continue;
      keep.push(code);
      if (j.full || !j.soon) continue;
      const score = (j.phase === 'lobby' ? 100 : 0) + j.online;
      if (!best || score > best.score) best = { code, score };
    }
    let code = best && best.code;
    if (!code) { code = await newHall(this.env, { kind: 'pub' }); if (code) keep.unshift(code); }
    await this.ctx.storage.put('halls', keep.slice(0, MAX_HALLS));
    return code;
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/quick') return json({ code: await this.ctx.blockConcurrencyWhile(() => this.hubQuick()) });   // 一次只分一個人，不會兩個人同時各開一場
    if (url.pathname === '/init') { if (this.s) return new Response('exists', { status: 409 }); let o = {}; try { o = (await req.json()) || {}; } catch (e) {} this.s = this.newState(o); await this.save(); return new Response('ok'); }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') { const s = this.s, n = this.list().filter((p) => !p.gone).length; return json({ exists: true, kind: this.kind(), phase: s.phase, players: n, online: this.onlineCount(), full: n >= MAXP, soon: s.phase === 'lobby' || !!s.nextAt }); }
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
    this.moved = new Set();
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
    if (sim.S.finished && !this.overAt) { this.overAt = now; this.flush(true); if (this.timer) clearInterval(this.timer); this.timer = null; this.afterFinish().catch(() => {}); }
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

  backToLobby() { this.stopSim(); this.overAt = 0; const s = this.s; s.phase = 'lobby'; s.roster = null; s.nextAt = 0; s.startAt = 0; for (const [pid, p] of Object.entries(s.players)) if (p.gone) delete s.players[pid]; this.pickHost(); this.armPub(); }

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
    s.touched = this.now();
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong', c: m.c }); return; }
    // 遊戲中最常見的兩種訊息先處理（不存檔）
    if ((m.t === 'm' || m.t === 'a') && s.phase === 'game' && this.sim && !a.watch) {
      const i = this.simIdx(a.pid); if (i < 0 || this.ctl[i] !== 'net') return;
      if (m.t === 'a' || !m.i) this.moved.add(a.pid);
      if (m.t === 'm') { if (!this.movePlayer(i, +m.x, +m.y, !!m.i)) { const p = this.sim.S.players[i]; this.sendWs(ws, { t: 'fix', x: R2(p.x), y: R2(p.y) }); } return; }
      this.act(i, m); if (this.ev.length) this.flush(); return;
    }
    if (m.t === 'join' && m.watch) {   // 投影畫面；上課場帶著講師鑰匙的大螢幕可以按開始
      const ctl = this.kind() === 'class' && !!s.hk && typeof m.hk === 'string' && m.hk === s.hk;
      if (!ctl && this.watchers().filter((w) => w !== ws).length >= MAX_WATCHERS) { this.sendWs(ws, { t: 'error', code: 'watch_full' }); return; }
      ws.serializeAttachment(ctl ? { watch: true, ctl: true } : { watch: true }); this.sendWs(ws, { t: 'welcome', watch: true, ctl }); this.broadcast(); if (this.sim) this.sendWs(ws, { ...(this.lastFull || this.snap(true)), you: -2, e: [] }); return;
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
      this.armPub();
      this.sendWs(ws, { t: 'welcome', pid: p.pid, slot: p.slot });
      await this.save(); this.broadcast();
      if (this.sim) { this.checkCtl(); this.sendWs(ws, { ...this.snap(true), you: this.simIdx(p.pid), e: [] }); this.svSent.set(ws, this.sv); }
      return;
    }
    const me = a.watch ? null : this.byPid(a.pid); if (!a.watch && !me) return;
    // 誰能按開始：舊房間是房主；上課場是拿著講師鑰匙的大螢幕；會場沒有人按，時間到自動開
    const boss = a.watch ? !!a.ctl : this.kind() === 'room' && s.host === me.pid;
    if (m.t === 'name' && me) { me.name = cleanName(m.name); await this.save(); this.broadcast(); return; }
    if (m.t === 'set' && boss && s.phase === 'lobby') { if (m.mode === 'challenge' || m.mode === 'relax') s.mode = m.mode; await this.save(); this.broadcast(); return; }
    // 開始（或結算後再玩一局）：在線的人都上場；人數就是 sim 的 players，新朋友依人數增加
    if (m.t === 'start' && boss && (s.phase === 'lobby' || (s.phase === 'game' && this.sim && this.sim.S.finished))) { await this.startGame(); return; }
    if (m.t === 'end' && boss && s.phase === 'game') { this.backToLobby(); await this.save(); this.broadcast(); return; }
    if (m.t === 'leave') {
      if (a.watch) { try { ws.close(1000, 'bye'); } catch (e) {} return; }
      if (s.phase === 'lobby') delete s.players[me.pid]; else me.gone = true;
      try { ws.close(1000, 'bye'); } catch (e) {}
      if (s.host === me.pid) { s.host = null; this.pickHost(); }
      this.closing = ws; this.armPub(); this.closing = null;
      await this.save(); this.broadcast(); return;
    }
  }

  async webSocketClose(ws) {
    if (!this.s) return; const a = this.att(ws); this.closing = ws;
    if (a.pid && this.byPid(a.pid) && !this.online(a.pid)) this.byPid(a.pid).dc = this.now();
    if (this.s.phase === 'lobby') this.pickHost();
    else if (this.s.host === a.pid) { this.s.host = null; this.pickHost(); }
    if (this.sim) this.checkCtl();
    this.armPub();
    await this.save(); this.broadcast(); this.closing = null;
  }
  async webSocketError(ws) { await this.webSocketClose(ws); }

  async schedule() {
    const s = this.s; if (!s) return; let at = s.touched + IDLE_MS;
    for (const p of this.list()) if (p.dc) at = Math.min(at, p.dc + this.cfg.DC_GRACE);
    if (s.startAt) at = Math.min(at, s.startAt);
    if (s.nextAt) at = Math.min(at, s.nextAt);
    await this.ctx.storage.setAlarm(Math.max(at, this.now() + 200));
  }
  async alarm() {
    const s = this.s; if (!s) return; const now = this.now();
    // 會場：倒數到了就開始；結算 12 秒後開下一場（都沒人了就回大廳等）
    if (s.phase === 'lobby' && s.startAt && now >= s.startAt - 100) { s.startAt = 0; if (await this.startGame()) return; }
    if (s.phase === 'game' && s.nextAt && now >= s.nextAt - 100) { s.nextAt = 0; if (await this.startGame(true)) return; this.backToLobby(); await this.save(); this.broadcast(); return; }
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
