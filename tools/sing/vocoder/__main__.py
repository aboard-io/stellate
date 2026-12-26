"""analyse IN.wav OUT.npz [--widen]    a recording to frames, with its f0 kept beside them
render IN.npz OUT.wav [PLAN.json]  frames to sound, on their own f0 or on a plan's
copy IN.wav OUT.wav                both, and how far the copy is

    python -I tools/sing/vocoder/__main__.py copy IN.wav OUT.wav
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from vocoder import analyse, load, read_wav, render, save, write_wav  # noqa: E402
from vocoder.analyse import widen  # noqa: E402
from vocoder.measure import distance  # noqa: E402


def main(args):
    if len(args) < 3 or args[0] not in ('analyse', 'render', 'copy'):
        sys.exit(__doc__)
    what, given, out = args[:3]
    if what == 'analyse':
        x, rate = read_wav(given)
        frames, f0 = analyse(x, rate)
        if '--widen' in args:
            frames = widen(frames, rate)
        save(out, {**frames, 'f0': f0})
    elif what == 'render':
        frames = load(given)
        f0 = frames['f0'] if len(args) == 3 else np.array(json.loads(Path(args[3]).read_text())['f0'])
        write_wav(out, render(frames, f0))
    else:
        x, rate = read_wav(given)
        y = render(*analyse(x, rate))
        write_wav(out, y)
        d = distance(x, rate, y, 48000)
        print(f"{d['lsd']:.2f} dB from the recording; the worst twentieth of frames {d['worst']:.2f}")


main(sys.argv[1:])
