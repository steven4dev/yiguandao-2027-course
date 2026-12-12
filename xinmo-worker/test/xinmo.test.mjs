// 心魔島・切磋琢磨 伺服器測試：node test/xinmo.test.mjs（先在另一個終端機用縮短的計時器啟動）
// npx wrangler dev --local --port 8788 --var COUNTDOWN_MS:200 --var DC_GRACE_MS:1200 --var GIFT_GAP_MS:300 --var TIMED_CAP_MS:4000
import WebSocket from 'ws';
const BASE = process.env.BASE || 'http://localhost:8788', WS = BASE.replace(/^http/, 'ws'), ORIGIN = 'http://localhost:8765';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  ✗', msg); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 6000, msg = 'timeout') { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(25); } throw new Error(msg); }
const create = async () => (await fetch(BASE + '/api/create', { method: 'POST', headers: { Origin: ORIGIN } })).json();
class C {
  constructor(code, name) { this.code = code; this.name = name; this.msgs = []; this.st = null; this.sc = null; }
  async connect(join = {}) {
    this.ws = new WebSocket(`${WS}/api/room/${this.code}/ws`, { headers: { Origin: ORIGIN } });
    this.ws.on('message', (d) => { const m = JSON.parse(d); this.msgs.push(m); if (m.t === 'state') this.st = m; if (m.t === 'sc') this.sc = m; if (m.t === 'welcome' && m.pid) this.pid = m.pid; });
    await new Promise((r, j) => { this.ws.on('open', r); this.ws.on('error', j); });
    this.send({ t: 'join', name: this.name, kun: false, ...join }); await until(() => (join.watch ? this.st : this.pid && this.st));
    return this;
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  close() { this.ws.close(); }
  got(t) { return this.msgs.filter((m) => m.t === t); }
}
const room = async (n) => { const { code } = await create(); const cs = []; for (let i = 0; i < n; i++) cs.push(await new C(code, 'P' + i).connect()); await sleep(100); return { code, cs }; };
const go = async (cs) => { cs.forEach((c) => c.send({ t: 'ready', ready: true })); await until(() => cs.every((c) => c.st.phase === 'play')); await sleep(300); };

console.log('建坊與就位');
{
  const r = await fetch(BASE + '/health'); ok((await r.json()).service === 'xinmo-room', 'health');
  const { code, cs } = await room(2); const [A, B] = cs;
  ok(code.length === 5 && A.st.you === 0 && B.st.you === 1, '坊號 5 碼、座位 0、1');
  ok(A.st.host === 0 && A.st.mode === 'timed', '先到的是坊主、預設五分鐘共修');
  B.send({ t: 'set', mode: 'survive' }); await sleep(150); ok(A.st.mode === 'timed', '不是坊主不能改');
  A.send({ t: 'set', mode: 'survive' }); await until(() => B.st.mode === 'survive'); ok(true, '坊主改成堅持到底');
  A.send({ t: 'ready', ready: true }); await sleep(150); ok(A.st.phase === 'lobby', '一人就位不會開始');
  const solo = await room(1); solo.cs[0].send({ t: 'ready', ready: true }); await sleep(200); ok(solo.cs[0].st.phase === 'lobby', '只有一人不會開始'); solo.cs[0].close();
  B.send({ t: 'ready', ready: true }); await until(() => A.st.phase === 'play'); ok(A.st.seed > 0 && A.st.seed === B.st.seed, '同一個種子');
  const L = new C(code, 'L'); L.ws = new WebSocket(`${WS}/api/room/${code}/ws`, { headers: { Origin: ORIGIN } }); L.ws.on('message', (d) => L.msgs.push(JSON.parse(d))); await new Promise((r) => L.ws.on('open', r)); L.send({ t: 'join', name: 'L' }); await until(() => L.got('error').length); ok(L.got('error')[0].code === 'started', '開始後不能再進坊'); L.ws.close();
  await sleep(300);
  // 分數回報
  A.send({ t: 'st', score: 500, kills: 50, hp: 80, mhp: 100, lv: 5, gt: 30 }); await until(() => B.sc && B.sc.players[0].score === 500); ok(B.sc.players[0].kills === 50 && B.sc.players[0].hp === 80, '同修收到分數小快照');
  A.send({ t: 'st', score: 100 }); await sleep(150); ok(B.sc.players[0].score === 500, '分數只增不減');
  // 贈一關：給領先的同修（這裡只有 B）
  B.send({ t: 'st', score: 900 }); await sleep(100);
  A.send({ t: 'gift', n: 20 }); await until(() => B.got('gift').length); const gf = B.got('gift')[0];
  ok(gf.from === 0 && gf.name === 'P0' && gf.n === 20, '贈一關送到同修');
  ok(A.got('giftfx').length >= 1 && A.got('gift').length === 0, '自己不會收到自己的贈一關、大家看得到特效');
  A.send({ t: 'gift', n: 20 }); await sleep(120); ok(B.got('gift').length === 1, '贈一關有間隔');
  await sleep(250); A.send({ t: 'gift', n: 999 }); await until(() => B.got('gift').length === 2); ok(B.got('gift')[1].n === 60, '一次最多 60 隻');
  // 堅持到底：A 倒下，只剩 B → 結束、B 第一
  A.send({ t: 'dead', score: 600 }); await until(() => A.st.phase === 'end');
  const res = A.st.result; ok(res.rank[0].slot === 1 && res.rank[0].title === '琢磨有成' && res.rank[1].title === '切磋精進', '堅持到底：還站著的第一名');
  // 再切磋一回
  A.send({ t: 'rematch' }); await until(() => B.st.phase === 'lobby'); ok(B.st.players[0].score === 0 && !B.st.players[0].ready, '再切磋一回：回練功坊、分數歸零');
  A.close(); B.close();
}

console.log('五分鐘共修');
{
  const { cs } = await room(3); const [A, B, D] = cs; await go(cs);
  A.send({ t: 'fin', score: 3000, kills: 300, gt: 300 }); B.send({ t: 'dead', score: 4500, gt: 200 }); await sleep(200);
  ok(A.st.phase === 'play', '還有人在打，不結束');
  D.send({ t: 'fin', score: 2000, gt: 300 }); await until(() => A.st.phase === 'end');
  const r = A.st.result.rank; ok(r[0].slot === 1 && r[1].slot === 0 && r[2].slot === 2, '五分鐘共修看分數（倒下的分數也算）');
  ok(r[2].title === '持續琢磨', '第三名稱號');
  cs.forEach((c) => c.close());
}

console.log('收圓');
{
  const { cs } = await room(2); const [A, B] = cs; A.send({ t: 'set', mode: 'survive' }); await until(() => B.st.mode === 'survive'); await go(cs);
  B.send({ t: 'st', score: 99999 }); await sleep(50);
  A.send({ t: 'fin', score: 5000, won: true }); await until(() => A.st.phase === 'end');
  ok(A.st.result.rank[0].slot === 0 && A.st.result.rank[0].won, '先收圓的勝出（分數再高也一樣）');
  cs.forEach((c) => c.close());
}

console.log('兩兩相扶');
{
  const { cs } = await room(4); const [A, B, C2, D] = cs;
  A.send({ t: 'set', pair: true }); await until(() => B.st.pairWant && B.st.pair); ok(B.st.players[2].team === 1 && B.st.players[1].team === 0, '座位 0、1 一組，2、3 一組');
  await go(cs);
  C2.send({ t: 'st', score: 50 }); D.send({ t: 'st', score: 10 }); A.send({ t: 'st', score: 40 }); await sleep(100);
  B.send({ t: 'gift', n: 10 }); await until(() => C2.got('gift').length || D.got('gift').length); ok(C2.got('gift').length === 1 && A.got('gift').length === 0, '贈一關只送給另一組（給分數最高的）');
  A.send({ t: 'fin', score: 100 }); B.send({ t: 'fin', score: 100 }); C2.send({ t: 'fin', score: 300 }); D.send({ t: 'fin', score: 10 });
  await until(() => A.st.phase === 'end'); const r = A.st.result;
  ok(r.pair && r.teams[0].team === 1 && r.teams[0].score === 310 && r.teams[0].title === '相扶有成', '兩組分數相加，高的那組相扶有成');
  cs.forEach((c) => c.close());
}

console.log('斷線與離場');
{
  const { code, cs } = await room(2); const [A, B] = cs; await go(cs);
  const pid = A.pid; A.close(); await sleep(300); ok(B.st.players[0].online === false && B.st.phase === 'play', '掉線先保留座位');
  const A2 = await new C(code, 'P0').connect({ pid }); ok(A2.st.you === 0, '用通行碼重連拿回座位');
  A2.close(); await sleep(2200); ok(B.st.players[0].gone && B.st.phase === 'play', '掉線超過寬限：當作離場（五分鐘共修：其他人繼續打完）');
  B.send({ t: 'fin', score: 1 }); await until(() => B.st.phase === 'end'); ok(B.st.result.rank[0].slot === 1, '剩下的人打完就結算');
  B.close();
  const t = await room(2); t.cs[0].send({ t: 'leave' }); await until(() => t.cs[1].st.players.filter(Boolean).length === 1); ok(t.cs[1].st.host === 1, '坊主離開，坊主換人'); t.cs[1].close();
}

console.log('觀摩');
{
  const { code, cs } = await room(2); const W = await new C(code).connect({ watch: true });
  ok(W.st.you === -1 && W.st.players.filter(Boolean).length === 2, '觀摩不佔座位');
  await go(cs); cs[0].send({ t: 'st', score: 77 }); await until(() => W.sc && W.sc.players[0].score === 77); ok(true, '觀摩看得到分數');
  cs.forEach((c) => c.close()); W.close();
}

console.log('看得到同修：位置、三寶特效、觀看');
{
  const { cs } = await room(3); const [A, B, D] = cs; await go(cs);
  A.send({ t: 'p', x: 120.6, y: -40, fx: 70, fy: 70, mv: 1, hp: 90 }); await until(() => B.got('p').length && D.got('p').length);
  const pp = B.got('p')[0]; ok(pp.s === 0 && pp.x === 121 && pp.y === -40 && pp.mv === 1 && A.got('p').length === 0, '位置轉給其他同修（自己不會收到）');
  A.send({ t: 'fx', k: 2, x: 10, y: 20 }); await until(() => B.got('fx').length); ok(B.got('fx')[0].k === 2 && B.got('fx')[0].s === 0, '三寶特效轉給同修');
  A.send({ t: 'fx', k: 9, x: 0, y: 0 }); await sleep(120); ok(B.got('fx').length === 1, '不合法的三寶編號忽略');
  A.send({ t: 'v', x: 0, y: 0, e: [1, 0, 5, 5] }); await sleep(150); ok(B.got('v').length === 0, '沒人觀看時，畫面不轉送');
  D.send({ t: 'fin', score: 5 }); await sleep(100);
  D.send({ t: 'spec', s: 0 }); await until(() => A.got('watched').length); ok(A.got('watched').at(-1).n === 1, '被觀看的同修收到 watched');
  A.send({ t: 'v', x: 3, y: 4, e: [1, 0, 5, 5, 2, 3, 9, 9] }); await until(() => D.got('v').length); ok(D.got('v')[0].e.length === 8 && B.got('v').length === 0, '畫面只轉給正在觀看的人');
  B.send({ t: 'spec', s: 0 }); await sleep(150); ok(!A.got('watched').some((w) => w.n === 2), '還在打的人不能觀看');
  A.send({ t: 'fin', score: 9 }); await until(() => A.got('watched').at(-1).n === 0); ok(true, '被觀看的同修打完：觀看自動解除');
  cs.forEach((c) => c.close());
}

console.log('投影觀摩的導播鏡頭');
{
  const { code, cs } = await room(2); const [A, B] = cs; const W = await new C(code, 'W').connect({ watch: true }); await go(cs);
  A.send({ t: 'fx', k: 0, x: 1, y: 2 }); A.send({ t: 'p', x: 5, y: 6, fx: 0, fy: 100, mv: 1, hp: 100 }); await until(() => W.got('fx').length && W.got('p').length); ok(true, '觀摩收得到三寶特效和位置');
  W.send({ t: 'spec', s: 0 }); await until(() => A.got('watched').length); ok(A.got('watched').at(-1).n === 1 && !B.got('watched').length, '導播鏡頭跟著誰，誰才收到 watched');
  A.send({ t: 'v', x: 3, y: 4, e: [1, 0, 5, 5] }); await until(() => W.got('v').length); ok(W.got('v')[0].s === 0 && B.got('v').length === 0, '心魔畫面只轉給投影');
  W.send({ t: 'spec', s: 1 }); await until(() => A.got('watched').at(-1).n === 0 && B.got('watched').length); ok(B.got('watched').at(-1).n === 1, '換人：前一位停送、下一位開始送');
  W.send({ t: 'spec', s: 9 }); await until(() => B.got('watched').at(-1).n === 0); ok(true, '不存在的座位：不拍任何人');
  W.send({ t: 'spec', s: 1 }); await until(() => B.got('watched').at(-1).n === 1); W.close(); await until(() => B.got('watched').at(-1).n === 0); ok(true, '投影關掉：被拍的人自動停送');
  cs.forEach((c) => c.close());
}

console.log('五分鐘共修逾時');
{
  const { cs } = await room(2); await go(cs); cs[0].send({ t: 'fin', score: 10 });
  await until(() => cs[0].st.phase === 'end', 7000); ok(cs[0].st.result.rank.length === 2, '有人一直沒打完：時間到強制結算');
  cs.forEach((c) => c.close());
}

console.log(`\n通過 ${pass}，失敗 ${fail}`);
process.exit(fail ? 1 : 0);
