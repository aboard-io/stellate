"""Local Timestral 5M adaptation from isolated performances, without a reference score."""
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.signal import find_peaks, butter, sosfilt
from safetensors.torch import save_file, load_file
import torch
from timestral import TimestralForecaster

OUT = Path("build/perf")
HISTORY, AHEAD = 32, 8


def measure(source):
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", source,
                                   "-ar", "16000", "-ac", "1", "-f", "f32le", "-"])
    audio = sosfilt(butter(2, 80, fs=16000, btype="high", output="sos"),
                    np.frombuffer(raw, "<f4"))
    # 30 ms frames, 10 ms hop. Positive spectral movement catches changes under a bow.
    frames = np.lib.stride_tricks.sliding_window_view(audio, 480)[::160]
    spec = np.abs(np.fft.rfft(frames * np.hanning(480)))[:, 2:150]
    level = 10*np.log10(np.sum(spec**2, axis=1)+1e-12)
    flux = np.maximum(0, np.diff(np.log1p(spec), axis=0)).sum(axis=1)
    peaks = find_peaks(flux, distance=7, prominence=np.percentile(flux, 75)*.8)[0]+1
    floor = np.percentile(level, 95)-25
    attacks = [i for i in peaks if max(level[i:i+6]) > floor]
    data = []
    for i, j in zip(attacks, attacks[1:]):
        strike = np.max(level[i:i+6])
        tail = np.mean(level[j-4:j-1])
        data.append((i/100, strike, np.clip(tail-strike, -24, 6)))
    return np.array(data), len(audio)/16000


def spacing(seconds):
    gaps = np.log(np.clip(np.diff(seconds), .07, 2))
    return np.stack([np.r_[gaps[0], gaps], np.r_[gaps, gaps[-1]]], axis=1)


def windows(events, stride):
    x = np.column_stack([events[:,1:], spacing(events[:,0])])
    return torch.tensor(np.stack([x[i:i+HISTORY+AHEAD].T
                        for i in range(0, len(x)-HISTORY-AHEAD+1, stride)]), dtype=torch.float32)


def predict(f, batch):
    ctx = batch[:, :2, :HISTORY]
    rows, mask, roles, future, valid, _ = f._assemble_rows(
        ctx, torch.ones_like(ctx, dtype=torch.bool), AHEAD, None, batch[:,2:])
    b, v, steps = rows.shape
    y = f.model.predict_block(rows.reshape(-1,steps), mask.reshape(-1,steps),
                              torch.arange(b).repeat_interleave(v), 1,
                              role_ids=roles, known_future=future, known_future_mask=valid)
    return y.reshape(b,v,32,-1)[:,:2,:AHEAD,f.median_index]


@torch.no_grad()
def error(f, x):
    f.model.eval()
    return (predict(f,x)-x[:,:2,HISTORY:]).abs().mean((0,2)).numpy()


def train(part, source):
    torch.manual_seed(17)
    data, duration = measure(source)
    # Leave a guard interval at each chronological boundary for inter-attack measurements.
    fit, val, test = [data[(data[:,0]>=lo*duration)&(data[:,0]<hi*duration-3)]
                      for lo, hi in [(0,.7),(.7,.85),(.85,1)]]
    x, dev, held = windows(fit, 3), windows(val, 8), windows(test, 8)
    f = TimestralForecaster.from_pretrained(OUT/"checkpoints/base", local_files_only=True)
    path = OUT/(part+".safetensors")
    print(part, duration, len(data), x.shape, flush=True)
    base = error(f, held)
    best = float('inf')
    opt = torch.optim.AdamW(f.model.parameters(), lr=3e-5)
    for epoch in range(6):
        f.model.train()
        for idx in torch.randperm(len(x)).split(20):
            batch = x[idx]
            opt.zero_grad()
            loss = torch.nn.functional.smooth_l1_loss(predict(f,batch), batch[:,:2,HISTORY:])
            loss.backward()
            torch.nn.utils.clip_grad_norm_(f.model.parameters(), 1)
            opt.step()
        score = error(f, dev).mean()
        print(part, epoch+1, score, flush=True)
        if score < best:
            best = score
            save_file(f.model.state_dict(),path)
    f.model.load_state_dict(load_file(path))
    final = error(f,held)
    print(part, "held out MAE dB", base, final, flush=True)
    # Keep a typical training context for the cold start. No waveform or pitch data.
    seed = x[len(x)//2,:,:HISTORY].numpy().T
    np.savez(OUT/(part+".npz"), seed=seed, mean=fit[:,1:].mean(0), std=fit[:,1:].std(0),
             base=base, final=final, events=len(data))


if __name__ == '__main__':
    torch.set_num_threads(4)
    for name, src in zip(["oud","violin"], sys.argv[1:], strict=True):
        train(name,src)
