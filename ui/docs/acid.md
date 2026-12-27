# An acid line

<!-- tutorial -->

An acid line is a bass line of sixteen steps in which some notes slide into the next one and a low-pass filter opens and closes. This tutorial builds one in six stages, with one change of the sound in each.

## What you make

You make a song with a bass line, a filter that moves over four bars, a drum pattern and a second line made by a mangle. By the end you can write slides and accents, set a filter from a pad, and draw a lane from a formula.

## Before you start

- Press the button under each cell in order. A cell that makes a sound has **Hear**, and the others have **Run**.
- Know that a cell does not change your song. Press **Use as the song** under a cell to open what it made as the song.
- Read [Notes](notes.md) first if steps and velocity are new to you.

## Write sixteen plain steps

This cell makes an empty song, loads the bass sound `Acid bass` and writes one short note on each step. `n` is the pitch, and 33 is a low A. The list `line` holds how many semitones each note is above it.

```spl
use "songs"
song.init
song.name value="ACID FROM NOTHING"
song.bpm value=126
song.key value=9
song.scale value="MINOR"

track.select track=1
track.mode mode=1
preset.load for="patch" name="Acid bass" track=1
let line = [0, 0, 12, 0, 3, 0, 10, 12, 0, 0, 7, 0, 5, 3, 0, 10]
let notes = []
for up in line as s
  push(notes, {s: s, n: 33 + up, l: 1, v: 92})
end
note.add notes=notes
pattern.name value="PLAIN"
```

Listen to the line go round twice. Every note has the same length and the same velocity.

## Add slides and accents

A slide joins a note to the one before it. The pitch glides, and the envelope of the filter does not start again. The step before a slide needs a note. An accent plays a note harder and opens the filter further. In a note, `g: 1` is a slide and `a: 1` is an accent.

The function in this cell makes a line from three lists. In the second, a full stop is a rest. In the third, `_` marks a slide and `^` an accent.

```spl
def acid(ups, gates, marks)
  let out = []
  for up in ups as s
    if gates[s] != "."
      let x = {s: s, n: 33 + up, l: 1, v: 92}
      if marks[s] == "_"
        x.g = 1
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

This cell replaces the plain notes.

```spl
pattern.clear
note.add notes=acid(line, "xx.xxxxx.xxxx.xx", "^..._^._...^_..^")
pattern.name value="SLID"
```

Listen for the glides into steps 5, 8 and 13, and for the louder notes, which are brighter as well.

## Set the filter

This cell makes the controls. **Cutoff** is the frequency above which the filter takes the sound away. **Ring** is the resonance, which makes the filter louder at that frequency.

```spl
use "widgets"
let squelch = xypad("squelch", "Cutoff", "Ring", 35, 78)
let bite = knob("bite", "Envelope", 0, 63, 38)
let dirt = knob("dirt", "Drive", 0, 100, 35)
```

This cell gives the values to the sound.

```spl
patch.value key="cut" value=20 + round(squelch.x * 0.9)
patch.value key="res" value=round(squelch.y * 1.2)
patch.value key="fenv" value=bite.value
patch.value key="drive" value=dirt.value
```

Drag across the pad from left to right while the line plays. The sound gets brighter. Drag up, and a whistle appears at the cutoff. Raise **Envelope** to make each note open the filter further.

## Write the filter as a lane

A lane is a row of values under a pattern, with one for each step. This cell makes the pattern four bars long and writes one turn of a sine wave as the lane of the cutoff.

```spl
let four = []
for bar in 0..4
  four = four + shift_notes(acid(line, "xx.xxxxx.xxxx.xx", "^..._^._...^_..^"), bar * 16)
end
pattern.clear
pattern.length value=64
note.add notes=four
let turn = []
for s in 0..64
  push(turn, 50 + round(42 * sin(s / 64 * 6.2832 - 1.57)))
end
lane("CUTOFF", turn)
turn
```

The plot under the cell shows the lane. Listen for the filter, which is widest in the middle of the four bars.

## Add drums and a second line

This cell adds a drum pattern and a second acid sound on another track. The second track has an [`ACID` mangle](mangles.md), which makes a line from a seed. The same seed gives the same line.

```spl
drums(0, "KIT", "Club kit", 72, [0, 0, 8])
beat("ROOM", {
  K: "x...x...x...x...",
  C: "....x.......x...",
  O: "..x...x...x...x.",
  H: "x.xxx.xxx.xxx.xx"
}, 104, 66, 120, 0)

setup(2, 1, "ANSWER", 34, [30, 0, 14])
preset.load for="patch" name="Acid bass" track=2
preset.load for="fx" slot=0 name="Dotted-eighth echo"
track.pan track=2 value=26
note.add notes=[{s: 0, n: 45, l: 1, v: 100}]
mangle.add type="ACID"
mangle.param slot=0 setting="seed" value=88
mangle.param slot=0 setting="density" value=55
mangle.param slot=0 setting="lock" value=1
```

Listen for the second line, at the right and with an echo. Change `value=88` after `"seed"` to another number, and press the button under the cell to get another line.

## Where to go next

- [Follow along: Acid house](play-acid.md): the same style in one bar.
- [Filters](filters.md): every kind of filter and its controls.
- [Automation](automation.md): lanes drawn by hand.
- [The Library](library.md): Acid Line, a whole song of this kind, stands on the shelf **Songs**, in **Demo songs**.
