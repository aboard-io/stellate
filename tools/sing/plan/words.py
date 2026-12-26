"""The app's own words side: what each note sings. words.cpp is built the first time it is asked for."""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
TOOL = ROOT / 'build/sing/words'
SOURCES = [ROOT / 'tools/sing/plan/words.cpp',
           *(ROOT / f'src/stellate88/{n}.cpp' for n in ('Words', 'CmuDict', 'Phonemes'))]


def tool():
    if not TOOL.exists() or TOOL.stat().st_mtime < max(s.stat().st_mtime for s in SOURCES):
        TOOL.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['c++', '-std=c++20', '-O1', '-w', '-o', TOOL, *SOURCES], check=True)
    return TOOL


def sing(texts):
    """[{kind: sing|carry|breath, word, source, phones: [(ph, stress, part)]}], one a note.

    source D is the dictionary, R the letter-to-sound rules (a guess), N the note's own phones."""
    out = subprocess.run([tool()], input='\n'.join(texts) + '\n', capture_output=True, text=True, check=True).stdout
    notes = []
    for line in out.splitlines():
        kind, word, source, phones = line.split('\t')
        cut = [p.split(':') for p in phones.split()]
        notes.append({'kind': kind, 'word': word, 'source': source,
                      'phones': [(ph, int(stress), part) for ph, stress, part in cut]})
    if len(notes) != len(texts):
        raise ValueError(f'{len(texts)} notes in, {len(notes)} out')
    return notes
