# The cube-harmony library

<!-- reference -->

The cube-harmony library treats chords as places in a small cube, so that a progression is a path and neighbouring places share notes. It reads and writes the chord sequences of the song.

```text
use "cube-harmony"
```

It brings in [`theory-tables`](lib-theory-tables.md), and their functions work too.

A place is `[x, y, z]`. X counts major thirds up from the home note, 0 to 2. Y counts minor thirds, 0 to 3. Z is 0 for a major chord and 1 for a minor chord. Home is the key of the song, so in C the place `[0, 0, 0]` is C major and `[1, 1, 0]` is G major. The 24 places hold each major and minor chord once.

A place in a sequence is a map: `at` holds the place, `beats` the length, and `add` a colour such as "7". A chord that is not on the cube, such as a diminished one, keeps its quality in `q`. Sequences and chords count from 0. The [cube](lib-cube.md) library brings this library in.

Table: Functions of cube-harmony

| Function | What it does |
| --- | --- |
| [`place_of`](#place-of) | Returns the place of a chord in the cube. |
| [`chord_at`](#chord-at) | Returns the chord at a place, written as a degree of the key. |
| [`progression_path`](#progression-path) | Returns a chord sequence of the song as a list of places. |
| [`set_progression`](#set-progression) | Replaces the chords of a sequence with the chords at a list of places. |
| [`harmony_move`](#harmony-move) | Returns the place one move away. |
| [`walk_chord`](#walk-chord) | Adds a chord to a sequence after another one, one move away from it. |
| [`modulate`](#modulate) | Moves the song to another key. |
| [`lattice_point`](#lattice-point) | Returns a place of the harmony cube as a point of the drawn cube, with each axis from 0 to 127. |

## place_of

```text
place_of(ch)
```

Returns the place of a chord in the cube.

Table: Parameters of place_of

| Parameter | Type | Description |
| --- | --- | --- |
| `ch` | map | The chord as a sequence holds it: `deg`, a numeral such as "ii", or `root`, a note name. `q` is the quality and `beats` the length. Without `q`, a numeral in small letters is minor and one in capitals is major. |

Returns: a map with `at` and `beats`, and with `add`, `q`, `root`, `inv`, `bass` or `tr` where the chord has them. `beats` is 4 if the chord has none.

Errors: `A quality the machine knows` for an unknown `q`. `A degree is a numeral from I to VII` for an unknown `deg`.

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
say place_of({deg: "V", q: "MAJ", beats: 4})
say place_of({deg: "ii", q: "M7", beats: 2})
```

```result
{at: [1, 1, 0], beats: 4}
{at: [2, 2, 1], beats: 2, add: "7"}
```

See also: [`chord_at`](lib-cube-harmony.md#chord-at), [`progression_path`](lib-cube-harmony.md#progression-path).

## chord_at

```text
chord_at(place)
```

Returns the chord at a place, written as a degree of the key.

Table: Parameters of chord_at

| Parameter | Type | Description |
| --- | --- | --- |
| `place` | map or list | A place, as `[x, y, z]` or as a map with `at`. |

Returns: a map with `deg` (or `root`, if the place keeps one), `q`, `inv` and `beats`.

Errors: `A colour is 7, MAJ7, 6, 9, ADD9, 11 or 13` when `add` is something else.

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
say chord_at([1, 1, 0])
say chord_at({at: [0, 3, 1], beats: 8, add: "7"})
```

```result
{deg: "V", q: "MAJ", inv: 0, beats: 4}
{deg: "VI", q: "M7", inv: 0, beats: 8}
```

See also: [`place_of`](lib-cube-harmony.md#place-of), [`set_progression`](lib-cube-harmony.md#set-progression).

## progression_path

```text
progression_path(p)
```

Returns a chord sequence of the song as a list of places.

Table: Parameters of progression_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | whole number | The sequence, counted from 0. |

Returns: a list of maps, one for each chord.

Errors: `No sequence` when the song has fewer sequences.

```spl alone
use "cube-harmony"
for place in progression_path(0)
  say place
end
```

```result
{at: [0, 0, 1], beats: 8}
{at: [2, 0, 0], beats: 8}
{at: [0, 1, 0], beats: 8}
{at: [1, 2, 0], beats: 8}
```

See also: [`set_progression`](lib-cube-harmony.md#set-progression), [`place_of`](lib-cube-harmony.md#place-of).

## set_progression

```text
set_progression(p, path)
```

Replaces the chords of a sequence with the chords at a list of places. Undo takes the whole change back in one step.

Table: Parameters of set_progression

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | whole number | The sequence, counted from 0. |
| `path` | list | The places, each `[x, y, z]` or a map with `at` and `beats`. A place without a length lasts 4 beats. |

Errors: `prog.path REFUSED` when the song has no such sequence or a place is not valid.

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
set_progression(0, [[0, 0, 0], [0, 3, 1], [2, 3, 0], [1, 1, 0]])
for chord in song.progs[0].chords
  say chord.deg + " " + chord.q
end
```

```result
I MAJ
VI MIN
IV MAJ
V MAJ
```

See also: [`progression_path`](lib-cube-harmony.md#progression-path), [`walk_chord`](lib-cube-harmony.md#walk-chord), [`prog.path`](cmd-chord.md#prog-path).

## harmony_move

```text
harmony_move(place, mv)
```

Returns the place one move away. The chords on both sides of a move share notes.

Table: Parameters of harmony_move

| Parameter | Type | Description |
| --- | --- | --- |
| `place` | map or list | A place, as `[x, y, z]` or as a map with `at`. |
| `mv` | string | "P" goes to the major or minor chord on the same root. "R" goes to the relative chord, such as C major to A minor. "L" goes from a major chord to the minor chord a major third up, and from a minor chord to the major chord a major third down. These three keep two notes. "UP" and "DOWN" move by a fifth and keep one. |

Returns: a map with `at` and `beats`, and the colour of the starting place.

Errors: `A move is P, L, R, UP or DOWN` for another word.

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
let home = [0, 0, 0]
for move in ["P", "R", "L", "UP"]
  let chord = chord_at(harmony_move(home, move))
  say move + ": " + chord.deg + " " + chord.q
end
```

```result
P: I MIN
R: VI MIN
L: III MIN
UP: V MAJ
```

See also: [`walk_chord`](lib-cube-harmony.md#walk-chord), [`chord_at`](lib-cube-harmony.md#chord-at).

## walk_chord

```text
walk_chord(p, i, mv)
```

Adds a chord to a sequence after another one, one move away from it.

Table: Parameters of walk_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | whole number | The sequence, counted from 0. |
| `i` | whole number | The chord to start from, counted from 0. |
| `mv` | string | The move: "P", "L", "R", "UP" or "DOWN", as for `harmony_move`. |

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
set_progression(0, [[0, 0, 0]])
walk_chord(0, 0, "R")
walk_chord(0, 1, "L")
for chord in song.progs[0].chords
  say chord.deg + " " + chord.q
end
```

```result
I MAJ
VI MIN
IV MAJ
```

See also: [`harmony_move`](lib-cube-harmony.md#harmony-move), [`chord.walk`](cmd-chord.md#chord-walk).

## modulate

```text
modulate(mv)
```

Moves the song to another key. Every chord and every note of the pitched tracks goes with it, and Undo takes the whole change back in one step.

Table: Parameters of modulate

| Parameter | Type | Description |
| --- | --- | --- |
| `mv` | string | "UP" and "DOWN" move the key by a fifth. "RELATIVE" goes to the relative major or minor, and "PARALLEL" to the other mode on the same note. |

Errors: `song.modulate REFUSED` for another word.

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
modulate("RELATIVE")
say "Key " + song.key + ", " + song.scale
```

```result
Key 9, MINOR
```

See also: [`song.modulate`](cmd-song.md#song-modulate), [`song.key`](cmd-song.md#song-key), [`song.scale`](cmd-song.md#song-scale).

## lattice_point

```text
lattice_point(place)
```

Returns a place of the harmony cube as a point of the drawn cube, with each axis from 0 to 127.

Table: Parameters of lattice_point

| Parameter | Type | Description |
| --- | --- | --- |
| `place` | map or list | A place, as `[x, y, z]` or as a map with `at`. |

Returns: a list of three numbers.

```spl alone
use "cube-harmony"
say lattice_point([1, 1, 0])
say lattice_point([2, 3, 1])
```

```result
[43, 32, 0]
[85, 96, 127]
```

See also: [`place_of`](lib-cube-harmony.md#place-of), [`path`](lib-cube-paths.md#path).

## Functions the library uses itself

These turn names and numerals into numbers for the other functions.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `harmony_mod(a, n)` | Returns the whole number `a` counted round a circle of `n`, from 0 to `n` minus 1. |
| `harmony_scale()` | Returns the seven steps of the song's scale in semitones, or those of MAJOR when the scale does not have seven notes. |
| `harmony_name_pc(name)` | Returns the pitch class of a note name, from 0 for C to 11 for B. |
| `harmony_root(ch)` | Returns the pitch class of the root of a chord `ch`, from its `root` or from its numeral in the key of the song. |
| `harmony_on()` | Returns the chord qualities that are on the cube, each with its Z and its colour. |
| `harmony_off()` | Returns the chord qualities that are not on the cube, each with the Z of the nearest place. |

```spl alone
use "cube-harmony"
song.scale value="MAJOR"
say harmony_scale()
say harmony_root({deg: "V"})
```

```result
[0, 2, 4, 5, 7, 9, 11]
7
```

## Related topics

- [A sound with three directions](../cubes.md)
- [Chords and voices](../chords.md)
