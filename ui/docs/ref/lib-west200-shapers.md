# The west200-shapers library

<!-- reference -->

The west200-shapers library holds what shapes a sound in the West Coast system: low-pass gates, a filter, a frequency shifter, a bank of bands, a delay and a mixer.

```text
use "west200-shapers"
```

It brings in [`racks`](lib-racks.md), [`sideband`](lib-sideband.md), and their functions work too.

`use "west200"` brings this library with the others, and the examples here do that. A low-pass gate is the usual way out of a patch. A short pulse opens it, and the sound dies away in its own time, as struck wood does.

Table: Functions of west200-shapers

| Function | What it does |
| --- | --- |
| [`cvout`](#cvout) | Adds an output to a module of your own that carries a control. |
| [`gatesbody`](#gatesbody) | Puts low-pass gates into a module of your own. |
| [`gates292`](#gates292) | Adds four low-pass gates. |
| [`gates208`](#gates208) | Adds two low-pass gates, the pair of the suitcase. |
| [`filter291`](#filter291) | Adds a filter that gives a low pass, a band pass and a high pass at once. |
| [`shifter285`](#shifter285) | Adds a frequency shifter and a ring modulator. |
| [`spectral296`](#spectral296) | Adds sixteen fixed bands, each with a level, a control and a follower. |
| [`delay277`](#delay277) | Adds a send to a delay, and puts a BBD insert on the selected track to make the repeats. |
| [`mixer207`](#mixer207) | Adds a mixer of four signals, and puts a SPRING insert on the selected track for its reverb. |

## cvout

```text
cvout(m, part, src, port, name)
```

Adds an output to a module of your own that carries a control.

Table: Parameters of cvout

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `part` | string | The name of the new node inside the module. |
| `src` | string | The id of the node to read. |
| `port` | whole number | Which of its outputs, counted from 0. |
| `name` | string | The name on the jack. |

Returns: (string) The id of the new node.

```spl alone
use "west200"
let r = rack("WOBBLE")
let m = module(r, "WOBBLE")
let osc = node(m, "osc", "VCO", {}, {}, {hz: "RATE"})
let out = cvout(m, "out", osc, 2, "WOBBLE")
say out
```

```result
wobble.out
```

See also: [`cvknob`](lib-west200.md#cvknob), [`cvleave`](lib-west200-control.md#cvleave), [`node`](lib-racks.md#node).

## gatesbody

```text
gatesbody(m, n)
```

Puts low-pass gates into a module of your own. `gates292` and `gates208` are made with it.

Table: Parameters of gatesbody

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `n` | whole number | How many gates. |

Returns: (map) A map of jacks: `in1`, `cv1` and `out1` for the first gate, and so on up to the count.

```spl alone
use "west200"
let r = rack("ONE GATE")
let m = module(r, "ONE GATE")
let g = gatesbody(m, 1)
say keys(g)
```

```result
["in1", "cv1", "out1"]
```

See also: [`gates292`](lib-west200-shapers.md#gates292), [`lpg`](lib-racks.md#lpg).

## gates292

```text
gates292(r, name)
```

Adds four low-pass gates. A pulse opens the tone and the level of a sound together, and both close slowly.

Table: Parameters of gates292

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4` and `cv1` to `cv4`, and outputs `out1` to `out4`.

> **Note:** MODE 0 closes tone and level, 1 the level alone and 2 the tone alone. FALL is in milliseconds, 300 at first. OFFSET holds the gate partly open.

```spl alone
use "west200"
track.select track=2
let r = rack("WOOD")
let keyb = keys218(r, "KEYS")
let osc = complex259(r, "COMPLEX")
let lp = gates292(r, "GATES")
set("gates.lpg1", "fall", 150)
patch(osc.out, lp.in1)
patch(keyb.pulse, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "WOOD"
and 4 more changes
```

See also: [`gates208`](lib-west200-shapers.md#gates208), [`gate`](lib-west.md#gate), [`lpg`](lib-racks.md#lpg).

## gates208

```text
gates208(r, name)
```

Adds two low-pass gates, the pair of the suitcase.

Table: Parameters of gates208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1`, `in2`, `cv1` and `cv2`, and outputs `out1` and `out2`.

```spl alone
use "west200"
track.select track=2
let r = rack("PLUCK")
let osc = complex208(r, "OSC")
let env = envelope208(r, "ENV", 0.001, 0.05)
let lp = gates208(r, "GATES")
patch(osc.out, lp.in1)
patch(env.out, lp.cv1)
patch(lp.out1, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "PLUCK"
and 4 more changes
```

See also: [`gates292`](lib-west200-shapers.md#gates292), [`suitcase208`](lib-west200-cabinet.md#suitcase208).

## filter291

```text
filter291(r, name)
```

Adds a filter that gives a low pass, a band pass and a high pass at once. Its frequency is in hertz and does not follow the key.

Table: Parameters of filter291

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `freq` in octaves and `q`, and outputs `band`, `low` and `high`.

> **Note:** FREQUENCY starts at 800 Hz and Q at 0.6. At Q 1 it rings.

```spl alone
use "west200"
track.select track=2
let r = rack("VOWEL SWEEP")
let osc = complex259(r, "COMPLEX")
let env = envelope208(r, "ENV", 0.4, 0.8)
let filt = filter291(r, "FILTER")
patch(osc.modsaw, filt.input)
patch(env.out, filt.freq)
patch(filt.band, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`filters291`](lib-west200-generators.md#filters291), [`ladder`](lib-east.md#ladder).

## shifter285

```text
shifter285(r, name)
```

Adds a frequency shifter and a ring modulator. The shifter moves every harmonic by the same number of hertz.

Table: Parameters of shifter285

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `input`, `shift` at 500 Hz a unit, and `carrier`. The outputs are `up`, `down` and `out`, the input multiplied by the carrier.

> **Note:** SHIFT is in hertz, 100 at first. The carrier is the sine of the shifter until a cable goes in.

```spl alone
use "west200"
track.select track=2
let r = rack("BELL")
let osc = complex259(r, "COMPLEX")
let sh = shifter285(r, "SHIFTER")
set("shifter.shift", "b", 37)
patch(osc.out, sh.input)
patch(sh.up, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BELL"
and 4 more changes
```

See also: [`shifter1630`](lib-cabinet-filters.md#shifter1630), [`balanced`](lib-west.md#balanced).

## spectral296

```text
spectral296(r, name)
```

Adds sixteen fixed bands, each with a level, a control and a follower. With two sounds it makes a vocoder.

Table: Parameters of spectral296

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the outputs `out`, `odd` and `even`. The odd bands are 1, 3, 5 and so on. The entry `cv` is a list of sixteen inputs, one for each level. The entry `env` is a list of sixteen outputs, the loudness of each band.

> **Note:** Bring it in with `use "west200"`. With only `use "west200-shapers"` it stops, because it uses `cvout` of west200.

```spl alone
use "west200"
track.select track=2
let r = rack("ODD BANDS")
let osc = complex259(r, "COMPLEX")
let spec = spectral296(r, "BANDS")
patch(osc.modsaw, spec.input)
patch(spec.odd, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ODD BANDS"
and 4 more changes
```

See also: [`comb295`](lib-west200-generators.md#comb295), [`filterbank914`](lib-cabinet-filters.md#filterbank914).

## delay277

```text
delay277(r, name)
```

Adds a send to a delay, and puts a BBD insert on the selected track to make the repeats.

Table: Parameters of delay277

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: the input `input` and the output `out`.

> **Note:** The insert sounds after the whole rack, on everything the track plays. Set its time on the effects of the track.

```spl alone
use "west200"
track.select track=2
let r = rack("ECHO")
let osc = complex259(r, "COMPLEX")
let env = envelope208(r, "ENV", 0.001, 0.1)
let lp = gates292(r, "GATES")
let dly = delay277(r, "DELAY")
patch(osc.out, lp.in1)
patch(env.out, lp.cv1)
patch(lp.out1, dly.input)
patch(dly.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "ECHO"
and 5 more changes
```

See also: [`norepeats`](lib-west200-cabinet.md#norepeats), [`insert.add`](cmd-insert.md#insert-add).

## mixer207

```text
mixer207(r, name)
```

Adds a mixer of four signals, and puts a SPRING insert on the selected track for its reverb.

Table: Parameters of mixer207

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `in1` to `in4`, and the output `out`.

```spl alone
use "west200"
track.select track=2
let r = rack("SPRING MIX")
let duo = osc258(r, "DUAL")
let mix = mixer207(r, "MIXER")
patch(duo.outa, mix.in1)
patch(duo.outb, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SPRING MIX"
and 5 more changes
```

See also: [`reverb905`](lib-cabinet-filters.md#reverb905), [`mix3`](lib-west.md#mix3), [`insert.add`](cmd-insert.md#insert-add).

## Related topics

- [Modular racks](../racks.md)
- [Filters](../filters.md)
