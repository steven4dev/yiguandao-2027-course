// 全真群島・帳號同步的「合併規則」：手機（islands/account.js）和帳號伺服器（account-worker）共用同一份
// 原則：兩邊各自拿到的東西都保留（徽章、籤、金句、圖鑑取聯集），分數取高的，解鎖日期取早的；
// 格式看不懂的那一份就丟掉，不會把好的紀錄蓋壞。

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
const str = (x, n = 200) => (typeof x === 'string' ? x.slice(0, n) : '');
const earlier = (a, b) => (a == null ? b : b == null ? a : (typeof a === typeof b ? (a <= b ? a : b) : a));
const maxN = (a, b) => { const x = num(a), y = num(b); return x == null ? y : y == null ? x : Math.max(x, y); };
const unionArr = (a, b, lim = 400) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])].filter((v) => typeof v === 'string' || typeof v === 'number').slice(0, lim);
// 「拿過的 id → 第一次拿到的日期」：聯集，日期取早的
const gotMerge = (a, b, lim = 500) => { const o = {}; for (const src of [a, b]) if (isObj(src)) for (const [k, v] of Object.entries(src)) { if (Object.keys(o).length >= lim && !(k in o)) continue; if (typeof v === 'string' || typeof v === 'number') o[k] = earlier(o[k], v); } return o; };
// 今天抽到哪一支：以日期比較新的那一份為準
const todayMerge = (r, a, b) => { const da = str(a.day, 20), db = str(b.day, 20); const w = db > da ? b : a; r.day = str(w.day, 20); r.today = num(w.today) || 0; };

export const SYNC_RULES = {
  // 徽章：got＝徽章 id → 解鎖時間（毫秒），seen＝逛過哪些地方，days＝有上島的日子
  'islands-badges': { ok: (o) => isObj(o) && o.v === 1, strip: ({ fresh, ...o }) => o, merge(a, b) {   // fresh（新徽章小紅點）只留在各自的手機
    const seen = {}; for (const src of [a.seen, b.seen]) if (isObj(src)) for (const [k, v] of Object.entries(src)) seen[k] = unionArr(seen[k], v, 300);
    return { ...a, v: 1, got: gotMerge(a.got, b.got), seen, days: unionArr(a.days, b.days, 1000).sort() };
  } },
  // 求籤島籤冊、菩提島菩提冊
  'islands-jishi': { ok: (o) => isObj(o) && o.v === 2, merge(a, b) { const r = { ...a, v: 2, got: gotMerge(a.got, b.got) }; todayMerge(r, a, b); return r; } },
  'islands-puti': { ok: (o) => isObj(o) && o.v === 1, merge(a, b) { const r = { ...a, v: 1, got: gotMerge(a.got, b.got) }; todayMerge(r, a, b); return r; } },
  // 廚神養成島：主廚名字、每道菜最高分、第幾期；封面圖片太大，只留在手機上（不上傳）
  'islands-chef': { ok: (o) => isObj(o) && o.v === 1, strip: (o) => ({ ...o, covers: [] }), merge(a, b) {
    const best = {}; for (const src of [a.best, b.best]) if (isObj(src)) for (const [k, v] of Object.entries(src)) { const m = maxN(best[k], v); if (m != null) best[k] = m; }
    return { ...a, v: 1, name: str(a.name, 40) || str(b.name, 40), best, issue: maxN(a.issue, b.issue) || 0, covers: Array.isArray(a.covers) ? a.covers : [] };
  } },
  // 拂塵試煉：最高分、塵魔圖鑑
  'fuchenGame.best': { ok: (o) => num(o) != null, merge: (a, b) => maxN(a, b) },
  'fuchenGame.dex': { ok: (o) => isObj(o) && isObj(o.m), merge(a, b) {
    const m = {}; for (const src of [a.m, b.m]) for (const [k, v] of Object.entries(src || {})) { if (!isObj(v)) continue; const e = m[k] || {};
      m[k] = { ...e, n: maxN(e.n, v.n) || 0, first: e.first || str(v.first, 30) }; if (e.gold || v.gold) m[k].gold = true; if (e.hard || v.hard) m[k].hard = true; }
    return { ...a, v: 1, m };
  } },
  // 投壺島：最高分、玩過幾場、累計入壺與貫耳、投過幾矢，都取較大值（兩邊各自累計，沒辦法相加，相加會重複算）；
  // 暱稱、操作方式、左右對調只留在手機，不上傳
  'islands-touhu': { ok: (o) => isObj(o) && o.v === 1, strip: ({ nick, nickCustom, mode, flipX, ...o }) => o, merge(a, b) {
    const r = { ...a, v: 1 }; for (const k of ['best', 'plays', 'ins', 'ears', 'throws']) r[k] = maxN(a[k], b[k]) || 0; return r;
  } },
  // 心魔島：最佳紀錄取比較好的（先比有沒有收圓、再比撐多久、再比淨化數）；玩過幾場、收圓次數、施展三寶次數、累計天幣取較大值
  // （兩邊各自累計，相加會重複算）；暱稱、乾坤、音效只留在手機，不上傳
  'islands-xinmo': { ok: (o) => isObj(o) && o.v === 1, strip: ({ name, kun, g, muted, ...o }) => o, merge(a, b) {
    const r = { ...a, v: 1 }; for (const k of ['plays', 'wins', 'ults', 'coins']) r[k] = maxN(a[k], b[k]) || 0;
    const ok = (x) => isObj(x) && num(x.t) != null, key = (x) => [x.win ? 1 : 0, num(x.t) || 0, num(x.kills) || 0];
    const x = ok(a.best) ? a.best : null, y = ok(b.best) ? b.best : null;
    if (!x || !y) r.best = x || y || null;
    else { const p = key(x), q = key(y); let i = 0; while (i < 3 && p[i] === q[i]) i++; r.best = i < 3 && q[i] > p[i] ? y : x; }
    if (r.best) r.best = { win: !!r.best.win, t: num(r.best.t) || 0, kills: num(r.best.kills) || 0, lv: num(r.best.lv) || 0 };
    return r;
  } },
  // 全真群島・玄關錄《聖凡兼修傳》（xuan-guan-rpg）：進度取比較遠的那份當底，數字取大（毛病脾氣取小）、
  // 解鎖的洞天／石碑／景點取聯集、輿圖迷霧逐位元疊合；乾坤、音效、所在座標只留在手機上
  'islands-xuanguan': { ok: (o) => isObj(o) && o.v === 1, strip: ({ g, muted, x, z, ...o }) => o, merge(a, b) {
    const sc = (o) => (num(o.realm) || 1) * 1000 + (80 - (num(o.flaw) ?? 80)) * 10 + (num(o.bits) || 0) / 20 + (num(o.fin) ? 5000 : 0);
    const A = sc(a) >= sc(b) ? a : b, B = A === a ? b : a, r = { ...A, v: 1 };
    for (const k of ['realm', 'pan', 'tian', 'sword', 'kills', 'panTotal', 'tianTotal', 'joyPeak', 'playT', 'served', 'bits', 'fin']) { const m = maxN(a[k], b[k]); if (m != null) r[k] = m; }
    const lo = Math.min(...[a.flaw, b.flaw].map(num).filter((v) => v != null)); if (Number.isFinite(lo)) r.flaw = lo;
    for (const k of ['bag', 'bow', 'trialDone']) r[k] = !!(a[k] || b[k]);
    for (const k of ['dongs', 'relays', 'poi']) r[k] = unionArr(a[k], b[k], 60);
    if (typeof a.fog === 'string' && typeof b.fog === 'string' && a.fog.length === b.fog.length && a.fog.length < 4000) { try { const x = atob(a.fog), y = atob(b.fog); let s = ''; for (let i = 0; i < x.length; i++) s += String.fromCharCode(x.charCodeAt(i) | y.charCodeAt(i)); r.fog = btoa(s); } catch (e) { r.fog = A.fog; } } else r.fog = A.fog || B.fog;
    return r;
  } },
  // 執禮之路（上執禮口令）：每章背過的遍數取聯集，終章最佳時間取短的；自稱、音效、選到哪一章只留在手機上
  'islands-zhili': { ok: (o) => isObj(o) && o.v === 1, strip: ({ g, snd, mus, ch, lv, ...o }) => o, merge(a, b) {
    const r = { ...a, v: 1, prog: {} }, bits = (o, i) => (isObj(o.prog) ? num(o.prog[i]) || 0 : 0) & 7;
    for (let i = 1; i <= 7; i++) { const v = bits(a, i) | bits(b, i); if (v) r.prog[i] = v; }
    const t = [a.best, b.best].map(num).filter((v) => v != null && v > 0); r.best = t.length ? Math.min(...t) : null;
    const t2 = [a.best2, b.best2].map(num).filter((v) => v != null && v > 0); if (t2.length) r.best2 = Math.min(...t2); else delete r.best2;   // best2＝第二版賽道（v261225.2 起），跟舊賽道的時間分開
    const pa = isObj(a.pb) ? a.pb : {}, pc = isObj(b.pb) ? b.pb : {}; r.pb = {}; for (const k of new Set([...Object.keys(pa), ...Object.keys(pc)].filter((x) => /^s\d{1,3}(-[1-6][0-2])?$/.test(x)))) { const v = [pa[k], pc[k]].map(num).filter((x) => x != null && x > 0); if (v.length) r.pb[k] = Math.min(...v); } if (!Object.keys(r.pb).length) delete r.pb;   // pb＝每一版賽道各自的最佳（v261226.1 起；s3-52 這種是前六章每一遍的最佳，v261227.1 起），以後換賽道不用再改這裡
    r.plays = maxN(a.plays, b.plays) || 0; const c = [a.rc, b.rc].map(num).filter((v) => v != null); r.rc = c.length ? Math.min(...c) : null; return r;
  } },
  // 自己寫過的瓶中信、祈福卡（本來就是公開貼出去的內容）：用時間戳記去重，留最近 20 封
  'islands-mybottles': { ok: (o) => Array.isArray(o), merge(a, b) {
    const by = new Map(); for (const x of [...a, ...b]) if (isObj(x) && num(x.ts) != null && !by.has(x.ts)) by.set(x.ts, x);
    return [...by.values()].sort((x, y) => x.ts - y.ts).slice(-20);
  } },
};
export const SYNC_KEYS = Object.keys(SYNC_RULES);

// 合併兩份快照（{key: 值}）：a 是「這一邊」，b 是「另一邊」；只看得懂的格式才合併
export function mergeSnap(a, b) {
  const out = {};
  for (const k of SYNC_KEYS) {
    const R = SYNC_RULES[k], x = a && R.ok(a[k]) ? a[k] : undefined, y = b && R.ok(b[k]) ? b[k] : undefined;
    if (x === undefined && y === undefined) continue;
    out[k] = x === undefined ? y : y === undefined ? x : R.merge(x, y);
  }
  return out;
}
// 上傳前拿掉只留在手機上的部分（例如廚神封面圖片）
export function stripSnap(s) { const o = {}; for (const [k, v] of Object.entries(s || {})) { const R = SYNC_RULES[k]; if (R && R.ok(v)) o[k] = R.strip ? R.strip(v) : v; } return o; }
// 比較用：鍵排序後的 JSON
export function canon(v) { return JSON.stringify(v, (k, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((kk) => [kk, x[kk]])) : x)); }
