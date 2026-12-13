// 全真群島・金鐘 🔔：心魔島「守時篇」（?pack=shoushi）第一招「鐘聲響起」用來取代從天而降的金光柱
// 造型照 🔔 圖示：圓頂、往下外擴的喇叭口、口緣一圈厚邊、肩上和腰上兩道金箍、頂上一顆圓鈕＋吊環、口裡露出一顆鐘錘。
// 金屬金需要反光環境才會亮，做法同 naga.js（六張漸層小圖做的暖色環境）。
// 用法：const B = makeBell(THREE); scene.add(B.group)；B.group 高約 1（口緣在 y=0，往上長），要多少大小自己 scale。
// 同一個造型要很多顆：B.clone() 共用幾何與材質。
export function makeBell(THREE, { glow = 1 } = {}) {
  const env = (() => {
    const face = (top, bot, spots) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      for (const [x, y, rr, col] of spots) { const s = g.createRadialGradient(x, y, 0, x, y, rr); s.addColorStop(0, col); s.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); } return c; };
    const side = (sp) => face('#fff1cf', '#3a2412', sp);
    const t = new THREE.CubeTexture([side([[20, 14, 18, '#ffffff']]), side([[44, 18, 14, '#fff8e0']]), face('#fffaf0', '#ffe8b0', [[32, 32, 30, '#ffffff']]), face('#2a1a10', '#140c08', []), side([[32, 10, 22, '#ffffff']]), side([[10, 22, 12, '#fff0c0']])]);
    t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  })();
  const metal = (color, ei = 0.35) => { const m = new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.3, envMap: env, envMapIntensity: 1.3, emissive: '#5a3406', side: THREE.DoubleSide }); m.emissiveIntensity = ei * glow; return m; };
  const gold = metal('#ffc83a'), deep = metal('#d89418', 0.3), inner = new THREE.MeshStandardMaterial({ color: '#5a3008', metalness: 0.6, roughness: 0.55, envMap: env, side: THREE.BackSide });

  // 鐘身：側面輪廓轉一圈（口緣 y=0 → 頂 y=0.86），口緣往外翻一點
  const prof = [[0.5, 0], [0.54, 0.02], [0.53, 0.06], [0.47, 0.1], [0.41, 0.2], [0.37, 0.34], [0.34, 0.5], [0.32, 0.64], [0.29, 0.74], [0.22, 0.82], [0.12, 0.86], [0, 0.875]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const bodyG = new THREE.LatheGeometry(prof, 40);
  const parts = [];
  const add = (g, m, f) => { const mesh = new THREE.Mesh(g, m); if (f) f(mesh); parts.push(mesh); };
  add(bodyG, gold);
  add(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x * 0.94, v.y * 0.97)), 40), inner);   // 鐘口裡面暗暗的
  const band = (r, y, t) => add(new THREE.TorusGeometry(r, t, 10, 40), deep, (m) => { m.rotation.x = Math.PI / 2; m.position.y = y; });
  band(0.515, 0.035, 0.035);   // 口緣厚邊
  band(0.4, 0.22, 0.022);       // 腰箍
  band(0.305, 0.7, 0.02);       // 肩箍
  add(new THREE.SphereGeometry(0.075, 18, 12), deep, (m) => { m.position.y = 0.9; });   // 頂上圓鈕
  add(new THREE.TorusGeometry(0.075, 0.025, 8, 20), gold, (m) => { m.position.y = 0.99; });   // 吊環
  add(new THREE.SphereGeometry(0.1, 18, 12), deep, (m) => { m.position.y = 0.02; });   // 口裡的鐘錘
  add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), deep, (m) => { m.position.y = 0.17; });

  const build = () => { const g = new THREE.Group(); for (const p of parts) g.add(p.clone()); return g; };
  const group = build();
  return { group, clone: build, mats: [gold, deep, inner] };
}
