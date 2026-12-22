# The matrix-sound library

<!-- reference -->

THE MATRIX CABINET modules, the ones that sound: the 1004 and 1023 oscillators, the 1016 noise, the 1006 and 1047 filters.

```text
use "matrix-sound"
```

It brings in [`matrix`](lib-matrix.md), and their functions work too.

Table: Functions of matrix-sound

| Function | What it does |
| --- | --- |
| [`osc1004`](#osc1004) | @module MATRIX 1004 OSCILLATOR 1 The 1004: one oscillator, five waves at once, and a mix of them made in the module, each level from full to full upside down. |
| [`osc1023`](#osc1023) | @module MATRIX 1023 TWO OSC 1 1.005 The 1023: two oscillators on one panel, plain ones, with no pulse to move. |
| [`noise1016`](#noise1016) | @module MATRIX 1016 NOISE The 1016: two noises that share nothing, white and pink from each, and two slow random controls that wander (SPEED how fast). |
| [`filtamp1006`](#filtamp1006) | @module MATRIX 1006 FILTAMP The 1006: a mixer of two, the four-pole ladder and an amplifier, a voice's end on one panel. |
| [`filter1047`](#filter1047) | @module MATRIX 1047 FILTER The 1047: one resonant filter with its low, band, high and notch out at once, and a resonance that goes on until it rings like a struck bar. |
| [`modamp1005`](#modamp1005) | @module MATRIX 1005 MODAMP The 1005: a balanced modulator and an amplifier. |

## osc1004

```text
osc1004(r, name, tune)
```

@module MATRIX 1004 OSCILLATOR 1 The 1004: one oscillator, five waves at once, and a mix of them made in the module, each level from full to full upside down. TUNE is times the key; KEYS off runs it at RATE cycles a second instead, slow enough to move a filter. In: FM 1, FM 2 (octaves, an amount each), PWM, SYNC. Out: SINE, TRI, SQUARE, SAW, PULSE, MIX, each above and below.

Table: Parameters of osc1004

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## osc1023

```text
osc1023(r, name, tune1, tune2)
```

@module MATRIX 1023 TWO OSC 1 1.005 The 1023: two oscillators on one panel, plain ones, with no pulse to move. Each has a frequency input of octaves, and saw, square, triangle and sine out; MIX is the two saws together. TUNE is times the key; KEYS off, RATE Hz.

Table: Parameters of osc1023

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune1` |  |  |
| `tune2` |  |  |

## noise1016

```text
noise1016(r, name)
```

@module MATRIX 1016 NOISE The 1016: two noises that share nothing, white and pink from each, and two slow random controls that wander (SPEED how fast). Out: WHITE 1, PINK 1, WHITE 2, PINK 2, SLOW 1, SLOW 2.

Table: Parameters of noise1016

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## filtamp1006

```text
filtamp1006(r, name)
```

@module MATRIX 1006 FILTAMP The 1006: a mixer of two, the four-pole ladder and an amplifier, a voice's end on one panel. CUTOFF is a harmonic of the note; F CV 1 and F CV 2 open it by octaves. RES past 1 and it sings. The amplifier opens by GAIN and by A CV 1 times A CV 2 (2 is full until something stands on its line). Out: FILTER, before the amplifier, and AMP.

Table: Parameters of filtamp1006

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## filter1047

```text
filter1047(r, name)
```

@module MATRIX 1047 FILTER The 1047: one resonant filter with its low, band, high and notch out at once, and a resonance that goes on until it rings like a struck bar. FREQ is a harmonic of the note; F CV 1 and 2 move it by octaves, RES CV its ring. PING knocks it, a gate into the bar itself. In: IN 1, IN 2.

Table: Parameters of filter1047

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## modamp1005

```text
modamp1005(r, name)
```

@module MATRIX 1005 MODAMP The 1005: a balanced modulator and an amplifier. A times B, with neither of them left over, is RING. The amplifier passes A or the ring, as MODULATE stands from 0 to 100, opened by GAIN and CV 1 times CV 2 (2 full until used). Out: RING, AMP.

Table: Parameters of modamp1005

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
