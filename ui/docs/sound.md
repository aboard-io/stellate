# A sound from four operators

<!-- Sounds 1 -->

Every sound in the Studio starts as four operators: small sources of tone that you hear, or that bend one another. This page builds one up, draws its waves with a few lines of arithmetic, and shapes a note from start to end.

## One wave

The plainest operator is an oscillator. It repeats one shape as many times a second as the note asks. SHAPE changes some of the waves as they play, and UNISON plays several, a little out of tune.

```spl
use "songs"
use "widgets"
def bench()
  setup(2, 0, "SOUND", 74, [10, 0, 18])
  sound.init
end
def tune()
  phrase.put t=2 bar=1 bars=2 text="[c3,g3]@4 eb4@2 g4@2 c4@4 bb3@2 g3@2 | [ab2,eb3]@4 c4@2 eb4@2 g4@4 f4@4"
end
let wave_ = choice("wave_", "Wave", ["SINE", "TRIANGLE", "SAW", "PULSE", "TRIANGLE & SAW", "PULSE & SAW", "WHITE NOISE", "METAL"], 2)
let many = slider("many", "How many", 1, 7, 1)
let apart = slider("apart", "How far apart", 0, 60, 14)
```

```spl scope
song.init
song.name value="ONE WAVE"
song.bpm value=104
bench()
op.kind k=0 type="OSC"
op.value k=0 key="wave" value=wave_.value
op.value k=0 key="unison" value=many.value
op.value k=0 key="detune" value=apart.value
tune()
```

## One wave bending another

In frequency modulation one operator is not heard. It pushes the pitch of another back and forth, faster than you can follow, and that makes new tones. The RATIO between them sets which. LEVEL sets how many.

The operators are joined by an algorithm. This is the one called TWO PAIRS: A bends B, and C bends D. You hear B and D.

```spl
let r1 = slider("r1", "Ratio of A, by its place in the list", 0, 19, 3)
let l1 = slider("l1", "Level of A", 0, 100, 55)
let r2 = slider("r2", "Ratio of C, by its place in the list", 0, 19, 12)
let l2 = slider("l2", "Level of C", 0, 100, 30)
let die = slider("die", "How fast A and C die away, ms", 30, 3000, 600)
let own = slider("own", "A bends itself", 0, 100, 0)
```

```spl scope
song.init
song.name value="TWO PAIRS"
song.bpm value=104
bench()
sound.algo value=2
for k in range(4)
  op.kind k=k type="FM"
  env.value where="op" k=k key="a" value=0
  env.value where="op" k=k key="s" value=k % 2 == 0 ? 0 : 30
  env.value where="op" k=k key="d" value=k % 2 == 0 ? die.value : 1800
end
op.value k=0 key="ratio" value=r1.value
op.value k=0 key="level" value=l1.value
op.value k=0 key="fb" value=own.value
op.value k=2 key="ratio" value=r2.value
op.value k=2 key="level" value=l2.value
tune()
let list_ = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16]
say "A runs at " + list_[r1.value] + " times the note, C at " + list_[r2.value]
```

Whole numbers sound like instruments. The ones between sound like bells and bits of metal.

## Sixteen sines

Any steady tone is a sum of sines at one, two, three times the note and so on. An ADD operator lets you draw how much of each. Here a rule draws them.

```spl
let slope = slider("slope", "How fast they fall away", 0, 30, 10)
let odd = slider("odd", "Even ones, percent", 0, 100, 100)
let bump = slider("bump", "A bump at", 1, 16, 5)
let partials = []
for h in range(1, 17)
  let v = 100 / pow(h, slope.value / 10)
  if h % 2 == 0
    v = v * odd.value / 100
  end
  push(partials, round(min(100, v + (abs(h - bump.value) < 1 ? 60 : 0))))
end
partials
```

```spl scope
song.init
song.name value="SIXTEEN SINES"
song.bpm value=104
bench()
op.kind k=0 type="ADD"
for v in partials as h
  op.partial k=0 h=h value=v
end
tune()
```

## Draw the wave

A wave is a list of numbers between -1 and 1, and you can work out any list you like. A table holds several waves in a row and the operator can stand between two of them. This one goes from a sine to something you fold.

```spl
let fold_ = slider("fold_", "Folds in the last wave", 1, 9, 4)
let lean = slider("lean", "Lean", 0, 100, 30)
let frames = []
for f in range(8)
  let w = []
  for i in range(256)
    let p = pow(i / 256, 1 + lean.value / 100)
    push(w, sin(sin(p * 6.2832) * (1 + (fold_.value - 1) * f / 7) * 1.5708))
  end
  push(frames, w)
end
frames[7]
```

```spl scope
song.init
song.name value="MY OWN TABLE"
song.bpm value=104
table.put name="FOLDED" frames=frames
bench()
op.shape k=0 table="FOLDED" x=0
lfo.shape k=0 value=1
lfo.sync k=0 value=15
mod.wire src="LFO 1" dst="TABLE X" amt=60
op.value k=0 key="pos" value=60
patch.value key="filter" value=1
patch.value key="cut" value=110
tune()
```

The table is part of the song now, under the name FOLDED, and any track can use it. A table can also have three directions; that is [a cube](cubes.md).

## The life of a note

Every operator has an envelope: how long the note takes to arrive, to settle, where it settles, and how long it takes to go. The same wave can be a harp or an organ.

```spl
let life = choice("life", "Like", ["A PLUCK", "AN ORGAN", "A BOW", "A BREATH", "YOUR OWN"], 0)
let a = slider("a", "Attack, ms", 0, 2000, 10)
let d = slider("d", "Decay, ms", 10, 4000, 400)
let s_ = slider("s_", "Sustain", 0, 100, 60)
let r = slider("r", "Release, ms", 5, 4000, 300)
```

```spl
song.init
song.name value="A LIFE"
song.bpm value=104
bench()
op.kind k=0 type="OSC"
op.value k=0 key="wave" value=2
patch.value key="filter" value=2
patch.value key="cut" value=76
let e = [[0, 260, 0, 200], [2, 50, 100, 30], [320, 400, 80, 350], [700, 900, 40, 1200], [a.value, d.value, s_.value, r.value]][life.value]
for key in ["a", "d", "s", "r"] as i
  env.value where="op" k=0 key=key value=e[i]
end
tune()
say "attack " + e[0] + ", decay " + e[1] + ", sustain " + e[2] + ", release " + e[3]
```

## Layers

With the algorithm LAYER you hear all four operators side by side, and each can be of another kind. This is a pluck, a pad, a low sine and a little air.

```spl
let pluck_ = slider("pluck_", "Pluck", 0, 100, 80)
let pad_ = slider("pad_", "Pad", 0, 100, 45)
let low_ = slider("low_", "Low sine", 0, 100, 55)
let air_ = slider("air_", "Air", 0, 100, 10)
```

```spl scope
song.init
song.name value="FOUR LAYERS"
song.bpm value=104
bench()
sound.algo value=11
op.kind k=0 type="PLUCK"
op.kind k=1 type="OSC"
op.value k=1 key="wave" value=27
env.value where="op" k=1 key="a" value=500
op.kind k=2 type="OSC"
op.value k=2 key="wave" value=0
op.value k=2 key="ratio" value=1
op.kind k=3 type="OSC"
op.value k=3 key="wave" value=29
for v in [pluck_.value, pad_.value, low_.value, air_.value] as k
  op.value k=k key="level" value=v
end
tune()
```

There are many more kinds of operator: a string that is bowed, a reed, a piano, a singer. [Models](models.md) and [voices](voices.md) are about those.

## Try this

In [Draw the wave](#draw-the-wave) replace the line that starts `push(w,` with one of your own. `push(w, i < 128 + f * 14 ? 1 : -1)` is a pulse that gets thinner. `push(w, floor(sin(p * 6.2832) * (9 - f)) / (9 - f))` is a sine made of steps.

- [A track's sound in the Studio](#/track/2?rows=2.sound).
- [The filters](filters.md) come after the operators.
- [Modulation](modulation.md) makes all of it move.
