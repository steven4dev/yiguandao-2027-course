"""全真群島・新年煙火秀的配樂和煙火聲（Steven 12/31：「煙火不是會有一些比較震撼的音效？」「搭配的音樂通常也會像史詩級的那種交響樂」）
整段都是這支程式自己寫譜、自己合成的原創聲音，沒有用任何現成錄音或音色檔。
score.mp3：第 0 秒＝倒數 10，第 10 秒＝歸零那一下，跟 show.js 的節目表對齊（每小節 2 秒）；之後換成別的音樂，只要第 10 秒是最大的那一下就對得上。
fx.mp3：煙火聲的合輯，每段的位置寫在 fireworks.js 的 FX。
重做：python3 islands/newyear/sound/make.py（要 numpy、scipy、ffmpeg）"""
import numpy as np, subprocess, os, sys, wave
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR = 44100; HERE = os.path.dirname(os.path.abspath(__file__)); R = np.random.default_rng(2027)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)
def noise(n): return R.standard_normal(n)
def save(name, x, rate):
    x = np.clip(x, -1, 1); w = os.path.join('/tmp', name + '.wav')
    with wave.open(w, 'wb') as f: f.setnchannels(1 if x.ndim == 1 else 2); f.setsampwidth(2); f.setframerate(SR); f.writeframes((x * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(HERE, name + '.mp3')], check=True)

# ---------------- 煙火聲 ----------------
def ir(sec, lo, hi, decay):   # 遠處的回音：越後面越悶
    n = int(sec * SR); t = np.arange(n) / SR; a = filt(noise(n), 'low', hi) * np.exp(-t * decay * 1.6) + filt(noise(n), 'low', lo) * np.exp(-t * decay) * 1.4
    for d, g in [(0.09, 3), (0.17, 2.4), (0.31, 3.2), (0.52, 2)]: a[int(d * SR)] += g * 3
    return a / np.sqrt((a ** 2).sum())
def boom(size, dur):
    n = int(dur * SR); t = np.arange(n) / SR; f0, f1 = 118 / size, 40 / size ** 0.4
    ph = 2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 9)) / SR; sub = np.sin(ph) * np.exp(-t * 3.4 / size)
    sub = np.tanh(sub * 3.2) * 0.8                                    # 飽和出泛音，手機小喇叭才聽得到低音
    env = lambda a, d: np.exp(-t * d / size) + a * np.exp(-t * 2.1 / size)      # 先重重一下，後面還有一段滾滾的餘音
    crack = filt(noise(n), 'high', 1100) * (np.exp(-t * 48) * 1.1 + np.exp(-t * 11) * 0.16)
    mid = filt(noise(n), 'band', [240, 900]) * env(0.16, 7) * 3.4; low = filt(noise(n), 'low', 170) * env(0.25, 4) * 2.0; air = filt(noise(n), 'band', [700, 3000]) * env(0.05, 13) * 1.7
    dry = np.tanh((sub * 0.75 + mid + low + air + crack) * 1.3); at = int(0.002 * SR); dry[:at] *= np.linspace(0, 1, at)   # 手機喇叭放不出 200 Hz 以下，力道主要做在 240～900 Hz
    wet = fftconvolve(dry, ir(2.6, 700, 2400, 1.9 / size))[:n]; y = dry * 0.95 + wet * 0.8; y *= np.minimum(1, (dur - t) / 0.4); y = np.tanh(y / np.abs(y).max() * 1.7); return y / np.abs(y).max()
def crackle(dur, rate):   # 劈里啪啦
    n = int(dur * SR); y = np.zeros(n + SR)
    for _ in range(int(dur * rate)):
        t0 = R.beta(1.4, 2.0) * dur; k = int(R.uniform(0.006, 0.03) * SR); s = filt(noise(k), 'high', R.uniform(1500, 4200)) * np.exp(-np.arange(k) / k * 6); i = int(t0 * SR); y[i:i + k] += s * R.uniform(0.2, 1) ** 2
    wet = fftconvolve(y, ir(1.0, 1200, 5000, 5))[:n]; y = np.tanh((y[:n] + wet * 0.35) * 5 / np.percentile(np.abs(y), 99.9)); return y / np.abs(y).max()
def whistle(dur, a, b):   # 咻──
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur; f = a + (b - a) * u ** 0.7 + np.sin(2 * np.pi * 7 * t) * 26; ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * 0.5 + np.sin(2 * ph) * 0.12 + filt(noise(n), 'band', [900, 5200]) * 0.55; y *= np.minimum(1, u / 0.12) * (1 - u) ** 0.6 * (0.6 + 0.4 * u); return y / np.abs(y).max()
FX = [('boomA', boom(1.0, 2.6), 0.92), ('boomB', boom(1.18, 2.9), 0.95), ('boomC', boom(0.86, 2.3), 0.9), ('huge', boom(1.6, 4.2), 1.0), ('pop1', boom(0.52, 1.1), 0.8), ('pop2', boom(0.44, 1.0), 0.8), ('crackle', crackle(2.6, 70), 0.7), ('sizzle', crackle(4.4, 130), 0.6), ('up1', whistle(1.5, 900, 2500), 0.6), ('up2', whistle(1.5, 700, 1900), 0.6)]
def fx():
    out, pos, at = [], {}, 0.05; out.append(np.zeros(int(0.05 * SR)))
    for name, y, g in FX: pos[name] = [round(at, 3), round(len(y) / SR, 2)]; y = np.concatenate([y * g * 0.97, np.zeros(int(0.1 * SR))]); out.append(y); at += len(y) / SR
    save('fx', np.concatenate(out), '112k'); print('FX =', str(pos).replace("'", ''))

# ---------------- 交響樂 ----------------
BT = 0.5; TOTAL = 60; N = TOTAL * SR; stems = {}
def bus(name): return stems.setdefault(name, np.zeros((N, 2)))
def add(name, t, y, g=1.0, pan=0.0):   # pan -1～1
    i = int(t * SR); y = np.asarray(y); L = bus(name)
    if y.ndim == 1: a = (pan + 1) * np.pi / 4; y = np.stack([y * np.cos(a), y * np.sin(a)], 1) * 1.2
    n = min(len(y), N - i); L[i:i + n] += y[:n] * g
TB = {}
def table(kind, f):   # 一個波形週期，只放到 15 kHz 以下的泛音
    k = (kind, round(f, 1))
    if k in TB: return TB[k]
    m = max(1, int(min(15000, SR * 0.45) / f)); h = np.arange(1, m + 1); fr = h * f
    pk = lambda c, w, g: g * np.exp(-((fr - c) / w) ** 2)
    if kind == 'str': a = h ** -1.05 * (0.75 + pk(300, 150, 0.6) + pk(1000, 400, 0.5) + pk(2700, 900, 0.7)) / (1 + (fr / 6500) ** 3)
    if kind == 'strD': a = h ** -1.5 * (0.8 + pk(300, 150, 0.6) + pk(1000, 400, 0.4)) / (1 + (fr / 2600) ** 3)
    if kind == 'brs': a = np.exp(-fr / 1900) * (0.6 + pk(1100, 600, 0.9) + pk(2300, 700, 0.4)) * (h ** -0.25)
    if kind == 'brsD': a = np.exp(-fr / 520) * (0.7 + pk(480, 260, 0.6)) * (h ** -0.3)
    if kind == 'low': a = np.exp(-fr / 900) * (h ** -0.35)
    if kind == 'cho': a = h ** -0.9 * (0.1 + pk(720, 130, 1.0) + pk(1120, 160, 0.75) + pk(2600, 260, 0.35) + pk(3300, 300, 0.2) + pk(250, 180, 0.4))
    if kind == 'flu': a = np.array([1, 0.42, 0.2, 0.07, 0.04, 0.02])[:m]; h = h[:len(a)]
    x = np.arange(2048) / 2048 * 2 * np.pi; ph = R.uniform(0, 6.28, len(h)) if kind in ('cho',) else np.zeros(len(h)); w = (np.asarray(a)[:, None] * np.sin(np.outer(h, x) + ph[:, None])).sum(0); w /= np.sqrt((w ** 2).mean()); TB[k] = np.append(w, w[0]); return TB[k]
def osc(kind, f, n, det=0, vib=0.0, vr=5.4, scoop=0.0):
    t = np.arange(n) / SR; vibamt = vib * np.minimum(1, t / 0.45); c = det + vibamt * np.sin(2 * np.pi * vr * t + R.uniform(0, 6.28)) - scoop * np.exp(-t * 26)
    d = np.cumsum(np.convolve(R.standard_normal(n // 2205 + 3), [0.3, 0.4, 0.3], 'same')); c = c + np.interp(t, np.arange(len(d)) * 0.05, d - d.mean()) * 0.6
    ph = (np.cumsum(f * 2 ** (c / 1200)) / SR + R.uniform()) % 1 * 2048; i = ph.astype(int); u = ph - i; w = table(kind, f); return w[i] * (1 - u) + w[i + 1] * u
def envl(n, a, r, pts=None):
    t = np.arange(n) / SR; T = n / SR; e = np.minimum(1, t / a) ** 0.8 * np.minimum(1, np.maximum(0, (T - t) / r)) ** 1.3
    if pts: e = e * np.interp(t / T, [p[0] for p in pts], [p[1] for p in pts])
    return e
def section(name, bright, dark, m, t, d, v, players=6, spread=9, vib=11, a=0.09, r=0.28, pan=0, width=0.5, sw=None, noise_a=0.0, scoop=0):
    n = int((d + r) * SR); f = hz(m); y = np.zeros((n, 2)); e = envl(n, a, r, sw); b = np.clip(v * (0.55 + 0.45 * e / max(e.max(), 1e-6)), 0, 1)
    for k in range(players):
        det = R.normal(0, spread * 0.6); p = np.clip(pan + (k / (players - 1) - 0.5) * 2 * width * 0.5 if players > 1 else pan, -1, 1); ang = (p + 1) * np.pi / 4; dl = int(R.uniform(0, 0.014) * SR)
        x = osc(bright, f, n, det, vib, R.uniform(4.9, 6.1), scoop) * b ** 1.5 + osc(dark, f, n, det + 1, vib, R.uniform(4.9, 6.1), scoop) * (1.05 - b * 0.75); x = np.roll(x, dl); x[:dl] = 0
        y[:, 0] += x * np.cos(ang); y[:, 1] += x * np.sin(ang)
    if noise_a: s = filt(noise(n), 'band', [2500, 7000]) * np.exp(-np.arange(n) / SR * 30) * noise_a * players; y += s[:, None]
    add(name, t, y * e[:, None] / players ** 0.72, v * 0.12)
strings = lambda m, t, d, v, **k: section('str', 'str', 'strD', m, t, d, v, **{'players': 7, 'spread': 10, 'pan': np.interp(m, [36, 55, 74, 88], [0.55, 0.3, -0.35, -0.5]), 'width': 0.7, **k})
stac = lambda m, t, v, **k: section('str', 'str', 'strD', m, t, 0.1, v, **{'players': 5, 'spread': 9, 'vib': 0, 'a': 0.008, 'r': 0.16, 'pan': np.interp(m, [36, 55, 74, 88], [0.55, 0.3, -0.35, -0.5]), 'noise_a': 0.25, **k})
horn = lambda m, t, d, v, **k: section('brs', 'brs', 'brsD', m, t, d, v * 0.95, **{'players': 5, 'spread': 6, 'vib': 3, 'a': 0.05, 'r': 0.22, 'pan': -0.25, 'width': 0.5, 'scoop': 40, **k})
trpt = lambda m, t, d, v, **k: section('brs', 'brs', 'brs', m, t, d, v * 0.75, **{'players': 3, 'spread': 5, 'vib': 6, 'a': 0.028, 'r': 0.16, 'pan': 0.3, 'width': 0.35, 'scoop': 50, **k})
tbn = lambda m, t, d, v, **k: section('brs', 'low', 'brsD', m, t, d, v, **{'players': 4, 'spread': 5, 'vib': 2, 'a': 0.035, 'r': 0.2, 'pan': 0.45, 'width': 0.35, 'scoop': 40, **k})
choir = lambda m, t, d, v, **k: section('cho', 'cho', 'cho', m, t, d, v, **{'players': 8, 'spread': 14, 'vib': 16, 'a': 0.22, 'r': 0.5, 'pan': 0, 'width': 1.5, **k})
flute = lambda m, t, d, v, **k: section('ww', 'flu', 'flu', m, t, d, v, **{'players': 2, 'spread': 5, 'vib': 13, 'a': 0.05, 'r': 0.18, 'pan': 0.1, 'width': 0.4, **k})
def modal(f, ratios, decs, amps, dur, bend=0):
    n = int(dur * SR); t = np.arange(n) / SR; y = np.zeros(n)
    for r, d, a in zip(ratios, decs, amps): y += a * np.sin(2 * np.pi * (f * r * t + bend * f * r * (1 - np.exp(-t * 30)) / 30) + R.uniform(0, 0.4)) * np.exp(-t * d)
    return y
def timp(m, t, v):
    f = hz(m); y = modal(f, [1, 1.5, 1.98, 2.44, 2.9, 3.4], [2.0, 2.4, 3.3, 5, 7, 9], [1, 0.62, 0.4, 0.22, 0.13, 0.08], 2.4, 0.08); n = len(y); y += filt(noise(n), 'low', 900) * np.exp(-np.arange(n) / SR * 45) * 1.3; add('prc', t, np.tanh(y * (0.7 + v)) * 0.55, v, -0.15)
def taiko(t, v, f=62, pan=0.1):
    n = int(1.6 * SR); s = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f + f * 1.1 * np.exp(-s * 26)) / SR; y = np.sin(ph) * np.exp(-s * 4.2) + 0.45 * np.sin(ph * 1.6 + 1) * np.exp(-s * 8) + filt(noise(n), 'band', [150, 900]) * np.exp(-s * 26) * 1.6 + filt(noise(n), 'high', 1800) * np.exp(-s * 90) * 0.35
    add('prc', t, np.tanh(y * 1.7) * 0.62, v, pan)
def gran(t, v):
    n = int(3 * SR); s = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(38 + 45 * np.exp(-s * 18)) / SR; add('prc', t, np.tanh((np.sin(ph) * np.exp(-s * 1.9) + filt(noise(n), 'low', 240) * np.exp(-s * 5) * 2.2) * 1.5) * 0.75, v)
METAL = np.sort(R.uniform(320, 9500, 90))
def crash(t, v, dur=4.5, dec=1.1):
    n = int(dur * SR); s = np.arange(n) / SR; y = filt(noise(n), 'high', 3200) * np.exp(-s * dec * 1.5) * 0.8 + filt(noise(n), 'band', [700, 4200]) * np.exp(-s * dec * 2.2) * 0.6
    for f in METAL: y += np.sin(2 * np.pi * f * s + R.uniform(0, 6)) * np.exp(-s * dec * R.uniform(0.8, 2.4)) * 0.035
    z = np.stack([y, np.roll(y, 311)], 1) * np.minimum(1, (dur - s) / 0.6)[:, None]; add('cym', t, z * np.minimum(1, s / 0.003)[:, None], v * 0.4)
def swell(t0, t1, v):
    n = int((t1 - t0) * SR); s = np.arange(n) / n; y = filt(noise(n), 'high', 2600) * 0.7 + filt(noise(n), 'band', [500, 3000]) * 0.4; e = s ** 2.6; z = np.stack([y, np.roll(y, 577)], 1) * e[:, None]; k = int(0.03 * SR); z[-k:] *= np.linspace(1, 0, k)[:, None]; add('cym', t0, z, v * 0.4)
def snare(t, v, roll=False):
    n = int(0.22 * SR); s = np.arange(n) / SR; y = filt(noise(n), 'high', 1500) * np.exp(-s * 26) + modal(190, [1, 1.7], [22, 30], [0.8, 0.5], 0.22)[:n]; add('prc', t, y * 0.33, v, -0.05)
def roll(t0, t1, v0, v1):
    t = t0
    while t < t1: u = (t - t0) / (t1 - t0); snare(t, (v0 + (v1 - v0) * u ** 1.8) * R.uniform(0.85, 1.1)); t += 0.0625
def troll(m, t0, t1, v0, v1):
    t = t0
    while t < t1 - 0.02: u = (t - t0) / (t1 - t0); timp(m, t, (v0 + (v1 - v0) * u ** 1.6) * R.uniform(0.85, 1.1)); t += 0.083
def bell(m, t, v): add('bel', t, modal(hz(m) / 2, [1, 2, 2.4, 3, 4, 5.33, 6.66, 8.1], [0.7, 0.9, 1.3, 1.5, 1.9, 3, 4, 6], [0.5, 1, 0.55, 0.45, 0.5, 0.25, 0.18, 0.1], 5), v * 0.16, 0.35)
def glock(m, t, v): add('bel', t, modal(hz(m), [1, 2.76, 5.4], [3.2, 7, 14], [1, 0.35, 0.15], 1.6), v * 0.12, -0.35)
def harp(m, t, v): f = hz(m); add('bel', t, modal(f, [1, 2, 3, 4, 5, 6, 7], [2.4, 3.4, 4.8, 6.5, 8, 10, 12], [1, 0.55, 0.36, 0.2, 0.12, 0.08, 0.05], 2.2) + 0, v * 0.17, -0.45)

Z = 10.0
CH = {'D': [50, 57, 62, 66, 69], 'D/F#': [54, 57, 62, 66, 69], 'A/C#': [49, 57, 61, 64, 69], 'A': [45, 57, 61, 64, 69], 'Bm': [47, 59, 62, 66, 71], 'G': [43, 59, 62, 67, 71], 'Em': [52, 59, 64, 67, 71], 'Bb': [46, 58, 62, 65, 70], 'C': [48, 60, 64, 67, 72], 'Asus': [45, 57, 62, 64, 69], 'F#m': [54, 57, 61, 66, 69], 'Gmaj7': [43, 59, 62, 66, 71]}
def pad(c, t, d, v, ch=0.0, br=0.0):
    b, *u = CH[c]; strings(b - 12, t, d, v * 0.95, a=0.05); strings(b, t, d, v * 0.8)
    for m in u: strings(m, t, d, v * 0.62)
    strings(u[1] + 12, t, d, v * 0.5)
    if ch:
        for m in u[1:]: choir(m, t, d, ch)
        choir(u[2] + 12, t, d, ch * 0.7)
    if br:
        tbn(b - 12 if b > 47 else b, t, d, br)
        for m in u[:3]: tbn(m, t, d, br * 0.7)
def ostin(c, t, beats, v):   # 十六分音符的弦樂推進
    b, *u = CH[c]; pat = [u[0], u[2], u[1], u[2], u[3], u[2], u[1], u[2]]
    for i in range(int(beats * 4)): stac(pat[i % 8] + (12 if i % 8 == 4 else 0), t + i * 0.125, v * (1.15 if i % 4 == 0 else 0.8))
def tune(notes, t, *ins):   # notes：[(音, 幾拍)…]
    for m, b in notes:
        if m:
            for f, o, v, k in ins: f(m + o, t, b * BT * 0.96, v, **k)
        t += b * BT
def battery(t, bars, v, busy=1):   # 太鼓、定音鼓的行進節奏
    for b in range(bars):
        for i, a in enumerate([1, 0, 0, 0.5, 0, 0, 0.75, 0, 0.9, 0, 0.5, 0, 0.7, 0, 0.6, 0.6]):
            if a and (busy or i % 4 == 0): taiko(t + b * 2 + i * 0.125, v * a, 62 if i % 8 == 0 else 84, 0.25 if i % 3 else -0.25)
def hit(c, t, v, d=0.4):
    b, *u = CH[c]; timp(b if b > 44 else b + 12, t, v); gran(t, v); taiko(t, v); tbn(b - 12, t, d, v); tbn(b, t, d, v)
    for m in u: horn(m, t, d, v * 0.8)
    for m in u[1:]: trpt(m + 12, t, d, v * 0.62)
    pad(c, t, d, v * 0.8)

def score():
    # 倒數 10 秒：低音持續、弦樂一路推高，每一秒一記鼓
    for i, (c, d) in enumerate([('Bm', 4), ('G', 2), ('Em', 2), ('Asus', 1), ('A', 1)]):
        t = [0, 4, 6, 8, 9][i]; v = 0.34 + t * 0.045; pad(c, t, d, v * 0.62, ch=0.12 + t * 0.03); ostin(c, t, d * 2, v * 0.8)
        for m in CH[c][1:4]: horn(m, t, d * 0.98, v * (0.4 + t * 0.045), sw=[(0, 0.5), (1, 1)])
    for s in range(10): timp(38 if s < 8 else 45, s, 0.42 + s * 0.055); taiko(s, 0.35 + s * 0.06); (s >= 5 and taiko(s + 0.5, 0.25 + s * 0.05, 84)); glock([78, 81][s % 2], s, 0.4)
    for i, m in enumerate([69, 71, 73, 74, 76, 78, 79, 81]): strings(m, 8 + i * 0.25, 0.27, 0.5 + i * 0.04); trpt(m, 8 + i * 0.25, 0.23, 0.36 + i * 0.05)
    roll(7, 9.95, 0.12, 0.95); troll(45, 8, 10, 0.25, 0.8); swell(6.5, 10, 0.9)
    # 歸零：全部一起，英雄主題
    T = Z; hit('D', T, 1.0, 0.5); crash(T, 1.0, 5, 0.8); bell(74, T, 1); bell(62, T, 0.8)
    theme = [[(74, 1.5), (76, .5), (78, 1), (81, 1)], [(81, 1.5), (79, .5), (76, 2)], [(74, 1.5), (76, .5), (78, 1), (83, 1)], [(81, 1.5), (79, .5), (74, 2)], [(78, 1), (79, 1), (81, 1), (86, 1)], [(85, 1.5), (83, .5), (81, 2)]]
    for i, c in enumerate(['D', 'A/C#', 'Bm', 'G', 'D/F#', 'A']):
        t = T + i * 2; pad(c, t, 2, 0.72, ch=0.4, br=0.62); ostin(c, t, 4, 0.6); battery(t, 1, 0.72); timp(CH[c][0] if CH[c][0] > 44 else CH[c][0] + 12, t, 0.8)
        tune(theme[i], t, (horn, -12, 1.0, {}), (trpt, 0, 0.72, {}), (strings, 0, 0.78, {}), (strings, 12, 0.42, {}))
        if i % 2 == 0 and i: crash(t, 0.55, 3, 1.6)
        bell(CH[c][3] + 12, t, 0.45)
    roll(T + 11, T + 11.95, 0.2, 0.6)
    # 無人機起飛：輕下來，豎琴、長笛、鐘琴
    t = T + 12
    for c, k in [('Gmaj7', 0), ('Asus', 2)]:
        pad(c, t + k, 2.1, 0.34, ch=0.3); n = [m for o in (0, 12, 24) for m in [x + o for x in CH[c][1:4]]]
        for i in range(16): harp(n[i % 9] if i < 9 else n[17 - i], t + k + i * 0.125, 0.8)
    tune([(78, .5), (81, .5), (83, 1), (86, 1), (83, 1), (81, .5), (83, .5), (86, 1), (88, 2)], t, (flute, 0, 0.75, {}), (flute, 12, 0.22, {}))
    for i, m in enumerate([90, 93, 95, 98, 95, 93, 88, 93]): glock(m, t + i * 0.5, 0.55)
    swell(t + 1.6, t + 4, 0.65); roll(t + 3, t + 3.95, 0.08, 0.42); troll(45, t + 3, t + 4, 0.15, 0.5)
    # 2027（16）→ 道院（22）→ 夥伴（28）：每個圖案排好，就往上推一層
    T2 = T + 16; parts = [
        (['D', 'Bm', 'G'], [[(74, 2), (69, 1), (74, 1)], [(78, 2), (76, 1), (74, 1)], [(76, 1), (74, 1), (71, 1), (74, 1)]], 0.6),
        (['A', 'F#m', 'Bm'], [[(76, 2), (73, 1), (76, 1)], [(81, 2), (78, 1), (76, 1)], [(78, 1), (76, 1), (74, 1), (78, 1)]], 0.68),
        (['G', 'Em', 'Asus'], [[(79, 2), (78, 1), (79, 1)], [(83, 2), (81, 1), (79, 1)], [(81, 1), (83, 1), (85, 1), (88, 1)]], 0.78)]
    for p, (cs, mel, v) in enumerate(parts):
        t0 = T2 + p * 6; hit(cs[0], t0, 0.62 + p * 0.1, 0.5); crash(t0, 0.5 + p * 0.12, 3.5, 1.2); bell(CH[cs[0]][2] + 12, t0, 0.9)
        for i, c in enumerate(cs):
            t = t0 + i * 2; pad(c, t, 2, v * 0.78, ch=0.34 + p * 0.08, br=0.22 + p * 0.14); ostin(c, t, 4, 0.34 + p * 0.12); battery(t, 1, 0.36 + p * 0.14, p); n = CH[c][1:5]
            for j in range(8): harp(n[[0, 1, 2, 3, 2, 1, 2, 3][j]] + 12, t + j * 0.25, 0.45)
            tune(mel[i], t, (horn, -12, 0.55 + p * 0.15, {}), (strings, 0, 0.66 + p * 0.06, {}), (choir, 0, 0.3 + p * 0.08, {}), *([(trpt, 0, 0.5, {})] if p == 2 else []))
            for j, (m, b) in enumerate(mel[i]): glock(m + 12, t + sum(x[1] for x in mel[i][:j]) * BT, 0.5)
        roll(t0 + 5, t0 + 5.95, 0.12, 0.45 + p * 0.2); swell(t0 + 4, t0 + 6, 0.4 + p * 0.22)
    troll(45, T2 + 16, T2 + 18, 0.2, 0.85)
    # 收尾（34）：主題再來一次，最後兩個和弦往上抬，第 40 秒落在 D 大調
    F = T + 34; hit('D', F, 1.0, 0.5); crash(F, 1.0, 4, 1)
    fin = [('D', 0, 2, theme[0]), ('A/C#', 2, 2, theme[1]), ('Bb', 4, 1, [(82, 1), (86, 1)]), ('C', 5, 1, [(84, 1), (88, 1)])]
    for c, k, d, mel in fin:
        t = F + k; pad(c, t, d, 0.85, ch=0.55, br=0.8); ostin(c, t, d * 2, 0.72); timp(CH[c][0] if CH[c][0] > 44 else CH[c][0] + 12, t, 0.95); crash(t, 0.7, 3, 1.4); bell(CH[c][2] + 12, t, 0.8)
        tune(mel, t, (horn, -12, 1.0, {}), (trpt, 0, 0.85, {}), (strings, 0, 0.9, {}), (strings, 12 if mel[0][0] < 80 else 0, 0.5, {}), (choir, 0, 0.45, {}))
    battery(F, 3, 0.85); roll(F + 4, F + 5.95, 0.2, 1.0); troll(48, F + 4, F + 6, 0.3, 0.9); swell(F + 3, F + 6, 1.0)
    E = T + 40; hit('D', E, 1.1, 3.4); crash(E, 1.15, 6, 0.55); sw = [(0, 1), (0.25, 0.72), (0.8, 0.95), (1, 0.6)]
    for m in [50, 57, 62, 66, 69, 74, 78, 81, 86]: strings(m, E, 3.6, 0.7, sw=sw, r=0.7); choir(max(50, m), E, 3.6, 0.42, sw=sw, r=0.9)
    for m in [62, 66, 69]: horn(m, E, 3.5, 0.9, sw=sw, r=0.5)
    for m in [74, 78, 81]: trpt(m, E, 3.5, 0.7, sw=sw, r=0.5)
    for m in [38, 45, 50]: tbn(m, E, 3.5, 0.95, sw=sw, r=0.5)
    troll(38, E + 0.5, E + 3.4, 0.3, 0.85)
    for i, m in enumerate([74, 81, 86, 78]): bell(m, E + i * 0.5, 0.9)
    timp(38, E + 3.5, 1.0); gran(E + 3.5, 0.9); taiko(E + 3.5, 0.9)
    # 混音：音樂廳的殘響、壓縮、手機小喇叭聽得到的音量
    n = int(2.6 * SR); t = np.arange(n) / SR; hall = np.zeros((n, 2))
    for ch in (0, 1):
        for lo, hi, d in [(90, 500, 2.3), (500, 2500, 2.6), (2500, 8000, 4.2)]: hall[:, ch] += filt(noise(n), 'band', [lo, hi]) * np.exp(-t * d) * {90: 0.9, 500: 1, 2500: 0.8}[lo]
        pre = int(0.022 * SR); hall[:, ch] = np.roll(hall[:, ch], pre); hall[:pre, ch] = 0
        for k in range(7): hall[int(R.uniform(0.008, 0.07) * SR), ch] += R.uniform(4, 9) * (0.9 ** k)
    hall /= np.sqrt((hall ** 2).sum(0)).mean()
    MIX = {'str': (1.15, 0.6), 'brs': (1.15, 0.5), 'cho': (1.2, 0.85), 'ww': (1.3, 0.7), 'prc': (0.46, 0.24), 'cym': (0.42, 0.25), 'bel': (0.95, 0.55)}
    out = np.zeros((N, 2)); info = {}
    for k, x in stems.items():
        g, w = MIX[k]; hp = {'prc': 32, 'cym': 300, 'bel': 120, 'cho': 140}.get(k, 40); x = filt(x, 'high', hp) * g; info[k] = float(np.sqrt((x[int(Z * SR):int((Z + 12) * SR)] ** 2).mean()))
        out += x + np.stack([fftconvolve(x[:, c], hall[:, c])[:N] for c in (0, 1)], 1) * w
    print('各聲部的份量', {k: round(v, 3) for k, v in info.items()})
    lvl = np.sqrt(sosfiltfilt(butter(1, 6 / (SR / 2), output='sos'), (out ** 2).mean(1)).clip(1e-9)); ref = np.percentile(lvl, 90); g = np.minimum(1, (np.maximum(lvl, 1e-6) / (ref * 0.55)) ** -0.45); out *= g[:, None]
    out = out + filt(out, 'high', 3000, 1) * 0.35; out = out / np.percentile(np.abs(out), 99.7) * 0.92; out = np.tanh(out) * 0.98
    end = int(56.5 * SR); fade = int(2.2 * SR); out = out[:end]; out[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 1.5
    save('score', out, '112k'); np.save('/tmp/score.npy', out[::4].astype('f4')); r = [round(float(20 * np.log10(np.sqrt((out[i * SR:(i + 2) * SR] ** 2).mean()) + 1e-9)), 1) for i in range(0, 56, 2)]; print('每 2 秒音量 dB', r)
if __name__ == '__main__':
    if 'fx' in sys.argv or len(sys.argv) < 2: fx()
    if 'score' in sys.argv or len(sys.argv) < 2: score()
