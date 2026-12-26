"""How much of a steady note is not its harmonics: dB of the rest against the harmonics, whole and by band
(60 Hz-1 kHz, 1-3, 3-6, 6-12). A real flute played loud is at -21 to -37 dB, a recorder -33 to -36.
  python3 tools/listen/noise.py FILE...     (ffmpeg reads them). A chord, a drone or a slide is no steady note: read those by ear."""
import numpy as np, subprocess, sys, glob, os
SR=48000
def load(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True); return np.frombuffer(r.stdout,'<f4').astype(float)
def f0(x):
    n=len(x); X=np.fft.rfft(x*np.hanning(n),2*n); a=np.fft.irfft(np.abs(X)**2)[:n]; a/=np.maximum(np.correlate(np.hanning(n)[::64],np.hanning(n)[::64],'same').max(),1); lo,hi=int(SR/2200),min(int(SR/55),n//2)
    a=a/a[0]; d=a[lo:hi]; m=d.max(); k=lo+next((i for i in range(1,len(d)-1) if d[i]>.9*m and d[i]>=d[i-1] and d[i]>=d[i+1]),0)
    if k==lo: return 0,0
    p,q,r=a[k-1],a[k],a[k+1]; return SR/(k+.5*(p-r)/(p-2*q+r+1e-12)),m
BANDS=[(60,1000),(1000,3000),(3000,6000),(6000,12000)]
def frame(x):
    f,c=f0(x)
    if c<.3: return None
    n=len(x); P=np.abs(np.fft.rfft(x*np.blackman(n)))**2; fr=np.fft.rfftfreq(n,1/SR); near=np.abs(fr/f-np.round(fr/f))*f; w=max(3.2*SR/n,.0)
    tone=(near<w+.004*fr)&(fr>.5*f); 
    out=[]; T=P[tone&(fr>60)&(fr<12000)].sum()
    # noise between harmonics, scaled up to the whole width
    for lo,hi in [(60,12000)]+BANDS:
        b=(fr>=lo)&(fr<hi); r=b&~tone
        out.append(10*np.log10((P[r].mean()*b.sum() if r.sum()>4 else 1e-20)/T+1e-12))
    return out
def measure(x):
    n=int(.17*SR); e=[(x[i:i+n]**2).mean() for i in range(0,len(x)-n,n//2)]; top=max(e); R=[frame(x[i*n//2:i*n//2+n]) for i,v in enumerate(e) if v>top*.05]; R=[r for r in R if r]
    return np.median(R,0) if len(R)>1 else None
if __name__=='__main__':
    for f in sys.argv[1:]:
        m=measure(load(f)); print('%-34s'%os.path.basename(f)[:34], 'no pitch' if m is None else ' '.join('%6.1f'%v for v in m))
