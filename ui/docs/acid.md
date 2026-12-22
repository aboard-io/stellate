# An acid line from nothing

<!-- Sounds 2 -->

Acid is one bass sound, sixteen steps, and somebody's hand on a filter. We will build it a part at a time so you can hear what each part does.

## Sixteen steps

Start with a plain line. The preset is ACID BOX: one oscillator into a filter that rings. `n` is a note's key number, and 33 is a low A.

```spl
use "songs"
song.init
song.name value="ACID FROM NOTHING"
song.bpm value=126
song.key value=9
song.scale value="MINOR"

track.select t=1
track.mode v=1
preset.load for="patch" name="ACID BOX" t=1
let line = [0, 0, 12, 0, 3, 0, 10, 12, 0, 0, 7, 0, 5, 3, 0, 10]
let notes = []
for up in line as s
  push(notes, {s: s, n: 33 + up, l: 1, v: 92})
end
note.add notes=notes
pattern.name value="PLAIN"
```

It is even, and a little dull. Every note is the same length and the same weight.

## Slides and accents

A slide holds a note into the next, so the pitch glides and the filter is not struck again. An accent hits harder and pushes the filter open. In a note these are `g: 1` and `a: 1`.

A function keeps the pattern in one place. Below, `_` in the third line slides into the step and `^` accents it.

```spl
def acid(ups, gates, marks)
  let out = []
  for up in ups as s
    if gates[s] != "."
      let x = {s: s, n: 33 + up, l: 1, v: 92}
      if marks[s] == "_"
        x.g = 1
        x.l = 2
      end
      if marks[s] == "^"
        x.a = 1
        x.v = 122
      end
      push(out, x)
    end
  end
  return out
end
```

```spl
pattern.clear
note.add notes=acid(line, "xx.xxxxx.xxxx.xx", "^.._^..._..^._.^")
pattern.name value="SLID"
```

## The hand on the filter

Now the part everyone waits for. Press RUN on the box after the controls, then drag across the pad. Left to right opens the filter. Up makes it ring.

```spl
use "widgets"
let squelch = xypad("squelch", "Cutoff", "Ring", 35, 78)
let bite = knob("bite", "Envelope", 0, 63, 38)
let dirt = knob("dirt", "Drive", 0, 100, 35)
```

```spl
patch.value key="cut" value=20 + round(squelch.x * 0.9)
patch.value key="res" value=round(squelch.y * 1.2)
patch.value key="fenv" value=bite.value
patch.value key="drive" value=dirt.value
```

## A hand that is written down

A lane is a row of values under a pattern, one a step. This one makes the pattern four bars long and turns the cutoff up and back with a sine.

```spl
let four = []
for bar in range(4)
  four = four + shift_notes(acid(line, "xx.xxxxx.xxxx.xx", "^.._^..._..^._.^"), bar * 16)
end
pattern.clear
pattern.len value=64
note.add notes=four
let turn = []
for s in range(64)
  push(turn, 50 + round(42 * sin(s / 64 * 6.2832 - 1.57)))
end
lane("CUTOFF", turn)
turn
```

The plot is the lane itself. A cell that ends with a value shows it.

## The room it is played in

A kick on every beat, a clap, hats, and a second voice from the ACID mangle, which makes a line up from a seed and keeps it.

```spl
drums(0, "KIT", "CLUB", 72, [0, 0, 8])
beat("ROOM", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  O: "..x...x...x...x.",
  H: "x.xxx.xxx.xxx.xx"
}, 104, 66, 120, 0)

setup(2, 1, "ANSWER", 34, [30, 0, 14])
preset.load for="patch" name="ACID RUBBER" t=2
preset.load for="fx" slot=0 name="ECHO 1/8 DOT"
track.pan t=2 value=26
note.add notes=[{s: 0, n: 45, l: 1, v: 100}]
mangle.add type="ACID"
mangle.param i=0 k="seed" value=88
mangle.param i=0 k="density" value=55
mangle.param i=0 k="lock" value=1
```

Change the seed to any other number for a different answer. A song about this, with its parts coming and going, is [ACID LINE](#/source/songs/acid-line).
