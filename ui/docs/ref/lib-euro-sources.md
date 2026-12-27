# The euro-sources library

<!-- reference -->

The euro-sources library holds where a sound in a case begins: the key, the oscillators and the noise.

```text
use "euro-sources"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-sources

| Function | What it does |
| --- | --- |
| [`keyed`](#keyed) | The key you play. |
| [`oscillator`](#oscillator) | Four waves at once from one oscillator. |
| [`complexosc`](#complexosc) | A sine whose phase a second oscillator pushes, then folded. |
| [`harmonics`](#harmonics) | Six sines at the key's first six harmonics, a slider each. |
| [`swarm`](#swarm) | Five saws spread round the key: SPREAD is how far the outer two stand, and CV opens it. |
| [`noises`](#noises) | White noise, pink (the highs falling as the lows are left), and DUST: now and then a single click, RATE a second. |

## keyed

```text
keyed(r, name)
```

Adds the module KEYS. The key you play. GATE is held while it is, VELOCITY how hard it was struck. The oscillators follow the key already, so PITCH is TRANSPOSE alone. MACRO 1 to MACRO 3 are the design's own three knobs.

Table: Parameters of keyed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of keyed

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate` | GATE | Out |
| `velocity` | VELOCITY | Out |
| `pitch` | PITCH | Out |
| `macro1` to `macro3` | MACRO 1 to MACRO 3 | Out |

Table: Knobs of keyed

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TRANSPOSE | `pitch` `v` | -2 to 2 | 0 | -24 to 24 st |
| MACRO 1 to MACRO 3 | `k1` `v` to `k3` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let k = keyed(r, "KEYS")
let osc = oscillator(r, "OSC", 1)
let v = amplifiers(r, "VCA")
let way = output2(r, "OUTPUT")
cords([[osc.saw, v.in1], [k.velocity, v.cv1], [v.out1, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## oscillator

```text
oscillator(r, name, tune)
```

Adds the module OSCILLATOR. Four waves at once from one oscillator. TUNE is times the key; KEYS off runs it at RATE. V/OCT and FM move its pitch in octaves, PWM its pulse's width, SYNC starts it over.

Table: Parameters of oscillator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Where TUNE stands at first, times the key. |

Returns: a map of its jacks.

Table: Jacks of oscillator

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `fm` | FM | In |
| `pwm` | PWM | In |
| `sync` | SYNC | In |
| `saw` | SAW | Out |
| `pulse` | PULSE | Out |
| `tri` | TRI | Out |
| `sine` | SINE | Out |

Table: Knobs of oscillator

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| FINE | `fine` `v` | -0.1 to 0.1 | 0 | -0.1 to 0.1 oct |
| FM AMT | `fm` `amt` | -1 to 1 | 0 | -100 to 100 % |
| WIDTH | `w` `v` | 0.02 to 0.98 | 0.5 | 2 to 98 % |
| PWM AMT | `pwm` `amt` | -1 to 1 | 0.3 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = oscillator(r, "OSCILLATOR", 1)
let way = output2(r, "OUTPUT")
patch(m.sine, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## complexosc

```text
complexosc(r, name, ratio)
```

Adds the module COMPLEX OSC. A sine whose phase a second oscillator pushes, then folded. RATIO tunes the second, INDEX how far it pushes, FOLD how many times the wave turns back on itself; each has an input. MOD is the second alone.

Table: Parameters of complexosc

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `ratio` | number | Where RATIO stands at first: the second oscillator, times the first. |

Returns: a map of its jacks.

Table: Jacks of complexosc

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `index` | INDEX CV | In |
| `fold` | FOLD CV | In |
| `out` | OUT | Out |
| `sine` | SINE | Out |
| `mod` | MOD | Out |

Table: Knobs of complexosc

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| RATIO | `ratio` `v` | 0.0625 to 16 | 2 | 0.0625 to 16 x |
| INDEX | `index` `v` | 0 to 2 | 0.2 | 0 to 200 % |
| INDEX AMT | `ic` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| FOLD | `fold` `v` | 0 to 2 | 0.3 | 0 to 200 % |
| FOLD AMT | `fc` `amt` | -1 to 1 | 0.5 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = complexosc(r, "COMPLEX OSC", 2)
let way = output2(r, "OUTPUT")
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

## harmonics

```text
harmonics(r, name)
```

Adds the module HARMONICS. Six sines at the key's first six harmonics, a slider each. ODD EVEN leans to one set or the other, and CV moves it.

Table: Parameters of harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of harmonics

| In the map | On the panel | Direction |
| --- | --- | --- |
| `cv` | CV | In |
| `out` | OUT | Out |

Table: Knobs of harmonics

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| ODD EVEN | `lean` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| H 1 | `g1` `amt` | 0 to 1 | 0.8 | 0 to 100 % |
| H 2 | `g2` `amt` | 0 to 1 | 0.5 | 0 to 100 % |
| H 3 | `g3` `amt` | 0 to 1 | 0.35 | 0 to 100 % |
| H 4 | `g4` `amt` | 0 to 1 | 0.25 | 0 to 100 % |
| H 5 | `g5` `amt` | 0 to 1 | 0.2 | 0 to 100 % |
| H 6 | `g6` `amt` | 0 to 1 | 0.15 | 0 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = harmonics(r, "HARMONICS")
let way = output2(r, "OUTPUT")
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

## swarm

```text
swarm(r, name)
```

Adds the module SWARM. Five saws spread round the key: SPREAD is how far the outer two stand, and CV opens it. A chorus with no chorus.

Table: Parameters of swarm

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of swarm

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `cv` | CV | In |
| `out` | OUT | Out |

Table: Knobs of swarm

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| SPREAD | `spread` `v` | 0 to 1 | 0.25 | 0 to 100 % |
| CV AMT | `cv` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = swarm(r, "SWARM")
let way = output2(r, "OUTPUT")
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

## noises

```text
noises(r, name)
```

Adds the module NOISE. White noise, pink (the highs falling as the lows are left), and DUST: now and then a single click, RATE a second.

Table: Parameters of noises

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of noises

| In the map | On the panel | Direction |
| --- | --- | --- |
| `white` | WHITE | Out |
| `pink` | PINK | Out |
| `dust` | DUST | Out |

Table: Knobs of noises

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.5 to 200 | 12 | 0.5 to 200 Hz |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = noises(r, "NOISE")
let way = output2(r, "OUTPUT")
patch(m.white, way.in1)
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
