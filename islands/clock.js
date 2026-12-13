// 全真群島・鬧鐘 ⏰：心魔島「守信篇」（?pack=shoushi）第三招「準時集合」的時鐘隕石
// 造型照 ⏰ 圖示：紅色圓鐘身、金色鐘框、白色鐘面（12／3／6／9 與刻度）、頭上兩顆金色鈴鐺＋中間的小槌、底下兩隻腳。
// 鐘面朝 +z，中心在原點，直徑 1（不含鈴鐺與腳）。要多少大小自己 scale。
// 每個 clone() 的 userData.hr／userData.min 是時針、分針（繞 z 轉；0＝指向 12 點，正值往逆時針，所以順時針要給負值）。
export function makeClock(THREE, { glow = 1 } = {}) {
  const env = (() => {
    const face = (top, bot, spots) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      for (const [x, y, rr, col] of spots) { const s = g.createRadialGradient(x, y, 0, x, y, rr); s.addColorStop(0, col); s.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); } return c; };
    const side = (sp) => face('#fff1cf', '#3a2412', sp);
    const t = new THREE.CubeTexture([side([[20, 14, 18, '#ffffff']]), side([[44, 18, 14, '#fff8e0']]), face('#fffaf0', '#ffe8b0', [[32, 32, 30, '#ffffff']]), face('#2a1a10', '#140c08', []), side([[32, 10, 22, '#ffffff']]), side([[10, 22, 12, '#fff0c0']])]);
    t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  })();
  const metal = (color, emissive, ei = 0.35, rough = 0.3) => { const m = new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: rough, envMap: env, envMapIntensity: 1.3, emissive }); m.emissiveIntensity = ei * glow; return m; };
  const gold = metal('#ffc83a', '#5a3406'), red = metal('#e8323a', '#5a0a10', 0.45, 0.38), dark = new THREE.MeshBasicMaterial({ color: '#2a1630' });

  // 鐘面：白底、外圈刻度、12／3／6／9 大字
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 110, 10, 128, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#fff1cc'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a1630'; g.lineCap = 'round';
  for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, big = i % 5 === 0, r0 = big ? 100 : 108; g.lineWidth = big ? 7 : 3; g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke(); }
  g.fillStyle = '#2a1630'; g.font = '900 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [['12', 0], ['3', 1], ['6', 2], ['9', 3]].forEach(([s, q]) => { const a = (q / 4) * Math.PI * 2; g.fillText(s, 128 + Math.sin(a) * 74, 131 - Math.cos(a) * 74); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const faceM = new THREE.MeshBasicMaterial({ map: tex });

  const parts = [];
  const add = (geo, m, f) => { const mesh = new THREE.Mesh(geo, m); if (f) f(mesh); parts.push(mesh); return mesh; };
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 48), red, (m) => { m.rotation.x = Math.PI / 2; });               // 鐘身
  add(new THREE.TorusGeometry(0.47, 0.05, 12, 48), gold, (m) => { m.position.z = 0.12; });                         // 前框
  add(new THREE.CircleGeometry(0.44, 48), faceM, (m) => { m.position.z = 0.125; });                                 // 鐘面
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, (m) => { m.position.set(sx * 0.3, 0.5, 0); m.rotation.z = -sx * 0.5; });   // 頭上兩顆鈴
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), gold, (m) => { m.position.set(sx * 0.26, 0.44, 0); m.rotation.z = -sx * 0.5; });
    add(new THREE.CylinderGeometry(0.035, 0.05, 0.18, 8), gold, (m) => { m.position.set(sx * 0.3, -0.52, 0); m.rotation.z = sx * 0.45; });                      // 腳
  }
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 6), gold, (m) => { m.position.set(0, 0.56, 0); });              // 中間的小槌
  add(new THREE.SphereGeometry(0.045, 10, 8), gold, (m) => { m.position.set(0, 0.64, 0); });
  add(new THREE.SphereGeometry(0.04, 10, 8), gold, (m) => { m.position.set(0, 0, 0.14); });                         // 指針軸心

  const hand = (len, w) => { const geo = new THREE.BoxGeometry(w, len, 0.02); geo.translate(0, len / 2 - 0.04, 0); return geo; };
  const hrG = hand(0.24, 0.05), minG = hand(0.36, 0.032);
  const build = () => {
    const grp = new THREE.Group(); for (const p of parts) grp.add(p.clone());
    const hr = new THREE.Mesh(hrG, dark), min = new THREE.Mesh(minG, dark); hr.position.z = 0.135; min.position.z = 0.145;
    grp.add(hr, min); grp.userData.hr = hr; grp.userData.min = min; return grp;
  };
  const group = build();
  return { group, clone: build, mats: [gold, red, faceM] };
}
