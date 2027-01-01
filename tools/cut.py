"""剪宣傳片：python3 tools/cut.py <素材前綴> <輸出.mp4>。素材是 test/film.js 錄的 <前綴>N/ 與 <前綴>N.wav；配樂在這裡合成"""
import sys, subprocess, wave, os, numpy as np
pre, out = sys.argv[1:3]; SR = 48000
# 鏡號、入點秒、出點秒、原音音量
CUT = [(1, 0, 3.4, 1.1), (2, .1, 3.4, 1.1), (3, 0, 5.9, 1.0), (9, .05, 2.3, .9), (5, .25, 3.5, 1.0), (4, 0, 3.75, 1.0), (6, .1, 3.3, 1.2), (8, .1, 3.5, 1.0), (10, 0, 4.2, .7)]
L = sum(b-a for _, a, b, _ in CUT); n = int((L+.05)*SR); mix = np.zeros((n, 2)); t = np.arange(n)/SR; cuts = []; at = 0
for k, a, b, g in CUT:
    w = wave.open(f'{pre}{k}.wav'); d = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2)/32768; i0 = int(a*SR); tail = .9; m = int((b-a+tail)*SR); d = d[i0:i0+m].copy(); e = np.ones(len(d)); q = int((b-a)*SR); e[q:] = np.exp(-np.arange(max(0, len(d)-q))/SR*6); e[:240] = np.linspace(0, 1, 240); s = int(at*SR); d = (d*e[:, None]*g)[:n-s]; mix[s:s+len(d)] += d; cuts.append(at); at += b-a
# 配樂：低頻持續音慢慢升高，開打後加脈衝，切鏡有重擊，片尾收
rng = np.random.default_rng(4); mus = np.zeros(n); fight, end = cuts[2], cuts[-1]; on = np.clip((t-fight)*8, 0, 1)*np.clip((end-t)*8, 0, 1)
for f, g in [(36.7, .5), (55, .32), (73.4, .22), (110.3, .08), (116.5, .05)]: mus += g*np.sin(2*np.pi*f*t+1.5*np.sin(2*np.pi*.11*t+f))*(.75+.25*np.sin(2*np.pi*(.07+f*.0004)*t))
mus *= .20*np.clip(t/2.0, 0, 1)*(1+.35*on)
def hit(at, g, f0=78, dur=1.8):
    i = int(at*SR); m = min(n-i, int(dur*SR))
    if m <= 0: return
    u = np.arange(m)/SR; ph = 2*np.pi*(34*u+(f0-34)*(1-np.exp(-u*16))/16); nz = np.cumsum(rng.standard_normal(m)); nz -= np.convolve(nz, np.ones(400)/400, 'same'); nz /= np.abs(nz).max()+1e-9
    mus[i:i+m] += g*(np.sin(ph)*np.exp(-u*2.6)+.30*nz*np.exp(-u*9))
for c, g in zip(cuts, [.0, .34, .60, .40, .36, .44, .36, .48, .85]): g and hit(c, g)
# 開打前的上升音：噪音加滑音，開打前 0.12 秒全部抽掉
u = np.clip((t-(fight-2.4))/2.28, 0, 1)*(t < fight-.12); nz = rng.standard_normal(n); nz -= np.convolve(nz, np.ones(24)/24, 'same'); mus += u**3*(.055*nz+.07*np.sin(2*np.pi*np.cumsum(70+260*u**2)/SR)); mus *= 1-.8*((t > fight-.12) & (t < fight))
# 開打後：四拍大鼓、八分低音、反拍金屬聲
step = 60/140/2; k = 0; b = fight; riff = [36.7, 36.7, 43.65, 36.7, 36.7, 49, 43.65, 34.65]
while b < end-.1:
    if k % 2 == 0: hit(b, .15, 66, .35)
    i = int(b*SR); m = min(n-i, int(step*SR)); v = np.arange(m)/SR; f = riff[k//2 % 8]*2; mus[i:i+m] += .075*np.tanh(2.2*sum(np.sin(2*np.pi*f*h*v)/h for h in (1, 2, 3, 4, 5)))*np.exp(-v*9)*np.minimum(1, v*400)
    if k % 4 == 2: q = min(n-i, int(.16*SR)); v = np.arange(q)/SR; mus[i:i+q] += .035*(nz[:q]+sum(np.sin(2*np.pi*h*v) for h in (1870, 2793, 4211)))*np.exp(-v*30)
    b += step; k += 1
mus[int((L-.9)*SR):] *= np.linspace(1, 0, n-int((L-.9)*SR))**1.5
mix += mus[:, None]; f = int(.7*SR); mix[-f:] *= np.linspace(1, 0, f)[:, None]; mix = np.tanh(mix*1.25)*.92
with wave.open(pre+'mix.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes())
with open(pre+'list.txt', 'w') as h:
    for k, a, b, _ in CUT:
        for i in range(round(a*60), round(b*60)): h.write(f"file '{pre}{k}/{i:05d}.jpg'\nduration {1/60:.6f}\n")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-r', '60', '-f', 'concat', '-safe', '0', '-i', pre+'list.txt', '-i', pre+'mix.wav', '-vf', f'fps=60,unsharp=5:5:0.35:5:5:0,fade=t=in:d=0.35,fade=t=out:st={L-.5}:d=0.5,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-t', f'{L:.3f}', '-movflags', '+faststart', out], check=True)
print(f'{L:.1f} 秒', f'{os.path.getsize(out)/1048576:.1f} MB', '音量峰值', round(float(np.abs(mix).max()), 2), '平均', round(float(np.sqrt((mix**2).mean())), 3))
