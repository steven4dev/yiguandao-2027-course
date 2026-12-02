/* 心魔島・互動配樂引擎（緊張但舒服）
   遊戲裡即時演奏：每個十六分音符排程一次，每小節開頭問遊戲「現在是哪一段」，跟著切換；
   同一份程式也能放進 OfflineAudioContext 錄成試聽檔（試聽檔＝遊戲裡實際聽到的聲音）。
   原則：和弦都協和（緊張感靠節奏推進與音量起伏）、沒有金屬聲、高頻一律收掉（總輸出 2.5 kHz 以上 −10 dB、6 kHz 以上濾掉）。
   段落：calm 靜心、play0 潛伏、play1 逼近、play2 交鋒、play3 激戰、build 蓄力、climax 高潮、boss 魔考戰、doom 末劫戰；
   一次性：win 收圓、lose 暫歇。 */
export const BPM = 104;
const Q = 60 / BPM, S16 = Q / 4, E8 = Q / 2, BAR = Q * 4;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CH = { Dm: [38, [50, 57, 62, 65]], Bb: [34, [46, 53, 58, 62]], Gm: [31, [43, 50, 55, 58]], A: [33, [45, 52, 57, 61]], C: [36, [48, 55, 60, 64]] };
const PROG = {
  calm: ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'], play: ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'],
  build: ['A'], climax: ['Dm', 'C', 'Bb', 'A'], boss: ['Dm', 'C', 'Bb', 'A'], doom: ['Dm', 'Bb', 'C', 'A'],
};
// 旋律：[音, 幾個八分音符]（一小節 8 個），0 是休止
const MEL = { Dm: [[69, 2], [74, 2], [72, 1], [69, 1], [67, 2]], Bb: [[65, 3], [67, 1], [69, 4]], Gm: [[67, 2], [70, 2], [69, 1], [67, 1], [65, 2]], A: [[64, 2], [61, 2], [64, 2], [69, 2]], C: [[67, 2], [72, 2], [70, 1], [69, 1], [67, 2]] };
const TITLE = { Dm: [[69, 4], [67, 2], [65, 2]], Bb: [[65, 6], [62, 2]], Gm: [[67, 4], [70, 4]], A: [[69, 6], [0, 2]] };
const BOSS = { Dm: [[62, 2], [65, 2], [64, 2], [62, 2]], C: [[60, 2], [64, 2], [67, 2], [64, 2]], Bb: [[58, 2], [62, 2], [65, 2], [62, 2]], A: [[61, 2], [64, 2], [69, 4]] };

export function createMusic(ac, dest) {
  const SR = ac.sampleRate;
  // 總輸出：高頻柔化 → 低通 → 輕壓縮
  const out = ac.createGain(); out.gain.value = 1.6;
  const shelf = ac.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 2500; shelf.gain.value = -10;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000; lp.Q.value = 0.5;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01;
  out.connect(shelf); shelf.connect(lp); lp.connect(comp); comp.connect(dest);
  // 殘響：尾巴越後面越暗
  const rev = ac.createConvolver(); {
    const len = Math.floor(SR * 3.6), b = ac.createBuffer(2, len, SR);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let p = 0; for (let i = 0; i < len; i++) { const k = i / len, a = 0.55 + 0.4 * k; p = p * a + (Math.random() * 2 - 1) * (1 - a); d[i] = p * 2.2 * Math.pow(1 - k, 2.4); } }
    rev.buffer = b;
  }
  const rlp = ac.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 3200; const rg = ac.createGain(); rg.gain.value = 0.5; rev.connect(rlp); rlp.connect(rg); rg.connect(out);
  const bus = (pan, amt) => { const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(out); const s = ac.createGain(); s.gain.value = amt; p.connect(s); s.connect(rev); return p; };
  const bStr = bus(0.15, 0.35), bPad = bus(0, 0.5), bBrass = bus(-0.1, 0.45), bDrum = bus(0, 0.3), bZh = bus(-0.3, 0.55), bFx = bus(0, 0.6), bVox = bus(0.05, 0.9);
  const nb = (() => { const b = ac.createBuffer(1, SR * 2, SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  // 古箏感撥弦（Karplus-Strong：三點平均的強阻尼、起音軟），依音高快取
  const PL = new Map();
  const pluckBuf = (m) => {
    if (PL.has(m)) return PL.get(m);
    const N = Math.max(2, Math.round(SR / hz(m))), len = Math.floor(SR * 3.2), b = ac.createBuffer(1, len, SR), y = b.getChannelData(0), line = new Float32Array(N);
    let p = 0; for (let i = 0; i < N; i++) { p = p * 0.72 + (Math.random() * 2 - 1) * 0.28; line[i] = p; }
    let idx = 0; for (let i = 0; i < len; i++) { const a = line[idx], b1 = line[(idx + 1) % N], b2 = line[(idx + 2) % N]; y[i] = a; line[idx] = (a * 0.25 + b1 * 0.5 + b2 * 0.25) * 0.9965; idx = (idx + 1) % N; }
    for (let i = 0; i < 800; i++) y[len - 1 - i] *= i / 800;
    PL.set(m, b); return b;
  };
  // —— 樂器 ——
  const env = (g, at, vol, a, dur) => { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); };
  const str = (m, at, dur, vol, cut) => { for (const det of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.6; const g = ac.createGain(); env(g, at, vol, 0.015, dur); o.connect(f); f.connect(g); g.connect(bStr); o.start(at); o.stop(at + dur + 0.02); } };
  const pad = (ms, at, dur, vol, open) => { for (const m of ms) for (const det of [-10, 0, 10]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, at); f.frequency.linearRampToValueAtTime(open, at + dur * 0.6); f.Q.value = 0.5;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.min(1.2, dur * 0.4)); g.gain.setValueAtTime(vol, at + Math.max(0.1, dur - 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.6); o.connect(f); f.connect(g); g.connect(bPad); o.start(at); o.stop(at + dur + 0.7); } };
  const brass = (ms, at, dur, vol) => { for (const m of ms) for (const [type, det] of [['sawtooth', -5], ['square', 5]]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = det; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(250, at); f.frequency.exponentialRampToValueAtTime(1300, at + dur * 0.5); f.frequency.exponentialRampToValueAtTime(400, at + dur); f.Q.value = 1;
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(f); f.connect(g); g.connect(bBrass); o.start(at); o.stop(at + dur + 0.05); } };
  const bassStab = (m, at, vol) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 2; const g = ac.createGain(); env(g, at, vol, 0.008, E8 * 0.8); o.connect(f); f.connect(g); g.connect(bBrass); o.start(at); o.stop(at + E8); };
  const taiko = (at, vol) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(46, at + 0.3); const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9); o.connect(g); g.connect(bDrum); o.start(at); o.stop(at + 1);
    const s = ac.createBufferSource(); s.buffer = nb; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; const ng = ac.createGain(); ng.gain.setValueAtTime(vol * 0.35, at); ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.12); s.connect(f); f.connect(ng); ng.connect(bDrum); s.start(at, Math.random()); s.stop(at + 0.15); };
  const heart = (at, vol) => { for (const [d, v] of [[0, 1], [0.22, 0.7]]) { const o = ac.createOscillator(); o.frequency.setValueAtTime(70, at + d); o.frequency.exponentialRampToValueAtTime(38, at + d + 0.18); const g = ac.createGain(); g.gain.setValueAtTime(vol * v, at + d); g.gain.exponentialRampToValueAtTime(0.0001, at + d + 0.35); o.connect(g); g.connect(bDrum); o.start(at + d); o.stop(at + d + 0.4); } };
  const tom = (at, vol, f0) => { const o = ac.createOscillator(); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, at + 0.15); const g = ac.createGain(); g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3); o.connect(g); g.connect(bDrum); o.start(at); o.stop(at + 0.32); };
  const whoosh = (at, dur, vol) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(200, at); f.frequency.exponentialRampToValueAtTime(2400, at + dur); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.08); s.connect(f); f.connect(g); g.connect(bFx); s.start(at); s.stop(at + dur + 0.1); };
  const zh = (m, at, dur, vol) => { if (!m) return; const s = ac.createBufferSource(); s.buffer = pluckBuf(m); if (dur > E8 * 2.5) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5; lg.gain.value = 0.006; l.connect(lg); lg.connect(s.playbackRate); l.start(at + 0.25); l.stop(at + dur + 1); }
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.5; const g = ac.createGain(); g.gain.value = vol * 0.7; s.connect(f); f.connect(g); g.connect(bZh); s.start(at); s.stop(at + 3.2); };
  const glass = (m, at, vol) => { const o = ac.createOscillator(); o.frequency.value = hz(m); const g = ac.createGain(); env(g, at, vol, 0.02, 3.5); o.connect(g); g.connect(bFx); o.start(at); o.stop(at + 3.6); };
  // 溫暖的低吟（三角波過低通，不用高 Q 的母音濾波，所以不會嘶）
  const vox = (ms, at, dur, vol) => { for (const m of ms) for (const det of [-6, 6]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = det; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    const tr = ac.createOscillator(), tg = ac.createGain(); tr.frequency.value = 4.5; tg.gain.value = vol * 0.25; tr.connect(tg); tg.connect(g.gain); tr.start(at); tr.stop(at + dur); o.connect(f); f.connect(g); g.connect(bVox); o.start(at); o.stop(at + dur + 0.05); } };
  const melody = (phrase, bt, vol, octave = 0, echo = false) => { let p = 0; for (const [m, l] of phrase) { if (m) { zh(m + octave, bt + p * E8, l * E8, vol); if (echo) zh(m + octave + 12, bt + p * E8 + E8 * 0.5, l * E8, vol * 0.32); } p += l; } };

  // —— 一小節的編排：sec 是段落名稱，i 是這個段落裡第幾小節 ——
  function playBar(sec, i, bt) {
    const prog = PROG[sec.startsWith('play') ? 'play' : sec], name = prog[i % prog.length], [root, tones] = CH[name], first = i % 2 === 0;
    const ost = (n, vol, cut, rise = 0) => { const pat = [0, 12, 7, 12]; for (let k = 0; k < n; k++) str(root + 12 + pat[k % 4], bt + (k * BAR) / n, (BAR / n) * 0.7, vol + (rise * k) / n, cut + (rise ? k * 50 : 0)); };
    switch (sec) {
      case 'calm':   // 靜心：心跳、弦樂墊、緩慢的古箏主題
        heart(bt, 0.42); heart(bt + Q * 2, 0.3);
        if (first) { pad(tones.slice(1), bt, BAR * 2, 0.014, 900); if ((i >> 1) % 2 === 1 || i >= 8) melody(TITLE[name], bt, 0.42); }
        if (i % 8 === 1) glass(81, bt + Q * 2, 0.022);
        break;
      case 'play0':   // 潛伏
        heart(bt, 0.35); pad(tones.slice(1), bt, BAR, 0.012, 1000); ost(8, 0.075, 950); taiko(bt, 0.4); break;
      case 'play1':   // 逼近
        heart(bt, 0.32); pad(tones.slice(1), bt, BAR, 0.014, 1100); ost(8, 0.085, 1000); taiko(bt, 0.45); taiko(bt + Q * 2, 0.3);
        if (first) brass([root + 12, root + 19], bt, BAR * 1.8, 0.032); break;
      case 'play2':   // 交鋒：古箏主旋律
        heart(bt, 0.3); pad(tones.slice(1), bt, BAR, 0.018, 1200); ost(8, 0.09, 1050); taiko(bt, 0.5); taiko(bt + Q * 2, 0.33);
        if (first) { brass([root + 12, root + 19], bt, BAR * 1.8, 0.034); melody(MEL[name], bt, 0.5); } break;
      case 'play3':   // 激戰：十六分音符、切分太鼓
        pad(tones.slice(1), bt, BAR, 0.02, 1400); ost(16, 0.1, 1200); [0, 2, 2.5].forEach((q, k) => taiko(bt + q * Q, k ? 0.38 : 0.55));
        brass([root + 12, root + 19], bt, BAR * 0.95, 0.036); if (first) melody(MEL[name], bt, 0.5); break;
      case 'build': {   // 蓄力：筒鼓滾奏漸強、呼嘯、弦樂越來越急
        ost(16, 0.09, 900, 0.07); whoosh(bt, BAR, 0.12); for (let k = 0; k < 16; k++) tom(bt + k * S16, 0.12 + (k / 16) * 0.32, 150 + (k % 2) * 30); break; }
      case 'climax':   // 高潮：太鼓全開、古箏加高八度回聲
        if (i === 0) taiko(bt, 0.9); pad(tones.slice(1), bt, BAR, 0.024, 1600); ost(16, 0.13, 1400); [0, 1.5, 2, 3, 3.5].forEach((q, k) => taiko(bt + q * Q, k ? 0.45 : 0.75));
        brass([root + 12, root + 19], bt, BAR * 0.95, 0.05); melody(MEL[name], bt, 0.5, 0, true); break;
      case 'boss':   // 魔考戰：持續推進的太鼓、低音銅管斷奏、低沉的古箏動機
        pad(tones.slice(1), bt, BAR, 0.02, 1300); ost(16, 0.09, 1100);
        [0, 2, 3, 4, 6, 7].forEach((e, k) => taiko(bt + e * E8, k === 0 || k === 3 ? 0.62 : 0.34));
        for (let k = 0; k < 8; k++) bassStab(root + (k % 4 === 3 ? 7 : 0) + 12, bt + k * E8, k % 2 ? 0.05 : 0.07);
        if (first) melody(BOSS[name], bt, 0.5); else brass([root + 12, root + 19], bt, BAR * 0.9, 0.04); break;
      case 'doom':   // 末劫戰：魔考戰＋溫暖低吟＋每拍心跳＋最後一拍十六分太鼓
        pad(tones.slice(1), bt, BAR, 0.024, 1500); ost(16, 0.11, 1250);
        [0, 2, 3, 4, 6, 7].forEach((e, k) => taiko(bt + e * E8, k === 0 || k === 3 ? 0.7 : 0.38)); [12, 13, 14, 15].forEach((s, k) => taiko(bt + s * S16, 0.25 + k * 0.08));
        for (let k = 0; k < 8; k++) bassStab(root + 12, bt + k * E8, 0.065);
        for (let k = 0; k < 4; k++) heart(bt + k * Q, 0.26);
        if (first) { vox([tones[1] + 12, tones[3]], bt, BAR * 2, 0.02); melody(BOSS[name], bt, 0.5, 12); } else brass([root + 12, root + 19], bt, BAR * 0.9, 0.05); break;
    }
  }
  // —— 一次性的樂段 ——
  function cue(name, at) {
    if (name === 'win') {   // 收圓：B♭ → C → D 大調（從小調轉大調，撥雲見日）
      [[34, [46, 53, 58, 62], [58, 62, 65, 70]], [36, [48, 55, 60, 64], [60, 64, 67, 72]]].forEach(([r, t, arp], k) => {
        const bt = at + k * BAR; pad(t.slice(1), bt, BAR, 0.026, 1600); brass([r + 12, r + 19], bt, BAR, 0.05); taiko(bt, 0.7); taiko(bt + Q * 2, 0.45);
        arp.forEach((m, j) => zh(m, bt + j * Q, Q * 2, 0.5)); });
      const dt = at + BAR * 2; for (let k = 0; k < 8; k++) tom(dt - E8 * (8 - k) / 2, 0.15 + k * 0.04, 170);
      taiko(dt, 0.95); pad([50, 57, 62, 66], dt, BAR * 2.2, 0.03, 1700); vox([62, 66, 69], dt, BAR * 2.4, 0.022); brass([38 + 12, 38 + 19], dt, BAR * 1.6, 0.05);
      [62, 66, 69, 74, 78].forEach((m, j) => zh(m, dt + j * E8, 2.5, 0.48)); glass(86, dt + BAR, 0.02);
      return BAR * 4.6;
    }
    if (name === 'lose') {   // 暫歇：心跳慢慢放慢、古箏往下滑、弦樂淡出
      let t = at; [0.75, 0.95, 1.25, 1.7].forEach((d, k) => { heart(t, 0.55 - k * 0.1); t += d; });
      [74, 69, 65, 62, 57].forEach((m, j) => zh(m, at + 0.4 + j * Q * 0.9, Q * 2, 0.45 - j * 0.04));
      pad([50, 57, 62, 65], at, 5, 0.018, 800); glass(74, at + 2.6, 0.018);
      return 6;
    }
    return 0;
  }
  // —— 排程器 ——
  const M = { next: 0, step: 0, sec: '', i: 0, hold: 0, build: false, climax: 0 };
  return {
    out,
    // 遊戲裡發生的事：'build'＝心魔圍城、群魔過境（下一小節蓄力，再兩小節高潮）
    event(e) { if (e === 'build') M.build = true; },
    cue(name, at = ac.currentTime + 0.05) { const d = cue(name, at); M.hold = Math.max(M.hold, at + d); M.next = Math.max(M.next, at + d); M.step = 0; M.sec = ''; },
    // 排到 until 為止；pick() 回傳現在應該是哪一段（只在小節開頭問）
    tick(until, pick) {
      const now = ac.currentTime; if (M.next < now - 0.05) { M.next = now + 0.05; M.step = 0; }   // 頁面切到背景回來：跳過錯過的
      while (M.next < until) {
        if (M.next < M.hold) { M.next = M.hold; M.step = 0; continue; }
        if (M.step % 16 === 0) {
          let sec = pick();
          if (/^play/.test(sec) || sec === 'climax') { if (M.climax > 0) { sec = 'climax'; } else if (M.build) { sec = 'build'; M.build = false; M.climax = 2; } }
          if (sec !== 'build' && sec !== 'climax' && M.climax === 0) M.build = false;
          if (sec === 'climax' && M.sec !== 'climax') M.i = 0;
          else if (sec !== M.sec) M.i = 0;
          playBar(sec, M.i, M.next);
          if (sec === 'climax') M.climax = Math.max(0, M.climax - 1);
          M.sec = sec; M.i++;
        }
        M.next += S16; M.step++;
      }
    },
  };
}
