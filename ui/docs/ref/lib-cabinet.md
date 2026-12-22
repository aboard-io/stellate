# The cabinet library

<!-- reference -->

The cabinet library adds the numbered modules of a large studio modular. This page holds its oscillators, noise, keyboard, ribbon and envelopes.

```text
use "cabinet"
```

It brings in [`east`](lib-east.md), [`cabinet-filters`](lib-cabinet-filters.md), [`cabinet-control`](lib-cabinet-control.md), [`cabinet-sequence`](lib-cabinet-sequence.md), and their functions work too.

The library brings the rest of the cabinet with it: [filters and the amplifier](lib-cabinet-filters.md), [mixers and routing](lib-cabinet-control.md) and [sequencers](lib-cabinet-sequence.md). It brings [east](lib-east.md) and [racks](lib-racks.md) too, so one `use "cabinet"` is enough. To get a whole cabinet at once, use [cabinet-systems](lib-cabinet-systems.md).

Every oscillator already follows the key. A pitch is a multiple of the note, and an input named FREQ counts in octaves away from it. A trigger is a gate: 1 while on, and 0 while off.

Table: Functions of cabinet

| Function | What it does |
| --- | --- |
| [`drift921`](#drift921) | Adds the wander of an old oscillator to a module of your own: a small offset for each note, and a slow drift while it holds. |
| [`vco921`](#vco921) | Adds an oscillator of its own, with four waves and five inputs. |
| [`driver921a`](#driver921a) | Adds a driver: one pitch and one pulse width for a whole bank of oscillators. |
| [`osc921b`](#osc921b) | Adds an oscillator that takes its pitch and pulse width from a driver. |
| [`bank921b`](#bank921b) | Adds an oscillator to the bank of a driver, with its cables in place. |
| [`lfo901`](#lfo901) | Adds a slow oscillator at a speed in hertz, with four waves. |
| [`noise903a`](#noise903a) | Adds white noise and pink noise. |
| [`keyboard951`](#keyboard951) | Adds the gate of the key, and a control that transposes. |
| [`ribbon956`](#ribbon956) | Adds a ribbon that bends the pitch. |
| [`envelope911`](#envelope911) | Adds an envelope with three times and a held level. |
| [`trigdelay911a`](#trigdelay911a) | Adds two triggers that arrive late, so that an envelope can wait before it opens. |
| [`follower912`](#follower912) | Follows the loudness of a signal as a control, and gives a gate while it is loud. |

## drift921

```text
drift921(m, cents)
```

Adds the wander of an old oscillator to a module of your own: a small offset for each note, and a slow drift while it holds.

Table: Parameters of drift921

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` returned. |
| `cents` | number | The furthest it goes to each side, in cents. -1 leaves the amount to a cable. |

Returns: (string) The id of the node that gives the drift, in octaves. Wire it to the pitch input of an oscillator.

```spl alone
use "cabinet"
let r = rack("OLD OSC")
let m = module(r, "OLD OSC")
let osc = node(m, "osc", "VCO", {}, {saw: "SAW"}, {})
set(osc, "hz", 1)
wire(drift921(m, 6), osc, 1)
patch(jack(osc, 0), r.out)
```

```result
song.micro: added a list of 1
```

See also: [`vco921`](lib-cabinet.md#vco921), [`cabdrift`](lib-cabinet-systems.md#cabdrift).

## vco921

```text
vco921(r, name, tune)
```

Adds an oscillator of its own, with four waves and five inputs.

Table: Parameters of vco921

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Its pitch as a multiple of the note: 1 is the note, 2 an octave up, 0.5 an octave down. |

Returns: (map) A map of jacks: inputs `freq1` and `freq2` in octaves, `linfm`, `sync` and `width`, and outputs `sine`, `tri`, `saw` and `pulse`.

> **Note:** Knobs: RANGE, FREQUENCY in octaves, WIDTH, FM DEPTH and DRIFT in cents.

```spl alone
use "cabinet"
track.select t=2
let r = rack("921")
let osc = vco921(r, "VCO", 1)
let slow = lfo901(r, "LFO", 0.5)
let less = attenuators995(r, "LESS")
patch(slow.tri, less.in1)
patch(less.out1, osc.width)
patch(osc.pulse, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "921"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`driver921a`](lib-cabinet.md#driver921a), [`oscillator`](lib-east.md#oscillator).

## driver921a

```text
driver921a(r, name)
```

Adds a driver: one pitch and one pulse width for a whole bank of oscillators.

Table: Parameters of driver921a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: inputs `freq1` and `freq2` in octaves and `width`, and outputs `freqout` and `widthout`. The entry `drift` is the id of the node that sets the drift, in cents.

> **Note:** DRIFT starts at 2 cents. Each oscillator of the bank wanders its own way.

```spl alone
use "cabinet"
track.select t=2
let r = rack("BANK OF TWO")
let drv = driver921a(r, "DRIVER")
let a = bank921b(r, "OSC 1", drv, 1)
let b = bank921b(r, "OSC 2", drv, 1.5)
let mix = mixercp3(r, "MIX")
set(drv.drift, "v", 5)
patch(a.saw, mix.in1)
patch(b.saw, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BANK OF TWO"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`bank921b`](lib-cabinet.md#bank921b), [`osc921b`](lib-cabinet.md#osc921b).

## osc921b

```text
osc921b(r, name, tune)
```

Adds an oscillator that takes its pitch and pulse width from a driver. It comes without the cables.

Table: Parameters of osc921b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `tune` | number | Its pitch as a multiple of the note: 1 is the note, 2 an octave up, 0.5 an octave down. |

Returns: (map) A map of jacks: inputs `freqin`, `widthin`, `linfm` and `sync`, and outputs `sine`, `tri`, `saw` and `pulse`. The entry `drift` is the id of its drift node.

> **Note:** Use `bank921b` to have the cables put in.

```spl alone
use "cabinet"
track.select t=2
let r = rack("BY HAND")
let drv = driver921a(r, "DRIVER")
let osc = osc921b(r, "OSC", 1)
patch(drv.freqout, osc.freqin)
patch(drv.widthout, osc.widthin)
patch(osc.pulse, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BY HAND"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`bank921b`](lib-cabinet.md#bank921b), [`driver921a`](lib-cabinet.md#driver921a).

## bank921b

```text
bank921b(r, name, d, tune)
```

Adds an oscillator to the bank of a driver, with its cables in place.

Table: Parameters of bank921b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `d` | map | The driver that `driver921a` returned. |
| `tune` | number | Its pitch as a multiple of the note: 1 is the note, 2 an octave up, 0.5 an octave down. |

Returns: (map) A map of jacks: the same as `osc921b` returns.

```spl alone
use "cabinet"
track.select t=2
let r = rack("THREE OCTAVES")
let drv = driver921a(r, "DRIVER")
let low = bank921b(r, "OSC 1", drv, 0.5)
let high = bank921b(r, "OSC 2", drv, 2)
let mix = mixercp3(r, "MIX")
patch(low.pulse, mix.in1)
patch(high.tri, mix.in2)
patch(mix.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "THREE OCTAVES"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`driver921a`](lib-cabinet.md#driver921a), [`osc921b`](lib-cabinet.md#osc921b).

## lfo901

```text
lfo901(r, name, rate)
```

Adds a slow oscillator at a speed in hertz, with four waves. Its swing is full, so put an attenuator after it.

Table: Parameters of lfo901

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `rate` | number | Cycles in a second. |

Returns: (map) A map of jacks: inputs `ratecv` in octaves and `reset`, which starts the cycle again, and outputs `sine`, `tri`, `saw` and `pulse`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SLOW FILTER")
let osc = vco921(r, "VCO", 1)
let lp = lowpass904a(r, "LOW PASS")
let slow = lfo901(r, "LFO", 0.3)
patch(osc.saw, lp.input)
patch(slow.sine, lp.cv2)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SLOW FILTER"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`lfo2`](lib-east.md#lfo2), [`attenuators995`](lib-cabinet-control.md#attenuators995).

## noise903a

```text
noise903a(r, name)
```

Adds white noise and pink noise. Pink falls by 3 dB an octave and sounds even to the ear.

Table: Parameters of noise903a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: outputs `white` and `pink`.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SURF")
let sea = noise903a(r, "NOISE")
let swell = envelope911(r, "ENV", 900, 600, 0.5, 900)
let amp1 = vca902(r, "VCA")
patch(sea.pink, amp1.in1)
patch(swell.out, amp1.cv1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SURF"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`noisesource`](lib-east.md#noisesource), [`filterbank914`](lib-cabinet-filters.md#filterbank914).

## keyboard951

```text
keyboard951(r, name)
```

Adds the gate of the key, and a control that transposes.

Table: Parameters of keyboard951

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: (map) A map of jacks: outputs `pitch`, which carries the TRANSPOSE knob in octaves, and `gate`, 1 while the key is held.

> **Note:** The oscillators follow the key without it.

```spl alone
use "cabinet"
track.select t=2
let r = rack("HELD")
let keyb = keyboard951(r, "KEYBOARD")
let osc = vco921(r, "VCO", 1)
let amp1 = vca902(r, "VCA")
patch(osc.tri, amp1.in1)
patch(keyb.gate, amp1.cv1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "HELD"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`ribbon956`](lib-cabinet.md#ribbon956), [`envelope911`](lib-cabinet.md#envelope911).

## ribbon956

```text
ribbon956(r, name, k)
```

Adds a ribbon that bends the pitch. The ribbon is one of the four knobs of the voice.

Table: Parameters of ribbon956

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `k` | whole number | The knob, 0 to 3. 0 is the SHAPE knob of the operator. |

Returns: (map) A map of jacks: outputs `pitch` in octaves and `gate`, 1 while the key is held.

> **Note:** The bottom of the knob leaves the pitch alone, and the top adds RANGE octaves, 1 at first.

```spl alone
use "cabinet"
track.select t=2
let r = rack("SIREN")
let rib = ribbon956(r, "RIBBON", 0)
let osc = vco921(r, "VCO", 1)
patch(rib.pitch, osc.freq1)
patch(osc.saw, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "SIREN"
and 3 more changes
```

See also: [`keyboard951`](lib-cabinet.md#keyboard951), [`panel`](lib-racks.md#panel).

## envelope911

```text
envelope911(r, name, t1, t2, esus, t3)
```

Adds an envelope with three times and a held level. The key fires it, until a cable goes into its trigger.

Table: Parameters of envelope911

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `t1` | number | The time up, in milliseconds. |
| `t2` | number | The time down to the held level, in milliseconds. |
| `esus` | number | The held level, 0 to 1. |
| `t3` | number | The time down to nothing after the key lifts, in milliseconds. |

Returns: (map) A map of jacks: the input `trigger` and the output `out`.

> **Note:** The knobs T1, T2 and T3 are in seconds, though the function takes milliseconds.

```spl alone
use "cabinet"
track.select t=2
let r = rack("BRASS")
let osc = vco921(r, "VCO", 1)
let lp = lowpass904a(r, "LOW PASS")
let env1 = envelope911(r, "ENV", 60, 300, 0.6, 200)
patch(osc.saw, lp.input)
patch(env1.out, lp.cv1)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "BRASS 2"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`adsr`](lib-east.md#adsr), [`trigdelay911a`](lib-cabinet.md#trigdelay911a), [`vca902`](lib-cabinet-filters.md#vca902).

## trigdelay911a

```text
trigdelay911a(r, name, d1, d2)
```

Adds two triggers that arrive late, so that an envelope can wait before it opens.

Table: Parameters of trigdelay911a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `d1` | number | The first delay, in seconds. |
| `d2` | number | The second delay, in seconds. |

Returns: (map) A map of jacks: inputs `trig1` and `trig2`, which the key fires until they are cabled, and outputs `out1` and `out2`.

> **Note:** PARALLEL at 1 fires both from the first trigger. SERIES at 1 starts the second delay as the first ends.

```spl alone
use "cabinet"
track.select t=2
let r = rack("LATE FIFTH")
let osc = vco921(r, "VCO", 1.5)
let late = trigdelay911a(r, "DELAY", 0.3, 0.6)
let env1 = envelope911(r, "ENV", 5, 200, 0.6, 100)
let amp1 = vca902(r, "VCA")
patch(late.out1, env1.trigger)
patch(osc.tri, amp1.in1)
patch(env1.out, amp1.cv1)
patch(amp1.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "LATE FIFTH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`envelope911`](lib-cabinet.md#envelope911), [`triggers993`](lib-cabinet-sequence.md#triggers993).

## follower912

```text
follower912(r, name, response, threshold)
```

Follows the loudness of a signal as a control, and gives a gate while it is loud.

Table: Parameters of follower912

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `response` | number | How slowly it follows, in milliseconds. |
| `threshold` | number | The level that turns the gate on, 0 to 1. |

Returns: (map) A map of jacks: the input `input`, and outputs `out`, the loudness, and `trigger`, the gate.

> **Note:** GAIN starts at 2.

```spl alone
use "cabinet"
track.select t=2
let r = rack("AUTO WAH")
let osc = vco921(r, "VCO", 1)
let hum = follower912(r, "FOLLOWER", 20, 0.1)
let lp = lowpass904a(r, "LOW PASS")
patch(osc.pulse, hum.input)
patch(osc.pulse, lp.input)
patch(hum.out, lp.cv1)
patch(lp.out, r.out)
play(r, 300)
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "AUTO WAH"
song.tracks[2].patch.ops[0].live: was 0, now 1
and 2 more changes
```

See also: [`interface961`](lib-cabinet-control.md#interface961), [`detector208`](lib-west200-generators.md#detector208).

## Related topics

- [Modular racks](../racks.md)
