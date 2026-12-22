"""A made-up corpus in CMU Arctic's layout, its phonemes timed by a recogniser: align.py DIR (DIR/raw/u-*.f32 in)"""
import sys,glob,os,numpy as np,scipy.signal as S,wave
from multiprocessing import Pool
from pocketsphinx import Decoder
SPK=['cmu_us_rms_arctic','cmu_us_bdl_arctic','cmu_us_clb_arctic','cmu_us_slt_arctic'];MAP={'SIL':'pau','HH':'hh'}
def go(fs):
    d=Decoder(samprate=16000,loglevel='FATAL',lm=None);n=0
    for f in fs:
        b=os.path.basename(f)[2:-4];i,t=b.split('_');t=t.replace('+',' ')
        x=np.fromfile(f,'<f4').astype(float);x=x/abs(x).max()*.8;nz=np.nonzero(abs(x)>.004)[0];x=np.r_[np.zeros(9600),x[nz[0]:nz[-1]],np.zeros(9600)];y=S.resample_poly(x,1,3)
        try:
            d.set_align_text(t);d.start_utt();d.process_raw((y*32767).astype('<i2').tobytes(),full_utt=True);d.end_utt()
            d.set_alignment();d.start_utt();d.process_raw((y*32767).astype('<i2').tobytes(),full_utt=True);d.end_utt();al=d.get_alignment()
            L=[((p.start+p.duration)/100,MAP.get(p.name,p.name.lower())) for w in al for p in w]
        except Exception as e:continue
        if len(L)<6:continue
        s=sys.argv[1]+'/'+SPK[int(i)%4];os.makedirs(s+'/lab',exist_ok=True);os.makedirs(s+'/orig',exist_ok=True)
        open(f'{s}/lab/arctic_{i}.lab','w').write('#\n'+''.join(f'{e:.3f} 125 {p}\n' for e,p in L))
        with wave.open(f'{s}/orig/arctic_{i}.wav','wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(32000);w.writeframes((S.resample_poly(x,2,3)*32000).astype('<i2').tobytes())
        n+=1
    return n
if __name__=='__main__':
    F=sorted(glob.glob(sys.argv[1]+'/raw/*.f32'))
    with Pool(4) as p:print(sum(p.map(go,[F[i::8] for i in range(8)])),'of',len(F))
