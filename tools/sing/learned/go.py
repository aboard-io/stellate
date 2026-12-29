"""The learned voice from the recordings to the songs, in one command:

    ~/dev/stellate-voxml/build/vox-venv/bin/python -I tools/sing/learned/go.py
    ... go.py bdl                                     another speaker (where.PEOPLE): clb is a woman, bdl, jmk and rms are men

About 70 minutes on this Mac's GPU. Or name the steps to take, in order: go.py [bdl] sing measure tests

    prepare   recordings to frames (needed again when vocoder/analyse.py changes)
    labels    where each sound is
    first     the average mouth, 10 minutes
    second    the net, 55 minutes
    sing      tools/sing/phrases to WAVs in build/sing/learned/sung
    measure   against the kept-back sentences, and whether it is one person
    tests     tools/sing/tests on each phrase

The recordings are CMU Arctic's slt, clb, bdl, jmk and rms, free for any use with its notice (the corpus's COPYING), which must go
wherever the weights go.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
if len(sys.argv) > 1 and sys.argv[1] in ('slt', 'clb', 'bdl', 'jmk', 'rms'):
    os.environ['SINGER'] = sys.argv.pop(1)
sys.path.insert(0, str(HERE))
import where  # noqa: E402

STEPS = {'prepare': ['prepare'], 'labels': ['labels'], 'first': ['train', 'first'], 'second': ['train', 'second'],
         'sing': ['sing'], 'measure': ['measure']}
# -I keeps Python from looking beside the script it runs, so tell it where
RUN = 'import sys, runpy; sys.path.insert(0, sys.argv[1]); sys.argv = sys.argv[2:]; ' \
      'runpy.run_path(sys.argv[0], run_name="__main__")'


def by_note(plan):
    """The plan as the tests read it: one phone for each note of a held vowel, which a plan holds over several."""
    out, beats = [], plan['beats']
    for p in plan['phones']:
        inside = [k for k, b in enumerate(beats) if p['t0'] + 0.01 < b < p['t1'] - 0.01] if p['note'] >= 0 else []
        cuts = [p['t0'], *(beats[k] for k in inside), p['t1']]
        for k, a, b in zip([p['note'], *inside], cuts, cuts[1:]):
            out.append({**p, 't0': a, 't1': b, 'note': k})
    return {**plan, 'phones': out}


def tests():
    sung, failed = where.MADE / 'sung', []
    for plan in sorted(sung.glob('*.plan.json')):               # as it was sung, phrased
        name = plan.name.replace('.plan.json', '')
        notes = sung / f'{name}.notes.json'
        notes.write_text(json.dumps(by_note(json.loads(plan.read_text()))))
        ran = subprocess.run(['node', HERE.parent / 'tests' / 'run.mjs', sung / f'{name}.wav', '--plan', notes],
                             stdin=subprocess.DEVNULL)
        failed += [name] * (ran.returncode != 0)
    print('all passed' if not failed else f'failed: {", ".join(failed)}')
    return not failed


for step in sys.argv[1:] or [*STEPS, 'tests']:
    print(f'--- {step}', flush=True)
    if step == 'tests':
        if not tests():
            sys.exit(1)
        continue
    script, *more = STEPS[step]
    alone = dict(os.environ, OMP_NUM_THREADS='1', VECLIB_MAXIMUM_THREADS='1')
    subprocess.run([sys.executable, '-I', '-c', RUN, HERE, HERE / f'{script}.py', *more], check=True, env=alone)
