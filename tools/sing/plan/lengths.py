"""How long each consonant is, measured from the speaker's labels, and the least it can be squeezed to.

    python -I tools/sing/plan/lengths.py [the corpus's lab folder]     writes lengths.json

`onset` is a consonant that a vowel or another consonant follows, `coda` one that a vowel comes before. `full` is
the middle length; `least` is three quarters of a quick one's (one in ten is quicker), for a fast line leaves less
time than speech does, but never under what its kind needs to be heard."""
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
CORPUS = Path.home() / 'dev/stellate-voxml/build/vox-corpus/cmu_us_slt_arctic/lab'
VOWELS = set('AA AE AH AO AW AX AY EH ER EY IH IY OW OY UH UW'.split())

# s: under these a hiss is a tick, a stop has no silence before its burst, and a nasal is a bump in the vowel
NEEDS = {'S': .060, 'SH': .065, 'Z': .050, 'ZH': .055, 'F': .050, 'TH': .045, 'HH': .035, 'V': .035, 'DH': .025,
         'P': .050, 'T': .045, 'K': .050, 'B': .035, 'D': .030, 'G': .035, 'CH': .075, 'JH': .060,
         'M': .040, 'N': .035, 'NG': .045, 'L': .035, 'R': .035, 'W': .040, 'Y': .035}


def read_lab(path):
    """[(phone, seconds)] of one sentence."""
    out, before = [], 0.0
    for line in path.read_text().splitlines():
        cut = line.split()
        if len(cut) == 3:
            out.append((cut[2].upper(), float(cut[0]) - before))
            before = float(cut[0])
    return out


def measure(folder):
    found = defaultdict(list)
    for path in sorted(folder.glob('*.lab')):
        phones = [('PAU', 0), *read_lab(path), ('PAU', 0)]
        for (a, _), (ph, long), (b, _) in zip(phones, phones[1:], phones[2:]):
            if ph in VOWELS or ph == 'PAU':
                continue
            # between two vowels it may be a tapped T or D, or the end of a word: neither is a sung onset
            if a not in VOWELS and b != 'PAU':
                found[ph, 'onset'].append(long)
            if a in VOWELS and b not in VOWELS:
                found[ph, 'coda'].append(long)
            found[ph, 'any'].append(long)
    table = {}
    for ph, need in NEEDS.items():
        table[ph] = {}
        for part in ('onset', 'coda'):
            s = sorted(found[ph, part] if len(found[ph, part]) >= 20 else found[ph, 'any'])
            full = max(s[len(s) // 2], need)
            least = min(max(0.75 * s[len(s) // 10], need), full)
            table[ph][part] = {'full': round(full, 3), 'least': round(least, 3)}
    return table


if __name__ == '__main__':
    lab = Path(sys.argv[1]) if len(sys.argv) > 1 else CORPUS
    rows = [f' "{ph}": {json.dumps(row)}' for ph, row in measure(lab).items()]
    (HERE / 'lengths.json').write_text('{\n' + ',\n'.join(rows) + '\n}\n')
