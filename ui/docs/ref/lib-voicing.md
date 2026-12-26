# The voicing library

<!-- reference -->

The `voicing` library makes the steps of a lesson about voices. Each function returns one step, or changes what a step starts from.

```text
use "voicing"
```

A lesson is a room with the surface `"voices"` and a list of these steps. An example from the shelf of [the music of the world](../theory.md) goes round, with a line for each voice. A voice has the name of its part. Places are counted in steps, sixteen to a bar.

Table: Functions of voicing

| Function | What it does |
| --- | --- |
| [`listening`](#listening) | Asks the learner to listen for a time, and then to press Next. |
| [`leaving_only`](#leaving-only) | Asks the learner to hear certain voices and no others. |
| [`singing`](#singing) | Asks the learner to sing a voice on the pad. |
| [`holding`](#holding) | Asks the learner to hold the note of a voice. |
| [`entering`](#entering) | Asks the learner to say where voices come in. |
| [`shifting`](#shifting) | Asks the learner to move a whole voice along the scale. |
| [`writing`](#writing) | Asks the learner to write the notes of a voice, a place at a time. |
| [`opposing`](#opposing) | Asks the learner to write a voice that goes up where another goes down, and down where it goes up. |
| [`rubbing`](#rubbing) | Asks the learner to write a voice that stands a second from another. |
| [`tuning_to`](#tuning-to) | Asks the learner to tune one voice against another. |
| [`choosing`](#choosing) | Asks the learner to change to another piece. |
| [`hurrying`](#hurrying) | Asks for a faster tempo. |
| [`composing`](#composing) | Asks the learner to change the piece in their own way. |
| [`taking`](#taking) | Makes the last step of a lesson, which puts the learner's voices in their song. |
| [`from_piece`](#from-piece) | Says which piece a step starts from. |
| [`with_voices`](#with-voices) | Says which voices are heard as a step starts. |
| [`with_lines`](#with-lines) | Gives voices other notes as a step starts. |
| [`with_moves`](#with-moves) | Moves voices along the scale as a step starts. |
| [`with_entries`](#with-entries) | Lets voices come in later as a step starts. |
| [`with_cents`](#with-cents) | Tunes voices as a step starts. |
| [`at_speed`](#at-speed) | Sets the tempo as a step starts. |
| [`with_distances`](#with-distances) | Shows how far apart two voices are at each place. |
| [`in_places`](#in-places) | Sets how long one place of the picture is where notes are written. |
| [`in_rounds`](#in-rounds) | Says that the piece repeats, so a note written in one round is written in all of them. |
| [`as_round`](#as-round) | Makes all the voices sing one tune, so what is written in one voice is written in all. |
| [`on_notes`](#on-notes) | Sets which notes a voice may move on. |

## listening

```text
listening(goal, ask, secs, recap)
```

Asks the learner to listen for a time, and then to press Next.

Table: Parameters of listening

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `secs` | number | How many seconds. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = listening("Two voices", "Listen.", 8, "They move together.")
say one.goal
```

```result
Two voices
```

## leaving_only

```text
leaving_only(goal, ask, voices, recap)
```

Asks the learner to hear certain voices and no others.

Table: Parameters of leaving_only

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voices` | list | The names of the voices. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = leaving_only("One alone", "Hear only the chant.", ["CHANT"], "That is the tune.")
say one.goal
```

```result
One alone
```

## singing

```text
singing(goal, ask, voice, n, recap)
```

Asks the learner to sing a voice on the pad. The pad sounds the voice's own notes, and the lesson counts the ones that start in time.

Table: Parameters of singing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voice` | string | The name of the voice. |
| `n` | number | How many notes. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = singing("Sing it", "Tap each note.", "SECOND VOICE", 6, "You sang below the chant.")
say one.goal
```

```result
Sing it
```

## holding

```text
holding(goal, ask, voice, secs, recap)
```

Asks the learner to hold the note of a voice.

Table: Parameters of holding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voice` | string | The name of the voice. |
| `secs` | number | How many seconds, counted while the music plays. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = holding("One note stays", "Hold the pad.", "DRONE", 8, "That is a drone.")
say one.goal
```

```result
One note stays
```

## entering

```text
entering(goal, ask, where, recap)
```

Asks the learner to say where voices come in. A press on the pad goes to the nearest beat.

Table: Parameters of entering

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `where` | map | The name of each voice and the step it comes in at. A bar has 16 steps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = entering("The second comes in", "Press at bar 3.", {SECOND: 32}, "That is a round.")
say one.goal
```

```result
The second comes in
```

## shifting

```text
shifting(goal, ask, voice, by, recap)
```

Asks the learner to move a whole voice along the scale.

Table: Parameters of shifting

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voice` | string | The name of the voice. |
| `by` | number | How many notes of the scale. A number under 0 goes down. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = shifting("A fifth", "Move it one note lower.", "SECOND VOICE", -1, "Now they are a fifth apart.")
say one.goal
```

```result
A fifth
```

## writing

```text
writing(goal, ask, voice, text, recap)
```

Asks the learner to write the notes of a voice, a place at a time.

Table: Parameters of writing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voice` | string | The name of the voice. |
| `text` | string | The notes, as a part of an example has them: `c4@8 d4@8 -@16`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = writing("The end", "Write C, then D.", "BASS", "c3@8 d3@8", "It goes home.")
say one.goal
```

```result
The end
```

## opposing

```text
opposing(goal, ask, a, b, n, answer, recap)
```

Asks the learner to write a voice that goes up where another goes down, and down where it goes up.

Table: Parameters of opposing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `a` | string | The voice that stays as it is. |
| `b` | string | The voice to write. |
| `n` | number | How many moves against the other. |
| `answer` | string | One way to do it, for Show me. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = opposing("Make it answer", "Give it two moves the other way.", "UPPER", "LOWER", 2, "c4@8 d4@8 c4@8", "They mirror each other.")
say one.goal
```

```result
Make it answer
```

## rubbing

```text
rubbing(goal, ask, a, b, n, answer, recap)
```

Asks the learner to write a voice that stands a second from another.

Table: Parameters of rubbing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `a` | string | The voice that stays as it is. |
| `b` | string | The voice to write. |
| `n` | number | In how many places. |
| `answer` | string | One way to do it, for Show me. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = rubbing("Closer", "Bring it to B.", "HELD", "LEAD", 1, "b4@8 a4@8", "They rub.")
say one.goal
```

```result
Closer
```

## tuning_to

```text
tuning_to(goal, ask, voice, other, ratio, lo, hi, recap)
```

Asks the learner to tune one voice against another. The lesson says how many times a second the two beat.

Table: Parameters of tuning_to

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voice` | string | The voice to tune. |
| `other` | string | The voice to tune it to. |
| `ratio` | list | How fast the first vibrates for the second: `[2, 1]` is an octave above. |
| `lo` | number | The lowest tuning that is right, in cents. |
| `hi` | number | The highest. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = tuning_to("Tune it", "Stop the beating.", "LOW", "HIGH", [1, 2], -4, 4, "A true octave.")
say one.goal
```

```result
Tune it
```

## choosing

```text
choosing(goal, ask, among, piece, recap)
```

Asks the learner to change to another piece.

Table: Parameters of choosing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The pieces to choose from, by their names on the shelf. |
| `piece` | string | The one to choose. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = choosing("The other one", "Choose the organum that meets.", ["harmony/europe/parallel-organum", "harmony/europe/meeting-organum"], "harmony/europe/meeting-organum", "It starts on one note.")
say one.goal
```

```result
The other one
```

## hurrying

```text
hurrying(goal, ask, bpm, to, recap)
```

Asks for a faster tempo.

Table: Parameters of hurrying

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `bpm` | number | The tempo to go over, in beats a minute. |
| `to` | number | The tempo that Show me takes. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = hurrying("Faster", "Go over 120.", 120, 140, "Now it runs.")
say one.goal
```

```result
Faster
```

## composing

```text
composing(goal, ask, voices, n, recap)
```

Asks the learner to change the piece in their own way.

Table: Parameters of composing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `voices` | list | The voices that may be changed. |
| `n` | number | How many places. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = composing("Yours", "Change three places.", ["LOW"], 3, "Two versions of one tune.")
say one.goal
```

```result
Yours
```

## taking

```text
taking(ask, recap)
```

Makes the last step of a lesson, which puts the learner's voices in their song.

Table: Parameters of taking

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "voicing"
let one = taking("Add it to your song.", "Two voices are yours.")
say one.goal
```

```result
Take it with you
```

## from_piece

```text
from_piece(s, piece)
```

Says which piece a step starts from.

Table: Parameters of from_piece

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `piece` | string or map | The name of an example on the shelf, or a record of an example written in the lesson. |

Returns: the step.

```spl alone
use "voicing"
let one = from_piece(listening("Two voices", "Listen.", 8, "They move together."), "harmony/europe/parallel-organum")
say one.set.use
```

```result
harmony/europe/parallel-organum
```

## with_voices

```text
with_voices(s, voices)
```

Says which voices are heard as a step starts.

Table: Parameters of with_voices

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `voices` | list | The names of the voices. An empty list brings back all of them. |

Returns: the step.

```spl alone
use "voicing"
let one = with_voices(listening("Two voices", "Listen.", 8, "They move together."), ["CHANT"])
say one.set.hear
```

```result
["CHANT"]
```

## with_lines

```text
with_lines(s, lines)
```

Gives voices other notes as a step starts.

Table: Parameters of with_lines

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `lines` | map | The name of each voice and its notes. |

Returns: the step.

```spl alone
use "voicing"
let one = with_lines(listening("Two voices", "Listen.", 8, "They move together."), {BASS: "c3@16"})
say one.set.write
```

```result
{BASS: "c3@16"}
```

## with_moves

```text
with_moves(s, moves)
```

Moves voices along the scale as a step starts.

Table: Parameters of with_moves

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `moves` | map | The name of each voice and how many notes it moves. |

Returns: the step.

```spl alone
use "voicing"
let one = with_moves(listening("Two voices", "Listen.", 8, "They move together."), {BASS: 4})
say one.set.move
```

```result
{BASS: 4}
```

## with_entries

```text
with_entries(s, where)
```

Lets voices come in later as a step starts.

Table: Parameters of with_entries

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `where` | map | The name of each voice and the step it comes in at. |

Returns: the step.

```spl alone
use "voicing"
let one = with_entries(listening("Two voices", "Listen.", 8, "They move together."), {SECOND: 32})
say one.set.enter
```

```result
{SECOND: 32}
```

## with_cents

```text
with_cents(s, cents)
```

Tunes voices as a step starts.

Table: Parameters of with_cents

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `cents` | map | The name of each voice and its tuning in cents. |

Returns: the step.

```spl alone
use "voicing"
let one = with_cents(listening("Two voices", "Listen.", 8, "They move together."), {BASS: 20})
say one.set.cents
```

```result
{BASS: 20}
```

## at_speed

```text
at_speed(s, bpm)
```

Sets the tempo as a step starts.

Table: Parameters of at_speed

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `bpm` | number | Beats a minute. |

Returns: the step.

```spl alone
use "voicing"
let one = at_speed(listening("Two voices", "Listen.", 8, "They move together."), 60)
say one.set.bpm
```

```result
60
```

## with_distances

```text
with_distances(s, a, b)
```

Shows how far apart two voices are at each place. 1 is the same note, 5 a fifth and 8 an octave.

Table: Parameters of with_distances

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `a` | string | The first voice. |
| `b` | string | The second voice. |

Returns: the step.

```spl alone
use "voicing"
let one = with_distances(listening("Two voices", "Listen.", 8, "They move together."), "CHANT", "SECOND VOICE")
say one.ties
```

```result
["CHANT", "SECOND VOICE"]
```

## in_places

```text
in_places(s, size)
```

Sets how long one place of the picture is where notes are written.

Table: Parameters of in_places

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `size` | number | The length in steps. Without this it is 8. |

Returns: the step.

```spl alone
use "voicing"
let one = in_places(listening("Two voices", "Listen.", 8, "They move together."), 4)
say one.slot
```

```result
4
```

## in_rounds

```text
in_rounds(s, size)
```

Says that the piece repeats, so a note written in one round is written in all of them.

Table: Parameters of in_rounds

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `size` | number | The length of a round in steps. |

Returns: the step.

```spl alone
use "voicing"
let one = in_rounds(listening("Two voices", "Listen.", 8, "They move together."), 16)
say one.span
```

```result
16
```

## as_round

```text
as_round(s)
```

Makes all the voices sing one tune, so what is written in one voice is written in all.

Table: Parameters of as_round

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: the step.

```spl alone
use "voicing"
let one = as_round(listening("Two voices", "Listen.", 8, "They move together."))
say one.canon
```

```result
true
```

## on_notes

```text
on_notes(s, scale)
```

Sets which notes a voice may move on.

Table: Parameters of on_notes

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `scale` | list | The notes, as half steps above C. |

Returns: the step.

```spl alone
use "voicing"
let one = on_notes(listening("Two voices", "Listen.", 8, "They move together."), [0, 2, 4, 7, 9])
say one.scale
```

```result
[0, 2, 4, 7, 9]
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
