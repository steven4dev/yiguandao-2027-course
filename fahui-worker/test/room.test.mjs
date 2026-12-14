/* 法會小天使・房間伺服器測試（不需要安裝任何套件，也不用開 wrangler）
   執行：node fahui-worker/test/room.test.mjs
   用假的 Durable Object 環境（儲存、WebSocket、計時都是假的、可以快轉），
   每支「手機」用 game/fahui-net.js 接房間，再由 game/fahui-bot.js 的電腦小天使幫忙按，
   驗證：會場自動分場與自動開下一場、上課場講師鑰匙、進房、房主、2～7 人一起玩完一局、斷線電腦代打、重連拿回座位、投影、不能瞬移、不能隔空拿東西 */
import assert from 'node:assert/strict';
import { RoomBase, handleFetch, MAXP, MAX_WATCHERS, LOBBY_MS, FULL_MS, AFTER_MS } from '../src/room.js';
import { createRemoteSim } from '../../game/fahui-net.js';
import { createBot } from '../../game/fahui-bot.js';

let fails = 0;
const check = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', String(e.stack || e).split('\n').slice(0, 5).join('\n  ')); } };

/* ───── 假的 Cloudflare ───── */
let NOW = 1_700_000_000_000;
class FakeBase { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }
class TestRoom extends RoomBase(FakeBase) {
  now() { return NOW; }
  runSim() { super.runSim(); clearInterval(this.timer); this.timer = 'manual'; }   // 不用真的計時器，測試自己快轉
  stopSim() { if (this.timer === 'manual') this.timer = null; super.stopSim(); }
}
async function makeRoom(env = {}) {
  const store = new Map(), socks = [];
  const ctx = {
    storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAll: async () => store.clear() },
    blockConcurrencyWhile: (fn) => (ctx.ready = fn()),
    getWebSockets: () => socks.filter((w) => w.open),
  };
  const room = new TestRoom(ctx, { DC_GRACE_MS: 15000, ...env });
  await ctx.ready; room._socks = socks; return room;
}
/* 一支手機：一個假 WebSocket＋fahui-net 的 remote sim */
function phone(room, name, o = {}) {
  const ph = { inbox: [], events: [], welcome: null, state: null, errors: [] };
  const ws = { open: true, att: null, sent: [],
    send(s) { if (!this.open) return; const m = JSON.parse(s); ph.inbox.push(m);
      if (m.t === 'welcome') ph.welcome = m; else if (m.t === 'state') ph.state = m; else if (m.t === 'error') ph.errors.push(m.code); else if (m.t === 's' || m.t === 'fix') ph.net.apply(m); },
    serializeAttachment(a) { this.att = a; }, deserializeAttachment() { return this.att; },
    close() { this.open = false; } };
  room._socks.push(ws);
  ph.ws = ws;
  ph.say = (obj) => room.webSocketMessage(ws, JSON.stringify(obj));
  ph.net = createRemoteSim({ level: 'temple', now: () => NOW, send: (m) => { if (ws.open) ph.q.push(m); }, emit: (...e) => ph.events.push(e) });
  ph.q = [];
  ph.pump = async () => { const q = ph.q; ph.q = []; for (const m of q) await ph.say(m); };
  ph.drop = async () => { ws.open = false; await room.webSocketClose(ws); };
  return ph;
}
async function join(room, name, o = {}) { const ph = phone(room, name); await ph.say({ t: 'join', name, ...o }); return ph; }
async function rejoin(room, old) { const ph = phone(room); await ph.say({ t: 'join', pid: old.welcome.pid, name: 'x' }); return ph; }

/* 一起玩：每拍伺服器算 0.05 秒；每支手機的電腦小天使按自己的手機 */
async function playTogether(room, phones, { maxSec = 20 * 60, onTick } = {}) {
  const bots = phones.map((ph) => ph.net.you >= 0 ? createBot(ph.net, ph.net.you, { seed: 9 + ph.net.you, tps: 3.3 }) : null);
  for (let t = 0; t < maxSec * 20; t++) {
    NOW += 50;
    for (let i = 0; i < phones.length; i++) { const ph = phones[i]; if (!ph.ws.open || !bots[i]) continue; if (!ph.net.ai) bots[i].step(.05); ph.net.flush(); await ph.pump(); }
    room.stepSim(.05);
    if (onTick) await onTick(t);
    if (room.sim && room.sim.S.finished) return room.sim.S;
  }
  return room.sim && room.sim.S;
}

await check('HTTP：不用暗號就能開房（只收正式網站來源）、拿到 5 碼房號；/health', async () => {
  const rooms = new Map(), env = { ALLOWED_ORIGINS: 'https://steven4dev.github.io',
    ROOMS: { idFromName: (n) => n, get: (id) => ({ fetch: (u, init) => { if (!rooms.has(id)) rooms.set(id, makeRoom()); return rooms.get(id).then((rm) => rm.fetch(new Request(u, init))); } }) } };
  const post = (path, body, o = 'https://steven4dev.github.io') => handleFetch(new Request('https://x' + path, { method: 'POST', body: JSON.stringify(body), headers: { Origin: o } }), env);
  assert.equal((await post('/api/create', {}, 'https://evil.example')).status, 403);
  const r = await post('/api/create', {}); assert.equal(r.status, 200);
  const { code } = await r.json(); assert.match(code, /^[A-Z2-9]{5}$/);
  const info = await (await handleFetch(new Request('https://x/api/room/' + code.toLowerCase()), env)).json();
  assert.equal(info.exists, true); assert.equal(info.players, 0);
  assert.equal((await handleFetch(new Request('https://x/api/room/ZZZZZ'), env)).status, 404);
  const h = await (await handleFetch(new Request('https://x/health'), env)).json(); assert.equal(h.service, 'fahui-room'); assert.equal(h.max, 7);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://steven4dev.github.io');
});

await check('進房：暱稱清乾淨、第一位是房主、只有房主能改模式和開始、滿 7 人就不能再進', async () => {
  const room = await makeRoom(); await room.fetch(new Request('https://room/init', { method: 'POST' }));
  const a = await join(room, '<b>小明&</b>'), b = await join(room, '小華');
  assert.equal(a.state.players[0].name, 'b小明/b'); assert.equal(a.state.host, 0); assert.equal(b.state.you, 1);
  await b.say({ t: 'set', mode: 'relax' }); assert.equal(room.s.mode, 'challenge');
  await b.say({ t: 'start' }); assert.equal(room.s.phase, 'lobby');
  await a.say({ t: 'set', mode: 'relax' }); assert.equal(b.state.mode, 'relax');
  const more = []; for (let i = 0; i < 5; i++) more.push(await join(room, 'p' + i));
  const eighth = await join(room, 'late'); assert.deepEqual(eighth.errors, ['full']); assert.equal(room.list().length, MAXP);
  // 房主斷線：換下一位在線的人
  await a.drop(); assert.equal(b.state.host, 1);
});

for (const n of [2, 3, 4, 5, 6, 7]) for (const mode of ['challenge', 'relax']) {
  await check(`${n} 人一起玩（${mode === 'challenge' ? '挑戰' : '輕鬆'}）：每支手機看到同一局，玩得完、數字對得起來`, async () => {
    const room = await makeRoom(); await room.fetch(new Request('https://room/init', { method: 'POST' }));
    const phones = []; for (let i = 0; i < n; i++) phones.push(await join(room, '天使' + i));
    if (mode === 'relax') await phones[0].say({ t: 'set', mode });
    await phones[0].say({ t: 'start' });
    assert.equal(room.s.phase, 'game'); assert.equal(room.sim.S.nP, n);
    phones.forEach((ph, i) => assert.equal(ph.net.you, i));
    const S = await playTogether(room, phones);
    assert.ok(S && S.finished, '沒有玩完');
    const r = room.result; assert.equal(r.hearts + r.missed, r.total); assert.equal(r.players.length, n);
    if (mode === 'relax') assert.equal(r.missed, 0);
    for (const ph of phones) { assert.ok(ph.net.S.finished); assert.equal(ph.net.S.hearts, S.hearts); assert.deepEqual(ph.net.S.result.players.map((p) => p.hearts), r.players.map((p) => p.hearts)); assert.ok(ph.events.some((e) => e[0] === 'finish')); }
    assert.equal(r.players.reduce((s, p) => s + p.hearts, 0), r.hearts, '個人貢獻加起來 ≠ 全隊');
    // 只有自己的選單、自己的心裡話會傳到自己手機
    for (const ph of phones) assert.ok(ph.events.filter((e) => e[0] === 'choice').every((e) => e[1] === ph.net.you));
    for (const ph of phones) assert.ok(ph.events.filter((e) => e[0] === 'say' && e[1] && e[1].kind === 'me').every((e) => e[1].pid === ph.net.you));
    console.log(`    ${n} 人：${r.hearts}/${r.total}，${r.stars} 星，${r.sec} 秒，各自照顧 ${r.players.map((p) => p.hearts).join('、')} 位`);
  });
}

await check('斷線：電腦小天使接手照常玩；15 秒內重連拿回座位、畫面立刻跟上', async () => {
  const room = await makeRoom(); await room.fetch(new Request('https://room/init', { method: 'POST' }));
  const phones = [await join(room, 'A'), await join(room, 'B'), await join(room, 'C')];
  await phones[0].say({ t: 'start' });
  let back = null;
  const S = await playTogether(room, phones, { onTick: async (t) => {
    if (t === 200) { await phones[1].drop(); room.stepSim(.05); room.checkCtl(); assert.equal(room.ctl[1], 'ai'); assert.equal(room.sim.S.players[1] && phones[0].net.S.players[1].ai, room.n > 0 ? phones[0].net.S.players[1].ai : true); }
    if (t === 900) { back = await rejoin(room, phones[1]); assert.equal(back.welcome.slot, 1); room.checkCtl(); assert.equal(room.ctl[1], 'net'); assert.equal(back.net.you, 1); assert.ok(back.net.S.npcs.length > 0, '重連後馬上拿到完整畫面'); phones[1] = back; }
  } });
  assert.ok(S.finished); assert.ok(room.result.players[1].hearts > 0);
  assert.ok(phones[0].events.some((e) => e[0] === 'ctl' && e[1] === 1 && e[2] === 'ai'));
  assert.ok(phones[0].events.some((e) => e[0] === 'ctl' && e[1] === 1 && e[2] === 'net'));
});

await check('防作弊：一下子跳很遠會被拉回、離很遠不能拿東西或送東西', async () => {
  const room = await makeRoom(); await room.fetch(new Request('https://room/init', { method: 'POST' }));
  const a = await join(room, 'A'), b = await join(room, 'B');
  await a.say({ t: 'start' }); room.stepSim(.05);
  const p = room.sim.S.players[0], x0 = p.x, y0 = p.y;
  NOW += 100; await a.say({ t: 'm', x: 3, y: 9, i: 0 });
  assert.equal(p.x, x0); assert.equal(p.y, y0); assert.ok(a.inbox.some((m) => m.t === 'fix'));
  NOW += 300; await a.say({ t: 'm', x: x0 - 1, y: y0, i: 0 }); assert.equal(p.x, x0 - 1);
  await a.say({ t: 'a', k: 'st', x: 18, y: 3 });   // 備品區在很遠的地方
  assert.ok(!room.sim.S.players[0].hand);
  await a.say({ t: 'a', k: 'shout', v: 'help' }); assert.equal(room.sim.S.players[0].shouts, 1);
  await a.say({ t: 'a', k: 'shout', v: 'evil' }); assert.equal(room.sim.S.players[0].shouts, 1);
  await a.say({ t: 'm', x: 'NaN', y: 1 }); await a.say({ t: 'a', k: 'npc', id: { x: 1 } });
  await a.say('{"t":"m","x":' + '1'.repeat(500) + '}');
  assert.equal(a.ws.open, false, '太大的訊息直接斷線');
});

await check('投影：最多 8 個，看得到全場、收不到別人的選單；遊戲中才進來的人先觀看，下一局再上場', async () => {
  const room = await makeRoom(); await room.fetch(new Request('https://room/init', { method: 'POST' }));
  const a = await join(room, 'A'), b = await join(room, 'B');
  const ws = []; for (let i = 0; i < MAX_WATCHERS; i++) ws.push(await join(room, '', { watch: true }));
  const extra = await join(room, '', { watch: true }); assert.deepEqual(extra.errors, ['watch_full']);
  assert.equal(a.state.watchers, MAX_WATCHERS);
  await a.say({ t: 'start' });
  const late = await join(room, '晚到');
  assert.equal(late.net.you, -1, '晚到的先看');
  const S = await playTogether(room, [a, b, late, ws[0]]);
  assert.ok(S.finished);
  assert.ok(ws[0].net.S.finished && ws[0].net.S.npcs.length > 0);
  assert.ok(!ws[0].events.some((e) => e[0] === 'choice'));
  await a.say({ t: 'start' });   // 再玩一局：三個人都上場
  assert.equal(room.sim.S.nP, 3); assert.equal(room.s.game, 2); assert.equal(late.net.you, 2);
  assert.ok(!late.net.S.finished && late.net.S.hearts === 0, '新的一局畫面重來');
  await a.say({ t: 'end' }); assert.equal(room.s.phase, 'lobby'); assert.equal(room.sim, null);
});

/* 假的整個伺服器：每個房號一個房間（分場員 _HUB 也是），房間之間互相找得到 */
function world() {
  const rooms = new Map(), env = { ALLOWED_ORIGINS: 'https://steven4dev.github.io', DC_GRACE_MS: 15000 };
  env.ROOMS = { idFromName: (n) => n, get: (id) => ({ fetch: (u, init) => { if (!rooms.has(id)) rooms.set(id, makeRoom(env)); return rooms.get(id).then((rm) => rm.fetch(new Request(u, init))); } }) };
  const post = async (path, o = 'https://steven4dev.github.io') => { const r = await handleFetch(new Request('https://x' + path, { method: 'POST', body: '{}', headers: { Origin: o } }), env); return { status: r.status, j: await r.json() }; };
  return { env, post, room: (code) => rooms.get(code) };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

await check('A 會場：按進入會場自動湊同一場；20 秒倒數自動開始、沒有房主；都在玩就開新的一場', async () => {
  const W = world();
  assert.equal((await W.post('/api/quick', 'https://evil.example')).status, 403);
  const q1 = await W.post('/api/quick'); assert.equal(q1.status, 200); assert.match(q1.j.code, /^[A-Z2-9]{5}$/);
  const A = q1.j.code, room = await W.room(A);
  assert.equal(room.s.kind, 'pub');
  assert.equal((await W.post('/api/quick')).j.code, A, '第二個人進同一場');
  const a = await join(room, '甲'), b = await join(room, '乙');
  assert.equal(b.state.kind, 'pub'); assert.equal(b.state.host, -1); assert.ok(b.state.startIn > 0 && b.state.startIn <= LOBBY_MS);
  await a.say({ t: 'start' }); await a.say({ t: 'set', mode: 'relax' }); assert.equal(room.s.phase, 'lobby', '會場沒有人能按開始'); assert.equal(room.s.mode, 'challenge');
  NOW += LOBBY_MS - 1000; await room.alarm(); assert.equal(room.s.phase, 'lobby', '還沒到時間');
  NOW += 1000; await room.alarm(); assert.equal(room.s.phase, 'game'); assert.equal(room.sim.S.nP, 2);
  const q3 = await W.post('/api/quick'); assert.notEqual(q3.j.code, A, '正在玩的會場不讓新來的人乾等，開新的一場'); const B = q3.j.code;
  assert.equal((await W.post('/api/quick')).j.code, B);
});

await check('A 會場：跑完結算 12 秒自動開下一場；中途來的人先看、下一場上場；滿 7 人只等 3 秒', async () => {
  const W = world(), A = (await W.post('/api/quick')).j.code, room = await W.room(A);
  const a = await join(room, '甲'), b = await join(room, '乙');
  NOW += LOBBY_MS; await room.alarm(); assert.equal(room.s.phase, 'game');
  const late = await join(room, '晚到'); assert.equal(late.net.you, -1, '中途來的先看');
  const S = await playTogether(room, [a, b, late]); assert.ok(S.finished); await settle();
  assert.ok(room.s.nextAt > 0); assert.ok(a.state.nextIn > 0 && a.state.nextIn <= AFTER_MS, '手機知道下一場幾秒後開始');
  // 結算中：分場員可以把人帶到這一場（馬上要開下一場）
  assert.equal((await W.post('/api/quick')).j.code, A);
  await b.say({ t: 'leave' });
  NOW += AFTER_MS; await room.alarm();
  assert.equal(room.s.game, 2); assert.equal(room.sim.S.nP, 2, '離開的人不上場'); assert.ok(late.net.you >= 0, '晚到的這一場上場');
  assert.ok(!room.s.players[b.welcome.pid], '離開的人清掉，位子空出來');
  // 都走光了：下一場不開，回到大廳等
  const S2 = await playTogether(room, [a, late]); assert.ok(S2.finished); await settle();
  await a.drop(); await late.drop(); NOW += AFTER_MS; await room.alarm();
  assert.equal(room.s.phase, 'lobby'); assert.equal(room.s.startAt, 0);
  // 手機放著不動的人：下一場先在旁邊看，再下一場又上場
  const W3 = world(), r3 = await W3.room((await W3.post('/api/quick')).j.code);
  const go = await join(r3, '有在玩'), afk = await join(r3, '放著');
  NOW += LOBBY_MS; await r3.alarm(); assert.equal(r3.sim.S.nP, 2);
  const bot = createBot(go.net, go.net.you, { seed: 3, tps: 3.3 });
  for (let t = 0; t < 20 * 60 * 20 && !r3.sim.S.finished; t++) { NOW += 50; bot.step(.05); go.net.flush(); await go.pump(); r3.stepSim(.05); }
  assert.ok(r3.sim.S.finished); await settle();
  NOW += AFTER_MS; await r3.alarm(); assert.equal(r3.sim.S.nP, 1, '沒動的人這一場先看'); assert.equal(afk.net.you, -1);
  assert.ok(r3.s.players[afk.welcome.pid], '位子還在');
  // 滿 7 人：倒數縮成 3 秒
  assert.equal((await W.post('/api/quick')).j.code, A, '沒人的會場留著給下一個人');
  const W2 = world(), C = (await W2.post('/api/quick')).j.code, r2 = await W2.room(C), ps = [];
  for (let i = 0; i < MAXP; i++) ps.push(await join(r2, 'p' + i));
  assert.ok(ps[0].state.startIn <= FULL_MS, '7 人到齊 3 秒內開始');
  assert.ok((await W2.post('/api/quick')).j.code !== C, '滿了就開新的一場');
  NOW += FULL_MS; await r2.alarm(); assert.equal(r2.sim.S.nP, MAXP);
});

await check('B 上課場：大螢幕拿講師鑰匙開場，只有大螢幕能改模式、開始、再一局、回大廳；學員和別的投影不行', async () => {
  const W = world();
  assert.equal((await W.post('/api/class', 'https://evil.example')).status, 403);
  const r = await W.post('/api/class'); assert.equal(r.status, 200); assert.match(r.j.code, /^[A-Z2-9]{5}$/); assert.match(r.j.hk, /^[0-9a-f]{32}$/);
  const room = await W.room(r.j.code);
  const tv = await join(room, '', { watch: true, hk: r.j.hk }); assert.equal(tv.welcome.ctl, true); assert.equal(tv.state.ctl, true); assert.equal(tv.state.kind, 'class');
  const fake = await join(room, '', { watch: true, hk: 'x'.repeat(32) }); assert.equal(fake.welcome.ctl, false);
  const k1 = await join(room, '學員一'), k2 = await join(room, '學員二');
  assert.equal(k1.state.host, -1); assert.equal(k1.state.ctl, false); assert.equal(k1.state.startIn, 0, '上課場不倒數');
  await k1.say({ t: 'start' }); await fake.say({ t: 'start' }); assert.equal(room.s.phase, 'lobby');
  await tv.say({ t: 'set', mode: 'relax' }); assert.equal(k2.state.mode, 'relax');
  await tv.say({ t: 'start' }); assert.equal(room.s.phase, 'game'); assert.equal(room.sim.S.nP, 2, '大螢幕不上場');
  const S = await playTogether(room, [k1, k2, tv]); assert.ok(S.finished); await settle();
  assert.equal(room.s.nextAt, 0, '上課場不自動開下一場');
  await k1.say({ t: 'start' }); assert.equal(room.s.game, 1);
  await tv.say({ t: 'start' }); assert.equal(room.s.game, 2);
  await tv.say({ t: 'end' }); assert.equal(room.s.phase, 'lobby');
  // 投影滿了，帶鑰匙的大螢幕重新整理還是進得來
  const ws = []; for (let i = 0; i < MAX_WATCHERS; i++) ws.push(await join(room, '', { watch: true }));
  const tv2 = await join(room, '', { watch: true, hk: r.j.hk }); assert.equal(tv2.welcome && tv2.welcome.ctl, true);
  assert.ok(!JSON.stringify(tv.inbox).includes(r.j.hk) || tv.inbox.every((m) => m.t !== 'state' || !JSON.stringify(m).includes(r.j.hk)), '鑰匙不會出現在名單裡');
  assert.ok(k1.inbox.every((m) => !JSON.stringify(m).includes(r.j.hk)), '學員收不到鑰匙');
});

console.log(fails ? `\n${fails} 項沒過` : '\n全部通過');
process.exit(fails ? 1 : 0);
