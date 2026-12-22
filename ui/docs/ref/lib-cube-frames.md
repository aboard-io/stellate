# The cube-frames library

<!-- reference -->

The cube-frames library makes and mixes single cycles of a wave. A frame is a list of 256 numbers from -1 to 1, and the frames are the corners of a wave cube.

```text
use "cube-frames"
```

The [cube](lib-cube.md) library brings this one in, so a script that uses "cube" has these functions too. Give a frame to [`cube`](lib-cube.md#cube) as a corner, or write a set of frames with `table.put`.

A function that takes a frame also takes a name for one. The names are "sine", "saw", "triangle" and "square". The name of a function of your own works too, if it takes nothing and returns a frame.

Table: Functions of cube-frames

| Function | What it does |
| --- | --- |
| [`sine`](#sine) | Returns one cycle of a sine wave. |
| [`saw`](#saw) | Returns one cycle of a sawtooth wave that falls from 1 to near -1. |
| [`triangle`](#triangle) | Returns one cycle of a triangle wave. |
| [`square`](#square) | Returns one cycle of a square wave: 1 for the first half and -1 for the second. |
| [`pulse_wave`](#pulse-wave) | Returns one cycle of a pulse wave: 1 for part of the cycle and -1 for the rest. |
| [`noise_wave`](#noise-wave) | Returns a cycle of noise. |
| [`blend`](#blend) | Returns a mix of two frames, point by point. |
| [`fold`](#fold) | Returns a frame turned up and folded back each time it passes 1 or -1, as a wavefolder does. |
| [`harmonics`](#harmonics) | Returns a frame added up from sine waves, scaled so that its highest point is 1 or its lowest is -1. |
| [`curve`](#curve) | Returns a frame drawn from points or worked out by a function. |
| [`layer`](#layer) | Returns the sum of two frames, point by point. |
| [`gain`](#gain) | Returns a frame with every point multiplied by a number. |

## sine

```text
sine()
```

Returns one cycle of a sine wave.

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = sine()
say "Quarter " + round(wave[64]) + ", three quarters " + round(wave[192])
```

```result
Quarter 1, three quarters -1
```

See also: [`harmonics`](lib-cube-frames.md#harmonics), [`saw`](lib-cube-frames.md#saw), [`cube`](lib-cube.md#cube).

## saw

```text
saw()
```

Returns one cycle of a sawtooth wave that falls from 1 to near -1.

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = saw()
say [wave[0], wave[64], wave[128], wave[192]]
```

```result
[1, 0.5, 0, -0.5]
```

See also: [`square`](lib-cube-frames.md#square), [`triangle`](lib-cube-frames.md#triangle), [`cube`](lib-cube.md#cube).

## triangle

```text
triangle()
```

Returns one cycle of a triangle wave. It rises from 0 to 1, falls to -1 and comes back to 0.

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = triangle()
say [wave[0], wave[64], wave[128], wave[192]]
```

```result
[0, 1, 0, -1]
```

See also: [`sine`](lib-cube-frames.md#sine), [`saw`](lib-cube-frames.md#saw).

## square

```text
square()
```

Returns one cycle of a square wave: 1 for the first half and -1 for the second.

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = square()
say [wave[0], wave[127], wave[128], wave[255]]
```

```result
[1, 1, -1, -1]
```

See also: [`pulse_wave`](lib-cube-frames.md#pulse-wave), [`saw`](lib-cube-frames.md#saw).

## pulse_wave

```text
pulse_wave(width)
```

Returns one cycle of a pulse wave: 1 for part of the cycle and -1 for the rest.

Table: Parameters of pulse_wave

| Parameter | Type | Description |
| --- | --- | --- |
| `width` | number | The part of the cycle that is high, from 0 to 1. The function keeps it between 0.01 and 0.99. |

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = pulse_wave(0.25)
say [wave[0], wave[63], wave[64], wave[255]]
```

```result
[1, 1, -1, -1]
```

See also: [`square`](lib-cube-frames.md#square).

## noise_wave

```text
noise_wave(amount, dice)
```

Returns a cycle of noise. The same `dice` gives the same noise every time.

Table: Parameters of noise_wave

| Parameter | Type | Description |
| --- | --- | --- |
| `amount` | number | The greatest level, 0 to 1. |
| `dice` | number | A whole number that picks the noise. Another number gives another noise. |

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let rough = layer("sine", noise_wave(0.2, 7))
table.put name="ROUGH" frames=[sine(), gain(rough, 0.8)] dims=[2, 1, 1]
say song.tables[0].name + ": " + len(song.tables[0].frames) + " frames"
```

```result
ROUGH: 2 frames
```

See also: [`layer`](lib-cube-frames.md#layer), [`blend`](lib-cube-frames.md#blend).

## blend

```text
blend(a, b, t)
```

Returns a mix of two frames, point by point.

Table: Parameters of blend

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | list or string | The first frame, or a name for it. |
| `b` | list or string | The second frame, or a name for it. |
| `t` | number | How far from the first frame to the second. 0 gives the first, 1 the second and 0.5 the middle. |

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = blend("sine", "saw", 0.5)
say "Sine " + round(sine()[64]) + ", saw " + saw()[64] + ", between " + wave[64]
```

```result
Sine 1, saw 0.5, between 0.75
```

See also: [`layer`](lib-cube-frames.md#layer), [`gain`](lib-cube-frames.md#gain).

## fold

```text
fold(w, amount)
```

Returns a frame turned up and folded back each time it passes 1 or -1, as a wavefolder does. The result has more overtones.

Table: Parameters of fold

| Parameter | Type | Description |
| --- | --- | --- |
| `w` | list or string | The frame, or a name for it. |
| `amount` | number | How much to turn the frame up. The level is multiplied by 1 plus this number, and a number below 0 counts as 0. |

Returns: a list of 256 numbers from -1 to 1.

```spl alone
use "cube-frames"
let wave = fold("sine", 1)
say "The top of the sine folds down to " + round(wave[64])
say "Its new top is " + round(wave[21])
```

```result
The top of the sine folds down to 0
Its new top is 1
```

See also: [`gain`](lib-cube-frames.md#gain), [`harmonics`](lib-cube-frames.md#harmonics).

## harmonics

```text
harmonics(levels)
```

Returns a frame added up from sine waves, scaled so that its highest point is 1 or its lowest is -1.

Table: Parameters of harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `levels` | list | 1 to 64 levels, the fundamental first, then the second harmonic and so on. |

Returns: a list of 256 numbers.

Errors: `harmonics: a list of 1 to 64 levels, the fundamental first` when the list is empty, too long or no list.

```spl alone
use "cube-frames"
let organ = harmonics([1, 0.8, 0.6, 0.5, 0, 0.3])
table.put name="PIPES" frames=[sine(), organ] dims=[2, 1, 1]
say len(organ)
```

```result
256
```

See also: [`fold`](lib-cube-frames.md#fold), [`sine`](lib-cube-frames.md#sine), [`table.put`](cmd-table.md#table-put).

## curve

```text
curve(spec)
```

Returns a frame drawn from points or worked out by a function.

Table: Parameters of curve

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` | list, string | The points, spread evenly over the frame and joined by straight lines: `[0, 1, 0.5]` or "0 1 0.5". A name without spaces is a function of yours, which takes a number from 0 to 1 and returns the level there. |

Returns: a list of 256 numbers.

Errors: `curve: breakpoints, as [0, .5, 1], or a function's name` when there are no points.

> **Note:** The points are not scaled. Keep them between -1 and 1 for a wave.

```spl alone
use "cube-frames"
let ramp = curve([0, 1, 0])
say "Start " + ramp[0] + ", end " + ramp[255]
def bend(t)
  return t * t
end
let slow = curve("bend")
say "Halfway " + slow[128]
```

```result
Start 0, end 0
Halfway 0.25
```

See also: [`harmonics`](lib-cube-frames.md#harmonics), [`cube_as`](lib-cube.md#cube-as).

## layer

```text
layer(a, b)
```

Returns the sum of two frames, point by point. The sum can pass 1, and `cube` then scales the whole set down.

Table: Parameters of layer

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | list or string | The first frame, or a name for it. |
| `b` | list or string | The second frame, or a name for it. |

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let wave = layer("square", "sine")
say "Quarter " + wave[64]
```

```result
Quarter 2
```

See also: [`blend`](lib-cube-frames.md#blend), [`gain`](lib-cube-frames.md#gain).

## gain

```text
gain(w, k)
```

Returns a frame with every point multiplied by a number.

Table: Parameters of gain

| Parameter | Type | Description |
| --- | --- | --- |
| `w` | list or string | The frame, or a name for it. |
| `k` | number | The number to multiply by. 0.5 is half as loud and -1 turns the wave upside down. |

Returns: a list of 256 numbers.

```spl alone
use "cube-frames"
let quiet = gain("square", 0.5)
say [quiet[0], quiet[255]]
```

```result
[0.5, -0.5]
```

See also: [`layer`](lib-cube-frames.md#layer), [`fold`](lib-cube-frames.md#fold).

## Functions the library uses itself

These two check and scale a frame for the others.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `cube_frame(v, where)` | Returns a frame from `v`, which is a frame, a wave name or the name of a function. It stops the script with an error that starts with `where` if `v` is none of these. |
| `cube_scaled(f)` | Returns the frame `f` scaled so that its furthest point from 0 is 1 or -1. A silent frame comes back as it was. |

```spl alone
use "cube-frames"
say len(cube_frame("triangle", "my frame"))
```

```result
256
```

## Related topics

- [A sound with three directions](../cubes.md)
- [A sound from four operators](../sound.md)
