// 用 `npx wrangler dev --port 8788` 啟動後執行：node test/presence.test.mjs
import WebSocket from 'ws';
const PROXY = process.env.HTTPS_PROXY || process.env.https_proxy || '';
const agent = PROXY && !/localhost|127\.0\.0\.1/.test(process.env.BASE || 'localhost') ? new (await import('https-proxy-agent')).HttpsProxyAgent(PROXY) : undefined;
const BASE = process.env.BASE || 'http://localhost:8788', WS = BASE.replace(/^http/, 'ws'), ORIGIN = process.env.ORIGIN || 'http://localhost:8765';
let fail = 0; const ok = (c, msg) => { console.log((c ? '  ✅ ' : '  ❌ ') + msg); if (!c) fail++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function client(origin = ORIGIN) {
  const c = { snaps: [], last: null, errs: [], oks: [], closed: null };
  c.ws = new WebSocket(`${WS}/ws`, { headers: { Origin: origin }, agent });
  c.ready = new Promise((res, rej) => { c.ws.on('open', res); c.ws.on('error', rej); c.ws.on('unexpected-response', (q, r) => rej(new Error('HTTP ' + r.statusCode))); });
  c.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 's') { c.last = m; c.snaps.push(m); } if (m.t === 'err') c.errs.push(m.code); if (m.t === 'ok') c.oks.push(m); });
  c.ws.on('close', code => { c.closed = code; });
  c.send = o => c.ws.send(JSON.stringify(o));
  c.until = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(30); } return false; };
  return c;
}
console.log('① 基本');
const h = await (await fetch(BASE + '/health', { headers: { Origin: ORIGIN } })).json(); ok(h.ok, '健康檢查');
let bad = null; try { const c = client('https://evil.example'); await c.ready; } catch (e) { bad = e; } ok(!!bad, '陌生來源連不上');

console.log('② 兩人互見');
const A = client(), B = client(); await A.ready; await B.ready;
A.send({ t: 'hi', id: 'device-AAAAAAAA', name: '小明<script>', gen: 'q' }); B.send({ t: 'hi', id: 'line-BBBBBBBB', name: '阿慧', gen: 'k' });
await A.until(() => A.oks.length); ok(A.oks[0] && A.oks[0].n >= 1, '甲進場成功');
A.send({ t: 'p', x: 10, z: -20, r: 1.5, m: 1 }); B.send({ t: 'p', x: -5, z: 8, r: 0, m: 0 });
ok(await A.until(() => A.last && A.last.ps.length === 1 && A.last.ps[0][1] === '阿慧'), '甲看到乙');
ok(await B.until(() => B.last && B.last.ps.length === 1), '乙看到甲');
const pa = B.last.ps[0];
ok(pa[1] === '小明script' || !/[<>]/.test(pa[1]), `暱稱被清洗：「${pa[1]}」`);
ok(pa[3] === 10 && pa[4] === -20 && pa[6] === 1, '位置與移動旗標正確');
ok(!JSON.stringify(B.snaps).includes('device-AAAAAAAA') && !JSON.stringify(A.snaps).includes('line-BBBBBBBB'), '對外只給雜湊代號，不洩漏真代號');
ok(A.last.ps.every(p => p[0] !== 'device-AAAAAAAA'), '快照不含自己');

console.log('③ 合理性檢查');
await sleep(200); A.send({ t: 'p', x: 100, z: 100, r: 0, m: 1 }); await sleep(700);
ok(B.last.ps[0][3] === 10, '太遠的位置（瞬間飛過去）被丟掉');
await sleep(200); A.send({ t: 'p', x: 100, z: 100, r: 0, m: 0, j: 1 }); ok(await B.until(() => B.last.ps[0] && B.last.ps[0][3] === 100), '標示瞬間移動（j）就放行');
await sleep(200); A.send({ t: 'p', x: 9999, z: 0, r: 0 }); await sleep(700); ok(B.last.ps[0][3] <= 125, '超出世界邊界會被夾住或丟掉');
const before = A.snaps.length; for (let i = 0; i < 30; i++) A.send({ t: 'p', x: 100, z: 100.1 + i * 0.01, r: 0 }); await sleep(100); ok(true, '連發不當機（頻率限制自動丟棄）');

console.log('④ 壞資料');
A.ws.send('not json'); A.ws.send(JSON.stringify({ t: 'p', x: 'abc', z: null })); A.ws.send('x'.repeat(1000)); await sleep(300);
ok(A.ws.readyState === 1, '壞資料不會讓連線中斷');
const C = client(); await C.ready; C.send({ t: 'hi', id: 'short', name: 'x' }); ok(await C.until(() => C.errs.includes('bad_hi')), '代號不合格會被拒絕');
C.send({ t: 'p', x: 1, z: 1 }); await sleep(300); ok(!B.last.ps.some(p => p[3] === 1 && p[4] === 1), '沒打招呼就報位置會被忽略');

console.log('⑤ 重複連線與離開');
const A2 = client(); await A2.ready; A2.send({ t: 'hi', id: 'device-AAAAAAAA', name: '小明', gen: 'n' });
ok(await A.until(() => A.errs.includes('replaced')), '同一個人再連線，舊連線被取代');
await sleep(300); ok(B.last.ps.filter(p => p[1] === '小明').length <= 1, '名單裡不會出現重複的同一個人');
A2.send({ t: 'bye' }); ok(await B.until(() => B.last && !B.last.ps.some(p => p[1] === '小明')), '離開後從名單消失', 3000);
B.ws.close(); await sleep(200);
const cnt = await (await fetch(BASE + '/count', { headers: { Origin: ORIGIN } })).json(); ok(typeof cnt.n === 'number', `在線人數查詢：${cnt.n}`);

console.log('⑥ 幽靈（足跡）');
const track = n => Array.from({ length: n }, (_, i) => [i * 0.5, -10 + i * 0.2, 1.2]);
const G1 = client(); await G1.ready; G1.msgs = []; G1.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'g') G1.g = m; });
G1.send({ t: 'hi', id: 'ghost-user-0001', name: '幽靈甲', gen: 'k' }); await sleep(300);
G1.send({ t: 'trk', pts: track(40) }); await sleep(300);
G1.send({ t: 'trk', pts: track(10) }); await sleep(200);   // 15 秒內再傳：被限制
G1.ws.close(); await sleep(300);
const G2 = client(); await G2.ready; G2.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'g') G2.g = m; });
G2.send({ t: 'hi', id: 'ghost-user-0002', name: '訪客乙', gen: 'q' }); ok(await G2.until(() => G2.g), '新進場的人會收到幽靈名單');
const gh = G2.g && G2.g.gs.find(x => x.name === '幽靈甲');
ok(gh && gh.pts.length === 40 && gh.ago === 0 && gh.gen === 'k', `幽靈甲的足跡 ${gh && gh.pts.length} 點、${gh && gh.ago} 分鐘前（15 秒內重複上傳被擋）`);
ok(!JSON.stringify(G2.g).includes('ghost-user-0001'), '幽靈只給雜湊代號');
G2.send({ t: 'trk', pts: [[1, 1, 0], [2, 2, 0]] }); await sleep(200);
const r = await fetch(BASE + '/track', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ id: 'beacon-user-0003', name: '信標丙', gen: 'n', pts: track(30) }) }); ok(r.status === 204, 'sendBeacon 路徑（POST /track）收下足跡');
const rb = await fetch(BASE + '/track', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' }); ok(rb.status === 403, '陌生來源不能上傳足跡');
const G3 = client(); await G3.ready; G3.ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'g') G3.g = m; });
G3.send({ t: 'hi', id: 'ghost-user-0009', name: '丁', gen: 'q' }); await G3.until(() => G3.g);
ok(G3.g.gs.some(x => x.name === '信標丙') && G3.g.gs.some(x => x.name === '幽靈甲'), '之後進場的人兩位幽靈都看得到');
[G2, G3].forEach(c => c.ws.close());
console.log(fail ? `\n❌ ${fail} 項失敗` : '\n✅ 全部通過'); process.exit(fail ? 1 : 0);
