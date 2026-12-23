# The west200-cabinet library

<!-- reference -->

The west200-cabinet library builds a whole West Coast system with one call: the full cabinet of 25 modules, or the small suitcase.

```text
use "west200-cabinet"
```

It brings in [`west200`](lib-west200.md), and their functions work too.

Each builder fills an empty rack and returns its modules under short names, so `c.osc.out` is the oscillator of the suitcase and `c.gates.in1` the input of its first gate. No cables are in place. Set a knob by the id of its node, which starts with the name on the faceplate in small letters without spaces: "208oscillator.timbre".

Start with the suitcase. It has one of everything a patch needs.

Table: Functions of west200-cabinet

| Function | What it does |
| --- | --- |
| [`cabinet200`](#cabinet200) | Builds the full cabinet in four rows: controllers, voltages, oscillators and shapers. |
| [`suitcase208`](#suitcase208) | Builds the suitcase: keys, a clock, a sequencer, an envelope, random voltages, a complex oscillator, two gates, a preamplifier and a mixer with springs. |
| [`norepeats`](#norepeats) | Removes the first BBD insert from the selected track. |

## cabinet200

```text
cabinet200(r)
```

Builds the full cabinet in four rows: controllers, voltages, oscillators and shapers.

Table: Parameters of cabinet200

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned, with nothing else in it. |

Returns: (map) The modules. Row one is `keys`, `fn1`, `fn2`, `any`, `det` and `env`. Row two is `seq`, `long`, `dice`, `proc`, `cvs`, `shift` and `dly`. Row three is `cx1`, `cx2`, `cx3`, `duo1`, `duo2`, `comb` and `dodeca`. Row four is `lpg1`, `lpg2`, `filt`, `pair`, `spec`, `mix` and `face`.

> **Note:** It puts a BBD delay and a SPRING reverb on the selected track. A module with no cables costs nothing.

```spl alone
use "west200-cabinet"
track.select t=2
let r = rack("STRUCK BAR")
let c = cabinet200(r)
norepeats()
set("259complex1.mod", "hz", 1.4)
patch(c.cx1.out, c.lpg1.in1)
patch(c.keys.pulse, c.lpg1.cv1)
patch(c.lpg1.out1, r.out)
play(r, 1000)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 1000
and 5 more changes
```

See also: [`suitcase208`](lib-west200-cabinet.md#suitcase208), [`norepeats`](lib-west200-cabinet.md#norepeats), [`cabinet55`](lib-cabinet-systems.md#cabinet55).

## suitcase208

```text
suitcase208(r, period)
```

Builds the suitcase: keys, a clock, a sequencer, an envelope, random voltages, a complex oscillator, two gates, a preamplifier and a mixer with springs.

Table: Parameters of suitcase208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned, with nothing else in it. |
| `period` | number | The time from one pulse of the clock to the next, in seconds. |

Returns: (map) The modules `keys`, `pulser`, `seq`, `env`, `dice`, `osc`, `gates`, `pre` and `mix`.

> **Note:** The mixer puts a SPRING insert on the selected track.

```spl alone
use "west200-cabinet"
track.select t=2
let r = rack("BONGOS")
let c = suitcase208(r, 0.14)
patch(c.pulser.pulse, c.dice.pulsein)
patch(c.dice.stored, c.osc.pitch)
patch(c.osc.out, c.gates.in1)
patch(c.pulser.pulse, c.gates.cv1)
patch(c.gates.out1, r.out)
play(r, 500)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].env.r: was 300, now 500
song.tracks[2].patch.ops[0].table: was "BASICS", now "BONGOS"
and 4 more changes
```

See also: [`cabinet200`](lib-west200-cabinet.md#cabinet200), [`complex208`](lib-west200.md#complex208), [`gates208`](lib-west200-shapers.md#gates208).

## norepeats

```text
norepeats()
```

Removes the first BBD insert from the selected track. Use it after `cabinet200` when the patch has no use for the delay.

> **Note:** Without a BBD insert it does nothing.

```spl alone
use "west200-cabinet"
let r = rack("DRY")
let dly = delay277(r, "DELAY")
say len(song.tracks[here.track].inserts)
norepeats()
say len(song.tracks[here.track].inserts)
```

```result
1
0
```

See also: [`delay277`](lib-west200-shapers.md#delay277), [`insert.remove`](cmd-insert.md#insert-remove).

## Related topics

- [Modular racks](../racks.md)
