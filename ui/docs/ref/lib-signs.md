# The signs library

<!-- reference -->

The `signs` library makes the steps of a lesson on writing music down. Each function returns one step, or changes a step that you give it.

```text
use "signs"
```

A lesson is a room with the surface `"writing"` and a list of these steps. A page from the shelf of [the music of the world](../theory.md) is read aloud round and round while the learner works. Signs are counted from 0. The choices, the sliders and what a step starts from are in [verse](lib-verse.md).

Table: Functions of signs

| Function | What it does |
| --- | --- |
| [`tapped`](#tapped) | Asks for a number of taps in time. |
| [`filling`](#filling) | Leaves places on the page empty and asks for the signs that belong there. |
| [`changed`](#changed) | Asks for a change to the page. |
| [`chosen`](#chosen) | Asks for the right one of several choices. |
| [`compared`](#compared) | Asks the learner to hear each of several choices. |
| [`moved`](#moved) | Asks for a slider to be put between two values. |
| [`ownpage`](#ownpage) | Asks for a page of the learner's own. |
| [`carrying`](#carrying) | Makes the last step, which puts the line in the song. |
| [`pen`](#pen) | Makes a button that writes a sign. |
| [`pens`](#pens) | Makes a button for each of several signs. |
| [`withpens`](#withpens) | Adds buttons that write to a step. |
| [`seen`](#seen) | Draws what is heard under the page. |

## tapped

```text
tapped(goal, ask, on, n, recap)
```

Asks for a number of taps in time.

Table: Parameters of tapped

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | string | Where to tap: `"beats"`, `"signs"`, `"bars"` or `"fours"`. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = tapped("Find it", "Tap each number.", "signs", 11, "You read them.")
say one.goal
```

```result
Find it
```

## filling

```text
filling(goal, ask, pens, at, answers, recap)
```

Leaves places on the page empty and asks for the signs that belong there.

Table: Parameters of filling

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `pens` | list | The buttons that write, from `pens`. |
| `at` | list | The empty places, counted from 0. |
| `answers` | list | The signs that belong there, in order. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = filling("Fill the gaps", "Listen, and write them in.", pens(["3", "5"]), [1, 2], ["3", "5"], "You wrote what you heard.")
say one.goal
```

```result
Fill the gaps
```

## changed

```text
changed(goal, ask, can, check, moves, recap)
```

Asks for a change to the page.

Table: Parameters of changed

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `can` | list | What the learner can change, such as `"write"`. |
| `check` | map | What must be so for the step to be done. |
| `moves` | list | One way to do it, for Show me. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = changed("Longer", "Make a note longer.", ["long"], {made: 1}, [{do: "long", k: 0, by: 1}], "It lasts longer.")
say one.goal
```

```result
Longer
```

## chosen

```text
chosen(goal, ask, among, want, recap)
```

Asks for the right one of several choices.

Table: Parameters of chosen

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
use "signs"
let one = chosen("Which is slow?", "Choose the slow one.", [choice("bpm", 70, "Slow"), choice("bpm", 110, "Fast")], 0, "That is slow.")
say one.goal
```

```result
Which is slow?
```

## compared

```text
compared(goal, ask, among, recap)
```

Asks the learner to hear each of several choices.

Table: Parameters of compared

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The choices, from `choice`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = compared("Two readers", "Hear both.", [choice("bpm", 70, "Slow"), choice("bpm", 110, "Fast")], "The page is the same.")
say one.goal
```

```result
Two readers
```

## moved

```text
moved(goal, ask, d, lo, hi, recap)
```

Asks for a slider to be put between two values.

Table: Parameters of moved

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
use "signs"
let one = moved("Faster", "Raise the tempo.", slider("bpm", "Tempo", 60, 160, "BPM"), 110, 140, "The page did not change.")
say one.goal
```

```result
Faster
```

## ownpage

```text
ownpage(goal, ask, can, pens, n, recap)
```

Asks for a page of the learner's own.

Table: Parameters of ownpage

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `can` | list | What the learner can change, such as `"write"`. |
| `pens` | list | The buttons that write, from `pens`. |
| `n` | number | How many things to change. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = ownpage("Your own", "Change four signs.", ["write"], pens(["1", "2", "3"]), 4, "That is yours.")
say one.goal
```

```result
Your own
```

## carrying

```text
carrying(ask, recap)
```

Makes the last step, which puts the line in the song.

Table: Parameters of carrying

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = carrying("Add your tune to your song.", "It is in your song.")
say one.goal
```

```result
Take it with you
```

## pen

```text
pen(ink, label)
```

Makes a button that writes a sign.

Table: Parameters of pen

| Parameter | Type | Description |
| --- | --- | --- |
| `ink` | string | The sign that it writes. |
| `label` | string | What stands on it when the sign needs a name. |

Returns: a map for the list `pens` of a step.

```spl alone
use "verse"
use "signs"
let one = pen("5")
say one.sign
```

```result
5
```

## pens

```text
pens(signs)
```

Makes a button for each of several signs.

Table: Parameters of pens

| Parameter | Type | Description |
| --- | --- | --- |
| `signs` | list | The signs. |

Returns: a list of buttons.

```spl alone
use "verse"
use "signs"
let all = pens(["1", "2", "3"])
say len(all)
```

```result
3
```

## withpens

```text
withpens(s, l)
```

Adds buttons that write to a step.

Table: Parameters of withpens

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `l` | list | The buttons, from `pens`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = withpens(tapped("Find it", "Tap each number.", "signs", 11, "You read them."), pens(["1", "2"]))
say one.goal
```

```result
Find it
```

## seen

```text
seen(s)
```

Draws what is heard under the page.

Table: Parameters of seen

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "verse"
use "signs"
let one = seen(tapped("Find it", "Tap each number.", "signs", 11, "You read them."))
say one.goal
```

```result
Find it
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
