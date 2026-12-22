# The filters, one by one

<!-- Sounds 6 -->

A filter takes some of a sound away, by pitch, and what is left is most of what people call a synth's character. This page plays every filter in the Studio on the same note, a family at a time, and then gives you each family to turn.

## The four knobs

CUTOFF is where the filter works. RESONANCE rings at that place. DRIVE pushes the sound into it, and SHAPE does something different on each one. The sound underneath is a bright saw wave and never changes.

`row` puts one filter on each track and gives each a bar, so that a family plays in order. `one` plays one of them on a line.

```spl
use "songs"
use "widgets"
def number_of(kind)
  return index(["OFF", "LOW 12", "LOW 24", "BAND", "HIGH", "NOTCH", "ACID 24", "LOW 6", "HIGH 24", "BAND 24", "PEAK", "TILT", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX", "SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12", "LPG", "PHASER", "SLOPE", "VOWEL", "THROAT", "COMB +", "COMB -", "FLANGE", "RESONATOR", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24", "CHIP 12", "LED 12", "BUTTER", "RIPPLE", "ELLIPTIC", "SCREAM 12"], kind)
end
def saw(t, name, kind, cut, res, shape, drive)
  setup(t, 0, name, 72, [0, 0, 0])
  sound.init
  op.kind k=0 type="TABLE"
  op.table k=0 value=0
  op.value k=0 key="pos" value=85
  patch.value key="filter" value=number_of(kind)
  patch.value key="cut" value=cut
  patch.value key="res" value=res
  patch.value key="fshape" value=shape
  patch.value key="drive" value=drive
  lfo.shape k=0 value=1
  lfo.sync k=0 value=14
  mod.wire src="LFO 1" dst="CUTOFF" amt=55
end
def row(kinds, cut, res, shape)
  song.bpm value=112
  for kind in kinds as i
    saw(i, kind, kind, cut, res, shape, 0)
    pattern.len value=len(kinds) * 16
    note.add notes=[{s: i * 16, n: 36, l: 14, v: 100}, {s: i * 16, n: 48, l: 14, v: 90}, {s: i * 16, n: 55, l: 14, v: 80}]
  end
  section.bars k=0 bars=len(kinds)
  say join(kinds, ", then ")
end
def one(kind, cut, res, shape, drive)
  song.bpm value=112
  saw(1, kind, kind, cut, res, shape, drive)
  phrase.put t=1 bar=1 bars=2 text="c2@2 c3@2 eb3@2 c2@2 g2@2 c3@2 bb2@2 g2@2 | ab1@2 ab2@2 c3@2 ab1@2 bb1@2 f2@2 bb2@2 d3@2"
  say kind + ", cutoff " + cut + ", resonance " + res + ", shape " + shape
end
say "The numbers run from 0, OFF, to " + number_of("SCREAM 12") + ", SCREAM 12."
```

## Take off the top, or the bottom

The numbers in the names are how steep they are, in decibels for each octave. A low-pass keeps what is under the cutoff, a high-pass what is over it.

```spl scope
song.init
row(["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24"], 60, 25, 64)
```

BAND keeps the middle and NOTCH takes only the middle out. PEAK lifts or dips it, and TILT leans the whole sound one way, by SHAPE.

```spl scope
song.init
row(["BAND", "BAND 24", "NOTCH", "PEAK", "TILT"], 64, 45, 100)
```

```spl
let k1 = choice("k1", "Filter", ["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24", "BAND", "BAND 24", "NOTCH", "PEAK", "TILT"], 2)
let c1 = knob("c1", "Cutoff", 0, 127, 58)
let r1 = knob("r1", "Resonance", 0, 100, 40)
let s1 = knob("s1", "Shape", 0, 127, 64)
```

```spl scope
song.init
one(["LOW 6", "LOW 12", "LOW 24", "HIGH", "HIGH 24", "BAND", "BAND 24", "NOTCH", "PEAK", "TILT"][k1.value], c1.value, r1.value, s1.value, 0)
```

## Ladders

A ladder is four small filters in a row with the end fed back to the start. The old synths had them, and each kind was built from different parts, so each distorts in its own way.

| Filter | What SHAPE does |
| --- | --- |
| ACID 24 | Nothing. The one for bass lines that squelch. |
| LADDER 24 | Takes the sound out earlier: 24 down to 6 dB. |
| DIODE 24 | Thins the bass. |
| OTA 24 | Gives back the bass that resonance takes. |
| POLE MIX | Goes from low-pass through band and notch to high-pass. |

```spl scope
song.init
row(["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"], 48, 78, 40)
```

```spl
let k2 = choice("k2", "Ladder", ["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"], 0)
let c2 = knob("c2", "Cutoff", 0, 127, 44)
let r2 = knob("r2", "Resonance", 0, 100, 82)
let s2 = knob("s2", "Shape", 0, 127, 64)
let d2 = knob("d2", "Drive", 0, 100, 35)
```

```spl scope
song.init
one(["ACID 24", "LADDER 24", "DIODE 24", "OTA 24", "POLE MIX"][k2.value], c2.value, r2.value, s2.value, d2.value)
```

## State variable

These work out low, band and high at once, so SHAPE can slide between them. MULTI and CLIP have diodes that clip. DUAL is a high-pass and a low-pass together.

```spl scope
song.init
row(["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"], 56, 65, 30)
```

```spl
let k3 = choice("k3", "Filter", ["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"], 0)
let c3 = knob("c3", "Cutoff", 0, 127, 56)
let r3 = knob("r3", "Resonance", 0, 100, 60)
let s3 = knob("s3", "Shape", 0, 127, 64)
```

```spl scope
song.init
one(["SVF MORPH", "SVF 24", "MULTI 12", "CLIP 12", "DUAL 12"][k3.value], c3.value, r3.value, s3.value, 0)
```

## Very steep

These cut like an edge. They ring little and colour little. Use one to take away exactly what is over a place.

```spl scope
song.init
row(["BUTTER", "RIPPLE", "ELLIPTIC", "SLOPE"], 58, 10, 100)
```

## Mouths

VOWEL and THROAT have peaks where a mouth has them. SHAPE goes through the vowels and CUTOFF makes the head bigger or smaller.

```spl
let k4 = choice("k4", "Filter", ["VOWEL", "THROAT"], 0)
let c4 = knob("c4", "Size of the head", 0, 127, 64)
let s4 = slider("s4", "Vowel", 0, 127, 20)
let r4 = knob("r4", "Resonance", 0, 100, 70)
```

```spl scope
song.init
one(["VOWEL", "THROAT"][k4.value], c4.value, r4.value, s4.value, 0)
```

## Tuned pipes

A comb is a very short echo. It rings at a note, set by CUTOFF. RESONATOR has four of them, and SHAPE retunes them from a string to a bar, a bell and a drum.

```spl scope
song.init
row(["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"], 60, 80, 70)
```

```spl
let k5 = choice("k5", "Filter", ["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"], 3)
let c5 = knob("c5", "Cutoff", 0, 127, 60)
let r5 = knob("r5", "Resonance", 0, 100, 85)
let s5 = knob("s5", "Shape", 0, 127, 90)
```

```spl scope
song.init
one(["COMB +", "COMB -", "FLANGE", "RESONATOR", "PHASER"][k5.value], c5.value, r5.value, s5.value, 0)
```

## Ones that misbehave

LPG closes slowly, like a lamp going out. SCREAM has diodes in its feedback. FOLD, RING, CHAOS, FM CUT and CRUSH each put something in the loop that does not belong there.

```spl scope
song.init
row(["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"], 54, 80, 90)
```

```spl
let k6 = choice("k6", "Filter", ["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"], 1)
let c6 = knob("c6", "Cutoff", 0, 127, 50)
let r6 = knob("r6", "Resonance", 0, 100, 80)
let s6 = knob("s6", "Shape", 0, 127, 90)
let d6 = knob("d6", "Drive", 0, 100, 40)
```

```spl scope
song.init
one(["LPG", "SCREAM 12", "FOLD 24", "RING 24", "CHAOS", "FM CUT", "CRUSH 24"][k6.value], c6.value, r6.value, s6.value, d6.value)
```

## From old machines

CHIP 12 is the filter of an 8-bit computer's sound chip: its cutoff moves in steps. LED 12 is the fixed filter on the way out of a 16-bit one. SHAPE turns on the second stage, which on that machine also dimmed the power light.

```spl scope
song.init
row(["CHIP 12", "LED 12"], 60, 80, 110)
```

## Try this

Take one you like from [Ones that misbehave](#ones-that-misbehave), and in the first box change `amt=55` to 100 and `value=14` to 9. The wave that moves the cutoff now goes all the way, once a beat.

- [Modulation](modulation.md) moves the cutoff in other ways.
- [An acid line from nothing](acid.md) spends a page on one of these.
- [A track's sound](#/track/2?rows=2.sound) has the filter with its name, CUT, RES, DRIVE and GRIT.
