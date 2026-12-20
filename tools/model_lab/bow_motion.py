"""Compare string motion with Robert Mores' 2018 G2 measurements (CC BY 4.0).
https://doi.org/10.5281/zenodo.1257872 — only the transverse displacement column.
Pass a directory containing the eight session_20171120_torsion_zum_steg_{4,6,8,10}_{u,d}.mat files.
No microphone signal is used or saved.
"""
from pathlib import Path
import subprocess
import sys
import tempfile

import numpy as np
from scipy.io import loadmat
from scipy.ndimage import gaussian_filter1d


SRC = Path(__file__).resolve().parents[2] / 'src/stellate88'
RATE = 48000


def compile_probe(tmp):
    # Observe the velocity at the contact in a scratch build of the shipping
    # waveguide. Preserve the normal write-back into both travelling waves.
    source = (SRC/'Bowed.cpp').read_text()
    marker = 'return s.profile->level*out;'
    assert source.count(marker) == 1
    source = source.replace(marker, 'return bridgeRefl + nutRefl + v;')
    header = Path(__file__).with_name('bowed_probe.cpp').read_text().split('int main(')[0]
    code = header.replace('#include "Bowed.cpp"', source) + r"""
#include "StringBody.h"
int main() {
    using namespace s88::kind;
    for(int force : {65,85,100,114,125}) for (int cm : {4,6,8,10}) for (int sign : {-1,1}) {
        float buf[memLen]{};
        String state{};
        Mem mem{buf,&state};
        Ctl c;
        c.note=43; c.hz=98; c.wave=11; c.vel=80/127.f;
        c.pos=force/127.f; c.posY=(cm/68.f-.03f)/.22f;
        c.posZ=(64+sign*24)/127.f; c.damping=.18f;
        c.player=.58f; c.handling=.58f;
        s88::strings::Body plate;
        plate.prepare(3,c.sr);
        const float arm=plate.notch(3,c.note);
        CELLO.start(mem,c);
        for(int i=0;i<144000;++i) {
            auto& frame=plate.frame(0);
            mem.returning=frame.centre+arm*frame.rock;
            mem.incident=&frame.sum;
            const float x=CELLO.tick(mem,0);
            frame.torque=arm*frame.sum;
            frame.weight=1;
            plate.finish(1);
            if(i>=24000) std::fwrite(&x,sizeof x,1,stdout);
        }
    }
}
"""
    path = tmp/'probe.cpp'
    path.write_text(code)
    exe = tmp/'probe'
    subprocess.run(['c++','-std=c++17','-O2','-I',str(SRC),str(path),'-o',str(exe)],check=True)
    return np.frombuffer(subprocess.check_output([exe]),'f').reshape(5,4,2,-1)


def motion(v):
    # Common smoothing. Find the dominant signed velocity excursion and
    # measure the part of the period above half its height from the median.
    v=gaussian_filter1d(v.astype(float),3)
    frames=v[:len(v)//4800*4800].reshape(-1,4800)
    levels=frames.std(axis=1)
    values=[]
    for y in frames[levels>.2*np.percentile(levels,90)]:
        z=y-y.mean()
        ac=np.fft.irfft(abs(np.fft.rfft(z,16384))**2)
        lag=450+np.argmax(ac[450:535])
        z-=np.median(z)
        if np.max(z)<-np.min(z):
            z=-z
        peak=np.percentile(z,99)
        values.append([RATE/lag,np.corrcoef(y[lag:],y[:-lag])[0,1],
                       100*np.mean(z>.5*peak)])
    return np.median(values,axis=0)


if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        velocities=compile_probe(Path(tmp))
    print('Model pressure columns: 65, 85, 100, 114 (preset), 125')
    for i,cm in enumerate((4,6,8,10)):
        for j,direction in enumerate('du'):
            filename=f'session_20171120_torsion_zum_steg_{cm}_{direction}.mat'
            displacement=loadmat(Path(sys.argv[1])/filename)['Y'][:,0]
            measured=motion(np.gradient(displacement))
            model=np.array([motion(row[i,j]) for row in velocities])
            print(cm,direction, 'Hz',round(measured[0],2),round(model[3,0],2),
                  'measured %',round(measured[2],2),'model %',model[:,2].round(2),
                  'cycle correlation',round(measured[1],4),round(model[3,1],4))
