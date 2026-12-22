# The cabinet-sequence library

<!-- reference -->

THE CABINET modules, the sequencers and what routes their triggers: the 960 sequential controller, the 962 sequential.

```text
use "cabinet-sequence"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of cabinet-sequence

| Function | What it does |
| --- | --- |
| [`rowknobs`](#rowknobs) | The row's knobs as names: rowknobs("A", 8) is {v1: "A1", v2: "A2" ...}, for a node's KNOBS. |
| [`stagegates`](#stagegates) | A gate a stage, STAGE 1 up to STAGES, read off the STEPS node SEQ. |
| [`paced`](#paced) | What a sequencer's clock runs at: RATE stages a second, moved in octaves by RATE CV. |
| [`sequencer960`](#sequencer960) | @module CABINET 960 SEQUENCER 4 The 960 sequential controller: eight stages, three rows of a knob each (A1 to C8, octaves into a FREQ input), RATE stages a second. |
| [`shift962`](#shift962) | @module CABINET 962 SWITCH The 962 sequential switch: three inputs, one at a time to OUT, moving on at each pulse at SHIFT and round again; RESET goes back to the first. |
| [`chained`](#chained) | The 962 SW moved on behind the panel by the 960 SEQ: each time its row starts over. |
| [`triggers993`](#triggers993) | @module CABINET 993 TRIGGERS The 993 trigger and envelope voltages: the patches a player makes most, on switches. |
| [`multiples994`](#multiples994) | @module CABINET 994 MULTIPLES The 994 dual multiples: two signals, each to three jacks. |

## rowknobs

```text
rowknobs(letter, stages)
```

The row's knobs as names: rowknobs("A", 8) is {v1: "A1", v2: "A2" ...}, for a node's KNOBS.

Table: Parameters of rowknobs

| Parameter | Type | Description |
| --- | --- | --- |
| `letter` |  |  |
| `stages` |  |  |

## stagegates

```text
stagegates(m, seq, stages)
```

A gate a stage, STAGE 1 up to STAGES, read off the STEPS node SEQ. Returns their jacks.

Table: Parameters of stagegates

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `seq` |  |  |
| `stages` |  |  |

## paced

```text
paced(m, rate)
```

What a sequencer's clock runs at: RATE stages a second, moved in octaves by RATE CV. Returns {hz, cv}.

Table: Parameters of paced

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `rate` |  |  |

## sequencer960

```text
sequencer960(r, name, rate)
```

@module CABINET 960 SEQUENCER 4 The 960 sequential controller: eight stages, three rows of a knob each (A1 to C8, octaves into a FREQ input), RATE stages a second. PLAY 1 to 8: 0 skips the stage. TIMING turns row C from a voltage into time: at 1 a stage plays an octave faster for each octave its C knob is up. RUN at 0 stops the clock, and a pulse at SHIFT moves on a stage by hand or from another clock; RESET goes back to the first. Jacks in: RATE CV (octaves), SHIFT, RESET. Out: ROW A, ROW B, ROW C, CLOCK (a gate a stage), STAGE 1 to STAGE 8 (a gate while each plays).

Table: Parameters of sequencer960

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## shift962

```text
shift962(r, name)
```

@module CABINET 962 SWITCH The 962 sequential switch: three inputs, one at a time to OUT, moving on at each pulse at SHIFT and round again; RESET goes back to the first. Two or three rows into it and a 960's STAGE 1 into SHIFT chain eight stages into 24. STAGES at 2 leaves the third out. Jacks in: IN 1, IN 2, IN 3, SHIFT, RESET. Out: OUT, STAGE 1 to STAGE 3.

Table: Parameters of shift962

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## chained

```text
chained(sw, seq)
```

The 962 SW moved on behind the panel by the 960 SEQ: each time its row starts over.

Table: Parameters of chained

| Parameter | Type | Description |
| --- | --- | --- |
| `sw` |  |  |
| `seq` |  |  |

## triggers993

```text
triggers993(r, name)
```

@module CABINET 993 TRIGGERS The 993 trigger and envelope voltages: the patches a player makes most, on switches. Two controllers come in at TRIG 1 (the key until another is cabled) and TRIG 2; FROM 1 to 3 says which of them fires each trigger out, 0 the first and 1 the second. Three envelopes come in, and E1 TO V1 to E3 TO V2 at 1 send each to either control voltage out. Jacks in: TRIG 1, TRIG 2, ENV 1 to ENV 3. Out: T OUT 1 to T OUT 3, CV OUT 1, CV OUT 2.

Table: Parameters of triggers993

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## multiples994

```text
multiples994(r, name)
```

@module CABINET 994 MULTIPLES The 994 dual multiples: two signals, each to three jacks. Jacks in: IN A, IN B. Out: A 1 to A 3, B 1 to B 3.

Table: Parameters of multiples994

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
