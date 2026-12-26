"""Teach the net: train.py [first|second|all] [steps].

first    her average mouth for every sound, from the frames alone.
ways     what the plan does not say: her slow manner and her quick small movements, found in what the first net
         gets wrong. The second net is told them, so it need not average over them. A song holds the manner still
         and draws the movements anew.
second   the net itself: frames, the sound through the vocoder, and a critic.
"""
import json
import sys
import time

import numpy as np
import torch
import torch.nn.functional as F
from scipy.ndimage import gaussian_filter1d
from scipy.signal import resample_poly

import data
import where
from net import BANDS, BINS, MANNERS, MOVES, Critic, Net
from phones import BURSTING, stop_places
from sheet import told
from vocoder import read_wav
from vocoder.torch_render import render_torch

DEVICE = 'mps'
FRAMES, BATCH = 256, 16
HEARD, HISSED = data.HEARD, data.HISSED
WEIGHT = torch.cat([torch.ones(HEARD), torch.full((BINS - HEARD,), 0.15)]).to(DEVICE)
HISS = torch.cat([torch.ones(HISSED), torch.full((BANDS - HISSED,), 0.3)]).to(DEVICE)
SIZES = (512, 1024, 2048)


def to(x, kind=torch.float32):
    return torch.as_tensor(np.asarray(x), dtype=kind, device=DEVICE)


def batch_of(sheets, rng, movement=None, stretch=True, places=None):
    """Pieces of her sentences. The last quarter are each cut about a stop, the rarer ones more often than she says
    them (data.a_stop)."""
    keys = list(sheets)
    rows = []
    for i in range(BATCH):
        name, about = keys[rng.integers(len(keys))], None
        if places and i >= BATCH - BATCH // 4:
            name, about = data.a_stop(places, rng)
        one = sheets[name]
        long = movement is not None and stretch and rng.random() < 0.6
        more = data.stretched(one, movement, rng) if long else dict(one, whole=True)
        row = data.piece(more, FRAMES, rng, about)
        row.update(real=more['whole'] and len(more['env']) >= FRAMES, name=one['name'])
        rows.append(row)
    out = {k: to(np.stack([r[k] for r in rows])) for k in
           ('env', 'noise', 'voiced', 'f0', 'numbers', 'moves', 'manner', 'care')}
    out['names'] = to(np.stack([r['names'] for r in rows]), torch.long)
    out['rows'] = rows
    return out


def frame_loss(env, noise, voice, b, trust=None):
    """How far the frames are from hers. Quiet parts matter less; the envelope matters only where there is voice.
    A stop is a few frames in a hundred, and a word is lost with it: its frames count for more (data.care)."""
    trust = b['care'][..., None] * (1 if trust is None else trust[:, None, None])
    on = b['voiced'][..., None]
    loud = torch.sigmoid((b['env'] + 62) / 6) * 0.9 + 0.1
    e = ((env - b['env']).abs() * on * loud * WEIGHT * trust).sum() / (on.sum() * BINS + 1)
    audible = torch.sigmoid((torch.maximum(b['noise'], noise.detach()) + 72) / 5) * 0.9 + 0.1
    audible = torch.maximum(audible, (b['care'][..., None] > 1).float())       # a silence before a burst is heard
    # under -85 dB nobody hears: where hers is under it, the net's may be anywhere under it too
    apart = torch.where(b['noise'] > -85, (noise - b['noise']).abs(), F.relu(noise + 85))
    n = (apart * audible * HISS * trust).mean()
    step = lambda x: x[:, 2:] - x[:, :-2]
    move = ((step(env) - step(b['env'])).abs() * on[:, 2:] * on[:, :-2] * loud[:, 2:] * WEIGHT * trust[:, 1:-1]).mean()
    v = F.binary_cross_entropy_with_logits(voice, b['voiced'])
    return e / 6 + n / 8 + move / 6 + v, (e.item(), n.item(), v.item())


def spectra(x, size):
    window = torch.hann_window(size, device=x.device)
    s = torch.stft(x, size, size // 4, window=window, return_complex=True)
    return torch.sqrt(s.real ** 2 + s.imag ** 2 + 1e-9)


def sound_loss(made, real, top):
    """Two sounds' spectra, at three sizes of window, up to so many Hz."""
    out = 0
    for size in SIZES:
        n = int(top / 48000 * size)
        a, b = spectra(made, size)[:, 2:n], spectra(real, size)[:, 2:n]
        out = out + torch.linalg.norm(a - b) / torch.linalg.norm(b)
        out = out + (torch.log(a + 1e-3 * size / 512) - torch.log(b + 1e-3 * size / 512)).abs().mean()
    return out / len(SIZES)


def for_critic(env, noise, voiced, net):
    """What the critic sees: the envelope where there is voice, then the noise."""
    on = voiced[..., None]
    e = ((env - net.env_mean) / 10 * on)[..., :HEARD + 1]
    n = (noise.clamp(min=-85) - net.noise_mean) / 10
    return e, n


def first(sheets, steps):
    rng = np.random.default_rng(1)
    torch.manual_seed(1)
    net = Net().to(DEVICE)
    learn = {k: s for k, s in sheets.items() if not s['held']}
    for s in sheets.values():
        s['moves'] = np.zeros((len(s['env']), MOVES), 'f4')
        s['manner'] = np.zeros((len(s['env']), MANNERS), 'f4')
    on = np.concatenate([s['env'][s['voiced'] > 0.5] for s in learn.values()])
    every = np.concatenate([s['noise'] for s in learn.values()])
    net.env_mean[:], net.env_spread[:] = to(on.mean(0)), to(on.std(0))
    net.noise_mean[:], net.noise_spread[:] = to(every.mean(0)), to(every.std(0))
    print(sum(p.numel() for p in net.parameters()), 'weights')
    run(net, learn, steps, rng, 1e-3)
    return net


def run(net, learn, steps, rng, rate):
    best = torch.optim.AdamW(net.parameters(), rate, weight_decay=0.01)
    slow = torch.optim.lr_scheduler.OneCycleLR(best, rate, total_steps=steps, pct_start=0.05)
    places = data.stops(learn)
    since = time.time()
    for i in range(steps):
        b = batch_of(learn, rng, places=places)
        env, noise, voice = net(b['names'], b['numbers'], b['moves'], b['manner'], b['f0'])
        loss, parts = frame_loss(env, noise, voice, b)
        best.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        best.step()
        slow.step()
        if i % 500 == 0 or i == steps - 1:
            print(i, 'env %.2f noise %.2f voice %.3f' % parts, f'{time.time() - since:.0f} s', flush=True)


@torch.no_grad()
def left_over(net, one):
    """What the first net gets wrong of a sentence: (frames, 84), the envelope only where there is voice."""
    names, numbers = told(one['phones'], len(one['env']))
    zero = lambda n: torch.zeros(1, len(names), n, device=DEVICE)
    env, noise, _ = net(to(names, torch.long)[None], to(numbers)[None], zero(MOVES), zero(MANNERS), to(one['f0'])[None])
    e = (one['env'] - env[0].cpu().numpy()) * one['voiced'][:, None]
    n = np.clip(one['noise'] - noise[0].cpu().numpy(), -12, 12)
    return e, n


def smooth(x, on, frames):
    """A blur that looks only where `on` is, in frames."""
    top = gaussian_filter1d(x * on[:, None], frames, axis=0)
    return top / np.maximum(gaussian_filter1d(on.astype(float), frames), 0.02)[:, None]


def ways(net, sheets):
    """Find her manner and her movements in what is left over, and how the movements go."""
    slow, quick = {}, {}
    for name, one in sheets.items():
        e, n = left_over(net, one)
        on = one['voiced'] > 0.5
        far = np.concatenate([e, n * on[:, None]], 1)
        slow[name] = smooth(far, on, 50)
        quick[name] = (smooth(far, on, 1.5) - smooth(far, on, 12)) * on[:, None]
    learn = [k for k, s in sheets.items() if not s['held']]
    voiced = {k: sheets[k]['voiced'] > 0.5 for k in sheets}
    care = np.r_[np.ones(HEARD), np.zeros(84 - HEARD)]

    def main_ways(parts, count, care):
        x = np.concatenate([parts[k][voiced[k]] for k in learn]) * care
        size, turn = np.linalg.eigh(x.T @ x / len(x))
        keep = turn[:, ::-1][:, :count]
        z = x @ keep
        # say each way in all 84 levels, by how they follow it
        full = np.concatenate([parts[k][voiced[k]] for k in learn])
        says = np.linalg.lstsq(z, full, rcond=None)[0]
        spread = z.std(0)
        print('  share of the movement kept', round(float(size[::-1][:count].sum() / size.sum()), 2),
              'dB', spread.round(1))
        return keep / spread, says * spread[:, None]

    print('manner')
    keep_slow, slow_says = main_ways(slow, MANNERS, np.ones(84))
    print('movement')
    keep, says = main_ways(quick, MOVES, care)
    held = []
    for name, one in sheets.items():
        one['manner'] = (slow[name] @ keep_slow).clip(-4, 4).astype('f4')
        one['moves'] = (quick[name] * care @ keep).clip(-4, 4).astype('f4')
        if one['held']:
            continue
        for p in one['phones']:
            a, b = round(p['t0'] / 0.005) + 6, round(p['t1'] / 0.005) - 6
            if p['part'] == 'nucleus' and b - a >= 12 and voiced[name][a:b].all():
                held.append(one['moves'][a:b])
    movement = data.Movement(says)
    learned = {k: sheets[k] for k in learn}
    movement.slow_ways = slow_says.astype('f4')
    movement.targets = data.targets(learned, movement.slow_ways)
    print('  movement in the middle of vowels', np.concatenate(held).std(0).round(2), 'from', len(held), 'vowels')
    # the manner of a song: how she speaks a stressed vowel, not how she lets a sentence fall
    clear = np.concatenate([one['manner'][round(p['t0'] / 0.005):round(p['t1'] / 0.005)]
                            for one in sheets.values() if not one['held']
                            for p in one['phones'][:-4] if p['part'] == 'nucleus' and p['stress']])
    return movement, np.median(clear, 0).astype('f4')


def recordings(sheets):
    out = {}
    for name in sheets:
        x, rate = read_wav(where.CORPUS / 'wav' / f'{name}.wav')
        y = resample_poly(x - x.mean(), 48000 // rate, 1).astype('f4')
        out[name] = np.pad(y, (0, 240 * len(sheets[name]['env']) - len(y))) if len(y) < 240 * len(sheets[name]['env']) \
            else y[:240 * len(sheets[name]['env'])]
    return out


def second(net, sheets, movement, steps, save):
    rng = np.random.default_rng(2)
    torch.manual_seed(2)
    learn = {k: s for k, s in sheets.items() if not s['held']}
    sound = recordings(learn)
    pulse, places = data.her_pulse(sheets), data.stops(learn)
    critics = torch.nn.ModuleList([Critic(HEARD + 1), Critic(BANDS)]).to(DEVICE)
    best = torch.optim.AdamW(net.parameters(), 5e-4, betas=(0.8, 0.99), weight_decay=0.01)
    judge = torch.optim.AdamW(critics.parameters(), 4e-4, betas=(0.8, 0.99), weight_decay=0.01)
    begin = steps // 6                                     # the critics begin here, and so does their clock
    late, judge_late = [torch.optim.lr_scheduler.OneCycleLR(o, r, total_steps=n, pct_start=0.05)
                        for o, r, n in ((best, 5e-4, steps), (judge, 4e-4, steps - begin))]
    mean = {k: v.detach().clone() for k, v in net.state_dict().items()}
    print(len(learn), 'to learn from')
    since = time.time()
    for i in range(steps):
        b = batch_of(learn, rng, movement, places=places)
        # a quarter of the pieces move as she might have, not as she did: only the critic can judge those
        drawn = torch.zeros(BATCH, device=DEVICE)
        moves = b['moves'].clone()
        if i > begin:
            for r in range(BATCH // 4):
                moves[r], drawn[r] = to(movement.draw(FRAMES, rng)) * b['voiced'][r, :, None], 1
        env, noise, voice = net(b['names'], b['numbers'], moves, b['manner'], b['f0'])
        loss, parts = frame_loss(env, noise, voice, b, 1 - 0.7 * drawn)
        said = torch.sigmoid(voice)
        # through the vocoder: half at her pitch, against the recording; half shifted, against her own frames
        real = [int(r) for r in rng.permutation(np.arange(BATCH // 4, BATCH)) if b['rows'][r]['real']][:4]
        start = int(rng.integers(1 << 19))
        cut = slice(int(rng.integers(0, FRAMES - 160)), None)
        cut = slice(cut.start, cut.start + 160)
        heard = 0.0
        if real and i % 2 == 0:
            y = render_torch(env[real][:, cut], noise[real][:, cut], said[real][:, cut], b['f0'][real][:, cut], start=start,
                             pulse=pulse)
            x = np.stack([sound[b['rows'][r]['name']][240 * (b['rows'][r]['start'] + cut.start):][:160 * 240]
                          for r in real])
            heard = sound_loss(y, to(x), 7400)
        elif i % 2:
            some = slice(BATCH // 4, BATCH // 4 + 4)
            f0 = b['f0'][some][:, cut] * 2 ** (torch.rand(4, 1, device=DEVICE) * 1.9 - 0.7)
            y = render_torch(env[some][:, cut], noise[some][:, cut], said[some][:, cut], f0, start=start,
                             pulse=pulse)
            with torch.no_grad():
                x = render_torch(b['env'][some][:, cut], b['noise'][some][:, cut], b['voiced'][some][:, cut], f0,
                                 start=start + 7 * 4800, pulse=pulse)
            heard = sound_loss(y, x, 7400)
        loss = loss + 0.5 * heard
        judged = 0.0
        if i > begin:
            made = for_critic(env, noise, b['voiced'], net)
            hers = for_critic(b['env'], b['noise'], b['voiced'], net)
            worse = 0
            for c, m, h in zip(critics, made, hers):
                worse = worse + (c(h, b['names'])[0] - 1).square().mean() + c(m.detach(), b['names'])[0].square().mean()
            judge.zero_grad()
            worse.backward()
            judge.step()
            judge_late.step()
            for c, m, h in zip(critics, made, hers):
                mark, felt = c(m, b['names'])
                with torch.no_grad():
                    _, want = c(h, b['names'])
                loss = loss + 0.15 * (mark - 1).square().mean()
                loss = loss + 0.15 * sum((f - w).abs().mean() for f, w in zip(felt, want))
            judged = worse.item()
        best.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.0)
        best.step()
        late.step()
        with torch.no_grad():
            for k, v in net.state_dict().items():
                mean[k].lerp_(v, 0.002 if i > 1000 else 0.02)
        if i % 500 == 0 or i == steps - 1:
            print(i, 'env %.2f noise %.2f voice %.3f' % parts, f'sound {float(torch.as_tensor(heard).detach()):.3f} critic {judged:.2f}',
                  f'{time.time() - since:.0f} s', flush=True)
        if i % 4000 == 3999 or i == steps - 1:
            save(mean)
    net.load_state_dict(mean)
    return net


def bursts(sheets):
    """How long before its end a stop bursts, for each place a stop can stand, and how often she lets it burst."""
    found = {}
    for one in sheets.values():
        if one['held']:
            continue
        rows = [None, *one['phones']]
        for o, p, q in zip(rows, rows[1:], rows[2:]):
            if p['ph'] in BURSTING:
                for key in stop_places(o, p, q):
                    found.setdefault(key, []).append(None if p['burst'] is None else p['t1'] - p['burst'])
    out = {}
    for key, times in found.items():
        real = [t for t in times if t is not None]
        if len(real) >= 6:
            out[key] = [float(np.median(real)), len(real) / len(times)]
    return out


def main():
    what = sys.argv[1] if len(sys.argv) > 1 else 'all'
    steps = int(sys.argv[2]) if len(sys.argv) > 2 else None
    sheets = data.load()
    print(len(sheets), 'sentences,', sum(s['held'] for s in sheets.values()), 'held back')
    if what in ('first', 'all'):
        net = first(sheets, steps or 6000)
        torch.save(net.state_dict(), where.MADE / 'first.pt')
    if what in ('second', 'all'):
        net = Net().to(DEVICE)
        net.load_state_dict(torch.load(where.MADE / 'first.pt'))
        movement, manner = ways(net, sheets)
        times = bursts(sheets)
        np.savez(where.MADE / 'ways.npz', ways=movement.ways, manner=manner, pulse=data.her_pulse(sheets), bursts=json.dumps(times), slow_ways=movement.slow_ways,
                 targets=np.stack(list(movement.targets.values())), target_names=list(movement.targets),
                 **{f'moves {k}': s['moves'] for k, s in sheets.items() if s['held']},
                 **{f'manner {k}': s['manner'] for k, s in sheets.items() if s['held']})
        second(net, sheets, movement, steps or 14000, lambda w: torch.save(w, where.MADE / 'second.pt'))


if __name__ == '__main__':
    main()
