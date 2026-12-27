# Lesson commands

<!-- reference -->

The program teaches with courses. A course teaches a subject in phases, each with an example, a task and a check.

The courses are `"counterpoint"`, `"harmony"`, `"bass"` and `"drums"`.

A course starts a new song for its examples and tasks. The counterpoint course has 9 phases. Most of its phases have several **cantus** melodies: a cantus is a fixed tune on the cello, and you write a second line for the oboe against it. The course remembers your place, and `course.resume` goes back there.

The commands that start with `lesson` work in the lesson of an open studio: they show a step, check it, and go on. Those with one more word, such as `lesson.melody.tap`, work only in the studio of that name.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`beat.keep`](#beat-keep) | Puts the rhythm that you made in the song that you came from. |
| [`beat.late`](#beat-late) | Moves every hit of a drum behind the beat. |
| [`beat.put`](#beat-put) | Puts a hit of a drum on a pulse, or takes it out. |
| [`beat.row`](#beat-row) | Lets a drum be heard or leaves it out. |
| [`beat.tap`](#beat-tap) | Taps in time with the music in a rhythm lesson. |
| [`beat.turn`](#beat-turn) | Starts the same pattern from another place in it. |
| [`beat.use`](#beat-use) | Changes the lesson to another rhythm. |
| [`course.back`](#course-back) | Goes back to the phase before. |
| [`course.cantus`](#course-cantus) | Changes to the next cantus of the phase, so that you can write a line against another tune. |
| [`course.card`](#course-card) | Opens the card with the words of the phase, or folds it into a strip. |
| [`course.check`](#course-check) | Checks your line against the rules of the phase. |
| [`course.find`](#course-find) | Shows the note of a mark on the grid and selects it, so that you can move it. |
| [`course.forget`](#course-forget) | Forgets your progress and your lines in a course, so that it starts from the beginning. |
| [`course.hear`](#course-hear) | Plays the example of the phase, or your own line with the cantus, once through. |
| [`course.map`](#course-map) | Shows a map of the phases and the cantus melodies, with a mark on each one you have passed. |
| [`course.mark`](#course-mark) | Shows the explanation of one mark from the check. |
| [`course.mend`](#course-mend) | Moves one note of your line to a pitch that clears a mark. |
| [`course.next`](#course-next) | Goes to the next phase after your line passes the check. |
| [`course.open`](#course-open) | Starts a course from its first phase, in a new song. |
| [`course.place`](#course-place) | Puts a note of your line on the grid of the counterpoint studio. |
| [`course.read`](#course-read) | Shows one step of the score on the grid and on the keys, and selects the note there. |
| [`course.restore`](#course-restore) | Puts the fixed melody of the cello back as it was. |
| [`course.resume`](#course-resume) | Goes back to the place where you left a course. |
| [`course.skip`](#course-skip) | Goes to the next phase without the check. |
| [`course.stop`](#course-stop) | Leaves the course. |
| [`course.visit`](#course-visit) | Goes to a phase and a cantus of the counterpoint course. |
| [`lesson.back`](#lesson-back) | Goes to the step of the lesson before this one. |
| [`lesson.backtrack`](#lesson-backtrack) | Goes back to the first bar of your line that still has a good way forward. |
| [`lesson.block`](#lesson-block) | Adds a section to the end of the song in the form studio. |
| [`lesson.block.take`](#lesson-block-take) | Takes a section out of the song in the form studio. |
| [`lesson.chord`](#lesson-chord) | Puts a chord in the next empty place of the chords studio. |
| [`lesson.chord.clear`](#lesson-chord-clear) | Takes a chord out of its place in the chords studio. |
| [`lesson.chords.play`](#lesson-chords-play) | Plays the chords of the chords studio in a loop, or stops them. |
| [`lesson.coach`](#lesson-coach) | Chooses how much help the counterpoint studio gives while you write. |
| [`lesson.ear.pick`](#lesson-ear-pick) | Answers the question in the ear studio. |
| [`lesson.ear.play`](#lesson-ear-play) | Plays the question in the ear studio, or plays it again. |
| [`lesson.form.play`](#lesson-form-play) | Plays the sections of the form studio in your order, or stops them. |
| [`lesson.hearFix`](#lesson-hearfix) | Plays your note in the counterpoint studio, and then a note that follows the rules. |
| [`lesson.melody.bars`](#lesson-melody-bars) | Sets the length of the tune. |
| [`lesson.melody.bed`](#lesson-melody-bed) | Puts the next set of chords under the tune. |
| [`lesson.melody.clear`](#lesson-melody-clear) | Takes every note out of the tune. |
| [`lesson.melody.copy`](#lesson-melody-copy) | Makes the tune 8 bars long and copies bars 1 to 4 into bars 5 to 8. |
| [`lesson.melody.length`](#lesson-melody-length) | Makes the selected note longer or shorter by an eighth note. |
| [`lesson.melody.minor`](#lesson-melody-minor) | Changes the tune and its chords from major to minor on the same home note, or back. |
| [`lesson.melody.pick`](#lesson-melody-pick) | Selects a note of the tune, so that you can move it or change its length. |
| [`lesson.melody.roll`](#lesson-melody-roll) | Writes two to four random notes in the first bar, as a start for the tune. |
| [`lesson.melody.step`](#lesson-melody-step) | Moves the selected note up or down one step of the scale. |
| [`lesson.melody.tap`](#lesson-melody-tap) | Puts a note in the tune of the melody studio. |
| [`lesson.mix.set`](#lesson-mix-set) | Sets the control that this step of the mix studio is about, such as the level of the bass. |
| [`lesson.next`](#lesson-next) | Goes to the next step of the lesson, whether or not this one is done. |
| [`lesson.nextLesson`](#lesson-nextlesson) | The next lesson of this part of Learn. |
| [`lesson.prevLesson`](#lesson-prevlesson) | The lesson before this one. |
| [`lesson.reset`](#lesson-reset) | The whole lesson again from its first step, with everything as it began. |
| [`lesson.show`](#lesson-show) | Makes the studio do the step of the lesson once, while you watch and listen. |
| [`lesson.stay`](#lesson-stay) | Stay on this step, and hear it as long as you like. NEXT goes on. |
| [`lesson.step`](#lesson-step) | Goes to one step of the lesson. |
| [`lesson.try`](#lesson-try) | Ends the demonstration, so that you can try the step yourself. |
| [`lesson.view`](#lesson-view) | Shows the lesson of the studio or hides it. |
| [`voices.enter`](#voices-enter) | Says where a voice comes in. |
| [`voices.hear`](#voices-hear) | Lets a voice be heard or leaves it out. |
| [`voices.keep`](#voices-keep) | Puts the voices that you made in the song that you came from. |
| [`voices.move`](#voices-move) | Moves a whole voice along the scale. |
| [`voices.sing`](#voices-sing) | Sings the next note of your voice, or stops it. |
| [`voices.tune`](#voices-tune) | Tunes a voice up or down. |
| [`voices.use`](#voices-use) | Changes the lesson to another piece. |
| [`voices.write`](#voices-write) | Gives a voice a note at one place. |

## beat.keep

```text
beat.keep
```

Puts the rhythm that you made in the song that you came from.

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.late

```text
beat.late row=TEXT value=WHOLE
```

Moves every hit of a drum behind the beat.

Table: Arguments of beat.late

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | string | Yes |  |  | The name of the drum, as it stands beside its ring. |
| `value` | whole number | Yes |  |  | How late, in hundredths of a step. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.put

```text
beat.put row=TEXT pulse=WHOLE [on=TRUE]
```

Puts a hit of a drum on a pulse, or takes it out.

Table: Arguments of beat.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | string | Yes |  |  | The name of the drum, as it stands beside its ring. |
| `pulse` | whole number | Yes |  |  | The pulse, counted from 0. |
| `on` | true or false | No |  |  | `true` puts the hit there and `false` takes it out. Without it, the hit changes. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.row

```text
beat.row row=TEXT [alone=TRUE]
```

Lets a drum be heard or leaves it out.

Table: Arguments of beat.row

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | string | Yes |  |  | The name of the drum, as it stands beside its ring. |
| `alone` | true or false | No |  |  | With `true`, only this drum is heard. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.tap

```text
beat.tap [pad=WHOLE] [at=NUMBER]
```

Taps in time with the music in a rhythm lesson. The lesson measures how early or late the tap was.

Table: Arguments of beat.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | No |  |  | 0 for the first hand, 1 for the second. |
| `at` | number | No |  |  | The place of the tap in steps. Without it, the place that is heard now. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.turn

```text
beat.turn by=WHOLE
```

Starts the same pattern from another place in it.

Table: Arguments of beat.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many pulses to turn it. A number below 0 turns it back. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## beat.use

```text
beat.use id=TEXT
```

Changes the lesson to another rhythm.

Table: Arguments of beat.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the rhythm on the shelf. |

Needs: an open rhythm lesson.

This command has no example here. It works only inside a rhythm lesson, which needs the screen.

See also: [Music of the world](../theory.md).

## course.back

```text
course.back
```

Goes back to the phase before. Your lines stay as you left them.

Needs: a course that is past its first phase.

```spl alone
course.open name="counterpoint"
course.skip
course.back
```

```result
song.tracks[1].patterns[0].notes[1].n: was 64, now 62
song.tracks[1].patterns[0].notes[2].n: was 62, now 64
song.tracks[1].patterns[0].notes[3].n: was 67, now 60
song.tracks[3].patterns[0].notes[1].n: was 62, now 60
and 13 more changes
```

See also: [`course.skip`](cmd-lesson.md#course-skip), [`course.visit`](cmd-lesson.md#course-visit).

## course.cantus

```text
course.cantus
```

Changes to the next cantus of the phase, so that you can write a line against another tune.

Needs: a phase with a task and more than one cantus.

```spl alone
course.open name="counterpoint"
course.skip
course.cantus
```

```result
song.tracks[1].patterns[0].notes[2].n: was 62, now 65
song.tracks[1].patterns[0].notes[4].n: was 65, now 64
song.tracks[1].patterns[0].notes[5].n: was 64, now 65
```

See also: [`course.visit`](cmd-lesson.md#course-visit), [`course.map`](cmd-lesson.md#course-map).

## course.card

```text
course.card [open=TRUE]
```

Opens the card with the words of the phase, or folds it into a strip.

Table: Arguments of course.card

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `open` | true or false | No |  |  | Whether the card is open. Without it, the command changes from one to the other. |

Needs: a course that is open. Changes: the screen, not the song.

```spl alone
course.open name="counterpoint"
course.card open=false
```

The song does not change.

See also: [`course.map`](cmd-lesson.md#course-map).

## course.check

```text
course.check
```

Checks your line against the rules of the phase. It puts numbered marks where the line breaks a rule, and explains the first one.

Needs: a phase that has a check. Changes: the course, not the song.

```spl alone
course.open name="counterpoint"
course.skip
course.skip
course.check
```

The song does not change.

See also: [`course.mark`](cmd-lesson.md#course-mark), [`course.find`](cmd-lesson.md#course-find), [`course.mend`](cmd-lesson.md#course-mend), [`course.next`](cmd-lesson.md#course-next).

## course.find

```text
course.find
```

Shows the note of a mark on the grid and selects it, so that you can move it.

Needs: a mark from `course.check`. Changes: the screen, not the song.

```spl alone
course.open name="counterpoint"
course.skip
course.skip
course.check
course.find
```

The song does not change.

See also: [`course.mark`](cmd-lesson.md#course-mark), [`course.mend`](cmd-lesson.md#course-mend).

## course.forget

```text
course.forget name=TEXT
```

Forgets your progress and your lines in a course, so that it starts from the beginning. The song stays.

Table: Arguments of course.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The course: `"counterpoint"`, `"harmony"`, `"bass"` or `"drums"`. |

Needs: a course that you have started. Changes: the course, not the song.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
course.open name="counterpoint"
course.forget name="counterpoint"
```

The song does not change.

See also: [`course.resume`](cmd-lesson.md#course-resume), [`course.open`](cmd-lesson.md#course-open).

## course.hear

```text
course.hear [which=TEXT]
```

Plays the example of the phase, or your own line with the cantus, once through.

Table: Arguments of course.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `which` | string | No |  |  | What to use: `"example"` is the example of the course and `"task"` is your own line. Without it, the command uses your line in a phase with a task, and the example in the others. |

Needs: a phase that has an example, or a task for `which="task"`. Changes: what you hear, not the song.

```spl alone
course.open name="counterpoint"
course.hear which="example"
```

The song does not change.

See also: [`course.check`](cmd-lesson.md#course-check).

## course.map

```text
course.map
```

Shows a map of the phases and the cantus melodies, with a mark on each one you have passed. The second call hides it.

Needs: the counterpoint course, open. Changes: the screen, not the song.

```spl alone
course.open name="counterpoint"
course.map
```

The song does not change.

See also: [`course.visit`](cmd-lesson.md#course-visit), [`course.cantus`](cmd-lesson.md#course-cantus).

## course.mark

```text
course.mark number=WHOLE
```

Shows the explanation of one mark from the check.

Table: Arguments of course.mark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `number` | whole number | Yes |  |  | The number of the mark, counted from 1. |

Needs: a mark from `course.check`. Changes: the screen, not the song.

```spl alone
course.open name="counterpoint"
course.skip
course.skip
course.check
course.mark number=1
```

The song does not change.

See also: [`course.check`](cmd-lesson.md#course-check), [`course.find`](cmd-lesson.md#course-find), [`course.mend`](cmd-lesson.md#course-mend).

## course.mend

```text
course.mend [mistake=WHOLE]
```

Moves one note of your line to a pitch that clears a mark. Undo takes the change back.

Table: Arguments of course.mend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mistake` | whole number | No |  |  | The suggestion to use, counted from 0. Without it, the command uses the one that the card shows. |

Needs: a check that found a note it knows how to move.

```spl alone
course.open name="counterpoint"
course.forget name="counterpoint"
course.open name="counterpoint"
course.visit phase=3 cantus=1
course.check
course.mend
```

```result
song.tracks[2].patterns[0].notes[2].n: was 69, now 74
```

See also: [`course.check`](cmd-lesson.md#course-check), [`course.mark`](cmd-lesson.md#course-mark), [`course.find`](cmd-lesson.md#course-find).

## course.next

```text
course.next
```

Goes to the next phase after your line passes the check. After the last phase, the course ends.

Needs: a line that passes `course.check`. To go on without it, use `course.skip`.

This command has no example here. The example needs a finished line that passes the check, and that takes a whole exercise to write.

See also: [`course.check`](cmd-lesson.md#course-check), [`course.skip`](cmd-lesson.md#course-skip), [`course.back`](cmd-lesson.md#course-back).

## course.open

```text
course.open name=TEXT
```

Starts a course from its first phase, in a new song.

Table: Arguments of course.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The course: `"counterpoint"`, `"harmony"`, `"bass"` or `"drums"`. |

Changes: the whole song. The old one comes back with undo.

```spl alone
course.open name="counterpoint"
say song.tracks[1].name
```

```result
CANTUS
```

See also: [`course.resume`](cmd-lesson.md#course-resume), [`course.skip`](cmd-lesson.md#course-skip), [`course.stop`](cmd-lesson.md#course-stop), [Counterpoint](../counterpoint.md).

## course.place

```text
course.place step=WHOLE pitch=WHOLE
```

Puts a note of your line on the grid of the counterpoint studio. The same note a second time takes it out.

Table: Arguments of course.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. It must be one that the exercise uses, such as the start of a bar. |
| `pitch` | whole number | Yes |  |  | The key number, from 0 to 127, where 60 is middle C. |

Needs: the counterpoint studio, from `studio.open name="fux"`.

```spl alone
studio.open name="fux"
course.place step=0 pitch=69
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 1
```

See also: [`studio.open`](cmd-studio.md#studio-open), [`course.check`](cmd-lesson.md#course-check), [Counterpoint](../counterpoint.md).

## course.read

```text
course.read step=WHOLE
```

Shows one step of the score on the grid and on the keys, and selects the note there.

Table: Arguments of course.read

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step in the pattern, counted from 0 to 63. |

Needs: a course that shows a score. `course.show` opens it. Changes: the screen, not the song.

```spl alone
course.open name="counterpoint"
course.skip
course.read step=16
```

The song does not change.

See also: [`course.mark`](cmd-lesson.md#course-mark).

## course.restore

```text
course.restore
```

Puts the fixed melody of the cello back as it was. Your own line stays.

Needs: a cello part that was changed.

```spl alone
course.open name="counterpoint"
course.skip
track.select track=1
note.remove note=0
course.restore
```

```result
song.tracks[1].patterns[0].notes length: was 7, now 8
```

See also: [`course.check`](cmd-lesson.md#course-check), [`course.cantus`](cmd-lesson.md#course-cantus).

## course.resume

```text
course.resume name=TEXT
```

Goes back to the place where you left a course.

Table: Arguments of course.resume

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The course: `"counterpoint"`, `"harmony"`, `"bass"` or `"drums"`. |

Needs: a course that you left part of the way through.

```spl alone
course.open name="counterpoint"
course.skip
course.stop
course.resume name="counterpoint"
```

The song does not change.

See also: [`course.stop`](cmd-lesson.md#course-stop), [`course.forget`](cmd-lesson.md#course-forget), [`course.open`](cmd-lesson.md#course-open).

## course.skip

```text
course.skip
```

Goes to the next phase without the check. After the last phase, the course ends.

Needs: a course that is open.

```spl alone
course.open name="counterpoint"
course.skip
```

```result
song.tracks[1].patterns[0].notes[1].n: was 62, now 64
song.tracks[1].patterns[0].notes[2].n: was 64, now 62
song.tracks[1].patterns[0].notes[3].n: was 60, now 67
song.tracks[3].patterns[0].notes[1].n: was 60, now 62
and 13 more changes
```

See also: [`course.next`](cmd-lesson.md#course-next), [`course.back`](cmd-lesson.md#course-back).

## course.stop

```text
course.stop
```

Leaves the course. Your notes stay in the song, and the course remembers your place.

Needs: a course that is open.

```spl alone
course.open name="counterpoint"
course.stop
```

The song does not change.

See also: [`course.resume`](cmd-lesson.md#course-resume), [`course.forget`](cmd-lesson.md#course-forget).

## course.visit

```text
course.visit phase=WHOLE cantus=WHOLE
```

Goes to a phase and a cantus of the counterpoint course. Your line for the cantus comes back if you started one.

Table: Arguments of course.visit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `phase` | whole number | Yes |  |  | The phase, counted from 1. |
| `cantus` | whole number | Yes |  |  | The cantus in the phase, counted from 1. |

Needs: the counterpoint course, open.

```spl alone
course.open name="counterpoint"
course.visit phase=2 cantus=1
```

```result
song.tracks[1].patterns[0].notes[1].n: was 62, now 64
song.tracks[1].patterns[0].notes[2].n: was 64, now 62
song.tracks[1].patterns[0].notes[3].n: was 60, now 67
song.tracks[3].patterns[0].notes[1].n: was 60, now 62
and 13 more changes
```

See also: [`course.map`](cmd-lesson.md#course-map), [`course.skip`](cmd-lesson.md#course-skip).

## lesson.back

```text
lesson.back
```

Goes to the step of the lesson before this one.

Needs: a lesson that is past its first step.

```spl alone
studio.open name="acid-line"
lesson.next
lesson.back
```

The song does not change.

See also: [`lesson.next`](cmd-lesson.md#lesson-next), [`lesson.step`](cmd-lesson.md#lesson-step).

## lesson.backtrack

```text
lesson.backtrack
```

Goes back to the first bar of your line that still has a good way forward. It helps when no next note follows the rules.

Needs: the counterpoint studio, and a line that has reached a dead end.

This command has no example here. The example needs a line with a dead end, and a new exercise does not have one.

See also: [`lesson.coach`](cmd-lesson.md#lesson-coach), [`lesson.hearFix`](cmd-lesson.md#lesson-hearfix), [Counterpoint](../counterpoint.md).

## lesson.block

```text
lesson.block name=TEXT
```

Adds a section to the end of the song in the form studio.

Table: Arguments of lesson.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The kind of section, such as `"VERSE"` or `"CHORUS"`. It must be one that the screen shows. |

Needs: the form studio, from `studio.open name="form"`.

```spl alone
studio.open name="form"
lesson.block name="VERSE"
lesson.block name="CHORUS"
```

```result
song.sections length: was 2, now 10
```

See also: [`lesson.block.take`](cmd-lesson.md#lesson-block-take), [`lesson.form.play`](cmd-lesson.md#lesson-form-play).

## lesson.block.take

```text
lesson.block.take block=WHOLE
```

Takes a section out of the song in the form studio.

Table: Arguments of lesson.block.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `block` | whole number | Yes |  |  | The section, counted from 0. |

Needs: the form studio, with a section in the place.

```spl alone
studio.open name="form"
lesson.block name="VERSE"
lesson.block.take block=0
```

The song does not change.

See also: [`lesson.block`](cmd-lesson.md#lesson-block).

## lesson.chord

```text
lesson.chord degree=WHOLE
```

Puts a chord in the next empty place of the chords studio. The studio has 4 places.

Table: Arguments of lesson.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `degree` | whole number | Yes |  |  | The step of the scale, counted from 0, so 0 is the home chord, 3 is the fourth and 4 is the fifth. |

Needs: the chords studio, from `studio.open name="chords"`.

This command has no example here. The studio plays the chords as you put them in, which takes real time, and a script does not wait for it.

See also: [`lesson.chord.clear`](cmd-lesson.md#lesson-chord-clear), [`lesson.chords.play`](cmd-lesson.md#lesson-chords-play), [`chords`](lib-classics.md#chords).

## lesson.chord.clear

```text
lesson.chord.clear chord=WHOLE
```

Takes a chord out of its place in the chords studio.

Table: Arguments of lesson.chord.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The place, counted from 0 to 3. |

Needs: a chord in the place.

This command has no example here. The studio plays the chord when you put it in, and a script does not wait for that to finish.

See also: [`lesson.chord`](cmd-lesson.md#lesson-chord).

## lesson.chords.play

```text
lesson.chords.play
```

Plays the chords of the chords studio in a loop, or stops them.

Needs: the chords studio, from `studio.open name="chords"`. Changes: what you hear, not the song.

This command has no example here. The studio plays the chords in real time, and a script does not wait for it.

See also: [`lesson.chord`](cmd-lesson.md#lesson-chord), [`studio.play`](cmd-studio.md#studio-play).

## lesson.coach

```text
lesson.coach [mode=TEXT]
```

Chooses how much help the counterpoint studio gives while you write.

Table: Arguments of lesson.coach

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | No |  |  | The help: `"guide"` shows good notes to choose, `"hint"` shows them only when there is a problem, and `"off"` shows none. Without it, the command goes to the next one. |

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
studio.open name="fux"
lesson.coach mode="hint"
```

The song does not change.

See also: [`lesson.hearFix`](cmd-lesson.md#lesson-hearfix), [`lesson.backtrack`](cmd-lesson.md#lesson-backtrack), [Counterpoint](../counterpoint.md).

## lesson.ear.pick

```text
lesson.ear.pick choice=WHOLE
```

Answers the question in the ear studio.

Table: Arguments of lesson.ear.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `choice` | whole number | Yes |  |  | The answer, counted from 0 in the order that the screen shows them. |

Needs: a question that has finished playing. Changes: the lesson, not the song.

This command has no example here. The question must play first, and that takes real time.

See also: [`lesson.ear.play`](cmd-lesson.md#lesson-ear-play).

## lesson.ear.play

```text
lesson.ear.play
```

Plays the question in the ear studio, or plays it again.

Needs: the ear studio, from `studio.open name="ear"`. Changes: what you hear, not the song.

This command has no example here. The question takes real time to play, so a script cannot run it at once.

See also: [`lesson.ear.pick`](cmd-lesson.md#lesson-ear-pick).

## lesson.form.play

```text
lesson.form.play
```

Plays the sections of the form studio in your order, or stops them.

Needs: the form studio, with at least one section. Changes: what you hear, not the song.

```spl alone
studio.open name="form"
lesson.block name="VERSE"
lesson.form.play
```

The song does not change.

See also: [`lesson.block`](cmd-lesson.md#lesson-block), [`studio.play`](cmd-studio.md#studio-play).

## lesson.hearFix

```text
lesson.hearFix
```

Plays your note in the counterpoint studio, and then a note that follows the rules. Your line stays as it is.

Needs: the counterpoint studio, from `studio.open name="fux"`. Changes: what you hear, not the song.

```spl alone
studio.open name="fux"
lesson.hearFix
```

The song does not change.

See also: [`lesson.coach`](cmd-lesson.md#lesson-coach), [`lesson.backtrack`](cmd-lesson.md#lesson-backtrack), [`course.mend`](cmd-lesson.md#course-mend).

## lesson.melody.bars

```text
lesson.melody.bars bars=WHOLE
```

Sets the length of the tune. If you make it shorter, bars 5 to 8 are kept for later.

Table: Arguments of lesson.melody.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | whole number | Yes | 4 or 8 |  | The length in bars: 4 or 8. |

Needs: the melody studio, from `studio.open name="melody"`.

```spl alone
studio.open name="melody"
lesson.melody.bars bars=8
```

```result
song.tracks[3].patterns[0].len: was 64, now 128
song.sections[0].bars: was 4, now 8
```

See also: [`lesson.melody.copy`](cmd-lesson.md#lesson-melody-copy).

## lesson.melody.bed

```text
lesson.melody.bed
```

Puts the next set of chords under the tune. The notes of the tune stay.

Needs: the melody studio, from `studio.open name="melody"`.

```spl alone
studio.open name="melody"
lesson.melody.bed
```

```result
song.tracks[1].patterns[0].notes[2].n: was 41, now 45
song.tracks[1].patterns[0].notes[3].n: was 41, now 45
song.tracks[1].patterns[0].notes[4].n: was 43, now 38
song.tracks[1].patterns[0].notes[5].n: was 43, now 38
and 13 more changes
```

See also: [`lesson.melody.minor`](cmd-lesson.md#lesson-melody-minor), [`chords`](lib-classics.md#chords).

## lesson.melody.clear

```text
lesson.melody.clear
```

Takes every note out of the tune. The chords stay.

Needs: a tune with at least one note.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.clear
```

```result
song.tracks[3].patterns[0].notes length: was 4, now 0
```

See also: [`lesson.melody.tap`](cmd-lesson.md#lesson-melody-tap), [`lesson.melody.roll`](cmd-lesson.md#lesson-melody-roll).

## lesson.melody.copy

```text
lesson.melody.copy
```

Makes the tune 8 bars long and copies bars 1 to 4 into bars 5 to 8.

Needs: a note in the first 4 bars.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.copy
```

```result
song.tracks[3].patterns[0].len: was 64, now 128
song.tracks[3].patterns[0].notes length: was 4, now 8
song.sections[0].bars: was 4, now 8
```

See also: [`lesson.melody.bars`](cmd-lesson.md#lesson-melody-bars).

## lesson.melody.length

```text
lesson.melody.length by=WHOLE
```

Makes the selected note longer or shorter by an eighth note.

Table: Arguments of lesson.melody.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: 1 is longer and -1 is shorter. |

Needs: a note, put in or selected.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.clear
lesson.melody.tap step=0 pitch=64 length=4
lesson.melody.length by=1
```

```result
song.tracks[3].patterns[0].notes[0].l: was 4, now 6
```

See also: [`lesson.melody.step`](cmd-lesson.md#lesson-melody-step), [`lesson.melody.pick`](cmd-lesson.md#lesson-melody-pick).

## lesson.melody.minor

```text
lesson.melody.minor
```

Changes the tune and its chords from major to minor on the same home note, or back.

Needs: the melody studio, from `studio.open name="melody"`.

```spl alone
studio.open name="melody"
lesson.melody.minor
```

```result
song.tracks[2].patterns[0].name: was "BED 0 MAJOR", now "BED 0 MINOR"
song.tracks[2].patterns[0].notes[0].n: was 52, now 51
song.tracks[2].patterns[0].notes[3].n: was 52, now 51
song.tracks[2].patterns[0].notes[7].n: was 57, now 56
and 13 more changes
```

See also: [`lesson.melody.bed`](cmd-lesson.md#lesson-melody-bed), [`prog.parallel`](cmd-chord.md#prog-parallel).

## lesson.melody.pick

```text
lesson.melody.pick step=WHOLE
```

Selects a note of the tune, so that you can move it or change its length.

Table: Arguments of lesson.melody.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step where the note starts, counted from 0. |

Needs: a note that starts at the step. Changes: the screen, not the song.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.clear
lesson.melody.tap step=0 pitch=64
lesson.melody.pick step=0
```

The song does not change.

See also: [`lesson.melody.step`](cmd-lesson.md#lesson-melody-step), [`lesson.melody.length`](cmd-lesson.md#lesson-melody-length).

## lesson.melody.roll

```text
lesson.melody.roll
```

Writes two to four random notes in the first bar, as a start for the tune. Each call writes different notes.

Needs: the melody studio, from `studio.open name="melody"`.

```spl alone
studio.open name="melody"
lesson.melody.roll
```

```result
song.tracks[3].patterns[0].notes length: was 0, now 4
```

See also: [`lesson.melody.tap`](cmd-lesson.md#lesson-melody-tap), [`lesson.melody.copy`](cmd-lesson.md#lesson-melody-copy), [`studio.roll`](cmd-studio.md#studio-roll).

## lesson.melody.step

```text
lesson.melody.step by=WHOLE
```

Moves the selected note up or down one step of the scale.

Table: Arguments of lesson.melody.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: 1 is up and -1 is down. |

Needs: a note, put in or selected.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.clear
lesson.melody.tap step=0 pitch=64
lesson.melody.step by=1
```

```result
song.tracks[3].patterns[0].notes[0].n: was 64, now 65
```

See also: [`lesson.melody.length`](cmd-lesson.md#lesson-melody-length), [`lesson.melody.pick`](cmd-lesson.md#lesson-melody-pick).

## lesson.melody.tap

```text
lesson.melody.tap step=WHOLE pitch=WHOLE [length=WHOLE]
```

Puts a note in the tune of the melody studio. The same place a second time takes the note out.

Table: Arguments of lesson.melody.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step where the note starts, counted from 0. There are 16 in a bar. |
| `pitch` | whole number | Yes |  |  | The key number, where 60 is middle C. |
| `length` | whole number | No |  |  | The length in steps. Without it, the note is an eighth note, which is 2 steps. |

Needs: the melody studio, from `studio.open name="melody"`.

```spl alone
studio.open name="melody"
lesson.melody.roll
lesson.melody.clear
lesson.melody.tap step=0 pitch=64
lesson.melody.tap step=4 pitch=67 length=4
```

```result
song.tracks[3].patterns[0].notes length: was 1, now 2
```

See also: [`lesson.melody.pick`](cmd-lesson.md#lesson-melody-pick), [`lesson.melody.roll`](cmd-lesson.md#lesson-melody-roll), [`lesson.melody.clear`](cmd-lesson.md#lesson-melody-clear).

## lesson.mix.set

```text
lesson.mix.set value=NUMBER
```

Sets the control that this step of the mix studio is about, such as the level of the bass.

Table: Arguments of lesson.mix.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The value of the control. A fader goes from 0 to 100. |

Needs: the mix studio, in a step with a control.

```spl alone
studio.open name="mix"
lesson.mix.set value=50
```

```result
song.tracks[0].level: was 0, now 50
```

See also: [`lesson.show`](cmd-lesson.md#lesson-show), [Mixing](../mixing.md).

## lesson.next

```text
lesson.next
```

Goes to the next step of the lesson, whether or not this one is done. After the last step, the lesson ends.

Needs: a studio that is open.

```spl alone
studio.open name="acid-line"
lesson.next
```

The song does not change.

See also: [`lesson.back`](cmd-lesson.md#lesson-back), [`lesson.step`](cmd-lesson.md#lesson-step), [`lesson.show`](cmd-lesson.md#lesson-show).

## lesson.nextLesson

```text
lesson.nextLesson
```

The next lesson of this part of Learn.

See also: [`lesson.mix.set`](cmd-lesson.md#lesson-mix-set), [`lesson.next`](cmd-lesson.md#lesson-next), [`lesson.prevLesson`](cmd-lesson.md#lesson-prevlesson), [`lesson.reset`](cmd-lesson.md#lesson-reset).

## lesson.prevLesson

```text
lesson.prevLesson
```

The lesson before this one.

See also: [`lesson.next`](cmd-lesson.md#lesson-next), [`lesson.nextLesson`](cmd-lesson.md#lesson-nextlesson), [`lesson.reset`](cmd-lesson.md#lesson-reset), [`lesson.show`](cmd-lesson.md#lesson-show).

## lesson.reset

```text
lesson.reset
```

The whole lesson again from its first step, with everything as it began.

See also: [`lesson.nextLesson`](cmd-lesson.md#lesson-nextlesson), [`lesson.prevLesson`](cmd-lesson.md#lesson-prevlesson), [`lesson.show`](cmd-lesson.md#lesson-show), [`lesson.stay`](cmd-lesson.md#lesson-stay).

## lesson.show

```text
lesson.show
```

Makes the studio do the step of the lesson once, while you watch and listen.

Needs: a step that has something to show. Changes: the song of the studio.

This command has no example here. The demonstration takes several seconds to play, so a script cannot run it at once.

See also: [`lesson.try`](cmd-lesson.md#lesson-try), [`lesson.view`](cmd-lesson.md#lesson-view).

## lesson.stay

```text
lesson.stay
```

Stay on this step, and hear it as long as you like. NEXT goes on.

See also: [`lesson.reset`](cmd-lesson.md#lesson-reset), [`lesson.show`](cmd-lesson.md#lesson-show), [`lesson.step`](cmd-lesson.md#lesson-step), [`lesson.try`](cmd-lesson.md#lesson-try).

## lesson.step

```text
lesson.step step=WHOLE
```

Goes to one step of the lesson.

Table: Arguments of lesson.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step of the lesson, counted from 0. |

Needs: a lesson that has the step.

```spl alone
studio.open name="acid-line"
lesson.step step=2
```

The song does not change.

See also: [`lesson.next`](cmd-lesson.md#lesson-next), [`lesson.back`](cmd-lesson.md#lesson-back).

## lesson.try

```text
lesson.try
```

Ends the demonstration, so that you can try the step yourself.

Needs: a step that the studio is showing you. Changes: the lesson, not the song.

This command has no example here. A studio that opens from a script starts with your turn, so there is nothing to end.

See also: [`lesson.show`](cmd-lesson.md#lesson-show), [`lesson.next`](cmd-lesson.md#lesson-next).

## lesson.view

```text
lesson.view
```

Shows the lesson of the studio or hides it. The studio stays as it is.

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
studio.open name="acid-line"
lesson.view
```

The song does not change.

See also: [`lesson.show`](cmd-lesson.md#lesson-show), [`lesson.step`](cmd-lesson.md#lesson-step).

## voices.enter

```text
voices.enter voice=TEXT [at=NUMBER] [by=WHOLE]
```

Says where a voice comes in.

Table: Arguments of voices.enter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | string | Yes |  |  | The name of the voice, as it stands beside the picture. |
| `at` | number | No |  |  | The step it comes in at, counted from 0. Without it, the place that is heard now. |
| `by` | whole number | No |  |  | How many beats later than now. A number below 0 brings it in sooner. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.hear

```text
voices.hear voice=TEXT [alone=TRUE]
```

Lets a voice be heard or leaves it out.

Table: Arguments of voices.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | string | Yes |  |  | The name of the voice, as it stands beside the picture. |
| `alone` | true or false | No |  |  | With `true`, only this voice is heard. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.keep

```text
voices.keep
```

Puts the voices that you made in the song that you came from.

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.move

```text
voices.move voice=TEXT by=WHOLE
```

Moves a whole voice along the scale.

Table: Arguments of voices.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | string | Yes |  |  | The name of the voice, as it stands beside the picture. |
| `by` | whole number | Yes |  |  | How many notes of the scale. A number below 0 moves it down. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.sing

```text
voices.sing [on=TRUE] [at=NUMBER]
```

Sings the next note of your voice, or stops it. The lesson measures how early or late the note began.

Table: Arguments of voices.sing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | `false` ends the note. Without it, the note begins. |
| `at` | number | No |  |  | The place of the note in steps. Without it, the place that is heard now. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.tune

```text
voices.tune voice=TEXT value=WHOLE
```

Tunes a voice up or down.

Table: Arguments of voices.tune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | string | Yes |  |  | The name of the voice, as it stands beside the picture. |
| `value` | whole number | Yes |  |  | The tuning in cents, which are hundredths of a half step. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.use

```text
voices.use id=TEXT
```

Changes the lesson to another piece.

Table: Arguments of voices.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The name of the example on the shelf. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## voices.write

```text
voices.write voice=TEXT place=WHOLE [note=WHOLE]
```

Gives a voice a note at one place.

Table: Arguments of voices.write

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | string | Yes |  |  | The name of the voice, as it stands beside the picture. |
| `place` | whole number | Yes |  |  | The place, counted from 0. |
| `note` | whole number | No |  |  | The key number, where 60 is middle C. Without it, the voice rests there. |

Needs: an open lesson about voices.

This command has no example here. It works only inside a lesson about voices, which needs the screen.

See also: [Music of the world](../theory.md).

## Related topics

- [Counterpoint](../counterpoint.md)
- [Follow along: Acid house](../play-acid.md)
- [Follow along: Minuet](../play-minuet.md)
- [A first song](../first-song.md)
