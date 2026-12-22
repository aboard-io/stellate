# The grand tour

<!-- Start here 3 -->

One piece of music, built from nothing on one page. It uses a wave cube made from a formula, an instrument made of parts, an effect written for it, a singer, drums from arithmetic, a picture that moves with the notes, and a fader for each. Every box adds one thing. Run them in order, or go to the last one and press RUN: it runs what it needs.

The key is D dorian and the tempo is 100. The chords go round in four bars.

## The plan

```spl
use "songs"
use "theory"
use "euclid"
use "widgets"
song.init
song.name value="GRAND TOUR"
song.bpm value=100
song.key value=2
song.scale value="DORIAN"
song.swing value=54
preset.load for="fx" slot=0 name="PING-PONG 1/8"
preset.load for="fx" slot=1 name="ENSEMBLE"
preset.load for="fx" slot=2 name="BIG HALL"
let chords_ = [[50, 57, 60, 65], [55, 59, 62, 65], [48, 55, 59, 64], [53, 57, 60, 64]]
sequence(0, [["I", "MIN"], ["IV", "MAJ"], ["VII", "MAJ"], ["III", "MAJ"]])
for c in chords_ as i
  say "bar " + (i + 1) + ": " + c
end
```

## 1. A sound that was a formula

A cube of waves: sideways a sine turns to a square, upwards it folds. The pad drifts through it by itself, along a path that takes two bars to come home.

```spl
use "cube"
def breath_(x, y, z)
  return layer(noise_wave(z * 0.12, 11), fold(blend("sine", "square", x * 0.7), y * 2.2))
end
```

```spl
setup(3, 0, "CUBE PAD", 58, [10, 35, 45])
sound.init
let air = cube_as("BREATH", "wave", [4, 4, 2], breath_)
play_on(air, "A")
mark(air, "rest", [0, 10, 20])
mark(air, "open", [110, 40, 30])
mark(air, "edge", [60, 120, 80])
drive(air, path(["rest", "1 bar", "open", "1/2", "edge", "1/2", {loop: "rest"}]))
patch.value key="cut" value=84
env.value where="amp" k=0 key="a" value=300
pattern.len value=64
for c in chords_ as bar
  for n in c
    note.add notes=[{s: bar * 16, n: n, l: 16, v: 82}]
  end
end
```

## 2. An instrument that was a list

A plectrum, a string and a body, as in [Instruments made of parts](models.md). It plays a broken chord, five notes spread over eight steps by Euclid.

```spl
use "instrument"
setup(2, 0, "STRING", 62, [25, 0, 30])
let i = instrument("TOUR STRING")
part(i, "quill", "plectrum", {}, ["stiffness", "hold"])
part(i, "string", "string.wave", {strike: 0.12, loss: 0.998}, [])
part(i, "body", "body", {}, [])
excite(i, "quill", "string")
radiate(i, "string", "body")
play(i, ["quill"], ["string"], 0.3, 1, 0.03)
control(i, "PLACE", "Where it is plucked", 0.3, [move("string", "strike", 0.05, 0.4, "linear")])
control(i, "DECAY", "How long it rings", 0.7, [move("string", "loss", 0.99, 0.9995, "linear")])
keys_for(i, 40, 88)
i.gain = 50
design.instrument inst=i
pattern.len value=64
let picked = []
for c in chords_ as bar
  for s in onsets(16, 9, 0) as j
    push(picked, {s: bar * 16 + s, n: c[[1, 3, 2, 3][j % 4]] + (j % 5 == 4 ? 12 : 0), l: 3, v: s % 4 == 0 ? 96 : 74})
  end
end
note.add notes=picked
```

## 3. An effect that was a few lines

A slow wobble with a short echo, so the string sounds as if it were on an old tape.

```spl
effect "WORN TAPE"
  about "A short echo from a tape that does not run true."
  knob WOBBLE = 40
  knob BLEND = 45
  control WOBBLE "Wobble" linear 0 100 "%" "How far the tape speed wanders."
  control BLEND "Blend" linear 0 100 "%" "How much of the tape is heard."
  line tape = 0.4
  let slow = phaseStep(0.7 / sr)
  let late = (0.11 + WOBBLE * 0.004 * sinTurns(slow)) * sr
  let was = tap(tape, late)
  write(tape, (left + right) * 0.5 + was * 0.35)
  left = left + was * BLEND
  right = right + was * BLEND
end
track.select t=2
design.use
```

## 4. A floor

```spl
drums(0, "KIT", "RHYTHM BOX", 66, [0, 0, 12])
let floor_ = []
for s in onsets(16, 4, 0)
  push(floor_, {s: s, n: 0, l: 1, v: 112})
end
for s in onsets(16, 11, 2)
  push(floor_, {s: s, n: 3, l: 1, v: s % 4 == 2 ? 78 : 52})
end
note.add notes=floor_ + [{s: 4, n: 1, l: 1, v: 104}, {s: 12, n: 1, l: 1, v: 108}, {s: 15, n: 6, l: 1, v: 62}]
setup(1, 1, "BASS", 70, [0, 0, 0])
preset.load for="patch" name="SUB BASS" t=1
phrase.put t=1 bar=1 bars=4 text="d2@6 d2@2 a1@4 c2@4 | g1@6 g1@2 d2@4 b1@4 | c2@6 c2@2 g1@4 e2@4 | f1@6 f1@2 c2@4 a1@4"
```

## 5. Someone to sing it

The line is written in scale degrees and turned to notes by `degree`, so it cannot leave the key.

```spl
singer(6, "SINGER", 3, 92, 0, [18, 0, 40])
pattern.len value=64
let tune = [
  [0, 4, 3], [4, 4, 2], [6, 5, 2], [8, 7, 6],
  [16, 6, 3], [20, 5, 3], [24, 4, 6],
  [32, 5, 3], [36, 6, 2], [38, 5, 2], [40, 4, 6],
  [48, 2, 3], [52, 3, 3], [56, 4, 7]
]
let sung = []
for x in tune
  push(sung, {s: x[0], n: degree("D4", "DORIAN", x[1]), l: x[2], v: 100})
end
sing(sung, "turn the ma- chine a- round let the wheels come up from the ground")
```

## 6. A picture of the same notes

The singer's line again, as a lantern that hangs where the note is, over four bars of a slow wheel.

```spl
use "neon"
motion.new bars=4 palette=[
  [1, 1, 1, 3],
  [2, 3, 3, 8],
  [3, 7, 3, 10],
  [4, 15, 6, 6],
  [5, 15, 12, 5],
  [6, 15, 15, 13]
]
motion.bg value=1
for k in range(3)
  motion.add kind="POLY" x=160 y=100 w=220-k*60 h=220-k*60 n=6 col=2+k%2
  outline()
  pose(0, 160, 100, 100, 0)
  pose(32, 160, 100, 115, (k % 2 == 0 ? 60 : -60))
  pose(64, 160, 100, 100, (k % 2 == 0 ? 120 : -120))
end
for size in [44, 26, 12] as ring
  disc(20, 100, size, size, 4 + ring)
  outline()
  for x in tune
    pose(x[0], 24 + round(x[0] * 4.6), 170 - x[1] * 17, 100, 0)
  end
end
motion.at value=0
motion.air ch=0
```

## 7. The desk

Everything is running. These are the hands on it. Press RUN on the box after them and mix.

```spl
let pads = slider("pads", "Pad", 0, 100, 58)
let strings_ = slider("strings", "String", 0, 100, 62)
let voice_ = slider("voice", "Singer", 0, 100, 92)
let deep = knob("deep", "Worn tape", 0, 100, 45)
let rate = slider("rate", "Tempo", 70, 140, 100)
let drums_ = toggle("drums", "Drums", true)
```

```spl
use "effects"
song.bpm value=rate.value
track.level t=3 value=pads.value
track.level t=2 value=strings_.value
track.level t=6 value=voice_.value
track.level t=0 value=drums_.value ? 66 : 0
turn_on(2, 0, "BLEND", deep.value)
```

## 8. A shape

Parts come in, everything plays, parts leave. The numbers are patterns, and -1 is silence. In order: drums, bass, string, pad, percussion, lead, singer, texture. Two libraries here have a `part`, so the box says again which one it means.

```spl
use "songs"
section.bars k=0 bars=4
part(0, "PAD", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
part(1, "STRING", 4, [-1, -1, 0, 0, -1, -1, -1, -1])
part(2, "FLOOR", 4, [0, 0, 0, 0, -1, -1, -1, -1])
part(3, "SONG", 8, [0, 0, 0, 0, -1, -1, 0, -1])
part(4, "ALONE", 4, [-1, -1, 0, -1, -1, -1, 0, -1])
part(5, "ALL", 8, [0, 0, 0, 0, -1, -1, 0, -1])
part(6, "OUT", 4, [-1, -1, -1, 0, -1, -1, -1, -1])
section.select k=0
say "GRAND TOUR, " + len(song.sections) + " sections, " + sum([4, 4, 4, 8, 4, 8, 4]) + " bars"
```

That is a finished piece. OPEN IN THE TIMELINE makes it yours, with the cube, the instrument, the effect and the picture inside it.
