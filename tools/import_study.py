# /// script
# requires-python = ">=3.11"
# dependencies = ["music21==9.9.2"]
# ///
"""Convert an unrolled or written MIDI / MusicXML score to SPL measure data.

    uv run tools/import_study.py source.mxl
    uv run tools/import_study.py source.mid --update ui/spl/repertoire/musette.spl

The SPL file owns the section boundaries and repeats. Only its final bars
field is replaced. Keep descriptive metadata separate from the encoding.
"""
import argparse
import json
import re
from pathlib import Path

from music21 import converter, meter


def read_score(source):
    score = converter.parse(source, forceSource=True)
    signatures = {m.ratioString for m in score.recurse().getElementsByClass(meter.TimeSignature)}
    if len(signatures) != 1:
        raise ValueError(f'Expected one time signature, found {signatures}')
    signature = signatures.pop()
    width = meter.TimeSignature(signature).barDuration.quarterLength * 4
    size = score.highestTime * 4 / width
    if not float(size).is_integer() or not size:
        raise ValueError('Check pickup and final measure lengths before importing')
    bars = [[] for _ in range(int(size))]
    for staff, part in enumerate(score.parts):
        for note in part.stripTies().flatten().notes:
            start = note.offset * 4
            bar = int(start // width)
            # Preserve triplet attack timing. The engine stores gate lengths
            # as whole steps and onset offsets in hundredths of a step.
            offset = round(float(start - bar * width), 4)
            duration = round(note.quarterLength * 4)
            if duration < 1 or round(offset) >= width:
                raise ValueError(f'Check short note on staff {staff + 1}, measure {bar + 1}')
            marks = {a.name for a in note.articulations}
            if 'staccato' in marks:
                duration = max(1, duration // 2)
            for pitch in note.pitches:
                entry = [int(offset) if offset.is_integer() else offset, pitch.midi, duration, staff]
                if 'accent' in marks:
                    entry.append(1)
                bars[bar].append(entry)
    if not any(bars):
        raise ValueError('Score has no notes')
    rows = [json.dumps(sorted(row), separators=(',', ':')) for row in bars]
    return signature, '  bars: [\n    ' + ',\n    '.join(rows) + '\n  ]'


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path)
    cli.add_argument('--update', type=Path)
    args = cli.parse_args()
    signature, field = read_score(args.source)
    if args.update is None:
        print(field)
        return
    text = args.update.read_text(encoding='utf8')
    head, sep, tail = text.partition('\n  bars: [')
    if not sep or not re.fullmatch(r'[\d\s,\[\].]*\]\s*}\s*', tail):
        cli.error('Expected a final numeric bars field')
    if f'meter: "{signature.replace("/", "")}"' not in head:
        cli.error(f'Source uses {signature}. Check the SPL meter.')
    args.update.write_text(head + '\n' + field + '\n}\n', encoding='utf8')


if __name__ == '__main__':
    main()
