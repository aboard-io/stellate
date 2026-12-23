# The euro-voices library

<!-- reference -->

The euro-voices library holds whole voices and drums behind one panel. Each is wired inside, and a cord can still go in.

```text
use "euro-voices"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-voices

| Function | What it does |
| --- | --- |
| [`filtered`](#filtered) | Adds a filter to a module, with its CUTOFF, an envelope that moves it and an input that does the same. |
| [`mono32`](#mono32) | A whole voice. |
| [`acidbox`](#acidbox) | One oscillator, the diode filter, a short envelope. |
| [`polysub`](#polysub) | Two oscillators, each with two more under it that run a whole number of times slower. |
| [`drum88`](#drum88) | Two oscillators whose pitch falls with the blow, one bending the other, noise, the ladder, and eight steps of pitch and strength on the song's beat. |
| [`kick`](#kick) | A sine that falls to TUNE as fast as BEND lets it, with a click. |
| [`snare`](#snare) | Two tones for the drum and a burst of noise for the wires; SNAP is how much of the second. |
| [`hats`](#hats) | Four square waves out of tune with each other and noise, above TONE. |

## filtered

```text
filtered(m, src, env, start, amt, kind, res, drive)
```

Adds a filter to a module, with its CUTOFF, an envelope that moves it and an input that does the same.

Table: Parameters of filtered

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `src` | string | The id of the node that goes through the filter. |
| `env` | string | The id of the node that gives the envelope. |
| `start` | number | Where CUTOFF stands at first, times the key. |
| `amt` | number | How far the envelope moves it at first, in octaves. |
| `kind` | string | The kind of filter node, such as "LADDER" or "DIODE". |
| `res` | number | Where RES stands at first, 0 to 1.1. |
| `drive` | number | How hard the sound is driven in. |

Returns: (map) `out`, the node of the filter, and `cv`, the jack that moves the cutoff.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let hz = pitched(m, 1, 5)
let o = node(m, "osc", "VCO", {}, {}, {})
wire(hz, o, 0)
let g = gatein(m, "gate", "GATE")
let e = fallen(m, "e", g, "DECAY", 300)
let f = filtered(m, o, e, 2, 3, "LADDER", 0.4, 1.4)
say keys(f)
```

```result
["out", "cv"]
```

See also: [`cutoff`](lib-euro.md#cutoff), [`ladder`](lib-euro-shapers.md#ladder).

## mono32

```text
mono32(r, name)
```

Adds the module MONO32. A whole voice. It has a saw or pulse mixed with noise or a cord, a ladder filter, and one envelope for the filter and the level. A slow wave goes to MOD and moves the pitch. In: V/OCT, GATE, CUTOFF, EXT. Out: VCO, VCF, ENV, LFO, OUT.

Table: Parameters of mono32

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of mono32

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `gate` | GATE | In |
| `cutoff` | CUTOFF | In |
| `ext` | EXT | In |
| `out` | OUT | Out |
| `env` | ENV | Out |
| `lfo` | LFO | Out |

Table: Knobs of mono32

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| LFO | `lhz` `hz` | 0.05 to 100 | 3.4 | 0.05 to 100 Hz |
| MOD | `mo` `amt` | 0 to 2 | 0 | 0 to 2 oct |
| WIDTH | `osc` `width` | 0.02 to 0.98 | 0.5 | 2 to 98 % |
| WAVE | `wave` `x` | 0 to 1 | 0 | 0 SAW, 1 PULSE |
| MIX | `mix` `x` | 0 to 1 | 0.05 | 0 to 100 % |
| ATTACK | `ea` `v` | 1 to 10000 | 4 | 1 to 10000 ms |
| DECAY | `ed` `v` | 1 to 10000 | 350 | 1 to 10000 ms |
| SUSTAIN | `es` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| RELEASE | `er` `v` | 1 to 10000 | 200 | 1 to 10000 ms |
| CUTOFF | `cut` `v` | 0.1 to 60 | 2.5 | 0.1 to 60 x |
| ENV AMT | `fea` `b` | -8 to 8 | 3 | -8 to 8 oct |
| RES | `vcf` `res` | 0 to 1.1 | 0.4 | 0 to 110 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.9 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = mono32(r, "MONO32")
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

## acidbox

```text
acidbox(r, name)
```

Adds the module ACID BOX. One oscillator, the diode filter, a short envelope. A hard key is an accent: it opens the filter and is louder.

Table: Parameters of acidbox

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of acidbox

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `gate` | GATE | In |
| `accent` | ACCENT | In |
| `cutoff` | CUTOFF | In |
| `out` | OUT | Out |

Table: Knobs of acidbox

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| WAVE | `wave` `x` | 0 to 1 | 0 | 0 SAW, 1 SQUARE |
| ACCENT | `ac` `amt` | 0 to 1 | 0.6 | 0 to 100 % |
| DECAY | `fems` `v` | 5 to 5000 | 300 | 5 to 5000 ms |
| CUTOFF | `cut` `v` | 0.1 to 60 | 1.6 | 0.1 to 60 x |
| ENV AMT | `fea` `b` | -8 to 8 | 3.5 | -8 to 8 oct |
| RES | `vcf` `res` | 0 to 1.1 | 0.75 | 0 to 110 % |
| DRIVE | `d` `drive` | 0.5 to 12 | 1.6 | 0.5 to 12 x |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = acidbox(r, "ACID BOX")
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

## polysub

```text
polysub(r, name)
```

Adds the module POLY SUB. Two oscillators, each with two more under it that run a whole number of times slower. Every chord is a set of undertones. Two rows of four steps are moved on by four counters, which divide one clock by different numbers. SUB is the divisor, 1 to 16. EVERY 1 and EVERY 2 move the first row, 3 and 4 the second.

Table: Parameters of polysub

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of polysub

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `seq1` | SEQ 1 | Out |
| `seq2` | SEQ 2 | Out |
| `cutoff` | CUTOFF | In |
| `trig` | TRIG | Out |
| `out` | OUT | Out |

Table: Knobs of polysub

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| EVERY 1 | `k1` `stages` | 1 to 16 | 3 | 1 to 16 |
| EVERY 2 | `k2` `stages` | 1 to 16 | 4 | 1 to 16 |
| EVERY 3 | `k3` `stages` | 1 to 16 | 5 | 1 to 16 |
| EVERY 4 | `k4` `stages` | 1 to 16 | 7 | 1 to 16 |
| A 1 | `row1` `v1` | -2 to 2 | 0 | -24 to 24 st |
| A 2 | `row1` `v2` | -2 to 2 | 0.25 | -24 to 24 st |
| A 3 | `row1` `v3` | -2 to 2 | 0.4167 | -24 to 24 st |
| A 4 | `row1` `v4` | -2 to 2 | 0.5833 | -24 to 24 st |
| OSC 1 | `tu1` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| SUB 1 | `d11` `v` | 1 to 16 | 2 | 1 to 16 |
| SUB 2 | `d12` `v` | 1 to 16 | 3 | 1 to 16 |
| B 1 | `row2` `v1` | -2 to 2 | 0 | -24 to 24 st |
| B 2 | `row2` `v2` | -2 to 2 | 0.5833 | -24 to 24 st |
| B 3 | `row2` `v3` | -2 to 2 | 0.25 | -24 to 24 st |
| B 4 | `row2` `v4` | -2 to 2 | 0.8333 | -24 to 24 st |
| OSC 2 | `tu2` `v` | 0.25 to 4 | 1.5 | 0.25 to 4 x |
| SUB 3 | `d21` `v` | 1 to 16 | 4 | 1 to 16 |
| SUB 4 | `d22` `v` | 1 to 16 | 5 | 1 to 16 |
| VCF DECAY | `fems` `v` | 5 to 5000 | 320 | 5 to 5000 ms |
| VCA DECAY | `aems` `v` | 5 to 5000 | 520 | 5 to 5000 ms |
| CUTOFF | `cut` `v` | 0.1 to 60 | 3 | 0.1 to 60 x |
| ENV AMT | `fea` `b` | -8 to 8 | 2.5 | -8 to 8 oct |
| RES | `vcf` `res` | 0 to 1.1 | 0.35 | 0 to 110 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.9 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = polysub(r, "POLY SUB")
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

## drum88

```text
drum88(r, name)
```

Adds the module DRUM88. Two oscillators whose pitch falls with the blow, one bending the other, noise, the ladder, and eight steps of pitch and strength on the song's beat. TRIG plays it by hand in place of the steps.

Table: Parameters of drum88

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of drum88

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `trig` | TRIG | In |
| `pitch` | PITCH | Out |
| `vel` | VEL | Out |
| `out` | OUT | Out |

Table: Knobs of drum88

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| PITCH 1 | `pit` `v1` | -2 to 2 | 0 | -24 to 24 st |
| PITCH 2 | `pit` `v2` | -2 to 2 | 0 | -24 to 24 st |
| PITCH 3 | `pit` `v3` | -2 to 2 | 0.5833 | -24 to 24 st |
| PITCH 4 | `pit` `v4` | -2 to 2 | 0 | -24 to 24 st |
| PITCH 5 | `pit` `v5` | -2 to 2 | -0.1667 | -24 to 24 st |
| PITCH 6 | `pit` `v6` | -2 to 2 | 0 | -24 to 24 st |
| PITCH 7 | `pit` `v7` | -2 to 2 | 0.8333 | -24 to 24 st |
| PITCH 8 | `pit` `v8` | -2 to 2 | 0.25 | -24 to 24 st |
| VEL 1 | `vel` `v1` | 0 to 1 | 1 | 0 to 100 % |
| VEL 2 | `vel` `v2` | 0 to 1 | 0.3 | 0 to 100 % |
| VEL 3 | `vel` `v3` | 0 to 1 | 0.7 | 0 to 100 % |
| VEL 4 | `vel` `v4` | 0 to 1 | 0 | 0 to 100 % |
| VEL 5 | `vel` `v5` | 0 to 1 | 0.9 | 0 to 100 % |
| VEL 6 | `vel` `v6` | 0 to 1 | 0.35 | 0 to 100 % |
| VEL 7 | `vel` `v7` | 0 to 1 | 0.8 | 0 to 100 % |
| VEL 8 | `vel` `v8` | 0 to 1 | 0.5 | 0 to 100 % |
| VCO DECAY | `pems` `v` | 5 to 5000 | 90 | 5 to 5000 ms |
| VCA DECAY | `aems` `v` | 5 to 5000 | 220 | 5 to 5000 ms |
| VCF DECAY | `fems` `v` | 5 to 5000 | 160 | 5 to 5000 ms |
| VCO 1 | `hz1` `hz` | 20 to 2000 | 96 | 20 to 2000 Hz |
| BEND 1 | `e1` `amt` | -4 to 4 | 2 | -4 to 4 oct |
| VCO 2 | `hz2` `hz` | 20 to 2000 | 184 | 20 to 2000 Hz |
| BEND 2 | `e2` `amt` | -4 to 4 | 1 | -4 to 4 oct |
| FM | `fm` `amt` | 0 to 4 | 0.6 | 0 to 400 % |
| NOISE | `ng` `amt` | 0 to 1 | 0.35 | 0 to 100 % |
| CUTOFF | `fh` `hz` | 40 to 12000 | 700 | 40 to 12000 Hz |
| ENV AMT | `fea` `amt` | -6 to 6 | 3 | -6 to 6 oct |
| RES | `vcf` `res` | 0 to 1.1 | 0.4 | 0 to 110 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.9 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = drum88(r, "DRUM88")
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

## kick

```text
kick(r, name)
```

Adds the module KICK. A sine that falls to TUNE as fast as BEND lets it, with a click. TUNE is in Hz, whatever the key.

Table: Parameters of kick

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of kick

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | TRIG | In |
| `out` | OUT | Out |

Table: Knobs of kick

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `hz` `hz` | 25 to 200 | 52 | 25 to 200 Hz |
| BEND | `pems` `v` | 5 to 5000 | 70 | 5 to 5000 ms |
| DECAY | `aems` `v` | 5 to 5000 | 420 | 5 to 5000 ms |
| DRIVE | `s` `drive` | 0.5 to 12 | 1.8 | 0.5 to 12 x |
| CLICK | `cg` `amt` | 0 to 1 | 0.3 | 0 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = kick(r, "KICK")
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

## snare

```text
snare(r, name)
```

Adds the module SNARE. Two tones for the drum and a burst of noise for the wires; SNAP is how much of the second.

Table: Parameters of snare

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of snare

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | TRIG | In |
| `out` | OUT | Out |

Table: Knobs of snare

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BODY | `tems` `v` | 5 to 5000 | 120 | 5 to 5000 ms |
| WIRES | `nems` `v` | 5 to 5000 | 180 | 5 to 5000 ms |
| TUNE | `hz` `hz` | 80 to 500 | 185 | 80 to 500 Hz |
| SNAP | `s` `x` | 0 to 1 | 0.5 | 0 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = snare(r, "SNARE")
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

## hats

```text
hats(r, name)
```

Adds the module HATS. Four square waves out of tune with each other and noise, above TONE. SHUT is short, OPEN long; a shut hat cuts an open one.

Table: Parameters of hats

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of hats

| In the map | On the panel | Direction |
| --- | --- | --- |
| `shut` | SHUT | In |
| `open` | OPEN | In |
| `out` | OUT | Out |

Table: Knobs of hats

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| SHUT | `sems` `v` | 5 to 5000 | 45 | 5 to 5000 ms |
| OPEN | `oems` `v` | 5 to 5000 | 320 | 5 to 5000 ms |
| TONE | `hz` `hz` | 2000 to 14000 | 7000 | 2000 to 14000 Hz |
| LEVEL | `out` `amt` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = hats(r, "HATS")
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

## Related topics

- [Modular racks](../racks.md)
- [Drum kits](../drum-kits.md)
