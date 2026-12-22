"""The balance of the renders, a third of an octave at a time, against speech's: balance.py PREFIX... (PREFIX-*.f32)"""
import sys,glob,numpy as np,scipy.signal as S
C=[125,250,500,1000,1500,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000]
print('band      ',*['%5d'%c for c in C],' | 100 Hz flutter, crest')
for t in sys.argv[1:]:
  P=0;fl=[];cr=[]
  for f in sorted(glob.glob(t+'-*.f32'))[:24]:
    x=np.fromfile(f,'<f4').astype(float);x/=np.sqrt((x**2).mean())+1e-9;fr,p=S.welch(x,48000,nperseg=4096);P=P+p
    # the envelope of 1.5 to 6 kHz: how much of it moves at the frame clock's 100 Hz and its double, against its neighbours
    b=S.sosfilt(S.butter(4,[1500,6000],'band',fs=48000,output='sos'),x);e=S.decimate(abs(S.hilbert(b)),24);q,E=S.welch(e,2000,nperseg=800);g=lambda a,z:E[(q>=a)&(q<=z)].mean();fl.append(10*np.log10(g(97.5,102.5)/((g(85,95)+g(105,115))/2)));cr.append(20*np.log10(np.percentile(abs(b),99.9)/np.sqrt((b**2).mean())))
  L=[10*np.log10(P[(fr>c/1.12)&(fr<c*1.12)].sum()) for c in C];m=max(L);print('%-10s'%t,*['%5.0f'%(l-m) for l in L],' | %.1f dB, %.1f'%(np.mean(fl),np.mean(cr)))
print('speech, published mean   -10    0    0   -7  -10  -13  -14  -15  -16  -17  -18  -19  -22  -25  -30 (about, 1/3 octaves, m+f)')
