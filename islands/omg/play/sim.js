/* 荒誕派對・比賽規則（不含任何畫面）
   單機：在手機上跑；連線：在 Cloudflare 的島（Durable Object，omg-worker/）上跑。兩邊用的是這同一份，規則不會分岔。
   - 這裡只管：移動、碰撞、攻擊、大招、狀態、下沉、電腦 AI、回合與勝負
   - 畫面要演的東西（光圈、爆裂、飄字、喊話、震動、音效）一律用 emit(代號, ...參數) 丟出去：
     單機直接演，連線則跟著快照送給每支手機演
   代號：r 光圈、d 地面圓、b 光束、u 碎塊、p 飄字、s 喊話、g 大字、k 震動、x 音效、
         ss 潑醬油、sh 醬油濺、nu 鼻毛雨、jc 公審人偶、sw 醬油海嘯、ew 長輩海嘯 */

/* ───────── 場地幾何：六角島，六條邊 + 中央共 7 區 ───────── */
export const S = 2, SPD = 1.3;                         // 島的放大倍率、角色移動速度倍率
export const APO = 13 * S;                              // 六角形邊心距
export const HEXV = APO / Math.cos(Math.PI / 6);        // 六角形頂點距
export const CR0 = 5.5 * S;                             // 中央區半徑
export const ZANG = [0, 90, 30, -30, -90, -150, 150];   // 各區方位角（度，90＝畫面上方）
export const ZN = ZANG.map(a => ({ x: Math.cos(a * Math.PI / 180), z: -Math.sin(a * Math.PI / 180) }));
export function hexD(x, z) { let m = -1e9; for (let i = 1; i <= 6; i++) m = Math.max(m, x * ZN[i].x + z * ZN[i].z); return m; }
export function zoneAt(x, z) {
  if (Math.hypot(x, z) < CR0) return 0;
  let b = 1, bd = -9; for (let i = 1; i <= 6; i++) { const d = x * ZN[i].x + z * ZN[i].z; if (d > bd) { bd = d; b = i; } } return b;
}

/* ───────── 角色資料 ───────── */
export const ROSTER = [
  { id: 'soy',     name: '打醬油', color: 0xa68ad8, zone: 0, atk: '潑你一身黑',   ult: '醬油海嘯', shout: '醬油海嘯～！', spd: 5.0, range: 5.5, pref: 4.2, acd: .8 },
  { id: 'judge',   name: '公審員', color: 0x4a7bd8, zone: 1, atk: '這樣不公平',   ult: '全網公審', shout: '公審他！！', spd: 5.3, range: 7,   pref: 5.5, acd: 1.3 },
  { id: 'pinky',   name: '小粉紅', color: 0xff8fc0, zone: 2, atk: '悄悄話情勒',   ult: '修道人道德綁架', shout: '我們是修道人！！！', spd: 5.6, range: 9, pref: 7, acd: 1.6 },
  { id: 'nose',    name: '鼻毛怪', color: 0x8fcf6a, zone: 3, atk: '彈射鼻毛',     ult: '萬毛齊發', shout: '萬毛齊發！！', spd: 5.2, range: 13, pref: 7, acd: .9 },
  { id: 'grandma', name: '惡婆婆', color: 0xe0523a, zone: 4, atk: '踮腳比高',     ult: '靈魂拷問', shout: '我們兩個，到底誰比較像婆婆？！', spd: 5.4, range: 2.6, pref: 1.8, acd: 1.0 },
  { id: 'elder',   name: '長輩',   color: 0xe8b23a, zone: 5, atk: '搖頭鄙視',     ult: '隨波逐流', shout: '你們這些年輕人就是隨波逐流！！', spd: 4.8, range: 4.6, pref: 3.4, acd: 1.0 },
  { id: 'mage',    name: '法師',   color: 0x8a5ce0, zone: 6, atk: '靈數轉化術',   ult: '看破紅塵', shout: '你別再演了！！', spd: 5.2, range: 11, pref: 6.5, acd: 1.4 },
];
export const ZONE_NAME = ['打醬油的醬油工廠', '公審員的直播攝影棚', '小粉紅的粉紅花園', '鼻毛怪的鼻毛森林', '惡婆婆的傳統市場', '長輩的榕樹茶桌', '法師的靈數神壇'];
export const STK = ['stun', 'slow', 'crystal', 'orz', 'fear', 'ice', 'slip', 'guilt', 'dark'];
export const ZS = { ok: 0, warn: 1, sunk: 2, gone: 3 }, ZSN = ['ok', 'warn', 'sunk', 'gone'];
export const ISLAND_SEED = 20271208;   // 島上布景的隨機種子：每支手機、伺服器的石頭樹木位置都一樣

/* 實心物件（圓形碰撞）[x, z, r, 所在區]：由 index.html 用 ISLAND_SEED 排出來的布景產生（?obsdump 可以重新產生並核對） */
export const OBS_DATA = /*OBS*/[[7.8,2.41,0.88,0],[3.81,7.22,0.88,0],[-2.41,7.8,0.88,0],[-7.22,3.81,0.88,0],[-7.8,-2.41,0.88,0],[-3.81,-7.22,0.88,0],[2.41,-7.8,0.88,0],[7.22,-3.81,0.88,0],[2.06,4.41,0.76,0],[2.7,4.73,0.4,0],[-3.4,3.38,1.03,0],[-2.53,3.81,0.54,0],[5.9,-6.53,1.02,0],[6.75,-6.1,0.53,0],[1.28,-2.66,0.99,0],[2.11,-2.24,0.52,0],[5.04,-21.83,0.56,1],[-7.08,-24.49,1.76,1],[-3.88,-24.49,1.76,1],[-0.68,-24.49,1.76,1],[6.59,-16.32,0.96,1],[-6.02,-16.54,0.96,1],[5.79,-11.86,0.88,1],[2.32,-14.62,0.88,1],[-1.84,-13.07,0.88,1],[-6.25,-13.41,0.88,1],[3.18,-13.16,1.11,1],[4.12,-12.69,0.59,1],[-1.97,-17.79,0.71,1],[2.51,-22.24,0.67,1],[3.08,-21.95,0.35,1],[6.25,-16.12,1.07,1],[7.15,-15.67,0.56,1],[-6.82,-21.37,1.13,1],[-5.87,-20.89,0.6,1],[-9.36,-18,0.76,1],[-8.79,-17.81,0.47,1],[7.17,-16.04,1.1,1],[8,-15.77,0.69,1],[-7.68,-23.71,0.77,1],[-2.44,-20.94,0.59,1],[-3.59,-22.56,0.93,1],[-2.8,-22.17,0.49,1],[-7.13,-16.05,1.04,1],[-6.35,-15.79,0.65,1],[-9.4,-20.34,0.95,1],[-8.68,-20.1,0.6,1],[4.26,-18.32,0.79,1],[4.85,-18.12,0.49,1],[23.45,-6.73,1.1,2],[16.26,-16.26,0.91,2],[11.06,-7.4,0.4,2],[14.58,-7.4,0.4,2],[24.12,-3.59,0.8,2],[24.72,-3.39,0.5,2],[9.92,-9.41,0.8,2],[10.59,-9.07,0.42,2],[25.58,-1.43,0.8,2],[26.18,-1.23,0.5,2],[17.25,-11.42,0.8,2],[17.85,-11.22,0.5,2],[9.06,-9.61,1,2],[9.9,-9.19,0.53,2],[15.08,-1.8,0.8,2],[15.68,-1.6,0.5,2],[21.79,-0.47,0.8,2],[22.39,-0.27,0.5,2],[11.96,-13.29,0.6,2],[11.83,-3.21,1.06,2],[12.73,-2.77,0.56,2],[26.39,-0.74,0.67,2],[26.95,-0.46,0.35,2],[23.64,-3.74,0.8,2],[24.24,-3.54,0.5,2],[7.58,-11.45,0.82,2],[8.19,-11.24,0.51,2],[17.27,10.49,1.6,3],[14.11,7.82,1.6,3],[13.71,10.27,1.6,3],[13.52,18.34,1.6,3],[14.11,3.55,1.6,3],[18.75,10.26,1.6,3],[12.05,7.47,1.6,3],[15.6,5.07,1.52,3],[16.88,5.71,0.8,3],[15.17,18.08,1.28,3],[16.13,18.4,0.8,3],[21.79,3.06,1.02,3],[22.55,3.32,0.64,3],[20.43,12.11,0.92,3],[21.12,12.34,0.57,3],[20.86,8.26,0.83,3],[21.48,8.47,0.52,3],[18.6,6.89,1.02,3],[19.37,7.14,0.64,3],[13.96,22.14,1.08,3],[14.77,22.41,0.67,3],[11.32,15.82,0.99,3],[12.16,16.24,0.52,3],[25.72,2.79,0.78,3],[26.38,3.11,0.41,3],[13.75,17.52,1.13,3],[14.7,18,0.6,3],[16.52,12.16,0.8,3],[17.12,12.36,0.5,3],[14.64,9.36,0.79,3],[15.23,9.56,0.49,3],[14.24,11.09,0.82,3],[14.93,11.44,0.43,3],[12.15,11.25,0.8,3],[12.75,11.45,0.5,3],[-6.08,21.6,1.44,4],[-8.5,20.76,1.44,4],[8.5,20.76,1.44,4],[6.08,21.6,1.44,4],[-1.62,23.14,0.96,4],[0.81,23.19,0.96,4],[3.23,22.97,0.96,4],[9.76,21.93,1.02,4],[10.53,22.18,0.64,4],[-0.01,24.51,0.8,4],[0.59,24.71,0.5,4],[-1.94,15.89,0.8,4],[-1.34,16.09,0.5,4],[-6.59,17.23,1.06,4],[-5.7,17.68,0.56,4],[-11.3,20.15,0.96,4],[-10.5,20.55,0.5,4],[4.22,23.17,1.06,4],[5.01,23.43,0.66,4],[7.83,24.58,0.78,4],[8.49,24.91,0.41,4],[-6.56,19.38,0.78,4],[-5.97,19.57,0.49,4],[-5.47,18.82,0.8,4],[-4.87,19.02,0.5,4],[-6.62,16.59,1.08,4],[-5.71,17.05,0.57,4],[2.11,15.46,0.68,4],[2.68,15.75,0.36,4],[6.26,23.6,0.82,4],[6.87,23.81,0.51,4],[-24.56,3.45,0.96,5],[-24.56,3.45,2.4,5],[-13.18,11.06,2.08,5],[-15.9,11.06,0.72,5],[-10.94,12.98,0.72,5],[-12.86,8.34,0.72,5],[-14.28,18.28,1.28,5],[-13.32,18.6,0.8,5],[-17.17,11.74,0.8,5],[-16.57,11.94,0.5,5],[-18.16,11.26,1.1,5],[-17.23,11.72,0.58,5],[-22.48,9.73,0.85,5],[-21.76,10.08,0.45,5],[-16.66,3.08,1.12,5],[-15.72,3.55,0.59,5],[-12.79,13.44,0.82,5],[-12.09,13.79,0.43,5],[-23.24,8.08,0.8,5],[-22.64,8.28,0.5,5],[-10.75,10.78,0.8,5],[-10.15,10.98,0.5,5],[-15.53,4.42,0.8,5],[-14.93,4.62,0.5,5],[-12.48,12.82,0.88,5],[-11.74,13.19,0.46,5],[-14.14,-16.85,0.88,6],[-21.67,-3.82,0.88,6],[-8.23,-11.33,1.22,6],[-7.2,-10.81,0.64,6],[-23.3,-8.48,1.02,6],[-22.54,-8.23,0.64,6],[-20.07,-0.39,0.94,6],[-19.27,0.01,0.5,6],[-13.35,-13.09,1,6],[-12.59,-12.84,0.63,6],[-14,-4.16,0.8,6],[-13.4,-3.96,0.5,6],[-10.91,-15.34,0.91,6],[-10.14,-14.95,0.48,6],[-17.44,-14.16,1.07,6],[-16.63,-13.89,0.67,6],[-13.22,-16.34,1.14,6],[-12.26,-15.86,0.6,6],[-18.76,-3.45,0.85,6],[-18.12,-3.24,0.53,6],[-17.68,-7.42,0.8,6],[-17.08,-7.22,0.5,6],[-13.14,-1.58,0.76,6],[-12.5,-1.26,0.4,6],[-11.16,-15.03,0.81,6],[-10.47,-14.69,0.43,6],[-9.62,-5.68,0.78,6],[-9.04,-5.48,0.49,6],[-24,-5.86,1,6],[-23.16,-5.43,0.53,6],[28.52,0,0.95,2],[29.32,0.4,0.5,2],[28.1,-0.6,0.8,2],[28.7,-0.4,0.5,2],[14.26,-24.7,0.85,2],[14.89,-21.91,0.85,2],[15.61,-21.55,0.45,2],[-14.26,-24.7,1.44,1],[-12.49,-21.91,0.85,1],[-11.77,-21.55,0.45,1],[-28.52,0,0.95,5],[-27.72,0.4,0.5,5],[-26.1,-0.6,0.8,5],[-25.5,-0.4,0.5,5],[-14.26,24.7,0.95,5],[-13.46,25.1,0.5,5],[-12.55,22.87,0.8,5],[-11.95,23.07,0.5,5],[14.26,24.7,0.95,3],[15.06,25.1,0.5,3],[14.55,22.87,0.8,3],[15.15,23.07,0.5,3]]/*OBS*/;

const rnd = (a, b) => a + Math.random() * (b - a);
const R2 = v => Math.round(v * 100) / 100;

/* G：比賽狀態（手機上就是畫面用的那個 G；伺服器上是單純的物件）
   o：{ zones：7 區的狀態物件（state／warnT／sinkT）、obs：實心物件、emit(代號, ...參數)、
        made(c)：建好角色後（手機加上人偶）、round()：回合開始、hud()：分數血量變了、over(冠軍)：比賽結束、
        win：幾分獲勝、god：玩家無敵（測試）、bot：玩家也交給 AI（測試） } */
export function createSim(G, o) {
  const zones = o.zones, OBS = o.obs || OBS_DATA.map(([x, z, r, zi]) => ({ x, z, r, zi })), WIN = o.win || 5;
  const emit = (...a) => o.emit && o.emit(...a);
  const hud = () => o.hud && o.hud();
  G.projs = G.projs || []; G.timers = G.timers || []; G.fields = G.fields || [];
  if (G.centerR == null) G.centerR = CR0;

  // 畫面效果（全部交給 emit）
  const ringFx = (...a) => emit('r', ...a), discFx = (...a) => emit('d', ...a), beamFx = (...a) => emit('b', ...a), burst = (...a) => emit('u', ...a);
  const pop = (...a) => emit('p', ...a), say = (...a) => emit('s', ...a), big = (...a) => emit('g', ...a);
  const sfx = k => { if (!G.demo) emit('x', k); };
  const shk = (v, c) => emit('k', v, c ? c.idx : -1);
  const splash = (x, z) => { ringFx(x, z, .5, 3.2, 0xffffff, .7, -2.3); burst(x, z, 0xbff4ff, 10, -2.3, 4); };
  const after = (s, fn) => G.timers.push({ t: s, fn });

  function ground(x, z) {
    if (hexD(x, z) > APO) return false;
    const zi = zoneAt(x, z);
    if (zi === 0) return Math.hypot(x, z) <= G.centerR;
    return zones[zi].state === 'ok' || zones[zi].state === 'warn';
  }
  function obsNow(b) { if (!zones[b.zi] || zones[b.zi].state === 'sunk' || zones[b.zi].state === 'gone') return null; const k = b.zi === 0 ? G.centerR / CR0 : 1; return [b.x * k, b.z * k, b.r * k]; }
  function solid(c) {
    for (const b of OBS) {
      const w = obsNow(b); if (!w) continue; const dx = c.x - w[0], dz = c.z - w[1], d = Math.hypot(dx, dz), m = w[2] + .8;
      if (d < m) {
        const nx = d > .001 ? dx / d : 1, nz = d > .001 ? dz / d : 0; c.x = w[0] + nx * m; c.z = w[1] + nz * m;
        const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= vn * nx; c.vz -= vn * nz; } const kn = c.kx * nx + c.kz * nz; if (kn < 0) { c.kx -= kn * nx; c.kz -= kn * nz; }
      }
    }
  }

  /* ───────── 角色與回合 ───────── */
  function mkChar(def, human, idx) {
    const c = {
      def, human, idx, x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, fx: 0, fz: 1, y: 0, vy: 0, face: 3, energy: 0, alive: true, fall: false,
      cd: { atk: 0, dash: 0 }, ko: 0, ults: 0, live: 0, ack: 0, hitBy: null, hitT: -9, inv: 0, dashT: 0, dashX: 0, dashZ: 1, lastDash: -9, cast: 0, st: {}, score: 0, jump: 0, deadT: 0,
      own: -1, pname: '', input: { mx: 0, mz: 0, atk: false, dash: false, ult: false }, ai: { t: Math.random() * .3, skill: rnd(.45, 1), strafe: Math.random() < .5 ? 1 : -1 }, walk: 0, ctl: human && !o.bot ? 'human' : 'ai'
    };
    STK.forEach(k => c.st[k] = 0);
    if (o.made) o.made(c);
    return c;
  }
  // list：[{ def, human, own, name, ctl }]，依各角色的主場區排好位置
  function newMatch(list) {
    G.chars = list.slice().sort((a, b) => a.def.zone - b.def.zone).map((e, i) => {
      const c = mkChar(e.def, !!e.human, i); c.own = e.own ?? -1; c.pname = e.name || ''; if (e.ctl) c.ctl = e.ctl; return c;
    });
    G.me = G.chars.find(c => c.human) || null; G.round = 0; G.mt = 0;
    return G.chars;
  }
  function startRound() {
    G.round++; G.rt = 0; G.timers = []; G.fields = []; G.centerR = CR0; G.projs = []; G.warnTxt = '';
    for (const z of zones) { z.state = 'ok'; z.sinkT = 0; z.warnT = 0; }
    G.finalShown = false;
    G.sinkOrder = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - .5); G.sinkIdx = 0; G.nextWarn = 25; G.finalAt = 25 + 11 * 5 + 3;
    for (const c of G.chars) {
      const d = c.def, a = ZANG[d.zone] * Math.PI / 180;
      c.x = d.zone === 0 ? 0 : Math.cos(a) * 9.5 * S; c.z = d.zone === 0 ? 1.5 : -Math.sin(a) * 9.5 * S;
      c.vx = c.vz = c.kx = c.kz = 0; c.y = 0; c.vy = 0; c.fall = false; c.hitBy = null; c.alive = true; c.face = 3; c.energy = 0;
      solid(c); solid(c); solid(c);
      c.fx = -c.x * .1; c.fz = -c.z * .1; const l = Math.hypot(c.fx, c.fz) || 1; c.fx /= l; c.fz /= l;
      c.cd.atk = 0; c.cd.dash = 0; c.inv = 0; c.dashT = 0; c.cast = 0; c.jump = 0; c.deadT = 0; c.lastDash = -9; STK.forEach(k => c.st[k] = 0);
      c.input.mx = c.input.mz = 0; c.input.atk = c.input.dash = c.input.ult = false;
    }
    G.phase = 'count'; G.cnt = 3.2;
    if (o.round) o.round();
    hud();
  }

  /* ───────── 戰鬥 ───────── */
  const foes = c => G.chars.filter(e => e !== c && e.alive);
  function nearest(c, maxD = 99) { let b = null, bd = maxD; for (const e of foes(c)) { const d = Math.hypot(e.x - c.x, e.z - c.z); if (d < bd) { bd = d; b = e; } } return b; }
  function aim(c, range) {
    let best = null, bd = 1e9;
    for (const e of foes(c)) {
      const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz); if (d > range + 1 || d < .01) continue;
      const dot = (dx * c.fx + dz * c.fz) / d; if (dot < .75) continue;
      if (d < bd) { bd = d; best = e; }
    }
    if (best) { const dx = best.x - c.x, dz = best.z - c.z, d = Math.hypot(dx, dz); c.fx = dx / d; c.fz = dz / d; }
    return best;
  }
  function hurt(t, dmg, src, h = {}) {
    if (!t.alive || G.phase !== 'play') return false;
    if (t.dashT > 0) { pop('閃!', t.x, t.z, '#9ff'); return false; }
    if (t.inv > 0 && !h.unblock) return false;
    if (o.god && t.human) dmg = 0;
    if (t.st.fear > 0) dmg *= 2;
    if (dmg > 0) { t.inv = 1.3; t.face -= dmg; pop('-' + dmg, t.x, t.z, '#ff6b7a'); burst(t.x, t.z, t.def.color, 7); ringFx(t.x, t.z, .4, 1.6, 0xffffff, .25, 1); sfx('hit'); shk(.5, t); }
    if (h.st) for (const k in h.st) t.st[k] = Math.max(t.st[k], h.st[k]);
    if (h.kx) { t.kx += h.kx; t.kz += h.kz; }
    if (src && dmg > 0) src.energy = Math.min(100, src.energy + 22);
    if (src && src !== t) { t.hitBy = src; t.hitT = G.rt; }
    t.energy = Math.min(100, t.energy + 14);
    if (t.face <= 0) die(t, '社死');
    return true;
  }
  function die(c, why) {
    if (!c.alive) return; c.alive = false; c.deadT = 0; c.face = Math.max(0, c.face);
    if (c.hitBy && c.hitBy !== c && G.rt - c.hitT < 5 && !G.demo) c.hitBy.ko++;   // 擊倒算給最後打到他的人
    if (why === '社死') { pop('社死 💀', c.x, c.z, '#fff', 3.2); burst(c.x, c.z, c.def.color, 16, 1, 8); shk(.7); c.st.ice = c.st.crystal = 0; }
    else pop('掉海了 🌊', c.x, c.z, '#9df', 3.2);
    hud();
  }
  function proj(c, p) {
    G.projs.push({ id: G.pid = (G.pid || 0) + 1, col: p.col, size: p.size, len: p.len || 0, x: c.x + c.fx * 1.1, z: c.z + c.fz * 1.1, dx: c.fx, dz: c.fz, sp: p.speed, life: p.life, r: p.r, owner: c, onHit: p.onHit });
  }
  function doAttack(c) {
    const d = c.def; c.cd.atk = d.acd * 1.3; const id = d.id; aim(c, d.range);
    if (id === 'nose') proj(c, { speed: 24, life: .6, r: .5, size: .13, len: 2.6, col: 0x111111, onHit: (t) => hurt(t, 1, c, { st: { stun: .7 }, kx: c.fx * 3, kz: c.fz * 3 }) });
    if (id === 'mage') proj(c, { speed: 15, life: .75, r: .55, size: .3, col: 0xffe36b, onHit: (t) => { if (hurt(t, 1, c, { st: { crystal: 3 }, kx: c.fx * 6, kz: c.fz * 6 })) pop('🔮', t.x, t.z); } });
    if (id === 'soy') {   // 潑醬油：一整片醬油往前潑出去，落地變成醬油漬（判定還是一顆看不見的投射物）
      emit('ss', c.x, c.z, c.fx, c.fz);
      proj(c, { speed: 17, life: .33, r: .75, size: .02, col: 0x2a170d, onHit: (t) => { hurt(t, 1, c, { st: { slow: 3, dark: 4 } }); emit('sh', t.x, t.z); } });
    }
    if (id === 'judge') {
      const L = d.range; beamFx(c.x, c.z, c.x + c.fx * L, c.z + c.fz * L, 0xffffff, .25, .12); pop('這樣不公平！', c.x, c.z, '#fff', 2.3);
      for (const e of foes(c)) { const dx = e.x - c.x, dz = e.z - c.z, along = dx * c.fx + dz * c.fz, side = Math.abs(dx * c.fz - dz * c.fx); if (along > 0 && along < L && side < .9) hurt(e, 1, c, { st: { stun: 1.3 } }); }
    }
    if (id === 'elder') {
      ringFx(c.x + c.fx * 1.8, c.z + c.fz * 1.8, .5, 2.4, 0xb0a070, .4); pop('嘖嘖嘖', c.x, c.z, '#ffe', 2.3);
      for (const e of foes(c)) { const dx = e.x - c.x, dz = e.z - c.z, dist = Math.hypot(dx, dz); if (dist < d.range && dist > .01 && (dx * c.fx + dz * c.fz) / dist > .6) hurt(e, 1, c, { st: { slow: 2.8 }, kx: c.fx * 4, kz: c.fz * 4 }); }
    }
    if (id === 'grandma') {
      ringFx(c.x, c.z, .8, 2.7, 0xff5a3a, .4); pop('哼！', c.x, c.z, '#fff', 2.3);
      for (const e of foes(c)) { const dx = e.x - c.x, dz = e.z - c.z, dist = Math.hypot(dx, dz); if (dist < d.range && dist > .01) hurt(e, 1, c, { st: { stun: .5 }, kx: dx / dist * 11, kz: dz / dist * 11 }); }
    }
    if (id === 'pinky') {
      const t = nearest(c, d.range);
      if (t) {
        const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
        const px = t.x - nx * 1.2 - nz * .3, pz = t.z - nz * 1.2 + nx * .3;
        if (ground(px, pz)) { ringFx(c.x, c.z, .3, 1.2, 0xff8fc0, .3); c.x = px; c.z = pz; solid(c); solid(c); ringFx(c.x, c.z, 1.2, .3, 0xff8fc0, .3); }
        c.fx = nx; c.fz = nz; pop('我們不要這樣啦～', c.x, c.z, '#ffc', 2.3);
        hurt(t, 1, c, { st: { stun: 1.1 } });
      } else { const px = c.x + c.fx * 3.5, pz = c.z + c.fz * 3.5; if (ground(px, pz)) { ringFx(c.x, c.z, .3, 1.2, 0xff8fc0, .3); c.x = px; c.z = pz; solid(c); solid(c); } c.cd.atk = .5; }
    }
  }
  // 會移動的判定範圍（醬油海嘯往外擴、長輩海嘯橫掃）：畫面那邊另外演，時間軸一樣
  function field(life, upd) { const f = { life, max: life, upd }; G.fields.push(f); return f; }
  function doUlt(c) {
    const d = c.def, id = d.id, es = foes(c); if (!es.length) return;
    c.energy = 0; c.cast = .9; G.ults = (G.ults || 0) + 1; c.ults++; say(d.shout, d.color); sfx('ult'); shk(1); pop(d.ult, c.x, c.z, '#ff5ad2', 2.6);
    if (id === 'nose') {
      c.jump = 1; const pts = es.map(e => [e.x, e.z]);
      for (let k = 0; k < 4; k++) { let x, z, n = 0; do { const a = rnd(0, 6.28), r = rnd(0, 11 * S); x = Math.cos(a) * r; z = Math.sin(a) * r; n++; } while (!ground(x, z) && n < 20); pts.push([x, z]); }
      emit('nu', ...pts.flat().map(R2));
      after(1.4, () => { shk(1.2); for (const [x, z] of pts) { ringFx(x, z, 1, 2.8, 0xffffff, .4); for (const e of foes(c)) { const dx = e.x - x, dz = e.z - z, dist = Math.hypot(dx, dz); if (dist < 2.7) hurt(e, 2, c, { kx: dx / (dist || 1) * 8, kz: dz / (dist || 1) * 8 }); } } });
    }
    if (id === 'soy') {
      emit('sw'); const hit = new Set();
      field(3.2, k => { const r = Math.min(1, k * 1.25) * 18 * S; for (const e of foes(c)) if (!hit.has(e) && Math.hypot(e.x, e.z) < r) { hit.add(e); const dd = Math.hypot(e.x, e.z) || 1; hurt(e, 1, c, { st: { slip: 4, dark: 4 }, kx: e.x / dd * 9, kz: e.z / dd * 9 }); } });
    }
    if (id === 'grandma') {
      const t = nearest(c); if (t) after(.25, () => {
        const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1, px = t.x - dx / dist * 1.2, pz = t.z - dz / dist * 1.2;
        if (ground(px, pz)) { c.x = px; c.z = pz; solid(c); solid(c); } c.fx = dx / dist; c.fz = dz / dist; ringFx(t.x, t.z, 2, .5, 0xff3a2a, .5);
        if (t.alive) hurt(t, 1, c, { st: { orz: 3.2 } });
      });
    }
    if (id === 'judge') {
      const t = nearest(c); if (t) {
        beamFx(c.x, c.z, t.x, t.z, 0xffffff, .5, .18);
        if (hurt(t, 1, c, { st: { fear: 3.6 } })) emit('jc', t.x, t.z);
      }
    }
    if (id === 'elder') {
      const a = rnd(0, 6.28), dx = Math.cos(a), dz = Math.sin(a), hit = new Set(), WL = HEXV * 2 + 16;
      emit('ew', R2(dx), R2(dz));
      field(3, k => { const p = -WL / 2 + k * WL; for (const e of foes(c)) { const along = e.x * dx + e.z * dz; if (!hit.has(e) && along < p + 1.5) { hit.add(e); hurt(e, 0, c, { st: { stun: .6 }, kx: dx * 24, kz: dz * 24 }); } } });
      pop('🌊 隨波逐流', 0, 0, '#9df', 3);
    }
    if (id === 'pinky') {
      ringFx(c.x, c.z, 1, 22 * S, 0xffd0f0, 1.3); discFx(c.x, c.z, 3, 0xfff2b0, 1, .4);
      for (const e of es) hurt(e, 0, c, { st: { guilt: 2.6 } });
    }
    if (id === 'mage') {
      const t = nearest(c); if (t) {
        pop('❗', t.x, t.z, '#fff', 2.6); const cast = G.rt;
        after(.9, () => {
          if (!t.alive) return;
          if (t.lastDash >= cast) { pop('閃過了！', t.x, t.z, '#9ff'); return; }
          t.st.ice = 1.2; pop('🧊', t.x, t.z, '#fff', 2.4);
          after(1, () => { if (!t.alive) return; t.st.ice = 0; ringFx(t.x, t.z, .5, 3, 0xaee8ff, .5); shk(1.2); hurt(t, 2, c, { unblock: true }); if (!t.alive) pop('啪嚓！', t.x, t.z, '#aef', 2.6); });
        });
      }
    }
  }

  /* ───────── 下沉 ───────── */
  function sinkTick(dt) {
    const rt = G.rt;
    if (G.sinkIdx < 6 && rt >= G.nextWarn) {
      const zi = G.sinkOrder[G.sinkIdx++], z = zones[zi]; z.state = 'warn'; z.warnT = 3; G.nextWarn += 11;
      G.warnTxt = '⚠️ ' + ZONE_NAME[zi] + ' 即將下沉！'; sfx('warn');
      after(3, () => { z.state = 'sunk'; z.sinkT = 0; sfx('sink'); shk(.8); G.warnTxt = ''; });
    }
    for (let i = 1; i <= 6; i++) { const z = zones[i]; if (z.state === 'warn') z.warnT -= dt; if (z.state === 'sunk') { z.sinkT += dt; if (z.sinkT > 1.5) z.state = 'gone'; } }
    if (G.sinkIdx >= 6 && zones.slice(1).every(z => z.state === 'sunk' || z.state === 'gone') && rt > G.finalAt - 3) {
      G.centerR = Math.max(1.8 * S, CR0 - (rt - (G.finalAt - 3)) * .3);
      if (!G.finalShown) { G.finalShown = true; big('醬油決戰！<small>地面越來越滑</small>', 1800); }
    }
  }

  /* ───────── 角色更新 ───────── */
  function updChar(c, dt) {
    const st = c.st; for (const k of STK) if (st[k] > 0) st[k] = Math.max(0, st[k] - dt);
    c.cd.atk -= dt; c.cd.dash -= dt; c.dashT -= dt; c.cast -= dt; c.inv -= dt;
    if (c.fall) { c.vy -= 32 * dt; const py = c.y; c.y += c.vy * dt; if (py > -2.3 && c.y <= -2.3) splash(c.x, c.z); c.x += c.kx * dt; c.z += c.kz * dt; c.deadT += dt; return; }
    if (!c.alive) { c.deadT += dt; return; }
    c.energy = Math.min(100, c.energy + dt * 2.6);
    const inp = c.input;
    const hard = c.cast > 0 || st.stun > 0 || st.crystal > 0 || st.orz > 0 || st.fear > 0 || st.ice > 0;
    let mx = inp.mx, mz = inp.mz;
    if (st.guilt > 0) { const l = Math.hypot(c.x, c.z) || 1; mx = c.x / l; mz = c.z / l; }
    if (hard) { mx = mz = 0; }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    if (inp.dash) { inp.dash = false; if (!hard && c.cd.dash <= 0) {
      c.cd.dash = 4; c.dashT = .2; c.lastDash = G.rt; sfx('dash');
      if (st.guilt > 0) { const l = Math.hypot(c.x, c.z) || 1; c.dashX = -c.x / l; c.dashZ = -c.z / l; } else if (ml > .1) { c.dashX = mx / (ml > 1 ? 1 : ml); c.dashZ = mz / (ml > 1 ? 1 : ml); const l = Math.hypot(c.dashX, c.dashZ) || 1; c.dashX /= l; c.dashZ /= l; } else { c.dashX = c.fx; c.dashZ = c.fz; }
      ringFx(c.x, c.z, .4, 1.4, 0xffffff, .3);
    } }
    const spd = c.def.spd * SPD * (st.slow > 0 ? .55 : 1);
    if (c.dashT > 0) { c.vx = c.dashX * 17 * SPD; c.vz = c.dashZ * 17 * SPD; }
    else {
      let rate = hard ? 10 : 16; if (st.slip > 0) rate = 2; else if (G.centerR < CR0 && Math.hypot(c.x, c.z) < CR0) rate = 3.2;
      else if (zoneAt(c.x, c.z) === 0) rate = 12;
      c.vx += (mx * spd - c.vx) * Math.min(1, rate * dt); c.vz += (mz * spd - c.vz) * Math.min(1, rate * dt);
    }
    c.x += (c.vx + c.kx) * dt; c.z += (c.vz + c.kz) * dt; solid(c);
    const kd = st.crystal > 0 ? 1.4 : (st.slip > 0 ? 1.8 : 5); const dk = Math.exp(-kd * dt); c.kx *= dk; c.kz *= dk;
    if (ml > .15 && !hard) { c.fx = mx / ml; c.fz = mz / ml; c.walk += dt * 11; }
    if (!hard && st.guilt <= 0 && inp.atk && c.cd.atk <= 0 && G.phase === 'play') doAttack(c);
    if (inp.ult) { inp.ult = false; if (!hard && st.guilt <= 0 && c.energy >= 100 && G.phase === 'play') doUlt(c); }
    if (c.jump > 0) c.jump = Math.max(0, c.jump - dt * .9);
    if (c.dashT <= 0 && !ground(c.x, c.z)) {
      c.fall = true; c.vy = 0; const r = Math.hypot(c.x, c.z) || 1; let nx = c.x / r, nz = c.z / r;
      if (hexD(c.x, c.z) > APO - .5) { let b = 1, bd = -9; for (let i = 1; i <= 6; i++) { const d = c.x * ZN[i].x + c.z * ZN[i].z; if (d > bd) { bd = d; b = i; } } nx = ZN[b].x; nz = ZN[b].z; }
      c.kx = nx * 4.5; c.kz = nz * 4.5; die(c, '掉海');
    }
  }

  /* ───────── AI ───────── */
  function think(c, dt) {
    const a = c.ai, inp = c.input; a.t -= dt; if (a.t > 0) return; a.t = (.2 - a.skill * .1) + Math.random() * .08;
    inp.atk = false; inp.mx = inp.mz = 0; if (!c.alive || G.phase !== 'play') return;
    const t = nearest(c), d = c.def; let mx = 0, mz = 0;
    const myZone = zoneAt(c.x, c.z), zs = zones[myZone];
    const danger = (myZone !== 0 && zs.state !== 'ok') || (G.centerR < CR0 && Math.hypot(c.x, c.z) > G.centerR - 1.6);
    if (t) {
      const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
      if (dist > d.pref + 1) { mx = nx; mz = nz; } else if (dist < d.pref - 1.4 && d.pref > 3) { mx = -nx; mz = -nz; } else { mx = -nz * a.strafe; mz = nx * a.strafe; }
      if (Math.random() < .08) a.strafe *= -1;
      if (dist < d.range + .5) { c.fx = nx; c.fz = nz; if (Math.random() < .25 + a.skill * .45) inp.atk = true; }
      else if (d.id === 'pinky' && dist < d.range) inp.atk = true;
      if (c.energy >= 100 && dist < 13 && Math.random() < .5 + a.skill * .4) inp.ult = true;
      if (dist < 2.8 && Math.random() < .1 * a.skill && c.cd.dash <= 0) { inp.dash = true; mx = -nx; mz = -nz; }
    }
    const px = c.x + mx * 1.8, pz = c.z + mz * 1.8;
    if (danger || !ground(px, pz)) { const l = Math.hypot(c.x, c.z) || 1; mx = -c.x / l * 1.2 + mx * .2; mz = -c.z / l * 1.2 + mz * .2; if (danger && c.cd.dash <= 0 && zs.state === 'warn' && zs.warnT < 1 && Math.random() < .5) inp.dash = true; }
    inp.mx = mx; inp.mz = mz;
  }

  /* ───────── 主更新 ───────── */
  function step(dt) {
    for (let i = G.timers.length - 1; i >= 0; i--) { const tm = G.timers[i]; tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); tm.fn(); } }
    G.rt += dt; sinkTick(dt); G.mt = (G.mt || 0) + dt;   // mt：整場比賽打了多久
    for (const c of G.chars) { if (c.alive && !c.fall) c.live += dt;   // 存活時間：每回合還站在島上的秒數加總
      if (c.ctl === 'ai') think(c, dt); updChar(c, dt); }
    // 碰撞推擠
    const cs = G.chars.filter(c => c.alive);
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i], b = cs[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d < 1.5 && d > .001) {
        const nx = dx / d, nz = dz / d, ov = (1.5 - d) / 2; a.x -= nx * ov; a.z -= nz * ov; b.x += nx * ov; b.z += nz * ov;
        if (a.st.crystal > 0 && b.st.crystal <= 0) { b.kx += nx * 7; b.kz += nz * 7; a.kx -= nx * 3; a.kz -= nz * 3; }
        if (b.st.crystal > 0 && a.st.crystal <= 0) { a.kx -= nx * 7; a.kz -= nz * 7; b.kx += nx * 3; b.kz += nz * 3; }
        if (a.st.crystal > 0 && b.st.crystal > 0) { a.kx -= nx * 6; a.kz -= nz * 6; b.kx += nx * 6; b.kz += nz * 6; }
      }
    }
    for (const c of cs) solid(c);
    // 投射物
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i]; p.x += p.dx * p.sp * dt; p.z += p.dz * p.sp * dt; p.life -= dt;
      let gone = p.life <= 0;
      if (!gone) for (const b of OBS) { const w = obsNow(b); if (w && Math.hypot(p.x - w[0], p.z - w[1]) < w[2]) { gone = true; ringFx(R2(p.x), R2(p.z), .2, .9, 0xffffff, .25, 1); break; } }
      if (!gone) for (const e of G.chars) if (e !== p.owner && e.alive && Math.hypot(e.x - p.x, e.z - p.z) < p.r + .65) { if (e.dashT > 0) continue; p.onHit(e); gone = true; break; }
      if (gone) G.projs.splice(i, 1);
    }
    for (let i = G.fields.length - 1; i >= 0; i--) { const f = G.fields[i]; f.life -= dt; f.upd(Math.min(1, 1 - Math.max(0, f.life) / f.max)); if (f.life <= 0) G.fields.splice(i, 1); }
    // 回合結束判斷
    const alive = G.chars.filter(c => c.alive);
    if (alive.length <= 1 || G.rt > 170) endRound(alive.length === 1 ? alive[0] : null);
  }
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  function endRound(w) {
    if (G.phase !== 'play') return; G.phase = 'end'; G.endT = G.demo ? 1.6 : 3; G.warnTxt = '';
    if (w) { w.score++; big(`<span style="color:${hex(w.def.color)}">${w.def.name}</span> 勝！<small>第 ${G.round} 回合</small>`); sfx('win'); }
    else big('同歸於盡！<small>這回合沒有人得分</small>');
    hud();
  }
  function afterEnd() {
    if (G.demo) { startRound(); G.cnt = .2; return; }
    const champ = G.chars.find(c => c.score >= WIN);
    if (champ) { G.phase = 'over'; big(`🏆 <span style="color:${hex(champ.def.color)}">${champ.def.name}</span> 贏得比賽！`); if (o.over) o.over(champ); }
    else { big(''); startRound(); }
  }
  // 一個畫面（或伺服器一拍）的更新：倒數 → 開打 → 回合結束 → 下一回合／冠軍
  function tick(dt) {
    if (G.phase === 'count') { G.cnt -= dt; if (G.cnt <= 0) G.phase = 'play'; }
    else if (G.phase === 'play') step(dt);
    else if (G.phase === 'end') { G.endT -= dt; for (const c of G.chars) updChar(c, dt); if (G.endT <= 0) afterEnd(); }
    else if (G.phase === 'over' || G.phase === 'menu') { for (const c of G.chars) updChar(c, dt); }
  }
  // 送給每支手機的快照（ev：這一拍的畫面效果）
  function snapshot(ev) {
    return { t: 'g', ph: G.phase, mt: Math.round(G.mt || 0), cn: R2(G.cnt), rd: G.round, rt: R2(G.rt), sk: G.sinkIdx, cr: R2(G.centerR),
      z: zones.slice(1).map(z => ZS[z.state]), zt: zones.slice(1).map(z => R2(z.sinkT || 0)), w: G.warnTxt || '',
      ids: G.chars.map(c => c.def.id).join(','), own: G.chars.map(c => c.own), nm: G.chars.map(c => c.pname), ak: G.chars.map(c => c.ack || 0),
      c: G.chars.map(c => [R2(c.x), R2(c.z), R2(c.y), R2(c.fx), R2(c.fz), R2(c.vx + c.kx), R2(c.vz + c.kz), c.face, Math.round(c.energy), c.alive ? 1 : 0, c.fall ? 1 : 0, R2(c.inv), R2(c.jump), R2(c.cast), c.score, R2(c.deadT), R2(c.dashT), ...STK.map(k => R2(c.st[k])), c.ko, c.ults, Math.round(c.live)]),
      p: G.projs.flatMap(p => [p.id, R2(p.x), R2(p.z), R2(p.dx), R2(p.dz), p.sp, p.col, p.size, p.len]), e: ev || [] };
  }
  return { ground, obsNow, solid, mkChar, newMatch, startRound, tick, snapshot, OBS };
}
