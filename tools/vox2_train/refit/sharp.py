"""The spectra sharpened, and speech a little slower: sharp.py IN OUT [amount] [width] [noise bands' amount] [length] [the voice's fall, dB an octave over 1 kHz] [the noise's]

The training averaged the vowels (AA, OW and UW lost their second formant), so each band is moved away from the mean of
its neighbours. It is a matrix on the output rows, so the engine does nothing new."""
import sys,numpy as np
from card import read,write
def sharp(src,out,a=2.,s=1.7,an=0.,slow=1.12,tilt=3.,ntilt=0.):
    head,h,M,w0,wo=read(src);W,b=M[wo][1],M[wo+1][1];i=np.arange(36)
    G=np.exp(-.5*((i[:,None]-i[None])/s)**2);G/=G.sum(1,keepdims=True);S=np.eye(36)+a*(np.eye(36)-G)
    lo=M[wo+3][1];W[:36]=S@W[:36];b[:36]=S@b[:36]
    j=np.arange(12);Gn=np.exp(-.5*((j[:,None]-j[None])/2.)**2);Gn/=Gn.sum(1,keepdims=True);Sn=np.eye(12)+an*(np.eye(12)-Gn);W[36:48]=Sn@W[36:48];b[36:48]=Sn@b[36:48]
    hz,nz=M[0][1],M[1][1];o=lambda f:np.log2(np.maximum(f,1000)/1000);b[:36]-=tilt*np.minimum(o(hz),2.3);b[36:48]-=ntilt*o(nz)
    M[wo+3][1][:48]=12;M[wo+2][1][:48]=-72   # (the bands may pass 0 dB: the engine brings the sum back to one power)
    M[w0-1][1][0]+=np.log(slow)   # (the length of every sound)
    write(out,head,M)
if __name__=='__main__':sharp(sys.argv[1],sys.argv[2],*map(float,sys.argv[3:]))
