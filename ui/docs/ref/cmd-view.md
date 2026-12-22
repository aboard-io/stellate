# View and page commands

<!-- reference -->

These commands choose what the screen shows and set the options of the machine as a whole. The commands that start with `go` open the pages of the full machine.

A command that opens a page changes the screen and not the song. In a script it is useful before a command that needs its page.

The commands that start with `machine` change the song: the choice is kept in it, so the song sounds the same on another computer. All but `machine.dac` turn an option on, or off again if it was on.

The commands that start with `icon` belong to the icon editor. All but `icon.edit` need an open icon.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`app.about`](#app-about) | Shows the main keys of the computer keyboard, and the credits. |
| [`dialog.answer`](#dialog-answer) | The button that answers a question on the screen. |
| [`go.arrange`](#go-arrange) | Opens the ARRANGE page, where the scenes and sections of the song are put in order. |
| [`go.audio`](#go-audio) | Opens the AUDIO page, where recordings are placed on the bars of an audio track. |
| [`go.band`](#go-band) | Opens the COMPOSE page, which makes a song from a genre or adds parts of a genre to this song. |
| [`go.chip`](#go-chip) | Opens the CHIP page, for the voices of old sound chips and their macros. |
| [`go.chords`](#go-chords) | Opens the CHORDS page, where the chord sequences of the song are written. |
| [`go.design`](#go-design) | Opens the DESIGN page, for building effects, mangles, voices and scripts of your own. |
| [`go.dj`](#go-dj) | Opens the DJ page: two decks and a mixer, for playing songs into each other. |
| [`go.driver`](#go-driver) | Opens the DRIVER page, which moves the pitch, wave, pulse width and filter of a track many times in each step. |
| [`go.files`](#go-files) | Opens the FILES page, with the disk box, the presets and the parts that can be started again. |
| [`go.help`](#go-help) | Opens the HELP page, with the manual. |
| [`go.looper`](#go-looper) | Opens the LOOPER page: four loops that you record from the input, in time with the bars. |
| [`go.memory`](#go-memory) | Opens the MEMORY page, which shows what the song uses of the memory, the processor and the disk. |
| [`go.mix`](#go-mix) | Opens the MIX page: the levels, places, sends, inserts and effects of the tracks. |
| [`go.mod`](#go-mod) | Opens the MOD page, where low frequency oscillators and envelopes are connected to the settings of a sound. |
| [`go.notes`](#go-notes) | Opens the NOTES page, to write the pattern of the selected track. |
| [`go.place`](#go-place) | Opens the PLACE page, which sets where each track sounds around the listener. |
| [`go.sample`](#go-sample) | Opens the SAMPLE page, to browse, cut, import and record sounds. |
| [`go.sound`](#go-sound) | Opens the SOUND page, with the operators, the envelope and the filter of the selected track. |
| [`go.studios`](#go-studios) | Opens the STUDIOS page: small studios, each with a few instruments, a surface to play and a lesson. |
| [`go.table`](#go-table) | Opens the CUBE page, where the wavetables of an operator are built and a path is drawn through them. |
| [`go.vid`](#go-vid) | Opens the VID page, for pictures that play with the music. |
| [`go.zones`](#go-zones) | Opens the MIDI page, for key zones, MIDI out and the clock. |
| [`icon.action`](#icon-action) | Changes the whole drawing in the icon editor, or takes a drawing back or into use. |
| [`icon.edit`](#icon-edit) | Opens an icon in the icon editor, a page of the manual. |
| [`icon.ink`](#icon-ink) | Chooses the color for drawing in the icon editor. |
| [`icon.stroke`](#icon-stroke) | Draws on the open icon with the chosen tool and color. |
| [`icon.tool`](#icon-tool) | Chooses the drawing tool of the icon editor. |
| [`library.keep`](#library-keep) | Saves the pattern in your library, beside the drum patterns and themes that come with STELLATE. |
| [`library.open`](#library-open) | Opens the library on the FILES page: drum patterns and themes from every genre, and your own. |
| [`list.choose`](#list-choose) | The act of choosing a row in a list. |
| [`machine.archive`](#machine-archive) | Adds a set of old recorded voices and dance hits to the samples of the song, or takes it out. |
| [`machine.dac`](#machine-dac) | Sets the converter of the song, the stage that gives a sound its last color. |
| [`machine.dsp`](#machine-dsp) | Changes between two versions of the effects SHIMMER and ENSEMBLE. |
| [`machine.expanded`](#machine-expanded) | Gives the song 512 places for notes and 8 MB for samples, or goes back to 256 and 2 MB. |
| [`machine.gm`](#machine-gm) | Adds the 128 General MIDI sounds and a drum kit to the song, or takes them out. |
| [`machine.led`](#machine-led) | Turns a filter on the output on or off. |
| [`patch.value`](#patch-value) | Sets one value of the sound of the selected track, or of the selected pad on a drum track. |
| [`text.type`](#text-type) | The act of typing in a field, where Enter keeps the text and Escape leaves it as it was. |
| [`view.lores`](#view-lores) | Changes between the large display and the LO-RES display, which has fewer and larger controls for a small screen or a finger. |
| [`view.more`](#view-more) | Opens or closes a group of controls that are used less often, as **MORE** and **LESS** do. |
| [`view.scroll`](#view-scroll) | The act of moving a page or a list that is longer than the screen. |

## app.about

```text
app.about
```

Shows the main keys of the computer keyboard, and the credits.

```spl alone
app.about
```

The song does not change.

See also: [`go.help`](cmd-view.md#go-help).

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

## go.arrange

```text
go.arrange
```

Opens the ARRANGE page, where the scenes and sections of the song are put in order.

```spl alone
go.arrange
```

The song does not change.

See also: [`section.add`](cmd-arrange.md#section-add), [The timeline](../timeline.md).

## go.audio

```text
go.audio
```

Opens the AUDIO page, where recordings are placed on the bars of an audio track.

```spl alone
go.audio
```

The song does not change.

See also: [`go.sample`](cmd-view.md#go-sample), [`go.looper`](cmd-view.md#go-looper).

## go.band

```text
go.band
```

Opens the COMPOSE page, which makes a song from a genre or adds parts of a genre to this song.

```spl alone
go.band
```

The song does not change.

See also: [Genres and the composer](../genres.md), [`go.arrange`](cmd-view.md#go-arrange).

## go.chip

```text
go.chip
```

Opens the CHIP page, for the voices of old sound chips and their macros.

```spl alone
track.select t=2
go.chip
```

The song does not change.

See also: [`go.driver`](cmd-view.md#go-driver), [Chip sounds and the music driver](../chips.md).

## go.chords

```text
go.chords
```

Opens the CHORDS page, where the chord sequences of the song are written.

```spl alone
go.chords
```

The song does not change.

See also: [`song.key`](cmd-song.md#song-key), [Chords and voices](../chords.md).

## go.design

```text
go.design
```

Opens the DESIGN page, for building effects, mangles, voices and scripts of your own.

```spl alone
go.design
```

The song does not change.

See also: [`go.sound`](cmd-view.md#go-sound), [Panels and controls](../panels.md).

## go.dj

```text
go.dj
```

Opens the DJ page: two decks and a mixer, for playing songs into each other.

```spl alone
go.dj
```

The song does not change.

See also: [`go.mix`](cmd-view.md#go-mix), [Playing live](../live.md#two-decks).

## go.driver

```text
go.driver
```

Opens the DRIVER page, which moves the pitch, wave, pulse width and filter of a track many times in each step.

```spl alone
track.select t=1
go.driver
```

The song does not change.

See also: [`go.chip`](cmd-view.md#go-chip), [Chip sounds and the music driver](../chips.md).

## go.files

```text
go.files
```

Opens the FILES page, with the disk box, the presets and the parts that can be started again.

```spl alone
go.files
```

The song does not change.

See also: [`file.open`](cmd-song.md#file-open), [`files.tab`](cmd-song.md#files-tab), [Files, sharing and exports](../files.md).

## go.help

```text
go.help
```

Opens the HELP page, with the manual.

```spl alone
go.help
```

The song does not change.

See also: [A first song in five minutes](../first-song.md), [`app.about`](cmd-view.md#app-about).

## go.looper

```text
go.looper
```

Opens the LOOPER page: four loops that you record from the input, in time with the bars.

```spl alone
go.looper
```

The song does not change.

See also: [`go.audio`](cmd-view.md#go-audio), [Playing live](../live.md#the-looper).

## go.memory

```text
go.memory
```

Opens the MEMORY page, which shows what the song uses of the memory, the processor and the disk.

```spl alone
go.memory
```

The song does not change.

See also: [`memory.view`](cmd-song.md#memory-view), [`machine.expanded`](cmd-view.md#machine-expanded), [Memory and the budget](../memory.md).

## go.mix

```text
go.mix
```

Opens the MIX page: the levels, places, sends, inserts and effects of the tracks.

```spl alone
go.mix
```

The song does not change.

See also: [`track.level`](cmd-track.md#track-level), [`go.place`](cmd-view.md#go-place), [Mixing](../mixing.md).

## go.mod

```text
go.mod
```

Opens the MOD page, where low frequency oscillators and envelopes are connected to the settings of a sound.

```spl alone
track.select t=2
go.mod
```

The song does not change.

See also: [`go.sound`](cmd-view.md#go-sound), [Modulation](../modulation.md).

## go.notes

```text
go.notes
```

Opens the NOTES page, to write the pattern of the selected track.

```spl alone
track.select t=1
go.notes
```

The song does not change.

See also: [`note.add`](cmd-pattern.md#note-add), [`pattern.new`](cmd-pattern.md#pattern-new), [`notes`](lib-genres.md#notes).

## go.place

```text
go.place
```

Opens the PLACE page, which sets where each track sounds around the listener.

```spl alone
go.place
```

The song does not change.

See also: [`go.mix`](cmd-view.md#go-mix), [`play.stagePos`](cmd-transport.md#play-stagepos).

## go.sample

```text
go.sample
```

Opens the SAMPLE page, to browse, cut, import and record sounds.

```spl alone
go.sample
```

The song does not change.

See also: [`go.audio`](cmd-view.md#go-audio), [Samples and slices](../samples.md).

## go.sound

```text
go.sound
```

Opens the SOUND page, with the operators, the envelope and the filter of the selected track.

```spl alone
track.select t=2
go.sound
```

The song does not change.

See also: [`patch.value`](cmd-view.md#patch-value), [`go.mod`](cmd-view.md#go-mod), [The sound of a track](../sound.md).

## go.studios

```text
go.studios
```

Opens the STUDIOS page: small studios, each with a few instruments, a surface to play and a lesson.

```spl alone
go.studios
```

The song does not change.

See also: [`play.run`](cmd-transport.md#play-run), [`sdk.builder`](cmd-mangle.md#sdk-builder), [Playing live](../live.md#the-studios).

## go.table

```text
go.table
```

Opens the CUBE page, where the wavetables of an operator are built and a path is drawn through them.

Needs: an operator of the type TABLE in the selected sound.

Errors: `go.table REFUSED` when no operator of the sound is a TABLE.

```spl alone
track.select t=2
op.kind k=0 type="TABLE"
go.table
```

The song does not change.

See also: [`go.sound`](cmd-view.md#go-sound), [A sound with three directions](../cubes.md).

## go.vid

```text
go.vid
```

Opens the VID page, for pictures that play with the music.

```spl alone
go.vid
```

The song does not change.

See also: [Scenes, layers and transitions](../video.md), [`go.arrange`](cmd-view.md#go-arrange).

## go.zones

```text
go.zones
```

Opens the MIDI page, for key zones, MIDI out and the clock.

```spl alone
go.zones
```

The song does not change.

See also: [`midi.port`](cmd-track.md#midi-port), [Playing live](../live.md#one-keyboard-two-sounds).

## icon.action

```text
icon.action action=TEXT
```

Changes the whole drawing in the icon editor, or takes a drawing back or into use.

Table: Arguments of icon.action

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `action` | string | Yes | UNDO, REDO, FLIP, TURN, CLEAR, ORIGINAL, REVERT, APPLY, DONE |  | `"FLIP"` turns the icon left to right, `"TURN"` a quarter clockwise, and `"CLEAR"` empties it. `"UNDO"` and `"REDO"` go through your changes. `"REVERT"` returns to your last kept drawing, and `"ORIGINAL"` to the one that came with STELLATE. `"APPLY"` puts the drawing on the buttons, and `"DONE"` closes the editor. |

Needs: an icon opened with `icon.edit`. Changes: the icon editor. `"APPLY"` keeps the icon in this browser.

```spl alone
icon.edit name="play"
icon.action action="FLIP"
```

The song does not change.

See also: [`icon.edit`](cmd-view.md#icon-edit), [`icon.stroke`](cmd-view.md#icon-stroke).

## icon.edit

```text
icon.edit name=TEXT [size=WHOLE]
```

Opens an icon in the icon editor, a page of the manual.

Table: Arguments of icon.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the icon, such as `"play"`, `"stop"` or `"rec"`. |
| `size` | whole number | No |  |  | The width of the drawing in pixels, if the icon has more than one. Without it, the smallest. |

Errors: `icon.edit REFUSED` when there is no such icon, or none of that size.

```spl alone
icon.edit name="play"
```

The song does not change.

See also: [`icon.stroke`](cmd-view.md#icon-stroke), [`icon.action`](cmd-view.md#icon-action).

## icon.ink

```text
icon.ink colour=TEXT
```

Chooses the color for drawing in the icon editor.

Table: Arguments of icon.ink

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `colour` | string | Yes |  |  | A color as `"#FF8800"`. `"ink"` is the color of the words on a button, `"accent"` the color of the button's accent, and `"."` erases. |

Needs: an icon opened with `icon.edit`.

```spl alone
icon.edit name="play"
icon.ink colour="accent"
icon.stroke pts=[[2, 2]]
```

The song does not change.

See also: [`icon.tool`](cmd-view.md#icon-tool), [`icon.stroke`](cmd-view.md#icon-stroke).

## icon.stroke

```text
icon.stroke pts=LIST [erase=TRUE]
```

Draws on the open icon with the chosen tool and color.

Table: Arguments of icon.stroke

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pts` | list | Yes |  |  | The points: a list of `[x, y]`, counted from 0 at the top left. |
| `erase` | true or false | No |  |  | `true` erases in place of drawing. |

Needs: an icon opened with `icon.edit`.

```spl alone
icon.edit name="play"
icon.tool tool="LINE"
icon.stroke pts=[[1, 1], [6, 6]]
```

The song does not change.

See also: [`icon.tool`](cmd-view.md#icon-tool), [`icon.ink`](cmd-view.md#icon-ink), [`icon.action`](cmd-view.md#icon-action).

## icon.tool

```text
icon.tool tool=TEXT
```

Chooses the drawing tool of the icon editor.

Table: Arguments of icon.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tool` | string | Yes | DRAW, LINE, FILL, PICK |  | `"DRAW"` draws freely, `"LINE"` a straight line, and `"FILL"` fills an area of one color. `"PICK"` takes a color from the drawing. |

Needs: an icon opened with `icon.edit`.

```spl alone
icon.edit name="play"
icon.tool tool="FILL"
icon.stroke pts=[[0, 0]]
```

The song does not change.

See also: [`icon.stroke`](cmd-view.md#icon-stroke), [`icon.ink`](cmd-view.md#icon-ink).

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

See also: [`library.open`](cmd-view.md#library-open), [`groove.save`](cmd-transport.md#groove-save).

## library.open

```text
library.open
```

Opens the library on the FILES page: drum patterns and themes from every genre, and your own.

```spl alone
track.select t=0
library.open
```

The song does not change.

See also: [`library.keep`](cmd-view.md#library-keep), [Genres and the composer](../genres.md).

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

See also: [`machine.gm`](cmd-view.md#machine-gm), [`go.sample`](cmd-view.md#go-sample), [Samples and slices](../samples.md).

## machine.dac

```text
machine.dac value=NUMBER
```

Sets the converter of the song, the stage that gives a sound its last color. A track with a converter of its own keeps it.

Table: Arguments of machine.dac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | PERIOD, CLEAN, 8-BIT | CLEAN | `"CLEAN"` adds nothing. `"PERIOD"` is a 16-bit converter with a little noise and dulled highs, and `"8-BIT"` is rough and darker. |

```spl alone
machine.dac value="8-BIT"
```

```result
song.machine: added {"dac":"8-BIT"}
```

See also: [`track.dac`](cmd-track.md#track-dac), [`machine.led`](cmd-view.md#machine-led), [Aging and loss](../aging.md).

## machine.dsp

```text
machine.dsp
```

Changes between two versions of the effects SHIMMER and ENSEMBLE. Version C is wider and softer than version B, which is the one a song starts with.

Changes: the field `machine.dsp` of the song, `"B"` or `"C"`.

```spl alone
machine.dsp
say song.machine.dsp
```

```result
C
```

See also: [`fx.type`](cmd-mix.md#fx-type), [The effect block](../effects.md).

## machine.expanded

```text
machine.expanded
```

Gives the song 512 places for notes and 8 MB for samples, or goes back to 256 and 2 MB.

Changes: the field `machine.expanded` of the song.

```spl alone
machine.expanded
say song.machine.expanded
```

```result
1
```

See also: [`go.memory`](cmd-view.md#go-memory), [`memory.view`](cmd-song.md#memory-view), [Memory and the budget](../memory.md).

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

See also: [`machine.dac`](cmd-view.md#machine-dac), [Aging and loss](../aging.md), [The filters, one by one](../filters.md).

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

See also: [`go.sound`](cmd-view.md#go-sound), [`op.kind`](cmd-op.md#op-kind), [The sound of a track](../sound.md).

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

## view.lores

```text
view.lores [on=WHOLE]
```

Changes between the large display and the LO-RES display, which has fewer and larger controls for a small screen or a finger.

Table: Arguments of view.lores

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No | 0 or 1 |  | 1 is LO-RES and 0 is the large display. Without it, the display changes to the other one. |

Changes: the display in this browser, not the song.

```spl alone
view.lores on=0
```

The song does not change.

See also: [`view.more`](cmd-view.md#view-more).

## view.more

```text
view.more id=TEXT
```

Opens or closes a group of controls that are used less often, as **MORE** and **LESS** do.

Table: Arguments of view.more

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the group, such as `"chip.clock"` on the CHIP page or `"drv.set"` on the DRIVER page. |

Changes: the display in this browser, not the song.

```spl alone
view.more id="chip.clock"
view.more id="chip.clock"
```

The song does not change.

See also: [`view.lores`](cmd-view.md#view-lores).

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
- [How the REPL thinks](../repl.md)
