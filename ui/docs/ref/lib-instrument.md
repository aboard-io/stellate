# The instrument library

<!-- reference -->

THE INSTRUMENT GRAPH (docs/INSTRUMENT.md 10, 11): an instrument as data. A script names parts the engine provides.

```text
use "instrument"
```

Table: Functions of instrument

| Function | What it does |
| --- | --- |
| [`instrument`](#instrument) |  |
| [`part`](#part) | A part: its id, its kind (Instrument.h's makePart, makeExciter, makeRadiator), its values, the values a fitter may move. |
| [`tuned`](#tuned) | A resonator tuned to a multiple of the note (a rank's pipes), or not tuned (tune 0: a tract, a board). |
| [`excite`](#excite) | The joins. |
| [`between`](#between) |  |
| [`tie`](#tie) |  |
| [`chest`](#chest) |  |
| [`unison`](#unison) |  |
| [`bridge`](#bridge) |  |
| [`radiate`](#radiate) |  |
| [`play`](#play) | How a note plays it: the exciters it starts and stops, the parts damped on release (after `release` seconds), the drive at velocity 0 and 1. |
| [`control`](#control) | A card's control (at most seven): its name (up to 8 letters), its tip, where it starts (0..1) and what it moves, a list of move() and shape(): each 0..1 over a value's range, linear or exp, or a shape lane's place. |
| [`move`](#move) |  |
| [`shape`](#shape) |  |
| [`lane`](#lane) | A shape lane on a tract: [time from the note's start in seconds, a vowel or [q1, q2], the velum's opening m^2]. |
| [`shapes`](#shapes) | A shape lane a control moves along, its points evenly from 0 to 1 (their times unused). |
| [`chain`](#chain) | A radiator chain: links [a, b, c] so a -> b -> c (resonator or bus into filters/folders/chorus). |
| [`kit`](#kit) | Multi-zone kit (e.g. |
| [`zone`](#zone) |  |
| [`keys_for`](#keys-for) | The keys it is made for: tools/instrument_build.mjs tunes and checks these. |
| [`json`](#json) | The map as JSON. |

## instrument

```text
instrument(name)
```

Table: Parameters of instrument

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## part

```text
part(i, id, kind, values, fitted)
```

A part: its id, its kind (Instrument.h's makePart, makeExciter, makeRadiator), its values, the values a fitter may move.

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `id` |  |  |
| `kind` |  |  |
| `values` |  |  |
| `fitted` |  |  |

## tuned

```text
tuned(i, id, kind, values, ratio)
```

A resonator tuned to a multiple of the note (a rank's pipes), or not tuned (tune 0: a tract, a board).

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `id` |  |  |
| `kind` |  |  |
| `values` |  |  |
| `ratio` |  |  |

## excite

```text
excite(i, x, port)
```

The joins. A port is "id" (its first) or "id.N".

Table: Parameters of excite

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `x` |  |  |
| `port` |  |  |

## between

```text
between(i, x, up, down)
```

Table: Parameters of between

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `x` |  |  |
| `up` |  |  |
| `down` |  |  |

## tie

```text
tie(i, a, b, area)
```

Table: Parameters of tie

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `a` |  |  |
| `b` |  |  |
| `area` |  |  |

## chest

```text
chest(i, x, ports, areas)
```

Table: Parameters of chest

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `x` |  |  |
| `ports` |  |  |
| `areas` |  |  |

## unison

```text
unison(i, x, ports)
```

Table: Parameters of unison

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `x` |  |  |
| `ports` |  |  |

## bridge

```text
bridge(i, board, strings)
```

Table: Parameters of bridge

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `board` |  |  |
| `strings` |  |  |

## radiate

```text
radiate(i, r, to)
```

Table: Parameters of radiate

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `r` |  |  |
| `to` |  |  |

## play

```text
play(i, exciters, dampers, soft, loud, release)
```

How a note plays it: the exciters it starts and stops, the parts damped on release (after `release` seconds), the drive at velocity 0 and 1.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `exciters` |  |  |
| `dampers` |  |  |
| `soft` |  |  |
| `loud` |  |  |
| `release` |  |  |

## control

```text
control(i, name, tip, value, moves)
```

A card's control (at most seven): its name (up to 8 letters), its tip, where it starts (0..1) and what it moves, a list of move() and shape(): each 0..1 over a value's range, linear or exp, or a shape lane's place.

Table: Parameters of control

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `tip` |  |  |
| `value` |  |  |
| `moves` |  |  |

## move

```text
move(p, param, lo, hi, curve)
```

Table: Parameters of move

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `param` |  |  |
| `lo` |  |  |
| `hi` |  |  |
| `curve` |  |  |

## shape

```text
shape(name)
```

Table: Parameters of shape

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## lane

```text
lane(i, name, p, points)
```

A shape lane on a tract: [time from the note's start in seconds, a vowel or [q1, q2], the velum's opening m^2].

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `p` |  |  |
| `points` |  |  |

## shapes

```text
shapes(i, name, p, points)
```

A shape lane a control moves along, its points evenly from 0 to 1 (their times unused).

Table: Parameters of shapes

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `p` |  |  |
| `points` |  |  |

## chain

```text
chain(i, ids)
```

A radiator chain: links [a, b, c] so a -> b -> c (resonator or bus into filters/folders/chorus).

Table: Parameters of chain

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `ids` |  |  |

## kit

```text
kit(name)
```

Multi-zone kit (e.g. General MIDI Channel 10 Drum Kit): maps key ranges to child instruments.

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## zone

```text
zone(k, lo, hi, inst, pitchHz)
```

Table: Parameters of zone

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |
| `lo` |  |  |
| `hi` |  |  |
| `inst` |  |  |
| `pitchHz` |  |  |

## keys_for

```text
keys_for(i, lo, hi)
```

The keys it is made for: tools/instrument_build.mjs tunes and checks these.

Table: Parameters of keys_for

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## json

```text
json(x)
```

The map as JSON.

Table: Parameters of json

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
