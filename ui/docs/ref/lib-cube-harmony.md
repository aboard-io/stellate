# The cube-harmony library

<!-- reference -->

CUBE HARMONY: the harmony cube (docs/CUBE.md, part two, step 3). A library: functions only (use "cube", which uses.

```text
use "cube-harmony"
```

It brings in [`theory-tables`](lib-theory-tables.md), and their functions work too.

Table: Functions of cube-harmony

| Function | What it does |
| --- | --- |
| [`harmony_mod`](#harmony-mod) | (a whole number's place on a circle of N). |
| [`harmony_scale`](#harmony-scale) | (the scale the numerals count in: the song's when it has seven notes, else MAJOR, as the chords are played). |
| [`harmony_name_pc`](#harmony-name-pc) | (a note's name as a pitch class: "Bb" 10). |
| [`harmony_root`](#harmony-root) | (a chord's root, a pitch class: its fixed root, or its numeral in the song's key). |
| [`harmony_on`](#harmony-on) | (the qualities on the lattice: their place on Z and their colour; those off it: the nearest Z). |
| [`harmony_off`](#harmony-off) |  |
| [`place_of`](#place-of) | The place of a chord ({deg or root, q, inv, bass, beats, tr}), written from home: {at: [x, y, z], beats, ...}. |
| [`chord_at`](#chord-at) | The chord at a place ({at: [x, y, z], ...} or a bare [x, y, z]): a degree of the song's key (or the fixed root it keeps), its quality from Z and the colour. |
| [`progression_path`](#progression-path) | A sequence of the song (from 0) as a path of places. |
| [`set_progression`](#set-progression) | The sequence's chords from a path (places, or bare [x, y, z]): one command, one undo. |
| [`harmony_move`](#harmony-move) | A place one move away: "P" (the parallel), "L" (the leading-tone flip), "R" (the relative): two notes kept; "UP", "DOWN": a fifth, one kept. |
| [`walk_chord`](#walk-chord) | Chord I of sequence P walked one move: the chord it reaches, added after it. |
| [`modulate`](#modulate) | The song's frame moved: "UP", "DOWN" (a fifth), "RELATIVE" (the same notes, a new home), "PARALLEL" (the other mode); every chord and every note written in the key goes with it, as one undo. |
| [`lattice_point`](#lattice-point) | A place as a point of the cube, 0 to 127 an axis (a circle's frame k of n at 128k/n). |

## harmony_mod

```text
harmony_mod(a, n)
```

(a whole number's place on a circle of N).

Table: Parameters of harmony_mod

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `n` |  |  |

## harmony_scale

```text
harmony_scale()
```

(the scale the numerals count in: the song's when it has seven notes, else MAJOR, as the chords are played).

## harmony_name_pc

```text
harmony_name_pc(name)
```

(a note's name as a pitch class: "Bb" 10).

Table: Parameters of harmony_name_pc

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## harmony_root

```text
harmony_root(ch)
```

(a chord's root, a pitch class: its fixed root, or its numeral in the song's key).

Table: Parameters of harmony_root

| Parameter | Type | Description |
| --- | --- | --- |
| `ch` |  |  |

## harmony_on

```text
harmony_on()
```

(the qualities on the lattice: their place on Z and their colour; those off it: the nearest Z).

## harmony_off

```text
harmony_off()
```

## place_of

```text
place_of(ch)
```

The place of a chord ({deg or root, q, inv, bass, beats, tr}), written from home: {at: [x, y, z], beats, ...}.

Table: Parameters of place_of

| Parameter | Type | Description |
| --- | --- | --- |
| `ch` |  |  |

## chord_at

```text
chord_at(place)
```

The chord at a place ({at: [x, y, z], ...} or a bare [x, y, z]): a degree of the song's key (or the fixed root it keeps), its quality from Z and the colour.

Table: Parameters of chord_at

| Parameter | Type | Description |
| --- | --- | --- |
| `place` |  |  |

## progression_path

```text
progression_path(p)
```

A sequence of the song (from 0) as a path of places.

Table: Parameters of progression_path

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## set_progression

```text
set_progression(p, path)
```

The sequence's chords from a path (places, or bare [x, y, z]): one command, one undo.

Table: Parameters of set_progression

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `path` |  |  |

## harmony_move

```text
harmony_move(place, mv)
```

A place one move away: "P" (the parallel), "L" (the leading-tone flip), "R" (the relative): two notes kept; "UP", "DOWN": a fifth, one kept. A quality off the lattice and a slash bass stay behind: the move lands on the triad.

Table: Parameters of harmony_move

| Parameter | Type | Description |
| --- | --- | --- |
| `place` |  |  |
| `mv` |  |  |

## walk_chord

```text
walk_chord(p, i, mv)
```

Chord I of sequence P walked one move: the chord it reaches, added after it.

Table: Parameters of walk_chord

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |
| `i` |  |  |
| `mv` |  |  |

## modulate

```text
modulate(mv)
```

The song's frame moved: "UP", "DOWN" (a fifth), "RELATIVE" (the same notes, a new home), "PARALLEL" (the other mode); every chord and every note written in the key goes with it, as one undo.

Table: Parameters of modulate

| Parameter | Type | Description |
| --- | --- | --- |
| `mv` |  |  |

## lattice_point

```text
lattice_point(place)
```

A place as a point of the cube, 0 to 127 an axis (a circle's frame k of n at 128k/n).

Table: Parameters of lattice_point

| Parameter | Type | Description |
| --- | --- | --- |
| `place` |  |  |
