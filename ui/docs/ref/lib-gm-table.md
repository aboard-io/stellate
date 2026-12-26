# The gm-table library

<!-- reference -->

The gm-table library holds the General MIDI table. For each of the 128 programs the table says what plays it: a physical model, an ordinary synth patch or the neural network. It also gives the change in level and the reason for the choice.

```text
use "gm-table"
```

Every part of STELLATE that asks for a General MIDI program reads this one table. The menu, the library, the import of MIDI and MusicXML files, the repertoire, the commands and the SPL libraries all use it.

Table: Functions of gm-table

| Function | What it does |
| --- | --- |
| [`gm_families_table`](#gm-families-table) | Lists the 16 General MIDI family names in order. |
| [`_gm_rows`](#gm-rows) | Returns the compact tuple rows backing the single General MIDI table. |
| [`_gm_unpack`](#gm-unpack) | Unpacks one compact tuple row into a General MIDI table entry map. |
| [`gm_names_table`](#gm-names-table) | Lists the 128 canonical General MIDI program names in order. |
| [`gm_table`](#gm-table) | Returns all 128 entries of the single General MIDI table. |
| [`gm_entry`](#gm-entry) | Returns one entry of the single General MIDI table by program number. |

## gm_families_table

```text
gm_families_table()
```

Lists the 16 General MIDI family names in order.

Returns: (list of strings) 16 family names.

```spl alone
use "gm-table"
say gm_families_table()[0]
```

```result
Piano
```

See also: [`gm_names_table`](lib-gm-table.md#gm-names-table), [`gm_table`](lib-gm-table.md#gm-table).

## _gm_rows

```text
_gm_rows()
```

Returns the compact tuple rows backing the single General MIDI table.

Returns: (list of lists) 128 compact rows in program order.

```spl alone
use "gm-table"
say len(_gm_rows())
```

```result
128
```

See also: [`gm_table`](lib-gm-table.md#gm-table).

## _gm_unpack

```text
_gm_unpack(p, r, fams)
```

Unpacks one compact tuple row into a General MIDI table entry map.

Table: Parameters of _gm_unpack

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | Program number, 0 to 127. |
| `r` | list | One row from `_gm_rows`. |
| `fams` | list of strings | The 16 family names from `gm_families_table`. |

Returns: (map) The unpacked entry map.

```spl alone
use "gm-table"
say _gm_unpack(0, _gm_rows()[0], gm_families_table()).name
```

```result
Acoustic Grand Piano
```

See also: [`gm_entry`](lib-gm-table.md#gm-entry).

## gm_names_table

```text
gm_names_table()
```

Lists the 128 canonical General MIDI program names in order.

Returns: (list of strings) 128 names.

```spl alone
use "gm-table"
say gm_names_table()[73]
```

```result
Flute
```

See also: [`gm_families_table`](lib-gm-table.md#gm-families-table), [`gm_entry`](lib-gm-table.md#gm-entry).

## gm_table

```text
gm_table()
```

Returns all 128 entries of the single General MIDI table.

Returns: (list of maps) 128 maps, each with `prog`, `name`, `label`, `family`, `cat`, `group`, `source`, `preset`, `trim`, `reason`, `needs_hearing` and `refit`.

```spl alone
use "gm-table"
let models = filter(gm_table(), g => g.source == "model")
say str(len(models)) + " physical models"
```

```result
96 physical models
```

See also: [`gm_entry`](lib-gm-table.md#gm-entry), [`universal_gm_entry`](lib-universal-gm.md#universal-gm-entry).

## gm_entry

```text
gm_entry(prog)
```

Returns one entry of the single General MIDI table by program number.

Table: Parameters of gm_entry

| Parameter | Type | Description |
| --- | --- | --- |
| `prog` | number | Program number, 0 to 127. Numbers outside are clamped. |

Returns: (map) The entry for that program.

```spl alone
use "gm-table"
let e = gm_entry(0)
say e.source + ": " + e.preset
```

```result
model: Grand piano, model
```

See also: [`gm_table`](lib-gm-table.md#gm-table), [`gm_names_table`](lib-gm-table.md#gm-names-table).

## Related topics

- [Models of instruments](../models.md)
- [The sound of a track](../sound.md)
