// 執禮之路・3D 畫面：走到哪蓋到哪、走過就拆。只讀遊戲狀態，不影響規則。
import { createArt } from './art.js';
import { BREAK, PH, rng, moverPos, foePos, lampPos, segClockOf, gateOpen, gusting, CR_GONE, HZ, BEAM_Y, SCROLL_Y } from './sim.js';
import { chars, text } from './data.js';

export const ENV = {
  1: { top: '#3c8ad8', mid: '#8fcbf0', hor: '#fdf0d0', sun: '#ffe2ae', si: 3.1, sd: [-.55, .9, .75], hs: '#d6eaff', hg: '#b99fae', hi: 1.75, fog: '#d9ecec', far: ['#7fb0a8', '#9cc58a', '#a9cf7c'], cloud: '#ffffff', water: '#6fc3c9' },
  2: { top: '#5f9f86', mid: '#b9d79a', hor: '#fbf0b4', sun: '#ffe9a0', si: 2.9, sd: [.35, 1, .7], hs: '#dcecc0', hg: '#6d7a52', hi: 1.6, fog: '#c3d69a', far: ['#7fa878', '#4f8656', '#2f6844'], cloud: '#fff8dc', water: '#3f8a74', wood: 1 },
  3: { top: '#111d47', mid: '#2c4a8c', hor: '#7b95c8', sun: '#c4d6ff', si: 2.2, sd: [.5, .9, .7], hs: '#8fa6e6', hg: '#46406f', hi: 1.75, fog: '#4d67a6', far: ['#4a62a0', '#38568a', '#2f5276'], cloud: '#8ea3d8', water: '#36598f', night: 1 },
  4: { top: '#3a7ccb', mid: '#9ccbea', hor: '#ffe6ba', sun: '#ffd08c', si: 3.3, sd: [.75, .7, .7], hs: '#dcecff', hg: '#c08f7c', hi: 1.6, fog: '#e4e8f4', far: ['#6ea4f6', '#6a9ae2', '#8aa878'], cloud: '#fff6e6', water: '#fff2de', cloudsea: 1 },
  5: { top: '#070b2e', mid: '#23347f', hor: '#d08cb8', sun: '#e2dcff', si: 2.3, sd: [-.4, .9, .75], hs: '#9fb2f2', hg: '#5a4a86', hi: 1.85, fog: '#46509c', far: ['#4a5aa8', '#36468c', '#2a3a76'], cloud: '#8f9ade', water: '#27367f', night: 1, starsea: 1 },
  6: { top: '#5c8ccc', mid: '#f5cdbb', hor: '#ffedc0', sun: '#ffd9a8', si: 2.9, sd: [-.75, .6, .7], hs: '#ffe9e0', hg: '#a88fae', hi: 1.7, fog: '#f0dcec', far: ['#a296f6', '#9a8ae0', '#a0ad86'], cloud: '#fff0e6', water: '#fff0e2', cloudsea: 1 },
  noon: { top: '#2f86dc', mid: '#8ed0f4', hor: '#eaf8f2', sun: '#fff4d6', si: 3.2, sd: [.1, 1, .7], hs: '#dff0ff', hg: '#a99c9c', hi: 1.8, fog: '#e2f2f2', far: ['#86baf0', '#86b4cc', '#93b47c'], cloud: '#ffffff', water: '#f6fbff', cloudsea: 1 },
  dusk: { top: '#2f3470', mid: '#d9786c', hor: '#ffc680', sun: '#ffa766', si: 2.7, sd: [.85, .5, .7], hs: '#ffc6b0', hg: '#6a5488', hi: 1.55, fog: '#eaa583', far: ['#9a6fa4', '#8c6488', '#76587a'], cloud: '#ffc9a8', water: '#ffcfb0', cloudsea: 1 },
};
const PER = { zao: 6, wu: 'noon', wan: 'dusk' };
// 地面樣式：[頂面材質, 頂面色, 正面材質, 正面色, 草色 根/尖]
const LAND = {
  1: ['ground', '#93c75a', 'cliff', '#cda77c', '#568a38', '#bfe06c'], 2: ['pave', '#b5b78c', 'mason', '#b3ad92', '#3f7a3a', '#9acb58'], 3: ['pave', '#aeb6c8', 'mason', '#a2a9bd', '#3f6f62', '#86b48c'],
  4: ['ground', '#b6c265', 'cliff', '#d3a883', '#7f8d3c', '#dccf6c'], 5: ['pave', '#d2d4e4', 'mason', '#c2c4da', '#5d6fa0', '#a9b4e0'], 6: ['ground', '#a9c164', 'cliff', '#c9a98c', '#6f8d40', '#d6d878'],
};

export function createRenderer(THREE, canvas, opt = {}) {
  const A = createArt(THREE, opt), { M, G, C } = A, LOW = A.LOW;
  const R = new THREE.WebGLRenderer({ canvas, antialias: !LOW, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  R.shadowMap.enabled = !LOW; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, 1, 400); scene.fog = new THREE.Fog('#fff', 34, 170);
  const hemi = new THREE.HemisphereLight('#fff', '#888', 1.5), sun = new THREE.DirectionalLight('#fff', 2.5); scene.add(hemi, sun, sun.target); sun.castShadow = !LOW; const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 14; sc.bottom = -10; sc.near = 1; sc.far = 70; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 4;

  // ───────── 天空、雲、遠山、水 ─────────
  const skyU = { top: { value: C('#fff') }, mid: { value: C('#fff') }, hor: { value: C('#fff') }, sunC: { value: C('#fff') }, sunP: { value: new THREE.Vector2(.3, .7) }, night: { value: 0 }, gal: { value: 0 }, t: { value: 0 }, asp: { value: 1.7 } };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: skyU, depthWrite: false, depthTest: false, fog: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: `varying vec2 v; uniform vec3 top, mid, hor, sunC; uniform vec2 sunP; uniform float night, gal, t, asp;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main(){ float y = clamp((v.y - .34) / .66, 0., 1.); vec3 c = mix(hor, mid, smoothstep(0., .42, y)); c = mix(c, top, smoothstep(.3, 1., y)); vec2 d = (v - sunP) * vec2(asp, 1.); float r = length(d);
      c += sunC * (.34 * exp(-r * 3.2) + .3 * exp(-r * 12.)) * (1. - .72 * night); float disk = smoothstep(.062, .056, r) * night; c = mix(c, vec3(1., .97, .86), disk);
      if (night > .01) { vec2 g = v * vec2(asp, 1.) * 46.; vec2 i = floor(g); float s = h(i); vec2 f = fract(g) - vec2(h(i + 3.), h(i + 7.)) * .8 - .1; float tw = .6 + .4 * sin(t * 2. + s * 40.); c += night * step(.82, s) * smoothstep(.075, .0, length(f)) * tw * smoothstep(.1, .5, y); }
      if (gal > .01) { vec2 q = v * vec2(asp, 1.); float s = q.y - .62 - (q.x - asp * .5) * .34, w = exp(-s * s * 60.), n = nz(q * 5.) * .6 + nz(q * 13.) * .4; c += gal * w * smoothstep(.36, .5, v.y) * (vec3(.42, .36, .66) * (.35 + n) + vec3(.5, .3, .42) * smoothstep(.55, .9, n)); vec2 g = q * 74.; vec2 i = floor(g); float k = h(i + 5.); vec2 f = fract(g) - vec2(h(i + 11.), h(i + 17.)) * .7 - .15; c += gal * (.3 + .7 * w) * step(.8, k) * smoothstep(.05 + .12 * h(i + 23.), .0, length(f)) * smoothstep(.36, .5, v.y); }
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const clouds = []; for (let i = 0; i < 13; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, .5), new THREE.MeshBasicMaterial({ map: A.cloud(i % 5), transparent: true, depthWrite: false, fog: false })); const s = 26 + (i * 37 % 34); m.scale.set(s * (i % 2 ? -1 : 1), s, 1); m.position.set((i * 53 % 200) - 100, 12 + (i * 29 % 34), -128 + i); m.renderOrder = -9; m.userData = { x: m.position.x, v: .25 + (i % 4) * .12, y: m.position.y, s }; scene.add(m); clouds.push(m); }
  const PERIOD = 180, ridges = [];
  const ridge = (z, base, amp, seed, brush, trees) => {
    const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6], f = (x) => { const u = x / PERIOD * 6.2832; return base + amp * (.5 * Math.sin(u * 2 + ph[0]) + .3 * Math.sin(u * 5 + ph[1]) + .16 * Math.sin(u * 11 + ph[2]) + .06 * Math.sin(u * 23 + ph[3])); };
    const N = 220, g = new THREE.BufferGeometry(), p = [], c = [], u = [], n = [], ix = [], rows = 5; for (let i = 0; i <= N; i++) { const x = (i / N - .5) * PERIOD * 2, h = f(x), sl = (f(x + 1) - f(x - 1)) / 2; for (let j = 0; j < rows; j++) { const k = j / (rows - 1); p.push(x, j ? -4 + (h + 4) * k : -16, z + (1 - k) * 9); u.push(x * .05, k * h * .06); const q = Math.min(1, .62 + k * .42 - sl * .3 + (r() - .5) * .06); c.push(q, q, q * (.96 + .04 * k)); n.push(-sl * .8, .75, .65); } } for (let i = 0; i < N; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: brush }); const o = new THREE.Group(), me = new THREE.Mesh(g, m); o.add(me); let tm = null;
    if (trees && !LOW) { const b = A.bake(), rr = rng(seed + 5); for (let i = 0; i < trees; i++) { const x = (rr() - .5) * PERIOD, s = 1.1 + rr() * 1.5, k = .35 + rr() * .55, y = -4 + (f(x) + 4) * k, zz = z + (1 - k) * 9 + .6; for (const dx of [0, PERIOD, -PERIOD]) if (Math.abs(x + dx) < PERIOD) for (let q = 0; q < 5; q++) { const a = rr() * 6.28; b.card('leaf', x + dx + Math.cos(a) * s * .5, y + s * (.4 + rr() * .5), zz + rr() * .4, s * 1.2, s, { n: [Math.cos(a) * .5, .8, .4], c: C('#ffffff').multiplyScalar(.6 + rr() * .5), rz: a }); } } const tg = new THREE.Group(); b.done(tg); tm = new THREE.MeshLambertMaterial({ vertexColors: true, map: M.leaf.map, alphaTest: .45 }); tg.children.forEach((q) => { q.material = tm; q.castShadow = q.receiveShadow = false; o.add(q); }); }
    scene.add(o); ridges.push({ o, m, tm, z, f }); return f; };
  const brush = A.T('brush', 512, 512, (g, w, h, r) => { g.fillStyle = '#e9e9e4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { g.save(); g.translate(r() * w, r() * h); g.rotate(-.3 + r() * .6); g.fillStyle = `rgba(${r() < .5 ? '170,176,170' : '255,255,250'},${.1 + r() * .2})`; g.beginPath(); g.ellipse(0, 0, 14 + r() * 46, 4 + r() * 12, 0, 0, 7); g.fill(); g.restore(); } });
  ridge(-104, 13, 12, 11, brush, 0); ridge(-66, 5.6, 6.2, 23, brush, 70); ridge(-38, 1.4, 2.8, 37, brush, 110);
  const waterU = { map: { value: A.water() }, col: { value: C('#fff') }, fogC: { value: C('#fff') }, t: A.uTime, cx: { value: 0 }, sea: { value: 0 }, star: { value: 0 } };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 90, 1, 1), new THREE.ShaderMaterial({ uniforms: waterU, vertexShader: 'varying vec3 w; varying float d; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; vec4 q = viewMatrix * p; d = -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: `varying vec3 w; varying float d; uniform sampler2D map; uniform vec3 col, fogC; uniform float t, sea, star;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){ vec2 u = w.xz * vec2(.055, .1); float a = texture2D(map, u + vec2(t * .012, t * .006)).r, b = texture2D(map, u * 1.7 - vec2(t * .016, 0.)).r; float wv = smoothstep(.0, .22, a + b - 1.72); vec3 c = mix(col * .84, col * 1.12 + .05, wv); c += .4 * smoothstep(.2, .3, a + b - 1.72) * (1. - smoothstep(20., 60., d)); c = mix(c, col * .7, .35 * (1. - smoothstep(22., 40., d)));
      vec3 k = mix(col * .86, vec3(1.), smoothstep(.72, .98, texture2D(map, w.xz * vec2(.016, .035) + vec2(t * .006, 0.)).g * .6 + .4 * texture2D(map, w.xz * vec2(.03, .07) - vec2(t * .004, 0.)).g)); c = mix(c, k, sea);
      if (star > .01) { vec2 g = w.xz * vec2(1.5, 2.6) + vec2(t * .25, 0.); vec2 i = floor(g); float s = h(i); vec2 f = fract(g) - .5; c += star * step(.8, s) * smoothstep(.3, 0., length(f)) * (.55 + .45 * sin(t * 2.4 + s * 50.)) * vec3(.95, .9, 1.); }
      c = mix(c, fogC, smoothstep(34., 120., d)); gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }` })); water.rotation.x = -Math.PI / 2; water.position.set(0, -2.3, -34); scene.add(water);
  // 雲海：一排排雲浮在水面高度
  const seas = []; for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, .5), new THREE.MeshBasicMaterial({ map: A.cloud(i % 5), transparent: true, depthWrite: false, opacity: 0, fog: true })), z = 2.4 - (i % 23) * 2.3 - (i % 3) * .4, s = (12 + (i * 17 % 9)) * (1 - z * .018); m.scale.set(s * (i % 2 ? 1 : -1), s * .72, 1); m.position.z = z; m.userData = { x: i * 37.3 % 130, v: .35 + (i % 5) * .12, s, y: -3.7 - Math.max(0, z + 9) * .13 + s * .02 }; m.renderOrder = -4 + (z + 60) * .01; scene.add(m); seas.push(m); }

  // ───────── 名號捲軸、匾額 ─────────
  const texCache = new Map();
  const FONT = opt.font || '"ZhiliSong","Noto Serif TC","Songti TC","PMingLiU",serif';
  function scrollTex(id, key) {
    const k = id + (key ? 'k' : ''); if (texCache.has(k)) return texCache.get(k); const cs = id === 'one' ? [{ ch: '一' }, { ch: '叩' }] : id === 'ten' ? [{ ch: '十' }, { ch: '叩' }] : chars(id), n = cs.length, W = 210, H = 512, c = A.mk(W, H), g = c.getContext('2d');
    const cmd = /^(qi|zuoyi|gui|kouqiu|zaikouqiu|guidu|jugong|.*_end|one|ten|k\d|t_.*)$/.test(id), bd = cmd ? ['#5b7f6d', '#8fb29b'] : ['#a4622f', '#e0ab5c'];
    g.fillStyle = bd[0]; g.fillRect(0, 0, W, H); g.fillStyle = bd[1]; for (let y = 0; y < H; y += 22) for (let x = (y / 22 % 2) * 11; x < W; x += 22) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.fill(); } g.fillStyle = '#fbf3df'; g.fillRect(15, 24, W - 30, H - 48); const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(150,112,66,.2)'); q.addColorStop(.18, 'rgba(150,112,66,0)'); q.addColorStop(.85, 'rgba(150,112,66,0)'); q.addColorStop(1, 'rgba(150,112,66,.22)'); g.fillStyle = q; g.fillRect(15, 24, W - 30, H - 48); g.strokeStyle = '#d9b06a'; g.lineWidth = 3; g.strokeRect(20, 29, W - 40, H - 58);
    const fs = Math.min(138, n > 5 ? (H - 60) / n : (H - 84) / n * (n > 4 ? .99 : .96)), lh = Math.min(fs * 1.08, (H - (n > 5 ? 60 : 80)) / n);   /* 名號一律一行直寫，不斷行（Steven 12/26） */ g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${fs}px ${FONT}`;
    const wx = n > 5 ? 1.24 : 1; g.save(); g.scale(wx, 1); cs.forEach((z, i) => { g.fillStyle = key && z.key ? '#c4271c' : '#2a1a12'; g.fillText(z.ch, W / 2 / wx, H / 2 + (i - (n - 1) / 2) * lh + fs * .03); }); g.restore();   /* 六個字的寫扁一點，筆畫才夠大 */
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = { t, w: 1.0 }; texCache.set(k, o); return o;
  }
  const lanternOff = A.lam('#d8cfbd'), lanternOn = new THREE.MeshBasicMaterial({ color: '#ffd98c' }), woodM = A.lam('#7a4b30'), cordM = A.lam('#a8623a'), rodM = A.lam('#6b3d24'), goldM = A.lam('#dba94a'), glowM = new THREE.SpriteMaterial({ map: A.glowT(), color: '#ffcf7a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .9 });
  const lampBody = new THREE.SphereGeometry(.34, 14, 10); lampBody.scale(1, .92, 1);
  function makeLamp(id, ly, key, small) {
    const g = new THREE.Group(), pv = new THREE.Group(), hg = new THREE.Group(), ln = new THREE.Group(); g.add(pv); pv.add(hg); hg.add(ln); pv.position.z = -.2; const mesh = (geo, m, x, y, z, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = true; ln.add(o); return o; };
    const body = mesh(lampBody, lanternOff, 0, ly + .52, 0); mesh(G.cyl, woodM, 0, ly + .84, 0, [.34, .09, .34]); mesh(G.cyl, woodM, 0, ly + .2, 0, [.3, .08, .3]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const rb = mesh(G.pole, woodM, Math.cos(a) * .335, ly + .52, Math.sin(a) * .335, [.022, .56, .022]); rb.castShadow = false; } mesh(G.cone, goldM, 0, ly + .1, 0, [.09, .22, .09]); mesh(G.sph, cordM, 0, ly + .19, 0, [.1, .08, .1]);
    A.fuse(ln, [body]);
    const glow = new THREE.Sprite(glowM.clone()); glow.position.set(0, ly + .52, .1); glow.scale.set(2.3, 2.3, 1); glow.visible = false; ln.add(glow);
    const hook = new THREE.Mesh(G.pole, cordM); hook.rotation.x = Math.PI / 2; hook.scale.set(.05, .3, .05); hook.position.z = .09; pv.add(hook);   // 燈繩掛在捲軸下面那根木桿上
    const T = scrollTex(id, key), top = BEAM_Y - .16, H = small ? 1.5 : 2.42, sy = SCROLL_Y + .06, cord = mesh(G.pole, cordM, 0, (ly + .88 + sy) / 2, 0, [.035, sy - ly - .88, .035]); hg.add(cord);
    const sg = new THREE.Group(); sg.position.y = top - .06; g.add(sg); const sm = new THREE.Mesh(new THREE.PlaneGeometry(T.w, H), new THREE.MeshLambertMaterial({ map: T.t, emissive: '#fff', emissiveMap: T.t, emissiveIntensity: .34, side: THREE.DoubleSide })); sm.geometry.translate(0, -H / 2, 0); sm.position.z = .02; sm.userData.own = 1; sg.add(sm); const rt = new THREE.Mesh(G.cyl, rodM); rt.rotation.z = Math.PI / 2; rt.scale.set(.11, T.w + .22, .11); sg.add(rt); const rb = new THREE.Mesh(G.cyl, rodM); rb.rotation.z = Math.PI / 2; rb.scale.set(.13, T.w + .22, .13); rb.position.y = -H; sg.add(rb); for (const s of [-1, 1]) for (const q of [rt, rb]) { const k = new THREE.Mesh(G.sph, goldM); k.scale.set(.9, .1, .9); k.position.y = s * .5; q.add(k); } for (const s of [-1, 1]) { const w = new THREE.Mesh(G.pole, cordM); w.scale.set(.025, .16, .025); w.position.set(s * T.w * .3, .1, 0); sg.add(w); }
    return { g, pv, hg, ln, body, glow, sg, sm, rb, cord, H, roll: 1, an: 0, av: 0, hop: 0, sd: 0, bt: 0, sh: null };
  }

  // 點錯：燈紙和竹骨散開、飄一下，再聚回原來的樣子。只有燈在動，上面的名號不動
  const shPaper = new THREE.MeshLambertMaterial({ color: '#efe4c8', side: THREE.DoubleSide, emissive: '#ffca78', emissiveIntensity: .25 }), shGeo = new THREE.PlaneGeometry(.27, .3, 2, 1); { const p = shGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.abs(p.getX(i)) * .5); shGeo.computeVertexNormals(); }
  function shards(m, ly) { const o = new THREE.Group(); for (let i = 0; i < 16; i++) { const wood = i > 10, q = new THREE.Mesh(wood ? G.pole : shGeo, wood ? woodM : shPaper), a = i * 2.399, h = ((i * 7) % 11) / 11; if (wood) q.scale.set(.035, .5, .035); q.castShadow = true; q.userData = { a, h, r: .75 + ((i * 5) % 7) * .13, x0: Math.cos(a) * .3, y0: ly + .3 + h * .46, z0: Math.sin(a) * .3, wood }; o.add(q); } m.hg.add(o); return o; }
  const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // ───────── 蓋一段 ─────────
  const rt = []; let L = null, hintKey = false;
  const biomeOf = (s) => (s.arena && s.arena.per) || s.per || s.biome;
  function buildSeg(i) {
    const s = L.segs[i], bi = s.biome, land = LAND[bi], g = new THREE.Group(), b = A.bake(), r = rng(i * 733 + bi * 57 + 9), o = { g, i, movers: [], crs: [], foes: [], lamps: [], springs: [], gate: null, folk: [] };
    const zf = 1.5, zb = -9.5, topC = C(land[1]), frC = C(land[3]);
    const nb = [L.segs[i - 1], s, L.segs[i + 1]].filter(Boolean).flatMap((k) => k.solids.filter((q) => q.t === 'g')), joinL = (q) => nb.some((k) => Math.abs(k.x1 - q.x0) < .02 && k.y1 >= q.y1 - .01), joinR = (q) => nb.some((k) => Math.abs(k.x0 - q.x1) < .02 && k.y1 >= q.y1 - .01);
    for (const q of s.solids) {
      const w = q.x1 - q.x0, cx = (q.x0 + q.x1) / 2;
      if (q.t === 'g') {
        const h = 6.5, jit = (p, n, c) => { const k = .9 + .14 * Math.sin(p.x * .7 + p.z * .5) * Math.cos(p.z * .37); c.multiplyScalar(k); };
        b.add(land[0], G.box, cx, q.y1 - .12, (zf + zb) / 2, { sx: w, sy: .24, sz: zf - zb, c: topC, wuv: land[0] === 'ground' ? .16 : .2, shade: (p, n, c) => { if (n.y < .5) c.lerp(frC, .5); jit(p, n, c); } });
        b.add(land[2], G.box, cx, q.y1 - .22 - h / 2, (zf + zb) / 2 - .06, { sx: w, sy: h, sz: zf - zb - .1, c: frC, wuv: .22, shade: (p, n, c) => { c.multiplyScalar(p.y < -2 ? .74 : 1); } });
        if (land[0] === 'ground') { const f = new THREE.PlaneGeometry(1, 1); b.add('fringe', f, cx, q.y1 - .17, zf + .035, { sx: w, sy: .52, c: C(land[5]).lerp(C(land[4]), .25), ru: w / 4.6 }); for (const sd of [-1, 1]) if (!(sd > 0 ? joinR(q) : joinL(q))) b.add('fringe', f, sd > 0 ? q.x1 + .02 : q.x0 - .02, q.y1 - .17, (zf + zb) / 2, { sx: zf - zb, sy: .52, ry: sd * Math.PI / 2, c: C(land[4]), ru: (zf - zb) / 4.6 }); }
        else { b.add(land[2], A.rbox(1, .22, .34, .05), cx, q.y1 - .07, zf - .06, { sx: w, c: topC.clone().multiplyScalar(1.04), wuv: .3 }); if (bi === 5) { b.add('mason', A.rbox(1, .5, .16, .05), cx, q.y1 + .22, zb + 6.6, { sx: w, c: '#d6d8ea', wuv: .3 }); for (let x = q.x0 + .5; x < q.x1 - .2; x += 2.1) b.add('mason', A.rbox(.26, .9, .28, .06), x, q.y1 + .42, zb + 6.6, { c: '#e2e2f2', wuv: .3 }); } }
        const gr = { c0: land[4], c1: land[5] }, dn = bi === 5 ? .3 : bi === 3 ? 1.3 : 3.2; A.grassRow(b, q.x0 + .1, q.x1 - .1, q.y1, 1.28, r, { ...gr, d: dn, s: .3, dz: .25, fl: bi === 1 || bi === 4 || bi === 6 ? .12 : 0, fc: bi === 4 ? ['#ffd267', '#fff2c8', '#ff9f7a'] : ['#ffffff', '#ffe27a', '#f7a7c0', '#b8c8ff'] });
        for (const z of s.arena && s.arena.cmd ? [-4.4, -5.6, -7, -8.4] : [-2.3, -3.3, -4.5, -5.9, -7.6]) A.grassRow(b, q.x0 + .1, q.x1 - .1, q.y1, z, r, { ...gr, d: dn * 1.1, s: .34 - z * .02, dz: 1.3, fl: bi === 1 || bi === 4 || bi === 6 ? .1 : .02, fc: bi === 4 ? ['#ffd267', '#fff2c8'] : ['#ffffff', '#ffe27a', '#f7a7c0', '#b8c8ff'] });
      } else plat(b, bi, q.x0, w, q.y1, r);
    }
    if (s.home) homeDecor(b, s, r, bi); else decor(b, s, r, bi);
    for (const m of s.movers) { const mg = new THREE.Group(), mb = A.bake(); if (m.col) column(mb, bi, m.w); else plat(mb, bi, 0, m.w, 0, rng(i + 3), m); mb.done(mg); const gl = new THREE.Sprite(glowM.clone()); gl.material.opacity = .4; gl.material.color.set(bi === 3 || bi === 5 ? '#a8c8ff' : '#ffe2a0'); gl.scale.set(m.w * 1.5, 1, 1); gl.position.set(m.w / 2, -.45, .2); if (!m.col) { mg.add(gl); if (bi === 4 || bi === 6) mg.add(nest(m.w)); } g.add(mg); o.movers.push(mg); }
    for (const c of s.crs) { const mg = new THREE.Group(), mb = A.bake(), w = c.x1 - c.x0; mb.add('mason', A.rbox(w, .34, 2.1, .08, c.id, .05), w / 2, -.17, .1, { c: C(land[3]).lerp(C('#ffffff'), .25), wuv: .42 }); mb.add('mason', A.rbox(w * .7, .26, 1.5, .1, c.id + 9, .07), w / 2, -.44, .1, { c: C(land[3]).multiplyScalar(.8), wuv: .42 }); if (bi !== 4 && bi !== 6) for (let k = 0; k < 4; k++) mb.add('mason', A.rbox(w * (.5 - k % 2 * .04), .7, 1.05, .1, c.id + 20 + k, .06), w / 2, -.86 - k * .66, .05, { c: C(land[3]).multiplyScalar(.74 - k * .05), wuv: .42 }); mb.done(mg); mg.position.set(c.x0, c.y1, 0); if (bi === 4 || bi === 6) mg.add(nest(w)); g.add(mg); o.crs.push(mg); }
    for (const f of s.foes) { const m = A.foe(f.air); g.add(m); o.foes.push(m); }
    for (const sp of s.springs) { const mg = new THREE.Group(), leaf = new THREE.Mesh(new THREE.CylinderGeometry(.74, .6, .12, 20), A.lam(bi === 3 ? '#5f9f86' : '#7dbb55')), st = new THREE.Mesh(G.cyl, A.lam('#5b8a45')), rim = new THREE.Mesh(new THREE.TorusGeometry(.72, .06, 8, 24), A.lam('#cfe58a')); leaf.position.y = -.03; rim.position.y = -.01; rim.rotation.x = Math.PI / 2; st.scale.set(.16, .3, .16); st.position.y = .14; leaf.userData.own = rim.userData.own = 1; mg.add(leaf, st, rim); mg.traverse((q) => { q.castShadow = true; }); mg.position.set((sp.x0 + sp.x1) / 2, sp.y, 0); g.add(mg); o.springs.push({ m: mg, k: 0, x0: sp.x0 }); }
    if (s.arena) buildArena(b, s, o, bi, r);
    if (s.kind === 'end') { const x = L.goal; b.add('mason', new THREE.TorusGeometry(2.1, .34, 12, 48), x + .3, 2.15, -1.7, { c: '#e6dcc8', wuv: .4 }); b.add('mason', A.rbox(5.6, .34, 1.2, .08), x + .3, .1, -1.7, { c: '#cfc3ac', wuv: .4 }); A.gable(b, x + .3, 4.5, -1.7, 3.6, 1.7, .8, { c: '#5f7f8a' }); b.add('wood', G.box, x + .3, 4.42, -1.7, { sx: 3, sy: .18, sz: .5, c: '#8f4a36' }); for (const sd of [-1, 1]) A.stoneLamp(b, x + .3 + sd * 3.4, 0, -1.8, 1); const gl = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: .8 })); gl.position.set(x + .3, 2.15, -1.75); g.add(gl); const g2 = new THREE.Sprite(glowM.clone()); g2.scale.set(8, 8, 1); g2.position.set(x + .3, 2.2, -1.3); g.add(g2); }
    o.tris = b.tris; b.done(g); scene.add(g); rt[i] = o;
  }
  // 升降柱：地面長出來的石砌柱子，柱頂鋪木板；柱身一直埋到地底下
  function column(b, bi, w) { const y = -.16; for (let k = 0; k < 4; k++) b.add('wood', A.rbox(w / 4 - .02, .16, 1.9, .04, k, .02), (k + .5) * w / 4, -.08, .1, { c: A.mix('#b98a5c', '#d9b480', (k * 37 % 10) / 10) }); b.add('mason', A.rbox(w - .04, .2, 1.8, .05), w / 2, y - .1, .1, { c: '#d6cab0', wuv: .4 }); for (let k = 0; k < 4; k++) b.add('mason', A.rbox(w - .14, .62, 1.62, .07, 20 + k, .02), w / 2, y - .5 - k * .61, .1, { c: k % 2 ? '#b9ad94' : '#c6baa0', wuv: .42 }); }
  // 撐住踏板的東西：水面上的站在水裡，雲海上的有雲托著，不會憑空浮著
  function pier(b, bi, x, w, y, mv) {
    if (bi === 4 || bi === 6) return; const c = LAND[bi][3], D = mv ? 5.4 : y + 3.3;   // 站到水面下
    if (mv && bi < 3) for (const e of [.16, .84]) for (const z of [-.5, .7]) b.add('wood', G.pole, x + w * e, y - 2.9, z, { sx: .18, sz: .18, sy: 5.4, c: '#7d5638' });
    if (bi === 3) { for (const e of [.14, .86]) for (const z of [-.6, .8]) b.add('plain', G.pole, x + w * e, y - .1 - D / 2, z, { sx: .19, sz: .19, sy: D, c: '#7d9a62' }); for (const z of [-.6, .8]) b.add('plain', G.pole, x + w / 2, y - .75, z, { rz: Math.PI / 2, sx: .12, sz: .12, sy: w * .8, c: '#8a6a44' }); }
    else if (bi === 5) for (let k = 0; k < Math.ceil(D / .79); k++) b.add('mason', A.rbox(w * .62 + (k % 2) * .06, .8, 1.2, .07, 30 + k, .02), x + w / 2, y - .68 - k * .79, .05, { c: C(c).multiplyScalar(.86 - k * .03), wuv: .42 });
  }
  // 會平移的踏板底下是一條筏：短柱架在浮木上，跟著水面走
  function base(b, bi, w, y) { if (bi === 4 || bi === 6) return; const wy = -2.22 - y, h = -.2 - wy, bam = bi === 3; for (const e of [.16, .84]) for (const z of [-.6, .8]) b.add(bam ? 'plain' : 'wood', G.pole, w * e, wy + h / 2, z, { sx: .17, sz: .17, sy: h, c: bam ? '#7d9a62' : '#7d5638' }); for (let k = 0; k < 6; k++) b.add(bam ? 'plain' : 'wood', G.pole, w / 2, wy, -1.05 + k * .46, { rz: Math.PI / 2, sx: .42, sz: .42, sy: w * .98, c: bam ? A.mix('#7fa06a', '#a9bd84', k % 2) : A.mix('#8a6242', '#a87b52', k % 2) }); }
  // 踏板：各地不同（木頭、竹排、石板）
  function plat(b, bi, x, w, y, r, mv) {
    if (!mv || mv.ax === 'y') pier(b, bi, x, w, y, mv); else base(b, bi, w, mv.y);
    if (bi === 3) { for (let k = 0; k < 7; k++) b.add('plain', G.pole, x + w / 2, y - .1, -.75 + k * .28, { rz: Math.PI / 2, sx: .22, sz: .24, sy: w + (r() - .5) * .16, c: A.mix('#7fa06a', '#b9c98a', r()) }); for (const e of [.2, .8]) b.add('plain', G.box, x + w * e, y - .1, .1, { sx: .12, sy: .27, sz: 2.05, c: '#8a6a44' }); } else if (bi === 5 || bi === 6 && mv) { b.add('mason', A.rbox(w, .3, 2, .09, 4, .03), x + w / 2, y - .15, .1, { c: '#d9d0ec', wuv: .4 }); b.add('mason', new THREE.CylinderGeometry(w * .42, .3, .32, 7), x + w / 2, y - .45, .1, { sz: 1.1, c: '#a79bc6', wuv: .4 }); } else { const n = Math.max(2, Math.round(w / .42)); for (let k = 0; k < n; k++) b.add('wood', A.rbox(w / n - .03, .16, 2, .04, k, .02), x + (k + .5) * w / n, y - .08 - (r() * .02), .1 + (r() - .5) * .12, { c: A.mix('#a87b52', '#d9b480', r()) }); for (const z of [-.6, .75]) b.add('wood', G.box, x + w / 2, y - .24, z, { sx: w, sy: .16, sz: .16, c: '#7d5638' }); if (mv) { b.add('cliff', A.rockGeo(3), x + w / 2, y - .4, .1, { sx: w * .92, sy: .5, sz: 1.7, c: '#b7a793', wuv: .3 }); } else if (bi === 2 || bi === 1) { for (const e of [.12, .88]) for (const z of [-.5, .7]) b.add('wood', G.pole, x + w * e, y - .1 - (y + 3.3) / 2, z, { sx: .2, sz: .2, sy: y + 3.3, c: '#7d5638' }); } else for (const e of [.15, .85]) for (const z of [-.5, .7]) b.add('wood', G.pole, x + w * e, y - 4.2, z, { sx: .18, sz: .18, sy: 8.2, c: '#8a6242' }); }
  }
  // 擺設：同一段裡的大東西登記佔位，樹和房子不會疊在一起
  function decor(b, s, r, bi) {
    const occ = []; const free = (x, w) => !occ.some(([a, c]) => { const m = c - a > 4.7 && w > 1 ? 1.7 : 0; return x + w + m > a && x - w - m < c; }), take = (x, w) => occ.push([x - w, x + w]); /* 樹冠比樹幹寬，離房子和石門再遠一點 */ const sols = s.solids.filter((q) => q.t === 'g'), at = (x, w) => sols.find((q) => x - w > q.x0 - .1 && x + w < q.x1 + .1);
    const put = (n, w, fn, z0, z1, tries = 14) => { for (let k = 0; k < n; k++) for (let t = 0; t < (w > 2.3 ? 60 : tries); t++) { const q = sols[r() * sols.length | 0]; if (!q || q.x1 - q.x0 < w * 1.6) continue; const x = q.x0 + w * .8 + r() * Math.max(0, q.x1 - q.x0 - w * 1.6); if (!free(x, w) || (w > 2.3 ? x - 2.3 < s.x0 || x + 2.3 > s.x1 : w > 1 && len > 8 && (x - 2.3 < s.x0 || x + 2.3 > s.x1)) || s.kind === 'end' && z1 > -3.5 && Math.abs(x - L.goal - .3) < 4.4) continue; take(x, w); fn(x, q.y1, z0 + r() * (z1 - z0)); break; } };
    void at; const len = s.x1 - s.x0, ar = !!s.arena;
    const mos = bi === 4 ? '#b59d55' : bi === 3 ? '#5f8f7a' : bi === 5 ? '#7f86b8' : '#7f9a50', rc = bi === 5 ? '#a9a2cc' : bi === 3 ? '#9aa3b8' : bi === 4 ? '#c2a288' : '#b1a898';
    const pal = { 1: 'green', 2: 'deep', 3: 'night', 4: 'gold', 5: 'night', 6: 'pink' }[bi];
    if (bi === 1) { if (!ar && len > 14) put(1, 2.4, (x, y, z) => A.ruin(b, x, y, z, r), -5.6, -5); put(ar ? 2 : 2, 1.9, (x, y, z) => A.tree(b, x, y, z, 1.15 + r() * .35, r, pal), -7.6, -6.2); }
    if (bi === 2) { if (!ar && len > 15 && s.i % 3 !== 1) put(1, 2.5, (x, y, z) => A.pavilion(b, x, y, z, 1.05), -6.4, -5.8); put(ar ? 3 : 4, 1.8, (x, y, z) => A.tree(b, x, y, z, 1.45 + r() * .55, r, r() < .3 ? 'green' : pal), -8, -5.6); put(2, .8, (x, y, z) => A.stoneLamp(b, x, y, z, .95), -3.4, -2.9); }
    if (bi === 3) { if (!ar && len > 14 && s.i % 8 !== 7) put(1, 2.5, (x, y, z) => A.pavilion(b, x, y, z, 1.05, { wd: '#7a4a48', c: '#55688c' }), -6.2, -5.8); put(ar ? 4 : 5, 1.05, (x, y, z) => A.bamboo(b, x, y, z, 1.1 + r() * .25, r), -7.6, -4.6); put(2, .7, (x, y, z) => A.stoneLamp(b, x, y, z, .95, true, '#9aa2b4'), -3.6, -3); }
    if (bi === 4) { put(ar ? 2 : 3, 1.6, (x, y, z) => A.pine(b, x, y, z, 1.25 + r() * .4, r, r() < .5 ? 'deep' : 'gold'), -7.4, -5.4); put(1, 1.4, (x, y, z) => A.rock(b, x, y, z, 1.9, r, rc, mos), -5.2, -4.4); if (!ar && len > 18) rail(b, sols, r); }
    if (bi === 5) { put(ar ? 1 : 2, .8, (x, y, z) => A.stoneLamp(b, x, y, z, 1.15, true, '#b9b2d8'), -2.4, -2.2); put(1, 1.7, (x, y, z) => A.pine(b, x, y, z, 1.2, r, 'night'), -7.4, -6.2); }
    if (bi === 6) { if (!ar && len > 15) put(1, 2.5, (x, y, z) => A.pavilion(b, x, y, z, 1.05, { c: '#7d7f6a' }), -6.2, -5.8); put(ar ? 2 : 2, 1.9, (x, y, z) => A.tree(b, x, y, z, 1.1 + r() * .3, r, r() < .55 ? 'pink' : 'green'), -7.6, -6); put(1, .8, (x, y, z) => A.stoneLamp(b, x, y, z, .95), -3.6, -3); }
if ((bi === 4 || bi === 6) && !LOW) for (let k = 0, n = len > 12 ? 2 : 1; k < n; k++) { const x = s.x0 + (k + .25 + r() * .5) * len / n, z = -17 - r() * 11, h = 11 + r() * 8, w = 3.4 + r() * 2, mo2 = C(bi === 4 ? '#8fae58' : '#8fb06e'); b.add('cliff', A.spireGeo(1 + (r() * 5 | 0)), x, -7 + h / 2, z, { sx: w, sy: h, sz: w, ry: r() * 6, c: bi === 4 ? '#d9c2ae' : '#d2c3c8', wuv: .1, shade: (p, q, c) => { c.lerp(mo2, Math.max(0, Math.min(.92, (q.y - .32) * 2.2))); c.lerp(C(bi === 4 ? '#fff0dc' : '#ffeae2'), Math.max(0, Math.min(.75, (-p.y - .5) * .22))); } }); A.pine(b, x - .2, -7.3 + h, z + .2, 1.15, r, bi === 4 ? 'deep' : 'pink'); }
    put(2, .8, (x, y, z) => A.rock(b, x, y, z, .7 + r() * .6, r, rc, mos), -4.4, -3); if (bi !== 5) put(2, .8, (x, y, z) => A.bush(b, x, y, z, .8 + r() * .4, r, pal), -4.2, -3);
  }
  // 首頁：人站中間，後面留空，左右各擺一點景
  function homeDecor(b, s, r, bi) {
    const c = (s.x0 + s.x1) / 2, pal = { 1: 'green', 2: 'deep', 3: 'night', 4: 'gold', 5: 'night', 6: 'pink' }[bi], big = (x, z, k) => (bi === 3 ? [-1, 0, 1].forEach((d) => A.bamboo(b, x + d * 1.5, 0, z + d * .3, k * .95, r)) : bi === 4 || bi === 5 ? A.pine(b, x, 0, z, k * 1.15, r, bi === 4 ? 'deep' : 'night') : A.tree(b, x, 0, z, k * (bi === 2 ? 1.3 : 1.1), r, pal));
    big(c - 4.4, -5.4, 1.05); big(c + 10.7, -6.4, 1.1); big(c - 9.6, -6, 1.2); if (bi === 1) A.ruin(b, c + 5.2, 0, -5.6, r); else if (bi === 5) { A.stoneLamp(b, c + 2.7, 0, -2.4, 1.2, true, '#b9b2d8'); A.stoneLamp(b, c + 6.4, 0, -2.4, 1.2, true, '#b9b2d8'); } else A.pavilion(b, c + 5.2, 0, -6, 1.02, bi === 3 ? { wd: '#7a4a48', c: '#55688c' } : {}); if (bi !== 5) A.stoneLamp(b, c - 1.9, 0, -2.9, 1); A.rock(b, c + 1.9, 0, -3.4, .8, r, bi === 5 ? '#a9a2cc' : '#b1a898'); if (bi !== 5) A.bush(b, c - 7, 0, -3.4, 1, r, pal);
  }
  function rail(b, sols) { for (const q of sols) { if (q.x1 - q.x0 < 3) continue; for (let x = q.x0 + .3; x < q.x1; x += 1.5) b.add('wood', G.pole, x, q.y1 + .45, -1.9, { sx: .13, sz: .13, sy: 1, c: '#8d5f41' }); for (const h of [.42, .84]) b.add('wood', G.box, (q.x0 + q.x1) / 2, q.y1 + h, -1.9, { sx: q.x1 - q.x0 - .3, sy: .07, sz: .07, c: '#a8744e' }); } }
  // 題目場地：兩柱、基座、橫樑、小瓦頂；名號捲軸掛在橫樑下
  function buildArena(b, s, o, bi, r) {
    const a = s.arena, x0 = a.x0, x1 = a.x1, wd = bi === 3 ? '#6f4a50' : bi === 5 ? '#6a5590' : '#9c4a35', tl = { 1: '#6f8f86', 2: '#6d7f63', 3: '#4f6288', 4: '#8a7358', 5: '#6660a0', 6: '#7d8478' }[bi], pz = -1.35, py = (x) => { const q = s.solids.find((k) => k.t === 'g' && x >= k.x0 - .01 && x <= k.x1 + .01); return q ? q.y1 : 0; };
    for (const x of [x0 + .28, x1 - .28]) { const y = py(x); b.add('mason', A.rbox(.74, .4, .74, .08, 2, .04), x, y + .18, pz, { c: '#c9bda6', wuv: .4 }); b.add('wood', G.cyl, x, (y + BEAM_Y) / 2 + .1, pz, { sx: .36, sz: .36, sy: BEAM_Y - y + .1, c: wd, c2: C(wd).multiplyScalar(1.12), ru: 2, rv: 3 }); for (const [dy, w] of [[-.42, .5], [-.2, .9]]) b.add('wood', A.rbox(.26, .17, w, .04), x, BEAM_Y + dy, pz + w * .45, { c: C(wd).multiplyScalar(.86) }); b.add('wood', A.rbox(.24, .22, 1.75, .05), x, BEAM_Y + .06, pz + .7, { c: wd }); }
    const w = x1 - x0, cx = (x0 + x1) / 2; b.add('wood', A.rbox(w + .3, .3, .28, .06), cx, BEAM_Y + .1, 0, { c: wd, wuv: .3 }); b.add('wood', A.rbox(w + .1, .24, .26, .06), cx, BEAM_Y + .1, pz, { c: C(wd).multiplyScalar(.85), wuv: .3 }); for (let x = x0 + .5; x < x1; x += .62) b.add('plain', G.box, x, BEAM_Y + .1, .135, { sx: .3, sy: .1, sz: .05, c: x * 10 % 2 < 1 ? '#e3b65a' : '#5f9a8a' }); { const n = Math.max(2, Math.round((w + .5) / 2.6)), dk = C(wd).multiplyScalar(.82); for (let k = 0; k <= n; k++) { const x = x0 - .25 + (w + .5) * k / n; b.add('wood', A.rbox(.2, .2, 2.72, .04), x, BEAM_Y + .26, pz / 2, { c: dk }); b.add('wood', G.box, x, BEAM_Y + .7, pz / 2, { sx: .16, sy: .86, sz: .16, c: dk }); } }   // 屋架：橫梁壓在兩根大樑上，中間立柱撐著屋脊
    A.gable(b, cx, BEAM_Y + .32, pz / 2, w + .9, 2.7, .82, { c: tl, wd });
    if (a.mode !== 'crumble') { b.add('pave', G.box, cx, py(cx) + .001, 0, { sx: .01, sy: .01, sz: .01 }); }
    const hk = (a.hint === undefined ? hintKey : a.hint > 0) && a.steps.some((x) => chars(String(x.want)).some((c) => c.key));   // 這一題的答案沒有口訣字，就都不標紅，免得紅字變成暗示
    a.lamps.forEach((l, i) => { const k = makeLamp(l.id, l.y, hk, false); o.g.add(k.g); o.lamps[i] = k; });
    // 光門
    const gm = new THREE.Group(), pl = new THREE.Mesh(new THREE.BoxGeometry(.2, 7.6, 2.4), new THREE.MeshBasicMaterial({ color: '#ffe9ae', transparent: true, opacity: .34, depthWrite: false })), ln = new THREE.Mesh(new THREE.BoxGeometry(.06, 7.6, .06), new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, opacity: .9 })); pl.position.y = ln.position.y = 3.8; ln.position.z = 1.2; pl.userData.own = ln.userData.own = 1; gm.add(pl, ln); gm.position.set(x1, 0, 0); o.g.add(gm); o.gate = { g: gm, pl, ln, k: 1 };
    // 換段口令：同修們聽口令一起動
    if (a.cmd) { const n = 4; for (let k = 0; k < n; k++) { const d = A.doll({ g: k % 2 ? 'kun' : 'qian', robe: ['#6f8fb8', '#b7cfe4', '#5f7fa6', '#a9c4dd'][k], hair: ['#3a2b28', '#4a332a', '#2d2730', '#3b2f3a'][k] }); const x = x0 + 1.9 + k * (w - 3.8) / (n - 1); d.position.set(x, py(x) + .2, -2.75); d.rotation.y = .5; d.scale.setScalar(1.02); o.g.add(d); o.folk.push(d); b.add('plain', A.rbox(.95, .2, .8, .09), x, py(x) + .09, -2.7, { c: '#c79a3e' }); b.add('plain', A.rbox(.7, .06, .58, .03), x, py(x) + .2, -2.7, { c: '#9c3f34' }); } o.fst = 'kneel'; if (a.steps[0].want !== 'qi') o.fst = 'idle'; if (a.steps[0].want === 'guidu') o.fst = 'kneel'; }
  }
  // 雲海上的踏板：一小朵雲托在下面
  const nestM = new THREE.MeshBasicMaterial({ map: A.cloud(2), transparent: true, depthWrite: false, opacity: .96, fog: false }), nestG = new THREE.PlaneGeometry(1, .5);
  function nest(w) { const o = new THREE.Group(); for (const [z, k, dx] of [[-.7, 1.45, -.06], [1.2, 1.25, .08]]) { const m = new THREE.Mesh(nestG, nestM); m.scale.set(w * k * (dx > 0 ? -1 : 1), w * k * .8, 1); m.position.set(w / 2 + dx, -.62 - w * k * .1, z); o.add(m); } return o; }
  function drop(i) { const o = rt[i]; if (!o) return; scene.remove(o.g); o.g.traverse((m) => { if (m.userData.own) m.geometry.dispose(); if (m.isSprite) m.material.dispose(); }); rt[i] = null; }

  // ───────── 粒子 ─────────
  const PN = 260, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN), parts = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3)); pg.setAttribute('size', new THREE.BufferAttribute(ps, 1));
  const pm = new THREE.ShaderMaterial({ uniforms: { map: { value: A.glowT() }, k: { value: 500 } }, transparent: true, depthWrite: false, vertexShader: 'attribute float size; attribute vec3 color; varying vec3 c; uniform float k; void main(){ c = color; vec4 q = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * k / -q.z; gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform sampler2D map; varying vec3 c; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(c, a); if (a < .02) discard; }' }); const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts);
  const emit = (n, x, y, z, col, o = {}) => { const c = C(col); for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % PN], a = Math.random() * 6.283, v = (o.v || 2) * (.4 + Math.random() * .8); Object.assign(p, { l: o.l || .8, m: o.l || .8, x: x + (Math.random() - .5) * (o.sp || .2), y: y + (Math.random() - .5) * (o.sp || .2), z: z + (Math.random() - .5) * .4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (o.fy ?? 1) + (o.up || 0), g: o.g ?? 3, s: (o.s || .28) * (.6 + Math.random() * .7), r: c.r, gg: c.g, b: c.b }); } };
  const motes = Array.from({ length: 26 }, (_, i) => ({ x: (i * 7.3) % 26 - 13, y: .6 + (i * 3.7) % 6, z: -4 + (i * 1.9) % 5, p: i }));

  // ───────── 主角 ─────────
  let hero = null, heroG = ''; const blob = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: '#2a1f30', transparent: true, opacity: .28, depthWrite: false })); blob.rotation.x = -Math.PI / 2; scene.add(blob);
  const setHero = (g) => { if (heroG === g) return; if (hero) scene.remove(hero); hero = A.doll({ g });  scene.add(hero); heroG = g; };
  const puff = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: A.cloud(1), transparent: true, depthWrite: false })); puff.visible = false; scene.add(puff);

  // ───────── 光和天色（段落之間慢慢變） ─────────
  const env = {}; const setEnv = (key, k) => { const e = ENV[key]; for (const n of ['top', 'mid', 'hor', 'sun', 'hs', 'hg', 'fog', 'cloud', 'water']) { env[n] ||= C(e[n]); env[n].lerp(C(e[n]), k); } env.far ||= e.far.map(C); env.far.forEach((c, i) => c.lerp(C(e.far[i]), k)); for (const n of ['si', 'hi']) env[n] = env[n] === undefined ? e[n] : env[n] + (e[n] - env[n]) * k; for (const n of ['night', 'cloudsea', 'starsea']) env[n] = env[n] === undefined ? (e[n] || 0) : env[n] + ((e[n] || 0) - env[n]) * k; env.sd ||= e.sd.slice(); env.sd = env.sd.map((v, i) => v + (e.sd[i] - v) * k); };
  const applyEnv = (t, cx) => {
    skyU.top.value.copy(env.top); skyU.mid.value.copy(env.mid); skyU.hor.value.copy(env.hor); skyU.sunC.value.copy(env.sun); skyU.night.value = env.night; skyU.gal.value = env.starsea; skyU.t.value = t; skyU.sunP.value.set(.5 + env.sd[0] * .36, .55 + env.sd[1] * .27); scene.fog.color.copy(env.fog); sun.color.copy(env.sun); sun.intensity = env.si; hemi.color.copy(env.hs); hemi.groundColor.copy(env.hg); hemi.intensity = env.hi; ridges.forEach((q, i) => { q.m.color.copy(env.far[i]); if (q.tm) q.tm.color.copy(env.far[i]).multiplyScalar(1.05); q.o.position.x = Math.round(cx / PERIOD) * PERIOD; q.o.visible = i === 0 || !(env.cloudsea > .6 && i === 2); });
    waterU.col.value.copy(env.water); waterU.fogC.value.copy(env.fog); waterU.sea.value = env.cloudsea; waterU.star.value = env.starsea; water.position.x = cx; water.position.y = -2.3 - 5 * env.cloudsea; clouds.forEach((m) => { const u = m.userData, W = 220; const x = ((u.x + t * u.v - cx * .16) % W + W * 1.5) % W - W / 2; m.position.x = cx + x; m.material.color.copy(env.cloud); m.material.opacity = 1 - env.night * .62; });
    seas.forEach((m) => { const u = m.userData, W = 130, x = ((u.x + t * u.v - cx) % W + W * 1.5) % W - W / 2; m.position.x = cx + x; m.position.y = u.y + Math.sin(t * .3 + u.x) * .15; m.material.color.copy(env.water).lerp(C('#ffffff'), .3); m.material.opacity = env.cloudsea * .92; m.visible = env.cloudsea > .02; });
  };

  // ───────── 鏡頭 ─────────
  const view = { w: 0, h: 0, cx: 0, H: 10, snap: true, cy: 3.7, pad: [0, 0] };
  function resize(w, h, dpr) { view.w = w; view.h = h; R.setPixelRatio(dpr); R.setSize(w, h, false); cam.aspect = w / h; skyU.asp.value = w / h; pm.uniforms.k.value = h * dpr * 1.05; }
  const PITCH = .085;
  const arH = (a, asp) => { const xs = a.lamps.map((l) => l.dx), n = Math.max(...xs) - Math.min(...xs) + 1.5; return Math.max(10.1, (a.w + .5) / asp, Math.min(11.9, n * view.h / Math.max(60, view.w - view.pad[0] - view.pad[1]))); };
  // 人走到哪、鏡頭看哪：每座牌樓兩個點、長的路中間兩個點，用不會倒退的平滑曲線連起來
  let path = null;
  function buildPath(asp) {
    const X = [], Y = [], lead = 2.4 * (asp > 1.3 ? 1 : .8), put = (x, y) => { const n = X.length; if (n && (x <= X[n - 1] + .2 || y < Y[n - 1])) return; X.push(x); Y.push(y); }, As = L.arenas; put(-20, -20 + lead); if (!As.length || As[0].x0 > 8) put(As.length ? As[0].x0 - 4.5 : 0, (As.length ? As[0].x0 - 4.5 : 0) + lead);
    As.forEach((a, i) => { const H = arH(a, asp), u = H / view.h, hw = H * asp / 2, xs = a.lamps.map((l) => a.x0 + l.dx), hi = Math.min(...xs) - .62 + hw - view.pad[0] * u, lo = Math.max(...xs) + .62 - hw + view.pad[1] * u, mid = (lo + hi) / 2, nx = As[i + 1]; let ca = Math.max(lo, mid - 1.8), cb = Math.min(hi, mid + 1.8); if (cb - ca < .3) { ca = mid - .15; cb = mid + .15; } put(a.x0 + 1.1, ca); put(a.x1 - 1.1, cb);   // 牌樓裡鏡頭能走多遠：五塊牌都要看得到，也不能被左上的章名、「背過」和右上的時間蓋到
      const g = nx ? nx.x0 - a.x1 : 99; if (g > 11) { put(a.x1 + 6, a.x1 + 6 + lead); put((nx ? nx.x0 : L.len + 20) - 4.5, (nx ? nx.x0 : L.len + 20) - 4.5 + lead); } });
    const n = X.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); path = { X, Y, m, asp };
  }
  function pathAt(x, asp) {
    if (!path || Math.abs(path.asp - asp) > .001) buildPath(asp); const { X, Y, m } = path, n = X.length; if (x <= X[0]) return Y[0] + (x - X[0]); if (x >= X[n - 1]) return Y[n - 1] + (x - X[n - 1]); let a = 0, b = n - 1; while (b - a > 1) { const k = (a + b) >> 1; if (X[k] <= x) a = k; else b = k; }
    const h = X[b] - X[a], t = (x - X[a]) / h, t2 = t * t, t3 = t2 * t; return Y[a] * (2 * t3 - 3 * t2 + 1) + m[a] * h * (t3 - 2 * t2 + t) + Y[b] * (3 * t2 - 2 * t3) + m[b] * h * (t3 - t2);
  }
  function camera(dt, tx, H, cy) { const k = view.snap ? 1 : 1 - Math.exp(-dt * 5), k2 = view.snap ? 1 : 1 - Math.exp(-dt * 3.2); view.cx += (tx - view.cx) * k; view.H += (H - view.H) * k2; view.cy += (cy - view.cy) * k2; view.snap = false; const d = view.H / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(view.cx, view.cy + Math.sin(PITCH) * d, Math.cos(PITCH) * d); cam.lookAt(view.cx, view.cy, 0); cam.updateProjectionMatrix(); sun.target.position.set(view.cx, 1, -2); sun.position.set(view.cx + env.sd[0] * 26, 1 + env.sd[1] * 26, -2 + env.sd[2] * 26); }

  const _o = { x: 0, y: 0 }, V = new THREE.Vector3();
  let last = 0, pose = 'idle', anim = 0, bonk = 0; const hp = { x: 0, y: 0 };
  const lampOf = (ai, i) => { const q = L && rt[L.arenas[ai].seg]; return q && q.lamps[i]; };
  const SHAT = BREAK / HZ, shatter = (ai, i, S) => { const m = lampOf(ai, i); if (!m) return; m.be = S.t + BREAK; m.bt = SHAT; const w = m.g.position; emit(26, w.x, L.arenas[ai].lamps[i].y + .52, .3, '#ffe0a0', { v: 2.4, g: 1.1, l: 1, sp: .5, s: .26 }); };
  const api = {
    A, R, scene, cam, view, resize, rt, build: (i) => { if (rt[i]) drop(i); buildSeg(i); },
    setCourse(c, { keys = false } = {}) { for (let i = 0; i < rt.length; i++) drop(i); rt.length = 0; L = c; hintKey = keys; for (const [, v] of texCache) void v; view.snap = true; path = null; for (const k in env) delete env[k]; setHero(c.gender); bonk = 0; },
    // ev：這一格發生的事（給粒子和動作）
    event(e, S) {
      const p = S.p; if (e[0] === 'right' || e[0] === 'count' || e[0] === 'ans') { const A1 = L.arenas[e[1]], q = lampPos(A1, S.A[e[1]], e[2], segClockOf(S, A1.seg)); emit(e[0] === 'right' ? 16 : 8, q.x, q.y + .5, .4, '#ffd77a', { v: 2.6, g: 1.5, l: .9, s: .3 }); const m = lampOf(e[1], e[2]); if (m) m.hop = 1; bonk = .7; } else if (e[0] === 'wrong') { shatter(e[1], e[2], S); bonk = 1; } else if (e[0] === 'bump') { const m = lampOf(e[1], e[2]); if (m) { m.hop = .6; m.av += (Math.random() - .5) * 1.5; } bonk = .7; } else if (e[0] === 'retry' || e[0] === 'miss') { if (e[3] >= 0) shatter(e[1], e[3], S); } else if (e[0] === 'bonk') bonk = Math.min(1, e[1] / 10); else if (e[0] === 'hit') emit(18, e[2], e[3] + .4, .2, '#d8cfe0', { v: 2.8, g: -1, l: .8, s: .34 }); else if (e[0] === 'puff') { emit(18, e[2], e[3] + .4, .2, '#fff3cf', { v: 2.8, g: -1, l: .8, s: .34 }); } else if (e[0] === 'land') { if (e[1] < -7) emit(6, p.x, p.y + .08, .3, '#efe3c8', { v: 1.6, fy: .3, g: 1, l: .45, s: .26 }); } else if (e[0] === 'done' || e[0] === 'pass') { const A1 = L.arenas[e[1]]; emit(26, A1.x1, 2.2, .4, '#fff0b8', { v: 3.4, g: .5, l: 1.1, sp: 2.4 }); } else if (e[0] === 'spring') { for (const o of rt) if (o) for (const q of o.springs) if (Math.abs(q.x0 - e[1]) < .1) q.k = 1; } else if (e[0] === 'fin') emit(60, p.x, 2.4, .4, '#ffe39a', { v: 5, g: 1, l: 1.6, sp: 1.6, s: .4 });
    },
    draw(S, al, dt, o = {}) {
      anim += dt; const t = anim; A.uTime.value = t; const p = S.p, px = o.px === undefined ? p.x : o.px + (p.x - o.px) * al, py = o.py === undefined ? p.y : o.py + (p.y - o.py) * al, ck = (i) => (S.segT[i] < 0 ? 0 : Math.max(0, S.t - S.segT[i] - 1 + al));
      const si = S.si, seg = L.segs[si], ar = seg.arena, asp = view.w / view.h; if (!env.top) setEnv(biomeOf(seg), 1);
      // 天色：走進早／午／晚那一段才換；之後的叩首沿用
      let key = seg.biome; if (seg.biome === 6) { for (let i = si; i >= 0; i--) { const a = L.segs[i].arena; if (L.segs[i].biome !== 6) break; if (a && a.per) { key = PER[a.per]; break; } } } setEnv(o.env || key, view.snap ? 1 : 1 - Math.exp(-dt * 1.4));
      // 鏡頭：跟著人一路往右，進出牌樓都是同一條平順的線，不會停住再跳過去；題目場地裡五塊牌都看得到
      let H = 10.1, tx = 0, W = H * asp; if (ar && px < ar.x1 - .1) { H = arH(ar, asp); } else if (W < 11.6) H = 11.6 / asp; if (!o.home) tx = pathAt(px, asp); if (o.home) { tx = o.home.x; H = o.home.H; } camera(dt, tx, H, o.home ? o.home.cy : 3.75 + (H - 10.1) * .36); applyEnv(t, view.cx);
      // 只留附近的段
      hp.x = p.fall ? 1e9 : px; hp.y = py; const hw = view.H * asp / 2 + 7; for (let i = 0; i < L.segs.length; i++) { const s = L.segs[i], near = s.x1 > view.cx - hw && s.x0 < view.cx + hw; if (near && !rt[i]) buildSeg(i); else if (!near && rt[i] && (s.x1 < view.cx - hw - 14 || s.x0 > view.cx + hw + 14)) drop(i); }
      for (let i = 0; i < rt.length; i++) { const q = rt[i]; if (!q) continue; const s = L.segs[i], c = ck(i);
        s.movers.forEach((m, j) => { moverPos(m, c, _o); q.movers[j].position.set(_o.x, _o.y, 0); });
        s.crs.forEach((c2, j) => { const v = S.cr[c2.id], m = q.crs[j]; const ft = c2.ft || 1e9, CB = ft + CR_GONE, bk = v > CB - 41, soon = Math.max(0, 1 - (ft - v) / 110); m.dip = (m.dip || 0) + ((v > 0 && v < ft && S.p.on && S.p.cr === c2.id ? 1 : 0) - (m.dip || 0)) * Math.min(1, dt * 9); m.position.y = c2.y1 - (v >= ft && !bk ? Math.min(6, ((v - ft) / HZ) ** 2 * 30 + .02) : 0); m.scale.setScalar(bk ? Math.max(.01, 1 - (CB - v) / 41) : 1); m.position.x = c2.x0 + (v > 0 && v < ft ? Math.sin(v * 1.1) * .055 * soon : bk ? (c2.x1 - c2.x0) / 2 * (1 - m.scale.x) : 0); m.visible = m.position.y > -5; });
        s.foes.forEach((f, j) => { const m = q.foes[j], dead = S.foe[f.id]; if (dead) { const k = (S.t - dead) / HZ * 4; m.visible = k < 1; m.scale.set(1 + k, Math.max(.02, 1 - k), 1 + k); return; } foePos(f, c, _o); m.position.set(_o.x, _o.y + (f.air ? 0 : 0), 0); m.rotation.y = _o.dir > 0 ? .55 : -.55; const w = Math.sin(t * 7 + j * 2); m.userData.b.scale.set(1 + w * .05, 1 - w * .06, 1); m.userData.b.rotation.z = w * .06; });
        for (const g of q.springs) { g.k *= Math.exp(-dt * 6); g.m.scale.y = 1 - Math.sin(g.k * 9) * g.k * .5; }
        for (const w of s.winds) if (S.segT[i] >= 0 && gusting(w, c) && Math.random() < dt * 34) { const p2 = parts[pi = (pi + 1) % PN]; Object.assign(p2, { l: .55, m: .55, x: w.x0 + Math.random() * (w.x1 - w.x0), y: .3 + Math.random() * 4.6, z: Math.random() * 1.6 - .8, vx: w.ax * .75, vy: 0, g: 0, s: .22, r: 1, gg: 1, b: 1, wind: 1 }); }
        if (s.arena) drawArena(q, s.arena, S, c, dt, t);
      }
      // 主角
      setHero(L.gender); let st = 'idle'; if (p.fall) st = 'fall'; else if (p.stun) st = 'stun'; else if (!p.on) st = p.vy > 0 ? 'air' : 'fall'; else if (Math.abs(p.vx) > .8) st = 'run'; if (S.fin >= 0) st = 'cheer'; if (o.pose) st = o.pose; pose = st; hero.position.set(px, py, 0); const ry = o.home ? (o.home.ry || 0) : p.face > 0 ? .86 : -.86; hero.rotation.y += (ry - hero.rotation.y) * Math.min(1, dt * 16); A.pose(hero, st, t, dt * 60); bonk *= Math.exp(-dt * 9); hero.scale.set(.96 + bonk * .05, .96 - bonk * .15, .96 + bonk * .05); hero.visible = !(p.inv > 0 && !p.fall && Math.floor(t * 14) % 3 === 0);
      if (p.fall) { const k = 1 - p.fall / 96; if (k > .35) { const e = (k - .35) / .65; const f = 1 - e; hero.position.set(p.sx, p.sy + 1.9 * f * f, 3.4 * Math.sqrt(f)); puff.visible = true; puff.position.set(p.sx, hero.position.y - .12, hero.position.z + .25); } else { puff.visible = false; hero.position.y = -6; } } else puff.visible = false;
      let gy = -9; for (let i = Math.max(0, si - 1); i <= Math.min(L.segs.length - 1, si + 1); i++) { const s = L.segs[i]; for (const q of s.solids) if (px > q.x0 && px < q.x1 && q.y1 <= py + .1) gy = Math.max(gy, q.y1); for (const m of s.movers) { moverPos(m, ck(i), _o); if (px > _o.x && px < _o.x + m.w && _o.y <= py + .1) gy = Math.max(gy, _o.y); } for (const c of s.crs) if ((!c.ft || S.cr[c.id] < c.ft) && px > c.x0 && px < c.x1 && c.y1 <= py + .1) gy = Math.max(gy, c.y1); } blob.visible = gy > -5 && !p.fall; blob.position.set(px, gy + .025, .02); const bs = Math.max(.45, 1 - (py - gy) * .16); blob.scale.set(bs, bs, 1);
      // 粒子、飄浮光點
      if (Math.random() < dt * 5) { const m = motes[Math.random() * motes.length | 0]; emit(1, view.cx + m.x, m.y, m.z, env.night > .5 ? '#c8ffb0' : '#fff6d8', { v: .3, g: -.12, l: 3.4, s: env.night > .5 ? .2 : .13 }); }
      for (let i = 0; i < PN; i++) { const q = parts[i]; if (q.l > 0) { q.l -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; const k = Math.max(0, q.l / q.m); pp[i * 3] = q.x; pp[i * 3 + 1] = q.y; pp[i * 3 + 2] = q.z; pc[i * 3] = q.r; pc[i * 3 + 1] = q.gg; pc[i * 3 + 2] = q.b; ps[i] = q.s * Math.min(1, k * 2.2); } else ps[i] = 0; } pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = pg.attributes.size.needsUpdate = true;
      R.render(scene, cam); last = t;
    },
    // 世界座標 → 畫面座標（給介面放字）
    pads(l, r) { if (Math.abs(l - view.pad[0]) + Math.abs(r - view.pad[1]) > 1) { view.pad = [l, r]; path = null; } },
    toScreen(x, y, z = 0) { V.set(x, y, z).project(cam); return [(V.x + 1) / 2 * view.w, (1 - V.y) / 2 * view.h]; },
    stats: () => ({ calls: R.info.render.calls, tris: R.info.render.triangles, geo: R.info.memory.geometries, tex: R.info.memory.textures }),
    dispose() { for (let i = 0; i < rt.length; i++) drop(i); R.dispose(); }, snap() { view.snap = true; }, emit, get pose() { return pose; }, hero: () => hero, get last() { return last; },
  };
  function drawArena(q, a, S, c, dt, t) {
    const st = S.A[a.i], open = gateOpen(a, st), g = q.gate; g.k += ((open ? 0 : 1) - g.k) * Math.min(1, dt * 7); g.g.visible = g.k > .02; g.pl.material.opacity = (.26 + .08 * Math.sin(t * 3)) * g.k; g.ln.material.opacity = .9 * g.k;
    const want = (a.hint ?? L.hint) === 2 && !st.done && a.steps[Math.min(st.step, a.steps.length - 1)];
    a.lamps.forEach((l, i) => {
      const m = q.lamps[i], k = lampPos(a, st, i, c); m.g.position.x = k.x; m.g.position.z = k.z ? k.z * .9 : 0; let lit = !!(st.lit & (1 << i)); if (a.kind === 'count') lit = false; m.bt = Math.max(0, ((m.be || 0) - S.t) / HZ);
      let next = false; if (want && !lit) { if (a.kind === 'count') { const left = a.need - st.count; next = left > 0 && l.id === (left >= 10 ? 'ten' : 'one'); } else if (a.kind === 'period') next = !st.ans && l.id === want.want; else next = l.id === want.want; if (a.mode === 'shuffle' && c < a.tOpen) next = false; }
      const pulse = a.kind === 'count' && st.count && m.pc !== st.count && st.lastLamp === i; void pulse; m.body.material = lit ? lanternOn : lanternOff; m.glow.visible = lit || next || (m.fl || 0) > .05; if (m.fl) m.fl *= Math.exp(-dt * 7); m.glow.material.opacity = lit ? .85 : next ? .45 + .35 * Math.sin(t * 6) : Math.min(1, m.fl || 0); if ((m.fl || 0) > .3) m.body.material = lanternOn;
      // 走進場地，捲軸才展開（看得遠的大螢幕也不能提早看題）；走過去就收起來，名號不會半截掛在畫面邊上
      let roll = S.segT[a.seg] < 0 && !st.done || S.si > a.seg ? 0 : 1; m.sg.visible = true;
      if (a.mode === 'shuffle' && roll) { if (c > a.tShow) roll = Math.max(0, 1 - (c - a.tShow) / a.tRoll); if ((lit || st.done) && S.si <= a.seg) roll = 1; }
      m.roll += (roll - m.roll) * Math.min(1, dt * 14); const rr = Math.max(.02, m.roll); m.sm.scale.y = rr; m.rb.position.y = -m.H * rr; const sy = BEAM_Y - .22 - m.H * rr, ly = l.y + .88; m.cord.scale.y = sy - ly; m.cord.position.y = (sy + ly) / 2; m.pv.position.y = sy; m.hg.position.y = -sy;
      // 擦到：人把燈推開（燈不會穿過人），離開後自己晃回來；從下面頂到：往上跳一下
      const len = sy - l.y - .5, dx = hp.x - k.x, top = hp.y + PH, near = m.bt <= 0 && m.g.visible && Math.abs(dx) < 1.5 && top > l.y + .06 && hp.y < l.y + .95; if (!near || dx * m.sd > .05) m.sd = 0; if (near && !m.sd) m.sd = dx > 0 ? -1 : 1;
      const under = Math.abs(dx) < 1.1 && !near; m.av += (under ? -150 * m.an - 24 * m.av : -40 * m.an - 4.5 * m.av) * dt; m.an += m.av * dt; if (m.sd) { const need = .78 + dx * m.sd; if (need < 1.4) { const an = m.sd * Math.asin(Math.max(-.8, Math.min(.8, need / len))); if (m.an * m.sd < an * m.sd) { m.av = need > 0 ? m.sd * Math.min(3, Math.abs(an - m.an) / Math.max(dt, .008)) : 0; m.an = an; } } else m.sd = 0; }
      m.hop *= Math.exp(-dt * 7); m.pv.rotation.z = m.an; m.ln.position.y = Math.sin(Math.min(1, m.hop) * 3.14) * .16;
      if (m.bt > 0 || m.sh && m.sh.visible) { const u = 1 - m.bt / SHAT; if (!m.sh) m.sh = shards(m, l.y); m.sh.visible = m.bt > 0; const sp = u < .3 ? 1 - (1 - u / .3) ** 2 : 1 - smooth((u - .5) / .42), dn = smooth(u / .6) * sp, sc = u < .9 ? 1 : 1 - (u - .9) * 8; m.sh.children.forEach((q, j) => { const d = q.userData, r = sp * d.r; q.position.set(d.x0 + Math.cos(d.a) * r, d.y0 + (d.h - .42) * 1.5 * sp - dn * .5, d.z0 + .1 + Math.abs(Math.sin(d.a)) * r * .5); q.rotation.set(sp * (3 + j % 4), -d.a + 1.571 + sp * (j % 5 - 2), sp * (j % 3 - 1) * 2.4); const s = Math.max(.01, sc); d.wood ? q.scale.set(.035 * s, .5 * s, .035 * s) : q.scale.setScalar(s); }); const b = smooth((u - .84) / .16); m.ln.visible = m.bt <= 0 || b > .01; m.ln.scale.setScalar(m.bt > 0 ? .8 + .2 * b : 1); m.ln.position.y += m.bt > 0 ? (1 - m.ln.scale.y) * (l.y + .52) : 0; }
    });
    if (q.folk.length) { const want0 = a.steps, done = st.step; if (q.fs !== done) { if (done > 0) { const id = want0[done - 1].want; q.ft = 0; q.fst = id === 'qi' ? 'idle' : id === 'zuoyi' ? 'bow' : id === 'gui' || id === 'guidu' ? 'kneel' : id === 'jugong' ? 'bow' : q.fst; if (/_end/.test(id)) q.fst = 'idle'; } q.fs = done; } q.ft = (q.ft || 0) + dt; let ps0 = q.fst; if (ps0 === 'bow' && q.ft > 1.3 && done < want0.length) ps0 = 'idle'; q.folk.forEach((d, i) => { A.pose(d, q.ft > i * .06 ? ps0 : d.userData.ps || ps0, t + i * .7, dt * 60); d.userData.ps = ps0; }); }
  }
  api.flash = (ai, i) => { const s = L.arenas[ai].seg; if (rt[s]) rt[s].lamps[i].fl = 1; };
  return api;
}
export { text };
