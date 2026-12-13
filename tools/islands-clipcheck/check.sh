#!/bin/bash
# 用法：tools/islands-clipcheck/check.sh [廣場人數，預設 120] [模擬秒數，預設 40]
# 列出每座島「人偶數／穿模數」，穿進物件超過 0.15 公尺的會逐筆列出；全部 0 才算過
set -e
H=$(cd "$(dirname "$0")" && pwd); cd "$H"
[ -d node_modules/three ] || npm i --no-save --silent three@0.160.0
./build.sh
CROWD=${1:-120} DUR=${2:-40} FPS=15 node scan.mjs 2> scan.log
python3 - <<'PY'
import json,sys
d=json.load(open('scan.json')); r={}; bad=0
for m in d['movers']:
  hs=[h for h in m['hits'] if h['pen']>0.15 and h['miny']>-0.5]   # miny<-0.5 是島本身的地面，不算
  if m['walker'] or (m['isle']=='c6' and m['y'][0]<0.1) or (m['isle']=='xinmo' and m['y'][1]-m['y'][0]>0.4):
    k=m['isle']; r.setdefault(k,[0,0]); r[k][0]+=1; r[k][1]+=bool(hs); bad+=bool(hs)
    if hs: print('穿模', m['isle'], m.get('home'), [(h['what'],h['at'],h['pen']) for h in hs[:2]])
print({k:v for k,v in r.items()})
print('全部通過' if not bad else f'有 {bad} 個穿模'); sys.exit(1 if bad else 0)
PY
