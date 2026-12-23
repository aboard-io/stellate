# The hundred library

<!-- reference -->

THE HUNDRED modules: the first of the West Coast modulars, from the middle of the 1960s, its panels numbered from 100 up. A.

```text
use "hundred"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of hundred

| Function | What it does |
| --- | --- |
| [`leave`](#leave) | A signal leaving the module as a control voltage, its jack NAME. |
| [`turns`](#turns) | A node's setting as a knob: START in its own numbers; UNIT, LOW and HIGH as the panel shows them. |
| [`clock140`](#clock140) | The 140 timing pulse generator: two pulses a beat at TEMPO, each high for LENGTH of the time to the next. |
| [`random165`](#random165) | The 165 random voltage source: at each pulse two new voltages, and white noise beside them. |
| [`oscillators158`](#oscillators158) | The 158 dual sine and sawtooth oscillator. |
| [`modulation111`](#modulation111) | The 111 dual modulator: in each half IN times BY times DEPTH. |
| [`envelope180`](#envelope180) | The 180 attack and decay generator: a pulse, and it goes up over ATTACK and down over DECAY, quick at first and slow at the end. |
| [`gate110`](#gate110) | The 110 dual voltage controlled gate: in each half a sound times what is at CV and at LEVEL. |
| [`mixer106`](#mixer106) | The 106 mixer: four sounds, each with its LEVEL and its place from left to right, and a MASTER over them all. |
| [`sequencer123`](#sequencer123) | The 123 sequential voltage source: eight stages, each with a knob in three rows, moved on by a pulse. |
| [`touch112`](#touch112) | The 112 touch controlled voltage source: twelve plates, a semitone apart from BASE up. |
| [`hundred`](#hundred) | THE HUNDRED CABINET, two rows: what makes and shapes a sound over what plays it. |
| [`played`](#played) | The cords most of its patches share: the clock moves the stages, each stage's pulse fires the envelope, row A is both oscillators' pitch, row B how loud each stage is, and the second oscillator bends the first by row C, as far as the envelope is up. |
| [`study`](#study) | A study of the old school, all in one word: S has tempo, base, ratio, wave, mod, attack, decay, random (as the panel shows them) and rows, three of eight: A in semitones, B and C from 0 to 100. |

## leave

```text
leave(m, part, src, name)
```

A signal leaving the module as a control voltage, its jack NAME.

Table: Parameters of leave

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `part` | string | The name of the new node inside the module. |
| `src` |  |  |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

## turns

```text
turns(id, param, start, unit, low, high)
```

A node's setting as a knob: START in its own numbers; UNIT, LOW and HIGH as the panel shows them.

Table: Parameters of turns

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | string | The id of the node. |
| `param` | string | The setting of the node, such as "v", "amt" or "hz". |
| `start` |  |  |
| `unit` |  |  |
| `low` | number | The lowest number that the knob shows. |
| `high` | number | The highest number that the knob shows. |

## clock140

```text
clock140(r, name)
```

Adds the module HUNDRED 140 CLOC. The 140 timing pulse generator: two pulses a beat at TEMPO, each high for LENGTH of the time to the next. RUN off, a touch gives one pulse and it stays high. PULSES gives every one, ODD and EVEN each other one. A pulse at RESET starts it over; TEMPO CV moves it in octaves. Jacks in: TEMPO CV, RESET. Out: PULSES, ODD, EVEN. Knobs: TEMPO, LENGTH, RUN.

Table: Parameters of clock140

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of clock140

| In the map | On the panel | Direction |
| --- | --- | --- |
| `cv` | TEMPO CV | In |
| `reset` | RESET | In |
| `pulses` | PULSES | Out |
| `odd` | ODD | Out |
| `even` | EVEN | Out |

Table: Knobs of clock140

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TEMPO | `tempo` `v` | 40 to 230 | 112 | 40 to 230 |
| RUN | `run` `b` | 0 to 1 | 1 | OFF, ON |
| LENGTH | `length` `v` | 0.05 to 0.95 | 0.5 | 5 to 95 % |

## random165

```text
random165(r, name)
```

Adds the module HUNDRED 165 RAND. The 165 random voltage source: at each pulse two new voltages, and white noise beside them. DRIFT is a small one, either side of nothing, for an oscillator that never quite settles; RANDOM goes from 0 up to RANGE. Jacks in: PULSE IN. Out: DRIFT, RANDOM, NOISE. Knobs: DRIFT (hundredths of a semitone), RANGE.

Table: Parameters of random165

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of random165

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pulsein` | PULSE IN | In |
| `noise` | NOISE | Out |
| `drift` | DRIFT | Out |
| `random` | RANDOM | Out |

Table: Knobs of random165

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DRIFT | `driftby` `amt` | 0 to 0.1 | 0.01 | 0 to 10 % |
| RANGE | `rangeby` `amt` | 0 to 1 | 0.5 | 0 to 100 % |

## oscillators158

```text
oscillators158(r, name)
```

Adds the module HUNDRED 158 OSCI. The 158 dual sine and sawtooth oscillator. Each at its FREQ times the plate that is touched; WAVE turns it from a sine to a sawtooth, and what comes in at FM bends it, through nothing and backwards. Jacks in: PITCH, WAVE and FM of A and B. Out: OUT A, OUT B. Knobs: FREQ A, WAVE A, FREQ B, WAVE B.

Table: Parameters of oscillators158

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of oscillators158

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pitcha` | PITCH A | In |
| `fma` | FM A | In |
| `wavea` | WAVE CV A | In |
| `outa` | OUT A | Out |
| `pitchb` | PITCH B | In |
| `fmb` | FM B | In |
| `waveb` | WAVE CV B | In |
| `outb` | OUT B | Out |

Table: Knobs of oscillators158

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| FREQ A | `osca` `hz` | 0.25 to 5.01 | 1 | 0.25 to 5.01 x |
| WAVE A | `wavea` `b` | 0 to 1 | 0.23 | 0 to 100 % |
| FREQ B | `oscb` `hz` | 0.25 to 5.01 | 1.5 | 0.25 to 5.01 x |
| WAVE B | `waveb` `b` | 0 to 1 | 0 | 0 to 100 % |

## modulation111

```text
modulation111(r, name)
```

Adds the module HUNDRED 111 MODU. The 111 dual modulator: in each half IN times BY times DEPTH. A sound by a voltage and it sets how far one oscillator bends another; two sounds and it is a ring modulator; two voltages and one shapes the other. With nothing at BY it is a level. Jacks in: IN 1, BY 1, IN 2, BY 2. Out: OUT 1, OUT 2. Knobs: DEPTH 1, DEPTH 2.

Table: Parameters of modulation111

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of modulation111

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `by1` | BY 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `by2` | BY 2 | In |
| `out2` | OUT 2 | Out |

Table: Knobs of modulation111

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| DEPTH 1 | `out1` `amt` | 0 to 1 | 1 | 0 to 100 % |
| DEPTH 2 | `out2` `amt` | 0 to 1 | 1 | 0 to 100 % |

## envelope180

```text
envelope180(r, name)
```

Adds the module HUNDRED 180 ENVE. The 180 attack and decay generator: a pulse, and it goes up over ATTACK and down over DECAY, quick at first and slow at the end. MODE is ONCE a pulse, CYCLE, again and again by itself, or HOLD, at the top while the pulse is. Jacks in: PULSE IN (the plate until another is cabled). Out: ENV, INVERT. Knobs: ATTACK, DECAY, MODE.

Table: Parameters of envelope180

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of envelope180

| In the map | On the panel | Direction |
| --- | --- | --- |
| `trig` | PULSE IN | In |
| `out` | ENV | Out |
| `inv` | INVERT | Out |

Table: Knobs of envelope180

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| MODE | `f` `mode` | 0 to 2 | 0 | 0 ONCE, 1 CYCLE, 2 HOLD |
| ATTACK | `f` `rise` | 0.001 to 0.24 | 0.008 | 0.001 to 0.24 s |
| DECAY | `f` `fall` | 0.04 to 0.95 | 0.38 | 0.04 to 0.95 s |

## gate110

```text
gate110(r, name)
```

Adds the module HUNDRED 110 GATE. The 110 dual voltage controlled gate: in each half a sound times what is at CV and at LEVEL. The second half takes the first's CV and LEVEL until it has cords of its own, so one envelope opens both. Jacks in: IN 1, CV 1, LEVEL 1, IN 2, CV 2, LEVEL 2. Out: OUT 1, OUT 2.

Table: Parameters of gate110

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of gate110

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` | IN 1 | In |
| `cv1` | CV 1 | In |
| `level1` | LEVEL 1 | In |
| `out1` | OUT 1 | Out |
| `in2` | IN 2 | In |
| `cv2` | CV 2 | In |
| `level2` | LEVEL 2 | In |
| `out2` | OUT 2 | Out |

## mixer106

```text
mixer106(r, name)
```

Adds the module HUNDRED 106 MIXE. The 106 mixer: four sounds, each with its LEVEL and its place from left to right, and a MASTER over them all. Jacks in: IN 1 to IN 4. Out: LEFT, RIGHT. Knobs: LEVEL 1 to LEVEL 4, PAN 1 to PAN 4, MASTER.

Table: Parameters of mixer106

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of mixer106

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in1` to `in4` | IN 1 to IN 4 | In |
| `left` | LEFT | Out |
| `right` | RIGHT | Out |

Table: Knobs of mixer106

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| MASTER | `master` `v` | 0 to 1 | 0.8 | 0 to 100 % |
| LEVEL 1 | `g1` `amt` | 0 to 1 | 0.8 | 0 to 100 % |
| PAN 1 | `p1` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 2 | `g2` `amt` | 0 to 1 | 0.8 | 0 to 100 % |
| PAN 2 | `p2` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 3 | `g3` `amt` | 0 to 1 | 0.8 | 0 to 100 % |
| PAN 3 | `p3` `pan` | -1 to 1 | 0 | -100 to 100 % |
| LEVEL 4 | `g4` `amt` | 0 to 1 | 0.8 | 0 to 100 % |
| PAN 4 | `p4` `pan` | -1 to 1 | 0 | -100 to 100 % |

## sequencer123

```text
sequencer123(r, name)
```

Adds the module HUNDRED 123 SEQU. The 123 sequential voltage source: eight stages, each with a knob in three rows, moved on by a pulse. A in semitones, for a PITCH; B and C from 0 to 1. STAGES is how many it goes round, RESET goes back to the first, and the pulse that moves it goes on out at PULSE OUT, so what it fires starts with the stage. Jacks in: PULSE IN, RESET. Out: ROW A, ROW B, ROW C, STAGE 1 to STAGE 8 (a gate while each plays), PULSE OUT. Knobs: STAGES, A1 to C8.

Table: Parameters of sequencer123

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of sequencer123

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pulsein` | PULSE IN | In |
| `reset` | RESET | In |
| `pulse` | PULSE IN | In |
| `stages[0]` to `stages[7]` | STAGE 1 to STAGE 8 | Out |
| `rowa` | ROW A | Out |
| `rowb` | ROW B | Out |
| `rowc` | ROW C | Out |

Table: Knobs of sequencer123

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| STAGES | `seq` `count` | 1 to 8 | 8 | 1 to 8 |
| A1 to A8 | `a` `v1` to `a` `v8` | 0 to 2 | 0 | 0 to 24 st |
| B1 to B8 | `b` `v1` to `b` `v8` | 0 to 1 | 0.5 | 0 to 100 % |
| C1 to C8 | `c` `v1` to `c` `v8` | 0 to 1 | 0.5 | 0 to 100 % |

## touch112

```text
touch112(r, name)
```

Adds the module HUNDRED 112 TOUC. The 112 touch controlled voltage source: twelve plates, a semitone apart from BASE up. The oscillators follow the plate that is touched. PRESSURE is how high on it the finger lies, and moves as the finger slides; PULSE is a short one as it is touched, GATE is up while it is. BASE is the page's: it is the note of the first plate, and what START holds. Jacks out: PRESSURE, PULSE, GATE. Knobs: BASE.

Table: Parameters of touch112

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of touch112

| In the map | On the panel | Direction |
| --- | --- | --- |
| `pressure` | PRESSURE | Out |
| `pulse` | PULSE | Out |
| `gate` | GATE | Out |

Table: Knobs of touch112

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BASE | `base` `v` | 28 to 72 | 48 | 28 to 72 |

## hundred

```text
hundred(r)
```

THE HUNDRED CABINET, two rows: what makes and shapes a sound over what plays it. Unpatched. Returns its modules' jacks.

Table: Parameters of hundred

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |

## played

```text
played(r, c)
```

The cords most of its patches share: the clock moves the stages, each stage's pulse fires the envelope, row A is both oscillators' pitch, row B how loud each stage is, and the second oscillator bends the first by row C, as far as the envelope is up.

Table: Parameters of played

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `c` |  |  |

## study

```text
study(r, c, s)
```

A study of the old school, all in one word: S has tempo, base, ratio, wave, mod, attack, decay, random (as the panel shows them) and rows, three of eight: A in semitones, B and C from 0 to 100.

Table: Parameters of study

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `c` |  |  |
| `s` |  |  |
