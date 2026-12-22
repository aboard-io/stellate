# The east library

<!-- reference -->

EAST COAST modules: the big cabinet modular of the late 1960s, a module a function. Oscillators rich in harmonics.

```text
use "east"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of east

| Function | What it does |
| --- | --- |
| [`oscillator`](#oscillator) | @module OSCILLATOR 1 A saw, pulse, triangle and sine at TUNE times the key, drifting a few cents the way a warm oscillator does. |
| [`ladder`](#ladder) | @module LADDER FILTER The four-pole low-pass ladder, 24 dB an octave. |
| [`highpass`](#highpass) | @module HIGH PASS A two-pole high-pass to thin the bottom out before the ladder, or to make a band with it. |
| [`filterbank`](#filterbank) | @module FILTER BANK The fixed filter bank: four bands at fixed harmonics (the body, the nose, the presence, the air), a level each. |
| [`diode`](#diode) | @module DIODE FILTER The diode ladder of the little silver bass boxes: thinner and squelchier than the ladder, and it screams when REGEN is up. |
| [`velocity`](#velocity) | @module VELOCITY How hard each key was struck, 0 to 1: an accented step strikes hardest. |
| [`adsr`](#adsr) | @module ENVELOPE 2 300 0.6 ADSR: up over ATTACK ms while the key is held, down over DECAY to SUSTAIN, then RELEASE once it is let go. |
| [`amp`](#amp) | @module VCA The amplifier: the signal times its CV. |
| [`mixer4`](#mixer4) | @module MIXER Four signals, a level each. |
| [`noisesource`](#noisesource) | @module NOISE White noise, and a coloured noise darkened by a low-pass at COLOR (a harmonic). |
| [`lfo2`](#lfo2) | @module LFO 5 0.3 A slow oscillator in real time (RATE cycles a second, the same at every pitch): a triangle and a square. |
| [`ringmod`](#ringmod) | @module RING MOD Two signals multiplied: the sum and difference of their pitches, bells and metal. |
| [`samplehold`](#samplehold) | @module SAMPLE HOLD 20 2 Noise caught eight times a second, each step smoothed over SLEW ms. |
| [`lag`](#lag) | @module LAG A slew limiter: the input followed no faster than RISE seconds up and FALL seconds down. |
| [`attenuator`](#attenuator) | @module ATTENUATOR A level for a cable: turn it down, or past 0 upside down. |

## oscillator

```text
oscillator(r, name, tune)
```

@module OSCILLATOR 1 A saw, pulse, triangle and sine at TUNE times the key, drifting a few cents the way a warm oscillator does. Jacks in: PITCH (octaves: an LFO here is vibrato), FM (through-zero, FM AMT deep), SYNC (hard sync), PWM. Knobs: TUNE, FINE (octaves), WIDTH, FM AMT.

Table: Parameters of oscillator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## ladder

```text
ladder(r, name)
```

@module LADDER FILTER The four-pole low-pass ladder, 24 dB an octave. CUTOFF is a harmonic of the note. Two CV inputs, each with its own amount (harmonics a unit), and a third at full depth. REGEN past 1 and it sings on its own. Jacks in: IN, CV 1, CV 2, CV 3. Out: OUT. Knobs: CUTOFF, REGEN, DRIVE, CV 1 AMT, CV 2 AMT.

Table: Parameters of ladder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## highpass

```text
highpass(r, name)
```

@module HIGH PASS A two-pole high-pass to thin the bottom out before the ladder, or to make a band with it. CUTOFF a harmonic. Jacks: IN; OUT. Knobs: CUTOFF, PEAK.

Table: Parameters of highpass

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## filterbank

```text
filterbank(r, name)
```

@module FILTER BANK The fixed filter bank: four bands at fixed harmonics (the body, the nose, the presence, the air), a level each. Push one up to give a plain wave a formant. Jacks: IN; OUT. Knobs: LOW, MID, HIGH, AIR.

Table: Parameters of filterbank

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## diode

```text
diode(r, name)
```

@module DIODE FILTER The diode ladder of the little silver bass boxes: thinner and squelchier than the ladder, and it screams when REGEN is up. CUTOFF is a harmonic of the note. ENV MOD is how far CV opens it, ACCENT how far an accented note opens it more. Jacks in: IN, CV, ACCENT. Out: OUT. Knobs: CUTOFF, REGEN, ENV MOD, ACCENT.

Table: Parameters of diode

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## velocity

```text
velocity(r, name)
```

@module VELOCITY How hard each key was struck, 0 to 1: an accented step strikes hardest. Into a filter's CV it opens accented notes further; into a VCA's CV, they are louder. Jacks: OUT.

Table: Parameters of velocity

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## adsr

```text
adsr(r, name, attack, decay, sustain)
```

@module ENVELOPE 2 300 0.6 ADSR: up over ATTACK ms while the key is held, down over DECAY to SUSTAIN, then RELEASE once it is let go. Jacks: OUT. Knobs: ATTACK, DECAY, SUSTAIN, RELEASE.

Table: Parameters of adsr

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `attack` |  |  |
| `decay` |  |  |
| `sustain` |  |  |

## amp

```text
amp(r, name)
```

@module VCA The amplifier: the signal times its CV. Patch an envelope into CV, or nothing comes out. Jacks: IN, CV; OUT. Knobs: LEVEL.

Table: Parameters of amp

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mixer4

```text
mixer4(r, name)
```

@module MIXER Four signals, a level each. Jacks: IN 1 to IN 4; OUT. Knobs: LEVEL 1 to LEVEL 4.

Table: Parameters of mixer4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## noisesource

```text
noisesource(r, name)
```

@module NOISE White noise, and a coloured noise darkened by a low-pass at COLOR (a harmonic). Jacks: WHITE, COLOR. Knobs: COLOR, LEVEL.

Table: Parameters of noisesource

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lfo2

```text
lfo2(r, name, rate, depth)
```

@module LFO 5 0.3 A slow oscillator in real time (RATE cycles a second, the same at every pitch): a triangle and a square. Jacks: TRI, SQUARE. Knobs: RATE (Hz), DEPTH.

Table: Parameters of lfo2

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |
| `depth` |  |  |

## ringmod

```text
ringmod(r, name)
```

@module RING MOD Two signals multiplied: the sum and difference of their pitches, bells and metal. Jacks: X, Y; OUT. Knobs: LEVEL.

Table: Parameters of ringmod

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## samplehold

```text
samplehold(r, name, slew, depth)
```

@module SAMPLE HOLD 20 2 Noise caught eight times a second, each step smoothed over SLEW ms. Into a cutoff: the classic burbling. Jacks: OUT. Knobs: SLEW, DEPTH.

Table: Parameters of samplehold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `slew` |  |  |
| `depth` |  |  |

## lag

```text
lag(r, name)
```

@module LAG A slew limiter: the input followed no faster than RISE seconds up and FALL seconds down. On a pitch, a glide; on a gate, a soft envelope. Jacks: IN; OUT. Knobs: RISE, FALL.

Table: Parameters of lag

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## attenuator

```text
attenuator(r, name)
```

@module ATTENUATOR A level for a cable: turn it down, or past 0 upside down. Jacks: IN; OUT. Knobs: AMOUNT.

Table: Parameters of attenuator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
