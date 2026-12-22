# SPL, a tour

<!-- Scripting 1 -->

SPL is the small language of this program: the Studio's screens, its songs and the boxes on these pages are all written in it. This page goes through the whole of it, with a box to run for each part.

`say` prints under the box. The last value in a box is shown too, without `say`.

## Values

There are numbers, text in double quotes, `true`, `false` and `none`. `let` gives a value a name. After that, `=` gives the name another value.

```spl
let tempo = 120
let title = "Night bus"
let loud = true
tempo = tempo / 2 + 32
say title + " at " + tempo
say 7 / 2
say 7 % 3
say floor(3.7) + round(2.5)
```

`+` joins text when the left side is text. In the middle of a sum, turn a number into text with `str`.

A name can be any word that the language does not use itself. Those it does use are `let repeat as end if elif else say fail and or not true false song for in while break continue def return use none here`.

## Lists

A list is values in order, counted from 0.

```spl
let tones = [60, 63, 67]
push(tones, 70)
say tones[0]
say tones[len(tones) - 1]
say reverse(copy(tones))
say slice(tones, 1, 3)
say sort([5, 1, 4])
say sum(tones) / len(tones)
say range(0, 16, 4)
```

`copy` matters. Without it, two names can mean the same list, and a change to one is a change to both. For the same reason `==` between two lists asks if they are one list. To ask if they hold the same, compare their text: `str(a) == str(b)`.

## A list you can see

A long list of numbers is drawn. A list of notes is a staff, and a list of on and off is a row of steps.

```spl
use "widgets"
let bend_ = slider("bend_", "Bend", 1, 12, 3)
```

```spl
let wave = []
for i in range(128)
  let x = i / 128 * 6.2832
  push(wave, sin(x + bend_.value / 3 * sin(x * 2)))
end
wave
```

## Maps

A map is values with names. A song is a map, and so is every track, pattern and note.

```spl
let note_ = {s: 0, n: 69, l: 4, v: 100}
note_.v = 80
note_.a = 1
say note_
say note_.n
say keys(note_)
say has(note_, "p")
say note_.p ?? "no chance is set"
```

`??` gives the second value when there is no first.

## Choosing

```spl
let hour = slider("hour", "Hour", 0, 23, 22)
```

```spl
if hour.value < 6
  say "Nobody is up."
elif hour.value < 18
  say "It is day."
else
  say "Play quietly."
end
say hour.value >= 22 or hour.value < 7 ? "Headphones" : "Speakers"
```

## Again and again

`repeat` counts from 0. `for` goes through a list, and `as` gives the position. `while` goes on as long as something is so. `break` leaves a loop and `continue` goes to the next time round.

```spl
repeat 3 as i
  say "Bar " + str(i + 1)
end
for name in ["kick", "snare", "hat"] as i
  say str(i) + " " + name
end
let n = 27
let steps_ = 0
while n != 1
  n = n % 2 == 0 ? n / 2 : n * 3 + 1
  steps_ = steps_ + 1
end
say "27 takes " + steps_ + " steps to come down to 1"
```

## Loops that write music

The numbers on the way down from 27 make a line that climbs, falls and climbs again. Here each is folded into the scale and played.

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
preset.load for="patch" name="SYNTH PLUCK" t=2
track.select t=2
pattern.len value=64
let n = from_.value
let hits_ = []
for i in range(64)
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
preset.load for="patch" name="FAT BASS" t=1
phrase.put t=1 bar=1 bars=4 text="e1@8 e2@4 e1@4 | c2@8 c1@8 | g1@8 g1@4 g2@4 | d2@8 b1@8"
```

## Functions

`def` names a piece of work. It takes values, does something, and gives one back with `return`. A function sees what it is given and nothing else on the page, so give it everything it needs.

```spl
def tooth(x, corners)
  return x * corners % 1 * 2 - 1
end
def draw(shape, corners)
  let out = []
  for i in range(96)
    push(out, call(shape, i / 96, corners))
  end
  return out
end
draw(tooth, 3)
```

A function's name without brackets is the function itself. `call` runs it. That is how one function can be handed to another, and how `map`, `filter`, `any`, `all` and `find` work.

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

## A function that calls itself

This one makes a melody by putting a smaller copy of a shape on each of its own notes.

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
preset.load for="patch" name="KALIMBA" t=2
track.select t=2
pattern.len value=64
let grown = grow(shape_.value, 0, 64, 4, depth_.value)
if len(grown) > 0
  note.add notes=grown
end
say str(len(grown)) + " notes"
```

## Text

```spl
let line_ = "c4 e4 g4"
let words = split(line_, " ")
say words
say join(words, ", ")
say upper(words[0])
say trim("   space   ")
say len(line_)
say has(line_, "g4")
say format("{n} bars of {what}", {n: 8, what: "rest"})
```

## Chance

`rand` and `randint` give the same numbers each time a box runs, so a piece stays as you heard it. `seed` picks another run of them.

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

## Commands

A line that begins with a name and a dot is a command to the Studio. What it needs follows, as `name=value`. Commands are not functions: they have no brackets, and they change the song.

```spl
song.init
song.bpm value=96
track.select t=2
note.add notes=[{s: 0, n: 60, l: 4, v: 100}]
say song.tracks[2].patterns[0].notes
```

`song`, without a command after it, is the song as it is now. [Finding a command](commands.md) says how to look for one.

## Mistakes

When a line does not work, the box says which and why, and everything before the mistake is put back. Take the `end` off a loop above and run it to see.

A script of yours can stop itself with a reason.

```spl
def beats(bars, meter)
  if meter <= 0
    fail "A bar needs at least one beat"
  end
  return bars * meter
end
say beats(4, 3)
```

Change the last line to `say beats(4, 0)`.

## Libraries

`use` brings in the functions of a library. On a page it holds from there down.

```spl
use "euclid"
for k in [3, 5, 7]
  say picture(16, k, 0)
end
```

These are the ones to know first.

| Library | What it is for |
| --- | --- |
| [`theory`](#/source/music/theory) | Scales, chords and moving in a key |
| [`notes`](#/source/spllib/notes) | Lists of notes: moved, cut, read from text |
| [`lists`](#/source/spllib/lists) | Turned, joined and counted lists |
| [`songs`](#/source/spllib/songs) | Tracks, beats and song forms |
| [`widgets`](#/source/spllib/widgets) | The controls on these pages |
| [`neon`](#/source/spllib/neon) | Shapes for pictures |
| [`effects`](#/source/spllib/effects) | Turning an effect's controls by name |

## Try this

Write `def ladder(n)` that returns a list of `n` notes going up the scale, each louder than the last. Put its list last in a box and you see it as a staff.

- [Write a library](libraries.md) of your own.
- [Write a panel](panels.md) for what you made.
- [Music that writes itself](generative.md) has larger programs.
