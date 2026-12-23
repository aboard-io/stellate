# The euro-control library

<!-- reference -->

EURORACK modules: what moves the others. A library (use "euro-systems" brings them all).

```text
use "euro-control"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-control

| Function | What it does |
| --- | --- |
| [`envelope`](#envelope) | @module EURO ENVELOPE Attack, decay, sustain, release. |
| [`shape_env`](#shape-env) | The four times and levels of the envelope NAME, in ms and 0 to 1. |
| [`slopes`](#slopes) | @module EURO SLOPES Two rises and falls. |
| [`lfo4`](#lfo4) | @module EURO LFO A slow wave in four shapes at once, -1 to 1, SQUARE 0 to 1. |
| [`randoms`](#randoms) | @module EURO RANDOM STEPS: a new value RATE times a second, or at each TRIG. |
| [`samplehold`](#samplehold) | @module EURO SAMPLE HOLD Two: what is at IN when TRIG rises, kept until it rises again. |
| [`quantiser`](#quantiser) | @module EURO QUANTISER A pitch moved to the nearest note of the song's key and scale. |
| [`offsets`](#offsets) | @module EURO OFFSETS Three times: AMOUNT turns a signal up, off or upside down, OFFSET adds a steady voltage. |
| [`glide`](#glide) | @module EURO GLIDE A voltage that takes its time: UP and DOWN are how long it needs to move by 1, an octave of pitch. |
| [`logic`](#logic) | @module EURO LOGIC Two gates. |
| [`follower`](#follower) | @module EURO FOLLOWER A sound's loudness as a voltage, and a gate while it is over LEVEL. |

## envelope

```text
envelope(r, name)
```

@module EURO ENVELOPE Attack, decay, sustain, release. The key holds it until something is patched to GATE. INV is the same upside down, 1 to 0.

Table: Parameters of envelope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## shape_env

```text
shape_env(name, a, d, s, r)
```

The four times and levels of the envelope NAME, in ms and 0 to 1.

Table: Parameters of shape_env

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `a` |  |  |
| `d` |  |  |
| `s` |  |  |
| `r` |  |  |

## slopes

```text
slopes(r, name)
```

@module EURO SLOPES Two rises and falls. ONCE: fired by TRIG, up over RISE, down over FALL. CYCLE: round and round, a slow wave or a fast one. HOLD: up while TRIG is held. TIME CV makes both longer or shorter, in octaves. The key fires them until something else does.

Table: Parameters of slopes

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lfo4

```text
lfo4(r, name)
```

@module EURO LFO A slow wave in four shapes at once, -1 to 1, SQUARE 0 to 1. RATE CV moves it in octaves. RATE goes up into the audible.

Table: Parameters of lfo4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## randoms

```text
randoms(r, name)
```

@module EURO RANDOM STEPS: a new value RATE times a second, or at each TRIG. SMOOTH glides between them. WANDER drifts on its own. COIN is a gate that comes up as often as ODDS says.

Table: Parameters of randoms

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## samplehold

```text
samplehold(r, name)
```

@module EURO SAMPLE HOLD Two: what is at IN when TRIG rises, kept until it rises again.

Table: Parameters of samplehold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## quantiser

```text
quantiser(r, name)
```

@module EURO QUANTISER A pitch moved to the nearest note of the song's key and scale. RANGE is how much of what comes in; TRANSPOSE after it.

Table: Parameters of quantiser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## offsets

```text
offsets(r, name)
```

@module EURO OFFSETS Three times: AMOUNT turns a signal up, off or upside down, OFFSET adds a steady voltage. With nothing in, the offset is what comes out.

Table: Parameters of offsets

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## glide

```text
glide(r, name)
```

@module EURO GLIDE A voltage that takes its time: UP and DOWN are how long it needs to move by 1, an octave of pitch. Their inputs make each longer or shorter, in octaves. MOVING is a gate while it is on its way. A sound comes through dulled.

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## logic

```text
logic(r, name)
```

@module EURO LOGIC Two gates. BOTH, EITHER, ONE of them and not the other, and NOT A. OVER is on while A is more than LEVEL, so any signal can be a gate.

Table: Parameters of logic

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## follower

```text
follower(r, name)
```

@module EURO FOLLOWER A sound's loudness as a voltage, and a gate while it is over LEVEL.

Table: Parameters of follower

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
