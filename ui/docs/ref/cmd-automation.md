# Automation commands

<!-- reference -->

Automation changes a setting as the music plays. A lane in a pattern holds a value for each step, and a song lane holds a curve over the bars of the song.

There are two kinds of lane.

A **pattern lane** belongs to one pattern of one track and repeats with it. The `lane` commands act on the pattern of the selected track, so use `track.select` first. The argument `j` is the lane, counted from 0. The value -1 is the velocity lane and -2 is the release velocity lane, which every pattern has. A pattern holds up to 32 lanes. Lane values are from 0 to 127, and a step with the value -1 has nothing in it.

A **song lane** runs from the first bar to the last. The `auto` commands act on song lanes. Each one has an id, such as `"a1"`, and holds points with a bar and a value from 0 to 1. A song holds up to 64 of them.

A pattern lane can move most settings of a track: `"CUTOFF"`, `"RESONANCE"`, `"DRIVE"`, `"LEVEL"`, `"PAN"`, `"SEND A"`, `"PITCH"`, `"VOWEL"`, `"INSERT 1 MIX"` and many more. [The list of destinations](ref-destinations.md) has them all.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`auto.add`](#auto-add) | Adds a song lane for a setting. |
| [`auto.clear`](#auto-clear) | Makes a song lane flat, with the value 0.5 all the way through. |
| [`auto.curve`](#auto-curve) | Sets the shape of the line from one point to the next. |
| [`auto.mode`](#auto-mode) | Chooses whether a song lane replaces a setting or adds to it. |
| [`auto.point`](#auto-point) | Adds a point to a song lane, or moves one. |
| [`auto.pointDel`](#auto-pointdel) | Deletes a point from a song lane. |
| [`auto.points`](#auto-points) | Draws a whole song lane at once, in place of the points it had. |
| [`auto.preset`](#auto-preset) | Replaces the points of a song lane with a common shape over the whole song. |
| [`auto.rec`](#auto-rec) | Turns the recording of movements on or off. |
| [`auto.remove`](#auto-remove) | Deletes a song lane. |
| [`auto.repeat`](#auto-repeat) | What this lane does in one part, in every other part of that name too. |
| [`auto.toggle`](#auto-toggle) | Turns a song lane off, or on again. |
| [`lane.add`](#lane-add) | Adds a lane to the pattern of the selected track. |
| [`lane.automate`](#lane-automate) | Adds a lane for a setting of a track to its current pattern, if the pattern has no such lane, and selects the lane. |
| [`lane.clear`](#lane-clear) | Empties every step of a lane. |
| [`lane.draw`](#lane-draw) | Draws the whole lane that moves one setting in the pattern of the selected track, and adds the lane if there is none. |
| [`lane.dst`](#lane-dst) | Changes the setting that a lane moves. |
| [`lane.humanize`](#lane-humanize) | Moves each value of a lane a small random amount up or down. |
| [`lane.intensity`](#lane-intensity) | Sets how strong the shape of a lane is. |
| [`lane.invert`](#lane-invert) | Turns a lane upside down: each value becomes 127 minus itself. |
| [`lane.length`](#lane-length) | Sets how many steps a lane has before it repeats. |
| [`lane.line`](#lane-line) | Draws a straight line between two steps in a lane. |
| [`lane.on`](#lane-on) | Turns a lane off, or on again. |
| [`lane.play`](#lane-play) | Chooses how a lane repeats. |
| [`lane.ramp`](#lane-ramp) | Makes the whole lane an even rise, from its lowest value to its highest. |
| [`lane.randomize`](#lane-randomize) | Fills a lane with random values, between the lowest and the highest that it has. |
| [`lane.remove`](#lane-remove) | Deletes a lane and the values in it. |
| [`lane.set`](#lane-set) | Sets the value of one step in a lane. |
| [`lane.shape`](#lane-shape) | Chooses how a lane moves from one step to the next. |
| [`lane.smooth`](#lane-smooth) | Makes the differences between steps next to each other smaller. |

## auto.add

```text
auto.add [track=WHOLE] [g=WHOLE] [pad=WHOLE] [param=TEXT] [module=TEXT] [label=TEXT] [lo=NUMBER] [hi=NUMBER] [name=TEXT] [points=LIST]
```

Adds a song lane for a setting. It starts with a rise over the whole song. If the song has a lane for the same setting, no second one is added.

Table: Arguments of auto.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the lane is for the selected track. The settings of the whole song do not use it. |
| `g` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  | The pad of a drum track, 0 to 7, when the lane is for one drum alone. Without it, the lane is for the whole track. |
| `param` | string | No |  |  | The setting. For a track: `"cutoff"`, `"res"`, `"drive"`, `"fenv"`, `"glide"`, `"width"`, `"level"`, `"pan"` or `"send"`. For the song: `"bpm"`, `"swing"`, `"master"`, `"vid.hue"` or `"vid.bright"`. Without it, the setting is `"cutoff"`. |
| `module` | string | No |  |  | The part of the song the lane is in when it is no track: `"master"`, a bus or a send. |
| `label` | string | No |  |  | A name for the lane, up to 24 characters. Without it, the name is the track and the setting. |
| `lo` | number | No |  |  | The value of the setting where the lane is at 0. Without it, the lane covers the range the setting has. |
| `hi` | number | No |  |  | The value of the setting where the lane is at 1. Without it, the lane covers the range the setting has. |
| `name` | string | No |  |  | The name of the lane, up to 24 characters. Without it, the track and the setting. |
| `points` | list | No |  |  | The points to start from: each a map with `bar`, `val` and, if wanted, `curve`. Without them, the lane rises over the song. |

> **Note:** The command does not check the name of the setting. A lane with a wrong name does nothing.

```spl alone
auto.add track=2 param="cutoff"
say song.automation[0].id
```

```result
a1
```

See also: [`auto.preset`](cmd-automation.md#auto-preset), [`auto.point`](cmd-automation.md#auto-point), [`auto.rec`](cmd-automation.md#auto-rec), [`lane.automate`](cmd-automation.md#lane-automate).

## auto.clear

```text
auto.clear id=TEXT
```

Makes a song lane flat, with the value 0.5 all the way through.

Table: Arguments of auto.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |

```spl alone
auto.add track=2 param="pan"
auto.clear id="a1"
```

```result
song.automation[0].points[0].val: was 0.25, now 0.5
song.automation[0].points[0].curve: was "exp", now "linear"
song.automation[0].points[1].val: was 0.95, now 0.5
```

See also: [`auto.preset`](cmd-automation.md#auto-preset), [`auto.remove`](cmd-automation.md#auto-remove).

## auto.curve

```text
auto.curve id=TEXT index=WHOLE [curve=TEXT]
```

Sets the shape of the line from one point to the next.

Table: Arguments of auto.curve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `index` | whole number | Yes |  |  | The point in the lane, counted from 0 in the order of the bars. |
| `curve` | string | No |  |  | The shape: `"linear"`, `"exp"`, `"log"`, `"smooth"` or `"step"`. Without it, the point gets the next shape in this list. |

```spl alone
auto.add track=2 param="cutoff"
auto.curve id="a1" index=0 curve="log"
```

```result
song.automation[0].points[0].curve: was "exp", now "log"
```

See also: [`auto.point`](cmd-automation.md#auto-point), [`auto.preset`](cmd-automation.md#auto-preset).

## auto.mode

```text
auto.mode id=TEXT [mode=TEXT]
```

Chooses whether a song lane replaces a setting or adds to it.

Table: Arguments of auto.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `mode` | string | No |  |  | The way. `"override"` sets the setting to the value of the curve. `"offset"` adds the curve to the setting, where 0.5 adds nothing. Without it, the command changes from one to the other. |

```spl alone
auto.add track=2 param="cutoff"
auto.mode id="a1" mode="offset"
```

```result
song.automation[0].mode: was "override", now "offset"
```

See also: [`auto.toggle`](cmd-automation.md#auto-toggle), [`auto.clear`](cmd-automation.md#auto-clear).

## auto.point

```text
auto.point id=TEXT bar=NUMBER val=NUMBER [curve=TEXT] [index=WHOLE]
```

Adds a point to a song lane, or moves one.

Table: Arguments of auto.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `bar` | number | Yes |  |  | The place of the point, in bars from the start of the song. It can have a fraction, so 2.5 is half way through the third bar. |
| `val` | number | Yes |  |  | The value, from 0 to 1. |
| `curve` | string | No |  |  | The shape of the line to the next point: `"linear"`, `"exp"`, `"log"`, `"smooth"` or `"step"`. |
| `index` | whole number | No |  |  | The point to move, counted from 0. Without it, the command adds a point. |

> **Note:** Two points closer than 0.06 bars become one.

```spl alone
auto.add track=2 param="cutoff"
auto.point id="a1" bar=4 val=0.9 curve="smooth"
say song.automation[0].points
```

```result
[{bar: 0, val: 0.25, curve: "exp"}, {bar: 4, val: 0.9, curve: "smooth"}, {bar: 8, val: 0.95, curve: "linear"}]
```

See also: [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.curve`](cmd-automation.md#auto-curve), [`auto.preset`](cmd-automation.md#auto-preset).

## auto.pointDel

```text
auto.pointDel id=TEXT index=WHOLE
```

Deletes a point from a song lane.

Table: Arguments of auto.pointDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `index` | whole number | Yes |  |  | The point in the lane, counted from 0 in the order of the bars. |

Needs: a lane with at least 2 points. The last one cannot be deleted.

```spl alone
auto.add track=2 param="cutoff"
auto.point id="a1" bar=4 val=0.9
auto.pointDel id="a1" index=1
```

```result
song.automation[0].points length: was 3, now 2
```

See also: [`auto.point`](cmd-automation.md#auto-point), [`auto.clear`](cmd-automation.md#auto-clear).

## auto.points

```text
auto.points id=TEXT points=LIST
```

Draws a whole song lane at once, in place of the points it had.

Table: Arguments of auto.points

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `points` | list | Yes | 1 to 256 points |  | The points: a list of maps with `bar`, a `val` from 0 to 1, and, if wanted, a `curve` to the next point. 1 to 256 points. They are put in order of bar. |

Needs: a song lane. Changes: the points of the lane.

Errors: `auto.points REFUSED` when the lane does not exist, or there are no points or more than 256.

```spl alone
auto.add track=2 param="cutoff"
auto.points id="a1" points=[{bar: 0, val: 0.2}, {bar: 8, val: 0.9, curve: "smooth"}]
say song.automation[0].points
```

```result
[{bar: 0, val: 0.2, curve: "linear"}, {bar: 8, val: 0.9, curve: "smooth"}]
```

See also: [`auto.point`](cmd-automation.md#auto-point), [`auto.preset`](cmd-automation.md#auto-preset).

## auto.preset

```text
auto.preset id=TEXT kind=TEXT [k=WHOLE]
```

Replaces the points of a song lane with a common shape over the whole song.

Table: Arguments of auto.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `kind` | string | Yes |  |  | The shape: `"RISE"`, `"FALL"`, `"SWELL"`, `"DROP"` or `"WAVE"`. Any other word gives RISE. |
| `k` | whole number | No |  |  |  |

```spl alone
auto.add track=2 param="send"
auto.preset id="a1" kind="SWELL"
```

```result
song.automation[0].points length: was 2, now 3
```

See also: [`auto.point`](cmd-automation.md#auto-point), [`auto.clear`](cmd-automation.md#auto-clear).

## auto.rec

```text
auto.rec [on=WHOLE]
```

Turns the recording of movements on or off. While it is on and the song plays, moving a control writes points in its song lane.

Table: Arguments of auto.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No |  |  | The value 1 is on and 0 is off. Without it, the command changes from one to the other. |

Changes: the recorder, not the song.

```spl alone
auto.rec on=1
```

The song does not change.

See also: [`auto.add`](cmd-automation.md#auto-add), [Playing live](../live.md).

## auto.remove

```text
auto.remove id=TEXT
```

Deletes a song lane.

Table: Arguments of auto.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |

```spl alone
auto.add track=2 param="cutoff"
auto.remove id="a1"
```

```result
song.automation length: was 1, now 0
```

See also: [`auto.clear`](cmd-automation.md#auto-clear), [`auto.toggle`](cmd-automation.md#auto-toggle).

## auto.repeat

```text
auto.repeat id=TEXT k=WHOLE
```

What this lane does in one part, in every other part of that name too.

Table: Arguments of auto.repeat

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |
| `k` | whole number | Yes |  |  |  |

See also: [`auto.rec`](cmd-automation.md#auto-rec), [`auto.remove`](cmd-automation.md#auto-remove), [`auto.toggle`](cmd-automation.md#auto-toggle).

## auto.toggle

```text
auto.toggle id=TEXT
```

Turns a song lane off, or on again. A lane that is off keeps its points.

Table: Arguments of auto.toggle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The song lane, such as `"a1"`. |

```spl alone
auto.add track=2 param="cutoff"
auto.toggle id="a1"
```

```result
song.automation[0].on: was 1, now 0
```

See also: [`auto.mode`](cmd-automation.md#auto-mode), [`auto.remove`](cmd-automation.md#auto-remove).

## lane.add

```text
lane.add dst=TEXT
```

Adds a lane to the pattern of the selected track. It is empty until you draw in it.

Table: Arguments of lane.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  | The setting that the lane moves, such as `"CUTOFF"` or `"SEND A"`. |

Errors: The pattern has 32 lanes, which is the most it holds.

```spl alone
track.select t=2
lane.add dst="CUTOFF"
lane.line j=0 s0=0 s1=15 v0=20 v1=110
```

```result
song.tracks[2].patterns[0].lanes[0].vals[0]: was -1, now 20
song.tracks[2].patterns[0].lanes[0].vals[1]: was -1, now 26
song.tracks[2].patterns[0].lanes[0].vals[2]: was -1, now 32
song.tracks[2].patterns[0].lanes[0].vals[3]: was -1, now 38
and 12 more changes
```

See also: [`lane.set`](cmd-automation.md#lane-set), [`lane.line`](cmd-automation.md#lane-line), [`lane.dst`](cmd-automation.md#lane-dst), [`lane.remove`](cmd-automation.md#lane-remove).

## lane.automate

```text
lane.automate dst=TEXT t=WHOLE
```

Adds a lane for a setting of a track to its current pattern, if the pattern has no such lane, and selects the lane.

Table: Arguments of lane.automate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  | The setting that the lane moves, such as `"CUTOFF"` or `"SEND A"`. |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
lane.automate t=2 dst="CUTOFF"
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 1
```

See also: [`lane.add`](cmd-automation.md#lane-add), [`auto.add`](cmd-automation.md#auto-add), [Automation](../automation.md).

## lane.clear

```text
lane.clear j=WHOLE
```

Empties every step of a lane. The lane stays.

Table: Arguments of lane.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.line j=0 s0=0 s1=15 v0=20 v1=120
lane.clear j=0
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was 20, now -1
song.tracks[1].patterns[0].lanes[0].vals[1]: was 27, now -1
song.tracks[1].patterns[0].lanes[0].vals[2]: was 33, now -1
song.tracks[1].patterns[0].lanes[0].vals[3]: was 40, now -1
and 12 more changes
```

See also: [`lane.remove`](cmd-automation.md#lane-remove), [`lane.set`](cmd-automation.md#lane-set).

## lane.draw

```text
lane.draw dst=TEXT [vals=LIST] [points=LIST]
```

Draws the whole lane that moves one setting in the pattern of the selected track, and adds the lane if there is none.

Table: Arguments of lane.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  | The setting that the lane moves, such as `"CUTOFF"` or `"SEND A"`. |
| `vals` | list | No |  |  | A value for each step, 0 to 127, or -1 for none. |
| `points` | list | No |  |  | A list as long as the pattern: a value, 0 to 127, at each step that has a handle, and -1 at the others. The lane glides from each handle to the next, and from the last back to the first. |

Needs: a pattern with room for a lane: it holds 32. Changes: the lanes of the pattern.

Errors: `lane.draw REFUSED` when neither `vals` nor `points` is given, when the pattern has 32 lanes, or when `points` is not as long as the pattern.

> **Note:** With `vals` on a lane that exists, only its values change. With `points`, the lane is made again as a glide.

```spl alone
track.select t=2
lane.draw dst="CUTOFF" points=[20, -1, -1, -1, 100, -1, -1, -1, 60, -1, -1, -1, -1, -1, -1, -1]
say song.tracks[2].patterns[0].lanes[0].vals
```

```result
[20, 40, 60, 80, 100, 90, 80, 70, 60, 55, 50, 45, 40, 35, 30, 25]
```

See also: [`lane.add`](cmd-automation.md#lane-add), [`lane.line`](cmd-automation.md#lane-line), [`lane.set`](cmd-automation.md#lane-set).

## lane.dst

```text
lane.dst dst=TEXT j=WHOLE
```

Changes the setting that a lane moves. The values stay.

Table: Arguments of lane.dst

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  | The setting that the lane moves, such as `"CUTOFF"` or `"SEND A"`. |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |

```spl alone
track.select t=2
lane.add dst="CUTOFF"
lane.dst j=0 dst="SEND A"
```

```result
song.tracks[2].patterns[0].lanes[0].dst: was "CUTOFF", now "SEND A"
```

See also: [`lane.add`](cmd-automation.md#lane-add), [`lane.intensity`](cmd-automation.md#lane-intensity).

## lane.humanize

```text
lane.humanize [amount=WHOLE] j=WHOLE seed=WHOLE
```

Moves each value of a lane a small random amount up or down.

Table: Arguments of lane.humanize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `amount` | whole number | No |  |  | The most that a value can move. Without it, the most is 8. |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |
| `seed` | whole number | Yes |  |  | A number that chooses the changes. The same seed gives the same lane. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.line j=0 s0=0 s1=15 v0=60 v1=60
lane.humanize j=0 seed=2 amount=12
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was 60, now 61
song.tracks[1].patterns[0].lanes[0].vals[1]: was 60, now 71
song.tracks[1].patterns[0].lanes[0].vals[2]: was 60, now 68
song.tracks[1].patterns[0].lanes[0].vals[3]: was 60, now 49
and 10 more changes
```

See also: [`lane.randomize`](cmd-automation.md#lane-randomize), [`lane.smooth`](cmd-automation.md#lane-smooth), [`track.human`](cmd-track.md#track-human).

## lane.intensity

```text
lane.intensity j=WHOLE value=NUMBER
```

Sets how strong the shape of a lane is.

Table: Arguments of lane.intensity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The amount in percent. For GLIDE, it is the part of each step that the slide takes. For CURVE, it goes from straight lines to round ones. For RISE and FALL, it is the depth of each ramp. STEP does not use it. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.shape j=0 value="GLIDE"
lane.intensity j=0 value=80
```

```result
song.tracks[1].patterns[0].lanes[0].intensity: added 80
```

See also: [`lane.on`](cmd-automation.md#lane-on), [`lane.dst`](cmd-automation.md#lane-dst).

## lane.invert

```text
lane.invert j=WHOLE
```

Turns a lane upside down: each value becomes 127 minus itself.

Table: Arguments of lane.invert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.line j=0 s0=0 s1=15 v0=20 v1=120
lane.invert j=0
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was 20, now 107
song.tracks[1].patterns[0].lanes[0].vals[1]: was 27, now 100
song.tracks[1].patterns[0].lanes[0].vals[2]: was 33, now 94
song.tracks[1].patterns[0].lanes[0].vals[3]: was 40, now 87
and 12 more changes
```

See also: [`lane.ramp`](cmd-automation.md#lane-ramp).

## lane.length

```text
lane.length j=WHOLE value=WHOLE
```

Sets how many steps a lane has before it repeats. A lane with a different length from the pattern falls on different notes each time.

Table: Arguments of lane.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |
| `value` | whole number | Yes |  |  | The length in steps, up to 256. The value 0 makes the lane as long as the pattern. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.length j=0 value=12
```

```result
song.tracks[1].patterns[0].lanes[0].vals length: was 16, now 12
song.tracks[1].patterns[0].lanes[0].steps: added 12
song.tracks[1].patterns[0].lanes[0].tail: added [-1,-1,-1,-1]
```

See also: [`lane.play`](cmd-automation.md#lane-play), [`lane.shape`](cmd-automation.md#lane-shape), [`pattern.len`](cmd-pattern.md#pattern-len).

## lane.line

```text
lane.line j=WHOLE s0=WHOLE s1=WHOLE v0=WHOLE v1=WHOLE
```

Draws a straight line between two steps in a lane.

Table: Arguments of lane.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |
| `s0` | whole number | Yes |  |  | The first step, counted from 0. |
| `s1` | whole number | Yes |  |  | The last step, counted from 0. |
| `v0` | whole number | Yes |  |  | The value at the first step, from 0 to 127. |
| `v1` | whole number | Yes |  |  | The value at the last step, from 0 to 127. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.line j=0 s0=0 s1=15 v0=20 v1=120
say song.tracks[1].patterns[0].lanes[0].vals
```

```result
[20, 27, 33, 40, 47, 53, 60, 67, 73, 80, 87, 93, 100, 107, 113, 120]
```

See also: [`lane.set`](cmd-automation.md#lane-set), [`lane.ramp`](cmd-automation.md#lane-ramp).

## lane.on

```text
lane.on j=WHOLE
```

Turns a lane off, or on again. A lane that is off keeps its values.

Table: Arguments of lane.on

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.on j=0
```

```result
song.tracks[1].patterns[0].lanes[0].on: was 1, now 0
```

See also: [`lane.remove`](cmd-automation.md#lane-remove), [`lane.intensity`](cmd-automation.md#lane-intensity).

## lane.play

```text
lane.play j=WHOLE v=WHOLE
```

Chooses how a lane repeats.

Table: Arguments of lane.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |
| `v` | whole number | Yes |  |  | The way: 0 is LOOP, 1 is ONCE and 2 is PING-PONG, which plays forwards and then backwards. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.play j=0 v=2
```

```result
song.tracks[1].patterns[0].lanes[0].play: was "LOOP", now "PINGPONG"
```

See also: [`lane.length`](cmd-automation.md#lane-length), [`lane.shape`](cmd-automation.md#lane-shape).

## lane.ramp

```text
lane.ramp j=WHOLE
```

Makes the whole lane an even rise, from its lowest value to its highest.

Table: Arguments of lane.ramp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.randomize j=0 seed=3
lane.ramp j=0
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was 20, now 8
song.tracks[1].patterns[0].lanes[0].vals[1]: was 77, now 15
song.tracks[1].patterns[0].lanes[0].vals[2]: was 38, now 22
song.tracks[1].patterns[0].lanes[0].vals[3]: was 42, now 29
and 12 more changes
```

See also: [`lane.line`](cmd-automation.md#lane-line), [`lane.invert`](cmd-automation.md#lane-invert).

## lane.randomize

```text
lane.randomize j=WHOLE seed=WHOLE
```

Fills a lane with random values, between the lowest and the highest that it has.

Table: Arguments of lane.randomize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |
| `seed` | whole number | Yes |  |  | A number that chooses the values. The same seed gives the same lane. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.randomize j=0 seed=11
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was -1, now 126
song.tracks[1].patterns[0].lanes[0].vals[1]: was -1, now 88
song.tracks[1].patterns[0].lanes[0].vals[2]: was -1, now 9
song.tracks[1].patterns[0].lanes[0].vals[3]: was -1, now 82
and 12 more changes
```

See also: [`lane.humanize`](cmd-automation.md#lane-humanize), [`lane.smooth`](cmd-automation.md#lane-smooth).

## lane.remove

```text
lane.remove j=WHOLE
```

Deletes a lane and the values in it.

Table: Arguments of lane.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |

```spl alone
track.select t=2
lane.add dst="PAN"
lane.remove j=0
```

```result
song.tracks[2].patterns[0].lanes length: was 1, now 0
```

See also: [`lane.clear`](cmd-automation.md#lane-clear), [`lane.on`](cmd-automation.md#lane-on).

## lane.set

```text
lane.set j=WHOLE s=WHOLE v=WHOLE
```

Sets the value of one step in a lane.

Table: Arguments of lane.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |
| `s` | whole number | Yes |  |  | The step, counted from 0. |
| `v` | whole number | Yes |  |  | The value, from 0 to 127. The value -1 empties the step. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.set j=0 s=0 v=100
lane.set j=0 s=8 v=40
```

```result
song.tracks[1].patterns[0].lanes[0].vals[8]: was -1, now 40
```

See also: [`lane.line`](cmd-automation.md#lane-line), [`lane.clear`](cmd-automation.md#lane-clear).

## lane.shape

```text
lane.shape j=WHOLE value=NUMBER
```

Chooses how a lane moves from one step to the next.

Table: Arguments of lane.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. |
| `value` | string | Yes | STEP, GLIDE, CURVE, RISE, FALL |  | The shape. STEP holds each value, GLIDE moves in a straight line, and CURVE moves smoothly. RISE climbs to the value in each step, and FALL drops away from it. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.shape j=0 value="GLIDE"
```

```result
song.tracks[1].patterns[0].lanes[0].shape: added "GLIDE"
```

See also: [`lane.smooth`](cmd-automation.md#lane-smooth), [`lane.line`](cmd-automation.md#lane-line).

## lane.smooth

```text
lane.smooth j=WHOLE
```

Makes the differences between steps next to each other smaller.

Table: Arguments of lane.smooth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The lane, counted from 0. The value -1 is velocity and -2 is release velocity. |

```spl alone
track.select t=1
lane.add dst="CUTOFF"
lane.randomize j=0 seed=3
lane.smooth j=0
```

```result
song.tracks[1].patterns[0].lanes[0].vals[0]: was 20, now 34
song.tracks[1].patterns[0].lanes[0].vals[1]: was 77, now 53
song.tracks[1].patterns[0].lanes[0].vals[2]: was 38, now 49
song.tracks[1].patterns[0].lanes[0].vals[3]: was 42, now 49
and 11 more changes
```

See also: [`lane.shape`](cmd-automation.md#lane-shape), [`lane.humanize`](cmd-automation.md#lane-humanize).

## Related topics

- [Automation](../automation.md)
- [Modulation](../modulation.md)
- [Notes and the note editor](../notes.md)
