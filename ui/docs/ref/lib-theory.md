# The theory library

<!-- reference -->

THEORY, part of SPL's standard library: scales, degrees, chords and numerals, with the machine's own tables.

```text
use "theory"
```

It brings in [`pitch`](lib-pitch.md), [`theory-tables`](lib-theory-tables.md), and their functions work too.

Table: Functions of theory

| Function | What it does |
| --- | --- |
| [`note_number`](#note-number) | A key number from a number or a name: 60 or "C4". |
| [`pc`](#pc) | A pitch class: where a key sits in its octave, 0 for any C (also below C-1). |
| [`scale`](#scale) | A scale's steps in semitones from its root, by name (MAJOR, MINOR, DORIAN, BLUES, ... |
| [`scale_names`](#scale-names) | The scales by name. |
| [`degree`](#degree) | Degree D of the scale up from ROOT, counted from 0: 0 the root, len(scale) an octave up, -1 the step below the root. |
| [`scale_run`](#scale-run) | COUNT notes of the scale going up from ROOT. |
| [`scale_notes`](#scale-notes) | The scale's notes over OCTAVES octaves from ROOT (the top root left off). |
| [`in_scale`](#in-scale) | Whether key P is in the scale on ROOT (any octave). |
| [`snap`](#snap) | The nearest key to P in the scale on ROOT, the lower one when two are as near. |
| [`chord_tones`](#chord-tones) | A chord quality's tones in semitones from the root: MAJ MIN 7 MAJ7 M7 DIM M7B5 AUG SUS2 SUS4 6 M6 9 ADD9 MIN9 11 13 5. |
| [`chord_quality`](#chord-quality) | The quality a chord symbol names after its root: "" MAJ, "m" MIN, "m7" M7, "maj7" MAJ7; none for a symbol it lacks. |
| [`chord`](#chord) | A chord's keys: the root and its quality's tones above it. |
| [`pitch_class`](#pitch-class) | The pitch class of a note's name without an octave: "C" 0, "F#" 6, "Bb" 10, "eb" 3. |
| [`chord_symbol`](#chord-symbol) | A chord symbol read: "Am7" is {root: 9, quality: "M7", symbol: "m7"}, "eb" {root: 3, quality: "MAJ", symbol: ""} (quality none when the symbol after the root is not one the machine knows). |
| [`triad`](#triad) | The chord stacked in thirds on degree D of the scale: three notes, or four for a seventh. |
| [`seventh`](#seventh) |  |
| [`numeral`](#numeral) | Degree D (from 0) of a seven-note scale as a numeral: upper case major, lower case minor, ° diminished. |
| [`numeral_root`](#numeral-root) | The root a numeral names in the scale on ROOT: "V" a fifth up, "bVII" a flat seventh, "ii" the second (its case is the chord's, not the root's). |
| [`transpose`](#transpose) | Shift a single note (number or name) or a list of notes by SEMIS semitones. |
| [`next_semitone`](#next-semitone) | One semitone up or down (works on a single note or a chord list). |
| [`prev_semitone`](#prev-semitone) |  |
| [`next_fifth`](#next-fifth) | One step clockwise (+7) or counter-clockwise (+5 / fourth) around the circle of fifths, keeping register inside the same octave. |
| [`prev_fifth`](#prev-fifth) |  |
| [`fifths_walk`](#fifths-walk) | Walk COUNT steps around the circle of fifths from ROOT (positive clockwise, negative counter-clockwise). |
| [`step_scale`](#step-scale) | Move a note or chord by STEPS diatonic degrees in the scale (ROOT, NAME). |
| [`next_scale_step`](#next-scale-step) |  |
| [`prev_scale_step`](#prev-scale-step) |  |
| [`invert`](#invert) | Invert a chord N times (positive lifts lowest notes an octave; negative drops highest notes an octave). |
| [`voice_lead`](#voice-lead) | Voice-lead TO_NOTES into the octaves closest to FROM_NOTES to minimize total movement. |
| [`_triad_info`](#triad-info) | Detect a triad's {root_pc, kind} ("MAJ" or "MIN", or "OTHER") from its pitch classes in any inversion. |
| [`parallel`](#parallel) | Neo-Riemannian P (Parallel): Major <-> Minor sharing root & fifth (e.g. |
| [`relative`](#relative) | Neo-Riemannian R (Relative): Major <-> Relative Minor (e.g. |
| [`leading_tone`](#leading-tone) | Neo-Riemannian L (Leading-tone exchange): C <-> Em, Am <-> F (moves one voice by 1 semitone). |
| [`tritone_sub`](#tritone-sub) | Tritone substitution (+6 semitones within the same octave register). |
| [`chord_name`](#chord-name) | Short readable name for a chord list: [60, 64, 67] -> "C", [60, 63, 67] -> "Cm". |
| [`next_chord`](#next-chord) | Unified chord navigator: "fifth", "fourth", "semitone_up", "semitone_down", "P", "R", "L", "tritone", "invert", "inv_down". |

## note_number

```text
note_number(x)
```

A key number from a number or a name: 60 or "C4".

Table: Parameters of note_number

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## pc

```text
pc(p)
```

A pitch class: where a key sits in its octave, 0 for any C (also below C-1).

Table: Parameters of pc

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## scale

```text
scale(name)
```

A scale's steps in semitones from its root, by name (MAJOR, MINOR, DORIAN, BLUES, ... or the genres' ION DOR PHR LYD MIX AEO HAR PENT PMAJ). A list of steps is used as it is.

Table: Parameters of scale

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## scale_names

```text
scale_names()
```

The scales by name.

## degree

```text
degree(root, name, d)
```

Degree D of the scale up from ROOT, counted from 0: 0 the root, len(scale) an octave up, -1 the step below the root.

Table: Parameters of degree

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `name` |  |  |
| `d` |  |  |

## scale_run

```text
scale_run(root, name, count)
```

COUNT notes of the scale going up from ROOT.

Table: Parameters of scale_run

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `name` |  |  |
| `count` |  |  |

## scale_notes

```text
scale_notes(root, name, octaves)
```

The scale's notes over OCTAVES octaves from ROOT (the top root left off).

Table: Parameters of scale_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `name` |  |  |
| `octaves` |  |  |

## in_scale

```text
in_scale(p, root, name)
```

Whether key P is in the scale on ROOT (any octave).

Table: Parameters of in_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `root` |  |  |
| `name` |  |  |

## snap

```text
snap(p, root, name)
```

The nearest key to P in the scale on ROOT, the lower one when two are as near.

Table: Parameters of snap

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `root` |  |  |
| `name` |  |  |

## chord_tones

```text
chord_tones(quality)
```

A chord quality's tones in semitones from the root: MAJ MIN 7 MAJ7 M7 DIM M7B5 AUG SUS2 SUS4 6 M6 9 ADD9 MIN9 11 13 5.

Table: Parameters of chord_tones

| Parameter | Type | Description |
| --- | --- | --- |
| `quality` |  |  |

## chord_quality

```text
chord_quality(symbol)
```

The quality a chord symbol names after its root: "" MAJ, "m" MIN, "m7" M7, "maj7" MAJ7; none for a symbol it lacks.

Table: Parameters of chord_quality

| Parameter | Type | Description |
| --- | --- | --- |
| `symbol` |  |  |

## chord

```text
chord(root, quality)
```

A chord's keys: the root and its quality's tones above it.

Table: Parameters of chord

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `quality` |  |  |

## pitch_class

```text
pitch_class(name)
```

The pitch class of a note's name without an octave: "C" 0, "F#" 6, "Bb" 10, "eb" 3.

Table: Parameters of pitch_class

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## chord_symbol

```text
chord_symbol(word)
```

A chord symbol read: "Am7" is {root: 9, quality: "M7", symbol: "m7"}, "eb" {root: 3, quality: "MAJ", symbol: ""} (quality none when the symbol after the root is not one the machine knows).

Table: Parameters of chord_symbol

| Parameter | Type | Description |
| --- | --- | --- |
| `word` |  |  |

## triad

```text
triad(root, name, d)
```

The chord stacked in thirds on degree D of the scale: three notes, or four for a seventh.

Table: Parameters of triad

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `name` |  |  |
| `d` |  |  |

## seventh

```text
seventh(root, name, d)
```

Table: Parameters of seventh

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `name` |  |  |
| `d` |  |  |

## numeral

```text
numeral(name, d)
```

Degree D (from 0) of a seven-note scale as a numeral: upper case major, lower case minor, ° diminished.

Table: Parameters of numeral

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `d` |  |  |

## numeral_root

```text
numeral_root(text, root, name)
```

The root a numeral names in the scale on ROOT: "V" a fifth up, "bVII" a flat seventh, "ii" the second (its case is the chord's, not the root's). A scale without seven notes counts in MAJOR, as the chord sequences do.

Table: Parameters of numeral_root

| Parameter | Type | Description |
| --- | --- | --- |
| `text` |  |  |
| `root` |  |  |
| `name` |  |  |

## transpose

```text
transpose(x, semis)
```

Shift a single note (number or name) or a list of notes by SEMIS semitones.

Table: Parameters of transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `semis` |  |  |

## next_semitone

```text
next_semitone(x)
```

One semitone up or down (works on a single note or a chord list).

Table: Parameters of next_semitone

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## prev_semitone

```text
prev_semitone(x)
```

Table: Parameters of prev_semitone

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## next_fifth

```text
next_fifth(x)
```

One step clockwise (+7) or counter-clockwise (+5 / fourth) around the circle of fifths, keeping register inside the same octave.

Table: Parameters of next_fifth

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## prev_fifth

```text
prev_fifth(x)
```

Table: Parameters of prev_fifth

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |

## fifths_walk

```text
fifths_walk(root, count)
```

Walk COUNT steps around the circle of fifths from ROOT (positive clockwise, negative counter-clockwise).

Table: Parameters of fifths_walk

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `count` |  |  |

## step_scale

```text
step_scale(x, root, name, steps)
```

Move a note or chord by STEPS diatonic degrees in the scale (ROOT, NAME).

Table: Parameters of step_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `root` |  |  |
| `name` |  |  |
| `steps` |  |  |

## next_scale_step

```text
next_scale_step(x, root, name)
```

Table: Parameters of next_scale_step

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `root` |  |  |
| `name` |  |  |

## prev_scale_step

```text
prev_scale_step(x, root, name)
```

Table: Parameters of prev_scale_step

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `root` |  |  |
| `name` |  |  |

## invert

```text
invert(notes, n)
```

Invert a chord N times (positive lifts lowest notes an octave; negative drops highest notes an octave).

Table: Parameters of invert

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `n` |  |  |

## voice_lead

```text
voice_lead(from_notes, to_notes)
```

Voice-lead TO_NOTES into the octaves closest to FROM_NOTES to minimize total movement.

Table: Parameters of voice_lead

| Parameter | Type | Description |
| --- | --- | --- |
| `from_notes` |  |  |
| `to_notes` |  |  |

## _triad_info

```text
_triad_info(notes)
```

Detect a triad's {root_pc, kind} ("MAJ" or "MIN", or "OTHER") from its pitch classes in any inversion.

Table: Parameters of _triad_info

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## parallel

```text
parallel(notes)
```

Neo-Riemannian P (Parallel): Major <-> Minor sharing root & fifth (e.g. C <-> Cm).

Table: Parameters of parallel

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## relative

```text
relative(notes)
```

Neo-Riemannian R (Relative): Major <-> Relative Minor (e.g. C <-> Am).

Table: Parameters of relative

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## leading_tone

```text
leading_tone(notes)
```

Neo-Riemannian L (Leading-tone exchange): C <-> Em, Am <-> F (moves one voice by 1 semitone).

Table: Parameters of leading_tone

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## tritone_sub

```text
tritone_sub(notes)
```

Tritone substitution (+6 semitones within the same octave register).

Table: Parameters of tritone_sub

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## chord_name

```text
chord_name(notes)
```

Short readable name for a chord list: [60, 64, 67] -> "C", [60, 63, 67] -> "Cm".

Table: Parameters of chord_name

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |

## next_chord

```text
next_chord(notes, move)
```

Unified chord navigator: "fifth", "fourth", "semitone_up", "semitone_down", "P", "R", "L", "tritone", "invert", "inv_down".

Table: Parameters of next_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` |  |  |
| `move` |  |  |
