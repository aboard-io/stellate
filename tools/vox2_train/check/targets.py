"""The trainer's targets played straight through a model of the engine's mix (PlayerNet.h), no network between:
targets.py CORPUS_DIR CACHE.pt OUT_DIR, on a corpus of check/corpus.sh. Writes was-*.f32, targets-*.f32, sentences.txt."""
import sys,torch,numpy as np,glob,os,re
from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))));sr=48000
R=torch.load(sys.argv[2],weights_only=False);sf=R['spk_f0']
import train_vox_v4 as T;T.use_rate(32000);HZ=T.VOX4_H_HZ.astype(float);NZ=T.VOX4_N_HZ.astype(float)
N0={os.path.basename(f)[2:6]:os.path.basename(f)[7:-4].replace('+',' ') for f in glob.glob(sys.argv[1]+'/raw/*.f32')}
def play(y,med,rng):
    n=len(y);hop=480;N=n*hop;t=np.arange(N)/hop;fr=np.arange(n)+.5;I=lambda v:np.interp(t,fr,v);f=med*2**(y[:,50]/12);ph=2*np.pi*np.cumsum(I(f))/sr
    a=np.clip(y[:,49],0,.999);rho=1.158*a/(.423-.3046*a);nf=np.where(y[:,51]>.4,rho/(1+rho),1.);amp=np.maximum(y[:,48],0);K=int(14000/f.min());M=np.zeros((n,K))
    for k in range(1,K+1):M[:,k-1]=[10**(np.interp(np.log(g),np.log(HZ),y[i,:36])/20)*(g<14000) for i,g in enumerate(f*k)]
    M/=np.sqrt((M**2).sum(1,keepdims=True)/2)+1e-9;out=np.zeros(N)
    for k in range(1,K+1):out+=I(M[:,k-1]*amp*np.sqrt(1-nf))*np.sin(k*ph+.9*k*k/K)
    F=np.fft.rfftfreq(1920,1/sr);w=np.hanning(1920);no=np.zeros(N+3840)
    for i in range(n):
        g=10**(np.interp(np.log(F+1),np.log(NZ),y[i,36:48])/20)*(F<15000);x=np.fft.irfft(np.fft.rfft(rng.standard_normal(1920))*g);no[i*hop:i*hop+1920]+=x*amp[i]*np.sqrt(nf[i])/(x.std()+1e-9)*w/1.22
    return (out+no[720:720+N])*.15
def job(a):
    j,r=a;play(np.asarray(r[-1],float),sf[r[1]],np.random.default_rng(j)).astype('<f4').tofile(f'{sys.argv[3]}/targets-c{j:02d}.f32')
if __name__=='__main__':
    recs=R['records'];S=recs[::5][:80];L=[]
    for j,r in enumerate(S):
        i=re.search(r'(\d{4})',next(q for q in r if isinstance(q,str)))[1];L.append(f'c{j:02d}\t{N0[i]}');x=np.fromfile(glob.glob(f'{sys.argv[1]}/raw/u-{i}_*')[0],'<f4');x.tofile(f'{sys.argv[3]}/was-c{j:02d}.f32')
    open(sys.argv[3]+'/sentences.txt','w').write('\n'.join(L)+'\n')
    with Pool(3) as p:p.map(job,list(enumerate(S)),4)
