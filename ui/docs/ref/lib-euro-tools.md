# The euro-tools library

<!-- reference -->

The euro-tools library holds the modules that choose, count and compare: switches, dividers, gates, and slow waves in step.

```text
use "euro-tools"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that. The first functions here are for making a module of your own.

Table: Functions of euro-tools

| Function | What it does |
| --- | --- |
| [`ctl`](#ctl) | Turns a signal into a control, so that it can go into an input that takes controls. |
| [`steady`](#steady) | Adds a number that stays as it is and has no knob. |
| [`normal`](#normal) | Adds an input that already has a signal in it. |
| [`count`](#count) | Adds a knob that turns in whole numbers. |
| [`blip`](#blip) | Adds a pulse of a few milliseconds each time a gate rises. |
| [`of1`](#of1) | Adds a formula with one signal wired into it. |
| [`of2`](#of2) | Adds a formula with two signals wired into it. |
| [`addressed`](#addressed) | Adds what chooses one place out of several: the knobs PLACE and STEPS, and the inputs PLACE CV, CLOCK and RESET. |
| [`manytoone`](#manytoone) | Eight in, one out. |
| [`onetomany`](#onetomany) | One in, eight out: what comes in goes to the one that PLACE, its CV and the CLOCK say. |
| [`handdown`](#handdown) | A voltage passed along a line. |
| [`director`](#director) | Eight steps played any way: FORWARD, BACK, SWING (there and back), RANDOM, or where PLACE CV says. |
| [`chordfinder`](#chordfinder) | The nearest note of a GRID: the song's scale, octaves, fifths, a chord or a scale on ROOT, which counts from the key played. |
| [`ratchet`](#ratchet) | The song's beat, each split into TIMES: a roll. |
| [`divider`](#divider) | Any clock, divided four ways at once: DOUBLES 2 4 8 16, PRIMES 3 5 7 11, or COUNT 3 4 5 6. |
| [`gatetools`](#gatetools) | What can be made of a gate. |
| [`mostleast`](#mostleast) | Four signals: MOST is always the largest of them, LEAST the smallest, MIDDLE what is halfway between those two. |
| [`cvenvelope`](#cvenvelope) | Attack, decay, sustain and release, each with an input: the times in octaves, the sustain added. |
| [`quarters`](#quarters) | One slow wave at four places, a quarter of a cycle apart: OUT 1 to OUT 4, what goes round a circle. |
| [`latelfo`](#latelfo) | Vibrato as a player does it: nothing for WAIT, then it comes in over FADE. |

## ctl

```text
ctl(m, part, from)
```

Turns a signal into a control, so that it can go into an input that takes controls.

Table: Parameters of ctl

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `from` | string | The id of the node to read. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let w = node(m, "w", "SINE", {}, {}, {})
say ctl(m, "c", w)
```

```result
mine.c
```

See also: [`CONTROL`](words-dsp.md#control), [`octin`](lib-euro.md#octin).

## steady

```text
steady(m, part, v)
```

Adds a number that stays as it is and has no knob.

Table: Parameters of steady

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `v` | number | The number. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
say steady(m, "half", 0.5)
```

```result
mine.half
```

See also: [`pot`](lib-euro.md#pot).

## normal

```text
normal(m, part, label, from)
```

Adds an input that already has a signal in it. A cord takes the place of that signal.

Table: Parameters of normal

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `label` | string | The name on the jack. |
| `from` | string | The id of the node to read. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let n = node(m, "n", "NOISE", {}, {}, {})
let i = normal(m, "in", "IN", n)
say jack(i, 0)
```

```result
{id: "mine.in", port: 0}
```

See also: [`gatein`](lib-matrix.md#gatein), [`clockin`](lib-euro.md#clockin).

## count

```text
count(m, part, label, start, low, high)
```

Adds a knob that turns in whole numbers.

Table: Parameters of count

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `label` | string | The name on the panel. |
| `start` | whole number | Where the knob stands at first. |
| `low` | number | The lowest number that the knob shows. |
| `high` | number | The highest number that the knob shows. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
say count(m, "steps", "STEPS", 8, 1, 16)
```

```result
mine.steps
```

See also: [`pot`](lib-euro.md#pot).

## blip

```text
blip(m, part, gate, label)
```

Adds a pulse of a few milliseconds each time a gate rises.

Table: Parameters of blip

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `gate` | string | The id of the node that the gate comes from. |
| `label` | string | The name on the jack of its output. An empty string leaves the jack out. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let g = gatein(m, "g", "GATE")
say blip(m, "up", g, "UP")
```

```result
mine.up
```

See also: [`gatetools`](lib-euro-tools.md#gatetools).

## of1

```text
of1(m, part, f, from)
```

Adds a formula with one signal wired into it.

Table: Parameters of of1

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `f` | string | The formula. `A` is the signal. |
| `from` | string | The id of the node to read. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let g = gatein(m, "g", "GATE")
say of1(m, "no", "1 - A", g)
```

```result
mine.no
```

See also: [`of2`](lib-euro-tools.md#of2), [`formula`](lib-racks.md#formula).

## of2

```text
of2(m, part, f, a, b)
```

Adds a formula with two signals wired into it.

Table: Parameters of of2

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `f` | string | The formula. `A` and `B` are the signals. |
| `a` | string | The id of the node that is `A`. |
| `b` | string | The id of the node that is `B`. |

Returns: (string) The id of the node.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let a = pot(m, "a", "A", 0.5, "", 0, 1)
let b = pot(m, "b", "B", 0.2, "", 0, 1)
say of2(m, "less", "max(A - B, 0)", a, b)
```

```result
mine.less
```

See also: [`of1`](lib-euro-tools.md#of1), [`formula`](lib-racks.md#formula).

## addressed

```text
addressed(m, most)
```

Adds what chooses one place out of several: the knobs PLACE and STEPS, and the inputs PLACE CV, CLOCK and RESET.

Table: Parameters of addressed

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `most` | whole number | How many places there are. |

Returns: (map) `at`, the node that gives the place counted from 0, and the jacks `cv`, `clock` and `reset`.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = unit(r, "MINE", "UTILITY", 25, 10, 10, "")
let a = addressed(m, 8)
say keys(a)
```

```result
["at", "cv", "clock", "reset"]
```

See also: [`manytoone`](lib-euro-tools.md#manytoone), [`onetomany`](lib-euro-tools.md#onetomany).

## manytoone

```text
manytoone(r, name)
```

Adds the module MANY TO ONE. Eight in, one out. PLACE says which is heard, PLACE CV moves it, and each CLOCK goes on to the next, round STEPS of them. GATE 1 to 8 are up while theirs is the one.

Table: Parameters of manytoone

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of manytoone

| In the map | On the panel | Direction |
| --- | --- | --- |
| `cv` | PLACE CV | In |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `gate1` | GATE 1 | Out |
| `in1` | IN 1 | In |
| `gate2` | GATE 2 | Out |
| `in2` | IN 2 | In |
| `gate3` | GATE 3 | Out |
| `in3` | IN 3 | In |
| `gate4` | GATE 4 | Out |
| `in4` | IN 4 | In |
| `gate5` | GATE 5 | Out |
| `in5` | IN 5 | In |
| `gate6` | GATE 6 | Out |
| `in6` | IN 6 | In |
| `gate7` | GATE 7 | Out |
| `in7` | IN 7 | In |
| `gate8` | GATE 8 | Out |
| `in8` | IN 8 | In |
| `out` | OUT | Out |

Table: Knobs of manytoone

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| PLACE | `place` `v` | 1 to 8 | 1 | 1 to 8 |
| STEPS | `steps` `v` | 2 to 8 | 8 | 2 to 8 |
| CV AMT | `cv` `amt` | -1 to 1 | 1 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let s = manytoone(r, "MANY TO ONE")
let c = clocks(r, "CLOCK")
let way = output2(r, "OUTPUT")
cords([[osc.saw, s.in1], [osc.pulse, s.in2], [osc.tri, s.in3], [c.clock, s.clock], [s.out, way.in1]])
turn("MANY TO ONE", "steps", "v", 3)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## onetomany

```text
onetomany(r, name)
```

Adds the module ONE TO MANY. One in, eight out: what comes in goes to the one that PLACE, its CV and the CLOCK say. The others are silent.

Table: Parameters of onetomany

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of onetomany

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `cv` | PLACE CV | In |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `out1` to `out8` | OUT 1 to OUT 8 | Out |

Table: Knobs of onetomany

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| PLACE | `place` `v` | 1 to 8 | 1 | 1 to 8 |
| STEPS | `steps` `v` | 2 to 8 | 8 | 2 to 8 |
| CV AMT | `cv` `amt` | -1 to 1 | 1 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let s = onetomany(r, "ONE TO MANY")
let c = clocks(r, "CLOCK")
let way = output2(r, "OUTPUT")
cords([[osc.saw, s.input], [c.clock, s.clock], [s.out1, way.in1], [s.out2, way.in2]])
turn("ONE TO MANY", "steps", "v", 2)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## handdown

```text
handdown(r, name)
```

Adds the module HAND DOWN. A voltage passed along a line. At each CLOCK, OUT 1 takes what is at IN, OUT 2 what OUT 1 had, and so on to OUT 4. One tune in, a canon out. MOVE shifts each.

Table: Parameters of handdown

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of handdown

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `clock` | CLOCK | In |
| `out1` to `out4` | OUT 1 to OUT 4 | Out |

Table: Knobs of handdown

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.5 | 0.125 to 4 beat |
| MOVE 1 to MOVE 4 | `v1` `v` to `v4` `v` | -2 to 2 | 0 | -24 to 24 st |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let s = sequencer8(r, "SEQ")
let h = handdown(r, "HAND DOWN")
let osc = oscillator(r, "OSC", 1)
let way = output2(r, "OUTPUT")
cords([[s.cv, h.input], [h.out2, osc.voct], [osc.saw, way.in1]])
notes("SEQ", [0, 3, 7, 10])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## director

```text
director(r, name)
```

Adds the module DIRECTOR. Eight steps played any way: FORWARD, BACK, SWING (there and back), RANDOM, or where PLACE CV says. FIRST and LAST are the stretch it plays. CV is the step's pitch, GATE its switch; START comes up on the first.

Table: Parameters of director

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of director

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `place` | PLACE CV | In |
| `cv` | CV | Out |
| `gate` | GATE | Out |
| `start` | START | Out |

Table: Knobs of director

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| WAY | `way` `v` | 0 to 4 | 0 | 0 FORWARD, 1 BACK, 2 SWING, 3 RANDOM, 4 CV |
| FIRST | `first` `v` | 1 to 8 | 1 | 1 to 8 |
| LAST | `last` `v` | 1 to 8 | 8 | 1 to 8 |
| CV 1 to CV 8 | `cv` `v1` to `cv` `v8` | -2 to 2 | 0 | -24 to 24 st |
| ON 1 to ON 8 | `on` `v1` to `on` `v8` | 0 to 1 | 1 | OFF, ON |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = director(r, "DIRECTOR")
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

## chordfinder

```text
chordfinder(r, name)
```

Adds the module CHORD FINDER. The nearest note of a GRID: the song's scale, octaves, fifths, a chord or a scale on ROOT, which counts from the key played. OUT follows IN. HELD moves at CLOCK alone. DICE is a new note of the grid at each one, over REACH. NEW is a pulse when OUT changes.

Table: Parameters of chordfinder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of chordfinder

| In the map | On the panel | Direction |
| --- | --- | --- |
| `input` | IN | In |
| `clock` | CLOCK | In |
| `move` | MOVE CV | In |
| `out` | OUT | Out |
| `held` | HELD | Out |
| `dice` | DICE | Out |
| `new` | NEW | Out |

Table: Knobs of chordfinder

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| GRID | `q` `grid` | 0 to 7 | 0 | 0 SONG, 1 OCTAVE, 2 FIFTH, 3 MAJ TRI, 4 MIN TRI, 5 MAJOR, 6 MINOR, 7 ALL |
| DICE GRID | `q2` `grid` | 0 to 7 | 0 | 0 SONG, 1 OCTAVE, 2 FIFTH, 3 MAJ TRI, 4 MIN TRI, 5 MAJOR, 6 MINOR, 7 ALL |
| ROOT | `root` `v` | -1 to 1 | 0 | -12 to 12 st |
| REACH | `reach` `v` | 0 to 5 | 1 | 0 to 5 oct |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = chordfinder(r, "CHORD FINDER")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.input)
patch(m.out, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## ratchet

```text
ratchet(r, name)
```

Adds the module RATCHET. The song's beat, each split into TIMES: a roll. TIMES CV adds up to eight, read as the beat starts, so none is cut. ODDS is how often a beat is split at all. WIDTH is how much of each is up. BEAT is the beat itself.

Table: Parameters of ratchet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of ratchet

| In the map | On the panel | Direction |
| --- | --- | --- |
| `times` | TIMES CV | In |
| `out` | OUT | Out |
| `beat` | BEAT | Out |

Table: Knobs of ratchet

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.5 | 0.125 to 4 beat |
| TIMES | `times` `v` | 1 to 8 | 3 | 1 to 8 |
| ODDS | `odds` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| WIDTH | `width` `v` | 0.05 to 0.95 | 0.5 | 5 to 95 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let t = ratchet(r, "RATCHET")
let h = hats(r, "HATS")
let way = output2(r, "OUTPUT")
cords([[t.out, h.shut], [h.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## divider

```text
divider(r, name)
```

Adds the module DIVIDER. Any clock, divided four ways at once: DOUBLES 2 4 8 16, PRIMES 3 5 7 11, or COUNT 3 4 5 6. FORM: a LONG gate, the whole of its first clock, or as SHORT as the clock's own.

Table: Parameters of divider

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of divider

| In the map | On the panel | Direction |
| --- | --- | --- |
| `clock` | CLOCK | In |
| `reset` | RESET | In |
| `out1` to `out4` | OUT 1 to OUT 4 | Out |

Table: Knobs of divider

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BEATS | `beat` `beats` | 0.125 to 4 | 0.25 | 0.125 to 4 beat |
| BY | `by` `v` | 0 to 2 | 0 | 0 DOUBLES, 1 PRIMES, 2 COUNT |
| FORM | `form` `v` | 0 to 1 | 0 | 0 LONG, 1 SHORT |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let d = divider(r, "DIVIDER")
let k = kick(r, "KICK")
let way = output2(r, "OUTPUT")
cords([[d.out2, k.trig], [k.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## gatetools

```text
gatetools(r, name)
```

Adds the module GATE TOOLS. What can be made of a gate. UP and DOWN: a pulse as A rises, as it falls. TOGGLE changes over at each rise of A. LATCH is set by A and cleared by B. LATE: DELAY after A rises, a gate LENGTH long. OVER is up while A is more than LEVEL, and does not chatter within GAP of it.

Table: Parameters of gatetools

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of gatetools

| In the map | On the panel | Direction |
| --- | --- | --- |
| `a` | A | In |
| `b` | B | In |
| `up` | UP | Out |
| `down` | DOWN | Out |
| `toggle` | TOGGLE | Out |
| `latch` | LATCH | Out |
| `late` | LATE | Out |
| `over` | OVER | Out |

Table: Knobs of gatetools

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DELAY | `delay` `v` | 2 to 5000 | 200 | 2 to 5000 ms |
| LENGTH | `length` `v` | 2 to 5000 | 100 | 2 to 5000 ms |
| LEVEL | `level` `v` | -1 to 1 | 0.5 | -100 to 100 % |
| GAP | `gap` `v` | 0 to 0.5 | 0.1 | 0 to 50 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = gatetools(r, "GATE TOOLS")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.a)
patch(m.up, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## mostleast

```text
mostleast(r, name)
```

Adds the module MOST AND LEAST. Four signals: MOST is always the largest of them, LEAST the smallest, MIDDLE what is halfway between those two. An input with no cord has what is in the one before it.

Table: Parameters of mostleast

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of mostleast

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` to `in4` | IN 1 to IN 4 | In |
| `most` | MOST | Out |
| `least` | LEAST | Out |
| `middle` | MIDDLE | Out |

Table: Knobs of mostleast

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| AMOUNT 1 to AMOUNT 4 | `a1` `amt` to `a4` `amt` | -1 to 1 | 1 | -100 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let m = mostleast(r, "MOST AND LEAST")
let way = output2(r, "OUTPUT")
patch(slow.sine, m.in1)
patch(m.most, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## cvenvelope

```text
cvenvelope(r, name)
```

Adds the module CV ENVELOPE. Attack, decay, sustain and release, each with an input: the times in octaves, the sustain added. TIME CV moves all three times. AGAIN starts it over with the gate still up. PEAK comes up when the attack is done.

Table: Parameters of cvenvelope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of cvenvelope

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate` | GATE | In |
| `again` | AGAIN | In |
| `time` | TIME CV | In |
| `acv` | ATT CV | In |
| `dcv` | DEC CV | In |
| `rcv` | REL CV | In |
| `scv` | SUS CV | In |
| `out` | OUT | Out |
| `inv` | INV | Out |
| `peak` | PEAK | Out |

Table: Knobs of cvenvelope

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| ATTACK | `a` `v` | 1 to 10000 | 3 | 1 to 10000 ms |
| DECAY | `d` `v` | 1 to 10000 | 400 | 1 to 10000 ms |
| RELEASE | `r` `v` | 1 to 10000 | 250 | 1 to 10000 ms |
| SUSTAIN | `s` `v` | 0 to 1 | 0.6 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = cvenvelope(r, "CV ENVELOPE")
let way = output2(r, "OUTPUT")
patch(m.out, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## quarters

```text
quarters(r, name)
```

Adds the module QUARTERS. One slow wave at four places, a quarter of a cycle apart: OUT 1 to OUT 4, what goes round a circle. With KEYS on it is in tune, and with TUNE an oscillator. RATE CV moves it in octaves.

Table: Parameters of quarters

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of quarters

| In the map | On the panel | Direction |
| --- | --- | --- |
| `ratecv` | RATE CV | In |
| `out1` to `out4` | OUT 1 to OUT 4 | Out |

Table: Knobs of quarters

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `tune` `v` | 0.0625 to 16 | 1 | 0.0625 to 16 x |
| RATE | `rate` `hz` | 0.02 to 5000 | 0.25 | 0.02 to 5000 Hz |
| KEYS | `keys` `v` | 0 to 1 | 0 | OFF, ON |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = quarters(r, "QUARTERS")
let way = output2(r, "OUTPUT")
patch(m.out1, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## latelfo

```text
latelfo(r, name)
```

Adds the module LATE LFO. Vibrato as a player does it: nothing for WAIT, then it comes in over FADE. The key starts it until a cord is in GATE. DEPTH is how far it goes, an octave at 100%.

Table: Parameters of latelfo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of latelfo

| In the map | On the panel | Direction |
| --- | --- | --- |
| `gate` | GATE | In |
| `ratecv` | RATE CV | In |
| `fade` | FADE | Out |
| `sine` | SINE | Out |
| `tri` | TRI | Out |

Table: Knobs of latelfo

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| RATE | `hz` `hz` | 0.05 to 50 | 5.5 | 0.05 to 50 Hz |
| WAIT | `wait` `v` | 1 to 5000 | 300 | 1 to 5000 ms |
| FADE | `fade` `v` | 1 to 10000 | 500 | 1 to 10000 ms |
| DEPTH | `depth` `v` | 0 to 1 | 0.03 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select t=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let m = latelfo(r, "LATE LFO")
let way = output2(r, "OUTPUT")
patch(m.sine, osc.voct)
patch(osc.saw, way.in1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Rhythm from numbers](../rhythm.md)
