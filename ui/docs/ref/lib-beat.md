# The beat library

<!-- reference -->

The `beat` library makes the steps of a rhythm lesson. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "beat"
```

A lesson is a room with the surface `"rhythm"` and a list of these steps. A cycle from the shelf of [the music of the world](../theory.md) goes round while the learner works. A drum has the name that stands beside its ring, and pulses are counted from 1.

Table: Functions of beat

| Function | What it does |
| --- | --- |
| [`tapping`](#tapping) | Asks for a number of taps in time. |
| [`twohands`](#twohands) | Asks for taps with two hands at once. |
| [`placing`](#placing) | Asks for the hits of one drum on certain pulses, and on no others. |
| [`hearing`](#hearing) | Asks the learner to listen for a time. |
| [`leaving`](#leaving) | Asks for some drums to be heard and the others left out. |
| [`changing`](#changing) | Asks for a change to another rhythm of the shelf. |
| [`turning`](#turning) | Asks for the same pattern, started from another place. |
| [`lagging`](#lagging) | Asks for a drum to be moved behind the beat. |
| [`swinging`](#swinging) | Asks for a swing above or below a percentage. |
| [`speeding`](#speeding) | Asks for a tempo above or below a number of beats a minute. |
| [`making`](#making) | Asks the learner to change a number of hits, in any way. |
| [`keeping`](#keeping) | Asks the learner to put the result in a song. |
| [`begins`](#begins) | Makes a step start with a rhythm of the shelf. |
| [`with_only`](#with-only) | Makes a step start with only some drums heard. |
| [`emptied`](#emptied) | Makes a step start with one drum empty. |
| [`at_tempo`](#at-tempo) | Makes a step start at a tempo. |
| [`with_words`](#with-words) | Shows the spoken name of each stroke under the ring. |

## tapping

```text
tapping(goal, ask, on, n, recap)
```

Asks for a number of taps in time.

Table: Parameters of tapping

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `on` | string or list | Where to tap: `"beats"`, `"parts"`, `"claps"`, `"one"`, the name of a drum, or a list of pulses. |
| `n` | number | How many taps. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat.")
say one.goal
```

```result
Find the beat
```

## twohands

```text
twohands(goal, ask, right, left, n, recap)
```

Asks for taps with two hands at once.

Table: Parameters of twohands

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `right` | string or list | Where the first hand taps, as for `tapping`. |
| `left` | string or list | Where the second hand taps. |
| `n` | number | How many taps for each hand. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = twohands("Both", "Tap both.", "THREE", "TWO", 6, "Two counts at once.")
say one.goal
```

```result
Both
```

## placing

```text
placing(goal, ask, row, at, recap)
```

Asks for the hits of one drum on certain pulses, and on no others.

Table: Parameters of placing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `row` | string | The name of the drum. |
| `at` | list | The pulses. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = placing("The backbeat", "Put the snare on 5 and 13.", "SNARE", [5, 13], "The crowd claps here.")
say one.goal
```

```result
The backbeat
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
use "beat"
let one = hearing("Listen", "Hear it go round.", 6, "It came round twice.")
say one.goal
```

```result
Listen
```

## leaving

```text
leaving(goal, ask, rows, recap)
```

Asks for some drums to be heard and the others left out.

Table: Parameters of leaving

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `rows` | list | The names of the drums that are heard. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = leaving("The bell alone", "Leave out all but the bell.", ["BELL"], "The bell holds it together.")
say one.goal
```

```result
The bell alone
```

## changing

```text
changing(goal, ask, among, to, recap)
```

Asks for a change to another rhythm of the shelf.

Table: Parameters of changing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `among` | list | The names of the rhythms to choose from. |
| `to` | string | The one that is asked for. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = changing("Another", "Choose rupak.", ["rhythm/north-india/tintal", "rhythm/north-india/rupak"], "rhythm/north-india/rupak", "Seven beats.")
say one.goal
```

```result
Another
```

## turning

```text
turning(goal, ask, k, recap)
```

Asks for the same pattern, started from another place.

Table: Parameters of turning

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `k` | number | How many pulses further on. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = turning("Turn it", "Start it 8 pulses later.", 8, "The two halves changed places.")
say one.goal
```

```result
Turn it
```

## lagging

```text
lagging(goal, ask, row, lo, hi, recap)
```

Asks for a drum to be moved behind the beat.

Table: Parameters of lagging

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `row` | string | The name of the drum. |
| `lo` | number | The least that passes, in hundredths of a step. |
| `hi` | number | The most that passes. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = lagging("Late", "Move the snare back.", "SNARE", 15, 35, "It leans back.")
say one.goal
```

```result
Late
```

## swinging

```text
swinging(goal, ask, way, percent, to, recap)
```

Asks for a swing above or below a percentage.

Table: Parameters of swinging

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `way` | string | `"over"` or `"under"`. |
| `percent` | number | The percentage. 50 is straight. |
| `to` | number | The value that **Show me** sets. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = swinging("Swing", "Turn the swing up.", "over", 58, 64, "It starts to dance.")
say one.goal
```

```result
Swing
```

## speeding

```text
speeding(goal, ask, way, bpm, to, recap)
```

Asks for a tempo above or below a number of beats a minute.

Table: Parameters of speeding

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `way` | string | `"over"` or `"under"`. |
| `bpm` | number | The tempo. |
| `to` | number | The value that **Show me** sets. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = speeding("Faster", "Raise the tempo.", "over", 140, 150, "The small beats join.")
say one.goal
```

```result
Faster
```

## making

```text
making(goal, ask, rows, n, recap)
```

Asks the learner to change a number of hits, in any way.

Table: Parameters of making

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `rows` | list | The names of the drums that can change. |
| `n` | number | How many hits. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = making("Yours", "Change three hits.", ["KICK"], 3, "That one is yours.")
say one.goal
```

```result
Yours
```

## keeping

```text
keeping(ask, recap)
```

Asks the learner to put the result in a song. It is the last step of a lesson.

Table: Parameters of keeping

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = keeping("Add it to your song.", "It is on a drum track.")
say one.goal
```

```result
Take it with you
```

## begins

```text
begins(s, id)
```

Makes a step start with a rhythm of the shelf.

Table: Parameters of begins

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `id` | string | The name of the rhythm. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = begins(tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat."), "rhythm/north-india/tintal")
say one.goal
```

```result
Find the beat
```

## with_only

```text
with_only(s, rows)
```

Makes a step start with only some drums heard.

Table: Parameters of with_only

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `rows` | list | The names of the drums. An empty list brings them all back. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = with_only(tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat."), ["BELL"])
say one.goal
```

```result
Find the beat
```

## emptied

```text
emptied(s, row)
```

Makes a step start with one drum empty.

Table: Parameters of emptied

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |
| `row` | string | The name of the drum. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = emptied(tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat."), "SNARE")
say one.goal
```

```result
Find the beat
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
use "beat"
let one = at_tempo(tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat."), 90)
say one.goal
```

```result
Find the beat
```

## with_words

```text
with_words(s)
```

Shows the spoken name of each stroke under the ring.

Table: Parameters of with_words

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | A step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "beat"
let one = with_words(tapping("Find the beat", "Tap with the beat.", "beats", 8, "That is the beat."))
say one.goal
```

```result
Find the beat
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
