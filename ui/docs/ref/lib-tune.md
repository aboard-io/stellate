# The tune library

<!-- reference -->

The `tune` library makes the steps of a pitch lesson. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "tune"
```

A lesson is a room with the surface `"pitch"` and a list of these steps. It has a row of notes to play, a chord held under them and one free note to slide. Sizes are in cents: 100 is a half step of a piano. Notes, bars and chords are counted from 0.

Table: Functions of tune

| Function | What it does |
| --- | --- |
| [`sliding`](#sliding) | Asks the learner to slide the free note to a place. |
| [`stopping`](#stopping) | Asks for a finger on the string, so that a part of it sounds. |
| [`ringing`](#ringing) | Asks for light touches on the string where harmonics are. |
| [`stacking`](#stacking) | Asks the learner to go up in fifths, and down in pure thirds. |
| [`sizing`](#sizing) | Asks for another size for every fifth of the stack. |
| [`ringing_bars`](#ringing-bars) | Asks for bars played in an order. |
| [`choosing`](#choosing) | Asks for another scale or tuning, out of a few. |
| [`homing`](#homing) | Asks the learner to start the same notes from another one. |
| [`chording`](#chording) | Asks the learner to hear some of the chords of the step. |
| [`telling`](#telling) | Asks the learner to tell two sounds apart, twice, in an order that changes. |
| [`shifting`](#shifting) | Asks the learner to start the tune on another note of the row. |
| [`making`](#making) | Asks for a tune, or a row of chords, of the learner's own. |
| [`taking`](#taking) | The last step of a lesson: what was made goes in the song. |
| [`starts`](#starts) | Says what a step starts from. |
| [`shows`](#shows) | Says what else the picture of a step shows. |

## sliding

```text
sliding(goal, ask, lo, hi, recap)
```

Asks the learner to slide the free note to a place.

Table: Parameters of sliding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `lo` | number | The low end of the place, in cents. |
| `hi` | number | The high end, in cents. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = sliding("The fifth", "Find the still place.", 700.7, 703.3, "Three against two.")
say one.goal
```

```result
The fifth
```

## stopping

```text
stopping(goal, ask, a, b, recap)
```

Asks for a finger on the string, so that a part of it sounds.

Table: Parameters of stopping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `a` | number | How many parts sound. |
| `b` | number | Out of how many. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = stopping("Half", "Let half of the string sound.", 1, 2, "An octave.")
say one.goal
```

```result
Half
```

## ringing

```text
ringing(goal, ask, parts, recap)
```

Asks for light touches on the string where harmonics are.

Table: Parameters of ringing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `parts` | list | The harmonics to find: 2 is where the string shakes in halves. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = ringing("Touch it", "Touch the middle, then a third.", [2, 3], "Two harmonics.")
say one.goal
```

```result
Touch it
```

## stacking

```text
stacking(goal, ask, up, down, recap)
```

Asks the learner to go up in fifths, and down in pure thirds.

Table: Parameters of stacking

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `up` | number | How many fifths up. |
| `down` | number | How many thirds down. With 0 there is no button for it. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = stacking("Four fifths", "Go up four times.", 4, 0, "Five notes.")
say one.goal
```

```result
Four fifths
```

## sizing

```text
sizing(goal, ask, lo, hi, recap)
```

Asks for another size for every fifth of the stack.

Table: Parameters of sizing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `lo` | number | The smallest size that passes, in cents. |
| `hi` | number | The largest. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = sizing("Close it", "Make the ends meet.", 699.9, 700.1, "Equal steps.")
say one.goal
```

```result
Close it
```

## ringing_bars

```text
ringing_bars(goal, ask, order, recap)
```

Asks for bars played in an order.

Table: Parameters of ringing_bars

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `order` | list | The bars, counted from 0. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = ringing_bars("Up", "Play the first three.", [0, 1, 2], "Three notes.")
say one.goal
```

```result
Up
```

## choosing

```text
choosing(goal, ask, among, to, recap)
```

Asks for another scale or tuning, out of a few.

Table: Parameters of choosing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | Their names on the shelf. |
| `to` | string | The one to choose. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = choosing("Slendro", "Choose Slendro.", ["tuning/europe/equal", "tuning/java/slendro"], "tuning/java/slendro", "Five steps.")
say one.goal
```

```result
Slendro
```

## homing

```text
homing(goal, ask, among, k, recap)
```

Asks the learner to start the same notes from another one.

Table: Parameters of homing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The notes that can be home, counted from 0. |
| `k` | number | The one to choose. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = homing("Another home", "Make the second note the home.", [0, 1, 2], 1, "A new mode.")
say one.goal
```

```result
Another home
```

## chording

```text
chording(goal, ask, which, recap)
```

Asks the learner to hear some of the chords of the step.

Table: Parameters of chording

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `which` | list | The chords, counted from 0. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = chording("Two chords", "Play both.", [0, 1], "Two chords.")
say one.goal
```

```result
Two chords
```

## telling

```text
telling(goal, ask, right, wrong, recap)
```

Asks the learner to tell two sounds apart, twice, in an order that changes.

Table: Parameters of telling

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `right` | map | The sound asked for: `cents`, a list, and `says`, what Show me says of it. |
| `wrong` | map | The other sound. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = telling("Which is still?", "Hear both.", {cents: [0, 702], says: "Still."}, {cents: [0, 690], says: "It beats."}, "You heard it.")
say one.goal
```

```result
Which is still?
```

## shifting

```text
shifting(goal, ask, k, recap)
```

Asks the learner to start the tune on another note of the row.

Table: Parameters of shifting

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `k` | number | How many notes higher. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = shifting("Higher", "Start it two higher.", 2, "The same shape.")
say one.goal
```

```result
Higher
```

## making

```text
making(goal, ask, n, recap)
```

Asks for a tune, or a row of chords, of the learner's own. It waits for **Next**.

Table: Parameters of making

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `n` | number | The least number of notes or chords. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = making("Your own", "Play five notes.", 5, "It is yours.")
say one.goal
```

```result
Your own
```

## taking

```text
taking(ask, recap)
```

The last step of a lesson: what was made goes in the song.

Table: Parameters of taking

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "tune"
let one = taking("Add it to your song.", "One idea to keep.")
say one.goal
```

```result
Take it with you
```

## starts

```text
starts(s, what)
```

Says what a step starts from. What is not named stays as the step before left it.

Table: Parameters of starts

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `what` | map | Any of `use`, a thing of the shelf; `path`, a stack such as `"uuuu"`; `hold`, cents held; `move` and `range`, the free note and its two ends; `string`; `line`, a tune; `chords`; `walk`, `"round"` to hear the row; `sound` and `held`, instruments. |

Returns: the step.

```spl alone
use "tune"
let one = starts(sliding("One", "Slide it.", -2, 2, "One pitch."), {hold: [0], move: 40, range: [-60, 60]})
say one.set.move
```

```result
40
```

## shows

```text
shows(s, what)
```

Says what else the picture of a step shows.

Table: Parameters of shows

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `what` | map | Any of `marks`, a list of cents; `gaps`, the size of each step; `far`, how far the stack is from its first note. |

Returns: the step.

```spl alone
use "tune"
let one = shows(making("Your own", "Play five notes.", 5, "Yours."), {gaps: true})
say one.gaps
```

```result
true
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
