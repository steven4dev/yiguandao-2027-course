# 法會小天使・多人房間伺服器（fahui-room）

Cloudflare Worker + Durable Objects。一個房間＝一個 Durable Object（名字就是 5 碼房號），用 WebSocket 連線。
部署後的網址會是 `https://fahui-room.yiguandao2027.workers.dev`（和荒誕派對的 omg-room 各自獨立，互不影響）。

## 運作方式
- **開房要暗號**（Worker secret `PASS`，不寫進任何檔案，Q21）；拿到房號或 LINE 邀請連結的人直接進房。
- 一個房間最多 **7 位小天使＋8 個投影畫面**（人數比照荒誕派對）。先到的是房主，選挑戰／輕鬆、按開始；結算後可以直接再來一局。
- **伺服器主控**：規則用 `game/fahui-sim.js`（和單機版同一份），每 0.05 秒算一拍、約每 0.1 秒送快照。新朋友人數依上場人數增加。
- 手機自己走路（不用等網路），每 0.1 秒回報位置；伺服器檢查不能瞬移、不能走出地圖，不對就送 `fix` 拉回。
  拿東西、送東西都要人在旁邊（2 格內）伺服器才算。
- 斷線的小天使由電腦暫代（`game/fahui-bot.js`），**15 秒內重連拿回座位**；超過就由電腦玩到這局結束。
- 遊戲中才進來的人先觀看，下一局上場。
- 只存暱稱，不存任何個資；房間閒置 30 分鐘自動清掉。

## 通訊協定（JSON）
| 方向 | 訊息 | 說明 |
|---|---|---|
| → | `join {pid?, name}` / `join {watch:true}` | 進房（重連帶通行碼 `pid`）／投影 |
| → | `name {name}` / `set {mode}` / `start` / `end` | 改暱稱／房主：挑戰或輕鬆、開始（或結算後再一局）、回房間 |
| → | `m {x, y, i}` | 自己的位置（格子座標，可以有小數）、`i`＝站著沒動 |
| → | `a {k, …}` | 操作：`st {x,y}` 站點、`ch {v}` 選單選項、`npc {id}`、`staff {id}`、`seat {x,y}`、`drop`、`deco {id}`、`shout {v, id?}` 快捷喊話 |
| → | `leave` / `ping` | 離開／保持連線 |
| ← | `welcome {pid, slot}` / `state {…}` / `error {code}` | 通行碼、房間名單（`full`／`watch_full`） |
| ← | `s {…}` | 快照：玩家 `p`、新朋友 `n`、執事 `st`、事件 `e`（只含給你的）；有變才附新朋友的固定資料 `nd` |
| ← | `fix {x, y}` | 位置被拉回 |

HTTP：`POST /api/create {pass}` 開房 → `{code}`（暗號錯或沒設暗號 403）；`POST /api/pass {pass}` 只驗暗號；`GET /api/room/<房號>` 查房；`GET /api/room/<房號>/ws` 升級成 WebSocket（只接受 `ALLOWED_ORIGINS` 的網頁來源）；`GET /health`。

手機端在 `game/fahui-net.js`：把快照變成和 `createSim` 一樣的物件，3D 畫面不用改寫。

## 測試（不用安裝任何套件）
```bash
node fahui-worker/test/room.test.mjs   # 假的 Durable Object 環境：暗號、房主、2～7 人一起玩完、斷線代打、重連、投影、防瞬移
node game/tests/fahui-mp.test.mjs      # 規則：2～7 位電腦小天使玩 168 局
```

## 部署（手機也可以）
1. GitHub repo → Settings → Secrets and variables → Actions，加 secret **`FAHUI_PASS`**（開房暗號）。
2. Actions →「部署伺服器」→ Run workflow → 選 `fahui-worker`。部署完會順便把暗號設定進去。

在電腦上也可以：`cd fahui-worker && npx wrangler deploy && npx wrangler secret put PASS`。
