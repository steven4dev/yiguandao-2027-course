// 讀真心話冒險島的回應試算表，請 Claude 寫一份「給點傳師與助理們」的白話總結，存成 islands/truth/analysis/ai-summary.json。
// 由 .github/workflows/ai-summary.yml 定期執行；金鑰放在 GitHub 的 Secrets（ANTHROPIC_API_KEY），不會出現在網頁或程式裡。
// 試算表內容沒有變化就不呼叫 AI（不花錢、也不產生多餘的提交）。
// 本機試跑：node scripts/ai-summary.mjs --dry [--fixture 檔案.json]   （--dry 只印出會送給 AI 的資料量，不呼叫 AI）
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SHEET_ID = '14qYZ9IUmxvKszC5-7jhPooCq1MuYnIYvMBGNNUT1J1s';
const OUT = 'islands/truth/analysis/ai-summary.json';
const MODEL = 'claude-opus-5-5';
const MIN_MESSAGES = 10;     // 少於這個數量不產生（樣本太少，頁面會自己用固定規則顯示「先邀請大家來說」）
const MAX_MESSAGES = 400;    // 給 AI 的最多則數（超過時留同感最多的與最新的）
const args = process.argv.slice(2), DRY = args.includes('--dry'), FORCE = args.includes('--force');
const fixture = args.includes('--fixture') ? args[args.indexOf('--fixture') + 1] : '';

// ---- 讀試算表（規則跟分析頁 loadSheet 一樣） ----
const LIKE_RE = /^\+1｜([^｜]+)｜/;
const tvHash = (s) => { let h = 5381; for (const ch of String(s)) h = ((h << 5) + h + ch.codePointAt(0)) | 0; return (h >>> 0).toString(16).padStart(8, '0').slice(-4); };
const tvMsgId = (d, text) => (d ? [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('') : 'x') + '-' + tvHash(text);
const isTest = (t) => /^(測試|試填|test|testing|ㄘㄜˋ)[\s\d!！。.]*$/i.test(t.trim());
function parseTime(cell) {
  if (!cell || cell.v == null || typeof cell.v !== 'string') return null;
  const m = cell.v.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?\)/);
  return m ? new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) : null;
}
async function loadJson() {
  const body = fixture ? readFileSync(fixture, 'utf8')
    : await (async () => { const r = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&headers=1`); if (!r.ok) throw new Error('讀試算表失敗 HTTP ' + r.status); return r.text(); })();
  const json = JSON.parse(body.replace(/^[\s\S]*?setResponse\(/, '').replace(/\);?\s*$/, ''));
  if (json.status === 'error') throw new Error('試算表沒有開放檢視');
  return json;
}
function readRows(json) {
  const head = json.table.cols.map((c) => String(c.label || '')), used = new Set();
  const col = (...ks) => { const i = head.findIndex((h, j) => !used.has(j) && ks.some((k) => h.includes(k))); if (i >= 0) used.add(i); return i; };
  const c = { time: col('時間戳記', '時間'), age: col('年齡', '年紀'), gender: col('性別'), to: col('對誰', '對象'), text: col('說什麼', '完整', '建議', '心聲', '內容') };
  const g = (row, i) => (i >= 0 && row.c[i] && row.c[i].v != null ? row.c[i].v : '');
  const msgs = [], likes = new Map();
  for (const row of json.table.rows) {
    const text = String(g(row, c.text)).trim(); if (!text) continue;
    const time = c.time >= 0 ? parseTime(row.c[c.time]) : null;
    const lk = LIKE_RE.exec(text);
    if (lk) { likes.set(lk[1], (likes.get(lk[1]) || 0) + 1); continue; }
    if (isTest(text)) continue;
    let age = g(row, c.age); age = age !== '' && !isNaN(+age) ? Math.round(+age) : null; if (age != null && (age < 6 || age > 110)) age = null;
    msgs.push({ id: tvMsgId(time, text), age, gender: String(g(row, c.gender)).trim(), to: String(g(row, c.to)).trim(), text, time: time ? time.getTime() : 0 });
  }
  return msgs.map((m) => ({ ...m, likes: likes.get(m.id) || 0 }));
}
const ageGroup = (a) => (a == null ? '年齡沒填' : a < 20 ? '19 歲以下' : a >= 60 ? '60 歲以上' : `${Math.floor(a / 5) * 5}–${Math.floor(a / 5) * 5 + 4} 歲`);
const genderName = (g) => (g === '乾' ? '乾道' : g === '坤' ? '坤道' : g === '不重要' ? '性別不重要' : '性別沒填');

const msgs = readRows(await loadJson());
if (msgs.length < MIN_MESSAGES) { console.log(`只有 ${msgs.length} 則，不到 ${MIN_MESSAGES} 則，不產生 AI 總結`); process.exit(0); }
const picked = msgs.length <= MAX_MESSAGES ? msgs : [...msgs].sort((a, b) => b.likes - a.likes || b.time - a.time).slice(0, MAX_MESSAGES);
// 只送「這一則在說什麼」所需的欄位：年齡層（不是確切年齡）、乾坤、想對誰說、內容、同感數；不送時間、不送任何可識別身分的資料
const data = picked.sort((a, b) => a.time - b.time).map((m) => ({ 年齡層: ageGroup(m.age), 性別: genderName(m.gender), 對象: m.to || '沒填', 內容: m.text, 同感人數: m.likes }));
const dataHash = createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16);
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
if (!FORCE && prev && prev.dataHash === dataHash) { console.log('內容沒有變化，不重新產生'); process.exit(0); }
console.log(`共 ${msgs.length} 則心聲，送給 AI ${data.length} 則（約 ${Math.round(JSON.stringify(data).length / 1.5)} 個 token）`);
if (DRY) process.exit(0);
if (!process.env.ANTHROPIC_API_KEY) { console.log('::notice::還沒有設定 ANTHROPIC_API_KEY（GitHub Secrets），略過 AI 總結'); process.exit(0); }

// ---- 請 Claude 寫總結 ----
const { default: Anthropic } = await import('@anthropic-ai/sdk');
const { zodOutputFormat } = await import('@anthropic-ai/sdk/helpers/zod');
const { z } = await import('zod');
const Summary = z.object({
  headline: z.string().describe('一到兩句話的總覽：大家最在意什麼、最想對誰說、整體氣氛'),
  steps: z.array(z.object({
    title: z.string().describe('這一步要做什麼（短句，動詞開頭）'),
    how: z.string().describe('怎麼做：點傳師或助理具體可以做的事，白話、一到三句'),
    why: z.string().describe('為什麼：根據心聲裡的什麼（可寫大約幾則提到，不要編造數字）'),
  })).describe('接下來建議這樣做，3 到 5 項，依重要程度排序'),
  voices: z.array(z.string()).describe('最能代表大家想法的 2 到 4 句原話，必須逐字摘自資料（可截取其中一段完整的句子），不可改寫'),
  watch: z.array(z.string()).describe('需要特別留意或關心的地方（例如有人感到疲累、被忽略），沒有就留空陣列'),
});
const SYSTEM = `你是協助「全真青年」活動的分析夥伴。以下是青年們匿名寫在「真心話冒險島」的心聲（資料已去識別，只有年齡層、乾坤、想對誰說、內容、同感人數）。
請為「點傳師與助理們」寫一份總結，讓他們一看就知道接下來該怎麼做。

寫作原則：
- 一律使用繁體中文、白話、溫暖、攜手的口吻；不要用英文縮寫或網路用語，長輩讀得懂。
- 只根據資料說話：沒有出現的事不要推測，數字只能說「大約多少則」「不少人」，不要編造精確統計。
- 建議要具體、可執行，並分清楚是點傳師可以做的，還是請助理協助的；一次不要要求太多事，優先做最能讓青年感到「被聽見」的。
- 不批評、不指責任何人或單位；批評的意見請轉成「大家期待……」的說法。
- 心聲可能涉及個人情緒，語氣要溫柔；不要猜測任何人的身分，也不要在總結裡重複可識別身分的細節。
- 同感人數高的心聲代表更多人有共鳴，可以優先考慮。
- voices 欄位必須是資料「內容」裡的原句，不可改寫。`;
const client = new Anthropic();
const response = await client.messages.parse({
  model: MODEL, max_tokens: 16000,
  output_config: { effort: 'high', format: zodOutputFormat(Summary) },
  system: SYSTEM,
  messages: [{ role: 'user', content: `共 ${msgs.length} 則心聲（以下${data.length === msgs.length ? '是全部' : '是同感最多與最新的 ' + data.length + ' 則'}）：\n${JSON.stringify(data)}` }],
});
if (response.stop_reason === 'refusal') { console.error('AI 拒絕回應：', JSON.stringify(response.stop_details)); process.exit(1); }
const out = response.parsed_output;
if (!out) { console.error('AI 回應無法解析'); process.exit(1); }
// 原話必須真的出現在資料裡（避免 AI 改寫或編造）
const all = msgs.map((m) => m.text);
const voices = out.voices.map((v) => v.trim()).filter((v) => v && all.some((t) => t.includes(v.replace(/[「」]/g, '')))).slice(0, 4);
writeFileSync(OUT, JSON.stringify({
  generatedAt: new Date().toISOString(), model: MODEL, n: msgs.length, dataHash,
  headline: out.headline, steps: out.steps.slice(0, 5), voices, watch: out.watch.slice(0, 3),
}, null, 1) + '\n');
console.log('已寫入', OUT, `（${out.steps.length} 項建議、${voices.length} 句原話）`);
