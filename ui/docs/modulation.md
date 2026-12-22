# Modulation

<!-- guide -->

Modulation makes one part of a sound move another: a slow wave that opens a filter, or a hard key press that makes a note brighter. A route joins a source to a destination, with an amount from −100 to 100%.

## Purpose

Use modulation for a movement that belongs to the sound, and that should be there whatever the notes are. Vibrato, tremolo and a filter that opens on each note are examples.

For a movement that belongs to a pattern or to the whole song, use [automation](automation.md). To change the notes themselves while they play, use [mangles](mangles.md).

## Sources, routes and destinations

Table: The kinds of source

| Source | Movement |
| --- | --- |
| Low-frequency oscillator | Repeats a slow wave. The Studio shows three for each track, **L1** to **L3**. A script has a fourth. |
| Envelope | Runs once for each note. |
| Performance | Follows how a note is played: its velocity, its pressure, its slide along the key, its bend, or the modulation wheel. |
| Path | Moves through a list of places, in three directions at once. |

A destination is a control of the sound or the mix. A sound has up to 32 routes, and one source can have several. Several routes to one destination add up.

[The sources](ref/ref-sources.md) and [the destinations](ref/ref-destinations.md) have a page each.

## The oscillator window

![The oscillator window: 1 the waves of the track, 2 the three oscillators, 3 the wave as it runs, 4 the shapes, 5 the timing buttons, 6 the length of a cycle, 7 the depth, 8 the delay, 9 a route, 10 new routes, 11 a control that is modulated](img/modulation-lfo.png)

Click one of the three small waves at the head of a track to open the window. Press Escape to close it.

Table: Controls of an oscillator

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **L1**, **L2**, **L3** | Button | **L1** | Chooses the oscillator. |
| Shape | 12 shapes | **SINE** | Sets the shape of the wave. |
| **SYNC**, **FREE** | SYNC, FREE | SYNC | Follows the tempo, or runs at a rate in hertz. |
| Length | 1/32 to 16 BARS | 1/4 | Sets the length of a cycle in time with the song. |
| **RATE** | 0.02 to 82 Hz | 0.53 Hz | Sets the speed when **FREE** is on. |
| **RETRIG** | ON, OFF | ON | Starts the wave again with each note. |
| **BI**, **UNI** | BI, UNI | BI | Moves the destination both ways from its setting, or one way only. |
| **DEPTH** | 0 to 100% | 100% | Sets the size of the wave. |
| **DELAY** | 0 to 5000 ms | 0 ms | Waits after the start of a note before the wave comes in. |
| Route | −100 to 100% | 60% from a button, 65% from a drag | Sets how far the destination moves. |

Table: The shapes

| Shape | Movement |
| --- | --- |
| **SINE**, **TRI** | Goes up and down smoothly. |
| **SAW+**, **SAW−** | Rises and then jumps back, or falls and then jumps back. |
| **SQR**, **PULSE** | Changes between two values. **PULSE** is high for a shorter time. |
| **S&H** | Jumps to a new random value. |
| **SMOOTH**, **GLIDE** | Moves between random values without a jump. |
| **BOUNCE**, **EXPO** | Falls as a ball that bounces, or falls quickly and then slowly. |
| **CUBE** | Takes its shape from [a wave cube](cubes.md), with a place that you set. |

## Modulating a control

To make a filter open and close once in each bar:

1. Open the [Sound & Mix](#/track/2?rows=2.sound) view of a track.
2. Drag the first wave at the head of the track onto the **CUT** knob.
   A blue arc on the knob shows the movement. The amount is 65%.
3. Click the same wave.
   The oscillator window opens, with **CUTOFF** in the list of routes.
4. Click **1 BAR**.
   The wave in the window takes one bar.
5. Drag **CUTOFF** to set how far the filter moves.
   A negative amount turns the movement upside down.

The window also has a button for each common destination, such as the cutoff and the pitch. The cross beside a route removes it.

> **Tip:** For vibrato, choose **FREE**, set **RATE** to about 5 Hz, and give **PITCH** a very small amount.

A wave can also be dropped on the points of the equaliser, on a send, and on the pan and the width. The waves at the heads of the other rows move the controls of those rows, such as the effects and the master.

## Shaping each note with an envelope

The sound has two envelopes in the Studio. **AMP** sets the loudness of a note from its start to its end. **FLT** moves the cutoff of the filter.

To make a plucked sound:

1. Open the Sound & Mix view of the track.
2. Under **AMP**, drag the first point to the left.
   The attack becomes shorter. The line below the graph shows the times.
3. Drag the sustain point down to the bottom.
   The note fades even while the key is held.
4. Under **FLT**, raise **AMT**.
   The filter opens at the start of each note and closes again.

Table: Controls of an envelope

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ADSR** | Button | ON | Uses an attack, a decay, a sustain level and a release. |
| **MSEG** | Button | OFF | Uses a line with up to 16 points. |
| **PLK**, **SWL** | Button | None | Replaces the line with a pluck or a swell. |
| **+PT** | Button | None | Adds a point. |
| **AMT** | −127 to 127 | 0 | Sets how far the filter envelope moves the cutoff. |
| **KEY** | 0 to 100% | 30% | Opens the filter for high notes. |

In an **MSEG** line, double-click to add a point, and right-click a point to remove it.

## In SPL

These cells give a plain sound one movement at a time. The first cell plays two held chords through a filter that does not move.

```spl
use "songs"
use "widgets"
song.init
song.name value="MOVES"
song.bpm value=100
setup(2, 0, "SOUND", 74, [10, 0, 25])
sound.init
op.kind k=0 type="TABLE"
op.table k=0 value=0
op.value k=0 key="pos" value=85
patch.value key="filter" value=12
patch.value key="cut" value=62
patch.value key="res" value=35
phrase.put t=2 bar=1 bars=2 text="[c3,g3,eb4]@16 | [ab2,eb3,c4]@16"
```

### A wave that repeats

[`mod.wire`](ref/cmd-modulation.md#mod-wire) makes a route. Choose a shape, a length and an amount, and listen to the filter. SAMPLE & HOLD jumps to a new value at each cycle, and SMOOTH RANDOM moves between values.

```spl
let shape_ = choice("shape", "Shape", ["SINE", "TRIANGLE", "SAW UP", "SAW DOWN", "SQUARE", "PULSE", "SAMPLE & HOLD", "SMOOTH RANDOM"], 0)
let every = choice("every", "Once every", ["1/16", "1/8", "1/4", "1/2", "1 BAR", "2 BARS"], 2)
let far = slider("far", "How far it moves the filter", -100, 100, 45)
```

```spl
track.select t=2
lfo.shape k=0 value=shape_.value
lfo.sync k=0 value=[3, 6, 9, 12, 14, 15][every.value]
mod.wire src="LFO 1" dst="CUTOFF" amt=far.value
```

### A wave drawn in steps

The shape DRAWN has 16 or 32 steps from −100 to 100. The first of these cells computes the steps and plots them. The second gives them to the oscillator, and the filter follows them once in each bar.

```spl
let turns = slider("turns", "Waves in the bar", 1, 8, 3)
let fall = slider("fall", "Fall away", 0, 100, 60)
let drawn = []
for i in range(16)
  push(drawn, round(100 * cos(i / 16 * 6.2832 * turns.value) * (1 - fall.value / 100 * i / 16)))
end
drawn
```

```spl
track.select t=2
lfo.shape k=0 value=11
lfo.steps k=0 n=16
lfo.sync k=0 value=14
for v in drawn as i
  lfo.step k=0 i=i value=v
end
mod.wire src="LFO 1" dst="CUTOFF" amt=70
```

### An envelope on the filter

The modulation envelope runs once for each note. Here it opens the filter at the start of each chord, and can move the pitch too. Listen to the start of each chord.

```spl
let a = slider("a", "Attack, ms", 0, 800, 4)
let d = slider("d", "Decay, ms", 20, 2000, 320)
let much = slider("much", "Into the filter", 0, 100, 70)
let jump = slider("jump", "Into the pitch", -100, 100, 0)
```

```spl
song.init
song.name value="ONE SHOT"
song.bpm value=100
setup(2, 0, "STABS", 74, [30, 0, 20])
preset.load for="patch" name="Poly synth" t=2
mod.init
patch.value key="filter" value=12
patch.value key="cut" value=34
patch.value key="res" value=40
env.value where="menv" k=0 key="a" value=a.value
env.value where="menv" k=0 key="d" value=d.value
env.value where="menv" k=0 key="s" value=0
mod.wire src="MOD ENV" dst="CUTOFF" amt=much.value
if jump.value != 0
  mod.wire src="MOD ENV" dst="PITCH" amt=jump.value
end
phrase.put t=2 bar=1 bars=2 text="[c3,eb3,g3]@3 ~@3 [c3,eb3,g3]@2 ~@4 [bb2,d3,f3]@4 | [ab2,c3,eb3]@3 ~@3 [ab2,c3,eb3]@2 ~@4 [bb2,d3,f3]@4"
```

### Velocity and chance

VELOCITY is how hard a note is played, and RANDOM is a new value for each note. In this cell, loud notes are brighter, and each note has another place between the speakers.

```spl
let touch = slider("touch", "Harder is brighter", 0, 100, 80)
let scatter = slider("scatter", "Scatter left and right", 0, 100, 50)
```

```spl
song.init
song.name value="HANDS"
song.bpm value=116
setup(2, 0, "PLUCK", 76, [25, 0, 25])
preset.load for="patch" name="Synth pluck" t=2
patch.value key="cut" value=48
mod.wire src="VELOCITY" dst="CUTOFF" amt=touch.value
mod.wire src="RANDOM" dst="PAN" amt=scatter.value
pattern.len value=32
let out = []
for i in range(32)
  let loud = 40 + round(80 * abs(sin(i * 0.55)))
  push(out, {s: i, n: [48, 55, 60, 63, 67, 70, 72, 63][i % 8], l: 1, v: loud})
end
note.add notes=out
```

### A path through three controls

A path has places with X, Y and Z, and a time in milliseconds to reach each one. With `loop=0`, it returns to the first place while the note is held. Listen to the cutoff, the resonance and the pan, which all move at once.

```spl
song.init
song.name value="A WALK"
song.bpm value=100
setup(2, 0, "WALKER", 74, [20, 0, 35])
preset.load for="patch" name="Chorus pad" t=2
mod.init
patch.value key="filter" value=16
patch.value key="cut" value=40
let walk = [
  {x: 0, y: 64, z: 64, time: 0},
  {x: 127, y: 10, z: 0, time: 1200},
  {x: 60, y: 127, z: 127, time: 600},
  {x: 20, y: 90, z: 30, time: 600},
  {x: 0, y: 64, z: 64, time: 2400}
]
path.add
path.set n=0 places=walk loop=0
mod.wire src="PATH 1 X" dst="CUTOFF" amt=70
mod.wire src="PATH 1 Y" dst="RESONANCE" amt=45
mod.wire src="PATH 1 Z" dst="PAN" amt=60
phrase.put t=2 bar=1 bars=2 text="[c3,g3,d4,eb4]@32"
```

### A route that controls a route

`via` names a second source that sets how much of the first one passes. The vibrato in this cell grows with the velocity, so the first note is steady and the last one is not.

```spl
song.init
song.name value="VIA"
song.bpm value=84
setup(5, 1, "LEAD", 74, [30, 0, 30])
preset.load for="patch" name="Square lead" t=5
mod.init
lfo.shape k=0 value=0
lfo.sync k=0 value=0
lfo.rate k=0 value=76
mod.wire src="LFO 1" dst="PITCH" amt=6
mod.via k=0 value=5
note.add notes=[{s: 0, n: 67, l: 6, v: 24}, {s: 6, n: 70, l: 2, v: 40}, {s: 8, n: 72, l: 8, v: 127}]
for r in song.tracks[5].patch.mod
  if r.src > 0
    say r
  end
end
```

Table: Commands for modulation

| Command | Function |
| --- | --- |
| [`mod.wire`](ref/cmd-modulation.md#mod-wire) | Makes a route, or changes its amount. |
| [`mod.via`](ref/cmd-modulation.md#mod-via) | Gives a route a second source. |
| [`mod.remove`](ref/cmd-modulation.md#mod-remove) | Removes a route. |
| [`lfo.shape`](ref/cmd-modulation.md#lfo-shape) | Sets the shape of an oscillator. |
| [`lfo.sync`](ref/cmd-modulation.md#lfo-sync) | Sets the length of a cycle in time with the song. |
| [`env.value`](ref/cmd-modulation.md#env-value) | Sets a time or a level of an envelope. |
| [`path.set`](ref/cmd-paths.md#path-set) | Sets the places of a path. |

## Notes

- The knob keeps its own value while a route moves the sound. The arc around it shows how far the sound moves.
- A route from a drag replaces the source of a route that goes to the same control already.
- On a drum track, each pad has oscillators and routes of its own.
- The waves of the rows outside the tracks are kept in the browser, and not in the song.

## Related topics

- [Automation](automation.md) moves a control along a pattern or the song.
- [Filters](filters.md) describes the filter that most of these cells move.
- [Wave cubes](cubes.md) uses paths and oscillators to move through waves.
- [The oscillator shapes and rates](ref/ref-lfo.md) lists every one.
- [An acid line](acid.md) uses one envelope on one filter.
