"""The fit_gestures.py statistic on inventoried ordinary TinySOL solo files."""
import csv
import numpy as np
from wind_sources import LAB, approved, checked
from windkit import load

TIMES = (0,15,35,65,110,170,250,350)
FAMILIES = {'alto-sax':'saxophones','oboe':'double reeds','french-horn':'brass'}


def extract():
    with (LAB/'wind_onsets.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','dynamic','file',*TIMES])
        for group,n,k,v,s,path,h in approved():
            if s!='tiny' or group=='test' or n not in FAMILIES:
                continue
            x = load(checked(path,h),48000)[:43200]
            rms = np.sqrt(np.mean(x[:len(x)//240*240].reshape(-1,240)**2,axis=1))
            if len(rms)<80 or rms.max()<1e-5:
                continue
            a = np.argmax(rms>.08*rms.max())
            if a+75>len(rms) or a>60:
                continue
            row = [round(rms[a+t//5:a+t//5+4].mean()/rms[a:a+75].max(),6) for t in TIMES]
            out.writerow([FAMILIES[n],'soft' if v==48 else 'firm',path,*row])


def medians(rows):
    """Percentile interval for the median, resampling pitches with their dynamics."""
    pitches = {}
    for row in rows:
        pitch = row['file'].split('-ord-')[1].split('-')[0]
        pitches.setdefault(pitch,[]).append([float(row[str(t)]) for t in TIMES])
    keys = list(pitches.values())
    rng = np.random.default_rng(88)
    draws = rng.integers(len(keys),size=(4000,len(keys)))
    boot = [np.median(np.concatenate([keys[i] for i in ix]),axis=0) for ix in draws]
    lo,hi = np.quantile(boot,[.025,.975],axis=0)
    center = np.median(np.concatenate(keys),axis=0)
    return zip(TIMES,center,lo,hi)


if __name__=='__main__':
    extract()
