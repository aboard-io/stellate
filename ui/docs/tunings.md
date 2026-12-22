# Tunings and scales

<!-- Writing 3 -->

A scale chooses which keys you use. A tuning chooses how high each key sounds. They are separate settings here, and you can change either while a song plays.

## Hear the same chords in another tuning

The keys on a piano are equal steps, so its thirds are a little wide. In just intonation the major chord on the key is in simple ratios and stops beating. Press RUN on the second box, then change the tuning. Listen to the held chord.

```spl
use "widgets"
let tunings = ["EQUAL", "JUST", "PYTHAGOREAN", "MEANTONE", "19 EQUAL", "24 EQUAL", "RAST", "BAYATI", "SHUR", "HOMAYUN", "CHAHARGAH", "SLENDRO", "PELOG"]
let tune = choice("tune", "Tuning", tunings, 1)
```

```spl
use "songs"
song.init
song.name value="TUNED CHORDS"
song.bpm value=66
song.key value=0
setup(3, 0, "ORGAN", 70, [0, 0, 20])
preset.load for="patch" name="ADDITIVE ORGAN" t=3
phrase.put t=3 bar=1 bars=4 text="[c3,g3,e4]@16 | [c3,a3,f4]@16 | [b2,g3,d4]@16 | [c3,g3,e4]@16"
song.tuning value=tune.value
say tune.value == 0 ? "Every step is 100 cents." : song.tuning.name + ", cents above the key: " + song.tuning.scale
```

A cent is a hundredth of a semitone. JUST puts the major third at 386 cents, fourteen under the piano's 400.

## The beating, seen

Open SCOPE on this one and press RUN. Two notes a fifth apart, with nothing else. In PYTHAGOREAN and JUST the wave stands still. In EQUAL it slowly turns over.

```spl
song.init
song.bpm value=60
setup(2, 0, "FIFTH", 80, [0, 0, 0])
preset.load for="patch" name="SQUARE LEAD" t=2
phrase.put t=2 bar=1 bars=1 text="[c3,g3]@16"
song.tuning value=tune.value
```

## Scales as numbers

A scale is a list of steps up from its key. The machine knows these.

```spl
use "theory"
let known = scale_names()
say len(known) + " scales: " + known
```

```spl
let which = choice("which", "Scale", known, 1)
```

```spl
song.init
song.name value="ONE TUNE, EVERY SCALE"
song.bpm value=104
let s = known[which.value]
setup(2, 0, "TUNE", 74, [25, 0, 30])
preset.load for="patch" name="KS PLUCK" t=2
preset.load for="fx" slot=0 name="ECHO 1/8 DOT"
let shape = [0, 2, 4, 7, 6, 4, 5, 2, 3, 1, 4, 2, 1, -1, 0, 0]
let tune_notes = []
for d in shape as i
  push(tune_notes, {s: i * 2, n: degree("D4", s, d), l: 2, v: i % 4 == 0 ? 104 : 84})
end
pattern.len value=32
note.add notes=tune_notes
setup(1, 1, "DRONE", 46, [0, 0, 0])
preset.load for="patch" name="SQUARE BASS" t=1
pattern.len value=32
note.add notes=[{s: 0, n: 38, l: 32, v: 80}]
say s + ": " + scale(s)
```

The tune is written in degrees, so it survives every scale. Switch between them while it plays.

## A tune in slendro

Some scales have no home on a piano. SLENDRO divides the octave into five nearly equal steps, and each piano key plays the nearest one. Metal bars suit it.

```spl
song.init
song.name value="FIVE STEPS"
song.bpm value=84
song.tuning value=11
setup(2, 0, "BARS", 72, [15, 0, 40])
preset.load for="patch" name="RATIO BELL" t=2
setup(3, 0, "LOW BARS", 70, [0, 0, 40])
preset.load for="patch" name="STRUCK BELL" t=3
preset.load for="fx" slot=2 name="BIG HALL"
phrase.put t=2 bar=1 bars=2 text="c5@2 d5@2 f5@2 d5@2 g5@2 f5@2 d5@2 c5@2 | a4@2 c5@2 d5@2 c5@2 g4@2 a4@2 c5@2 d5@2"
phrase.put t=3 bar=1 bars=2 text="c3@8 g3@8 | f3@8 c3@8"
```

Set `value=0` in the tuning line to hear what the piano would have done to it.
