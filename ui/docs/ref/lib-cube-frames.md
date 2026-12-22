# The cube-frames library

<!-- reference -->

CUBE FRAMES: one cycle of a wave, 256 points from -1 to 1, made and mixed: the corners of a cube (use "cube", which.

```text
use "cube-frames"
```

Table: Functions of cube-frames

| Function | What it does |
| --- | --- |
| [`sine`](#sine) | ---------------------------------------------------------------- frames: a cycle of 256 points, -1 to 1. |
| [`saw`](#saw) |  |
| [`triangle`](#triangle) |  |
| [`square`](#square) |  |
| [`pulse_wave`](#pulse-wave) | A pulse: high for WIDTH of the cycle (0 to 1), low for the rest. |
| [`noise_wave`](#noise-wave) | Noise as loud as AMOUNT (0 to 1), the same for the same DICE (a whole number) every time. |
| [`blend`](#blend) | T of the way from frame A to frame B (0 is A, 1 is B). |
| [`fold`](#fold) | The frame W turned up by 1 + AMOUNT and folded back each time it passes 1 or -1, as a wavefolder does. |
| [`harmonics`](#harmonics) | A frame from the levels of its harmonics: LEVELS[0] the fundamental, LEVELS[1] the second, and so on (up to 64). |
| [`curve`](#curve) | A frame (a kernel's curve) from breakpoints [0, .2, .8, 1], spread evenly and joined by straight lines, or from a function of T (0 to 1 across the frame) given by its name. |
| [`layer`](#layer) | Two frames added (the cube scales the whole set down if a frame goes past 1). |
| [`gain`](#gain) | A frame turned up or down. |
| [`cube_frame`](#cube-frame) | (a frame from what was given: a frame, a wave's name, or a function's name that gives one). |
| [`cube_scaled`](#cube-scaled) | (a frame scaled to a peak of 1, unless silent). |

## sine

```text
sine()
```

---------------------------------------------------------------- frames: a cycle of 256 points, -1 to 1.

## saw

```text
saw()
```

## triangle

```text
triangle()
```

## square

```text
square()
```

## pulse_wave

```text
pulse_wave(width)
```

A pulse: high for WIDTH of the cycle (0 to 1), low for the rest.

Table: Parameters of pulse_wave

| Parameter | Type | Description |
| --- | --- | --- |
| `width` |  |  |

## noise_wave

```text
noise_wave(amount, dice)
```

Noise as loud as AMOUNT (0 to 1), the same for the same DICE (a whole number) every time.

Table: Parameters of noise_wave

| Parameter | Type | Description |
| --- | --- | --- |
| `amount` |  |  |
| `dice` |  |  |

## blend

```text
blend(a, b, t)
```

T of the way from frame A to frame B (0 is A, 1 is B).

Table: Parameters of blend

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |
| `t` |  |  |

## fold

```text
fold(w, amount)
```

The frame W turned up by 1 + AMOUNT and folded back each time it passes 1 or -1, as a wavefolder does.

Table: Parameters of fold

| Parameter | Type | Description |
| --- | --- | --- |
| `w` |  |  |
| `amount` |  |  |

## harmonics

```text
harmonics(levels)
```

A frame from the levels of its harmonics: LEVELS[0] the fundamental, LEVELS[1] the second, and so on (up to 64).

Table: Parameters of harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `levels` |  |  |

## curve

```text
curve(spec)
```

A frame (a kernel's curve) from breakpoints [0, .2, .8, 1], spread evenly and joined by straight lines, or from a function of T (0 to 1 across the frame) given by its name.

Table: Parameters of curve

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` |  |  |

## layer

```text
layer(a, b)
```

Two frames added (the cube scales the whole set down if a frame goes past 1).

Table: Parameters of layer

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |

## gain

```text
gain(w, k)
```

A frame turned up or down.

Table: Parameters of gain

| Parameter | Type | Description |
| --- | --- | --- |
| `w` |  |  |
| `k` |  |  |

## cube_frame

```text
cube_frame(v, where)
```

(a frame from what was given: a frame, a wave's name, or a function's name that gives one).

Table: Parameters of cube_frame

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |
| `where` |  |  |

## cube_scaled

```text
cube_scaled(f)
```

(a frame scaled to a peak of 1, unless silent).

Table: Parameters of cube_scaled

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |
