# The theory library

<!-- reference -->

The `theory` library works with scales, degrees, chords and numerals. It uses the same scales and chord qualities as the song.

```text
use "theory"
```

It brings in [`pitch`](lib-pitch.md), [`theory-tables`](lib-theory-tables.md), and their functions work too.

Where a function takes a root or a key, it takes a number or a name: `57` and `"A3"` are the same. A chord is a list of keys. No function here changes the song, and no result is held to the range of keys from 0 to 127.

- **Degrees** are counted from 0. The root is 0, and in a scale of seven notes the octave is 7. A degree below 0 lies under the root.
- **Pitch classes** are the 12 places in an octave, from 0 for C to 11 for B.

Table: Functions of theory

| Function | What it does |
| --- | --- |
| [`note_number`](#note-number) | Returns the key number of a note that is given as a number or as a name. |
| [`pc`](#pc) | Returns the pitch class of a key: its place in the octave, from 0 for C to 11 for B. |
| [`scale`](#scale) | Returns the steps of a scale, in semitones from its root. |
| [`scale_names`](#scale-names) | Returns the names of all the scales. |
| [`degree`](#degree) | Returns the key at a degree of a scale. |
| [`scale_run`](#scale-run) | Returns a number of notes of a scale, going up from the root. |
| [`scale_notes`](#scale-notes) | Returns the notes of a scale over a number of octaves, going up from the root. |
| [`in_scale`](#in-scale) | Tells whether a key belongs to a scale, in any octave. |
| [`snap`](#snap) | Returns the key of a scale that is nearest to a key. |
| [`chord_tones`](#chord-tones) | Returns the notes of a chord quality, in semitones from the root. |
| [`chord_quality`](#chord-quality) | Returns the quality that a chord symbol names after its root. |
| [`chord`](#chord) | Returns the notes of a chord, from its root and its quality. |
| [`pitch_class`](#pitch-class) | Returns the pitch class of the name of a note without an octave. |
| [`chord_symbol`](#chord-symbol) | Returns the root and the quality of a written chord symbol. |
| [`triad`](#triad) | Returns the chord of three notes on a degree of a scale. |
| [`seventh`](#seventh) | Returns the chord of four notes on a degree of a scale. |
| [`numeral`](#numeral) | Returns the Roman numeral of a degree of a scale. |
| [`numeral_root`](#numeral-root) | Returns the root that a Roman numeral names in a key. |
| [`transpose`](#transpose) | Returns a note or a list of notes moved by semitones. |
| [`next_semitone`](#next-semitone) | Returns a note or a chord one semitone higher. |
| [`prev_semitone`](#prev-semitone) | Returns a note or a chord one semitone lower. |
| [`next_fifth`](#next-fifth) | Returns a note or a chord one step clockwise on the circle of fifths. |
| [`prev_fifth`](#prev-fifth) | Returns a note or a chord one step back on the circle of fifths. |
| [`fifths_walk`](#fifths-walk) | Returns notes that follow the circle of fifths, all in the octave of the first. |
| [`step_scale`](#step-scale) | Returns a note or a chord moved by steps of a scale. |
| [`next_scale_step`](#next-scale-step) | Returns a note or a chord one step higher in a scale. |
| [`prev_scale_step`](#prev-scale-step) | Returns a note or a chord one step lower in a scale. |
| [`invert`](#invert) | Returns an inversion of a chord. |
| [`voice_lead`](#voice-lead) | Returns a chord in the position nearest to another chord, so that the voices move little. |
| [`parallel`](#parallel) | Returns the minor chord on the root of a major chord, or the major chord on the root of a minor chord. |
| [`relative`](#relative) | Returns the relative minor of a major chord, or the relative major of a minor chord. |
| [`leading_tone`](#leading-tone) | Returns the chord that shares two notes with a triad when the third note moves by a semitone. |
| [`tritone_sub`](#tritone-sub) | Returns the same kind of chord with its root a tritone away, which is 6 semitones. |
| [`chord_name`](#chord-name) | Returns a short name for a major or minor chord, in any inversion. |
| [`next_chord`](#next-chord) | Returns the chord that a named move leads to. |

## note_number

```text
note_number(x)
```

Returns the key number of a note that is given as a number or as a name.

Table: Parameters of note_number

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number or string | A key number, which is returned as it is, or a name such as `"C4"`. |

Returns: a number.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say note_number("C4")
say note_number(60)
```

```result
60
60
```

See also: [`pitch`](lib-pitch.md#pitch), [`pc`](lib-theory.md#pc).

## pc

```text
pc(p)
```

Returns the pitch class of a key: its place in the octave, from 0 for C to 11 for B.

Table: Parameters of pc

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number or string | A key number or a name with its octave. |

Returns: a number from 0 to 11, also for a key below 0.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say pc("C#4")
say pc(72)
say pc(-1)
```

```result
1
0
11
```

See also: [`pitch_class`](lib-theory.md#pitch-class), [`note_number`](lib-theory.md#note-number).

## scale

```text
scale(name)
```

Returns the steps of a scale, in semitones from its root.

Table: Parameters of scale

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string or list | The name of a scale. Capital letters do not matter. A list is returned as it is. |

Returns: a list that starts with 0. The octave is not in it.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say scale("DORIAN")
say len(scale("blues"))
say scale([0, 5, 7])
```

```result
[0, 2, 3, 5, 7, 9, 10]
6
[0, 5, 7]
```

See also: [`scale_names`](lib-theory.md#scale-names), [`scale_notes`](lib-theory.md#scale-notes), [`scale_table`](lib-theory-tables.md#scale-table).

## scale_names

```text
scale_names()
```

Returns the names of all the scales. The short names that the genres use, such as `"ION"` and `"PENT"`, come after the full ones.

Returns: a list of 25 strings.

```spl alone
use "theory"
let names = scale_names()
say len(names)
say slice(names, 0, 6)
```

```result
25
["MAJOR", "MINOR", "DORIAN", "PHRYGIAN", "LYDIAN", "MIXOLYDIAN"]
```

See also: [`scale`](lib-theory.md#scale).

## degree

```text
degree(root, name, d)
```

Returns the key at a degree of a scale.

Table: Parameters of degree

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `d` | number | The degree, a whole number counted from 0. The scale goes on above the octave and below the root. |

Returns: a key number.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale. It gives `+ WANTS NUMBERS` when `d` is not whole.

```spl alone
use "theory"
say degree("C4", "MAJOR", 4)
say degree("C4", "MAJOR", 7)
say degree("C4", "MAJOR", -1)
```

```result
67
72
59
```

See also: [`scale_run`](lib-theory.md#scale-run), [`step_scale`](lib-theory.md#step-scale), [`triad`](lib-theory.md#triad).

## scale_run

```text
scale_run(root, name, count)
```

Returns a number of notes of a scale, going up from the root.

Table: Parameters of scale_run

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `count` | number | How many notes. With 0 the list is empty. |

Returns: a list of keys.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say scale_run("A3", "PENTA MINOR", 6)
say scale_run("C4", "MAJOR", 0)
```

```result
[57, 60, 62, 64, 67, 69]
[]
```

See also: [`scale_notes`](lib-theory.md#scale-notes), [`degree`](lib-theory.md#degree).

## scale_notes

```text
scale_notes(root, name, octaves)
```

Returns the notes of a scale over a number of octaves, going up from the root. The root at the top is not in it.

Table: Parameters of scale_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `octaves` | number | How many octaves. |

Returns: a list of keys.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say scale_notes("A3", "MINOR", 1)
say len(scale_notes("C2", "MAJOR", 3))
```

```result
[57, 59, 60, 62, 64, 65, 67]
21
```

See also: [`scale_run`](lib-theory.md#scale-run), [`scale`](lib-theory.md#scale).

## in_scale

```text
in_scale(p, root, name)
```

Tells whether a key belongs to a scale, in any octave.

Table: Parameters of in_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number or string | The key, as a number or a name. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |

Returns: `true` or `false`.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say in_scale("F#4", "C4", "MAJOR")
say in_scale("F#2", "G4", "MAJOR")
```

```result
false
true
```

See also: [`snap`](lib-theory.md#snap), [`scale`](lib-theory.md#scale).

## snap

```text
snap(p, root, name)
```

Returns the key of a scale that is nearest to a key. When two are equally near, it is the lower one.

Table: Parameters of snap

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number or string | The key, as a number or a name. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |

Returns: a key number. A key that is in the scale is returned as it is.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say snap("F#4", "C4", "MAJOR")
let fixed = []
for key in [60, 63, 66]
  push(fixed, snap(key, "C4", "MAJOR"))
end
say fixed
```

```result
65
[60, 62, 65]
```

See also: [`in_scale`](lib-theory.md#in-scale), [`step_scale`](lib-theory.md#step-scale).

## chord_tones

```text
chord_tones(quality)
```

Returns the notes of a chord quality, in semitones from the root.

Table: Parameters of chord_tones

| Parameter | Type | Description |
| --- | --- | --- |
| `quality` | string | A quality, such as `"MAJ"`, `"MIN"` or `"7"`. Capital letters do not matter. `chord_qualities` lists them. |

Returns: a list that starts with 0. A ninth is 14, above the octave.

Errors: `Choose a chord quality the machine knows, such as MAJ, MIN or 7. Check X` when the name is not a quality.

```spl alone
use "theory"
say chord_tones("MIN9")
say chord_tones("sus4")
```

```result
[0, 3, 7, 10, 14]
[0, 5, 7]
```

See also: [`chord`](lib-theory.md#chord), [`chord_qualities`](lib-theory-tables.md#chord-qualities).

## chord_quality

```text
chord_quality(symbol)
```

Returns the quality that a chord symbol names after its root.

Table: Parameters of chord_quality

| Parameter | Type | Description |
| --- | --- | --- |
| `symbol` | string | The part of a chord symbol after the root, such as `"m7"`. Capital letters matter here. |

Returns: a string such as `"M7"`, or `none` when the symbol is not known. Empty text gives `"MAJ"`.

> **Note:** The quality `M7` is the minor seventh chord, written `m7`. The major seventh chord is `MAJ7`, written `maj7`.

```spl alone
use "theory"
say chord_quality("m7")
say chord_quality("")
say chord_quality("M7")
```

```result
M7
MAJ
none
```

See also: [`chord_symbol`](lib-theory.md#chord-symbol), [`chord_symbols`](lib-theory-tables.md#chord-symbols).

## chord

```text
chord(root, quality)
```

Returns the notes of a chord, from its root and its quality.

Table: Parameters of chord

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. The name needs its octave. |
| `quality` | string | A quality, such as `"MAJ7"`. Capital letters do not matter. |

Returns: a list of keys, lowest first.

Errors: `Choose a chord quality the machine knows, such as MAJ, MIN or 7. Check X` when the name is not a quality. It gives `Give the octave after the name, as in F#3 or Bb4. Check C` when the root has no octave.

```spl alone
use "theory"
say chord("C4", "MAJ7")
say chord(57, "min")
```

```result
[60, 64, 67, 71]
[57, 60, 64]
```

See also: [`triad`](lib-theory.md#triad), [`chord_symbol`](lib-theory.md#chord-symbol), [`invert`](lib-theory.md#invert), [`chord_tones`](lib-theory.md#chord-tones).

## pitch_class

```text
pitch_class(name)
```

Returns the pitch class of the name of a note without an octave.

Table: Parameters of pitch_class

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | A letter from A to G, then any number of `#` or `b`. Other characters after the letter are ignored, an octave included. |

Returns: a number from 0 to 11.

Errors: `Start with A to G, as in C or F#. Check H` when the first letter is not a note.

```spl alone
use "theory"
say pitch_class("F#")
say pitch_class("Bb")
say pitch_class("Cb")
```

```result
6
10
11
```

See also: [`pc`](lib-theory.md#pc), [`chord_symbol`](lib-theory.md#chord-symbol), [`pitch`](lib-pitch.md#pitch).

## chord_symbol

```text
chord_symbol(word)
```

Returns the root and the quality of a written chord symbol.

Table: Parameters of chord_symbol

| Parameter | Type | Description |
| --- | --- | --- |
| `word` | string | A chord symbol, such as `"Am7"` or `"Ebmaj7"`. The root can be a small letter. |

Returns: a map: `root` is a pitch class, `quality` is a quality or `none` when the symbol is not known, and `symbol` is the text after the root.

Errors: `Start with A to G, as in C or F#. Check H` when the root is not a note.

> **Note:** It does not read a slash bass such as `C/E`: the quality is then `none`.

```spl alone
use "theory"
let c = chord_symbol("Am7")
say c
say chord(48 + c.root, c.quality)
say chord_symbol("Cfoo").quality
```

```result
{root: 9, quality: "M7", symbol: "m7"}
[57, 60, 64, 67]
none
```

See also: [`chord`](lib-theory.md#chord), [`chord_quality`](lib-theory.md#chord-quality).

## triad

```text
triad(root, name, d)
```

Returns the chord of three notes on a degree of a scale. It takes every second note of the scale.

Table: Parameters of triad

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `d` | number | The degree of the lowest note, counted from 0. |

Returns: a list of 3 keys.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
for d in [0, 5, 3, 4]
  say triad("C4", "MAJOR", d)
end
```

```result
[60, 64, 67]
[69, 72, 76]
[65, 69, 72]
[67, 71, 74]
```

See also: [`seventh`](lib-theory.md#seventh), [`chord`](lib-theory.md#chord), [`numeral`](lib-theory.md#numeral).

## seventh

```text
seventh(root, name, d)
```

Returns the chord of four notes on a degree of a scale. It takes every second note of the scale.

Table: Parameters of seventh

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `d` | number | The degree of the lowest note, counted from 0. |

Returns: a list of 4 keys.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say seventh("C4", "MAJOR", 1)
say seventh("C4", "MAJOR", 4)
```

```result
[62, 65, 69, 72]
[67, 71, 74, 77]
```

See also: [`triad`](lib-theory.md#triad), [`chord`](lib-theory.md#chord).

## numeral

```text
numeral(name, d)
```

Returns the Roman numeral of a degree of a scale. Capital letters mean a major third, small letters a minor third, and `°` a diminished chord.

Table: Parameters of numeral

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. It needs seven notes. |
| `d` | number | The degree, counted from 0. Below 0 and above 6 it goes round. |

Returns: a string, such as `"V"` or `"vii°"`. An augmented chord has no sign of its own.

Errors: `Numerals need a scale of seven notes. Check BLUES` when the scale has another number of notes.

```spl alone
use "theory"
for d in range(7)
  say numeral("MAJOR", d)
end
```

```result
I
ii
iii
IV
V
vi
vii°
```

See also: [`numeral_root`](lib-theory.md#numeral-root), [`triad`](lib-theory.md#triad).

## numeral_root

```text
numeral_root(text, root, name)
```

Returns the root that a Roman numeral names in a key.

Table: Parameters of numeral_root

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | A numeral from `I` to `VII`. `b` or `#` before it moves the root by a semitone. Capital or small letters make no difference, and text after the numeral is ignored. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. It is the first degree. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. A scale that does not have seven notes counts as MAJOR. |

Returns: a key number.

Errors: `Write a numeral from I to VII, as in V, ii or bVII. Check X` when the text is not a numeral.

```spl alone
use "theory"
for n in ["I", "vi", "IV", "V"]
  say chord(numeral_root(n, "C4", "MAJOR"), n == "vi" ? "MIN" : "MAJ")
end
say numeral_root("bVII", "C4", "MAJOR")
```

```result
[60, 64, 67]
[69, 72, 76]
[65, 69, 72]
[67, 71, 74]
70
```

See also: [`numeral`](lib-theory.md#numeral), [`chord`](lib-theory.md#chord), [`degree`](lib-theory.md#degree).

## transpose

```text
transpose(x, semis)
```

Returns a note or a list of notes moved by semitones.

Table: Parameters of transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |
| `semis` | number | How far up. Below 0 it moves down. |

Returns: a key number, or a list of them when `x` is a list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say transpose(["C4", "E4", "G4"], 5)
say transpose("C4", -12)
say transpose([], 5)
```

```result
[65, 69, 72]
48
[]
```

See also: [`step_scale`](lib-theory.md#step-scale), [`transpose_notes`](lib-notes.md#transpose-notes).

## next_semitone

```text
next_semitone(x)
```

Returns a note or a chord one semitone higher.

Table: Parameters of next_semitone

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |

Returns: a key number, or a list of them when `x` is a list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say next_semitone("E4")
say next_semitone([60, 64, 67])
```

```result
65
[61, 65, 68]
```

See also: [`prev_semitone`](lib-theory.md#prev-semitone), [`transpose`](lib-music.md#transpose).

## prev_semitone

```text
prev_semitone(x)
```

Returns a note or a chord one semitone lower.

Table: Parameters of prev_semitone

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |

Returns: a key number, or a list of them when `x` is a list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say prev_semitone("F4")
say prev_semitone([60, 64, 67])
```

```result
64
[59, 63, 66]
```

See also: [`next_semitone`](lib-theory.md#next-semitone), [`transpose`](lib-music.md#transpose).

## next_fifth

```text
next_fifth(x)
```

Returns a note or a chord one step clockwise on the circle of fifths. The root stays between the same two Cs, so it goes up a fifth or down a fourth.

Table: Parameters of next_fifth

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. A chord moves as a whole, by the step of its first note. |

Returns: a key number, or a list of them when `x` is a list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say next_fifth("C4")
say next_fifth("G4")
say next_fifth([60, 64, 67])
```

```result
67
62
[67, 71, 74]
```

See also: [`prev_fifth`](lib-theory.md#prev-fifth), [`fifths_walk`](lib-theory.md#fifths-walk), [`next_chord`](lib-theory.md#next-chord).

## prev_fifth

```text
prev_fifth(x)
```

Returns a note or a chord one step back on the circle of fifths. The root stays between the same two Cs, so it goes up a fourth or down a fifth.

Table: Parameters of prev_fifth

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. A chord moves as a whole, by the step of its first note. |

Returns: a key number, or a list of them when `x` is a list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say prev_fifth("C4")
say prev_fifth("G4")
say prev_fifth([60, 64, 67])
```

```result
65
60
[65, 69, 72]
```

See also: [`next_fifth`](lib-theory.md#next-fifth), [`fifths_walk`](lib-theory.md#fifths-walk), [`next_chord`](lib-theory.md#next-chord).

## fifths_walk

```text
fifths_walk(root, count)
```

Returns notes that follow the circle of fifths, all in the octave of the first.

Table: Parameters of fifths_walk

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. It is the first note of the result. |
| `count` | number | How many notes. Above 0 the walk goes clockwise, and below 0 the other way. |

Returns: a list of keys. With 0 it is empty.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say map(fifths_walk("C4", 7), notename)
say map(fifths_walk("C4", -4), notename)
```

```result
["c4", "g4", "d4", "a4", "e4", "b4", "f#4"]
["c4", "f4", "a#4", "d#4"]
```

See also: [`next_fifth`](lib-theory.md#next-fifth), [`prev_fifth`](lib-theory.md#prev-fifth).

## step_scale

```text
step_scale(x, root, name, steps)
```

Returns a note or a chord moved by steps of a scale. A key outside the scale goes to the nearest one in it first.

Table: Parameters of step_scale

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |
| `steps` | number | How many steps of the scale, a whole number. Below 0 it moves down. |

Returns: a key number, or a list of them when `x` is a list.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say step_scale("E4", "C4", "MAJOR", 2)
say step_scale([60, 64, 67], "C4", "MAJOR", 1)
say step_scale("C#4", "C4", "MAJOR", 0)
```

```result
67
[62, 65, 69]
60
```

See also: [`next_scale_step`](lib-theory.md#next-scale-step), [`degree`](lib-theory.md#degree), [`snap`](lib-theory.md#snap).

## next_scale_step

```text
next_scale_step(x, root, name)
```

Returns a note or a chord one step higher in a scale.

Table: Parameters of next_scale_step

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |

Returns: a key number, or a list of them when `x` is a list.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say next_scale_step("E4", "C4", "MAJOR")
say next_scale_step([60, 64, 67], "C4", "MAJOR")
```

```result
65
[62, 65, 69]
```

See also: [`prev_scale_step`](lib-theory.md#prev-scale-step), [`step_scale`](lib-theory.md#step-scale).

## prev_scale_step

```text
prev_scale_step(x, root, name)
```

Returns a note or a chord one step lower in a scale.

Table: Parameters of prev_scale_step

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number, string or list | A key number, the name of a note, or a list of them. |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `name` | string or list | A scale, such as `"MAJOR"` or `"dorian"`. A list of semitones from the root works too. |

Returns: a key number, or a list of them when `x` is a list.

Errors: `Choose a scale the machine knows, such as MAJOR, MINOR or DORIAN. Check X` when the name is not a scale.

```spl alone
use "theory"
say prev_scale_step("C4", "C4", "MAJOR")
say prev_scale_step([60, 64, 67], "C4", "MAJOR")
```

```result
59
[59, 62, 65]
```

See also: [`next_scale_step`](lib-theory.md#next-scale-step), [`step_scale`](lib-theory.md#step-scale).

## invert

```text
invert(notes, n)
```

Returns an inversion of a chord. It moves the lowest note up an octave, or the highest note down.

Table: Parameters of invert

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |
| `n` | number | How many times, a whole number. Above 0 it moves the lowest note up, and below 0 the highest note down. |

Returns: a list of key numbers, lowest first. A value that is not a list gives an empty list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say invert([60, 64, 67], 1)
say invert([60, 64, 67], -1)
say invert([60, 64, 67], 3)
```

```result
[64, 67, 72]
[55, 60, 64]
[72, 76, 79]
```

See also: [`voice_lead`](lib-theory.md#voice-lead), [`chord`](lib-theory.md#chord), [`next_chord`](lib-theory.md#next-chord).

## voice_lead

```text
voice_lead(from_notes, to_notes)
```

Returns a chord in the position nearest to another chord, so that the voices move little. It puts each note in the octave closest to the mean of the first chord.

Table: Parameters of voice_lead

| Parameter | Type | Description |
| --- | --- | --- |
| `from_notes` | list | The chord to start from. When it is empty, the mean is 60. |
| `to_notes` | list | The chord to move to, in any octave. |

Returns: a list of key numbers, lowest first. An empty second chord gives an empty list.

Errors: the errors of `pitch`, when a name is not a note.

> **Note:** It does not compare every possible position, so another one can be closer still.

```spl alone
use "theory"
let c = chord("C4", "MAJ")
say voice_lead(c, chord("F4", "MAJ"))
say voice_lead(c, chord("G5", "7"))
say voice_lead(c, [])
```

```result
[60, 65, 69]
[59, 62, 65, 67]
[]
```

See also: [`invert`](lib-theory.md#invert), [`next_chord`](lib-theory.md#next-chord).

## parallel

```text
parallel(notes)
```

Returns the minor chord on the root of a major chord, or the major chord on the root of a minor chord. The third moves by one semitone.

Table: Parameters of parallel

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |

Returns: a list of 3 keys near the first chord. A chord that holds no major or minor triad is returned as it is.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say parallel([60, 64, 67])
say parallel([60, 63, 67])
say parallel([60, 63, 66])
```

```result
[60, 63, 67]
[60, 64, 67]
[60, 63, 66]
```

See also: [`relative`](lib-theory.md#relative), [`leading_tone`](lib-theory.md#leading-tone), [`next_chord`](lib-theory.md#next-chord).

## relative

```text
relative(notes)
```

Returns the relative minor of a major chord, or the relative major of a minor chord. C major and A minor lead to each other.

Table: Parameters of relative

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |

Returns: a list of 3 keys near the first chord. A chord that holds no major or minor triad is returned as it is.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say relative([60, 64, 67])
say chord_name(relative([60, 64, 67]))
```

```result
[60, 64, 69]
Am
```

See also: [`parallel`](lib-theory.md#parallel), [`leading_tone`](lib-theory.md#leading-tone), [`next_chord`](lib-theory.md#next-chord).

## leading_tone

```text
leading_tone(notes)
```

Returns the chord that shares two notes with a triad when the third note moves by a semitone. C major and E minor lead to each other, and so do A minor and F major.

Table: Parameters of leading_tone

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |

Returns: a list of 3 keys near the first chord. A chord that holds no major or minor triad is returned as it is.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say leading_tone([60, 64, 67])
say chord_name(leading_tone([57, 60, 64]))
```

```result
[59, 64, 67]
F
```

See also: [`parallel`](lib-theory.md#parallel), [`relative`](lib-theory.md#relative), [`next_chord`](lib-theory.md#next-chord).

## tritone_sub

```text
tritone_sub(notes)
```

Returns the same kind of chord with its root a tritone away, which is 6 semitones. Jazz uses it in place of a dominant seventh chord.

Table: Parameters of tritone_sub

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. The first one is taken as the root. |

Returns: a list of key numbers near the first chord, lowest first. An empty list gives an empty list.

Errors: the errors of `pitch`, when a name is not a note.

```spl alone
use "theory"
say tritone_sub(chord("G4", "7"))
say tritone_sub([])
```

```result
[68, 71, 73, 77]
[]
```

See also: [`next_chord`](lib-theory.md#next-chord), [`voice_lead`](lib-theory.md#voice-lead).

## chord_name

```text
chord_name(notes)
```

Returns a short name for a major or minor chord, in any inversion.

Table: Parameters of chord_name

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |

Returns: a string, such as `"C"` or `"Cm"`.

> **Note:** It finds only major and minor triads. For another chord it returns the name of the first note, and for an empty list `"C"`. A seventh is not shown.

```spl alone
use "theory"
say chord_name([64, 67, 72])
say chord_name(["A3", "C4", "E4"])
say chord_name([60, 63, 66])
```

```result
C
Am
C
```

See also: [`chord_symbol`](lib-theory.md#chord-symbol), [`chord`](lib-theory.md#chord).

## next_chord

```text
next_chord(notes, move)
```

Returns the chord that a named move leads to.

Table: Parameters of next_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The keys of the chord. Names such as `"C4"` work too. |
| `move` | string | The move: `"fifth"`, `"fourth"`, `"fifth_raw"`, `"fourth_raw"`, `"semitone_up"`, `"semitone_down"`, `"P"` for parallel, `"R"` for relative, `"L"` for leading tone, `"tritone"`, `"invert"` or `"inv_down"`. Capital letters do not matter. |

Returns: a list of key numbers. A move that is not in the list returns the chord as it is, with no error.

Errors: the errors of `pitch`, when a name is not a note.

> **Note:** The moves `"fifth"` and `"fourth"` keep the voices near. The ones with `_raw` move the chord as a whole.

```spl alone
use "theory"
let c = chord("C4", "MAJ")
for move in ["fifth", "fourth", "R", "invert"]
  say move + " " + str(next_chord(c, move))
end
```

```result
fifth [59, 62, 67]
fourth [60, 65, 69]
R [60, 64, 69]
invert [64, 67, 72]
```

See also: [`voice_lead`](lib-theory.md#voice-lead), [`parallel`](lib-theory.md#parallel), [`relative`](lib-theory.md#relative), [`leading_tone`](lib-theory.md#leading-tone).

## Inside the library

This function serves the others. A script has no need to call it.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_triad_info(notes)` | Returns the root and the kind of a triad, for the functions on this page: a map with `root`, a pitch class, and `kind`, which is `"MAJ"`, `"MIN"` or `"OTHER"`. |

```spl alone
use "theory"
say _triad_info([64, 67, 72])
```

```result
{root: 0, kind: "MAJ"}
```

## Related topics

- [Chords and voices](../chords.md)
- [Notes and the note editor](../notes.md)
- [Two tunes at once](../counterpoint.md)
