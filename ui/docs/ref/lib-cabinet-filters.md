# The cabinet-filters library

<!-- reference -->

THE CABINET modules, the filters, the amplifier and the reverb: the 904A low pass, 904B high pass and 904C coupler, the 914.

```text
use "cabinet-filters"
```

It brings in [`east`](lib-east.md), [`sideband`](lib-sideband.md), and their functions work too.

Table: Functions of cabinet-filters

| Function | What it does |
| --- | --- |
| [`lowpass904a`](#lowpass904a) | @module CABINET 904A LOW PASS The 904A: the four-pole transistor ladder, 24 dB an octave (the LADDER FILTER of "east"). |
| [`highpass904b`](#highpass904b) | @module CABINET 904B HIGH PASS The 904B: a four-pole high pass, 24 dB an octave, to thin a sound from below or, with the 904A and the 904C, to make a band. |
| [`coupler904c`](#coupler904c) | THE 904C COUPLER The 904C filter coupler: it takes a 904A and a 904B and moves them as one, FREQUENCY the middle of the band (a harmonic), WIDTH how far each cutoff sits from it (2: an octave each side). |
| [`fixedbank`](#fixedbank) | A fixed filter bank: BANDS, each [part, label, Hz, mode] (mode 0 low pass, 1 band pass, 2 high pass), a level each, added. |
| [`filterbank914`](#filterbank914) | @module CABINET 914 FILTER BANK The 914 fixed filter bank: a low pass at 125 Hz, ten band passes half an octave apart from 175 Hz to 4 kHz, a high pass at 5.6 kHz, a level each. |
| [`fixedfilter907`](#fixedfilter907) | @module CABINET 907 FIXED FILTER The fixed filter of the smaller cabinets: eight bands, a low pass at 250 Hz, six band passes half an octave apart, a high pass at 2.8 kHz. |
| [`shifter1630`](#shifter1630) | @module CABINET 1630 SHIFTER The 1630 frequency shifter: every partial of IN moved by the same Hz, up at A and down at B, so a harmonic sound turns inharmonic, a bell or a clang; a slow shift is a barber pole that climbs or falls for ever. |
| [`vca902`](#vca902) | @module CABINET 902 VCA The 902 voltage controlled amplifier: two signals in, added, times the sum of two controls and GAIN (its fixed control voltage). |
| [`reverb905`](#reverb905) | @module CABINET 905 REVERB The 905 spring reverb. |

## lowpass904a

```text
lowpass904a(r, name)
```

@module CABINET 904A LOW PASS The 904A: the four-pole transistor ladder, 24 dB an octave (the LADDER FILTER of "east"). CUTOFF is a harmonic of the note; REGEN past 1 and it sings. Jacks in: IN, CV 1, CV 2 (each with an amount), CV 3 (a control, full depth). Out: OUT. Knobs: CUTOFF, REGEN, DRIVE, CV 1 AMT, CV 2 AMT.

Table: Parameters of lowpass904a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## highpass904b

```text
highpass904b(r, name)
```

@module CABINET 904B HIGH PASS The 904B: a four-pole high pass, 24 dB an octave, to thin a sound from below or, with the 904A and the 904C, to make a band. CUTOFF is a harmonic of the note. Jacks in: IN, CV (CV AMT harmonics a unit), CV 2 (a control, full depth). Out: OUT. Knobs: CUTOFF, CV AMT.

Table: Parameters of highpass904b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## coupler904c

```text
coupler904c(r, name, lp, hp, mode)
```

THE 904C COUPLER The 904C filter coupler: it takes a 904A and a 904B and moves them as one, FREQUENCY the middle of the band (a harmonic), WIDTH how far each cutoff sits from it (2: an octave each side). MODE 0 sends the signal through both (a band pass), 1 through each and adds them (a notch); it is set when the coupler is made. Its own cutoffs set the pair's, so theirs are set to 0. Jacks in: IN, CV, RETURN (and RETURN 2 for the notch). Out: SEND, OUT, and the pair's two cutoffs. Knobs: FREQUENCY, WIDTH, CV AMT.

Table: Parameters of coupler904c

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `lp` |  |  |
| `hp` |  |  |
| `mode` |  |  |

## fixedbank

```text
fixedbank(r, name, bands)
```

A fixed filter bank: BANDS, each [part, label, Hz, mode] (mode 0 low pass, 1 band pass, 2 high pass), a level each, added. The bands stay at their Hz whatever the key. Jacks: IN; OUT. Knobs: a level for each band.

Table: Parameters of fixedbank

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `bands` |  |  |

## filterbank914

```text
filterbank914(r, name)
```

@module CABINET 914 FILTER BANK The 914 fixed filter bank: a low pass at 125 Hz, ten band passes half an octave apart from 175 Hz to 4 kHz, a high pass at 5.6 kHz, a level each. The bands stay put while the key moves: the body of a violin, the throat of a voice. Jacks: IN; OUT. Knobs: 125 to 5600.

Table: Parameters of filterbank914

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## fixedfilter907

```text
fixedfilter907(r, name)
```

@module CABINET 907 FIXED FILTER The fixed filter of the smaller cabinets: eight bands, a low pass at 250 Hz, six band passes half an octave apart, a high pass at 2.8 kHz. Jacks: IN; OUT. Knobs: 250 to 2800.

Table: Parameters of fixedfilter907

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## shifter1630

```text
shifter1630(r, name)
```

@module CABINET 1630 SHIFTER The 1630 frequency shifter: every partial of IN moved by the same Hz, up at A and down at B, so a harmonic sound turns inharmonic, a bell or a clang; a slow shift is a barber pole that climbs or falls for ever. Its carrier runs at SHIFT Hz times RANGE (0.01 for a slow sweep, up to 10), moved in octaves by EXP CV and in Hz by LIN CV (100 Hz a unit). MIX crossfades from B (0) to A (1). The single sideband core is the one the WEST 285 is made of (sideband.spl): the other sideband left about 30 dB under. No squelch: a digital carrier leaks nothing to gate out. Jacks in: IN, EXP CV, LIN CV. Out: A UP, B DOWN, MIX, CARRIER (its sine). Knobs: SHIFT, RANGE, MIX.

Table: Parameters of shifter1630

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## vca902

```text
vca902(r, name)
```

@module CABINET 902 VCA The 902 voltage controlled amplifier: two signals in, added, times the sum of two controls and GAIN (its fixed control voltage). RESPONSE 0 is linear, 1 exponential (the control cubed: slow to open, then quick). Nothing patched to a CV and GAIN at 0, it is shut. Jacks in: IN 1, IN 2, CV 1, CV 2. Out: OUT, INVERTED. Knobs: GAIN, RESPONSE, LEVEL.

Table: Parameters of vca902

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## reverb905

```text
reverb905(r, name)
```

@module CABINET 905 REVERB The 905 spring reverb. A voice keeps no delay lines, so the springs' tail is the machine's SPRING insert, put on the rack's track after OUT when the 905 is made; here is the springs' chirp, three all-passes that smear the highs against the lows, mixed in by CHIRP. Jacks: IN; OUT. Knobs: CHIRP.

Table: Parameters of reverb905

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
