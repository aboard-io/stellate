# The cabinet-control library

<!-- reference -->

THE CABINET modules, the controllers and the mixers: the 960 sequential controller, the 962 sequential switch, the 961.

```text
use "cabinet-control"
```

It brings in [`east`](lib-east.md), and their functions work too.

Table: Functions of cabinet-control

| Function | What it does |
| --- | --- |
| [`seq960`](#seq960) | The first 960 sequential controller, made of oscillators and comparators and kept for the scripts that set its nodes by name; "cabinet-sequence" has the one on the menu, sequencer960. |
| [`switch962`](#switch962) | THE FIRST 962 SWITCH, for the 960 above (shift962 in "cabinet-sequence" is the one on the menu) The 962 sequential switch: three inputs, one at a time to OUT, moving on each time a 960's row starts over, so its three rows play one after another as a row of 24. |
| [`interface961`](#interface961) | @module CABINET 961 INTERFACE 0.5 0.01 The 961 interface: any signal made a trigger. |
| [`mixercp3`](#mixercp3) | @module CABINET CP3 MIXER The CP3 console mixer: four signals, a level each, OUTPUT the whole, and the same upside down at INVERTED. |
| [`attenuators995`](#attenuators995) | @module CABINET 995 ATTENUATORS The 995: three attenuators, a level each between a cable's two ends (a sequencer's row made a smaller interval, an envelope made a gentler sweep). |
| [`multiple`](#multiple) | @module CABINET MULTIPLE A multiple: one signal to four jacks, to send a gate or a pitch to several modules. |
| [`matrix984`](#matrix984) | @module CABINET 984 MATRIX The 984 matrix mixer: four inputs (A to D) into four outputs, a level at each crossing (B3: input B into output 3). |

## seq960

```text
seq960(r, name, rate)
```

The first 960 sequential controller, made of oscillators and comparators and kept for the scripts that set its nodes by name; "cabinet-sequence" has the one on the menu, sequencer960. Eight stages a row, three rows (A, B and C), stepped RATE times a second from the key. Each stage has a knob a row (A1 to C8, octaves into a FREQ input) and a switch, PLAY 1 to 8: 1 plays, 0 skips it. Skip the last stages and the row starts over sooner. RESET (a gate) sends it back to stage 1. Jacks in: RATE CV (octaves), RESET. Out: ROW A, ROW B, ROW C, CLOCK (a gate a stage), STAGE 1 to STAGE 8 (a gate while each plays).

Table: Parameters of seq960

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## switch962

```text
switch962(r, name, seq)
```

THE FIRST 962 SWITCH, for the 960 above (shift962 in "cabinet-sequence" is the one on the menu) The 962 sequential switch: three inputs, one at a time to OUT, moving on each time a 960's row starts over, so its three rows play one after another as a row of 24. It is wired behind the panel to the 960 made before it in the rack. Jacks in: IN 1, IN 2, IN 3. Out: OUT, and STAGE 1 to STAGE 3 (a gate while each input is out).

Table: Parameters of switch962

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `seq` |  |  |

## interface961

```text
interface961(r, name, threshold, length)
```

@module CABINET 961 INTERFACE 0.5 0.01 The 961 interface: any signal made a trigger. GATE is on while IN is over THRESHOLD; TRIGGER is a short pulse, LENGTH seconds, each time it goes over (a drum's hits firing an envelope). Jacks: IN; GATE, TRIGGER. Knobs: THRESHOLD, LENGTH.

Table: Parameters of interface961

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `threshold` |  |  |
| `length` |  |  |

## mixercp3

```text
mixercp3(r, name)
```

@module CABINET CP3 MIXER The CP3 console mixer: four signals, a level each, OUTPUT the whole, and the same upside down at INVERTED. Jacks: IN 1 to IN 4; OUT, INVERTED. Knobs: LEVEL 1 to LEVEL 4, OUTPUT.

Table: Parameters of mixercp3

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## attenuators995

```text
attenuators995(r, name)
```

@module CABINET 995 ATTENUATORS The 995: three attenuators, a level each between a cable's two ends (a sequencer's row made a smaller interval, an envelope made a gentler sweep). Jacks: IN 1 to IN 3; OUT 1 to OUT 3. Knobs: LEVEL 1 to LEVEL 3.

Table: Parameters of attenuators995

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## multiple

```text
multiple(r, name)
```

@module CABINET MULTIPLE A multiple: one signal to four jacks, to send a gate or a pitch to several modules. Jacks: IN; OUT 1 to OUT 4.

Table: Parameters of multiple

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## matrix984

```text
matrix984(r, name)
```

@module CABINET 984 MATRIX The 984 matrix mixer: four inputs (A to D) into four outputs, a level at each crossing (B3: input B into output 3). It starts with each input to its own output. Jacks: IN A to IN D; OUT 1 to OUT 4. Knobs: A1 to D4.

Table: Parameters of matrix984

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
