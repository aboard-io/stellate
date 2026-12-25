# The hear library

<!-- reference -->

The `hear` library makes the steps of a lesson about sound and hearing. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "hear"
```

A lesson is a room with the surface `"sound"` and a list of these steps. Each step begins with a scene, such as two tones or a tone behind noise, and moves some of its settings.

Table: Functions of hear

| Function | What it does |
| --- | --- |
| [`setting`](#setting) | Asks for one setting between two values. |
| [`measuring`](#measuring) | Moves one setting and checks something worked out from it, such as the beats of two tones. |
| [`choosing`](#choosing) | Asks for some of the eight tones inside a tone, and no others. |
| [`switching`](#switching) | Asks for one of the eight tones to go in and out a number of times. |
| [`comparing`](#comparing) | Asks the learner to hear every one of a few ways. |
| [`matching`](#matching) | Asks for a plain tone at the pitch that is heard, to within half a semitone. |
| [`pulsing`](#pulsing) | Asks for taps as fast as something that is heard. |
| [`sweeping`](#sweeping) | Asks for a setting to be moved over a part of its way, to hear what goes with it. |
| [`shaping`](#shaping) | Asks the learner to make something of their own. |
| [`carrying`](#carrying) | Makes the last step of a lesson, which puts the sound in the open song. |
| [`starts`](#starts) | Says which sound a step begins with. |
| [`one_way`](#one-way) | Makes one of the ways of a comparison. |
| [`also`](#also) | Lets a step move more settings. |
| [`with_tones`](#with-tones) | Lets a step put the eight tones in and out. |
| [`with_ways`](#with-ways) | Gives a step a few ways to choose from, beside its settings. |
| [`between`](#between) | Keeps a setting between two values in this step. |
| [`showing`](#showing) | Chooses what the picture of two tones shows. |

## setting

```text
setting(goal, ask, k, lo, hi, to, recap)
```

Asks for one setting between two values.

Table: Parameters of setting

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `k` | string | The short name of the setting. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `to` | number | Where **Show me** takes it. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = setting("Fall", "Make it fall.", "speed", -12, -2, -6, "Down for ever.")
say one.goal
```

```result
Fall
```

## measuring

```text
measuring(goal, ask, k, what, lo, hi, to, recap)
```

Moves one setting and checks something worked out from it, such as the beats of two tones.

Table: Parameters of measuring

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `k` | string | The short name of the setting. |
| `what` | string | What is checked: `"beats"`, `"apart"`, `"fifth"`, `"over"`, `"under"` or `"third"`. |
| `lo` | number | The lowest value that counts. |
| `hi` | number | The highest value that counts. |
| `to` | number | Where **Show me** takes the setting. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = measuring("Slow", "Slow the beats.", "b", "beats", 0.2, 1, 220.5, "Closer is slower.")
say one.goal
```

```result
Slow
```

## choosing

```text
choosing(goal, ask, on, recap)
```

Asks for some of the eight tones inside a tone, and no others.

Table: Parameters of choosing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | list | The tones to leave on, counted from 1. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = choosing("Odd", "Leave the odd ones.", [1, 3, 5, 7], "Hollow.")
say one.to.p
```

```result
[1, 0, 1, 0, 1, 0, 1]
```

## switching

```text
switching(goal, ask, part, n, recap)
```

Asks for one of the eight tones to go in and out a number of times.

Table: Parameters of switching

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `part` | number | The tone, counted from 1. |
| `n` | number | How many times. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = switching("Hear it", "Put 5 in and out.", 5, 4, "It was there.")
say one.goal
```

```result
Hear it
```

## comparing

```text
comparing(goal, ask, ways, recap)
```

Asks the learner to hear every one of a few ways.

Table: Parameters of comparing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `ways` | list | The ways, each made with `one_way`. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = comparing("Two", "Hear both.", [one_way("Plain", {rich: 0}), one_way("Full", {rich: 1})], "The same notes.")
say len(one.pick)
```

```result
2
```

## matching

```text
matching(goal, ask, hz, recap)
```

Asks for a plain tone at the pitch that is heard, to within half a semitone.

Table: Parameters of matching

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `hz` | list | The pitches that count, in Hz. **Show me** goes to the first. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = matching("Find it", "Bring the tone to it.", [110, 220], "There.")
say one.goal
```

```result
Find it
```

## pulsing

```text
pulsing(goal, ask, on, n, recap)
```

Asks for taps as fast as something that is heard.

Table: Parameters of pulsing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | string | What to tap with: `"beats"`, or `"high"` for the high notes of a line. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = pulsing("Tap", "Tap with the swells.", "beats", 6, "Two a second.")
say one.goal
```

```result
Tap
```

## sweeping

```text
sweeping(goal, ask, k, by, to, recap)
```

Asks for a setting to be moved over a part of its way, to hear what goes with it.

Table: Parameters of sweeping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `k` | string | The short name of the setting. |
| `by` | number | How far, in the unit of the setting. |
| `to` | number | Where **Show me** takes it. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = sweeping("Move it", "Move the second tone.", "b", 250, 2020, "The other way.")
say one.goal
```

```result
Move it
```

## shaping

```text
shaping(goal, ask, ks, n, recap)
```

Asks the learner to make something of their own.

Table: Parameters of shaping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `ks` | list | The settings that may be moved. |
| `n` | number | How many changes it takes. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
let one = shaping("Yours", "Change two things.", ["gap", "ms"], 2, "Yours.")
say one.move
```

```result
["gap", "ms"]
```

## carrying

```text
carrying(ask, recap)
```

Makes the last step of a lesson, which puts the sound in the open song.

Table: Parameters of carrying

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "hear"
say carrying("Add it.", "Done.").goal
```

```result
Take it with you
```

## starts

```text
starts(s, scene, v)
```

Says which sound a step begins with.

Table: Parameters of starts

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `scene` | string | The scene: `"tone"`, `"pair"`, `"mask"`, `"mix"`, `"near"`, `"equal"`, `"stream"`, `"shelf"`, `"ears"` or `"endless"`. |
| `v` | map | Settings of the scene that differ from its usual ones. |

Returns: the step.

```spl alone
use "hear"
let one = starts(carrying("Add it.", "Done."), "pair", {a: 220, b: 222})
say one.set.scene
```

```result
pair
```

## one_way

```text
one_way(label, v)
```

Makes one of the ways of a comparison.

Table: Parameters of one_way

| Parameter | Type | Description |
| --- | --- | --- |
| `label` | string | What its button says. |
| `v` | map | The settings it has. |

Returns: a way for `comparing` or `with_ways`.

```spl alone
use "hear"
say one_way("Full", {rich: 1}).label
```

```result
Full
```

## also

```text
also(s, ks)
```

Lets a step move more settings.

Table: Parameters of also

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `ks` | list | Their names. |

Returns: the step.

```spl alone
use "hear"
let one = also(carrying("Add it.", "Done."), ["b"])
say one.move
```

```result
["b"]
```

## with_tones

```text
with_tones(s)
```

Lets a step put the eight tones in and out.

Table: Parameters of with_tones

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |

Returns: the step.

```spl alone
use "hear"
say with_tones(carrying("Add it.", "Done.")).parts
```

```result
true
```

## with_ways

```text
with_ways(s, ways)
```

Gives a step a few ways to choose from, beside its settings.

Table: Parameters of with_ways

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `ways` | list | The ways, each made with `one_way`. |

Returns: the step.

```spl alone
use "hear"
let one = with_ways(carrying("Add it.", "Done."), [one_way("Full", {rich: 1})])
say len(one.pick)
```

```result
1
```

## between

```text
between(s, k, lo, hi)
```

Keeps a setting between two values in this step.

Table: Parameters of between

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `k` | string | The short name of the setting. |
| `lo` | number | The lowest value. |
| `hi` | number | The highest value. |

Returns: the step.

```spl alone
use "hear"
let one = between(carrying("Add it.", "Done."), "b", 214, 226)
say one.range.b
```

```result
[214, 226]
```

## showing

```text
showing(s, what)
```

Chooses what the picture of two tones shows.

Table: Parameters of showing

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `what` | string | `"waves"` for the loudness as it goes, `"rough"` for how rough each distance is, `"low"` for the tones that an overload adds. |

Returns: the step.

```spl alone
use "hear"
say showing(carrying("Add it.", "Done."), "waves").see
```

```result
waves
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
