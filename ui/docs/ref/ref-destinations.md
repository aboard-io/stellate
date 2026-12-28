# Modulation destinations

<!-- reference -->

Lists every control that a route or a lane can move, by group.

A destination is the control at the far end of a route. The source adds to its setting, and the amount sets how far. The range in the table is the range of the control, and the result stays inside it. A control with a word under **Needs** does something only when the sound has that part.

```spl alone
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.wire source="VELOCITY" target="OP A LEVEL" amount=60
```

```result
song.tracks[0].kit[0].mod[1].src: was 0, now 5
song.tracks[0].kit[0].mod[1].dst: was "OFF", now "OP A LEVEL"
song.tracks[0].kit[0].mod[1].amt: was 0, now 60
```

## OFF

Moves nothing. A route set to OFF stays in its slot and does no work.

Table: Controls of OFF

| Control | Range | Function |
| --- | --- | --- |
| **OFF** | 0 to 127 | Moves **OFF**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`mod.remove`](cmd-modulation.md#mod-remove), [Modulation sources](ref-sources.md).

## OP A

Moves the controls of operator A alone.

Table: Controls of OP A

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **OP A PITCH** | -24 to 24 |  | Moves **OP A PITCH**. |
| **OP A FINE** | -100 to 100 |  | Moves **OP A FINE**. |
| **OP A RATIO** | 0 to 9 |  | Moves **OP A RATIO** in whole steps. |
| **OP A HZ** | 1 to 20000 | **FIXED** operator | Moves **OP A HZ**. |
| **OP A LEVEL** | 0 to 127 |  | Moves **OP A LEVEL**. |
| **OP A FB** | 0 to 127 | **FM** operator | Moves **OP A FB**. |
| **OP A DETUNE** | 0 to 100 | **UNISON** operator | Moves **OP A DETUNE**. |
| **OP A PAN** | -100 to 100 | **UNISON** operator | Moves **OP A PAN**. |
| **OP A PW** | 0 to 100 | **PULSE** operator | Moves **OP A PW**. |
| **OP A BEND** | 0 to 127 |  | Moves **OP A BEND**. |
| **OP A TABLE X** | 0 to 127 | **TABLE** operator | Moves **OP A TABLE X**. |
| **OP A TABLE Y** | 0 to 127 | **CUBE** operator | Moves **OP A TABLE Y**. |
| **OP A TABLE Z** | 0 to 127 | **CUBE** operator | Moves **OP A TABLE Z**. |
| **OP A SAMPLE START** | 0 to 100 | **SAMPLE** operator | Moves **OP A SAMPLE START**. |
| **OP A VELOCITY** | 0 to 100 |  | Moves **OP A VELOCITY**. |
| **OP A VOWEL** | -100 to 100 | **VOICE** operator | Moves **OP A VOWEL**. |
| **OP A CONSONANTS** | 0 to 100 | **VOICE** operator | Moves **OP A CONSONANTS**. |
| **OP A BREATH** | 0 to 100 | **VOICE** operator | Moves **OP A BREATH**. |
| **OP A DAMP** | 0 to 100 | **PLUCK** operator | Moves **OP A DAMP**. |
| **OP A SNAP** | 0 to 100 | **DRUM** operator | Moves **OP A SNAP**. |
| **OP A ENV A** | 0 to 60000 |  | Moves **OP A ENV A**. |
| **OP A ENV D** | 0 to 60000 |  | Moves **OP A ENV D**. |
| **OP A ENV S** | 0 to 100 |  | Moves **OP A ENV S**. |
| **OP A ENV R** | 0 to 60000 |  | Moves **OP A ENV R**. |
| **OP A SUB** | 0 to 100 | **OSC** operator | Moves **OP A SUB**. |
| **OP A DENSITY** | 0 to 100 | **NOISE** operator | Moves **OP A DENSITY**. |
| **OP A PITCH MOD** | 0 to 200 | **PMOD** operator | Moves **OP A PITCH MOD**. |
| **OP A COARSE** | -48 to 48 | **SAMPLE** operator | Moves **OP A COARSE** in whole steps. |
| **OP A ORIGIN X** | -127 to 127 | **TABLE** operator | Moves **OP A ORIGIN X**. |
| **OP A ORIGIN Y** | -127 to 127 | **CUBE** operator | Moves **OP A ORIGIN Y**. |
| **OP A ORIGIN Z** | -127 to 127 | **CUBE** operator | Moves **OP A ORIGIN Z**. |
| **OP A FROM B** | -100 to 100 | **MATRIX** operator | Moves **OP A FROM B**. |
| **OP A FROM C** | -100 to 100 | **MATRIX** operator | Moves **OP A FROM C**. |
| **OP A FROM D** | -100 to 100 | **MATRIX** operator | Moves **OP A FROM D**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [Operators](ref-operators.md), [`sound`](lib-matrix.md#sound).

## OP B

Moves the controls of operator B alone.

Table: Controls of OP B

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **OP B PITCH** | -24 to 24 |  | Moves **OP B PITCH**. |
| **OP B FINE** | -100 to 100 |  | Moves **OP B FINE**. |
| **OP B RATIO** | 0 to 9 |  | Moves **OP B RATIO** in whole steps. |
| **OP B HZ** | 1 to 20000 | **FIXED** operator | Moves **OP B HZ**. |
| **OP B LEVEL** | 0 to 127 |  | Moves **OP B LEVEL**. |
| **OP B FB** | 0 to 127 | **FM** operator | Moves **OP B FB**. |
| **OP B DETUNE** | 0 to 100 | **UNISON** operator | Moves **OP B DETUNE**. |
| **OP B PAN** | -100 to 100 | **UNISON** operator | Moves **OP B PAN**. |
| **OP B PW** | 0 to 100 | **PULSE** operator | Moves **OP B PW**. |
| **OP B BEND** | 0 to 127 |  | Moves **OP B BEND**. |
| **OP B TABLE X** | 0 to 127 | **TABLE** operator | Moves **OP B TABLE X**. |
| **OP B TABLE Y** | 0 to 127 | **CUBE** operator | Moves **OP B TABLE Y**. |
| **OP B TABLE Z** | 0 to 127 | **CUBE** operator | Moves **OP B TABLE Z**. |
| **OP B SAMPLE START** | 0 to 100 | **SAMPLE** operator | Moves **OP B SAMPLE START**. |
| **OP B VELOCITY** | 0 to 100 |  | Moves **OP B VELOCITY**. |
| **OP B VOWEL** | -100 to 100 | **VOICE** operator | Moves **OP B VOWEL**. |
| **OP B CONSONANTS** | 0 to 100 | **VOICE** operator | Moves **OP B CONSONANTS**. |
| **OP B BREATH** | 0 to 100 | **VOICE** operator | Moves **OP B BREATH**. |
| **OP B DAMP** | 0 to 100 | **PLUCK** operator | Moves **OP B DAMP**. |
| **OP B SNAP** | 0 to 100 | **DRUM** operator | Moves **OP B SNAP**. |
| **OP B ENV A** | 0 to 60000 |  | Moves **OP B ENV A**. |
| **OP B ENV D** | 0 to 60000 |  | Moves **OP B ENV D**. |
| **OP B ENV S** | 0 to 100 |  | Moves **OP B ENV S**. |
| **OP B ENV R** | 0 to 60000 |  | Moves **OP B ENV R**. |
| **OP B SUB** | 0 to 100 | **OSC** operator | Moves **OP B SUB**. |
| **OP B DENSITY** | 0 to 100 | **NOISE** operator | Moves **OP B DENSITY**. |
| **OP B PITCH MOD** | 0 to 200 | **PMOD** operator | Moves **OP B PITCH MOD**. |
| **OP B COARSE** | -48 to 48 | **SAMPLE** operator | Moves **OP B COARSE** in whole steps. |
| **OP B ORIGIN X** | -127 to 127 | **TABLE** operator | Moves **OP B ORIGIN X**. |
| **OP B ORIGIN Y** | -127 to 127 | **CUBE** operator | Moves **OP B ORIGIN Y**. |
| **OP B ORIGIN Z** | -127 to 127 | **CUBE** operator | Moves **OP B ORIGIN Z**. |
| **OP B FROM A** | -100 to 100 | **MATRIX** operator | Moves **OP B FROM A**. |
| **OP B FROM C** | -100 to 100 | **MATRIX** operator | Moves **OP B FROM C**. |
| **OP B FROM D** | -100 to 100 | **MATRIX** operator | Moves **OP B FROM D**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [Operators](ref-operators.md), [`sound`](lib-matrix.md#sound).

## OP C

Moves the controls of operator C alone.

Table: Controls of OP C

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **OP C PITCH** | -24 to 24 |  | Moves **OP C PITCH**. |
| **OP C FINE** | -100 to 100 |  | Moves **OP C FINE**. |
| **OP C RATIO** | 0 to 9 |  | Moves **OP C RATIO** in whole steps. |
| **OP C HZ** | 1 to 20000 | **FIXED** operator | Moves **OP C HZ**. |
| **OP C LEVEL** | 0 to 127 |  | Moves **OP C LEVEL**. |
| **OP C FB** | 0 to 127 | **FM** operator | Moves **OP C FB**. |
| **OP C DETUNE** | 0 to 100 | **UNISON** operator | Moves **OP C DETUNE**. |
| **OP C PAN** | -100 to 100 | **UNISON** operator | Moves **OP C PAN**. |
| **OP C PW** | 0 to 100 | **PULSE** operator | Moves **OP C PW**. |
| **OP C BEND** | 0 to 127 |  | Moves **OP C BEND**. |
| **OP C TABLE X** | 0 to 127 | **TABLE** operator | Moves **OP C TABLE X**. |
| **OP C TABLE Y** | 0 to 127 | **CUBE** operator | Moves **OP C TABLE Y**. |
| **OP C TABLE Z** | 0 to 127 | **CUBE** operator | Moves **OP C TABLE Z**. |
| **OP C SAMPLE START** | 0 to 100 | **SAMPLE** operator | Moves **OP C SAMPLE START**. |
| **OP C VELOCITY** | 0 to 100 |  | Moves **OP C VELOCITY**. |
| **OP C VOWEL** | -100 to 100 | **VOICE** operator | Moves **OP C VOWEL**. |
| **OP C CONSONANTS** | 0 to 100 | **VOICE** operator | Moves **OP C CONSONANTS**. |
| **OP C BREATH** | 0 to 100 | **VOICE** operator | Moves **OP C BREATH**. |
| **OP C DAMP** | 0 to 100 | **PLUCK** operator | Moves **OP C DAMP**. |
| **OP C SNAP** | 0 to 100 | **DRUM** operator | Moves **OP C SNAP**. |
| **OP C ENV A** | 0 to 60000 |  | Moves **OP C ENV A**. |
| **OP C ENV D** | 0 to 60000 |  | Moves **OP C ENV D**. |
| **OP C ENV S** | 0 to 100 |  | Moves **OP C ENV S**. |
| **OP C ENV R** | 0 to 60000 |  | Moves **OP C ENV R**. |
| **OP C SUB** | 0 to 100 | **OSC** operator | Moves **OP C SUB**. |
| **OP C DENSITY** | 0 to 100 | **NOISE** operator | Moves **OP C DENSITY**. |
| **OP C PITCH MOD** | 0 to 200 | **PMOD** operator | Moves **OP C PITCH MOD**. |
| **OP C COARSE** | -48 to 48 | **SAMPLE** operator | Moves **OP C COARSE** in whole steps. |
| **OP C ORIGIN X** | -127 to 127 | **TABLE** operator | Moves **OP C ORIGIN X**. |
| **OP C ORIGIN Y** | -127 to 127 | **CUBE** operator | Moves **OP C ORIGIN Y**. |
| **OP C ORIGIN Z** | -127 to 127 | **CUBE** operator | Moves **OP C ORIGIN Z**. |
| **OP C FROM A** | -100 to 100 | **MATRIX** operator | Moves **OP C FROM A**. |
| **OP C FROM B** | -100 to 100 | **MATRIX** operator | Moves **OP C FROM B**. |
| **OP C FROM D** | -100 to 100 | **MATRIX** operator | Moves **OP C FROM D**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [Operators](ref-operators.md), [`sound`](lib-matrix.md#sound).

## OP D

Moves the controls of operator D alone.

Table: Controls of OP D

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **OP D PITCH** | -24 to 24 |  | Moves **OP D PITCH**. |
| **OP D FINE** | -100 to 100 |  | Moves **OP D FINE**. |
| **OP D RATIO** | 0 to 9 |  | Moves **OP D RATIO** in whole steps. |
| **OP D HZ** | 1 to 20000 | **FIXED** operator | Moves **OP D HZ**. |
| **OP D LEVEL** | 0 to 127 |  | Moves **OP D LEVEL**. |
| **OP D FB** | 0 to 127 | **FM** operator | Moves **OP D FB**. |
| **OP D DETUNE** | 0 to 100 | **UNISON** operator | Moves **OP D DETUNE**. |
| **OP D PAN** | -100 to 100 | **UNISON** operator | Moves **OP D PAN**. |
| **OP D PW** | 0 to 100 | **PULSE** operator | Moves **OP D PW**. |
| **OP D BEND** | 0 to 127 |  | Moves **OP D BEND**. |
| **OP D TABLE X** | 0 to 127 | **TABLE** operator | Moves **OP D TABLE X**. |
| **OP D TABLE Y** | 0 to 127 | **CUBE** operator | Moves **OP D TABLE Y**. |
| **OP D TABLE Z** | 0 to 127 | **CUBE** operator | Moves **OP D TABLE Z**. |
| **OP D SAMPLE START** | 0 to 100 | **SAMPLE** operator | Moves **OP D SAMPLE START**. |
| **OP D VELOCITY** | 0 to 100 |  | Moves **OP D VELOCITY**. |
| **OP D VOWEL** | -100 to 100 | **VOICE** operator | Moves **OP D VOWEL**. |
| **OP D CONSONANTS** | 0 to 100 | **VOICE** operator | Moves **OP D CONSONANTS**. |
| **OP D BREATH** | 0 to 100 | **VOICE** operator | Moves **OP D BREATH**. |
| **OP D DAMP** | 0 to 100 | **PLUCK** operator | Moves **OP D DAMP**. |
| **OP D SNAP** | 0 to 100 | **DRUM** operator | Moves **OP D SNAP**. |
| **OP D ENV A** | 0 to 60000 |  | Moves **OP D ENV A**. |
| **OP D ENV D** | 0 to 60000 |  | Moves **OP D ENV D**. |
| **OP D ENV S** | 0 to 100 |  | Moves **OP D ENV S**. |
| **OP D ENV R** | 0 to 60000 |  | Moves **OP D ENV R**. |
| **OP D SUB** | 0 to 100 | **OSC** operator | Moves **OP D SUB**. |
| **OP D DENSITY** | 0 to 100 | **NOISE** operator | Moves **OP D DENSITY**. |
| **OP D PITCH MOD** | 0 to 200 | **PMOD** operator | Moves **OP D PITCH MOD**. |
| **OP D COARSE** | -48 to 48 | **SAMPLE** operator | Moves **OP D COARSE** in whole steps. |
| **OP D ORIGIN X** | -127 to 127 | **TABLE** operator | Moves **OP D ORIGIN X**. |
| **OP D ORIGIN Y** | -127 to 127 | **CUBE** operator | Moves **OP D ORIGIN Y**. |
| **OP D ORIGIN Z** | -127 to 127 | **CUBE** operator | Moves **OP D ORIGIN Z**. |
| **OP D FROM A** | -100 to 100 | **MATRIX** operator | Moves **OP D FROM A**. |
| **OP D FROM B** | -100 to 100 | **MATRIX** operator | Moves **OP D FROM B**. |
| **OP D FROM C** | -100 to 100 | **MATRIX** operator | Moves **OP D FROM C**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [Operators](ref-operators.md), [`sound`](lib-matrix.md#sound).

## VOICE

Moves the whole note, every operator at once.

Table: Controls of VOICE

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **PITCH** | -24 to 24 |  | Moves **PITCH**. |
| **BEND** | 0 to 127 |  | Moves **BEND**. |
| **DETUNE** | 0 to 50 | **UNISON** operator | Moves **DETUNE**. |
| **FM AMOUNT** | 0 to 2 | **FM** operator | Moves **FM AMOUNT**. |
| **TABLE X** | 0 to 127 | **TABLE** operator | Moves **TABLE X**. |
| **TABLE Y** | 0 to 127 | **CUBE** operator | Moves **TABLE Y**. |
| **TABLE Z** | 0 to 127 | **CUBE** operator | Moves **TABLE Z**. |
| **PULSE WIDTH** | -50 to 50 | **PULSE** operator | Moves **PULSE WIDTH**. |
| **SAMPLE START** | 0 to 1 | **SAMPLE** operator | Moves **SAMPLE START**. |
| **VOWEL** | -1 to 1 | **VOICE** operator | Moves **VOWEL**. |
| **VOICE PAN** | -1 to 1 |  | Moves **VOICE PAN**. |
| **VOICE VOLUME** | 0 to 2 |  | Moves **VOICE VOLUME**. |
| **VEC X** | -100 to 100 |  | Moves **VEC X**. |
| **VEC Y** | -100 to 100 |  | Moves **VEC Y**. |
| **GLIDE** | 0 to 5000 | **GLIDE** operator | Moves **GLIDE**. |
| **WIDTH** | 0 to 100 | **UNISON** operator | Moves **WIDTH**. |
| **ACCENT** | 0 to 100 | **ACCENT** operator | Moves **ACCENT**. |
| **SLOP** | 0 to 100 |  | Moves **SLOP**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [Modulation](../modulation.md).

## FILTER

Moves the controls of the filter of each note.

Table: Controls of FILTER

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **CUTOFF** | 0 to 127 |  | Moves **CUTOFF**. |
| **RESONANCE** | 0 to 127 |  | Moves **RESONANCE**. |
| **DRIVE** | 0 to 127 |  | Moves **DRIVE**. |
| **ENV** | -127 to 127 |  | Moves **ENV**. |
| **KEYTRACK** | 0 to 100 |  | Moves **KEYTRACK**. |
| **GRIT** | 0 to 127 |  | Moves **GRIT** in whole steps. |
| **FILTER SHAPE** | 0 to 127 | **SHAPE** operator | Moves **FILTER SHAPE**. |
| **FILTER 2 CUTOFF** | 0 to 127 | **FILTER2** operator | Moves **FILTER 2 CUTOFF**. |
| **FILTER 2 RESONANCE** | 0 to 127 | **FILTER2** operator | Moves **FILTER 2 RESONANCE**. |
| **FILTER 2 ENV** | -127 to 127 | **FILTER2** operator | Moves **FILTER 2 ENV**. |
| **FILTER 2 SHAPE** | 0 to 127 | **FILTER2** operator | Moves **FILTER 2 SHAPE**. |
| **FILTER 2 PUSH** | -24 to 24 | **FILTER2** operator | Moves **FILTER 2 PUSH**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Filters](ref-filters.md), [Filters](../filters.md).

## AMP

Moves the level of the whole sound.

Table: Controls of AMP

| Control | Range | Function |
| --- | --- | --- |
| **PATCH LEVEL** | 0 to 127 | Moves **PATCH LEVEL**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Modulation sources](ref-sources.md), [`sound`](lib-matrix.md#sound).

## ENVELOPES

Moves the times and the levels of the two envelopes. A route from VELOCITY or KEY sets them for each note.

Table: Controls of ENVELOPES

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **AMP ENV A** | 0 to 60000 |  | Moves **AMP ENV A**. |
| **AMP ENV D** | 0 to 60000 |  | Moves **AMP ENV D**. |
| **AMP ENV S** | 0 to 100 |  | Moves **AMP ENV S**. |
| **AMP ENV R** | 0 to 60000 |  | Moves **AMP ENV R**. |
| **MOD ENV A** | 0 to 60000 | **MENV** operator | Moves **MOD ENV A**. |
| **MOD ENV D** | 0 to 60000 | **MENV** operator | Moves **MOD ENV D**. |
| **MOD ENV S** | 0 to 100 | **MENV** operator | Moves **MOD ENV S**. |
| **MOD ENV R** | 0 to 60000 | **MENV** operator | Moves **MOD ENV R**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`env.value`](cmd-modulation.md#env-value), [Modulation](../modulation.md).

## LFOS

Moves the LFOs themselves. LFO 1 on the rate of LFO 2 speeds it up and slows it down.

Table: Controls of LFOS

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **LFO 1 RATE** | -64 to 64 | **LFO1** operator | Moves **LFO 1 RATE**. |
| **LFO 2 RATE** | -64 to 64 | **LFO2** operator | Moves **LFO 2 RATE**. |
| **LFO 3 RATE** | -64 to 64 | **LFO3** operator | Moves **LFO 3 RATE**. |
| **LFO 4 RATE** | -64 to 64 | **LFO4** operator | Moves **LFO 4 RATE**. |
| **LFO 1 SHAPE** | -127 to 127 | **LFO1** operator | Moves **LFO 1 SHAPE**. |
| **LFO 2 SHAPE** | -127 to 127 | **LFO2** operator | Moves **LFO 2 SHAPE**. |
| **LFO 3 SHAPE** | -127 to 127 | **LFO3** operator | Moves **LFO 3 SHAPE**. |
| **LFO 4 SHAPE** | -127 to 127 | **LFO4** operator | Moves **LFO 4 SHAPE**. |
| **LFO 1 AMOUNT** | 0 to 100 | **LFO1** operator | Moves **LFO 1 AMOUNT**. |
| **LFO 2 AMOUNT** | 0 to 100 | **LFO2** operator | Moves **LFO 2 AMOUNT**. |
| **LFO 3 AMOUNT** | 0 to 100 | **LFO3** operator | Moves **LFO 3 AMOUNT**. |
| **LFO 4 AMOUNT** | 0 to 100 | **LFO4** operator | Moves **LFO 4 AMOUNT**. |
| **LFO 1 DELAY** | 0 to 5000 | **LFO1** operator | Moves **LFO 1 DELAY**. |
| **LFO 2 DELAY** | 0 to 5000 | **LFO2** operator | Moves **LFO 2 DELAY**. |
| **LFO 3 DELAY** | 0 to 5000 | **LFO3** operator | Moves **LFO 3 DELAY**. |
| **LFO 4 DELAY** | 0 to 5000 | **LFO4** operator | Moves **LFO 4 DELAY**. |
| **LFO 1 GLIDE** | 0 to 100 | **LFO1G** operator | Moves **LFO 1 GLIDE**. |
| **LFO 2 GLIDE** | 0 to 100 | **LFO2G** operator | Moves **LFO 2 GLIDE**. |
| **LFO 3 GLIDE** | 0 to 100 | **LFO3G** operator | Moves **LFO 3 GLIDE**. |
| **LFO 4 GLIDE** | 0 to 100 | **LFO4G** operator | Moves **LFO 4 GLIDE**. |
| **LFO 1 Y** | 0 to 127 | **LFO1** operator | Moves **LFO 1 Y**. |
| **LFO 1 Z** | 0 to 127 | **LFO1** operator | Moves **LFO 1 Z**. |
| **LFO 1 SKEW** | -100 to 100 | **LFO1** operator | Moves **LFO 1 SKEW**. |
| **LFO 1 PHASE** | -360 to 360 | **LFO1** operator | Moves **LFO 1 PHASE**. |
| **LFO 2 Y** | 0 to 127 | **LFO2** operator | Moves **LFO 2 Y**. |
| **LFO 2 Z** | 0 to 127 | **LFO2** operator | Moves **LFO 2 Z**. |
| **LFO 2 SKEW** | -100 to 100 | **LFO2** operator | Moves **LFO 2 SKEW**. |
| **LFO 2 PHASE** | -360 to 360 | **LFO2** operator | Moves **LFO 2 PHASE**. |
| **LFO 3 Y** | 0 to 127 | **LFO3** operator | Moves **LFO 3 Y**. |
| **LFO 3 Z** | 0 to 127 | **LFO3** operator | Moves **LFO 3 Z**. |
| **LFO 3 SKEW** | -100 to 100 | **LFO3** operator | Moves **LFO 3 SKEW**. |
| **LFO 3 PHASE** | -360 to 360 | **LFO3** operator | Moves **LFO 3 PHASE**. |
| **LFO 4 Y** | 0 to 127 | **LFO4** operator | Moves **LFO 4 Y**. |
| **LFO 4 Z** | 0 to 127 | **LFO4** operator | Moves **LFO 4 Z**. |
| **LFO 4 SKEW** | -100 to 100 | **LFO4** operator | Moves **LFO 4 SKEW**. |
| **LFO 4 PHASE** | -360 to 360 | **LFO4** operator | Moves **LFO 4 PHASE**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [LFO shapes and rates](ref-lfo.md), [Modulation](../modulation.md).

## DAC

Moves the converters of the track, which make it sound older.

Table: Controls of DAC

| Control | Range | Function |
| --- | --- | --- |
| **AGE** | 0 to 127 | Moves **AGE**. |
| **BITS** | 8 to 16 | Moves **BITS** in whole steps. |
| **RATE** | 0 to 3 | Moves **RATE** in whole steps. |
| **CRUSH** | 0 to 100 | Moves **CRUSH**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Insert effects](ref-inserts.md), [Ageing and loss](../aging.md).

## SPEECH

Moves the speech of a voice operator: its speed, its size, its vibrato and its glide.

Table: Controls of SPEECH

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **SPEECH RATE** | 10 to 400 | **SING** operator | Moves **SPEECH RATE**. |
| **SPEECH SIZE** | 10 to 400 | **SING** operator | Moves **SPEECH SIZE**. |
| **SPEECH VIB** | 0 to 100 | **SING** operator | Moves **SPEECH VIB**. |
| **SPEECH GLIDE** | 0 to 100 | **SING** operator | Moves **SPEECH GLIDE**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Singing voices](ref-voices.md), [`voices`](lib-course.md#voices).

## SINGER

Moves the throat and the manner of a singing voice.

Table: Controls of SINGER

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **TRACT LENGTH** | 13 to 19 | **SING** operator | Moves **TRACT LENGTH**. |
| **RD** | 0.3 to 2.7 | **SING** operator | Moves **RD**. |
| **EFFORT** | 0 to 100 | **SING** operator | Moves **EFFORT**. |
| **RING** | 0 to 100 | **SING** operator | Moves **RING**. |
| **OPEN** | -100 to 100 | **SING** operator | Moves **OPEN**. |
| **TONGUE** | -100 to 100 | **SING** operator | Moves **TONGUE**. |
| **NASAL** | 0 to 100 | **SING** operator | Moves **NASAL**. |
| **GROWL** | 0 to 100 | **SING** operator | Moves **GROWL**. |
| **FRY** | 0 to 100 | **SING** operator | Moves **FRY**. |
| **VIB RATE** | 3 to 9 | **SING** operator | Moves **VIB RATE**. |
| **VIB ONSET** | 0 to 2000 | **SING** operator | Moves **VIB ONSET**. |
| **VIB REGULARITY** | 0 to 100 | **SING** operator | Moves **VIB REGULARITY**. |
| **SCOOP** | 0 to 100 | **SING** operator | Moves **SCOOP**. |
| **OVERSHOOT** | 0 to 100 | **SING** operator | Moves **OVERSHOOT**. |
| **DICTION** | 0 to 100 | **SING** operator | Moves **DICTION**. |
| **LEGATO** | 0 to 100 | **SING** operator | Moves **LEGATO**. |
| **SHAPE** | 0 to 100 | **SING** operator | Moves **SHAPE**. |
| **ENGINE** | 0 to 2 | **SING** operator | Moves **ENGINE** in whole steps. |
| **VOWEL PULL** | 0 to 100 | **SING** operator | Moves **VOWEL PULL**. |
| **BREATH SYNC** | 0 to 100 | **SING** operator | Moves **BREATH SYNC**. |
| **WHISTLE** | 0 to 100 | **SING** operator | Moves **WHISTLE**. |
| **WHISTLE N** | 2 to 16 | **WHISTLE** operator | Moves **WHISTLE N**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Singing voices](ref-voices.md), [`voices`](lib-course.md#voices).

## CHOIR

Moves how the singers of a choir differ from each other and where they stand.

Table: Controls of CHOIR

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **PURE** | 0 to 100 | **CHOIR** operator | Moves **PURE**. |
| **SCATTER** | 0 to 100 | **CHOIR** operator | Moves **SCATTER**. |
| **SPREAD** | 0 to 100 | **CHOIR** operator | Moves **SPREAD**. |
| **BLEND** | 0 to 100 | **CHOIR** operator | Moves **BLEND**. |
| **STAGE** | 0 to 100 | **CHOIR** operator | Moves **STAGE**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`voice.singers`](cmd-voice.md#voice-singers), [`voices`](lib-course.md#voices).

## TRACK/MIX

Moves the mixer channel of the track.

Table: Controls of TRACK/MIX

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **LEVEL** | 0 to 100 |  | Moves **LEVEL**. |
| **PAN** | -100 to 100 |  | Moves **PAN**. |
| **SEND A** | 0 to 100 |  | Moves **SEND A**. |
| **SEND B** | 0 to 100 |  | Moves **SEND B**. |
| **SEND C** | 0 to 100 |  | Moves **SEND C**. |
| **EQ LOW** | 0 to 127 |  | Moves **EQ LOW**. |
| **EQ MID** | 0 to 127 |  | Moves **EQ MID**. |
| **EQ MID FREQ** | 0 to 127 |  | Moves **EQ MID FREQ**. |
| **EQ HIGH** | 0 to 127 |  | Moves **EQ HIGH**. |
| **TRACK WIDTH** | 0 to 200 |  | Moves **TRACK WIDTH**. |
| **TRACK AZIMUTH** | -180 to 180 |  | Moves **TRACK AZIMUTH**. |
| **TRACK ELEVATION** | -90 to 90 |  | Moves **TRACK ELEVATION**. |
| **TRACK DISTANCE** | 0.5 to 50 |  | Moves **TRACK DISTANCE**. |
| **SEND D** | 0 to 100 |  | Moves **SEND D**. |
| **SEND E** | 0 to 100 |  | Moves **SEND E**. |
| **SEND F** | 0 to 100 |  | Moves **SEND F**. |
| **SEND G** | 0 to 100 |  | Moves **SEND G**. |
| **SEND H** | 0 to 100 |  | Moves **SEND H**. |
| **SEND I** | 0 to 100 |  | Moves **SEND I**. |
| **SEND J** | 0 to 100 |  | Moves **SEND J**. |
| **SEND K** | 0 to 100 |  | Moves **SEND K**. |
| **SEND L** | 0 to 100 |  | Moves **SEND L**. |
| **SEND M** | 0 to 100 |  | Moves **SEND M**. |
| **SEND N** | 0 to 100 |  | Moves **SEND N**. |
| **SEND O** | 0 to 100 |  | Moves **SEND O**. |
| **SEND P** | 0 to 100 |  | Moves **SEND P**. |
| **DEPTH** | 0 to 100 | **STAGE** operator | Moves **DEPTH**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`lane.add`](cmd-automation.md#lane-add), [Mixing](../mixing.md).

## INSERTS

Moves the controls of the three inserts by number. What P1 does depends on the insert, and the pages of the inserts list them in this order.

Table: Controls of INSERTS

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **INSERT 1 P1** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P1**. |
| **INSERT 1 P2** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P2**. |
| **INSERT 1 P3** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P3**. |
| **INSERT 1 P4** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P4**. |
| **INSERT 1 MIX** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 MIX**. |
| **INSERT 2 P1** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P1**. |
| **INSERT 2 P2** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P2**. |
| **INSERT 2 P3** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P3**. |
| **INSERT 2 P4** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P4**. |
| **INSERT 2 MIX** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 MIX**. |
| **INSERT 3 P1** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P1**. |
| **INSERT 3 P2** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P2**. |
| **INSERT 3 P3** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P3**. |
| **INSERT 3 P4** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P4**. |
| **INSERT 3 MIX** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 MIX**. |
| **INSERT 1 KEY HP** | 0 to 127 | **KEY** operator | Moves **INSERT 1 KEY HP**. |
| **INSERT 2 KEY HP** | 0 to 127 | **KEY** operator | Moves **INSERT 2 KEY HP**. |
| **INSERT 3 KEY HP** | 0 to 127 | **KEY** operator | Moves **INSERT 3 KEY HP**. |
| **INSERT 1 P5** | 0 to 100 | **USER** operator | Moves **INSERT 1 P5**. |
| **INSERT 1 P6** | 0 to 100 | **USER** operator | Moves **INSERT 1 P6**. |
| **INSERT 1 P7** | 0 to 100 | **USER** operator | Moves **INSERT 1 P7**. |
| **INSERT 1 P8** | 0 to 100 | **USER** operator | Moves **INSERT 1 P8**. |
| **INSERT 1 P9** | 0 to 100 | **USER** operator | Moves **INSERT 1 P9**. |
| **INSERT 1 P10** | 0 to 100 | **USER** operator | Moves **INSERT 1 P10**. |
| **INSERT 1 P11** | 0 to 100 | **USER** operator | Moves **INSERT 1 P11**. |
| **INSERT 1 P12** | 0 to 100 | **USER** operator | Moves **INSERT 1 P12**. |
| **INSERT 1 P13** | 0 to 100 | **USER** operator | Moves **INSERT 1 P13**. |
| **INSERT 1 P14** | 0 to 100 | **USER** operator | Moves **INSERT 1 P14**. |
| **INSERT 1 P15** | 0 to 100 | **USER** operator | Moves **INSERT 1 P15**. |
| **INSERT 1 P16** | 0 to 100 | **USER** operator | Moves **INSERT 1 P16**. |
| **INSERT 2 P5** | 0 to 100 | **USER** operator | Moves **INSERT 2 P5**. |
| **INSERT 2 P6** | 0 to 100 | **USER** operator | Moves **INSERT 2 P6**. |
| **INSERT 2 P7** | 0 to 100 | **USER** operator | Moves **INSERT 2 P7**. |
| **INSERT 2 P8** | 0 to 100 | **USER** operator | Moves **INSERT 2 P8**. |
| **INSERT 2 P9** | 0 to 100 | **USER** operator | Moves **INSERT 2 P9**. |
| **INSERT 2 P10** | 0 to 100 | **USER** operator | Moves **INSERT 2 P10**. |
| **INSERT 2 P11** | 0 to 100 | **USER** operator | Moves **INSERT 2 P11**. |
| **INSERT 2 P12** | 0 to 100 | **USER** operator | Moves **INSERT 2 P12**. |
| **INSERT 2 P13** | 0 to 100 | **USER** operator | Moves **INSERT 2 P13**. |
| **INSERT 2 P14** | 0 to 100 | **USER** operator | Moves **INSERT 2 P14**. |
| **INSERT 2 P15** | 0 to 100 | **USER** operator | Moves **INSERT 2 P15**. |
| **INSERT 2 P16** | 0 to 100 | **USER** operator | Moves **INSERT 2 P16**. |
| **INSERT 3 P5** | 0 to 100 | **USER** operator | Moves **INSERT 3 P5**. |
| **INSERT 3 P6** | 0 to 100 | **USER** operator | Moves **INSERT 3 P6**. |
| **INSERT 3 P7** | 0 to 100 | **USER** operator | Moves **INSERT 3 P7**. |
| **INSERT 3 P8** | 0 to 100 | **USER** operator | Moves **INSERT 3 P8**. |
| **INSERT 3 P9** | 0 to 100 | **USER** operator | Moves **INSERT 3 P9**. |
| **INSERT 3 P10** | 0 to 100 | **USER** operator | Moves **INSERT 3 P10**. |
| **INSERT 3 P11** | 0 to 100 | **USER** operator | Moves **INSERT 3 P11**. |
| **INSERT 3 P12** | 0 to 100 | **USER** operator | Moves **INSERT 3 P12**. |
| **INSERT 3 P13** | 0 to 100 | **USER** operator | Moves **INSERT 3 P13**. |
| **INSERT 3 P14** | 0 to 100 | **USER** operator | Moves **INSERT 3 P14**. |
| **INSERT 3 P15** | 0 to 100 | **USER** operator | Moves **INSERT 3 P15**. |
| **INSERT 3 P16** | 0 to 100 | **USER** operator | Moves **INSERT 3 P16**. |
| **INSERT 1 P17** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P17**. |
| **INSERT 1 P18** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P18**. |
| **INSERT 1 P19** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P19**. |
| **INSERT 1 P20** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P20**. |
| **INSERT 1 P21** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P21**. |
| **INSERT 1 P22** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P22**. |
| **INSERT 1 P23** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P23**. |
| **INSERT 1 P24** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P24**. |
| **INSERT 1 P25** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P25**. |
| **INSERT 1 P26** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P26**. |
| **INSERT 1 P27** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P27**. |
| **INSERT 1 P28** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P28**. |
| **INSERT 1 P29** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P29**. |
| **INSERT 1 P30** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P30**. |
| **INSERT 1 P31** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P31**. |
| **INSERT 1 P32** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P32**. |
| **INSERT 1 P33** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P33**. |
| **INSERT 1 P34** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P34**. |
| **INSERT 1 P35** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P35**. |
| **INSERT 1 P36** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P36**. |
| **INSERT 1 P37** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P37**. |
| **INSERT 1 P38** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P38**. |
| **INSERT 1 P39** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P39**. |
| **INSERT 1 P40** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P40**. |
| **INSERT 1 P41** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P41**. |
| **INSERT 1 P42** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P42**. |
| **INSERT 1 P43** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P43**. |
| **INSERT 1 P44** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P44**. |
| **INSERT 1 P45** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P45**. |
| **INSERT 1 P46** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P46**. |
| **INSERT 1 P47** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P47**. |
| **INSERT 1 P48** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P48**. |
| **INSERT 1 P49** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P49**. |
| **INSERT 1 P50** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P50**. |
| **INSERT 1 P51** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P51**. |
| **INSERT 1 P52** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P52**. |
| **INSERT 1 P53** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P53**. |
| **INSERT 1 P54** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P54**. |
| **INSERT 1 P55** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P55**. |
| **INSERT 1 P56** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P56**. |
| **INSERT 1 P57** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P57**. |
| **INSERT 1 P58** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P58**. |
| **INSERT 1 P59** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P59**. |
| **INSERT 1 P60** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P60**. |
| **INSERT 1 P61** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P61**. |
| **INSERT 1 P62** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P62**. |
| **INSERT 1 P63** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P63**. |
| **INSERT 1 P64** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P64**. |
| **INSERT 1 P65** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P65**. |
| **INSERT 1 P66** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P66**. |
| **INSERT 1 P67** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P67**. |
| **INSERT 1 P68** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P68**. |
| **INSERT 1 P69** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P69**. |
| **INSERT 1 P70** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P70**. |
| **INSERT 1 P71** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P71**. |
| **INSERT 1 P72** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P72**. |
| **INSERT 1 P73** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P73**. |
| **INSERT 1 P74** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P74**. |
| **INSERT 1 P75** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P75**. |
| **INSERT 1 P76** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P76**. |
| **INSERT 1 P77** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P77**. |
| **INSERT 1 P78** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P78**. |
| **INSERT 1 P79** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P79**. |
| **INSERT 1 P80** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P80**. |
| **INSERT 1 P81** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P81**. |
| **INSERT 1 P82** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P82**. |
| **INSERT 1 P83** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P83**. |
| **INSERT 1 P84** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P84**. |
| **INSERT 1 P85** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P85**. |
| **INSERT 1 P86** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P86**. |
| **INSERT 1 P87** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P87**. |
| **INSERT 1 P88** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P88**. |
| **INSERT 1 P89** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P89**. |
| **INSERT 1 P90** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P90**. |
| **INSERT 1 P91** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P91**. |
| **INSERT 1 P92** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P92**. |
| **INSERT 1 P93** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P93**. |
| **INSERT 1 P94** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P94**. |
| **INSERT 1 P95** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P95**. |
| **INSERT 1 P96** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P96**. |
| **INSERT 1 P97** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P97**. |
| **INSERT 1 P98** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P98**. |
| **INSERT 1 P99** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P99**. |
| **INSERT 1 P100** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P100**. |
| **INSERT 2 P17** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P17**. |
| **INSERT 2 P18** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P18**. |
| **INSERT 2 P19** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P19**. |
| **INSERT 2 P20** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P20**. |
| **INSERT 2 P21** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P21**. |
| **INSERT 2 P22** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P22**. |
| **INSERT 2 P23** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P23**. |
| **INSERT 2 P24** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P24**. |
| **INSERT 2 P25** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P25**. |
| **INSERT 2 P26** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P26**. |
| **INSERT 2 P27** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P27**. |
| **INSERT 2 P28** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P28**. |
| **INSERT 2 P29** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P29**. |
| **INSERT 2 P30** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P30**. |
| **INSERT 2 P31** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P31**. |
| **INSERT 2 P32** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P32**. |
| **INSERT 2 P33** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P33**. |
| **INSERT 2 P34** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P34**. |
| **INSERT 2 P35** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P35**. |
| **INSERT 2 P36** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P36**. |
| **INSERT 2 P37** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P37**. |
| **INSERT 2 P38** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P38**. |
| **INSERT 2 P39** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P39**. |
| **INSERT 2 P40** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P40**. |
| **INSERT 2 P41** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P41**. |
| **INSERT 2 P42** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P42**. |
| **INSERT 2 P43** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P43**. |
| **INSERT 2 P44** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P44**. |
| **INSERT 2 P45** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P45**. |
| **INSERT 2 P46** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P46**. |
| **INSERT 2 P47** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P47**. |
| **INSERT 2 P48** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P48**. |
| **INSERT 2 P49** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P49**. |
| **INSERT 2 P50** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P50**. |
| **INSERT 2 P51** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P51**. |
| **INSERT 2 P52** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P52**. |
| **INSERT 2 P53** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P53**. |
| **INSERT 2 P54** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P54**. |
| **INSERT 2 P55** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P55**. |
| **INSERT 2 P56** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P56**. |
| **INSERT 2 P57** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P57**. |
| **INSERT 2 P58** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P58**. |
| **INSERT 2 P59** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P59**. |
| **INSERT 2 P60** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P60**. |
| **INSERT 2 P61** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P61**. |
| **INSERT 2 P62** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P62**. |
| **INSERT 2 P63** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P63**. |
| **INSERT 2 P64** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P64**. |
| **INSERT 2 P65** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P65**. |
| **INSERT 2 P66** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P66**. |
| **INSERT 2 P67** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P67**. |
| **INSERT 2 P68** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P68**. |
| **INSERT 2 P69** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P69**. |
| **INSERT 2 P70** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P70**. |
| **INSERT 2 P71** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P71**. |
| **INSERT 2 P72** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P72**. |
| **INSERT 2 P73** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P73**. |
| **INSERT 2 P74** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P74**. |
| **INSERT 2 P75** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P75**. |
| **INSERT 2 P76** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P76**. |
| **INSERT 2 P77** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P77**. |
| **INSERT 2 P78** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P78**. |
| **INSERT 2 P79** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P79**. |
| **INSERT 2 P80** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P80**. |
| **INSERT 2 P81** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P81**. |
| **INSERT 2 P82** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P82**. |
| **INSERT 2 P83** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P83**. |
| **INSERT 2 P84** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P84**. |
| **INSERT 2 P85** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P85**. |
| **INSERT 2 P86** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P86**. |
| **INSERT 2 P87** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P87**. |
| **INSERT 2 P88** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P88**. |
| **INSERT 2 P89** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P89**. |
| **INSERT 2 P90** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P90**. |
| **INSERT 2 P91** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P91**. |
| **INSERT 2 P92** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P92**. |
| **INSERT 2 P93** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P93**. |
| **INSERT 2 P94** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P94**. |
| **INSERT 2 P95** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P95**. |
| **INSERT 2 P96** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P96**. |
| **INSERT 2 P97** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P97**. |
| **INSERT 2 P98** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P98**. |
| **INSERT 2 P99** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P99**. |
| **INSERT 2 P100** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P100**. |
| **INSERT 3 P17** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P17**. |
| **INSERT 3 P18** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P18**. |
| **INSERT 3 P19** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P19**. |
| **INSERT 3 P20** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P20**. |
| **INSERT 3 P21** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P21**. |
| **INSERT 3 P22** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P22**. |
| **INSERT 3 P23** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P23**. |
| **INSERT 3 P24** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P24**. |
| **INSERT 3 P25** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P25**. |
| **INSERT 3 P26** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P26**. |
| **INSERT 3 P27** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P27**. |
| **INSERT 3 P28** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P28**. |
| **INSERT 3 P29** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P29**. |
| **INSERT 3 P30** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P30**. |
| **INSERT 3 P31** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P31**. |
| **INSERT 3 P32** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P32**. |
| **INSERT 3 P33** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P33**. |
| **INSERT 3 P34** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P34**. |
| **INSERT 3 P35** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P35**. |
| **INSERT 3 P36** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P36**. |
| **INSERT 3 P37** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P37**. |
| **INSERT 3 P38** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P38**. |
| **INSERT 3 P39** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P39**. |
| **INSERT 3 P40** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P40**. |
| **INSERT 3 P41** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P41**. |
| **INSERT 3 P42** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P42**. |
| **INSERT 3 P43** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P43**. |
| **INSERT 3 P44** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P44**. |
| **INSERT 3 P45** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P45**. |
| **INSERT 3 P46** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P46**. |
| **INSERT 3 P47** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P47**. |
| **INSERT 3 P48** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P48**. |
| **INSERT 3 P49** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P49**. |
| **INSERT 3 P50** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P50**. |
| **INSERT 3 P51** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P51**. |
| **INSERT 3 P52** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P52**. |
| **INSERT 3 P53** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P53**. |
| **INSERT 3 P54** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P54**. |
| **INSERT 3 P55** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P55**. |
| **INSERT 3 P56** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P56**. |
| **INSERT 3 P57** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P57**. |
| **INSERT 3 P58** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P58**. |
| **INSERT 3 P59** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P59**. |
| **INSERT 3 P60** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P60**. |
| **INSERT 3 P61** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P61**. |
| **INSERT 3 P62** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P62**. |
| **INSERT 3 P63** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P63**. |
| **INSERT 3 P64** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P64**. |
| **INSERT 3 P65** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P65**. |
| **INSERT 3 P66** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P66**. |
| **INSERT 3 P67** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P67**. |
| **INSERT 3 P68** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P68**. |
| **INSERT 3 P69** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P69**. |
| **INSERT 3 P70** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P70**. |
| **INSERT 3 P71** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P71**. |
| **INSERT 3 P72** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P72**. |
| **INSERT 3 P73** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P73**. |
| **INSERT 3 P74** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P74**. |
| **INSERT 3 P75** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P75**. |
| **INSERT 3 P76** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P76**. |
| **INSERT 3 P77** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P77**. |
| **INSERT 3 P78** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P78**. |
| **INSERT 3 P79** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P79**. |
| **INSERT 3 P80** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P80**. |
| **INSERT 3 P81** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P81**. |
| **INSERT 3 P82** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P82**. |
| **INSERT 3 P83** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P83**. |
| **INSERT 3 P84** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P84**. |
| **INSERT 3 P85** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P85**. |
| **INSERT 3 P86** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P86**. |
| **INSERT 3 P87** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P87**. |
| **INSERT 3 P88** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P88**. |
| **INSERT 3 P89** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P89**. |
| **INSERT 3 P90** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P90**. |
| **INSERT 3 P91** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P91**. |
| **INSERT 3 P92** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P92**. |
| **INSERT 3 P93** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P93**. |
| **INSERT 3 P94** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P94**. |
| **INSERT 3 P95** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P95**. |
| **INSERT 3 P96** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P96**. |
| **INSERT 3 P97** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P97**. |
| **INSERT 3 P98** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P98**. |
| **INSERT 3 P99** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P99**. |
| **INSERT 3 P100** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P100**. |
| **INSERT 1 P101** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P101**. |
| **INSERT 1 P102** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P102**. |
| **INSERT 1 P103** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P103**. |
| **INSERT 1 P104** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P104**. |
| **INSERT 1 P105** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P105**. |
| **INSERT 1 P106** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P106**. |
| **INSERT 1 P107** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P107**. |
| **INSERT 1 P108** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P108**. |
| **INSERT 1 P109** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P109**. |
| **INSERT 1 P110** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P110**. |
| **INSERT 1 P111** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P111**. |
| **INSERT 1 P112** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P112**. |
| **INSERT 1 P113** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P113**. |
| **INSERT 1 P114** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P114**. |
| **INSERT 1 P115** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P115**. |
| **INSERT 1 P116** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P116**. |
| **INSERT 1 P117** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P117**. |
| **INSERT 1 P118** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P118**. |
| **INSERT 1 P119** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P119**. |
| **INSERT 1 P120** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P120**. |
| **INSERT 1 P121** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P121**. |
| **INSERT 1 P122** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P122**. |
| **INSERT 1 P123** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P123**. |
| **INSERT 1 P124** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P124**. |
| **INSERT 1 P125** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P125**. |
| **INSERT 1 P126** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P126**. |
| **INSERT 1 P127** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P127**. |
| **INSERT 1 P128** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P128**. |
| **INSERT 1 P129** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P129**. |
| **INSERT 1 P130** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P130**. |
| **INSERT 1 P131** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P131**. |
| **INSERT 1 P132** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P132**. |
| **INSERT 1 P133** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P133**. |
| **INSERT 1 P134** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P134**. |
| **INSERT 1 P135** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P135**. |
| **INSERT 1 P136** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P136**. |
| **INSERT 1 P137** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P137**. |
| **INSERT 1 P138** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P138**. |
| **INSERT 1 P139** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P139**. |
| **INSERT 1 P140** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P140**. |
| **INSERT 1 P141** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P141**. |
| **INSERT 1 P142** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P142**. |
| **INSERT 1 P143** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P143**. |
| **INSERT 1 P144** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P144**. |
| **INSERT 1 P145** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P145**. |
| **INSERT 1 P146** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P146**. |
| **INSERT 1 P147** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P147**. |
| **INSERT 1 P148** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P148**. |
| **INSERT 1 P149** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P149**. |
| **INSERT 1 P150** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P150**. |
| **INSERT 1 P151** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P151**. |
| **INSERT 1 P152** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P152**. |
| **INSERT 1 P153** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P153**. |
| **INSERT 1 P154** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P154**. |
| **INSERT 1 P155** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P155**. |
| **INSERT 1 P156** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P156**. |
| **INSERT 1 P157** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P157**. |
| **INSERT 1 P158** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P158**. |
| **INSERT 1 P159** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P159**. |
| **INSERT 1 P160** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P160**. |
| **INSERT 1 P161** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P161**. |
| **INSERT 1 P162** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P162**. |
| **INSERT 1 P163** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P163**. |
| **INSERT 1 P164** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P164**. |
| **INSERT 1 P165** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P165**. |
| **INSERT 1 P166** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P166**. |
| **INSERT 1 P167** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P167**. |
| **INSERT 1 P168** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P168**. |
| **INSERT 1 P169** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P169**. |
| **INSERT 1 P170** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P170**. |
| **INSERT 1 P171** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P171**. |
| **INSERT 1 P172** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P172**. |
| **INSERT 1 P173** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P173**. |
| **INSERT 1 P174** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P174**. |
| **INSERT 1 P175** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P175**. |
| **INSERT 1 P176** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P176**. |
| **INSERT 1 P177** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P177**. |
| **INSERT 1 P178** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P178**. |
| **INSERT 1 P179** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P179**. |
| **INSERT 1 P180** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P180**. |
| **INSERT 1 P181** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P181**. |
| **INSERT 1 P182** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P182**. |
| **INSERT 1 P183** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P183**. |
| **INSERT 1 P184** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P184**. |
| **INSERT 1 P185** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P185**. |
| **INSERT 1 P186** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P186**. |
| **INSERT 1 P187** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P187**. |
| **INSERT 1 P188** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P188**. |
| **INSERT 1 P189** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P189**. |
| **INSERT 1 P190** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P190**. |
| **INSERT 1 P191** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P191**. |
| **INSERT 1 P192** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P192**. |
| **INSERT 1 P193** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P193**. |
| **INSERT 1 P194** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P194**. |
| **INSERT 1 P195** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P195**. |
| **INSERT 1 P196** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P196**. |
| **INSERT 1 P197** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P197**. |
| **INSERT 1 P198** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P198**. |
| **INSERT 1 P199** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P199**. |
| **INSERT 1 P200** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P200**. |
| **INSERT 1 P201** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P201**. |
| **INSERT 1 P202** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P202**. |
| **INSERT 1 P203** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P203**. |
| **INSERT 1 P204** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P204**. |
| **INSERT 1 P205** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P205**. |
| **INSERT 1 P206** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P206**. |
| **INSERT 1 P207** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P207**. |
| **INSERT 1 P208** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P208**. |
| **INSERT 1 P209** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P209**. |
| **INSERT 1 P210** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P210**. |
| **INSERT 1 P211** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P211**. |
| **INSERT 1 P212** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P212**. |
| **INSERT 1 P213** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P213**. |
| **INSERT 1 P214** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P214**. |
| **INSERT 1 P215** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P215**. |
| **INSERT 1 P216** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P216**. |
| **INSERT 1 P217** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P217**. |
| **INSERT 1 P218** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P218**. |
| **INSERT 1 P219** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P219**. |
| **INSERT 1 P220** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P220**. |
| **INSERT 1 P221** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P221**. |
| **INSERT 1 P222** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P222**. |
| **INSERT 1 P223** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P223**. |
| **INSERT 1 P224** | 0 to 100 | **INSERT** operator | Moves **INSERT 1 P224**. |
| **INSERT 2 P101** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P101**. |
| **INSERT 2 P102** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P102**. |
| **INSERT 2 P103** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P103**. |
| **INSERT 2 P104** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P104**. |
| **INSERT 2 P105** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P105**. |
| **INSERT 2 P106** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P106**. |
| **INSERT 2 P107** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P107**. |
| **INSERT 2 P108** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P108**. |
| **INSERT 2 P109** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P109**. |
| **INSERT 2 P110** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P110**. |
| **INSERT 2 P111** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P111**. |
| **INSERT 2 P112** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P112**. |
| **INSERT 2 P113** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P113**. |
| **INSERT 2 P114** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P114**. |
| **INSERT 2 P115** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P115**. |
| **INSERT 2 P116** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P116**. |
| **INSERT 2 P117** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P117**. |
| **INSERT 2 P118** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P118**. |
| **INSERT 2 P119** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P119**. |
| **INSERT 2 P120** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P120**. |
| **INSERT 2 P121** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P121**. |
| **INSERT 2 P122** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P122**. |
| **INSERT 2 P123** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P123**. |
| **INSERT 2 P124** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P124**. |
| **INSERT 2 P125** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P125**. |
| **INSERT 2 P126** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P126**. |
| **INSERT 2 P127** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P127**. |
| **INSERT 2 P128** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P128**. |
| **INSERT 2 P129** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P129**. |
| **INSERT 2 P130** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P130**. |
| **INSERT 2 P131** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P131**. |
| **INSERT 2 P132** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P132**. |
| **INSERT 2 P133** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P133**. |
| **INSERT 2 P134** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P134**. |
| **INSERT 2 P135** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P135**. |
| **INSERT 2 P136** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P136**. |
| **INSERT 2 P137** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P137**. |
| **INSERT 2 P138** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P138**. |
| **INSERT 2 P139** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P139**. |
| **INSERT 2 P140** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P140**. |
| **INSERT 2 P141** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P141**. |
| **INSERT 2 P142** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P142**. |
| **INSERT 2 P143** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P143**. |
| **INSERT 2 P144** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P144**. |
| **INSERT 2 P145** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P145**. |
| **INSERT 2 P146** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P146**. |
| **INSERT 2 P147** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P147**. |
| **INSERT 2 P148** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P148**. |
| **INSERT 2 P149** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P149**. |
| **INSERT 2 P150** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P150**. |
| **INSERT 2 P151** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P151**. |
| **INSERT 2 P152** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P152**. |
| **INSERT 2 P153** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P153**. |
| **INSERT 2 P154** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P154**. |
| **INSERT 2 P155** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P155**. |
| **INSERT 2 P156** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P156**. |
| **INSERT 2 P157** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P157**. |
| **INSERT 2 P158** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P158**. |
| **INSERT 2 P159** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P159**. |
| **INSERT 2 P160** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P160**. |
| **INSERT 2 P161** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P161**. |
| **INSERT 2 P162** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P162**. |
| **INSERT 2 P163** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P163**. |
| **INSERT 2 P164** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P164**. |
| **INSERT 2 P165** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P165**. |
| **INSERT 2 P166** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P166**. |
| **INSERT 2 P167** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P167**. |
| **INSERT 2 P168** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P168**. |
| **INSERT 2 P169** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P169**. |
| **INSERT 2 P170** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P170**. |
| **INSERT 2 P171** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P171**. |
| **INSERT 2 P172** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P172**. |
| **INSERT 2 P173** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P173**. |
| **INSERT 2 P174** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P174**. |
| **INSERT 2 P175** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P175**. |
| **INSERT 2 P176** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P176**. |
| **INSERT 2 P177** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P177**. |
| **INSERT 2 P178** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P178**. |
| **INSERT 2 P179** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P179**. |
| **INSERT 2 P180** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P180**. |
| **INSERT 2 P181** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P181**. |
| **INSERT 2 P182** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P182**. |
| **INSERT 2 P183** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P183**. |
| **INSERT 2 P184** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P184**. |
| **INSERT 2 P185** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P185**. |
| **INSERT 2 P186** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P186**. |
| **INSERT 2 P187** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P187**. |
| **INSERT 2 P188** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P188**. |
| **INSERT 2 P189** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P189**. |
| **INSERT 2 P190** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P190**. |
| **INSERT 2 P191** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P191**. |
| **INSERT 2 P192** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P192**. |
| **INSERT 2 P193** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P193**. |
| **INSERT 2 P194** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P194**. |
| **INSERT 2 P195** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P195**. |
| **INSERT 2 P196** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P196**. |
| **INSERT 2 P197** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P197**. |
| **INSERT 2 P198** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P198**. |
| **INSERT 2 P199** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P199**. |
| **INSERT 2 P200** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P200**. |
| **INSERT 2 P201** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P201**. |
| **INSERT 2 P202** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P202**. |
| **INSERT 2 P203** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P203**. |
| **INSERT 2 P204** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P204**. |
| **INSERT 2 P205** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P205**. |
| **INSERT 2 P206** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P206**. |
| **INSERT 2 P207** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P207**. |
| **INSERT 2 P208** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P208**. |
| **INSERT 2 P209** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P209**. |
| **INSERT 2 P210** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P210**. |
| **INSERT 2 P211** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P211**. |
| **INSERT 2 P212** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P212**. |
| **INSERT 2 P213** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P213**. |
| **INSERT 2 P214** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P214**. |
| **INSERT 2 P215** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P215**. |
| **INSERT 2 P216** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P216**. |
| **INSERT 2 P217** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P217**. |
| **INSERT 2 P218** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P218**. |
| **INSERT 2 P219** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P219**. |
| **INSERT 2 P220** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P220**. |
| **INSERT 2 P221** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P221**. |
| **INSERT 2 P222** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P222**. |
| **INSERT 2 P223** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P223**. |
| **INSERT 2 P224** | 0 to 100 | **INSERT** operator | Moves **INSERT 2 P224**. |
| **INSERT 3 P101** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P101**. |
| **INSERT 3 P102** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P102**. |
| **INSERT 3 P103** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P103**. |
| **INSERT 3 P104** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P104**. |
| **INSERT 3 P105** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P105**. |
| **INSERT 3 P106** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P106**. |
| **INSERT 3 P107** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P107**. |
| **INSERT 3 P108** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P108**. |
| **INSERT 3 P109** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P109**. |
| **INSERT 3 P110** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P110**. |
| **INSERT 3 P111** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P111**. |
| **INSERT 3 P112** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P112**. |
| **INSERT 3 P113** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P113**. |
| **INSERT 3 P114** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P114**. |
| **INSERT 3 P115** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P115**. |
| **INSERT 3 P116** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P116**. |
| **INSERT 3 P117** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P117**. |
| **INSERT 3 P118** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P118**. |
| **INSERT 3 P119** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P119**. |
| **INSERT 3 P120** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P120**. |
| **INSERT 3 P121** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P121**. |
| **INSERT 3 P122** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P122**. |
| **INSERT 3 P123** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P123**. |
| **INSERT 3 P124** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P124**. |
| **INSERT 3 P125** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P125**. |
| **INSERT 3 P126** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P126**. |
| **INSERT 3 P127** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P127**. |
| **INSERT 3 P128** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P128**. |
| **INSERT 3 P129** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P129**. |
| **INSERT 3 P130** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P130**. |
| **INSERT 3 P131** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P131**. |
| **INSERT 3 P132** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P132**. |
| **INSERT 3 P133** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P133**. |
| **INSERT 3 P134** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P134**. |
| **INSERT 3 P135** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P135**. |
| **INSERT 3 P136** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P136**. |
| **INSERT 3 P137** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P137**. |
| **INSERT 3 P138** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P138**. |
| **INSERT 3 P139** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P139**. |
| **INSERT 3 P140** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P140**. |
| **INSERT 3 P141** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P141**. |
| **INSERT 3 P142** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P142**. |
| **INSERT 3 P143** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P143**. |
| **INSERT 3 P144** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P144**. |
| **INSERT 3 P145** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P145**. |
| **INSERT 3 P146** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P146**. |
| **INSERT 3 P147** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P147**. |
| **INSERT 3 P148** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P148**. |
| **INSERT 3 P149** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P149**. |
| **INSERT 3 P150** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P150**. |
| **INSERT 3 P151** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P151**. |
| **INSERT 3 P152** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P152**. |
| **INSERT 3 P153** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P153**. |
| **INSERT 3 P154** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P154**. |
| **INSERT 3 P155** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P155**. |
| **INSERT 3 P156** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P156**. |
| **INSERT 3 P157** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P157**. |
| **INSERT 3 P158** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P158**. |
| **INSERT 3 P159** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P159**. |
| **INSERT 3 P160** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P160**. |
| **INSERT 3 P161** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P161**. |
| **INSERT 3 P162** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P162**. |
| **INSERT 3 P163** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P163**. |
| **INSERT 3 P164** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P164**. |
| **INSERT 3 P165** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P165**. |
| **INSERT 3 P166** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P166**. |
| **INSERT 3 P167** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P167**. |
| **INSERT 3 P168** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P168**. |
| **INSERT 3 P169** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P169**. |
| **INSERT 3 P170** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P170**. |
| **INSERT 3 P171** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P171**. |
| **INSERT 3 P172** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P172**. |
| **INSERT 3 P173** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P173**. |
| **INSERT 3 P174** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P174**. |
| **INSERT 3 P175** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P175**. |
| **INSERT 3 P176** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P176**. |
| **INSERT 3 P177** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P177**. |
| **INSERT 3 P178** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P178**. |
| **INSERT 3 P179** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P179**. |
| **INSERT 3 P180** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P180**. |
| **INSERT 3 P181** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P181**. |
| **INSERT 3 P182** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P182**. |
| **INSERT 3 P183** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P183**. |
| **INSERT 3 P184** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P184**. |
| **INSERT 3 P185** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P185**. |
| **INSERT 3 P186** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P186**. |
| **INSERT 3 P187** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P187**. |
| **INSERT 3 P188** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P188**. |
| **INSERT 3 P189** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P189**. |
| **INSERT 3 P190** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P190**. |
| **INSERT 3 P191** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P191**. |
| **INSERT 3 P192** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P192**. |
| **INSERT 3 P193** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P193**. |
| **INSERT 3 P194** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P194**. |
| **INSERT 3 P195** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P195**. |
| **INSERT 3 P196** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P196**. |
| **INSERT 3 P197** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P197**. |
| **INSERT 3 P198** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P198**. |
| **INSERT 3 P199** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P199**. |
| **INSERT 3 P200** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P200**. |
| **INSERT 3 P201** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P201**. |
| **INSERT 3 P202** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P202**. |
| **INSERT 3 P203** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P203**. |
| **INSERT 3 P204** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P204**. |
| **INSERT 3 P205** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P205**. |
| **INSERT 3 P206** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P206**. |
| **INSERT 3 P207** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P207**. |
| **INSERT 3 P208** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P208**. |
| **INSERT 3 P209** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P209**. |
| **INSERT 3 P210** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P210**. |
| **INSERT 3 P211** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P211**. |
| **INSERT 3 P212** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P212**. |
| **INSERT 3 P213** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P213**. |
| **INSERT 3 P214** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P214**. |
| **INSERT 3 P215** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P215**. |
| **INSERT 3 P216** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P216**. |
| **INSERT 3 P217** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P217**. |
| **INSERT 3 P218** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P218**. |
| **INSERT 3 P219** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P219**. |
| **INSERT 3 P220** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P220**. |
| **INSERT 3 P221** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P221**. |
| **INSERT 3 P222** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P222**. |
| **INSERT 3 P223** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P223**. |
| **INSERT 3 P224** | 0 to 100 | **INSERT** operator | Moves **INSERT 3 P224**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Insert effects](ref-inserts.md), [The effects rack](../effects-rack.md).

## PADS

Moves the level, the place and the sends of each drum pad, or mutes it. A lane can mute a pad, and a route cannot.

Table: Controls of PADS

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **PAD 1 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 1 MUTE** in whole steps. |
| **PAD 2 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 2 MUTE** in whole steps. |
| **PAD 3 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 3 MUTE** in whole steps. |
| **PAD 4 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 4 MUTE** in whole steps. |
| **PAD 5 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 5 MUTE** in whole steps. |
| **PAD 6 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 6 MUTE** in whole steps. |
| **PAD 7 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 7 MUTE** in whole steps. |
| **PAD 8 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 8 MUTE** in whole steps. |
| **PAD 1 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 1 LEVEL**. |
| **PAD 1 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 1 PAN**. |
| **PAD 1 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 1 SEND A**. |
| **PAD 1 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 1 SEND B**. |
| **PAD 1 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 1 SEND C**. |
| **PAD 2 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 2 LEVEL**. |
| **PAD 2 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 2 PAN**. |
| **PAD 2 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 2 SEND A**. |
| **PAD 2 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 2 SEND B**. |
| **PAD 2 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 2 SEND C**. |
| **PAD 3 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 3 LEVEL**. |
| **PAD 3 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 3 PAN**. |
| **PAD 3 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 3 SEND A**. |
| **PAD 3 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 3 SEND B**. |
| **PAD 3 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 3 SEND C**. |
| **PAD 4 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 4 LEVEL**. |
| **PAD 4 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 4 PAN**. |
| **PAD 4 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 4 SEND A**. |
| **PAD 4 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 4 SEND B**. |
| **PAD 4 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 4 SEND C**. |
| **PAD 5 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 5 LEVEL**. |
| **PAD 5 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 5 PAN**. |
| **PAD 5 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 5 SEND A**. |
| **PAD 5 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 5 SEND B**. |
| **PAD 5 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 5 SEND C**. |
| **PAD 6 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 6 LEVEL**. |
| **PAD 6 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 6 PAN**. |
| **PAD 6 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 6 SEND A**. |
| **PAD 6 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 6 SEND B**. |
| **PAD 6 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 6 SEND C**. |
| **PAD 7 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 7 LEVEL**. |
| **PAD 7 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 7 PAN**. |
| **PAD 7 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 7 SEND A**. |
| **PAD 7 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 7 SEND B**. |
| **PAD 7 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 7 SEND C**. |
| **PAD 8 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 8 LEVEL**. |
| **PAD 8 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 8 PAN**. |
| **PAD 8 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 8 SEND A**. |
| **PAD 8 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 8 SEND B**. |
| **PAD 8 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 8 SEND C**. |
| **PAD 9 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 9 MUTE** in whole steps. |
| **PAD 10 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 10 MUTE** in whole steps. |
| **PAD 11 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 11 MUTE** in whole steps. |
| **PAD 12 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 12 MUTE** in whole steps. |
| **PAD 13 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 13 MUTE** in whole steps. |
| **PAD 14 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 14 MUTE** in whole steps. |
| **PAD 15 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 15 MUTE** in whole steps. |
| **PAD 16 MUTE** | 0 to 1 | **DRUMS** operator | Moves **PAD 16 MUTE** in whole steps. |
| **PAD 9 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 9 LEVEL**. |
| **PAD 9 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 9 PAN**. |
| **PAD 9 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 9 SEND A**. |
| **PAD 9 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 9 SEND B**. |
| **PAD 9 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 9 SEND C**. |
| **PAD 10 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 10 LEVEL**. |
| **PAD 10 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 10 PAN**. |
| **PAD 10 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 10 SEND A**. |
| **PAD 10 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 10 SEND B**. |
| **PAD 10 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 10 SEND C**. |
| **PAD 11 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 11 LEVEL**. |
| **PAD 11 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 11 PAN**. |
| **PAD 11 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 11 SEND A**. |
| **PAD 11 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 11 SEND B**. |
| **PAD 11 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 11 SEND C**. |
| **PAD 12 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 12 LEVEL**. |
| **PAD 12 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 12 PAN**. |
| **PAD 12 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 12 SEND A**. |
| **PAD 12 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 12 SEND B**. |
| **PAD 12 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 12 SEND C**. |
| **PAD 13 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 13 LEVEL**. |
| **PAD 13 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 13 PAN**. |
| **PAD 13 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 13 SEND A**. |
| **PAD 13 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 13 SEND B**. |
| **PAD 13 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 13 SEND C**. |
| **PAD 14 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 14 LEVEL**. |
| **PAD 14 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 14 PAN**. |
| **PAD 14 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 14 SEND A**. |
| **PAD 14 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 14 SEND B**. |
| **PAD 14 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 14 SEND C**. |
| **PAD 15 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 15 LEVEL**. |
| **PAD 15 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 15 PAN**. |
| **PAD 15 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 15 SEND A**. |
| **PAD 15 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 15 SEND B**. |
| **PAD 15 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 15 SEND C**. |
| **PAD 16 LEVEL** | 0 to 127 | **DRUMS** operator | Moves **PAD 16 LEVEL**. |
| **PAD 16 PAN** | -100 to 100 | **DRUMS** operator | Moves **PAD 16 PAN**. |
| **PAD 16 SEND A** | 0 to 100 | **DRUMS** operator | Moves **PAD 16 SEND A**. |
| **PAD 16 SEND B** | 0 to 100 | **DRUMS** operator | Moves **PAD 16 SEND B**. |
| **PAD 16 SEND C** | 0 to 100 | **DRUMS** operator | Moves **PAD 16 SEND C**. |
| **PAD 1 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 1 TUNE**. |
| **PAD 1 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 1 TONE**. |
| **PAD 1 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 1 SNAP**. |
| **PAD 1 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 1 DECAY**. |
| **PAD 2 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 2 TUNE**. |
| **PAD 2 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 2 TONE**. |
| **PAD 2 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 2 SNAP**. |
| **PAD 2 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 2 DECAY**. |
| **PAD 3 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 3 TUNE**. |
| **PAD 3 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 3 TONE**. |
| **PAD 3 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 3 SNAP**. |
| **PAD 3 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 3 DECAY**. |
| **PAD 4 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 4 TUNE**. |
| **PAD 4 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 4 TONE**. |
| **PAD 4 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 4 SNAP**. |
| **PAD 4 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 4 DECAY**. |
| **PAD 5 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 5 TUNE**. |
| **PAD 5 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 5 TONE**. |
| **PAD 5 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 5 SNAP**. |
| **PAD 5 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 5 DECAY**. |
| **PAD 6 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 6 TUNE**. |
| **PAD 6 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 6 TONE**. |
| **PAD 6 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 6 SNAP**. |
| **PAD 6 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 6 DECAY**. |
| **PAD 7 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 7 TUNE**. |
| **PAD 7 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 7 TONE**. |
| **PAD 7 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 7 SNAP**. |
| **PAD 7 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 7 DECAY**. |
| **PAD 8 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 8 TUNE**. |
| **PAD 8 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 8 TONE**. |
| **PAD 8 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 8 SNAP**. |
| **PAD 8 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 8 DECAY**. |
| **PAD 9 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 9 TUNE**. |
| **PAD 9 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 9 TONE**. |
| **PAD 9 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 9 SNAP**. |
| **PAD 9 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 9 DECAY**. |
| **PAD 10 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 10 TUNE**. |
| **PAD 10 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 10 TONE**. |
| **PAD 10 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 10 SNAP**. |
| **PAD 10 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 10 DECAY**. |
| **PAD 11 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 11 TUNE**. |
| **PAD 11 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 11 TONE**. |
| **PAD 11 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 11 SNAP**. |
| **PAD 11 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 11 DECAY**. |
| **PAD 12 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 12 TUNE**. |
| **PAD 12 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 12 TONE**. |
| **PAD 12 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 12 SNAP**. |
| **PAD 12 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 12 DECAY**. |
| **PAD 13 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 13 TUNE**. |
| **PAD 13 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 13 TONE**. |
| **PAD 13 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 13 SNAP**. |
| **PAD 13 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 13 DECAY**. |
| **PAD 14 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 14 TUNE**. |
| **PAD 14 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 14 TONE**. |
| **PAD 14 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 14 SNAP**. |
| **PAD 14 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 14 DECAY**. |
| **PAD 15 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 15 TUNE**. |
| **PAD 15 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 15 TONE**. |
| **PAD 15 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 15 SNAP**. |
| **PAD 15 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 15 DECAY**. |
| **PAD 16 TUNE** | -24 to 24 | **DRUMS** operator | Moves **PAD 16 TUNE**. |
| **PAD 16 TONE** | -127 to 127 | **DRUMS** operator | Moves **PAD 16 TONE**. |
| **PAD 16 SNAP** | -100 to 100 | **DRUMS** operator | Moves **PAD 16 SNAP**. |
| **PAD 16 DECAY** | -100 to 100 | **DRUMS** operator | Moves **PAD 16 DECAY**. |
| **PAD 1 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 1 DEPTH**. |
| **PAD 2 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 2 DEPTH**. |
| **PAD 3 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 3 DEPTH**. |
| **PAD 4 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 4 DEPTH**. |
| **PAD 5 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 5 DEPTH**. |
| **PAD 6 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 6 DEPTH**. |
| **PAD 7 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 7 DEPTH**. |
| **PAD 8 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 8 DEPTH**. |
| **PAD 9 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 9 DEPTH**. |
| **PAD 10 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 10 DEPTH**. |
| **PAD 11 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 11 DEPTH**. |
| **PAD 12 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 12 DEPTH**. |
| **PAD 13 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 13 DEPTH**. |
| **PAD 14 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 14 DEPTH**. |
| **PAD 15 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 15 DEPTH**. |
| **PAD 16 DEPTH** | 0 to 100 | **DRUMS** operator | Moves **PAD 16 DEPTH**. |

See also: [`lane.add`](cmd-automation.md#lane-add), [`mod.wire`](cmd-modulation.md#mod-wire), [Drum kits](../drum-kits.md).

## DRIVER

Moves the player of a chip track: its speed, its vibrato and its slides between notes.

Table: Controls of DRIVER

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **DRIVER SPEED** | 10 to 1000 | **DRIVER** operator | Moves **DRIVER SPEED**. |
| **VIB DEPTH** | 0 to 1200 | **DRIVER** operator | Moves **VIB DEPTH**. |
| **VIB SPEED** | 1 to 64 | **DRIVER** operator | Moves **VIB SPEED**. |
| **VIB DELAY** | 0 to 255 | **DRIVER** operator | Moves **VIB DELAY**. |
| **PORTAMENTO** | 0 to 400 | **DRIVER** operator | Moves **PORTAMENTO**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Chip sounds and the music driver](../chips.md).

## EFFECTS

Moves the first effect of a bus: FX A is on the first bus, FX B on the second, and so on. P1 to P4 are its controls, in the order the effect shows them.

Table: Controls of EFFECTS

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **FX A P1** | 0 to 100 |  | Moves **FX A P1**. |
| **FX A P2** | 0 to 100 |  | Moves **FX A P2**. |
| **FX A P3** | 0 to 100 |  | Moves **FX A P3**. |
| **FX A P4** | 0 to 100 |  | Moves **FX A P4**. |
| **FX B P1** | 0 to 100 |  | Moves **FX B P1**. |
| **FX B P2** | 0 to 100 |  | Moves **FX B P2**. |
| **FX B P3** | 0 to 100 |  | Moves **FX B P3**. |
| **FX B P4** | 0 to 100 |  | Moves **FX B P4**. |
| **FX C P1** | 0 to 100 |  | Moves **FX C P1**. |
| **FX C P2** | 0 to 100 |  | Moves **FX C P2**. |
| **FX C P3** | 0 to 100 |  | Moves **FX C P3**. |
| **FX C P4** | 0 to 100 |  | Moves **FX C P4**. |
| **FX D P1** | 0 to 100 |  | Moves **FX D P1**. |
| **FX D P2** | 0 to 100 |  | Moves **FX D P2**. |
| **FX D P3** | 0 to 100 |  | Moves **FX D P3**. |
| **FX D P4** | 0 to 100 |  | Moves **FX D P4**. |
| **FX E P1** | 0 to 100 |  | Moves **FX E P1**. |
| **FX E P2** | 0 to 100 |  | Moves **FX E P2**. |
| **FX E P3** | 0 to 100 |  | Moves **FX E P3**. |
| **FX E P4** | 0 to 100 |  | Moves **FX E P4**. |
| **FX F P1** | 0 to 100 |  | Moves **FX F P1**. |
| **FX F P2** | 0 to 100 |  | Moves **FX F P2**. |
| **FX F P3** | 0 to 100 |  | Moves **FX F P3**. |
| **FX F P4** | 0 to 100 |  | Moves **FX F P4**. |
| **FX G P1** | 0 to 100 |  | Moves **FX G P1**. |
| **FX G P2** | 0 to 100 |  | Moves **FX G P2**. |
| **FX G P3** | 0 to 100 |  | Moves **FX G P3**. |
| **FX G P4** | 0 to 100 |  | Moves **FX G P4**. |
| **FX H P1** | 0 to 100 |  | Moves **FX H P1**. |
| **FX H P2** | 0 to 100 |  | Moves **FX H P2**. |
| **FX H P3** | 0 to 100 |  | Moves **FX H P3**. |
| **FX H P4** | 0 to 100 |  | Moves **FX H P4**. |
| **FX I P1** | 0 to 100 |  | Moves **FX I P1**. |
| **FX I P2** | 0 to 100 |  | Moves **FX I P2**. |
| **FX I P3** | 0 to 100 |  | Moves **FX I P3**. |
| **FX I P4** | 0 to 100 |  | Moves **FX I P4**. |
| **FX J P1** | 0 to 100 |  | Moves **FX J P1**. |
| **FX J P2** | 0 to 100 |  | Moves **FX J P2**. |
| **FX J P3** | 0 to 100 |  | Moves **FX J P3**. |
| **FX J P4** | 0 to 100 |  | Moves **FX J P4**. |
| **FX K P1** | 0 to 100 |  | Moves **FX K P1**. |
| **FX K P2** | 0 to 100 |  | Moves **FX K P2**. |
| **FX K P3** | 0 to 100 |  | Moves **FX K P3**. |
| **FX K P4** | 0 to 100 |  | Moves **FX K P4**. |
| **FX L P1** | 0 to 100 |  | Moves **FX L P1**. |
| **FX L P2** | 0 to 100 |  | Moves **FX L P2**. |
| **FX L P3** | 0 to 100 |  | Moves **FX L P3**. |
| **FX L P4** | 0 to 100 |  | Moves **FX L P4**. |
| **FX M P1** | 0 to 100 |  | Moves **FX M P1**. |
| **FX M P2** | 0 to 100 |  | Moves **FX M P2**. |
| **FX M P3** | 0 to 100 |  | Moves **FX M P3**. |
| **FX M P4** | 0 to 100 |  | Moves **FX M P4**. |
| **FX N P1** | 0 to 100 |  | Moves **FX N P1**. |
| **FX N P2** | 0 to 100 |  | Moves **FX N P2**. |
| **FX N P3** | 0 to 100 |  | Moves **FX N P3**. |
| **FX N P4** | 0 to 100 |  | Moves **FX N P4**. |
| **FX O P1** | 0 to 100 |  | Moves **FX O P1**. |
| **FX O P2** | 0 to 100 |  | Moves **FX O P2**. |
| **FX O P3** | 0 to 100 |  | Moves **FX O P3**. |
| **FX O P4** | 0 to 100 |  | Moves **FX O P4**. |
| **FX P P1** | 0 to 100 |  | Moves **FX P P1**. |
| **FX P P2** | 0 to 100 |  | Moves **FX P P2**. |
| **FX P P3** | 0 to 100 |  | Moves **FX P P3**. |
| **FX P P4** | 0 to 100 |  | Moves **FX P P4**. |
| **STAGE SIZE** | 0 to 100 | **STAGE** operator | Moves **STAGE SIZE**. |
| **STAGE WALLS** | 0 to 100 | **STAGE** operator | Moves **STAGE WALLS**. |
| **STAGE LISTENER** | 0 to 100 | **STAGE** operator | Moves **STAGE LISTENER**. |
| **STAGE MIX** | 0 to 100 | **STAGE** operator | Moves **STAGE MIX**. |
| **BUS A PAN** | -100 to 100 | **STAGE** operator | Moves **BUS A PAN**. |
| **BUS A DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS A DEPTH**. |
| **BUS B PAN** | -100 to 100 | **STAGE** operator | Moves **BUS B PAN**. |
| **BUS B DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS B DEPTH**. |
| **BUS C PAN** | -100 to 100 | **STAGE** operator | Moves **BUS C PAN**. |
| **BUS C DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS C DEPTH**. |
| **BUS D PAN** | -100 to 100 | **STAGE** operator | Moves **BUS D PAN**. |
| **BUS D DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS D DEPTH**. |
| **BUS E PAN** | -100 to 100 | **STAGE** operator | Moves **BUS E PAN**. |
| **BUS E DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS E DEPTH**. |
| **BUS F PAN** | -100 to 100 | **STAGE** operator | Moves **BUS F PAN**. |
| **BUS F DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS F DEPTH**. |
| **BUS G PAN** | -100 to 100 | **STAGE** operator | Moves **BUS G PAN**. |
| **BUS G DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS G DEPTH**. |
| **BUS H PAN** | -100 to 100 | **STAGE** operator | Moves **BUS H PAN**. |
| **BUS H DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS H DEPTH**. |
| **BUS I PAN** | -100 to 100 | **STAGE** operator | Moves **BUS I PAN**. |
| **BUS I DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS I DEPTH**. |
| **BUS J PAN** | -100 to 100 | **STAGE** operator | Moves **BUS J PAN**. |
| **BUS J DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS J DEPTH**. |
| **BUS K PAN** | -100 to 100 | **STAGE** operator | Moves **BUS K PAN**. |
| **BUS K DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS K DEPTH**. |
| **BUS L PAN** | -100 to 100 | **STAGE** operator | Moves **BUS L PAN**. |
| **BUS L DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS L DEPTH**. |
| **BUS M PAN** | -100 to 100 | **STAGE** operator | Moves **BUS M PAN**. |
| **BUS M DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS M DEPTH**. |
| **BUS N PAN** | -100 to 100 | **STAGE** operator | Moves **BUS N PAN**. |
| **BUS N DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS N DEPTH**. |
| **BUS O PAN** | -100 to 100 | **STAGE** operator | Moves **BUS O PAN**. |
| **BUS O DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS O DEPTH**. |
| **BUS P PAN** | -100 to 100 | **STAGE** operator | Moves **BUS P PAN**. |
| **BUS P DEPTH** | 0 to 100 | **STAGE** operator | Moves **BUS P DEPTH**. |
| **STAGE LEVEL** | 0 to 100 | **STAGE** operator | Moves **STAGE LEVEL**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Insert effects](ref-inserts.md), [Mixing](../mixing.md).

## VIDEO

Moves the four pictures of the video, so that a track can move an image. The range is how far the control moves from its own setting.

Table: Controls of VIDEO

| Control | Range | Function |
| --- | --- | --- |
| **VID 1 FADER** | -255 to 255 | Moves **VID 1 FADER**. |
| **VID 1 ZOOM** | -512 to 512 | Moves **VID 1 ZOOM**. |
| **VID 1 X** | -320 to 320 | Moves **VID 1 X**. |
| **VID 1 Y** | -200 to 200 | Moves **VID 1 Y**. |
| **VID 1 ROT X** | -360 to 360 | Moves **VID 1 ROT X**. |
| **VID 1 ROT Y** | -360 to 360 | Moves **VID 1 ROT Y**. |
| **VID 1 ROT Z** | -360 to 360 | Moves **VID 1 ROT Z**. |
| **VID 1 SPEED** | -128 to 128 | Moves **VID 1 SPEED**. |
| **VID 2 FADER** | -255 to 255 | Moves **VID 2 FADER**. |
| **VID 2 ZOOM** | -512 to 512 | Moves **VID 2 ZOOM**. |
| **VID 2 X** | -320 to 320 | Moves **VID 2 X**. |
| **VID 2 Y** | -200 to 200 | Moves **VID 2 Y**. |
| **VID 2 ROT X** | -360 to 360 | Moves **VID 2 ROT X**. |
| **VID 2 ROT Y** | -360 to 360 | Moves **VID 2 ROT Y**. |
| **VID 2 ROT Z** | -360 to 360 | Moves **VID 2 ROT Z**. |
| **VID 2 SPEED** | -128 to 128 | Moves **VID 2 SPEED**. |
| **VID 3 FADER** | -255 to 255 | Moves **VID 3 FADER**. |
| **VID 3 ZOOM** | -512 to 512 | Moves **VID 3 ZOOM**. |
| **VID 3 X** | -320 to 320 | Moves **VID 3 X**. |
| **VID 3 Y** | -200 to 200 | Moves **VID 3 Y**. |
| **VID 3 ROT X** | -360 to 360 | Moves **VID 3 ROT X**. |
| **VID 3 ROT Y** | -360 to 360 | Moves **VID 3 ROT Y**. |
| **VID 3 ROT Z** | -360 to 360 | Moves **VID 3 ROT Z**. |
| **VID 3 SPEED** | -128 to 128 | Moves **VID 3 SPEED**. |
| **VID 4 FADER** | -255 to 255 | Moves **VID 4 FADER**. |
| **VID 4 ZOOM** | -512 to 512 | Moves **VID 4 ZOOM**. |
| **VID 4 X** | -320 to 320 | Moves **VID 4 X**. |
| **VID 4 Y** | -200 to 200 | Moves **VID 4 Y**. |
| **VID 4 ROT X** | -360 to 360 | Moves **VID 4 ROT X**. |
| **VID 4 ROT Y** | -360 to 360 | Moves **VID 4 ROT Y**. |
| **VID 4 ROT Z** | -360 to 360 | Moves **VID 4 ROT Z**. |
| **VID 4 SPEED** | -128 to 128 | Moves **VID 4 SPEED**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [Video](../video.md), [Modulation](../modulation.md).

## RACK

Moves the twelve knobs that a rack or a studio instrument gives to the track. In a rack, `design.ride` chooses which knobs they are.

Table: Controls of RACK

| Control | Range | Needs | Function |
| --- | --- | --- | --- |
| **RACK 1** | 0 to 100 | **RACK** operator | Moves **RACK 1**. |
| **RACK 2** | 0 to 100 | **RACK** operator | Moves **RACK 2**. |
| **RACK 3** | 0 to 100 | **RACK** operator | Moves **RACK 3**. |
| **RACK 4** | 0 to 100 | **RACK** operator | Moves **RACK 4**. |
| **RACK 5** | 0 to 100 | **RACK** operator | Moves **RACK 5**. |
| **RACK 6** | 0 to 100 | **RACK** operator | Moves **RACK 6**. |
| **RACK 7** | 0 to 100 | **RACK** operator | Moves **RACK 7**. |
| **RACK 8** | 0 to 100 | **RACK** operator | Moves **RACK 8**. |
| **RACK 9** | 0 to 100 | **RACK** operator | Moves **RACK 9**. |
| **RACK 10** | 0 to 100 | **RACK** operator | Moves **RACK 10**. |
| **RACK 11** | 0 to 100 | **RACK** operator | Moves **RACK 11**. |
| **RACK 12** | 0 to 100 | **RACK** operator | Moves **RACK 12**. |

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`lane.add`](cmd-automation.md#lane-add), [`design.ride`](cmd-design.md#design-ride), [Modular racks](../racks.md).

## Related topics

- [Modulation](../modulation.md)
- [Automation](../automation.md)
- [The sound of a track](../sound.md)
