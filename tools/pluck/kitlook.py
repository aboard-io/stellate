"""PLUCK LAB: a kit through the whole engine, pad by pad: peak, loudest 100 ms, how long to fall 20 and 40 dB."""
import sys, subprocess, numpy as np, lab
for name in sys.argv[1:]:
    for b in ('engineplay',):
        for p in range(8):
            y = np.frombuffer(subprocess.run([lab.LAB + '/' + b, lab.ROOT + '/ui', name, '3', 'kit'], input=b'0 %d 100 .1\n' % p, stdout=subprocess.PIPE).stdout, np.float32)
            e = np.convolve(y ** 2, np.ones(960) / 960)[::240]; d = 10 * np.log10(e / e.max() + 1e-12); i = d.argmax(); f = lambda t: (np.nonzero(d[i:] < -t)[0][:1] * 5).tolist()
            print('%-16s pad %d peak %.2f rms %.1f  -20 dB %s ms  -40 dB %s ms' % (name, p, np.abs(y).max(), 10 * np.log10(e.max()), f(20), f(40)))
