# The cabinet-systems library

<!-- reference -->

THE CABINET SYSTEMS: the three cabinets the numbered panels were sold in, each built whole by one word and left.

```text
use "cabinet-systems"
```

It brings in [`cabinet`](lib-cabinet.md), and their functions work too.

Table: Functions of cabinet-systems

| Function | What it does |
| --- | --- |
| [`unpatch`](#unpatch) | Pull the cable out of input jack B: unpatch(c.lp.cv3). |
| [`cabnode`](#cabnode) | A system's node, by its module's name and its part: cabnode("960 SEQUENCER", "a1") is stage 1's knob on row A. |
| [`cabdrift`](#cabdrift) | Every oscillator of the system C drifting CENTS at most either way, as one that has aged that far: the driver's DRIFT (its bank) and each 921's own, the 921s by name (VCOS). |
| [`cabinet15`](#cabinet15) | THE 15: one cabinet. |
| [`cabinet35`](#cabinet35) | THE 35: two cabinets. |
| [`cabinet55`](#cabinet55) | THE 55: the whole system, four rows of panels. |
| [`seqrow`](#seqrow) | A row of the 960: its eight knobs (ROW "a", "b" or "c") set to TUNE, octaves into a FREQ input (0.583 a fifth). |
| [`seqtune`](#seqtune) | The same for any of a rack's 960s, by its NAME. |
| [`ladderalone`](#ladderalone) | The 904A on its own: the 904C's cable out of its CV 3 (patch its IN yourself), its CUTOFF at CUT, its REGEN at REGEN. |

## unpatch

```text
unpatch(b)
```

Pull the cable out of input jack B: unpatch(c.lp.cv3).

Table: Parameters of unpatch

| Parameter | Type | Description |
| --- | --- | --- |
| `b` |  |  |

## cabnode

```text
cabnode(name, p)
```

A system's node, by its module's name and its part: cabnode("960 SEQUENCER", "a1") is stage 1's knob on row A.

Table: Parameters of cabnode

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `p` |  |  |

## cabdrift

```text
cabdrift(c, cents, vcos)
```

Every oscillator of the system C drifting CENTS at most either way, as one that has aged that far: the driver's DRIFT (its bank) and each 921's own, the 921s by name (VCOS). The older systems, the 15 and the 35, wander more than the 55 as they are made.

Table: Parameters of cabdrift

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `cents` |  |  |
| `vcos` |  |  |

## cabinet15

```text
cabinet15(r)
```

THE 15: one cabinet. Top row: the 921A driver and its two 921B oscillators, a 921 of its own, the 903A noise and the CP3 mixer. Bottom row: the 904A ladder, two 911 envelopes, the 911A trigger delay, the 902 amplifier, the 995 attenuators and a multiple. The 951 keyboard sits in front.

Table: Parameters of cabinet15

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## cabinet35

```text
cabinet35(r)
```

THE 35: two cabinets. The upper: the 921A driver and three 921B oscillators, two 921s of their own, the 901 LFO, the 903A noise, two CP3 mixers. The lower: the 904A, 904B and 904C, the 907 fixed filter, three 911 envelopes, the 911A trigger delay, two 902 amplifiers, the 995 attenuators, two multiples and the 905 reverb. In front, the 951 keyboard and the 956 ribbon.

Table: Parameters of cabinet35

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## cabinet55

```text
cabinet55(r, rate)
```

THE 55: the whole system, four rows of panels. The controllers on top: two 960 sequencers, the 962 switch between them, the 961 interface, the 993 trigger panel, the 994 multiples, the keyboard and the ribbon. Under them the oscillators: two banks, each a 921A driver and three 921Bs, then a 921 of its own, the 901 LFO, the noise and the attenuators. Then the mixers and filters: two CP3s, the 984 matrix, the 904A, 904B and 904C, the 914 filter bank and the 907. At the bottom the 1630, three 911 envelopes, the 911A trigger delay, the 912 follower, three 902 amplifiers, the multiples and the 905. Both sequencers run at RATE stages a second. A module left without cables costs nothing.

Table: Parameters of cabinet55

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `rate` |  |  |

## seqrow

```text
seqrow(row, tune)
```

A row of the 960: its eight knobs (ROW "a", "b" or "c") set to TUNE, octaves into a FREQ input (0.583 a fifth).

Table: Parameters of seqrow

| Parameter | Type | Description |
| --- | --- | --- |
| `row` |  |  |
| `tune` |  |  |

## seqtune

```text
seqtune(name, row, tune)
```

The same for any of a rack's 960s, by its NAME. Row C is the sequencer's own, the one TIMING reads.

Table: Parameters of seqtune

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `row` |  |  |
| `tune` |  |  |

## ladderalone

```text
ladderalone(c, cut, regen)
```

The 904A on its own: the 904C's cable out of its CV 3 (patch its IN yourself), its CUTOFF at CUT, its REGEN at REGEN.

Table: Parameters of ladderalone

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
| `cut` |  |  |
| `regen` |  |  |
