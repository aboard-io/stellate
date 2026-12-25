# The rules library

<!-- reference -->

The `rules` library makes the steps of a lesson on rules and chance. Each function returns one step, which says what the learner does and how the lesson checks it.

```text
use "rules"
```

A lesson is a room with the surface `"chance"` and a list of these steps. A small machine makes music from a rule or a die, and each step asks for one change to it. Everything that uses chance has a number, its seed: the same number gives the same music.

Table: Functions of rules

| Function | What it does |
| --- | --- |
| [`reaching`](#reaching) | Asks until a fact about the machine comes to a value. |
| [`counting`](#counting) | Asks until a fact about the machine comes to a number or more. |
| [`doing`](#doing) | Asks for a move to be made a number of times. |
| [`trying`](#trying) | Asks for a number of different values of one setting. |
| [`listening`](#listening) | Asks the learner to listen for some seconds. |
| [`taking`](#taking) | Makes the last step, which puts the music in the song. |
| [`starts`](#starts) | Starts a step from a new machine. |
| [`given`](#given) | Keeps the machine as it stands and changes some of its settings. |
| [`by_hand`](#by-hand) | Lets the learner change notes, bars or hits on the picture. |
| [`also`](#also) | Adds a second check to a step. |
| [`shown`](#shown) | Says what **Show me** does in a step. |
| [`choose`](#choose) | Changes a setting, for `shown`. |
| [`move`](#move) | Makes a move, for `shown`. |

## reaching

```text
reaching(goal, ask, play, fact, value, recap)
```

Asks until a fact about the machine comes to a value.

Table: Parameters of reaching

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `play` | list | The settings and moves that the learner may touch. |
| `fact` | string | What is measured, for example `"hits"`, `"rubs"` or `"rows"`. |
| `value` | number or string | What it must come to. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say reaching("Where it rubs", "Find the start with no cross.", ["entry"], "smooth", 1, "All is smooth.").goal
```

```result
Where it rubs
```

## counting

```text
counting(goal, ask, play, fact, n, word, recap)
```

Asks until a fact about the machine comes to a number or more.

Table: Parameters of counting

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `play` | list | The settings and moves that the learner may touch. |
| `fact` | string | What is measured, for example `"hits"`, `"rubs"` or `"rows"`. |
| `n` | number | How many. |
| `word` | string | What is counted, as it stands in the line under the step. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say counting("Never the same twice", "Ring six rows.", ["both", "middle"], "rows", 6, "rows", "Six rows.").goal
```

```result
Never the same twice
```

## doing

```text
doing(goal, ask, play, move, n, recap)
```

Asks for a move to be made a number of times.

Table: Parameters of doing

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `play` | list | The settings and moves that the learner may touch. |
| `move` | string | The move, for example `"throw"`. |
| `n` | number | How many. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say doing("Throw", "Throw the dice.", ["seed"], "throw", 1, "Eight dice.").goal
```

```result
Throw
```

## trying

```text
trying(goal, ask, play, name, n, word, recap)
```

Asks for a number of different values of one setting.

Table: Parameters of trying

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` | string | The name of the step. |
| `ask` | string | The sentence that says what to do. |
| `play` | list | The settings and moves that the learner may touch. |
| `name` | string | The name of the setting or the move. |
| `n` | number | How many. |
| `word` | string | What is counted, as it stands in the line under the step. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say trying("Follow", "Follow each bell.", ["bell"], "bell", 4, "tried", "One path.").goal
```

```result
Follow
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
| `secs` | number | Seconds. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say listening("Until they meet", "Listen for the start.", 12, "There.").goal
```

```result
Until they meet
```

## taking

```text
taking(ask, recap)
```

Makes the last step, which puts the music in the song.

Table: Parameters of taking

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` | string | The sentence that says what to do. |
| `recap` | string | What the learner reads when the step is done. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say taking("Add it to your song.", "It is yours.").goal
```

```result
Take it with you
```

## starts

```text
starts(s, machine, give)
```

Starts a step from a new machine.

Table: Parameters of starts

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `machine` | string | One of `even`, `bells`, `round`, `phase`, `lengths`, `row`, `waltz`, `walk`, `cards` and `listener`. |
| `give` | map | The settings to start from. `seed` is the number of the die. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
let s = starts(taking("Add it.", "Yours."), "walk", {seed: 88})
say s.set.start
```

```result
walk
```

## given

```text
given(s, give)
```

Keeps the machine as it stands and changes some of its settings.

Table: Parameters of given

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `give` | map | The settings to start from. `seed` is the number of the die. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
let s = given(taking("Add it.", "Yours."), {pull: 2})
say s.set.give.pull
```

```result
2
```

## by_hand

```text
by_hand(s)
```

Lets the learner change notes, bars or hits on the picture.

Table: Parameters of by_hand

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
say by_hand(taking("Add it.", "Yours.")).edit
```

```result
true
```

## also

```text
also(s, check)
```

Adds a second check to a step.

Table: Parameters of also

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `check` | map | Another check, as the other functions make them: `is`, `most`, `seen` or `did`. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
let s = also(taking("Add it.", "Yours."), {is: {fact: "home", value: 1}})
say len(s.check.all)
```

```result
2
```

## shown

```text
shown(s, moves, secs)
```

Says what **Show me** does in a step.

Table: Parameters of shown

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | map | The step. |
| `moves` | list | What to show, made with `choose` and `move`. |
| `secs` | number | Seconds. |

Returns: a step for the list `lesson` of a room.

```spl alone
use "rules"
let s = shown(taking("Add it.", "Yours."), [move("throw", -1, -1)], 4)
say len(s.show)
```

```result
2
```

## choose

```text
choose(name, value)
```

Changes a setting, for `shown`.

Table: Parameters of choose

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the setting or the move. |
| `value` | number or string | What it must come to. |

Returns: one thing for the list of `shown`.

```spl alone
use "rules"
say choose("shift", 1).name
```

```result
shift
```

## move

```text
move(name, at, onto)
```

Makes a move, for `shown`.

Table: Parameters of move

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the setting or the move. |
| `at` | number | Where, or -1 for nowhere. |
| `onto` | number | Which note, bar or place goes there, or -1. |

Returns: one thing for the list of `shown`.

```spl alone
use "rules"
say move("pick", 7, 0).at
```

```result
7
```

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
