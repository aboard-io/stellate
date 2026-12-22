# The course library

<!-- reference -->

The `course` library holds the words that a course for THE CONSOLE is written in: phases, cards, examples, tasks and checks. Run whole, a course script writes the examples and the model answers into the song and says its texts.

```text
use "course"
```

It brings in [`pitch`](lib-pitch.md), [`notes`](lib-notes.md), and their functions work too.

Run by itself, as on this page, each of these functions says its text or returns what it was given. The console gives them their full meaning when a learner takes the course.

Table: Functions of course

| Function | What it does |
| --- | --- |
| [`course`](#course) | Gives the course its title and says it. |
| [`voices`](#voices) | Names the four tracks that the course writes on. |
| [`phase`](#phase) | Starts a phase of the course and says its title after two dashes. |
| [`card`](#card) | Shows the learner a card of text. |
| [`cue`](#cue) | Shows a short remark while an example plays. |
| [`guide`](#guide) | Asks the learner to copy a line, a segment at a time. |
| [`example`](#example) | Marks what was written last on the example tracks as an example to play and check. |
| [`mistake`](#mistake) | Marks what was written last on the example tracks as an example with a mistake in it. |
| [`task`](#task) | Gives the learner something to write. |
| [`cantus`](#cantus) | Gives the line that the learner writes against, with a model answer. |
| [`answer`](#answer) | Marks the lines after it, up to `check`, as the model answer. |
| [`check`](#check) | Checks what the learner wrote against the rules of the phase. |
| [`voice`](#voice) | Writes a line of notes on a track, in place of the pattern it shows. |
| [`silence`](#silence) | Empties the pattern that a track shows and makes it 64 steps long. |

## course

```text
course(title)
```

Gives the course its title and says it.

Table: Parameters of course

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | The title. |

Returns: `none`.

```spl alone
use "course"
course("BASS LINES")
phase("THE ROOT")
card("Listen for the note that gives each chord its name.")
```

```result
BASS LINES
-- THE ROOT
Listen for the note that gives each chord its name.
```

See also: [`phase`](lib-course.md#phase), [`lesson`](lib-lesson.md#lesson).

## voices

```text
voices(cantus, line, excantus, exline)
```

Names the four tracks that the course writes on.

Table: Parameters of voices

| Parameter | Type | Description |
| --- | --- | --- |
| `cantus` | number | The track of the given line, counted from 0. |
| `line` | number | The track of the line that the learner writes. |
| `excantus` | number | The track of the given line in the examples. |
| `exline` | number | The track of the other line in the examples. |

Returns: the four numbers as a list.

```spl alone
use "course"
say voices(2, 1, 3, 5)
```

```result
[2, 1, 3, 5]
```

See also: [`voice`](lib-course.md#voice), [`cantus`](lib-course.md#cantus).

## phase

```text
phase(title)
```

Starts a phase of the course and says its title after two dashes.

Table: Parameters of phase

| Parameter | Type | Description |
| --- | --- | --- |
| `title` | string | What the phase is about. |

Returns: `none`.

```spl alone
use "course"
phase("NOTE AGAINST NOTE")
card("Each note of the melody gets one note above it.")
```

```result
-- NOTE AGAINST NOTE
Each note of the melody gets one note above it.
```

See also: [`course`](lib-course.md#course), [`card`](lib-course.md#card).

## card

```text
card(text)
```

Shows the learner a card of text.

Table: Parameters of card

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The text. |

Returns: `none`.

```spl alone
use "course"
card("C is the root of C major. A is the root of A minor.")
```

```result
C is the root of C major. A is the root of A minor.
```

See also: [`cue`](lib-course.md#cue), [`task`](lib-course.md#task).

## cue

```text
cue(text)
```

Shows a short remark while an example plays.

Table: Parameters of cue

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The text. |

Returns: `none`.

```spl alone
use "course"
cue("The two lines move apart here.")
```

```result
The two lines move apart here.
```

See also: [`card`](lib-course.md#card), [`example`](lib-course.md#example).

## guide

```text
guide(prompt, segments, duration)
```

Asks the learner to copy a line, a segment at a time.

Table: Parameters of guide

| Parameter | Type | Description |
| --- | --- | --- |
| `prompt` | string | What the learner has to do. |
| `segments` | number | How many segments the line has. |
| `duration` | number | The length of a segment in steps. |

Returns: `none`. In a script that runs whole it says the prompt.

```spl alone
use "course"
guide("Hold each root for 16 steps. Start near A1.", 4, 16)
```

```result
Hold each root for 16 steps. Start near A1.
```

See also: [`task`](lib-course.md#task), [`check`](lib-course.md#check).

## example

```text
example(species)
```

Marks what was written last on the example tracks as an example to play and check.

Table: Parameters of example

| Parameter | Type | Description |
| --- | --- | --- |
| `species` | number | The species of counterpoint: 1 note against note, 2 two notes against one, 3 four against one, 4 tied notes, 5 all of them. Other courses give the name of their own check. |

Returns: `species`.

```spl alone
use "course"
voice(5, "c5 b4 c5", 16)
say example(1)
```

```result
1
```

See also: [`mistake`](lib-course.md#mistake), [`voice`](lib-course.md#voice).

## mistake

```text
mistake(species)
```

Marks what was written last on the example tracks as an example with a mistake in it.

Table: Parameters of mistake

| Parameter | Type | Description |
| --- | --- | --- |
| `species` | number | The species of counterpoint: 1 note against note, 2 two notes against one, 3 four against one, 4 tied notes, 5 all of them. Other courses give the name of their own check. |

Returns: `species`.

```spl alone
use "course"
voice(3, "c4 d4", 16)
voice(5, "g4 a4", 16)
say mistake(1)
```

```result
1
```

See also: [`example`](lib-course.md#example), [`check`](lib-course.md#check).

## task

```text
task(text)
```

Gives the learner something to write.

Table: Parameters of task

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | The task. |

Returns: `none`. In a script that runs whole it says the text after `TASK:`.

```spl alone
use "course"
task("Write a line above the cantus. End on C.")
```

```result
TASK: Write a line above the cantus. End on C.
```

See also: [`guide`](lib-course.md#guide), [`answer`](lib-course.md#answer), [`check`](lib-course.md#check).

## cantus

```text
cantus(given, model, mend)
```

Gives the line that the learner writes against, with a model answer.

Table: Parameters of cantus

| Parameter | Type | Description |
| --- | --- | --- |
| `given` | string | The given line, as `voice` reads it. |
| `model` | string | The model answer to it. |
| `mend` | string | A line with a mistake to repair, or an empty string. |

Returns: `given`.

```spl alone
use "course"
let line = cantus("c4 d4 e4 d4 c4", "c5 b4 c5 b4 c5", "")
voice(2, line, 16)
```

```result
song.tracks[2].patterns[0].len: was 16, now 64
song.tracks[2].patterns[0].notes length: was 0, now 5
```

See also: [`voice`](lib-course.md#voice), [`answer`](lib-course.md#answer).

## answer

```text
answer()
```

Marks the lines after it, up to `check`, as the model answer.

Returns: `none`.

```spl alone
use "course"
task("Write the root of each chord.")
say answer()
voice(1, "c2 f2 g2 c2", 16)
say check("bass:roots")
```

```result
TASK: Write the root of each chord.
none
bass:roots
```

See also: [`check`](lib-course.md#check), [`cantus`](lib-course.md#cantus).

## check

```text
check(species)
```

Checks what the learner wrote against the rules of the phase.

Table: Parameters of check

| Parameter | Type | Description |
| --- | --- | --- |
| `species` | number | The species of counterpoint: 1 note against note, 2 two notes against one, 3 four against one, 4 tied notes, 5 all of them. Other courses give the name of their own check. |

Returns: `species`. In a script that runs whole nothing is checked.

```spl alone
use "course"
task("Write a line above the cantus.")
say check(1)
```

```result
TASK: Write a line above the cantus.
1
```

See also: [`answer`](lib-course.md#answer), [`mistake`](lib-course.md#mistake).

## voice

```text
voice(t, text, unit)
```

Writes a line of notes on a track, in place of the pattern it shows. The pattern becomes 64 steps long.

Table: Parameters of voice

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `text` | string | Note names with spaces between them. A `~` is a rest, `/2` halves a note, and `@2` makes it twice as long. An empty string empties the pattern. |
| `unit` | number | The length of a plain note in steps, 16 for a whole bar of 4/4. |

Returns: `none`.

Errors: track.select REFUSED for a track that is not there.

```spl alone
use "course"
voice(2, "c5 d5 e5/2 ~/2 c5@2", 16)
for note in song.tracks[2].patterns[0].notes
  say [note.s, note.n, note.l]
end
```

```result
[0, 72, 16]
[16, 74, 16]
[32, 76, 8]
[48, 72, 32]
```

See also: [`silence`](lib-course.md#silence), [`cantus`](lib-course.md#cantus), [`note_rows`](lib-notes.md#note-rows).

## silence

```text
silence(t)
```

Empties the pattern that a track shows and makes it 64 steps long.

Table: Parameters of silence

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |

Returns: `none`.

```spl alone
use "course"
voice(2, "c5 d5", 16)
silence(2)
say len(song.tracks[2].patterns[0].notes)
```

```result
0
```

See also: [`voice`](lib-course.md#voice), [`pattern.clear`](cmd-pattern.md#pattern-clear).

## Related topics

- [Counterpoint](../counterpoint.md)
- [How the REPL thinks](../repl.md)
- [SPL, a tour](../spl.md)
