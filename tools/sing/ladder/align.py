"""Where each phone of a sung line is. A speech recogniser (pocketsphinx, in the venv) is told the words.

It knows speech, not song, and mostly gives up on singing. So it is tried on the recording and on the same frames
rendered at a speaker's pitch, and what it finds is believed only if each vowel is on the tune's own note."""
import numpy as np
from pocketsphinx import Decoder

from vocoder import HOP, render

VOWELS = set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split())


def recognise(x, text):
    """[(phone, start, end)] of 16 kHz sound, or None."""
    x = x + np.random.default_rng(1).standard_normal(len(x)) * 1e-4
    pcm = (x / np.abs(x).max() * 20000).astype('<i2').tobytes()
    d = Decoder(lm=None, loglevel='FATAL', beam=1e-80, wbeam=1e-60, pbeam=1e-80)
    try:
        d.set_align_text(text)
        for second in (False, True):
            if second:
                d.set_alignment()
            d.start_utt()
            d.process_raw(pcm, full_utt=True)
            d.end_utt()
        found = [(p.name, p.start / 100, (p.start + p.duration) / 100) for word in d.get_alignment() for p in word]
    except RuntimeError:
        return None
    return [(ph if ph not in ('SIL', '+NSN+', '+SPN+') else 'PAU', a, b) for ph, a, b in found]


def align(x, rate, frames, f0, text, tune):
    """(phones, key): key is what to add to the tune (MIDI) to be where the singer is. None if nothing fits."""
    from scipy.signal import resample_poly
    tune = np.array(tune, float)
    tries = [resample_poly(x, 16000, rate)]
    tries += [resample_poly(render(frames, f0 * hz / np.median(f0)), 1, 3) for hz in (130, 190)]
    best = None
    for sound in tries:
        phones = recognise(sound, text)
        vowels = [p for p in phones or [] if p[0] in VOWELS]
        if len(vowels) != len(tune):
            continue
        sung = np.array([np.median(f0[int(a / HOP):int(b / HOP) + 1]) for _, a, b in vowels])
        off = 69 + 12 * np.log2(sung / 440) - tune
        key = float(np.median(off))
        wrong = float(np.max(np.abs(off - key)))
        if best is None or wrong < best[2]:
            best = phones, key, wrong
    return best[:2] if best and best[2] < 2 else None
