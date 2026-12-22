"""The listening page of the bowed strings: before, after and the recording of the same music, at one loudness.

    strings_listen.py BEFORE AFTER PATCHES.json [OUT]     (two builds of s88play; tools/fit/patches.mjs; build/listen)
"""
import html, json, sys
from pathlib import Path
import numpy as np, scipy.io.wavfile as wf
import windkit as w, stringkit as sk, bow_score as b

NAMES = {'violin': 'Violin', 'viola': 'Viola', 'cello': 'Cello', 'doublebass': 'Double bass'}
# single notes: low, middle and high; then a line: slurred within a bow, a turn of the bow at each gap, crossing strings
NOTES = {'violin': (55, 64, 74, 88), 'viola': (48, 57, 67, 79), 'cello': (36, 48, 57, 69), 'doublebass': (28, 36, 43, 55)}
LINE = {'violin': 62, 'viola': 55, 'cello': 43, 'doublebass': 31}
PHRASE = ((0, 1, 0), (2, .5, 0), (4, .5, 1), (5, 1, 0), (7, .5, 0), (9, .5, 1), (11, .5, 0), (12, 1.5, 1), (9, .5, 0), (7, .5, 0), (4, .5, 1), (0, 2, 1))  # step, beats, bow turns after
# J. S. Bach, Prelude of the first cello suite, BWV 1007, bars 1 to 4: each half bar played twice
BARS = ((43, 50, 59, 57, 59, 50, 59, 50),) * 2 + ((43, 52, 60, 59, 60, 52, 60, 52),) * 2 + ((43, 54, 60, 59, 60, 54, 60, 54),) * 2 + ((43, 55, 59, 57, 59, 55, 59, 55), (43, 55, 59, 57, 59, 55, 59, 54))


def phrase(inst):
    t, n = .1, []
    for step, beats, turn in PHRASE:
        d = .5 * beats; n.append([t, LINE[inst] + step, 84, t + d - (.07 if turn else 0)]); t += d
    return n


def prelude():
    n = [[.1 + i * .22, k, 88 if i % 8 == 0 else 74, .1 + (i + 1) * .22] for i, k in enumerate(k for bar in BARS for k in bar)]
    return n + [[.1 + 64 * .22, 43, 84, .1 + 64 * .22 + 1.4]]


def recorded(inst, keys):
    """The recorded notes at mf, a key each, one after another."""
    from scipy.signal import sosfiltfilt, butter
    out = []
    for k in keys:
        r = min((r for r in sk.notes(inst) if r['dyn'] == 'mf' and r['src'] == 'sol'), key=lambda r: abs(r['key'] - k))
        p = next(t[0] for t in sk.tasks() if t[2] == 'one' and t[1] == 'mf' and t[3] == r['key'] and t[4] == f"{inst}|sol|{r['string']}")
        x = sk.load(p); a = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[max(0, a - 480):][:int(1.6 * w.SR)].copy(); m = int(.15 * w.SR); m = min(m, len(x)); x[-m:] *= np.linspace(1, 0, m); out.append(np.pad(x, (0, int(1.8 * w.SR) - len(x))))
    return np.concatenate(out)


def main():
    before, after, patches, *o = sys.argv[1:]; out = Path(o[0] if o else 'build/listen'); out.mkdir(parents=True, exist_ok=True); P = json.load(open(patches)); body = []
    def save(name, x):
        e = w.envelope(x, win=.4); x = x * 10 ** ((-21 - np.percentile(e, 90)) / 20); x *= min(1, .97 / np.abs(x).max()); wf.write(out / f'{name}.wav', w.SR, (x * 32767).astype(np.int16)); return f'<audio controls preload="none" src="{name}.wav"></audio>'
    def pair(slug, patch, notes, secs, rec=None):
        r = ''
        for label, bin_ in (('Before', before), ('After', after)):
            r += f"<span>{label}</span>" + save(f'{slug}-{label.lower()}', b.play(bin_, [{'patch': patch, 'notes': notes, 'secs': secs}])[0])
        return '<div>' + r + (f"<span>Recording</span>{save(slug + '-recording', rec)}" if rec is not None else '') + '</div>'
    for i, name in NAMES.items():
        p = P[sk.PRESET[i]]; n = [[.05 + 1.8 * j, k, 80, 1.55 + 1.8 * j] for j, k in enumerate(NOTES[i])]; q = phrase(i)
        body.append(f'<h2>{name}</h2><p>Four single notes, low to high.</p>' + pair(f'{i}-notes', p, n, 7.4, recorded(i, NOTES[i])) + '<p>A slurred line with turns of the bow and string crossings.</p>' + pair(f'{i}-line', p, q, q[-1][3] + .8))
    q = prelude(); body.append('<h2>Bach, Prelude in G, BWV 1007, the opening</h2><p>The cello alone, dry.</p>' + pair('prelude', P['cello'], q, q[-1][3] + .8))
    css = 'body{font:16px/1.5 system-ui;max-width:52rem;margin:2rem auto;padding:0 1rem}h2{margin:2rem 0 .2rem;font-size:1.1rem}p{margin:.6rem 0 .3rem}div{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:.3rem 1rem}audio{width:100%;height:32px}'
    (out / 'index.html').write_text(f'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Bowed strings: before and after</title><style>{css}</style><h1>Bowed strings: before and after</h1><p>Every clip is at one loudness, dry. The recordings are single notes from TinySOL.</p>' + ''.join(body) + '</html>')
    print(out / 'index.html')


if __name__ == '__main__': main()
