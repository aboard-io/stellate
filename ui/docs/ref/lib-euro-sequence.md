# The euro-sequence library

<!-- reference -->

The euro-sequence library holds clocks and sequencers. A clock is a gate, and every CLOCK input runs on the beat of the song until a cord takes its place.

```text
use "euro-sequence"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

Table: Functions of euro-sequence

| Function | What it does |
| --- | --- |
| [`clocks`](#clocks) | The song's beat as gates: BEATS is the length of one (a quarter: sixteenths). |
| [`sequencer8`](#sequencer8) | Eight steps: a pitch and a switch each. |
| [`notes`](#notes) | Sets the steps of a `sequencer8` from a list, and plays as many steps as the list has. |
| [`buttons`](#buttons) | Adds rows of switches on one clock to a module of your own, with a gate out for each row. |
| [`triggers8`](#triggers8) | Four rows of eight switches, a gate from each. |
| [`triggers16`](#triggers16) | Three rows of sixteen switches, a bar of sixteenths: a drum machine's buttons. |
| [`beats`](#beats) | Sets the switches of one row from a string. |
| [`spreadbeats`](#spreadbeats) | HITS gates spread as evenly as they can be over STEPS steps, from three in eight to seven in sixteen. |
| [`switch4`](#switch4) | Four in, one out: each CLOCK moves on to the next. |

## clocks

```text
clocks(r, name)
```

Adds the module CLOCK. The song's beat as gates: BEATS is the length of one (a quarter: sixteenths). Half as fast, a quarter, an eighth.

Table: Parameters of clocks

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of clocks

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | Out |
| `div2` | DIV 2 | Out |
| `div4` | DIV 4 | Out |
| `div8` | DIV 8 | Out |

Table: Knobs of clocks

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = clocks(r, "CLOCK")
let way = output2(r, "OUTPUT")
patch(m.clock, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## sequencer8

```text
sequencer8(r, name)
```

Adds the module SEQUENCER. Eight steps: a pitch and a switch each. CV is the step's pitch, GLIDE the same sloping to the next, GATE on while a step that is switched on starts. STEPS is how many it plays.

Table: Parameters of sequencer8

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of sequencer8

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `cv` | CV | Out |
| `glide` | GLIDE | Out |
| `gate` | GATE | Out |

Table: Knobs of sequencer8

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| STEPS | `seq` `stages` | 1 to 8 | 8 | 1 to 8 |
| CV 1 to CV 8 | `cv` `v1` to `cv` `v8` | -2 to 2 | 0 | -24 to 24 st |
| ON 1 to ON 8 | `on` `v1` to `on` `v8` | 0 to 1 | 1 | OFF, ON |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = sequencer8(r, "SEQUENCER")
let way = output2(r, "OUTPUT")
patch(m.cv, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## notes

```text
notes(name, values)
```

Sets the steps of a `sequencer8` from a list, and plays as many steps as the list has.

Table: Parameters of notes

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate of the sequencer. |
| `values` | list | Up to 8 pitches in semitones over the key. "-" switches a step off. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let s = sequencer8(r, "SEQ")
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
cords([[s.cv, osc.voct], [osc.saw, way.in1]])
notes("SEQ", [0, 3, 7, "-", 12, 7])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

See also: [`sequencer8`](lib-euro-sequence.md#sequencer8), [`beats`](lib-euro-sequence.md#beats).

## buttons

```text
buttons(m, rows, steps)
```

Adds rows of switches on one clock to a module of your own, with a gate out for each row.

Table: Parameters of buttons

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `rows` | list of strings | The name of each row, such as "A". |
| `steps` | whole number | How many switches a row has, up to 16. |

Returns: (map) The jacks `clock` and `reset`, and one for each row by its name in small letters.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let j = buttons(m, ["A", "B"], 8)
say keys(j)
```

```result
["clock", "reset", "a", "b"]
```

See also: [`triggers8`](lib-euro-sequence.md#triggers8), [`beats`](lib-euro-sequence.md#beats).

## triggers8

```text
triggers8(r, name)
```

Adds the module TRIGGERS. Four rows of eight switches, a gate from each.

Table: Parameters of triggers8

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of triggers8

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `a` | A | Out |
| `b` | B | Out |
| `c` | C | Out |
| `d` | D | Out |

Table: Knobs of triggers8

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| A 1 to A 8 | `a` `v1` to `a` `v8` | 0 to 1 | 0 | OFF, ON |
| B 1 to B 8 | `b` `v1` to `b` `v8` | 0 to 1 | 0 | OFF, ON |
| C 1 to C 8 | `c` `v1` to `c` `v8` | 0 to 1 | 0 | OFF, ON |
| D 1 to D 8 | `d` `v1` to `d` `v8` | 0 to 1 | 0 | OFF, ON |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let t = triggers8(r, "TRIGGERS")
let k = kick(r, "KICK")
let s = snare(r, "SNARE")
let x = mixer4(r, "MIXER")
let way = output2(r, "OUTPUT")
cords([[t.a, k.trig], [t.b, s.trig], [k.out, x.in1], [s.out, x.in2], [x.out, way.in1]])
beats("TRIGGERS", "a", "x...x...")
beats("TRIGGERS", "b", "..x...x.")
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## triggers16

```text
triggers16(r, name)
```

Adds the module BIG TRIGGERS. Three rows of sixteen switches, a bar of sixteenths: a drum machine's buttons.

Table: Parameters of triggers16

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of triggers16

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `a` | A | Out |
| `b` | B | Out |
| `c` | C | Out |

Table: Knobs of triggers16

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| A 1 to A 16 | `a` `v1` to `a` `v16` | 0 to 1 | 0 | OFF, ON |
| B 1 to B 16 | `b` `v1` to `b` `v16` | 0 to 1 | 0 | OFF, ON |
| C 1 to C 16 | `c` `v1` to `c` `v16` | 0 to 1 | 0 | OFF, ON |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let t = triggers16(r, "TRIGGERS")
let h = hats(r, "HATS")
let way = output2(r, "OUTPUT")
cords([[t.a, h.shut], [t.b, h.open], [h.out, way.in1]])
beats("TRIGGERS", "a", "x.x.x...x.x.x...")
beats("TRIGGERS", "b", "......x.......x.")
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## beats

```text
beats(name, l, text)
```

Sets the switches of one row from a string.

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name on the faceplate. |
| `l` | string | The row, "a" to "d". |
| `text` | string | A letter for each step. `x` is on, and anything else is off. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let t = triggers8(r, "TRIGGERS")
let k = kick(r, "KICK")
let way = output2(r, "OUTPUT")
cords([[t.a, k.trig], [k.out, way.in1]])
beats("TRIGGERS", "a", "x..x..x.")
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

See also: [`triggers8`](lib-euro-sequence.md#triggers8), [`triggers16`](lib-euro-sequence.md#triggers16).

## spreadbeats

```text
spreadbeats(r, name)
```

Adds the module SPREAD BEATS. HITS gates spread as evenly as they can be over STEPS steps, from three in eight to seven in sixteen. TURN starts the pattern later. REST is every step that has no hit.

Table: Parameters of spreadbeats

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of spreadbeats

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `hits` | HITS | Out |
| `rest` | REST | Out |

Table: Knobs of spreadbeats

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| STEPS | `seq` `stages` | 1 to 16 | 8 | 1 to 16 |
| HITS | `hits` `v` | 0 to 16 | 3 | 0 to 16 |
| OF | `of` `v` | 1 to 16 | 8 | 1 to 16 |
| TURN | `turn` `v` | 0 to 15 | 0 | 0 to 15 |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let s = spreadbeats(r, "SPREAD")
let k = kick(r, "KICK")
let way = output2(r, "OUTPUT")
cords([[s.hits, k.trig], [k.out, way.in1]])
turn("SPREAD", "hits", "v", 5)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## switch4

```text
switch4(r, name)
```

Adds the module SWITCH. Four in, one out: each CLOCK moves on to the next. STEPS is how many it goes through.

Table: Parameters of switch4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of switch4

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `in1` to `in4` | IN 1 to IN 4 | In |
| `out` | OUT | Out |

Table: Knobs of switch4

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 1 | 0.125 to 4 beat |
| STEPS | `seq` `stages` | 1 to 4 | 4 | 1 to 4 |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let s = switch4(r, "SWITCH")
let way = output2(r, "OUTPUT")
cords([[osc.saw, s.in1], [osc.pulse, s.in2], [osc.tri, s.in3], [osc.sine, s.in4], [s.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 3 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Rhythm from numbers](../rhythm.md)
