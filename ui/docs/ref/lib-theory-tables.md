# The theory-tables library

<!-- reference -->

The `theory-tables` library holds the scales and the chord qualities of the program as maps and lists. The library `theory` reads them, and most scripts use the functions there.

```text
use "theory-tables"
```

Table: Functions of theory-tables

| Function | What it does |
| --- | --- |
| [`scale_table`](#scale-table) | Returns every scale with its steps. |
| [`chord_qualities`](#chord-qualities) | Returns the names of the chord qualities, in the order in which the song numbers them. |
| [`chord_table`](#chord-table) | Returns every chord quality with its notes. |
| [`chord_symbols`](#chord-symbols) | Returns every chord quality with the text that stands after the root in a chord symbol. |

## scale_table

```text
scale_table()
```

Returns every scale with its steps.

Returns: a map of 25 names. Each holds a list of semitones from the root.

> **Note:** The names from `ION` on are short names for scales that are in the map already.

```spl alone
use "theory-tables"
let all = scale_table()
say all.HIJAZ
say all["PENTA MINOR"]
say len(all)
```

```result
[0, 1, 4, 5, 7, 8, 10]
[0, 3, 5, 7, 10]
25
```

See also: [`scale`](lib-theory.md#scale), [`scale_names`](lib-theory.md#scale-names).

## chord_qualities

```text
chord_qualities()
```

Returns the names of the chord qualities, in the order in which the song numbers them.

Returns: a list of 18 strings.

> **Note:** The place in this list is the value of the command `chord.q`.

```spl alone
prog.write text="C Am F G"
use "theory-tables"
say chord_qualities()
chord.q chord=0 progression=0 value=index(chord_qualities(), "MAJ7")
say song.progs[0].chords[0].q
```

```result
["MAJ", "MIN", "7", "MAJ7", "M7", "DIM", "M7B5", "AUG", "SUS2", "SUS4", "6", "M6", "9", "ADD9", "MIN9", "11", "13", "5"]
MAJ7
```

See also: [`chord_table`](lib-theory-tables.md#chord-table), [`chord.q`](cmd-chord.md#chord-q), [`chord_tones`](lib-theory.md#chord-tones).

## chord_table

```text
chord_table()
```

Returns every chord quality with its notes.

Returns: a map of 18 names. Each holds a list of semitones from the root.

```spl alone
use "theory-tables"
say chord_table().MIN9
say chord_table()["7"]
```

```result
[0, 3, 7, 10, 14]
[0, 4, 7, 10]
```

See also: [`chord_tones`](lib-theory.md#chord-tones), [`chord_symbols`](lib-theory-tables.md#chord-symbols).

## chord_symbols

```text
chord_symbols()
```

Returns every chord quality with the text that stands after the root in a chord symbol.

Returns: a map of 18 names. Each holds a string, which is empty for `MAJ`.

```spl alone
use "theory-tables"
say "A" + chord_symbols().M7
say "A" + chord_symbols().MAJ7
say "A" + chord_symbols().MAJ
```

```result
Am7
Amaj7
A
```

See also: [`chord_quality`](lib-theory.md#chord-quality), [`chord_symbol`](lib-theory.md#chord-symbol).

## Related topics

- [Chords and voices](../chords.md)
- [Tunings and scales](../tunings.md)
