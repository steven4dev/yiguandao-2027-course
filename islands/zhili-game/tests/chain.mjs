// 一章接一章：從某一章某一遍一路走到第六章自己來，要走得完、每章都接得上。node chain.mjs 章 遍 種子
import { play } from './run.mjs'; const [ch, hint, seed] = process.argv.slice(2).map(Number), t = Date.now(), r = play({ ch, hint, seed, gender: 'qian', chain: 1 }, { max: 60 * 60 * 120 }), C = r.C;
const at = C.chs.map((c) => r.segAt[c.s0]), gapless = C.segs.every((s, i) => !i || Math.abs(s.x0 - C.segs[i - 1].x1) < 1e-6), okay = r.ms >= 0 && r.perfect && gapless && at.every((x) => x >= 0);
console.log(okay ? '✅' : '❌', `從第 ${ch} 章接 ${C.chs.length} 章，走到底 ${(r.ms / 1000).toFixed(1)} 秒，${r.ok}/${r.n}，掉落 ${r.S.falls}，路面連續 ${gapless}，電腦 ${((Date.now() - t) / 1000).toFixed(0)} 秒`); if (!okay) process.exitCode = 1;
