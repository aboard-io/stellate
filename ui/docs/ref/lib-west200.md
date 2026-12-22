# The west200 library

<!-- reference -->

THE WEST 200 modules: the cream-panelled modular of 1970 onwards from the West Coast school, its numbered panels a.

```text
use "west200"
```

It brings in [`west`](lib-west.md), [`west200-shapers`](lib-west200-shapers.md), [`west200-control`](lib-west200-control.md), [`west200-generators`](lib-west200-generators.md), and their functions work too.

Table: Functions of west200

| Function | What it does |
| --- | --- |
| [`cvout`](#cvout) | A signal made a control voltage leaving the module: SRC's output PORT read as a control, its jack NAME. |
| [`cvknob`](#cvknob) | A control voltage in, added to a knob: a jack NAME (CONTROL) and a knob KNOB at VALUE (C+), the sum a control. |
| [`osc258`](#osc258) | @module WEST 258 DUAL The 258 dual oscillator: two oscillators at FREQ A and FREQ B times the key. |
| [`complexbody`](#complexbody) | The complex oscillator's insides, in module M: the 259's and the 208's. |
| [`complex259`](#complex259) | @module WEST 259 COMPLEX The 259 complex waveform generator: a modulation oscillator at MOD FREQ times the key pushes the principal one's frequency through zero (FM INDEX) and its level (AM INDEX). |
| [`complex208`](#complex208) | @module WEST 208 COMPLEX The 208's complex oscillator, the suitcase instrument's voice: the 259's two oscillators and its timbre section on one panel. |
| [`uncertainty266`](#uncertainty266) | @module WEST 266 RANDOM The 266 source of uncertainty. |
| [`keys218`](#keys218) | @module WEST 218 KEYS The 218 touch keyboard as a source of three voltages. |

## cvout

```text
cvout(m, part, src, port, name)
```

A signal made a control voltage leaving the module: SRC's output PORT read as a control, its jack NAME.

Table: Parameters of cvout

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `src` |  |  |
| `port` |  |  |
| `name` |  |  |

## cvknob

```text
cvknob(m, part, name, knob, value)
```

A control voltage in, added to a knob: a jack NAME (CONTROL) and a knob KNOB at VALUE (C+), the sum a control.

Table: Parameters of cvknob

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `name` |  |  |
| `knob` |  |  |
| `value` |  |  |

## osc258

```text
osc258(r, name)
```

@module WEST 258 DUAL The 258 dual oscillator: two oscillators at FREQ A and FREQ B times the key. A's SHAPE turns its wave from a sine to a sawtooth, B's from a sine to a square. Jacks in: PITCH A, PITCH B (octaves), FM A, FM B (through zero), SHAPE A, SHAPE B (added to the knobs). Out: OUT A, OUT B. Knobs: FREQ A, FREQ B, SHAPE A, SHAPE B.

Table: Parameters of osc258

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## complexbody

```text
complexbody(m)
```

The complex oscillator's insides, in module M: the 259's and the 208's.

Table: Parameters of complexbody

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## complex259

```text
complex259(r, name)
```

@module WEST 259 COMPLEX The 259 complex waveform generator: a modulation oscillator at MOD FREQ times the key pushes the principal one's frequency through zero (FM INDEX) and its level (AM INDEX). The principal's sine is folded by the timbre section: TIMBRE how far, SYMMETRY which way it leans, ORDER folding the fold again. Jacks in: PITCH (both, octaves), FM CV, AM CV, TIMBRE CV, SYM CV. Out: FINAL (folded), SINE, MOD SAW, MOD SQR, MOD TRI. Knobs: MOD FREQ, FM INDEX, FREQ, AM INDEX, TIMBRE, SYMMETRY, ORDER, DRIFT (cents, 0.7 as made: how far the principal wanders, as an old one does).

Table: Parameters of complex259

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## complex208

```text
complex208(r, name)
```

@module WEST 208 COMPLEX The 208's complex oscillator, the suitcase instrument's voice: the 259's two oscillators and its timbre section on one panel. Jacks and knobs as the 259's.

Table: Parameters of complex208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## uncertainty266

```text
uncertainty266(r, name)
```

@module WEST 266 RANDOM The 266 source of uncertainty. NOISE, white. FLUCT 1 and FLUCT 2 wander smoothly, a new aim RATE 1 and RATE 2 times a second. At each pulse (its own CLOCK, or PULSE IN): STORED, a new random level spread by SPREAD (0 all at the middle, 1 anywhere); QUANTISED, one of STATES levels; HELD, SAMPLE IN as it was (FLUCT 1 at first). Each control voltage stays 0 to 1. Jacks in: PULSE IN, SAMPLE IN. Out: NOISE, FLUCT 1, FLUCT 2, STORED, QUANTISED, HELD, PULSE OUT. Knobs: LEVEL, RATE 1, RATE 2, CLOCK (Hz), SPREAD, STATES.

Table: Parameters of uncertainty266

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## keys218

```text
keys218(r, name)
```

@module WEST 218 KEYS The 218 touch keyboard as a source of three voltages. The oscillators follow the key already, so PITCH carries TRANSPOSE (octaves); PRESSURE is how hard the key was struck, held while it is down; PULSE fires as it is touched, a few ms long; GATE is held while it is. Jacks: PITCH, PRESSURE, PULSE, GATE. Knobs: TRANSPOSE.

Table: Parameters of keys218

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
