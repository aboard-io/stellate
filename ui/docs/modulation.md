# Modulation

<!-- guide -->

Modulation makes one part of a sound move another: an LFO that opens a filter, or a hard key press that makes a note brighter. A route joins a source to a destination, with an amount from −100 to 100%.

## Purpose

Use modulation for a movement that belongs to the sound, and that should be there whatever the notes are. Vibrato, tremolo and a filter that opens on each note are examples.

For a movement that belongs to a pattern or to the whole song, use [automation](automation.md). To change the notes themselves while they play, use [mangles](mangles.md).

## Sources, routes and destinations

Table: The kinds of source

| Source | Movement |
| --- | --- |
| **LFO 1** to **LFO 4** | Repeats a slow wave. LFO stands for low-frequency oscillator. |
| Envelope | Runs once for each note. |
| **How hard**, **Which key**, **Pressure**, **Finger slide**, **Pitch bend**, **Mod wheel** | Follows how a note is played. |
| **Chance** | Gives a new value to each note. |
| Path | Moves through a list of places, in three directions at once. |

A destination is a control of the sound or the mix. A sound has up to 32 routes, and one source can have several. Several routes to one destination add up.

[The sources](ref/ref-sources.md) and [the destinations](ref/ref-destinations.md) have a page each.

## The LFOs of a sound

Every sound has four LFOs. On a drum track, each pad has four of its own. Click one in the bar over the instrument tab, and it opens beside the sound: its shape at the left, and its settings at the right. On a phone the four stand over the shape.

To make an LFO move a control:

1. Click the name of the track.
2. Click the instrument tab.
3. Click an LFO in the bar.
4. Choose a shape from the small pictures.
5. Click **Add** under **What it moves**, and choose a control.
   The control appears there, with how far it moves. The cross beside it lets it go.

### Drawing the shape

The picture shows two turns of the LFO. Whatever is blue can be dragged, and its name appears when you touch it.

- The points make the shape. Every shape that repeats has them, so you can begin from a sine and change it. Drag the line itself to pull a new point out of it, or double-click it. Double-click a point to take it away.
- The rings bend the line between two points. Double-click one to make its line straight.
- The steps, when that shape is chosen, are drawn by dragging across them.
- Under the picture: the triangle is where a note starts, the diamond moves the middle of the turn, and the bar is the end of the turn. A longer turn is a slower LFO. **In time** holds it to the lengths of notes.
- Over the picture the triangle rounds the shape. At the right edge is the depth.

The smaller line below is what a note gets from its beginning. Drag its lower dot for **Delay**, which holds the LFO back, and its upper dot for **Fade in**.

**Trigger** says when a turn begins. **Note** starts one with each note. **One-shot** goes through the shape once and stays at its end. **Free** runs on, and each note joins where it is. **Shared** gives all the notes of the track one LFO, so that a chord moves as one. A drum pad has no **Shared**.

### An LFO out of a wave cube

The last picture is a [wave cube](cubes.md). The LFO reads the wave at the point. Choose any wave cube, including one you made in the song. Drag the point, and one shape turns into the next. These wave cubes are made for LFOs.

Table: Directions in a cube

| Cube | X | Y | Z |
|---|---|---|---|
| **Swells** | where the peak is | how many in a turn | how sharp the peak is |
| **Ramps** | how many in a turn | how the line bends | how the later ones grow |
| **Steps** | their order | how many in a turn | how smoothly they join |
| **Gates** | the rhythm | how long each lasts | whether it holds, falls or rises |
| **Walks** | which walk | how many places it goes to | whether it glides or steps |

**Shapes** has the plain waves, and your own cubes are in the list too.

The point can be moved as any other control can. Drag a second, slower LFO onto the cube, or an envelope, and the shape changes while it runs. The thin dark line is the shape at that moment.

You can also start at the control. Click it with the right button of the mouse, or hold your finger on it, and choose an LFO under **Moved by**.

### Dragging an LFO onto a control

The four LFOs of the chosen sound are always in the bar that has **Clip**, the instrument tab and **Mix**. Each shows its wave as it runs, and the number on its corner says how many controls it moves. On a phone the button **LFO** at the end of the bar opens them.

To connect a control:

1. Drag an LFO from the bar. On a phone, press **LFO**, hold your finger on one until it lifts.
   Drag it to the target.
   Every control that it can move has a broken line round it. The others are dimmed.
2. Hold it over a control.
   The name of the control appears beside the pointer.
3. Let go.
   The LFO moves the control, and a bubble opens with **How far**.
4. Drag **How far** to what sounds right, and click anywhere else.

Undo takes back the route and its amount together. Drag the LFO there again to change the amount later.

- The handle of a picture stands for two controls, such as the brightness and the edge of a filter. Go a little to the side for one, and a little down for the other. Both names are shown.
- The wave cube has one, two or three ways to go. The part of the cube that you are over says which.
- A control that is not on the page: rest on a tab, and it opens while you still hold the LFO. At the edge of a list, the list moves on.
- Another track: an LFO belongs to its own sound. Over a control of another track you are offered the LFO of that track in its place.

**More** has the envelopes, **How hard**, **Mod wheel**, **Pressure** and **Chance**, which are dragged in the same way. Click an LFO in the bar to open its settings.

With the keyboard, move to an LFO and press Enter. Tab goes through the controls that it can move, Enter puts it on one, and Escape lets it go.

### What the marks show

A blue line on the edge of a control shows how far it can be taken, and a blue mark shows where it is now. The setting that you made stays where it was. While a note sounds, the marks follow its sound. When nothing sounds the LFOs run on, so that you can see what you set, and they rest after half a minute.

The level of a bus and the master cannot be moved in this way. Use [automation](automation.md) for those.

## LFOs along the song

The curve in the head of a track shows its LFOs. They stand under the track on the bars of the song, and the three dots of each open its controls.

![An LFO on the brightness of a sound: 1 shows what moves the track, 2 what the LFO moves, 3 its wave on the bars, 4 its shape, its length in time with the song and its amount](img/modulation-lfo.png)

To make a filter open and close once in each bar:

1. Click the name of the track.
2. Click the curve in the head of the track, or press A.
3. Choose **Add an LFO…**.
   When the track has a line or an LFO already, this is in the menu of **Add automation** under it.
4. Choose **Cutoff**.
   The LFO appears under the track.
5. Click the three dots of the LFO, and choose 1 bar under **In time**.
   The LFO now takes one bar.
6. Drag **Amount** to set how far it moves the filter.
7. Press the play button.
   The filter opens and closes with the LFO.

The three dots of the LFO open its other controls. They set where in its wave a note starts, a delay before it comes in, and what else moves it. **Remove** is there too.

> **Tip:** For vibrato, put an LFO on **Pitch**, leave **In time** at **Free**, and keep the amount small.

[The shapes and rates](ref/ref-lfo.md) lists every shape and every length.

## Joining a source to a control

The box **What moves what**, on the instrument tab, lists every route of a sound: what moves it, the control that moves, and how far.

![The box What moves what: 1 adds a route, 2 what moves the control, 3 the control that moves, 4 how far, 5 removes the route](img/modulation-routes.png)

To make loud notes brighter:

1. Open the instrument tab of the track, and press **All settings**.
2. Move along the editor to the box **What moves what**.
3. Press **Add**.
   A menu shows the parts of the sound.
4. Choose **Cutoff** under **Filter**.
   A route appears, with **LFO 1** as its source.
5. Choose **How hard** in the first menu of the route.
6. Drag the control at the end of the route to 60.
   Loud notes now open the filter further than soft ones.

To the left of its middle, the control turns the movement upside down. **More** has **Only as much as** for each route. It names a second source, which sets how much of the first one passes.

## Shaping each note with an envelope

An envelope is a shape that runs once for each note. Every voice of a sound has one for its loudness, the filter has one, and a sound has one that is free to move anything.

To make a plucked sound:

1. Open the instrument tab of the track, and press **All settings**.
2. Press the name **Envelope** in the box **Shape**.
   Its settings appear under the drawing.
3. Drag **Attack** to the left.
   The note starts at once.
4. Drag **Sustain** down to 0.
   The note fades even while the key is held.
5. Drag **Sweep** to the right in the box **Filter**.
   The filter opens at the start of each note and closes again.

The box **Envelopes** has the same shapes, one for each voice, and the free one. Press the kind of one, such as **ADSR**, to choose another. There are also ready shapes, and a line that you draw with up to 16 points: see [Envelopes](envelopes.md).

## In SPL

These cells give a plain sound one movement at a time. The first cell plays two held chords through a filter that does not move.

```spl
use "songs"
use "widgets"
song.init
song.name value="MOVES"
song.bpm value=100
setup(2, 0, "SOUND", 74, [10, 0, 25])
sound.put sound={patch: {ops: [{type: "TABLE", table: "SAW", level: 100}]}}
op.kind operator=0 type="TABLE"
op.table operator=0 value=0
op.value operator=0 key="pos" value=85
patch.value key="filter" value=12
patch.value key="cut" value=62
patch.value key="res" value=35
phrase.put track=2 bar=1 bars=2 text="[c3,g3,eb4]@16 | [ab2,eb3,c4]@16"
```

### An LFO in a script

[`mod.wire`](ref/cmd-modulation.md#mod-wire) makes a route. Choose a shape, a length and an amount, and listen to the filter. SAMPLE & HOLD jumps to a new value at each cycle, and SMOOTH RANDOM moves between values.

```spl
let shape_ = choice("shape", "Shape", ["SINE", "TRIANGLE", "SAW UP", "SAW DOWN", "SQUARE", "PULSE", "SAMPLE & HOLD", "SMOOTH RANDOM"], 0)
let every = choice("every", "Once every", ["1/16", "1/8", "1/4", "1/2", "1 BAR", "2 BARS"], 2)
let far = slider("far", "How far it moves the filter", -100, 100, 45)
```

```spl
track.select track=2
lfo.shape lfo=0 value=shape_.value
lfo.sync lfo=0 value=[3, 6, 9, 12, 14, 15][every.value]
mod.wire source="LFO 1" target="CUTOFF" amount=far.value
```

### A wave drawn in steps

The shape DRAWN has 16 or 32 steps from −100 to 100. The first of these cells computes the steps and plots them. The second gives them to the oscillator, and the filter follows them once in each bar.

```spl
let turns = slider("turns", "Waves in the bar", 1, 8, 3)
let fall = slider("fall", "Fall away", 0, 100, 60)
let drawn = []
for i in 0..16
  push(drawn, round(100 * cos(i / 16 * 6.2832 * turns.value) * (1 - fall.value / 100 * i / 16)))
end
drawn
```

```spl
track.select track=2
lfo.shape lfo=0 value=11
lfo.steps lfo=0 steps=16
lfo.sync lfo=0 value=14
for v in drawn as i
  lfo.step lfo=0 step=i value=v
end
mod.wire source="LFO 1" target="CUTOFF" amount=70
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
preset.load for="patch" name="Poly synth" track=2
mod.init
patch.value key="filter" value=12
patch.value key="cut" value=34
patch.value key="res" value=40
env.value where="menv" operator=0 key="a" value=a.value
env.value where="menv" operator=0 key="d" value=d.value
env.value where="menv" operator=0 key="s" value=0
mod.wire source="MOD ENV" target="CUTOFF" amount=much.value
if jump.value != 0
  mod.wire source="MOD ENV" target="PITCH" amount=jump.value
end
phrase.put track=2 bar=1 bars=2 text="[c3,eb3,g3]@3 ~@3 [c3,eb3,g3]@2 ~@4 [bb2,d3,f3]@4 | [ab2,c3,eb3]@3 ~@3 [ab2,c3,eb3]@2 ~@4 [bb2,d3,f3]@4"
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
preset.load for="patch" name="Synth pluck" track=2
patch.value key="cut" value=48
mod.wire source="VELOCITY" target="CUTOFF" amount=touch.value
mod.wire source="RANDOM" target="PAN" amount=scatter.value
pattern.length value=32
let out = []
for i in 0..32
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
preset.load for="patch" name="Chorus pad" track=2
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
path.set path=0 places=walk loop=0
mod.wire source="PATH 1 X" target="CUTOFF" amount=70
mod.wire source="PATH 1 Y" target="RESONANCE" amount=45
mod.wire source="PATH 1 Z" target="PAN" amount=60
phrase.put track=2 bar=1 bars=2 text="[c3,g3,d4,eb4]@32"
```

### A route that controls a route

`via` names a second source that sets how much of the first one passes. The vibrato in this cell grows with the velocity, so the first note is steady and the last one is not.

```spl
song.init
song.name value="VIA"
song.bpm value=84
setup(5, 1, "LEAD", 74, [30, 0, 30])
preset.load for="patch" name="Square lead" track=5
mod.init
lfo.shape lfo=0 value=0
lfo.sync lfo=0 value=0
lfo.rate lfo=0 value=76
mod.wire source="LFO 1" target="PITCH" amount=6
mod.via route=0 value=5
note.add notes=[[0, "G4", 6, 24], [6, "A#4", 2, 40], [8, "C5", 8, 127]]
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

- A setting keeps its own value while a route moves the sound.
- The marks of a drum pad go by a clock of the page, so they can be ahead of or behind the drum that you hear.
- If your computer is set to show less movement, nothing runs. Each blue line has a still mark at its far end.
- On a drum track, each pad has LFOs and routes of its own.
- In SPL, **How hard** is `VELOCITY`, and **Chance** is `RANDOM`.

## Related topics

- [Automation](automation.md) moves a control along a pattern or the song.
- [Filters](filters.md) describes the filter that most of these cells move.
- [Wave cubes](cubes.md) uses paths and oscillators to move through waves.
- [The oscillator shapes and rates](ref/ref-lfo.md) lists every one.
- [An acid line](acid.md) uses one envelope on one filter.
