# Pattern and note commands

<!-- reference -->

Pattern and note commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`cell.copyNotes`](#cell-copynotes) | Open a copy in Notes. Only this section will hear your edits. |
| [`cell.editNotes`](#cell-editnotes) | Open this pattern in Notes. Edits follow it everywhere it plays. |
| [`cell.newNotes`](#cell-newnotes) | New empty notes for DRUMS. |
| [`cell.pad`](#cell-pad) | A pad in a section. |
| [`cell.set`](#cell-set) | A track in a section. |
| [`note.add`](#note-add) | Draw a note (or a chord). |
| [`note.edit`](#note-edit) | Move the note, or lengthen it. |
| [`note.lead`](#note-lead) | How early its consonants start before the beat. |
| [`note.remove`](#note-remove) | Remove the note. |
| [`note.word`](#note-word) | Retype what this note sings, or its sounds in slashes. |
| [`notes.abc`](#notes-abc) | Copy this pattern as standard ABC 2.2 music notation. |
| [`notes.svg`](#notes-svg) | Save this pattern as a drawn score, an SVG file. |
| [`notes.transpose`](#notes-transpose) | Transpose every note up a semitone. |
| [`notes.view`](#notes-view) | View. |
| [`pattern.clear`](#pattern-clear) | Clear every note and lane. |
| [`pattern.delete`](#pattern-delete) | Delete this pattern and its clips. |
| [`pattern.dup`](#pattern-dup) | Duplicate this pattern. |
| [`pattern.launch`](#pattern-launch) | Pattern. |
| [`pattern.len`](#pattern-len) | Pattern length in steps. |
| [`pattern.name`](#pattern-name) | Rename the pattern. |
| [`pattern.new`](#pattern-new) | A new empty pattern. |
| [`pattern.queue`](#pattern-queue) | DRUMS pattern, changes at the next bar. |
| [`phrase.fugue`](#phrase-fugue) | A fugue from a bar's figure, a voice a melodic track. stage=N stops at N of 6. |
| [`phrase.move`](#phrase-move) | Move a span of notes: how=up, down, oct, step, inv, rev, harm or del. |
| [`phrase.put`](#phrase-put) | Notes as a line, into a track at a bar: text="c4 e g [a b]" bar=1. |
| [`rhythm.density`](#rhythm-density) | A hit more in the row. The hits it has stay where they can. |
| [`rhythm.feel`](#rhythm-feel) | Timing and level from a feel, . SWING plays on top. |
| [`rhythm.make`](#rhythm-make) | Write the row's hits from a place in the rhythm cube. |
| [`rhythm.path`](#rhythm-path) | The gesture laid over the row's bars: each bar the place the point was then. |
| [`rhythm.show`](#rhythm-show) | Show the rhythm cube: drag its point and the row's bar is rewritten. |
| [`roll.chord`](#roll-chord) | Draw one note. |
| [`roll.draw`](#roll-draw) | Draw notes. Click a note to remove it (D). |
| [`roll.fold`](#roll-fold) | Show every row. |
| [`roll.scrollx`](#roll-scrollx) | Scroll along the pattern. |
| [`roll.select`](#roll-select) | Select notes to move or edit them (S). |
| [`roll.sub`](#roll-sub) | Draw SUBs: notes that change each time the pattern loops (B). |
| [`roll.zoom`](#roll-zoom) | Zoom in: wider steps. |
| [`step.accent`](#step-accent) | Play this step louder with a sharper attack. |
| [`step.gate`](#step-gate) | Play or rest the step. |
| [`step.pitch`](#step-pitch) | Set the step's note (drag up or down). |
| [`step.slide`](#step-slide) | Glide into this note from the one before. |
| [`step.tie`](#step-tie) | Tie the step into the next one. |
| [`step.velocity`](#step-velocity) | How hard the step's note is struck (a rack's VELOCITY reads it). |

## cell.copyNotes

```text
cell.copyNotes k=WHOLE t=WHOLE
```

Open a copy in Notes. Only this section will hear your edits.

Table: Arguments of cell.copyNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.newNotes`](cmd-pattern.md#cell-newnotes).

## cell.editNotes

```text
cell.editNotes k=WHOLE t=WHOLE [pad=WHOLE] [lane=WHOLE]
```

Open this pattern in Notes. Edits follow it everywhere it plays.

Table: Arguments of cell.editNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `lane` | whole number | No |  |  |  |

See also: [`cell.copyNotes`](cmd-pattern.md#cell-copynotes), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`cell.pad`](cmd-pattern.md#cell-pad).

## cell.newNotes

```text
cell.newNotes [alone=TRUE] k=WHOLE t=WHOLE
```

New empty notes for DRUMS.

Table: Arguments of cell.newNotes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | No |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`cell.copyNotes`](cmd-pattern.md#cell-copynotes), [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.pad`](cmd-pattern.md#cell-pad), [`cell.set`](cmd-pattern.md#cell-set).

## cell.pad

```text
cell.pad alone=TRUE k=WHOLE pad=WHOLE t=WHOLE
```

A pad in a section.

Table: Arguments of cell.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`cell.editNotes`](cmd-pattern.md#cell-editnotes), [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`cell.set`](cmd-pattern.md#cell-set).

## cell.set

```text
cell.set [alone=TRUE] k=WHOLE p=WHOLE t=WHOLE
```

A track in a section.

Table: Arguments of cell.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `alone` | true or false | No |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`cell.newNotes`](cmd-pattern.md#cell-newnotes), [`cell.pad`](cmd-pattern.md#cell-pad).

## note.add

```text
note.add [mono=TRUE] notes=LIST [words=TEXT|LIST]
```

Draw a note (or a chord).

Table: Arguments of note.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mono` | true or false | No |  |  |  |
| `notes` | list | Yes |  |  |  |
| `words` | string or list | No |  |  |  |

See also: [`note.edit`](cmd-pattern.md#note-edit), [`note.lead`](cmd-pattern.md#note-lead).

## note.edit

```text
note.edit i=WHOLE [l=WHOLE] [n=WHOLE] [s=WHOLE]
```

Move the note, or lengthen it.

Table: Arguments of note.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `l` | whole number | No |  |  |  |
| `n` | whole number | No |  |  |  |
| `s` | whole number | No |  |  |  |

See also: [`note.add`](cmd-pattern.md#note-add), [`note.lead`](cmd-pattern.md#note-lead), [`note.remove`](cmd-pattern.md#note-remove).

## note.lead

```text
note.lead i=WHOLE value=WHOLE
```

How early its consonants start before the beat.

Table: Arguments of note.lead

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`note.add`](cmd-pattern.md#note-add), [`note.edit`](cmd-pattern.md#note-edit), [`note.remove`](cmd-pattern.md#note-remove), [`note.word`](cmd-pattern.md#note-word).

## note.remove

```text
note.remove i=WHOLE
```

Remove the note.

Table: Arguments of note.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`note.edit`](cmd-pattern.md#note-edit), [`note.lead`](cmd-pattern.md#note-lead), [`note.word`](cmd-pattern.md#note-word).

## note.word

```text
note.word i=WHOLE value=TEXT
```

Retype what this note sings, or its sounds in slashes.

Table: Arguments of note.word

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`note.lead`](cmd-pattern.md#note-lead), [`note.remove`](cmd-pattern.md#note-remove).

## notes.abc

```text
notes.abc
```

Copy this pattern as standard ABC 2.2 music notation.

See also: [`notes.svg`](cmd-pattern.md#notes-svg), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## notes.svg

```text
notes.svg
```

Save this pattern as a drawn score, an SVG file.

See also: [`notes.abc`](cmd-pattern.md#notes-abc), [`notes.transpose`](cmd-pattern.md#notes-transpose), [`notes.view`](cmd-pattern.md#notes-view).

## notes.transpose

```text
notes.transpose d=WHOLE
```

Transpose every note up a semitone.

Table: Arguments of notes.transpose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`notes.abc`](cmd-pattern.md#notes-abc), [`notes.svg`](cmd-pattern.md#notes-svg), [`notes.view`](cmd-pattern.md#notes-view).

## notes.view

```text
notes.view v=WHOLE
```

View.

Table: Arguments of notes.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`notes.svg`](cmd-pattern.md#notes-svg), [`notes.transpose`](cmd-pattern.md#notes-transpose).

## pattern.clear

```text
pattern.clear
```

Clear every note and lane.

See also: [`pattern.delete`](cmd-pattern.md#pattern-delete), [`pattern.dup`](cmd-pattern.md#pattern-dup).

## pattern.delete

```text
pattern.delete
```

Delete this pattern and its clips.

See also: [`pattern.clear`](cmd-pattern.md#pattern-clear), [`pattern.dup`](cmd-pattern.md#pattern-dup), [`pattern.launch`](cmd-pattern.md#pattern-launch).

## pattern.dup

```text
pattern.dup
```

Duplicate this pattern.

See also: [`pattern.clear`](cmd-pattern.md#pattern-clear), [`pattern.delete`](cmd-pattern.md#pattern-delete), [`pattern.launch`](cmd-pattern.md#pattern-launch), [`pattern.len`](cmd-pattern.md#pattern-len).

## pattern.launch

```text
pattern.launch i=WHOLE
```

Pattern.

Table: Arguments of pattern.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`pattern.delete`](cmd-pattern.md#pattern-delete), [`pattern.dup`](cmd-pattern.md#pattern-dup), [`pattern.len`](cmd-pattern.md#pattern-len), [`pattern.name`](cmd-pattern.md#pattern-name).

## pattern.len

```text
pattern.len value=NUMBER
```

Pattern length in steps.

Table: Arguments of pattern.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 256 | 16 |  |

See also: [`pattern.dup`](cmd-pattern.md#pattern-dup), [`pattern.launch`](cmd-pattern.md#pattern-launch), [`pattern.name`](cmd-pattern.md#pattern-name), [`pattern.new`](cmd-pattern.md#pattern-new).

## pattern.name

```text
pattern.name value=NUMBER
```

Rename the pattern.

Table: Arguments of pattern.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | A |  |

See also: [`pattern.launch`](cmd-pattern.md#pattern-launch), [`pattern.len`](cmd-pattern.md#pattern-len), [`pattern.new`](cmd-pattern.md#pattern-new), [`pattern.queue`](cmd-pattern.md#pattern-queue).

## pattern.new

```text
pattern.new
```

A new empty pattern.

See also: [`pattern.len`](cmd-pattern.md#pattern-len), [`pattern.name`](cmd-pattern.md#pattern-name), [`pattern.queue`](cmd-pattern.md#pattern-queue).

## pattern.queue

```text
pattern.queue t=WHOLE value=WHOLE
```

DRUMS pattern, changes at the next bar.

Table: Arguments of pattern.queue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`pattern.name`](cmd-pattern.md#pattern-name), [`pattern.new`](cmd-pattern.md#pattern-new).

## phrase.fugue

```text
phrase.fugue [voices=WHOLE] [develop=TRUE] [stage=WHOLE] [tracks=LIST] [t=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

A fugue from a bar's figure, a voice a melodic track. stage=N stops at N of 6.

Table: Arguments of phrase.fugue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voices` | whole number | No |  |  |  |
| `develop` | true or false | No |  |  |  |
| `stage` | whole number | No |  |  |  |
| `tracks` | list | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `bar` | whole number | No |  |  |  |
| `bars` | whole number | No |  |  |  |
| `from` | whole number | No |  |  |  |
| `steps` | whole number | No |  |  |  |

See also: [`phrase.move`](cmd-pattern.md#phrase-move), [`phrase.put`](cmd-pattern.md#phrase-put).

## phrase.move

```text
phrase.move how=TEXT [by=WHOLE] [t=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

Move a span of notes: how=up, down, oct, step, inv, rev, harm or del.

Table: Arguments of phrase.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes |  |  |  |
| `by` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `bar` | whole number | No |  |  |  |
| `bars` | whole number | No |  |  |  |
| `from` | whole number | No |  |  |  |
| `steps` | whole number | No |  |  |  |

See also: [`phrase.fugue`](cmd-pattern.md#phrase-fugue), [`phrase.put`](cmd-pattern.md#phrase-put).

## phrase.put

```text
phrase.put text=TEXT [style=TEXT] [t=WHOLE] [bar=WHOLE] [bars=WHOLE] [from=WHOLE] [steps=WHOLE]
```

Notes as a line, into a track at a bar: text="c4 e g [a b]" bar=1.

Table: Arguments of phrase.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  |  |
| `style` | string | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `bar` | whole number | No |  |  |  |
| `bars` | whole number | No |  |  |  |
| `from` | whole number | No |  |  |  |
| `steps` | whole number | No |  |  |  |

See also: [`phrase.fugue`](cmd-pattern.md#phrase-fugue), [`phrase.move`](cmd-pattern.md#phrase-move).

## rhythm.density

```text
rhythm.density [a=TEXT] [b=TEXT] d=WHOLE [n=WHOLE] [pad=WHOLE]
```

A hit more in the row. The hits it has stay where they can.

Table: Arguments of rhythm.density

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `a` | string | No |  |  |  |
| `b` | string | No |  |  |  |
| `d` | whole number | Yes |  |  |  |
| `n` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |

See also: [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`rhythm.make`](cmd-pattern.md#rhythm-make).

## rhythm.feel

```text
rhythm.feel a=TEXT [b=TEXT] [f=WHOLE]
```

Timing and level from a feel, . SWING plays on top.

Table: Arguments of rhythm.feel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `a` | string | Yes |  |  |  |
| `b` | string | No |  |  |  |
| `f` | whole number | No |  |  |  |

See also: [`rhythm.density`](cmd-pattern.md#rhythm-density), [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.path`](cmd-pattern.md#rhythm-path).

## rhythm.make

```text
rhythm.make [a=TEXT] [b=TEXT] [n=WHOLE] [pad=WHOLE] x=NUMBER [y=NUMBER] [z=NUMBER]
```

Write the row's hits from a place in the rhythm cube.

Table: Arguments of rhythm.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `a` | string | No |  |  |  |
| `b` | string | No |  |  |  |
| `n` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `x` | number | Yes |  |  |  |
| `y` | number | No |  |  |  |
| `z` | number | No |  |  |  |

See also: [`rhythm.density`](cmd-pattern.md#rhythm-density), [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`rhythm.path`](cmd-pattern.md#rhythm-path), [`rhythm.show`](cmd-pattern.md#rhythm-show).

## rhythm.path

```text
rhythm.path [places=LIST] [sweep=TRUE] [n=WHOLE] [pad=WHOLE]
```

The gesture laid over the row's bars: each bar the place the point was then.

Table: Arguments of rhythm.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | No |  |  |  |
| `sweep` | true or false | No |  |  |  |
| `n` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |

See also: [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.show`](cmd-pattern.md#rhythm-show).

## rhythm.show

```text
rhythm.show
```

Show the rhythm cube: drag its point and the row's bar is rewritten.

See also: [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.path`](cmd-pattern.md#rhythm-path).

## roll.chord

```text
roll.chord value=WHOLE
```

Draw one note.

Table: Arguments of roll.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.fold`](cmd-pattern.md#roll-fold).

## roll.draw

```text
roll.draw
```

Draw notes. Click a note to remove it (D).

See also: [`roll.chord`](cmd-pattern.md#roll-chord), [`roll.fold`](cmd-pattern.md#roll-fold), [`roll.scrollx`](cmd-pattern.md#roll-scrollx).

## roll.fold

```text
roll.fold value=WHOLE
```

Show every row.

Table: Arguments of roll.fold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`roll.chord`](cmd-pattern.md#roll-chord), [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.scrollx`](cmd-pattern.md#roll-scrollx), [`roll.select`](cmd-pattern.md#roll-select).

## roll.scrollx

```text
roll.scrollx by=WHOLE
```

Scroll along the pattern.

Table: Arguments of roll.scrollx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  |  |

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.fold`](cmd-pattern.md#roll-fold), [`roll.select`](cmd-pattern.md#roll-select), [`roll.sub`](cmd-pattern.md#roll-sub).

## roll.select

```text
roll.select
```

Select notes to move or edit them (S).

See also: [`roll.fold`](cmd-pattern.md#roll-fold), [`roll.scrollx`](cmd-pattern.md#roll-scrollx), [`roll.sub`](cmd-pattern.md#roll-sub), [`roll.zoom`](cmd-pattern.md#roll-zoom).

## roll.sub

```text
roll.sub
```

Draw SUBs: notes that change each time the pattern loops (B).

See also: [`roll.scrollx`](cmd-pattern.md#roll-scrollx), [`roll.select`](cmd-pattern.md#roll-select), [`roll.zoom`](cmd-pattern.md#roll-zoom).

## roll.zoom

```text
roll.zoom axis=TEXT d=WHOLE
```

Zoom in: wider steps.

Table: Arguments of roll.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | string | Yes |  |  |  |
| `d` | whole number | Yes |  |  |  |

See also: [`roll.select`](cmd-pattern.md#roll-select), [`roll.sub`](cmd-pattern.md#roll-sub).

## step.accent

```text
step.accent s=WHOLE
```

Play this step louder with a sharper attack.

Table: Arguments of step.accent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`step.gate`](cmd-pattern.md#step-gate), [`step.pitch`](cmd-pattern.md#step-pitch).

## step.gate

```text
step.gate s=WHOLE
```

Play or rest the step.

Table: Arguments of step.gate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`step.accent`](cmd-pattern.md#step-accent), [`step.pitch`](cmd-pattern.md#step-pitch), [`step.slide`](cmd-pattern.md#step-slide).

## step.pitch

```text
step.pitch n=WHOLE s=WHOLE
```

Set the step's note (drag up or down).

Table: Arguments of step.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`step.accent`](cmd-pattern.md#step-accent), [`step.gate`](cmd-pattern.md#step-gate), [`step.slide`](cmd-pattern.md#step-slide), [`step.tie`](cmd-pattern.md#step-tie).

## step.slide

```text
step.slide s=WHOLE
```

Glide into this note from the one before.

Table: Arguments of step.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`step.gate`](cmd-pattern.md#step-gate), [`step.pitch`](cmd-pattern.md#step-pitch), [`step.tie`](cmd-pattern.md#step-tie), [`step.velocity`](cmd-pattern.md#step-velocity).

## step.tie

```text
step.tie s=WHOLE
```

Tie the step into the next one.

Table: Arguments of step.tie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`step.pitch`](cmd-pattern.md#step-pitch), [`step.slide`](cmd-pattern.md#step-slide), [`step.velocity`](cmd-pattern.md#step-velocity).

## step.velocity

```text
step.velocity s=WHOLE v=WHOLE
```

How hard the step's note is struck (a rack's VELOCITY reads it).

Table: Arguments of step.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`step.slide`](cmd-pattern.md#step-slide), [`step.tie`](cmd-pattern.md#step-tie).
