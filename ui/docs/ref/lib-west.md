# The west library

<!-- reference -->

WEST COAST modules: the other school of the 1960s. No bright wave carved down by a filter: a simple wave made.

```text
use "west"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of west

| Function | What it does |
| --- | --- |
| [`complexosc`](#complexosc) | @module COMPLEX OSC The complex oscillator: a modulation oscillator (MOD RATIO times the key) pushes the principal oscillator's pitch through zero, INDEX deep, and its triangle is folded by TIMBRE. |
| [`gate`](#gate) | @module LOW PASS GATE The vactrol gate: a CV opens a filter and the level together and lets go slowly. |
| [`function`](#function) | @module FUNCTION 2 400 A function generator: fired by the key or by TRIG, it rises over RISE ms and falls over FALL ms. |
| [`uncertainty`](#uncertainty) | @module UNCERTAINTY 6 The source of uncertainty: NOISE, a SMOOTH random voltage that wanders, and a STEPPED one that jumps RATE times a second. |
| [`wavefolder`](#wavefolder) | @module WAVEFOLDER A folder on its own, for any signal: past 1 the peaks turn back, a new harmonic each turn. |
| [`balanced`](#balanced) | @module BALANCED MOD The balanced modulator: carrier times signal, so only their sum and difference are heard. |
| [`mix3`](#mix3) | @module MIXER Three signals, a level each: the preset mixer that ends most West Coast patches. |

## complexosc

```text
complexosc(r, name)
```

@module COMPLEX OSC The complex oscillator: a modulation oscillator (MOD RATIO times the key) pushes the principal oscillator's pitch through zero, INDEX deep, and its triangle is folded by TIMBRE. Jacks in: INDEX (more FM), TIMBRE (more fold), PITCH (octaves). Out: FINAL (folded), SINE (the principal, round), MOD (the modulator alone). Knobs: MOD RATIO, INDEX, TIMBRE, SYMMETRY.

Table: Parameters of complexosc

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## gate

```text
gate(r, name)
```

@module LOW PASS GATE The vactrol gate: a CV opens a filter and the level together and lets go slowly. A short pulse into CV and the signal is plucked, the way a struck wooden bar sounds. Jacks: IN, CV; OUT. Knobs: LAG, RANGE, OFFSET, RES.

Table: Parameters of gate

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## function

```text
function(r, name, rise, fall)
```

@module FUNCTION 2 400 A function generator: fired by the key or by TRIG, it rises over RISE ms and falls over FALL ms. Turn CYCLE to 1 and it fires itself again and again, an LFO whose two halves you set apart. Jacks in: TRIG. Out: OUT, END (high while it rests: chain it into another function's TRIG). Knobs: RISE, FALL, CYCLE, SHAPE.

Table: Parameters of function

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rise` |  |  |
| `fall` |  |  |

## uncertainty

```text
uncertainty(r, name, rate)
```

@module UNCERTAINTY 6 The source of uncertainty: NOISE, a SMOOTH random voltage that wanders, and a STEPPED one that jumps RATE times a second. Patch STEPPED into a pitch for melodies nobody wrote. Jacks: NOISE, SMOOTH, STEPPED. Knobs: RATE, WANDER.

Table: Parameters of uncertainty

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## wavefolder

```text
wavefolder(r, name)
```

@module WAVEFOLDER A folder on its own, for any signal: past 1 the peaks turn back, a new harmonic each turn. Jacks: IN, CV; OUT. Knobs: FOLD, DEPTH.

Table: Parameters of wavefolder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## balanced

```text
balanced(r, name)
```

@module BALANCED MOD The balanced modulator: carrier times signal, so only their sum and difference are heard. Jacks: CARRIER, SIGNAL; OUT. Knobs: LEVEL.

Table: Parameters of balanced

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mix3

```text
mix3(r, name)
```

@module MIXER Three signals, a level each: the preset mixer that ends most West Coast patches. Jacks: IN 1 to IN 3; OUT.

Table: Parameters of mix3

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
