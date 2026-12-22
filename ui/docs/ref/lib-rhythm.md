# The rhythm library

<!-- reference -->

The `rhythm` library reads a drawn rhythm, counts steps aloud, and calculates with exact fractions of a beat.

```text
use "rhythm"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

A fraction of a beat is a map: `{count: 1, parts: 3}` is one third of a quarter note. Fractions stay exact when they are added, so three thirds are one beat.

Table: Functions of rhythm

| Function | What it does |
| --- | --- |
| [`grid_hits`](#grid-hits) | Returns the steps on which a drawn rhythm has a hit. |
| [`count_aloud`](#count-aloud) | Returns the words with which a musician counts a step. |
| [`fraction`](#fraction) | Returns a duration in beats as a fraction in its lowest terms. |
| [`fraction_add`](#fraction-add) | Returns the sum of two fractions of a beat, in its lowest terms. |
| [`fraction_steps`](#fraction-steps) | Returns a fraction of a beat as a number of steps, with four steps to a beat. |

## grid_hits

```text
grid_hits(text)
```

Returns the steps on which a drawn rhythm has a hit.

Table: Parameters of grid_hits

| Parameter | Type | Description |
| --- | --- | --- |
| `text` | string | One character for each step. `.`, `-` and a space are rests, and any other character is a hit. A `/` between bars is not counted. |

Returns: a list of steps, counted from 0.

```spl alone
use "rhythm"
say grid_hits("x..x..x.")
say grid_hits("x..X|x...")
say grid_hits("....")
```

```result
[0, 3, 6]
[0, 3, 4]
[]
```

See also: [`onsets`](lib-euclid.md#onsets), [`drum_grid`](lib-notes.md#drum-grid).

## count_aloud

```text
count_aloud(i, per_beat)
```

Returns the words with which a musician counts a step.

Table: Parameters of count_aloud

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | number | The step, a whole number counted from 0. |
| `per_beat` | number | How many steps a beat has. For 2, 3, 4 and 6 there are words. For any other number the result is the beat and the step in it, as in `"2.3"`. |

Returns: a string. The first step of a beat is the number of the beat alone, counted from 1.

```spl alone
use "rhythm"
for i in range(5)
  say count_aloud(i, 4)
end
say count_aloud(4, 3)
say count_aloud(7, 5)
```

```result
1
1 e
1 and
1 a
2
2 trip
2.3
```

See also: [`grid_hits`](lib-rhythm.md#grid-hits), [`fraction`](lib-rhythm.md#fraction).

## fraction

```text
fraction(count, parts)
```

Returns a duration in beats as a fraction in its lowest terms.

Table: Parameters of fraction

| Parameter | Type | Description |
| --- | --- | --- |
| `count` | number | How many parts, a whole number, 0 or more. |
| `parts` | number | How many parts make a beat, a whole number, 1 or more. |

Returns: a map with `count` and `parts`.

Errors: `Use whole numbers of beat parts and a positive denominator.` when a value is not whole, `count` is below 0 or `parts` is below 1. It gives `This beat fraction exceeds the exact integer range.` when a value is above 9007199254740991. It gives `Simplify this rhythm before combining more subdivisions.` when a value of the result is above 67108863.

```spl alone
use "rhythm"
say fraction(4, 8)
say fraction(3, 2)
say fraction(0, 8)
```

```result
{count: 1, parts: 2}
{count: 3, parts: 2}
{count: 0, parts: 1}
```

See also: [`fraction_add`](lib-rhythm.md#fraction-add), [`fraction_steps`](lib-rhythm.md#fraction-steps).

## fraction_add

```text
fraction_add(a, b)
```

Returns the sum of two fractions of a beat, in its lowest terms.

Table: Parameters of fraction_add

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | map | A fraction, with `count` and `parts`. |
| `b` | map | The fraction to add. |

Returns: a map with `count` and `parts`.

Errors: the errors of `fraction`, when a value is not whole or the result is too large.

```spl alone
use "rhythm"
let triplet = fraction(1, 3)
let two = fraction_add(triplet, triplet)
say two
say fraction_add(two, triplet)
```

```result
{count: 2, parts: 3}
{count: 1, parts: 1}
```

See also: [`fraction`](lib-rhythm.md#fraction), [`fraction_steps`](lib-rhythm.md#fraction-steps).

## fraction_steps

```text
fraction_steps(f)
```

Returns a fraction of a beat as a number of steps, with four steps to a beat.

Table: Parameters of fraction_steps

| Parameter | Type | Description |
| --- | --- | --- |
| `f` | map | A fraction, with `count` and `parts`. |

Returns: a number. It is not whole when the fraction does not fall on a step.

```spl alone
use "rhythm"
say fraction_steps(fraction(3, 4))
say fraction_steps(fraction(1, 3))
```

```result
3
1.3333333333333333
```

See also: [`fraction`](lib-rhythm.md#fraction), [`score`](lib-music.md#score).

## Related topics

- [Rhythm from numbers](../rhythm.md)
- [The score](../score.md)
