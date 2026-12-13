# 群島人偶穿模檢查

在 Node 裡跑群島的場景和動畫（沒有畫面），每一格都量人偶、跑步的何珈貞、心魔島的鬼魂有沒有穿進樹、燈籠、攤位這些東西。

```
tools/islands-clipcheck/check.sh        # 廣場 120 人、模擬 40 秒
tools/islands-clipcheck/check.sh 20 30  # 廣場 20 人、模擬 30 秒
```

- 第一次會自動裝 three@0.160.0（跟網頁用的同一版）。需要 Node 18 以上和 python3。
- 輸出每座島「[人偶數, 穿模數]」，穿進物件超過 0.15 公尺的會逐筆列出位置和物件；全部 0 才算過。
- 改了群島的擺設（加樹、加攤位、移人偶）之後跑一次，再上架。
- build/、node_modules/、scan.json、scan.log 是跑出來的東西，不用上傳。
