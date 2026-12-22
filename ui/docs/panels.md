# Panels and controls

<!-- language -->

A control is a slider, a switch, a menu or another object that a script puts on the screen and reads. A panel is a list of controls. This chapter covers controls in a document cell, note tools in the full machine, and labels on a design.

## Where a script can make controls

Table: Controls by place

| Place | How the script makes them | What a change does |
| --- | --- | --- |
| A cell of a document | `use "widgets"`, and a control as a value | Runs the cell again, and every cell that uses it. |
| A note tool in the full machine | `use "panels"`, and a list named `panel` | Runs the script again and shows the changes, before the song has them. |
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

Turn the knob. The cell runs again, and `say` prints the new number.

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
say str(k5.x) + " across, " + str(k5.y) + " up"
```

The controls appear under the cell that makes them. Put the controls in one cell and the music in the next, so that only the music is written again.

### Controls from a loop

A list of controls shows every control in it. This cell makes the eight drawbars of an organ.

```spl
let bars_ = []
for foot in ["16", "8", "5 1/3", "4", "2 2/3", "2", "1 3/5", "1"] as i
  push(bars_, slider("bar" + str(i), foot, 0, 8, [8, 8, 6, 4, 0, 3, 0, 2][i]))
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
for i in range(256)
  let v = 0
  for p in parts_ as k
    v = v + bars_[k].value / 8 * sin(i / 256 * 6.2832 * p)
  end
  push(wave_, v / 5)
end
setup(2, 0, "ORGAN", 76, [0, 30, 24])
sound.init
table.put name="PIPES" frames=[wave_, wave_]
op.shape k=0 table="PIPES" x=0
phrase.put t=2 bar=1 bars=4 text="[g3,d4,b4]@6 [a3,d4,c5]@2 [b3,d4,d5]@8 | [c4,e4,g4]@8 [b3,d4,g4]@8 | [a3,c4,e4,g4]@8 [d3,c4,f#4]@8 | [g3,b3,d4,g4]@16"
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
preset.load for="patch" name="Fat saw bass" t=1
track.select t=1
pattern.len value=32
let run_ = scale_run("D2", "DORIAN", 15)
let out = []
for i in range(16)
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
preset.load for="patch" name="Felt piano, sampled" t=2
phrase.put t=2 bar=1 bars=4 text="[c3,g3,e4]@6 d4@2 c4@8 | [a2,e3,c4]@6 b3@2 a3@8 | [f2,c3,a3]@8 [g2,d3,b3]@8 | [c3,g3,c4]@16"
track.eq t=2 band="high" value=round(66 - far_.value * 0.6)
```

Compare the two ends of the slider while the part plays.

## Controls on a design

After a design is made, `design.control` gives its knob number `k` a label. `k` counts from 0. This cell makes an effect with two knobs and two controls that turn them.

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
preset.load for="patch" name="Tine piano, FM" t=2
phrase.put t=2 bar=1 bars=2 text="[e3,b3,g4]@8 [d3,a3,f#4]@8 | [c3,g3,e4]@8 [d3,a3,f#4]@8"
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
track.select t=2
design.use
turn("RATE", rate_.value)
turn("LEAN", lean_.value)
```

In an effect the `control` line does the work. For a voice or a pixel picture, write a command for each knob after the design:

```text
design.control k=0 label="Brightness" group="Filter" unit="%" tip="Opens the filter."
design.control k=1 label="Pulse" group="Oscillator" low=50 high=96 unit="%" tip="Sets the width of the pulse."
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

## A note tool

A note tool is a script that looks at the notes of a pattern, shows a panel, and offers a change. The song changes only when a person presses the button that keeps it. Note tools run in the full machine, which is the page `machine.html` at the address of the Studio.

The script sets these names:

Table: Names that a note tool sets

| Name | Value |
| --- | --- |
| `title` | The heading of the panel. |
| `panel` | A list of controls and buttons, in the order in which they stand. |
| `changes` | A list of changes to the notes. |
| `focus` | Which notes are selected afterwards: `"changed"`, `"added"` or `"none"`. It can be left out. |

The script runs again each time a control moves. This one moves every note on the third step of a beat by one or two octaves.

```text
use "panels"
let title = "Octave partners"
let amount = slider("oct", "Octaves", -2, 2, 1)
let changes = []
for note in here.notes as i
  if note.s % 4 == 2
    push(changes, {i: i, n: clamp(note.n + 12 * amount.value, 0, 127)})
  end
end
let panel = [
  amount,
  roll("Before and after"),
  button("before", "Original"),
  button("after", "Changed"),
  button("stop", "Stop"),
  button("apply", "Keep")
]
```

To try a note tool in the full machine:

1. Click the track in the list at the left.
2. Click **DESIGN** in the row of pages.
3. Click **SCRIPT**.
4. Paste the script into the box under **SPL**.
5. Click **RUN**.
   The editor takes in the text.
6. If no panel appears, click **RUN** again.
   The panel appears at the right in place of **OUTPUT**. Grey marks are the notes as they were and green marks are the changes.
7. Move the slider.
   The green marks move.
8. Click **Changed**.
   The changed notes play.
9. Click **Keep**.
   The pattern has the new notes and the panel closes. Undo brings the old notes back.

The note tools that the full machine has are on its NOTES page, under **TOOLS**. They are scripts too: [Moving accents](#/source/panels/accent), [Drifting rhythm](#/source/panels/drift), [Ripple](#/source/panels/ripple), [Pitch orbit](#/source/panels/orbit) and [Fold the melody](#/source/panels/fold).

### What a note tool can see

Table: What `here` holds in a note tool

| Name | Value |
| --- | --- |
| `here.notes` | The selected notes, or all notes when none is selected. In each, `s` is the step, `n` the pitch or the drum pad, `l` the length and `v` the velocity. |
| `here.lengths[i]` | The length in steps of the loop that note `i` is in. |
| `here.order` | The numbers of the notes in the order of time and then of pitch. |
| `here.track`, `here.pattern` | The track and the pattern. |
| `here.length` | The steps of the pattern. |
| `here.values` | What the person has set, by the keys of the controls. |

The drums of one pattern can have loops of different lengths. Use `here.lengths[i]`, and not `here.length`, to move a drum hit around its loop:

```text
use "panels"
let title = "One step later"
let changes = []
for note in here.notes as i
  push(changes, {i: i, s: (note.s + 1) % here.lengths[i]})
end
let panel = [roll("A step later"), button("after", "Listen"), button("apply", "Keep")]
```

### What a panel can hold

Table: The parts of a panel

| Function | Part |
| --- | --- |
| `slider`, `choice`, `field` | As in a document. |
| `steps(key, label, start)` | 1 to 12 switches. |
| [`caption(text)`](ref/lib-panels.md#caption) | A line of words. |
| [`roll(label)`](ref/lib-panels.md#roll) | A picture of the notes. Grey is before, green is after, red is a note that goes. |
| [`levels(label)`](ref/lib-panels.md#levels) | A bar for the velocity of each note. A white mark shows the velocity before. |
| [`keylights(label, low, notes)`](ref/lib-panels.md#keylights) | One octave of a keyboard with keys lit. `low` is a C. |
| [`presetbutton(key, label, value)`](ref/lib-panels.md#presetbutton) | A button that sets another control. |
| [`loopbutton(label, first, passes)`](ref/lib-panels.md#loopbutton) | A button that keeps the original and stores variations beside it. |
| [`button(action, label)`](ref/lib-panels.md#button) | A button that does one of the actions below. |

Table: Actions of a button

| Action | What it does |
| --- | --- |
| `"before"` | Plays the original notes. |
| `"after"` | Plays the changed notes. |
| `"sequence"` | Plays the cycle of the `loopbutton`. |
| `"stop"` | Stops. |
| `"apply"` | Writes the changes to the pattern. |

`knob`, `toggle`, `xypad`, `stepgrid` and `wavecube` work only in a document.

### Changing notes

Table: Items of `changes`

| Item | What it does |
| --- | --- |
| `{i: 0, v: 80}` | Changes note 0. The fields that are left out stay as they are. |
| [`newnote(2, 64, 1, 72)`](ref/lib-panels.md#newnote) | Adds a note: step, pitch, length and velocity. |
| [`omitnote(0)`](ref/lib-panels.md#omitnote) | Removes note 0. A note that has words cannot be removed. |

The numbers are places in `here.notes`, before any change. [The song format](song-format.md) lists the fields of a note. A note tool cannot run commands, and it cannot move a drum hit to another drum.

### A cycle of variations

`loopbutton(label, first, passes)` plays the original `first` times and then the variations in `passes`, one after another. Each variation is a map with `rep`, how many times it plays, and `changes`. Added to the end of the first note tool, these lines play the octaves on every fourth loop.

```text
let answer = {rep: 1, changes: changes}
push(panel, button("sequence", "Hear all of it"))
push(panel, loopbutton("Answer every fourth loop", 3, [answer]))
```

- A cycle has at most 15 variations, of 1 to 16 repeats each.
- Every variation starts from the original notes.
- The result is a loop inside the pattern, called a SUB. It can be edited as any pattern.

## Controls on a picture

A picture made of shapes takes `slider`, `choice`, `steps` and `field` from `use "controls"`. List them in `panel`.

```spl
use "controls"
let size = slider("size", "Diameter", 8, 160, 80)
let panel = [size]
song.init
motion.new bars=1
motion.add kind="OVAL" x=160 y=100 w=size.value h=size.value col=6
motion.air ch=0
```

A panel of a picture has six rows. `steps` takes two of them.

## Limits

Table: Limits of a panel

| Part | Limit |
| --- | --- |
| `slider` | Whole numbers, with the lowest below the highest and the start between them. |
| `choice` | 2 to 64 different names, each of at most 32 characters. |
| `steps` | 1 to 12 values, each 0 or 1. |
| `field` | One line, with a limit of 1 to 24 characters. |
| `loopbutton` | One in a panel. `button("sequence", ...)` needs it. |
| `keylights` | `low` is a C, and the lit keys are within the octave above it. |

A panel of a note tool also has a limit of height. `roll`, `levels` and `keylights` take the most room: three of them fit with a few buttons.

## Errors

**RUN** checks every control and every change. The message names the control, and the line where it was made is marked. This panel has a switch that is neither 0 nor 1:

```text
use "panels"
let title = "Switches"
let panel = [
  steps("gate", "Gate", [1, 0, 2, 0])
]
```

Table: Common messages of a panel

| Message | Cause |
| --- | --- |
| `Give steps 1 to 12 zeroes or ones` | A value in `steps` is not 0 or 1, or there are too many. |
| `Give each control a distinct key.` | Two controls have the same first argument. |
| `Use whole numbers. Set the minimum below the maximum and keep the value between them.` | A slider starts outside its range, or has a fraction. |
| `Give this control a label.` | The label is empty. |
| `Unknown action "..."` | The first argument of `button` is not one of the five actions. |
| `Add a loopbutton to hear a cycle.` | `button("sequence", ...)` stands without a `loopbutton`. |
| `Too many controls for one panel` | The panel is too high. |

A message that starts with `Edit 2` is about the second item of `changes`.

In a document, a wrong control gives the error of the function that made it. A missing argument is the most common:

```text wrong
use "widgets"
let k = knob("k", "Knob", 0, 100)
```

```result
Line 2: KNOB TAKES 5, GOT 4. Try knob(key, label, low, high, initial)
```

## Related topics

- [The widgets library](ref/lib-widgets.md): every function for a document, with examples.
- [The panels library](ref/lib-panels.md): every function for a note tool.
- [Documents](documents.md): how the cells of a document depend on each other.
- [The effect block](effects.md#the-front-of-the-effect): the controls and the picture of an effect.
- [Writing a library](libraries.md): how to add a panel to STELLATE.
