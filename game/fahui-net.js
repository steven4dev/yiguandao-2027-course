/* 法會小天使・多人連線的手機端（game/fahui-net.js）
   createRemoteSim({ level, send, emit, you })：做出一個「看起來和 createSim 一樣」的物件給 3D 畫面用，
   規則其實在房間伺服器（fahui-worker）跑：
   - sim.S 跟著伺服器的快照更新（物件不換，只改內容，畫面和電腦小天使抓著的參考都還有效）
   - 自己的位置手機先走（不用等網路），每 0.1 秒回報一次；伺服器覺得不對會送 fix 拉回來
   - 拿東西、送東西這些操作：先在手機檢查人在旁邊（回傳 true/false 讓畫面決定要不要再走近），再送給伺服器
   - 伺服器轉來的事件（say、hint、choice…）照原樣交給 emit，畫面用同一套 onEmit 演出
   net.apply(訊息)：收到伺服器的 s（快照）或 fix 時呼叫；net.flush()：每一幀呼叫，把位置送出去 */
import { parseLevel, STAFF, STATIONS, SPEED } from './fahui-sim.js';

export function createRemoteSim(o = {}) {
  const level = o.level || 'temple', L = parseLevel(level), MAP = L.MAP, REACH = o.reach || 2;
  const send = o.send || (() => {}), clock = o.now || Date.now, emit = (...a) => o.emit && o.emit(...a);
  const S = {
    level, mode: 'challenge', running: false, finished: false, time: 0, wave: -1, hearts: 0, total: 0, missed: 0, locked: false, boostWave: -1,
    waves: [], npcs: [], thanks: [], nP: 1, players: [], roster: [], result: null,
    staff: STAFF.map((st, i) => ({ ...st, x: L.LV.staff[i][0], y: L.LV.staff[i][1], hx: L.LV.staff[i][0], hy: L.LV.staff[i][1] })),
  };
  const byId = new Map();
  let you = o.you ?? -1, game = -1, lastSent = 0, sentX = null, sentY = null, sentIdle = null, ai = false;

  const tileAt = (x, y) => (MAP[y] || '')[x] || '#';
  const solidTile = (x, y) => { const c = tileAt(x, y); return c !== '.' && c !== 'E'; };
  const staffAt = (x, y) => S.staff.find(s => s.x === x && s.y === y);
  const npcAt = (x, y) => S.npcs.find(n => n.state !== 'following' && !n.gone && n.x === x && n.y === y);
  const walkable = (x, y) => !solidTile(x, y) && !staffAt(x, y) && !npcAt(x, y);
  const waveNpcs = () => S.npcs.filter(n => n.wave === S.wave && !n.gone);
  const freeSeats = () => L.seats.filter(([x, y]) => !npcAt(x, y) && !S.npcs.some(n => n.home && n.home[0] === x && n.home[1] === y));
  const me = () => S.players[you];
  const near = (x, y) => { const p = me(); return !!p && Math.hypot(p.x - x, p.y - y) <= REACH; };
  const live = () => S.running && !S.finished && you >= 0 && !ai;
  const act = (m, ok = true) => { if (!live() || !ok) return false; flush(true); send({ t: 'a', ...m }); return true; };   // 先把最新位置送出去，伺服器才知道人已經走到旁邊

  function player(i) {
    return S.players[i] || (S.players[i] = { id: i, x: L.SPOTS.start[0], y: L.SPOTS.start[1], tx: 0, ty: 0, idle: true, hand: null, qty: 0, follower: null, hearts: 0, steps: 0, ai: false, name: '' });
  }
  function apply(m) {
    if (!m) return;
    if (m.t === 'fix') { const p = me(); if (p) { p.x = m.x; p.y = m.y; sentX = m.x; sentY = m.y; emit('fix', m.x, m.y); } return; }
    if (m.t !== 's') return;
    const fresh = m.g !== game;
    if (fresh) { game = m.g; byId.clear(); S.npcs.length = 0; S.players.length = 0; S.thanks = []; S.result = null; }
    if (m.you !== undefined) you = m.you;
    if (m.nd) {   // 新朋友的固定資料（長相、台詞、需求…）：有變才會附上
      const keep = new Set();
      for (const d of m.nd) { keep.add(d.id); const n = byId.get(d.id); if (n) { for (const k of ['ask', 'hidden', 'crowd', 'home', 'talking']) delete n[k]; Object.assign(n, d); } else { const nn = { helper: null, left: 0, prog: 0, revealed: true, ...d }; byId.set(d.id, nn); S.npcs.push(nn); } }
      for (const n of S.npcs) if (!keep.has(n.id)) { n.gone = true; n.x = n.y = -9; }
    }
    if (m.waves) S.waves = m.waves.map(name => ({ name }));
    if (m.roster) S.roster = m.roster;
    if (m.mode) S.mode = m.mode;
    for (const k of ['time', 'wave', 'hearts', 'total', 'missed', 'locked', 'boostWave', 'running', 'finished']) if (m[k] !== undefined) S[k] = m[k];
    S.nP = m.p.length;
    const seen = new Set();
    for (const [id, x, y, state, left, prog, helper, rev, need] of m.n) {
      let n = byId.get(id); if (!n) { n = { id, wave: S.wave, face: '🙂', gender: 'f', need }; byId.set(id, n); S.npcs.push(n); }
      seen.add(id);
      Object.assign(n, { x, y, state, left, prog, helper, revealed: !!rev, need });
      if (n.gone) delete n.gone;
    }
    for (const n of S.npcs) if (!seen.has(n.id) && !n.gone) { n.gone = true; n.x = n.y = -9; }
    m.p.forEach(([x, y, hand, qty, fol, hearts, idle, isAi], i) => {
      const p = player(i);
      if (i !== you || isAi || fresh) { p.x = x; p.y = y; }
      Object.assign(p, { hand, qty, follower: fol == null ? null : byId.get(fol) || null, hearts, idle: !!idle, ai: !!isAi, name: S.roster[i] || '' });
    });
    ai = !!(me() && me().ai);
    for (const [id, x, y] of m.st) { const st = S.staff.find(s => s.id === id); if (st) { st.x = x; st.y = y; } }
    if (m.result) { S.result = m.result; S.thanks = m.thanks || []; }
    for (const e of m.e || []) {
      if (e[0] === 'finish' && !S.result) S.result = e[1];
      emit(...e);
    }
  }

  const api = {
    S, L, LV: L.LV, remote: true,
    tileAt, walkable, solidTile, staffAt, npcAt, freeSeats, waveNpcs,
    get you() { return you; },
    get ai() { return ai; },
    apply,
    start() {}, update() { flush(); }, target() {},
    speed() { return SPEED * (S.boostWave === S.wave ? 2 : 1); },
    move(pid, x, y, idle = false) { const p = me(); if (!p || pid !== you || ai) return; p.x = x; p.y = y; p.idle = idle; },
    useStation(pid, x, y) { return act({ k: 'st', x, y }, !!STATIONS[tileAt(x, y)] && near(x, y)); },
    choose(pid, item) { return act({ k: 'ch', v: item }); },
    talkStaff(pid, id) { const st = S.staff.find(s => s.id === id); return act({ k: 'staff', id }, !!st && near(st.x, st.y)); },
    touchNpc(pid, id) { const n = byId.get(id); return act({ k: 'npc', id }, !!n && !n.gone && near(n.x, n.y)); },
    seat(pid, x, y) { return act({ k: 'seat', x, y }, near(x, y)); },
    drop() { const p = me(); return act({ k: 'drop' }, !!p && !!p.hand); },
    deco(pid, id) { act({ k: 'deco', id }); return false; },
    shout(pid, v, id) { return act({ k: 'shout', v, ...(id != null ? { id } : {}) }); },
    mark() {},
    flush,
  };
  /* 位置：有動就每 0.1 秒送一次；停下來（idle 改變）馬上送 */
  function flush(force) {
    const p = me(); if (!p || !S.running || S.finished || ai) return;
    const now = clock(), moved = sentX === null || Math.abs(p.x - sentX) > .02 || Math.abs(p.y - sentY) > .02;
    if (!moved && p.idle === sentIdle) return;
    if (!force && p.idle === sentIdle && now - lastSent < 100) return;
    lastSent = now; sentX = p.x; sentY = p.y; sentIdle = p.idle;
    send({ t: 'm', x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, i: p.idle ? 1 : 0 });
  }
  return api;
}
