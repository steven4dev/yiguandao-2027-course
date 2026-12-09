# 禮的偵探・搶答伺服器（草稿，尚未部署）

> 狀態：活動內容還在討論中，這只是「手機搶答、系統判定先後」的可行性雛形，還沒有前端頁面，也還沒部署。

Cloudflare Worker + Durable Objects。一場搶答＝一個 Durable Object（4 碼場號），WebSocket 連線。
投影電腦是主持（建場時拿到 `hostKey`），同修用手機選組別、按搶答；以伺服器收到的先後判定誰先按，同一組只算第一個按的。

- 階段：`idle`（還沒開放）→ `armed`（開放搶答）→ `answer`（有人搶到，等主持判定）
- 主持：`host {key}`、`teams {n, names}`、`arm`、`close`、`next`（答錯換下一組）、`score {team, d}`、`resetScores`
- 手機：`join {team, name, pid?}`、`buzz`；還沒開放就按會被鎖 1.5 秒（`EARLY_LOCK_MS`）

## 本機測試
```bash
cd li-worker && npm install
npx wrangler dev --local --port 8789 --var EARLY_LOCK_MS:300
node test/li.test.mjs     # 20 項
```
