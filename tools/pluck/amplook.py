"""PLUCK LAB: the AMP insert measured: level, harmonics and aliasing by GAIN and MASTER, the cabinets' response, the sag."""
import subprocess, sys, numpy as np, lab
SR = 48000
def amp(x, *p): return np.frombuffer(subprocess.run([lab.LAB + '/ampprobe', *map(str, p)], input=np.float32(x).tobytes(), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL).stdout, np.float32)
db = lambda v: 20 * np.log10(np.abs(v) + 1e-9)
def guitar(chord, vel=.63):
    ys = lab.render([dict(type='GUITAR', model=2, key=k, vel=vel, secs=3, held=2.5, seed=i + 1) for i, k in enumerate(chord)])
    n = min(map(len, ys)); return np.sum([y[:n] for y in ys], 0)
if __name__ == '__main__':
    t = np.arange(SR * 2) / SR
    for cab in (0, 1, 2, 3): # (small signal)
        imp = np.zeros(SR); imp[1000] = 1e-3; h = np.abs(np.fft.rfft(amp(imp, 20, 50, 50, 50, 30, cab)))
        print('cab', cab, ' '.join('%d:%.0f' % (f, db(h[f:int(f * 1.06) + 1].mean())) for f in (50, 80, 100, 160, 250, 400, 630, 1000, 1600, 2500, 3500, 5000, 7000, 10000, 15000)))
    for k, n in ((1, 'bass'), (2, 'mid'), (3, 'treble')):
        for v in (0, 100):
            p = [20, 50, 50, 50, 30, 0]; p[k] = v; imp = np.zeros(SR); imp[1000] = 1e-3; h = np.abs(np.fft.rfft(amp(imp, *p)))
            print(n, v, ' '.join('%d:%.0f' % (f, db(h[f:int(f * 1.06) + 1].mean())) for f in (80, 160, 400, 630, 1000, 2500, 5000)))
    E = guitar([40]), guitar([52, 59, 64]), guitar([76])
    print('dry', ['%.1f' % db(np.sqrt((y ** 2).mean())) for y in E], ['%.2f' % np.abs(y).max() for y in E])
    for g in (0, 25, 50, 75, 100):
        for m in (0, 50, 100):
            o = [amp(y, g, 50, 50, 50, m, 1) for y in E]
            s = amp(.2 * np.sin(2 * np.pi * 1318.5 * t), g, 50, 50, 50, m, 0)[SR // 2:]; w = np.abs(np.fft.rfft(s * np.hanning(len(s)))); f = np.fft.rfftfreq(len(s), 1 / SR)
            har = np.zeros(len(w), bool)
            for q in range(1, 18): har |= np.abs(f - q * 1318.5) < 8
            har |= f < 40
            print('gain %3d master %3d | rms %s | peak %s | 1318 Hz: h2 %.0f h3 %.0f alias %.0f dB' % (g, m, ' '.join('%.1f' % db(np.sqrt((y ** 2).mean())) for y in o), ' '.join('%.2f' % np.abs(y).max() for y in o),
                  *[db(w[np.abs(f - q * 1318.5) < 8].max()) - db(w.max()) for q in (2, 3)], db(w[~har].max()) - db(w.max())))
