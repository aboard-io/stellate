# The writing library

<!-- reference -->

The `writing` library writes parts from short lines of text: chords by name, a bass, a chorale in four voices, and drums. Each function replaces the pattern that a track shows and makes it 64 steps long.

```text
use "writing"
```

It brings in [`course`](lib-course.md), [`notes`](lib-notes.md), [`theory`](lib-theory.md), and their functions work too.

Table: Functions of writing

| Function | What it does |
| --- | --- |
| [`fresh`](#fresh) | Selects a track, empties the pattern it shows and makes it 64 steps long. |
| [`wordlen`](#wordlen) | Returns the length of a written note in steps, from the `/` and the `@` at its end. |
| [`wordnotes`](#wordnotes) | Returns the note names in a word, without the length at its end. |
| [`chorale`](#chorale) | Writes chords in four voices on two tracks. |
| [`quality`](#quality) | Returns the quality that the end of a chord name stands for. |
| [`changes`](#changes) | Writes chords on a track, one for each bar, and makes them the first chord sequence of the song. |
| [`bassline`](#bassline) | Writes a bass line on a track. |
| [`groove`](#groove) | Writes a drum part on a track from lines of text. |

## fresh

```text
fresh(t)
```

Selects a track, empties the pattern it shows and makes it 64 steps long.

Table: Parameters of fresh

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |

Returns: `none`.

Errors: track.select REFUSED for a track that is not there.

```spl alone
use "writing"
fresh(1)
note.add notes=[{s: 0, n: 36, l: 16, v: 100}]
```

```result
song.tracks[1].patterns[0].notes length: was 0, now 1
```

See also: [`bassline`](lib-genres.md#bassline), [`silence`](lib-course.md#silence).

## wordlen

```text
wordlen(w, unit)
```

Returns the length of a written note in steps, from the `/` and the `@` at its end.

Table: Parameters of wordlen

| Parameter | Type | Description |
| --- | --- | --- |
| `w` | string | The word, such as `"c4/2"`. |
| `unit` | number | The length of a plain note in steps. |

Returns: a number, 1 or more.

```spl alone
use "writing"
say wordlen("c4", 8)
say wordlen("c4/2", 8)
say wordlen("c4@3", 8)
```

```result
8
4
24
```

See also: [`wordnotes`](lib-writing.md#wordnotes), [`chorale`](lib-writing.md#chorale).

## wordnotes

```text
wordnotes(w)
```

Returns the note names in a word, without the length at its end.

Table: Parameters of wordnotes

| Parameter | Type | Description |
| --- | --- | --- |
| `w` | string | The word, with commas between the notes of a chord. |

Returns: a list of strings.

```spl alone
use "writing"
say wordnotes("c3,e4,g4,c5/2")
```

```result
["c3", "e4", "g4", "c5"]
```

See also: [`wordlen`](lib-writing.md#wordlen), [`chorale`](lib-writing.md#chorale).

## chorale

```text
chorale(lo, hi, text, unit)
```

Writes chords in four voices on two tracks. The first two notes of each word go to the lower track, and the rest to the upper one.

Table: Parameters of chorale

| Parameter | Type | Description |
| --- | --- | --- |
| `lo` | number | The track of the bass and tenor, counted from 0. |
| `hi` | number | The track of the alto and soprano, counted from 0. |
| `text` | string | A word for each chord, its notes from low to high with commas between them. |
| `unit` | number | The length of a plain chord in steps. |

Returns: `none`.

```spl alone
use "writing"
chorale(2, 3, "c3,g3,e4,c5 f3,a3,f4,c5 g3,b3,d4,g4 c3,g3,e4,c5", 16)
```

```result
song.tracks[2].patterns[0].len: was 16, now 64
song.tracks[2].patterns[0].notes length: was 0, now 8
song.tracks[3].patterns[0].len: was 16, now 64
song.tracks[3].patterns[0].notes length: was 0, now 8
```

See also: [`changes`](lib-genres.md#changes), [`voice`](lib-course.md#voice), [`voice_lead`](lib-theory.md#voice-lead).

## quality

```text
quality(rest)
```

Returns the quality that the end of a chord name stands for.

Table: Parameters of quality

| Parameter | Type | Description |
| --- | --- | --- |
| `rest` | string | What follows the root, such as `"m7"`. An empty string is a major chord. |

Returns: a list of two: the number of the quality, as `chord.q` takes it, and its notes in semitones above the root. An ending that is not known counts as major.

```spl alone
use "writing"
say quality("m7")
say quality("")
say quality("nothing")
```

```result
[4, [0, 3, 7, 10]]
[0, [0, 4, 7]]
[0, [0, 4, 7]]
```

See also: [`changes`](lib-genres.md#changes), [`chord.q`](cmd-chord.md#chord-q).

## changes

```text
changes(t, text)
```

Writes chords on a track, one for each bar, and makes them the first chord sequence of the song.

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `text` | string | Chord names with spaces between them, such as `"Cm Ab Eb Bb"`. A small letter for the root works too. |

Returns: `none`.

> **Note:** The chords last 16 steps each. Their root lies between the keys 48 and 59.

```spl alone
use "writing"
changes(2, "Cm Ab Eb Bb")
say song.prog.text
```

```result
Cm Ab Eb Bb
```

See also: [`quality`](lib-writing.md#quality), [`bassline`](lib-genres.md#bassline), [`prog.chords`](cmd-chord.md#prog-chords).

## bassline

```text
bassline(t, text, unit)
```

Writes a bass line on a track.

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `text` | string | Note names with spaces between them. A `~` is a rest, `/2` halves a note, and `@2` makes it twice as long. Put `!` after a note for an accent and `^` for a slide into it. |
| `unit` | number | The length of a plain note in steps, 4 for a beat. |

Returns: `none`.

Errors: track.select REFUSED for a track that is not there.

```spl alone
use "writing"
bassline(1, "c2! ~ c2^ eb2/2 f2/2", 4)
for note in song.tracks[1].patterns[0].notes
  say {s: note.s, n: note.n, a: note.a, g: note.g}
end
```

```result
{s: 0, n: 36, a: 1, g: 0}
{s: 8, n: 36, a: 0, g: 1}
{s: 12, n: 39, a: 0, g: 0}
{s: 14, n: 41, a: 0, g: 0}
```

See also: [`groove`](lib-presets.md#groove), [`changes`](lib-genres.md#changes), [`bassline`](lib-songs.md#bassline).

## groove

```text
groove(t, lines)
```

Writes a drum part on a track from lines of text. A line shorter than four bars repeats until they are full.

Table: Parameters of groove

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `lines` | map | A line for each pad by its letter: K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell. Each character is a step, and any that is not in the notes below is a rest. |

Returns: `none`.

> **Note:** `X` is a hit with an accent, at velocity 120, and `x` a plain one at 96.

> **Note:** `s` is a soft hit at 64, and `g` a ghost note at 36.

> **Note:** `l` is a soft hit that comes late, and `r` is a roll of three.

```spl alone
use "writing"
groove(0, {K: "x...x...x...x...", S: "....X..g....X..g", H: "l.x.l.x.l.x.l.xr"})
```

```result
song.tracks[0].patterns[0].len: was 16, now 64
song.tracks[0].patterns[0].notes length: was 0, now 68
```

See also: [`drum_grid`](lib-notes.md#drum-grid), [`beat`](lib-songs.md#beat), [`bassline`](lib-genres.md#bassline).

## Related topics

- [Chords and voices](../chords.md)
- [Rhythm from numbers](../rhythm.md)
- [Two tunes at once](../counterpoint.md)
