"""Sing plans: sing.py [plan.json ...]. All of tools/sing/phrases if none is named.

For each it writes NAME.wav and NAME.npz (docs/SINGER.md, "The frames, exactly") to build/sing/learned/sung.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch

import where
from data import Movement
from net import Net
from phones import BURSTING
from sheet import HOP, told
from vocoder import render, save, write_wav

LOUD = -16.0                 # dB rms of a phrase's loud half


class Singer:
    def __init__(self, weights='second.pt', much=1.0):
        with np.load(where.MADE / 'ways.npz') as f:
            self.movement = Movement(f['ways'], f['filters'], f['sizes'])
            self.manner = f['manner']
            self.bursts = json.loads(str(f['bursts']))
        self.much = much
        self.net = Net()
        self.net.load_state_dict(torch.load(where.MADE / weights, map_location='cpu'))
        self.net.eval()

    def timed(self, phones):
        """The plan's sounds, with each stop's burst put where she puts it."""
        out = []
        for i, p in enumerate(phones):
            p = dict(p, stress=int(p['stress'] > 0))
            after = phones[i + 1] if i + 1 < len(phones) else dict(ph='PAU', part='none')
            if p['ph'] in BURSTING:
                kind = 'vowel' if after['part'] == 'nucleus' else 'rest' if after['ph'] == 'PAU' else 'other'
                before = self.bursts.get(f"{p['ph']} {kind} {p['stress']}") or self.bursts.get(f"{p['ph']} {kind}")
                long = p['t1'] - p['t0']
                # a stop has to be shut before it can burst: a third of it at the least
                p['burst'] = None if before is None else \
                    max(1, round((p['t1'] - min(before, 0.66 * long)) / HOP)) * HOP
            out.append(p)
        return out

    @torch.no_grad()
    def frames(self, phones, f0, moves=None, manner=None, seed=1):
        """Frames for sounds whose bursts are known. f0 has one value for each frame."""
        count = len(f0)
        names, numbers = told(phones, count)
        if moves is None:
            moves = self.movement.draw(count, np.random.default_rng(seed), self.much)
        if manner is None:
            manner = np.repeat(self.manner[None], count, 0)
        t = lambda x, kind=torch.float32: torch.as_tensor(np.asarray(x), dtype=kind)[None]
        env, noise, voice = self.net(t(names, torch.long), t(numbers), t(moves), t(manner), t(f0))
        # her voice is on or off; between frames the vocoder draws a line
        voiced = (voice[0] > 0).numpy().astype('f4')
        noise = noise[0].numpy().clip(-120, None)
        return {'env': env[0].numpy(), 'noise': noise, 'voiced': voiced, 'hop': HOP}

    def sing(self, plan, seed=1):
        count = min(len(plan['f0']), round(plan['phones'][-1]['t1'] / HOP))
        f0 = np.asarray(plan['f0'][:count], 'f4')
        return self.frames(self.timed(plan['phones']), f0, seed=seed), f0


def even_loudness(x, target=LOUD):
    """One gain for the whole phrase, so that two voices can be compared. No peak goes over 1."""
    blocks = np.sqrt(np.mean(x[:len(x) // 2400 * 2400].reshape(-1, 2400) ** 2, 1))
    gain = 10 ** (target / 20) / np.sqrt(np.mean(np.sort(blocks)[len(blocks) // 2:] ** 2))
    return x * min(gain, 0.98 / np.abs(x).max())


def main():
    torch.set_num_threads(1)
    given = [Path(a) for a in sys.argv[1:]] or sorted((where.HERE.parent / 'phrases').glob('*.plan.json'))
    out = where.MADE / 'sung'
    out.mkdir(parents=True, exist_ok=True)
    singer = Singer()
    for path in given:
        plan = json.loads(path.read_text())
        since = time.time()
        frames, f0 = singer.sing(plan)
        took = time.time() - since
        name = path.name.replace('.plan.json', '').replace('.json', '')
        save(out / f'{name}.npz', frames)
        write_wav(out / f'{name}.wav', even_loudness(render(frames, f0)))
        print(f'{name}: {len(f0) * HOP:.1f} s, the net took {took:.2f} s on one core')


if __name__ == '__main__':
    main()
