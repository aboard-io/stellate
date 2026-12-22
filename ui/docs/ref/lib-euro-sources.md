# The euro-sources library

<!-- reference -->

EURORACK modules: the sources. A library (use "euro-systems" brings them all).

```text
use "euro-sources"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-sources

| Function | What it does |
| --- | --- |
| [`keyed`](#keyed) | @module EURO KEYS The key you play. |
| [`oscillator`](#oscillator) | @module EURO OSCILLATOR 1 Four waves at once from one oscillator. |
| [`complexosc`](#complexosc) | @module EURO COMPLEX OSC 2 A sine whose phase a second oscillator pushes, then folded. |
| [`harmonics`](#harmonics) | @module EURO HARMONICS Six sines at the key's first six harmonics, a slider each. |
| [`swarm`](#swarm) | @module EURO SWARM Five saws spread round the key: SPREAD is how far the outer two stand, and CV opens it. |
| [`noises`](#noises) | @module EURO NOISE White noise, pink (the highs falling as the lows are left), and DUST: now and then a single click, RATE a second. |

## keyed

```text
keyed(r, name)
```

@module EURO KEYS The key you play. GATE is held while it is, VELOCITY how hard it was struck. The oscillators follow the key already, so PITCH is TRANSPOSE alone. MACRO 1 to MACRO 3 are the design's own three knobs.

Table: Parameters of keyed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## oscillator

```text
oscillator(r, name, tune)
```

@module EURO OSCILLATOR 1 Four waves at once from one oscillator. TUNE is times the key; KEYS off runs it at RATE. V/OCT and FM move its pitch in octaves, PWM its pulse's width, SYNC starts it over.

Table: Parameters of oscillator

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## complexosc

```text
complexosc(r, name, ratio)
```

@module EURO COMPLEX OSC 2 A sine whose phase a second oscillator pushes, then folded. RATIO tunes the second, INDEX how far it pushes, FOLD how many times the wave turns back on itself; each has an input. MOD is the second alone.

Table: Parameters of complexosc

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `ratio` |  |  |

## harmonics

```text
harmonics(r, name)
```

@module EURO HARMONICS Six sines at the key's first six harmonics, a slider each. ODD EVEN leans to one set or the other, and CV moves it.

Table: Parameters of harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## swarm

```text
swarm(r, name)
```

@module EURO SWARM Five saws spread round the key: SPREAD is how far the outer two stand, and CV opens it. A chorus with no chorus.

Table: Parameters of swarm

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## noises

```text
noises(r, name)
```

@module EURO NOISE White noise, pink (the highs falling as the lows are left), and DUST: now and then a single click, RATE a second.

Table: Parameters of noises

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
