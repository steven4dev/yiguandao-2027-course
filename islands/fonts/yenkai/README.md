# 王漢宗顏楷體繁（題字用子集）

- 原字型：王漢宗顏楷體繁（HanWangYanKai），(C) Dr. Hann-Tzong Wang 2002-2004，GNU GPL v2 或更新版本授權（王漢宗自由字型）。
- 這裡只收題字用到的字：理無二致道本一體新道親法會歡迎您全真道院（pyftsubset 轉 woff2）。
- 用在：法會小天使 3D 講臺柱上金字、紅布條，全真道院大門柱「全真道院」（islands/temple-kit.js 的 loadTitleFont）。
- 要加新題字時，用原始 ttf 重新跑：
  `pyftsubset 王漢宗顏楷體繁.ttf --text="（全部題字）" --flavor=woff2 --output-file=hanwang-yenkai-title.woff2`
