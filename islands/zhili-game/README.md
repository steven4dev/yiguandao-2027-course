# 禮節島：執禮之路

橫式捲軸遊戲，學完整背誦上執禮口令。六章對應口令六段，終章六段連走、計時、上英雄榜。

## 恭敬規則（改遊戲之前先看）
- 名號寫在卷軸上，掛在高處燈架。人、雜念、任何東西都碰不到、踩不到、也不會從上面經過。`tests/monkey.mjs` 會檢查。
- 玩家碰的是下方的「心燈」。答錯時只有心燈散開、再聚回來，卷軸不動、不碎、不掉。
- 人不穿過任何模型：地面、踏板、石板、升降柱、燈都是實心的，人偶多大，判定的框就多大。`tests/clip.mjs` 會檢查，重疊要是 0。
- 卷軸要移動之前先收捲，到位再展開。
- 不畫仙佛形象，不把名號當敵人、道具、暱稱或獎品。榜上名字不能用名號。
- 一百叩首用「十叩燈」點十下，不真的敲一百次。
- 口令文字只放在 `data.js`。要改字只改那裡，改完重跑字型（見下）。

## 檔案
| 檔案 | 內容 |
|---|---|
| `data.js` | 口令全文、口訣、章節 |
| `sim.js` | 規則和物理。手機、伺服器、測試共用；不能用 `Math.sin`、`Math.random`、真實時間 |
| `seeds.js` | 終章題庫種子（用機器人挑過，題目段時間相近） |
| `render.js`、`art.js` | 3D 畫面、材質，全部用程式畫 |
| `main.js`、`style.css`、`index.html` | 介面、操作、成績 |
| `net.js` | 連英雄榜伺服器（`zhili-worker/`） |
| `bot.js` | 測試用機器人 |

## 字型
`fonts/zhili-song.woff2` 是思源宋體（Noto Serif TC Black）的子集，`fonts/zhili-ui.woff2` 是粉圓體（Huninn）的子集，都是 SIL OFL 1.1 授權。只含遊戲用到的字，加了新字要重新做子集。

## 測試
```bash
node islands/zhili-game/tests/run.mjs 7 1        # 機器人走一章，並重跑紀錄核對
node islands/zhili-game/tests/monkey.mjs 2 1 3   # 亂按：恭敬、不會卡關
node islands/zhili-game/tests/humans.mjs 1,2 2 第一次玩 2   # 模擬玩家的難度（最後一個數字：2 跟著唸、1 看口訣、0 自己來）
node islands/zhili-game/tests/clip.mjs            # 穿模、卡在半空，七章都要 0
node islands/zhili-game/tests/misfire.mjs         # 跑著跳過去碰到燈的比例
node islands/zhili-game/tests/sfx.test.mjs        # 切走再切回來，聲音要接得回來
node islands/zhili-game/tests/noline.mjs 402x874  # 提示字和「背過」不斷行（要瀏覽器）
node islands/zhili-game/tests/chain.mjs 1 0 3     # 一章接一章走不走得到底（從第幾章、哪一遍、種子）
node islands/zhili-game/tests/cover.mjs 874x402    # 名號有沒有被時間、章名、「背過」蓋到（要瀏覽器）
node islands/zhili-game/tests/joins.mjs 1,2       # 建築、樹有沒有接好（要瀏覽器，套件見 tests/lib.mjs 開頭）
```
網址參數（測試用）：`?ch=3&hint=0&seed=5` 直接開某一章、`&touch=1` 顯示觸控鈕、`&low=1` 省電畫面。
