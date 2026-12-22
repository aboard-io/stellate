# Mangle commands

<!-- reference -->

A mangle changes the notes of a pattern each time it plays, and leaves the written notes as they are. The commands that start with `mangle` build a chain of mangles. The commands that start with `sdk` work the studio builder, a tool of the full machine for making a studio of your own.

Mangles belong to the pattern shown now: the current pattern of the selected track. They act in order, and each one changes what the one before it gives. A pattern holds up to 16. An operator of the sound can have its own chain of 2, which changes the notes that this operator hears: give its number as `op`.

[Mangles](ref-mangles.md) lists every kind with its settings.

A studio is a page of panels, such as a mixer, a keyboard or a pad, described by an SPL script. Except for `sdk.list`, `sdk.copySpec` and `sdk.builder`, the `sdk` commands need the builder or a studio to be open, and answer `STUDIO BUILDER IS NOT OPEN` when it is not. They do not change the song, apart from the sounds that a studio brings with it.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`mangle.add`](#mangle-add) | Adds a mangle at the end of the chain, with its first settings. |
| [`mangle.bypass`](#mangle-bypass) | Turns a mangle off, or on again if it was off. |
| [`mangle.left`](#mangle-left) | Moves a mangle one place earlier in the chain. |
| [`mangle.param`](#mangle-param) | Sets one setting of a mangle. |
| [`mangle.remove`](#mangle-remove) | Removes a mangle from the chain, with the automation lanes that move it. |
| [`mangle.right`](#mangle-right) | Moves a mangle one place later in the chain. |
| [`mangle.saveSet`](#mangle-saveset) | Saves the chain of the pattern in your library as a mangle set, so that another pattern can use it. |
| [`mangle.select`](#mangle-select) | Shows the settings of a mangle in the note editor of the full machine. |
| [`sdk.builder`](#sdk-builder) | Opens the studio builder with a starting layout, a studio that is open, or one of the play studios. |
| [`sdk.builder.add`](#sdk-builder-add) | Adds a widget to the studio, beside the panel that is selected. |
| [`sdk.builder.autofix`](#sdk-builder-autofix) | Corrects the names of widgets, settings and colors that the script of the studio has wrong, and runs it again. |
| [`sdk.builder.close`](#sdk-builder-close) | Closes the studio builder and returns to the list of studios. |
| [`sdk.builder.codeApply`](#sdk-builder-codeapply) | Runs the script of the studio and shows the result in the builder. |
| [`sdk.builder.delete`](#sdk-builder-delete) | Removes a widget from the studio. |
| [`sdk.builder.generate`](#sdk-builder-generate) | Makes a new studio from a description in words. |
| [`sdk.builder.llmConfig`](#sdk-builder-llmconfig) | Chooses the language model that writes studios for `sdk.builder.generate` and `sdk.builder.refine`. |
| [`sdk.builder.mode`](#sdk-builder-mode) | Changes how the builder shows the studio. |
| [`sdk.builder.openSpl`](#sdk-builder-openspl) | Closes the builder and opens the script of the studio in the SPL editor, where **RUN** starts it. |
| [`sdk.builder.paste`](#sdk-builder-paste) | Replaces the studio in the builder with a script from the clipboard, and runs it. |
| [`sdk.builder.prompt`](#sdk-builder-prompt) | Copies a text for a language model to the clipboard: the rules for a studio, the script as it is, and what is wrong with it. |
| [`sdk.builder.redo`](#sdk-builder-redo) | Puts back the last change to the layout that was undone. |
| [`sdk.builder.refine`](#sdk-builder-refine) | Changes the studio in the builder from a description in words, and keeps the rest of it. |
| [`sdk.builder.save`](#sdk-builder-save) | Saves the studio with your other studios, closes the builder and opens the studio. |
| [`sdk.builder.slot`](#sdk-builder-slot) | Changes to another of the three slots of the builder, to compare designs. |
| [`sdk.builder.template`](#sdk-builder-template) | Replaces the studio in the builder with a starting layout. |
| [`sdk.builder.undo`](#sdk-builder-undo) | Takes back the last change to the layout of the studio. |
| [`sdk.copySpec`](#sdk-copyspec) | Copies the rules for writing a studio to the clipboard, with every widget and setting, to give to a language model. |
| [`sdk.exportFloppy`](#sdk-exportfloppy) | Saves the open studio as a picture of a floppy disk, a PNG file that holds its script. |
| [`sdk.list`](#sdk-list) | Shows a message with the names of the widgets that a studio can have. |
| [`sdk.shareUrl`](#sdk-shareurl) | Copies a link to the clipboard that opens the studio. |
| [`sdk.validate`](#sdk-validate) | Checks the studio, and shows how many mistakes it has and how to correct the first one. |

## mangle.add

```text
mangle.add [op=WHOLE] type=TEXT
```

Adds a mangle at the end of the chain, with its first settings.

Table: Arguments of mangle.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |
| `type` | string | Yes |  |  | The kind of mangle, in capitals, such as `"ARP"` or `"EUCLID"`. |

Errors: `mangle.add REFUSED` when there is no such kind, when it does not work on this kind of track, or when the chain is full.

```spl alone
track.select t=2
phrase.put text="[c4,eb,g]@2 [bb3,d,f]@2"
mangle.add type="ARP"
```

```result
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle.param`](cmd-mangle.md#mangle-param), [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.remove`](cmd-mangle.md#mangle-remove), [Mangles and transform lanes](../mangles.md).

## mangle.bypass

```text
mangle.bypass i=WHOLE [op=WHOLE]
```

Turns a mangle off, or on again if it was off. Its settings are kept.

Table: Arguments of mangle.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |

```spl alone
track.select t=0
mangle.add type="THIN"
mangle.bypass i=0
```

```result
song.tracks[0].patterns[0].mangles[0].on: was 1, now 0
```

See also: [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.add`](cmd-mangle.md#mangle-add).

## mangle.left

```text
mangle.left i=WHOLE [op=WHOLE]
```

Moves a mangle one place earlier in the chain.

Table: Arguments of mangle.left

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |

Needs: a mangle before it, so `i` is 1 or more.

```spl alone
track.select t=2
mangle.add type="ARP"
mangle.add type="HUMANIZE"
mangle.left i=1
say song.tracks[2].patterns[0].mangles[0].type
```

```result
HUMANIZE
```

See also: [`mangle.right`](cmd-mangle.md#mangle-right).

## mangle.param

```text
mangle.param i=WHOLE k=TEXT [op=WHOLE] value=WHOLE|TEXT
```

Sets one setting of a mangle.

Table: Arguments of mangle.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `k` | string | Yes |  |  | The name of the setting, as the mangle stores it, such as `"density"`. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |
| `value` | whole number or string | Yes |  |  | The new value. A number out of range becomes the nearest end of the range. For a list of choices, give the place in the list, counted from 0. |

> **Note:** To see the names, `say` the mangle: `say song.tracks[1].patterns[0].mangles[0]`. A name that the mangle does not have is stored and does nothing.

```spl alone
track.select t=1
mangle.add type="ACID"
mangle.param i=0 k="density" value=80
mangle.param i=0 k="seed" value=303
```

```result
song.tracks[1].patterns[0].mangles[0].p.seed: was 1, now 303
```

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [Mangles and transform lanes](../mangles.md).

## mangle.remove

```text
mangle.remove i=WHOLE [op=WHOLE]
```

Removes a mangle from the chain, with the automation lanes that move it.

Table: Arguments of mangle.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |

```spl alone
track.select t=0
mangle.add type="THIN"
mangle.remove i=0
```

```result
song.tracks[0].patterns[0].mangles length: was 1, now 0
```

See also: [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.add`](cmd-mangle.md#mangle-add).

## mangle.right

```text
mangle.right i=WHOLE [op=WHOLE]
```

Moves a mangle one place later in the chain.

Table: Arguments of mangle.right

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |

Needs: a mangle after it.

```spl alone
track.select t=2
mangle.add type="HUMANIZE"
mangle.add type="ARP"
mangle.right i=0
say song.tracks[2].patterns[0].mangles[0].type
```

```result
ARP
```

See also: [`mangle.left`](cmd-mangle.md#mangle-left).

## mangle.saveSet

```text
mangle.saveSet value=TEXT
```

Saves the chain of the pattern in your library as a mangle set, so that another pattern can use it.

Table: Arguments of mangle.saveSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the set. A set of yours with the same name is replaced. |

Needs: at least one mangle in the chain. Changes: the library of this browser, not the song.

```spl alone
track.select t=1
mangle.add type="ACID"
mangle.saveSet value="NIGHT ACID"
```

The song does not change.

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`preset.load`](cmd-sound.md#preset-load).

## mangle.select

```text
mangle.select i=WHOLE [op=WHOLE]
```

Shows the settings of a mangle in the note editor of the full machine. A second call for the same mangle hides them.

Table: Arguments of mangle.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The mangle, counted from 0 in its chain. |
| `op` | whole number | No |  |  | The operator of the sound that has the chain, counted from 0. Without it, the command acts on the chain of the pattern. |

```spl alone
track.select t=0
mangle.add type="THIN"
mangle.select i=0
```

The song does not change.

See also: [`mangle.param`](cmd-mangle.md#mangle-param).

## sdk.builder

```text
sdk.builder [fromRoom=WHOLE] [fromPlay=TEXT] [template=TEXT] [mode=TEXT]
```

Opens the studio builder with a starting layout, a studio that is open, or one of the play studios.

Table: Arguments of sdk.builder

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `fromRoom` | whole number | No | 0 or 1 |  | 1 starts from the studio that is open, if the builder can edit it. Without it, a layout is used. |
| `fromPlay` | string | No | solar, subway, duet, garden, storyboard, pocket, bandstand, jam |  | The play studio to start from, by its short name. |
| `template` | string | No | HARMONY, CHIP, STAGE, TONNETZ, PENDULUM, BLANK |  | The layout to start from. Without it, `"HARMONY"`. |
| `mode` | string | No | code, live |  | `"code"` opens the script beside the running studio, and `"live"` opens the running studio alone. Without it, the builder opens for design. |

```spl alone
sdk.builder template="BLANK"
```

The song does not change.

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.template`](cmd-mangle.md#sdk-builder-template), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [Panels and controls](../panels.md).

## sdk.builder.add

```text
sdk.builder.add kind=TEXT [side=TEXT]
```

Adds a widget to the studio, beside the panel that is selected.

Table: Arguments of sdk.builder.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | The widget, such as `"mixer"`, `"keyboard"`, `"xy_pad"`, `"knobs"` or `"note_editor"`. A name that is not known adds a note editor. |
| `side` | string | No | left, right, top, bottom, tab, replace |  | Where it goes: beside the panel, in a tab with it, or in its place. Without it, `"top"` for a bar and `"right"` for the rest. |

```spl alone
sdk.builder template="BLANK"
sdk.builder.add kind="xy_pad" side="right"
```

The song does not change.

See also: [`sdk.builder.delete`](cmd-mangle.md#sdk-builder-delete), [`sdk.list`](cmd-mangle.md#sdk-list), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.autofix

```text
sdk.builder.autofix
```

Corrects the names of widgets, settings and colors that the script of the studio has wrong, and runs it again.

```spl alone
sdk.builder
sdk.builder.autofix
```

The song does not change.

See also: [`sdk.validate`](cmd-mangle.md#sdk-validate), [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply).

## sdk.builder.close

```text
sdk.builder.close
```

Closes the studio builder and returns to the list of studios. Work that was not saved is lost.

```spl alone
sdk.builder
sdk.builder.close
```

The song does not change.

See also: [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [`sdk.builder`](cmd-mangle.md#sdk-builder).

## sdk.builder.codeApply

```text
sdk.builder.codeApply [src=TEXT]
```

Runs the script of the studio and shows the result in the builder. A mistake in the script shows as a message, and the studio stays as it was.

Table: Arguments of sdk.builder.codeApply

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `src` | string | No |  |  | The SPL script to run. Without it, the script in the builder. |

```spl alone
sdk.builder mode="code"
sdk.builder.codeApply
```

The song does not change.

See also: [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste), [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix).

## sdk.builder.delete

```text
sdk.builder.delete [path=TEXT]
```

Removes a widget from the studio.

Table: Arguments of sdk.builder.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | string | No |  |  | The place of the widget in the layout: `"r"` is the whole studio, `"r.0"` its first part, `"r.0.1"` the second part of that. Without it, the widget that is selected. |

```spl alone
sdk.builder
sdk.builder.add kind="mixer" side="bottom"
sdk.builder.delete
```

The song does not change.

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.generate

```text
sdk.builder.generate [idea=TEXT]
```

Makes a new studio from a description in words. Without a language model, a set of rules looks for words that it knows, such as mixer, pendulum or bass. With one, the model writes the script.

Table: Arguments of sdk.builder.generate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idea` | string | No |  |  | The description. Without it, the last one that was given. |

Changes: the studio in the builder, and the sounds and sends that the studio sets.

```spl alone
sdk.builder
sdk.builder.generate idea="bass with a filter pad"
```

```result
song.tracks[1].patch.cut: was 110, now 38
song.tracks[1].patch.res: was 10, now 82
song.tracks[1].patch.drive: was 0, now 64
song.tracks[1].sends[0]: was 0, now 22
and 2 more changes
```

See also: [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.llmConfig`](cmd-mangle.md#sdk-builder-llmconfig), [`sdk.builder.slot`](cmd-mangle.md#sdk-builder-slot).

## sdk.builder.llmConfig

```text
sdk.builder.llmConfig [endpoint=TEXT] [apiKey=TEXT] [model=TEXT] [preset=TEXT] [open=WHOLE]
```

Chooses the language model that writes studios for `sdk.builder.generate` and `sdk.builder.refine`. With no setting given, it shows or hides the setup.

Table: Arguments of sdk.builder.llmConfig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `endpoint` | string | No |  |  | The address of the model. An empty string uses no model. |
| `apiKey` | string | No |  |  | Your key for the service, if it needs one. It is kept in this browser, and sent to the address you gave. |
| `model` | string | No |  |  | The name of the model. |
| `preset` | string | No | OFFLINE, OLLAMA, OPENAI, GEMINI |  | An address and a model together. `"OFFLINE"` uses no model, and `"OLLAMA"` uses one on this computer. `"OPENAI"` and `"GEMINI"` need a key. |
| `open` | whole number | No | 0 or 1 |  | 1 shows the setup and 0 hides it. |

Changes: the setup of this browser, not the song.

> **Note:** Type a key into the setup, and not into a script that you share.

```spl alone
sdk.builder
sdk.builder.llmConfig preset="OFFLINE"
```

The song does not change.

See also: [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine).

## sdk.builder.mode

```text
sdk.builder.mode [mode=TEXT]
```

Changes how the builder shows the studio.

Table: Arguments of sdk.builder.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | No | design, code, live |  | `"design"` is for moving panels, `"code"` shows the script beside the running studio, and `"live"` is the running studio alone. Without it, the next of the three. |

```spl alone
sdk.builder
sdk.builder.mode mode="code"
```

The song does not change.

See also: [`sdk.builder`](cmd-mangle.md#sdk-builder), [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply).

## sdk.builder.openSpl

```text
sdk.builder.openSpl
```

Closes the builder and opens the script of the studio in the SPL editor, where **RUN** starts it.

```spl alone
sdk.builder
sdk.builder.openSpl
```

The song does not change.

See also: [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl).

## sdk.builder.paste

```text
sdk.builder.paste [src=TEXT]
```

Replaces the studio in the builder with a script from the clipboard, and runs it.

Table: Arguments of sdk.builder.paste

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `src` | string | No |  |  | The SPL script to use. Without it, the text on the clipboard. |

This command has no example here. It needs the script of a whole studio on the clipboard. `sdk.builder.openSpl` shows such a script.

See also: [`sdk.builder.codeApply`](cmd-mangle.md#sdk-builder-codeapply), [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt).

## sdk.builder.prompt

```text
sdk.builder.prompt
```

Copies a text for a language model to the clipboard: the rules for a studio, the script as it is, and what is wrong with it.

```spl alone
sdk.builder
sdk.builder.prompt
```

The song does not change.

See also: [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec), [`sdk.builder.paste`](cmd-mangle.md#sdk-builder-paste).

## sdk.builder.redo

```text
sdk.builder.redo
```

Puts back the last change to the layout that was undone.

Errors: `NOTHING TO REDO` when no change was undone.

```spl alone
sdk.builder
sdk.builder.add kind="mixer" side="bottom"
sdk.builder.undo
sdk.builder.redo
```

The song does not change.

See also: [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.refine

```text
sdk.builder.refine [idea=TEXT]
```

Changes the studio in the builder from a description in words, and keeps the rest of it.

Table: Arguments of sdk.builder.refine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idea` | string | No |  |  | What to change. Without it, the last description that was given. |

```spl alone
sdk.builder
sdk.builder.refine idea="add a mixer and a keyboard"
```

The song does not change.

See also: [`sdk.builder.generate`](cmd-mangle.md#sdk-builder-generate), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.save

```text
sdk.builder.save
```

Saves the studio with your other studios, closes the builder and opens the studio.

```spl alone
sdk.builder template="PENDULUM"
sdk.builder.save
```

The song does not change.

See also: [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy), [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl).

## sdk.builder.slot

```text
sdk.builder.slot slot=WHOLE
```

Changes to another of the three slots of the builder, to compare designs. A slot that is empty starts as a copy of the studio shown.

Table: Arguments of sdk.builder.slot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes | 0 to 2 |  | The slot: 0 is A, 1 is B and 2 is C. |

```spl alone
sdk.builder
sdk.builder.slot slot=1
sdk.builder.add kind="mixer" side="bottom"
sdk.builder.slot slot=0
```

The song does not change.

See also: [`sdk.builder.refine`](cmd-mangle.md#sdk-builder-refine), [`sdk.builder.undo`](cmd-mangle.md#sdk-builder-undo).

## sdk.builder.template

```text
sdk.builder.template name=TEXT
```

Replaces the studio in the builder with a starting layout.

Table: Arguments of sdk.builder.template

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes | HARMONY, CHIP, STAGE, TONNETZ, PENDULUM, BLANK |  | The layout. A name that is not known changes nothing. |

```spl alone
sdk.builder
sdk.builder.template name="STAGE"
```

The song does not change.

See also: [`sdk.builder`](cmd-mangle.md#sdk-builder), [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add).

## sdk.builder.undo

```text
sdk.builder.undo
```

Takes back the last change to the layout of the studio.

Errors: `NOTHING TO UNDO` when the layout has not changed.

```spl alone
sdk.builder
sdk.builder.add kind="mixer" side="bottom"
sdk.builder.undo
```

The song does not change.

See also: [`sdk.builder.redo`](cmd-mangle.md#sdk-builder-redo), [`edit.undo`](cmd-song.md#edit-undo).

## sdk.copySpec

```text
sdk.copySpec
```

Copies the rules for writing a studio to the clipboard, with every widget and setting, to give to a language model.

```spl alone
sdk.copySpec
```

The song does not change.

See also: [`sdk.builder.prompt`](cmd-mangle.md#sdk-builder-prompt), [`sdk.list`](cmd-mangle.md#sdk-list).

## sdk.exportFloppy

```text
sdk.exportFloppy
```

Saves the open studio as a picture of a floppy disk, a PNG file that holds its script. Drop the file on STELLATE to open the studio.

Needs: the builder, or a studio that was made with it.

```spl alone
sdk.builder template="TONNETZ"
sdk.exportFloppy
```

The song does not change.

See also: [`sdk.shareUrl`](cmd-mangle.md#sdk-shareurl), [`sdk.builder.save`](cmd-mangle.md#sdk-builder-save).

## sdk.list

```text
sdk.list
```

Shows a message with the names of the widgets that a studio can have.

```spl alone
sdk.list
```

The song does not change.

See also: [`sdk.builder.add`](cmd-mangle.md#sdk-builder-add), [`sdk.copySpec`](cmd-mangle.md#sdk-copyspec).

## sdk.shareUrl

```text
sdk.shareUrl
```

Copies a link to the clipboard that opens the studio. The link holds the whole script of the studio.

Needs: the builder, or a studio that was made with it.

```spl alone
sdk.builder template="STAGE"
sdk.shareUrl
```

The song does not change.

See also: [`sdk.exportFloppy`](cmd-mangle.md#sdk-exportfloppy), [`sdk.builder.openSpl`](cmd-mangle.md#sdk-builder-openspl).

## sdk.validate

```text
sdk.validate
```

Checks the studio, and shows how many mistakes it has and how to correct the first one.

Needs: the builder, or a studio that was made with it.

```spl alone
sdk.builder template="HARMONY"
sdk.validate
```

The song does not change.

See also: [`sdk.builder.autofix`](cmd-mangle.md#sdk-builder-autofix).

## Related topics

- [Mangles and transform lanes](../mangles.md)
- [Generative music](../generative.md)
- [Panels and controls](../panels.md)
- [Studios and rooms](../studios.md)
