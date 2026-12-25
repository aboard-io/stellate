# The changes library

<!-- reference -->

The `changes` library makes the steps of a chord lesson. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "changes"
```

A lesson is a room with the surface `"changes"` and a list of these steps. A few chords go round, each in a place, and places are counted from 1. A chord is a numeral counted from the major scale on the home note: `I`, `iv`, `V7`, `ii7`, `Imaj7`, `bVI`. Small letters are minor. A `b` in front means one key lower.

Table: Functions of changes

| Function | What it does |
| --- | --- |
| [`finding`](#finding) | Asks for the places where a chord is, by ear. |
| [`arriving`](#arriving) | Asks for taps as the music comes to some places. |
| [`keeping_time`](#keeping-time) | Asks for steady taps, one every so many steps. |
| [`filling`](#filling) | Asks for chords in their places, from a few to choose from. |
| [`sliding`](#sliding) | Asks the learner to move whole chords up and down. |
| [`bending`](#bending) | Asks the learner to move the notes of one chord, a key at a time. |
| [`growing`](#growing) | Works as `bending` does, and lets the learner add a note on top. |
| [`playing`](#playing) | Asks for a number of notes over the chords. |
| [`of_these`](#of-these) | Makes a step made by `playing` count only some of its notes. |
| [`landing`](#landing) | Asks for notes over the chords where they belong. |
| [`choosing`](#choosing) | Lets the learner hear two or more ways and choose one. |
| [`way`](#way) | Makes one way for `choosing`. |
| [`way_in`](#way-in) | Makes one way for `choosing`, from another home note. |
| [`way_of_partials`](#way-of-partials) | Makes one way for `choosing` from the partials of a low note. |
| [`moving`](#moving) | Asks the learner to move all the chords to another home note. |
| [`fingers`](#fingers) | Asks for the rhythm of a guitarist's fingers over two bars. |
| [`stacking`](#stacking) | Asks the learner to add partials of a low note and take them out. |
| [`making`](#making) | Leaves the chords to the learner. |
| [`keeping`](#keeping) | Makes the last step, which puts the learner's chords in the song. |
| [`in_key`](#in-key) | Makes a step start from another home note. |
| [`in_manner`](#in-manner) | Makes a step play its chords in another manner. |
| [`at_tempo`](#at-tempo) | Makes a step start at a tempo. |
| [`from_chords`](#from-chords) | Gives a step the chords it starts from. |
| [`lasting`](#lasting) | Sets how long each chord of a step lasts. |
| [`with_tune`](#with-tune) | Adds a tune over the chords of a step. |
| [`with_keys`](#with-keys) | Shows the sounding chord on the keys of a piano. |
| [`named`](#named) | Shows the names of the chords in a step. |
| [`unnamed`](#unnamed) | Hides the names of the chords in a step. |

## finding

```text
finding(goal, ask, chords, at, recap)
```

Asks for the places where a chord is, by ear. The names are hidden until they are found.

Table: Parameters of finding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `at` | list | The places to press, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V.")
say one.goal
```

```result
Hear it leave
```

## arriving

```text
arriving(goal, ask, chords, at, n, recap)
```

Asks for taps as the music comes to some places.

Table: Parameters of arriving

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `at` | list | The places to tap at, counted from 1. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = arriving("Come home", "Tap as home comes.", ["I", "V"], [1], 4, "That is home.")
say one.goal
```

```result
Come home
```

## keeping_time

```text
keeping_time(goal, ask, chords, every, n, recap)
```

Asks for steady taps, one every so many steps.

Table: Parameters of keeping_time

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `every` | number | How many steps from tap to tap. A bar has 16. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = keeping_time("The thumb", "Tap with the bass.", ["I", "V7"], 8, 8, "Twice a bar.")
say one.goal
```

```result
The thumb
```

## filling

```text
filling(goal, ask, chords, choices, want, recap)
```

Asks for chords in their places, from a few to choose from.

Table: Parameters of filling

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `choices` | list | The chords to choose from. |
| `want` | list | What the places hold when the step is done. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = filling("Bring it home", "Put home in the last place.", ["I", "V", ""], ["I", "V"], ["I", "V", "I"], "V, then I.")
say one.goal
```

```result
Bring it home
```

## sliding

```text
sliding(goal, ask, chords, by, want, recap)
```

Asks the learner to move whole chords up and down.

Table: Parameters of sliding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `by` | string | `"scale"` for a step of the key's own notes, `"keys"` for one key with the shape kept. |
| `want` | list | What the places hold when the step is done. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = sliding("Slide", "Move the second chord up two keys.", ["I", "I"], "keys", ["I", "II"], "The shape stayed.")
say one.goal
```

```result
Slide
```

## bending

```text
bending(goal, ask, chords, at, want, recap)
```

Asks the learner to move the notes of one chord, a key at a time.

Table: Parameters of bending

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `at` | number | The place of the chord, counted from 1. |
| `want` | string | The notes it ends with, such as `"C Eb G"`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = bending("One key lower", "Lower the middle note.", ["I"], 1, "C Eb G", "Now it is minor.")
say one.goal
```

```result
One key lower
```

## growing

```text
growing(goal, ask, chords, at, want, recap)
```

Works as `bending` does, and lets the learner add a note on top.

Table: Parameters of growing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `at` | number | The place of the chord, counted from 1. |
| `want` | string | The notes it ends with, such as `"G B D F"`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = growing("Add the seventh", "Add a note, and lower it to F.", ["V"], 1, "G B D F", "That is V7.")
say one.goal
```

```result
Add the seventh
```

## playing

```text
playing(goal, ask, chords, row, n, kinds, recap)
```

Asks for a number of notes over the chords.

Table: Parameters of playing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `row` | list | The names of the notes to play on. |
| `n` | number | How many notes. |
| `kinds` | number | How many of them have to differ. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = playing("Play along", "Play eight notes.", ["i7"], ["D", "F", "G", "A", "C"], 8, 3, "All of them fit.")
say one.goal
```

```result
Play along
```

## of_these

```text
of_these(s, names)
```

Makes a step made by `playing` count only some of its notes.

Table: Parameters of of_these

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `names` | list | The names of the notes that count. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = of_these(playing("The bright note", "Play B four times.", ["i7"], ["A", "B", "C"], 4, 1, "That is the sixth."), ["B"])
say one.goal
```

```result
The bright note
```

## landing

```text
landing(goal, ask, chords, row, pairs, n, recap)
```

Asks for notes over the chords where they belong.

Table: Parameters of landing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `row` | list | The names of the notes to play on. |
| `pairs` | list | Lists of a note and the place it belongs to, such as `["F", 2]`. |
| `n` | number | How many notes. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = landing("Let it fall", "Play F over V7, then E.", ["V7", "I"], ["E", "F"], [["F", 1], ["E", 2]], 4, "F falls to E.")
say one.goal
```

```result
Let it fall
```

## choosing

```text
choosing(goal, ask, ways, answer, recap)
```

Lets the learner hear two or more ways and choose one.

Table: Parameters of choosing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `ways` | list | The ways to hear it, each made by `way`, `way_in` or `way_of_partials`. |
| `answer` | number | The right one, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = choosing("Finished, or not", "Choose the finished one.", [way("First", ["V", "I"]), way("Second", ["I", "V"])], 1, "It came home.")
say one.goal
```

```result
Finished, or not
```

## way

```text
way(name, chords)
```

Makes one way for `choosing`.

Table: Parameters of way

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | What its button says. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |

Returns: a way for the list `ways` of `choosing`.

```spl alone
use "changes"
let one = way("First", ["I", "V"])
say one.name
```

```result
First
```

## way_in

```text
way_in(name, key, chords)
```

Makes one way for `choosing`, from another home note.

Table: Parameters of way_in

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | What its button says. |
| `key` | string | The home note, such as `"A"`. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |

Returns: a way for the list `ways` of `choosing`.

```spl alone
use "changes"
let one = way_in("First", "A", ["i", "iv"])
say one.name
```

```result
First
```

## way_of_partials

```text
way_of_partials(name, partials, exact)
```

Makes one way for `choosing` from the partials of a low note.

Table: Parameters of way_of_partials

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | What its button says. |
| `partials` | list | The numbers of the partials. |
| `exact` | boolean | True for the partials as they are, false for the nearest keys of a piano. |

Returns: a way for the list `ways` of `choosing`.

```spl alone
use "changes"
let one = way_of_partials("First", [1, 2, 3], true)
say one.name
```

```result
First
```

## moving

```text
moving(goal, ask, chords, homes, to, recap)
```

Asks the learner to move all the chords to another home note.

Table: Parameters of moving

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `homes` | list | The home notes to choose from. |
| `to` | string | The home note that ends the step. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = moving("Home can move", "Press G.", ["I", "V"], ["C", "G"], "G", "The pull did not change.")
say one.goal
```

```result
Home can move
```

## fingers

```text
fingers(goal, ask, chords, from, at, recap)
```

Asks for the rhythm of a guitarist's fingers over two bars. The room has the manner `"bossa"`.

Table: Parameters of fingers

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |
| `from` | list | The eighths they play on at first, counted from 1 to 16. |
| `at` | list | The eighths they play on when the step is done. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = fingers("The fingers", "Move them off the beat.", ["Imaj7", "V7"], [1, 5], [1, 4, 7], "They lean on the thumb.")
say one.goal
```

```result
The fingers
```

## stacking

```text
stacking(goal, ask, from, want, recap)
```

Asks the learner to add partials of a low note and take them out.

Table: Parameters of stacking

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `from` | list | The numbers of the partials that sound at first. |
| `want` | list | The numbers of the partials that sound when the step is done. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = stacking("Open up a note", "Add 2 and 3.", [1], [1, 2, 3], "They were inside it.")
say one.goal
```

```result
Open up a note
```

## making

```text
making(goal, ask, choices, n, ends, recap)
```

Leaves the chords to the learner.

Table: Parameters of making

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `choices` | list | The chords to choose from. |
| `n` | number | How many places have to change. |
| `ends` | list | The chords it may end on. An empty list takes any. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = making("Your own", "Change two places.", ["I", "V"], 2, ["I"], "That is yours.")
say one.goal
```

```result
Your own
```

## keeping

```text
keeping(ask, recap)
```

Makes the last step, which puts the learner's chords in the song.

Table: Parameters of keeping

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = keeping("Add your chords to your song.", "Home and away.")
say one.goal
```

```result
Take it with you
```

## in_key

```text
in_key(s, key)
```

Makes a step start from another home note.

Table: Parameters of in_key

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `key` | string | The home note, such as `"Eb"`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = in_key(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."), "G")
say one.goal
```

```result
Hear it leave
```

## in_manner

```text
in_manner(s, manner)
```

Makes a step play its chords in another manner.

Table: Parameters of in_manner

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `manner` | string | `"held"`, `"broken"`, `"song"`, `"walk"`, `"blues"`, `"vamp"`, `"bossa"` or `"still"`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = in_manner(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."), "walk")
say one.goal
```

```result
Hear it leave
```

## at_tempo

```text
at_tempo(s, bpm)
```

Makes a step start at a tempo.

Table: Parameters of at_tempo

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `bpm` | number | The tempo in beats a minute. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = at_tempo(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."), 90)
say one.goal
```

```result
Hear it leave
```

## from_chords

```text
from_chords(s, chords)
```

Gives a step the chords it starts from.

Table: Parameters of from_chords

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `chords` | list | The chords, one for each place, such as `["I", "IV", "V", "I"]`. An empty string is an empty place. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = from_chords(making("Your own", "Change a place.", ["I", "V"], 1, [], "That is yours."), ["I", "I"])
say one.goal
```

```result
Your own
```

## lasting

```text
lasting(s, steps)
```

Sets how long each chord of a step lasts.

Table: Parameters of lasting

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `steps` | number | The length in steps. A bar has 16. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = lasting(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."), 8)
say one.goal
```

```result
Hear it leave
```

## with_tune

```text
with_tune(s, text)
```

Adds a tune over the chords of a step.

Table: Parameters of with_tune

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `text` | string | The tune, as the theory shelf writes one: `"e5@4 g5@4 -@8"`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = with_tune(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."), "e5@32 d5@16 c5@16")
say one.goal
```

```result
Hear it leave
```

## with_keys

```text
with_keys(s)
```

Shows the sounding chord on the keys of a piano.

Table: Parameters of with_keys

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = with_keys(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."))
say one.goal
```

```result
Hear it leave
```

## named

```text
named(s)
```

Shows the names of the chords in a step.

Table: Parameters of named

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = named(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."))
say one.goal
```

```result
Hear it leave
```

## unnamed

```text
unnamed(s)
```

Hides the names of the chords in a step.

Table: Parameters of unnamed

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "changes"
let one = unnamed(finding("Hear it leave", "Press the chord that leans.", ["I", "I", "V", "I"], [3], "That is V."))
say one.goal
```

```result
Hear it leave
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
