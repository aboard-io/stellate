# Room and studio commands

<!-- reference -->

A studio is a small place to play, learn or build one thing, with its own controls and its own song. These commands open studios, work inside them, and bring what you made back to your song. They also set how the program looks and starts.

Your song waits while a studio is open. Leave with `room.leave` or `studio.leave` and it comes back as it was. The studio keeps your work for the next time.

There are two families, and each has its own commands. Use `room.open` for the lessons and instruments, and `studio.open` for the loops, the tools and the pages to play.

Many studios have a lesson with steps. In each step the studio shows you something, and then it is your turn.

The commands with a word after `room`, such as `room.melody.tap`, work only in the studio of that name. The `setup` commands change the program, not a song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`room.another`](#room-another) | Makes and plays another song from the same rules of the genre. |
| [`room.apply`](#room-apply) | Leaves the studio and puts its sound on the selected track of your song. |
| [`room.back`](#room-back) | Goes to the step of the lesson before this one. |
| [`room.backtrack`](#room-backtrack) | Goes back to the first bar of your line that still has a good way forward. |
| [`room.block`](#room-block) | Adds a section to the end of the song in the form studio. |
| [`room.block.take`](#room-block-take) | Takes a section out of the song in the form studio. |
| [`room.chord`](#room-chord) | Puts a chord in the next empty place of the chords studio. |
| [`room.chord.clear`](#room-chord-clear) | Takes a chord out of its place in the chords studio. |
| [`room.chords.play`](#room-chords-play) | Plays the chords of the chords studio in a loop, or stops them. |
| [`room.coach`](#room-coach) | Chooses how much help the counterpoint studio gives while you write. |
| [`room.compare`](#room-compare) | Plays the step as it was before your changes. |
| [`room.copy`](#room-copy) | Copies the script of the studio to the SCRIPT page, so that you can change it and run it as a studio of your own. |
| [`room.counts`](#room-counts) | Shows how many touches and seconds you used for each step, or hides them. |
| [`room.ear.pick`](#room-ear-pick) | Answers the question in the ear studio. |
| [`room.ear.play`](#room-ear-play) | Plays the question in the ear studio, or plays it again. |
| [`room.edit`](#room-edit) | Leaves the studio and keeps its song in place of yours, so that you can work on it with every page. |
| [`room.example`](#room-example) | Plays a few bars of the song that the band made in the genre, and then brings yours back. |
| [`room.floppy`](#room-floppy) | Saves the studio as a picture file that contains it, to give to another person. |
| [`room.form.play`](#room-form-play) | Plays the sections of the form studio in your order, or stops them. |
| [`room.fresh`](#room-fresh) | Builds the studio again from its start. |
| [`room.genre`](#room-genre) | Starts a lesson about a genre in the genres studio. |
| [`room.hearFix`](#room-hearfix) | Plays your note in the counterpoint studio, and then a note that follows the rules. |
| [`room.leave`](#room-leave) | Leaves the studio and brings your song back. |
| [`room.lesson`](#room-lesson) | Shows the lesson of the studio or hides it. |
| [`room.melody.bars`](#room-melody-bars) | Sets the length of the tune. |
| [`room.melody.bed`](#room-melody-bed) | Puts the next set of chords under the tune. |
| [`room.melody.clear`](#room-melody-clear) | Takes every note out of the tune. |
| [`room.melody.copy`](#room-melody-copy) | Makes the tune 8 bars long and copies bars 1 to 4 into bars 5 to 8. |
| [`room.melody.half`](#room-melody-half) | Chooses which half of an 8-bar tune the grid shows. |
| [`room.melody.len`](#room-melody-len) | Makes the selected note longer or shorter by an eighth note. |
| [`room.melody.minor`](#room-melody-minor) | Changes the tune and its chords from major to minor on the same home note, or back. |
| [`room.melody.pick`](#room-melody-pick) | Selects a note of the tune, so that you can move it or change its length. |
| [`room.melody.roll`](#room-melody-roll) | Writes two to four random notes in the first bar, as a start for the tune. |
| [`room.melody.step`](#room-melody-step) | Moves the selected note up or down one step of the scale. |
| [`room.melody.tap`](#room-melody-tap) | Puts a note in the tune of the melody studio. |
| [`room.mix.set`](#room-mix-set) | Sets the control that this step of the mix studio is about, such as the level of the bass. |
| [`room.next`](#room-next) | Goes to the next step of the lesson, whether or not this one is done. |
| [`room.open`](#room-open) | Opens a studio of lessons or instruments. |
| [`room.part`](#room-part) | Chooses which part of the studio you work on, such as the drums or the bass. |
| [`room.pick`](#room-pick) | Selects a step of the pattern in a studio, so that the next key sets its pitch. |
| [`room.play`](#room-play) | Plays the pattern of the studio in a loop, or stops it. |
| [`room.roll`](#room-roll) | Writes a new random line for the bass that you chose, in the style of the studio. |
| [`room.show`](#room-show) | Makes the studio do the step of the lesson once, while you watch and listen. |
| [`room.step`](#room-step) | Goes to one step of the lesson. |
| [`room.tab`](#room-tab) | Chooses which studios the STUDIOS page lists. |
| [`room.try`](#room-try) | Ends the demonstration, so that you can try the step yourself. |
| [`setup.boot`](#setup-boot) | Chooses what the program shows when it starts. |
| [`setup.look`](#setup-look) | Chooses the look of the letters and lines. |
| [`setup.workspace`](#setup-workspace) | Chooses how the pages are arranged: 5 large ones, or 12 tabs. |
| [`studio.fresh`](#studio-fresh) | Builds the studio again from its first pattern. |
| [`studio.keep`](#studio-keep) | Leaves the studio and keeps its song in place of yours, so that you can work on it with every page. |
| [`studio.keys`](#studio-keys) | Makes the sound of a track from a recording: played at a different speed on each key, or as a cloud of grains. |
| [`studio.leave`](#studio-leave) | Leaves the studio and brings your song back. |
| [`studio.open`](#studio-open) | Opens a studio of loops or tools, or a page to play. |
| [`studio.put`](#studio-put) | Adds a tool from one of the studios to a track, as a USER insert. |

## room.another

```text
room.another
```

Makes and plays another song from the same rules of the genre. What you wrote stays.

Needs: the genres studio, from `room.open name="genres"`. Changes: the example, not what you wrote.

This command has no example here. The example plays for several seconds, so a script cannot run it at once.

See also: [`room.example`](cmd-room.md#room-example), [`band.another`](cmd-band.md#band-another).

## room.apply

```text
room.apply
```

Leaves the studio and puts its sound on the selected track of your song.

Needs: a studio that was opened from a song.

```spl alone
track.select t=1
room.open name="acid-line"
room.apply
```

```result
song.bpm: was 126, now 120
song.tracks[0].kit[0].name: was "BOOM KICK", now "PAD 1"
song.tracks[0].kit[0].filter: was 0, now 1
song.tracks[0].kit[0].gain: was -1.64, now 0
and 197 more changes
```

See also: [`room.leave`](cmd-room.md#room-leave), [`room.edit`](cmd-room.md#room-edit).

## room.back

```text
room.back
```

Goes to the step of the lesson before this one.

Needs: a lesson that is past its first step.

```spl alone
room.open name="acid-line"
room.next
room.back
```

The song does not change.

See also: [`room.next`](cmd-room.md#room-next), [`room.step`](cmd-room.md#room-step).

## room.backtrack

```text
room.backtrack
```

Goes back to the first bar of your line that still has a good way forward. It helps when no next note follows the rules.

Needs: the counterpoint studio, and a line that has reached a dead end.

This command has no example here. The example needs a line with a dead end, and a new exercise does not have one.

See also: [`room.coach`](cmd-room.md#room-coach), [`room.hearFix`](cmd-room.md#room-hearfix), [Counterpoint](../counterpoint.md).

## room.block

```text
room.block name=TEXT
```

Adds a section to the end of the song in the form studio.

Table: Arguments of room.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The kind of section, such as `"VERSE"` or `"CHORUS"`. It must be one that the screen shows. |

Needs: the form studio, from `room.open name="form"`.

```spl alone
room.open name="form"
room.block name="VERSE"
room.block name="CHORUS"
```

```result
song.sections length: was 4, now 9
```

See also: [`room.block.take`](cmd-room.md#room-block-take), [`room.form.play`](cmd-room.md#room-form-play).

## room.block.take

```text
room.block.take i=WHOLE
```

Takes a section out of the song in the form studio.

Table: Arguments of room.block.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The section, counted from 0. |

Needs: the form studio, with a section in the place.

```spl alone
room.open name="form"
room.block name="VERSE"
room.block.take i=0
```

The song does not change.

See also: [`room.block`](cmd-room.md#room-block).

## room.chord

```text
room.chord d=WHOLE
```

Puts a chord in the next empty place of the chords studio. The studio has 4 places.

Table: Arguments of room.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The step of the scale, counted from 0, so 0 is the home chord, 3 is the fourth and 4 is the fifth. |

Needs: the chords studio, from `room.open name="chords"`.

This command has no example here. The studio plays the chords as you put them in, which takes real time, and a script does not wait for it.

See also: [`room.chord.clear`](cmd-room.md#room-chord-clear), [`room.chords.play`](cmd-room.md#room-chords-play), [Chords and voices](../chords.md).

## room.chord.clear

```text
room.chord.clear i=WHOLE
```

Takes a chord out of its place in the chords studio.

Table: Arguments of room.chord.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The place, counted from 0 to 3. |

Needs: a chord in the place.

This command has no example here. The studio plays the chord when you put it in, and a script does not wait for that to finish.

See also: [`room.chord`](cmd-room.md#room-chord).

## room.chords.play

```text
room.chords.play
```

Plays the chords of the chords studio in a loop, or stops them.

Needs: the chords studio, from `room.open name="chords"`. Changes: what you hear, not the song.

This command has no example here. The studio plays the chords in real time, and a script does not wait for it.

See also: [`room.chord`](cmd-room.md#room-chord), [`room.play`](cmd-room.md#room-play).

## room.coach

```text
room.coach [mode=TEXT]
```

Chooses how much help the counterpoint studio gives while you write.

Table: Arguments of room.coach

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | No |  |  | The help: `"guide"` shows good notes to choose, `"hint"` shows them only when there is a problem, and `"off"` shows none. Without it, the command goes to the next one. |

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
room.open name="fux"
room.coach mode="hint"
```

```result
song.tracks[2].patterns[0].notes length: changed
```

See also: [`room.hearFix`](cmd-room.md#room-hearfix), [`room.backtrack`](cmd-room.md#room-backtrack), [Counterpoint](../counterpoint.md).

## room.compare

```text
room.compare
```

Plays the step as it was before your changes. The second call goes back to your version.

Needs: a change that you made in this step.

```spl alone
room.open name="acid-line"
room.part t=1
room.roll
room.compare
```

```result
song.tracks[1].patterns[0].notes length: changed
```

See also: [`room.roll`](cmd-room.md#room-roll), [`mix.ab`](cmd-mix.md#mix-ab).

## room.copy

```text
room.copy
```

Copies the script of the studio to the SCRIPT page, so that you can change it and run it as a studio of your own. The studio closes and your song comes back.

Needs: a studio that is open. Changes: the script, not the song.

```spl alone
room.open name="acid-line"
room.copy
```

```result
song.bpm: was 126, now 120
song.tracks[0].kit[0].name: was "BOOM KICK", now "PAD 1"
song.tracks[0].kit[0].filter: was 0, now 1
song.tracks[0].kit[0].gain: was -1.64, now 0
and 197 more changes
```

See also: [`room.floppy`](cmd-room.md#room-floppy), [SPL, a tour](../spl.md), [The command line](../repl.md).

## room.counts

```text
room.counts
```

Shows how many touches and seconds you used for each step, or hides them. The numbers stay on this computer.

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
room.open name="acid-line"
room.counts
```

The song does not change.

See also: [`room.lesson`](cmd-room.md#room-lesson).

## room.ear.pick

```text
room.ear.pick i=WHOLE
```

Answers the question in the ear studio.

Table: Arguments of room.ear.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The answer, counted from 0 in the order that the screen shows them. |

Needs: a question that has finished playing. Changes: the lesson, not the song.

This command has no example here. The question must play first, and that takes real time.

See also: [`room.ear.play`](cmd-room.md#room-ear-play).

## room.ear.play

```text
room.ear.play
```

Plays the question in the ear studio, or plays it again.

Needs: the ear studio, from `room.open name="ear"`. Changes: what you hear, not the song.

This command has no example here. The question takes real time to play, so a script cannot run it at once.

See also: [`room.ear.pick`](cmd-room.md#room-ear-pick).

## room.edit

```text
room.edit
```

Leaves the studio and keeps its song in place of yours, so that you can work on it with every page.

Needs: a studio that is open. Changes: the whole song. The old one comes back with undo.

```spl alone
room.open name="acid-line"
room.edit
```

The song does not change.

See also: [`room.leave`](cmd-room.md#room-leave), [`room.apply`](cmd-room.md#room-apply).

## room.example

```text
room.example
```

Plays a few bars of the song that the band made in the genre, and then brings yours back.

Needs: the genres studio, with no example playing. Changes: what you hear, not the song.

This command has no example here. The studio plays the example when it opens, so the command is refused until that ends.

See also: [`room.another`](cmd-room.md#room-another), [`room.genre`](cmd-room.md#room-genre).

## room.floppy

```text
room.floppy
```

Saves the studio as a picture file that contains it, to give to another person.

Needs: a studio that is open. Changes: nothing in the song. The program saves a PNG file.

```spl alone
room.open name="acid-line"
room.floppy
```

The song does not change.

See also: [`room.copy`](cmd-room.md#room-copy), [Songs and files](../files.md).

## room.form.play

```text
room.form.play
```

Plays the sections of the form studio in your order, or stops them.

Needs: the form studio, with at least one section. Changes: what you hear, not the song.

```spl alone
room.open name="form"
room.block name="VERSE"
room.form.play
```

The song does not change.

See also: [`room.block`](cmd-room.md#room-block), [`room.play`](cmd-room.md#room-play).

## room.fresh

```text
room.fresh
```

Builds the studio again from its start. What you made is kept until you leave.

Needs: a studio with an instrument or a rack, such as `"acid-line"`.

```spl alone
room.open name="acid-line"
room.fresh
```

The song does not change.

See also: [`room.leave`](cmd-room.md#room-leave), [`studio.fresh`](cmd-room.md#studio-fresh).

## room.genre

```text
room.genre name=TEXT
```

Starts a lesson about a genre in the genres studio. The lesson comes from the rules that the band uses.

Table: Arguments of room.genre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, such as `"HOUSE"`. |

Needs: the genres studio, from `room.open name="genres"`.

```spl alone
room.open name="genres"
room.genre name="HOUSE"
```

The song does not change.

See also: [`room.example`](cmd-room.md#room-example), [`room.another`](cmd-room.md#room-another), [`band.newSong`](cmd-band.md#band-newsong), [Genres and the composer](../genres.md).

## room.hearFix

```text
room.hearFix
```

Plays your note in the counterpoint studio, and then a note that follows the rules. Your line stays as it is.

Needs: the counterpoint studio, from `room.open name="fux"`. Changes: what you hear, not the song.

```spl alone
room.open name="fux"
room.hearFix
```

The song does not change.

See also: [`room.coach`](cmd-room.md#room-coach), [`room.backtrack`](cmd-room.md#room-backtrack), [`course.mend`](cmd-lesson.md#course-mend).

## room.leave

```text
room.leave
```

Leaves the studio and brings your song back. The studio keeps what you made.

Needs: a studio that is open.

```spl alone
room.open name="acid-line"
room.leave
say song.bpm
```

```result
120
```

See also: [`room.edit`](cmd-room.md#room-edit), [`room.apply`](cmd-room.md#room-apply), [`room.open`](cmd-room.md#room-open).

## room.lesson

```text
room.lesson
```

Shows the lesson of the studio or hides it. The studio stays as it is.

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
room.open name="acid-line"
room.lesson
```

The song does not change.

See also: [`room.show`](cmd-room.md#room-show), [`room.step`](cmd-room.md#room-step), [`room.counts`](cmd-room.md#room-counts).

## room.melody.bars

```text
room.melody.bars n=WHOLE
```

Sets the length of the tune. If you make it shorter, bars 5 to 8 are kept for later.

Table: Arguments of room.melody.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes | 4 or 8 |  | The length in bars: 4 or 8. |

Needs: the melody studio, from `room.open name="melody"`.

```spl alone
room.open name="melody"
room.melody.bars n=8
```

```result
song.tracks[3].patterns[0].len: was 64, now 128
song.sections[0].bars: was 4, now 8
```

See also: [`room.melody.half`](cmd-room.md#room-melody-half), [`room.melody.copy`](cmd-room.md#room-melody-copy).

## room.melody.bed

```text
room.melody.bed
```

Puts the next set of chords under the tune. The notes of the tune stay.

Needs: the melody studio, from `room.open name="melody"`.

```spl alone
room.open name="melody"
room.melody.bed
```

```result
song.tracks[1].patterns[0].notes[2].n: was 41, now 45
song.tracks[1].patterns[0].notes[3].n: was 41, now 45
song.tracks[1].patterns[0].notes[4].n: was 43, now 38
song.tracks[1].patterns[0].notes[5].n: was 43, now 38
and 13 more changes
```

See also: [`room.melody.minor`](cmd-room.md#room-melody-minor), [Chords and voices](../chords.md).

## room.melody.clear

```text
room.melody.clear
```

Takes every note out of the tune. The chords stay.

Needs: a tune with at least one note.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.clear
```

```result
song.tracks[3].patterns[0].notes length: was 4, now 0
```

See also: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.melody.roll`](cmd-room.md#room-melody-roll).

## room.melody.copy

```text
room.melody.copy
```

Makes the tune 8 bars long and copies bars 1 to 4 into bars 5 to 8.

Needs: a note in the first 4 bars.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.copy
```

```result
song.tracks[3].patterns[0].len: was 64, now 128
song.tracks[3].patterns[0].notes length: was 4, now 8
song.sections[0].bars: was 4, now 8
```

See also: [`room.melody.bars`](cmd-room.md#room-melody-bars), [`room.melody.half`](cmd-room.md#room-melody-half).

## room.melody.half

```text
room.melody.half h=WHOLE
```

Chooses which half of an 8-bar tune the grid shows.

Table: Arguments of room.melody.half

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `h` | whole number | Yes |  |  | The half: 0 is bars 1 to 4 and 1 is bars 5 to 8. |

Needs: a tune of 8 bars. Changes: the screen, not the song.

```spl alone
room.open name="melody"
room.melody.bars n=8
room.melody.half h=1
```

The song does not change.

See also: [`room.melody.bars`](cmd-room.md#room-melody-bars), [`lo.melody.bar`](cmd-lores.md#lo-melody-bar).

## room.melody.len

```text
room.melody.len d=WHOLE
```

Makes the selected note longer or shorter by an eighth note.

Table: Arguments of room.melody.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The direction: 1 is longer and -1 is shorter. |

Needs: a note, put in or selected.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.clear
room.melody.tap s=0 n=64 l=4
room.melody.len d=1
```

```result
song.tracks[3].patterns[0].notes[0].l: was 4, now 6
```

See also: [`room.melody.step`](cmd-room.md#room-melody-step), [`room.melody.pick`](cmd-room.md#room-melody-pick).

## room.melody.minor

```text
room.melody.minor
```

Changes the tune and its chords from major to minor on the same home note, or back.

Needs: the melody studio, from `room.open name="melody"`.

```spl alone
room.open name="melody"
room.melody.minor
```

```result
song.tracks[2].patterns[0].name: was "BED 0 MAJOR", now "BED 0 MINOR"
song.tracks[2].patterns[0].notes[0].n: was 52, now 51
song.tracks[2].patterns[0].notes[3].n: was 52, now 51
song.tracks[2].patterns[0].notes[7].n: was 57, now 56
and 13 more changes
```

See also: [`room.melody.bed`](cmd-room.md#room-melody-bed), [`prog.parallel`](cmd-chord.md#prog-parallel).

## room.melody.pick

```text
room.melody.pick s=WHOLE
```

Selects a note of the tune, so that you can move it or change its length.

Table: Arguments of room.melody.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step where the note starts, counted from 0. |

Needs: a note that starts at the step. Changes: the screen, not the song.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.clear
room.melody.tap s=0 n=64
room.melody.pick s=0
```

The song does not change.

See also: [`room.melody.step`](cmd-room.md#room-melody-step), [`room.melody.len`](cmd-room.md#room-melody-len).

## room.melody.roll

```text
room.melody.roll
```

Writes two to four random notes in the first bar, as a start for the tune. Each call writes different notes.

Needs: the melody studio, from `room.open name="melody"`.

```spl alone
room.open name="melody"
room.melody.roll
```

```result
song.tracks[3].patterns[0].notes length: was 0, now 4
```

See also: [`room.melody.tap`](cmd-room.md#room-melody-tap), [`room.melody.copy`](cmd-room.md#room-melody-copy), [`room.roll`](cmd-room.md#room-roll).

## room.melody.step

```text
room.melody.step d=WHOLE
```

Moves the selected note up or down one step of the scale.

Table: Arguments of room.melody.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | The direction: 1 is up and -1 is down. |

Needs: a note, put in or selected.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.clear
room.melody.tap s=0 n=64
room.melody.step d=1
```

```result
song.tracks[3].patterns[0].notes[0].n: was 64, now 65
```

See also: [`room.melody.len`](cmd-room.md#room-melody-len), [`room.melody.pick`](cmd-room.md#room-melody-pick).

## room.melody.tap

```text
room.melody.tap s=WHOLE n=WHOLE [l=WHOLE]
```

Puts a note in the tune of the melody studio. The same place a second time takes the note out.

Table: Arguments of room.melody.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step where the note starts, counted from 0. There are 16 in a bar. |
| `n` | whole number | Yes |  |  | The key number, where 60 is middle C. |
| `l` | whole number | No |  |  | The length in steps. Without it, the note is an eighth note, which is 2 steps. |

Needs: the melody studio, from `room.open name="melody"`.

```spl alone
room.open name="melody"
room.melody.roll
room.melody.clear
room.melody.tap s=0 n=64
room.melody.tap s=4 n=67 l=4
```

```result
song.tracks[3].patterns[0].notes length: was 1, now 2
```

See also: [`room.melody.pick`](cmd-room.md#room-melody-pick), [`room.melody.roll`](cmd-room.md#room-melody-roll), [`room.melody.clear`](cmd-room.md#room-melody-clear).

## room.mix.set

```text
room.mix.set value=NUMBER
```

Sets the control that this step of the mix studio is about, such as the level of the bass.

Table: Arguments of room.mix.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The value of the control. A fader goes from 0 to 100. |

Needs: the mix studio, in a step with a control.

```spl alone
room.open name="mix"
room.mix.set value=50
```

```result
song.tracks[0].level: was 0, now 50
```

See also: [`room.show`](cmd-room.md#room-show), [Mixing](../mixing.md).

## room.next

```text
room.next
```

Goes to the next step of the lesson, whether or not this one is done. After the last step, the lesson ends.

Needs: a studio that is open.

```spl alone
room.open name="acid-line"
room.next
```

The song does not change.

See also: [`room.back`](cmd-room.md#room-back), [`room.step`](cmd-room.md#room-step), [`room.show`](cmd-room.md#room-show).

## room.open

```text
room.open name=TEXT [genre=TEXT]
```

Opens a studio of lessons or instruments.

Table: Arguments of room.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The studio, such as `"acid-line"`. The notes list them. |
| `genre` | string | No |  |  | The genre to learn, for the `"genres"` studio. Without it, the studio chooses one. |

Changes: the song in the program, until you leave.

> **Note:** To learn music: `"chords"`, `"melody"`, `"form"`, `"mix"`, `"ear"`, `"genres"`, `"genre-ears"` and `"fux"`, which is counterpoint.

> **Note:** To shape a sound or a beat: `"acid-line"`, `"breaks-resample"`, `"drum-and-bass"`, `"build-instrument"`, `"horns"`, `"piano-pedals"`, `"sing-a-line"`, `"east-coast"`, `"west-coast"`, `"west-200"` and `"cabinet"`.

> **Note:** To play and explore: `"cubes"`, `"tape"`, `"dj"`, `"bandstand-live"`, `"chord-compass"`, `"harmony-lab"`, `"tonnetz-lattice"`, `"gravity-arp"`, `"life-sequencer"`, `"pendulum-clock"`, `"perform-desk"`, `"pocket-canvas"`, `"synth-drop-lab"` and `"dub-cartridge"`.

```spl alone
room.open name="acid-line"
say song.bpm
```

```result
126
```

See also: [`room.leave`](cmd-room.md#room-leave), [`room.edit`](cmd-room.md#room-edit), [`studio.open`](cmd-room.md#studio-open), [`room.lesson`](cmd-room.md#room-lesson).

## room.part

```text
room.part t=WHOLE
```

Chooses which part of the studio you work on, such as the drums or the bass.

Table: Arguments of room.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track of the part, counted from 0. In `"acid-line"`, 0 is the drum machine and 1 is the first bass. |

Needs: a studio with parts. Changes: the screen, not the song.

```spl alone
room.open name="acid-line"
room.part t=1
```

The song does not change.

See also: [`room.pick`](cmd-room.md#room-pick), [`room.roll`](cmd-room.md#room-roll).

## room.pick

```text
room.pick s=WHOLE
```

Selects a step of the pattern in a studio, so that the next key sets its pitch.

Table: Arguments of room.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  | The step of the pattern, counted from 0 to 15. |

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
room.open name="acid-line"
room.part t=1
room.pick s=4
```

The song does not change.

See also: [`room.part`](cmd-room.md#room-part), [`room.roll`](cmd-room.md#room-roll).

## room.play

```text
room.play
```

Plays the pattern of the studio in a loop, or stops it.

Needs: a studio that is open. Changes: what you hear, not the song.

```spl alone
room.open name="acid-line"
room.play
```

The song does not change.

See also: [`room.chords.play`](cmd-room.md#room-chords-play), [`room.form.play`](cmd-room.md#room-form-play).

## room.roll

```text
room.roll
```

Writes a new random line for the bass that you chose, in the style of the studio.

Needs: a bass part, chosen with `room.part`.

```spl alone
room.open name="acid-line"
room.part t=1
room.roll
```

```result
song.tracks[1].patterns[0].notes length: changed
```

See also: [`room.part`](cmd-room.md#room-part), [`room.compare`](cmd-room.md#room-compare), [`room.melody.roll`](cmd-room.md#room-melody-roll).

## room.show

```text
room.show
```

Makes the studio do the step of the lesson once, while you watch and listen.

Needs: a step that has something to show. Changes: the song of the studio.

This command has no example here. The demonstration takes several seconds to play, so a script cannot run it at once.

See also: [`room.try`](cmd-room.md#room-try), [`room.lesson`](cmd-room.md#room-lesson).

## room.step

```text
room.step k=WHOLE
```

Goes to one step of the lesson.

Table: Arguments of room.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The step of the lesson, counted from 0. |

Needs: a lesson that has the step.

```spl alone
room.open name="acid-line"
room.step k=2
```

The song does not change.

See also: [`room.next`](cmd-room.md#room-next), [`room.back`](cmd-room.md#room-back).

## room.tab

```text
room.tab tab=TEXT
```

Chooses which studios the STUDIOS page lists.

Table: Arguments of room.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | string | Yes |  |  | The kind: `"ALL"`, `"PLAY"`, `"LESSON"`, `"LOOPS"`, `"TOOLS"` or `"MINE"`. |

Changes: the screen, not the song.

```spl alone
go.studios
room.tab tab="LESSON"
```

The song does not change.

See also: [`room.open`](cmd-room.md#room-open), [`studio.open`](cmd-room.md#studio-open).

## room.try

```text
room.try
```

Ends the demonstration, so that you can try the step yourself.

Needs: a step that the studio is showing you. Changes: the lesson, not the song.

This command has no example here. A studio that opens from a script starts with your turn, so there is nothing to end.

See also: [`room.show`](cmd-room.md#room-show), [`room.next`](cmd-room.md#room-next).

## setup.boot

```text
setup.boot [value=TEXT]
```

Chooses what the program shows when it starts.

Table: Arguments of setup.boot

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The start-up screen: `"full"`, `"short"` or `"off"`. Without it, the command goes to the next one. |

Changes: the program, from the next start.

```spl alone
setup.boot value="off"
```

The song does not change.

See also: [`setup.look`](cmd-room.md#setup-look), [`setup.workspace`](cmd-room.md#setup-workspace).

## setup.look

```text
setup.look [value=TEXT]
```

Chooses the look of the letters and lines.

Table: Arguments of setup.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The look: `"pixel"` or `"smooth"`. Without it, the command changes from one to the other. |

Changes: the program, not the song.

```spl alone
setup.look value="smooth"
setup.look value="pixel"
```

The song does not change.

See also: [`setup.workspace`](cmd-room.md#setup-workspace), [`setup.boot`](cmd-room.md#setup-boot).

## setup.workspace

```text
setup.workspace [value=TEXT]
```

Chooses how the pages are arranged: 5 large ones, or 12 tabs.

Table: Arguments of setup.workspace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The arrangement: `"lenses"` has PLAY, COMPOSE, SOUND, MIX and VIDEO, and `"classic"` has the 12 tabs. Without it, the command changes from one to the other. |

Changes: the program, not the song.

```spl alone
setup.workspace value="lenses"
setup.workspace value="classic"
```

The song does not change.

See also: [`setup.look`](cmd-room.md#setup-look), [`arrange.view`](cmd-arrange.md#arrange-view).

## studio.fresh

```text
studio.fresh
```

Builds the studio again from its first pattern. What you made in it is lost.

Needs: a studio of loops or tools. The Loss studio and the pages to play have no song of their own.

```spl alone
studio.open name="acid"
studio.fresh
```

```result
song.name: was "UNTITLED", now "ACID"
song.tracks[0].kit[0].name: was "PAD 1", now "BOOM KICK"
song.tracks[0].kit[0].filter: was 1, now 0
song.tracks[0].kit[0].gain: was 0, now -1.64
and 197 more changes
```

See also: [`studio.open`](cmd-room.md#studio-open), [`room.fresh`](cmd-room.md#room-fresh).

## studio.keep

```text
studio.keep
```

Leaves the studio and keeps its song in place of yours, so that you can work on it with every page.

Needs: a studio from `studio.open`. Changes: the whole song. The old one comes back with undo.

```spl alone
studio.open name="acid"
studio.keep
```

The song does not change.

See also: [`studio.leave`](cmd-room.md#studio-leave), [`room.edit`](cmd-room.md#room-edit).

## studio.keys

```text
studio.keys [name=TEXT] [card=WHOLE] [k=WHOLE] [t=WHOLE] [group=TEXT]
```

Makes the sound of a track from a recording: played at a different speed on each key, or as a cloud of grains.

Table: Arguments of studio.keys

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The sound: `"VARISPEED"` or `"GRAINS"`. |
| `card` | whole number | No |  |  | The studio, in place of `name`: 0 is tape and 2 is grains. |
| `k` | whole number | No |  |  | The sound of that studio, counted from 0, with `card`. |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, the sound goes on the selected track. |
| `group` | string | No |  |  | The name of the recording. Without it, the command uses the one chosen on the SAMPLE page. |

```spl alone
studio.keys name="GRAINS" t=3
```

```result
song.tracks[3].patch.cut: was 110, now 127
song.tracks[3].patch.res: was 10, now 0
song.tracks[3].patch.ops[0].type: was "TABLE", now "SPECTRA"
song.tracks[3].patch.ops[0].wave: was 0, now 3
and 8 more changes
```

See also: [`studio.put`](cmd-room.md#studio-put), [Samples](../samples.md).

## studio.leave

```text
studio.leave
```

Leaves the studio and brings your song back. The studio keeps its song for the next time.

Needs: a studio from `studio.open`.

```spl alone
studio.open name="acid"
studio.leave
say song.bpm
```

```result
120
```

See also: [`studio.keep`](cmd-room.md#studio-keep), [`studio.open`](cmd-room.md#studio-open).

## studio.open

```text
studio.open name=TEXT
```

Opens a studio of loops or tools, or a page to play.

Table: Arguments of studio.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The studio. The loops are `"acid"` and `"pulse"`. The tools are `"tape"`, `"osc"`, `"grains"` and `"loss"`. The pages to play are `"solar"`, `"bandstand"`, `"garden"`, `"storyboard"`, `"pocket"`, `"jam"`, `"subway"` and `"duet"`. |

Changes: the song in the program, until you leave.

```spl alone
studio.open name="acid"
say song.name
```

```result
UNTITLED
```

See also: [`studio.leave`](cmd-room.md#studio-leave), [`studio.keep`](cmd-room.md#studio-keep), [`room.open`](cmd-room.md#room-open).

## studio.put

```text
studio.put [name=TEXT] [card=WHOLE] [tool=WHOLE] [t=WHOLE]
```

Adds a tool from one of the studios to a track, as a USER insert. If the tool is there, the command takes it off.

Table: Arguments of studio.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The tool: `"TAPE LOOP"`, `"WOW AND FLUTTER"`, `"GENERATION LOSS"`, `"OSCILLATOR BANK"`, `"WOBBULATOR"`, `"RING MODULATOR"`, `"OCTAVE FILTERS"`, `"ECHO CHAMBER"`, `"PLATE"` or `"GRAIN CLOUD"`. |
| `card` | whole number | No |  |  | The studio, in place of `name`: 0 is tape, 1 is oscillators and 2 is grains. |
| `tool` | whole number | No |  |  | The tool of that studio, counted from 0, with `card`. |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, the tool goes on the selected track. |

Errors: The track has 3 inserts, which is the most it holds. The track is an AUDIO track, which has no inserts. The song has 64 designs, which is the most it holds.

```spl alone
studio.put name="TAPE LOOP" t=2
```

```result
song.tracks[2].inserts length: was 0, now 1
song.micro: added a list of 1
```

See also: [`insert.duration`](cmd-insert.md#insert-duration), [`insert.param`](cmd-insert.md#insert-param), [`studio.keys`](cmd-room.md#studio-keys), [`studio.open`](cmd-room.md#studio-open).

## Related topics

- [The grand tour](../grand-tour.md)
- [A first song](../first-song.md)
- [An acid line](../acid.md)
- [Counterpoint](../counterpoint.md)
