# The gm-bank-ext library

<!-- reference -->

The gm-bank-ext library builds the second half of the General MIDI programs, 64 to 127: reeds, pipes, synthesizers, world instruments, percussion and sound effects.

```text
use "gm-bank-ext"
```

It brings in [`instrument`](lib-instrument.md), and their functions work too.

You rarely need it by itself. `gm_program` of the [gm-bank](lib-gm-bank.md) library brings it in and picks the function for a program number. Call a function here to give a sound a name of your own.

Table: Functions of gm-bank-ext

| Function | What it does |
| --- | --- |
| [`_b2`](#b2) | Turns true into 1 and false into 0, for a setting that wants a number. |
| [`_gm_reed_pipe`](#gm-reed-pipe) | Builds the reeds, programs 64 to 71, and the pipes, programs 72 to 79. |
| [`_gm_synth_lead`](#gm-synth-lead) | Builds the synth leads, programs 80 to 87. |
| [`_gm_synth_pad`](#gm-synth-pad) | Builds the synth pads, programs 88 to 95. |
| [`_gm_fx_ethnic_perc`](#gm-fx-ethnic-perc) | Builds the last four families: synth effects, world instruments, percussion and sound effects, programs 96 to 127. |

## _b2

```text
_b2(x)
```

Turns true into 1 and false into 0, for a setting that wants a number.

Table: Parameters of _b2

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | true or false | The value. |

Returns: (number) 1 or 0.

```spl alone
use "gm-bank-ext"
say _b2(3 > 2)
```

```result
1
```

See also: [`_gm_reed_pipe`](lib-gm-bank-ext.md#gm-reed-pipe).

## _gm_reed_pipe

```text
_gm_reed_pipe(fam, sub, name)
```

Builds the reeds, programs 64 to 71, and the pipes, programs 72 to 79.

Table: Parameters of _gm_reed_pipe

| Parameter | Type | Description |
| --- | --- | --- |
| `fam` | whole number | 8 for the reeds, 9 for the pipes. |
| `sub` | whole number | The sound in the family, 0 to 7. In the reeds, 0 to 3 are soprano, alto, tenor and baritone saxophone. |
| `name` | string | The name to show on the instrument. |

Returns: (map) The instrument, ready for `design.instrument`.

```spl alone
use "gm-bank-ext"
track.select track=2
design.instrument instrument=_gm_reed_pipe(8, 1, "MY ALTO SAX")
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`gm_program`](lib-gm-bank.md#gm-program), [`design.instrument`](cmd-design.md#design-instrument).

## _gm_synth_lead

```text
_gm_synth_lead(sub, name)
```

Builds the synth leads, programs 80 to 87.

Table: Parameters of _gm_synth_lead

| Parameter | Type | Description |
| --- | --- | --- |
| `sub` | whole number | The sound in the family, 0 to 7. 0 is the square lead and 1 the saw lead. |
| `name` | string | The name to show on the instrument. |

Returns: (map) The instrument, ready for `design.instrument`.

```spl alone
use "gm-bank-ext"
track.select track=2
design.instrument instrument=_gm_synth_lead(1, "SAW LEAD")
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`_gm_synth_pad`](lib-gm-bank-ext.md#gm-synth-pad), [`gm_program`](lib-gm-bank.md#gm-program).

## _gm_synth_pad

```text
_gm_synth_pad(sub, name)
```

Builds the synth pads, programs 88 to 95.

Table: Parameters of _gm_synth_pad

| Parameter | Type | Description |
| --- | --- | --- |
| `sub` | whole number | The sound in the family, 0 to 7. 0 is the new age pad and 1 the warm pad. |
| `name` | string | The name to show on the instrument. |

Returns: (map) The instrument, ready for `design.instrument`.

```spl alone
use "gm-bank-ext"
track.select track=2
design.instrument instrument=_gm_synth_pad(1, "WARM PAD")
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`_gm_synth_lead`](lib-gm-bank-ext.md#gm-synth-lead), [`gm_program`](lib-gm-bank.md#gm-program).

## _gm_fx_ethnic_perc

```text
_gm_fx_ethnic_perc(fam, sub, name)
```

Builds the last four families: synth effects, world instruments, percussion and sound effects, programs 96 to 127.

Table: Parameters of _gm_fx_ethnic_perc

| Parameter | Type | Description |
| --- | --- | --- |
| `fam` | whole number | 12 for synth effects, 13 for world instruments, 14 for percussion, 15 for sound effects. |
| `sub` | whole number | The sound in the family, 0 to 7. In family 13, 0 is the sitar and 1 the banjo. |
| `name` | string | The name to show on the instrument. |

Returns: (map) The instrument, ready for `design.instrument`.

```spl alone
use "gm-bank-ext"
track.select track=2
design.instrument instrument=_gm_fx_ethnic_perc(13, 0, "SITAR")
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`gm_program`](lib-gm-bank.md#gm-program), [`design.instrument`](cmd-design.md#design-instrument).

## Related topics

- [Models of instruments](../models.md)
