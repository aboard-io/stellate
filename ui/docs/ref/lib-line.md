# The line library

<!-- reference -->

The `line` library makes the steps of a melody lesson. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "line"
```

A lesson is a room with the surface `"line"` and a list of these steps. A line in a scale from the shelf of [the music of the world](../theory.md) goes round while the learner works.

A line is a string of notes of the scale. Each has its length in sixteenths. The third note for one beat is `3@4`. The last note below the first is `0`, and a rest is `-@4`. A slide from the second note is `3<2@8`. A letter after the note is an ornament: `w` a slow wave, `s` a shake, `k` a touch, `t` a turn, `f` quick flips up, `r` a roll.

Table: Functions of line

| Function | What it does |
| --- | --- |
| [`singing`](#singing) | Asks for notes of the scale, played one after another. |
| [`hearing`](#hearing) | Asks the learner to listen for a time. |
| [`moving`](#moving) | Asks for notes of the line to be moved. |
| [`shaping`](#shaping) | Asks for a line with a shape. |
| [`leaping`](#leaping) | Asks for a line with a number of leaps. |
| [`leaving`](#leaving) | Asks for notes to be left out. |
| [`waiting`](#waiting) | Asks for the line to wait on one note of the scale. |
| [`holding`](#holding) | Asks for another note to be held under the line. |
| [`rescaling`](#rescaling) | Asks for the same line in another scale. |
| [`pitching`](#pitching) | Asks for the exact pitch of one note, in cents above the first. |
| [`laying`](#laying) | Asks for phrases to be laid one after another. |
| [`sliding`](#sliding) | Asks for a slide into a note. |
| [`slowing`](#slowing) | Asks for a slide of a length in milliseconds. |
| [`gracing`](#gracing) | Asks for an ornament on a note. |
| [`speeding`](#speeding) | Asks for the speed of an ornament, in times a second. |
| [`players`](#players) | Asks for some players to be heard and the others not. |
| [`trailing`](#trailing) | Asks for the second player to be late, by a number of milliseconds. |
| [`picking`](#picking) | Asks which shape a line has, with nothing drawn. |
| [`making`](#making) | Asks for changes of the learner's own. |
| [`keeping`](#keeping) | Offers the line for the open song. |
| [`begins`](#begins) | Sets the scale and the line that a step starts from. |
| [`with_line`](#with-line) | Sets the line that a step starts from. |
| [`with_second`](#with-second) | Gives the second player a line and a sound. |
| [`on`](#on) | Sets the sound of the line. |
| [`over`](#over) | Sets the note held under the line, and its sound. |
| [`starting`](#starting) | Sets one other thing that a step starts from: `"bpm"`, `"slide"`, `"rate"`, `"behind"`, `"hear"` or `"exact"`. |
| [`also`](#also) | Adds one more thing that the learner can change in a step: `"press"`, `"graces"`, `"lows"`, `"scales"`, `"pieces"`, `"flip"`, `"pitch"` or `"rows"`. |

## singing

```text
singing(goal, ask, notes, recap)
```

Asks for notes of the scale, played one after another.

Table: Parameters of singing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `notes` | list | The notes to play, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = singing("Up", "Play three notes.", [1, 2, 3], "That is up.")
say one.goal
```

```result
Up
```

## hearing

```text
hearing(goal, ask, secs, recap)
```

Asks the learner to listen for a time.

Table: Parameters of hearing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `secs` | number | How many seconds. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = hearing("A step", "Do this.", 8, "That was it.")
say one.goal
```

```result
A step
```

## moving

```text
moving(goal, ask, at, recap)
```

Asks for notes of the line to be moved. Only those notes can move.

Table: Parameters of moving

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `at` | list | Pairs of a place in the line and the note it goes to, both counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = moving("A step", "Do this.", [[8, 1]], "That was it.")
say one.goal
```

```result
A step
```

## shaping

```text
shaping(goal, ask, shape, way, recap)
```

Asks for a line with a shape. Any notes with that shape are right.

Table: Parameters of shaping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `shape` | string | `"arch"`, `"bowl"`, `"rise"`, `"fall"`, `"wave"` or `"level"`. |
| `way` | list | One right answer, for **Show me**. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = shaping("A step", "Do this.", "arch", [1, 3, 5, 4, 2], "That was it.")
say one.goal
```

```result
A step
```

## leaping

```text
leaping(goal, ask, n, way, recap)
```

Asks for a line with a number of leaps. A leap is a move of more than one note of the scale.

Table: Parameters of leaping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `n` | number | How many. |
| `way` | list | One right answer, for **Show me**. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = leaping("A step", "Do this.", 1, [1, 2, 5, 4], "That was it.")
say one.goal
```

```result
A step
```

## leaving

```text
leaving(goal, ask, which, recap)
```

Asks for notes to be left out.

Table: Parameters of leaving

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `which` | list | The places in the line counted from 1, or for `players` the names of the parts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = leaving("A step", "Do this.", [2, 4], "That was it.")
say one.goal
```

```result
A step
```

## waiting

```text
waiting(goal, ask, note, n, recap)
```

Asks for the line to wait on one note of the scale.

Table: Parameters of waiting

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `note` | number | A note of the scale, counted from 1. |
| `n` | number | How many. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = waiting("A step", "Do this.", 3, 2, "That was it.")
say one.goal
```

```result
A step
```

## holding

```text
holding(goal, ask, among, note, recap)
```

Asks for another note to be held under the line.

Table: Parameters of holding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | What there is to choose from. |
| `note` | number | A note of the scale, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = holding("A step", "Do this.", [1, 5], 5, "That was it.")
say one.goal
```

```result
A step
```

## rescaling

```text
rescaling(goal, ask, among, to, recap)
```

Asks for the same line in another scale.

Table: Parameters of rescaling

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | What there is to choose from. |
| `to` | string | The name of the scale on the shelf. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = rescaling("A step", "Do this.", ["scale/europe/major", "scale/europe/dorian"], "scale/europe/dorian", "That was it.")
say one.goal
```

```result
A step
```

## pitching

```text
pitching(goal, ask, note, lo, hi, recap)
```

Asks for the exact pitch of one note, in cents above the first.

Table: Parameters of pitching

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `note` | number | A note of the scale, counted from 1. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = pitching("A step", "Do this.", 3, 340, 360, "That was it.")
say one.goal
```

```result
A step
```

## laying

```text
laying(goal, ask, pieces, order, recap)
```

Asks for phrases to be laid one after another.

Table: Parameters of laying

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `pieces` | list | The phrases: maps with `name`, `text` and, for one in another scale, `scale`. |
| `order` | list | The names of the phrases in the order asked for. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = laying("A step", "Do this.", [{name: "Call", text: "1@4 2@4 3@8"}], ["Call", "Call"], "That was it.")
say one.goal
```

```result
A step
```

## sliding

```text
sliding(goal, ask, i, from, recap)
```

Asks for a slide into a note.

Table: Parameters of sliding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `i` | number | The place in the line, counted from 1. |
| `from` | number | The note of the scale that the slide comes from. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = sliding("A step", "Do this.", 3, 4, "That was it.")
say one.goal
```

```result
A step
```

## slowing

```text
slowing(goal, ask, i, from, lo, hi, recap)
```

Asks for a slide of a length in milliseconds.

Table: Parameters of slowing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `i` | number | The place in the line, counted from 1. |
| `from` | number | The note of the scale that the slide comes from. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = slowing("A step", "Do this.", 3, 4, 500, 700, "That was it.")
say one.goal
```

```result
A step
```

## gracing

```text
gracing(goal, ask, i, among, is, recap)
```

Asks for an ornament on a note.

Table: Parameters of gracing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `i` | number | The place in the line, counted from 1. |
| `among` | list | What there is to choose from. |
| `is` | string | The ornament: `"wave"`, `"shake"`, `"touch"`, `"turn"`, `"flips"` or `"roll"`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = gracing("A step", "Do this.", 3, ["touch", "turn"], "turn", "That was it.")
say one.goal
```

```result
A step
```

## speeding

```text
speeding(goal, ask, lo, hi, recap)
```

Asks for the speed of an ornament, in times a second.

Table: Parameters of speeding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = speeding("A step", "Do this.", 4, 6, "That was it.")
say one.goal
```

```result
A step
```

## players

```text
players(goal, ask, which, recap)
```

Asks for some players to be heard and the others not.

Table: Parameters of players

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `which` | list | The places in the line counted from 1, or for `players` the names of the parts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = players("A step", "Do this.", ["TUNE"], "That was it.")
say one.goal
```

```result
A step
```

## trailing

```text
trailing(goal, ask, lo, hi, recap)
```

Asks for the second player to be late, by a number of milliseconds.

Table: Parameters of trailing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = trailing("A step", "Do this.", 60, 140, "That was it.")
say one.goal
```

```result
A step
```

## picking

```text
picking(goal, ask, among, shape, recap)
```

Asks which shape a line has, with nothing drawn.

Table: Parameters of picking

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | What there is to choose from. |
| `shape` | string | `"arch"`, `"bowl"`, `"rise"`, `"fall"`, `"wave"` or `"level"`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = picking("A step", "Do this.", ["arch", "fall"], "fall", "That was it.")
say one.goal
```

```result
A step
```

## making

```text
making(goal, ask, n, recap)
```

Asks for changes of the learner's own.

Table: Parameters of making

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `n` | number | How many. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = making("A step", "Do this.", 2, "That was it.")
say one.goal
```

```result
A step
```

## keeping

```text
keeping(ask, recap)
```

Offers the line for the open song. It is the last step of a lesson.

Table: Parameters of keeping

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "line"
let one = keeping("Do this.", "That was it.")
say one.goal
```

```result
Take it with you
```

## begins

```text
begins(s, id, line)
```

Sets the scale and the line that a step starts from.

Table: Parameters of begins

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `id` | string | The name of a scale on the shelf. |
| `line` | string | The line, such as `"1@4 3<2@8"`. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = begins(one, "scale/europe/major", "1@4 2@4 3@8")
say two.goal
```

```result
A step
```

## with_line

```text
with_line(s, line)
```

Sets the line that a step starts from.

Table: Parameters of with_line

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `line` | string | The line, such as `"1@4 3<2@8"`. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = with_line(one, "1@4 2@4 3@8")
say two.goal
```

```result
A step
```

## with_second

```text
with_second(s, line, sound)
```

Gives the second player a line and a sound.

Table: Parameters of with_second

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `line` | string | The line, such as `"1@4 3<2@8"`. |
| `sound` | string | The name of a preset. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = with_second(one, "1@8 3@8", "Koto, model")
say two.goal
```

```result
A step
```

## on

```text
on(s, sound)
```

Sets the sound of the line.

Table: Parameters of on

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `sound` | string | The name of a preset. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = on(one, "Flute, model")
say two.goal
```

```result
A step
```

## over

```text
over(s, note, sound)
```

Sets the note held under the line, and its sound. The note 0 is none.

Table: Parameters of over

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `note` | number | A note of the scale, counted from 1. |
| `sound` | string | The name of a preset. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = over(one, 1, "Harmonium, model")
say two.goal
```

```result
A step
```

## starting

```text
starting(s, name, value)
```

Sets one other thing that a step starts from: `"bpm"`, `"slide"`, `"rate"`, `"behind"`, `"hear"` or `"exact"`.

Table: Parameters of starting

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `name` | string | The name of the setting. |
| `value` | any | Its value. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = starting(one, "bpm", 88)
say two.goal
```

```result
A step
```

## also

```text
also(s, name, value)
```

Adds one more thing that the learner can change in a step: `"press"`, `"graces"`, `"lows"`, `"scales"`, `"pieces"`, `"flip"`, `"pitch"` or `"rows"`.

Table: Parameters of also

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `name` | string | The name of the setting. |
| `value` | any | Its value. |

Returns: the step, changed.

```spl alone
use "line"
let one = making("A step", "Change two notes.", 2, "That was it.")
let two = also(one, "flip", true)
say two.goal
```

```result
A step
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
