# The parts library

<!-- reference -->

PARTS (docs/INSTRUMENT.md 12): an instrument in a few lines. Name what plays it, what rings and what sends the sound.

```text
use "parts"
```

It brings in [`instrument`](lib-instrument.md), and their functions work too.

Table: Functions of parts

| Function | What it does |
| --- | --- |
| [`part_words`](#part-words) | The vocabulary. |
| [`make_part`](#make-part) | A part before it is joined, its settings checked and filled in. |
| [`pluck`](#pluck) |  |
| [`hammer`](#hammer) |  |
| [`strike`](#strike) |  |
| [`bow`](#bow) |  |
| [`breath`](#breath) |  |
| [`reed`](#reed) |  |
| [`lips`](#lips) |  |
| [`slap`](#slap) |  |
| [`wind`](#wind) |  |
| [`string`](#string) |  |
| [`pipe`](#pipe) |  |
| [`flue`](#flue) |  |
| [`tube`](#tube) |  |
| [`bar`](#bar) |  |
| [`membrane`](#membrane) |  |
| [`plate`](#plate) |  |
| [`board`](#board) |  |
| [`bolt`](#bolt) |  |
| [`rubber`](#rubber) |  |
| [`rattle`](#rattle) |  |
| [`body`](#body) |  |
| [`bell`](#bell) |  |
| [`air`](#air) |  |
| [`room`](#room) |  |
| [`cannot_play`](#cannot-play) | Why one part cannot play another, or "" when it can. |
| [`players_of`](#players-of) |  |
| [`if_air`](#if-air) |  |
| [`put_part`](#put-part) | Put a part in the instrument under its word (a second one: word2), and give back its id. |
| [`find_part`](#find-part) |  |
| [`build`](#build) | THE JOIN: the parts in the order the sound goes through them. |
| [`level_for`](#level-for) | How loud each player makes each thing that rings (dB, measured with every setting as it comes, three keys): the parts are in newtons and pascals, so a reed on a string is a thousandth of a hammer on one. |
| [`fix`](#fix) | Wedge a bolt, a rubber or a rattle on a string, `place` of the way from its near end (past where it is played). |
| [`tune_by_fundamental`](#tune-by-fundamental) | What the tuning pass listens to: each note's lowest partial, for a sound whose others are not its harmonics (without this, the period of the whole). |
| [`tune_by_harmonics`](#tune-by-harmonics) | Or its first six harmonics together, for a string left alone beside strings with something wedged on them. |
| [`touch`](#touch) | Velocity: how hard the softest key plays it and the loudest, 0 to 1. |
| [`ring_on`](#ring-on) | The key let go: ring on, or damped after so many seconds. |
| [`damp_after`](#damp-after) |  |
| [`knob`](#knob) | A knob on the card: what it moves ("slap.speed", or a list of them) from lo to hi. |
| [`word_of`](#word-of) | A part's word from its id: string2 is a string. |

## part_words

```text
part_words()
```

The vocabulary. does: plays, rings, shares (a soundboard), sends, or holds (wedged on a string by fix). moves: what it touches, solid or air. takes: each setting, [the engine's name for it, where it starts].

## make_part

```text
make_part(word, given)
```

A part before it is joined, its settings checked and filled in.

Table: Parameters of make_part

| Parameter | Type | Description |
| --- | --- | --- |
| `word` |  |  |
| `given` |  |  |

## pluck

```text
pluck(s)
```

Table: Parameters of pluck

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## hammer

```text
hammer(s)
```

Table: Parameters of hammer

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## strike

```text
strike(s)
```

Table: Parameters of strike

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## bow

```text
bow(s)
```

Table: Parameters of bow

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## breath

```text
breath(s)
```

Table: Parameters of breath

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## reed

```text
reed(s)
```

Table: Parameters of reed

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## lips

```text
lips(s)
```

Table: Parameters of lips

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## slap

```text
slap(s)
```

Table: Parameters of slap

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## wind

```text
wind(s)
```

Table: Parameters of wind

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## string

```text
string(s)
```

Table: Parameters of string

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## pipe

```text
pipe(s)
```

Table: Parameters of pipe

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## flue

```text
flue(s)
```

Table: Parameters of flue

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## tube

```text
tube(s)
```

Table: Parameters of tube

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## bar

```text
bar(s)
```

Table: Parameters of bar

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## membrane

```text
membrane(s)
```

Table: Parameters of membrane

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## plate

```text
plate(s)
```

Table: Parameters of plate

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## board

```text
board(s)
```

Table: Parameters of board

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## bolt

```text
bolt(s)
```

Table: Parameters of bolt

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## rubber

```text
rubber(s)
```

Table: Parameters of rubber

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## rattle

```text
rattle(s)
```

Table: Parameters of rattle

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## body

```text
body(s)
```

Table: Parameters of body

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## bell

```text
bell(s)
```

Table: Parameters of bell

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## air

```text
air(s)
```

Table: Parameters of air

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## room

```text
room(s)
```

Table: Parameters of room

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## cannot_play

```text
cannot_play(x, r, alone)
```

Why one part cannot play another, or "" when it can.

Table: Parameters of cannot_play

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `r` |  |  |
| `alone` |  |  |

## players_of

```text
players_of(moves)
```

Table: Parameters of players_of

| Parameter | Type | Description |
| --- | --- | --- |
| `moves` |  |  |

## if_air

```text
if_air(moves, a, b)
```

Table: Parameters of if_air

| Parameter | Type | Description |
| --- | --- | --- |
| `moves` |  |  |
| `a` |  |  |
| `b` |  |  |

## put_part

```text
put_part(i, p)
```

Put a part in the instrument under its word (a second one: word2), and give back its id.

Table: Parameters of put_part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `p` |  |  |

## find_part

```text
find_part(i, id)
```

Table: Parameters of find_part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `id` |  |  |

## build

```text
build(name, line)
```

THE JOIN: the parts in the order the sound goes through them.

Table: Parameters of build

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `line` |  |  |

## level_for

```text
level_for(player, r, out)
```

How loud each player makes each thing that rings (dB, measured with every setting as it comes, three keys): the parts are in newtons and pascals, so a reed on a string is a thousandth of a hammer on one. build() evens them.

Table: Parameters of level_for

| Parameter | Type | Description |
| --- | --- | --- |
| `player` |  |  |
| `r` |  |  |
| `out` |  |  |

## fix

```text
fix(i, thing, on, place)
```

Wedge a bolt, a rubber or a rattle on a string, `place` of the way from its near end (past where it is played).

Table: Parameters of fix

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `thing` |  |  |
| `on` |  |  |
| `place` |  |  |

## tune_by_fundamental

```text
tune_by_fundamental(i)
```

What the tuning pass listens to: each note's lowest partial, for a sound whose others are not its harmonics (without this, the period of the whole).

Table: Parameters of tune_by_fundamental

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## tune_by_harmonics

```text
tune_by_harmonics(i)
```

Or its first six harmonics together, for a string left alone beside strings with something wedged on them.

Table: Parameters of tune_by_harmonics

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## touch

```text
touch(i, soft, loud)
```

Velocity: how hard the softest key plays it and the loudest, 0 to 1.

Table: Parameters of touch

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `soft` |  |  |
| `loud` |  |  |

## ring_on

```text
ring_on(i)
```

The key let go: ring on, or damped after so many seconds.

Table: Parameters of ring_on

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## damp_after

```text
damp_after(i, ids, seconds)
```

Table: Parameters of damp_after

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `ids` |  |  |
| `seconds` |  |  |

## knob

```text
knob(i, name, tip, what, lo, hi)
```

A knob on the card: what it moves ("slap.speed", or a list of them) from lo to hi. It starts where the part was set, and moves by ratio when both ends are above zero.

Table: Parameters of knob

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |
| `name` |  |  |
| `tip` |  |  |
| `what` |  |  |
| `lo` |  |  |
| `hi` |  |  |

## word_of

```text
word_of(id)
```

A part's word from its id: string2 is a string.

Table: Parameters of word_of

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
