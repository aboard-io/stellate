# The west200-generators library

<!-- reference -->

THE WEST 200 modules that complete the cabinet: the 248 arbitrary function generator, the 261 complex waveform.

```text
use "west200-generators"
```

It brings in [`west200-shapers`](lib-west200-shapers.md), [`west200-control`](lib-west200-control.md), [`cabinet-sequence`](lib-cabinet-sequence.md), and their functions work too.

Table: Functions of west200-generators

| Function | What it does |
| --- | --- |
| [`functions248`](#functions248) | @module WEST 248 CURVES The 248 arbitrary function generator: sixteen stages, each a voltage (V1 to V16, 0 to 1 or octaves into a PITCH) and a time of its own (T1 to T16, from a thousandth of a second to a thousand: 0 is one second, 1 four, -1 a quarter). |
| [`draw248`](#draw248) | The 248 F's stages from a list, a row each: [voltage, seconds, slope]. |
| [`complex261`](#complex261) | @module WEST 261 COMPLEX The 261 complex waveform generator: the 259's sister, its modulation oscillator an instrument of its own (its own PITCH and a WAVE from triangle to sawtooth) and its timbre in two halves. |
| [`detector`](#detector) | An envelope detector, channel C of module M: how loud IN is, its SENSITIVITY a gain, let down over DECAY seconds. |
| [`detectors230`](#detectors230) | @module WEST 230 DETECT The 230 triple envelope detector: three sounds in, how loud each is out as a control voltage, and a pulse each time one passes a half. |
| [`comb295`](#comb295) | @module WEST 295 COMB The 295 ten channel comb filter: bands fixed in Hz where the ear tells sounds apart, 200, 350, 500, 700, 1000, 1400, 2000 and 3200, a low pass under 100 and a high pass over 7000 at its ends. |
| [`filters291`](#filters291) | @module WEST 291 PAIR The 291 dual voltage controlled filter, both its halves: each a state-variable filter at FREQ (Hz, moved in octaves by F CV), BANDWIDTH from narrow and ringing at 0 to wide at 1, MODE 0 a low pass, 1 a band pass, 2 a high pass. |
| [`interface227`](#interface227) | @module WEST 227 OUTPUTS The 227 system interface, where the cabinet's sounds end up: four inputs, a LEVEL each, BUS 0 to 1 moving each from bus A to bus B, a MASTER over both. |
| [`chance`](#chance) | Two random voltages of module M, 0 to 1: one that wanders, a new aim RATE times a second, and one stored at each pulse of TRIG, any level SPREAD (0 to 1) round the middle. |
| [`random208`](#random208) | @module WEST 208 RANDOM The 208's random voltage source: a new level at each pulse (the key until the pulser is cabled), held until the next, and one that never stops wandering. |
| [`detector208`](#detector208) | @module WEST 208 DETECT The 208's preamplifier, envelope detector and inverter. |
| [`dodeca212`](#dodeca212) | @module WEST 212 DODECA The 212 dodecamodule: a dozen small modules on one panel, what a player needs beside a pair of oscillators. |

## functions248

```text
functions248(r, name)
```

@module WEST 248 CURVES The 248 arbitrary function generator: sixteen stages, each a voltage (V1 to V16, 0 to 1 or octaves into a PITCH) and a time of its own (T1 to T16, from a thousandth of a second to a thousand: 0 is one second, 1 four, -1 a quarter). SLOPE 1 to 16 at 1 makes the voltage glide to the next stage's over the stage's time, at 0 it steps. STAGES is how many it goes round; ONCE at 1 stops it at the last, an envelope of any shape. START (the key until a pulse is cabled) goes to the first stage, ADVANCE on to the next, and STOP holds the time still while it is high. TIME CV hurries it, an octave a unit. Jacks in: START, ADVANCE, STOP, TIME CV. Out: OUT, STEPPED, PULSE (a pulse a stage), STAGE 1 to STAGE 16.

Table: Parameters of functions248

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## draw248

```text
draw248(f, stages)
```

The 248 F's stages from a list, a row each: [voltage, seconds, slope]. It goes round as many as the list has.

Table: Parameters of draw248

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |
| `stages` |  |  |

## complex261

```text
complex261(r, name)
```

@module WEST 261 COMPLEX The 261 complex waveform generator: the 259's sister, its modulation oscillator an instrument of its own (its own PITCH and a WAVE from triangle to sawtooth) and its timbre in two halves. LOW ORDER folds the principal's sine gently, the second to the sixth harmonics; HIGH ORDER folds it hard, the ones above, and is laid over the first. WARP leans both, for the even ones. Jacks in: PITCH, MOD PITCH, FM CV, LOW CV, HIGH CV, WARP CV. Out: FINAL, SINE, MOD OUT. Knobs: FREQ, MOD FREQ, MOD WAVE, FM INDEX, LOW ORDER, HIGH ORDER, WARP.

Table: Parameters of complex261

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## detector

```text
detector(m, c, decay)
```

An envelope detector, channel C of module M: how loud IN is, its SENSITIVITY a gain, let down over DECAY seconds. ENV the level, PULSE a pulse while it is over a half. Returns its jacks.

Table: Parameters of detector

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `c` |  |  |
| `decay` |  |  |

## detectors230

```text
detectors230(r, name)
```

@module WEST 230 DETECT The 230 triple envelope detector: three sounds in, how loud each is out as a control voltage, and a pulse each time one passes a half. Jacks in: IN 1 to IN 3. Out: ENV 1 to ENV 3, PULSE 1 to PULSE 3. Knobs: SENS and DECAY (seconds from full to nothing) of each.

Table: Parameters of detectors230

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## comb295

```text
comb295(r, name)
```

@module WEST 295 COMB The 295 ten channel comb filter: bands fixed in Hz where the ear tells sounds apart, 200, 350, 500, 700, 1000, 1400, 2000 and 3200, a low pass under 100 and a high pass over 7000 at its ends. Each has a level and an output of its own, before the level; ALL is the ten mixed. Jacks: IN; ALL, and an output a band. Knobs: a level a band.

Table: Parameters of comb295

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## filters291

```text
filters291(r, name)
```

@module WEST 291 PAIR The 291 dual voltage controlled filter, both its halves: each a state-variable filter at FREQ (Hz, moved in octaves by F CV), BANDWIDTH from narrow and ringing at 0 to wide at 1, MODE 0 a low pass, 1 a band pass, 2 a high pass. LINK sends the first's output into the second, a filter twice as steep. Jacks in: IN 1, F CV 1, IN 2, F CV 2. Out: OUT 1, OUT 2.

Table: Parameters of filters291

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## interface227

```text
interface227(r, name)
```

@module WEST 227 OUTPUTS The 227 system interface, where the cabinet's sounds end up: four inputs, a LEVEL each, BUS 0 to 1 moving each from bus A to bus B, a MASTER over both. A rack is one voice and leaves by one jack, so MIX is the two buses together. Jacks: IN 1 to IN 4; BUS A, BUS B, MIX. Knobs: LEVEL 1 to 4, BUS 1 to 4, MASTER.

Table: Parameters of interface227

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## chance

```text
chance(m, trig, wanders, stores)
```

Two random voltages of module M, 0 to 1: one that wanders, a new aim RATE times a second, and one stored at each pulse of TRIG, any level SPREAD (0 to 1) round the middle. Returns {fluct, stored}, their jacks.

Table: Parameters of chance

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `trig` |  |  |
| `wanders` |  |  |
| `stores` |  |  |

## random208

```text
random208(r, name)
```

@module WEST 208 RANDOM The 208's random voltage source: a new level at each pulse (the key until the pulser is cabled), held until the next, and one that never stops wandering. Jacks in: PULSE IN. Out: RANDOM, WANDER. Knobs: SPREAD, RATE.

Table: Parameters of random208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## detector208

```text
detector208(r, name)
```

@module WEST 208 DETECT The 208's preamplifier, envelope detector and inverter. OUT is IN louder by SENS 1 and driven, ENV 1 its level, PULSE 1 a pulse as it passes a half; INVERTED is any voltage at INVERT turned over (1 less it). Jacks in: IN 1, INVERT. Out: OUT, ENV 1, PULSE 1, INVERTED. Knobs: SENS 1, DECAY 1.

Table: Parameters of detector208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## dodeca212

```text
dodeca212(r, name)
```

@module WEST 212 DODECA The 212 dodecamodule: a dozen small modules on one panel, what a player needs beside a pair of oscillators. A preamplifier (its drive the detector's SENS) and envelope detector; white noise; a random voltage that wanders and one stored at each pulse; a balanced modulator; a filter; a mixer of three; three envelope generators; three low pass gates; and an output amplifier. (Its headset driver is left out: the machine's own output is the headset's.) Jacks in: IN 1 (the preamplifier), X and Y (the modulator), FILTER, F CV, PULSE IN 1 to 3 (the envelopes; the first stores the random voltage), G IN 1 to 3 and CV 1 to 3 (the gates), MIX 1 to 3. Out: PRE, ENV 1, PULSE 1, NOISE, WANDER, STORED, X BY Y, FILTERED, OUT 1 to 3 and PEAK 1 to 3 (the envelopes), G OUT 1 to 3, MIX.

Table: Parameters of dodeca212

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
