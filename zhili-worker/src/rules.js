// 英雄榜規則（伺服器和測試共用）
import { replay, HZ, SIM_VER, COURSE } from '../../islands/zhili-game/sim.js';
import { SEEDS } from '../../islands/zhili-game/seeds.js';
import { ids, text } from '../../islands/zhili-game/data.js';
export { SIM_VER, SEEDS, COURSE };
export const PAST = ['s1', 's2'];   // 終章的賽道版本；賽道改了就換一個，新舊成績不混在一起。PAST＝以前的榜（留著不顯示）
export const COUNTDOWN = 3200, SLACK = 6000, LATE = 10 * 60e3, KEEP = 3600e3, MAXLOG = 200e3;

// 檢查一場：伺服器把按鍵紀錄重跑一次，成績只看重跑的結果。
// t0＝伺服器發題的時間，now＝收到成績的時間，beats＝途中各段報到 [[遊戲步數, 收到時間]]
export function judge({ seed, gender, log, lost, t0, now, beats = [] }) {
  const r = replay({ ch: 7, hint: 0, seed, gender }, log, 40 * 60 * HZ);
  if (!r || r.fin < 0) return { err: 'log' };
  lost = Math.max(0, Math.min(3600e3, Math.round(Number(lost) || 0)));
  const real = now - t0, need = COUNTDOWN * .9 + r.fin;
  if (real < need - 400) return { err: 'fast' };                       // 比真實時間還快：不可能
  const gap = real - need - lost;
  if (gap > LATE) return { err: 'late' };
  // 途中報到：遊戲走的步數要跟得上真實時間，慢動作（把遊戲放慢來玩）會被看出來
  let drift = 0; for (const [t, at] of beats) drift = Math.max(drift, at - t0 - COUNTDOWN * .9 - t * 1000 / HZ - lost);
  if (drift > SLACK) return { err: 'slow' };
  if (gap > SLACK && !beats.length) return { err: 'slow' };
  return { ms: r.fin + lost, perfect: r.perfect, ok: r.ok, n: r.n, falls: r.falls };
}
// 榜上名字：1 到 8 個字；不能用口令裡的名號，也擋掉常見的不雅字
const HOLY = [...new Set([...ids.filter((i) => !/^(t_|k\d|v|qi|zuoyi|gui|kouqiu|zaikouqiu|guidu|jugong|zao_|wu_|wan_|lz|mianjie|xiaomo|zhenxin)/.test(i)).map(text), '老中', '老母', '上帝', '彌勒', '濟公', '活佛', '菩薩', '觀音', '佛祖', '師尊', '師母', '關公', '呂祖', '仙佛'])];
const BAD = ['幹', '靠北', '白癡', '智障', '垃圾', '去死', '婊', '屌', '雞掰', '機掰', '操你', '王八', '低能', 'fuck', 'shit', 'bitch', 'sex', '色情'];
export function checkName(n) {
  const s = String(n || '').normalize('NFKC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, '').replace(/\s+/g, ' ').trim(); const len = [...s].length;
  if (len < 1 || len > 8) return { err: 'name' }; const q = s.toLowerCase().replace(/[\s._\-・．]/g, ''); if (!q || /https?|www|\.com/.test(q)) return { err: 'bad' };
  if (HOLY.some((h) => q.includes(h.toLowerCase()))) return { err: 'holy' }; if (BAD.some((b) => q.includes(b))) return { err: 'bad' }; return { name: s };
}
// 排名：時間短的在前；同毫秒，先完成的在前
export const order = (a, b) => a.ms - b.ms || a.at - b.at;
