# Time in a script

<!-- language -->

Time in SPL is counted in steps. A step is a sixteenth note, and a bar has 16 of them. Notes, patterns, lanes and sections all take their lengths from it.

## Units of time

Table: Units of time

| Unit | In steps | Used by |
| --- | --- | --- |
| Step | 1 | The parts `s` and `l` of a note, the length of a pattern |
| Beat, a quarter note | 4 | The tempo, the length of a chord |
| Bar | 16 | The length of a section, `bar=` and `bars=` in commands |

A step can be divided. A note at `s: 0.5` starts half a step after the first. A triplet of eighth notes has a note each 4/3 steps.

```spl alone
let notes = []
for i in 0..6
  push(notes, {s: i * 4 / 3, n: 60 + i, l: 1, v: 100})
end
say notes[1]
```

```result
{s: 1.3333333333333333, n: 61, l: 1, v: 100}
```

## Places and numbers of bars

Steps are counted from 0. So are sections, tracks and patterns, in commands and in the song. Bars are the exception: `bar=1` is the first bar of a pattern, as in [`phrase.put`](ref/cmd-pattern.md#phrase-put).

Table: From one count to another

| From | To | Expression |
| --- | --- | --- |
| Bar number `b`, from 1 | First step | `(b - 1) * 16` |
| Step `s` | Bar number | `floor(s / 16) + 1` |
| Step `s` | Beat in its bar, from 1 | `floor(s % 16 / 4) + 1` |
| Beats | Steps | `beats * 4` |

```spl alone
def place(s)
  return f"bar {floor(s / 16) + 1}, beat {floor(s % 16 / 4) + 1}, step {s % 4 + 1}"
end
say place(0)
say place(22)
```

```result
bar 1, beat 1, step 1
bar 2, beat 2, step 3
```

## Tempo and seconds

`song.bpm` is the tempo in beats per minute, from 1 to 1000. A beat is 60 divided by the tempo, in seconds, and a step is a quarter of that.

```spl alone
def step_seconds()
  return 60 / song.bpm / 4
end
song.bpm value=120
say step_seconds()
say f"{32 * step_seconds()} seconds for two bars"
```

```result
0.125
4 seconds for two bars
```

A song can also have changes of tempo along its length. They are set by hand or with [`tempo`](ref/ref-repl.md#session) in the console, and are in `song.tempo`. In such a song the formula holds only where the tempo is that of `song.bpm`.

Scripts seldom need seconds. Echoes, slow oscillators and lanes can be set in fractions of a bar, and they follow the tempo.

## The length of a step on a track

Each track has a division, the length of one step of its patterns. The usual value is 1/16. With 1/8, the same pattern plays at half the speed.

Table: Divisions of a track

| `track.div value=` | A step lasts | 16 steps last |
| --- | --- | --- |
| `"1/8"` | 2 sixteenths | 2 bars |
| `"1/16"` | 1 sixteenth | 1 bar |
| `"1/32"` | 1/2 sixteenth | 1/2 bar |
| `"1/8 T"` | 4/3 sixteenths | 1 1/3 bars |
| `"1/16 T"` | 2/3 sixteenth | 2/3 bar |

`s` and `l` count the track's own steps, so a script writes the same notes whatever the division is.

## Meter

The engine counts bars of 16 steps, whatever meter the song has. The [time signature](timeline.md) of a song changes how the Studio draws its bars and which grid it uses for them. It does not change the length of a section, or the meaning of `bar=` in a command.

To write in another meter, choose the length of the patterns. A pattern in 3/4 has 12 steps to a bar, and one in 7/8 has 14.

```spl
song.init
track.select track=0
pattern.length value=12
note.add notes=[{s: 0, n: 0, v: 110}, {s: 4, n: 3, v: 80}, {s: 8, n: 3, v: 80}]
say song.tracks[0].patterns[0].len
```

The pattern has a kick and two hats, and repeats every three beats. Five bars of 3/4 end 4 steps before the end of four bars of 16 steps. Where the lengths do not meet, a section cuts the last repetition short.

To make a section end with a pattern, give it a number of bars that holds whole repetitions: for 12 steps, a multiple of 3 bars.

## Patterns of different lengths

Each track repeats its own pattern at the pattern's own length. Patterns of 16 and 12 steps start together again after 48 steps, the smallest length that both divide.

```spl alone
def meet(a, b)
  let n = a
  while n % b != 0
    n = n + a
  end
  return n
end
say meet(16, 12)
say f"{meet(16, 7) / 16} bars"
```

```result
48
7 bars
```

A section begins its patterns again from their first step. With [`track.clock value="FREE"`](ref/cmd-track.md#track-clock), a track counts on from the start of the song instead.

The cell plays a pattern of 16 steps against one that is as long as the control says. Listen for the higher line, which starts at another place in each bar unless its length divides 16.

```spl
use "widgets"
let steps_ = slider("steps_", "Length of the second pattern", 3, 16, 7)
```

```spl
song.init
song.bpm value=110
track.select track=0
note.add notes=[{s: 0, n: 0}, {s: 8, n: 0}]
preset.load for="patch" name="Synth pluck" track=2
track.select track=2
pattern.length value=steps_.value
note.add notes=[{s: 0, n: 72, l: 1, v: 110}, {s: 2, n: 67, l: 1, v: 80}]
```

## Lanes

A lane is a row of values, one for each step, that moves a control while its pattern plays. It has the length of its pattern unless [`lane.length`](ref/cmd-automation.md#lane-length) gives it another. A lane with 12 steps in a pattern of 16 repeats at 12 and shifts against the notes, in the same way as two patterns of different lengths.

[`lane.play`](ref/cmd-automation.md#lane-play) chooses what happens at the end.

Table: How a lane goes on

| `v=` | The lane |
| --- | --- |
| 0 | LOOP: starts again |
| 1 | ONCE: plays once, and keeps its last value |
| 2 | PINGPONG: goes forwards, and then backwards |

## Sections

A section plays one scene for a number of bars. `section.bars section=0 bars=8` sets it. A pattern shorter than the section repeats, and one longer than the section is cut at its end.

```spl alone
section.bars section=0 bars=4
let section_ = song.sections[0]
let pattern_ = song.tracks[2].patterns[0]
say f"{section_.bars * 16 / pattern_.len} times"
```

```result
4 times
```

## Late and early

Four settings move a note away from its step. The pattern keeps the step, so each can be turned back.

Table: What moves a note in time

| Setting | Moves | Set by |
| --- | --- | --- |
| `o` of a note | One note, by hundredths of a step, -100 to 100 | `note.add`, `sel.field` |
| Swing | How much of each pair of steps the first one takes, in percent, on all tracks. 50 is even, 66 the long and short of a triplet, and at 75 the second step is half a step late. A song whose `swingDiv` is 8 swings pairs of eighth notes, and the sixteenths between go with them. | [`song.swing`](ref/cmd-song.md#song-swing) |
| Groove | A whole track, by up to half a sixteenth. Below 0 it is earlier. | [`track.groove`](ref/cmd-track.md#track-groove) |
| Human | Each note of a track, by a small amount that differs from note to note | [`track.human`](ref/cmd-track.md#track-human) |

```spl alone
track.select track=0
note.add notes=[{s: 4, n: 1, v: 110, o: 12}]
song.swing value=58
track.groove value=-10
say song.tracks[0].patterns[0].notes[0].o
```

```result
12
```

Positions between steps can also be written directly, as `s: 4.12`. Prefer `o` for feel and a fraction in `s` for rhythm. The note editor shows `o` as **TIMING**.

## Durations written as text

A few commands take a length as text, such as `"1/8"`, `"dotted 1/8"`, `"2 beats"` or `"6 steps"`. [`loop.length`](ref/cmd-loop.md#loop-length) is one.

```spl alone
loop.length loop=0 value="2 beats"
say here.tapeTimes["2 beats"]
say here.tapeTimes["dotted 1/8"]
```

```result
8
3
```

A text that the command cannot read is refused with a list of what it can.

```text wrong
loop.length loop=0 value="a while"
```

```result
Line 1: CHOOSE 1 TO 64 STEPS. TRY "1/8", "3 BEATS" OR "2 BARS". USE "FREE" TO STOP BY HAND.
```

## Related topics

- [The song in a script](spl-song.md)
- [Notes and the note editor](notes.md)
- [Rhythm](rhythm.md)
- [Automation](automation.md)
