# Notation in strings

<!-- language -->

SPL has no literals for music. Notes, chords, rhythms and words to be sung are written in strings, and each function or command reads its own form. This chapter gives the grammar of every form, with the library, command or console word that reads it.

## Which reader takes which form

Table: Forms of musical text

| Form | Example | Read by |
| --- | --- | --- |
| [Note name](#note-names) | `"F#3"` | `pitch` of [`pitch`](ref/lib-pitch.md), and every library that takes a root |
| [Note name without octave](#names-without-an-octave) | `"Bb"` | `pitch_class` of [`theory`](ref/lib-theory.md), `song.key` |
| [Phrase](#phrases) | `"c4 e [g a] ~"` | [`phrase.put`](ref/cmd-pattern.md#phrase-put), `=` in the console |
| [Phrase of intervals](#phrases-of-intervals) | `"c4 +4 +3 ="` | `phrase.put style="intervals"` |
| [Tracker rows](#tracker-rows) | `"C-4 ... === E-4"` | `phrase.put style="tracker"` |
| [Line of words](#lines-of-notes-as-words) | `"c4 e4/2 g4@2!"` | `parse_line` of [`notes`](ref/lib-notes.md) |
| [Chord symbol](#chord-symbols) | `"Am7"` | `chord_symbol` of `theory`, `chord` in the console |
| [Chord quality](#chord-qualities) | `"MAJ7"` | `chord` of `theory`, the chord commands |
| [Numeral](#numerals) | `"bVII"` | `numeral_root` of `theory`, the chord commands |
| [Drum rows](#drum-rows) | `"x...X..."` | `drum_grid`, `beat`, `kit`, `drums` in the console |
| [Euclidean rhythm](#euclidean-rhythms) | `"c4(3,8)"` | `phrase.put`, and the numbers alone by [`euclid`](ref/lib-euclid.md) |
| [ABC](#abc) | `"CDEF"` with a bar line | `abc` in the console |
| [Words to sing](#words-to-sing) | `"wea- ther"` | `note.add words=`, `note.word` |
| [Duration](spl-time.md#durations-written-as-text) | `"1/8"` | `loop.length` and a few others |

A single note can also be a row of values and no string, `[0, "C4", 4, 100]`. [Writing notes](spl-song.md#writing-notes) describes it.

## Note names

```text
note   = letter { "#" | "♯" | "b" | "♭" } octave
letter = "A" ... "G" | "a" ... "g"
octave = [ "-" ] digit
```

`C4` is middle C, number 60. The octave changes at C, so the note below `C4` is `B3`. A sharp or a flat moves the note by a semitone.

```spl alone
use "pitch"
say pitch("C4")
say pitch("bb3")
say pitch("C-1") + " to " + pitch("G9")
say notename(61)
```

```result
60
58
0 to 127
c#4
```

The octave cannot be left out here. A number is accepted in place of a name by most functions that take a root.

A command takes a name wherever it takes a note, in a list too. An argument that is a key takes a name with no octave.

```spl alone
track.select track=1
pattern.clear
song.modulate key="f#"
note.add notes=[[0, "c4"], [4, "eb4"]]
note.edit note=1 pitch="e4"
for x in song.tracks[1].patterns[0].notes
  say x.n
end
say song.key
```

```result
60
64
6
```

```text wrong
use "pitch"
say pitch("F#")
```

```result
Line 2: Give the octave after the name, as in F#3 or Bb4. Check F# (in pitch, line 23)
```

## Names without an octave

A pitch class is a note without its octave, as a number from 0 for C to 11 for B.

```spl alone
use "theory"
say pitch_class("C")
say pitch_class("F#")
say pitch_class("Bb")
```

```result
0
6
10
```

[`song.key`](ref/cmd-song.md#song-key) takes one spelling for each key, the one that the program shows. A number always works.

## Phrases

A phrase is a line of notes that shares each bar evenly among the words in it. Four words are quarter notes, and eight are eighth notes.

```text
phrase = bar { "|" bar }
bar    = { place }
place  = item { suffix } | "_" | "!"
item   = note | run | degree | rest | group | stack | turn
note   = letter [ "#" | "b" ] [ octave ]
run    = letter { letter | "#" | octave }
degree = [ "-" ] digits
rest   = "~" | "."
group  = "[" bar "]"
stack  = "[" bar "," bar { "," bar } "]"
turn   = "<" bar ">"
suffix = "*" number | "@" number | "!" number
       | "(" hits "," places [ "," turn-by ] ")"
```

Table: Words of a phrase

| Written | Meaning |
| --- | --- |
| `c4` | A note. Small and capital letters are the same. |
| `e` | The same octave as the last one written. A phrase begins in octave 4. |
| `gabc` | A run: four notes, a word each. A `b` after a letter is a flat here if the key of the song has that flat. In a word of its own, as in `eb`, it is always one. In [a song in one line](one-line.md) the key decides there too. |
| `0`, `4`, `-1` | A degree of the scale of the song. 0 is the key, in the present octave. |
| `~` or `.` | A rest |
| `[a b]` | Both in the time of one word |
| `[c4,e4,g4]` | All together. The octave of the first note goes on after it. |
| `<c e>` | One in each bar, in turn |
| `c*3` | Three strokes in the time of one word |
| `c@3` | The time of three words |
| `c!3` | Three words of the same |
| `c(3,8)` | Three strokes spread over eight places in the time of the word |
| `_` | Makes the word before it one word longer. First in a group or a bar, it holds the note before that: `c [_ d] e`. |
| `!` alone | Repeats the word before it |
| A bar line | The next bar begins |

```spl alone
use "pitch"
track.select track=2
phrase.put track=2 text="[c4,eb4,g4]@2 [bb3 c4] ~ | c4(3,8)@2 g3 _"
for x in song.tracks[2].patterns[0].notes
  say f"{x.s}: {notename(x.n)}, {x.l}"
end
```

```result
0: c4, 8
0: d#4, 8
0: g4, 8
8: a#3, 2
10: c4, 2
16: c4, 1
19: c4, 1
22: c4, 1
24: g3, 8
```

All notes fall on whole steps. A division that does not, as three words in a bar, is rounded to the nearest step.

```spl alone
track.select track=2
phrase.put track=2 text="c d e"
for x in song.tracks[2].patterns[0].notes
  say f"{x.s} for {x.l}"
end
```

```result
0 for 5
5 for 6
11 for 5
```

[`phrase.put`](ref/cmd-pattern.md#phrase-put) writes the line from a bar on and replaces what was there. It makes the pattern longer when the phrase needs it, up to 4 bars.

A mistake is reported with its bar, when that is not the first, and the place at which reading stopped.

```text wrong
phrase.put track=2 text="c4 e4 h4"
```

```result
Line 1: phrase.put cannot run here: WORD 6: NOT A NOTE: h4
```

The numbers count letters and signs, with the last one that was read.

Table: What the reader of phrases can report

| Message | Cause |
| --- | --- |
| `NOT A NOTE: X` | A word that is none of the forms above |
| `A [ WITH NO ]`, `A < WITH NO >`, `A ( WITH NO )` | A bracket is not closed |
| `A ] WITH NOTHING OPENED` | A bracket too many |
| `_ WITH NOTHING BEFORE IT`, `! WITH NOTHING BEFORE IT` | The sign has no word to work on, or no note sounds before it |
| `A NUMBER WANTED` | No number after `*`, `@` or in `( )` |
| `(HITS, PLACES): HITS FROM 0 TO PLACES` | More strokes than places |
| `OFF THE KEYBOARD` | A note below 0 or above 127 |
| `A PATTERN HAS 64 STEPS (4 BARS) AT MOST: A NEW PATTERN (PATTERN.NEW) FOR MORE` | The phrase is too long |
| `A DRUM TRACK: A PHRASE WANTS A MELODIC ONE` | The track is a kit |

## Phrases of intervals

With `style="intervals"`, each note is given by its distance from the one before.

Table: Words of a phrase of intervals

| Written | Meaning |
| --- | --- |
| `+3`, `-2` | Semitones up or down |
| `^2`, `v1` | Steps of the scale up or down |
| `=` | The same note again |
| `c4` | A note by its name, usually the first |

Groups, rests and suffixes are as in a phrase. Every note of a stack counts from the word before the stack, and the next word counts from the first note of the stack.

```spl alone
use "pitch"
track.select track=2
phrase.put track=2 style="intervals" text="c4 +4 +3 = | -7 [=,+4,+3]@3"
for x in song.tracks[2].patterns[0].notes
  say f"{x.s}: {notename(x.n)}"
end
```

```result
0: c4
4: e4
8: g4
12: g4
16: c4
20: c4
20: d#4
20: e4
```

## Tracker rows

With `style="tracker"`, each word is one step.

Table: Words of a tracker line

| Written | Meaning |
| --- | --- |
| `C-4`, `C#4` | A note begins, and lasts until the next one or an end |
| `C-4,E-4` | Notes together |
| `...` or `-` | Nothing new. A note that sounds goes on. |
| `===`, `^^^`, `off` or `~` | The note ends |
| A bar line | Checks that 16 rows have passed |

```spl alone
track.select track=2
phrase.put track=2 style="tracker" text="C-4 ... ... === E-4 ... G-4 ..."
for x in song.tracks[2].patterns[0].notes
  say f"{x.s}: {x.n} for {x.l}"
end
```

```result
0: 60 for 3
4: 64 for 2
6: 67 for 2
```

## Lines of notes as words

[`parse_line`](ref/lib-notes.md#parse-line) splits a line into words with a step, a length and names. It writes no notes, so a script can turn the words into anything.

```text
word  = names [ "/" number | ( "@" | "*" ) number ] [ "!" ] [ "^" ]
names = name { "," name } | "~"
```

`/2` is half of the unit and `@2` is two units. `!` marks an accent, and `^` a slide into the note.

```spl alone
use "notes"
use "pitch"
let notes = []
for w in parse_line("c4 e4/2 g4@2! ~ c3,g3", 4)
  if not w.rest
    for name in w.names
      push(notes, {s: w.s, n: pitch(name), l: w.l, v: w.accent ? 120 : 90})
    end
  end
end
say len(notes)
say notes[2]
```

```result
5
{s: 6, n: 67, l: 8, v: 120}
```

## Chord symbols

```text
symbol = letter [ "#" | "b" ] [ kind ]
```

`chord_symbol` gives the root as a number from 0 to 11, and the [quality](#chord-qualities) that the rest of the symbol names. The quality is `none` for a kind that the library does not have.

```spl alone
use "theory"
for word in ["C", "Am", "F#m7", "Bbmaj7", "G7", "Dsus4"]
  let c = chord_symbol(word)
  say f"{word}: {c.root} {c.quality}"
end
```

```result
C: 0 MAJ
Am: 9 MIN
F#m7: 6 M7
Bbmaj7: 10 MAJ7
G7: 7 7
Dsus4: 2 SUS4
```

## Chord qualities

A quality is the name of the shape of a chord, without a root. `chord` puts one on a root and gives the keys.

```spl alone
use "theory"
say chord_qualities()
say chord("C4", "M7")
```

```result
["MAJ", "MIN", "7", "MAJ7", "M7", "DIM", "M7B5", "AUG", "SUS2", "SUS4", "6", "M6", "9", "ADD9", "MIN9", "11", "13", "5"]
[60, 63, 67, 70]
```

`MAJ7` has a major third and a major seventh, and `M7` a minor third and a minor seventh. [Chords](ref/ref-chords.md) lists all qualities with their notes.

## Numerals

```text
numeral = { "b" | "#" } roman
roman   = "I" | "II" | "III" | "IV" | "V" | "VI" | "VII"
```

A numeral names a chord by the degree of the scale on which it stands. `b` lowers it by a semitone and `#` raises it. Small letters are read in the same way as capitals: the quality of a chord is given apart.

```spl alone
use "theory"
say numeral_root("V", "C4", "MAJOR")
say numeral_root("bVII", "C4", "MAJOR")
say map([0, 1, 4], numeral_name)
def numeral_name(d)
  return numeral("MINOR", d)
end
```

```result
67
70
["i", "ii°", "v"]
```

[`numeral`](ref/lib-theory.md#numeral) goes the other way. It gives a numeral in capitals for a major chord and in small letters for a minor one, with `°` for a diminished one.

The numerals of a chord sequence in the song are in `song.progs`. The [chord commands](ref/cmd-chord.md) write them.

## Drum rows

A drum row has one character for each step. The letters that mark a hit differ between the readers, because each sets its own velocities.

Table: Readers of drum rows

| Reader | A hit | A loud hit | A rest | Rows are named by |
| --- | --- | --- | --- | --- |
| [`drum_grid`](ref/lib-notes.md#drum-grid) of `notes` | Any character in the map given to it | The same | Any other | `K S C H O T R B` |
| [`kit`](ref/lib-songs.md#kit), [`beat`](ref/lib-songs.md#beat) of `songs` | `x` | `X` | `.` | `K S C H O T R B` in `kit`, their order in `beat` |
| [`grid_hits`](ref/lib-rhythm.md#grid-hits) of `rhythm` | Any other character | None | `.`, `-`, space | One row only |
| `drums` in the console | `x` | `X` | `.` | The names of the pads |

A bar line in a row is left out of the count, so it can be used to make a row readable.

```spl alone
use "notes"
let rows = {
  K: "x...x...|x...x...",
  S: "....X...|....X...",
  H: "..x...x.",
}
let hits = drum_grid(rows, {x: 100, X: 120, hat: 70, steps: 16}, 0)
say len(hits)
say hits[0]
```

```result
10
{s: 0, n: 0, l: 1, v: 100}
```

The letters stand for the pads KICK, SNARE, CLAP, HAT, OPEN, TOM, RIM and BELL, which are the notes 0 to 7 of a drum track.

## Euclidean rhythms

A Euclidean rhythm spreads a number of strokes over a number of places as evenly as whole places allow. It is written `(strokes,places)` or `(strokes,places,turn)` after a word of a phrase. The [`euclid`](ref/lib-euclid.md) library takes the same three numbers, with the places first.

```spl alone
use "euclid"
say picture(8, 3, 0)
say picture(8, 3, 1)
say onsets(16, 5, 0)
```

```result
X..X..X.
..X..X.X
[0, 4, 7, 10, 13]
```

`picture` gives the rhythm as a row of `X` and `.`, which can be read again by `grid_hits`.

## ABC

ABC is a text notation for tunes that is used for folk music. In the console, `abc` followed by a tune replaces the pattern with it, and `abc` alone shows the pattern as ABC. The command [`notes.abc`](ref/cmd-pattern.md#notes-abc) copies the pattern in this form.

```repl new
in 3
abc C2 E2 G2 c2 | [CEG]4 z4
show
```

The program reads this part of ABC.

Table: ABC that is read

| Written | Meaning |
| --- | --- |
| `C` to `B` | The octave from middle C |
| `c` to `b` | The octave above |
| `'`, `,` | An octave higher or lower, once for each sign |
| `^`, `_`, `=` before a note | Sharp, flat, natural, until the bar line |
| `2`, `/2`, `/`, `3/2` after a note | The length, in units |
| `z`, `x` | A rest |
| `[CEG]` | Notes together |
| `-` after a note | A tie to the next one |
| `!p!`, `!f!`, `!>!` | Dynamics and an accent |
| `L:`, `Q:`, `K:`, `M:`, `T:` | Unit of length, tempo, key, meter and title, each on a line of its own |
| `w:` | Words under the notes |
| `%` | A comment |

A tune without a line `L:` uses sixteenth notes as its unit. Signs that are not in the table are passed over.

## Words to sing

A string of syllables is given to a singing track with `words`, one syllable for each note. A hyphen after a syllable joins it to the next. [Voices](voices.md) describes singing.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "D4", 4], [8, "E4", 8]] words="hel- lo there"
for x in song.tracks[2].patterns[0].notes
  say f"{x.s} " + (x.w ?? "none")
end
```

```result
0 hel-
4 lo
8 there
```

Exact sounds stand between slashes, in the symbols of ARPAbet: `"/HH AY1/"`.

## Related topics

- [REPL commands](ref/ref-repl.md)
- [The pitch library](ref/lib-pitch.md)
- [Chords](chords.md)
- [Time in a script](spl-time.md)
