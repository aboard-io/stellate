# The euro-models library

<!-- reference -->

The euro-models library holds bodies that are struck and blown, and a throat, each made of a few resonances. Fitted models of real instruments are operators, and [Operators](ref-operators.md) lists them.

```text
use "euro-models"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-models

| Function | What it does |
| --- | --- |
| [`struck`](#struck) | Adds a struck body to a module: a short knock into a set of resonances. |
| [`bar`](#bar) | A bar on two cords, struck: wood when DAMPING is up, metal when it is down. |
| [`skin`](#skin) | A drum's skin. |
| [`bell`](#bell) | A bell's hum, prime, tierce, quint and nominal, a long ring. |
| [`throat`](#throat) | A voice: folds that open and shut at the key, and a mouth of four resonances. |
| [`pipe`](#pipe) | Breath over the end of a pipe: noise and a tone locked to it, ringing at the pipe's lengths. |

## struck

```text
struck(m, ratios, loud, dull, damp, bend)
```

Adds a struck body to a module: a short knock into a set of resonances. `bar`, `skin` and `bell` are made with it.

Table: Parameters of struck

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `ratios` | list of numbers | The pitch of each resonance, times the note. |
| `loud` | list of numbers | How loud each one is. |
| `dull` | list of numbers | How much sooner than the first each one dies. |
| `damp` | number | Where DAMPING stands at first, 0 to 1. |
| `bend` | number | How far the blow pushes the pitch up, in octaves. |

Returns: (map) The jacks `trig`, `force`, `tension`, `damping` and `out`, and `knock`, the node of the blow.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let m = unit(r, "GLASS", "MODEL", 30, 80, 60, "#cfe1ee")
let g = struck(m, [1, 2.3, 4.2], [1, 0.5, 0.3], [1, 1.5, 2], 0.1, 0)
let way = output2(r, "OUTPUT")
patch(g.out, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`bar`](lib-euro-models.md#bar), [`body`](lib-euro-units.md#body).

## bar

```text
bar(r, name)
```

Adds the module BAR. A bar on two cords, struck: wood when DAMPING is up, metal when it is down.

Table: Parameters of bar

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of bar

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | TRIG | In |
| `force` | FORCE | In |
| `tension` | TENSION | In |
| `damping` | DAMPING | In |
| `out` | OUT | Out |

Table: Knobs of bar

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 60 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| FORCE | `force` `amt` | 0 to 2 | 1 | 0 to 200 % |
| SIZE | `size` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| PLACE | `place` `v` | 0.02 to 0.98 | 0.3 | 2 to 98 % |
| HARDNESS | `hard` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| DAMPING | `damp` `v` | 0 to 1 | 0.35 | 0 to 100 % |
| TENSION | `ten` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = bar(r, "BAR")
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

## skin

```text
skin(r, name)
```

Adds the module SKIN. A drum's skin. The blow stretches it, so it starts sharp and falls; TENSION tunes it.

Table: Parameters of skin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of skin

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | TRIG | In |
| `force` | FORCE | In |
| `tension` | TENSION | In |
| `damping` | DAMPING | In |
| `out` | OUT | Out |

Table: Knobs of skin

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 60 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| FORCE | `force` `amt` | 0 to 2 | 1 | 0 to 200 % |
| SIZE | `size` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| PLACE | `place` `v` | 0.02 to 0.98 | 0.3 | 2 to 98 % |
| HARDNESS | `hard` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| DAMPING | `damp` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| TENSION | `ten` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = skin(r, "SKIN")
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

## bell

```text
bell(r, name)
```

Adds the module BELL. A bell's hum, prime, tierce, quint and nominal, a long ring.

Table: Parameters of bell

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of bell

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | TRIG | In |
| `force` | FORCE | In |
| `tension` | TENSION | In |
| `damping` | DAMPING | In |
| `out` | OUT | Out |

Table: Knobs of bell

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 60 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| FORCE | `force` `amt` | 0 to 2 | 1 | 0 to 200 % |
| SIZE | `size` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| PLACE | `place` `v` | 0.02 to 0.98 | 0.3 | 2 to 98 % |
| HARDNESS | `hard` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| DAMPING | `damp` `v` | 0 to 1 | 0.12 | 0 to 100 % |
| TENSION | `ten` `amt` | -1 to 1 | 0.5 | -100 to 100 % |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = bell(r, "BELL")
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

## throat

```text
throat(r, name)
```

Adds the module THROAT. A voice: folds that open and shut at the key, and a mouth of four resonances. JAW opens it (ee to ah), TONGUE brings it forward (oo to ee). PRESSURE is breath, TENSION tightens the folds, SIZE is how long the throat is.

Table: Parameters of throat

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of throat

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `pressure` | PRESSURE | In |
| `jaw` | JAW | In |
| `tongue` | TONGUE | In |
| `out` | OUT | Out |

Table: Knobs of throat

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| VIBRATO | `vib` `depth` | 0 to 0.1 | 0.012 | 0 to 0.1 oct |
| TENSION | `tens` `v` | 0 to 1 | 0.45 | 0 to 100 % |
| BREATH | `bg` `amt` | 0 to 1 | 0.06 | 0 to 100 % |
| JAW | `jaw` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| TONGUE | `ton` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| SIZE | `size` `v` | 0.5 to 2 | 1 | 0.5 to 2 x |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let m = throat(r, "THROAT")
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

## pipe

```text
pipe(r, name)
```

Adds the module PIPE. Breath over the end of a pipe: noise and a tone locked to it, ringing at the pipe's lengths. PRESSURE is the breath, and past the middle of TENSION it jumps the octave. STOPPED shuts the far end: only the odd harmonics.

Table: Parameters of pipe

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of pipe

| In the map | On the panel | Direction |
| --- | --- | --- |
| `voct` | V/OCT | In |
| `pressure` | PRESSURE | In |
| `out` | OUT | Out |

Table: Knobs of pipe

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 5 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 1 | OFF, ON |
| BREATH | `breath` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| TENSION | `ten` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| STOPPED | `stop` `v` | 0 to 1 | 0 | OFF, ON |
| LEVEL | `out` `amt` | 0 to 1 | 0.8 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let k = keyed(r, "KEYS")
let p = pipe(r, "PIPE")
let way = output2(r, "OUTPUT")
cords([[k.gate, p.pressure], [p.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Models of instruments](../models.md)
