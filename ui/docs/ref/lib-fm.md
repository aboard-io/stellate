# The fm library

<!-- reference -->

The `fm` library writes FM voices with six or four operators. A voice is a map of what differs from a plain one, and the library turns it into the numbers that an FM6 or FM4 operator holds.

```text
use "fm"
```

It brings in [`presets`](lib-presets.md), and their functions work too.

The function `fm_patch` needs the library `presets` as well, so say `use "presets"` before you call it.

Table: Functions of fm

| Function | What it does |
| --- | --- |
| [`char_code`](#char-code) | Returns the code of a character, as a voice name holds it. |
| [`name10`](#name10) | Returns the name of a voice as ten codes. |
| [`op6`](#op6) | Returns the 21 numbers of one operator of a six-operator voice. |
| [`fm6`](#fm6) | Returns the numbers of a six-operator voice. |
| [`ratios4`](#ratios4) | Returns the pitch ratios that a four-operator voice can use. |
| [`op4`](#op4) | Returns the numbers of one operator of a four-operator voice. |
| [`fm4`](#fm4) | Returns the numbers of a four-operator voice. |
| [`fm_patch`](#fm-patch) | Returns a patch preset with an FM voice in operator A and the filter open. |

## char_code

```text
char_code(c)
```

Returns the code of a character, as a voice name holds it.

Table: Parameters of char_code

| Parameter | Type | Description |
| --- | --- | --- |
| `c` | string | A capital letter, a digit, `-`, `.` or `/`. |

Returns: a number. Any other character gives 32, the code of a space.

```spl alone
use "fm"
say char_code("A")
say char_code("5")
say char_code("a")
```

```result
65
53
32
```

See also: [`name10`](lib-fm.md#name10).

## name10

```text
name10(s)
```

Returns the name of a voice as ten codes.

Table: Parameters of name10

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The name. It is put in capitals, cut after ten characters and filled with spaces. |

Returns: a list of 10 numbers.

```spl alone
use "fm"
say name10("Bell 1")
```

```result
[66, 69, 76, 76, 32, 49, 32, 32, 32, 32]
```

See also: [`char_code`](lib-fm.md#char-code), [`fm6`](lib-fm.md#fm6).

## op6

```text
op6(o)
```

Returns the 21 numbers of one operator of a six-operator voice.

Table: Parameters of op6

| Parameter | Type | Description |
| --- | --- | --- |
| `o` | map | What differs from a plain operator. `r` and `l` hold four rates and four levels of the envelope, 0 to 99. `level` is 0 to 99, `ratio` the pitch as a multiple of the note, and `fine` its fine tuning in per cent. `detune` goes from -7 to 7, `vel` and `ratekey` from 0 to 7, and `ams` from 0 to 3. With `hz` above 0 the pitch is fixed. |

Returns: a list of 21 numbers.

> **Note:** The level over the keyboard comes from `bp`, a key where it breaks, with the depths `ld` and `rd` and the curves `lc` and `rc` on its two sides.

```spl alone
use "fm"
say op6({level: 99, ratio: 2})
say op6({})[16]
```

```result
[99, 99, 99, 99, 99, 99, 99, 0, 39, 0, 0, 0, 0, 0, 0, 0, 99, 0, 2, 0, 7]
0
```

See also: [`fm6`](lib-fm.md#fm6), [`op4`](lib-fm.md#op4).

## fm6

```text
fm6(v)
```

Returns the numbers of a six-operator voice.

Table: Parameters of fm6

| Parameter | Type | Description |
| --- | --- | --- |
| `v` | map | What differs from a plain voice. `ops` lists the operators from 1 to 6, each as `op6` takes it, and `alg` is the algorithm from 1 to 32. `fb` is the feedback from 0 to 7, and `transpose` counts semitones. `name`, `lfo`, `pitch` and `sync` can be given too. |

Returns: a list of 155 numbers. With no operators the voice is silent.

```spl alone
use "fm"
let bell = fm6({name: "BELL", alg: 5, ops: [{level: 99}, {level: 80, ratio: 14}]})
say len(bell)
```

```result
155
```

See also: [`op6`](lib-fm.md#op6), [`fm_patch`](lib-fm.md#fm-patch), [`fm4`](lib-fm.md#fm4).

## ratios4

```text
ratios4()
```

Returns the pitch ratios that a four-operator voice can use.

Returns: a list of 64 numbers, from 0.5 to 25.95.

```spl alone
use "fm"
say slice(ratios4(), 0, 12)
say len(ratios4())
```

```result
[0.5, 0.71, 0.78, 0.87, 1, 1.41, 1.57, 1.73, 2, 2.82, 3, 3.14]
64
```

See also: [`op4`](lib-fm.md#op4).

## op4

```text
op4(o)
```

Returns the numbers of one operator of a four-operator voice.

Table: Parameters of op4

| Parameter | Type | Description |
| --- | --- | --- |
| `o` | map | What differs from a plain operator. `ar`, `d1r`, `d2r` and `rr` are the rates of the envelope and `d1l` its level. `level` goes from 0 to 99, `ratio` is one of `ratios4`, and `wave` one of 8 shapes from 1. `detune` goes from -3 to 3. `fixed` is a map with `crs`, `range` and `fine` for a fixed pitch. |

Returns: a map: `v` holds 13 numbers, and `x` holds 5 more.

Errors: FM4: no ratio 2.5 in its table.

```spl alone
use "fm"
say op4({level: 99, ratio: 1.41})
say op4({}).x
```

```result
{v: [31, 0, 0, 7, 15, 0, 0, 0, 0, 0, 99, 5, 3], x: [0, 0, 0, 0, 0]}
[0, 0, 0, 0, 0]
```

See also: [`ratios4`](lib-fm.md#ratios4), [`fm4`](lib-fm.md#fm4).

## fm4

```text
fm4(v)
```

Returns the numbers of a four-operator voice.

Table: Parameters of fm4

| Parameter | Type | Description |
| --- | --- | --- |
| `v` | map | What differs from a plain voice. `ops` lists the operators from 1 to 4, each as `op4` takes it, and `alg` is the algorithm from 1 to 8. `name`, `fb`, `lfo`, `transpose` and `rev` can be given too. |

Returns: a list of 116 numbers.

Errors: FM4: no ratio 2.5 in its table.

```spl alone
use "fm"
let bass = fm4({name: "BASS", alg: 1, ops: [{level: 99}, {level: 75, ratio: 0.5}]})
say len(bass)
```

```result
116
```

See also: [`op4`](lib-fm.md#op4), [`fm_patch`](lib-fm.md#fm-patch), [`fm6`](lib-fm.md#fm6).

## fm_patch

```text
fm_patch(p, kind, numbers)
```

Returns a patch preset with an FM voice in operator A and the filter open.

Table: Parameters of fm_patch

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | map | The preset: its `name`, its `cat`, and anything else that `patch` of the library `presets` takes. |
| `kind` | string | `"FM6"` or `"FM4"`. |
| `numbers` | list | The voice, from `fm6` or `fm4`. |

Returns: a map with `name`, `cat` and `patch`.

Errors: NO FUNCTION PATCH, when the script has no `use "presets"`.

```spl alone
use "fm"
use "presets"
let bell = fm6({name: "BELL", alg: 5, ops: [{level: 99}, {level: 80, ratio: 14}]})
let p = fm_patch({name: "BELL", cat: "KEYS"}, "FM6", bell)
say p.patch.ops[0].type
```

```result
FM6
```

See also: [`fm6`](lib-fm.md#fm6), [`fm4`](lib-fm.md#fm4), [`patch`](lib-presets.md#patch).

## Related topics

- [The sound of a track](../sound.md)
