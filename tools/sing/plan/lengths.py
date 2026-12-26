"""How long each consonant is, measured from the speaker's labels, and the least it can be squeezed to.

    python -I tools/sing/plan/lengths.py [the corpus's lab folder]     writes lengths.json

`onset` is a consonant that a vowel or another consonant follows, `coda` one that a vowel comes before. `full` is
the middle length; `least` is three quarters of a quick one's (one in ten is quicker), for a fast line leaves less
time than speech does, but never under what its kind needs to be heard.

A stop is a silence and a burst. After a pause its label holds only the burst, and between vowels a quick D or T is
a tap: neither says how long a sung one is, and with them counted a D had 38 ms, and "dream" lost it."""
import json
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
CORPUS = Path.home() / 'dev/stellate-voxml/build/vox-corpus/cmu_us_slt_arctic/lab'
VOWELS = set('AA AE AH AO AW AX AY EH ER EY IH IY OW OY UH UW'.split())

# s: under these a hiss is a tick, and a nasal is a bump in the vowel. A stop needs 40 ms of silence, and then the
# speaker's own time from burst to vowel: 15 ms for B D G, 30 for P T K
NEEDS = {'S': .060, 'SH': .065, 'Z': .050, 'ZH': .055, 'F': .050, 'TH': .045, 'HH': .035, 'V': .035, 'DH': .025,
         'P': .070, 'T': .070, 'K': .070, 'B': .055, 'D': .055, 'G': .055, 'CH': .075, 'JH': .060,
         'M': .040, 'N': .035, 'NG': .045, 'L': .035, 'R': .035, 'W': .040, 'Y': .035}


OPENS = VOWELS | set('LRWY')
STOPS = set('PTKBDG')
TAP = 0.040          # s: a stop as short as this is a tap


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
            if ph in STOPS and (a == 'PAU' or long < TAP):
                continue
            # between two vowels it may be a tapped T or D, or the end of a word: neither is a sung onset
            if (a not in VOWELS or ph in STOPS and b in OPENS) and b != 'PAU':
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
