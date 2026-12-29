"""Who sings, and where things are kept. The recordings are read only; everything made goes in
build/, which git ignores.

SINGER=bdl in the environment (or `go.py bdl`) makes the same voice from another of CMU Arctic's speakers.
"""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
BASE = ROOT / 'build' / 'sing' / 'learned'

sys.path.insert(0, str(HERE.parent))   # for `import vocoder`

# `voice` holds all the pitches of a speaker's voice, Hz, and `speaks` nearly all; `gain` brings the recordings to
# slt's loudness, dB; `creaks` is the share of its vowels that a sentence may have without a voice (men's voices give
# way at the ends of sentences, and the net learns no envelope there); `down` is how many semitones lower the phrases
# are sung; `own` is how far the broad colour of a vowel may stay from that of trained singers, dB; `quick` is how much
# quicker than measured the voice goes from note to note: the engine's alone (Habits::steps in SingerPlan.h).
WOMAN = dict(creaks=0.2, kind='women', height=262.0, steps=9, down=0, tone=220.0, own=8.0, quick=0.0)
MAN = dict(creaks=0.35, kind='men', height=131.0, steps=10, down=12, tone=110.0, own=8.0, quick=0.8)
PEOPLE = dict(slt=dict(WOMAN, voice=(90, 400), speaks=(150, 260), gain=0.0),
              clb=dict(WOMAN, voice=(80, 360), speaks=(135, 235), gain=-1.7),
              bdl=dict(MAN, voice=(60, 300), speaks=(95, 180), gain=2.8),
              rms=dict(MAN, voice=(50, 260), speaks=(72, 148), gain=4.2),
              jmk=dict(MAN, voice=(50, 280), speaks=(80, 150), gain=0.5))
WHO = os.environ.get('SINGER') or 'slt'
ME = PEOPLE[WHO]
CORPUS = Path(os.environ.get('ARCTIC') or '~/dev/stellate-voxml/build/vox-corpus').expanduser() / f'cmu_us_{WHO}_arctic'
MADE = BASE if WHO == 'slt' else BASE / WHO


def sentences():
    said = {p.stem for p in (CORPUS / 'festival' / 'utts').glob('*.utt')}
    return sorted(p.stem for p in (CORPUS / 'wav').glob('*.wav') if p.stem in said)


def recording(name):
    from vocoder import read_wav
    x, rate = read_wav(CORPUS / 'wav' / f'{name}.wav')
    return x * 10 ** (ME['gain'] / 20), rate


def held_back():
    """The sixty sentences kept back, always the same ones: nothing is fitted to them, not even the labels."""
    return set((HERE / 'held.txt').read_text().split())
