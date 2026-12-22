# The west200-shapers library

<!-- reference -->

THE WEST 200 modules, what shapes a sound: the 292 quad low pass gate (and the 208's pair), the 291 filter, the 285.

```text
use "west200-shapers"
```

It brings in [`racks`](lib-racks.md), [`sideband`](lib-sideband.md), and their functions work too.

Table: Functions of west200-shapers

| Function | What it does |
| --- | --- |
| [`gatesbody`](#gatesbody) | N low pass gates in module M, each a lamp and its cell: CV plus OFFSET opens it at once and it lets go slowly, the lamp's slow fall (FALL ms), quick from the top and long at the bottom. |
| [`gates292`](#gates292) | @module WEST 292 GATES The 292 quad low pass gate: four lamps and their cells. |
| [`gates208`](#gates208) | @module WEST 208 GATES The 208's dual low pass gate: two of the 292's. |
| [`filter291`](#filter291) | @module WEST 291 FILTER The 291 voltage controlled filter, a state-variable one: FREQUENCY in Hz, moved in octaves by FREQ CV, Q its sharpness (1 it rings). |
| [`shifter285`](#shifter285) | @module WEST 285 SHIFTER The 285 frequency shifter and balanced modulator. |
| [`spectral296`](#spectral296) | @module WEST 296 BANDS The 296 programmable spectral processor: sixteen filters fixed in Hz, the first a low pass under 100 Hz, the last a high pass over 10 kHz, the rest bands between. |
| [`delay277`](#delay277) | @module WEST 277 DELAY The 277 signal delay. |
| [`mixer207`](#mixer207) | @module WEST 207 MIXER The 207 mixer and reverberation: four inputs, a level each, OUT the whole. |

## gatesbody

```text
gatesbody(m, n)
```

N low pass gates in module M, each a lamp and its cell: CV plus OFFSET opens it at once and it lets go slowly, the lamp's slow fall (FALL ms), quick from the top and long at the bottom. MODE 0 opens a filter and the level together, 1 the level alone (a gate), 2 the filter alone (a low pass). Its filter's cutoff is a harmonic, so it opens as far up the keyboard at every key.

Table: Parameters of gatesbody

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `n` |  |  |

## gates292

```text
gates292(r, name)
```

@module WEST 292 GATES The 292 quad low pass gate: four lamps and their cells. A pulse into CV and the sound is struck, as a mallet strikes a wooden bar, and dies away over FALL ms however short the pulse. MODE 0 both (tone and level close together), 1 a gate (the level alone), 2 a low pass (the tone alone). OFFSET holds it partly open. Jacks in: IN 1 to IN 4, CV 1 to CV 4. Out: OUT 1 to OUT 4. Knobs: OFFSET, MODE and FALL of each.

Table: Parameters of gates292

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## gates208

```text
gates208(r, name)
```

@module WEST 208 GATES The 208's dual low pass gate: two of the 292's. Jacks in: IN 1, IN 2, CV 1, CV 2. Out: OUT 1, OUT 2. Knobs: OFFSET, MODE and FALL of each.

Table: Parameters of gates208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## filter291

```text
filter291(r, name)
```

@module WEST 291 FILTER The 291 voltage controlled filter, a state-variable one: FREQUENCY in Hz, moved in octaves by FREQ CV, Q its sharpness (1 it rings). Its band pass is the one the panel is known for; LOW and HIGH come from the same circuit. Jacks in: IN, FREQ CV, Q CV. Out: BAND, LOW, HIGH. Knobs: FREQUENCY, Q.

Table: Parameters of filter291

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## shifter285

```text
shifter285(r, name)
```

@module WEST 285 SHIFTER The 285 frequency shifter and balanced modulator. The shifter moves every partial of IN by SHIFT Hz, up at UP and down at DOWN, so a harmonic sound turns clangorous: two chains of all-passes a quarter cycle apart (90 degrees within 4, 60 Hz to 10 kHz) times a sine and a cosine at SHIFT. The balanced modulator is IN times CARRIER (the shifter's sine until another is cabled), both sidebands at once. Jacks in: IN, SHIFT CV (500 Hz a unit), CARRIER. Out: UP, DOWN, PRODUCT. Knobs: SHIFT (Hz).

Table: Parameters of shifter285

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## spectral296

```text
spectral296(r, name)
```

@module WEST 296 BANDS The 296 programmable spectral processor: sixteen filters fixed in Hz, the first a low pass under 100 Hz, the last a high pass over 10 kHz, the rest bands between. Each band has a LEVEL (or a voltage at its CV, a vocoder's when an ENV of another drives it) and an envelope follower, ENV, its size as a control voltage. ODD sums bands 1, 3, 5 ..., EVEN bands 2, 4, 6 ...; OUT them all. Jacks in: IN, CV 1 to CV 16. Out: OUT, ODD, EVEN, ENV 1 to ENV 16. Knobs: LEVEL 1 to LEVEL 16.

Table: Parameters of spectral296

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## delay277

```text
delay277(r, name)
```

@module WEST 277 DELAY The 277 signal delay. A voice keeps no delay lines, so the repeats are the machine's BBD insert, a bucket brigade put on the rack's track after OUT when the 277 is made; here is what is sent to it. Jacks: IN; OUT. Knobs: LEVEL.

Table: Parameters of delay277

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mixer207

```text
mixer207(r, name)
```

@module WEST 207 MIXER The 207 mixer and reverberation: four inputs, a level each, OUT the whole. Its springs are the machine's SPRING insert, put on the rack's track after OUT when the 207 is made. Jacks: IN 1 to IN 4; OUT. Knobs: LEVEL 1 to LEVEL 4.

Table: Parameters of mixer207

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
