/* 同心島・薪火相傳｜電腦燈靈（電腦補位）
   一個人玩的時候，主畫面補上電腦燈靈，陪你做需要兩個人以上的事：
   第一關當墊腳的人、第二關一起推石頭、第三關接你傳的燈、第四關站到另一邊的秤盤、第五關陪你上船。
   電腦燈靈頭上會冒一句提示，告訴真人下一步要做什麼。
   用法：const H = createHelpers(G)；每拍 H.step(dt) 之後再 G.step(dt)。玩家物件 p.bot = true 的才由電腦控制。 */
import { BTN, LEVELS } from './coop.js';

const cx = (p) => p.x + p.w / 2;

export function createHelpers(G) {
  const mem = new Map();
  const M = (p) => { if (!mem.has(p.id)) mem.set(p.id, { stuck: 0, lastX: p.x, jt: 0, aT: 0, gy: p.y }); return mem.get(p.id); };
  let out = new Map(), waitT = 0;
  const press = (p, b) => out.set(p.id, (out.get(p.id) || 0) | b);
  // 走到某個位置；被擋住（例如前面站著別人）就跳過去
  const walkTo = (p, x, tol = 0.15) => {
    const d = x - cx(p), m = M(p);
    if (Math.abs(d) <= tol) { m.wstuck = 0; return true; }
    press(p, d > 0 ? BTN.R : BTN.L);
    if (m.wjt > 0) { press(p, BTN.J); m.wjt -= 1 / 60; return false; }
    if (p.ground && Math.abs(p.x - m.lastX) < 0.002) m.wstuck = (m.wstuck || 0) + 1 / 60; else m.wstuck = 0;
    if (m.wstuck > 0.15) { m.wjt = 0.3; m.wstuck = 0; }
    return false;
  };
  // 往右走，被擋住就跳（台階、別人的頭）
  const climbRight = (p, dt) => {
    const m = M(p); press(p, BTN.R);
    if (m.jt > 0) { press(p, BTN.J); m.jt -= dt; m.stuck = 0; return; }
    if (p.ground && Math.abs(p.x - m.lastX) < 0.002) m.stuck += dt; else m.stuck = 0;
    if (m.stuck > 0.1) { m.jt = 0.35; m.stuck = 0; }
  };
  const tapA = (p) => { const m = M(p); if (m.aT <= 0) { press(p, BTN.A); m.aT = 0.3; } };
  const gyOf = (p) => (p.ground ? p.y : M(p).gy ?? p.y);

  const bots = () => G.players.filter((p) => p.bot);
  const humans = () => G.players.filter((p) => !p.bot);
  const holder = () => G.players.find((p) => p.lamp) || null;
  const say = (p, t) => { G.hints[p.id] = t; };

  /* 心燈沒人拿：真人不在旁邊時，離燈最近的電腦去拿 */
  function fetchLamp(list) {
    const l = G.lamp; if (!l || l.holder != null || l.gone) return null;
    const lx = l.x + l.w / 2;
    // 真人站在燈旁邊，先讓真人拿；站了 2 秒都沒拿，電腦就去拿
    if (humans().some((h) => Math.abs(cx(h) - lx) < 2.5)) { waitT += 1 / 60; if (waitT < 2) return null; } else waitT = 0;
    const b = [...list].sort((a, c) => Math.abs(cx(a) - lx) - Math.abs(cx(c) - lx))[0];
    if (!b) return null;
    if (walkTo(b, lx, 0.4) && b.ground) tapA(b);
    say(b, '我去拿心燈');
    return b;
  }

  /* 接力往右：拿燈的電腦被擋住就傳給上面的人；沒拿燈的電腦比拿燈的人高一階就停下來等著接 */
  function relay(b, dt) {
    const h = holder();
    if (G.doorOpen) { climbRight(b, dt); say(b, '門開了，一起進門！'); return; }
    if (G.call && G.call.to === b.id && h) { if (b.y > h.y - 0.5) climbRight(b, dt); else walkTo(b, cx(h) + 1.2, 0.3); say(b, '來了！我去接燈'); return; }   // 被叫去接燈：比拿燈的人低就往上爬，高就走回去
    if (b.lamp) {
      const m = M(b);
      const up = G.players.some((q) => q !== b && q.y < b.y - 1 && Math.hypot(q.x - b.x, q.y - b.y) < 3.1);
      if (up && b.ground && m.stuck > 0.06) { tapA(b); return; }
      climbRight(b, dt);
      // 一秒多都沒往前：拿著燈跳不上去，請真人回來接
      if (m.px === undefined || cx(b) > m.px + 0.3) { m.px = cx(b); m.pt = 0; } else m.pt += dt;
      if (m.pt > 2.5 && !up && !G.call) tapA(b);   // 按「拿燈傳燈」叫人回來
      say(b, m.pt > 1.2 && !up ? '我拿著燈跳不上去，回來接燈！' : ''); return;
    }
    const l = G.lamp;
    if (!h && l && !l.gone) { walkTo(b, l.x + 2.4, 0.6); say(b, ''); return; }   // 心燈掉在後面：大家不要往前跑，回到燈旁邊
    if (h && b.ground && b.y < gyOf(h) - 1.5 && cx(b) > cx(h)) {   // 比拿燈的人高一階以上：不再往上爬，站到他斜上方等著接燈
      if (Math.hypot(h.x - b.x, h.y - b.y) < 3.0) { walkTo(b, cx(b)); say(b, h.bot ? '' : '按「傳燈」把燈給我'); }
      else { walkTo(b, cx(h) + 1.4, 0.3); say(b, ''); }
      return;
    }
    // 拿燈的人落後太多：先等一下（不要一直往前跑）
    if (h && cx(b) - cx(h) > 6 && b.ground) { walkTo(b, cx(b)); say(b, h.bot ? '' : '我在前面等你'); return; }
    climbRight(b, dt); say(b, '');
  }

  const LV = {
    ladder(bs, dt) {
      if (G.ladderOn) { bs.forEach((b) => relay(b, dt)); return; }
      const hs = humans(), base = bs[0], climber = bs.length > 1 ? bs[1] : null;
      // 牆邊當墊腳：x≈21.5（牆在 22）
      walkTo(base, 21.5, 0.12);
      const hl = hs.find((q) => q.lamp);
      say(base, hl ? '先把燈傳給我，再踩我的頭跳上去' : '站到我頭上，跳上牆踩開關！');
      if (climber) {   // 兩隻以上電腦：第二隻自己爬上去踩開關
        if (climber.ground && climber.y < 9) { walkTo(climber, 25.6, 0.2); say(climber, '我去踩開關'); }
        else if (!climber.ground && climber.y < 10.3) press(climber, BTN.R | BTN.J);
        else if (climber.ground && climber.ground.kind === 'player') climbRight(climber, dt);
        else if (Math.abs(cx(base) - 21.5) > 0.2) walkTo(climber, 17);
        else if (cx(climber) < 19.4) walkTo(climber, 19.6);
        else press(climber, BTN.R | BTN.J);
      }
      for (const b of bs.slice(2)) { walkTo(b, 15 + bs.indexOf(b) * 0.9); say(b, ''); }
    },
    boulder(bs, dt) {
      const bo = G.L.boulders[0];
      if (!bo || bo.x >= 20.95) { bs.forEach((b) => relay(b, dt)); return; }
      for (const b of bs) {
        if (cx(b) > bo.x + 1) { relay(b, dt); continue; }   // 已經在石頭另一邊的不回頭
        press(b, BTN.R);   // 站到石頭左邊，往右推（連在一起推的人都算）
        say(b, bo.pushers >= bo.need ? '推得動了！' : `還差 ${bo.need - bo.pushers} 人，一起推！`);
      }
    },
    relay(bs, dt) { bs.forEach((b) => relay(b, dt)); },
    balance(bs, dt) {
      if (G.gateOpen) { bs.forEach((b) => relay(b, dt)); return; }
      const L = G.L, onZone = (p, z) => p.ground && z.some((t) => cx(p) >= t.x && cx(p) <= t.x + 1);
      const hs = humans();
      const hl = hs.filter((h) => onZone(h, L.panL)).length, hr = hs.filter((h) => onZone(h, L.panR)).length;
      // 先補輕的那一邊，剩下的兩邊各一隻；落單的站中間。真人都還沒站上去：電腦站右邊，請真人站左邊
      let need = hl - hr, li = 0, ri = 0;
      const plan = bs.map(() => 'mid');
      if (hl === 0 && hr === 0) { plan[0] = 'R'; need = 0; for (let i = 1; i + 1 < bs.length; i += 2) { plan[i] = 'L'; plan[i + 1] = 'R'; } }
      else {
        let i = 0;
        for (; i < bs.length && need !== 0; i++) { plan[i] = need > 0 ? 'R' : 'L'; need += need > 0 ? -1 : 1; }
        for (; i + 1 < bs.length; i += 2) { plan[i] = 'L'; plan[i + 1] = 'R'; }
      }
      bs.forEach((b, i) => {
        if (plan[i] === 'L') { walkTo(b, 9.4 - 0.9 * li++, 0.12); }   // 左盤從右邊排起，左邊留給真人
        else if (plan[i] === 'R') { walkTo(b, 16.4 - 0.9 * ri++, 0.12); }
        else walkTo(b, 11.3, 0.15);
        const tl = hl + plan.filter((v) => v === 'L').length, tr = hr + plan.filter((v) => v === 'R').length;
        const hint = hl === 0 && hr === 0 ? '你站左邊的秤盤，我站右邊' : tl === tr ? '兩邊一樣多，站好別動' : tl > tr ? `再 ${Math.ceil((tl - tr) / 2)} 位到右邊的秤盤` : `再 ${Math.ceil((tr - tl) / 2)} 位到左邊的秤盤`;
        say(b, i === 0 ? hint : '');
      });
    },
    boat(bs, dt) {
      const bt = G.L.boat;
      if (!bt || bt.x >= bt.x1) { bs.forEach((b) => relay(b, dt)); return; }
      // 電腦從船頭（右邊）往後排；第 5 隻以後站到第 1 隻頭上
      bs.forEach((b, i) => {
        if (i < 4) walkTo(b, bt.x + bt.w - 0.5 - i * 0.95, 0.1);
        else { const top = bs[0]; if (b.ground && b.ground.kind === 'player') walkTo(b, cx(top), 0.1); else if (walkTo(b, cx(bs[Math.min(3, bs.length - 1)]) - 1.1, 0.2)) press(b, BTN.J | BTN.R); }
        say(b, i === 0 ? (humans().every((h) => h.ground && (h.ground.kind === 'boat' || h.ground.kind === 'player')) ? '大家都上船了，出發！' : '大家都上船，船才會開') : '');
      });
    },
  };

  return {
    step(dt) {
      out = new Map();
      if (!G.hints) G.hints = {};
      const bs = bots(); if (!bs.length || !G.L || G.phase !== 'play') { for (const b of bs) G.setInput(b.id, 0); return; }
      for (const b of bs) { const m = M(b); m.aT -= dt; }
      const f = fetchLamp(bs);
      const rest = bs.filter((b) => b !== f);
      if (rest.length) (LV[LEVELS[G.level].key] || LV.relay)(rest, dt);
      for (const b of bs) { G.setInput(b.id, out.get(b.id) || 0); const m = M(b); m.lastX = b.x; if (b.ground) m.gy = b.y; }
    },
    forget(id) { mem.delete(id); if (G.hints) delete G.hints[id]; },
  };
}
