/* 心魔島・切磋琢磨：相約練功坊伺服器
   - 一座練功坊 = 一個 Durable Object（名字是 5 碼坊號），用 WebSocket 連線，使用休眠 API（沒人說話時不計時）
   - 每位同修在自己的手機上打自己的心魔（波次、魔王出現的時間點都一樣），伺服器只管：
     座位、就位、坊主選項、轉送分數與狀態、「贈一關」挑對象、判斷結束、排精進榜、斷線處理
   - 只存暱稱與乾坤，不存任何個資；練功坊閒置 30 分鐘自動清掉
   方式 mode：'timed' 五分鐘共修（各自打滿遊戲時間 5 分鐘，比分數）、'survive' 堅持到底（最後還站著的、或先收圓的勝出）
   兩兩相扶 pair：4 位同修時可開，座位 0、1 一組，2、3 一組，分數相加 */
import { DurableObject } from 'cloudflare:workers';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 去掉容易看錯的 I、O、0、1
const CODE_LEN = 5, MAXP = 4, MINP = 2, MAX_WATCHERS = 8, IDLE_MS = 30 * 60 * 1000, MAX_MSG = 2000, MAX_VIEW = 9000;   // v（給觀看者的畫面）比較大
const MODES = ['timed', 'survive'];
const TITLES = ['琢磨有成', '切磋精進', '持續琢磨', '勇於切磋'];
const CFG = (env) => ({
  COUNTDOWN: +env.COUNTDOWN_MS || 4000, DC_GRACE: +env.DC_GRACE_MS || 20000,
  TIMED_CAP: +env.TIMED_CAP_MS || 9 * 60 * 1000,      // 五分鐘共修：遊戲時間 5 分鐘，加上升級選卡的暫停，最多等 9 分鐘
  SURVIVE_CAP: +env.SURVIVE_CAP_MS || 25 * 60 * 1000, // 堅持到底：最多 25 分鐘
  GIFT_GAP: +env.GIFT_GAP_MS || 6000,                 // 同一位同修兩次贈一關至少隔 6 秒
});
const cors = (env, req) => { const o = req.headers.get('Origin') || '', ok = allowed(env, o); return { 'Access-Control-Allow-Origin': ok ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra } });
const normCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
const genCode = () => { const b = crypto.getRandomValues(new Uint8Array(CODE_LEN)); return [...b].map((x) => ALPHABET[x % ALPHABET.length]).join(''); };
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) || '同修';
const num = (v, max) => { v = Math.floor(+v || 0); return v < 0 ? 0 : v > max ? max : v; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    if (url.pathname === '/api/create' && req.method === 'POST') {
      for (let i = 0; i < 8; i++) {
        const code = genCode(), stub = env.ROOMS.get(env.ROOMS.idFromName(code)), r = await stub.fetch('https://room/init', { method: 'POST' });
        if (r.status === 200) return json({ code }, 200, c);
      }
      return json({ error: 'busy' }, 503, c);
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
      const r = await stub.fetch('https://room/info'); return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...c } });
    }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'xinmo-room' }, 200, c);
    return json({ error: 'not_found' }, 404, c);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.s = null; this.cfg = CFG(env); ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  async save() { await this.ctx.storage.put('s', this.s); await this.schedule(); }
  newState() { return { mode: 'timed', pair: false, phase: 'lobby', host: null, seed: 0, startAt: 0, result: null, players: {}, deaths: 0, touched: Date.now() }; }

  byPid(pid) { return this.s.players[pid] || null; }
  bySlot(slot) { return Object.values(this.s.players).find((p) => p.slot === slot) || null; }
  list() { return Object.values(this.s.players).sort((a, b) => a.slot - b.slot); }
  sockets() { return this.ctx.getWebSockets(); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  isConnected(pid) { return this.sockets().some((w) => w !== this.closing && this.att(w).pid === pid); }
  watchers() { return this.sockets().filter((w) => this.att(w).watch === true); }
  sendWs(w, obj) { try { w.send(JSON.stringify(obj)); } catch (e) {} }
  toOthers(me, obj) { const t = JSON.stringify(obj); for (const w of this.sockets()) { const a = this.att(w); if (a.pid === me.pid) continue; try { w.send(t); } catch (e) {} } }
  // 被觀看的人數＝打完來看的同修＋投影觀摩的導播鏡頭
  notifyWatched() { const ws = this.watchers().filter((w) => w !== this.closing); for (const p of this.list()) { const n = this.list().filter((q) => q.spec === p.slot).length + ws.filter((w) => this.att(w).spec === p.slot).length; if (n !== (p.watchedN || 0)) { p.watchedN = n; this.sendPid(p.pid, { t: 'watched', n }); } } }
  sendPid(pid, obj) { for (const w of this.sockets()) if (this.att(w).pid === pid) this.sendWs(w, obj); }
  toAll(obj) { const t = JSON.stringify(obj); for (const w of this.sockets()) { try { w.send(t); } catch (e) {} } }
  pairOn() { return this.s.pair && this.list().length === 4; }
  team(p) { return this.pairOn() ? p.slot >> 1 : p.slot; }
  // 還在場上的：沒離場、沒倒下、還沒打完
  active(p) { return !p.gone && p.st.alive && !p.st.fin; }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') { if (this.s) return new Response('exists', { status: 409 }); this.s = this.newState(); await this.save(); return new Response('ok'); }
    if (!this.s) return json({ exists: false }, 404);
    if (url.pathname === '/info') { const n = this.list().length; return json({ exists: true, phase: this.s.phase, players: n, mode: this.s.mode, full: n >= MAXP }); }
    if (url.pathname === '/ws') { const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); return new Response(null, { status: 101, webSocket: pair[0] }); }
    return new Response('not found', { status: 404 });
  }

  pub(p) {
    return { slot: p.slot, team: this.team(p), name: p.name, kun: p.kun, g: p.g || (p.kun ? 'k' : 'q'), ready: p.ready, online: this.isConnected(p.pid), gone: !!p.gone,
      score: p.st.score, kills: p.st.kills, hp: p.st.hp, mhp: p.st.mhp, lv: p.st.lv, alive: p.st.alive, fin: p.st.fin, won: p.st.won, t: p.st.t };
  }
  snapshot(forPid) {
    const s = this.s, me = forPid ? this.byPid(forPid) : null;
    return { t: 'state', phase: s.phase, mode: s.mode, pair: this.pairOn(), pairWant: s.pair, seed: s.seed, startIn: Math.max(0, s.startAt - Date.now()),
      you: me ? me.slot : -1, host: s.host ? (this.byPid(s.host) || {}).slot ?? -1 : -1,
      players: Array.from({ length: MAXP }, (_, i) => { const p = this.bySlot(i); return p ? this.pub(p) : null; }), result: s.result };
  }
  broadcast() { for (const w of this.sockets()) this.sendWs(w, this.snapshot(this.att(w).pid)); }
  // 分數小快照：遊戲中每位同修每秒回報兩次，只轉這個，不用每次送整份 state
  scoreboard() { this.toAll({ t: 'sc', players: Array.from({ length: MAXP }, (_, i) => { const p = this.bySlot(i); return p ? this.pub(p) : null; }) }); }

  freshSt() { return { score: 0, kills: 0, hp: 100, mhp: 100, lv: 1, t: 0, alive: true, fin: false, won: false, deadAt: 0 }; }
  canStart() { const ps = this.list(); return ps.length >= MINP && ps.every((p) => p.ready && !p.gone); }
  startGame() {
    const s = this.s; s.phase = 'play'; s.result = null; s.deaths = 0;
    s.seed = crypto.getRandomValues(new Uint32Array(1))[0]; s.startAt = Date.now() + this.cfg.COUNTDOWN;
    for (const p of this.list()) { p.st = this.freshSt(); p.lastGift = 0; p.spec = -1; p.watchedN = 0; }
  }
  // 結束判斷：五分鐘共修＝大家都打完（或倒下、離場）；堅持到底＝有人收圓，或場上只剩一位（兩兩相扶：只剩一組）
  checkEnd(force = false) {
    const s = this.s; if (s.phase !== 'play') return false;
    const ps = this.list(), act = ps.filter((p) => this.active(p));
    let done = force || act.length === 0;
    if (!done && s.mode === 'survive') {
      if (ps.some((p) => p.st.won)) done = true;
      else { const teams = new Set(act.map((p) => this.team(p))); if (teams.size <= 1 && ps.length >= 2 && ps.some((p) => !this.active(p))) done = true; }
    }
    if (!done) return false;
    s.phase = 'end'; s.result = this.rank(); return true;
  }
  // 精進榜：五分鐘共修看分數；堅持到底先看收圓、再看撐得最久（還站著的最前面，倒下的越晚越前面），同名次再看分數
  rank() {
    const s = this.s, ps = this.list();
    const key = (p) => s.mode === 'timed' ? [p.st.score] : [p.st.won ? 1 : 0, p.st.alive && !p.gone ? 1 : 0, p.st.deadAt || 0, p.st.score];
    const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
    if (this.pairOn()) {
      const teams = [0, 1].map((t) => { const m = ps.filter((p) => this.team(p) === t); return { team: t, members: m.map((p) => p.slot), score: m.reduce((a, p) => a + p.st.score, 0),
        won: m.some((p) => p.st.won) ? 1 : 0, alive: m.filter((p) => p.st.alive && !p.gone).length, last: Math.max(...m.map((p) => p.st.deadAt || 0)) }; });
      const tk = (t) => s.mode === 'timed' ? [t.score] : [t.won, t.alive, t.last, t.score];
      teams.sort((a, b) => { const x = tk(a), y = tk(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; });
      const order = teams.flatMap((t) => ps.filter((p) => this.team(p) === t.team).sort(cmp));
      return { mode: s.mode, pair: true, teams: teams.map((t, i) => ({ team: t.team, members: t.members, score: t.score, title: i === 0 ? '相扶有成' : '相扶精進' })),
        rank: order.map((p) => ({ slot: p.slot, name: p.name, score: p.st.score, kills: p.st.kills, t: p.st.t, won: p.st.won, team: this.team(p), title: teams[0].team === this.team(p) ? '相扶有成' : '相扶精進' })) };
    }
    const order = [...ps].sort(cmp);
    return { mode: s.mode, pair: false, rank: order.map((p, i) => ({ slot: p.slot, name: p.name, score: p.st.score, kills: p.st.kills, t: p.st.t, won: p.st.won, title: TITLES[i] || '勇於切磋' })) };
  }
  // 贈一關給誰：兩兩相扶給另一組；其他時候給目前分數最高、還在場上的其他同修（越領先越要接受考驗，落後的才追得上）
  giftTarget(from) {
    const cand = this.list().filter((p) => p !== from && this.active(p) && (!this.pairOn() || this.team(p) !== this.team(from)));
    if (!cand.length) return null;
    cand.sort((a, b) => b.st.score - a.st.score); return cand[0];
  }

  async webSocketMessage(ws, raw) {
    if (!this.s) { ws.close(1011, 'no room'); return; }
    if (typeof raw !== 'string' || raw.length > MAX_VIEW || (raw.length > MAX_MSG && !raw.startsWith('{"t":"v"'))) { ws.close(1009, 'too big'); return; }
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const a = this.att(ws), s = this.s; s.touched = Date.now();
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong', c: m.c, s: Date.now() }); return; }
    if (m.t === 'join' && m.watch) {   // 觀摩（投影大螢幕）：不佔位置、只收廣播
      if (this.watchers().filter((w) => w !== ws).length >= MAX_WATCHERS) { this.sendWs(ws, { t: 'error', code: 'watch_full' }); return; }
      ws.serializeAttachment({ watch: true }); this.sendWs(ws, { t: 'welcome', watch: true }); this.sendWs(ws, this.snapshot(null)); return;
    }
    if (m.t === 'join') {
      let p = m.pid && s.players[m.pid] ? s.players[m.pid] : null;   // 斷線重連：用舊的通行碼拿回原本的座位
      if (!p) {
        if (s.phase !== 'lobby') { this.sendWs(ws, { t: 'error', code: 'started' }); return; }
        const used = this.list().map((q) => q.slot), slot = [0, 1, 2, 3].find((i) => !used.includes(i));
        if (slot === undefined) { this.sendWs(ws, { t: 'error', code: 'full' }); return; }
        const pid = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
        p = s.players[pid] = { pid, slot, name: cleanName(m.name), kun: !!m.kun, g: ['q', 'k', 'n'].includes(m.g) ? m.g : (m.kun ? 'k' : 'q'), ready: false, gone: false, dc: 0, st: this.freshSt(), lastGift: 0 };
        if (!s.host) s.host = pid;
      } else { p.dc = 0; if (s.phase === 'lobby') p.gone = false; if (m.name) p.name = cleanName(m.name); if (['q', 'k', 'n'].includes(m.g)) p.g = m.g; if (typeof m.kun === 'boolean') p.kun = m.kun; }
      for (const w of this.sockets()) if (w !== ws && this.att(w).pid === p.pid) { try { w.close(1000, 'replaced'); } catch (e) {} }
      ws.serializeAttachment({ pid: p.pid });
      this.sendWs(ws, { t: 'welcome', pid: p.pid, slot: p.slot });
      await this.save(); this.broadcast(); return;
    }
    // 投影觀摩的導播鏡頭：鏡頭跟著誰，就請誰送他附近的心魔過來（v）；同一時間只有被拍的那一位多送，其他人不受影響
    if (a.watch) { if (m.t === 'spec' && s.phase === 'play') { const tgt = Number.isInteger(m.s) ? this.bySlot(m.s) : null; ws.serializeAttachment({ watch: true, spec: tgt && this.active(tgt) ? tgt.slot : -1 }); this.notifyWatched(); } return; }
    const me = this.byPid(a.pid); if (!me) return;
    const isHost = s.host === me.pid;
    if (m.t === 'set' && s.phase === 'lobby' && isHost) {
      if (MODES.includes(m.mode)) s.mode = m.mode;
      if (typeof m.pair === 'boolean') s.pair = m.pair;
      for (const q of this.list()) q.ready = false;
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'profile') { if (m.name) me.name = cleanName(m.name); if (typeof m.kun === 'boolean') me.kun = m.kun; if (['q', 'k', 'n'].includes(m.g)) me.g = m.g; await this.save(); this.broadcast(); return; }
    if (m.t === 'ready' && s.phase === 'lobby') { me.ready = !!m.ready; if (this.canStart()) this.startGame(); await this.save(); this.broadcast(); return; }
    if (m.t === 'leave') {
      if (s.phase === 'lobby') { delete s.players[me.pid]; if (s.host === me.pid) s.host = this.list()[0] ? this.list()[0].pid : null; }
      else { me.gone = true; if (!me.st.deadAt) me.st.deadAt = Date.now(); this.checkEnd(); }
      try { ws.close(1000, 'bye'); } catch (e) {}
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'rematch' && s.phase === 'end') {   // 再切磋一回：回到練功坊，大家重新就位
      s.phase = 'lobby'; s.result = null; s.startAt = 0;
      for (const [pid, q] of Object.entries(s.players)) { q.ready = false; q.st = this.freshSt(); if (q.gone || !this.isConnected(pid)) delete s.players[pid]; }
      if (!s.players[s.host]) s.host = this.list()[0] ? this.list()[0].pid : null;
      await this.save(); this.broadcast(); return;
    }
    if (s.phase !== 'play' || Date.now() < s.startAt - 500) return;
    // 觀看同修：打完（或倒下）的人選一位還在打的同修看他的畫面；被看的人收到 watched {n}，有人看才送 v
    if (m.t === 'spec') {
      const tgt = Number.isInteger(m.s) ? this.bySlot(m.s) : null;
      me.spec = tgt && tgt !== me && this.active(tgt) && !this.active(me) ? tgt.slot : -1; this.notifyWatched(); return;   // 只有打完、倒下的人能觀看
    }
    if (!this.active(me) && m.t !== 'st') return;
    // 位置（每秒約 6 次）：轉給其他同修，畫同修的人偶、小地圖；不存檔
    if (m.t === 'p') {
      const f = (v, lim) => { v = Math.round(+v || 0); return v < -lim ? -lim : v > lim ? lim : v; };
      this.toOthers(me, { t: 'p', s: me.slot, x: f(m.x, 1e6), y: f(m.y, 1e6), fx: f(m.fx, 100), fy: f(m.fy, 100), mv: m.mv ? 1 : 0, hp: f(m.hp, 1000) });
      return;
    }
    // 施展三寶：轉給其他同修，在他們的畫面上也看得到這一招（純特效，不影響別人的心魔與分數）
    if (m.t === 'fx') { const k = m.k | 0; if (k >= 0 && k <= 2) this.toOthers(me, { t: 'fx', s: me.slot, k, x: Math.round(+m.x || 0), y: Math.round(+m.y || 0) }); return; }
    // 給觀看者的畫面：只轉給正在看我的人
    if (m.t === 'v') {
      if (!Array.isArray(m.e) || m.e.length > 1000) return;
      const out = JSON.stringify({ t: 'v', s: me.slot, x: Math.round(+m.x || 0), y: Math.round(+m.y || 0), fx: +m.fx || 0, fy: +m.fy || 0, mv: m.mv ? 1 : 0, u: Number.isInteger(m.u) ? m.u : -1, e: m.e.map((n) => n | 0) });
      for (const q of this.list()) if (q.spec === me.slot) for (const w of this.sockets()) if (this.att(w).pid === q.pid) { try { w.send(out); } catch (e) {} }
      for (const w of this.watchers()) if (this.att(w).spec === me.slot) { try { w.send(out); } catch (e) {} }
      return;
    }
    if (m.t === 'st' || m.t === 'dead' || m.t === 'fin') {
      // 分數只增不減；其他欄位夾在合理範圍（朋友之間切磋，伺服器不驗證遊戲過程）
      const st = me.st;
      if (this.active(me)) {
        st.score = Math.max(st.score, num(m.score, 1e8)); st.kills = Math.max(st.kills, num(m.kills, 1e7)); st.lv = num(m.lv, 999) || st.lv;
        st.mhp = num(m.mhp, 10000) || st.mhp; st.hp = Math.min(st.mhp, num(m.hp, 10000)); st.t = Math.max(st.t, num(m.gt, 7200));
      }
      if (m.t === 'dead' && this.active(me)) { st.alive = false; st.hp = 0; st.deadAt = Date.now() + (++s.deaths) / 1000; }   // 同一毫秒倒下也分得出先後
      if (m.t === 'fin' && this.active(me)) { st.fin = true; st.won = s.mode === 'survive' && !!m.won; }
      if (m.t !== 'st' && !this.active(me)) { for (const q of this.list()) if (q.spec === me.slot) q.spec = -1; this.notifyWatched(); }
      const ended = m.t !== 'st' && this.checkEnd();
      if (m.t === 'st' && !ended) { this.scoreboard(); return; }   // 一般回報不存檔，只轉分數
      await this.save(); this.broadcast(); return;
    }
    if (m.t === 'gift') {   // 贈一關：把一小波心魔送給同修淨化（淨化掉分數加倍）
      const now = Date.now(); if (now - (me.lastGift || 0) < this.cfg.GIFT_GAP) return;
      const to = this.giftTarget(me); if (!to) return;
      me.lastGift = now; const n = Math.min(60, Math.max(6, num(m.n, 60)));
      this.sendPid(to.pid, { t: 'gift', from: me.slot, name: me.name, n });
      this.toAll({ t: 'giftfx', from: me.slot, to: to.slot, n });
      return;
    }
  }

  async webSocketClose(ws) {
    if (!this.s) return; const a = this.att(ws); this.closing = ws;
    if (a.pid && this.byPid(a.pid) && !this.isConnected(a.pid)) this.byPid(a.pid).dc = Date.now();
    if (a.watch && a.spec >= 0) this.notifyWatched();   // 投影關掉：被拍的人就不用再送心魔
    await this.save(); this.broadcast(); this.closing = null;
  }
  async webSocketError(ws) { await this.webSocketClose(ws); }

  async schedule() {
    const s = this.s; if (!s) return; let at = s.touched + IDLE_MS;
    for (const p of this.list()) if (p.dc && !p.gone) at = Math.min(at, p.dc + this.cfg.DC_GRACE);
    if (s.phase === 'play') at = Math.min(at, s.startAt + (s.mode === 'timed' ? this.cfg.TIMED_CAP : this.cfg.SURVIVE_CAP));
    await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 200));
  }
  async alarm() {
    const s = this.s; if (!s) return; const now = Date.now();
    if (now - s.touched > IDLE_MS) { for (const w of this.sockets()) { try { w.close(1000, 'idle'); } catch (e) {} } await this.ctx.storage.deleteAll(); this.s = null; return; }
    let changed = false;
    for (const [pid, p] of Object.entries(s.players)) {
      if (p.dc && !p.gone && !this.isConnected(pid) && now - p.dc >= this.cfg.DC_GRACE) {
        changed = true;
        if (s.phase === 'lobby') { delete s.players[pid]; if (s.host === pid) s.host = this.list()[0] ? this.list()[0].pid : null; }
        else { p.gone = true; if (!p.st.deadAt) p.st.deadAt = now; }
      } else if (p.dc && this.isConnected(pid)) p.dc = 0;
    }
    if (s.phase === 'play') {
      if (now >= s.startAt + (s.mode === 'timed' ? this.cfg.TIMED_CAP : this.cfg.SURVIVE_CAP)) { this.checkEnd(true); changed = true; }
      else if (this.checkEnd()) changed = true;
    }
    if (changed) { await this.save(); this.broadcast(); } else await this.schedule();
  }
}
