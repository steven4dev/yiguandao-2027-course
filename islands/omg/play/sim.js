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
export const MAXF = 5;                                  // 每人幾點面子（血量）
export const CR0 = 5.5 * S;                             // 中央區半徑
export const ZANG = [0, 90, 30, -30, -90, -150, 150];   // 各區方位角（度，90＝畫面上方）
export const ZN = ZANG.map(a => ({ x: Math.cos(a * Math.PI / 180), z: -Math.sin(a * Math.PI / 180) }));
export function hexD(x, z) { let m = -1e9; for (let i = 1; i <= 6; i++) m = Math.max(m, x * ZN[i].x + z * ZN[i].z); return m; }
export function zoneAt(x, z) {
  if (Math.hypot(x, z) < CR0) return 0;
  let b = 1, bd = -9; for (let i = 1; i <= 6; i++) { const d = x * ZN[i].x + z * ZN[i].z; if (d > bd) { bd = d; b = i; } } return b;
}

export const STK = ['stun', 'slow', 'crystal', 'orz', 'fear', 'ice', 'slip', 'guilt', 'dark'];
export const ZS = { ok: 0, warn: 1, sunk: 2, gone: 3 }, ZSN = ['ok', 'warn', 'sunk', 'gone'];
export const TEAM = [{ n: '紅隊', col: 0xff5d6c, css: '#ff5d6c' }, { n: '藍隊', col: 0x4aa3ff, css: '#4aa3ff' }];   // 團隊模式（2 對 2、3 對 3）
export const ISLAND_SEED = 20271208;   // 島上布景的隨機種子：每支手機、伺服器的石頭樹木位置都一樣

/* 角色包（packs/<名稱>/rules.js）：角色名單、各區名稱、招式、碰撞資料都在角色包裡，這裡是共用的本體 */


const rnd = (a, b) => a + Math.random() * (b - a);
const R2 = v => Math.round(v * 100) / 100;

/* G：比賽狀態（手機上就是畫面用的那個 G；伺服器上是單純的物件）
   o：{ pack：角色包（packs/<名稱>/rules.js）、zones：7 區的狀態物件（state／warnT／sinkT）、obs：實心物件、emit(代號, ...參數)、
        made(c)：建好角色後（手機加上人偶）、round()：回合開始、hud()：分數血量變了、over(冠軍)：比賽結束、
        win：幾分獲勝、god：玩家無敵（測試）、bot：玩家也交給 AI（測試） } */
export function createSim(G, o) {
  const P = o.pack, zones = o.zones, OBS = o.obs || P.obs.map(([x, z, r, zi]) => ({ x, z, r, zi })), WIN = o.win || 5;
  const emit = (...a) => o.emit && o.emit(...a);
  const hud = () => o.hud && o.hud();
  G.projs = G.projs || []; G.timers = G.timers || []; G.fields = G.fields || [];
  if (G.centerR == null) G.centerR = CR0;

  // 畫面效果（全部交給 emit）
  const ringFx = (...a) => emit('r', ...a), discFx = (...a) => emit('d', ...a), beamFx = (...a) => emit('b', ...a), burst = (...a) => emit('u', ...a);
  const pop = (...a) => emit('p', ...a), say = (...a) => emit('s', ...a), big = (...a) => emit('g', ...a);
  const sfx = (k, i) => { if (!G.demo || G.mvd) emit('x', k, i); };   // G.mvd：招式表示範，要有音效
  const shk = (v, c) => emit('k', v, c ? c.idx : -1);
  const splash = (x, z) => { ringFx(x, z, .5, 3.2, 0xffffff, .7, -2.3); burst(x, z, 0xbff4ff, 10, -2.3, 4); };
  let own = null;   // 現在正在跑誰的大招（大招裡排的計時、場地效果都記在他名下，畫面才知道大招什麼時候放完）
  const after = (s, fn) => G.timers.push({ t: s, fn, own });

  function ground(x, z) {
    if (hexD(x, z) > APO) return false;
    const zi = zoneAt(x, z);
    if (zi === 0) return Math.hypot(x, z) <= G.centerR;
    return zones[zi].state === 'ok' || zones[zi].state === 'warn';
  }
  function obsNow(b) { if (!zones[b.zi] || zones[b.zi].state === 'sunk' || zones[b.zi].state === 'gone') return null; const k = b.zi === 0 ? G.centerR / CR0 : 1; return [b.x * k, b.z * k, b.r * k]; }
  function solid(c) {
    pocketCheck(c); if (c.ghost) return;
    for (const b of OBS) {
      const w = obsNow(b); if (!w) continue; const dx = c.x - w[0], dz = c.z - w[1], d = Math.hypot(dx, dz), m = w[2] + .8;
      if (d < m) {
        const nx = d > .001 ? dx / d : 1, nz = d > .001 ? dz / d : 0; c.x = w[0] + nx * m; c.z = w[1] + nz * m;
        const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= vn * nx; c.vz -= vn * nz; } const kn = c.kx * nx + c.kz * nz; if (kn < 0) { c.kx -= kn * nx; c.kz -= kn * nz; }
      }
    }
    // 卡在幾顆布景的夾縫裡被推來推去：超過 0.4 秒也算困住
    let wedged = false; for (const b of OBS) { const w = obsNow(b); if (w && Math.hypot(c.x - w[0], c.z - w[1]) < w[2] + .75) { wedged = true; break; } }
    if (!wedged || G.phase !== 'play') c.wedgeAt = null; else if (c.wedgeAt == null) c.wedgeAt = G.mt || 0; else if ((G.mt || 0) - c.wedgeAt > .4) { c.ghost = true; c.wedgeAt = null; }
  }

  /* ───────── 角色與回合 ───────── */
  function mkChar(def, human, idx) {
    const c = {
      def, human, idx, x: 0, z: 0, vx: 0, vz: 0, kx: 0, kz: 0, fx: 0, fz: 1, y: 0, vy: 0, face: G.maxf || MAXF, energy: 0, alive: true, fall: false,
      cd: { atk: 0, dash: 0 }, ko: 0, ults: 0, live: 0, ack: 0, hitBy: null, hitT: -9, inv: 0, dashT: 0, dashX: 0, dashZ: 1, lastDash: -9, cast: 0, st: {}, score: 0, jump: 0, deadT: 0,
      own: -1, team: -1, pname: '', input: { mx: 0, mz: 0, ax: 0, az: 0, atk: false, dash: false, ult: false }, ai: { t: Math.random() * .3, skill: rnd(.45, 1), strafe: Math.random() < .5 ? 1 : -1 }, walk: 0, ctl: human && !o.bot ? 'human' : 'ai'
    };
    STK.forEach(k => c.st[k] = 0);
    if (o.made) o.made(c);
    return c;
  }
  // list：[{ def, human, own, name, ctl }]，依各角色的主場區排好位置
  function newMatch(list) {
    G.chars = list.slice().sort((a, b) => a.def.zone - b.def.zone).map((e, i) => {
      const c = mkChar(e.def, !!e.human, i); c.own = e.own ?? -1; c.pname = e.name || ''; if (e.ctl) c.ctl = e.ctl; if (e.team === 0 || e.team === 1) c.team = e.team; return c;
    });
    G.me = G.chars.find(c => c.human) || null; G.round = 0; G.mt = 0; G.teams = G.chars.some(c => c.team >= 0) ? 2 : 0;
    return G.chars;
  }
  function startRound() {
    G.round++; G.rt = 0; G.timers = []; G.fields = []; G.centerR = CR0; G.projs = []; G.warnTxt = ''; G.items = []; G.itemT = 7;
    for (const z of zones) { z.state = 'ok'; z.sinkT = 0; z.warnT = 0; }
    G.finalShown = false;
    G.sinkOrder = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - .5); G.sinkIdx = 0; G.nextWarn = 25; G.finalAt = 25 + 11 * 5 + 3;
    for (const c of G.chars) {
      const d = c.def, a = ZANG[d.zone] * Math.PI / 180;
      c.x = d.zone === 0 ? 0 : Math.cos(a) * 9.5 * S; c.z = d.zone === 0 ? 1.5 : -Math.sin(a) * 9.5 * S;
      const keep = P.keepUlt && (o.online || (c.alive && !G.demo)); if (!keep) c.energy = 0;   // 角色包有 keepUlt 時大招能量跨回合保留（新的一場 newMatch 才歸零）：連線比賽一律保留；單機只有上一回合沒死（社死、掉海）的人保留，死了歸零（v261214.95）；示範畫面照舊歸零
      c.vx = c.vz = c.kx = c.kz = 0; c.y = 0; c.vy = 0; c.fall = false; c.hitBy = null; c.alive = true; c.face = G.maxf || MAXF;   // G.maxf：開場選的 3 或 5 點面子
      if (G.teams) { const mates = G.chars.filter(e => e.team === c.team), k = mates.indexOf(c), a2 = ((c.team ? -90 : 90) + (k - (mates.length - 1) / 2) * 34) * Math.PI / 180; c.x = Math.cos(a2) * 9.5 * S; c.z = -Math.sin(a2) * 9.5 * S; }   // 團隊：同隊站同一邊，兩隊面對面
      solid(c); solid(c); solid(c);
      c.fx = -c.x * .1; c.fz = -c.z * .1; const l = Math.hypot(c.fx, c.fz) || 1; c.fx /= l; c.fz /= l;
      c.cd.atk = 0; c.cd.dash = 0; c.inv = 0; c.dashT = 0; c.cast = 0; c.jump = 0; c.deadT = 0; c.lastDash = -9; STK.forEach(k => c.st[k] = 0);
      c.input.mx = c.input.mz = c.input.ax = c.input.az = 0; c.input.atk = c.input.dash = c.input.ult = false;
    }
    G.phase = 'count'; G.cnt = 3.2;
    if (o.round) o.round();
    hud();
  }

  /* ───────── 戰鬥 ───────── */
  const foes = c => G.chars.filter(e => e !== c && e.alive && !(G.teams && e.team === c.team));   // 團隊模式：隊友打不到
  function nearest(c, maxD = 99) { let b = null, bd = maxD; for (const e of foes(c)) { const d = Math.hypot(e.x - c.x, e.z - c.z); if (d < bd) { bd = d; b = e; } } return b; }
  function aim(c, range) {
    let best = null, bd = 1e9;
    for (const e of foes(c)) {
      const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz); if (d > range + 1 || d < .01) continue;
      const dot = (dx * c.fx + dz * c.fz) / d; if (dot < .75) continue;
      if (d < bd) { bd = d; best = e; }
    }
    if (best && !c.aimHeld) { const dx = best.x - c.x, dz = best.z - c.z, d = Math.hypot(dx, dz); c.fx = dx / d; c.fz = dz / d; }   // 玩家自己按住按鍵拖曳瞄準時，不自動轉向最近的人
    return best;
  }
  function hurt(t, dmg, src, h = {}) {
    if (!t.alive || G.phase !== 'play') return false;
    if (G.teams && src && src !== t && src.team === t.team) return false;
    if (t.dashT > 0) { pop('閃!', t.x, t.z, '#9ff'); return false; }
    if (t.inv > 0 && !h.unblock && !(own && own === src)) return false;   // 大招（own 是出招的人）無視被打後的無敵時間，不然剛打完普攻接大招會整招落空
    if (P.guard && !P.guard(t, src, h, K)) return false;   // 角色包自己的防禦（例如舉盾擋下、蓄力不被擊退）
    if (o.god && t.human) dmg = 0;
    if (t.st.fear > 0) dmg *= 2;
    if (dmg > 0) { t.inv = 1.3; t.face -= dmg; pop('-' + dmg, t.x, t.z, '#ff6b7a'); burst(t.x, t.z, t.def.color, 7); ringFx(t.x, t.z, .4, 1.6, 0xffffff, .25, 1); sfx('hit'); shk(.5, t); emit('h', t.idx, src ? src.idx : -1, dmg); }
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
    G.projs.push({ id: G.pid = (G.pid || 0) + 1, col: p.col, size: p.size, len: p.len || 0, x: c.x + c.fx * 1.1, z: c.z + c.fz * 1.1, dx: c.fx, dz: c.fz, sp: p.speed, life: p.life, r: p.r, owner: c, ult: own === c, onHit: p.onHit, pierce: !!p.pierce });
  }
  function doAttack(c) {
    const d = c.def; c.cd.atk = d.acd * 1.3; aim(c, d.range); sfx('atk', c.idx);
    P.attack(c, K);
  }
  // 會移動的判定範圍（醬油海嘯往外擴、長輩海嘯橫掃）：畫面那邊另外演，時間軸一樣
  function field(life, upd) { const f = { life, max: life, upd, own }; G.fields.push(f); return f; }
  // 角色包的招式能用的工具
  const K = { G, S, HEXV, R2, rnd, emit, ringFx, discFx, beamFx, burst, pop, say, sfx, shk, after, field, hurt, proj, aim, nearest, foes, ground, solid };
  function doUlt(c) {
    const d = c.def, es = foes(c); if (!es.length) return;
    c.energy = 0; c.cast = .9; G.ults = (G.ults || 0) + 1; c.ults++; say(d.shout, d.color); sfx('ult', c.idx); shk(1); pop(d.ult, c.x, c.z, '#ff5ad2', 2.6);
    own = c; P.ult(c, es, K); own = null;
  }

  /* ───────── 元氣包：場上隨機掉落，走過去就撿（♥ 補一點血量、⚡ 大招能量 +50）───────── */
  let itemN = 0;
  function itemSpot() {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * APO * .9, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const zi = zoneAt(x, z); if (!ground(x, z) || (zi && zones[zi].state !== 'ok') || (zi === 0 && Math.hypot(x, z) > G.centerR - 1)) continue;
      if (OBS.some(b => { const w = obsNow(b); return w && Math.hypot(x - w[0], z - w[1]) < w[2] + 1.3; })) continue;
      if (G.chars.some(c => c.alive && Math.hypot(c.x - x, c.z - z) < 2.5) || G.items.some(i => Math.hypot(i.x - x, i.z - z) < 4)) continue;
      return [x, z];
    }
    return null;
  }
  function itemTick(dt) {
    if (G.mvd) return; G.items = G.items || [];
    if ((G.itemT -= dt) <= 0) { G.itemT = rnd(7, 11); if (G.items.length < 2) { const p = itemSpot(); if (p) { const k = Math.random() < .5 ? 0 : 1; G.items.push({ id: ++itemN, k, x: R2(p[0]), z: R2(p[1]), life: 20 }); ringFx(p[0], p[1], .3, 1.8, k ? 0xffd24a : 0xff6b8a, .5, .2); } } }
    for (let i = G.items.length - 1; i >= 0; i--) {
      const it = G.items[i]; it.life -= dt;
      if (it.life <= 0 || !ground(it.x, it.z)) { G.items.splice(i, 1); continue; }
      const c = G.chars.find(c => c.alive && !c.fall && Math.hypot(c.x - it.x, c.z - it.z) < 1.25); if (!c) continue;
      if (it.k === 0) { c.face = Math.min(G.maxf || MAXF, c.face + 1); pop('+1 ♥', c.x, c.z, '#ff8fa8', 2.6); }
      else { c.energy = Math.min(100, c.energy + 50); pop('+50 ⚡', c.x, c.z, '#ffd24a', 2.6); }
      ringFx(it.x, it.z, .3, 2, it.k ? 0xffd24a : 0xff6b8a, .4, 1); burst(it.x, it.z, it.k ? 0xffd24a : 0xff8fa8, 8, 1.2, 5); sfx('pick', c.idx); emit('i', c.idx, it.k);
      G.items.splice(i, 1); hud();
    }
  }

  /* ───────── 下沉 ───────── */
  function sinkTick(dt) {
    const rt = G.rt;
    if (!G.train && G.sinkIdx < 6 && rt >= G.nextWarn) {   // G.train：練功坊，島不會沉
      const zi = G.sinkOrder[G.sinkIdx++], z = zones[zi]; z.state = 'warn'; z.warnT = 3; G.nextWarn += 11;
      G.warnTxt = '⚠️ ' + P.zoneName[zi] + ' 即將下沉！'; sfx('warn');
      after(3, () => { z.state = 'sunk'; z.sinkT = 0; sfx('sink'); shk(.8); G.warnTxt = ''; });
    }
    for (let i = 1; i <= 6; i++) { const z = zones[i]; if (z.state === 'warn') z.warnT -= dt; if (z.state === 'sunk') { z.sinkT += dt; if (z.sinkT > 1.5) z.state = 'gone'; } }
    if (G.sinkIdx >= 6 && zones.slice(1).every(z => z.state === 'sunk' || z.state === 'gone') && rt > G.finalAt - 3) {
      G.centerR = Math.max(1.8 * S, CR0 - (rt - (G.finalAt - 3)) * .3);
      if (!G.finalShown) { G.finalShown = true; big(P.finalText, 1800); }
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
      c.cd.dash = 4; c.dashT = .2; c.lastDash = G.rt; sfx('dash', c.idx);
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
    const al = Math.hypot(inp.ax || 0, inp.az || 0); c.aimHeld = al > .3 && !hard && st.guilt <= 0;   // 攻擊鍵／大招鍵按住拖曳＝瞄準：臉朝拖的方向（蓋過走路方向）
    if (c.aimHeld) { c.fx = inp.ax / al; c.fz = inp.az / al; }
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
  // 找路：島切成小格，從目標往外算步數，角色順著步數變少的方向走（只在看不到目標時用）
  const GS = .5, GN = Math.ceil(APO * 2 / GS) + 1; let gKey = '', gFree = null, gComp = null, gMain = -1, gSize = [];
  const gIdx = (x, z) => { const i = Math.round((x + APO) / GS), j = Math.round((z + APO) / GS); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };
  function freeGrid() {
    const key = zones.map(z => z.state).join() + '|' + Math.round(G.centerR); if (key === gKey) return gFree;
    const f = new Uint8Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) f[j * GN + i] = ground(-APO + i * GS, -APO + j * GS) ? 1 : 0;
    for (const b of OBS) { const w = obsNow(b); if (!w) continue; const R = w[2] + .85, i0 = Math.max(0, Math.floor((w[0] - R + APO) / GS)), i1 = Math.min(GN - 1, Math.ceil((w[0] + R + APO) / GS)), j0 = Math.max(0, Math.floor((w[1] - R + APO) / GS)), j1 = Math.min(GN - 1, Math.ceil((w[1] + R + APO) / GS));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(-APO + i * GS - w[0], -APO + j * GS - w[1]) < R) f[j * GN + i] = 0; }
    // 分群：最大的一群是主要區域，其他小群是被布景圍住的口袋
    const cp = new Int32Array(GN * GN).fill(-1), q = new Int32Array(GN * GN); let id = 0, best = 0; gMain = -1; gSize = [];
    for (let k0 = 0; k0 < GN * GN; k0++) { if (!f[k0] || cp[k0] >= 0) continue; let h = 0, n = 0; q[n++] = k0; cp[k0] = id;
      while (h < n) { const k = q[h++], i = k % GN, j = (k - i) / GN; for (const [di, dj] of NB4) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GN || b >= GN) continue; const m = b * GN + a; if (f[m] && cp[m] < 0) { cp[m] = id; q[n++] = m; } } }
      gSize.push(n); if (n > best) { best = n; gMain = id; } id++; }
    gKey = key; gFree = f; gComp = cp; return f;
  }
  const NB4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const isPocket = id => id !== gMain && gSize[id] < 160;   // 小於約 40 平方的封閉小區才算口袋（後期沉島分出來的大塊陸地不算）
  // 被打進出不去的口袋：暫時可以穿過布景走出來，回到主要區域就恢復（布景規則：不能把人困住）
  function pocketCheck(c) {
    if (G.phase !== 'play' || !c.alive || c.fall) { c.ghost = false; return; }
    const f = freeGrid(), k0 = gIdx(c.x, c.z);
    if (k0 >= 0 && f[k0]) { c.ghost = isPocket(gComp[k0]); return; }
    if (c.ghost) return; const k = nearFree(f, c.x, c.z); if (k >= 0 && isPocket(gComp[k])) c.ghost = true;
  }
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function nearFree(f, x, z) { const c = gIdx(x, z); if (c >= 0 && f[c]) return c; let best = -1, bd = 9; const i0 = Math.round((x + APO) / GS), j0 = Math.round((z + APO) / GS);
    for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= GN || j >= GN || !f[j * GN + i]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = j * GN + i; } } return best; }
  function pathDir(c, t) {
    const f = freeGrid(), s = nearFree(f, c.x, c.z), g = nearFree(f, t.x, t.z); if (s < 0 || g < 0) return null;
    const dist = new Int16Array(GN * GN).fill(-1), q = new Int32Array(GN * GN); let h = 0, n = 0; dist[g] = 0; q[n++] = g;
    while (h < n && dist[s] < 0) { const k = q[h++], i = k % GN, j = (k - i) / GN;
      for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GN || b >= GN) continue; const m = b * GN + a; if (!f[m] || dist[m] >= 0) continue;
        if (di && dj && (!f[j * GN + a] || !f[b * GN + i])) continue; dist[m] = dist[k] + 1; q[n++] = m; } }
    if (dist[s] < 0) return null;
    let k = s; for (let st = 0; st < 3 && dist[k] > 0; st++) { const i = k % GN, j = (k - i) / GN; let nk = k;
      for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GN || b >= GN) continue; const m = b * GN + a; if (dist[m] >= 0 && dist[m] < dist[nk]) nk = m; } if (nk === k) break; k = nk; }
    const i = k % GN, j = (k - i) / GN, dx = -APO + i * GS - c.x, dz = -APO + j * GS - c.z, l = Math.hypot(dx, dz); return l > .05 ? [dx / l, dz / l] : null;
  }
  // 往 (dx,dz) 走 len 格會不會撞到布景（AI 繞路用）
  function blocked(x, z, dx, dz, len) {
    for (const b of OBS) { const w = obsNow(b); if (!w || Math.hypot(x - w[0], z - w[1]) > len + w[2] + 1) continue;
      for (let s = .6; s <= len; s += .6) if (Math.hypot(x + dx * s - w[0], z + dz * s - w[1]) < w[2] + .9) return true; }
    return false;
  }
  function think(c, dt) {
    const a = c.ai, inp = c.input; a.t -= dt; if (a.t > 0) return; a.t = (.2 - a.skill * .1) + Math.random() * .08;
    inp.atk = false; inp.mx = inp.mz = 0; if (!c.alive || G.phase !== 'play') return;
    const t = nearest(c), d = c.def; let mx = 0, mz = 0; a.pathT = 0;
    const myZone = zoneAt(c.x, c.z), zs = zones[myZone];
    const danger = (myZone !== 0 && zs.state !== 'ok') || (G.centerR < CR0 && Math.hypot(c.x, c.z) > G.centerR - 1.6);
    if (t) {
      const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1, nx = dx / dist, nz = dz / dist;
      const hid = dist > 2 && blocked(c.x, c.z, nx, nz, dist - 1);   // 中間有布景擋著：看不到就繼續靠近繞過去
      const pd = hid ? pathDir(c, t) : null;
      if (pd) { mx = pd[0]; mz = pd[1]; a.pathT = 1; } else if (dist > d.pref + 1 || hid) { mx = nx; mz = nz; } else if (dist < d.pref - 1.4 && d.pref > 3) { mx = -nx; mz = -nz; } else { mx = -nz * a.strafe; mz = nx * a.strafe; }
      if (Math.random() < .08) a.strafe *= -1;
      if (dist < d.range + .5) { c.fx = nx; c.fz = nz; if (Math.random() < .25 + a.skill * .45) inp.atk = true; }
      else if (P.aiReach && P.aiReach(c, dist)) inp.atk = true;
      if (c.energy >= 100 && dist < 13 && Math.random() < .5 + a.skill * .4) inp.ult = true;
      if (dist < 2.8 && Math.random() < .1 * a.skill && c.cd.dash <= 0) { inp.dash = true; mx = -nx; mz = -nz; }
    }
    // 元氣包：附近有用得到的就過去撿（缺血撿 ♥、大招沒滿撿 ⚡）
    for (const it of G.items || []) { const dx = it.x - c.x, dz = it.z - c.z, dd = Math.hypot(dx, dz) || 1; if (dd < 7 && (it.k ? c.energy < 100 : c.face < (G.maxf || MAXF)) && a.skill > .55) { mx = dx / dd; mz = dz / dd; a.pathT = 0; break; } }
    // 繞路：前方被布景擋住就轉個角度；一秒內幾乎沒前進就換邊繞
    let look = 3; if (t) look = Math.max(.8, Math.min(3, Math.hypot(t.x - c.x, t.z - c.z) - .8));
    const ml = Math.hypot(mx, mz);
    if (ml > .1 && !a.pathT && !c.ghost) {
      if (!a.side) a.side = Math.random() < .5 ? 1 : -1;
      if (!(Math.abs((G.mt || 0) - a.sT) < 1)) { if (a.sT != null && Math.hypot(c.x - a.sx, c.z - a.sz) < .5) a.side *= -1; a.sx = c.x; a.sz = c.z; a.sT = G.mt || 0; }
      const ux = mx / ml, uz = mz / ml;
      if (blocked(c.x, c.z, ux, uz, look)) {
        found: for (const deg of [30, 60, 90, 120, 150]) for (const sg of [a.side, -a.side]) {
          const r = deg * sg * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), rx = ux * cs - uz * sn, rz = ux * sn + uz * cs;
          if (!blocked(c.x, c.z, rx, rz, Math.min(look, 2)) && ground(c.x + rx * 1.8, c.z + rz * 1.8)) { mx = rx * ml; mz = rz * ml; a.side = sg; break found; }
        }
      }
    }
    const px = c.x + mx * 1.8, pz = c.z + mz * 1.8;
    if (danger || !ground(px, pz)) { const l = Math.hypot(c.x, c.z) || 1; mx = -c.x / l * 1.2 + mx * .2; mz = -c.z / l * 1.2 + mz * .2; if (danger && c.cd.dash <= 0 && zs.state === 'warn' && zs.warnT < 1 && Math.random() < .5) inp.dash = true; }
    inp.mx = mx; inp.mz = mz;
  }

  /* ───────── 主更新 ───────── */
  function step(dt) {
    for (let i = G.timers.length - 1; i >= 0; i--) { const tm = G.timers[i]; tm.t -= dt; if (tm.t <= 0) { G.timers.splice(i, 1); own = tm.own; tm.fn(); own = null; } }
    G.rt += dt; sinkTick(dt); itemTick(dt); G.mt = (G.mt || 0) + dt;   // mt：整場比賽打了多久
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
      if (!gone) for (const e of G.chars) if (e !== p.owner && e.alive && !(G.teams && p.owner && e.team === p.owner.team) && Math.hypot(e.x - p.x, e.z - p.z) < p.r + .65) { if (e.dashT > 0) continue;
        if (e.block > G.rt && !p.ult && -(p.dx * e.fx + p.dz * e.fz) > .3) { pop('擋！', e.x, e.z, '#cfe0ff', 2.4); ringFx(R2(p.x), R2(p.z), .3, 1.6, 0xcfe0ff, .35, 1); sfx('clang'); gone = true; break; }   // 盾擊舉起的盾：正面飛來的普攻（氣功波、鼻毛等）整顆擋掉，不會穿過去打到後面的人
        if (p.pierce) { p.hit = p.hit || new Set(); if (!p.hit.has(e)) { p.hit.add(e); own = p.ult ? p.owner : null; p.onHit(e); own = null; } continue; } own = p.ult ? p.owner : null; p.onHit(e); own = null; gone = true; break; }   // pierce：穿過去繼續飛，每人只打一次
      if (gone) G.projs.splice(i, 1);
    }
    for (let i = G.fields.length - 1; i >= 0; i--) { const f = G.fields[i]; f.life -= dt; own = f.own; f.upd(Math.min(1, 1 - Math.max(0, f.life) / f.max)); own = null; if (f.life <= 0) G.fields.splice(i, 1); }
    // 回合結束判斷
    const alive = G.chars.filter(c => c.alive);
    if (G.teams) { const ts = new Set(alive.map(c => c.team)); if (!G.train && (ts.size <= 1 || G.rt > 170)) endRound(ts.size === 1 ? alive[0] : null); }
    else if (!G.train && (alive.length <= 1 || G.rt > 170)) endRound(alive.length === 1 ? alive[0] : null);   // 練功坊不分勝負，回合不會結束
  }
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  function endRound(w) {
    if (G.phase !== 'play') return; G.phase = 'end'; G.endT = G.demo ? 1.6 : 3; G.warnTxt = '';
    if (w && G.teams) { const T = TEAM[w.team]; G.chars.forEach(c => { if (c.team === w.team) c.score++; }); G.winTeam = w.team; big(`<span style="color:${T.css}">${T.n}</span> Win!<small>第 ${G.round} 回合</small>`); sfx('win'); }
    else if (w) { w.score++; big(`<span style="color:${hex(w.def.color)}">${w.def.name}</span> Win!<small>第 ${G.round} 回合</small>`); sfx('win'); }
    else big('同歸於盡！<small>這回合沒有人得分</small>');
    hud();
  }
  function afterEnd() {
    if (G.demo) { startRound(); G.cnt = .2; return; }
    const champ = G.chars.find(c => c.score >= (G.win === 3 || G.win === 5 ? G.win : WIN));   // G.win：開打前選的「幾分勝」（3 或 5）
    if (champ && G.teams) { G.phase = 'over'; G.winTeam = champ.team; const T = TEAM[champ.team]; big(`🏆 <span style="color:${T.css}">${T.n}</span> 贏得比賽！`); if (o.over) o.over(champ); }
    else if (champ) { G.phase = 'over'; big(`🏆 <span style="color:${hex(champ.def.color)}">${champ.def.name}</span> 贏得比賽！`); if (o.over) o.over(champ); }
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
      ids: G.chars.map(c => c.def.id).join(','), tm: G.teams ? G.chars.map(c => c.team) : 0, own: G.chars.map(c => c.own), nm: G.chars.map(c => c.pname), ak: G.chars.map(c => c.ack || 0),
      c: G.chars.map(c => [R2(c.x), R2(c.z), R2(c.y), R2(c.fx), R2(c.fz), R2(c.vx + c.kx), R2(c.vz + c.kz), c.face, Math.round(c.energy), c.alive ? 1 : 0, c.fall ? 1 : 0, R2(c.inv), R2(c.jump), R2(c.cast), c.score, R2(c.deadT), R2(c.dashT), ...STK.map(k => R2(c.st[k])), c.ko, c.ults, Math.round(c.live)]),
      it: (G.items || []).flatMap(i => [i.id, i.k, i.x, i.z]),
      p: G.projs.flatMap(p => [p.id, R2(p.x), R2(p.z), R2(p.dx), R2(p.dz), p.sp, p.col, p.size, p.len]), e: ev || [] };
  }
  return { ground, obsNow, solid, mkChar, newMatch, startRound, tick, snapshot, OBS };
}
