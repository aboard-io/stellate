# The writing library

<!-- reference -->

The courses' words for writing parts (ui/spl/courses/harmony.spl, bass.spl, drums.spl): four voices on two tracks,.

```text
use "writing"
```

It brings in [`course`](lib-course.md), [`notes`](lib-notes.md), [`theory`](lib-theory.md), and their functions work too.

Table: Functions of writing

| Function | What it does |
| --- | --- |
| [`fresh`](#fresh) | Track T's shown pattern emptied and made 4 bars. |
| [`wordlen`](#wordlen) | A word's length in steps: c4 a unit (UNIT steps), c4/2 half a unit, c4@3 three units (notes' parse_line). |
| [`wordnotes`](#wordnotes) | A word's notes: c3,e4,g4,c5 (bass to soprano), its length taken off. |
| [`chorale`](#chorale) | Four voices on two tracks, as a keyboard score's two staves: a word a chord, bass, tenor, alto, soprano (c3,e4,g4,c5), a unit long (UNIT steps; /2 and *2 as voice() reads them, ~ a rest). |
| [`quality`](#quality) | A chord's quality from its symbol after the root: "" major, m minor, 7, maj7, m7, dim (any of theory's chord_symbols; one it lacks is major): [its place in the machine's qualities, its intervals]. |
| [`changes`](#changes) | Chords a bar each, by their names (c am f g, dm7 g7 cmaj7, eb bbm), struck on track T from the octave above C3, and made the song's first chord sequence, so the CHORDS page and the bass's check read the same changes. |
| [`bassline`](#bassline) | A bass line on track T: a word a note, a unit long (/2, *3 and ~ as voice() reads them), ! |
| [`groove`](#groove) | A drum groove on track T from lines, a line a pad (K KICK, S SNARE, C CLAP, H HAT, O OPEN, T TOM, R RIM, B BELL), a character a step: X loud and accented, x a hit, s soft, g a ghost, l soft and late (pushed 30% of a step: swung by hand), r a roll (the hit repeated three times in its step), . |

## fresh

```text
fresh(t)
```

Track T's shown pattern emptied and made 4 bars.

Table: Parameters of fresh

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |

## wordlen

```text
wordlen(w, unit)
```

A word's length in steps: c4 a unit (UNIT steps), c4/2 half a unit, c4@3 three units (notes' parse_line).

Table: Parameters of wordlen

| Parameter | Type | Description |
| --- | --- | --- |
| `w` |  |  |
| `unit` |  |  |

## wordnotes

```text
wordnotes(w)
```

A word's notes: c3,e4,g4,c5 (bass to soprano), its length taken off.

Table: Parameters of wordnotes

| Parameter | Type | Description |
| --- | --- | --- |
| `w` |  |  |

## chorale

```text
chorale(lo, hi, text, unit)
```

Four voices on two tracks, as a keyboard score's two staves: a word a chord, bass, tenor, alto, soprano (c3,e4,g4,c5), a unit long (UNIT steps; /2 and *2 as voice() reads them, ~ a rest). The bass and tenor on track LO, the alto and soprano on HI.

Table: Parameters of chorale

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` |  |  |
| `hi` |  |  |
| `text` |  |  |
| `unit` |  |  |

## quality

```text
quality(rest)
```

A chord's quality from its symbol after the root: "" major, m minor, 7, maj7, m7, dim (any of theory's chord_symbols; one it lacks is major): [its place in the machine's qualities, its intervals].

Table: Parameters of quality

| Parameter | Type | Description |
| --- | --- | --- |
| `rest` |  |  |

## changes

```text
changes(t, text)
```

Chords a bar each, by their names (c am f g, dm7 g7 cmaj7, eb bbm), struck on track T from the octave above C3, and made the song's first chord sequence, so the CHORDS page and the bass's check read the same changes.

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `text` |  |  |

## bassline

```text
bassline(t, text, unit)
```

A bass line on track T: a word a note, a unit long (/2, *3 and ~ as voice() reads them), ! after a note accents it, ^ slides into it from the note before.

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `text` |  |  |
| `unit` |  |  |

## groove

```text
groove(t, lines)
```

A drum groove on track T from lines, a line a pad (K KICK, S SNARE, C CLAP, H HAT, O OPEN, T TOM, R RIM, B BELL), a character a step: X loud and accented, x a hit, s soft, g a ghost, l soft and late (pushed 30% of a step: swung by hand), r a roll (the hit repeated three times in its step), . nothing (| between bars, for the eye). A line shorter than four bars is played again until they are full.

Table: Parameters of groove

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `lines` |  |  |
