# The music library

<!-- reference -->

The `music` library makes melodies as values: a pitch and an exact duration for each note. It places them on the steps of a pattern when they are ready.

```text
use "music"
```

It brings in [`pitch`](lib-pitch.md), [`rhythm`](lib-rhythm.md), and their functions work too.

A phrase is a list of maps, each with a `pitch` and a `duration`. The duration is a fraction of a beat, so triplets stay exact until `score` makes notes of the phrase. No function here changes the song or the values it is given. The library `theory` has a `transpose` too: when a script uses both, it runs the one from the later `use` line.

Table: Functions of music

| Function | What it does |
| --- | --- |
| [`firstpitch`](#firstpitch) | Returns the key of the earliest note in a list. |
| [`pitches`](#pitches) | Returns keys at given distances from a root. |
| [`transpose`](#transpose) | Returns a list of keys moved up or down by semitones. |
| [`pulse`](#pulse) | Returns notes at equal distances, one for each key of a list. |
| [`beats`](#beats) | Returns a duration in beats as a fraction in its lowest terms. |
| [`plusbeats`](#plusbeats) | Returns the sum of two durations. |
| [`melody`](#melody) | Returns a phrase from a list of keys and a list of durations. |
| [`stretch`](#stretch) | Returns a phrase played slower or faster. |
| [`score`](#score) | Returns the notes of a phrase on the steps of a pattern. |

## firstpitch

```text
firstpitch(notes, fallback)
```

Returns the key of the earliest note in a list. When two notes start together, it is the one that comes first in the list.

Table: Parameters of firstpitch

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | Notes, each with `s`, the step, and `n`, the key. |
| `fallback` | any value | What to return when the list is empty. |

Returns: a key number, or `fallback`.

```spl alone
use "music"
say firstpitch([{s: 4, n: 60}, {s: 0, n: 64}, {s: 0, n: 67}], 36)
say firstpitch([], 36)
```

```result
64
36
```

See also: [`pitches`](lib-music.md#pitches), [`notes_between`](lib-notes.md#notes-between).

## pitches

```text
pitches(root, offsets)
```

Returns keys at given distances from a root.

Table: Parameters of pitches

| Parameter | Type | Description |
| --- | --- | --- |
| `root` | number or string | The root, as a key number or a name such as `"C4"`. |
| `offsets` | list | The distances from the root in semitones. They can be below 0. |

Returns: a list of key numbers, in the order of the distances.

Errors: the errors of `pitch`, when the name of the root is not a note.

```spl alone
use "music"
say pitches("C4", [0, 4, 7])
say pitches(60, [0, -5, 12])
say pitches("C4", [])
```

```result
[60, 64, 67]
[60, 55, 72]
[]
```

See also: [`chord`](lib-theory.md#chord), [`transpose`](lib-music.md#transpose).

## transpose

```text
transpose(line, semitones)
```

Returns a list of keys moved up or down by semitones.

Table: Parameters of transpose

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | list | Key numbers. Names of notes do not work here. |
| `semitones` | number | How far up. Below 0 it moves down. |

Returns: a new list.

Errors: `+ WANTS NUMBERS` when an item is `none`, which is a rest.

> **Note:** A name such as `"C4"` is not moved: the number is written after it. Use `transpose` of the library `theory` for names.

```spl alone
use "music"
say transpose([60, 64, 67], 5)
say transpose([60, 64, 67], -12)
```

```result
[65, 69, 72]
[48, 52, 55]
```

See also: [`transpose`](lib-theory.md#transpose), [`pitches`](lib-music.md#pitches).

## pulse

```text
pulse(line, start, spacing, duration, velocity)
```

Returns notes at equal distances, one for each key of a list.

Table: Parameters of pulse

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | list | Key numbers, in the order in which they play. |
| `start` | number | The step of the first note, counted from 0. |
| `spacing` | number | The steps from one note to the next. |
| `duration` | number | The length of each note in steps. |
| `velocity` | number | The velocity of each note, from 1 to 127. |

Returns: a list of notes for `note.add`.

```spl alone
use "music"
track.select track=2
note.add notes=pulse(pitches("A3", [0, 3, 7, 12]), 0, 4, 2, 96)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 4
```

See also: [`score`](lib-music.md#score), [`pitches`](lib-music.md#pitches), [`note.add`](cmd-pattern.md#note-add).

## beats

```text
beats(count, parts)
```

Returns a duration in beats as a fraction in its lowest terms. It is `fraction` of the library `rhythm` under another name.

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `count` | number | How many parts, a whole number, 0 or more. |
| `parts` | number | How many parts make a beat, a whole number, 1 or more. |

Returns: a map with `count` and `parts`.

Errors: `Use whole numbers of beat parts and a positive denominator.` when a value is not whole, `count` is below 0 or `parts` is below 1.

```spl alone
use "music"
say beats(2, 4)
say beats(1, 3)
```

```result
{count: 1, parts: 2}
{count: 1, parts: 3}
```

See also: [`plusbeats`](lib-music.md#plusbeats), [`melody`](lib-music.md#melody), [`fraction`](lib-rhythm.md#fraction).

## plusbeats

```text
plusbeats(a, b)
```

Returns the sum of two durations. It is `fraction_add` of the library `rhythm` under another name.

Table: Parameters of plusbeats

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | map | A duration in beats, with `count` and `parts`. |
| `b` | map | A duration in beats, with `count` and `parts`. |

Returns: a map with `count` and `parts`.

Errors: the errors of `beats`, when a value is not whole.

```spl alone
use "music"
say plusbeats(beats(1, 3), beats(1, 6))
```

```result
{count: 1, parts: 2}
```

See also: [`beats`](lib-euro-sequence.md#beats), [`fraction_add`](lib-rhythm.md#fraction-add).

## melody

```text
melody(line, lengths)
```

Returns a phrase from a list of keys and a list of durations.

Table: Parameters of melody

| Parameter | Type | Description |
| --- | --- | --- |
| `line` | list | A key number for each note, or `none` for a rest. |
| `lengths` | list | A duration for each note or rest, as `beats` returns it. |

Returns: a phrase: a list of maps with `pitch` and `duration`.

Errors: `Give each note or rest one duration.` when the two lists are not equally long. It gives `A note or rest needs a positive duration.` when a duration is 0.

```spl alone
use "music"
let quarter = beats(1, 1)
let eighth = beats(1, 2)
for x in melody([60, none, 64], [quarter, eighth, eighth])
  say x
end
```

```result
{pitch: 60, duration: {count: 1, parts: 1}}
{pitch: none, duration: {count: 1, parts: 2}}
{pitch: 64, duration: {count: 1, parts: 2}}
```

See also: [`score`](lib-music.md#score), [`stretch`](lib-music.md#stretch), [`beats`](lib-euro-sequence.md#beats).

## stretch

```text
stretch(phrase, count, parts)
```

Returns a phrase played slower or faster. Each duration is multiplied by a fraction.

Table: Parameters of stretch

| Parameter | Type | Description |
| --- | --- | --- |
| `phrase` | list | A phrase, as `melody` returns it. |
| `count` | number | The upper number of the fraction, a whole number above 0. |
| `parts` | number | The lower number of the fraction, a whole number above 0. With 2 and 1 the phrase is twice as long. |

Returns: a new phrase.

Errors: `Use a positive time scale.` when `count` is 0. It gives `Use whole numbers of beat parts and a positive denominator.` when a number is not whole, or `parts` is below 1.

```spl alone
use "music"
let tune = melody([60, 64], [beats(1, 1), beats(1, 2)])
for x in stretch(tune, 3, 2)
  say x.duration
end
```

```result
{count: 3, parts: 2}
{count: 3, parts: 4}
```

See also: [`melody`](lib-music.md#melody), [`score`](lib-music.md#score).

## score

```text
score(phrase, start, velocity)
```

Returns the notes of a phrase on the steps of a pattern. A note that does not fall on a step goes to the nearest one, with the difference kept in `o`.

Table: Parameters of score

| Parameter | Type | Description |
| --- | --- | --- |
| `phrase` | list | A phrase, as `melody` returns it. |
| `start` | map | Where the phrase starts, in beats from the start of the pattern. |
| `velocity` | number | The velocity of every note, a whole number from 1 to 127. |

Returns: a list of notes for `note.add`. `o` is the distance from the step in hundredths of a step, and each length is rounded to whole steps, 1 or more. Rests give no note.

Errors: `Use a velocity from 1 to 127.` when the velocity is out of range or not whole. It gives `Use a pitch from 0 to 127 and a start within the pattern grid.` when a key is out of range, or a note starts after step 255.

```spl alone
use "music"
let third = beats(1, 3)
let triplet = melody([60, 64, 67], [third, third, third])
track.select track=2
note.add notes=score(triplet, beats(0, 1), 96)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`melody`](lib-music.md#melody), [`pulse`](lib-music.md#pulse), [`note.add`](cmd-pattern.md#note-add).

## Related topics

- [The score](../score.md)
- [Notes and the note editor](../notes.md)
- [Rhythm from numbers](../rhythm.md)
