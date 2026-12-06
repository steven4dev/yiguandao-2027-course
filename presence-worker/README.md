# 玄關錄・同修在線伺服器

Cloudflare Worker + 一個 Durable Object（全島一個頻道），WebSocket 連線，用休眠 API。
**還沒部署前，遊戲網址不加參數就是單機**；本機測試：`?presence=ws://localhost:8788/ws`，部署後填入 `p4_peer.js` 的 `DEF` 並用 `?presence=1` 試用。

## 本機測試
```
npm install
npx wrangler dev --port 8788
node test/presence.test.mjs     # 另開一個終端機
```

## 協定（JSON）
| 方向 | 訊息 | 說明 |
|---|---|---|
| → | `hi {id, name, gen}` | 進場；id 是裝置代號（8～40 碼英數），name 暱稱（≤8 字，會清洗），gen 人偶 q／k／n |
| → | `p {x, z, r, m, j?}` | 位置、朝向、移動中；j＝瞬間移動（略過速度檢查）；至少隔 120 ms |
| → | `bye` | 離開 |
| ← | `ok {n}` | 進場成功，n＝在線人數 |
| ← | `s {n, ps:[[公開代號,name,gen,x,z,r,m]…]}` | 其他人的快照，約每 0.33 秒（不含自己；公開代號是雜湊，不洩漏真代號） |
| ← | `err {code}` | `full`（40 人上限）／`bad_hi`／`replaced`（同一人在別處再連線） |

安全：來源白名單、單則 400 位元組上限、位置夾在 ±125、速度上限 38／秒（超過丟掉）、5 分鐘沒動靜踢出。只存暱稱與位置（記憶體）。
