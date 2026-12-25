// 執禮之路・聲音：全部用 Web Audio 即時合成（沒有音檔）。五聲音階撥弦＋輕柔的長音，每一章調子和速度不同。
export function createSfx() {
  let ac = null, out, fx, mus, on = true, music = true, biome = 1, timer = 0, next = 0, beat = 0, step = 0;
  const PENTA = [0, 2, 4, 7, 9], KEY = { 0: [62, 74], 1: [62, 84], 2: [60, 92], 3: [57, 66], 4: [64, 96], 5: [59, 72], 6: [62, 80], 7: [62, 96] };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12), deg = (k, d) => k + 12 * Math.floor(d / 5) + PENTA[((d % 5) + 5) % 5];
  // iPhone 切到別的 App 再回來，聲音裝置會停住（interrupted），或回報「正在播放」其實沒聲音，只叫醒救不回來（和心魔島同一套做法）：
  // 回到畫面時先叫醒一次；下一次手指離開畫面（iPhone 只認這種操作）再整組重建一次
  let stale = false, gen = 0; const quiet = (f) => { try { const r = f(); if (r && r.catch) r.catch(() => {}); } catch (e) {} };
  function init(gesture) {
    if (ac && gesture && stale) { const old = ac; clearInterval(timer); ac = null; quiet(() => old.close()); }
    if (!ac) { stale = false; build(); }
    if (ac && ac.state !== 'running') { if (gesture) quiet(() => { const b = ac.createBufferSource(); b.buffer = ac.createBuffer(1, 1, 22050); b.connect(ac.destination); b.start(0); }); quiet(() => ac.resume()); }
  }
  function build() {
    const X = window.AudioContext || window.webkitAudioContext; if (!X) return; try { ac = new X(); } catch (e) { return; } gen++; const me = ac; me.onstatechange = () => { if (me === ac && me.state === 'interrupted') stale = true; };
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    const cp = ac.createDynamicsCompressor(); cp.connect(ac.destination); out = ac.createGain(); out.gain.value = on ? .9 : 0; out.connect(cp); fx = ac.createGain(); fx.gain.value = .55; fx.connect(out); mus = ac.createGain(); mus.gain.value = music ? .3 : 0; mus.connect(out);
    const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); dl.delayTime.value = .31; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2200; mus.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out); fx.connect(dl);
    next = ac.currentTime + .1; timer = setInterval(tick, 60);
  }
  function tone(t, f, d, v, type = 'sine', to = fx, sl = 0, at = .005) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * sl), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + .05); }
  const pluck = (t, m, v, to = mus) => { const f = hz(m); tone(t, f, 1.5, v, 'triangle', to); tone(t, f * 2.003, .7, v * .4, 'sine', to); tone(t, f * 3.01, .22, v * .22, 'sine', to); };
  const bell = (t, m, v) => { const f = hz(m); tone(t, f, 1.6, v, 'sine'); tone(t, f * 2.76, .8, v * .35, 'sine'); tone(t, f * 5.4, .3, v * .16, 'sine'); };
  function noise(t, d, v, f0, f1) { const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.Q.value = .8; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.value = v; s.buffer = b; s.connect(q); q.connect(g); g.connect(fx); s.start(t); }
  // 旋律走固定的八小節輪廓，加一點變化，不會聽起來像亂數
  const MEL = [[7, -1, 9, 8, 7, -1, 5, -1], [6, -1, 7, 5, 4, -1, -1, -1], [5, -1, 7, 8, 9, -1, 10, -1], [9, 8, 7, -1, 7, -1, -1, -1], [10, -1, 9, 8, 9, -1, 7, -1], [8, -1, 7, 6, 5, -1, 4, -1], [5, 6, 7, -1, 9, 8, 7, -1], [5, -1, 4, -1, 5, -1, -1, -1]], BASS = [0, 3, 2, 0, 4, 3, 2, 0];
  function tick() { if (!ac || ac.state !== 'running') return; const [k, bpm] = KEY[biome] || KEY[1], e = 30 / bpm; if (next < ac.currentTime - 1) next = ac.currentTime + .05; while (next < ac.currentTime + .25) { const bar = Math.floor(beat / 8) % 8, i = beat % 8, r = Math.floor(beat / 64) % 2; if (music && on) { const d = MEL[bar][i]; if (d >= 0) pluck(next, deg(k, d + (r && i > 4 ? 1 : 0)), .26); if (i === 0) { tone(next, hz(deg(k - 24, BASS[bar])), e * 7.5, .3, 'sine', mus, 0, .06); for (const q of [0, 2, 4]) tone(next, hz(deg(k - 12, BASS[bar] + q)), e * 8.4, .05, 'triangle', mus, 0, e * 2); } if (i % 2 === 1 && biome !== 3) pluck(next, deg(k - 12, BASS[bar] + [0, 2, 4, 2][i >> 1]), .09); } beat++; next += e; } }
  const S = {
    jump: (t) => { tone(t, 300, .16, .16, 'sine', fx, 1.9); }, land: (t) => noise(t, .07, .22, 420, 180), step: (t) => noise(t, .035, .09, 900, 500), spring: (t) => { tone(t, 240, .34, .22, 'triangle', fx, 2.8); },
    right: (t) => { bell(t, deg(74, step++ % 8), .3); }, count: (t, n) => { bell(t, deg(69, Math.min(12, n)), .24); noise(t, .03, .16, 2400, 1500); }, wrong: (t) => { tone(t, 190, .16, .32, 'sine', fx, .72); noise(t, .06, .2, 700, 300); },
    done: (t) => { [0, 2, 4, 7].forEach((d, i) => pluck(t + i * .07, deg(74, d), .28, fx)); step = 0; }, hit: (t) => { tone(t, 330, .3, .18, 'triangle', fx, .5); noise(t, .12, .16, 500, 260); }, puff: (t) => { noise(t, .22, .3, 900, 2600); tone(t, 520, .2, .12, 'sine', fx, 1.6); }, fall: (t) => tone(t, 520, .5, .14, 'sine', fx, .35), back: (t) => { [0, 2, 4].forEach((d, i) => bell(t + i * .06, deg(69, d), .12)); },
    fin: (t) => { [0, 2, 4, 5, 7, 9].forEach((d, i) => { pluck(t + i * .11, deg(69, d), .34, fx); bell(t + i * .11, deg(81, d), .14); }); }, tap: (t) => { tone(t, 620, .07, .16, 'sine', fx, 1.3); }, tick: (t) => bell(t, 74, .2), go: (t) => { bell(t, 86, .3); bell(t + .02, 81, .2); },
  };
  return {
    init, play(n, a) { if (ac && on && ac.state === 'running' && S[n]) try { S[n](ac.currentTime + .002, a); } catch (e) {} }, scene(b) { if (b !== biome) { biome = b; } }, reset() { step = 0; },
    get on() { return on; }, get music() { return music; }, setOn(v) { on = v; if (out) out.gain.value = v ? .9 : 0; }, setMusic(v) { music = v; if (mus) mus.gain.value = v ? .3 : 0; }, hush(v) { if (!ac) return; if (v) { stale = true; quiet(() => ac.suspend()); } else quiet(() => ac.resume()); }, get state() { return ac ? ac.state : ''; }, get gen() { return gen; }, stop() { clearInterval(timer); },
  };
}
