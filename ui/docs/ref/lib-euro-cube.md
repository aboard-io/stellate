# The euro-cube library

<!-- reference -->

The euro-cube library holds the modules that bring something in from outside the case. That is the cube, how the key is played, another track, or another slot of a NEURON.

```text
use "euro-cube"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that. On the page of a rack, **Cube** moves the point and **Slots** chooses the track and the slots.

Table: Functions of euro-cube

| Function | What it does |
| --- | --- |
| [`cubed`](#cubed) | Where the rack stands in its cube, as three voltages, 0 to 1. |
| [`cubemix`](#cubemix) | Eight inputs at the corners of a cube, and what is heard at the point between them. |
| [`touch`](#touch) | How the key is played, each voice its own, 0 to 1: PRESSURE as it is leant on, WHEEL the mod wheel, LIFT how fast it was let go. |
| [`trackin`](#trackin) | Another track's sound, chosen under Slots, taken before its fader and its mute. |
| [`slotsin`](#slotsin) | The other three slots of this track's NEURON, as one signal. |

## cubed

```text
cubed(r, name)
```

Adds the module CUBE. Where the rack stands in its cube, as three voltages, 0 to 1. The point is moved on the Cube page, by a path, a lane or an LFO. ORBIT carries it round in a circle every BEATS as well, with Z at half the pace.

Table: Parameters of cubed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of cubed

| In the map | On the panel | Direction |
| --- | --- | --- |
| `x` | X | Out |
| `y` | Y | Out |
| `z` | Z | Out |

Table: Knobs of cubed

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `clock` `beats` | 0.25 to 32 | 4 | 0.25 to 32 beat |
| ORBIT | `orbit` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = cubed(r, "CUBE")
let way = output2(r, "OUTPUT")
patch(m.x, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 6 more changes
```

## cubemix

```text
cubemix(r, name)
```

Adds the module CUBE MIX. Eight inputs at the corners of a cube, and what is heard at the point between them. X, Y and Z are knobs, each with an input of its own. IN 1 is at 0 0 0, IN 2 across from it, IN 3 above, IN 5 behind.

Table: Parameters of cubemix

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of cubemix

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` to `in8` | IN 1 to IN 8 | In |
| `x` | X CV | In |
| `y` | Y CV | In |
| `z` | Z CV | In |
| `out` | OUT | Out |

Table: Knobs of cubemix

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| X | `x` `v` | 0 to 1 | 0 | 0 to 100 % |
| Y | `y` `v` | 0 to 1 | 0 | 0 to 100 % |
| Z | `z` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let x = cubemix(r, "CUBE MIX")
let way = output2(r, "OUTPUT")
cords([[osc.saw, x.in1], [osc.pulse, x.in2], [osc.tri, x.in3], [osc.sine, x.in5], [x.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## touch

```text
touch(r, name)
```

Adds the module TOUCH. How the key is played, each voice its own, 0 to 1: PRESSURE as it is leant on, WHEEL the mod wheel, LIFT how fast it was let go. SMOOTH takes the steps out.

Table: Parameters of touch

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of touch

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pressure` | PRESSURE | Out |
| `wheel` | WHEEL | Out |
| `lift` | LIFT | Out |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = touch(r, "TOUCH")
let way = output2(r, "OUTPUT")
patch(m.pressure, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 5 more changes
```

## trackin

```text
trackin(r, name)
```

Adds the module TRACK IN. Another track's sound, chosen under Slots, taken before its fader and its mute. ENV is how loud it is, GATE 1 while it is over SENS. It is heard while a key is held here.

Table: Parameters of trackin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of trackin

| In the map | On the panel | Direction |
| --- | --- | --- |
| `out` | OUT | Out |
| `env` | ENV | Out |
| `gate` | GATE | Out |

Table: Knobs of trackin

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL | `level` `amt` | 0 to 8 | 1 | 0 to 8 x |
| FOLLOW | `env` `ms` | 1 to 500 | 15 | 1 to 500 ms |
| SENS | `sens` `v` | 0 to 1 | 0.08 | 0 to 100 % |

> **Note:** It is silent until a track is chosen under **Slots**.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let t = trackin(r, "TRACK IN")
let osc = oscillator(r, "OSC", 1)
let v = amplifiers(r, "VCA")
let way = output2(r, "OUTPUT")
cords([[osc.saw, v.in1], [t.env, v.cv1], [v.out1, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## slotsin

```text
slotsin(r, name)
```

Adds the module SLOTS. The other three slots of this track's NEURON, as one signal. Slots says what they are and how much of each comes in.

Table: Parameters of slotsin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of slotsin

| In the map | On the panel | Direction |
| --- | --- | --- |
| `out` | OUT | Out |

Table: Knobs of slotsin

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| LEVEL | `level` `amt` | 0 to 8 | 1 | 0 to 8 x |

> **Note:** It is silent until **Slots** sends another slot into the rack.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let s = slotsin(r, "SLOTS")
let f = ladder(r, "LADDER")
let way = output2(r, "OUTPUT")
cords([[s.out, f.input], [f.out, way.in1]])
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
- [Wave cubes](../cubes.md)
