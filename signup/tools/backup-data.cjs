// 每日備份：用網頁自己的 summarize() 整理最新報名資料，寫進 signup/data.json
// 網頁連不上試算表時會改讀這份備份。只存網頁畫面要用的整理結果（年齡、行政區…），不存生日、電話。
// 用法：先在 repo 根目錄開 http 伺服器（預設 http://localhost:8000），再執行 node signup/tools/backup-data.cjs
// 本機測試可設 GVIZ_FILE=某個 gviz 回應檔，攔下試算表請求改用檔案內容
const fs = require('fs');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright-core')); } catch (e) { ({ chromium } = require('playwright')); }

(async () => {
  const base = process.env.BASE_URL || 'http://localhost:8000';
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const page = await browser.newPage();
  if (process.env.GVIZ_FILE) {
    const body = fs.readFileSync(process.env.GVIZ_FILE, 'utf8');
    await page.route(/docs\.google\.com/, r => r.fulfill({ contentType: 'text/plain', body }));
  }
  await page.goto(`${base}/signup/`);
  const d = await page.evaluate(async () => {
    const r = await fetch(`${SHEET_URL}&t=${Date.now()}`, { cache: 'no-store' });
    const text = await r.text();
    const json = JSON.parse(text.replace(/^[\s\S]*?setResponse\(/, '').replace(/\);?\s*$/, ''));
    return summarize(json.table);
  });
  await browser.close();
  if (!d || !Array.isArray(d.people) || !d.people.length) throw new Error('試算表沒有資料，不覆蓋備份');
  const out = path.join(__dirname, '..', 'data.json');
  fs.writeFileSync(out, JSON.stringify(d, null, 2) + '\n');
  console.log(`已寫入 ${d.people.length} 位（總填寫 ${d.total} 筆）到 signup/data.json`);
})().catch(e => { console.error(e); process.exit(1); });
