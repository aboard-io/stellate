# Room and studio commands

<!-- reference -->

Room and studio commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`room.another`](#room-another) | Another  song from the same rules, yours stays. |
| [`room.apply`](#room-apply) | Bring this studio's sound and rack back onto your active track (one undo step). |
| [`room.back`](#room-back) | Back to the step before. |
| [`room.backtrack`](#room-backtrack) | Step back to the earliest bar with a clean path forward. |
| [`room.block`](#room-block) | A section. |
| [`room.block.take`](#room-block-take) | Take this section out of the song. |
| [`room.chord`](#room-chord) | Put  in the next place. |
| [`room.chord.clear`](#room-chord-clear) | Take this chord out. |
| [`room.chords.play`](#room-chords-play) | Play your four chords round and round, or stop them. |
| [`room.coach`](#room-coach) | Cycle coach mode: GUIDE shows ghost paths, HINT only on trouble, OFF none. |
| [`room.compare`](#room-compare) | Hear how this step sounded before your changes. |
| [`room.copy`](#room-copy) | Copy this studio's script into the editor, then RUN it as a studio of yours. |
| [`room.counts`](#room-counts) | Show or hide the touches and seconds each step took. Nobody else sees them. |
| [`room.ear.pick`](#room-ear-pick) | What you heard. |
| [`room.ear.play`](#room-ear-play) | Hear the question (again). |
| [`room.edit`](#room-edit) | Keep this song and open it in the full machine. |
| [`room.example`](#room-example) | Hear the band's own  song for a few bars, then yours comes back. |
| [`room.floppy`](#room-floppy) | Export this studio as a shareable Studio Floppy PNG cartridge. |
| [`room.form.play`](#room-form-play) | Play the song in your order round and round, or stop it. |
| [`room.fresh`](#room-fresh) | Build the studio anew. Your take is kept: LEAVE and come back for it. |
| [`room.genre`](#room-genre) | Learn a genre here: a new lesson, written from its rules. |
| [`room.hearFix`](#room-hearfix) | Hear your note alongside a clean resolution without editing your line. |
| [`room.leave`](#room-leave) | Leave the studio and get your song back, the studio keeps what you made. |
| [`room.lesson`](#room-lesson) | Show or hide the lesson. The studio stays as it is. |
| [`room.melody.bars`](#room-melody-bars) | Make the tune four bars long. Bars 5 to 8 are kept. |
| [`room.melody.bed`](#room-melody-bed) | Other chords under the same tune: I IV V I, then I vi ii V, then vi IV I V. |
| [`room.melody.clear`](#room-melody-clear) | Take every note of the tune out. UNDO brings them back. |
| [`room.melody.copy`](#room-melody-copy) | Make the tune eight bars: bars 1 to 4 played again as 5 to 8. |
| [`room.melody.half`](#room-melody-half) | Write in bars 1 to 4. |
| [`room.melody.len`](#room-melody-len) | Hold the note you put in last an eighth longer. |
| [`room.melody.minor`](#room-melody-minor) | The tune and its chords in the minor of the same home note. |
| [`room.melody.pick`](#room-melody-pick) | Choose this note, to move or lengthen it. |
| [`room.melody.roll`](#room-melody-roll) | Two to four notes for bar 1 to start from. Roll again, or change them. |
| [`room.melody.step`](#room-melody-step) | Move the note you put in last up a row. |
| [`room.melody.tap`](#room-melody-tap) | Put a note of the tune here, or take it out. |
| [`room.mix.set`](#room-mix-set) | Set the control this step is about. |
| [`room.next`](#room-next) | On to the next step. |
| [`room.open`](#room-open) | Open a studio. |
| [`room.part`](#room-part) | The drum machine and its sixteen steps. |
| [`room.pick`](#room-pick) | Choose this step, then a pitch from the keys under it. |
| [`room.play`](#room-play) | Play the room's pattern round and round, or stop it. |
| [`room.roll`](#room-roll) | A new line for this box in the style. Roll again, then change what you like. |
| [`room.show`](#room-show) | Watch and listen while the studio does this step once. |
| [`room.step`](#room-step) | A step. |
| [`room.tab`](#room-tab) | Filter studios by all. |
| [`room.try`](#room-try) | Skip the demonstration and try it yourself. |
| [`setup.boot`](#setup-boot) | Start-up screen: off. Click for the next. |
| [`setup.look`](#setup-look) | Pixel type and lines. Click for the smooth look. |
| [`setup.workspace`](#setup-workspace) | Classic 12-tab workspace. Click for the focused 5-Lens DAW. |
| [`studio.fresh`](#studio-fresh) | Build the studio anew from its first pattern. |
| [`studio.keep`](#studio-keep) | Keep this studio's song and work on it with every tool. |
| [`studio.keys`](#studio-keys) | A recording played from the keys, as the track's sound. |
| [`studio.leave`](#studio-leave) | Back to STUDIOS with your song. This one is kept for next time. |
| [`studio.open`](#studio-open) | Open a studio of loops or tools. |
| [`studio.put`](#studio-put) | One of a studio's tools, played on this track as a USER insert. |

## room.another

```text
room.another
```

Another  song from the same rules, yours stays.

See also: [`room.apply`](cmd-room.md#room-apply), [`room.back`](cmd-room.md#room-back).

## room.apply

```text
room.apply
```

Bring this studio's sound and rack back onto your active track (one undo step).

See also: [`room.another`](cmd-room.md#room-another), [`room.back`](cmd-room.md#room-back), [`room.backtrack`](cmd-room.md#room-backtrack).

## room.back

```text
room.back
```

Back to the step before.

See also: [`room.another`](cmd-room.md#room-another), [`room.apply`](cmd-room.md#room-apply), [`room.backtrack`](cmd-room.md#room-backtrack), [`room.block`](cmd-room.md#room-block).

## room.backtrack

```text
room.backtrack
```

Step back to the earliest bar with a clean path forward.

See also: [`room.apply`](cmd-room.md#room-apply), [`room.back`](cmd-room.md#room-back), [`room.block`](cmd-room.md#room-block), [`room.block.take`](cmd-room.md#room-block-take).

## room.block

```text
room.block name=TEXT
```

A section.

Table: Arguments of room.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`room.back`](cmd-room.md#room-back), [`room.backtrack`](cmd-room.md#room-backtrack), [`room.block.take`](cmd-room.md#room-block-take), [`room.chord`](cmd-room.md#room-chord).

## room.block.take

```text
room.block.take i=WHOLE
```

Take this section out of the song.

Table: Arguments of room.block.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

## room.chord

```text
room.chord d=WHOLE
```

Put  in the next place.

Table: Arguments of room.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`room.block`](cmd-room.md#room-block), [`room.block.take`](cmd-room.md#room-block-take), [`room.chord.clear`](cmd-room.md#room-chord-clear), [`room.chords.play`](cmd-room.md#room-chords-play).

## room.chord.clear

```text
room.chord.clear i=WHOLE
```

Take this chord out.

Table: Arguments of room.chord.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

## room.chords.play

```text
room.chords.play
```

Play your four chords round and round, or stop them.

## room.coach

```text
room.coach [mode=TEXT]
```

Cycle coach mode: GUIDE shows ghost paths, HINT only on trouble, OFF none.

Table: Arguments of room.coach

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | No |  |  |  |

See also: [`room.chord.clear`](cmd-room.md#room-chord-clear), [`room.chords.play`](cmd-room.md#room-chords-play), [`room.compare`](cmd-room.md#room-compare), [`room.copy`](cmd-room.md#room-copy).

## room.compare

```text
room.compare
```

Hear how this step sounded before your changes.

See also: [`room.chords.play`](cmd-room.md#room-chords-play), [`room.coach`](cmd-room.md#room-coach), [`room.copy`](cmd-room.md#room-copy), [`room.counts`](cmd-room.md#room-counts).

## room.copy

```text
room.copy
```

Copy this studio's script into the editor, then RUN it as a studio of yours.

See also: [`room.coach`](cmd-room.md#room-coach), [`room.compare`](cmd-room.md#room-compare), [`room.counts`](cmd-room.md#room-counts), [`room.ear.pick`](cmd-room.md#room-ear-pick).

## room.counts

```text
room.counts
```

Show or hide the touches and seconds each step took. Nobody else sees them.

See also: [`room.compare`](cmd-room.md#room-compare), [`room.copy`](cmd-room.md#room-copy), [`room.ear.pick`](cmd-room.md#room-ear-pick), [`room.ear.play`](cmd-room.md#room-ear-play).

## room.ear.pick

```text
room.ear.pick i=WHOLE
```

What you heard.

Table: Arguments of room.ear.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`room.ear.play`](cmd-room.md#room-ear-play).

## room.ear.play

```text
room.ear.play
```

Hear the question (again).

See also: [`room.ear.pick`](cmd-room.md#room-ear-pick).

## room.edit

```text
room.edit
```

Keep this song and open it in the full machine.

See also: [`room.ear.pick`](cmd-room.md#room-ear-pick), [`room.ear.play`](cmd-room.md#room-ear-play), [`room.example`](cmd-room.md#room-example), [`room.floppy`](cmd-room.md#room-floppy).

## room.example

```text
room.example
```

Hear the band's own  song for a few bars, then yours comes back.

See also: [`room.ear.play`](cmd-room.md#room-ear-play), [`room.edit`](cmd-room.md#room-edit), [`room.floppy`](cmd-room.md#room-floppy), [`room.form.play`](cmd-room.md#room-form-play).

## room.floppy

```text
room.floppy
```

Export this studio as a shareable Studio Floppy PNG cartridge.

See also: [`room.edit`](cmd-room.md#room-edit), [`room.example`](cmd-room.md#room-example), [`room.form.play`](cmd-room.md#room-form-play), [`room.fresh`](cmd-room.md#room-fresh).

## room.form.play

```text
room.form.play
```

Play the song in your order round and round, or stop it.

## room.fresh

```text
room.fresh
```

Build the studio anew. Your take is kept: LEAVE and come back for it.

See also: [`room.floppy`](cmd-room.md#room-floppy), [`room.form.play`](cmd-room.md#room-form-play), [`room.genre`](cmd-room.md#room-genre), [`room.hearFix`](cmd-room.md#room-hearfix).

## room.genre

```text
room.genre name=TEXT
```

Learn a genre here: a new lesson, written from its rules.

Table: Arguments of room.genre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`room.form.play`](cmd-room.md#room-form-play), [`room.fresh`](cmd-room.md#room-fresh), [`room.hearFix`](cmd-room.md#room-hearfix), [`room.leave`](cmd-room.md#room-leave).

## room.hearFix

```text
room.hearFix
```

Hear your note alongside a clean resolution without editing your line.

See also: [`room.fresh`](cmd-room.md#room-fresh), [`room.genre`](cmd-room.md#room-genre), [`room.leave`](cmd-room.md#room-leave), [`room.lesson`](cmd-room.md#room-lesson).

## room.leave

```text
room.leave
```

Leave the studio and get your song back, the studio keeps what you made.

See also: [`room.genre`](cmd-room.md#room-genre), [`room.hearFix`](cmd-room.md#room-hearfix), [`room.lesson`](cmd-room.md#room-lesson), [`room.melody.bars`](cmd-room.md#room-melody-bars).

## room.lesson

```text
room.lesson
```

Show or hide the lesson. The studio stays as it is.

See also: [`room.hearFix`](cmd-room.md#room-hearfix), [`room.leave`](cmd-room.md#room-leave), [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.bed`](cmd-room.md#room-melody-bed).

## room.melody.bars

```text
room.melody.bars n=WHOLE
```

Make the tune four bars long. Bars 5 to 8 are kept.

Table: Arguments of room.melody.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |

See also: [`room.melody.bed`](cmd-room.md#room-melody-bed), [`room.melody.clear`](cmd-room.md#room-melody-clear).

## room.melody.bed

```text
room.melody.bed
```

Other chords under the same tune: I IV V I, then I vi ii V, then vi IV I V.

See also: [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.clear`](cmd-room.md#room-melody-clear), [`room.melody.copy`](cmd-room.md#room-melody-copy).

## room.melody.clear

```text
room.melody.clear
```

Take every note of the tune out. UNDO brings them back.

See also: [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.bed`](cmd-room.md#room-melody-bed), [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.melody.half`](cmd-room.md#room-melody-half).

## room.melody.copy

```text
room.melody.copy
```

Make the tune eight bars: bars 1 to 4 played again as 5 to 8.

See also: [`room.melody.bed`](cmd-room.md#room-melody-bed), [`room.melody.clear`](cmd-room.md#room-melody-clear), [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.len`](cmd-room.md#room-melody-len).

## room.melody.half

```text
room.melody.half h=WHOLE
```

Write in bars 1 to 4.

Table: Arguments of room.melody.half

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes |  |  |  |

See also: [`room.melody.clear`](cmd-room.md#room-melody-clear), [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.minor`](cmd-room.md#room-melody-minor).

## room.melody.len

```text
room.melody.len d=WHOLE
```

Hold the note you put in last an eighth longer.

Table: Arguments of room.melody.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.minor`](cmd-room.md#room-melody-minor), [`room.melody.pick`](cmd-room.md#room-melody-pick).

## room.melody.minor

```text
room.melody.minor
```

The tune and its chords in the minor of the same home note.

See also: [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.roll`](cmd-room.md#room-melody-roll).

## room.melody.pick

```text
room.melody.pick s=WHOLE
```

Choose this note, to move or lengthen it.

Table: Arguments of room.melody.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.minor`](cmd-room.md#room-melody-minor), [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.step`](cmd-room.md#room-melody-step).

## room.melody.roll

```text
room.melody.roll
```

Two to four notes for bar 1 to start from. Roll again, or change them.

See also: [`room.melody.minor`](cmd-room.md#room-melody-minor), [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.step`](cmd-room.md#room-melody-step), [`room.melody.tap`](cmd-room.md#room-melody-tap).

## room.melody.step

```text
room.melody.step d=WHOLE
```

Move the note you put in last up a row.

Table: Arguments of room.melody.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.tap`](cmd-room.md#room-melody-tap).

## room.melody.tap

```text
room.melody.tap s=WHOLE n=WHOLE [l=WHOLE]
```

Put a note of the tune here, or take it out.

Table: Arguments of room.melody.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |
| `n` | whole number | Yes |  |  |  |
| `l` | whole number | No |  |  |  |

See also: [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.step`](cmd-room.md#room-melody-step).

## room.mix.set

```text
room.mix.set value=NUMBER
```

Set the control this step is about.

Table: Arguments of room.mix.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

## room.next

```text
room.next
```

On to the next step.

See also: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.mix.set`](cmd-room.md#room-mix-set), [`room.open`](cmd-room.md#room-open), [`room.part`](cmd-room.md#room-part).

## room.open

```text
room.open name=TEXT [genre=TEXT]
```

Open a studio.

Table: Arguments of room.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |
| `genre` | string | No |  |  |  |

See also: [`room.mix.set`](cmd-room.md#room-mix-set), [`room.next`](cmd-room.md#room-next), [`room.part`](cmd-room.md#room-part), [`room.pick`](cmd-room.md#room-pick).

## room.part

```text
room.part t=WHOLE
```

The drum machine and its sixteen steps.

Table: Arguments of room.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`room.next`](cmd-room.md#room-next), [`room.open`](cmd-room.md#room-open), [`room.pick`](cmd-room.md#room-pick), [`room.play`](cmd-room.md#room-play).

## room.pick

```text
room.pick s=WHOLE
```

Choose this step, then a pitch from the keys under it.

Table: Arguments of room.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`room.open`](cmd-room.md#room-open), [`room.part`](cmd-room.md#room-part), [`room.play`](cmd-room.md#room-play), [`room.roll`](cmd-room.md#room-roll).

## room.play

```text
room.play
```

Play the room's pattern round and round, or stop it.

See also: [`room.part`](cmd-room.md#room-part), [`room.pick`](cmd-room.md#room-pick), [`room.roll`](cmd-room.md#room-roll), [`room.show`](cmd-room.md#room-show).

## room.roll

```text
room.roll
```

A new line for this box in the style. Roll again, then change what you like.

See also: [`room.pick`](cmd-room.md#room-pick), [`room.play`](cmd-room.md#room-play), [`room.show`](cmd-room.md#room-show), [`room.step`](cmd-room.md#room-step).

## room.show

```text
room.show
```

Watch and listen while the studio does this step once.

See also: [`room.play`](cmd-room.md#room-play), [`room.roll`](cmd-room.md#room-roll), [`room.step`](cmd-room.md#room-step), [`room.tab`](cmd-room.md#room-tab).

## room.step

```text
room.step k=WHOLE
```

A step.

Table: Arguments of room.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`room.roll`](cmd-room.md#room-roll), [`room.show`](cmd-room.md#room-show), [`room.tab`](cmd-room.md#room-tab), [`room.try`](cmd-room.md#room-try).

## room.tab

```text
room.tab tab=TEXT
```

Filter studios by all.

Table: Arguments of room.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | string | Yes |  |  |  |

See also: [`room.show`](cmd-room.md#room-show), [`room.step`](cmd-room.md#room-step), [`room.try`](cmd-room.md#room-try).

## room.try

```text
room.try
```

Skip the demonstration and try it yourself.

See also: [`room.step`](cmd-room.md#room-step), [`room.tab`](cmd-room.md#room-tab).

## setup.boot

```text
setup.boot [value=TEXT]
```

Start-up screen: off. Click for the next.

Table: Arguments of setup.boot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  |  |

See also: [`setup.look`](cmd-room.md#setup-look), [`setup.workspace`](cmd-room.md#setup-workspace).

## setup.look

```text
setup.look [value=TEXT]
```

Pixel type and lines. Click for the smooth look.

Table: Arguments of setup.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  |  |

See also: [`setup.boot`](cmd-room.md#setup-boot), [`setup.workspace`](cmd-room.md#setup-workspace).

## setup.workspace

```text
setup.workspace [value=TEXT]
```

Classic 12-tab workspace. Click for the focused 5-Lens DAW.

Table: Arguments of setup.workspace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  |  |

See also: [`setup.boot`](cmd-room.md#setup-boot), [`setup.look`](cmd-room.md#setup-look).

## studio.fresh

```text
studio.fresh
```

Build the studio anew from its first pattern.

See also: [`studio.keep`](cmd-room.md#studio-keep), [`studio.keys`](cmd-room.md#studio-keys).

## studio.keep

```text
studio.keep
```

Keep this studio's song and work on it with every tool.

See also: [`studio.fresh`](cmd-room.md#studio-fresh), [`studio.keys`](cmd-room.md#studio-keys), [`studio.leave`](cmd-room.md#studio-leave).

## studio.keys

```text
studio.keys [name=TEXT] [card=WHOLE] [k=WHOLE] [t=WHOLE] [group=TEXT]
```

A recording played from the keys, as the track's sound.

Table: Arguments of studio.keys

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  |  |
| `card` | whole number | No |  |  |  |
| `k` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `group` | string | No |  |  |  |

See also: [`studio.fresh`](cmd-room.md#studio-fresh), [`studio.keep`](cmd-room.md#studio-keep), [`studio.leave`](cmd-room.md#studio-leave), [`studio.open`](cmd-room.md#studio-open).

## studio.leave

```text
studio.leave
```

Back to STUDIOS with your song. This one is kept for next time.

See also: [`studio.keep`](cmd-room.md#studio-keep), [`studio.keys`](cmd-room.md#studio-keys), [`studio.open`](cmd-room.md#studio-open), [`studio.put`](cmd-room.md#studio-put).

## studio.open

```text
studio.open name=TEXT
```

Open a studio of loops or tools.

Table: Arguments of studio.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`studio.keys`](cmd-room.md#studio-keys), [`studio.leave`](cmd-room.md#studio-leave), [`studio.put`](cmd-room.md#studio-put).

## studio.put

```text
studio.put [name=TEXT] [card=WHOLE] [tool=WHOLE] [t=WHOLE]
```

One of a studio's tools, played on this track as a USER insert.

Table: Arguments of studio.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  |  |
| `card` | whole number | No |  |  |  |
| `tool` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |

See also: [`studio.leave`](cmd-room.md#studio-leave), [`studio.open`](cmd-room.md#studio-open).
