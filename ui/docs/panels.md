# Panels and controls

<!-- language -->

A control is a slider, a switch, a menu or another object that a script puts on the screen and reads. A panel is a list of controls. This chapter covers controls in a document cell, controls on a picture, and labels on a design.

## Where a script can make controls

Table: Controls by place

| Place | How the script makes them | What a change does |
| --- | --- | --- |
| A cell of a document | `use "widgets"`, and a control as a value | Runs the cell again, and every cell that uses it. |
| A picture made of shapes | `use "controls"`, and a list named `panel` | Runs the script again and draws the picture. |
| An effect | `knob` and `control` lines | Changes the sound: see [The effect block](effects.md#knobs). |
| A voice or a pixel picture | [`design.control`](ref/cmd-design.md#design-control) | Changes the sound or the picture. |

## A control is a map

A function such as `knob` returns a [map](spl-types.md) with the key, the label, the range and the value of the control. Read `.value` to use it.

```spl
use "widgets"
let warmth = knob("warmth", "Warmth", 0, 100, 40)
say warmth.value
```

Drag the control up or down. The cell runs again, and `say` prints the new number.

The first argument of every control is its key. The value that a person sets is kept under the key, so each control needs a key of its own. A key starts with a letter and has at most 64 letters, digits and underscores.

## Controls in a document

Table: Functions that make a control

| Function | Control | What to read |
| --- | --- | --- |
| [`knob(key, label, low, high, start)`](ref/lib-widgets.md#knob) | A knob | `.value`, a whole number |
| [`slider(key, label, low, high, start)`](ref/lib-controls.md#slider) | A slider | `.value`, a whole number |
| [`toggle(key, label, start)`](ref/lib-widgets.md#toggle) | A switch | `.value`, true or false |
| [`choice(key, label, names, start)`](ref/lib-controls.md#choice) | A menu | `.value`, the place from 0, and `.selected`, the name |
| [`steps(key, label, start)`](ref/lib-controls.md#steps) | A row of switches | `.value`, a list of 0 and 1 |
| [`stepgrid(key, label, rows, start)`](ref/lib-widgets.md#stepgrid) | A grid of steps with a name for each row | `.value`, a list with a string of `x` and `.` for each row |
| [`xypad(key, across, up, x, y)`](ref/lib-widgets.md#xypad) | A square pad | `.x` and `.y`, 0 to 100 |
| [`wavecube(key, table, x, y, z)`](ref/lib-widgets.md#wavecube) | A wave cube with a point | `.x`, `.y` and `.z`, 0 to 127 |
| [`field(key, label, limit, start)`](ref/lib-controls.md#field) | A line of text | `.value`, a string |

This cell makes one of each of the common kinds.

```spl
let k1 = knob("k1", "Knob", 0, 100, 50)
let k2 = slider("k2", "Slider", 0, 100, 50)
let k3 = toggle("k3", "On or off", true)
let k4 = choice("k4", "Choice", ["LOW", "MIDDLE", "HIGH"], 1)
let k5 = xypad("k5", "Across", "Up", 30, 70)
let k6 = steps("k6", "Steps", [1, 0, 0, 1, 0, 0, 1, 0])
let k7 = field("k7", "Words", 24, "hello")
say k4.value
say k4.selected
say f"{k5.x} across, {k5.y} up"
```

The controls appear under the cell that makes them. Put the controls in one cell and the music in the next, so that only the music is written again.

### Controls from a loop

A list of controls shows every control in it. This cell makes the eight drawbars of an organ.

```spl
let bars_ = []
for foot in ["16", "8", "5 1/3", "4", "2 2/3", "2", "1 3/5", "1"] as i
  push(bars_, slider(f"bar{i}", foot, 0, 8, [8, 8, 6, 4, 0, 3, 0, 2][i]))
end
bars_
```

The next cell adds eight sine waves in the amounts of the drawbars, and gives the result to an operator as its wave.

```spl
use "songs"
song.init
song.name value="DRAWBARS"
song.bpm value=92
song.key value=7
let parts_ = [1, 2, 3, 4, 6, 8, 10, 12]
let wave_ = []
for i in 0..256
  let v = 0
  for p in parts_ as k
    v = v + bars_[k].value / 8 * sin(i / 256 * 6.2832 * p)
  end
  push(wave_, v / 5)
end
setup(2, 0, "ORGAN", 76, [0, 30, 24])
sound.put sound={patch: {ops: [{type: "TABLE", table: "SAW", level: 100}]}}
cube.put name="PIPES" frames=[wave_, wave_]
op.shape operator=0 table="PIPES" x=0
phrase.put track=2 bar=1 bars=4 text="[g3,d4,b4]@6 [a3,d4,c5]@2 [b3,d4,d5]@8 | [c4,e4,g4]@8 [b3,d4,g4]@8 | [a3,c4,e4,g4]@8 [d3,c4,f#4]@8 | [g3,b3,d4,g4]@16"
wave_
```

Move the bar named 16. Listen for the octave below the note.

### Controls that depend on a choice

A cell runs from its first line each time, so the controls can depend on another control. Here the second slider appears only when the choice needs it.

```spl
let what_ = choice("what_", "Bass", ["ONE NOTE", "WALKING", "OCTAVES"], 0)
let more_ = what_.value == 1 ? [slider("reach", "How far it walks", 1, 7, 4)] : what_.value == 2 ? [slider("every", "Jump every", 2, 4, 2)] : []
more_
```

```spl
use "theory"
song.init
song.name value="BASS PANEL"
song.bpm value=112
song.key value=2
song.scale value="DORIAN"
setup(1, 1, "BASS", 78, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
pattern.length value=32
let run_ = scale_run("D2", "DORIAN", 15)
let out = []
for i in 0..16
  let n = 38
  if what_.value == 1
    let far = more_[0].value
    let at = i % (far * 2)
    n = run_[at < far ? at : far * 2 - at]
  elif what_.value == 2
    n = i % more_[0].value == more_[0].value - 1 ? 50 : 38
  end
  push(out, {s: i * 2, n: n, l: 1, v: i % 4 == 0 ? 112 : 88})
end
note.add notes=out
drums(0, "DRUMS", "Club kit", 72, [0, 0, 8])
beat("BEAT", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 104, 68, 118, 0)
```

### One control for several settings

A control can set more than one value. This one is named Distance. It lowers the level, lowers the high frequencies and raises the reverb.

```spl
let far_ = slider("far_", "Distance", 0, 100, 30)
```

```spl
song.init
song.name value="DOWN THE HALL"
song.bpm value=76
song.key value=0
setup(2, 0, "PIANO", round(88 - far_.value * 0.4), [0, 0, round(4 + far_.value * 0.7)])
preset.load for="patch" name="Felt piano, sampled" track=2
phrase.put track=2 bar=1 bars=4 text="[c3,g3,e4]@6 d4@2 c4@8 | [a2,e3,c4]@6 b3@2 a3@8 | [f2,c3,a3]@8 [g2,d3,b3]@8 | [c3,g3,c4]@16"
track.eq track=2 band="high" value=round(66 - far_.value * 0.6)
```

Compare the two ends of the slider while the part plays.

## Controls on a design

After a design is made, `design.control` gives its knob number `k` a label. `k` counts from 0. This cell makes an effect with two knobs and two controls that move them.

```spl
let rate_ = knob("rate_", "Speed", 0, 100, 30)
let lean_ = knob("lean_", "Lean", 0, 100, 70)
```

```spl
use "effects"
song.init
song.name value="SEESAW"
song.bpm value=96
setup(2, 0, "KEYS", 80, [0, 0, 16])
preset.load for="patch" name="Tine piano, FM" track=2
phrase.put track=2 bar=1 bars=2 text="[e3,b3,g4]@8 [d3,a3,f#4]@8 | [c3,g3,e4]@8 [d3,a3,f#4]@8"
effect "SEESAW"
  about "Lean the sound to one side, then the other."
  knob RATE = 30
  knob LEAN = 70
  control RATE "Speed" linear 0.2 6 "Hz" "How often it tips."
  control LEAN "Lean" linear 0 100 "%" "How far it tips."
  let turn_ = phaseHz(scaled(RATE))
  let swing_ = sinTurns(turn_) * LEAN
  left = left * (1 - max(0, swing_))
  right = right * (1 + min(0, swing_))
end
track.select track=2
design.use
turn("RATE", rate_.value)
turn("LEAN", lean_.value)
```

In an effect the `control` line does the work. For a voice or a pixel picture, write a command for each knob after the design:

```text
design.control knob=0 label="Brightness" group="Filter" unit="%" tip="Opens the filter."
design.control knob=1 label="Pulse" group="Oscillator" low=50 high=96 unit="%" tip="Sets the width of the pulse."
```

Table: Settings of design.control

| Setting | Value |
| --- | --- |
| `k` | The knob, from 0. |
| `label` | At most 16 characters. |
| `group` | A heading over this control and those that follow it, in at most 16 characters. |
| `low`, `high` | The numbers shown at the two ends. |
| `unit` | At most 5 characters after the number. |
| `scale` | `"exp"`, `"steps"` or `"switch"`. Without it, the numbers move evenly. |
| `tip` | At most 140 characters. |
| `start` | For a picture, where the control starts, 0 to 255. |

The controls stand in the order of the commands. The range, the unit and the scale change only what is shown.

## Controls that change notes

A cell can write a part and change its notes by rules that you set with controls. This cell writes a line, and moves every note on the third step of a beat by one or two octaves.

```spl
let jump = slider("jump", "Octaves", -2, 2, 1)
let louder = slider("louder", "Louder by", 0, 40, 20)
```

```spl
use "songs"
song.init
song.name value="OCTAVE PARTNERS"
song.bpm value=108
setup(1, 1, "BASS", 78, [0, 0, 0])
preset.load for="patch" name="Square bass" track=1
pattern.length value=16
let line_ = []
for n in [40, 40, 43, 40, 45, 40, 47, 43] as i
  let turn_ = i % 2 == 1
  push(line_, {s: i * 2, n: turn_ ? n + 12 * jump.value : n, l: 2, v: turn_ ? 84 + louder.value : 84})
end
note.add notes=line_
line_
```

Move "Octaves" and compare the notes under the cell. **Use as the song** makes the result your song.

To change the notes of a pattern each time it plays, and to leave the notes themselves as they are, write [a mangle](spl-mangles.md).

## Controls on a picture

A picture made of shapes takes `slider`, `choice`, `steps` and `field` from `use "controls"`. List them in `panel`.

```spl
use "controls"
let size = slider("size", "Diameter", 8, 160, 80)
let panel = [size]
song.init
motion.new bars=1
motion.add kind="OVAL" x=160 y=100 width=size.value height=size.value colour=6
motion.air layer=0
```

Use the name `panel` for the list, so that the controls belong to the picture when the script is a file of the Library.

## Limits

Table: Limits of the controls

| Control | Limit |
| --- | --- |
| `slider`, `knob` | Whole numbers. A start outside the range moves to the nearest end. |
| `choice` | A start after the last name gives the last name. |
| `xypad` | 0 to 100 in both directions. |
| `wavecube` | 0 to 127 in each direction. |
| `field` | One line, with the number of characters that you give as the limit. |

## Errors

A wrong control gives the error of the function that made it. A missing argument is the most common:

```text wrong
use "widgets"
let k = knob("k", "Knob", 0, 100)
```

```result
Line 2: knob takes 5, not 4. Try knob(key, label, low, high, initial)
```

## Related topics

- [The widgets library](ref/lib-widgets.md): every function for a document, with examples.
- [The controls library](ref/lib-controls.md): sliders, menus, steps and lines of text.
- [Documents](documents.md): how the cells of a document depend on each other.
- [The effect block](effects.md#the-front-of-the-effect): the controls and the picture of an effect.
- [Writing a library](libraries.md): how to add a panel to STELLATE.
