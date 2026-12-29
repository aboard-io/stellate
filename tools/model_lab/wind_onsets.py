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


if __name__=='__main__':
    extract()
