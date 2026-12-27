import sys, numpy as np, subprocess, scipy.io.wavfile as w, scipy.signal as s
lab, wav = sys.argv[1], sys.argv[2]
r,x=w.read(wav); x=x/32768.; x=s.resample_poly(x,2,1); r=48000
X=np.stack([x,x],1).astype('<f4'); X.tofile('build/in.f32')
def go(name, args):
    subprocess.run([lab,'play','build/in.f32','build/out.f32']+args,check=True,capture_output=True)
    o=np.fromfile('build/out.f32','<f4').reshape(-1,2)[:,0].astype(float)
    o=np.roll(o,-4)
    # the gain, where the sound is not near nothing: smooth ratio over 1 ms
    k=48; a=np.convolve(x*x,np.ones(k)/k,'same'); b=np.convolve(o*o,np.ones(k)/k,'same')
    g=10*np.log10((b+1e-9)/(a+1e-9))
    # what of the low end is new: over 150 Hz to 1 kHz, first 0.4 s of each beat, against dry
    print(name.ljust(26),'gain dB each 4 ms, 20..180 ms:',' '.join('%4.1f'%v for v in g[int(.02*r):int(.18*r):192]))
none=['1=0','2=50','3=50','4=0','5=0','6=0']
for n,a in eval(open('build/sets.txt').read()): go(n,a)
