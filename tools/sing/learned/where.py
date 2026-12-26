"""Where things are kept. The recordings are read only; everything made goes in build/, which git ignores."""
import os
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CORPUS = Path(os.environ.get('SLT') or
              '~/dev/stellate-voxml/build/vox-corpus/cmu_us_slt_arctic').expanduser()
MADE = ROOT / 'build' / 'sing' / 'learned'
HELD = 60                              # sentences kept back

sys.path.insert(0, str(HERE.parent))   # for `import vocoder`


def sentences():
    return sorted(p.stem for p in (CORPUS / 'wav').glob('*.wav'))


def held_back(names):
    """Every nth sentence, so that both halves of the corpus are heard."""
    step = len(names) / HELD
    return {names[int((i + 0.5) * step)] for i in range(HELD)}
