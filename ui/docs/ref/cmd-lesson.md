# Lesson commands

<!-- reference -->

The program teaches with courses. A course teaches a subject in phases, each with an example, a task and a check.

The courses are `"counterpoint"`, `"harmony"`, `"bass"` and `"drums"`.

A course starts a new song for its examples and tasks. The counterpoint course has 9 phases. Most of its phases have several **cantus** melodies: a cantus is a fixed tune on the cello, and you write a second line for the oboe against it. The course remembers your place, and `course.resume` goes back there.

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

Needs: the counterpoint studio, from `room.open name="fux"`.

```spl alone
room.open name="fux"
course.place step=0 pitch=69
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 1
```

See also: [`room.open`](cmd-room.md#room-open), [`course.check`](cmd-lesson.md#course-check), [Counterpoint](../counterpoint.md).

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
