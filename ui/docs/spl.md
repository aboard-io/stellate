# SPL, a tour

<!-- language -->

SPL is the programming language of STELLATE. A script in SPL can write notes, choose sounds, mix a song, draw pictures, and make effects and note tools. This chapter shows each part of the language once, with an example that runs, and links to the page that has the exact rules.

## Running an example

Each box on this page is a cell. **RUN** runs it, and its text can be changed first. The first cells work with numbers and text only. The later ones make songs, and a song has a play button under the cell.

The value of the last line is shown under the cell. `say` shows a value from any other line. Names made in one cell can be used in the cells below it.

## A first song

This cell sets a tempo, chooses a sound and writes a melody of two bars.

```spl
song.init
song.name value="FIRST"
song.bpm value=96
track.select track=2
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=2 text="c4 e4 g4 c5 | b4 g4 e4 ~"
```

Each line is a [command](#commands-in-a-script). Its name has a dot in it, and its values are written as `name=value`. In the text of a phrase, a bar line begins a new bar and `~` is a rest. Change a note name and run the cell again to hear the difference.

## Values

A value is a number, a text, `true`, `false`, `none`, a list, a map or a function. `let` gives a value a name. `=` gives the name another value later.

```spl
let tempo = 120
let title = "Night bus"
tempo = tempo / 2 + 32
say f"{title} at {tempo}"
say 7 / 2
say 7 % 3
say floor(3.7) + round(2.5)
```

```result
Night bus at 92
3.5
1
6
```

`%` is the remainder of a division. `+` joins texts when one side is a text. A comment begins with `#` and lasts to the end of the line.

A name consists of letters, digits and underscores, and cannot be one of the [reserved words](spl-lexical.md#reserved-words). See [Values and types](spl-types.md) and [Expressions](spl-expressions.md).

## Lists

A list holds values in order. Its places are counted from 0.

```spl
let tones = [60, 63, 67]
push(tones, 70)
say tones[0]
say tones[len(tones) - 1]
say slice(tones, 1, 3)
say sort([5, 1, 4])
say sum(tones) / len(tones)
say 0..16 by 4
```

```result
60
70
[63, 67]
[1, 4, 5]
65
[0, 4, 8, 12]
```

`push` changes the list. Most functions do not: they return a new one. Two names can stand for the same list, and `copy` makes a separate one. [Lists that are shared](spl-types.md) has the rule.

### Lists that are drawn

A cell shows a long list of numbers as a curve, a list of notes on a staff, and a list of `true` and `false` as a row of steps. The slider in this cell bends a sine wave.

```spl
use "widgets"
let bend_ = slider("bend_", "Bend", 1, 12, 3)
```

```spl
let wave = []
for i in 0..128
  let x = i / 128 * 6.2832
  push(wave, sin(x + bend_.value / 3 * sin(x * 2)))
end
wave
```

## Maps

A map holds values by name. A note is a map with the parts `s`, `n`, `l` and `v`: its step, pitch, length and velocity.

```spl
let note_ = {s: 0, n: 69, l: 4, v: 100}
note_.v = 80
say note_
say note_.n
say keys(note_)
say has(note_, "p")
say note_.p ?? "no chance is set"
```

```result
{s: 0, n: 69, l: 4, v: 80}
69
["s", "n", "l", "v"]
false
no chance is set
```

A part that is missing is `none`. `??` gives the value on its right when the one on its left is `none`. The song is a map too, described in [The song in a script](spl-song.md).

## Conditions

`if` runs lines when a condition is true. `elif` adds another condition, `else` the lines for every other case, and `end` closes the block. Turn the slider to go from one case to another.

```spl
let hour = slider("hour", "Hour", 0, 23, 22)
```

```spl
if hour.value < 6
  say "night"
elif hour.value < 18
  say "day"
else
  say "evening"
end
say hour.value >= 22 or hour.value < 7 ? "Headphones" : "Speakers"
```

The last line is a conditional expression. It has the value before the colon when the condition is true, and the value after it otherwise. Only `false` and `none`, `0` and the empty text count as [false](spl-expressions.md).

## Loops

`repeat` runs lines a number of times and counts from 0. `for` goes through a list, and `as` names the place. `while` runs as long as its condition is true.

```spl
for i in 0..3
  say f"Bar {i + 1}"
end
for name in ["kick", "snare", "hat"] as i
  say f"{i} {name}"
end
let n = 27
let steps_ = 0
while n != 1
  n = n % 2 == 0 ? n / 2 : n * 3 + 1
  steps_ = steps_ + 1
end
say steps_
```

```result
Bar 1
Bar 2
Bar 3
0 kick
1 snare
2 hat
111
```

`break` leaves a loop, and `continue` goes on with the next round. [Statements](spl-statements.md) has the rules.

### A loop that writes music

The `while` loop above halves an even number, and multiplies an odd one by 3 and adds 1. From 27 it takes 111 steps to reach 1. The next cell uses the first 64 numbers as a melody: a larger number is a higher note of E minor.

```spl
use "songs"
use "theory"
let from_ = slider("from_", "Start from", 3, 97, 27)
```

```spl
song.init
song.name value="COMING DOWN"
song.bpm value=126
song.key value=4
song.scale value="MINOR"
setup(2, 0, "LINE", 78, [0, 25, 20])
preset.load for="patch" name="Synth pluck" track=2
track.select track=2
pattern.length value=64
let n = from_.value
let hits_ = []
for i in 0..64
  let up = floor(log2(n) * 2)
  push(hits_, {s: i, n: scale_run("E3", "MINOR", 26)[clamp(up, 0, 25)], l: 1, v: n % 2 == 0 ? 74 : 108})
  if n == 1
    n = from_.value
  else
    n = n % 2 == 0 ? n / 2 : n * 3 + 1
  end
end
note.add notes=hits_
setup(1, 1, "BASS", 70, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 bar=1 bars=4 text="e1@8 e2@4 e1@4 | c2@8 c1@8 | g1@8 g1@4 g2@4 | d2@8 b1@8"
```

Odd numbers are louder. The line jumps up after each of them, so an accent stands before every jump. Move the slider to begin from another number. A small power of 2, such as 16, gives a short falling figure that repeats.

## Functions

`def` makes a function. It takes values in brackets, and `return` gives one back.

```spl
def third(root, minor)
  return root + (minor ? 3 : 4)
end
say third(60, false)
say third(60, true)
```

```result
64
63
```

A function sees the values that it is given and the names made inside it. It does not see other names of the script. It can read the song.

The name of a function without brackets is the function as a value. `map`, `filter`, `find`, `any` and `all` take one, and `call` runs one.

```spl
def twice(x)
  return x * 2
end
def big(x)
  return x > 5
end
say map([1, 2, 3, 4], twice)
say filter([2, 4, 6, 8], big)
say any([2, 4], big)
```

```result
[2, 4, 6, 8]
[6, 8]
false
```

[Functions](spl-functions.md) describes parameters, recursion and functions as values. The [list of built-in functions](ref/functions.md) has an entry and an example for each.

### A function that calls itself

The function below puts a smaller copy of a shape on each note of the shape. The first control sets how often this is done, and the second sets the shape.

```spl
let depth_ = slider("depth_", "Copies inside copies", 1, 3, 2)
let shape_ = steps("shape_", "Which of the four notes", [1, 0, 1, 1])
def grow(shape, at, length, degree_, depth)
  if depth == 0
    return [{s: at, n: scale_run("A2", "MINOR", 30)[clamp(degree_, 0, 29)], l: max(1, length), v: 70 + (at % 16 == 0 ? 40 : 10)}]
  end
  let out = []
  for on in shape as i
    if on
      for x in grow(shape, at + i * length / 4, length / 4, degree_ + i * 2, depth - 1)
        push(out, x)
      end
    end
  end
  return out
end
```

```spl
song.init
song.name value="INSIDE ITSELF"
song.bpm value=108
song.key value=9
song.scale value="MINOR"
setup(2, 0, "BELLS", 78, [0, 20, 30])
preset.load for="patch" name="Kalimba, sampled" track=2
track.select track=2
pattern.length value=64
let grown = grow(shape_.value, 0, 64, 4, depth_.value)
if len(grown) > 0
  note.add notes=grown
end
say f"{len(grown)} notes"
```

With one level the four bars hold up to four long notes. With three levels the same rhythm is heard in the bars, in the beats and in the steps.

## Text

Text stands in double quotes. Functions divide it, join it and search it.

```spl
let line_ = "c4 e4 g4"
let words = split(line_, " ")
say words
say join(words, ", ")
say upper(words[0])
say has(line_, "g4")
say format("{n} bars of {what}", {n: 8, what: "rest"})
```

```result
["c4", "e4", "g4"]
c4, e4, g4
C4
true
8 bars of rest
```

Many commands and functions read text as music: phrases, chord symbols, drum rows. [Notation in strings](spl-notation.md) has the grammar of each.

## Chance

`rand`, `randint` and `pick` give random values. The numbers are the same in each run of a script, and `seed` chooses another set of them.

```spl
let luck = slider("luck", "Seed", 1, 50, 7)
```

```spl
seed(luck.value)
let throws = []
repeat 32
  push(throws, randint(1, 6))
end
say pick(["heads", "tails"])
throws
```

A melody made by chance therefore stays the same until the script or the seed is changed. [Random numbers](spl-evaluation.md#random-numbers) describes the order in which they are drawn.

## Commands in a script

A command does what a control of the program does. Unlike a function it has no brackets and gives no value. It changes the song. `song` is the song as it is at that moment, so the script can read what a command has done.

```spl
song.init
song.bpm value=96
track.select track=2
note.add notes=[{s: 0, n: 60, l: 4, v: 100}]
say song.tracks[2].patterns[0].notes
```

```result
[{s: 0, n: 60, l: 4, v: 100, p: 100, c: 0, r: 1, o: 0, g: 0, a: 0}]
```

[Commands and the console](commands.md) shows how to find one, and [Commands in a script](spl-commands.md) has the rules.

## Mistakes

A script that cannot go on stops with a message, which names the line and the reason. A cell then keeps nothing of what the script did.

```text wrong
let tones = [60, 63, 67]
for t in tones
  say t
```

```result
Line 2: FOR WITHOUT END
```

`fail` stops a script with a message of your own.

```spl
def beats(bars, meter)
  if meter <= 0
    fail "A bar needs at least one beat"
  end
  return bars * meter
end
say beats(4, 3)
```

```result
12
```

Change the last line to `say beats(4, 0)` to see the message. [Error messages](spl-errors.md) lists every message of the language with its cause and remedy.

## Libraries

A library is a file of functions. `use` makes its functions known to the script.

```spl
use "euclid"
for k in [3, 5, 7]
  say picture(16, k, 0)
end
```

```result
X.....X....X....
X...X..X..X..X..
X..X.X.X..X.X.X.
```

Table: Libraries for a first script

| Library | Contents |
| --- | --- |
| [`theory`](ref/lib-theory.md) | Scales, chords and movement in a key |
| [`notes`](ref/lib-notes.md) | Lists of notes: moved, cut, read from text |
| [`lists`](ref/lib-lists.md) | Lists turned, joined and counted |
| [`songs`](ref/lib-songs.md) | Tracks, beats and song forms |
| [`euclid`](ref/lib-euclid.md) | Hits spread evenly over steps |
| [`widgets`](ref/lib-widgets.md) | The controls on this page |
| [`neon`](ref/lib-neon.md) | Shapes for pictures |

[Modules](spl-modules.md) describes `use`, and has the list by subject.

## Programs inside a song

Two kinds of block put a small program into the song itself. An `effect` block works on the sound, and a `mangle` block on the notes while they play. This cell makes an effect that lowers the resolution of the sound, and puts it on a track.

```spl
song.init
song.bpm value=96
track.select track=2
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=2 text="c4 e4 g4 c5 | b4 g4 e4 ~"
effect STAIRS
  knob STEPS = 20
  let n = 3 + STEPS * 60
  left = round(left * n) / n
  right = round(right * n) / n
end
insert.add track=2 type="USER"
```

The signal can only have the values of a stair. The start of a note sounds rough. Its quiet end breaks up and then stops, because it is smaller than one stair. [Blocks and other programs](spl-blocks.md) describes the kinds of block and where each may stand.

## A whole script

A longer script is built from the same parts. This one makes a song with a bass and a melody. A comment stands over each stage.

```spl
use "songs"
use "euclid"

# a list of notes on the steps that EUCLID gives, for one bar
def pulses(n, hits, turn, loud)
  let out = []
  for s in onsets(16, hits, turn) as i
    push(out, {s: s, n: n, l: 2, v: i == 0 ? loud + 20 : loud})
  end
  return out
end

# the song
song.init
song.name value="TWO LINES"
song.bpm value=112
song.key value="D"
song.scale value="DORIAN"

# the bass: five notes spread over the bar
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
note.add notes=pulses(38, 5, 0, 85)

# a melody over four bars
setup(2, 0, "BELLS", 70, [0, 25, 25])
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=2 bar=1 bars=4 text="d4 f4 a4 c5 | b4 g4 e4 ~ | f4 a4 c5 e5 | d5 ~ a4 ~"

# a report
say f"{len(song.tracks[1].patterns[0].notes)} bass notes"
say f"{len(song.tracks[2].patterns[0].notes)} bell notes"
```

```result
5 bass notes
13 bell notes
```

The function returns notes and does not write them. The same function can therefore serve another track: change `38` to another pitch, or 5 to another number of hits. [Script style](spl-style.md#when-to-make-a-function) says when a function is worth making.

## How a script is run

A script is read as a whole before its first line runs. A mistake in the form, such as a missing `end`, stops it at once. A mistake that depends on a value, such as a sound that does not exist, stops it when the run reaches that line.

What happens to the song after a mistake depends on the place where the script runs.

Table: The song after a mistake

| Place | The song |
| --- | --- |
| A cell in this manual | Stays as it was |
| A script in the [Script room](spl-tools.md#the-script-room) | Stays as it was |
| The [console](commands.md) | Keeps the lines before the one with the mistake |

A run has limits, so a loop that never ends is stopped with a message. [How a script runs](spl-evaluation.md) has the stages, the limits and the rules for undo.

## Where to go next

Table: Pages by aim

| Aim | Page |
| --- | --- |
| Do a certain task | [Recipes](spl-cookbook.md) |
| Look up a rule | [Lexical structure](spl-lexical.md), [Statements](spl-statements.md), [Grammar](spl-grammar.md) |
| Look up a function or a command | [Index of SPL](ref/index-spl.md) |
| Make controls for people | [Panels and controls](panels.md) |
| Draw | [Picture programs](spl-pictures.md) |
| Write and test files | [Tools](spl-tools.md) |

## Related topics

- [Commands and the console](commands.md)
- [Recipes](spl-cookbook.md)
- [Script style](spl-style.md)
- [Writing a library](libraries.md)
