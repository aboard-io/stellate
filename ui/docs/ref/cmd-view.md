# View and page commands

<!-- reference -->

These commands set the options of the song's machine as a whole.

The commands that start with `machine` change the song: the choice is kept in it, so the song sounds the same on another computer. All but `machine.dac` turn an option on, or off again if it was on.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dialog.answer`](#dialog-answer) | The button that answers a question on the screen. |
| [`go.all`](#go-all) | Goes out until all of it is in the window. |
| [`go.back`](#go-back) | Closes the notes, the room or the studio that is open. |
| [`go.map`](#go-map) | Shows the map: everything there is, on one plane to zoom. |
| [`go.places`](#go-places) | Finds places of the song by the words in their names: the parts of each track, its effects, the mix. |
| [`go.song`](#go-song) | Shows the song's own page, with its editor. |
| [`go.to`](#go-to) | Goes to a place by its address. |
| [`go.where`](#go-where) | Tells what the page is looking at. |
| [`go.zoom`](#go-zoom) | Goes nearer or further. |
| [`library.find`](#library-find) | Finds what the library has under some words: sounds, kits, effects, parts, songs, genres, racks, studios, lessons, scripts and commands. |
| [`library.forget`](#library-forget) | Throws away a sound, a kit, a song or a script that you have kept. |
| [`library.hear`](#library-hear) | Plays something from the library and leaves the song as it is. |
| [`library.hush`](#library-hush) | Stops what `library.hear` plays. |
| [`library.keep`](#library-keep) | Saves the pattern in your library, beside the drum patterns and themes that come with STELLATE. |
| [`library.use`](#library-use) | Puts a sound, a kit or an effect from the library on a track. |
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

## go.all

```text
go.all
```

Goes out until all of it is in the window.

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.back`](cmd-view.md#go-back), [`go.zoom`](cmd-view.md#go-zoom).

## go.back

```text
go.back
```

Closes the notes, the room or the studio that is open. With none open, goes out one step.

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.to`](cmd-view.md#go-to), [`go.all`](cmd-view.md#go-all).

## go.map

```text
go.map
```

Shows the map: everything there is, on one plane to zoom.

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.song`](cmd-view.md#go-song), [`go.all`](cmd-view.md#go-all).

## go.places

```text
go.places [text=TEXT]
```

Finds places of the song by the words in their names: the parts of each track, its effects, the mix.

Table: Arguments of go.places

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | No |  |  | The words to look for. Without them, every place. |

Needs: the page, open.

> **Note:** It says how many there are and names the first five, each with its id. Put `#` before an id for `go.to`. A program that runs the command gets a map: `n`, and `items`, the first 40.

This command has no example here. It needs the page, which it moves.

See also: [`go.to`](cmd-view.md#go-to), [`library.find`](cmd-view.md#library-find).

## go.song

```text
go.song
```

Shows the song's own page, with its editor.

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.map`](cmd-view.md#go-map).

## go.to

```text
go.to address=TEXT
```

Goes to a place by its address. A studio, a room or a chapter is opened.

Table: Arguments of go.to

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `address` | string | Yes |  |  | The address: `#` and an id, as in `#t2.filter`, `#studio:acid/in` or `#map/genres`. `go.places` and `library.find` give the ids. |

Needs: the page, open.

This command has no example here. It needs the page, which it moves.

See also: [`go.places`](cmd-view.md#go-places), [`library.find`](cmd-view.md#library-find), [`go.back`](cmd-view.md#go-back).

## go.where

```text
go.where
```

Tells what the page is looking at.

Needs: the page, open.

> **Note:** It says it. A program that runs the command gets a map: `view` is `map` or `song`, `at` the id of the thing in front, `name` its name, `open` whether it has the window, and `zoom` how near it is.

This command has no example here. It needs the page, which it moves.

See also: [`go.places`](cmd-view.md#go-places).

## go.zoom

```text
go.zoom by=NUMBER
```

Goes nearer or further.

Table: Arguments of go.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | number | Yes |  |  | How many times as near. 2 is twice as near and 0.5 half. |

Needs: the page, open, with no room or notes open.

This command has no example here. It needs the page, which it moves.

See also: [`go.all`](cmd-view.md#go-all).

## library.find

```text
library.find text=TEXT [shelf=TEXT] [max=WHOLE]
```

Finds what the library has under some words: sounds, kits, effects, parts, songs, genres, racks, studios, lessons, scripts and commands. The best match is first.

Table: Arguments of library.find

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The words to look for. All of them must be found, in the name, the family or the description. |
| `shelf` | string | No |  |  | Look on one shelf only: `sounds`, `effects`, `parts`, `songs`, `genres`, `racks`, `studios`, `pictures`, `learn`, `scripts` or `commands`. |
| `max` | whole number | No |  |  | How many to give, 20 when it is left out. |

> **Note:** It says how many there are and names the first five, each with its id. A program that runs the command gets a map: `n`, and `items`, each with its `id`, `name`, `shelf`, `family`, `about` and `address`, and `hear`, `use` and `open` for what can be done with it. Without the page it finds sounds, effects and parts only.

```spl alone
library.find text="marimba"
```

The song does not change.

See also: [`library.use`](cmd-view.md#library-use), [`library.hear`](cmd-view.md#library-hear), [`go.to`](cmd-view.md#go-to).

## library.forget

```text
library.forget id=TEXT
```

Throws away a sound, a kit, a song or a script that you have kept. It asks first, and it cannot be undone.

Table: Arguments of library.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, which starts with `mine:` or `spl:mine/`. |

Needs: the page, open, and a thing of your own. Changes: the library of this browser, not the song.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

This command has no example here. It needs a thing of your own that you kept.

See also: [`sound.keep`](cmd-sound.md#sound-keep).

## library.hear

```text
library.hear id=TEXT
```

Plays something from the library and leaves the song as it is. The same one again stops it.

Table: Arguments of library.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id or its name. |

Needs: the page, open.

This command has no example here. It needs the page, which plays it.

See also: [`library.hush`](cmd-view.md#library-hush), [`library.use`](cmd-view.md#library-use).

## library.hush

```text
library.hush
```

Stops what `library.hear` plays.

Needs: the page, open.

This command has no example here. It needs the page, which plays it.

See also: [`library.hear`](cmd-view.md#library-hear).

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

## library.use

```text
library.use id=TEXT [t=WHOLE]
```

Puts a sound, a kit or an effect from the library on a track. A song becomes the song, and a genre writes a new one.

Table: Arguments of library.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `library.find` gives it, or its name when only one thing has that name. |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

> **Note:** Undo takes it off again, or brings the last song back. A script without the page can use the presets: patches, kits, inserts, shared effects, mangles and grooves. The rest are made by the page.

```spl alone
library.use id="patches:poly-synth" t=1
```

```result
song.tracks[1].patch.name: was "INIT", now "Poly synth"
song.tracks[1].patch.filter: was 1, now 2
song.tracks[1].patch.cut: was 110, now 78
song.tracks[1].patch.res: was 10, now 28
and 54 more changes
```

See also: [`library.find`](cmd-view.md#library-find), [`preset.load`](cmd-sound.md#preset-load).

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
