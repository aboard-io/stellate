# The euro-sequence library

<!-- reference -->

EURORACK modules: clocks and sequencers. A library (use "euro-systems" brings them all). A clock here is a gate; every.

```text
use "euro-sequence"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-sequence

| Function | What it does |
| --- | --- |
| [`clocks`](#clocks) | @module EURO CLOCK The song's beat as gates: BEATS is the length of one (a quarter: sixteenths). |
| [`sequencer8`](#sequencer8) | @module EURO SEQUENCER Eight steps: a pitch and a switch each. |
| [`notes`](#notes) | The steps of the sequencer NAME: VALUES in semitones, a "-" for a step that is off. |
| [`buttons`](#buttons) | Rows of switches on one clock. |
| [`triggers8`](#triggers8) | @module EURO TRIGGERS Four rows of eight switches, a gate from each. |
| [`triggers16`](#triggers16) | @module EURO BIG TRIGGERS Three rows of sixteen switches, a bar of sixteenths: a drum machine's buttons. |
| [`beats`](#beats) | The switches of row L ("a" to "d") of the module NAME: a text of x and anything else. |
| [`spreadbeats`](#spreadbeats) | @module EURO SPREAD BEATS HITS gates spread as evenly as they can be over STEPS steps, from three in eight to seven in sixteen. |
| [`switch4`](#switch4) | @module EURO SWITCH Four in, one out: each CLOCK moves on to the next. |

## clocks

```text
clocks(r, name)
```

@module EURO CLOCK The song's beat as gates: BEATS is the length of one (a quarter: sixteenths). Half as fast, a quarter, an eighth.

Table: Parameters of clocks

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## sequencer8

```text
sequencer8(r, name)
```

@module EURO SEQUENCER Eight steps: a pitch and a switch each. CV is the step's pitch, GLIDE the same sloping to the next, GATE on while a step that is switched on starts. STEPS is how many it plays.

Table: Parameters of sequencer8

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## notes

```text
notes(name, values)
```

The steps of the sequencer NAME: VALUES in semitones, a "-" for a step that is off. As many steps as there are.

Table: Parameters of notes

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `values` |  |  |

## buttons

```text
buttons(m, rows, steps)
```

Rows of switches on one clock.

Table: Parameters of buttons

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `rows` |  |  |
| `steps` |  |  |

## triggers8

```text
triggers8(r, name)
```

@module EURO TRIGGERS Four rows of eight switches, a gate from each.

Table: Parameters of triggers8

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## triggers16

```text
triggers16(r, name)
```

@module EURO BIG TRIGGERS Three rows of sixteen switches, a bar of sixteenths: a drum machine's buttons.

Table: Parameters of triggers16

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## beats

```text
beats(name, l, text)
```

The switches of row L ("a" to "d") of the module NAME: a text of x and anything else.

Table: Parameters of beats

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `l` |  |  |
| `text` |  |  |

## spreadbeats

```text
spreadbeats(r, name)
```

@module EURO SPREAD BEATS HITS gates spread as evenly as they can be over STEPS steps, from three in eight to seven in sixteen. TURN starts the pattern later. REST is every step that has no hit.

Table: Parameters of spreadbeats

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## switch4

```text
switch4(r, name)
```

@module EURO SWITCH Four in, one out: each CLOCK moves on to the next. STEPS is how many it goes through.

Table: Parameters of switch4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
