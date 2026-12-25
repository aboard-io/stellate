# The verse library

<!-- reference -->

The `verse` library makes the steps of a lesson on words and singing. Each function returns one step, or changes a step that you give it.

```text
use "verse"
```

A lesson is a room with the surface `"words"` and a list of these steps. A line from the shelf of [the music of the world](../theory.md) is sung round and round while the learner works. Syllables are counted from 0, and four steps make a beat.

Table: Functions of verse

| Function | What it does |
| --- | --- |
| [`beating`](#beating) | Asks for a number of taps in time. |
| [`changing`](#changing) | Asks for a change to the line. |
| [`choosing`](#choosing) | Asks for the right one of several choices. |
| [`comparing`](#comparing) | Asks the learner to hear each of several choices. |
| [`sliding`](#sliding) | Asks for a slider to be put between two values. |
| [`listening`](#listening) | Asks the learner to listen for some seconds. |
| [`writing`](#writing) | Asks for a line of the learner's own. |
| [`taking`](#taking) | Makes the last step, which puts the line in the song. |
| [`choice`](#choice) | Makes a button for one choice. |
| [`slider`](#slider) | Makes a slider. |
| [`starting`](#starting) | Makes a step start from a line of the shelf. |
| [`after`](#after) | Makes a step start with changes already made to the line. |
| [`sungwith`](#sungwith) | Makes a step start with a way of singing. |
| [`attempo`](#attempo) | Makes a step start at a tempo. |
| [`onlythese`](#onlythese) | Lets only some syllables or signs change. |
| [`padsays`](#padsays) | Sets the words on the pad. |
| [`offering`](#offering) | Adds choices beside the task of a step. |
| [`turning`](#turning) | Adds sliders beside the task of a step. |
| [`heardout`](#heardout) | Keeps a finished step open until the learner presses Next. |

## beating

```text
beating(goal, ask, on, n, recap)
```

Asks for a number of taps in time.

Table: Parameters of beating

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | string or list | Where to tap: `"beats"`, `"strong"`, `"syllables"`, `"heavy"`, `"flips"`, `"rhymes"`, `"enter"`, or a list of steps. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words.")
say one.goal
```

```result
Find it
```

## changing

```text
changing(goal, ask, can, check, moves, recap)
```

Asks for a change to the line.

Table: Parameters of changing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `can` | list | What the learner can change, such as `"pitch"`. |
| `check` | map | What must be so for the step to be done. |
| `moves` | list | One way to do it, for Show me. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = changing("Move it", "Move the line onto the beat.", ["slide"], {made: 1}, [{do: "slide", by: 1}], "Now it fits.")
say one.goal
```

```result
Move it
```

## choosing

```text
choosing(goal, ask, among, want, recap)
```

Asks for the right one of several choices.

Table: Parameters of choosing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The choices, from `choice`. |
| `want` | number | The right choice, counted from 0. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = choosing("Which is slow?", "Choose the slow one.", [choice("bpm", 70, "Slow"), choice("bpm", 110, "Fast")], 0, "That is slow.")
say one.goal
```

```result
Which is slow?
```

## comparing

```text
comparing(goal, ask, among, recap)
```

Asks the learner to hear each of several choices.

Table: Parameters of comparing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The choices, from `choice`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = comparing("Two speeds", "Hear both.", [choice("bpm", 70, "Slow"), choice("bpm", 110, "Fast")], "The words are the same.")
say one.goal
```

```result
Two speeds
```

## sliding

```text
sliding(goal, ask, d, lo, hi, recap)
```

Asks for a slider to be put between two values.

Table: Parameters of sliding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `d` | map | A slider, from `slider`. |
| `lo` | number | The lowest value that is right. |
| `hi` | number | The highest value that is right. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = sliding("Faster", "Raise the tempo.", slider("bpm", "Tempo", 60, 160, "BPM"), 110, 140, "The words run together.")
say one.goal
```

```result
Faster
```

## listening

```text
listening(goal, ask, secs, recap)
```

Asks the learner to listen for some seconds.

Table: Parameters of listening

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `secs` | number | How many seconds. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = listening("Listen", "Hear it round once.", 8, "That was the line.")
say one.goal
```

```result
Listen
```

## writing

```text
writing(goal, ask, can, n, recap)
```

Asks for a line of the learner's own.

Table: Parameters of writing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `can` | list | What the learner can change, such as `"pitch"`. |
| `n` | number | How many things to change. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = writing("Your own", "Change three things.", ["pitch", "long"], 3, "That is yours.")
say one.goal
```

```result
Your own
```

## taking

```text
taking(ask, recap)
```

Makes the last step, which puts the line in the song.

Table: Parameters of taking

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = taking("Add your line to your song.", "It is in your song.")
say one.goal
```

```result
Take it with you
```

## choice

```text
choice(what, value, label)
```

Makes a button for one choice.

Table: Parameters of choice

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | What it sets: `use` for a line of the shelf, `bpm`, or a way of performing. |
| `value` | any | The value that it sets. |
| `label` | string | What stands on it. |

Returns: a map for the list of choices of a step.

```spl alone
use "verse"
let one = choice("bpm", 70, "Slow")
say one.label
```

```result
Slow
```

## slider

```text
slider(what, label, lo, hi, unit)
```

Makes a slider.

Table: Parameters of slider

| Parameter | Type | Description |
| --- | --- | --- |
| `what` | string | What it sets: `use` for a line of the shelf, `bpm`, or a way of performing. |
| `label` | string | What stands on it. |
| `lo` | number | The lowest value. |
| `hi` | number | The highest value. |
| `unit` | string | The unit after the number. |

Returns: a map for `sliding` or `turning`.

```spl alone
use "verse"
let one = slider("bpm", "Tempo", 60, 160, "BPM")
say one.label
```

```result
Tempo
```

## starting

```text
starting(s, id)
```

Makes a step start from a line of the shelf.

Table: Parameters of starting

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `id` | string | The name of the line on the shelf. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = starting(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), "words/everywhere/strong-on-the-beat")
say one.goal
```

```result
Find it
```

## after

```text
after(s, moves)
```

Makes a step start with changes already made to the line.

Table: Parameters of after

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `moves` | list | The changes, each a map with `do`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = after(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), [{do: "slide", by: 1}])
say one.goal
```

```result
Find it
```

## sungwith

```text
sungwith(s, o)
```

Makes a step start with a way of singing.

Table: Parameters of sungwith

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `o` | map | The choices and their values. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = sungwith(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), {beat: "pulse"})
say one.goal
```

```result
Find it
```

## attempo

```text
attempo(s, bpm)
```

Makes a step start at a tempo.

Table: Parameters of attempo

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `bpm` | number | The tempo in beats a minute. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = attempo(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), 80)
say one.goal
```

```result
Find it
```

## onlythese

```text
onlythese(s, cells)
```

Lets only some syllables or signs change.

Table: Parameters of onlythese

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `cells` | list | The numbers of the syllables or signs, counted from 0. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = onlythese(writing("Your own", "Change one word.", ["pitch"], 1, "That is yours."), [0, 1])
say one.goal
```

```result
Your own
```

## padsays

```text
padsays(s, words)
```

Sets the words on the pad.

Table: Parameters of padsays

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `words` | string | The words on the pad. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = padsays(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), "Strong")
say one.goal
```

```result
Find it
```

## offering

```text
offering(s, among)
```

Adds choices beside the task of a step.

Table: Parameters of offering

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `among` | list | The choices, from `choice`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = offering(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), [choice("bpm", 70, "Slow"), choice("bpm", 110, "Fast")])
say one.goal
```

```result
Find it
```

## turning

```text
turning(s, dials)
```

Adds sliders beside the task of a step.

Table: Parameters of turning

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `dials` | list | The sliders, from `slider`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = turning(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."), [slider("bpm", "Tempo", 60, 160, "BPM")])
say one.goal
```

```result
Find it
```

## heardout

```text
heardout(s)
```

Keeps a finished step open until the learner presses Next.

Table: Parameters of heardout

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
let one = heardout(beating("Find it", "Tap the strong words.", "strong", 8, "Those are the strong words."))
say one.goal
```

```result
Find it
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
