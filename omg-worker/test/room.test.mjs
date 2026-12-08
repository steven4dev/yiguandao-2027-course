// 房間伺服器測試：node test/room.test.mjs（先在另一個終端機啟動）
// npx wrangler dev --local --port 8790 --var PASS:test --var DC_GRACE_MS:800 --var HOST_GRACE_MS:600
import WebSocket from 'ws';
const BASE = process.env.BASE || 'http://localhost:8790', WS = BASE.replace(/^http/, 'ws'), ORIGIN = 'http://localhost:8765', PASS = process.env.PASS || 'test';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  ✗', msg); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 6000, msg = 'timeout') { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(25); } throw new Error(msg); }
const create = async (p = PASS) => { const r = await fetch(BASE + '/api/create', { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ pass: p }) }); return { status: r.status, ...(await r.json()) }; };
class C {
  constructor(code, name) { this.code = code; this.name = name; this.msgs = []; this.st = null; }
  async connect(join = {}) {
    this.ws = new WebSocket(`${WS}/api/room/${this.code}/ws`, { headers: { Origin: ORIGIN } });
    this.ws.on('message', (d) => { const s = String(d), m = JSON.parse(s); this.msgs.push(m); if (m.t === 'state') this.st = m; if (m.t === 'welcome' && m.pid) this.pid = m.pid; });
    await new Promise((r, j) => { this.ws.on('open', r); this.ws.on('error', j); });
    this.send({ t: 'join', name: this.name, ...join }); await until(() => (join.watch ? this.st : this.pid && this.st));
    return this;
  }
  send(o) { this.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  close() { this.ws.close(); }
  got(t) { return this.msgs.filter((m) => m.t === t); }
}

console.log('開房與暗號');
{
  ok((await (await fetch(BASE + '/health')).json()).service === 'omg-room', 'health');
  const bad = await create('0000'); ok(bad.status === 403 && !bad.code, '暗號錯不能開房');
  const good = await create(); ok(good.status === 200 && good.code.length === 5, '暗號對拿到房號');
  const pr = await fetch(BASE + '/api/pass', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ pass: PASS }) }); ok(pr.status === 200, '/api/pass 驗暗號');
  const info = await (await fetch(`${BASE}/api/room/${good.code}`)).json(); ok(info.exists && info.players === 0, '查房');
  const none = await fetch(`${BASE}/api/room/ZZZZZ`); ok(none.status === 404, '沒這間房');
  const bo = new WebSocket(`${WS}/api/room/${good.code}/ws`, { headers: { Origin: 'https://evil.example' } }); const e = await new Promise((r) => { bo.on('error', () => r(1)); bo.on('open', () => r(0)); }); ok(e === 1, '不允許的來源連不上');
}

console.log('選角、房主、開打、轉送');
{
  const { code } = await create();
  const A = await new C(code, '阿明').connect({ ch: 'soy' }), B = await new C(code, '小美').connect({ ch: 'soy' });
  await until(() => A.st.players.length === 2);
  ok(A.st.you === 0 && B.st.you === 1 && A.st.host === 0, '座位與房主');
  ok(A.st.players[0].ch === 'soy' && A.st.players[1].ch !== 'soy', '同角色不會重複');
  B.send({ t: 'pick', ch: 'soy' }); await until(() => B.got('error').length); ok(B.got('error')[0].code === 'taken', '被選走的角色選不到');
  B.send({ t: 'pick', ch: 'mage' }); await until(() => A.st.players[1].ch === 'mage'); ok(true, '換角色');
  B.send({ t: 'set', total: 6 }); await sleep(150); ok(A.st.total === 4, '不是房主不能改人數');
  A.send({ t: 'set', total: 5 }); await until(() => B.st.total === 5); ok(true, '房主改人數');
  B.send({ t: 'start' }); await sleep(150); ok(A.st.phase === 'lobby', '不是房主不能開打');
  A.send({ t: 'start' }); await until(() => B.st.phase === 'game'); ok(B.st.roster.length === 2 && B.st.roster[1].ch === 'mage', '開打名單');
  B.send({ t: 'i', x: .5, z: -2, a: 1, d: 0, u: 1 }); await until(() => A.got('i').length); const i = A.got('i')[0]; ok(i.s === 1 && i.x === .5 && i.z === -1 && i.a === 1 && i.u === 1, '操作轉給房主（並夾在範圍內）');
  A.send('{"t":"g","k":1}'); await until(() => B.got('g').length); ok(B.got('g')[0].k === 1 && !A.got('g').length, '快照轉給其他人');
  B.send('{"t":"g","k":2}'); await sleep(150); ok(!A.got('g').length, '只有房主能送快照');
  const W = await new C(code, '').connect({ watch: true }); A.send('{"t":"g","k":3}'); await until(() => W.got('g').length); ok(true, '投影也收到快照');
  const L = await new C(code, '晚到').connect(); ok(L.st.phase === 'game' && !L.st.roster.some((r) => r.slot === L.st.you), '開打後進來：等下一場');
  L.send({ t: 'i', x: 1, z: 0 }); await sleep(150); ok(A.got('i').length === 1, '不在名單上的操作不轉');
  A.send({ t: 'end' }); await until(() => B.st.phase === 'lobby'); ok(B.st.roster === null && B.st.players.length === 3, '打完回房間');
  // 斷線重連
  const pid = B.pid; B.close(); await until(() => A.st.players.find((p) => p.slot === 1 && !p.on)); ok(true, '斷線顯示離線');
  const B2 = await new C(code, '小美').connect({ pid }); ok(B2.st.you === 1, '重連拿回原座位');
  await until(() => A.st.players.find((p) => p.slot === 1 && p.on));
  // 房主斷線：房主交給下一位
  A.close(); await until(() => B2.st.host === 1); ok(true, '房間裡房主離線就換人');
  const A2 = await new C(code, '阿明').connect({ pid: A.pid }); ok(A2.st.you === 0 && A2.st.host === 1, '原房主回來變一般玩家');
  B2.send({ t: 'start' }); await until(() => A2.st.phase === 'game');
  B2.close(); await until(() => A2.st.phase === 'lobby', 6000, '房主斷線後沒回房間'); ok(A2.st.host === 0, '遊戲中房主斷線太久：回房間、換房主');
  A2.close(); L.close(); W.close();
}

console.log('滿房');
{
  const { code } = await create(); const cs = [];
  for (let i = 0; i < 6; i++) cs.push(await new C(code, 'P' + i).connect());
  ok(new Set(cs.map((c) => c.st.players.find((p) => p.slot === c.st.you).ch)).size === 6, '六個人六個角色');
  const X = new C(code, 'X'); X.ws = new WebSocket(`${WS}/api/room/${code}/ws`, { headers: { Origin: ORIGIN } }); X.ws.on('message', (d) => X.msgs.push(JSON.parse(d))); await new Promise((r) => X.ws.on('open', r));
  X.send({ t: 'join', name: 'X' }); await until(() => X.got('error').length); ok(X.got('error')[0].code === 'full', '第七位進不來'); X.ws.close();
  cs.forEach((c) => c.close());
}

console.log(`\n${pass} 項通過、${fail} 項失敗`); process.exit(fail ? 1 : 0);
