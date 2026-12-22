# The west200-control library

<!-- reference -->

THE WEST 200 modules that make voltages and time: the 281 quad function generator, the 280 envelope, the 208's.

```text
use "west200-control"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of west200-control

| Function | What it does |
| --- | --- |
| [`cvleave`](#cvleave) | A signal made a control voltage leaving the module (as west200's: here too, as this library is used on its own). |
| [`channel`](#channel) | A function generator, channel C of module M: fired by a pulse at its PULSE IN (cabled from the key's GATE, KEY), up over ATTACK seconds and down over DECAY. |
| [`functions281`](#functions281) | @module WEST 281 FUNCS The 281 quad function generator: four attack and decay generators, each fired by a pulse (the key until another is cabled). |
| [`envelope208`](#envelope208) | @module WEST 208 ENV 0.005 0.5 The 208's envelope generator: up over ATTACK, down over DECAY, fired by the key or a pulse. |
| [`envelope280`](#envelope280) | @module WEST 280 ENV 0.01 0.3 0.8 The 280 envelope generator: ATTACK, SUSTAIN and DECAY. |
| [`pulser208`](#pulser208) | @module WEST 208 PULSER 0.25 The 208's pulser: a pulse every PERIOD seconds while MODE is 1 (cycling), or one PERIOD after a pulse or the key fires it at MODE 0. |
| [`stepper`](#stepper) | A sequential voltage source of STAGES stages and ROWS rows in module M, moved on a stage by each pulse at PULSE IN and back to the first by a pulse at RESET. |
| [`seq245`](#seq245) | @module WEST 245 SEQ The 245 sequential voltage source: five stages, three rows of a knob a stage (A1 to C5, 0 to 1, or octaves into a PITCH). |
| [`seq246`](#seq246) | @module WEST 246 SEQ The 246 sequential voltage source: sixteen stages, two rows (A1 to B16), moved on by a pulse as the 245 is. |
| [`seq208`](#seq208) | @module WEST 208 SEQ The 208's sequential voltage source: five stages, two rows, moved on by a pulse (the 208's pulser). |
| [`processor257`](#processor257) | @module WEST 257 PROCESS The 257 dual voltage processor: in each half two inputs scaled (a negative SCALE turns one over), an OFFSET added, and the sum slewed (RISE and FALL seconds a unit). |
| [`cvmixer256`](#cvmixer256) | @module WEST 256 CV MIX The 256 control voltage mixer: four voltages, a level each, and an OFFSET, added. |

## cvleave

```text
cvleave(m, part, src, name)
```

A signal made a control voltage leaving the module (as west200's: here too, as this library is used on its own).

Table: Parameters of cvleave

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `src` |  |  |
| `name` |  |  |

## channel

```text
channel(m, c, key, mode, attack, decay, lead)
```

A function generator, channel C of module M: fired by a pulse at its PULSE IN (cabled from the key's GATE, KEY), up over ATTACK seconds and down over DECAY. MODE 0 transient (it runs once each pulse), 1 cycling (again and again, a low oscillator), 2 sustained (held at the top while the pulse is). OUT the voltage, PEAK a pulse as it reaches the top. LEAD: another channel's FUNC: with QUAD (0 or 1) at 1 this one is fired as that one is half way up, a quarter of a cycle behind it when they cycle together. Returns its nodes and jacks.

Table: Parameters of channel

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `c` |  |  |
| `key` |  |  |
| `mode` |  |  |
| `attack` |  |  |
| `decay` |  |  |
| `lead` |  |  |

## functions281

```text
functions281(r, name)
```

@module WEST 281 FUNCS The 281 quad function generator: four attack and decay generators, each fired by a pulse (the key until another is cabled). MODE 0 transient, 1 cycling, 2 sustained while the pulse is held. In pairs (1 and 2, 3 and 4) QUAD 2 and QUAD 4 at 1 fire the second as the first is half way up: cycling together, a quarter cycle apart. Jacks in: PULSE IN 1 to 4. Out: OUT 1 to 4 (0 to 1), PEAK 1 to 4 (a pulse at the top). Knobs: MODE, ATTACK and DECAY of each (seconds), QUAD 2, QUAD 4.

Table: Parameters of functions281

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## envelope208

```text
envelope208(r, name, attack, decay)
```

@module WEST 208 ENV 0.005 0.5 The 208's envelope generator: up over ATTACK, down over DECAY, fired by the key or a pulse. MODE 0 transient, 1 cycling, 2 sustained while the pulse is held. Jacks in: PULSE IN 1. Out: OUT 1, PEAK 1. Knobs: MODE 1, ATTACK 1, DECAY 1.

Table: Parameters of envelope208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `attack` |  |  |
| `decay` |  |  |

## envelope280

```text
envelope280(r, name, attack, sustain, decay)
```

@module WEST 280 ENV 0.01 0.3 0.8 The 280 envelope generator: ATTACK, SUSTAIN and DECAY. Up over ATTACK when a pulse comes, held at the top for as long as the pulse is and SUSTAIN seconds more, then down over DECAY. Fired by the key until another is cabled. Jacks in: PULSE IN. Out: OUT. Knobs: ATTACK, SUSTAIN, DECAY.

Table: Parameters of envelope280

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `attack` |  |  |
| `sustain` |  |  |
| `decay` |  |  |

## pulser208

```text
pulser208(r, name, period)
```

@module WEST 208 PULSER 0.25 The 208's pulser: a pulse every PERIOD seconds while MODE is 1 (cycling), or one PERIOD after a pulse or the key fires it at MODE 0. PULSE is the last tenth of each period, so a sequencer it moves plays its first stage first. RAMP falls across the period, 1 to 0. Jacks in: PULSE IN. Out: PULSE, RAMP. Knobs: MODE, PERIOD.

Table: Parameters of pulser208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `period` |  |  |

## stepper

```text
stepper(m, stages, rows)
```

A sequential voltage source of STAGES stages and ROWS rows in module M, moved on a stage by each pulse at PULSE IN and back to the first by a pulse at RESET. There is no counter block, and a voice refuses feedback, so the count is an oscillator's phase that moves only while a pulse does: each pulse is made a FUNC exactly 16 samples up and 16 down (its steps sixteenths, so they add up exactly), and that FUNC less 1 is the oscillator's FM, its frequency 0 between pulses. At 3000 / STAGES Hz the phase moves 1 / STAGES a pulse (a millionth more, so it always wraps). The stage, the phase times STAGES, is caught by a sample and hold once the pulse is past, then compared with each stage's place. Each row is a knob a stage, its voltage the knob of the stage that plays.

Table: Parameters of stepper

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `stages` |  |  |
| `rows` |  |  |

## seq245

```text
seq245(r, name)
```

@module WEST 245 SEQ The 245 sequential voltage source: five stages, three rows of a knob a stage (A1 to C5, 0 to 1, or octaves into a PITCH). Each pulse at PULSE IN moves it on a stage (a 281 cycling, a pulser), RESET back to the first, STAGES how many it goes round. Jacks in: PULSE IN, RESET. Out: ROW A, ROW B, ROW C, STAGE 1 to STAGE 5 (a gate while each plays), PULSE OUT. Knobs: STAGES, A1 to C5.

Table: Parameters of seq245

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## seq246

```text
seq246(r, name)
```

@module WEST 246 SEQ The 246 sequential voltage source: sixteen stages, two rows (A1 to B16), moved on by a pulse as the 245 is. Jacks in: PULSE IN, RESET. Out: ROW A, ROW B, STAGE 1 to STAGE 16, PULSE OUT. Knobs: STAGES, A1 to B16.

Table: Parameters of seq246

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## seq208

```text
seq208(r, name)
```

@module WEST 208 SEQ The 208's sequential voltage source: five stages, two rows, moved on by a pulse (the 208's pulser). Jacks in: PULSE IN, RESET. Out: ROW A, ROW B, STAGE 1 to STAGE 5, PULSE OUT. Knobs: STAGES, A1 to B5.

Table: Parameters of seq208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## processor257

```text
processor257(r, name)
```

@module WEST 257 PROCESS The 257 dual voltage processor: in each half two inputs scaled (a negative SCALE turns one over), an OFFSET added, and the sum slewed (RISE and FALL seconds a unit). OUT the voltage, INV it turned over (1 less it). Jacks in: IN 1A, IN 1B, IN 2A, IN 2B. Out: OUT 1, INV 1, OUT 2, INV 2. Knobs: SCALE 1A, SCALE 1B, OFFSET 1, RISE 1, FALL 1, and the same for 2.

Table: Parameters of processor257

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## cvmixer256

```text
cvmixer256(r, name)
```

@module WEST 256 CV MIX The 256 control voltage mixer: four voltages, a level each, and an OFFSET, added. Jacks in: IN 1 to IN 4. Out: OUT. Knobs: LEVEL 1 to LEVEL 4, OFFSET.

Table: Parameters of cvmixer256

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
