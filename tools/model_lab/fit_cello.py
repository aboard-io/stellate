"""Fit the cello bridge/body transfer against aggregated Bach suite spectra."""
import sys
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares
from cello_targets import FREQ
from fit_bowed import response

OLD = np.array([109.05,204.84,348.44,1151.94,15.283,5.864,2,.12,.5442,5,5,3.0103])


def probe(path):
    x = np.fromfile(path, '<f4').reshape(41,2,20480)[:,:,4800:19200]
    spec = abs(np.fft.rfft(x*np.hanning(x.shape[-1]), 48000))
    peaks = np.stack([s[:, np.round(f[:,None]*(1+np.linspace(-.025,.025,51))
                                  + np.linspace(-4,4,51)).astype(int)].max(axis=-1)
                      for s,f in zip(spec,FREQ)])
    db = 20*np.log10(np.maximum(peaks/peaks.max(axis=-1,keepdims=True), .003))
    return (db-db[:,:,:4].mean(axis=-1,keepdims=True)).mean(axis=1)


def centered(params):
    db = 20*np.log10(response(params,FREQ))
    return db-db[:,:4].mean(axis=1,keepdims=True)


def fit(target, base):
    def residual(p):
        delta = centered(p)-centered(OLD)
        diff = base+delta-target
        return np.r_[diff[np.isfinite(diff)], 6*np.log(p/OLD), .45*delta.ravel()]

    p = least_squares(residual, OLD, loss='soft_l1', f_scale=4,
                      bounds=([80,145,255,750,3,2,1,.1,.2,1,1,.2],
                              [135,245,510,3100,24,8,9,1.5,10,7,12,12])).x
    print('Hz, ms, gains',p)
    return base+centered(p)-centered(OLD)


if __name__ == '__main__':
    targets = np.load(sys.argv[1])
    baseline = np.load(Path(__file__).with_name("cello_baseline.npz"))["features"]
    predicted = fit(targets[:-1],baseline)
    for label,values in [('baseline',baseline),('estimated',predicted),
                         *[('compiled',probe(path)) for path in sys.argv[2:]]]:
        err = values-targets
        print(label,'MAE per movement', np.nanmean(abs(err),axis=(1,2)),
              'train',np.nanmean(abs(err[:-1])))
        print('training residual by harmonic',np.nanmean(err[:-1],axis=(0,1)))
