# View and page commands

<!-- reference -->

These commands set the options of the song's machine as a whole.

The commands that start with `machine` change the song: the choice is kept in it, so the song sounds the same on another computer. All but `machine.dac` turn an option on, or off again if it was on.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dialog.answer`](#dialog-answer) | The button that answers a question on the screen. |
| [`library.keep`](#library-keep) | Saves the pattern in your library, beside the drum patterns and themes that come with STELLATE. |
| [`list.choose`](#list-choose) | The act of choosing a row in a list. |
| [`machine.archive`](#machine-archive) | Adds a set of old recorded voices and dance hits to the samples of the song, or takes it out. |
| [`machine.dac`](#machine-dac) | Sets the converter of the song, the stage that gives a sound its last color. |
| [`machine.gm`](#machine-gm) | Adds the 128 General MIDI sounds and a drum kit to the song, or takes them out. |
| [`machine.led`](#machine-led) | Turns a filter on the output on or off. |
| [`patch.set`](#patch-set) | Sets several places of the sound of the track in one step. |
| [`patch.value`](#patch-value) | Sets one value of the sound of the selected track, or of the selected pad on a drum track. |
| [`text.type`](#text-type) | The act of typing in a field, where Enter keeps the text and Escape leaves it as it was. |
| [`view.scroll`](#view-scroll) | The act of moving a page or a list that is longer than the screen. |

## dialog.answer

```text
dialog.answer
```

The button that answers a question on the screen. Alone in a script it does nothing.

```spl alone
dialog.answer
```

The song does not change.

See also: [`list.choose`](cmd-view.md#list-choose).

## library.keep

```text
library.keep value=TEXT
```

Saves the pattern in your library, beside the drum patterns and themes that come with STELLATE.

Table: Arguments of library.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 32 characters. It is kept in capitals, and a pattern of yours with that name is replaced. |

Needs: a pattern with notes, on a track that is not an audio track. Changes: the library of this browser, not the song.

```spl alone
track.select t=1
phrase.put text="c2 . eb . g . bb ."
library.keep value="NIGHT BASS"
```

The song does not change.

See also: [`groove.save`](cmd-transport.md#groove-save).

## list.choose

```text
list.choose
```

The act of choosing a row in a list. Alone in a script it does nothing.

```spl alone
list.choose
```

The song does not change.

See also: [`dialog.answer`](cmd-view.md#dialog-answer).

## machine.archive

```text
machine.archive
```

Adds a set of old recorded voices and dance hits to the samples of the song, or takes it out. Without it, tracks that use those samples are silent.

Changes: the field `machine.archive` of the song.

```spl alone
machine.archive
say song.machine.archive
```

```result
1
```

See also: [`machine.gm`](cmd-view.md#machine-gm), [Samples](../samples.md).

## machine.dac

```text
machine.dac value=NUMBER
```

Sets the converter of the song, the stage that gives a sound its last color. A track with a converter of its own keeps it.

Table: Arguments of machine.dac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | LADDER, CLEAN, 8-BIT |  | `"CLEAN"` adds nothing. `"LADDER"` is a 16-bit converter with a little noise and dulled highs, and `"8-BIT"` is rough and darker. |

```spl alone
machine.dac value="8-BIT"
```

```result
song.machine: added {"dac":"8-BIT"}
```

See also: [`track.dac`](cmd-track.md#track-dac), [`machine.led`](cmd-view.md#machine-led), [Ageing and loss](../aging.md).

## machine.gm

```text
machine.gm
```

Adds the 128 General MIDI sounds and a drum kit to the song, or takes them out. Without them, tracks that use those sounds are silent.

Changes: the field `machine.gm` of the song.

```spl alone
machine.gm
say song.machine.gm
```

```result
1
```

See also: [`machine.archive`](cmd-view.md#machine-archive), [`sound.gm`](cmd-sound.md#sound-gm).

## machine.led

```text
machine.led
```

Turns a filter on the output on or off. It takes away the sound above 3.3 kHz, for the dull tone of an old home computer.

Changes: the field `machine.led` of the song.

```spl alone
machine.led
say song.machine.led
```

```result
1
```

See also: [`machine.dac`](cmd-view.md#machine-dac), [Ageing and loss](../aging.md), [Filters](../filters.md).

## patch.set

```text
patch.set fields=LIST
```

Sets several places of the sound of the track in one step.

Table: Arguments of patch.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `fields` | list | Yes |  |  | The places to set: a list of pairs, each the name of a place, such as `"cut"`, and its value. A pair may give a path in place of a name. |

Needs: a track with a sound of its own. Changes: the sound of the track.

Errors: `patch.set REFUSED` when the track has no sound of its own, or a field is not a pair.

> **Note:** A place that already has the value is left as it is.

```spl alone
track.select t=2
patch.set fields=[["cut", 40], ["res", 30]]
say song.tracks[2].patch.cut
```

```result
40
```

See also: [`sound.put`](cmd-sound.md#sound-put).

## patch.value

```text
patch.value key=TEXT value=NUMBER
```

Sets one value of the sound of the selected track, or of the selected pad on a drum track.

Table: Arguments of patch.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes | glide, glideMode, accent, filter, fshape, cut, res, fenv, drive, keytrack, level, width, panMode, bits, rate, law, choke, age, board, hammerNoise, sympathy, handling, player, slop |  | The name of the setting, such as `"cut"` for the filter cutoff, `"res"` for its resonance, or `"drive"`. |
| `value` | number | Yes |  |  | The new value. A number out of range becomes the nearest end of the range of that setting. |

```spl alone
track.select t=1
patch.value key="cut" value=60
patch.value key="res" value=45
```

```result
song.tracks[1].patch.res: was 10, now 45
```

See also: [`op.kind`](cmd-op.md#op-kind), [`sound`](lib-matrix.md#sound).

## text.type

```text
text.type
```

The act of typing in a field, where Enter keeps the text and Escape leaves it as it was. Alone in a script it does nothing.

```spl alone
text.type
```

The song does not change.

See also: [`list.choose`](cmd-view.md#list-choose).

## view.scroll

```text
view.scroll
```

The act of moving a page or a list that is longer than the screen. Alone in a script it does nothing.

```spl alone
view.scroll
```

The song does not change.

See also: [`roll.scrollx`](cmd-pattern.md#roll-scrollx).

## Related topics

- [The grand tour](../grand-tour.md)
- [Memory and the budget](../memory.md)
- [The command line](../repl.md)
