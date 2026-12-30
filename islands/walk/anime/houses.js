/* 建築的磚瓦（打樣）：跟樹和草同一套想法。屋頂照原本的曲面，一片一片疊上筒瓦、板瓦、瓦當和戧脊；
   牆是磚砌的，外面抹白灰，牆角和下緣的灰掉了露出紅磚；柱、樑、木板有木紋、漆會剝落。
   造型、大小、招牌都照舊，只換表面、加上貼著原本輪廓的細節。遠看改用畫上去的瓦溝，不畫一片片的瓦。 */
export function createHouses({ THREE, K, paint, gl, rnd, rr, sst }) {
  const V3 = THREE.Vector3, V = (x, y, z) => new V3(x, y, z), lerp = THREE.MathUtils.lerp, roofs = [];
  const flag = (m) => { m.userData.noMerge = m.userData.noGhibli = true; return m; };

  /* ================= 瓦：一片一種深淺，邊緣磨亮、瓦溝積灰、背陰的地方長青苔 ================= */
  const T = { a: '#cf6d38', b: '#ee9a4c', c: '#ffc988', d: '#7c3d43', e: '#a85745', old: '#b9835c' };
  const tileCol = `lit = mix(${gl(T.a)}, ${gl(T.b)}, vV.x); lit = mix(lit, ${gl(T.old)}, smoothstep(0.82, 0.97, vV.y) * 0.75); shade = mix(${gl(T.d)}, ${gl(T.e)}, vV.x);`;
  const moss = `float mo = smoothstep(0.60, 0.68, nz(vP.xz * 0.23 + vP.y * 0.11).r * 0.72 + b.g * 0.34 - 0.03); lit = mix(lit, ${gl('#93ab4b')}, mo * 0.8); shade = mix(shade, ${gl('#46704a')}, mo * 0.75);`;
  const tileM = paint('house-tile', { side: THREE.DoubleSide, lo: 0.05, hi: 0.42, vd: 'attribute vec3 aV; attribute vec2 aS; varying vec3 vV; varying vec2 vS;', vl: 'vV = aV; vS = aS;', fd: 'varying vec3 vV; varying vec2 vS;',
    body: `vec4 a = nz(vP.xz * 0.6 + vP.y * 0.4), b = nz(vP.xz * 2.3 + vP.y * 1.7); ${tileCol}
    lit = mix(lit, ${gl(T.c)}, smoothstep(0.5, 0.75, b.r) * 0.3 * vS.x + smoothstep(0.7, 1.0, vS.x) * 0.22); lit *= 0.9 + 0.2 * b.g; ${moss}
    float lip = 1.0 - smoothstep(0.03, 0.10, vS.y); lit = mix(lit, ${gl(T.c)}, lip * 0.45 * vS.x); float under = smoothstep(0.62, 0.98, vS.y); lit *= 1.0 - 0.45 * under; shade *= 1.0 - 0.35 * under; occ = 0.35 + 0.65 * smoothstep(0.0, 0.55, vS.x);` });
  // 瓦當：圓盤，外圈一道邊、裡面八瓣花
  const discM = paint('house-disc', { side: THREE.DoubleSide, lo: 0.0, hi: 0.4, vd: 'attribute vec3 aV; attribute vec2 aS; varying vec3 vV; varying vec2 vS;', vl: 'vV = aV; vS = aS;', fd: 'varying vec3 vV; varying vec2 vS;',
    body: `vec4 b = nz(vP.xz * 2.3 + vP.y * 1.7); ${tileCol} float r = length(vS), an = atan(vS.y, vS.x), pt = smoothstep(0.0, 0.35, abs(cos(an * 4.0)) * 0.62 - abs(r - 0.42) * 1.7 + 0.12), rim = smoothstep(0.76, 0.82, r), ey = 1.0 - smoothstep(0.13, 0.17, r); float hi = max(max(pt, rim), ey); lit = mix(lit * 0.62, mix(lit, ${gl(T.c)}, 0.35), hi); shade *= 0.72 + 0.4 * hi; ${moss}` });
  // 屋頂底板：上面畫瓦溝（遠看用），底下是一條條的木板
  const deckM = paint('house-deck', { side: THREE.DoubleSide, lo: 0.05, hi: 0.4, vd: 'attribute vec3 aD; varying vec3 vD;', vl: 'vD = aD;', fd: 'varying vec3 vD;',
    body: `vec4 a = nz(vP.xz * 0.5 + vP.y * 0.3); if (gl_FrontFacing) { float f = abs(fract(vD.x) - 0.5) * 2.0, w = fwidth(vD.x), g = mix(smoothstep(0.25, 0.6, f), 0.68, smoothstep(0.35, 0.9, w)), c = fract(vD.y), cw = fwidth(vD.y), cl = mix(smoothstep(0.0, 0.16, c), 0.9, smoothstep(0.3, 0.8, cw)); lit = mix(${gl('#a9552f')}, ${gl(T.b)}, g) * (0.78 + 0.22 * cl) * (0.88 + 0.24 * a.g); shade = mix(${gl('#643339')}, ${gl(T.e)}, g) * (0.85 + 0.15 * cl); occ = 0.6 + 0.4 * g; }
    else { float f = abs(fract(vD.x * 0.8) - 0.5) * 2.0, r = nz(vec2(vD.x * 0.31, vD.y * 0.05)).a; lit = mix(${gl('#7d4c33')}, ${gl('#b07a4e')}, r) * (0.55 + 0.45 * smoothstep(0.0, 0.14, f)); shade = lit * 0.52; n = vec3(0.0, -1.0, 0.0); occ = 0.6; }` });

  // 筒瓦：半圓的一段，前端有厚度；y 是瓦的前後（0 前緣、1 被上面那片壓住的一端），aS.x 是弧上的高度
  const arcGeo = (rad, seg, thick, taper) => { const P = [], N = [], S = [], I = [], ring = (r, y, rs) => { const o = P.length / 3; for (let i = 0; i <= seg; i++) { const a = Math.PI * i / seg, c = Math.cos(a), s = Math.sin(a); P.push(c * r, y, s * r * 1.05); N.push(c, 0, s); S.push(rs ?? s, y < 0.5 ? (rs != null ? 0.3 : 0) : 1); } return o; }; const a = ring(rad, 0), b = ring(rad * taper, 1), c = ring(rad - thick, 0, 0.12); for (let i = 0; i < seg; i++) { I.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1, a + i, a + i + 1, c + i, a + i + 1, c + i + 1, c + i); } return pack(P, N, S, I); };
  const pack = (P, N, S, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I); return g; };
  const barrel = arcGeo(0.062, 6, 0.014, 0.88), hipTile = arcGeo(0.085, 6, 0.02, 0.86);
  // 板瓦：兩排筒瓦中間淺淺凹下去的一片
  const pan = (() => { const P = [], N = [], S = [], I = [], w = 0.1; for (const y of [0, 1]) for (let i = 0; i <= 2; i++) { const x = (i - 1) * w; P.push(x, y, 0.03 * Math.abs(i - 1) + (y ? 0 : 0.012)); N.push(-(i - 1) * 0.25, 0, 1); S.push(0.42, y); } for (let i = 0; i <= 2; i++) { P.push((i - 1) * w, 0, 0.03 * Math.abs(i - 1) - 0.008); N.push(0, -1, 0.2); S.push(0.2, 0.3); } for (let i = 0; i < 2; i++) I.push(i, i + 1, i + 3, i + 1, i + 4, i + 3, i, i + 6, i + 1, i + 1, i + 6, i + 7); return pack(P, N, S, I); })();
  const disc = (() => { const P = [], N = [], S = [], I = [], k = 12, R = 0.074; for (const [r, y] of [[0, -0.012], [1, -0.012], [1, 0.03]]) for (let i = 0; i < (r ? k : 1); i++) { const a = i / k * 6.2832; P.push(Math.cos(a) * R * r, y, Math.sin(a) * R * r + 0.012); y < 0 ? N.push(0, -1, 0.15) : N.push(Math.cos(a), 0, Math.sin(a)); S.push(Math.cos(a) * r, Math.sin(a) * r); } for (let i = 0; i < k; i++) { const a = 1 + i, b = 1 + (i + 1) % k; I.push(0, a, b, a, a + k, b, b, a + k, b + k); } return pack(P, N, S, I); })();
  // 滴水：簷口的板瓦前面垂下來的尖角
  const drip = pack([-0.075, 0, 0.02, 0.075, 0, 0.02, 0.05, -0.012, -0.05, 0, -0.018, -0.085, -0.05, -0.012, -0.05], [0, -1, 0.3, 0, -1, 0.3, 0, -1, 0.3, 0, -1, 0.3, 0, -1, 0.3], [0.8, 0.3, 0.8, 0.3, 0.6, 0.3, 0.5, 0.3, 0.6, 0.3], [0, 4, 1, 1, 4, 2, 2, 4, 3]);

  function instanced(geo, mat, L, parent) {
    if (!L.length) return null; const g = new THREE.BufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l) => l[1])), 3));
    const im = flag(new THREE.InstancedMesh(g, mat, L.length)); L.forEach((l, i) => im.setMatrixAt(i, l[0])); im.castShadow = false; im.receiveShadow = true; im.computeBoundingSphere(); parent.add(im); return im;
  }
  // 照 temple-kit 的 curvedRoof 算回這座屋頂的長寬高，再沿著曲面往上鋪
  const isRoof = (m) => m.isMesh && m.geometry.type === 'BufferGeometry' && m.geometry.attributes.position.count === 369 && m.geometry.attributes.uv;
  function tileRoof(m) {
    const P = m.geometry.attributes.position, hw = Math.abs(P.getX(0)), hd = Math.abs(P.getZ(0)), lift = P.getY(0), h = P.getY(328), rh = Math.abs(P.getX(328)), g = m.parent;
    const S = (side, c, t, o) => {   // side 0、2 是前後坡，1、3 是兩側；c 是沿著簷口的位置，t 是往上走多少
      const hx = lerp(hw, rh, t), hz = hd * (1 - t), long = side % 2 === 0, half = long ? hx : hz, k = Math.min(1, Math.abs(c) / Math.max(half, 1e-3)), y = h * Math.pow(t, 1.7) + lift * Math.pow(1 - t, 2) * Math.pow(k, 4), s = side < 2 ? 1 : -1; return long ? o.set(c * s, y, hz * s) : o.set(hx * s, y, -c * s); };
    const cover = [], pans = [], discs = [], drips = [], hips = [], a = V(0, 0, 0), b = V(0, 0, 0), e = V(0, 0, 0), x = V(0, 0, 0), y = V(0, 0, 0), z = V(0, 0, 0), M = new THREE.Matrix4(), LEN = 0.23;
    const put = (list, p, q, side, c, t, { len, up = 0, sc = 1, tw = 0, lift: lf = 0.02 }) => { y.copy(q).sub(p); const L = len ?? y.length() * 1.18; y.normalize(); S(side, c + 0.04, t, x); S(side, c - 0.04, t, z); x.sub(z).normalize(); x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y); x.applyAxisAngle(z, tw); y.applyAxisAngle(z, tw); x.applyAxisAngle(y, rr(-0.03, 0.03)); z.crossVectors(x, y); e.copy(y).multiplyScalar(L).addScaledVector(z, -lf); M.makeBasis(x.clone().multiplyScalar(sc), e, z.clone().multiplyScalar(sc)); M.setPosition(p.x + z.x * (up + lf), p.y + z.y * (up + lf), p.z + z.z * (up + lf)); list.push([M.clone(), [Math.pow(rnd(), 0.8), rnd(), 0]]); };
    for (let side = 0; side < 4; side++) { const half = side % 2 ? hd : hw, n = Math.round(half * 2 / 0.185), st = half * 2 / n;
      for (let i = 0; i <= n * 2; i++) { const c = -half + i * st / 2, isPan = i % 2 === 1, k = Math.abs(c); let tm = side % 2 ? 1 - k / hd : (hw - k) / Math.max(hw - rh, 1e-3); tm = Math.min(1, tm); if (tm < 0.03) continue;
        // 沿著坡面量長度，切成一片一片
        const N = 24, ts = [0], ds = [0]; S(side, c, 0, a); for (let q = 1; q <= N; q++) { S(side, c, tm * q / N, b); ds.push(ds[q - 1] + a.distanceTo(b)); ts.push(tm * q / N); a.copy(b); } const D = ds[N], rows = Math.max(1, Math.round(D / LEN)), at = (d) => { let q = 1; while (q < N && ds[q] < d) q++; return lerp(ts[q - 1], ts[q], (d - ds[q - 1]) / Math.max(ds[q] - ds[q - 1], 1e-6)); };
        for (let r = 0; r < rows; r++) { const d0 = r / rows * D, t0 = at(d0), t1 = at((r + 1) / rows * D), p = S(side, c, t0, V(0, 0, 0)), q = S(side, c, t1, V(0, 0, 0)); if (isPan) { put(pans, p, q, side, c, t0, { up: 0.0, tw: rr(-0.03, 0.03), sc: st / 0.185 }); continue; }
          if (rnd() < 0.018 && r > 0) continue;   // 偶爾缺一片
          if (r > 0) p.lerp(q, rr(-0.05, 0.05)); put(cover, p, q, side, c, t0, { up: 0.012, tw: rr(-0.035, 0.035), sc: rr(0.95, 1.06) }); }
        S(side, c, 0, a); S(side, c, 0.04, b); put(isPan ? drips : discs, a, b, side, c, 0, { len: 1, up: isPan ? 0 : 0.012, sc: 1, lift: 0 }); } }
    // 四條戧脊：蓋住兩面坡相接的地方
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const n = Math.max(3, Math.round(Math.hypot(hw - rh, hd, h) / 0.24)), pt = (t, o) => o.set(sx * lerp(hw, rh, t), h * Math.pow(t, 1.7) + lift * Math.pow(1 - t, 2), sz * hd * (1 - t)); for (let i = 0; i < n; i++) { const p = pt(i / n, V(0, 0, 0)), q = pt((i + 1) / n, V(0, 0, 0)); y.copy(q).sub(p); const L = y.length() * 1.16; y.normalize(); x.set(-y.z, 0, y.x).normalize(); z.crossVectors(x, y); if (z.y < 0) { x.negate(); z.negate(); } M.makeBasis(x.clone(), y.clone().multiplyScalar(L).addScaledVector(z, -0.02), z.clone()); M.setPosition(p.x + z.x * 0.055, p.y + z.y * 0.055, p.z + z.z * 0.055); hips.push([M.clone(), [rnd(), rnd() * 0.9, 0]]); } }
    // 正脊上面一排蓋瓦
    if (rh > 0.1) { const n = Math.round((rh * 2 + 0.2) / 0.22); for (let i = 0; i < n; i++) { const w = (rh * 2 + 0.2) / n; M.makeBasis(V(0, 0, 1.15), V(w * 1.12, -0.012, 0), V(0, 1.0, 0)); M.setPosition(-rh - 0.1 + i * w, h + 0.128, 0); hips.push([M.clone(), [rnd(), rnd() * 0.9, 0]]); } }
    const U = m.geometry.attributes.uv, D = new Float32Array(369 * 3); for (let i = 0; i < 369; i++) { D[i * 3] = U.getX(i) / (2 * (hw * 2 + hd * 2) / 0.45) * ((hw + hd) * 4 / 0.185); D[i * 3 + 1] = U.getY(i) / 3 * Math.round(Math.hypot(hd, h) / LEN); D[i * 3 + 2] = 0; } m.geometry = m.geometry.clone(); m.geometry.setAttribute('aD', new THREE.BufferAttribute(D, 3)); m.material = deckM; flag(m);
    const parts = [instanced(barrel, tileM, cover, g), instanced(pan, tileM, pans, g), instanced(disc, discM, discs, g), instanced(drip, tileM, drips, g), instanced(hipTile, tileM, hips, g)].filter(Boolean); g.updateWorldMatrix(true, false); roofs.push({ parts, at: V(0, h / 2, 0).applyMatrix4(g.matrixWorld), r: Math.hypot(hw, hd) }); return parts;
  }

  /* ================= 木頭、漆、石頭：aL＝沿著木紋的位置、橫著的位置（公尺） ================= */
  const withL = (m) => { const g = m.geometry = m.geometry.clone(); g.computeBoundingBox(); const s = g.boundingBox.getSize(V(0, 0, 0)), P = g.attributes.position, L = new Float32Array(P.count * 3), ax = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2, o = [0, 1, 2].filter((i) => i !== ax), sd = rnd() * 9, q = [0, 0, 0]; for (let i = 0; i < P.count; i++) { q[0] = P.getX(i); q[1] = P.getY(i); q[2] = P.getZ(i); L[i * 3] = q[ax] + sd; L[i * 3 + 1] = q[o[0]] + q[o[1]] * 0.8 + sd * 0.37; L[i * 3 + 2] = (q[ax] - g.boundingBox.min.getComponent(ax)) / Math.max(s.getComponent(ax), 1e-3); } g.setAttribute('aL', new THREE.BufferAttribute(L, 3)); return m; };
  const GR = { vd: 'attribute vec3 aL; varying vec3 vL;', vl: 'vL = aL;', fd: 'varying vec3 vL;', lo: 0.0, hi: 0.42 };
  const grain = `vec4 a = nz(vec2(vL.x * 0.10, vL.y * 0.85)), b = nz(vec2(vL.x * 0.22 + 0.3, vL.y * 2.1)); float s = smoothstep(0.30, 0.70, a.a * 0.5 + b.a * 0.5), ck = smoothstep(0.24, 0.17, b.a) * smoothstep(0.45, 0.6, a.r); n = normalize(n + (b.rgb - 0.5) * 0.3);`;
  const woods = {}, wood = (c) => woods[c] || (woods[c] = (() => { const k = new THREE.Color(c), A = '#' + k.clone().multiplyScalar(0.62).getHexString(), B = '#' + k.clone().lerp(new THREE.Color('#ffdca6'), 0.28).getHexString(), D = '#' + k.clone().lerp(new THREE.Color('#40304a'), 0.62).getHexString(), E = '#' + k.clone().lerp(new THREE.Color('#584058'), 0.42).getHexString(); return paint('house-wood', { ...GR, body: `${grain} lit = mix(${gl(A)}, ${gl(B)}, s); lit *= 1.0 - 0.45 * ck; shade = mix(${gl(D)}, ${gl(E)}, s) * (1.0 - 0.3 * ck); float en = smoothstep(0.05, 0.0, min(vL.z, 1.0 - vL.z)); lit = mix(lit, ${gl(B)}, en * 0.4); occ = 0.75 + 0.25 * smoothstep(0.0, 0.5, vP.y);` }); })());
  // 紅漆：底下是木頭，靠近地面和稜角的地方漆掉得多
  const lacquer = paint('house-lacquer', { ...GR, body: `${grain} vec4 c = nz(vec2(vL.x * 0.33, vL.y * 0.8)); float off = c.r * 0.55 + c.g * 0.25 + b.r * 0.2 + 0.16 * smoothstep(0.75, 0.05, vP.y), ch = smoothstep(0.655, 0.675, off), rm = smoothstep(0.635, 0.655, off) - ch;
    vec3 wl = mix(${gl('#9b6b49')}, ${gl('#d3a677')}, s), ws = mix(${gl('#584049')}, ${gl('#7d5f5c')}, s); lit = mix(${gl('#c14a34')}, ${gl('#e0704a')}, smoothstep(0.35, 0.7, a.r * 0.6 + s * 0.4)); shade = mix(${gl('#7a3140')}, ${gl('#9a4646')}, s); lit = mix(lit, wl, ch) * (1.0 - 0.35 * rm); shade = mix(shade, ws, ch); lit *= 1.0 - 0.2 * ck * (1.0 - ch); occ = 0.72 + 0.28 * smoothstep(0.0, 0.5, vP.y);` });
  const stoneM = paint('house-stone', { lo: 0.02, hi: 0.4, body: `vec4 a = tri(vP * 0.35, n), b = tri(vP * 1.4, n); n = normalize(n + (b.rgb - 0.5) * 0.35); lit = mix(${gl('#b9ab93')}, ${gl('#e3d7bd')}, a.r * 0.5 + b.g * 0.5); shade = mix(${gl('#6d6a7c')}, ${gl('#918d99')}, a.g); float cr = smoothstep(0.09, 0.03, b.b); lit *= 1.0 - 0.3 * cr; float mo = smoothstep(0.56, 0.62, a.r + 0.25 * smoothstep(0.25, 0.0, vP.y) - 0.05); lit = mix(lit, ${gl('#9db551')}, mo * 0.75); shade = mix(shade, ${gl('#4d7650')}, mo * 0.7); occ = 0.6 + 0.4 * smoothstep(0.0, 0.25, vP.y);` });
  // 脊飾、葫蘆：上釉的陶，稜邊磨亮
  const glazes = {}, glaze = (c) => glazes[c] || (glazes[c] = (() => { const k = new THREE.Color(c), hx = (q, t) => '#' + k.clone().lerp(new THREE.Color(q), t).getHexString(); return paint('house-glaze', { lo: 0.05, hi: 0.45, body: `vec4 a = tri(vP * 0.5, n), b = tri(vP * 2.1, n); lit = mix(${gl(hx('#3c1c22', 0.1))}, ${gl(hx('#ffc27a', 0.3))}, smoothstep(0.2, 0.8, a.r * 0.6 + b.g * 0.4)); shade = mix(${gl(hx('#3a1f3c', 0.6))}, ${gl(hx('#5a3045', 0.42))}, a.g); lit *= 1.0 - 0.3 * smoothstep(0.08, 0.03, b.b); float mo = smoothstep(0.66, 0.72, a.g * 0.7 + b.r * 0.3 + 0.1 * n.y); lit = mix(lit, ${gl('#93ab4b')}, mo * 0.7);` }); })());

  /* ================= 磚牆：下面一圈清水磚，上面抹白灰；灰掉了的地方露出磚 ================= */
  const wallM = (H, half, dado) => paint('house-wall', { lo: 0.02, hi: 0.4, vd: 'varying vec3 vQ; varying vec3 vO;', vl: 'vQ = position; vO = normal;', fd: 'varying vec3 vQ; varying vec3 vO;', body: `float sx = step(0.5, abs(vO.x)); vec2 q = vec2(mix(vQ.x, vQ.z + 3.7, sx), vQ.y + ${(H / 2).toFixed(3)}); float ed = mix(${half[0].toFixed(3)} - abs(vQ.x), ${half[1].toFixed(3)} - abs(vQ.z), sx);
    vec4 w1 = nz(q * 0.42 + 0.13), w2 = nz(q * 1.7), w3 = nz(q * 5.1 + 0.4); vec2 bs = vec2(0.25, 0.092), p = q + (w2.rg - 0.5) * 0.012; float row = floor(p.y / bs.y), ux = p.x / bs.x + mod(row, 2.0) * 0.5; vec2 id = vec2(floor(ux), row), f = vec2(fract(ux), fract(p.y / bs.y)), e2 = min(f, 1.0 - f) * bs; vec4 r = textureLod(uN, id * 0.137 + 0.071, 0.0);
    float aw = max(fwidth(q.x), fwidth(q.y)), far = smoothstep(0.02, 0.07, aw), m = mix(smoothstep(0.004 + aw * 0.4, 0.012 + aw, min(e2.x, e2.y)), 0.8, far);
    vec3 bl = mix(${gl('#b4573a')}, ${gl('#df8d5b')}, smoothstep(0.32, 0.68, r.r)), bd = mix(${gl('#643640')}, ${gl('#8d5049')}, smoothstep(0.32, 0.68, r.r)); float burnt = step(0.62, r.g); bl = mix(bl, ${gl('#8c5247')}, burnt * 0.7); bl *= 0.86 + 0.28 * w3.g; bl *= mix(0.84 + 0.26 * smoothstep(0.1, 0.85, f.y), 1.0, far);
    vec3 lb = mix(${gl('#d6c19a')} * (0.86 + 0.2 * w3.r), bl, m), sb = mix(${gl('#7f7078')}, bd, m); vec3 bn = vec3(0.0); if (far < 0.9) { float tx = (smoothstep(0.88, 1.0, f.x) - smoothstep(0.12, 0.0, f.x)), ty = (smoothstep(0.76, 1.0, f.y) - smoothstep(0.24, 0.0, f.y)); bn = (mix(vec3(tx, ty, 0.0), vec3(0.0, ty, tx), sx) + (vec3(w3.rgb) - 0.5) * 0.7) * (1.0 - far) * 0.55; }
    float dado = smoothstep(${(dado + 0.006).toFixed(3)}, ${(dado - 0.006).toFixed(3)}, q.y), fall = w1.r * 0.66 + w2.r * 0.27 + w3.r * 0.05 + 0.15 * smoothstep(0.32, 0.0, ed) + 0.14 * smoothstep(${(dado + 0.42).toFixed(3)}, ${dado.toFixed(3)}, q.y), ex = max(dado, smoothstep(0.640, 0.652, fall)), rim = smoothstep(0.622, 0.640, fall) * (1.0 - ex);
    float st = nz(vec2(q.x * 0.75, q.y * 0.06 + 0.3)).g, hc = smoothstep(0.045, 0.012, w2.b) * step(0.5, w1.g); vec3 pl = mix(${gl('#efe0c3')}, ${gl('#fff8e8')}, smoothstep(0.35, 0.65, w1.g * 0.6 + w3.r * 0.4)), ps = mix(${gl('#8f8596')}, ${gl('#b3a7ac')}, w1.r); pl *= 1.0 - 0.22 * smoothstep(0.5, 0.72, st) * smoothstep(${(H * 0.25).toFixed(3)}, ${H.toFixed(3)}, q.y); pl = mix(pl, ${gl('#cdb68c')}, 0.45 * smoothstep(${(dado + 0.34).toFixed(3)}, ${dado.toFixed(3)}, q.y + (w2.r - 0.5) * 0.3)); pl *= 1.0 - 0.28 * hc; pl = mix(pl, ${gl('#fffdf2')}, 0.5 * rim); ps *= 1.0 + 0.12 * rim; ps *= 1.0 - 0.25 * hc;
    lit = mix(pl, lb, ex); shade = mix(ps, sb, ex); n = normalize(n + bn * ex + (w2.rgb - 0.5) * 0.16 * (1.0 - ex)); float drop = smoothstep(0.652, 0.70, fall); occ = mix(1.0, mix(0.62, 1.0, max(drop, dado)), ex) * (0.7 + 0.3 * smoothstep(0.0, 0.3, q.y)); float mo = smoothstep(0.60, 0.67, w1.r * 0.6 + w2.g * 0.4 + 0.14 * smoothstep(0.24, 0.0, q.y)) * smoothstep(0.42, 0.1, q.y); lit = mix(lit, ${gl('#8fa84c')}, mo * 0.75); shade = mix(shade, ${gl('#456c4b')}, mo * 0.7);` });

  const box = (w, h, d, x, y, z, parent, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(flag(withL(m))); return m; };
  const frame = (m, w, h, d) => { const { x, y, z } = m.position, W = wood('#7d4a30'); for (const q of [-1, 1]) { box(w + 0.12, 0.06, d + 0.04, x, y + q * (h / 2 + 0.02), z, m.parent, W); box(0.06, h, d + 0.04, x + q * (w / 2 + 0.02), y, z, m.parent, W); } };
  const reWood = (m, c) => { flag(withL(m)).material = wood(c); }, hue = (m) => { const h = {}; m.material.color.getHSL(h); return [h.h * 360, h.s, h.l]; };
  const plinth = (x, z, r, parent) => { const g = new THREE.LatheGeometry([[0, 0.2], [r * 0.98, 0.2], [r * 1.1, 0.17], [r * 1.28, 0.1], [r * 1.18, 0.05], [r * 1.42, 0.045], [r * 1.45, 0]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 14), m = new THREE.Mesh(g, stoneM); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; parent.add(flag(m)); return m; };

  // 一座島上的建築：屋頂用曲面認、牆和柱子用尺寸認
  function dress(isl) {
    const all = []; isl.group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.userData.noMerge) all.push(m); });
    for (const m of all) { const T = m.geometry.type, P = m.geometry.parameters || {}, one = !Array.isArray(m.material), is = (...v) => v.every((q, i) => Math.abs(Object.values(P)[i] - q) < 0.011);
      if (isRoof(m)) { tileRoof(m); for (const o of m.parent.children) if (o.isMesh && !o.userData.noMerge && o.material.color) { o.material = glaze('#' + o.material.color.getHexString()); flag(o); } continue; }
      // 兩盞燈籠原本貼著簷角，瓦疊厚了會碰到，往外站一步
      if ((T === 'CylinderGeometry' && is(0.05, 0.05, 1.6)) || (T === 'SphereGeometry' && is(0.2) && Math.abs(Math.abs(m.position.x) - 1.6) < 0.01)) { m.position.x *= 1.17; m.position.z += 0.24; }
      // 招牌：內容不動。瓦有厚度了，字的下緣會被瓦蓋到，往上、往外挪一點，加木框
      if (T === 'BoxGeometry' && !one && is(2, 0.5, 0.06)) { m.position.y += 0.2; m.position.z += 0.05; frame(m, 2, 0.5, 0.06); continue; } if (T === 'BoxGeometry' && !one && is(1.4, 0.5, 0.08)) { frame(m, 1.4, 0.5, 0.08); continue; }
      if (m.userData.noMerge || !one || !m.material.color || m.material.map || m.material.transparent) continue; const [H, s, l] = hue(m);
      if (T === 'BoxGeometry' && is(2.4, 1.5, 1.8)) {   // 渡口亭的牆：牆角立木柱、上下兩道橫木
        flag(m).material = wallM(1.5, [1.2, 0.9], 0.36); const g = m.parent, W = '#8a5638'; for (const x of [-1, 1]) for (const z of [-1, 1]) box(0.13, 1.5, 0.13, x * 1.165, 0.75, z * 0.865, g, wood(W)); for (const z of [-1, 1]) { box(2.2, 0.1, 0.08, 0, 1.4, z * 0.885, g, wood(W)); box(2.2, 0.06, 0.09, 0, 0.385, z * 0.885, g, stoneM); } for (const x of [-1, 1]) { box(0.08, 0.1, 1.6, x * 1.185, 1.4, 0, g, wood(W)); box(0.09, 0.06, 1.6, x * 1.185, 0.385, 0, g, stoneM); }
        // 窗框
        box(1.56, 0.07, 0.07, 0, 1.33, 0.935, g, wood(W)); for (const x of [-1, 1]) box(0.07, 0.72, 0.07, x * 0.735, 0.95, 0.935, g, wood(W)); continue; }
      if (T === 'CylinderGeometry' && is(0.18, 0.2, 2.6)) { flag(withL(m)).material = lacquer; plinth(m.position.x, m.position.z, 0.2, m.parent); continue; }
      if (T === 'BoxGeometry' && is(3.6, 0.3, 0.4)) { flag(withL(m)).material = lacquer; for (const x of [-1, 1]) for (const [w, h, y] of [[0.42, 0.09, 2.205], [0.27, 0.09, 2.115], [0.14, 0.08, 2.03]]) box(w, h, 0.16, x * (1.32 - w / 2), y, 0, m.parent, lacquer); continue; }
      if (T === 'CylinderGeometry' && is(0.17, 0.09, 0.22)) continue;   // 立燈的鐵碗不是木頭
      if (/^(Box|Cylinder|Extrude)/.test(T) && H > 12 && H < 40 && s > 0.15 && l < 0.72) reWood(m, '#' + m.material.color.getHexString());
    }
  }
  // 離遠了一片片的瓦看不出來：收起來，只留底板上畫的瓦溝；中間的距離先少掉板瓦和滴水
  function lod(cam) { for (const r of roofs) { const d = cam.position.distanceTo(r.at) - r.r, near = d < 34; for (const [i, p] of r.parts.entries()) p.visible = near && (d < 18 || i !== 3); } }
  return { dress, lod, roofs };
}
