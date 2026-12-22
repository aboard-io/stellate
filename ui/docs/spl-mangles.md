# The mangle block

<!-- language -->

A mangle block is a program that changes the notes of a pattern while they play, or makes new ones. The notes that you wrote stay as they are. This chapter gives every word of the block; [Mangles](mangles.md) says how to put a ready-made mangle on a track.

## The form of a mangle

```text
mangle NAME
  about "TEXT"
  knob NAME = START
  NAME = FORMULA
end
```

- A mangle of this form runs once for each note, before the note sounds. The block with `makes` after its name runs once for each step: see [A mangle that makes notes](#a-mangle-that-makes-notes).
- Each line inside the block is `about`, a `knob`, or a name, an equals sign and a formula. There are no other statements. `if`, `for`, `repeat`, `def` and commands do not work inside it.
- A formula works with whole numbers only. `0.5` is an error.
- A line can use the names made on the lines above it.
- Five names change the note: `note`, `vel`, `shift`, `len` and `copies`. A mangle sets at least one of them, and each of them once.

A name of a mangle has at most 24 characters. Put quotation marks around a name with spaces. `about` has at most 160 characters.

[`design.use`](ref/cmd-design.md#design-use) after the block puts the mangle on the pattern of the selected track. This cell writes four notes and moves every second one up by an octave.

```spl
use "songs"
def bench()
  song.init
  song.name value="MANGLE BENCH"
  song.bpm value=108
  song.key value=2
  song.scale value="MINOR"
  setup(2, 0, "KEYS", 74, [0, 0, 24])
  preset.load for="patch" name="FM piano, sampled" t=2
  phrase.put t=2 bar=1 bars=1 text="d3@2 f3@2 a3@2 c4@2 d4@2 c4@2 a3@2 f3@2"
  track.select t=2
end
bench()
mangle "EVERY SECOND"
  about "Every second note an octave up."
  note = note + (index % 2) * 12
end
design.use
```

Listen for the second, fourth, sixth and eighth notes. In the note editor the eight notes stand where they were written.

## Knobs

`knob NAME = START` makes a control of the mangle. It reads as a whole number from 0 to 127. The start is 64 when it is left out.

- A mangle has at most four knobs. The knobs come before the formulas.
- A name of a knob has at most 10 characters. Put quotation marks around a name with spaces.
- `K1`, `K2`, `K3` and `K4` also read the four knobs, by their place.

```spl
bench()
mangle LIFT
  about "Notes moved up when the dice fall under a chance."
  knob CHANCE = 50
  knob SEMITONES = 7
  note = note + (dice(index) < CHANCE) * SEMITONES
end
design.use
```

A comparison gives 1 or 0, so `(dice(index) < CHANCE) * SEMITONES` is either 7 or 0.

## What a mangle reads

Table: The words that a mangle reads

| Word | Value |
| --- | --- |
| `note` | The pitch, 0 to 127. 60 is middle C. |
| `vel`, `velocity` | How hard the note is, 1 to 127. |
| `start` | Where the note stands in the pattern, in twelfths of a step. |
| `len`, `length` | How long the note is, in twelfths of a step. |
| `index` | Which note this is, from 0. In a mangle that makes notes, the step. |
| `count` | How many notes there are. In a mangle that makes notes, the steps. |
| `accent` | 1 when the note has an accent, and 0 when it has none. |
| `bar` | The bar of the song, from 0. |
| `steps` | The steps in a bar. |
| `root` | The key of the song, from 0 for C to 11 for B. |
| `copy` | Which copy this is, from 0. Read it in a mangle that sets `copies`. |

A step is a sixteenth note in 4/4. It has twelve twelfths, so a quarter note is 48 and an eighth-note triplet is 16.

## What a mangle sets

Table: The names that change a note

| Name | Value | When it is not set |
| --- | --- | --- |
| `note` | The pitch. A number outside 0 to 127 means no note. | The pitch that was written. With `makes`, no note. |
| `vel` | How hard the note is. 0 means no note. | The written value. With `makes`, 100. |
| `shift` | How far the note moves, in twelfths of a step. | 0 |
| `len` | How long the note is, in twelfths of a step. | The written length. With `makes`, 12. |
| `copies` | How many times the block runs for each note, up to 32. | 1 |

`velocity = ...` and `length = ...` are the same as `vel` and `len`. After `note = ...`, the word `note` in a later line is still the written pitch.

To leave out a note, set `note` to −1. This mangle drops notes by chance and keeps every note that falls on a beat.

```spl
bench()
mangle THINNER
  knob CHANCE = 60
  drop = (dice(index) < CHANCE) * (start % 48 != 0)
  note = pick(drop, -1, note)
end
design.use
```

Listen for the first, third, fifth and seventh notes, which always sound.

## Operators

Table: The operators of a formula

| Operator | Meaning |
| --- | --- |
| `+`, `-`, `*` | Add, subtract, multiply. `-` before a value changes its sign. |
| `/` | Divide and drop the fraction: `7 / 2` is 3 and `-7 / 2` is −3. A division by 0 gives 0. |
| `%` | The rest after a division. It is never below 0 for a positive divisor: `-1 % 12` is 11. |
| `<`, `>`, `<=`, `>=`, `==`, `!=` | 1 when the comparison is true, and 0 when it is false. |

`*`, `/` and `%` come before `+` and `-`, and those come before the comparisons. Round brackets change the order.

`and`, `or` and `not` are functions here and not operators. Multiply two comparisons to ask for both, as `THINNER` does.

## Functions

Table: The functions of a formula

| Function | Returns |
| --- | --- |
| `min(a, b)`, `max(a, b)` | The smaller or the larger. |
| `abs(a)` | The number without its sign. |
| `mod(a, b)` | The same as `a % b`. |
| `less(a, b)`, `same(a, b)` | The same as `a < b` and `a == b`. |
| `not(a)` | 1 when `a` is 0, and 0 for every other number. |
| `pick(test, a, b)` | `a` when `test` is not 0, and `b` when it is 0. |
| `dice(a)`, `dice(a, b)` | A number from 0 to 99. The same `a` and `b` give the same number throughout a bar. |
| `snap(a)` | The nearest pitch in the scale of the song. |
| `degrees(a, b)` | The pitch `a` moved by `b` notes of the scale, −64 to 64. |
| `tone(a, k)` | The note of the chord that plays, at or above the pitch `a`. `k` counts upwards from 0. |
| `digit(number, k)` | One digit of a number. `k` is 0 for the ones, 1 for the tens, up to 9. |
| `fade(percent, n)` | 1000 after `n` steps down of `percent` each. Multiply by it and divide by 1000. |
| `shift(a, n)` | `a` doubled `n` times, or halved for `n` below 0. `n` is a fixed number, −31 to 31. |
| `and(a, b)`, `or(a, b)`, `xor(a, b)` | The bits of the two numbers combined. |

### Chance

`dice` gives the same number for the same arguments in one bar, and another number in the next bar. Give each use a second number of its own, so that two chances do not fall together. The arguments that a mangle often uses are `index` and `copy`.

```spl
bench()
mangle LOOSE
  about "Small changes of time and of loudness."
  shift = dice(index, 1) / 25
  vel = max(1, vel - dice(index, 2) / 3)
end
design.use
```

The notes come from 0 to 3 twelfths of a step late, and up to 33 softer.

### The scale and the chord

`snap` and `degrees` use the key and the scale of the song. `tone` uses the chord track at that place in the song. This mangle adds a third above each note, in the scale.

```spl
bench()
mangle THIRDS
  copies = 2
  note = degrees(note, copy * 2)
  vel = pick(copy, vel * 7 / 10, vel)
end
design.use
```

## Copies

`copies` makes the block run more than once for each note. `copy` is 0 for the first run, 1 for the second. Move the copies with `shift`, or they sound together.

```spl
use "widgets"
let gap_ = slider("gap_", "Steps between repeats", 1, 6, 3)
let many_ = slider("many_", "Repeats", 1, 5, 3)
```

```spl
bench()
mangle REPEATS
  knob GAP = 3
  knob MANY = 3
  copies = 1 + MANY
  shift = copy * GAP * 12
  vel = max(1, vel * fade(35, copy) / 1000)
  len = min(len, GAP * 12)
end
design.use
mangle.param i=0 k="k1" value=gap_.value
mangle.param i=0 k="k2" value=many_.value
```

Listen for each repeat, which is 35 per cent softer than the one before. A shift of 12 is one step.

`copies` cannot depend on `copy`. It is worked out once, before the runs.

## A mangle that makes notes

`makes` after the name turns the block into a source of notes. It runs once for each step of the bar. There is no written note to read, so `note`, `vel`, `len` and `accent` are errors in a formula, and `start` is the step times twelve.

Set `note` to a pitch to make a note, and to −1 to leave the step empty. This block spreads three hits over eight steps.

```spl
bench()
mangle "THREE IN EIGHT" makes
  about "Hits spread as evenly as they go."
  knob HITS = 3
  knob LENGTH = 8
  place = index % max(1, LENGTH)
  hit = place * HITS % max(1, LENGTH) < HITS
  note = pick(hit, root + 48, -1)
end
design.use
```

This one makes a line from the dice and moves each note into the scale.

```spl
bench()
mangle WANDER makes
  knob DENSITY = 70
  knob RANGE = 12
  on = dice(index, 1) < DENSITY
  pitch = snap(50 + dice(index, 2) * RANGE / 100)
  note = pick(on, pitch, -1)
  vel = pick(index % 4 == 0, 112, 84)
end
design.use
```

Listen for the same line each time the same bar of the song plays.

## Using a mangle

- `design.use` puts the mangle that was made last on the pattern of the selected track. The song keeps the program.
- [`mangle.param`](ref/cmd-mangle.md#mangle-param) sets a knob of the mangle. It takes the place of the mangle in the chain, from 0, and the knob: `k1` to `k4`, in the order of their lines.
- [Mangle commands](ref/cmd-mangle.md) lists the commands that turn a mangle on, print it into notes and take it off.
- [Mangle nodes](ref/words-mangle.md) lists the nodes that the formulas become. The board on the DESIGN page of the full machine shows them.

The mangles that STELLATE has are written in the same language. Read [Thin](#/source/mangles/thin), [Echo](#/source/mangles/echo), [Humanize](#/source/mangles/humanize) and [Euclid](#/source/mangles/euclid).

## Changing a clip of video

A picture on the video track has no block of its own. The command [`vid.mangle`](ref/cmd-video.md#vid-mangle) changes how one clip plays: its speed, its direction, its loop and its crop.

```spl
song.init
vid.place ch=0 bar=0 backdrop="SUNSET DRIVE"
vid.mangle k=0 reset=1 reverse=1 rate=200 mirror=1
say here.clip
```

[Picture programs](spl-pictures.md#change-one-clip) lists the settings.

## Limits

Table: The limits of a mangle

| Part | Most |
| --- | --- |
| Knobs | 4 |
| Nodes, which are the words and operations of all lines | 64 |
| Steps after compiling | 48 |
| Values held at once | 12 |
| Copies of a note | 32 |

A value that is used by two lines is worked out once.

## Errors

A mangle sets one of the five names.

```text wrong
mangle A
  higher = note + 12
end
```

```result
Line 1: A MANGLE SETS WHAT THE NOTE BECOMES: NOTE = ..., VEL, SHIFT, LEN OR COPIES
```

A formula takes whole numbers. Write `vel / 2`.

```text wrong
mangle A
  vel = vel * 0.5
end
```

```result
Line 2: WHOLE NUMBERS ONLY: 0.5
```

Each of the five names is set once.

```text wrong
mangle A
  note = note + 1
  note = note + 2
end
```

```result
Line 3: NOTE IS SET TWICE
```

`and` is a function: write `(index > 2) * (index < 6)`.

```text wrong
mangle A
  note = pick(index > 2 and index < 6, 60, note)
end
```

```result
Line 2: A ) WANTED BEFORE AND
```

A mangle that makes notes has no note to read.

```text wrong
mangle A makes
  note = 60
  vel = vel / 2
end
```

```result
Line 3: MAKING NOTES, THERE IS NO NOTE GOING PAST: NO VEL
```

## Related topics

- [Mangles](mangles.md): choosing a mangle for a track and turning its knobs.
- [Mangle nodes](ref/words-mangle.md): the nodes that a formula becomes.
- [Rhythm](rhythm.md): patterns made by a rule.
- [The effect block](effects.md): a program for the sound and not for the notes.
