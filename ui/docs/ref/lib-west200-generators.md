# The west200-generators library

<!-- reference -->

The west200-generators library holds a drawn envelope, a second complex oscillator, envelope detectors, a comb filter, random voltages and a panel of small modules.

```text
use "west200-generators"
```

It brings in [`west200-shapers`](lib-west200-shapers.md), [`west200-control`](lib-west200-control.md), [`cabinet-sequence`](lib-cabinet-sequence.md), and their functions work too.

`use "west200"` brings this library with the others, and the examples here do that. Times are in seconds, and a frequency in hertz stays the same on every key.

`detector` and `chance` are for building modules of your own.

Table: Functions of west200-generators

| Function | What it does |
| --- | --- |
| [`functions248`](#functions248) | Adds an envelope of up to sixteen steps, each with its own level, time and slope. |
| [`draw248`](#draw248) | Sets the steps of a `functions248` from a list. |
| [`complex261`](#complex261) | Adds a complex oscillator with two folders, one gentle and one hard, and a pitch input for each oscillator. |
| [`detector`](#detector) | Adds an envelope detector to a module of your own: how loud a sound is, as a control. |
| [`detectors230`](#detectors230) | Adds three envelope detectors. |
| [`comb295`](#comb295) | Adds ten fixed filters with a level and an output for each. |
| [`filters291`](#filters291) | Adds two filters, each a low pass, a band pass or a high pass. |
| [`interface227`](#interface227) | Adds a mixer of four signals onto two buses, with a master level. |
| [`chance`](#chance) | Adds two random controls to a module of your own, one that wanders and one that jumps at each pulse. |
| [`random208`](#random208) | Adds two random controls: a new level at each pulse, and one that never stops wandering. |
| [`detector208`](#detector208) | Adds a preamplifier with an envelope detector, and a separate inverter for a control. |
| [`dodeca212`](#dodeca212) | Adds twelve small modules on one panel: a preamplifier with a detector, noise, random voltages, a ring modulator, a filter, a mixer, three envelopes and three gates. |

## functions248

```text
functions248(r, name)
```

Adds an envelope of up to sixteen steps, each with its own level, time and slope.

Table: Parameters of functions248

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `start`, `advance`, `stop` and `timecv` in octaves. The outputs are `out`, `stepped`, `pulse` and the list `stages`. The entries `level`, `time` and `slope` are ids that `draw248` uses.

> **Note:** The time knobs count in powers of four: 0 is one second, 1 is four and -1 a quarter. ONCE at 1 stops at the last step, and at 0 the curve goes round.

```spl alone
use "west200"
track.select t=2
let r = rack("CURVE")
let osc = complex259(r, "COMPLEX")
let f = functions248(r, "CURVE")
draw248(f, [[0, 0.1, 1], [1, 0.4, 1], [0.2, 0.3, 0]])
patch(f.out, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CURVE"
and 3 more changes
```

See also: [`draw248`](lib-west200-generators.md#draw248), [`functions281`](lib-west200-control.md#functions281).

## draw248

```text
draw248(f, stages)
```

Sets the steps of a `functions248` from a list. The curve then has as many steps as the list.

Table: Parameters of draw248

| Parameter | Type | Description |
| --- | --- | --- |
| `f` | map | The module that `functions248` returned. |
| `stages` | list | Up to sixteen lists, each with a level from 0 to 1, a time in seconds above 0, and a slope. A slope of 1 glides to the next level, and 0 jumps. |

```spl alone
use "west200"
let r = rack("TUNE")
let osc = complex259(r, "COMPLEX")
let f = functions248(r, "TUNE")
draw248(f, [[0, 0.25, 0], [7 / 12, 0.25, 0], [1, 0.5, 1]])
patch(f.out, osc.pitch)
patch(osc.sine, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`functions248`](lib-west200-generators.md#functions248).

## complex261

```text
complex261(r, name)
```

Adds a complex oscillator with two folders, one gentle and one hard, and a pitch input for each oscillator.

Table: Parameters of complex261

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `pitch` and `modpitch` in octaves, `fm`, `low`, `high` and `warp`, and outputs `out`, `sine` and `mod`.

> **Note:** LOW ORDER adds harmonics 2 to 6 and HIGH ORDER the ones above. WARP leans both, for the even harmonics. MOD WAVE goes from a triangle to a saw.

```spl alone
use "west200"
track.select t=2
let r = rack("TWO FOLDS")
let osc = complex261(r, "COMPLEX")
let fn = functions281(r, "FUNCS")
patch(fn.out1, osc.low)
patch(fn.out3, osc.high)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TWO FOLDS"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`complex259`](lib-west200.md#complex259), [`complexosc`](lib-west.md#complexosc).

## detector

```text
detector(m, c, decay)
```

Adds an envelope detector to a module of your own: how loud a sound is, as a control.

Table: Parameters of detector

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `c` | string | The number of the detector, such as "1". It ends the names of the nodes, jacks and knobs. |
| `decay` | number | The time the control takes to fall from full to nothing, in seconds. |

Returns: (map) A map of jacks: the input `input`, and outputs `env` and `pulse`, on while the level is over a half.

```spl alone
use "west200"
let r = rack("EAR")
let m = module(r, "EAR")
let ear = detector(m, "1", 0.2)
say keys(ear)
```

```result
["input", "env", "pulse"]
```

See also: [`detectors230`](lib-west200-generators.md#detectors230), [`follower912`](lib-cabinet.md#follower912).

## detectors230

```text
detectors230(r, name)
```

Adds three envelope detectors.

Table: Parameters of detectors230

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in3`, and outputs `env1` to `env3`, the loudness, and `pulse1` to `pulse3`, on while it is over a half.

> **Note:** SENS is the gain before each detector, 2 at first. DECAY is in seconds.

```spl alone
use "west200"
track.select t=2
let r = rack("FOLLOW")
let duo = osc258(r, "DUAL")
let osc = complex259(r, "COMPLEX")
let ears = detectors230(r, "EARS")
patch(duo.outb, ears.in1)
patch(ears.env1, osc.timbre)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FOLLOW"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`detector208`](lib-west200-generators.md#detector208), [`follower912`](lib-cabinet.md#follower912).

## comb295

```text
comb295(r, name)
```

Adds ten fixed filters with a level and an output for each.

Table: Parameters of comb295

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input`, the output `out`, and the list `bands`, one output for each band before its level.

> **Note:** The bands are a low pass at 100 Hz, eight between 200 and 3200 Hz, and a high pass at 7000 Hz.

```spl alone
use "west200"
track.select t=2
let r = rack("RESONANCES")
let osc = complex259(r, "COMPLEX")
let comb = comb295(r, "COMB")
patch(osc.modsaw, comb.input)
patch(comb.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "RESONANCES"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`spectral296`](lib-west200-shapers.md#spectral296), [`filterbank914`](lib-cabinet-filters.md#filterbank914).

## filters291

```text
filters291(r, name)
```

Adds two filters, each a low pass, a band pass or a high pass. One switch joins them into a steeper one.

Table: Parameters of filters291

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `freq1`, `in2` and `freq2`, and outputs `out1` and `out2`. A `freq` input counts in octaves.

> **Note:** MODE 0 is a low pass, 1 a band pass and 2 a high pass. BANDWIDTH goes from narrow at 0 to wide at 1. LINK sends the first filter into the second.

```spl alone
use "west200"
track.select t=2
let r = rack("TWO BANDS")
let osc = complex259(r, "COMPLEX")
let pair = filters291(r, "PAIR")
let env = envelope208(r, "ENV", 0.01, 0.5)
patch(osc.modsaw, pair.in1)
patch(env.out, pair.freq1)
patch(pair.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "TWO BANDS"
and 3 more changes
```

See also: [`filter291`](lib-west200-shapers.md#filter291).

## interface227

```text
interface227(r, name)
```

Adds a mixer of four signals onto two buses, with a master level.

Table: Parameters of interface227

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4`, and outputs `busa`, `busb` and `out`, the two together.

> **Note:** BUS 1 to BUS 4 move each input from bus A at 0 to bus B at 1.

```spl alone
use "west200"
track.select t=2
let r = rack("OUTPUTS")
let duo = osc258(r, "DUAL")
let face = interface227(r, "OUTPUTS")
patch(duo.outa, face.in1)
patch(duo.outb, face.in2)
patch(face.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "OUTPUTS"
and 3 more changes
```

See also: [`mixer207`](lib-west200-shapers.md#mixer207).

## chance

```text
chance(m, trig, wanders, stores)
```

Adds two random controls to a module of your own, one that wanders and one that jumps at each pulse.

Table: Parameters of chance

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `trig` | string | The id of the node whose pulses make the second one jump. |
| `wanders` | string | The name on the jack of the one that wanders. |
| `stores` | string | The name on the jack of the one that jumps. |

Returns: (map) `noise`, the id of its noise node, and the output jacks `fluct` and `stored`, each 0 to 1.

```spl alone
use "west200"
let r = rack("LUCK")
let m = module(r, "LUCK")
let key = node(m, "key", "GATE", {}, {}, {})
let luck = chance(m, key, "DRIFTING", "JUMPING")
say keys(luck)
```

```result
["noise", "fluct", "stored"]
```

See also: [`random208`](lib-west200-generators.md#random208), [`uncertainty266`](lib-west200.md#uncertainty266).

## random208

```text
random208(r, name)
```

Adds two random controls: a new level at each pulse, and one that never stops wandering.

Table: Parameters of random208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `pulsein`, which the key fires until it is cabled, and outputs `stored` and `fluct`, each 0 to 1.

> **Note:** SPREAD sets how far `stored` reaches from the middle. RATE is the speed of `fluct`.

```spl alone
use "west200"
track.select t=2
let r = rack("NEW PITCH")
let osc = complex208(r, "OSC")
let clock = pulser208(r, "PULSER", 0.2)
let dice = random208(r, "DICE")
patch(clock.pulse, dice.pulsein)
patch(dice.stored, osc.pitch)
patch(osc.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "NEW PITCH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`uncertainty266`](lib-west200.md#uncertainty266), [`uncertainty`](lib-west.md#uncertainty).

## detector208

```text
detector208(r, name)
```

Adds a preamplifier with an envelope detector, and a separate inverter for a control.

Table: Parameters of detector208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input` and `invert`. The outputs are `out`, the louder sound, `env`, its loudness, `pulse`, on while it is over a half, and `inverted`, 1 less the other input.

```spl alone
use "west200"
track.select t=2
let r = rack("HOT SINE")
let osc = complex208(r, "OSC")
let pre = detector208(r, "PREAMP")
set("preamp.in1", "amt", 6)
patch(osc.sine, pre.input)
patch(pre.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "HOT SINE"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`detectors230`](lib-west200-generators.md#detectors230), [`processor257`](lib-west200-control.md#processor257).

## dodeca212

```text
dodeca212(r, name)
```

Adds twelve small modules on one panel: a preamplifier with a detector, noise, random voltages, a ring modulator, a filter, a mixer, three envelopes and three gates.

Table: Parameters of dodeca212

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the preamplifier has `input`, `pre`, `detected` and `pulse`. The sources are `noise`, `fluct` and `stored`. The ring modulator has `x`, `y` and `ring`, and the filter `filter`, `fcv` and `filtered`. The envelopes have `trig1`, `env1`, `peak1` and so on to 3, and the gates `gin1`, `cv1`, `gout1` and so on. The mixer has `mix1` to `mix3` and `out`.

```spl alone
use "west200"
track.select t=2
let r = rack("ONE PANEL")
let osc = complex259(r, "COMPLEX")
let d = dodeca212(r, "DODECA")
patch(osc.out, d.gin1)
patch(d.env1, d.cv1)
patch(d.gout1, d.mix1)
patch(d.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ONE PANEL"
and 3 more changes
```

See also: [`gates292`](lib-west200-shapers.md#gates292), [`functions281`](lib-west200-control.md#functions281).

## Related topics

- [Modular racks](../racks.md)
