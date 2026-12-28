# The presets library

<!-- reference -->

The `presets` library writes presets as SPL: patches, kits, effects, chains, mangle chains and grooves. A preset holds only what differs from a plain one, and the library fills in the rest.

```text
use "presets"
```

These functions return maps and do not change the song. The factory writes its own presets this way: each script puts them in a list with the name `presets`.

Table: Functions of presets

| Function | What it does |
| --- | --- |
| [`operator`](#operator) | Returns a plain operator, which is off. |
| [`lfo`](#lfo) | Returns an LFO. |
| [`route`](#route) | Returns a modulation route that goes nowhere. |
| [`voice`](#voice) | Returns a plain voice: four operators, two LFOs, six routes and the filter. |
| [`patch`](#patch) | Returns a patch preset. |
| [`op`](#op) | Returns the preset of one operator. |
| [`entry`](#entry) | Returns the entry in the library for a sound that is kept somewhere else, such as a program of NEURON or a General MIDI instrument. |
| [`pad`](#pad) | Returns a plain pad of a kit. |
| [`hat_choke`](#hat-choke) | Returns the choke group of a pad. |
| [`kit`](#kit) | Returns a drum kit preset with eight pads. |
| [`fx`](#fx) | Returns the preset of a send effect. |
| [`insert`](#insert) | Returns the preset of an insert effect. |
| [`steps`](#steps) | Returns a line of sixteen steps as one number, for `insert`. |
| [`chain`](#chain) | Returns a chain preset: a sound with its inserts, its sends and a phrase to hear it by. |
| [`mangles`](#mangles) | Returns the preset of a mangle chain, with each mangle on. |
| [`groove`](#groove) | Returns a groove preset: a bar of drums and a bar of bass, with a tempo and a swing. |
| [`lanes`](#lanes) | Returns a bar of drums from lines of text. |
| [`bass_line`](#bass-line) | Returns a bar of bass from short lists. |
| [`macro`](#macro) | Returns a table for a chip sound, a row of values that plays step by step. |
| [`chip_of`](#chip-of) | Returns the chip settings of a sound. |

## operator

```text
operator()
```

Returns a plain operator, which is off.

Returns: a map of all its settings.

```spl alone
use "presets"
say operator().type
say operator().env
```

```result
OFF
{a: 2, d: 400, s: 80, r: 300}
```

See also: [`voice`](lib-course.md#voice), [`op`](lib-presets.md#op).

## lfo

```text
lfo(shape, rate)
```

Returns an LFO.

Table: Parameters of lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `shape` | number | The number of the shape, counted from 0. |
| `rate` | number | The speed. |

Returns: a map.

```spl alone
use "presets"
say lfo(0, 50)
```

```result
{shape: 0, rate: 50, sync: 0, delay: 0, retrig: 1, uni: 0}
```

See also: [`route`](lib-presets.md#route), [`voice`](lib-course.md#voice).

## route

```text
route()
```

Returns a modulation route that goes nowhere.

Returns: a map with `src`, `dst` and `amt`.

```spl alone
use "presets"
say route()
say fill(route(), {src: 1, dst: "CUTOFF", amt: 30})
```

```result
{src: 0, dst: "OFF", amt: 0}
{src: 1, dst: "CUTOFF", amt: 30}
```

See also: [`lfo`](lib-presets.md#lfo), [`voice`](lib-course.md#voice), [Modulation](../modulation.md).

## voice

```text
voice(name)
```

Returns a plain voice: four operators, two LFOs, six routes and the filter.

Table: Parameters of voice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |

Returns: a map.

```spl alone
use "presets"
let v = voice("PLAIN")
say v.cut
say len(v.ops)
```

```result
110
4
```

See also: [`patch`](lib-presets.md#patch), [`pad`](lib-presets.md#pad), [`operator`](lib-presets.md#operator).

## patch

```text
patch(p)
```

Returns a patch preset.

Table: Parameters of patch

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | map | `name`, `cat` for the category, and `patch` with the settings that differ from `voice`. Lists such as `ops` are filled place by place. |

Returns: a map with `name`, `cat` and `patch`.

```spl alone
use "presets"
let warm = patch({name: "WARM BASS", cat: "BASS", patch: {cut: 80, ops: [{type: "OSC", wave: 2}]}})
say warm.patch.cut
say warm.patch.ops[0].level
say warm.patch.ops[1].type
```

```result
80
100
OFF
```

See also: [`voice`](lib-course.md#voice), [`kit`](lib-instrument.md#kit), [`fm_patch`](lib-fm.md#fm-patch).

## op

```text
op(p)
```

Returns the preset of one operator.

Table: Parameters of op

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | map | `name`, `cat`, and `op` with the settings that differ from `operator`. |

Returns: a map with `name`, `cat` and `op`.

```spl alone
use "presets"
let saw = op({name: "THICK SAW", cat: "OSC", op: {type: "OSC", wave: 2, unison: 5}})
say saw.op.unison
say saw.op.detune
```

```result
5
12
```

See also: [`operator`](lib-presets.md#operator), [`patch`](lib-presets.md#patch).

## entry

```text
entry(e)
```

Returns the entry in the library for a sound that is kept somewhere else, such as a program of NEURON or a General MIDI instrument.

Table: Parameters of entry

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The fields: `name` is needed. `cat` and `group` say where it stands, `about` describes it, and `ref` is its name or number in the place where it is kept. |

Returns: a map with those fields, where a missing one is an empty text.

```spl alone
use "presets"
say entry({name: "Glass choir", cat: "Voice", ref: 12})
```

```result
{name: "Glass choir", cat: "Voice", group: "", about: "", ref: 12}
```

See also: [`patch`](lib-presets.md#patch), [`kit`](lib-instrument.md#kit).

## pad

```text
pad(i)
```

Returns a plain pad of a kit.

Table: Parameters of pad

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The pad, from 0 for the kick to 7 for the bell. |

Returns: a voice with the name and the key of the pad and no filter.

```spl alone
use "presets"
say pad(0).name
say pad(4).choke
```

```result
KICK
1
```

See also: [`kit`](lib-instrument.md#kit), [`hat_choke`](lib-presets.md#hat-choke).

## hat_choke

```text
hat_choke(i)
```

Returns the choke group of a pad. The two hats share a group, so one stops the other.

Table: Parameters of hat_choke

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The pad, from 0 to 7. |

Returns: 1 for the pads 3 and 4, and 0 for the others.

```spl alone
use "presets"
say map(0..8, hat_choke)
```

```result
[0, 0, 0, 1, 1, 0, 0, 0]
```

See also: [`pad`](lib-presets.md#pad).

## kit

```text
kit(k)
```

Returns a drum kit preset with eight pads.

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | map | `name`, `cat`, and `kit`, a list of what differs on each pad. |

Returns: a map with `name`, `cat`, `pads` and `kit`.

```spl alone
use "presets"
let k = kit({name: "DRY", cat: "ROOM", kit: [{cut: 70}, {}, {cut: 90}]})
say k.pads
say k.kit[0].cut
```

```result
["KICK", "SNARE", "CLAP", "HAT", "OPEN HAT", "TOM", "RIM", "BELL"]
70
```

See also: [`pad`](lib-presets.md#pad), [`patch`](lib-presets.md#patch), [Drum kits](../drum-kits.md).

## fx

```text
fx(f)
```

Returns the preset of a send effect.

Table: Parameters of fx

| Parameter | Type | Description |
| --- | --- | --- |
| `f` | map | `name`, and `fx` with `type`, the four knobs `p`, the return `ret` and `sync`. |

Returns: a map. A plain one is Verblab with its first four knobs at 50 and its return at 70.

```spl alone
use "presets"
say fx({name: "LONG TAIL", fx: {p: [80, 50, 50, 50]}})
```

```result
{name: "LONG TAIL", fx: {type: "VERBLAB", p: [80, 50, 50, 50], ret: 70, sync: 0}}
```

See also: [`insert`](lib-presets.md#insert), [`chain`](lib-instrument.md#chain).

## insert

```text
insert(i)
```

Returns the preset of an insert effect.

Table: Parameters of insert

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | `name`, and `insert` with `type`, the four knobs `p`, `mix`, and `steps`, the steps of the bar on which it works. |

Returns: a map. A plain one is OFF, on all steps, with a mix of 100.

```spl alone
use "presets"
say insert({name: "LAST BEAT", insert: {type: "TRANCE GATE", steps: steps("............xxxx")}})
```

```result
{name: "LAST BEAT", insert: {type: "TRANCE GATE", p: [50, 50, 50, 50], steps: 61440, mix: 100}}
```

See also: [`steps`](lib-controls.md#steps), [`fx`](lib-presets.md#fx), [`insert.param`](cmd-insert.md#insert-param).

## steps

```text
steps(s)
```

Returns a line of sixteen steps as one number, for `insert`.

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The steps. `x` is on, and any other character is off, `X` too. |

Returns: a number in which the first step counts 1, the second 2, the third 4, and so on.

```spl alone
use "presets"
say steps("x.x.")
say steps("xxxxxxxxxxxxxxxx")
say steps("X...")
```

```result
5
65535
0
```

See also: [`insert`](lib-presets.md#insert).

## chain

```text
chain(c)
```

Returns a chain preset: a sound with its inserts, its sends and a phrase to hear it by.

Table: Parameters of chain

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | What differs from the plain one. It has `name`, `role`, `about`, `sound`, `inserts`, `width`, `sends`, `fx`, `bpm`, `len` and `notes`. |

Returns: a map.

```spl alone
use "presets"
say chain({name: "WIDE KEYS", role: "KEYS", width: 140, sends: [0, 20, 30]})
```

```result
{name: "WIDE KEYS", role: "KEYS", about: "", sound: {}, inserts: [], width: 140, sends: [0, 20, 30], fx: [none, none, none], fxOrder: [0, 1, 2], feeds: [0, 0, 0], bpm: 120, len: 64, notes: []}
```

See also: [`insert`](lib-presets.md#insert), [`fx`](lib-presets.md#fx), [`patch`](lib-presets.md#patch).

## mangles

```text
mangles(m)
```

Returns the preset of a mangle chain, with each mangle on.

Table: Parameters of mangles

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | `name`, `tracks` as `"MONO"`, `"POLY"`, `"DRUMS"` or `"ALL"`, and `mangles`, a list of maps with `type` and the settings `p`. |

Returns: a map.

```spl alone
use "presets"
say mangles({name: "CLIMB", tracks: "POLY", mangles: [{type: "ARP", p: {oct: 2}}]})
```

```result
{name: "CLIMB", tracks: "POLY", mangles: [{type: "ARP", on: 1, p: {oct: 2}}]}
```

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`chain`](lib-instrument.md#chain).

## groove

```text
groove(g)
```

Returns a groove preset: a bar of drums and a bar of bass, with a tempo and a swing.

Table: Parameters of groove

| Parameter | Type | Description |
| --- | --- | --- |
| `g` | map | `name`, `feel`, `bpm`, `swing`, and `drums` and `bass`, each with its `notes`. |

Returns: a map. A plain one has 120 BPM and a swing of 50, which is straight.

```spl alone
use "presets"
let g = groove({name: "HALF", bpm: 84, drums: {notes: lanes({K: "x.........x.....", S: "........X......."})}})
say g.bpm
say len(g.drums.notes)
```

```result
84
3
```

See also: [`lanes`](lib-presets.md#lanes), [`bass_line`](lib-presets.md#bass-line).

## lanes

```text
lanes(m)
```

Returns a bar of drums from lines of text.

Table: Parameters of lanes

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | A line for each pad by its letter: K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell. `X` is an accent, a dot a rest, and any other character a hit. Steps after the sixteenth are left out. |

Returns: a list of notes at the velocity 100, 80 for the closed hat and 120 for an accent.

```spl alone
use "presets"
track.select track=0
note.add notes=lanes({K: "x...x...x...x...", H: "..x...x...x...X."})
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 8
```

See also: [`groove`](lib-presets.md#groove), [`drum_grid`](lib-notes.md#drum-grid).

## bass_line

```text
bass_line(spec)
```

Returns a bar of bass from short lists.

Table: Parameters of bass_line

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` | list | The notes, each `[step, semitones above C2, length, slide, accent]`. The last three can be left out, and the length is then 1. A step above 15 is left out. |

Returns: a list of notes.

```spl alone
use "presets"
track.select track=1
note.add notes=bass_line([[0, 0], [4, 12, 2, 1, 1], [8, 7, 4]])
```

```result
song.tracks[1].patterns[0].notes length: was 0, now 3
```

See also: [`groove`](lib-presets.md#groove), [`bassline`](lib-songs.md#bassline).

## macro

```text
macro(v, loop, rel)
```

Returns a table for a chip sound, a row of values that plays step by step.

Table: Parameters of macro

| Parameter | Type | Description |
| --- | --- | --- |
| `v` | list | The values. |
| `loop` | number | The place to go back to, counted from 0, or -1 for no loop. |
| `rel` | number | The place to go to when the note ends, or -1 for none. |

Returns: a map.

```spl alone
use "presets"
say macro([15, 12, 8, 4, 0], -1, -1)
```

```result
{v: [15, 12, 8, 4, 0], loop: -1, rel: -1, mode: 0}
```

See also: [`chip_of`](lib-presets.md#chip-of), [Chip sounds and the music driver](../chips.md).

## chip_of

```text
chip_of(c)
```

Returns the chip settings of a sound.

Table: Parameters of chip_of

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | map | What differs from the plain one. The five tables are `arp`, `pitch`, `vol`, `duty` and `noise`, each from `macro`. |

Returns: a map.

```spl alone
use "presets"
let c = chip_of({vol: macro([15, 10, 5, 0], -1, -1)})
say c.vol.v
say c.arp.v
```

```result
[15, 10, 5, 0]
[]
```

See also: [`macro`](lib-presets.md#macro), [Chip sounds and the music driver](../chips.md).

## Related topics

- [The sound of a track](../sound.md)
- [Drum kits](../drum-kits.md)
- [The effects rack](../effects-rack.md)
