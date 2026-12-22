# Samples and slices

<!-- Sounds 8 -->

A sample is a recording, and the Studio plays one from any of a sound's four operators. This page plays some, tunes them, starts them late, turns them round, and cuts one up into a kit.

The [sample library](#/library/effects.aging) has every recording that comes with the Studio. You can hear each one there, record your own, or bring in a file.

## Play one

A recording has a key it was made at. The keys around it play it faster or slower, so it comes out higher or lower. Most instruments here are several recordings, one for each stretch of keys.

```spl
use "songs"
use "widgets"
let which = choice("which", "Recording", ["KOTO", "KALIMBA", "CHURCH BELL", "CELLO", "HARMONICA", "VOICE OOH", "TUBULAR BELLS", "MUSIC BOX"], 0)
```

A sound's operator holds the sample. `set_sample` reads the song, changes that operator, and puts the song back.

```spl
def set_sample(t, name, changes_)
  let s = copy(song)
  let o = s.tracks[t].patch.ops[0]
  o.type = "SAMPLE"
  o.sample = name
  o.slice = -1
  o.keytrack = 1
  for k in keys(changes_)
    o[k] = changes_[k]
  end
  song.put value=s
end
song.init
song.name value="ONE RECORDING"
song.bpm value=92
setup(2, 0, "SAMPLE", 80, [15, 0, 25])
sound.init
track.select t=2
set_sample(2, ["KOTO", "KALIMBA", "CHURCH BELL", "CELLO", "HARMONICA", "VOICE OOH", "TUBULAR BELLS", "MUSIC BOX"][which.value], {})
phrase.put t=2 bar=1 bars=2 text="d4@4 f4@2 g4@2 a4@4 c5@2 a4@2 | g4@4 f4@2 d4@2 c4@2 d4@6"
```

## Where it starts, and which way it goes

START skips the beginning. With the front of a note gone, a struck thing sounds bowed. REVERSE plays it from the end. COARSE tunes it by half steps.

```spl
let from_ = slider("from_", "Start, percent", 0, 95, 0)
let round_ = toggle("round_", "Backwards", false)
let tune = slider("tune", "Tune, half steps", -24, 24, 0)
let bend_ = slider("bend_", "Wander where it starts", 0, 100, 0)
```

```spl
track.select t=2
set_sample(2, song.tracks[2].patch.ops[0].sample, {start: from_.value, rev: round_.value ? 1 : 0, coarse: tune.value})
if bend_.value > 0
  mod.wire src="RANDOM" dst="SAMPLE START" amt=bend_.value
end
```

## Cut it up

Slices are places in a recording, counted in samples from its start. This wind chime is 52,920 samples long. Give an operator a list of places and a way to choose between them, and each key plays its own piece: middle C the first, C sharp the second, and so on up.

```spl
let pieces = slider("pieces", "Pieces", 2, 32, 16)
let speed = slider("speed", "Tune, half steps", -24, 12, 0)
let gate_ = slider("gate_", "How long each piece rings, ms", 20, 1500, 400)
let marks = []
for i in range(pieces.value + 1)
  push(marks, floor(52920 * i / pieces.value))
end
marks
```

```spl
song.init
song.name value="PIECES"
song.bpm value=104
drums(0, "DRUMS", "LO-FI", 66, [0, 0, 5])
beat("BEAT", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 104, 70, 118, 0)
setup(2, 0, "CHIMES", 84, [25, 0, 20])
sound.init
track.select t=2
env.value where="op" k=0 key="r" value=gate_.value
set_sample(2, "WIND CHIMES", {slices: marks, slice: -2, keytrack: 0, root: 60, coarse: speed.value})
pattern.len value=32
seed(8)
let last = 0
for s in range(0, 32, 2)
  last = (last + pick([1, 1, 3, 5, pieces.value - 1])) % pieces.value
  note.add notes=[{s: s, n: 60 + last, l: 2, v: 90 + randint(0, 30)}]
end
```

Change the 8 in `seed(8)` for another order.

## A break from anything

A break is a bar of drums cut into its hits and played in a new order. Any recording will do if it has a few sharp starts. This one is a ratchet: a toy that clatters.

```spl
let order_ = field("order_", "Order of the pieces, from 0 to 7", 32, "0 1 4 0 2 1 7 5")
let down = slider("down", "Tune, half steps", -24, 12, -7)
```

```spl
song.init
song.name value="RATCHET BREAK"
song.bpm value=126
setup(0, 0, "BREAK", 86, [0, 0, 8])
sound.init
track.select t=0
let cuts = []
for i in range(9)
  push(cuts, floor(28651 * i / 8))
end
set_sample(0, "RATCHET", {slices: cuts, slice: -2, keytrack: 0, root: 60, coarse: down.value})
insert.add t=0 type="COMPRESSOR"
let wanted = split(trim(order_.value), " ")
for w in wanted as i
  if i < 16
    note.add notes=[{s: i * 2 % 16, n: 60 + clamp(num(w), 0, 7), l: 2, v: i % 4 == 0 ? 120 : 92}]
  end
end
setup(1, 1, "SUB", 78, [0, 0, 0])
preset.load for="patch" name="SUB BASS" t=1
phrase.put t=1 bar=1 bars=2 text="e1@6 e1@2 g1@4 a1@4 | e1@6 b1@2 d2@4 b1@4"
```

## Your own

Open the [library](#/library/effects.aging) and drop a sound file on it, or press the record button there and make a noise. Then CHOP finds the pieces: by where they are loud, by beats, or into equal parts. TO KEYS puts them on a track's keys, as above. TO PADS makes a drum kit of the first eight.

A recording you add is stored in this browser and goes with the song when you save it as a file.

## Try this

In [Cut it up](#cut-it-up) swap WIND CHIMES for another recording. `"APPLAUSE"` is 38,400 long, `"SEASHORE"` 48,000 and `"TELEPHONE"` 32,000. Change the 52920 to match.

- [Drum kits and pads](drum-kits.md) has a sound on each pad.
- [Models](models.md) makes instruments with no recordings at all.
- [Aging](aging.md) wears a recording out.
