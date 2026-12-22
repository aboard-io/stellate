# Write a panel

<!-- Scripting 3 -->

A panel is the set of controls that somebody else will use on what you made. This page starts with one knob, makes a row of them in a loop, builds a small instrument, and ends with the front of an effect.

## One control is a map

A control is a value like any other. Give it a key, a label, a range and where it starts. Its `.value` is where the hand has put it.

```spl
use "widgets"
let warmth = knob("warmth", "Warmth", 0, 100, 40)
say warmth
```

Turn it and the box runs again. So does every box that uses `warmth`. The key is what the page remembers it by, so each control on a page needs its own.

## All the kinds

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

Use a knob for an amount you judge by ear, a slider for one you compare with its neighbours, and a choice when there are only a few answers. A choice gives its place as `.value` and its name as `.selected`.

## Many from a loop

A list of controls is a panel too. Eight drawbars of an organ do not need eight lines.

```spl
let bars_ = []
for foot in ["16", "8", "5 1/3", "4", "2 2/3", "2", "1 3/5", "1"] as i
  push(bars_, slider("bar" + str(i), foot, 0, 8, [8, 8, 6, 4, 0, 3, 0, 2][i]))
end
bars_
```

This turns them into one turn of a wave, and gives the wave to an operator. Pull the bars while it plays.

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

## A panel that changes with a choice

A box runs from the top each time, so a panel can depend on what was chosen. Here the second control is there only when it has something to do.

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
preset.load for="patch" name="FAT BASS" t=1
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
drums(0, "DRUMS", "CLUB", 72, [0, 0, 8])
beat("BEAT", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 104, 68, 118, 0)
```

## Name what the ear hears

A number that means something to the machine often means nothing to the player. One control can turn several things at once and be named for what you hear. This one is called Distance. It lowers the level, takes off the top, and adds the room.

```spl
let far_ = slider("far_", "Distance", 0, 100, 30)
```

```spl
song.init
song.name value="DOWN THE HALL"
song.bpm value=76
song.key value=0
setup(2, 0, "PIANO", round(88 - far_.value * 0.4), [0, 0, round(4 + far_.value * 0.7)])
preset.load for="patch" name="FELT PIANO" t=2
phrase.put t=2 bar=1 bars=4 text="[c3,g3,e4]@6 d4@2 c4@8 | [a2,e3,c4]@6 b3@2 a3@8 | [f2,c3,a3]@8 [g2,d3,b3]@8 | [c3,g3,c4]@16"
track.eq t=2 band="high" value=round(66 - far_.value * 0.6)
```

## The front of an effect

An effect's own panel is written inside it. A `knob` line makes the value, from 0 to 100, and a `control` line says how it looks: its name, how it moves from low to high, its unit, and what to tell someone who asks. A script turns it by the first name, `RATE`; the player reads the second, Speed.

```spl
effect "SEESAW"
  about "Lean the sound to one side, then the other."
  knob RATE = 30
  knob LEAN = 70
  control RATE "Speed" linear 0.2 6 "Hz" "How often it tips."
  control LEAN "Lean" linear 0 100 "%" "How far it tips."
  let turn_ = phaseStep((0.2 + RATE * 5.8) / sr)
  let swing_ = sinTurns(turn_) * LEAN
  left = left * (1 - max(0, swing_))
  right = right * (1 + min(0, swing_))
end
```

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
preset.load for="patch" name="TINE EP" t=2
phrase.put t=2 bar=1 bars=2 text="[e3,b3,g4]@8 [d3,a3,f#4]@8 | [c3,g3,e4]@8 [d3,a3,f#4]@8"
effect "SEESAW"
  about "Lean the sound to one side, then the other."
  knob RATE = 30
  knob LEAN = 70
  control RATE "Speed" linear 0.2 6 "Hz" "How often it tips."
  control LEAN "Lean" linear 0 100 "%" "How far it tips."
  let turn_ = phaseStep((0.2 + RATE * 5.8) / sr)
  let swing_ = sinTurns(turn_) * LEAN
  left = left * (1 - max(0, swing_))
  right = right * (1 + min(0, swing_))
end
track.select t=2
design.use
turn("RATE", rate_.value)
turn("LEAN", lean_.value)
```

## A whole studio

A studio is a panel that fills the screen, with its own song. It is one map: which parts, which pads, which buttons, and what to say to the player. [Pulse](#/source/studios/pulse) is short and a good one to read. Press RUN / OPEN to see what each line became.

## Try this

Add a third control to [Name what the ear hears](#name-what-the-ear-hears), called Age. Let it add a `VINYL` insert and set its wear. Then ask somebody else to use it, and watch which one they touch first.

- [How these documents work](documents.md) has the other controls: a grid of steps and a cube of waves.
- [Write an effect](effects.md) for what goes behind the front.
- [Write a library](libraries.md) to keep the functions a panel uses.
