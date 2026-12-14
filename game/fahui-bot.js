/* 法會小天使・電腦小天使（game/fahui-bot.js）
   用在：多人版有人斷線時，房間伺服器由電腦暫代他的座位；也給測試自動破關。
   只用 fahui-sim.js 的對外操作（每個都會檢查人在旁邊），在格子上一格一格走；小天使之間可以穿過去。
   createBot(sim, pid, { seed, style, tps })：style＝perfect（最有效率，預設）｜clumsy（慢、偶爾拿錯）；tps＝每秒走幾格（不給用規則檔的速度）
   bot.step(dt)：每一拍呼叫；bot.reset()：換回真人時清掉走到一半的路 */
import { NEEDS, DIRS, SPEED, makeRng } from './fahui-sim.js';

function nextStep(want, hand) {
  if (want === 'note') return ['S'];
  if (want === 'bao' || want === 'bento') return ['F'];
  if (want === 'coat' || want === 'candy') return ['B', want];
  if (['warm', 'hot', 'tea'].includes(want)) return hand === 'cup' ? ['T', want] : ['B', 'cup'];
  if (want === 'americano') return hand === 'cup' ? ['K'] : ['B', 'cup'];
  if (want === 'latte') return hand === 'americano' ? ['M'] : hand === 'milk' || hand === 'cup' ? ['K'] : ['B', 'cup'];
}
const STEP_KEEP = { note: [], bao: ['bao'], bento: [], coat: [], candy: [], warm: ['cup'], hot: ['cup'], tea: ['cup'], americano: ['cup'], latte: ['cup', 'americano', 'milk'] };

export function createBot(sim, pid, o = {}) {
  const S = sim.S, me = S.players[pid], br = makeRng((o.seed || 1) * 31 + 7 + pid * 101), style = o.style || 'perfect';
  const station = c => sim.L.stations.find(s => s.c === c);
  let path = [], act = null, wait = 0, moveT = 0, target = null;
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
  function goNext(x, y, fn) {
    const goals = new Set(around(x, y).filter(([a, b]) => sim.walkable(a, b) || (a === pos()[0] && b === pos()[1])).map(p => p.join(',')));
    const p = bfs(goals); if (!p) return false;
    path = p; act = fn; return true;
  }
  // 別的小天使已經掛名的先讓給他；自己掛名的、沒人管的優先，快來不及的先
  function choose() {
    const live = sim.waveNpcs().filter(n => n.state === 'wait' && !n.talking);
    const mine = n => n.helper == null || n.helper === pid;
    const shown = live.filter(n => n.revealed).sort((a, b) => (mine(b) - mine(a)) || ((a.left || 999) - (b.left || 999)) ||
      (Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)));
    return { live, n: target && shown.includes(target) && mine(target) ? target : shown[0] };
  }
  function nextTask() {
    if (me.follower) {
      const f = me.follower;
      if (f.need === 'guide') { const seats = sim.freeSeats(); if (!seats.length) return false; const [sx, sy] = pos(); seats.sort((a, b) => Math.hypot(a[0] - sx, a[1] - sy) - Math.hypot(b[0] - sx, b[1] - sy)); const [x, y] = seats[0]; return goNext(x, y, () => sim.seat(pid, x, y)); }
      const c = f.gender === 'm' ? 'U' : 'V', st = station(style === 'clumsy' && br() < .3 ? (c === 'U' ? 'V' : 'U') : c);
      return goNext(st.x, st.y, () => sim.useStation(pid, st.x, st.y));
    }
    const { live, n } = choose();
    target = n || null;
    if (!n) {
      const h = live.find(m => !m.revealed);
      if (!h) return false;
      return goNext(h.x, h.y, () => {});
    }
    if (S.nP > 1 && sim.mark) sim.mark(pid, n.id);
    const nd = NEEDS[n.need];
    if (['guide', 'toilet', 'greet'].includes(n.need)) return goNext(n.x, n.y, () => sim.touchNpc(pid, n.id));
    if (n.need === 'comfort') return goNext(n.x, n.y, () => { sim.touchNpc(pid, n.id); wait = 2.4; });
    const want = nd.items ? nd.items[Math.floor(br() * nd.items.length)] : nd.item;
    if (me.hand === want && (!nd.qty || me.qty >= nd.qty)) return goNext(n.x, n.y, () => sim.touchNpc(pid, n.id));
    if (style === 'clumsy' && me.hand && br() < .2) return goNext(n.x, n.y, () => sim.touchNpc(pid, n.id));
    const [c, item] = nextStep(want, me.hand);
    const keep = c !== 'B' || !S.locked ? STEP_KEEP[want] : ['key'];
    if (me.hand && !keep.includes(me.hand) && !(c === 'B' && me.hand === 'key')) sim.drop(pid);
    if (c === 'B' && S.locked && me.hand !== 'key') { const st = S.staff[1]; return goNext(st.x, st.y, () => sim.talkStaff(pid, 'gen')); }
    const st = station(c);
    return goNext(st.x, st.y, () => { sim.useStation(pid, st.x, st.y); if (item) sim.choose(pid, item); });
  }

  return {
    get busy() { return path.length > 0 || !!act; },
    reset() { path = []; act = null; wait = 0; moveT = 0; target = null; },
    step(dt) {
      if (!S.running || S.finished) return;
      if (wait > 0) { wait -= dt; sim.move(pid, me.x, me.y, true); return; }
      if (path.length) {
        moveT += dt * (o.tps ? sim.speed(pid) * o.tps / SPEED : sim.speed(pid)) * (style === 'clumsy' ? .7 : 1);
        while (moveT >= 1 && path.length) {
          moveT -= 1;
          const [nx, ny] = path[0];
          if (!sim.walkable(nx, ny)) { path = []; act = null; break; }
          path.shift(); sim.move(pid, nx, ny, false);
        }
        return;
      }
      moveT = 0;
      // 走到一半的格子（真人留下的小數座標）先對齊
      if (me.x !== Math.round(me.x) || me.y !== Math.round(me.y)) { const [x, y] = pos(); sim.move(pid, x, y, false); }
      if (act) { const f = act; act = null; f(); return; }
      if (!nextTask()) sim.move(pid, me.x, me.y, true);
    },
  };
}
