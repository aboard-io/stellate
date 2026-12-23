# The euro-tools library

<!-- reference -->

EURORACK modules: switches, clocks and voltages. A library (use "euro-systems" brings them all).

```text
use "euro-tools"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-tools

| Function | What it does |
| --- | --- |
| [`ctl`](#ctl) | A signal as a control. |
| [`steady`](#steady) | A number with no knob. |
| [`normal`](#normal) | An input that has FROM in it until a cord takes its place. |
| [`count`](#count) | A knob of whole numbers. |
| [`blip`](#blip) | A pulse of a few ms each time GATE rises. |
| [`of1`](#of1) | FROM through a formula over A. |
| [`of2`](#of2) |  |
| [`addressed`](#addressed) | Which of eight: the knob, what CV adds, and the CLOCK's count, round STEPS. |
| [`manytoone`](#manytoone) | @module EURO MANY TO ONE Eight in, one out. |
| [`onetomany`](#onetomany) | @module EURO ONE TO MANY One in, eight out: what comes in goes to the one that PLACE, its CV and the CLOCK say. |
| [`handdown`](#handdown) | @module EURO HAND DOWN A voltage passed along a line. |
| [`director`](#director) | @module EURO DIRECTOR Eight steps played any way: FORWARD, BACK, SWING (there and back), RANDOM, or where PLACE CV says. |
| [`chordfinder`](#chordfinder) | @module EURO CHORD FINDER The nearest note of a GRID: the song's scale, octaves, fifths, a chord or a scale on ROOT, which counts from the key played. |
| [`ratchet`](#ratchet) | @module EURO RATCHET The song's beat, each split into TIMES: a roll. |
| [`divider`](#divider) | @module EURO DIVIDER Any clock, divided four ways at once: DOUBLES 2 4 8 16, PRIMES 3 5 7 11, or COUNT 3 4 5 6. |
| [`gatetools`](#gatetools) | @module EURO GATE TOOLS What can be made of a gate. |
| [`mostleast`](#mostleast) | @module EURO MOST AND LEAST Four signals: MOST is always the largest of them, LEAST the smallest, MIDDLE what is halfway between those two. |
| [`cvenvelope`](#cvenvelope) | @module EURO CV ENVELOPE Attack, decay, sustain and release, each with an input: the times in octaves, the sustain added. |
| [`quarters`](#quarters) | @module EURO QUARTERS One slow wave at four places, a quarter of a cycle apart: OUT 1 to OUT 4, what goes round a circle. |
| [`latelfo`](#latelfo) | @module EURO LATE LFO Vibrato as a player does it: nothing for WAIT, then it comes in over FADE. |

## ctl

```text
ctl(m, part, from)
```

A signal as a control.

Table: Parameters of ctl

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `from` |  |  |

## steady

```text
steady(m, part, v)
```

A number with no knob.

Table: Parameters of steady

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `v` |  |  |

## normal

```text
normal(m, part, label, from)
```

An input that has FROM in it until a cord takes its place.

Table: Parameters of normal

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `label` |  |  |
| `from` |  |  |

## count

```text
count(m, part, label, start, low, high)
```

A knob of whole numbers.

Table: Parameters of count

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `label` |  |  |
| `start` |  |  |
| `low` |  |  |
| `high` |  |  |

## blip

```text
blip(m, part, gate, label)
```

A pulse of a few ms each time GATE rises.

Table: Parameters of blip

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `gate` |  |  |
| `label` |  |  |

## of1

```text
of1(m, part, f, from)
```

FROM through a formula over A.

Table: Parameters of of1

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `f` |  |  |
| `from` |  |  |

## of2

```text
of2(m, part, f, a, b)
```

Table: Parameters of of2

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `f` |  |  |
| `a` |  |  |
| `b` |  |  |

## addressed

```text
addressed(m, most)
```

Which of eight: the knob, what CV adds, and the CLOCK's count, round STEPS.

Table: Parameters of addressed

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `most` |  |  |

## manytoone

```text
manytoone(r, name)
```

@module EURO MANY TO ONE Eight in, one out. PLACE says which is heard, PLACE CV moves it, and each CLOCK goes on to the next, round STEPS of them. GATE 1 to 8 are up while theirs is the one.

Table: Parameters of manytoone

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## onetomany

```text
onetomany(r, name)
```

@module EURO ONE TO MANY One in, eight out: what comes in goes to the one that PLACE, its CV and the CLOCK say. The others are silent.

Table: Parameters of onetomany

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## handdown

```text
handdown(r, name)
```

@module EURO HAND DOWN A voltage passed along a line. At each CLOCK, OUT 1 takes what is at IN, OUT 2 what OUT 1 had, and so on to OUT 4. One tune in, a canon out. MOVE shifts each.

Table: Parameters of handdown

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## director

```text
director(r, name)
```

@module EURO DIRECTOR Eight steps played any way: FORWARD, BACK, SWING (there and back), RANDOM, or where PLACE CV says. FIRST and LAST are the stretch it plays. CV is the step's pitch, GATE its switch; START comes up on the first.

Table: Parameters of director

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## chordfinder

```text
chordfinder(r, name)
```

@module EURO CHORD FINDER The nearest note of a GRID: the song's scale, octaves, fifths, a chord or a scale on ROOT, which counts from the key played. OUT follows IN. HELD moves at CLOCK alone. DICE is a new note of the grid at each one, over REACH. NEW is a pulse when OUT changes.

Table: Parameters of chordfinder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## ratchet

```text
ratchet(r, name)
```

@module EURO RATCHET The song's beat, each split into TIMES: a roll. TIMES CV adds up to eight, read as the beat starts, so none is cut. ODDS is how often a beat is split at all. WIDTH is how much of each is up. BEAT is the beat itself.

Table: Parameters of ratchet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## divider

```text
divider(r, name)
```

@module EURO DIVIDER Any clock, divided four ways at once: DOUBLES 2 4 8 16, PRIMES 3 5 7 11, or COUNT 3 4 5 6. FORM: a LONG gate, the whole of its first clock, or as SHORT as the clock's own.

Table: Parameters of divider

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## gatetools

```text
gatetools(r, name)
```

@module EURO GATE TOOLS What can be made of a gate. UP and DOWN: a pulse as A rises, as it falls. TOGGLE changes over at each rise of A. LATCH is set by A and cleared by B. LATE: DELAY after A rises, a gate LENGTH long. OVER is up while A is more than LEVEL, and does not chatter within GAP of it.

Table: Parameters of gatetools

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mostleast

```text
mostleast(r, name)
```

@module EURO MOST AND LEAST Four signals: MOST is always the largest of them, LEAST the smallest, MIDDLE what is halfway between those two. An input with no cord has what is in the one before it.

Table: Parameters of mostleast

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## cvenvelope

```text
cvenvelope(r, name)
```

@module EURO CV ENVELOPE Attack, decay, sustain and release, each with an input: the times in octaves, the sustain added. TIME CV moves all three times. AGAIN starts it over with the gate still up. PEAK comes up when the attack is done.

Table: Parameters of cvenvelope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## quarters

```text
quarters(r, name)
```

@module EURO QUARTERS One slow wave at four places, a quarter of a cycle apart: OUT 1 to OUT 4, what goes round a circle. With KEYS on it is in tune, and with TUNE an oscillator. RATE CV moves it in octaves.

Table: Parameters of quarters

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## latelfo

```text
latelfo(r, name)
```

@module EURO LATE LFO Vibrato as a player does it: nothing for WAIT, then it comes in over FADE. The key starts it until a cord is in GATE. DEPTH is how far it goes, an octave at 100%.

Table: Parameters of latelfo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
