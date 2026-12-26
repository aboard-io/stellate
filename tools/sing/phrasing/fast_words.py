"""Where the sounds of a fast song are, whose words are known: patter is near enough speech for a speech aligner.

    python -I tools/sing/phrasing/fast_words.py OUT.json WORDS.txt VOICE.wav

pocketsphinx places the sounds, to 10 ms. (On slow songs it puts held vowels into the consonants after them: there
`words.py` is the one to use.) `pooled` makes the few numbers of it that `habits.json` keeps."""
import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
VOWELS = set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split())
AS_MODEL = {'AX': 'AH', 'IX': 'IH', 'DX': 'T', 'AXR': 'ER'}
AT = (0.1, 0.25, 0.5, 0.75, 0.9)


def place(text, wav, folder):
    """[[phone, start, end, stress, word], ...], rests as SIL."""
    from pocketsphinx import Config, Decoder, get_model_path

    from plan import words
    stress, lines = {}, []
    for w in dict.fromkeys(text):
        phones = [p for part in words.sing([w]) for p in part['phones']]
        stress[w] = [p[1] for p in phones]
        lines.append(' '.join([w, *(AS_MODEL.get(p[0], p[0]) for p in phones)]))
    book = Path(folder) / 'words.dict'
    book.write_text('\n'.join(lines) + '\n')
    d = Decoder(Config(hmm=get_model_path('en-us/en-us'), lm=None, dict=str(book), samprate=16000, beam=1e-80,
                       wbeam=1e-60, pbeam=1e-80, loglevel='ERROR'))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(wav), '-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                         stdin=subprocess.DEVNULL, capture_output=True, check=True).stdout
    d.set_align_text(' '.join(text))
    for again in range(2):                      # first the words, then the sounds in them
        if again:
            d.set_alignment()
        d.start_utt()
        d.process_raw(raw, full_utt=True)
        d.end_utt()
    out = []
    for w in d.get_alignment():
        name = re.sub(r'\(.*', '', w.name)
        for k, p in enumerate(w):
            out.append([p.name, p.start * 0.01, (p.start + p.duration) * 0.01, stress.get(name, [0] * 99)[k], name])
    return out


def pooled(phones, level):
    """`level`: dB each 5 ms."""
    def middle(v):
        return round(float(np.median(v)), 3)

    long, syllables = defaultdict(list), []
    for i, (ph, a, b, stress, word) in enumerate(phones):
        if ph == 'SIL':
            continue
        if ph not in VOWELS:
            long[ph].append(b - a)
            continue
        after = next((q for q in phones[i + 1:] if q[0] in VOWELS or q[0] == 'SIL'), None)
        if after and after[0] != 'SIL':
            k = 0 if stress and word != 'and' else 1
            syllables.append((k, after[1] - a, float(np.median(level[int(a / 0.005):int(b / 0.005) + 1]))))
    s = np.array(syllables)
    strong, weak = s[s[:, 0] == 0], s[s[:, 0] == 1]
    return {'n': len(s), 'long_when_stressed': middle(strong[:, 1]), 'long_when_not': middle(weak[:, 1]),
            'stress_dB': middle(strong[:, 2]) - middle(weak[:, 2]),
            'from_one_to_the_next': middle(np.abs(np.diff(np.log(s[:, 1])))),
            'consonants': {k: {'at': [round(float(q), 3) for q in np.quantile(v, AT)], 'n': len(v)}
                           for k, v in sorted(long.items()) if len(v) >= 8}}


if __name__ == '__main__':
    from phrasing import hear
    target, given, voice = sys.argv[1:]
    found = place(Path(given).read_text().split(), voice, Path(target).parent)
    lv = hear.level(hear.load(voice), 90, 6000)
    Path(target).write_text(json.dumps({'phones': found, **pooled(found, lv)}))
    print(json.dumps(pooled(found, lv))[:300])
