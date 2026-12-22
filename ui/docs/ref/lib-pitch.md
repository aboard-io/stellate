# The pitch library

<!-- reference -->

The `pitch` library reads the names of notes. It turns a name such as "F#3" into a key number and back, and names the interval between two notes.

```text
use "pitch"
```

It brings in [`intervals`](lib-intervals.md), and their functions work too.

A key number is a whole number from 0 to 127. Middle C is `C4`, key 60. One semitone is 1. An error from a function of a library ends with the place in the library, as in `(IN PITCH, LINE 9)`.

Table: Functions of pitch

| Function | What it does |
| --- | --- |
| [`spelling`](#spelling) | Returns the key of a note and its place on the staff. |
| [`pitch`](#pitch) | Returns the key number of a note from its name. |
| [`interval`](#interval) | Returns the interval from one note to another, with its name. |
| [`notename`](#notename) | Returns the name of a key as a phrase line writes it, in small letters. |

## spelling

```text
spelling(word)
```

Returns the key of a note and its place on the staff. Two names for the same key, such as "C#4" and "Db4", have different places.

Table: Parameters of spelling

| Parameter | Type | Description |
| --- | --- | --- |
| `word` | string | The name of a note: a letter from A to G, then `#` or `b` if there is one, then the octave from -1 to 9. Capital letters do not matter. |

Returns: a map: `key` is the key number, and `staff` counts the letters from C-1, which is 0, so that C4 is 35.

Errors: `Start with A to G, as in C4. Check H4` when the first letter is not a note, or when the value is a number. It gives `Give the octave after the name, as in F#3 or Bb4. Check C` when the octave is missing or wrong. It gives `Choose a key from C-1 to G9. Check G#9` when the key is not from 0 to 127.

```spl alone
use "pitch"
say spelling("C#4")
say spelling("Db4")
```

```result
{key: 61, staff: 35}
{key: 61, staff: 36}
```

See also: [`pitch`](lib-pitch.md#pitch), [`interval`](lib-pitch.md#interval).

## pitch

```text
pitch(word)
```

Returns the key number of a note from its name.

Table: Parameters of pitch

| Parameter | Type | Description |
| --- | --- | --- |
| `word` | string | The name of a note: a letter from A to G, then `#` or `b` if there is one, then the octave from -1 to 9. Capital letters do not matter. |

Returns: a whole number from 0 to 127.

Errors: `Start with A to G, as in C4. Check H4` when the first letter is not a note, or when the value is a number. It gives `Give the octave after the name, as in F#3 or Bb4. Check C` when the octave is missing or wrong. It gives `Choose a key from C-1 to G9. Check G#9` when the key is not from 0 to 127.

> **Note:** It takes one `#` or `b`, not two. For a name without an octave, use `pitch_class` of the library `theory`.

```spl alone
use "pitch"
say pitch("C4")
say pitch("f#3")
say pitch("Db4") == pitch("C#4")
```

```result
60
54
true
```

See also: [`notename`](lib-pitch.md#notename), [`pitch_class`](lib-theory.md#pitch-class), [`note_number`](lib-theory.md#note-number).

## interval

```text
interval(first, second)
```

Returns the interval from one note to another, with its name. The name follows the letters: C to F# is an augmented fourth, and C to Gb is a diminished fifth.

Table: Parameters of interval

| Parameter | Type | Description |
| --- | --- | --- |
| `first` | string | The name of a note: a letter from A to G, then `#` or `b` if there is one, then the octave from -1 to 9. Capital letters do not matter. |
| `second` | string | The name of the note it goes to, written the same way. |

Returns: a map: `keys` holds the two key numbers, and `semitones` the distance, below 0 when the second note is lower. In it, `number` counts the letters (a third is 3), `quality` is a word such as `"minor"`, and `name` is the whole name.

Errors: `Start with A to G, as in C4. Check H4` when the first letter is not a note, or when the value is a number. It gives `Give the octave after the name, as in F#3 or Bb4. Check C` when the octave is missing or wrong. It gives `Choose a key from C-1 to G9. Check G#9` when the key is not from 0 to 127.

```spl alone
use "pitch"
say interval("C4", "F#4").name
say interval("C4", "Gb4").name
say interval("G4", "C4").semitones
say interval("C4", "C4").name
```

```result
augmented fourth
diminished fifth
-7
perfect unison
```

See also: [`tonalquality`](lib-intervals.md#tonalquality), [`spelling`](lib-pitch.md#spelling).

## notename

```text
notename(n)
```

Returns the name of a key as a phrase line writes it, in small letters. A black key is always named with `#`.

Table: Parameters of notename

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | A key number, a whole number from 0 to 127. |

Returns: a string, such as `"c4"` for 60 and `"c#4"` for 61.

Errors: `Give a whole key number from 0 to 127.` when the value is not a number, is not whole or is out of range.

```spl alone
use "pitch"
say notename(60)
say notename(61)
say join(map([57, 60, 64], notename), " ")
```

```result
c4
c#4
a3 c4 e4
```

See also: [`pitch`](lib-pitch.md#pitch), [`spelling`](lib-pitch.md#spelling).

## Related topics

- [Notes and the note editor](../notes.md)
- [Chords and voices](../chords.md)
- [Notation in strings](../spl-notation.md)
