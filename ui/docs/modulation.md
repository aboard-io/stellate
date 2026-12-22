# Modulation

<!-- Arranging and mixing 3 -->

Modulation is one thing moving another: a slow wave opening a filter, or how hard you play making a note brighter. This page takes a plain sound and gives it four things that move, each heard by itself.

## A sound that holds still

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

## A wave that repeats

An LFO is a wave too slow to hear as a note. A sound has four. A route is a wire from something that moves to something you can turn, and `amt` is how far it turns, from -100 to 100.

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

SAMPLE & HOLD picks a new height each time round. SMOOTH RANDOM glides between them. The rate follows the tempo; choose FREE and `lfo.rate` sets it by hand.

## Draw the wave

One of the shapes is DRAWN: sixteen or thirty-two steps, each from -100 to 100. Here the steps are a little sum, and the plot is what they come to.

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

## Something that happens once

An envelope runs once for each note. The amp envelope is the note's loudness. The mod envelope is spare, for anything else. Its four times are attack, decay, sustain and release: up, down to a level, stay there, and away when the key is let go.

This one makes the front of each note jump up in pitch and in brightness.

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
preset.load for="patch" name="POLY SYNTH" t=2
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

## How you play it

Some sources are your hands. VELOCITY is how hard, KEY is how high, RANDOM is new for each note, MOD WHEEL and PRESSURE come from a keyboard. Here loud notes are brighter and longer, and each note lands somewhere a little different between the speakers.

```spl
let touch = slider("touch", "Harder is brighter", 0, 100, 80)
let scatter = slider("scatter", "Scatter left and right", 0, 100, 50)
```

```spl
song.init
song.name value="HANDS"
song.bpm value=116
setup(2, 0, "PLUCK", 76, [25, 0, 25])
preset.load for="patch" name="SYNTH PLUCK" t=2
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

## A walk through places

A path is a list of places with a time to get to each. It is a line that three things can follow at once, one for each direction: X, Y and Z. In a [wave cube](cubes.md) the place is a tone. It can as well be a filter, a resonance and a pan. `time` is how long it takes to get there, in milliseconds. At `loop=0` it goes back to the first place while the note is held.

```spl
song.init
song.name value="A WALK"
song.bpm value=100
setup(2, 0, "WALKER", 74, [20, 0, 35])
preset.load for="patch" name="CHORUS PAD" t=2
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

## A route on a route

`via` puts a second source in charge of how much of the first gets through. Here the vibrato comes in with how hard the note is played: the quiet notes are straight.

```spl
song.init
song.name value="VIA"
song.bpm value=84
setup(5, 1, "LEAD", 74, [30, 0, 30])
preset.load for="patch" name="SQUARE LEAD" t=5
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

## In the Studio

Under each track's name are three little waves. They are its first three LFOs. Drag one onto a knob, a slider or a cube and you have made a route. Click one to change it. [The sound's page](#/track/2?rows=2.sound) has the envelopes.

## Try this

In [A walk through places](#a-walk-through-places) add one more place to the path, and make one of the steps 100 milliseconds long. Then swap `"PAN"` for `"PITCH"` with an amount of 5.

- [A sound with three directions](cubes.md) has more on cubes and paths.
- [Automation](automation.md) is movement that belongs to the song and not to the sound.
- [An acid line from nothing](acid.md) is one envelope on one filter for a whole page.
