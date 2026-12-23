# The west library

<!-- reference -->

The west library adds modules for a rack in the West Coast manner. A plain wave gains harmonics by modulation and folding, and a low-pass gate opens its tone and its level together.

```text
use "west"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Every module takes the rack and a name, and returns a map of its jacks. `rack`, `patch` and `play` come with this library from [racks](lib-racks.md). Call `style(r, "west")` first for the cream panels.

A common patch is a complex oscillator into a gate, with a function that opens the gate. Leave the function short and the note is plucked. A pitch input counts in octaves, and times are in milliseconds.

Table: Functions of west

| Function | What it does |
| --- | --- |
| [`complexosc`](#complexosc) | Adds a pair of oscillators. |
| [`gate`](#gate) | Adds a low-pass gate, which opens the level and the tone together and lets go slowly. |
| [`function`](#function) | Adds a function: a rise and a fall, started by the key or by a trigger. |
| [`uncertainty`](#uncertainty) | Adds three random sources: noise, a control that wanders, and one that jumps. |
| [`wavefolder`](#wavefolder) | Adds a wavefolder for any signal. |
| [`balanced`](#balanced) | Multiplies two signals, so that only the sums and differences of their pitches are heard. |
| [`mix3`](#mix3) | Adds a mixer of three signals, each with its own level. |

## complexosc

```text
complexosc(r, name)
```

Adds a pair of oscillators. One pushes the pitch of the other, and the result is folded into a brighter wave.

Table: Parameters of complexosc

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pitch` in octaves, `index` for more push and `timbre` for more folding. The outputs are `out`, the folded wave, `sine`, the round one, and `mod`, the pushing oscillator.

> **Note:** Knobs: MOD RATIO 2, INDEX 0.3, TIMBRE 1.2 and SYMMETRY 0.

```spl alone
use "west"
track.select t=2
let r = rack("COMPLEX")
let osc = complexosc(r, "OSC")
let env = function(r, "SHAPE", 5, 600)
patch(env.out, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "COMPLEX"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complex259`](lib-west200.md#complex259), [`wavefolder`](lib-west.md#wavefolder), [`complex`](lib-racks.md#complex).

## gate

```text
gate(r, name)
```

Adds a low-pass gate, which opens the level and the tone together and lets go slowly.

Table: Parameters of gate

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

```spl alone
use "west"
track.select t=2
let r = rack("PLUCKED WOOD")
let osc = complexosc(r, "OSC")
let lp = gate(r, "GATE")
let hit = function(r, "HIT", 1, 30)
patch(osc.out, lp.input)
patch(hit.out, lp.cv)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PLUCKED WOOD"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`function`](lib-west.md#function), [`lpg`](lib-racks.md#lpg), [`gates292`](lib-west200-shapers.md#gates292).

## function

```text
function(r, name, rise, fall)
```

Adds a function: a rise and a fall, started by the key or by a trigger. It can also repeat by itself.

Table: Parameters of function

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rise` | number | The time up, in milliseconds. |
| `fall` | number | The time down, in milliseconds. |

Returns: (map) A map of jacks: the input `trig`, and outputs `out` and `done`, which is high while the function rests.

> **Note:** Turn the CYCLE knob to 1 to make it repeat. SHAPE bends the slopes and starts at 0.4.

```spl alone
use "west"
track.select t=2
let r = rack("PULSING")
let osc = complexosc(r, "OSC")
let lp = gate(r, "GATE")
let f = function(r, "FUNC", 10, 200)
set("func.f", "mode", 1)
patch(osc.out, lp.input)
patch(f.out, lp.cv)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PULSING"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`func`](lib-racks.md#func), [`functions281`](lib-west200-control.md#functions281).

## uncertainty

```text
uncertainty(r, name, rate)
```

Adds three random sources: noise, a control that wanders, and one that jumps.

Table: Parameters of uncertainty

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | How many times a second the jumping output changes. |

Returns: (map) A map of jacks: outputs `noise`, `smooth` and `stepped`.

> **Note:** The WANDER knob sets how fast `smooth` moves.

```spl alone
use "west"
track.select t=2
let r = rack("DICE MELODY")
let osc = complexosc(r, "OSC")
let dice = uncertainty(r, "DICE", 6)
patch(dice.stepped, osc.pitch)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "DICE MELODY"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`uncertainty266`](lib-west200.md#uncertainty266), [`random`](lib-racks.md#random), [`samplehold`](lib-east.md#samplehold).

## wavefolder

```text
wavefolder(r, name)
```

Adds a wavefolder for any signal. Its peaks turn back on themselves and add harmonics.

Table: Parameters of wavefolder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `cv`, and the output `out`.

```spl alone
use "west"
track.select t=2
let r = rack("FOLD A SINE")
let osc = complexosc(r, "OSC")
let fold = wavefolder(r, "FOLD")
let env = function(r, "ENV", 200, 800)
patch(osc.sine, fold.input)
patch(env.out, fold.cv)
patch(fold.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FOLD A SINE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`folder`](lib-racks.md#folder), [`complexosc`](lib-west.md#complexosc).

## balanced

```text
balanced(r, name)
```

Multiplies two signals, so that only the sums and differences of their pitches are heard.

Table: Parameters of balanced

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `carrier` and `signal`, and the output `out`.

> **Note:** The LEVEL knob starts at 0.8.

```spl alone
use "west"
track.select t=2
let r = rack("CLANG")
let osc = complexosc(r, "OSC")
let ring = balanced(r, "RING")
patch(osc.sine, ring.signal)
patch(osc.mod, ring.carrier)
patch(ring.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CLANG"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`ringmod`](lib-east.md#ringmod), [`shifter285`](lib-west200-shapers.md#shifter285).

## mix3

```text
mix3(r, name)
```

Adds a mixer of three signals, each with its own level. The levels start at 0.5.

Table: Parameters of mix3

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `in2` and `in3`, and the output `out`.

```spl alone
use "west"
track.select t=2
let r = rack("SINE AND FOLD")
let osc = complexosc(r, "OSC")
let mix = mix3(r, "MIX")
patch(osc.out, mix.in1)
patch(osc.sine, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SINE AND FOLD"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`mixer`](lib-racks.md#mixer), [`mixer207`](lib-west200-shapers.md#mixer207).

## Related topics

- [Modular racks](../racks.md)
