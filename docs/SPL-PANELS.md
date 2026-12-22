# Make a tool for notes

A panel is an SPL script that looks at the notes you have picked, shows some controls and offers a change. You see and hear it before you keep it. The full machine has seven, under NOTES, TOOLS. Read [Moving accents](../ui/spl/panels/accent.spl), [Drift](../ui/spl/panels/drift.spl), [Ripple](../ui/spl/panels/ripple.spl), [Orbit](../ui/spl/panels/orbit.spl) and [Fold](../ui/spl/panels/fold.spl).

New to SPL? Start with [the language guide](../ui/spl/README.md).

## Write one

Put four notes in a pattern. Open DESIGN, SCRIPT, paste this and press Run. Every other note jumps an octave.

```spl panel
use "panels"
let title = "Octave partners"
let amount = slider("oct", "Octaves", -2, 2, 1)
let changes = []
for note in here.notes as i
  if note.s % 2 == 1
    push(changes, {i: i, n: clamp(note.n + 12 * amount.value, 0, 127)})
  end
end
let panel = [
  amount,
  roll("Listen to the offbeats"),
  button("before", "Original"),
  button("after", "With partners"),
  button("stop", "Stop"),
  button("apply", "Keep")
]
```

The script sets three things: `title`, `panel` (the controls, in the order you see them) and `changes` (what it would do to the notes). It runs again at every move of a control. Your pattern stays as it was until Keep.

## What it can see

| Name | Is |
| --- | --- |
| `here.notes` | The notes you picked, or all of them. `s` is the step, `n` the pitch or drum pad |
| `here.lengths[i]` | How long the loop is that note `i` is in |
| `here.order` | The notes' numbers in order of time, then pitch |
| `here.track`, `here.pattern`, `here.length` | Which track and pattern, and its steps |
| `here.values` | What the player has changed |

## Controls

| Write | Gives |
| --- | --- |
| `slider("turn", "Rotation", -8, 8, 1)` | A slider. Read `.value`, a whole number |
| `choice("face", "Typeface", ["NEWS", "ROUND"], 0)` | A menu. `.selected` is the name, `.value` its place from 0 |
| `steps("gate", "Steps", [1, 0, 1, 0])` | One to twelve switches. `.value` is a list |
| `field("name", "Name", 24, "MARA")` | A line of text. `.value` is what was typed |
| `presetbutton("turn", "Reverse", -4)` | Sets another control |
| `caption("Try the other steps.")` | A line of words |
| `roll("Before and after")` | The notes, old in grey and new in green. Red ones will go |
| `levels("White marks the original")` | How hard each note is, before and after |
| `keylights("C and G", 48, [48, 55])` | A keyboard with those keys lit |
| `button("after", "Listen")` | `before`, `after`, `sequence`, `stop` or `apply` |

Give each control a key of its own, its first word. The player's setting is kept under it.

## Changing notes

| Put in `changes` | Does |
| --- | --- |
| `{i: 0, v: 80}` | Changes note 0. What you leave out stays |
| `newnote(2, 64, 1, 72)` | A new note: step, pitch, length, velocity |
| `omitnote(0)` | Takes note 0 away. A note with words on it cannot go |

The numbers are the notes' places before any change. A note's fields and their ranges are in [the reference](../ui/spl/REFERENCE.md). `let focus = "changed"` leaves the changed notes picked afterwards, `"added"` only the new ones and `"none"` nothing.

A panel cannot run commands or move a hit to another drum.

## Follow each drum

Drums in one pattern may have loops of different lengths. Use `here.lengths[note]` to go round, not `here.length`:

```spl panel
use "panels"
let title = "One step later"
let changes = []
for note in here.notes as i
  push(changes, {i: i, s: (note.s + 1) % here.lengths[i]})
end
let panel = [roll("A step later"), button("after", "Listen"), button("apply", "Keep")]
```

## Make it a cycle

A panel can keep the original and store variations beside it, to play on later times round. Drift does this: the hats move a step further each time and come back to where they started. Added to the first example, these lines play the octaves on every fourth loop.

```spl part
let answer = {rep: 1, changes: changes}
push(panel, button("sequence", "Hear all of it"))
push(panel, loopbutton("Answer every fourth loop", 3, [answer]))
```

The second value is how many times the original plays first. There may be 15 variations of 1 to 16 repeats each. All start from the same original notes. The result is a SUB, which you can edit like any pattern. Its source button opens the panel again with the settings you left, and Compare lets you keep some saved letters and replace others.

## Light up the keys

[Name the interval](../ui/spl/panels/interval.spl) shows two keys and what the distance between them is called. The spelling matters: C to F sharp is a fourth and C to G flat a fifth, on the same two keys.

```spl
use "panels"
use "pitch"
let title = "Same keys?"
let pair = interval("C4", "Gb4")
let panel = [keylights(pair.name, pitch("C4"), pair.keys)]
say pair.name + ": " + pair.semitones
```

## Find a broken control

Run checks every control and every change, and names the line. Change the last `0` here to `2`:

```spl
use "panels"
let title = "Switches"
let panel = [
  steps("gate", "Gate", [1, 0, 1, 0])
]
```

It says that Gate is wrong and marks the line, because a switch is 0 or 1. If the control came from a function of yours, the mark is inside that function. "Edit 2" in a message means the second item in `changes`.

## Give a voice its own controls

The same kind of label goes on a design. After a voice or picture is built, `design.control` names its knob number `k`:

```spl part
design.control k=0 label="Brightness" group="Filter" unit="%" tip="Hold a low note and open the filter."
design.control k=1 label="Pulse" group="Oscillator" low=50 high=96 unit="%" tip="Change the width of the pulse."
```

They appear in the order of the lines, whatever their numbers. `low`, `high`, `unit` and `scale` (`"exp"`, `"steps"` or `"switch"`) change only what is shown. A label may be 16 letters, a unit 5 and a tip 140. Read [EAST](../ui/spl/racks/east.spl). In an [effect](../ui/spl/EFFECTS.md) the `control` line does this, and in a [picture](../ui/spl/PICTURES.md#controls-on-a-picture) a panel of sliders.

## Add yours

Save it in [ui/spl/panels](../ui/spl/panels) with a comment that says what it does on the first line, and `# @pitched` if it is not for drums. Then follow [Adding a script](../ui/spl/CONTRIBUTING.md).
