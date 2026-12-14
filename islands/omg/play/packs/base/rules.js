/* 角色包：基本款
   七個角色的名單、各區名稱、普攻與大招的規則、島上布景的碰撞資料。
   畫面（人偶、布景、特效）在同資料夾的 look.js；共用的本體在 ../../sim.js */

const ROSTER = [
  { id: 'fist',   name: '熱血拳士', color: 0xe8453c, zone: 0, atk: '氣功波',   ult: '升空無敵斬', shout: '升空無敵斬！！', spd: 5.5, range: 9,   pref: 6.5, acd: .9 },
  { id: 'ninja',  name: '影忍',     color: 0x5b5a8a, zone: 1, atk: '突刺',     ult: '瞬移斬',     shout: '影分身・瞬移斬！', spd: 6.3, range: 3.4, pref: 2.2, acd: .8 },
  { id: 'brute',  name: '鐵拳大力士', color: 0xe0962a, zone: 2, atk: '霸體重拳', ult: '地極波',     shout: '地極波！！！',   spd: 4.6, range: 2.8, pref: 1.9, acd: 1.5 },
  { id: 'ice',    name: '冰晶法師', color: 0x3fb0e0, zone: 3, atk: '冰錐',     ult: '冰凍領域',   shout: '全部給我凍住！', spd: 5.6, range: 7.5, pref: 5.8, acd: 1.3 },
  { id: 'boom',   name: '回力鏢手', color: 0x58b947, zone: 4, atk: '回力鏢',   ult: '巨型回力鏢', shout: '巨型回力鏢～！', spd: 5.5, range: 9,   pref: 6.5,   acd: 1.4 },
  { id: 'shield', name: '盾衛',     color: 0x6f86b0, zone: 5, atk: '盾擊',     ult: '引力黑洞',   shout: '通通吸過來！！', spd: 5.2, range: 2.9, pref: 2.1, acd: 1.1 },
  { id: 'fire',   name: '炎拳',     color: 0xff6a1a, zone: 6, atk: '火焰拳',   ult: '烈焰大波',   shout: '燒起來吧！！！', spd: 5.4, range: 4.5, pref: 2,   acd: 1.2 },
];
const ZONE_NAME = ['熱血拳士的道場擂台', '影忍的竹林', '大力士的摔角場', '冰法師的冰原', '回力鏢手的大草原', '盾衛的城堡', '炎拳的火山口'];

// 回力鏢的飛行路線（規則和畫面共用同一條）：k 從 0 到 1，飛出去 L 再繞回出手的位置
export function boomPath(x, z, fx, fz, L, k) {
  const a = k * Math.PI * 2, f = L * (1 - Math.cos(a)) / 2, s = Math.sin(a) * 1.8;
  return [x + fx * f - fz * s, z + fz * f + fx * s];
}
// 巨型回力鏢：繞著出手位置前方畫一大圈
export function bigBoomPath(x, z, fx, fz, R, k) {
  const a = k * Math.PI * 2, cx = x + fx * R, cz = z + fz * R, sx = -fx, sz = -fz;   // 從出手者身上出發，繞圈回來
  const ca = Math.cos(a), sa = Math.sin(a);
  return [cx + (sx * ca - sz * sa) * R, cz + (sz * ca + sx * sa) * R];
}
// 角色背後：e 背對 c 的程度（> 0.3 算從背後打）
const behind = (c, e) => { const dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 1; return -(dx * e.fx + dz * e.fz) / d; };
// 在 c 前方 (along, side) 範圍內的敵人
const inFront = (c, es, L, w) => es.filter(e => { const dx = e.x - c.x, dz = e.z - c.z, along = dx * c.fx + dz * c.fz, side = Math.abs(dx * c.fz - dz * c.fx); return along > -.3 && along < L && side < w; });

export default {
  id: 'base',
  keepUlt: true,   // 大招能量跨回合保留，不會因為進下一回合就歸零：多人連線一律保留；單機只有那回合沒倒下才保留（v261214.95）
  roster: ROSTER,
  zoneName: ZONE_NAME,
  finalText: '擂台決戰！<small>地面越來越小</small>',
  // 普攻（冷卻、自動瞄準已經由本體做好）
  attack(c, K) {
    const { G, R2, emit, ringFx, discFx, burst, pop, after, field, hurt, proj, foes, ground } = K, d = c.def, id = d.id;
    emit('an', c.idx, 0);   // 畫面：出招姿勢＋張嘴大吼
    if (id === 'fist') {   // 氣功波：拉長的藍色氣功彈，射程遠，會穿過去打中後面的人
      proj(c, { pierce: true, speed: 19, life: .55, r: .95, size: .42, len: 1.7, col: 0x5cc8ff, onHit: (t) => { if (hurt(t, 1, c, { st: { stun: .35 }, kx: c.fx * 7, kz: c.fz * 7 })) ringFx(t.x, t.z, .5, 2.4, 0x7fd8ff, .35, 1.2); } });
      pop('氣功波！', c.x, c.z, '#bff0ff', 2.3);
    }
    if (id === 'ninja') {   // 突刺：往前衝一小段砍一刀，從背後砍中傷害加倍
      c.kx += c.fx * 15; c.kz += c.fz * 15; emit('ns', R2(c.x), R2(c.z), R2(c.fx), R2(c.fz), c.idx);
      after(.12, () => { if (!c.alive) return; for (const e of inFront(c, foes(c), 2.2, 1.6)) { const back = behind(c, e) > .7; if (hurt(e, back ? 2 : 1, c, { kx: c.fx * 7, kz: c.fz * 7 }) && back) pop('背刺！', e.x, e.z, '#ff8a95', 2.4); } });
    }
    if (id === 'brute') {   // 霸體重拳：蓄力 0.35 秒（這段時間不會被擊退、不會被暈），再一拳轟飛
      c.armor = G.rt + .55; c.cast = .4; pop('蓄力…', c.x, c.z, '#ffd27a', 2.3);
      after(.35, () => { if (!c.alive) return; c.kx += c.fx * 6; c.kz += c.fz * 6; emit('bh', R2(c.x + c.fx * 1.6), R2(c.z + c.fz * 1.6));
        for (const e of inFront(c, foes(c), d.range + .3, 1.4)) hurt(e, 1, c, { kx: c.fx * 14, kz: c.fz * 14 }); });
    }
    if (id === 'ice') {   // 冰錐：前方一圈落下冰錐，打中的人變慢
      const t = K.aim(c, d.range), dist = t ? Math.min(d.range, Math.hypot(t.x - c.x, t.z - c.z)) : d.range * .7, x = c.x + c.fx * dist, z = c.z + c.fz * dist;
      emit('ic', R2(x), R2(z)); pop('冰錐！', c.x, c.z, '#bff4ff', 2.3);
      after(.3, () => { for (const e of foes(c)) if (Math.hypot(e.x - x, e.z - z) < 2.1) hurt(e, 1, c, { st: { slow: 3 } }); });
    }
    if (id === 'boom') {   // 回力鏢：飛出去再飛回來，去程、回程各能打中一次
      const x = c.x, z = c.z, fx = c.fx, fz = c.fz, L = d.range, T = 1.1, hit = new Map();
      emit('bo', R2(x), R2(z), R2(fx), R2(fz), L, T); pop('回力鏢！', c.x, c.z, '#d6f2c8', 2.3);
      field(T, k => { const [px, pz] = boomPath(x, z, fx, fz, L, k), leg = k < .5 ? 1 : 2;
        for (const e of foes(c)) if (Math.hypot(e.x - px, e.z - pz) < 1.45 && (hit.get(e) || 0) < leg) { hit.set(e, leg); const dx = e.x - px, dz = e.z - pz, l = Math.hypot(dx, dz) || 1; hurt(e, 1, c, { kx: dx / l * 6, kz: dz / l * 6, unblock: leg === 2 }); } });
    }
    if (id === 'shield') {   // 盾擊：舉盾往前撞，之後 1 秒內正面打來的都擋掉
      c.block = G.rt + 1.0; c.kx += c.fx * 9; c.kz += c.fz * 9; emit('sb', R2(c.x), R2(c.z), R2(c.fx), R2(c.fz));
      after(.12, () => { if (!c.alive) return; for (const e of inFront(c, foes(c), d.range, 1.5)) hurt(e, 1, c, { st: { stun: .4 }, kx: c.fx * 10, kz: c.fz * 10 }); });
    }
    if (id === 'fire') {   // 火焰拳：一拳打出 4 團往前推進的火焰，一團比一團遠、一團比一團大；最後一團在地上燒 1.5 秒；火能把冰融掉
      c.kx += c.fx * 5; c.kz += c.fz * 5; const x0 = c.x, z0 = c.z, fx = c.fx, fz = c.fz, burnt = new Set();
      [[1.6, .9], [2.6, 1.05], [3.7, 1.2], [4.9, 1.35]].forEach(([dd, r], i) => after(i * .12, () => {
        const x = x0 + fx * dd, z = z0 + fz * dd; if (!ground(x, z)) return;   // 火只在地上燒，飛出島外的那團就不出現
        emit('fc', R2(x), R2(z), r);
        for (const e of foes(c)) if (!burnt.has(e) && Math.hypot(e.x - x, e.z - z) < r + .3) { burnt.add(e); hurt(e, 1, c, { kx: fx * 8, kz: fz * 8 }); e.st.ice = 0; e.st.slow = 0; }   // 每個人一拳最多被燒一次
        if (i === 3) { emit('ff', R2(x), R2(z), 1.5); field(1.5, () => { for (const e of foes(c)) if (!burnt.has(e) && Math.hypot(e.x - x, e.z - z) < 1.3) { burnt.add(e); hurt(e, 1, c, {}); } }); }
      }));
    }
  },
  // 大招（能量歸零、喊話、音效已經由本體做好）；es：場上其他還活著的人
  ult(c, es, K) {
    const { G, S, R2, emit, ringFx, discFx, burst, pop, shk, after, field, hurt, foes, nearest, ground, solid } = K, d = c.def, id = d.id;
    emit('an', c.idx, 1);   // 畫面：大招姿勢＋張嘴大吼
    if (id === 'fist') {   // 升空無敵斬：往前衝、起跳瞬間無敵，把貼臉的人打上天
      c.inv = Math.max(c.inv, .7); c.cast = .9; c.jump = 1; { const t = nearest(c, 7.5); if (t) { const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1; c.fx = dx / dist; c.fz = dz / dist; } const t2 = t ? Math.hypot(t.x - c.x, t.z - c.z) : 2.5; c.kx += c.fx * Math.max(0, t2 - 1) * 5.5; c.kz += c.fz * Math.max(0, t2 - 1) * 5.5; }   // 衝到最近的人面前
      pop('無敵！', c.x, c.z, '#ffe36b', 2.6);
      after(.2, () => { if (!c.alive) return; emit('fu', R2(c.x), R2(c.z), c.idx); let n = 0;
        // 打上天：被打中的人跟著往上飛（畫面上的高度），地面位置只稍微被推開，落地前都動不了
        for (const e of foes(c)) { const dx = e.x - c.x, dz = e.z - c.z, dist = Math.hypot(dx, dz); if (dist < 3.3 && hurt(e, 2, c, { st: { stun: 1.3 }, kx: dx / (dist || 1) * 3, kz: dz / (dist || 1) * 3, unblock: true })) { e.jump = 1; n++; } }
        if (n) { pop('升空無敵斬！', c.x, c.z, '#ffe36b', 3.4); shk(.6); } });
    }
    if (id === 'ninja') {   // 瞬移斬：目標腳下先亮紅圈，瞬移到他背後連斬，最後一刀擊飛
      const t = nearest(c); if (!t) return;
      emit('nw', R2(t.x), R2(t.z)); pop('鎖定！', t.x, t.z, '#ff8a95', 2.6);
      after(.55, () => {
        if (!c.alive || !t.alive) return;
        const px = t.x - t.fx * 1.3, pz = t.z - t.fz * 1.3; emit('nv', R2(c.x), R2(c.z));
        if (ground(px, pz)) { c.x = px; c.z = pz; solid(c); } c.fx = t.x - c.x; c.fz = t.z - c.z; const l = Math.hypot(c.fx, c.fz) || 1; c.fx /= l; c.fz /= l;
        emit('nv', R2(c.x), R2(c.z)); emit('nk', R2(t.x), R2(t.z));
        after(.4, () => { if (t.alive) { hurt(t, 2, c, { kx: c.fx * 15, kz: c.fz * 15, unblock: true }); shk(1); } });
      });
    }
    if (id === 'brute') {   // 地極波：一拳擊地，新月形能量刃貼地往前竄，打到的人腳下噴出光柱
      const x = c.x, z = c.z, fx = c.fx, fz = c.fz, L = 16 * S, T = 1.1, hit = new Set(); c.cast = .6;
      emit('bw', R2(x), R2(z), R2(fx), R2(fz), R2(L), T); shk(1);
      field(T, k => { const p = k * L; for (const e of foes(c)) { const dx = e.x - x, dz = e.z - z, along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (!hit.has(e) && along > 0 && along < p + .6 && side < 1.8) { hit.add(e); emit('bp', R2(e.x), R2(e.z)); hurt(e, 2, c, { st: { stun: .9 }, kx: fx * 6, kz: fz * 6, unblock: true }); } } });
    }
    if (id === 'ice') {   // 冰凍領域：以自己為中心展開冰陣，範圍內全部凍住 1.4 秒（凍住時不會被擊飛）
      const R = 8 * S; emit('iu', R2(c.x), R2(c.z), R2(R)); c.cast = .6;
      after(.45, () => { for (const e of foes(c)) if (Math.hypot(e.x - c.x, e.z - c.z) < R) { hurt(e, 1, c, { unblock: true }); e.kx = e.kz = 0; e.st.ice = Math.max(e.st.ice, 1.4); pop('凍住！', e.x, e.z, '#bff4ff', 2.4); } });
    }
    if (id === 'boom') {   // 巨型回力鏢：繞著前方一大圈，沿路的人全部打飛
      const x = c.x, z = c.z, fx = c.fx, fz = c.fz, R = 5.5 * S, T = 1.8, hit = new Set();
      emit('bu', R2(x), R2(z), R2(fx), R2(fz), R2(R), T);
      field(T, k => { const [px, pz] = bigBoomPath(x, z, fx, fz, R, k); for (const e of foes(c)) { const dx = e.x - px, dz = e.z - pz, dist = Math.hypot(dx, dz); if (!hit.has(e) && dist < 2) { hit.add(e); const ox = e.x - (x + fx * R), oz = e.z - (z + fz * R), l = Math.hypot(ox, oz) || 1; hurt(e, 2, c, { kx: ox / l * 13, kz: oz / l * 13, unblock: true }); } } });
    }
    if (id === 'shield') {   // 引力黑洞：前方製造黑洞，把附近的人全吸到中心，再一口氣炸開
      let x = c.x + c.fx * 5 * S, z = c.z + c.fz * 5 * S; if (!ground(x, z)) { x = c.x + c.fx * 2; z = c.z + c.fz * 2; }
      const T = 1.7, R = 10 * S; emit('bk', R2(x), R2(z), T);
      field(T, () => { for (const e of foes(c)) { const dx = x - e.x, dz = z - e.z, dist = Math.hypot(dx, dz); if (dist < R && dist > .4 && !(e.st.ice > 0)) { e.kx = dx / dist * Math.min(7, dist * 3); e.kz = dz / dist * Math.min(7, dist * 3); } } });
      after(T, () => { ringFx(x, z, .5, 7, 0xd8b4ff, .5, 1.2); burst(x, z, 0xa070ff, 18, 1.3, 7); shk(1.2);
        for (const e of foes(c)) { const dx = e.x - x, dz = e.z - z, dist = Math.hypot(dx, dz); if (dist < 3.2) hurt(e, 2, c, { kx: dx / (dist || 1) * 13, kz: dz / (dist || 1) * 13, unblock: true }); } });
    }
    if (id === 'fire') {   // 烈焰大波：先讓火焰旋渦捲住全身，再往前炸出扇形烈焰大浪
      c.cast = 1.2; c.inv = Math.max(c.inv, .7); emit('fv', R2(c.x), R2(c.z), c.idx);
      after(.7, () => { if (!c.alive) return; const L = 9 * S; emit('fw', R2(c.x), R2(c.z), R2(c.fx), R2(c.fz), R2(L)); shk(1);
        for (const e of foes(c)) { const dx = e.x - c.x, dz = e.z - c.z, along = dx * c.fx + dz * c.fz, side = Math.abs(dx * c.fz - dz * c.fx); if (along > 0 && along < L && Math.atan2(side, along) < .6) { e.st.ice = 0; hurt(e, 1, c, { kx: c.fx * 18, kz: c.fz * 18, unblock: true }); } } });
    }
  },
  // 被打到之前先問一下角色包：盾衛舉盾時正面擋掉、大力士蓄力時不會被擊退或暈、凍住的人不會被擊飛
  guard(t, src, h, K) {
    const { G, pop } = K;
    if (t.block > G.rt && src && src !== t) { const dx = src.x - t.x, dz = src.z - t.z, d = Math.hypot(dx, dz) || 1; if ((dx * t.fx + dz * t.fz) / d > .3) { pop('擋！', t.x, t.z, '#cfe0ff', 2.4); return false; } }
    if (t.armor > G.rt) { h.kx = h.kz = 0; if (h.st) { h.st = { ...h.st }; delete h.st.stun; } }
    if (t.st.ice > 0) { h.kx = h.kz = 0; }
    return true;
  },
  // 實心物件 [x, z, r, 所在區]：由畫面用 ISLAND_SEED 排出來的布景產生（布景改了要重新產生）
  obs: /*OBS*/[[5.88,5.88,0.72,0],[-5.88,5.88,0.72,0],[-5.88,-5.88,0.72,0],[5.88,-5.88,0.72,0],[2.06,4.41,0.76,0],[2.7,4.73,0.4,0],[-3.4,3.38,1.03,0],[-2.53,3.81,0.54,0],[5.9,-6.53,1.02,0],[6.75,-6.1,0.53,0],[1.28,-2.66,0.99,0],[2.11,-2.24,0.52,0],[7.93,-21.8,1.73,1],[-5.9,-23.68,1.87,1],[6.83,-15.35,1.44,1],[-5.39,-13.35,1.3,1],[-10.6,-18.36,1.58,1],[0.88,-25.18,1.73,1],[3.08,-14.48,0.72,1],[-3.08,-14.48,0.72,1],[-1.76,-21.94,1.1,1],[-0.93,-21.66,0.69,1],[-6.42,-22.96,0.83,1],[-5.8,-22.76,0.52,1],[-2.47,-10.93,0.8,1],[-1.87,-10.73,0.5,1],[-1.67,-13.6,0.76,1],[-1.03,-13.28,0.4,1],[10.48,-22.17,0.83,1],[11.1,-21.96,0.52,1],[1.34,-22.9,0.62,1],[-8,-23.95,0.57,1],[0.08,-22.91,0.85,1],[0.72,-22.7,0.53,1],[0.14,-19.28,0.94,1],[0.85,-19.05,0.59,1],[22.3,-4.74,1.6,2],[15.79,-17.54,1.6,2],[15.96,-1.12,1.28,2],[8.95,-13.26,1.28,2],[21.82,-12.6,0.96,2],[12.22,-14.84,0.77,2],[19.21,-1.86,0.85,2],[19.84,-1.65,0.53,2],[27.6,-0.73,0.8,2],[28.2,-0.53,0.5,2],[16.72,-14.87,0.82,2],[17.41,-14.53,0.43,2],[10.6,-8.27,0.9,2],[11.36,-7.89,0.47,2],[19.84,-6.29,0.8,2],[20.44,-6.09,0.5,2],[21.9,-2.14,0.8,2],[22.5,-1.94,0.5,2],[11.47,-16.54,0.79,2],[12.06,-16.34,0.49,2],[17.44,-4.59,0.81,2],[18.04,-4.39,0.51,2],[21.71,-4.28,0.98,2],[22.44,-4.03,0.61,2],[8.87,-9.63,0.8,2],[9.47,-9.43,0.5,2],[16.39,-18.13,0.7,2],[16.97,-17.84,0.37,2],[15.98,16.54,1.34,3],[23.21,7.54,1.57,3],[9.17,13.6,1.01,3],[17.11,1.8,1.12,3],[9.12,18.69,0.9,3],[22.25,11.83,1.44,3],[19.55,-1.37,1.44,3],[19.15,9.22,1.04,3],[20.03,9.65,0.55,3],[17.59,3.48,1.13,3],[18.54,3.95,0.59,3],[20.64,4.37,0.87,3],[21.29,4.58,0.54,3],[17.05,0,0.8,3],[17.65,0.2,0.5,3],[24.33,6.16,0.97,3],[25.06,6.4,0.61,3],[18.35,15.99,1.04,3],[19.22,16.43,0.54,3],[13.5,15.37,0.73,3],[14.05,15.55,0.46,3],[14.23,7.46,1.09,3],[15.05,7.74,0.68,3],[13.02,20.55,0.73,3],[13.63,20.86,0.38,3],[12.29,8.51,1,3],[13.04,8.76,0.62,3],[-7.29,22.44,1.04,4],[8.35,22.93,1.12,4],[8.6,14.9,0.88,4],[-6.83,15.35,1.41,4],[-5.78,15.7,0.88,4],[-11.85,17.58,1.41,4],[-10.8,17.93,0.88,4],[0.88,25.18,1.41,4],[1.94,25.54,0.88,4],[3.86,13.46,0.8,4],[2.46,17.51,0.86,4],[3.19,17.88,0.45,4],[-3.84,19.74,1.03,4],[-3.07,20,0.64,4],[-11.74,24.11,0.94,4],[-10.96,24.51,0.49,4],[6.89,21.04,0.8,4],[7.49,21.24,0.5,4],[-4.27,13.11,0.82,4],[-3.66,13.31,0.51,4],[5.83,13.54,0.68,4],[6.4,13.83,0.36,4],[6.04,16.64,1.07,4],[6.84,16.9,0.67,4],[6.9,22.28,0.8,4],[7.5,22.48,0.5,4],[3.32,17.33,0.69,4],[3.9,17.62,0.36,4],[8.22,23.2,0.79,4],[8.81,23.4,0.49,4],[-23.29,5.81,1.6,5],[-16.67,17.26,1.6,5],[-17.56,1.17,0.8,5],[-15.96,1.17,0.8,5],[-10.42,14.26,0.8,5],[-8.82,14.26,0.8,5],[-11.89,15.05,0.79,5],[-11.22,15.38,0.42,5],[-13.12,20.19,0.79,5],[-12.45,20.52,0.42,5],[-7.43,12.75,1.04,5],[-6.55,13.19,0.55,5],[-21.9,2.96,1.14,5],[-20.94,3.43,0.6,5],[-15.49,8.08,1.02,5],[-14.72,8.34,0.64,5],[-16.95,9.82,0.95,5],[-16.15,10.22,0.5,5],[-18.22,8.68,0.8,5],[-17.62,8.88,0.5,5],[-10.97,4.65,0.84,5],[-10.26,5,0.44,5],[-11.94,5.57,1.02,5],[-11.17,5.83,0.64,5],[-12.01,15.74,0.99,5],[-11.27,15.99,0.62,5],[-15.15,1.4,0.8,5],[-14.55,1.6,0.5,5],[-16.12,-16.69,1.82,6],[-14.58,-15.92,0.96,6],[-23.68,-5.9,1.98,6],[-22.01,-5.07,1.04,6],[-8.9,-14.25,1.37,6],[-7.75,-13.67,0.72,6],[-19.2,0,1.52,6],[-17.92,0.64,0.8,6],[-20.39,-7.53,0.8,6],[-19.79,-7.33,0.5,6],[-14.1,-17.43,1.08,6],[-13.19,-16.97,0.57,6],[-22.43,-4.03,0.86,6],[-21.78,-3.81,0.54,6],[-17.65,-12.16,0.7,6],[-17.07,-11.87,0.37,6],[-6.61,-9.15,0.8,6],[-5.93,-8.82,0.42,6],[-14.3,-11.11,0.99,6],[-13.56,-10.86,0.62,6],[-14.93,-7.09,0.84,6],[-14.22,-6.74,0.44,6],[-16.82,-16.66,0.98,6],[-15.99,-16.25,0.51,6],[-14.11,-10.26,0.73,6],[-13.5,-9.96,0.38,6],[-25.22,-4.83,0.87,6],[-24.57,-4.61,0.54,6],[-14.35,-8.51,0.8,6],[-13.75,-8.31,0.5,6],[-19.1,-6.24,0.8,6],[-18.5,-6.04,0.5,6],[-11.79,-6.45,0.8,6],[-11.19,-6.25,0.5,6],[28.52,0,0.95,2],[29.32,0.4,0.5,2],[28.1,-0.6,0.8,2],[28.7,-0.4,0.5,2],[14.26,-24.7,0.85,2],[14.89,-21.91,0.85,2],[15.61,-21.55,0.45,2],[-14.26,-24.7,1.44,1],[-12.49,-21.91,0.85,1],[-11.77,-21.55,0.45,1],[-28.52,0,0.95,5],[-27.72,0.4,0.5,5],[-26.1,-0.6,0.8,5],[-25.5,-0.4,0.5,5],[-14.26,24.7,0.95,5],[-13.46,25.1,0.5,5],[-12.55,22.87,0.8,5],[-11.95,23.07,0.5,5],[14.26,24.7,0.95,3],[15.06,25.1,0.5,3],[14.55,22.87,0.8,3],[15.15,23.07,0.5,3]]/*OBS*/
};
