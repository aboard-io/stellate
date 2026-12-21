"""The outputs of BREATH, VOICING and LEVEL solved again on the engine's own frames: fit.py CARD OUT FRAMES...

The card was trained with breath = 1 - r, r the raw autocorrelation peak of a 512-sample frame, which a perfectly clean
voice cannot bring over (512 - lag) / 512: every voice was learned 20 to 40 % noise, and the engine's noise is 6.5 dB
hotter than its voice on top. The targets here take both out. The rows are then put on the card's 8-bit grid by the
output's error, not the weight's: rounded one by one, they alone add noise."""
import sys,numpy as np
CARD,OUT,CUT,FRIC,NK=sys.argv[1],sys.argv[2],.05,.6,.5 # the closures' level taken off; the consonants' level; their noise
from card import read,write
head,h,M,w0,wo=read(CARD);f0m=M[2][1]
a=np.concatenate([np.fromfile(f,'<f4').reshape(-1,312) for f in sys.argv[3:]]).astype(float)
ph=np.array([(chr(int(v)//256)+(chr(int(v)%256) if int(v)%256 else '')) for v in a[:,2]]);u,inv=np.unique(ph,return_inverse=True)
SON='IY IH EY EH E AE AA AO OH OW UH UW AH AX ER AY AW OY M N NG L R W Y'.split()
son=np.isin(ph,SON);stop=np.isin(ph,['P','T','K','B','D','G','DX','_']);prog=a[:,3];sung=a[:,1]>0
H=a[:,4:260];y=a[:,260:];sp=a[:,0].astype(int)
f0=f0m[sp]*2**(y[:,50]/12);r=np.clip((1-y[:,49])/(1-16000/f0/512),0,1);nf=1-r;nf=np.where(son,np.clip(nf-.10,0,1)*.35,nf)
rho=nf/np.maximum(1-nf,.02);ap=np.clip(rho*.423/(1.158+.3046*rho),0,1);ap=np.where(son&(ap<.12),-.12,ap)
vuv=np.where(son,1.2,y[:,51]);amp=np.where(stop,np.where(y[:,48]<CUT,-.02*(CUT>0),y[:,48]-CUT),y[:,48])
amp=np.where(np.isin(ph,['S','SH','F','TH','CH','P','T','K','H','Z','V','DH','J','B','D','G','DX']),amp*FRIC,amp)
ap=np.where(son,ap,np.clip(ap*NK,0,1))
T=np.c_[ap,vuv,amp];w=np.where(son,2,1)*(.1+y[:,48])
def step(w):
    A=np.c_[H,np.ones(len(H))];return np.linalg.solve(A.T@(A*w[:,None])+np.diag([.3]*256+[0]),A.T@(T*w[:,None]))
# held out by blocks of frames
k=(np.arange(len(H))//2000)%8==0
R=step(np.where(k,0,w));
# hinge: a sonorant already below 0 (or voiced past 1) is right as it is
for _ in range(6):
    Y=np.c_[H,np.ones(len(H))]@R;T[:,0]=np.where(son&(ap<0),np.minimum(Y[:,0],-.06),T[:,0]);T[:,1]=np.where(son,np.maximum(Y[:,1],1.06),T[:,1]);R=step(np.where(k,0,w))
wt=M[wo][1];st=abs(np.delete(wt,[48,49,51],0)).max()/127;mu=(H*w[:,None]).sum(0)/w.sum();X=H-mu;G=X.T@(X*w[:,None])/w.sum();d=np.diag(G)
for row,c in((49,0),(51,1),(48,2)):
    g=R[:256,c];q=np.round(g/st)*st;e=G@(q-g)
    for n in range(30000):
        up=2*st*e+st*st*d;dn=-2*st*e+st*st*d;i,j=up.argmin(),dn.argmin();v,b,l=(up[i],1,i) if up[i]<dn[j] else (dn[j],-1,j)
        if v>-1e-12:break
        q[l]+=b*st;e+=b*st*G[:,l]
    wt[row]=q;M[wo+1][1][row]=R[256,c]-mu@(q-g);print(row,'rounding rms',np.sqrt((X@(q-g))**2).mean().round(4))
for g in range(3):M[w0+3*g][1][:,h[7]-1]=0
write(OUT,head,M)
Y=np.clip(H@wt.T+M[wo+1][1],M[wo+2][1],M[wo+3][1])
for n,m in(('sonorant say',son&~sung&k),('sonorant sung',son&sung&k),('other',~son&k)):print(n,'ap',np.percentile(Y[m,49],[10,50,75,90]).round(3),'was',np.percentile(y[m,49],[10,50,75,90]).round(2),'vuv',np.percentile(Y[m,51],[10,50]).round(2),'amp',np.percentile(Y[m,48],[10,50,90]).round(2),'was',np.percentile(y[m,48],[10,50,90]).round(2))
