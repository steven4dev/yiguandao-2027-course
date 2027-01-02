四個字型都是 SIL Open Font License 1.1，只切出這份簡報用到的字（來源 github.com/google/fonts）。
改了 `index.html` 的文字後要重新切字，否則新字會改用電腦內建字型：
- kai.woff2：霞鶩文楷 LXGW WenKai TC Bold（ofl/lxgwwenkaitc），初級部一年級的標題
- serif.woff2：Noto Serif TC（ofl/notoseriftc，字重 900），初級部一年級原本的標題字，留著可換回
- sans.woff2：Noto Sans TC（ofl/notosanstc）
- lub.woff2：WDXL Lubrifont SC（ofl/wdxllubrifontsc），社青班的標題
- kai-zhen.woff2：只有一個「真」字，取自霞鶩文楷（npm 的 lxgw-wenkai-webfont，同為 OFL 1.1），因為 TC 版的「真」是異體寫法「眞」
- 切 lub 時要加 `--layout-features=`（空的），不然「真」也會變成「眞」
