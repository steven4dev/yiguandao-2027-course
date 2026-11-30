#!/usr/bin/env python3
"""把手寫字型切成很多小塊 woff2（每塊約 48 個字），網頁只下載用得到的字。

真心話冒險島的天燈用這套字。原始字型是「辰宇落雁體 2.0 細體」（OFL 1.1，作者 Wang, Li-Yu 與 Liu, Wei-Chen，
https://github.com/Chenyu-otf/chenyuluoyan_thin）。OFL 規定改作版本不能沿用保留名稱「辰宇落雁」「Chenyuluoyan」，
所以切出來的字型內部名稱和 CSS 字型名稱都改叫「Truth Hand」；授權全文在同一個資料夾的 OFL.txt。

用法（需要 fonttools 和 brotli：pip install fonttools brotli）：
    python3 build.py 原始字型.ttf
會在這個資料夾產生 th-000.woff2、th-001.woff2⋯⋯和 truth-hand.css。
"""
import os
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

FAMILY = 'Truth Hand'
CHUNK = 48
HERE = os.path.dirname(os.path.abspath(__file__))


def rename(font):
    """拿掉原本的字型名稱（保留名稱），換成 Truth Hand；版權與授權說明保留。"""
    name = font['name']
    for rec in list(name.names):
        if rec.nameID in (1, 3, 4, 6, 16, 17, 18, 21, 22):
            name.removeNames(nameID=rec.nameID)
    for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
        name.setName(FAMILY, 1, pid, eid, lid)
        name.setName('Regular', 2, pid, eid, lid)
        name.setName(FAMILY + ' Regular; derived from a font licensed under OFL 1.1', 3, pid, eid, lid)
        name.setName(FAMILY, 4, pid, eid, lid)
        name.setName('TruthHand-Regular', 6, pid, eid, lid)


def ranges(cps):
    """把碼位列表合併成 CSS 的 unicode-range。"""
    out, start, prev = [], cps[0], cps[0]
    for c in cps[1:] + [None]:
        if c is not None and c == prev + 1:
            prev = c
            continue
        out.append(f'U+{start:X}' if start == prev else f'U+{start:X}-{prev:X}')
        if c is not None:
            start = prev = c
    return ', '.join(out)


def main(src):
    cps = sorted(TTFont(src).getBestCmap())
    # 英數、標點等非中日韓的字放在第一塊；中文字照碼位每 CHUNK 個字一塊
    latin = [c for c in cps if c < 0x2E80]
    cjk = [c for c in cps if c >= 0x2E80]
    chunks = [latin] + [cjk[i:i + CHUNK] for i in range(0, len(cjk), CHUNK)]
    css = [f'/* {FAMILY}：改作自「辰宇落雁體 2.0 細體」，SIL Open Font License 1.1（見 OFL.txt）。由 build.py 產生，請勿手改 */']
    for i, chunk in enumerate(chunks):
        font = TTFont(src)
        opt = Options()
        opt.flavor = 'woff2'
        opt.layout_features = ['*']
        opt.name_IDs = ['*']
        opt.name_languages = ['*']
        opt.notdef_outline = False
        opt.hinting = False
        sub = Subsetter(opt)
        sub.populate(unicodes=chunk)
        sub.subset(font)
        rename(font)
        fn = f'th-{i:03d}.woff2'
        font.flavor = 'woff2'
        font.save(os.path.join(HERE, fn))
        css.append(f"@font-face {{ font-family: '{FAMILY}'; font-style: normal; font-weight: 400; font-display: swap; "
                   f"src: url('{fn}') format('woff2'); unicode-range: {ranges(chunk)}; }}")
    with open(os.path.join(HERE, 'truth-hand.css'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(css) + '\n')
    print(f'{len(chunks)} 塊')


if __name__ == '__main__':
    main(sys.argv[1])
