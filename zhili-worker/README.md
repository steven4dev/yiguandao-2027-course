# 執禮之路・英雄榜伺服器（zhili-board）

Cloudflare Worker + Durable Objects。遊戲在 `islands/zhili-game/`，部署後網址是 `https://zhili-board.yiguandao2027.workers.dev`。

## 怎麼保證公平
1. **題目由伺服器發**：終章開始時跟伺服器拿一個種子，從 `islands/zhili-game/seeds.js` 裡隨機抽。這些種子事先用同一個機器人跑過，題目段的總時間相近才留下。
2. **成績由伺服器重算**：手機只交「第幾步按了哪顆鍵」。伺服器用同一份 `sim.js` 把整場重跑一次，分數和毫秒數都以重跑的結果為準，改手機上的數字沒有用。
3. **對真實時間**：從發題到交卷的時間不能比成績短（擋加速），途中每換一段會報到（擋放慢來玩）。切到別的畫面，時間照算。
4. **滿分才能上榜**，一個 LINE 帳號只留最快的一筆；同毫秒，先完成的在前。
5. 一場只能交一次、只能登記給一個帳號，一小時內要登記；同一個網路位址 10 分鐘最多開 40 場。

擋不了的：請別人代打、用外掛自動操作。榜上如果出現不合理的成績，用下面的方法拿掉。

## 隱私
只存「帳號伺服器給的匿名代號、自己取的榜上名字、毫秒數、完成時間」。不存 LINE 名字、頭像、email。遊戲裡「英雄榜 → 不要上榜」會整筆刪掉。

## API（都是 POST，JSON）
| 路徑 | 送 | 回 |
|---|---|---|
| `/api/start` | `sim, gender` | `id, k, seed` |
| `/api/beat` | `id, k, t` | `ok` |
| `/api/finish` | `id, k, log, lost` | `ms, perfect, ok, n, falls, rank` |
| `/api/claim` | `id, k, t（登入憑證）, name` | `ok, ms, rank` |
| `/api/board` | `t`（可省略） | `top（最多 50 名）, me` |
| `/api/name`、`/api/leave` | `t`（、`name`） | `ok` |

`GET /health` 看活著沒有。

## 管理
- 拿掉某一筆：`/api/board` 回的 `p` 是公開代號，填進 `wrangler.toml` 的 `HIDE`（逗號分隔）再部署。
- 終章的地形或規則改了：`sim.js` 的 `SIM_VER` 加一、`COURSE` 換一個名字，舊名字加進 `rules.js` 的 `PAST`，再用 `tests/pool.mjs` 重挑 `seeds.js`，新舊成績就不會混在同一張榜。

## 測試
```bash
node zhili-worker/test/rules.test.mjs     # 規則，不用開伺服器
npx wrangler dev -c zhili-worker/wrangler.toml -c account-worker/wrangler.toml --port 8792 --local
node zhili-worker/test/e2e.test.mjs       # 真的跑一整場，約 5 分鐘
```

## 部署
GitHub → Actions → 「部署伺服器」→ 選 `zhili-worker`。不需要 secret；要先有 `account-worker`。
