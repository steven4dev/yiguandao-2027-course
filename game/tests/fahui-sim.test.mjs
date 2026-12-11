/* 法會小天使規則檔（game/fahui-sim.js）的驗證
   執行：node game/tests/fahui-sim.test.mjs  （不需要安裝任何套件）
   1. 和 2.5D 比對：資料表一字不差；同一組亂數，buildWaves 出的題目完全一樣；星等與稱號判斷一樣
   2. 機器人自動玩幾百局：每種需求都完成得了、每局都能結算、數字前後對得起來 */
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as SIM from '../fahui-sim.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const HTML = fs.readFileSync(here + '../fahui-angel-25d.html', 'utf8');
let fails = 0;
const check = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { fails++; console.log('✗', name, '\n ', e.message.split('\n').slice(0, 6).join('\n  ')); } };

/* ───────── 從 2.5D 抽原始碼 ───────── */
function exprAfter(marker) {
  const i = HTML.indexOf(marker); if (i < 0) throw new Error('2.5D 找不到 ' + marker);
  let j = i + marker.length, depth = 0, q = null;
  const s = j;
  for (; j < HTML.length; j++) {
    const ch = HTML[j];
    if (q) { if (ch === '\\') j++; else if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') q = ch;
    else if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) { depth--; if (depth === 0) return HTML.slice(s, j + 1); }
  }
  throw new Error('括號沒有配對：' + marker);
}
function fnText(name) {
  const start = HTML.indexOf('function ' + name + '(');
  const open = HTML.indexOf('{', start);
  let depth = 0, q = null;
  for (let j = open; j < HTML.length; j++) {
    const ch = HTML[j];
    if (q) { if (ch === '\\') j++; else if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') q = ch;
    else if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return HTML.slice(start, j + 1); }
  }
}
const arrowLine = name => { const m = HTML.match(new RegExp('const ' + name + ' = [^\\n]*;')); return m[0]; };
const old = name => vm.runInNewContext('(' + exprAfter('const ' + name + ' = ') + ')');
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));

/* ───────── 1. 和 2.5D 比對 ───────── */
for (const t of ['LEVELS', 'STATIONS', 'ITEMS', 'NEEDS', 'THANKS', 'ASKS', 'PATIENCE', 'FACES', 'STAR_WORDS', 'STEP_WORDS'])
  check(`資料表 ${t} 和 2.5D 一樣`, () => same(t === 'LEVELS' ? { mobile: SIM.LEVELS.mobile, desktop: SIM.LEVELS.desktop } : SIM[t], old(t)));   /* temple（道院 1 樓）只有 3D 版用，2.5D 沒有 */
check('學長名單和 2.5D 一樣', () => same(SIM.STAFF.map(({ id, label, name, face }) => ({ id, label, name, face })),
  old('STAFF').map(({ id, label, name, face }) => ({ id, label, name, face }))));

const oldBuild = fnText('buildWaves');
const helpers = ['rnd', 'pick', 'shuffle'].map(arrowLine).join('\n');
check('同一組亂數，buildWaves 出題和 2.5D 完全一樣（2 種地圖 × 2 種模式 × 300 組亂數）', () => {
  for (const level of ['mobile', 'desktop']) for (const mode of ['challenge', 'relax']) for (let seed = 1; seed <= 300; seed++) {
    const r1 = SIM.makeRng(seed), r2 = SIM.makeRng(seed);
    const ctx = { LEVEL: level, SPOTS: SIM.LEVELS[level].spots, Math: Object.assign(Object.create(Math), { random: r2 }) };
    const was = vm.runInNewContext(helpers + '\n' + oldBuild + '\nbuildWaves(' + JSON.stringify(mode) + ')', ctx);
    const now = SIM.buildWaves(level, mode, r1);
    try { same(now, was); } catch (e) { throw new Error(`${level}/${mode}/seed ${seed}: ${e.message}`); }
  }
});

const oldScore = [fnText('starsOf'), arrowLine('doneRatio'), arrowLine('stepEff'), fnText('angelTitle')].join('\n');
check('星等與稱號判斷和 2.5D 一樣（5000 組隨機成績）', () => {
  const r = SIM.makeRng(7);
  for (let i = 0; i < 5000; i++) {
    const level = r() < .5 ? 'mobile' : 'desktop', LV = SIM.LEVELS[level];
    const total = 8 + Math.floor(r() * 14), hearts = Math.floor(r() * (total + 1)), missed = r() < .3 ? 0 : total - hearts;
    const S = { mode: r() < .7 ? 'challenge' : 'relax', missed, hearts, total, steps: Math.floor(r() * 1200), hints: Math.floor(r() * 6), hiddenEarly: r() < .2 };
    const sec = 30 + Math.floor(r() * 700);
    const was = vm.runInNewContext(oldScore + `\n({ stars: starsOf(), title: angelTitle(${sec}) })`, { S, LV });
    const stars = SIM.starsOf(S.mode, missed, hearts, total);
    const title = SIM.angelTitle({ stars, hiddenEarly: S.hiddenEarly, hearts, total, steps: S.steps, hints: S.hints, sec }, LV);
    same({ stars, title }, was);
  }
});

/* ───────── 2. 機器人自動玩 ───────── */
// 做法：每種東西要去哪些站點
function nextStep(want, hand) {
  if (want === 'note') return ['S'];
  if (want === 'bao' || want === 'bento') return ['F'];
  if (want === 'coat' || want === 'candy') return ['B', want];
  if (['warm', 'hot', 'tea'].includes(want)) return hand === 'cup' ? ['T', want] : ['B', 'cup'];
  if (want === 'americano') return hand === 'cup' ? ['K'] : ['B', 'cup'];
  if (want === 'latte') return hand === 'americano' ? ['M'] : hand === 'milk' || hand === 'cup' ? ['K'] : ['B', 'cup'];
}
// 做到一半的東西別放回去
const STEP_KEEP = { note: [], bao: ['bao'], bento: [], coat: [], candy: [], warm: ['cup'], hot: ['cup'], tea: ['cup'], americano: ['cup'], latte: ['cup', 'americano', 'milk'] };
const DIRS = SIM.DIRS;

/* style：perfect 最有效率；helper 常問學長；clumsy 常拿錯、慢慢走；lazy 會發呆（會錯過人） */
function playOne({ level, mode, seed, style, tps, tune, reach }) {
  const log = { needs: {}, says: 0, finished: null };
  const sim = SIM.createSim({ level, mode, seed, tune, reach, emit: (k, ...a) => { if (k === 'say') log.says++; if (k === 'finish') log.finished = a[0]; } });
  const S = sim.S, me = S.players[0], br = SIM.makeRng(seed * 31 + 7);
  const station = c => sim.L.stations.find(s => s.c === c);
  let path = [], goal = null, act = null, wait = 0, idleT = 0;
  const pos = () => [Math.round(me.x), Math.round(me.y)];

  function bfs(goals) {
    const [sx, sy] = pos(), k = (x, y) => x + ',' + y;
    if (goals.has(k(sx, sy))) return [];
    const prev = new Map([[k(sx, sy), null]]), q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, kk = k(nx, ny);
        if (prev.has(kk) || !sim.walkable(nx, ny)) continue;
        prev.set(kk, [x, y]);
        if (goals.has(kk)) { const p = [[nx, ny]]; let c = [x, y]; while (c && k(...c) !== k(sx, sy)) { p.unshift(c); c = prev.get(k(...c)); } return p; }
        q.push([nx, ny]);
      }
    }
    return null;
  }
  const around = (x, y) => DIRS.map(([dx, dy]) => [x + dx, y + dy]);
  // 走到 (x,y) 旁邊，到了就做 fn
  function goNext(x, y, fn) {
    const goals = new Set(around(x, y).filter(([a, b]) => sim.walkable(a, b) || (a === pos()[0] && b === pos()[1])).map(p => p.join(',')));
    const p = bfs(goals); if (!p) return false;
    path = p; act = fn; goal = [x, y]; return true;
  }

  // 下一個要做的事：從「快來不及的」開始
  function nextTask() {
    const live = sim.waveNpcs().filter(n => n.state === 'wait' && !n.talking);
    const shown = live.filter(n => n.revealed).sort((a, b) => (a.left || 999) - (b.left || 999));
    if (me.follower) {
      const f = me.follower;
      if (f.need === 'guide') { const seats = sim.freeSeats(); const [sx, sy] = pos(); seats.sort((a, b) => Math.hypot(a[0] - sx, a[1] - sy) - Math.hypot(b[0] - sx, b[1] - sy)); const [x, y] = seats[0]; return goNext(x, y, () => sim.seat(0, x, y)); }
      const c = f.gender === 'm' ? 'U' : 'V', st = station(style === 'clumsy' && br() < .4 ? (c === 'U' ? 'V' : 'U') : c);
      return goNext(st.x, st.y, () => sim.useStation(0, st.x, st.y));
    }
    if (style === 'helper' && br() < .08) { const st = S.staff[br() < .5 ? 0 : 2]; return goNext(st.x, st.y, () => sim.talkStaff(0, st.id)); }
    let n = shown[0];
    if (!n) {
      const h = live.find(m => !m.revealed);
      if (!h) return false;
      if (style === 'helper' && S.waveT > 3 && !S.careHint) { const st = S.staff[2]; return goNext(st.x, st.y, () => sim.talkStaff(0, 'care')); }
      return goNext(h.x, h.y, () => {});   // 走近就會現身
    }
    const nd = SIM.NEEDS[n.need];
    if (['guide', 'toilet', 'greet'].includes(n.need)) return goNext(n.x, n.y, () => sim.touchNpc(0, n.id));
    if (n.need === 'comfort') return goNext(n.x, n.y, () => { sim.touchNpc(0, n.id); wait = 2.4; });
    const want = nd.items ? nd.items[Math.floor(br() * nd.items.length)] : nd.item;
    if (me.hand === want && (!nd.qty || me.qty >= nd.qty)) return goNext(n.x, n.y, () => { log.needs[n.need] = (log.needs[n.need] || 0) + 1; sim.touchNpc(0, n.id); });
    if (style === 'clumsy' && me.hand && br() < .3) return goNext(n.x, n.y, () => sim.touchNpc(0, n.id));   // 拿錯也送過去
    // 照做法一步一步來：看手上現在拿什麼，決定下一站
    const [c, item] = nextStep(want, me.hand);
    const keep = c !== 'B' || !S.locked ? STEP_KEEP[want] : ['key'];
    if (me.hand && !keep.includes(me.hand) && !(c === 'B' && me.hand === 'key')) sim.drop(0);
    if (c === 'B' && S.locked && me.hand !== 'key') { const st = S.staff[1]; return goNext(st.x, st.y, () => sim.talkStaff(0, 'gen')); }
    const st = station(c);
    return goNext(st.x, st.y, () => { sim.useStation(0, st.x, st.y); if (item) sim.choose(0, item); });
  }

  sim.start();
  const dt = 1 / 30;
  let moveT = 0, guard = 0;
  while (!S.finished && guard++ < 30 * 60 * 20) {
    sim.update(dt);
    if (S.finished) break;
    if (wait > 0) { wait -= dt; sim.move(0, me.x, me.y, true); continue; }
    if (style === 'lazy' && idleT <= 0 && br() < .002) idleT = 15;
    if (idleT > 0) { idleT -= dt; sim.move(0, me.x, me.y, true); continue; }
    if (path.length) {
      moveT += dt * (tps ? sim.speed(0) * tps / SIM.SPEED : sim.speed(0)) * (style === 'clumsy' ? .7 : 1);
      while (moveT >= 1 && path.length) {
        moveT -= 1;
        const [nx, ny] = path[0];
        if (!sim.walkable(nx, ny)) { path = []; act = null; break; }   // 學長擋路，重新規劃
        path.shift(); sim.move(0, nx, ny, false);
      }
      continue;
    }
    moveT = 0;
    if (act) { const f = act; act = null; f(); continue; }
    if (!nextTask()) sim.move(0, me.x, me.y, true);
  }
  return { sim, log, res: log.finished, guard };
}

const runs = [], needDone = {};
check('機器人自動玩 600 局：每局都能結算，數字對得起來', () => {
  const styles = ['perfect', 'helper', 'clumsy', 'lazy'];
  let k = 0;
  for (const level of ['mobile', 'desktop', 'temple']) for (const mode of ['challenge', 'relax']) for (const style of styles) for (let i = 0; i < 25; i++) {
    const seed = 1000 + k++;
    const { sim, res, log } = playOne({ level, mode, seed, style });
    const tag = `${level}/${mode}/${style}/seed ${seed}`;
    assert.ok(res, `${tag} 沒有結算（卡在第 ${sim.S.wave + 1} 波，時間 ${sim.S.time.toFixed(0)} 秒）`);
    assert.equal(res.hearts + res.missed, res.total, `${tag} 溫暖值＋錯過 ≠ 總數`);
    if (mode === 'relax') assert.equal(res.missed, 0, `${tag} 輕鬆模式不該錯過`);
    for (const n of sim.S.npcs) if (n.helped) needDone[n.hidden ? 'hidden' : n.need] = (needDone[n.hidden ? 'hidden' : n.need] || 0) + 1;
    for (const [nd, c] of Object.entries(log.needs)) needDone[nd + '(送達)'] = (needDone[nd + '(送達)'] || 0) + c;
    runs.push({ level, mode, style, res });
  }
});
check('每一種需求都至少被完成過', () => {
  const all = Object.keys(SIM.NEEDS).filter(n => n !== 'greet').concat('hidden');
  const missing = all.filter(n => !needDone[n] && !(n === 'greet'));
  // 打招呼會變成煎餃、溫水或咖啡，所以看「剛到」有沒有被變成別的需求完成
  assert.deepEqual(missing, [], '沒有完成過：' + missing.join('、'));
});
check('perfect 機器人：輕鬆模式全部完成，挑戰模式多數拿到 5 星', () => {
  const p = runs.filter(r => r.style === 'perfect');
  for (const r of p.filter(r => r.mode === 'relax')) assert.equal(r.res.hearts, r.res.total);
  const ch = p.filter(r => r.mode === 'challenge'), five = ch.filter(r => r.res.stars === 5).length;
  assert.ok(five / ch.length >= .7, `5 星只有 ${five}/${ch.length}`);
});
check('稱號：八種之中出現了好幾種，不會永遠同一個', () => {
  const names = new Set(runs.map(r => r.res.title.name));
  assert.ok(names.size >= 4, [...names].join('、'));
});
check('同一個種子、同一套操作，重玩結果完全一樣', () => {
  const a = playOne({ level: 'mobile', mode: 'challenge', seed: 42, style: 'clumsy' }).res;
  const b = playOne({ level: 'mobile', mode: 'challenge', seed: 42, style: 'clumsy' }).res;
  same(a, b);
});

/* 摘要 */
const byKey = {};
for (const r of runs) {
  const k = `${r.level}/${r.mode}/${r.style}`;
  const o = byKey[k] = byKey[k] || { n: 0, stars: 0, done: 0, total: 0, sec: 0, titles: {} };
  o.n++; o.stars += r.res.stars; o.done += r.res.hearts; o.total += r.res.total; o.sec += r.res.sec; o.titles[r.res.title.name] = (o.titles[r.res.title.name] || 0) + 1;
}
console.log('\n局數摘要（平均）：');
for (const [k, o] of Object.entries(byKey))
  console.log(`  ${k.padEnd(28)} 星 ${(o.stars / o.n).toFixed(1)}  完成 ${o.done}/${o.total}  ${Math.round(o.sec / o.n)} 秒  ` + Object.entries(o.titles).map(([t, c]) => t + '×' + c).join(' '));
console.log('各需求完成次數：', Object.entries(needDone).map(([k, v]) => k + ' ' + v).join('、'));
console.log(fails ? `\n${fails} 項沒過` : '\n全部通過');
process.exit(fails ? 1 : 0);
