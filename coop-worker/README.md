# 同心島・燈燈相傳 配對伺服器（coop-room）

Cloudflare Worker + Durable Objects。一場＝一個 Durable Object（名字是 4 位數場次碼），用 WebSocket 連線。
部署後的網址是 `https://coop-room.yiguandao2027.workers.dev`（跟 omg-room、fahui-room 各自獨立）。

## 運作方式
- 遊戲整個在**主畫面**（平板、電腦或接投影的那台）跑；手機只是搖桿，送「哪幾顆鍵按著」。
- 這台伺服器只做兩件事：
  1. **配對**：主畫面 `POST /api/screen` 開一場，拿到場次碼和主畫面鑰匙 `sk`；手機輸入場次碼（或掃 QR）加入，拿到座位和通行碼 `pid`。伺服器幫手機和主畫面交換 WebRTC 直連資訊。
  2. **轉送**：直連不上時，手機的按鍵經伺服器轉給主畫面。
- 一場最多 6 支手機；斷線的座位保留 90 秒，期間重新整理回來還是同一個座位。
- 只收正式網站（`ALLOWED_ORIGINS`）來的開場和連線；只存暱稱，不存個資；閒置 30 分鐘自動清掉。

## 通訊協定（JSON）
| 誰 → 誰 | 訊息 | 說明 |
|---|---|---|
| 主畫面 → | `screen {sk}` | 用鑰匙當主畫面（同一把鑰匙換一台，舊的會被關掉） |
| 手機 → | `pad {pid?, name}` | 加入／重連 |
| ← | `hello {role, seat, pid, …}` / `error {code}` | `full`、`bad_key`、`kicked`、`no_room` |
| 手機 → 主畫面 | `k {b, n}` → `k {s, b, n}` | 按鍵位元（1 左、2 右、4 跳、8 動作）＋流水號 |
| 手機 ⇄ 主畫面 | `sig {d}` / `sig {s, d}` | WebRTC 直連資訊（SDP、ICE） |
| 手機 → 主畫面 | `act {v}` / `name {name}` / `bye` | 大廳的「開始」、改暱稱、離開 |
| 主畫面 → 手機 | `to {s or 'all', m}` → `msg {m}` | 關卡、震動等小訊息 |
| 主畫面 → | `kick {s}` | 清掉一個座位 |
| ← 主畫面 | `join` / `off` / `leave` | 手機加入、離線、離開 |

## 測試（不用安裝任何套件）
```bash
node coop-worker/test/room.test.mjs
```

## 部署（手機也可以）
Actions →「部署伺服器」→ Run workflow → 選 `coop-worker`。
