// 投壺多人房間伺服器測試：node test/touhu.test.mjs（先在另一個終端機啟動 npm run dev，用縮短的計時器）
// 本機計時器請這樣啟動：npx wrangler dev --local --port 8787 --var COUNTDOWN_MS:300 --var REVEAL_MS:700 --var TURN_REVEAL_MS:300 --var ACK_WAIT_MS:600 --var STALL_MS:3000 --var SYNC_STALL_MS:4000 --var DC_GRACE_MS:1500
import WebSocket from 'ws';
const BASE = process.env.BASE || 'http://localhost:8787', WS = BASE.replace(/^http/, 'ws'), ORIGIN = 'http://localhost:8765';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  ✗', msg); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 6000, msg = 'timeout') { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(25); } throw new Error(msg + ' @' + new Error().stack.split('\n')[2]); }
async function create(host = false) { const r = await fetch(BASE + '/api/create', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ host }) }); return r.json(); }
class C {
  constructor(code, name, opts = {}) { this.code = code; this.name = name; this.msgs = []; this.st = null; this.opts = opts; }
  async connect(join = {}) {
    this.ws = new WebSocket(`${WS}/api/room/${this.code}/ws`, { headers: { Origin: ORIGIN } });
    this.ws.on('message', (d) => { const m = JSON.parse(d); this.msgs.push(m); if (m.t === 'state') this.st = m; if (m.t === 'welcome' && m.pid) { this.pid = m.pid; this._slot = m.slot; } });
    await new Promise((r, j) => { this.ws.on('open', r); this.ws.on('error', j); });
    this.send({ t: 'join', name: this.name, ...join }); if (!join.watch) await until(() => this.pid); else await until(() => this.st);
    return this;
  }
  get slot() { return this.st && this.st.you >= 0 ? this.st.you : this._slot; }   // 座位以最新快照為準（房間改類型時伺服器會重新排座位）
  send(o) { this.ws.send(JSON.stringify(o)); }
  close() { this.ws.close(); }
  got(t) { return this.msgs.filter((m) => m.t === t); }
}
const lobby = async (n, set = {}) => {
  const { code } = await create(); const cs = [];
  for (let i = 0; i < n; i++) cs.push(await new C(code, 'P' + i).connect());
  if (Object.keys(set).length) { cs[0].send({ t: 'set', ...set }); await until(() => cs[0].st.kind === (set.kind || cs[0].st.kind) && (!set.pace || cs[0].st.pace === set.pace)); }
  return { code, cs };
};
const readyAll = async (cs) => { cs.forEach((c) => c.send({ t: 'ready', ready: true })); await until(() => cs.every((c) => c.st.phase === 'play')); await sleep(450); };
const ev = (c, u, i, kind, rep) => c.send({ t: 'ev', u, i, kind, rep });
const unitScore = (c, u) => c.st.units[u].score;

// ---------- 1. 一對一・同場 ----------
console.log('1v1 同場');
{
  const { cs } = await lobby(2); const [A, B] = cs;
  ok(A.st.kind === '1v1' && A.st.pace === 'sync', '預設 1v1 同場');
  ok(A.st.players.filter(Boolean).length === 2 && A.st.you === 0 && B.st.you === 1, '座位 0、1');
  B.send({ t: 'set', pace: 'turn' }); await sleep(150); ok(A.st.pace === 'sync', '不是房主不能改選項');
  A.send({ t: 'ready', ready: true }); await sleep(100); ok(A.st.phase === 'lobby', '一人準備不會開始');
  B.send({ t: 'ready', ready: true }); await until(() => A.st.phase === 'play'); ok(A.st.seed > 0 && A.st.seed === B.st.seed, '兩人拿到同一個種子');
  await sleep(450);
  ev(A, 0, 1, 'in'); await sleep(150); ok(unitScore(A, 0) === 0, '跳號（i 不對）被忽略');
  ev(A, 0, 0, 'in', [1, 2, 3, 4, 5, 6]); await until(() => B.got('ev').length === 1); const e = B.got('ev')[0];
  ok(e.slot === 0 && e.kind === 'in' && e.pts === 2 && e.rep.length === 6, '對手收到這矢的結果與重播');
  ok(A.got('ev').length === 0, '自己不會收到自己的重播');
  ev(B, 0, 0, 'miss'); await sleep(150); ok(unitScore(B, 0) === 20 && unitScore(B, 1) === 0, 'B 不能代替 A 投');
  ev(A, 0, 1, 'ear'); ev(A, 0, 2, 'miss'); ev(A, 0, 3, 'in'); ev(A, 0, 4, 'in'); await sleep(200); ok(A.st.units[0].done === 4, '同場：本輪最多 4 矢，不能超前');
  ok(!A.st.reveal, 'B 還沒投完，不對帳');
  for (let i = 0; i < 4; i++) ev(B, 1, i, 'ear'); await until(() => A.st.reveal, 3000, '對帳');
  ok(A.st.reveal.r === 0 && A.st.teams[0] === 70 && A.st.teams[1] === 120, '第一輪分數 7 : 12（單位：十分之一分）');
  await until(() => A.st.round === 1 && !A.st.reveal, 3000, '下一輪');
  for (let r = 1; r < 3; r++) { for (let i = 0; i < 4; i++) { ev(A, 0, r * 4 + i, 'in'); ev(B, 1, r * 4 + i, 'in'); } await until(() => A.st.reveal || A.st.phase === 'end', 3000); await until(() => !A.st.reveal || A.st.phase === 'end', 3000); }
  await until(() => A.st.phase === 'end', 3000, '結束');
  ok(A.st.result.winner === 1 && A.st.result.teams[0] === 230 && A.st.result.teams[1] === 280, '結果：B 勝 28 : 23');
  A.send({ t: 'rematch' }); await until(() => A.st.phase === 'lobby'); ok(A.st.players.every((p) => p && !p.ready) && !A.st.units, '重賽回到大廳');
  cs.forEach((c) => c.close());
}
// ---------- 2. 平手加賽 ----------
console.log('平手加賽');
{
  const { cs } = await lobby(2); const [A, B] = cs; await readyAll(cs);
  for (let r = 0; r < 3; r++) { for (let i = 0; i < 4; i++) { ev(A, 0, r * 4 + i, 'in'); ev(B, 1, r * 4 + i, 'in'); } await until(() => A.st.reveal || A.st.round > r, 3000); await until(() => !A.st.reveal, 3000); }
  await until(() => A.st.round === 3 && A.st.sudden === 1, 3000, '同分進加賽');
  ev(A, 0, 12, 'ear'); ev(B, 1, 12, 'miss'); await until(() => A.st.phase === 'end', 4000, '加賽結束');
  ok(A.st.result.winner === 0 && A.st.result.teams[0] === 270 && A.st.result.teams[1] === 240, '加賽分出勝負 27 : 24');
  cs.forEach((c) => c.close());
}
// ---------- 3. 一對一・輪流 ----------
console.log('1v1 輪流');
{
  const { cs } = await lobby(2, { pace: 'turn' }); const [A, B] = cs; await readyAll(cs);
  ok(A.st.turn && A.st.turn.u === 0 && A.st.turn.i === 0, '先 A 後 B');
  ev(B, 1, 0, 'in'); await sleep(150); ok(unitScore(A, 1) === 0, '沒輪到不能投');
  ev(A, 0, 0, 'in', [9, 8, 7]); await until(() => B.got('ev').length === 1); ok(B.got('ev')[0].rep.length === 3, '輪流：對手收到重播');
  await sleep(150); ok(A.st.turn.u === 0, '重播還沒看完，先不換人（B 還沒 ack）');
  B.send({ t: 'ack', u: 0, i: 0 }); await until(() => A.st.turn && A.st.turn.u === 1 && A.st.turn.i === 0, 2000, '換 B'); ok(true);
  ev(B, 1, 0, 'ear'); await until(() => A.got('ev').length === 1); await sleep(900); ok(A.st.turn && A.st.turn.u === 0 && A.st.turn.i === 1, '不 ack 也會在等待時間後換人');
  // 把這輪投完
  for (let i = 1; i < 4; i++) {
    await until(() => A.st.turn && A.st.turn.u === 0 && A.st.turn.i === i, 3000, 'A 的回合 ' + i); ev(A, 0, i, 'miss'); await sleep(80); B.send({ t: 'ack' }); B.send({ t: 'ack', u: 0, i });
    await until(() => A.st.turn && A.st.turn.u === 1 && A.st.turn.i === i, 3000, 'B 的回合 ' + i); ev(B, 1, i, 'miss'); await sleep(80); A.send({ t: 'ack', u: 1, i });
  }
  await until(() => A.st.reveal, 3000, '輪流：本輪結束對帳'); ok(A.st.reveal.r === 0 && A.st.teams[0] === 20 && A.st.teams[1] === 30, '輪流第一輪 2 : 3');
  cs.forEach((c) => c.close());
}
// ---------- 5. 二對二・各自累計 ----------
console.log('2v2 各自累計');
{
  const { cs } = await lobby(1); cs[0].send({ t: 'set', kind: '2v2', rule: 'sum' }); await until(() => cs[0].st.kind === '2v2');
  const all = [cs[0]]; for (let i = 1; i < 4; i++) all.push(await new C(cs[0].code, 'P' + i).connect());
  all.forEach((c) => c.send({ t: 'ready', ready: true })); await until(() => all.every((c) => c.st.phase === 'play')); await sleep(450);
  ok(cs[0].st.units.length === 4, '累計：四個單位');
  all.forEach((c) => { for (let i = 0; i < 4; i++) ev(c, c.slot, i, c.slot < 2 ? 'in' : 'ear'); }); await until(() => cs[0].st.reveal, 3000);
  ok(cs[0].st.teams[0] === 160 && cs[0].st.teams[1] === 240, '累計：紅 2×8=16、藍 2×12=24');
  all.forEach((c) => c.close());
}
// ---------- 6. 斷線 ----------
console.log('斷線');
{
  const { cs } = await lobby(2); const [A, B] = cs; await readyAll(cs);
  ev(A, 0, 0, 'in'); await sleep(100); A.close();
  await sleep(2300); ok(B.st.players[0].gone === true, '掉線超過寬限：標記離場');
  for (let i = 0; i < 4; i++) ev(B, 1, i, 'ear'); await until(() => B.st.reveal || B.st.round >= 1, 3000, 'A 離場後，剩下的人不被卡住');
  ok(B.st.units[0].done >= 4, '離場者剩下的矢記 skip');
  B.close();
}
{
  const { cs } = await lobby(2); const [A, B] = cs; await readyAll(cs);
  A.close(); await sleep(500); const A2 = await new C(A.code, 'P0').connect({ pid: A.pid }); ok(A2.slot === 0 && A2.pid === A.pid, '寬限內用通行碼重連，拿回原位');
  ok(A2.st.phase === 'play', '重連後看到遊戲進度'); A2.close(); B.close();
}
// ---------- 時間加成 ----------
console.log('時間加成');
{
  const { cs } = await lobby(2); const [A, B] = cs; await readyAll(cs);
  const evt = (c, u, i, kind, tl) => c.send({ t: 'ev', u, i, kind, tl });
  evt(A, 0, 0, 'in', 1); await sleep(120); ok(unitScore(A, 0) === 25, '入壺 + 滿時間 ＝ 2.5');
  evt(A, 0, 1, 'ear', 0.5); await sleep(120); ok(unitScore(A, 0) === 25 + 33, '貫耳 + 剩一半 ＝ 3.3（加成 0.25 四捨五入成 0.3）');
  evt(A, 0, 2, 'miss', 1); await sleep(120); ok(unitScore(A, 0) === 58, '沒進沒有加成，就算時間滿');
  evt(A, 0, 3, 'in', 9); await sleep(120); ok(unitScore(A, 0) === 58 + 25, 'tl 超過 1 會被夾到 1，最多 +0.5');
  evt(B, 1, 0, 'in', -3); await sleep(120); ok(unitScore(B, 1) === 20, 'tl 小於 0 夾到 0，沒有加成');
  evt(B, 1, 1, 'in'); await sleep(120); ok(unitScore(B, 1) === 40, '沒帶 tl（舊版手機）一律 0 加成');
  evt(B, 1, 2, 'ear', 'abc'); await sleep(120); ok(unitScore(B, 1) === 70, '亂填的 tl 當 0');
  ok(A.st.units[0].hist[0].join() === '0,in,2,5', '紀錄帶著加成：[矢序, 種類, 基本分, 加成]');
  const e0 = B.got('ev')[0]; ok(e0 && e0.b === 5 && e0.pts === 2, '對手收到的重播資訊帶加成');
  cs.forEach((c) => c.close());
}
// ---------- 7. 電腦主持（觀戰）----------
console.log('電腦主持');
{
  const { code, hk } = await create(true); ok(!!hk, '電腦建房拿到主持金鑰');
  const host = await new C(code, 'host').connect({ watch: true, hk }); ok(host.got('welcome')[0].ctl === true, '持金鑰的觀戰畫面是主持人');
  const A = await new C(code, 'A').connect(), B = await new C(code, 'B').connect();
  host.send({ t: 'set', pace: 'turn' }); await until(() => A.st.pace === 'turn'); ok(true);
  host.send({ t: 'set', kind: '2v2' }); await until(() => A.st.kind === '2v2'); ok(A.st.players.length === 4, '主持人把房間改成 2 對 2');
  const watcher = await new C(code, 'w').connect({ watch: true }); watcher.send({ t: 'set', pace: 'sync' }); await sleep(150); ok(A.st.pace === 'turn', '一般觀戰者不能改選項');
  host.close(); A.close(); B.close(); watcher.close();
}
// ---------- 8. 單人投影 ----------
console.log('單人投影');
{
  const r = await fetch(BASE + '/api/create', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ solo: true }) }), { code, hk } = await r.json(); ok(!!code && !!hk, '單人投影房拿到房號與投影金鑰');
  const info = await (await fetch(`${BASE}/api/room/${code}`, { headers: { Origin: ORIGIN } })).json(); ok(info.solo === true, '/info 標明這是單人投影房');
  const cast = await new C(code, 'me').connect({ watch: true, hk }); ok(cast.got('welcome')[0].ctl === true && cast.got('welcome')[0].solo === true, '持金鑰的連線是投影者');
  const w1 = await new C(code, 'w1').connect({ watch: true }); ok(w1.got('welcome')[0].solo === true && !w1.got('welcome')[0].ctl, '觀戰者收到 solo 標記');
  const p = await new C(code, 'P').connect().catch(() => null); await sleep(150); ok(!p || !p.pid, '單人投影房不收玩家');
  const rep = [0, -1000, 0, ...Array.from({ length: 40 }, (_, i) => [i, 100 + i, 200 - i, 0, 12]).flat()];
  cast.send({ t: 'solo', st: { name: '小明', round: 1, n: 2, score: 123, ins: 2, ears: 1, hist: [[['in', 2, 3], ['ear', 3, 2]], []], end: false, mode: 'touch' }, ev: { r: 1, n: 1, kind: 'ear', pts: 3, b: 2, rep } });
  await until(() => w1.got('solo').filter((m) => m.ev).length === 1, 3000, '觀戰者沒收到');
  const m1 = w1.got('solo').filter((m) => m.ev)[0]; ok(m1.st.name === '小明' && m1.st.score === 123 && m1.ev.kind === 'ear' && m1.ev.rep.length === rep.length, '進度與重播資料原樣轉給觀戰者');
  w1.send({ t: 'solo', st: { name: '駭客', score: 9999 } }); await sleep(150); ok(cast.got('solo').length === 0, '觀戰者不能冒充投影者');
  const w2 = await new C(code, 'w2').connect({ watch: true }); await until(() => w2.got('solo').length >= 1, 3000); ok(w2.got('solo')[0].late === true && w2.got('solo')[0].st.score === 123 && !w2.got('solo')[0].ev, '晚到的觀戰者拿到目前進度（不含重播）');
  cast.send({ t: 'solo', st: { name: '<b>小明</b>', round: 99, n: 9, score: -5, hist: 'x', end: true, title: '矢直如心' } }); await sleep(250);
  const last = w1.got('solo').at(-1); ok(last.st.round === 2 && last.st.n === 4 && last.st.score === 0 && !/[<>]/.test(last.st.name) && last.st.end === true && last.st.title === '矢直如心', '欄位會被限制範圍並清掉怪字元');
  cast.close(); w1.close(); w2.close();
}
// ---------- 9. 大螢幕先開的單人房（kind: solo）＋單人投影的人數回報 ----------
console.log('大螢幕先開・單人');
{
  const { code, hk } = await create(true); const host = await new C(code, 'host').connect({ watch: true, hk });
  host.send({ t: 'set', kind: 'solo' }); await until(() => host.st.kind === 'solo'); ok(host.st.players.length === 1, '主持人把房間改成單人（1 個座位）');
  const P = await new C(code, '小明').connect(); await until(() => host.st.players[0] && host.st.players[0].name === '小明'); ok(P.slot === 0, '玩家掃碼加入單人房，拿到座位 0');
  const P2 = await new C(code, '路人').connect().catch(() => null); await sleep(150); ok(!P2 || !P2.pid, '單人房第二個人進不來（滿了）');
  P.send({ t: 'ready', ready: true }); await sleep(150); ok(host.st.phase === 'lobby', '單人房不會因為 ready 開局（玩家在自己手機上玩）');
  P.send({ t: 'solo', st: { name: '小明', round: 0, n: 1, score: 55, ins: 1, ears: 1, hist: [[['in', 2, 3], ['ear', 3, 0]]], end: false, mode: 'touch' }, ev: { r: 0, n: 1, kind: 'ear', pts: 3, b: 0, rep: [0, -1000, 0, ...Array.from({ length: 30 }, (_, i) => [i, 100, 100, 0, 12]).flat()] } });
  await until(() => host.got('solo').filter((m) => m.ev).length === 1, 3000, '大螢幕沒收到'); ok(host.got('solo')[0].st.score === 55 && host.got('solo')[0].ev.kind === 'ear', '玩家的進度與每一矢轉給大螢幕');
  const host2 = await new C(code, 'host2').connect({ watch: true, hk }); await until(() => host2.got('solo').length >= 1, 3000); ok(host2.got('solo')[0].late === true && host2.got('solo')[0].st.score === 55, '大螢幕重新整理後拿得到目前進度');
  host.send({ t: 'set', kind: '1v1' }); await sleep(150); ok(host.st.kind === '1v1', '主持人可以改回對戰');
  host.close(); host2.close(); P.close();
}
{
  const r = await fetch(BASE + '/api/create', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ solo: true }) }), { code, hk } = await r.json();
  const cast = await new C(code, 'me').connect({ watch: true, hk }); const w1 = await new C(code, 'w1').connect({ watch: true });
  await until(() => cast.got('solo-n').some((m) => m.n === 1), 3000, '投影者沒收到人數'); ok(true, '投影者收到「1 台在看」');
  const w2 = await new C(code, 'w2').connect({ watch: true }); await until(() => cast.got('solo-n').some((m) => m.n === 2), 3000); ok(true, '再來一台變 2 台');
  w1.close(); await until(() => cast.got('solo-n').at(-1).n === 1, 3000, '離開沒更新'); ok(true, '一台離開變回 1 台');
  cast.close(); w2.close();
}
console.log(`\n${pass} 通過，${fail} 失敗`); process.exit(fail ? 1 : 0);
