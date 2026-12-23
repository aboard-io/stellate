# The cabinet-systems library

<!-- reference -->

The cabinet-systems library builds a whole cabinet of modules with one call, in three sizes, ready for you to patch.

```text
use "cabinet-systems"
```

It brings in [`cabinet`](lib-cabinet.md), and their functions work too.

Each builder fills an empty rack and returns its modules under short names, so `c.osc1.saw` is the saw of the first oscillator and `c.lp.input` the input of the low pass. Nothing is cabled to the output. The only cables in place are those behind the panels: each driver to its bank, and the coupler to its two filters.

The low pass and the high pass start under the coupler, so their own CUTOFF knobs are at 0 in `cabinet35` and `cabinet55`. Patch through `c.cpl`, or free the low pass with `ladderalone`. Make one system to a rack.

Table: Functions of cabinet-systems

| Function | What it does |
| --- | --- |
| [`unpatch`](#unpatch) | Pulls the cable out of an input. |
| [`cabnode`](#cabnode) | Gives the id of a node inside a system, from the name of its module and the name of the part. |
| [`cabdrift`](#cabdrift) | Sets how far the oscillators of a system wander, as they do with age. |
| [`cabinet15`](#cabinet15) | Builds the small cabinet: three oscillators, noise, a mixer, the low pass, two envelopes and one amplifier. |
| [`cabinet35`](#cabinet35) | Builds the middle cabinet: five oscillators, an LFO, two mixers, the coupled filters, three envelopes, two amplifiers and a spring reverb. |
| [`cabinet55`](#cabinet55) | Builds the large cabinet: two sequencers, seven oscillators in two banks, all the filters, the frequency shifter, three envelopes and three amplifiers. |
| [`seqrow`](#seqrow) | Sets the eight knobs of a row on the first sequencer of `cabinet55`. |
| [`seqtune`](#seqtune) | Sets the knobs of a row on any sequencer, by the name of its module. |
| [`ladderalone`](#ladderalone) | Frees the low pass of `cabinet35` or `cabinet55` from its coupler, and sets its cutoff and resonance. |

## unpatch

```text
unpatch(b)
```

Pulls the cable out of an input.

Table: Parameters of unpatch

| Parameter | Type | Description |
| --- | --- | --- |
| `b` | map | The input jack. |

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("BARE LADDER")
let c = cabinet35(r)
unpatch(c.lp.cv3)
say "The low pass is free of the coupler"
```

```result
The low pass is free of the coupler
```

See also: [`patch`](lib-racks.md#patch), [`ladderalone`](lib-cabinet-systems.md#ladderalone), [`design.unwire`](cmd-design.md#design-unwire).

## cabnode

```text
cabnode(name, p)
```

Gives the id of a node inside a system, from the name of its module and the name of the part.

Table: Parameters of cabnode

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate, such as "CP3 MIXER". |
| `p` | string | The part, such as "g3" for the third level of a mixer. |

Returns: (string) The id, for `set`.

```spl alone
use "cabinet-systems"
say cabnode("904A LOW PASS", "ladder")
```

```result
904alowpass.ladder
```

See also: [`set`](lib-racks.md#set), [`seqtune`](lib-cabinet-systems.md#seqtune).

## cabdrift

```text
cabdrift(c, cents, vcos)
```

Sets how far the oscillators of a system wander, as they do with age.

Table: Parameters of cabdrift

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The system that `cabinet15`, `cabinet35` or `cabinet55` returned. |
| `cents` | number | The furthest each goes to each side, in cents. 0 stops the drift. |
| `vcos` | list of strings | The faceplate names of the oscillators outside the bank: ["921 VCO"] in the 15 and the 55, ["921 VCO 1", "921 VCO 2"] in the 35. |

> **Note:** The 15 is made with 5 cents and the 35 with 3.5. In the 55 only the first driver is reached.

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("OLD 15")
let c = cabinet15(r)
cabdrift(c, 12, ["921 VCO"])
patch(c.osc1.saw, r.out)
play(r, 200)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 200
song.tracks[2].patch.ops[0].table: was "BASICS", now "OLD 15"
and 3 more changes
```

See also: [`drift921`](lib-cabinet.md#drift921), [`driver921a`](lib-cabinet.md#driver921a).

## cabinet15

```text
cabinet15(r)
```

Builds the small cabinet: three oscillators, noise, a mixer, the low pass, two envelopes and one amplifier.

Table: Parameters of cabinet15

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned, with nothing else in it. |

Returns: (map) The modules: `drv`, `osc1`, `osc2`, `vco`, `noise`, `mix`, `lp`, `env1`, `env2`, `dly`, `vca`, `att`, `mult` and `keys`. Each is the map of jacks of that module.

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("FIFTEEN")
let c = cabinet15(r)
patch(c.osc1.saw, c.mix.in1)
patch(c.vco.pulse, c.mix.in2)
patch(c.mix.out, c.lp.input)
patch(c.env2.out, c.lp.cv1)
patch(c.lp.out, c.vca.in1)
patch(c.env1.out, c.vca.cv1)
patch(c.vca.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FIFTEEN"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`cabinet35`](lib-cabinet-systems.md#cabinet35), [`cabnode`](lib-cabinet-systems.md#cabnode), [`patch`](lib-racks.md#patch).

## cabinet35

```text
cabinet35(r)
```

Builds the middle cabinet: five oscillators, an LFO, two mixers, the coupled filters, three envelopes, two amplifiers and a spring reverb.

Table: Parameters of cabinet35

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned, with nothing else in it. |

Returns: (map) The modules: `drv`, `osc1` to `osc3`, `vco1`, `vco2`, `lfo` and `noise`. Row two is `mix`, `mix2`, `lp`, `hp`, `cpl`, `fixed` and `att`. Row three is `keys`, `rib`, `env1` to `env3`, `dly`, `vca1`, `vca2`, `mult`, `mult2` and `rev`.

> **Note:** The reverb puts a SPRING insert on the selected track.

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("THIRTY FIVE")
let c = cabinet35(r)
patch(c.osc1.saw, c.mix.in1)
patch(c.osc3.pulse, c.mix.in2)
patch(c.mix.out, c.cpl.input)
patch(c.env3.out, c.cpl.cv)
patch(c.cpl.out, c.vca1.in1)
patch(c.env1.out, c.vca1.cv1)
patch(c.vca1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "THIRTY FIVE"
and 4 more changes
```

See also: [`cabinet15`](lib-cabinet-systems.md#cabinet15), [`cabinet55`](lib-cabinet-systems.md#cabinet55), [`ladderalone`](lib-cabinet-systems.md#ladderalone).

## cabinet55

```text
cabinet55(r, rate)
```

Builds the large cabinet: two sequencers, seven oscillators in two banks, all the filters, the frequency shifter, three envelopes and three amplifiers.

Table: Parameters of cabinet55

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned, with nothing else in it. |
| `rate` | number | Steps in a second for both sequencers. |

Returns: (map) The modules. Row one is `keys`, `rib`, `seq`, `seq2`, `sw`, `face`, `trigs` and `mults`. Row two is `drv`, `osc1` to `osc3`, `drv2`, `osc4` to `osc6`, `vco`, `lfo`, `noise` and `att`. Row three is `mix`, `mix2`, `mx`, `lp`, `hp`, `cpl`, `bank` and `fixed`. Row four is `shift`, `env1` to `env3`, `dly`, `fol`, `vca1` to `vca3`, `mult`, `mult2` and `rev`.

> **Note:** A module with no cables costs nothing, so leave the rest in the rack. The reverb puts a SPRING insert on the selected track.

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("FIFTY FIVE")
let c = cabinet55(r, 6)
seqrow("a", [0, 0.583, 1, 0.25, 0, 1, 0.583, 1.25])
patch(c.seq.rowa, c.drv.freq1)
ladderalone(c, 5, 0.5)
patch(c.osc1.saw, c.lp.input)
patch(c.lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "FIFTY FIVE"
and 4 more changes
```

See also: [`seqrow`](lib-cabinet-systems.md#seqrow), [`ladderalone`](lib-cabinet-systems.md#ladderalone), [`cabinet200`](lib-west200-cabinet.md#cabinet200).

## seqrow

```text
seqrow(row, tune)
```

Sets the eight knobs of a row on the first sequencer of `cabinet55`.

Table: Parameters of seqrow

| Parameter | Type | Description |
| --- | --- | --- |
| `row` | string | The row: "a", "b" or "c". |
| `tune` | list of numbers | One value for each step, up to eight, in octaves above the key. A semitone is 1/12. |

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("ROW")
let c = cabinet55(r, 8)
seqrow("a", [0, 0, 1, 0, 0.583, 0, 1, 0.25])
patch(c.seq.rowa, c.vco.freq1)
patch(c.vco.saw, r.out)
play(r, 200)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 200
and 5 more changes
```

See also: [`seqtune`](lib-cabinet-systems.md#seqtune), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## seqtune

```text
seqtune(name, row, tune)
```

Sets the knobs of a row on any sequencer, by the name of its module.

Table: Parameters of seqtune

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate of a `sequencer960`, such as "960 SEQUENCER 2". |
| `row` | string | The row: "a", "b" or "c". |
| `tune` | list of numbers | One value for each step, up to eight, in octaves above the key. |

```spl alone
use "cabinet-systems"
let r = rack("RIFF")
let osc = vco921(r, "VCO", 1)
let seq = sequencer960(r, "RIFF", 7)
seqtune("RIFF", "a", [0, 3 / 12, 5 / 12, 7 / 12, 1, 7 / 12, 5 / 12, 3 / 12])
patch(seq.rowa, osc.freq1)
patch(osc.pulse, r.out)
```

```result
song.micro: added a list of 1
```

See also: [`seqrow`](lib-cabinet-systems.md#seqrow), [`sequencer960`](lib-cabinet-sequence.md#sequencer960).

## ladderalone

```text
ladderalone(c, cut, regen)
```

Frees the low pass of `cabinet35` or `cabinet55` from its coupler, and sets its cutoff and resonance.

Table: Parameters of ladderalone

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | The system that `cabinet15`, `cabinet35` or `cabinet55` returned. |
| `cut` | number | The cutoff, as a harmonic of the note. |
| `regen` | number | The resonance, 0 to about 1. Past 1 the filter sings. |

```spl alone
use "cabinet-systems"
track.select t=2
let r = rack("LADDER ONLY")
let c = cabinet35(r)
ladderalone(c, 6, 0.7)
patch(c.osc1.saw, c.lp.input)
patch(c.env1.out, c.lp.cv1)
patch(c.lp.out, r.out)
play(r, 250)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 250
and 5 more changes
```

See also: [`unpatch`](lib-cabinet-systems.md#unpatch), [`coupler904c`](lib-cabinet-filters.md#coupler904c).

## Related topics

- [Modular racks](../racks.md)
