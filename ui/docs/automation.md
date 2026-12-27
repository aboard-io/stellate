# Automation

<!-- guide -->

Automation is a control that moves by itself while the song plays. A line moves a control along the whole song. A pattern lane belongs to one pattern and repeats with it.

## Purpose

Use a line for a change that belongs to the form: a filter that opens over 16 bars, a fade, a louder chorus. Use a pattern lane for a change that belongs to a phrase, such as a filter that opens on every fourth note.

For a movement that is part of the sound and repeats whatever the notes are, use [modulation](modulation.md). To change the loudness or the chance of single notes, use [the tab Clip](notes.md).

## Lines along the song

The curve in the head of a track shows what moves its sound: its lines and its LFOs. Each has a row under the track, on the bars of the song. The curve has the colour of the track when something moves.

![A line under the track of a bass: 1 shows what moves the track, 2 adds a line or an LFO, 3 the control that the line moves, 4 the menu of the line, 5 a point](img/automation-lanes.png)

A line has points at bars. The control moves in a straight line from one point to the next, and keeps its value after the last one. The left side of the picture is the start of the song.

To open the filter of a bass until the middle of the song:

1. Click the name of the track.
2. Click the curve in the head of the track, or press A.
   A menu shows what a line can move. When the track has a line already, click **Add automation** under it.
3. Choose **Cutoff**.
   A flat line appears under the track.
4. Drag the first point down.
5. Click the line high up, in the middle of the song.
   A third point appears there.
6. Press the play button.
   The sound gets brighter until the middle of the song.

A click adds a point, and a double-click on a point removes it. A line keeps at least two points. **Add automation…** in the menu of the track adds a line too.

The three dots of the line open its menu. It draws the whole line for you: **A rise**, **A fall**, **Up and back**, **Builds, then drops** or **Two waves**. It can also turn the line off, make it flat and remove it.

Table: What a line can move

| Setting | Range of the line |
| --- | --- |
| **Level** | 0 to 100 |
| **Pan** | Left to right |
| **Cutoff**, **Resonance** | 0 to 127 |
| **Drive** | 0 to 127 |
| **Length** | Shorter to longer |
| The buses | How much of the track is sent to each |
| **Low**, **Middle**, **High** | The equaliser of the track |

> **Note:** A line moves the control itself while the song plays. When the song stops, the control goes back to where you set it.

A line can also move a bus or the whole song. Choose it by its name, or **Master**, in the menu **Lanes** at the top left of the song, and then what the line moves. The commands `auto.add track=-1 param="master"` and its like move the effects of the whole song. The [Script room](#room:script/in) runs them on the open song.

### Moving one drum of a kit

A line can move one drum and leave the others alone. To make the snare louder into a chorus:

1. Click the arrow in the head of the drum track.
   Each drum that the song plays gets a row under the track, with its level, **M**, **S** and its own curve.
2. Click the curve in the row of the snare. On a phone, the menu under the name of the drum has it as **Automation of** and the name.
3. Choose **Level**, and draw the line.

A drum has lines for **Level**, **Pan**, its sends, **Tune**, **Cutoff**, **Length**, **Drive** and **Grit**. The lines of the track itself still move the whole kit.

### Hiding the lines

The arrow beside **Add automation** hides the lines of that track or drum. The curve at the top left of the song hides every line, and shows them again. On a phone, this is **All automation** in the menu of lanes. A hidden line still plays, and its curve keeps the colour of the track.

## Adding an LFO

A sound can also have LFOs. An LFO is a slow wave that repeats, and does not follow the form of the song.

To make a sound go from side to side:

1. Click the name of the track.
2. Click the curve in the head of the track, or press A.
3. Choose **Add an LFO…**.
   When the track has a line or an LFO already, this is in the menu of **Add automation** under it.
4. Choose **Pan**.
   The LFO appears under the track, on the same bars.
5. Click the three dots of the LFO, and choose a length under **In time**, such as 1 bar.
   The LFO now takes one bar.

[Modulation](modulation.md) describes the LFOs and everything else that moves a sound.

## Pattern lanes

A pattern lane has a value from 0 to 127 for each step, or no value. It names the setting that it moves. The names are those of [the modulation destinations](ref/ref-destinations.md). [The list of lanes](ref/ref-lanes.md) has the other options.

To draw a lane by hand:

1. Click the name of the track.
2. Click a part of the song in which the track has notes.
3. Click the tab **Clip**, and press **Rules**.
4. Choose a setting in the menu under **A setting, step by step**.
   The lane appears under the notes, in place of the loudness.
5. Drag across the lane.
   Each step takes the height of the pointer.

**Between steps** sets how one value goes to the next, and **Goes round** what happens at the end. **Steps** sets the length of the lane, which can differ from the length of the pattern.

A script makes the same lanes. The first cell makes a loop with drums and a bass riff.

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
preset.load for="patch" name="Squelch acid bass" track=1
phrase.put track=1 bar=1 bars=1 text="f1@1 f1@1 f2@1 ~@1 f1@1 ab1@1 ~@1 f1@1 c2@1 f1@1 ~@1 eb2@1 f1@1 ~@1 ab1@1 c2@1"
```

`lane` from [the songs library](ref/lib-songs.md#lane) makes a lane from a list. These controls set the lowest and the highest cutoff, and how many times the filter opens in the pattern.

```spl
let low = slider("low", "Lowest", 0, 127, 20)
let high = slider("high", "Highest", 0, 127, 105)
let bumps = slider("bumps", "Bumps in the pattern", 1, 8, 2)
let moved = []
for i in 0..16
  push(moved, round(low.value + (high.value - low.value) * (0.5 - 0.5 * cos(i / 16 * 6.2832 * bumps.value))))
end
moved
```

The next cell gives the lane to the bass. Listen for the filter as it opens and closes.

```spl
track.select track=1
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
track.select track=1
lane.remove lane=0
let vals = []
for x in few.value as i
  push(vals, x == 1 or x == true ? [110, 30, 90, 15][len(filter(vals, spoken)) % 4] : -1)
end
lane("CUTOFF", vals)
lane.shape lane=0 value=shapes[how.value]
say vals
def spoken(v)
  return v >= 0
end
```

A lane can be shorter or longer than its pattern. This riff has 16 steps. Its filter repeats after 12 steps and its delay send after 20, so the three start together again after 15 bars.

```spl
track.select track=1
while len(song.tracks[1].patterns[0].lanes) > 0
  lane.remove lane=0
end
let a = []
for i in 0..12
  push(a, 25 + i * 8)
end
let b = []
for i in 0..20
  push(b, i % 5 == 4 ? 110 : 0)
end
lane("CUTOFF", a)
lane.length lane=0 value=12
lane.add target="SEND A"
lane.length lane=1 value=20
for v in b as i
  lane.set lane=1 step=i value=v
end
for x in song.tracks[1].patterns[0].lanes
  say f"{x.dst}: {len(x.vals)} steps"
end
```

[`fade`](ref/lib-songs.md#fade) makes a lane that plays once and keeps its last value. The pad in this cell rises for 4 bars and then stays.

```spl
setup(3, 0, "PAD", 58, [0, 30, 40])
preset.load for="patch" name="Halo pad, sampled" track=3
phrase.put track=3 bar=1 bars=4 text="[f3,c4,ab4]@16 | [f3,db4,ab4]@16 | [ab3,eb4,c5]@16 | [g3,eb4,bb4]@16"
fade("LEVEL", ramp(64, 0, 110))
fade("CUTOFF", ramp(64, 20, 100))
```

## In SPL

`auto.add` makes a song lane, and `auto.point` adds points to it. The values run from 0 to 1. A cell plays the pattern and not the lane. To hear the lane, press **Use as the song** and then **Close**.

```spl
part(0, "START", 8, [0, 0, -1, -1, -1, -1, -1, -1])
part(1, "MIDDLE", 8, [0, 0, -1, 0, -1, -1, -1, -1])
part(2, "END", 8, [0, 0, -1, 0, -1, -1, -1, -1])
auto.add track=1 param="cutoff" label="FILTER"
let id_ = song.automation[0].id
auto.preset id=id_ kind="SWELL"
auto.point id=id_ bar=16 value=0.15 curve="step"
auto.point id=id_ bar=20 value=1 curve="exp"
for p in song.automation[0].points
  say f"bar {p.bar + 1}: {round(p.val * 100)}%, then {p.curve}"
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

- A line that you turn off leaves the control where it is.
- A song has one line for each setting of a track. A setting that has a line is no longer in the menu.
- [Modulation](modulation.md) adds its movement to the value that a line sets.
- [The feel of the song](timeline.md#changing-the-feel-along-the-song) also has lines. They change the notes, and not the sound.

## Related topics

- [Modulation](modulation.md) moves a control with LFOs and envelopes.
- [Mixing](mixing.md) describes the controls of the mix.
- [Arranging a song](timeline.md) describes the parts and the tempo.
- [Commands for automation](ref/cmd-automation.md) lists every command for both kinds of lane.
