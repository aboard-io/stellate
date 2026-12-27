# View and page commands

<!-- reference -->

These commands set the options of the song's machine as a whole.

The commands that start with `machine` change the song: the choice is kept in it, so the song sounds the same on another computer. All but `machine.dac` turn an option on, or off again if it was on.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`faults.copy`](#faults-copy) | Copies up to ten recent faults of the program as text, so that you can send them. |
| [`faults.list`](#faults-list) | Gives up to ten recent faults of the program, each as text. |
| [`feedback.add`](#feedback-add) | Keeps a comment about the screen in front, or about one thing on it. |
| [`feedback.choose`](#feedback-choose) | Lets you choose a thing on the page to write a comment about, as **Feedback** in the bar does. |
| [`feedback.close`](#feedback-close) | Closes a comment that is done with. |
| [`feedback.edit`](#feedback-edit) | Changes the words of a comment. |
| [`feedback.list`](#feedback-list) | Opens the list of comments, with their answers. |
| [`feedback.notes`](#feedback-notes) | Gives every comment that is not deleted: its id, its words, the thing it is about, its state and its answers. |
| [`feedback.remove`](#feedback-remove) | Takes a comment out of the list. |
| [`feedback.reopen`](#feedback-reopen) | Opens a closed or a deleted comment again. |
| [`go.all`](#go-all) | Goes out until all of it is in the window. |
| [`go.back`](#go-back) | Closes the notes, the room or the studio that is open. |
| [`go.map`](#go-map) | Shows the map: everything there is, as boxes on one surface. |
| [`go.places`](#go-places) | Finds places of the song by the words in their names: the parts of each track, its effects, the mix. |
| [`go.song`](#go-song) | Shows the song's own page, with its editor. |
| [`go.to`](#go-to) | Goes to a place by its address. |
| [`go.where`](#go-where) | Tells what the page is looking at. |
| [`go.zoom`](#go-zoom) | Goes nearer or further. |
| [`library.alike`](#library-alike) | Finds the sounds of the library that sound most like one sound. |
| [`library.find`](#library-find) | Finds what the library has under some words: sounds, kits, effects, parts, songs, genres, racks, studios, lessons, scripts and commands. |
| [`library.forget`](#library-forget) | Throws away a sound, a kit, a song or a script that you have kept. |
| [`library.hear`](#library-hear) | Plays something from the library and leaves the song as it is. |
| [`library.hush`](#library-hush) | Stops what `library.hear` plays. |
| [`library.keep`](#library-keep) | Saves the pattern in your library, beside the drum patterns and themes that come with STELLATE. |
| [`library.point`](#library-point) | Whether a thing of the library is heard as the pointer or the arrow keys come to its name, on or off. |
| [`library.use`](#library-use) | Puts a sound, a kit or an effect from the library on a track. |
| [`machine.archive`](#machine-archive) | Adds a set of old recorded voices and dance hits to the samples of the song, or takes it out. |
| [`machine.dac`](#machine-dac) | Sets the converter of the song, the stage that gives a sound its last color. |
| [`machine.gm`](#machine-gm) | Adds the 128 General MIDI sounds and a drum kit to the song, or takes them out. |
| [`machine.led`](#machine-led) | Turns a filter on the output on or off. |
| [`patch.set`](#patch-set) | Sets several places of the sound of the track in one step. |
| [`patch.value`](#patch-value) | Sets one value of the sound of the selected track, or of the selected pad on a drum track. |

## faults.copy

```text
faults.copy
```

Copies up to ten recent faults of the program as text, so that you can send them. It gives the number and the text.

Needs: the page, open.

This command has no example here. It needs the page, which keeps the faults.

See also: [`faults.list`](cmd-view.md#faults-list), [`feedback.add`](cmd-view.md#feedback-add).

## faults.list

```text
faults.list
```

Gives up to ten recent faults of the program, each as text.

Needs: the page, open.

This command has no example here. It needs the page, which keeps the faults.

See also: [`faults.copy`](cmd-view.md#faults-copy).

## feedback.add

```text
feedback.add text=TEXT [on=TEXT]
```

Keeps a comment about the screen in front, or about one thing on it. It gives the id of the comment.

Table: Arguments of feedback.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | What you want to say. |
| `on` | string | No |  |  | The name of the thing, as a screen reader says it. Without it, the comment is about the whole screen. |

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.choose`](cmd-view.md#feedback-choose), [`feedback.edit`](cmd-view.md#feedback-edit).

## feedback.choose

```text
feedback.choose
```

Lets you choose a thing on the page to write a comment about, as **Feedback** in the bar does. No control works until you have chosen.

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.add`](cmd-view.md#feedback-add), [`feedback.list`](cmd-view.md#feedback-list).

## feedback.close

```text
feedback.close id=TEXT
```

Closes a comment that is done with. It stays in the list, under **Closed**.

Table: Arguments of feedback.close

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `feedback.notes` gives it. |

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.reopen`](cmd-view.md#feedback-reopen).

## feedback.edit

```text
feedback.edit id=TEXT text=TEXT
```

Changes the words of a comment. An answered or a closed comment is open again.

Table: Arguments of feedback.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `feedback.notes` gives it. |
| `text` | string | Yes |  |  | The new words. |

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.notes`](cmd-view.md#feedback-notes).

## feedback.list

```text
feedback.list
```

Opens the list of comments, with their answers.

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.notes`](cmd-view.md#feedback-notes).

## feedback.notes

```text
feedback.notes
```

Gives every comment that is not deleted: its id, its words, the thing it is about, its state and its answers.

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.list`](cmd-view.md#feedback-list).

## feedback.remove

```text
feedback.remove id=TEXT
```

Takes a comment out of the list.

Table: Arguments of feedback.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `feedback.notes` gives it. |

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.reopen`](cmd-view.md#feedback-reopen).

## feedback.reopen

```text
feedback.reopen id=TEXT
```

Opens a closed or a deleted comment again.

Table: Arguments of feedback.reopen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `feedback.notes` gives it. |

Needs: the page, open.

This command has no example here. It needs the page, which has the comments.

See also: [`feedback.close`](cmd-view.md#feedback-close), [`feedback.remove`](cmd-view.md#feedback-remove).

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

Shows the map: everything there is, as boxes on one surface.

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

> **Note:** It says it. A program that runs the command gets a map. Its `view` is `map` or `song`. Its `at` is the id of the thing in front, and `name` its name. Its `open` says whether it has the window, and `zoom` how near it is.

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

## library.alike

```text
library.alike [id=TEXT] [track=WHOLE] [pad=WHOLE] [clip=WHOLE] [toward=TEXT] [kind=TEXT] [max=WHOLE]
```

Finds the sounds of the library that sound most like one sound. The nearest is first.

Table: Arguments of library.alike

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | No |  |  | The sound to compare with: its id or its name in the library. |
| `track` | whole number | No |  |  | Compare with the sound of this track, counted from 0. Without it, and without `id`, the selected track. |
| `pad` | whole number | No |  |  | Compare with this pad of the drum track, counted from 0. |
| `clip` | whole number | No |  |  | Compare with this clip of the audio track, counted from 0. |
| `toward` | string | No |  |  | Look further in one direction: `brighter`, `darker`, `shorter`, `longer`, `rougher`, `smoother`, `higher` or `lower`. |
| `kind` | string | No |  |  | Look only among one kind of thing, for example `patches`, `kits` or `recordings`. |
| `max` | whole number | No |  |  | How many to give, 20 when it is left out. |

> **Note:** The comparison is by ear: each sound has been played and measured, and its name does not count. A program that runs the command gets the list.

```spl alone
track.select track=2
library.alike id="patches:poly-synth" max=5
```

The song does not change.

See also: [`library.find`](cmd-view.md#library-find), [`library.use`](cmd-view.md#library-use).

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

> **Note:** It says how many there are and names the first five, each with its id. A program that runs the command gets a map: `n` and `items`. An item has its `id`, `name`, `shelf`, `family`, `about` and `address`. It has `hear`, `use` and `open` for what can be done with it. Without the page it finds sounds, effects and parts only.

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
library.hear id=TEXT [point=TRUE]
```

Plays something from the library and leaves the song as it is. The same one again stops it.

Table: Arguments of library.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id or its name. |
| `point` | true or false | No |  |  |  |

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
track.select track=1
phrase.put text="c2 . eb . g . bb ."
library.keep value="NIGHT BASS"
```

The song does not change.

See also: [`groove.save`](cmd-transport.md#groove-save).

## library.point

```text
library.point [on=TRUE]
```

Whether a thing of the library is heard as the pointer or the arrow keys come to its name, on or off.

Table: Arguments of library.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | On or off. |

See also: [`library.hush`](cmd-view.md#library-hush), [`library.keep`](cmd-view.md#library-keep), [`library.use`](cmd-view.md#library-use).

## library.use

```text
library.use id=TEXT [track=WHOLE] [pad=WHOLE] [clip=WHOLE] [add=TRUE]
```

Puts a sound, a kit or an effect from the library on a track. A song becomes the song, and a genre writes a new one.

Table: Arguments of library.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | Its id, as `library.find` gives it, or its name when only one thing has that name. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pad` | whole number | No |  |  | Put the sound on this pad of a drum track, counted from 0. |
| `clip` | whole number | No |  |  | Put a recording in the place of this clip of an audio track, counted from 0. |
| `add` | true or false | No |  |  |  |

> **Note:** Undo takes it off again, or brings the last song back. A script without the page can use the presets: patches, kits, inserts, effects for buses, mangles and grooves. The rest are made by the page.

```spl alone
library.use id="patches:poly-synth" track=1
```

```result
song.tracks[1].patch.name: was "INIT", now "Poly synth"
song.tracks[1].patch.filter: was 1, now 2
song.tracks[1].patch.cut: was 110, now 78
song.tracks[1].patch.res: was 10, now 28
and 54 more changes
```

See also: [`library.find`](cmd-view.md#library-find), [`library.alike`](cmd-view.md#library-alike), [`preset.load`](cmd-sound.md#preset-load).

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
track.select track=2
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
track.select track=1
patch.value key="cut" value=60
patch.value key="res" value=45
```

```result
song.tracks[1].patch.res: was 10, now 45
```

See also: [`op.kind`](cmd-op.md#op-kind), [`sound`](lib-matrix.md#sound).

## Related topics

- [The grand tour](../grand-tour.md)
- [Memory and the budget](../memory.md)
- [The command line](../repl.md)
