/* 玄關錄・同修在線伺服器
   - 全島只有一個頻道（一個 Durable Object），用 WebSocket 連線，使用休眠 API（沒人說話時不計時）
   - 玩家端每秒約 3 次回報自己的位置；伺服器把「其他人」打包成一則快照，約每 0.33 秒廣播一次
   - 只存暱稱與位置（記憶體內），不存任何個資；斷線就從名單消失
   協定（JSON）：
     → hi {id, name, gen}           進場；id 是 8～40 碼的裝置／LINE 代號，name 暱稱、gen 人偶（q／k／n）
     → p  {x, z, r, m, j?}            位置 x,z、朝向 r（弧度）、m 移動中（0／1）、j 瞬間移動（略過速度檢查）
     → trk {pts:[[x,z,r],…]}          上傳這一段足跡（每秒一點，最多 150 點；每 15 秒最多一次）
     ← g {gs:[{id,name,gen,ago,pts}]}  進場時收到的「幽靈」（最近離開的同修，ago＝幾分鐘前）
     → auth {tk}                      用 LINE 登入憑證換取留言資格（伺服器向帳號伺服器查證，回 ← auth {ok}）
     → notes / note {text} / rep {id} 看石碑／留言（≤20 字、需 LINE、每日 3 則、內容篩選）／回報（2 人回報即隱藏）；回 ← n {ns:[{id,name,text,ago,mine,rep}], err?}
     → emo {e}                        表情 0～7（每 2 秒一次），轉給其他人 ← e {id,e}
     → bye                            離開
     ← ok {n}                         進場成功，n＝目前在線人數（含自己）
     ← s  {ps:[[公開代號,name,gen,x,z,r,m],...], n}   其他人的快照（不含自己）
     ← err {code}                     full／bad_hi／rate
   */
import { DurableObject } from 'cloudflare:workers';

const GHOST_KEEP = 8, GHOST_TTL = 24 * 3600 * 1000, GHOST_MAXPTS = 150, TRK_GAP = 15000, MAX_CONN = 40, TICK_MS = 330, MIN_P_GAP = 120, WORLD_R = 125, MAX_SPEED = 38, IDLE_KICK_MS = 5 * 60 * 1000;
const allowed = (env, o) => !!o && String(env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(o);
const cors = (env, req) => { const o = req.headers.get('Origin') || ''; return { 'Access-Control-Allow-Origin': allowed(env, o) ? o : 'null', 'Access-Control-Allow-Methods': 'GET,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' }; };
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra } });
// 內容篩選：網址、聯絡方式、廣告、髒話與貶損詞一律擋掉（比對前先去掉空白與符號、全形轉半形）
const norm = t => String(t).normalize('NFKC').toLowerCase().replace(/[\s​-‏⁠﻿·．。，、！？!?\-_~*]+/g, '');
const BAD_RE = [
  /https?:|www\.|\.(com|tw|net|org|io|me|cc|co|app|xyz|top|vip|ly|gl)\b|line\.me|t\.me|bit\.ly/, /[\w.+-]+@[\w-]+/, /\d{6,}/, /[a-z]{9,}/,
  /(加|\+).{0,3}(賴|line|微|wechat|telegram|tg|ig)|微信|賴我|私訊|私聊|點我|領取|免費領|優惠|折扣|代操|博弈|百家樂|彩票|賭|約炮|援交|外送|投資群|飆股|保證獲利/,
  /幹你|幹妳|操你|操妳|肏|乾你|他媽|媽的|你媽|三小|靠北|靠腰|白癡|白痴|智障|腦殘|去死|死全家|王八|機掰|雞掰|機歪|婊|賤人|賤貨|垃圾|廢物|滾開|滾吧|閉嘴|fuck|shit|bitch|nmsl|cnm/,
  /邪教|騙子|詐騙|神棍|洗腦|斂財|斂錢|騙錢|吸金|傳銷/];
export const isBad = t => { const n = norm(t); return BAD_RE.some(r => r.test(n)); };
export const cleanName = s => { const v = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8) || '無名同修'; return isBad(v) ? '無名同修' : v; };
export const cleanNote = s => String(s == null ? '' : s).normalize('NFKC').replace(/[\u0000-\u001f\u007f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim();
const NOTE_MAX = 20, NOTE_PER_DAY = 3, NOTE_KEEP = 60, NOTE_SHOW = 5, NOTE_TTL = 24 * 3600 * 1000, REPORT_HIDE = 2, EMO_N = 8, EMO_GAP = 2000;
export const cleanId = s => { const v = String(s == null ? '' : s); return /^[A-Za-z0-9_-]{8,40}$/.test(v) ? v : ''; };
const GENS = new Set(['q', 'k', 'n']);
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : null; };

export default {
  async fetch(req, env) {
    const url = new URL(req.url), c = cors(env, req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      if (!allowed(env, req.headers.get('Origin'))) return new Response('forbidden origin', { status: 403 });
      return env.HUB.get(env.HUB.idFromName('main')).fetch(req);
    }
    if (url.pathname === '/track' && req.method === 'POST') {   // 離開時用 sendBeacon 補傳最後一段足跡
      if (!allowed(env, req.headers.get('Origin'))) return new Response(null, { status: 403 });
      const body = await req.text(); if (body.length > 6000) return new Response(null, { status: 413 });
      return env.HUB.get(env.HUB.idFromName('main')).fetch('https://hub/track', { method: 'POST', body });
    }
    if (['/admin/notes', '/admin/del', '/admin/ghosts', '/admin/gdel'].includes(url.pathname)) {   // 管理者專用：看／刪留言（要帶 ADMIN_KEY）
      if (!env.ADMIN_KEY || url.searchParams.get('k') !== env.ADMIN_KEY) return json({ error: 'auth' }, 401, c);
      const r = await env.HUB.get(env.HUB.idFromName('main')).fetch('https://hub' + url.pathname + '?id=' + encodeURIComponent(url.searchParams.get('id') || ''));
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...c } });
    }
    if (url.pathname === '/count') { const r = await env.HUB.get(env.HUB.idFromName('main')).fetch('https://hub/count'); return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...c } }); }
    if (url.pathname === '/' || url.pathname === '/health') return json({ ok: true, service: 'xuanguan-presence' }, 200, c);
    return json({ error: 'not_found' }, 404, c);
  }
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.peers = new Map();      // id → {id,name,gen,x,z,r,m,t(最後位置時間),seen(最後任何訊息)}
    // 休眠喚醒後，從連線附件把名單救回來
    for (const ws of ctx.getWebSockets()) { try { const a = ws.deserializeAttachment(); if (a && a.id) this.peers.set(a.id, { ...a }); } catch (e) {} }
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/count') return json({ n: this.ctx.getWebSockets().length });
    if (url.pathname === '/admin/ghosts') return json({ ghosts: ((await this.ctx.storage.get('g')) || []).map(o => ({ pub: o.pub, name: o.name, ago: Math.round((Date.now() - o.end) / 60000), pts: o.pts.length })) });
    if (url.pathname === '/admin/gdel') { const id = url.searchParams.get('id') || ''; const g = ((await this.ctx.storage.get('g')) || []).filter(o => id !== 'all' && o.pub !== id); await this.ctx.storage.put('g', g); return json({ ok: true, left: g.length }); }
    if (url.pathname === '/admin/notes') return json({ notes: await this.allNotes() });
    if (url.pathname === '/admin/del') { const id = url.searchParams.get('id') || ''; const m = (await this.allNotes()).filter(o => o.id !== id); await this.ctx.storage.put('m', m); return json({ ok: true, left: m.length }); }
    if (url.pathname === '/track') { let m = null; try { m = JSON.parse(await req.text()); } catch (e) {} if (m) await this.saveTrack(m); return new Response(null, { status: 204 }); }
    if (this.ctx.getWebSockets().length >= MAX_CONN) { const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]); p[1].send(JSON.stringify({ t: 'err', code: 'full' })); p[1].close(1013, 'full'); return new Response(null, { status: 101, webSocket: p[0] }); }
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    pair[1].serializeAttachment({});
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
  att(ws) { try { return ws.deserializeAttachment() || {}; } catch (e) { return {}; } }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch (e) {} }
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string' || data.length > 6000) return;
    let m; try { m = JSON.parse(data); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    const now = Date.now(), a = this.att(ws);
    if (m.t === 'hi') {
      const id = cleanId(m.id); if (!id) { this.send(ws, { t: 'err', code: 'bad_hi' }); return; }
      // 同一個人再連一次（換分頁、重新整理）：踢掉舊連線
      for (const o of this.ctx.getWebSockets()) { if (o !== ws && this.att(o).id === id) { this.send(o, { t: 'err', code: 'replaced' }); try { o.close(4000, 'replaced'); } catch (e) {} } }
      const pub = await this.pubOf(id);   // 對外只給雜湊代號，不洩漏裝置／LINE 代號
      const p = { id, pub, name: cleanName(m.name), gen: GENS.has(m.gen) ? m.gen : 'q', x: 0, z: 0, r: 0, m: 0, t: 0, seen: now, has: 0 };
      this.peers.set(id, p); ws.serializeAttachment(p);
      this.send(ws, { t: 'ok', n: this.peers.size });
      this.send(ws, { t: 'g', gs: await this.ghostsFor(pub) });
      await this.arm(); return;
    }
    if (!a.id) return;                      // 還沒打招呼
    const p = this.peers.get(a.id); if (!p) return;
    p.seen = now;
    if (m.t === 'p') {
      if (now - p.t < MIN_P_GAP) return;    // 太頻繁就丟掉（不算違規）
      const x = num(m.x, -WORLD_R, WORLD_R), z = num(m.z, -WORLD_R, WORLD_R), r = num(m.r, -7, 7);
      if (x == null || z == null) return;
      if (p.has && !m.j) {                  // 合理性：太遠就當作瞬間移動以外的亂報，丟掉
        const dt = Math.max(0.1, Math.min(3, (now - p.t) / 1000)), d = Math.hypot(x - p.x, z - p.z);
        if (d > MAX_SPEED * dt + 3) return;
      }
      Object.assign(p, { x: +x.toFixed(1), z: +z.toFixed(1), r: r == null ? p.r : +r.toFixed(2), m: m.m ? 1 : 0, t: now, has: 1 });
      ws.serializeAttachment(p);
      await this.arm();
    } else if (m.t === 'auth') {
      p.who = await this.verifyLine(m.tk); ws.serializeAttachment(p); this.send(ws, { t: 'auth', ok: !!p.who });
    } else if (m.t === 'notes') {
      this.send(ws, { t: 'n', ns: await this.notesFor(p.who) });
    } else if (m.t === 'note') {
      const err = await this.addNote(p, m.text); this.send(ws, { t: 'n', ns: await this.notesFor(p.who), err: err || undefined });
    } else if (m.t === 'rep') {
      const ok = await this.reportNote(p, String(m.id || '').slice(0, 12)); this.send(ws, { t: 'n', ns: await this.notesFor(p.who), reported: ok });
    } else if (m.t === 'emo') {
      const e = Number(m.e) | 0; if (e < 0 || e >= EMO_N || now - (p.emoAt || 0) < EMO_GAP) return; p.emoAt = now; ws.serializeAttachment(p);
      for (const o of this.ctx.getWebSockets()) if (o !== ws && this.att(o).id) this.send(o, { t: 'e', id: p.pub, e });
    } else if (m.t === 'trk') { await this.saveTrack({ id: a.id, name: p.name, gen: p.gen, pts: m.pts });
    } else if (m.t === 'bye') { try { ws.close(1000, 'bye'); } catch (e) {} this.drop(a.id); }
  }
  async pubOf(id) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('xg:' + id)))].slice(0, 5).map(b => b.toString(16).padStart(2, '0')).join(''); }
  // 幽靈：每位同修只留最近一段足跡（每秒一點 [x,z,r]），24 小時內、最多 8 位；同一人 3 分鐘內的新片段接在舊的後面
  async saveTrack(m) {
    const id = cleanId(m.id); if (!id || !Array.isArray(m.pts)) return;
    this.lastTrk = this.lastTrk || new Map(); const now = Date.now();
    if (now - (this.lastTrk.get(id) || 0) < TRK_GAP) return; this.lastTrk.set(id, now);
    let pts = m.pts.slice(0, GHOST_MAXPTS).map(q => Array.isArray(q) ? [num(q[0], -WORLD_R, WORLD_R), num(q[1], -WORLD_R, WORLD_R), num(q[2], -7, 7)] : null).filter(q => q && q[0] != null && q[1] != null).map(q => [+q[0].toFixed(1), +q[1].toFixed(1), +(q[2] == null ? 0 : q[2]).toFixed(1)]);
    if (pts.length < 5) return;
    const pub = await this.pubOf(id); let g = (await this.ctx.storage.get('g')) || [];
    g = g.filter(o => now - o.end < GHOST_TTL);
    const old = g.find(o => o.pub === pub); if (old && now - old.end < 3 * 60 * 1000) pts = old.pts.concat(pts).slice(-GHOST_MAXPTS);
    g = g.filter(o => o.pub !== pub); g.push({ pub, name: cleanName(m.name), gen: GENS.has(m.gen) ? m.gen : 'q', end: now, pts });
    g = g.sort((a, b) => b.end - a.end).slice(0, GHOST_KEEP); await this.ctx.storage.put('g', g);
  }
  async ghostsFor(pub) { const now = Date.now(); return ((await this.ctx.storage.get('g')) || []).filter(o => o.pub !== pub && now - o.end < GHOST_TTL).map(o => ({ id: o.pub, name: o.name, gen: o.gen, ago: Math.max(0, Math.round((now - o.end) / 60000)), pts: o.pts })); }
  // ── 石碑留言 ──
  async allNotes() { const now = Date.now(); return ((await this.ctx.storage.get('m')) || []).filter(o => now - o.t < NOTE_TTL); }
  async notesFor(who) { return (await this.allNotes()).filter(o => !o.hid).slice(-NOTE_SHOW).reverse().map(o => ({ id: o.id, name: o.name, text: o.text, ago: Math.max(0, Math.round((Date.now() - o.t) / 60000)), mine: !!who && o.who === who, rep: !!who && o.rep.includes(who) })); }
  async addNote(p, text) {
    if (!p.who) return 'auth';
    const t = cleanNote(text), len = [...t].length; if (!len) return 'empty'; if (len > NOTE_MAX) return 'long';
    if (isBad(t)) return 'bad';
    const now = Date.now(), all = await this.allNotes(), mine = all.filter(o => o.who === p.who);
    if (mine.length >= NOTE_PER_DAY) return 'rate';
    if (mine.some(o => o.text === t && now - o.t < 10 * 60 * 1000)) return 'dup';
    all.push({ id: crypto.randomUUID().slice(0, 8), who: p.who, name: p.name, text: t, t: now, rep: [], hid: false });
    await this.ctx.storage.put('m', all.slice(-NOTE_KEEP)); return '';
  }
  async reportNote(p, id) {
    if (!p.who) return false; const all = await this.allNotes(), o = all.find(x => x.id === id); if (!o || o.who === p.who || o.rep.includes(p.who)) return false;
    o.rep.push(p.who); if (o.rep.length >= REPORT_HIDE) o.hid = true; await this.ctx.storage.put('m', all); return true;
  }
  async verifyLine(tok) {
    const api = this.env.ACCOUNT_API; if (!api || typeof tok !== 'string' || tok.length > 2000) return '';
    try { const r = await fetch(api + '/api/whoami', { method: 'POST', body: JSON.stringify({ t: tok }) }); if (!r.ok) return ''; const j = await r.json(); return typeof j.who === 'string' ? j.who.slice(0, 24) : ''; } catch (e) { return ''; }
  }
  drop(id) { this.peers.delete(id); }
  async webSocketClose(ws) { const a = this.att(ws); if (a.id && !this.ctx.getWebSockets().some(o => o !== ws && this.att(o).id === a.id)) this.drop(a.id); try { ws.close(); } catch (e) {} await this.arm(); }
  async webSocketError(ws) { await this.webSocketClose(ws); }
  async arm() { if (this.ctx.getWebSockets().length && (await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now() + TICK_MS); }
  async alarm() {
    const now = Date.now(), live = this.ctx.getWebSockets();
    for (const ws of live) { const a = this.att(ws), p = a.id && this.peers.get(a.id); if (p && now - p.seen > IDLE_KICK_MS) { try { ws.close(4001, 'idle'); } catch (e) {} } }
    const ps = [...this.peers.values()].filter(p => p.has);
    for (const ws of live) {
      const a = this.att(ws); if (!a.id) continue;
      this.send(ws, { t: 's', n: this.peers.size, ps: ps.filter(p => p.id !== a.id).map(p => [p.pub, p.name, p.gen, p.x, p.z, p.r, p.m]) });
    }
    if (live.length) await this.ctx.storage.setAlarm(Date.now() + TICK_MS);
  }
}
