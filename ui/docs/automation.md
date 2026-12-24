# Automation

<!-- guide -->

Automation is a control that moves by itself while the song plays. A song lane moves a control along the whole song. A pattern lane belongs to one pattern and repeats with it.

## Purpose

Use a song lane for a change that belongs to the form: a filter that opens over 16 bars, a fade, a louder chorus. Use a pattern lane for a change that belongs to a phrase, such as a filter that opens on every fourth note.

For a movement that is part of the sound and repeats whatever the notes are, use [modulation](modulation.md). To change the loudness or the chance of single notes, use the lanes of [the note editor](notes.md).

## Song lanes on the timeline

![The lanes of a track: 1 the button that shows them, 2 on and off, 3 the ready shapes, 4 the curve, 5 a new lane, 6 the common settings](img/automation-lanes.png)

A song lane has points at bars, and each point has a value from 0 to 100% of the range of the control. The control moves in a straight line from one point to the next. After the last point it keeps its value.

Table: Controls of a song lane

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ON**, **OFF** | ON, OFF | ON | Turns the lane on or off, and keeps its points. |
| **RISE** | Button | None | Replaces the points with a rise over the first 8 bars. |
| **FALL** | Button | None | Replaces the points with a fall over the first 8 bars. |
| **WAVE** | Button | None | Replaces the points with a wave over the first 8 bars. |
| Cross | Button | None | Removes the lane. |
| Point | 0 to 100%, on quarter bars | 40% at bar 1, 80% at bar 5 | Sets the value of the control at a place in the song. |

Table: Settings that a track lane can move

| Setting | Range of the lane |
| --- | --- |
| Cutoff | 0 to 127 |
| Resonance | 0 to 127 |
| Level | 0 to 100 |
| Pan | −100 to 100 |
| Drive | 0 to 100 |
| Send A, Send B, Send C | 0 to 100 |

> **Note:** A lane sets the control itself. When the song stops, the control stays at the last value that the lane gave it.

## Adding a lane to a track

To open the filter of a bass over 8 bars:

1. Click the third of the four small buttons under the volume of the track, **Automation Lanes**.
   A row with **LANE** opens under the track.
2. Click **CUTOFF**.
   A lane appears, with a point at bar 1 and a point at bar 5.
3. Drag the first point down.
   The value follows in steps of 1%.
4. Click the lane at bar 9, near the top.
   A third point appears.
5. Click **PLAY**.
   The cutoff rises until bar 9 and then stays.

For a setting without a button, choose it from the **PARAM** menu or the **LANE** menu. Double-click a point to remove it. A lane keeps at least two points.

## Moving the mix

The **FINAL MIX** row has buttons that make lanes for the mix. **ALL** at its left shows every button in the table below.

To fade the song out at the end:

1. Open [the final mix](#/row/final).
2. Click **MASTER OUT** in the box at the bottom.
   A lane for the output level appears.
3. Drag its last point to the bar where the fade starts, at the height of the first point.
   The level stays the same until that bar.
4. Click the lane at the bar where the fade ends, at the bottom.
   A new point appears. The level falls to 0% between the two points.

Table: Buttons that make a lane for the mix

| Button | Function |
| --- | --- |
| **A:V**, **A:P**, **A:W**, **A:S** | Makes a lane for the volume, pan, width or sends of a track. |
| **A:LVL**, **A:PAN** | Makes a lane for the level or pan of a bus. |
| **A:RET**, **A:FD** | Makes a lane for the return or feedback of a shared effect. |
| **A:OUT**, **A:GLUE**, **A:TAPE**, **A:DRV** | Makes a lane for the output, glue, tape or drive of the master. |

## Pattern lanes

A pattern lane has a value from 0 to 127 for each step, or no value. It names the setting that it moves. The names are those of [the modulation destinations](ref/ref-destinations.md). [The list of lanes](ref/ref-lanes.md) has the other options.

The Studio has no window for pattern lanes, so a script makes them. The first cell makes a loop with drums and a bass riff.

```spl
use "songs"
use "widgets"
song.init
song.name value="MOVING"
song.bpm value=122
song.key value=5
song.scale value="MINOR"
drums(0, "DRUMS", "Club kit", 74, [0, 0, 6])
beat("BEAT", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 104, 70, 118, 0)
setup(1, 1, "RIFF", 72, [15, 0, 10])
preset.load for="patch" name="Squelch acid bass" t=1
phrase.put t=1 bar=1 bars=1 text="f1@1 f1@1 f2@1 ~@1 f1@1 ab1@1 ~@1 f1@1 c2@1 f1@1 ~@1 eb2@1 f1@1 ~@1 ab1@1 c2@1"
```

`lane` from [the songs library](ref/lib-songs.md#lane) makes a lane from a list. These controls set the lowest and the highest cutoff, and how many times the filter opens in the pattern.

```spl
let low = slider("low", "Lowest", 0, 127, 20)
let high = slider("high", "Highest", 0, 127, 105)
let bumps = slider("bumps", "Bumps in the pattern", 1, 8, 2)
let moved = []
for i in range(16)
  push(moved, round(low.value + (high.value - low.value) * (0.5 - 0.5 * cos(i / 16 * 6.2832 * bumps.value))))
end
moved
```

The next cell gives the lane to the bass. Listen for the filter as it opens and closes.

```spl
track.select t=1
lane("CUTOFF", moved)
say song.tracks[1].patterns[0].lanes[0]
```

[`lane.shape`](ref/cmd-automation.md#lane-shape) sets how the lane moves from one step to the next. Choose a shape and the steps that have a value.

```spl
let shapes = ["STEP", "GLIDE", "CURVE", "RISE", "FALL"]
let how = choice("how", "Between steps", shapes, 1)
let few = steps("few", "Which steps say something", [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1])
```

A step with the value -1 is empty. With **STEP**, the setting returns to its own value there. The other shapes move from the last value to the next one.

```spl
track.select t=1
lane.remove j=0
let vals = []
for x in few.value as i
  push(vals, x == 1 or x == true ? [110, 30, 90, 15][len(filter(vals, spoken)) % 4] : -1)
end
lane("CUTOFF", vals)
lane.shape j=0 value=shapes[how.value]
say vals
def spoken(v)
  return v >= 0
end
```

A lane can be shorter or longer than its pattern. This riff has 16 steps. Its filter repeats after 12 steps and its delay send after 20, so the three start together again after 15 bars.

```spl
track.select t=1
while len(song.tracks[1].patterns[0].lanes) > 0
  lane.remove j=0
end
let a = []
for i in range(12)
  push(a, 25 + i * 8)
end
let b = []
for i in range(20)
  push(b, i % 5 == 4 ? 110 : 0)
end
lane("CUTOFF", a)
lane.length j=0 value=12
lane.add dst="SEND A"
lane.length j=1 value=20
for v in b as i
  lane.set j=1 s=i v=v
end
for x in song.tracks[1].patterns[0].lanes
  say x.dst + ": " + len(x.vals) + " steps"
end
```

[`fade`](ref/lib-songs.md#fade) makes a lane that plays once and keeps its last value. The pad in this cell rises for 4 bars and then stays.

```spl
setup(3, 0, "PAD", 58, [0, 30, 40])
preset.load for="patch" name="Halo pad, sampled" t=3
phrase.put t=3 bar=1 bars=4 text="[f3,c4,ab4]@16 | [f3,db4,ab4]@16 | [ab3,eb4,c5]@16 | [g3,eb4,bb4]@16"
fade("LEVEL", ramp(64, 0, 110))
fade("CUTOFF", ramp(64, 20, 100))
```

## In SPL

`auto.add` makes a song lane, and `auto.point` adds points to it. The values run from 0 to 1. The timeline plays song lanes, and this page does not. Run the cell, click **OPEN IN THE TIMELINE** and show the lanes of track 2.

```spl
part(0, "START", 8, [0, 0, -1, -1, -1, -1, -1, -1])
part(1, "MIDDLE", 8, [0, 0, -1, 0, -1, -1, -1, -1])
part(2, "END", 8, [0, 0, -1, 0, -1, -1, -1, -1])
auto.add track=1 param="cutoff" label="FILTER"
let id_ = song.automation[0].id
auto.preset id=id_ kind="SWELL"
auto.point id=id_ bar=16 val=0.15 curve="step"
auto.point id=id_ bar=20 val=1 curve="exp"
for p in song.automation[0].points
  say "bar " + (p.bar + 1) + ": " + round(p.val * 100) + "%, then " + p.curve
end
```

Table: Commands for song lanes

| Command | Function |
| --- | --- |
| [`auto.add`](ref/cmd-automation.md#auto-add) | Adds a lane for a setting. |
| [`auto.point`](ref/cmd-automation.md#auto-point) | Adds or moves a point. |
| [`auto.preset`](ref/cmd-automation.md#auto-preset) | Replaces the points with RISE, FALL, SWELL, DROP or WAVE. |
| [`auto.curve`](ref/cmd-automation.md#auto-curve) | Sets the shape of the line after a point. |
| [`auto.mode`](ref/cmd-automation.md#auto-mode) | Makes the lane replace the setting or add to it. |
| [`auto.remove`](ref/cmd-automation.md#auto-remove) | Removes a lane. |

## Notes

- A song lane that you turn off leaves the control where it is.
- Two lanes for the same control on one track both write to it. Turn one of them off.
- [Modulation](modulation.md) adds its movement to the value that a lane sets.

## Related topics

- [Modulation](modulation.md) moves a control with oscillators and envelopes.
- [Mixing](mixing.md) describes the controls of the strips and the master.
- [The timeline](timeline.md) describes the energy curves, which change the notes.
- [Commands for automation](ref/cmd-automation.md) lists every command for both kinds of lane.
