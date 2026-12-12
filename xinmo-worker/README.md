# 心魔島・切磋琢磨（相約練功坊）伺服器

Cloudflare Worker + Durable Objects。一座練功坊＝一個 Durable Object（名字就是 5 碼坊號），用 WebSocket 連線，使用休眠 API（沒人說話時不計時）。
遊戲前端（`islands/xinmo-game/index.html`）的「⚔️ 切磋琢磨・相約練功坊」會連到這裡；頁面載入時先打 `/health`，連不上就不顯示按鈕。
已部署：`https://xinmo-room.yiguandao2027.workers.dev`（2026/12/02）。獨立於投壺島 `touhu-room`、拂塵試煉 `fuchen-versus`，互不影響。

## 玩法與規則
- 一座練功坊 2～4 位同修；先到的是**坊主**，決定切磋方式。全部「就位」、至少 2 位就開始（倒數 `COUNTDOWN_MS`）。
- 每位同修在**自己的手機**打自己的心魔；波次、魔王出現的時間點都一樣（遊戲時間決定），伺服器不驗證遊戲過程，只轉送分數、適合朋友之間切磋。
- **切磋方式 `mode`**：
  - `timed` 五分鐘共修：各自打滿遊戲時間 5 分鐘（魔考出現前）交卷，比分數；倒下的分數也算。大家都打完就結算，最多等 `TIMED_CAP_MS`（預設 9 分鐘）。
  - `survive` 堅持到底：先收圓的勝出；沒人收圓就看誰撐到最後（還站著的最前面，倒下越晚越前面），同名次再看分數。場上只剩一位（兩兩相扶：只剩一組）就結算。
- **兩兩相扶 `pair`**：坊主可開，滿 4 位才生效；座位 0、1 一組（橘），2、3 一組（藍），兩組分數相加。
- **分數**（手機算）：淨化一隻心魔 10、菁英 100、魔考 1000；同修贈來的心魔**加倍**。
- **贈一關**：連擊每滿 100、或施展三寶時，手機送 `gift`；伺服器把這一小波心魔（6～60 隻）送給**目前分數最高、還在場上的其他同修**（兩兩相扶時送給另一組），同一位同修兩次至少隔 `GIFT_GAP_MS`（預設 6 秒）。
- **精進榜稱號**：第 1～4 名依序「琢磨有成、切磋精進、持續琢磨、勇於切磋」；兩兩相扶是「相扶有成、相扶精進」。不出現「輸」字。

## 通訊協定（JSON）
| 方向 | 訊息 | 說明 |
|---|---|---|
| → | `join {pid?, name, kun}` | 進坊；重連時帶回通行碼 `pid` 拿回原座位 |
| → | `join {watch:true}` | 投影觀摩，不佔座位、最多 8 個 |
| → | `spec {s}`（觀摩送） | 投影的導播鏡頭跟著第 s 位；那位同修收到 `watched`，開始送附近的心魔 `v` 給投影（2026/12/12 新增，需重新部署） |
| → | `set {mode?, pair?}` | 坊主改切磋方式（大家要重新就位） |
| → | `profile {name?, kun?}` / `ready {ready}` | 改暱稱、乾坤／就位 |
| → | `st {score, kills, hp, mhp, lv, gt}` | 遊戲中每 0.5 秒回報一次（分數只增不減） |
| → | `dead {...}` / `fin {won?, ...}` | 倒下／打完（五分鐘到、或收圓 `won:true`） |
| → | `gift {n}` | 贈一關 |
| → | `p {x, y, fx, fy, mv, hp}` | 位置（每秒約 6 次），轉給其他同修 `p {s, ...}`，不存檔 |
| → | `fx {k, x, y}` | 施展三寶，轉給其他同修（純特效） |
| → | `spec {s}` | 打完的人觀看座位 `s`（`-1` 取消）；被看的人收到 `watched {n}` |
| → | `v {x, y, fx, fy, mv, e}` | 被看的人送出附近的心魔（`e` 是 `[編號, 種類×2＋菁英, x, y]` 的平坦陣列，最多 1000 個數），只轉給正在看他的人 |
| → | `rematch` / `leave` / `ping {c}` | 再切磋一回（回練功坊）、離開、校時 |
| ← | `welcome {pid, slot}` / `state {...}` / `sc {players}` | 通行碼、整份快照（含 `result` 精進榜）、遊戲中的分數小快照 |
| ← | `gift {from, name, n}` / `giftfx {from, to, n}` | 收到同修贈一關／大家看得到的贈一關特效 |
| ← | `pong` / `error {code}` | `full`／`started`／`watch_full` |

HTTP：`POST /api/create` 建坊 → `{code}`；`GET /api/room/<坊號>` 查坊；`GET /api/room/<坊號>/ws` 升級成 WebSocket（只接受 `ALLOWED_ORIGINS` 的網頁來源）。

## 斷線與離場
- 掉線寬限 `DC_GRACE_MS`（預設 20 秒）內重連拿回原座位；超過寬限：練功坊裡直接讓出座位，切磋中標記離場（算倒下）。
- 頁面重新整理後回到正在進行的切磋：本機的戰局已經不見，會自動標記倒下、改看同修切磋，等下一回再一起上場。

## 本機測試
```bash
cd xinmo-worker && npm install
npx wrangler dev --local --port 8788 --var COUNTDOWN_MS:200 --var DC_GRACE_MS:1200 --var GIFT_GAP_MS:300 --var TIMED_CAP_MS:4000
node test/xinmo.test.mjs     # 46 項：建坊就位、坊主權限、分數、贈一關、兩種結算、收圓、兩兩相扶、斷線重連、觀摩、逾時
```
遊戲接本機伺服器：`http://localhost:8765/islands/xinmo-game/?mp=http://localhost:8788`。
兩個自動駕駛對打：`?mp=…&bot&mpauto&norender&ff=14&mode=timed&name=甲` 建坊，另一個加 `&room=坊號` 加入，就位後自動打完一回。

## 部署
`npx wrangler deploy`（需要 Cloudflare 帳號；本服務部署在 `yiguandao2027` 子網域）。確認 `wrangler.toml` 的 `ALLOWED_ORIGINS` 含正式網址。
