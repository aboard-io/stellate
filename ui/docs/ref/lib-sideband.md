# The sideband library

<!-- reference -->

The `sideband` library holds one function, the inside of a frequency shifter for a module of your own. A frequency shifter moves every part of a sound by the same number of Hz.

```text
use "sideband"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

A harmonic sound turns into a bell or a clang, since its parts are no longer multiples of one pitch. From 60 Hz to 10 kHz the unwanted copy is about 30 dB below the wanted one. The library brings `racks` with it.

Table: Functions of sideband

| Function | What it does |
| --- | --- |
| [`sideband`](#sideband) | Adds the nodes of a frequency shifter to a module and joins them. |

## sideband

```text
sideband(m, i, hz, upname, downname)
```

Adds the nodes of a frequency shifter to a module and joins them.

Table: Parameters of sideband

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module, from `module` of the library `racks`. |
| `i` | string | The node with the sound that goes in. |
| `hz` | string | The node whose output is the shift in Hz. |
| `upname` | string | The name of the jack for the sound moved up. |
| `downname` | string | The name of the jack for the sound moved down. |

Returns: a map of nodes: `up`, `down`, and the carrier as `sin` and `cos`. Use `jack` to patch them.

```spl alone
use "sideband"
track.select t=2
let r = rack("SHIFTED SAW")
let osc = vco(r, "VCO")
let m = module(r, "SHIFTER")
let i = node(m, "in", "GAIN", {in: "IN"}, {}, {})
let hz = node(m, "shift", "C+", {}, {}, {b: "SHIFT"})
set(hz, "b", 100)
let c = sideband(m, i, hz, "UP", "DOWN")
patch(osc.saw, jack(i, 0))
patch(jack(c.up, 0), r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SHIFTED SAW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`node`](lib-racks.md#node), [`jack`](lib-racks.md#jack), [`shifter285`](lib-west200-shapers.md#shifter285).

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
