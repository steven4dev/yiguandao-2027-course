#!/bin/bash
# 把 islands/index.html 裡的主程式抽出來，換成可以在 Node 跑的版本（沒有畫面，只跑場景和動畫）
set -e
H=$(cd "$(dirname "$0")" && pwd)
REPO=$(cd "$H/../.." && pwd)
D=$H/build/islands
rm -rf "$D"; mkdir -p "$D"; cp -r "$REPO/islands/." "$D/"
S=$(grep -n '^<script type="module">' "$D/index.html" | head -1 | cut -d: -f1)
E=$(awk -v s=$S 'NR>s && /^<\/script>/{print NR; exit}' "$D/index.html")
awk -v s=$S -v e=$E 'NR>s && NR<e' "$D/index.html" > "$D/main.mjs"
N=$H/node_modules/three
sed -i \
 -e "s#from 'three'#from '$N/build/three.module.js'#" \
 -e "s#from 'three/addons/#from '$N/examples/jsm/#" \
 -e "s#new THREE.WebGLRenderer(#new globalThis.__FakeRenderer(#" \
 -e "s#^function offscreen(o) {#function offscreen(o) { return false;#" \
 -e "s#^const composer = new EffectComposer(renderer);#const composer = new globalThis.__Fake(renderer);#" \
 -e "s#^composer.addPass(new RenderPass(scene, camera));#composer.addPass(new globalThis.__Fake(scene, camera));#" \
 -e "s#^const hTilt = new ShaderPass(HorizontalTiltShiftShader), vTilt = new ShaderPass(VerticalTiltShiftShader);#const hTilt = new globalThis.__Fake(HorizontalTiltShiftShader), vTilt = new globalThis.__Fake(VerticalTiltShiftShader);#" \
 -e "s#composer.addPass(hTilt); composer.addPass(vTilt); composer.addPass(new OutputPass());#composer.addPass(hTilt); composer.addPass(vTilt); composer.addPass(new globalThis.__Fake());#" \
 "$D/main.mjs"
printf '\nglobalThis.__H = { syncPlaza, syncVisitors, syncCrowd, MASTERS, THREE, scene, animators, walkers, islands, OBST, obstOf, TEACHERS, islOf, TEMPLE, camera };\n' >> "$D/main.mjs"
echo "built $(wc -l < "$D/main.mjs") lines"
