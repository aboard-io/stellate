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
import copy
import json
import re
from pathlib import Path

from music21 import converter, meter


def measure_order(text):
    """Written measure numbers in playback order, including alternate endings."""
    result = []
    for span in text.split(','):
        pair = span.split('-')
        if len(pair) > 2 or not all(v.isdigit() for v in pair):
            raise argparse.ArgumentTypeError(f'Bad measure range {span}')
        a, b = int(pair[0]), int(pair[-1])
        if b < a or b - a > 1024:
            raise argparse.ArgumentTypeError(f'Bad measure range {span}')
        result.extend(range(a, b + 1))
    return result


def read_score(source, order=None):
    score = converter.parse(source, forceSource=True)
    signatures = {m.ratioString for m in score.recurse().getElementsByClass(meter.TimeSignature)}
    if len(signatures) != 1:
        raise ValueError(f'Expected one time signature, found {signatures}')
    signature = signatures.pop()
    width = meter.TimeSignature(signature).barDuration.quarterLength * 4
    if order:
        # Keep the pickup at the front. An incomplete last beat may
        # contain rests only. Check every note before trimming the rest.
        for part in score.parts:
            measures = list(part.getElementsByClass('Measure'))
            by_id = {m.number: m for m in measures}
            if len(by_id) != len(measures) or set(order) != set(by_id):
                raise ValueError('Check measure numbers and repeat endings')
            for m in measures:
                part.remove(m)
            for number in order:
                part.append(copy.deepcopy(by_id[number]))
    size = score.highestTime * 4 / width
    if order:
        size = int(size)
    if not float(size).is_integer() or not size:
        raise ValueError('Check pickup and final measure lengths before importing')
    bars = [[] for _ in range(int(size))]
    for staff, part in enumerate(score.parts):
        for note in part.stripTies().flatten().notes:
            start = note.offset * 4
            bar = int(start // width)
            # A printed ornament can be much shorter than a grid step.
            # Preserve its actual gate as well as its onset.
            offset = round(float(start - bar * width), 4)
            duration = round(float(note.quarterLength * 4), 4)
            if start + note.quarterLength * 4 > len(bars) * width:
                raise ValueError('Measure order would trim a sounding note')
            if duration < 0.01 or offset > width - 0.5:
                raise ValueError(f'Check short note on staff {staff + 1}, measure {bar + 1}')
            marks = {a.name for a in note.articulations}
            if 'staccato' in marks:
                duration *= 0.5
            if duration.is_integer():
                duration = int(duration)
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
    cli.add_argument('--measures', type=measure_order, help='All written measures in playback order, e.g. 0-8,1-7,9-16')
    args = cli.parse_args()
    signature, field = read_score(args.source, args.measures)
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
