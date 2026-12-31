"""把配樂變成煙火秀看得懂的樣子：剪好、壓小的 score.mp3，加上 score.js（每一刻的低音／中音／高音／總音量，還有每一拍在第幾秒）。
配樂是 Steven 用 Suno 做的《Islands Alight》（12/31，2 分 52 秒）。整場秀以配樂的時間為主：煙火、空拍機、噴泉水舞、舞台燈光都照這份資料走。
換配樂：python3 islands/newyear/sound/score.py 新的檔案 歸零那一下在第幾秒，再照新的高潮改 fireworks.js 的節目表。要 numpy、scipy、librosa、ffmpeg。"""
import sys, os, subprocess, numpy as np, librosa
from scipy.ndimage import maximum_filter1d, gaussian_filter1d
src, zero = sys.argv[1], float(sys.argv[2]); here = os.path.dirname(os.path.abspath(__file__)); FPS = 16
y, sr = librosa.load(src, sr=22050); dur = len(y) / sr
_, b = librosa.beat.beat_track(y=y, sr=sr, hop_length=256, units='time'); b = [round(float(x), 2) for x in b]
# 倒數 10 個數字＝20 拍（一個數字兩拍）。歌自己的開頭不夠長，就把它第一小節的鐘擺聲重複幾次接在前面，音色和拍子都是同一首歌的；歌本身從頭到尾一秒都沒剪。再多接一小節：按下啟動球、球炸開、天色暗下來那 2 秒就有聲音（iPhone 只准在按下去那一刻開始播，不能等倒數才播）
BEAT = float(np.median(np.diff(b))); COUNTSEC = 20 * BEAT; BARS = int(np.ceil((COUNTSEC - zero) / (4 * BEAT) - 0.02)) + 1; LEAD = BARS * 4 * BEAT
raw = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-vn', '-ac', '2', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').reshape(-1, 2).astype(float); Q = 44100
g0, bar = int(b[0] * Q) - 900, int(round(4 * BEAT * Q)); fade = 1800; out = np.zeros((len(raw) + int(LEAD * Q) + 10, 2)); L = int(LEAD * Q)
seg = raw[g0:g0 + bar + fade].copy(); lev = np.sqrt(np.convolve((seg ** 2).mean(1), np.ones(22050) / 22050, 'same')); seg /= (lev / lev[:22050].mean())[:, None]   # 那一小節本來越來越大聲，先拉平才接得起來
seg[:fade] *= np.linspace(0, 1, fade)[:, None]; seg[-fade:] *= np.linspace(1, 0, fade)[:, None]
for k in range(BARS): i = L + g0 - (BARS - k) * bar; j = max(0, -i); out[i + j:i + len(seg)] += seg[j:] * (0.7 + 0.3 * k / BARS)
song = raw.copy(); song[:g0] = 0; song[g0:g0 + fade] *= np.linspace(0, 1, fade)[:, None]; out[L:L + len(song)] += song
import wave
with wave.open('/tmp/ny_score.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(Q); w.writeframes((np.clip(out, -1, 1) * 32767).astype('<i2').tobytes())
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/ny_score.wav', '-map_metadata', '-1', '-af', f'afade=t=out:st={dur + LEAD - 1.5}:d=1.5,alimiter=limit=0.97', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(here, 'score.mp3')], check=True)
H = 230; S = np.abs(librosa.stft(y, n_fft=2048, hop_length=H)) ** 2; f = librosa.fft_frequencies(sr=sr); T = np.arange(S.shape[1]) * H / sr; n = int(dur * FPS); t = np.arange(n) / FPS
def env(a, b):
    e = np.sqrt(S[(f >= a) & (f < b)].sum(0)); e = maximum_filter1d(e, 5); e = np.interp(t, T, gaussian_filter1d(e, 2)); loc = maximum_filter1d(gaussian_filter1d(e, FPS), FPS * 12)
    e = e / (0.55 * loc + 0.45 * np.percentile(e, 98)); return np.clip(e / np.percentile(e, 99), 0, 1) ** 1.25
E = [env(30, 160), env(300, 1800), env(3000, 9000), env(30, 9000)]; D = '0123456789abcdefghijklmnopqrstuvwxyz'
code = ''.join(D[int(round(v * 35))] for row in zip(*E) for v in row)
open(os.path.join(here, 'score.js'), 'w').write(f"""// 由 sound/score.py 從配樂量出來的，請不要直接改。ENV：每秒 {FPS} 格，每格四個字＝低音、中音、高音、總音量（0～z）；BEATS：每一拍在第幾秒（跟前一拍差幾個百分秒）
export const ZERO = {zero}, DUR = {dur:.2f}, FPS = {FPS}, STEP = {2 * BEAT:.4f}, LEAD = {LEAD:.4f};   // STEP：倒數一個數字幾秒（兩拍）；LEAD：檔案前面多接的幾秒
export const ENV = '{code}';
export const BEATS = '{round(b[0] * 100)} {' '.join(str(round((q - p) * 100)) for p, q in zip(b, b[1:]))}'.split(' ').reduce((a, d) => (a.push((a.length ? a[a.length - 1] : 0) + d / 100), a), []);
""")
for k, e in zip(['低', '中', '高', '總'], E): print(k, 'mean', e.mean().round(2), 'p90', np.percentile(e, 90).round(2))
print('拍', len(b), 'len', dur)
