# Rhythm from numbers

<!-- Writing 3 -->

Many of the world's rhythms are one sum: spread some hits over some steps as evenly as they will go. This page builds a groove from that and then bends it.

## Three in eight

```spl
use "euclid"
euclid(8, 3, 0)
```

`euclid(steps, hits, turn)` gives true or false for each step. Three in eight is the tresillo. Five in eight is the cinquillo. Turn it and it starts somewhere else in the same necklace.

```spl
for hits in range(2, 8)
  say hits + " in 8   " + picture(8, hits, 0) + "      " + hits + " in 16   " + picture(16, hits, 0)
end
```

## Four wheels

Each pad gets its own count. Turn the knobs while it plays.

```spl
use "widgets"
let kicks = knob("kicks", "Kick", 1, 8, 4)
let snares = knob("snares", "Snare", 0, 8, 2)
let hats = knob("hats", "Hat", 0, 16, 11)
let bells = knob("bells", "Bell", 0, 13, 5)
let spin = knob("spin", "Turn the bell", 0, 15, 3)
```

```spl
use "songs"
song.init
song.name value="FOUR WHEELS"
song.bpm value=108
drums(0, "KIT", "RHYTHM BOX", 80, [0, 0, 12])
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

## A bar you draw

This grid is a control like any other. Drag across it to fill it in.

```spl
let grid = stepgrid("grid", "Your bar", ["KICK", "SNARE", "CLAP", "HAT"], [
  "x.....x...x.....",
  "....x.......x..x",
  "............x...",
  "x.x.x.x.x.x.x.x."])
```

```spl
song.init
song.name value="DRAWN"
song.bpm value=94
drums(0, "KIT", "BOOM", 80, [0, 0, 12])
beat("DRAWN", {K: grid.value[0], S: grid.value[1], C: grid.value[2], H: grid.value[3]}, 104, 72, 118, 0)
song.swing value=58
```

`song.swing` delays every second sixteenth. 50 is straight, and 66 is a triplet.

## Different lengths at once

Patterns on different tracks can have different lengths. These loops of 16, 12, 10 and 14 steps meet again after 1680 steps, which is 105 bars.

```spl
song.init
song.name value="FOUR LENGTHS"
song.bpm value=120
song.scale value="DORIAN"
let loops = [[2, 16, 5, "", 60], [3, 12, 4, "", 67], [5, 10, 3, "", 72], [7, 14, 5, "", 77]]
let sounds = ["WOOD BAR", "KS PLUCK", "FM PLUCK", "TABLE BELLS"]
for x in loops as i
  setup(x[0], 0, "LOOP " + x[1], 62, [20, 0, 30])
  preset.load for="patch" name=sounds[i] t=x[0]
  track.pan t=x[0] value=[-40, 30, -15, 44][i]
  pattern.len value=x[1]
  let notes = []
  for s in onsets(x[1], x[2], 0) as j
    push(notes, {s: s, n: x[4] + [0, 3, 7, 10, 12][j], l: 2, v: 92 - j * 6})
  end
  note.add notes=notes
end
preset.load for="fx" slot=2 name="SMALL HALL"
section.bars k=0 bars=32
```
