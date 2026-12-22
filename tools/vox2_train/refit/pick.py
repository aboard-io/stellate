"""Which of the sentences was that: a recogniser picks one for each render (pip install pocketsphinx scipy): pick.py PREFIX...
(SENTENCES=FILE: another list, NAME<tab>TEXT a line)"""
import os,sys,glob,time,numpy as np,scipy.signal as S
from pocketsphinx import Decoder
T=dict(l.rstrip('\n').split('\t') for l in open(os.environ.get('SENTENCES') or __file__.replace('pick.py','sentences.txt')));d=Decoder(samprate=16000,loglevel='FATAL',lm=None)
for k in list(T):
    if not all(d.lookup_word(w) for w in T[k].split()):T.pop(k)
d.add_jsgf_string('g','#JSGF V1.0; grammar g; public <s> = '+' | '.join(T.values())+';');d.activate_search('g')
for tag in sys.argv[1:]:
    ok=n=0;sc=[]
    for k in T:
        x=np.fromfile(f'{tag}-{k}.f32','<f4').astype(float);x=S.resample_poly(x/abs(x).max()*.8,1,3);nz=np.nonzero(abs(x)>.004)[0];x=np.r_[np.zeros(3200),x[nz[0]:nz[-1]],np.zeros(3200)]
        d.start_utt();d.process_raw((x*32767).astype('<i2').tobytes(),full_utt=True);d.end_utt();h=d.hyp();n+=1
        ok+=bool(h) and h.hypstr==T[k];sc.append(h.best_score/len(x)*160 if h else -999)
    print(tag,f'{ok}/{n} sentences picked out of {n}, mean score a frame {np.mean(sc):.1f}')
