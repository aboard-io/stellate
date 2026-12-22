# Rhythm from numbers

<!-- guide -->

A meter says how many beats a bar has. A Euclidean rhythm spreads a number of hits over a number of steps as evenly as it can. This page sets the meter and swing of a song, and makes rhythms from numbers.

## Purpose

Use these methods to find a drum part or a repeating figure without drawing each step. A few numbers give a rhythm, and a change to one number gives a relative of it.

To draw a beat step by step, use [the note editor](notes.md). To make a rhythm while the song plays and keep the pattern as it is, use [the EUCLID mangle](ref/ref-mangles.md#euclid). To run tracks at different speeds, use [clocks](clocks.md).

## The meter window

![The meter window: 1 the picture of a bar, 2 the swing, 3 the common meters, 4 any other meter](img/rhythm-meter.png)

The program counts in steps, and a step is a sixteenth note. A bar of 4/4 has 16 steps, a bar of 3/4 has 12 and a bar of 7/8 has 14.

The picture at the top shows one bar. Each block is a beat, and the first beat is the tallest. The blue marks under the blocks are the sixteenths that swing moves.

Table: The controls of the meter window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SWING** | 50 to 75% | 50% | Delays the second sixteenth of each pair. 50% is straight, and 66% is close to a triplet. |
| The common meters | 14 buttons | **4/4** | Sets the number of beats and the length of a beat at once. |
| **−**, **+** | 1 to 32 beats | 4 | Sets how many beats the bar has. You can also type the number. |
| **over** | **1**, **2**, **4**, **8**, **16** | 4 | Sets the length of a beat: 4 is a quarter note. |
| **DONE** | Button | none | Closes the window. |

The common meters are in three groups: **In twos, threes and fours**, **Beats of three** and **Uneven**.

## Setting the meter and swing

To change the meter:

1. Click the meter button in the top bar, which shows **4/4** in a new song.
   A menu of common meters opens.
2. Choose a meter.
   The bars on the timeline change width.
3. Open the menu again.
4. If the patterns must start again at each bar, choose the last item, for patterns one bar long.
   The patterns of the selected section get the length of one bar of the meter.

To set the swing:

1. Click the meter button in the top bar.
2. Choose **Another meter, and swing**.
   The meter window opens.
3. Drag **SWING** to the right.
   Every second sixteenth comes later.
4. Click **DONE**.

## Making a Euclidean rhythm

The quickest way is [the command line](repl.md). `euclid 5 16` writes 5 hits over 16 steps into the pattern of the selected track, and replaces its notes.

To write a Euclidean rhythm by command:

1. Click the line beside **RUN** in the REPL row of the timeline.
2. Type `in b s 3` to work on the bass track in section 3.
3. Press Return.
4. Type `euclid 5 16`.
5. Press Return.
   The log shows the rhythm as a row of X and full stops.

## In SPL

[`euclid`](ref/lib-euclid.md#euclid) takes the steps, the hits and a turn. It gives a list with true for each step that has a hit. Three hits in eight steps make the tresillo of Cuban music.

```spl
use "euclid"
euclid(8, 3, 0)
```

[`picture`](ref/lib-euclid.md#picture) draws the same list as text. This cell shows 2 to 7 hits in 8 steps and in 16.

```spl
for hits in range(2, 8)
  say hits + " in 8   " + picture(8, hits, 0) + "      " + hits + " in 16   " + picture(16, hits, 0)
end
```

### Four pads, four counts

Each pad of the kit has its own count here. The first cell makes the knobs. The last knob starts the bell at another place in the same rhythm.

```spl
use "widgets"
let kicks = knob("kicks", "Kick", 1, 8, 4)
let snares = knob("snares", "Snare", 0, 8, 2)
let hats = knob("hats", "Hat", 0, 16, 11)
let bells = knob("bells", "Bell", 0, 13, 5)
let spin = knob("spin", "Turn the bell", 0, 15, 3)
```

[`onsets`](ref/lib-euclid.md#onsets) gives the steps that have a hit, ready to become notes. Turn a knob while this plays, and listen for the hits that move.

```spl
use "songs"
song.init
song.name value="FOUR COUNTS"
song.bpm value=108
drums(0, "KIT", "Rhythm box kit", 80, [0, 0, 12])
def wheel(pad, hits, turn, level)
  let out = []
  if hits > 0
    for s in onsets(16, hits, turn)
      push(out, {s: s, n: pad, l: 1, v: s % 4 == 0 ? level : level - 22})
    end
  end
  return out
end
note.add notes=wheel(0, kicks.value, 0, 116) + wheel(1, snares.value, 12, 112) + wheel(3, hats.value, 0, 84) + wheel(7, bells.value, spin.value, 78)
```

### A bar that you draw

A step grid is a control with a row for each pad. Drag across the squares to fill them.

```spl
let grid = stepgrid("grid", "Your bar", ["KICK", "SNARE", "CLAP", "HAT"], [
  "x.....x...x.....",
  "....x.......x..x",
  "............x...",
  "x.x.x.x.x.x.x.x."])
let swing_ = slider("swing_", "Swing", 50, 75, 58)
```

This cell plays the grid. Move the slider and listen to the hats: every second one comes later.

```spl
song.init
song.name value="DRAWN"
song.bpm value=94
drums(0, "KIT", "Boom kit", 80, [0, 0, 12])
beat("DRAWN", {K: grid.value[0], S: grid.value[1], C: grid.value[2], H: grid.value[3]}, 104, 72, 118, 0)
song.swing value=swing_.value
```

### Patterns of different lengths

Patterns on different tracks can have different lengths, and each one repeats at its own length. These four last 16, 12, 10 and 14 steps. All four start together again after 1680 steps, which is 105 bars. Listen for the way the figures drift apart.

```spl
song.init
song.name value="FOUR LENGTHS"
song.bpm value=120
song.scale value="DORIAN"
let loops = [[2, 16, 5, 60], [3, 12, 4, 67], [5, 10, 3, 72], [7, 14, 5, 77]]
for x in loops as i
  setup(x[0], 0, "LOOP " + x[1], 62, [20, 0, 30])
  track.pan t=x[0] value=[-40, 30, -15, 44][i]
  pattern.len value=x[1]
  let notes = []
  for s in onsets(x[1], x[2], 0) as j
    push(notes, {s: s, n: x[3] + [0, 3, 7, 10, 12][j], l: 2, v: 92 - j * 6})
  end
  note.add notes=notes
end
section.bars k=0 bars=32
```

### A bar of seven

A meter of 7/8 has 14 steps. The bar here is two groups of 4 steps and one group of 6, and the kick marks the start of each group.

```spl
song.init
song.name value="SEVEN"
song.bpm value=126
drums(0, "KIT", "Electro kit", 80, [0, 0, 10])
pattern.len value=14
let groups = [4, 4, 6]
let at = 0
for g in groups
  note.add notes=[{s: at, n: 0, l: 1, v: 114}, {s: at + g - 2, n: 1, l: 1, v: 96}]
  at = at + g
end
for s in range(0, 14, 2)
  note.add notes=[{s: s, n: 3, l: 1, v: s == 0 ? 90 : 68}]
end
```

## Notes

- Swing belongs to the whole song. It moves sixteenths, so a part in eighth notes does not change.
- A change of meter moves the bar lines. It does not change the notes of a pattern or its length.
- A Euclidean rhythm with no turn starts with a hit on the first step.

## Related topics

- [The euclid library](ref/lib-euclid.md): the functions on this page.
- [The rhythm library](ref/lib-rhythm.md): fractions of a bar, and counting aloud.
- [Drum kits](drum-kits.md): the pads and the sounds behind them.
- [Clocks](clocks.md): how to run a track faster or slower than the song.
- [Mangles](mangles.md): how to make rhythms while the song plays.
