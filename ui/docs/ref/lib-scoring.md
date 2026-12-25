# The scoring library

<!-- reference -->

The `scoring` library makes the steps of a lesson in form or in sound colour. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "scoring"
```

A lesson is a room with the surface `"colour"` and a list of these steps. An example from the shelf of [the music of the world](../theory.md) goes round while the learner works. Its parts are lanes, and its marks cut it into blocks. The name of a block is its mark up to the colon.

Table: Functions of scoring

| Function | What it does |
| --- | --- |
| [`tapping_starts`](#tapping-starts) | Asks for taps at the places where something starts. |
| [`lettering`](#lettering) | Asks for a letter on each block. |
| [`ordering`](#ordering) | Asks the learner to put the blocks in an order. |
| [`layering`](#layering) | Asks which parts play in which blocks. |
| [`leaving_only`](#leaving-only) | Asks the learner to hear some of the parts and leave out the others. |
| [`giving_sound`](#giving-sound) | Asks for another instrument for a part. |
| [`telling`](#telling) | Asks which instrument a part plays, by ear. |
| [`placing_octave`](#placing-octave) | Asks the learner to move a part by octaves until all its notes are between two notes. |
| [`weighing`](#weighing) | Asks for a level. |
| [`tuning_apart`](#tuning-apart) | Asks the learner to tune a part higher until it beats against its neighbour. |
| [`handing`](#handing) | Asks the learner to hand the notes of one line from player to player. |
| [`hearing_out`](#hearing-out) | Asks for some seconds of listening. |
| [`making_own`](#making-own) | Asks for changes of the learner's own. |
| [`keeping_piece`](#keeping-piece) | Makes the last step of a lesson, with the button **Add to my song**. |
| [`may_order`](#may-order) | Lets the learner add blocks and take them out in this step. |
| [`may_layer`](#may-layer) | Lets the learner silence parts block by block in this step. |
| [`may_sound`](#may-sound) | Offers other instruments for a part in this step. |
| [`may_give`](#may-give) | Lets the learner hand notes to other players in this step. |
| [`may_octave`](#may-octave) | Lets the learner move a part by octaves in this step. |
| [`may_weigh`](#may-weigh) | Gives a slider for the level of a part in this step. |
| [`may_tune`](#may-tune) | Gives a slider that tunes a part higher in this step. |
| [`by_ear`](#by-ear) | Hides the notes and the names of the blocks until the step is done. |
| [`by_number`](#by-number) | Shows numbers in place of the names of the blocks until the step is done. |
| [`start_with`](#start-with) | Sets one thing before the step begins. |
| [`opens_with`](#opens-with) | Opens an example of the shelf before the step begins. |
| [`parts_heard`](#parts-heard) | Leaves only some parts to be heard when the step begins. |
| [`measured`](#measured) | Gives the instruments that were measured, with the brightness and the partials of each at middle C. |
| [`tones`](#tones) | Gives some of the measured instruments as a list that a step can show. |

## tapping_starts

```text
tapping_starts(goal, ask, on, n, recap)
```

Asks for taps at the places where something starts.

Table: Parameters of tapping_starts

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | string | Where to tap: `"starts"` for each block, `"new"` for a block unlike the one before, `"beats"`, or the name of a block. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = tapping_starts("Hear it come back", "Tap when the refrain starts.", "Refrain", 3, "That is a rondo.")
say one.goal
```

```result
Hear it come back
```

## lettering

```text
lettering(goal, ask, letters, recap)
```

Asks for a letter on each block. Blocks that are alike have the same letter.

Table: Parameters of lettering

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `letters` | list | One letter for each block. Other letters are right too, if the same blocks are alike. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = lettering("Name the parts", "Give alike parts one letter.", ["A", "A", "B", "A"], "This is AABA.")
say one.goal
```

```result
Name the parts
```

## ordering

```text
ordering(goal, ask, names, recap)
```

Asks the learner to put the blocks in an order.

Table: Parameters of ordering

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `names` | list | The names of the blocks, in order. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = ordering("Build it", "Put them in order.", ["A", "B", "A"], "Three parts.")
say one.goal
```

```result
Build it
```

## layering

```text
layering(goal, ask, plan, recap)
```

Asks which parts play in which blocks.

Table: Parameters of layering

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `plan` | record | For each part, the blocks it plays in, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = layering("Save the strings", "Strings at the end only.", {STRINGS: [5]}, "You heard the end.")
say one.goal
```

```result
Save the strings
```

## leaving_only

```text
leaving_only(goal, ask, parts, recap)
```

Asks the learner to hear some of the parts and leave out the others.

Table: Parameters of leaving_only

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `parts` | list | The names of the parts to hear. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = leaving_only("The tune alone", "Silence the rest.", ["TUNE"], "That is the tune.")
say one.goal
```

```result
The tune alone
```

## giving_sound

```text
giving_sound(goal, ask, part, among, right, recap)
```

Asks for another instrument for a part.

Table: Parameters of giving_sound

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `among` | list | Names of instruments that `measured` knows. |
| `right` | list | The instruments that are a right answer. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = giving_sound("Find the brightest", "Give it the note.", "NOTE", ["Flute, model", "Trumpet, model"], ["Trumpet, model"], "Bright.")
say one.goal
```

```result
Find the brightest
```

## telling

```text
telling(goal, ask, part, among, n, recap)
```

Asks which instrument a part plays, by ear.

Table: Parameters of telling

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `among` | list | Names of instruments that `measured` knows. |
| `n` | number | How many right answers. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = telling("Which is it?", "Say what you hear.", "NOTE", ["Flute, model", "Oboe, model"], 3, "You know them.")
say one.goal
```

```result
Which is it?
```

## placing_octave

```text
placing_octave(goal, ask, part, lo, hi, recap)
```

Asks the learner to move a part by octaves until all its notes are between two notes.

Table: Parameters of placing_octave

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `lo` | number | The lowest note allowed. 60 is middle C. |
| `hi` | number | The highest note allowed. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = placing_octave("Out of the way", "Move it down.", "CELLO", 36, 55, "Now you hear both.")
say one.goal
```

```result
Out of the way
```

## weighing

```text
weighing(goal, ask, part, lo, hi, recap)
```

Asks for a level.

Table: Parameters of weighing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `lo` | number | The lowest level that is right, 0 to 100. |
| `hi` | number | The highest level that is right. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = weighing("Behind the tune", "Turn it down.", "SECOND", 45, 65, "Soft.")
say one.goal
```

```result
Behind the tune
```

## tuning_apart

```text
tuning_apart(goal, ask, part, lo, hi, recap)
```

Asks the learner to tune a part higher until it beats against its neighbour.

Table: Parameters of tuning_apart

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `lo` | number | The fewest beats a second, at the note C5. |
| `hi` | number | The most beats a second. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = tuning_apart("Start the wave", "Tune it higher.", "PENGISEP", 2, 4, "Ombak.")
say one.goal
```

```result
Start the wave
```

## handing

```text
handing(goal, ask, changes, using, recap)
```

Asks the learner to hand the notes of one line from player to player.

Table: Parameters of handing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `changes` | number | How often the player changes, at least. |
| `using` | number | How many players, at least. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = handing("Hand it on", "Use all four.", 7, 4, "A melody of sound colours.")
say one.goal
```

```result
Hand it on
```

## hearing_out

```text
hearing_out(goal, ask, secs, recap)
```

Asks for some seconds of listening.

Table: Parameters of hearing_out

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `secs` | number | How many seconds. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = hearing_out("Listen", "Listen to one string.", 10, "It moves.")
say one.goal
```

```result
Listen
```

## making_own

```text
making_own(goal, ask, n, recap)
```

Asks for changes of the learner's own. The words that begin with `may_` say what can be changed.

Table: Parameters of making_own

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `n` | number | How many changes, at least. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = may_order(making_own("Your own", "Change the order.", 2, "Good."))
say one.goal
```

```result
Your own
```

## keeping_piece

```text
keeping_piece(ask, recap)
```

Makes the last step of a lesson, with the button **Add to my song**.

Table: Parameters of keeping_piece

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "scoring"
let one = keeping_piece("Add it to your song.", "Done.")
say one.goal
```

```result
Take it with you
```

## may_order

```text
may_order(s)
```

Lets the learner add blocks and take them out in this step.

Table: Parameters of may_order

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |

Returns: the step.

```spl alone
use "scoring"
let one = may_order(hearing_out("Listen", "Listen.", 5, "Good."))
say one.goal
```

```result
Listen
```

## may_layer

```text
may_layer(s, parts)
```

Lets the learner silence parts block by block in this step.

Table: Parameters of may_layer

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `parts` | list | The names of the parts. |

Returns: the step.

```spl alone
use "scoring"
let one = may_layer(hearing_out("Listen", "Listen.", 5, "Good."), ["BASS"])
say one.goal
```

```result
Listen
```

## may_sound

```text
may_sound(s, part, among)
```

Offers other instruments for a part in this step.

Table: Parameters of may_sound

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `part` | string | The name of the part, as it stands beside its lane. |
| `among` | list | Names of instruments that `measured` knows. |

Returns: the step.

```spl alone
use "scoring"
let one = may_sound(hearing_out("Listen", "Listen.", 5, "Good."), "NOTE", ["Flute, model", "Harp, model"])
say one.goal
```

```result
Listen
```

## may_give

```text
may_give(s)
```

Lets the learner hand notes to other players in this step.

Table: Parameters of may_give

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |

Returns: the step.

```spl alone
use "scoring"
let one = may_give(hearing_out("Listen", "Listen.", 5, "Good."))
say one.goal
```

```result
Listen
```

## may_octave

```text
may_octave(s, part)
```

Lets the learner move a part by octaves in this step.

Table: Parameters of may_octave

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `part` | string | The name of the part, as it stands beside its lane. |

Returns: the step.

```spl alone
use "scoring"
let one = may_octave(hearing_out("Listen", "Listen.", 5, "Good."), "FLUTE")
say one.goal
```

```result
Listen
```

## may_weigh

```text
may_weigh(s, part)
```

Gives a slider for the level of a part in this step.

Table: Parameters of may_weigh

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `part` | string | The name of the part, as it stands beside its lane. |

Returns: the step.

```spl alone
use "scoring"
let one = may_weigh(hearing_out("Listen", "Listen.", 5, "Good."), "BUZZ")
say one.goal
```

```result
Listen
```

## may_tune

```text
may_tune(s, part)
```

Gives a slider that tunes a part higher in this step.

Table: Parameters of may_tune

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `part` | string | The name of the part, as it stands beside its lane. |

Returns: the step.

```spl alone
use "scoring"
let one = may_tune(hearing_out("Listen", "Listen.", 5, "Good."), "PENGISEP")
say one.goal
```

```result
Listen
```

## by_ear

```text
by_ear(s)
```

Hides the notes and the names of the blocks until the step is done.

Table: Parameters of by_ear

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |

Returns: the step.

```spl alone
use "scoring"
let one = by_ear(hearing_out("Listen", "Listen.", 5, "Good."))
say one.goal
```

```result
Listen
```

## by_number

```text
by_number(s)
```

Shows numbers in place of the names of the blocks until the step is done.

Table: Parameters of by_number

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |

Returns: the step.

```spl alone
use "scoring"
let one = by_number(hearing_out("Listen", "Listen.", 5, "Good."))
say one.goal
```

```result
Listen
```

## start_with

```text
start_with(s, what, value)
```

Sets one thing before the step begins.

Table: Parameters of start_with

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `what` | string | What to set: `"use"`, `"order"`, `"hear"`, `"layers"`, `"sound"`, `"octave"`, `"level"`, `"fine"`, `"give"` or `"bpm"`. |
| `value` | any | Its value, in the form that the step for it uses. |

Returns: the step.

```spl alone
use "scoring"
let one = start_with(hearing_out("Listen", "Listen.", 5, "Good."), "order", ["A", "B"])
say one.goal
```

```result
Listen
```

## opens_with

```text
opens_with(s, id)
```

Opens an example of the shelf before the step begins.

Table: Parameters of opens_with

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `id` | string | The path of the example, as in `"form/europe/rondo"`. |

Returns: the step.

```spl alone
use "scoring"
let one = opens_with(hearing_out("Listen", "Listen.", 5, "Good."), "form/europe/rondo")
say one.goal
```

```result
Listen
```

## parts_heard

```text
parts_heard(s, parts)
```

Leaves only some parts to be heard when the step begins.

Table: Parameters of parts_heard

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | record | The step. |
| `parts` | list | The names of the parts. An empty list brings all of them back. |

Returns: the step.

```spl alone
use "scoring"
let one = parts_heard(hearing_out("Listen", "Listen.", 5, "Good."), ["TUNE"])
say one.goal
```

```result
Listen
```

## measured

```text
measured()
```

Gives the instruments that were measured, with the brightness and the partials of each at middle C.

Returns: a record: for each instrument, `hz` (the middle of its spectrum) and `bars` (its first twelve partials, 9 the strongest and each step 6 dB).

```spl alone
use "scoring"
let all = measured()
say all["Oboe, model"].hz
```

```result
806
```

## tones

```text
tones(names)
```

Gives some of the measured instruments as a list that a step can show.

Table: Parameters of tones

| Parameter | Type | Description |
| --- | --- | --- |
| `names` | list | Names of instruments that `measured` knows. |

Returns: a list of records with `sound`, `hz` and `bars`.

```spl alone
use "scoring"
let two = tones(["Flute, model", "Oboe, model"])
say two[0].hz
```

```result
594
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
