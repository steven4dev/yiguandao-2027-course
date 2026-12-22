/* 同心島・燈燈相傳 配對伺服器（給 index.js 用；不依賴 Cloudflare，方便在 Node 直接測）
   - 一場 = 一個 Durable Object（名字是 4 位數場次碼），WebSocket 連線
   - 一場只有一台「主畫面」（平板、手機或電腦，可以接投影），遊戲整個在主畫面跑
   - 手機是搖桿：一支手機一個座位（最多 MAXP 位），只送「哪顆鍵按著」
   - 這台伺服器只做兩件事：
     ① 配對：幫手機和主畫面交換直連資訊（WebRTC），同一個 Wi-Fi 之後按鍵直接傳到主畫面
     ② 直連不上時轉送按鍵（手機 → 伺服器 → 主畫面）
   - 主畫面開場拿到 sk（主畫面鑰匙），只有拿著它的那台能當主畫面；重新整理用同一把鑰匙接回來
   - 手機拿到 pid（通行碼）存在手機裡，斷線、重新整理回來還是同一個座位和顏色
   - 只存暱稱，不存任何個資；閒置 30 分鐘自動清掉 */

export const CODE_LEN = 4, MAXP = 6, IDLE_MS = 30 * 60 * 1000, SEAT_KEEP_MS = 90 * 1000;
export const MAX_MSG = 300, MAX_SIG = 12000, MAX_TO = 800;   // 按鍵小訊息、直連資訊（SDP 比較長）、主畫面給手機的訊息
const allowed = (env, origin) => !!origin && String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean).includes(origin);
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': allowed(env, o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
export const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
export const normCode = (s) => String(s || '').replace(/[^0-9]/g, '').slice(0, CODE_LEN);
const genCode = () => { const u = crypto.getRandomValues(new Uint32Array(1))[0]; return String(1000 + (u % 9000)); };   // 1000～9999，好念好打
const genKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>&"'\\]/g, '').trim().slice(0, 8);

/* ───── Worker 入口（HTTP） ───── */
export async function handleFetch(req, env) {
  const url = new URL(req.url), c = cors(env, req);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
  if (url.pathname === '/api/screen' && req.method === 'POST') {   // 主畫面開一場
    if (!allowed(env, req.headers.get('Origin'))) return json({ error: 'forbidden_origin' }, 403, c);
    const sk = genKey();
    for (let i = 0; i < 12; i++) {
      const code = genCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', { method: 'POST', body: JSON.stringify({ sk }), headers: { 'Content-Type': 'application/json' } });
      if (r.status === 200) return json({ code, sk, max: MAXP }, 200, c);
    }
    return json({ error: 'busy' }, 503, c);
  }
  const m = url.pathname.match(/^\/api\/room\/([0-9]{3,6})(\/ws)?$/);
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
  if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'coop-room', max: MAXP }, 200, c);
  return json({ error: 'not_found' }, 404, c);
}

/* ───── 一場（Durable Object）：Base 是 Cloudflare 的 DurableObject，測試時換成假的 ───── */
export const RoomBase = (Base) => class Room extends Base {
  constructor(ctx, env) { super(ctx, env); this.ctx = ctx; this.env = env; this.s = null; ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || null; }); }
  now() { return Date.now(); }
  async save() { this.s.touched = this.now(); await this.ctx.storage.put('s', this.s); try { await this.ctx.storage.setAlarm(this.now() + IDLE_MS + 1000); } catch (e) {} }
  async alarm() {
    if (!this.s) return;
    if (this.now() - (this.s.touched || 0) >= IDLE_MS && !this.sockets().length) { this.s = null; await this.ctx.storage.deleteAll(); return; }
    try { await this.ctx.storage.setAlarm(this.now() + IDLE_MS); } catch (e) {}
  }
  sockets() { return this.ctx.getWebSockets().filter((w) => w !== this.closing); }
  att(w) { try { return w.deserializeAttachment() || {}; } catch (e) { return {}; } }
  setAtt(w, a) { try { w.serializeAttachment(a); } catch (e) {} }
  sendWs(w, obj) { try { w.send(typeof obj === 'string' ? obj : JSON.stringify(obj)); } catch (e) {} }
  screenWs() { return this.sockets().find((w) => this.att(w).role === 'screen') || null; }
  padWs(seat) { return this.sockets().find((w) => { const a = this.att(w); return a.role === 'pad' && a.seat === seat; }) || null; }
  padOnline(pid) { return this.sockets().some((w) => { const a = this.att(w); return a.role === 'pad' && a.pid === pid; }); }
  seats() {   // 給主畫面看的座位表（不含通行碼）
    return Object.values(this.s.pads).sort((a, b) => a.seat - b.seat).map((p) => ({ seat: p.seat, name: p.name, on: this.padOnline(p.pid) }));
  }
  toScreen(obj) { const w = this.screenWs(); if (w) this.sendWs(w, obj); }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/init') {
      if (this.s && this.now() - (this.s.touched || 0) < IDLE_MS) return json({ error: 'taken' }, 409);
      let b = {}; try { b = await req.json(); } catch (e) {}
      this.s = { sk: String(b.sk || '').slice(0, 64), pads: {}, touched: this.now() };
      await this.save(); return json({ ok: true });
    }
    if (url.pathname === '/info') {
      if (!this.s) return json({ ok: false, error: 'no_room' }, 404);
      return json({ ok: true, pads: Object.keys(this.s.pads).length, max: MAXP, screen: !!this.screenWs() });
    }
    if (url.pathname === '/ws') {
      if (!this.s) return new Response('no room', { status: 404 });
      const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]);
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    return json({ error: 'not_found' }, 404);
  }

  async webSocketMessage(ws, raw) {
    if (!this.s) { this.sendWs(ws, { t: 'error', code: 'no_room' }); try { ws.close(4004, 'no room'); } catch (e) {} return; }
    if (typeof raw !== 'string' || raw.length > MAX_SIG) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    const a = this.att(ws);
    if (m.t !== 'sig' && m.t !== 'to' && raw.length > MAX_MSG) return;
    if (m.t === 'ping') { this.sendWs(ws, { t: 'pong' }); return; }

    // ── 進場 ──
    if (m.t === 'screen') {
      if (!this.s.sk || m.sk !== this.s.sk) { this.sendWs(ws, { t: 'error', code: 'bad_key' }); try { ws.close(4003, 'bad key'); } catch (e) {} return; }
      for (const w of this.sockets()) if (w !== ws && this.att(w).role === 'screen') { this.sendWs(w, { t: 'error', code: 'replaced' }); this.closing = w; try { w.close(4001, 'replaced'); } catch (e) {} this.closing = null; }
      this.setAtt(ws, { role: 'screen' });
      this.sendWs(ws, { t: 'hello', role: 'screen', max: MAXP, seats: this.seats() });
      for (const w of this.sockets()) if (this.att(w).role === 'pad') this.sendWs(w, { t: 'screen', on: true });
      await this.save(); return;
    }
    if (m.t === 'pad') {
      const now = this.now(), name = cleanName(m.name);
      let p = (typeof m.pid === 'string' && this.s.pads[m.pid]) || null;
      if (!p) {
        // 拿空位；都滿了就把離線超過 SEAT_KEEP_MS 的座位讓出來
        const used = new Set(Object.values(this.s.pads).map((q) => q.seat));
        let seat = -1; for (let i = 0; i < MAXP; i++) if (!used.has(i)) { seat = i; break; }
        if (seat < 0) {
          const stale = Object.values(this.s.pads).filter((q) => !this.padOnline(q.pid) && now - (q.last || 0) > SEAT_KEEP_MS).sort((x, y) => x.last - y.last)[0];
          if (stale) { delete this.s.pads[stale.pid]; seat = stale.seat; this.toScreen({ t: 'leave', s: seat }); }
        }
        if (seat < 0) { this.sendWs(ws, { t: 'error', code: 'full' }); try { ws.close(4009, 'full'); } catch (e) {} return; }
        const pid = genKey().slice(0, 20);
        p = this.s.pads[pid] = { pid, seat, name: name || '', last: now };
      }
      if (name) p.name = name;
      p.last = now;
      for (const w of this.sockets()) { const b = this.att(w); if (w !== ws && b.role === 'pad' && b.pid === p.pid) { this.closing = w; try { w.close(4001, 'replaced'); } catch (e) {} this.closing = null; } }
      this.setAtt(ws, { role: 'pad', pid: p.pid, seat: p.seat });
      this.sendWs(ws, { t: 'hello', role: 'pad', pid: p.pid, seat: p.seat, name: p.name, screen: !!this.screenWs() });
      this.toScreen({ t: 'join', s: p.seat, name: p.name });
      await this.save(); return;
    }

    // ── 手機 → 主畫面 ──
    if (a.role === 'pad') {
      if (m.t === 'k') { this.toScreen({ t: 'k', s: a.seat, b: m.b | 0, n: m.n | 0 }); return; }   // 按鍵（直連不上時走這裡）
      if (m.t === 'sig') { this.toScreen({ t: 'sig', s: a.seat, d: m.d }); return; }              // 直連資訊
      if (m.t === 'name') { const p = this.s.pads[a.pid]; if (p) { p.name = cleanName(m.name); this.toScreen({ t: 'join', s: p.seat, name: p.name }); await this.save(); } return; }
      if (m.t === 'act') { this.toScreen({ t: 'act', s: a.seat, v: String(m.v || '').slice(0, 16) }); return; }   // 大廳裡的「開始」等
      if (m.t === 'bye') { const p = this.s.pads[a.pid]; if (p) { delete this.s.pads[a.pid]; this.toScreen({ t: 'leave', s: p.seat }); await this.save(); } this.closing = ws; try { ws.close(1000, 'bye'); } catch (e) {} this.closing = null; return; }
      return;
    }
    // ── 主畫面 → 手機 ──
    if (a.role === 'screen') {
      if (m.t === 'sig') { if (raw.length > MAX_SIG) return; const w = this.padWs(m.s | 0); if (w) this.sendWs(w, { t: 'sig', d: m.d }); return; }
      if (m.t === 'to') {   // 給一支或全部手機的小訊息（顏色、關卡、震動⋯）
        if (raw.length > MAX_TO) return;
        const msg = { t: 'msg', m: m.m };
        if (m.s === 'all') { for (const w of this.sockets()) if (this.att(w).role === 'pad') this.sendWs(w, msg); }
        else { const w = this.padWs(m.s | 0); if (w) this.sendWs(w, msg); }
        return;
      }
      if (m.t === 'kick') {   // 主畫面把某個座位清掉
        const seat = m.s | 0, p = Object.values(this.s.pads).find((q) => q.seat === seat);
        if (p) { delete this.s.pads[p.pid]; const w = this.padWs(seat); if (w) { this.sendWs(w, { t: 'error', code: 'kicked' }); this.closing = w; try { w.close(4002, 'kicked'); } catch (e) {} this.closing = null; } this.toScreen({ t: 'leave', s: seat }); await this.save(); }
        return;
      }
      return;
    }
  }

  async webSocketClose(ws) {
    const a = this.att(ws);
    this.closing = ws;
    try {
      if (!this.s) return;
      if (a.role === 'pad') { const p = this.s.pads[a.pid]; if (p) { p.last = this.now(); if (!this.padOnline(p.pid)) this.toScreen({ t: 'off', s: p.seat }); await this.save(); } }
      else if (a.role === 'screen') { if (!this.screenWs()) for (const w of this.sockets()) if (this.att(w).role === 'pad') this.sendWs(w, { t: 'screen', on: false }); await this.save(); }
    } finally { this.closing = null; }
  }
  async webSocketError(ws) { return this.webSocketClose(ws); }
};
