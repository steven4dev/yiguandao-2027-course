#!/usr/bin/env python3
"""把頁面用到的字切成小字型檔。內容改了就重跑：python3 fonts/build.py <放原始字型的資料夾>
原始字型（SIL OFL 1.1）：github.com/google/fonts 的 ofl/wdxllubrifontsc、ofl/notosanstc"""
import sys, re, glob, os, subprocess
here = os.path.dirname(os.path.abspath(__file__)); src = sys.argv[1]
txt = ''.join(open(f, encoding='utf8').read() for f in glob.glob(here + '/../*.html') + glob.glob(here + '/../*.js') + glob.glob(here + '/../pages/*.js'))
chars = ''.join(sorted({c for c in txt if ord(c) < 0x2000 and c.isprintable() or 0x2010 <= ord(c) < 0x2700 or 0x3000 <= ord(c) < 0xA000 or 0xFF00 <= ord(c) < 0xFFEF}))
open('/tmp/gb-chars.txt', 'w', encoding='utf8').write(chars)
TITLE = '123一三下世中九事什仙件伽使們全六冊冒分到台同吧和善單圓圖地場塵壺夜大天完專對小就山島已希幕年幹廚得徽心忠怎恕意成我手投拂提攻新日春是會有望次法派流淨清滿漂濟火煙玄瑜瓶略疑登的目相真神禮空章節簡群義聚舞船荒菩落行衣褪話誕讀變讓起趣跨這速過那部錄鐘鑑關險靈青題養魔麼了來它把已知經逛道，！／？'   # 大標題才用 Lubrifont；用 SC 版是因為它的「真」是平常寫的寫法
for name, out, t in (('WDXLLubrifontSC-Regular.ttf', 'title', '--text=' + TITLE), ('NotoSansTC[wght].ttf', 'text', '--text-file=/tmp/gb-chars.txt')):
    subprocess.check_call(['pyftsubset', f'{src}/{name}', t, '--flavor=woff2', '--layout-features=' + ('' if out == 'title' else '*'), f'--output-file={here}/{out}.woff2'])
print(len(chars), [(f, os.path.getsize(f'{here}/{f}.woff2')) for f in ('title', 'text')])
