# The euro-sound library

<!-- reference -->

The euro-sound library holds more sources, filters and shapers for a case: tones that climb without end, chords of undertones, a morphing filter and a short delay to play.

```text
use "euro-sound"
```

It brings in [`euro-tools`](lib-euro-tools.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-sound

| Function | What it does |
| --- | --- |
| [`endless`](#endless) | A tone that climbs for ever and never gets higher: six voices an equal way apart, each silent when it starts again. |
| [`mixture`](#mixture) | Four oscillators under the key: each is the key divided by a whole number, 1 to 24, the notes of a chord no keyboard has. |
| [`suboctaves`](#suboctaves) | Squares one, two, three and four octaves under any sound that goes in, counted from its own waves, and DRY beside them. |
| [`chaser`](#chaser) | An oscillator that chases whatever goes in and never quite sits on it. |
| [`digitalnoise`](#digitalnoise) | STEPS: noise caught RATE times a second, from a rumble to a hiss. |
| [`polemixer`](#polemixer) | One ladder, sixteen filters. |
| [`threepeaks`](#threepeaks) | Three resonant filters on one sound, each with a slow wave of its own: vowels, and bodies that move. |
| [`buckets`](#buckets) | A delay short enough to play: the sound passed down a line of buckets, up to 85 ms. |
| [`fourfades`](#fourfades) | Four sounds under one knob: PLACE goes from the first to the fourth and fades each into the next. |
| [`wavecloud`](#wavecloud) | Any saw or triangle made into five: four copies of it, each moved along its own cycle and drifting there. |
| [`topbottom`](#topbottom) | A sound's upper half and lower half taken apart. |

## endless

```text
endless(r, name)
```

Adds the module ENDLESS. A tone that climbs for ever and never gets higher: six voices an equal way apart, each silent when it starts again. SPAN is how far each goes. PHASE 1 to 4 are where the first four are, 0 to 1, to sweep anything else the same way.

Table: Parameters of endless

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of endless

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In |
| `voct` | V/OCT | In |
| `phase1` to `phase4` | PHASE 1 to PHASE 4 | Out |
| `out` | OUT | Out |

Table: Knobs of endless

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.005 to 5 | 0.08 | 0.005 to 5 Hz |
| WAY | `way` `v` | 0 to 1 | 0 | 0 UP, 1 DOWN |
| SPAN | `span` `v` | 1 to 8 | 6 | 1 to 8 oct |
| LEVEL | `o` `amt` | 0 to 2 | 1 | 0 to 200 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = endless(r, "ENDLESS")
let way = output2(r, "OUTPUT")
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## mixture

```text
mixture(r, name)
```

Adds the module MIXTURE. Four oscillators under the key: each is the key divided by a whole number, 1 to 24, the notes of a chord no keyboard has. There are four rows of numbers, A to D. ROW and its CV choose the one that sounds.

Table: Parameters of mixture

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of mixture

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `row` | ROW CV | In |
| `out1` to `out4` | OUT 1 to OUT 4 | Out |
| `mix` | MIX | Out |

Table: Knobs of mixture

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| ROW | `row` `v` | 0 to 3 | 0 | 0 A, 1 B, 2 C, 3 D |
| WAVE | `wave` `v` | 0 to 1 | 0 | 0 SAW, 1 PULSE |
| A 1 | `d01` `v` | 1 to 24 | 1 | 1 to 24 |
| B 1 | `d11` `v` | 1 to 24 | 2 | 1 to 24 |
| C 1 | `d21` `v` | 1 to 24 | 4 | 1 to 24 |
| D 1 | `d31` `v` | 1 to 24 | 3 | 1 to 24 |
| LEVEL 1 | `g1` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| A 2 | `d02` `v` | 1 to 24 | 2 | 1 to 24 |
| B 2 | `d12` `v` | 1 to 24 | 3 | 1 to 24 |
| C 2 | `d22` `v` | 1 to 24 | 5 | 1 to 24 |
| D 2 | `d32` `v` | 1 to 24 | 5 | 1 to 24 |
| LEVEL 2 | `g2` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| A 3 | `d03` `v` | 1 to 24 | 3 | 1 to 24 |
| B 3 | `d13` `v` | 1 to 24 | 4 | 1 to 24 |
| C 3 | `d23` `v` | 1 to 24 | 6 | 1 to 24 |
| D 3 | `d33` `v` | 1 to 24 | 7 | 1 to 24 |
| LEVEL 3 | `g3` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| A 4 | `d04` `v` | 1 to 24 | 4 | 1 to 24 |
| B 4 | `d14` `v` | 1 to 24 | 5 | 1 to 24 |
| C 4 | `d24` `v` | 1 to 24 | 8 | 1 to 24 |
| D 4 | `d34` `v` | 1 to 24 | 9 | 1 to 24 |
| LEVEL 4 | `g4` `amt` | 0 to 1 | 0.3 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = mixture(r, "MIXTURE")
let way = output2(r, "OUTPUT")
patch(m.mix, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## suboctaves

```text
suboctaves(r, name)
```

Adds the module SUB OCTAVES. Squares one, two, three and four octaves under any sound that goes in, counted from its own waves, and DRY beside them.

Table: Parameters of suboctaves

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of suboctaves

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `out1` to `out4` | OUT 1 to OUT 4 | Out |
| `mix` | MIX | Out |

Table: Knobs of suboctaves

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DRY | `dry` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| LEVEL 1 | `g1` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| LEVEL 2 | `g2` `amt` | 0 to 1 | 0.2 | 0 to 100 % |
| LEVEL 3 | `g3` `amt` | 0 to 1 | 0 | 0 to 100 % |
| LEVEL 4 | `g4` `amt` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = suboctaves(r, "SUB OCTAVES")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.mix, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## chaser

```text
chaser(r, name)
```

Adds the module CHASER. An oscillator that chases whatever goes in and never quite sits on it. LAG is how slow it is to learn the pitch: a slow one swoops and warbles. TIMES keeps it that many times the pitch. BY is how the two are compared. PULL is how far it is dragged.

Table: Parameters of chaser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of chaser

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv` | TUNE CV | In |
| `saw` | SAW | Out |
| `square` | SQUARE | Out |
| `pull` | PULL | Out |

Table: Knobs of chaser

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| CV AMT | `cva` `b` | -8 to 8 | 1 | -8 to 8 oct |
| LAG | `q` `lag` | 1 to 2000 | 30 | 1 to 2000 ms |
| RANGE | `q` `range` | 0 to 4 | 2 | 0 to 4 oct |
| TIMES | `q` `times` | 1 to 16 | 1 | 1 to 16 |
| BY | `q` `type` | 0 to 2 | 1 | 0 WAVES, 1 EDGES, 2 FLIP |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let c = chaser(r, "CHASER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, c.input], [c.saw, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## digitalnoise

```text
digitalnoise(r, name)
```

Adds the module DIGITAL NOISE. STEPS: noise caught RATE times a second, from a rumble to a hiss. BITS is the same with nothing between up and down. METAL is six square waves that share no pitch, a cymbal's.

Table: Parameters of digitalnoise

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of digitalnoise

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In |
| `steps` | STEPS | Out |
| `bits` | BITS | Out |
| `metal` | METAL | Out |

Table: Knobs of digitalnoise

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 5 to 20000 | 4000 | 5 to 20000 Hz |
| METAL | `tune` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = digitalnoise(r, "DIGITAL NOISE")
let way = output2(r, "OUTPUT")
patch(m.steps, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## polemixer

```text
polemixer(r, name)
```

Adds the module POLE MIXER. One ladder, sixteen filters. FROM and TO are what it is at either end of MORPH: lows, bands, highs, a notch, or the phase turned. MORPH CV sweeps between them as CUTOFF sweeps either.

Table: Parameters of polemixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of polemixer

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` | CV 1 | In |
| `cv2` | CV 2 | In |
| `rescv` | RES CV | In |
| `morph` | MORPH CV | In |
| `out` | OUT | Out |

Table: Knobs of polemixer

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| CUTOFF | `cut` `v` | 0.1 to 60 | 4 | 0.1 to 60 x |
| CV 1 AMT | `c1a` `b` | -8 to 8 | 3 | -8 to 8 oct |
| CV 2 AMT | `c2a` `b` | -8 to 8 | 1 | -8 to 8 oct |
| RES | `res` `v` | 0 to 1.2 | 0.3 | 0 to 120 % |
| MORPH | `morph` `v` | 0 to 1 | 0 | 0 to 100 % |
| MORPH AMT | `mc` `amt` | -1 to 1 | 1 | -100 to 100 % |
| DRIVE | `f` `drive` | 0.1 to 8 | 1.4 | 0.1 to 8 x |
| FROM | `f` `one` | 0 to 7 | 0 | 0 LOW 24, 1 LOW 18, 2 LOW 12, 3 LOW 6, 4 BAND 24, 5 BAND 12, 6 BAND LOW, 7 BAND HI |
| TO | `f` `two` | 0 to 7 | 0 | 0 HIGH 24, 1 HIGH 18, 2 HIGH 12, 3 HIGH 6, 4 NOTCH, 5 DIP LOW, 6 PHASE, 7 PHASE LO |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = polemixer(r, "POLE MIXER")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## threepeaks

```text
threepeaks(r, name)
```

Adds the module THREE PEAKS. Three resonant filters on one sound, each with a slow wave of its own: vowels, and bodies that move. A cord in CV takes the wave's place. FREQ stays where it is whatever the key.

Table: Parameters of threepeaks

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of threepeaks

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` | CV 1 | In |
| `out1` | OUT 1 | Out |
| `cv2` | CV 2 | In |
| `out2` | OUT 2 | Out |
| `cv3` | CV 3 | In |
| `out3` | OUT 3 | Out |
| `mix` | MIX | Out |

Table: Knobs of threepeaks

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DRY | `dry` `amt` | 0 to 1 | 0 | 0 to 100 % |
| FREQ 1 | `f1` `hz` | 40 to 8000 | 350 | 40 to 8000 Hz |
| RES 1 | `r1` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| RATE 1 | `rt1` `hz` | 0.02 to 20 | 0.13 | 0.02 to 20 Hz |
| DEPTH 1 | `d1` `b` | 0 to 4 | 0.6 | 0 to 4 oct |
| MODE 1 | `s1` `mode` | 0 to 1 | 1 | 0 LOW, 1 BAND |
| LEVEL 1 | `g1` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| FREQ 2 | `f2` `hz` | 40 to 8000 | 1100 | 40 to 8000 Hz |
| RES 2 | `r2` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| RATE 2 | `rt2` `hz` | 0.02 to 20 | 0.21 | 0.02 to 20 Hz |
| DEPTH 2 | `d2` `b` | 0 to 4 | 0.6 | 0 to 4 oct |
| MODE 2 | `s2` `mode` | 0 to 1 | 1 | 0 LOW, 1 BAND |
| LEVEL 2 | `g2` `amt` | 0 to 1 | 0.7 | 0 to 100 % |
| FREQ 3 | `f3` `hz` | 40 to 8000 | 2700 | 40 to 8000 Hz |
| RES 3 | `r3` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| RATE 3 | `rt3` `hz` | 0.02 to 20 | 0.08 | 0.02 to 20 Hz |
| DEPTH 3 | `d3` `b` | 0 to 4 | 0.6 | 0 to 4 oct |
| MODE 3 | `s3` `mode` | 0 to 1 | 1 | 0 LOW, 1 BAND |
| LEVEL 3 | `g3` `amt` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = threepeaks(r, "THREE PEAKS")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.mix, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## buckets

```text
buckets(r, name)
```

Adds the module BUCKETS. A delay short enough to play: the sound passed down a line of buckets, up to 85 ms. Swept by RATE and DEPTH it is a chorus or a flanger. With KEYS on and FEEDBACK up it is a string at TUNE times the key, plucked by what goes in. TAPS is six places along the line at their own levels.

Table: Parameters of buckets

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of buckets

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv` | TIME CV | In |
| `fbcv` | FB CV | In |
| `out` | OUT | Out |
| `taps` | TAPS | Out |

Table: Knobs of buckets

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TIME | `time` `v` | 0.2 to 80 | 6 | 0.2 to 80 ms |
| KEYS | `keys` `v` | 0 to 1 | 0 | OFF, ON |
| TUNE | `tune` `v` | 0.125 to 8 | 1 | 0.125 to 8 x |
| RATE | `rate` `hz` | 0.02 to 20 | 0.4 | 0.02 to 20 Hz |
| DEPTH | `dep` `b` | 0 to 2 | 0.1 | 0 to 2 oct |
| CV AMT | `cva` `b` | -8 to 8 | 1 | -8 to 8 oct |
| FEEDBACK | `fb` `v` | -1.1 to 1.1 | 0.3 | -110 to 110 % |
| TONE | `b` `tone` | 500 to 16000 | 8000 | 500 to 16000 Hz |
| TAP 1 | `b` `tap1` | -1 to 1 | 0.5 | -100 to 100 % |
| TAP 2 | `b` `tap2` | -1 to 1 | -0.4 | -100 to 100 % |
| TAP 3 | `b` `tap3` | -1 to 1 | 0.4 | -100 to 100 % |
| TAP 4 | `b` `tap4` | -1 to 1 | -0.3 | -100 to 100 % |
| TAP 5 | `b` `tap5` | -1 to 1 | 0.3 | -100 to 100 % |
| TAP 6 | `b` `tap6` | -1 to 1 | 0 | -100 to 100 % |
| BLEND | `mix` `x` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = buckets(r, "BUCKETS")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## fourfades

```text
fourfades(r, name)
```

Adds the module FOUR FADES. Four sounds under one knob: PLACE goes from the first to the fourth and fades each into the next. PLACE CV moves it. ALL opens the four at once, a mixer with an input for each level. FADE 1 to 4 are how far open each is.

Table: Parameters of fourfades

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of fourfades

| In the map | On the panel | Direction |
| --- | --- | --- |
| `cv` | PLACE CV | In |
| `fade1` | FADE 1 | Out |
| `cv1` | CV 1 | In |
| `in1` | IN 1 | In |
| `fade2` | FADE 2 | Out |
| `cv2` | CV 2 | In |
| `in2` | IN 2 | In |
| `fade3` | FADE 3 | Out |
| `cv3` | CV 3 | In |
| `in3` | IN 3 | In |
| `fade4` | FADE 4 | Out |
| `cv4` | CV 4 | In |
| `in4` | IN 4 | In |
| `out` | OUT | Out |

Table: Knobs of fourfades

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| PLACE | `place` `v` | 1 to 4 | 1 | 1 to 4 |
| CV AMT | `cv` `amt` | -1 to 1 | 1 | -100 to 100 % |
| ALL | `all` `v` | 0 to 1 | 0 | OFF, ON |
| LEVEL 1 to LEVEL 4 | `l1` `amt` to `l4` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = fourfades(r, "FOUR FADES")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.in1)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## wavecloud

```text
wavecloud(r, name)
```

Adds the module WAVE CLOUD. Any saw or triangle made into five: four copies of it, each moved along its own cycle and drifting there. RATE and DEPTH are the drift; CV 1 to 4 move a copy each. COPIES is the four without the wave that went in.

Table: Parameters of wavecloud

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of wavecloud

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv1` to `cv4` | CV 1 to CV 4 | In |
| `out` | OUT | Out |
| `copies` | COPIES | Out |

Table: Knobs of wavecloud

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `rate` `hz` | 0.02 to 10 | 0.6 | 0.02 to 10 Hz |
| DEPTH | `depth` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| SHIFT 1 | `s1` `v` | -1 to 1 | 0.25 | -100 to 100 % |
| SHIFT 2 | `s2` `v` | -1 to 1 | -0.4 | -100 to 100 % |
| SHIFT 3 | `s3` `v` | -1 to 1 | 0.6 | -100 to 100 % |
| SHIFT 4 | `s4` `v` | -1 to 1 | -0.8 | -100 to 100 % |
| BLEND | `bl` `amt` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = wavecloud(r, "WAVE CLOUD")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## topbottom

```text
topbottom(r, name)
```

Adds the module TOP AND BOTTOM. A sound's upper half and lower half taken apart. Each is clipped where its CLIP says and turned up, or upside down, by its LEVEL. Then they are put back together with the ORIGINAL. LEAN moves the line between them. CV clips each harder.

Table: Parameters of topbottom

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of topbottom

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `lean` | LEAN CV | In |
| `topcv` | TOP CV | In |
| `top` | TOP | Out |
| `lowcv` | LOW CV | In |
| `low` | LOW | Out |
| `out` | OUT | Out |

Table: Knobs of topbottom

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DRIVE | `in` `amt` | 0.1 to 8 | 1 | 0.1 to 8 x |
| LEAN | `lean` `v` | -1 to 1 | 0 | -100 to 100 % |
| TOP CLIP | `topc` `v` | 0 to 1 | 1 | 0 to 100 % |
| TOP LEVEL | `top` `amt` | -4 to 4 | 1 | -4 to 4 x |
| LOW CLIP | `lowc` `v` | 0 to 1 | 1 | 0 to 100 % |
| LOW LEVEL | `low` `amt` | -4 to 4 | 1.5 | -4 to 4 x |
| ORIGINAL | `og` `amt` | -1 to 1 | 0 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = topbottom(r, "TOP AND BOTTOM")
let way = output2(r, "OUTPUT")
patch(osc.saw, m.input)
patch(m.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
