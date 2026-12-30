// 穿模檢查（12/24 建築與物理顧問，比照心魔島「人不能穿過石頭」的規則）：
// 模擬四種玩家組合把每一關各玩幾次，每一格畫面都檢查人偶有沒有陷進石牆、關著的門、柵門、大石頭超過 0.08 格。
process.env.COOP_NOAUTO = '1'; process.env.EVERY = '1';
const { LEVELS } = await import('../coop.js');
const H = await import('./humans.mjs');
const { play } = await import('./levels.test.mjs');
const RUNS = +process.env.COOP_RUNS || 4, TOL = 0.08;
const pen = (a, b) => Math.min(a.x + a.w - b.x, b.x + b.w - a.x, a.y + a.h - b.y, b.y + b.h - a.y);
function solidCell(G, c, r) { const L = G.L; if (c < 0 || c >= L.W || r < 0) return true; if (r >= L.H) return false; if (L.solid[r][c]) return true; if (c === L.doorX && !G.doorOpen && L.doorRows.includes(r)) return true; if (!G.gateOpen && L.gate.some((g) => g.c === c && g.r === r)) return true; if (G.ladderOn && L.ladder.some((g) => g.c === c && g.r === r)) return true; return false; }
let bad = 0, frames = 0; const where = [];
for (const g of H.GROUPS.filter((x) => !x.bots)) for (let lv = 0; lv < LEVELS.length; lv++) for (let k = 0; k < RUNS; k++) {
  const seed = 1000 * lv + 37 * k + g.who.length, who = Object.fromEntries(g.who.map((nm, i) => [i, H.PERSONA[nm]]));
  globalThis.__coopHook = (G) => H.humanize(G, who, seed);
  play(g.who.length, lv, 120, (G, t) => {
    frames++;
    for (const p of G.players) {
      if (p.inDoor) continue;
      let worst = 0, what = '';
      for (let r = Math.floor(p.y); r <= Math.floor(p.y + p.h); r++) for (let c = Math.floor(p.x); c <= Math.floor(p.x + p.w); c++) if (solidCell(G, c, r)) { const d = pen(p, { x: c, y: r, w: 1, h: 1 }); if (d > worst) { worst = d; what = `牆(${c},${r})`; } }
      for (const b of G.L.boulders) { const d = pen(p, b); if (d > worst) { worst = d; what = '大石頭'; } }
      if (worst > TOL) { bad++; if (where.length < 8) where.push(`${g.name} ${LEVELS[lv].name} 第${k + 1}次 ${(t / 60).toFixed(1)}秒 玩家${p.id} 陷進${what} ${worst.toFixed(2)} 格`); }
    }
  });
}
globalThis.__coopHook = null;
console.log(`檢查 ${frames} 格畫面：陷進牆或石頭 ${bad} 次`); for (const w of where) console.log('  ' + w);
if (bad) { console.log('1 項失敗'); process.exitCode = 1; } else console.log('全部通過');
