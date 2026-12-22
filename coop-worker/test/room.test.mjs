/* 同心島配對伺服器測試（不需要安裝任何套件，也不用開 wrangler）
   執行：node coop-worker/test/room.test.mjs
   用假的 Durable Object 環境，驗證：只收正式網站開場、主畫面鑰匙、手機拿座位、按鍵轉送、直連資訊轉送、
   重連拿回同一座位、滿座、離線太久讓位、主畫面換台、清座位、閒置清除 */
import assert from 'node:assert/strict';
import { RoomBase, handleFetch, MAXP, SEAT_KEEP_MS, IDLE_MS } from '../src/room.js';

let fails = 0;
const check = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.stack || e).split('\n').slice(0, 5).join('\n  ')); } };

let NOW = 1_700_000_000_000;
class FakeBase { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }
class TestRoom extends RoomBase(FakeBase) { now() { return NOW; } }
async function makeRoom() {
  const store = new Map(), socks = [];
  const ctx = {
    storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAll: async () => store.clear() },
    blockConcurrencyWhile: (fn) => (ctx.ready = fn()),
    getWebSockets: () => socks.filter((w) => w.open),
  };
  const room = new TestRoom(ctx, {}); await ctx.ready; room._socks = socks; room._store = store; return room;
}
function sock(room) {
  const ws = { open: true, att: null, inbox: [], closed: null,
    send(s) { if (this.open) this.inbox.push(JSON.parse(s)); },
    serializeAttachment(a) { this.att = a; }, deserializeAttachment() { return this.att; },
    close(code) { this.open = false; this.closed = code; } };
  room._socks.push(ws);
  ws.say = (o) => room.webSocketMessage(ws, typeof o === 'string' ? o : JSON.stringify(o));
  ws.drop = async () => { ws.open = false; await room.webSocketClose(ws); };
  ws.last = (t) => [...ws.inbox].reverse().find((m) => m.t === t);
  return ws;
}
async function initRoom(sk = 'KEY') { const r = await makeRoom(); await r.fetch(new Request('https://room/init', { method: 'POST', body: JSON.stringify({ sk }) })); return r; }

await check('HTTP：只收正式網站來源開場，拿到 4 位數場次碼和主畫面鑰匙；/health', async () => {
  const rooms = new Map(), env = { ALLOWED_ORIGINS: 'https://steven4dev.github.io',
    ROOMS: { idFromName: (n) => n, get: (id) => ({ fetch: (u, init) => { if (!rooms.has(id)) rooms.set(id, makeRoom()); return rooms.get(id).then((rm) => rm.fetch(new Request(u, init))); } }) } };
  const post = (o) => handleFetch(new Request('https://x/api/screen', { method: 'POST', headers: { Origin: o } }), env);
  assert.equal((await post('https://evil.example')).status, 403);
  const r = await post('https://steven4dev.github.io'); assert.equal(r.status, 200);
  const j = await r.json(); assert.match(j.code, /^[1-9]\d{3}$/); assert.equal(j.sk.length, 32); assert.equal(j.max, MAXP);
  const info = await (await handleFetch(new Request('https://x/api/room/' + j.code), env)).json(); assert.equal(info.ok, true); assert.equal(info.pads, 0);
  const h = await (await handleFetch(new Request('https://x/health'), env)).json(); assert.equal(h.service, 'coop-room');
  const ws = await handleFetch(new Request('https://x/api/room/' + j.code + '/ws', { headers: { Upgrade: 'websocket', Origin: 'https://evil.example' } }), env); assert.equal(ws.status, 403);
});

await check('主畫面要有鑰匙；錯的鑰匙被拒絕', async () => {
  const r = await initRoom('SECRET');
  const bad = sock(r); await bad.say({ t: 'screen', sk: 'nope' }); assert.equal(bad.last('error').code, 'bad_key'); assert.equal(bad.open, false);
  const sc = sock(r); await sc.say({ t: 'screen', sk: 'SECRET' }); assert.equal(sc.last('hello').role, 'screen'); assert.equal(sc.last('hello').max, MAXP);
});

await check('手機拿座位、主畫面收到加入；按鍵、直連資訊、開始鈕都轉給主畫面', async () => {
  const r = await initRoom(); const sc = sock(r); await sc.say({ t: 'screen', sk: 'KEY' });
  const a = sock(r); await a.say({ t: 'pad', name: '小明' });
  const b = sock(r); await b.say({ t: 'pad', name: '<b>阿華</b>' });
  assert.equal(a.last('hello').seat, 0); assert.equal(b.last('hello').seat, 1); assert.equal(a.last('hello').screen, true);
  assert.deepEqual(sc.inbox.filter((m) => m.t === 'join').map((m) => [m.s, m.name]), [[0, '小明'], [1, 'b阿華/b']]);
  await b.say({ t: 'k', b: 5, n: 7 }); assert.deepEqual(sc.last('k'), { t: 'k', s: 1, b: 5, n: 7 });
  await a.say({ t: 'sig', d: { sdp: 'x'.repeat(3000) } }); assert.equal(sc.last('sig').s, 0); assert.equal(sc.last('sig').d.sdp.length, 3000);
  await a.say({ t: 'act', v: 'start' }); assert.deepEqual(sc.last('act'), { t: 'act', s: 0, v: 'start' });
  await sc.say({ t: 'sig', s: 1, d: { ice: 1 } }); assert.deepEqual(b.last('sig'), { t: 'sig', d: { ice: 1 } }); assert.equal(a.last('sig'), undefined);
  await sc.say({ t: 'to', s: 'all', m: { k: 'lv', n: 2 } }); assert.equal(a.last('msg').m.n, 2); assert.equal(b.last('msg').m.n, 2);
  await sc.say({ t: 'to', s: 0, m: { k: 'buzz' } }); assert.equal(a.last('msg').m.k, 'buzz'); assert.notEqual(b.last('msg').m.k, 'buzz');
  // 手機不能冒充主畫面送訊息給別人
  await a.say({ t: 'to', s: 'all', m: { k: 'hack' } }); assert.notEqual(b.last('msg').m.k, 'hack');
  // 太長的按鍵訊息不轉送
  await a.say(JSON.stringify({ t: 'k', b: 1, n: 1, pad: 'y'.repeat(400) })); assert.equal(sc.last('k').s, 1);
});

await check('斷線、重新整理帶通行碼回來，還是同一個座位；主畫面收到離線和回來', async () => {
  const r = await initRoom(); const sc = sock(r); await sc.say({ t: 'screen', sk: 'KEY' });
  const a = sock(r); await a.say({ t: 'pad', name: 'A' }); const b = sock(r); await b.say({ t: 'pad', name: 'B' });
  const pid = b.last('hello').pid; await b.drop(); assert.deepEqual(sc.last('off'), { t: 'off', s: 1 });
  NOW += 5000; const b2 = sock(r); await b2.say({ t: 'pad', pid, name: '' });
  assert.equal(b2.last('hello').seat, 1); assert.equal(b2.last('hello').name, 'B'); assert.equal(sc.last('join').s, 1);
  // 同一支手機開兩個分頁：舊的被關掉
  const b3 = sock(r); await b3.say({ t: 'pad', pid }); assert.equal(b2.open, false); assert.equal(b3.last('hello').seat, 1);
});

await check(`最多 ${MAXP} 支手機；滿了被拒絕；離線太久的座位讓出來`, async () => {
  const r = await initRoom(); const sc = sock(r); await sc.say({ t: 'screen', sk: 'KEY' });
  const pads = []; for (let i = 0; i < MAXP; i++) { const p = sock(r); await p.say({ t: 'pad', name: 'P' + i }); pads.push(p); }
  assert.deepEqual(pads.map((p) => p.last('hello').seat), [...Array(MAXP).keys()]);
  const extra = sock(r); await extra.say({ t: 'pad', name: 'X' }); assert.equal(extra.last('error').code, 'full');
  await pads[2].drop(); NOW += 1000;
  const early = sock(r); await early.say({ t: 'pad', name: 'Y' }); assert.equal(early.last('error').code, 'full', '剛斷線的座位先保留');
  NOW += SEAT_KEEP_MS + 1000;
  const late = sock(r); await late.say({ t: 'pad', name: 'Z' }); assert.equal(late.last('hello').seat, 2); assert.deepEqual(sc.inbox.filter((m) => m.t === 'leave').map((m) => m.s), [2]);
});

await check('主畫面換一台（同一把鑰匙）：舊的被關、手機知道主畫面還在；主畫面離開手機收到通知', async () => {
  const r = await initRoom(); const s1 = sock(r); await s1.say({ t: 'screen', sk: 'KEY' });
  const a = sock(r); await a.say({ t: 'pad', name: 'A' });
  const s2 = sock(r); await s2.say({ t: 'screen', sk: 'KEY' }); assert.equal(s1.open, false); assert.equal(s2.last('hello').seats.length, 1);
  await a.say({ t: 'k', b: 2, n: 1 }); assert.equal(s2.last('k').b, 2); assert.equal(s1.last('k'), undefined);
  await s2.drop(); assert.deepEqual(a.last('screen'), { t: 'screen', on: false });
  const s3 = sock(r); await s3.say({ t: 'screen', sk: 'KEY' }); assert.deepEqual(a.last('screen'), { t: 'screen', on: true });
});

await check('主畫面清掉一個座位；手機按「離開」讓出座位', async () => {
  const r = await initRoom(); const sc = sock(r); await sc.say({ t: 'screen', sk: 'KEY' });
  const a = sock(r); await a.say({ t: 'pad', name: 'A' }); const b = sock(r); await b.say({ t: 'pad', name: 'B' });
  await sc.say({ t: 'kick', s: 0 }); assert.equal(a.last('error').code, 'kicked'); assert.equal(a.open, false);
  await b.say({ t: 'bye' }); assert.equal(b.open, false); assert.deepEqual(sc.inbox.filter((m) => m.t === 'leave').map((m) => m.s), [0, 1]);
  const c = sock(r); await c.say({ t: 'pad', name: 'C' }); assert.equal(c.last('hello').seat, 0);
});

await check('閒置 30 分鐘、沒有人連著就清掉；場次碼可以再用', async () => {
  const r = await initRoom(); NOW += IDLE_MS + 5000; await r.alarm(); assert.equal(r.s, null); assert.equal(r._store.size, 0);
  const res = await r.fetch(new Request('https://room/init', { method: 'POST', body: '{"sk":"N"}' })); assert.equal(res.status, 200);
  const busy = await r.fetch(new Request('https://room/init', { method: 'POST', body: '{"sk":"M"}' })); assert.equal(busy.status, 409, '還在用的場次碼不能被別人開走');
});

console.log(fails ? `\n${fails} 項失敗` : '\n全部通過');
process.exit(fails ? 1 : 0);
