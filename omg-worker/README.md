# 房間伺服器

Cloudflare Worker + Durable Objects。一個房間＝一個 Durable Object（名字就是 5 碼房號），用 WebSocket 連線，使用休眠 API。
已部署：`https://omg-room.yiguandao2027.workers.dev`。和其他房間服務各自獨立，互不影響。

## 運作方式
- 開房要暗號（Worker secret `PASS`，**不寫進任何檔案**）；拿到房號或邀請連結的人直接進房。
- 一個房間最多 6 位玩家（角色不重複）＋ 8 個投影畫面。先到的是房主，決定總人數（不足的由電腦補位）、按開打。
- 房主的瀏覽器跑整場遊戲；其他人只送操作 `i`，收房主每 0.05 秒送出的畫面快照 `g`（伺服器原封不動轉送，不解析）。
- 斷線寬限 `DC_GRACE_MS`（預設 15 秒）內重連拿回原座位；遊戲中房主斷線超過 `HOST_GRACE_MS`（預設 8 秒）這場就結束、回房間並換房主。
- 只存暱稱與角色，不存任何個資；房間閒置 30 分鐘自動清掉。

## 通訊協定（JSON）
| 方向 | 訊息 | 說明 |
|---|---|---|
| → | `join {pid?, name, ch}` / `join {watch:true}` | 進房（重連帶通行碼 `pid`）／投影 |
| → | `pick {ch}` / `name {name}` | 選角色（被選走回 `error taken`）／改暱稱 |
| → | `set {total}` / `start` / `end` | 房主：總人數 2～6、開打、打完回房間 |
| → | `i {x, z, a, d, u}` | 操作（搖桿、攻擊按住、衝刺、大招），轉給房主 |
| → | `g {...}` | 房主的畫面快照，轉給其他人 |
| → | `leave` / `ping` | 離開／保持連線 |
| ← | `welcome {pid, slot}` / `state {...}` / `error {code}` | 通行碼、房間狀態、`full`／`taken`／`watch_full` |

HTTP：`POST /api/create {pass}` 開房 → `{code}`（暗號錯 403）；`POST /api/pass {pass}` 只驗暗號；`GET /api/room/<房號>` 查房；`GET /api/room/<房號>/ws` 升級成 WebSocket（只接受 `ALLOWED_ORIGINS` 的網頁來源）。

## 本機測試
```bash
cd omg-worker && npm install
npx wrangler dev --local --port 8790 --var PASS:test --var DC_GRACE_MS:800 --var HOST_GRACE_MS:600
node test/room.test.mjs     # 29 項：暗號、選角不重複、房主權限、轉送、投影、晚到觀戰、斷線重連、換房主、滿房
```
網頁接本機伺服器：網址加 `?mp=http://localhost:8790`。

## 部署
```bash
npx wrangler deploy
npx wrangler secret put PASS     # 輸入開房暗號
```
