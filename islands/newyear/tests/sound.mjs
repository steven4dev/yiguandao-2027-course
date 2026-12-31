// 真的把聲音錄下來檢查：點一下畫面解鎖，用 MediaStream 旁接 destination 錄整段，量每一秒的音量、放了幾聲、有沒有破音
import { open, sleep } from './open.mjs';
const tapAt = +(process.argv[2] || 3), q = process.argv[3] || '', dur = +(process.argv[4] || 30);
const p = await open(402, 874, { q: 'ny=1' + q, dpr: 0.5, init: () => {
  const C = AudioNode.prototype.connect; window.__rec = [];
  AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode) { const c = this.context; if (!c.__tap) { const an = c.__tap = c.createScriptProcessor(4096, 2, 2); C.call(an, d); an.onaudioprocess = (e) => { const x = e.inputBuffer.getChannelData(0); let s = 0, m = 0; for (const v of x) { s += v * v; m = Math.max(m, Math.abs(v)); } window.__rec.push([e.playbackTime, Math.sqrt(s / x.length), m]); }; } C.call(this, c.__tap); return d; } return C.call(this, d, ...a); };
} });
const t0 = Date.now(); let tapped = false; const log = [];
while ((Date.now() - t0) / 1000 < dur) { await sleep(500); const s = await p.evaluate(() => [__ny.S.phase, +__ny.S.t.toFixed(1), !!__ny.F.sound.A.score, !!__ny.F.sound.A.fx, __ny.F.sound.playing, __ny.F.sound.A.n || 0, ].concat(0), 0).catch(() => null) || await p.evaluate(() => { const A = __ny.F.sound.A, c = __ny.K.SND.ctx; return [__ny.S.phase, +__ny.S.t.toFixed(1), !!A.score, !!A.fx, __ny.F.sound.playing, A.n || 0, c ? +(c.currentTime - A.off).toFixed(2) : null, c && c.state]; });
  log.push(s); if (!tapped && (Date.now() - t0) / 1000 > tapAt) { tapped = true; await p.touchscreen.tap(200, 500).catch(() => p.mouse.click(200, 500)); } }
for (const l of log.filter((_, i) => i % 3 === 0)) console.log(JSON.stringify(l));
const r = await p.evaluate(() => window.__rec); let k = -1; const b = {}; for (const [t, s, m] of r) { const i = Math.floor(t); (b[i] = b[i] || []).push([s, m]); }
console.log('每秒 rms/peak', Object.entries(b).map(([i, L]) => `${i}:${Math.sqrt(L.reduce((a, x) => a + x[0] ** 2, 0) / L.length).toFixed(2)}/${Math.max(...L.map((x) => x[1])).toFixed(2)}`).join(' ')); console.log('errs', p.errs.slice(0, 5)); await p.close2(); process.exit(0);
