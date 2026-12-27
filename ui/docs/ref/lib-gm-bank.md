# The gm-bank library

<!-- reference -->

The gm-bank library has an instrument built from physical parts for each of the 128 General MIDI programs.

```text
use "gm-bank"
```

It brings in [`instrument`](lib-instrument.md), [`gm-table`](lib-gm-table.md), [`gm-bank-ext`](lib-gm-bank-ext.md), and their functions work too.

Call `gm_program` with a program number and give the result to `design.instrument`. The selected operator becomes that instrument, with up to seven knobs of its own. Programs count from 0, so a MIDI file that says program 1 means 0 here.

The 128 programs are 16 families of eight. This page has the first eight families, and [gm-bank-ext](lib-gm-bank-ext.md) the others. `gm_program` finds the right one, so you need only this library.

Table: Functions of gm-bank

| Function | What it does |
| --- | --- |
| [`gm_names`](#gm-names) | Lists the names of the 128 programs in order. |
| [`gm_program`](#gm-program) | Builds the instrument of a program. |

## gm_names

```text
gm_names()
```

Lists the names of the 128 programs in order.

Returns: (list of strings) 128 names, from "Acoustic Grand Piano" to "Gunshot".

```spl alone
use "gm-bank"
say gm_names()[73]
```

```result
Flute
```

See also: [`gm_program`](lib-gm-bank.md#gm-program), [`universal_gm_names`](lib-universal-gm.md#universal-gm-names).

## gm_program

```text
gm_program(p)
```

Builds the instrument of a program.

Table: Parameters of gm_program

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | The program, 0 to 127. A number outside goes to the nearest end, and a fraction is dropped. |

Returns: (map) The instrument, ready for `design.instrument`.

> **Note:** The families are piano 0, chromatic percussion 8, organ 16, guitar 24, bass 32, strings 40, ensemble 48 and brass 56. Then come reed 64, pipe 72, synth lead 80, synth pad 88, synth effects 96, world 104, percussive 112 and sound effects 120.

```spl alone
use "gm-bank"
track.select track=3
design.instrument instrument=gm_program(40)
```

```result
song.tracks[3].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[3].patch.ops[0].pos: was 85, now 64
song.tracks[3].patch.ops[0].cons: was 100, now 50
song.tracks[3].patch.ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`design.instrument`](cmd-design.md#design-instrument), [`gm_names`](lib-gm-bank.md#gm-names), [`universal_gm_instrument`](lib-universal-gm.md#universal-gm-instrument), [`instrument`](lib-instrument.md#instrument).

## Inside the library

`gm_program` uses these. Each family function takes `sub`, the number of the sound in its family from 0 to 7, and `name`, the name to show.

Table: Inside the library

| Function | What it does |
| --- | --- |
| `_gm_name(p)` | Gives the name of one program. `p` is the number, held to 0 to 127. |
| `_b(x)` | Turns true into 1 and false into 0, for a setting that wants a number. |
| `_gm_piano(sub, name)` | Builds programs 0 to 7: grand, bright, electric grand and honky-tonk pianos, two electric pianos, harpsichord and clav. |
| `_gm_chromatic(sub, name)` | Builds programs 8 to 15, tuned percussion from the celesta to the dulcimer. |
| `_gm_organ(sub, name)` | Builds programs 16 to 23, from the drawbar organ to the tango accordion. |
| `_gm_guitar(sub, name)` | Builds programs 24 to 31, from the nylon guitar to guitar harmonics. |
| `_gm_bass(sub, name)` | Builds programs 32 to 39, from the acoustic bass to the second synth bass. |
| `_gm_strings(sub, name)` | Builds programs 40 to 47: the four bowed strings, tremolo, pizzicato, harp and timpani. |
| `_gm_ensemble(sub, name)` | Builds programs 48 to 55, string ensembles, choirs and the orchestra hit. |
| `_gm_brass(sub, name)` | Builds programs 56 to 63, from the trumpet to the second synth brass. |

```spl alone
use "gm-bank"
let i = _gm_piano(3, "SALOON")
say f"{i.instrument}, {len(i.parts)} parts"
design.instrument instrument=i
```

```result
SALOON, 5 parts
```

## Related topics

- [Models of instruments](../models.md)
- [The sound of a track](../sound.md)
