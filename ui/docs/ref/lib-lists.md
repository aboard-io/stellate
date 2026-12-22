# The lists library

<!-- reference -->

The `lists` library holds small functions for lists and text that are not built in: counting, turning, flattening and padding.

```text
use "lists"
```

Table: Functions of lists

| Function | What it does |
| --- | --- |
| [`unique`](#unique) | Returns the list with each value once, in the order in which each first comes. |
| [`tally`](#tally) | Returns how many times a value is in a list. |
| [`wrap_at`](#wrap-at) | Returns the item at a place, going round the list. |
| [`rotate_list`](#rotate-list) | Returns the list turned to the left. |
| [`flatten`](#flatten) | Returns one list from the lists inside a list, laid end to end. |
| [`lerp`](#lerp) | Returns a value on the way from one number to another. |
| [`pad_left`](#pad-left) | Returns a value as text, with a character put before it until it is long enough. |
| [`pad_right`](#pad-right) | Returns a value as text, with a character put after it until it is long enough. |

## unique

```text
unique(xs)
```

Returns the list with each value once, in the order in which each first comes.

Table: Parameters of unique

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` | list | The list. It is not changed. |

Returns: a new list.

> **Note:** Two lists or maps with the same content count as different values.

```spl alone
use "lists"
say unique([67, 60, 67, 64, 60])
say unique([])
```

```result
[67, 60, 64]
[]
```

See also: [`tally`](lib-lists.md#tally), [`has`](functions.md#has).

## tally

```text
tally(xs, v)
```

Returns how many times a value is in a list.

Table: Parameters of tally

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` | list | The list. It is not changed. |
| `v` | any value | The value to count. The type counts too: 5 is not `"5"`. |

Returns: a whole number, 0 or more.

```spl alone
use "lists"
let bar = split("x..x..x.")
say tally(bar, "x")
say tally(bar, "o")
```

```result
3
0
```

See also: [`unique`](lib-lists.md#unique), [`len`](functions.md#len).

## wrap_at

```text
wrap_at(xs, i)
```

Returns the item at a place, going round the list. A place past the end starts again from the first item, and -1 is the last.

Table: Parameters of wrap_at

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` | list | The list. It is not changed. |
| `i` | number | The place, counted from 0. Any whole number works. |

Returns: the item, or `none` when `i` is not whole.

Errors: `Give wrap_at a list with something in it.` when the list is empty.

```spl alone
use "lists"
let chord = [60, 64, 67]
for i in range(5)
  say wrap_at(chord, i)
end
say wrap_at(chord, -1)
```

```result
60
64
67
60
64
67
```

See also: [`rotate_list`](lib-lists.md#rotate-list), [`flatten`](lib-lists.md#flatten).

## rotate_list

```text
rotate_list(xs, k)
```

Returns the list turned to the left. The items that leave the front come back at the end.

Table: Parameters of rotate_list

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` | list | The list. It is not changed. |
| `k` | number | How many places, a whole number. Below 0 it turns to the right. |

Returns: a new list of the same length.

```spl alone
use "lists"
say rotate_list([1, 2, 3, 4], 1)
say rotate_list([1, 2, 3, 4], -1)
say rotate_list([1, 2, 3, 4], 5)
```

```result
[2, 3, 4, 1]
[4, 1, 2, 3]
[2, 3, 4, 1]
```

See also: [`wrap_at`](lib-lists.md#wrap-at), [`reverse`](functions.md#reverse).

## flatten

```text
flatten(xs)
```

Returns one list from the lists inside a list, laid end to end. It opens one level: a list deeper inside stays a list.

Table: Parameters of flatten

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` | list | The list. It is not changed. |

Returns: a new list.

```spl alone
use "lists"
say flatten([[60, 64], 67, [72]])
say flatten([1, [2, [3]], []])
```

```result
[60, 64, 67, 72]
[1, 2, [3]]
```

See also: [`unique`](lib-lists.md#unique), [`push`](functions.md#push).

## lerp

```text
lerp(a, b, t)
```

Returns a value on the way from one number to another.

Table: Parameters of lerp

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | number | The value at 0. |
| `b` | number | The value at 1. |
| `t` | number | How far along the way: 0.5 is halfway. Below 0 and above 1 it goes past the ends. |

Returns: a number, not rounded.

```spl alone
use "lists"
for i in range(5)
  say lerp(40, 100, i / 4)
end
say lerp(0, 10, 2)
```

```result
40
55
70
85
100
20
```

See also: [`ramp`](lib-songs.md#ramp), [`clamp`](functions.md#clamp).

## pad_left

```text
pad_left(x, n, ch)
```

Returns a value as text, with a character put before it until it is long enough.

Table: Parameters of pad_left

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | The value to write. |
| `n` | number | The length to reach, in characters. A text that is already as long stays whole. |
| `ch` | string | The character to add. One with more letters can make the result longer than `n`. |

Returns: a string.

Errors: `Pad with a letter, such as "0" or " ".` when `ch` is empty.

```spl alone
use "lists"
say pad_left(7, 3, "0")
say pad_left("1234", 3, "0")
```

```result
007
1234
```

See also: [`pad_right`](lib-lists.md#pad-right), [`str`](functions.md#str).

## pad_right

```text
pad_right(x, n, ch)
```

Returns a value as text, with a character put after it until it is long enough.

Table: Parameters of pad_right

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | The value to write. |
| `n` | number | The length to reach, in characters. A text that is already as long stays whole. |
| `ch` | string | The character to add. One with more letters can make the result longer than `n`. |

Returns: a string.

Errors: `Pad with a letter, such as "0" or " ".` when `ch` is empty.

```spl alone
use "lists"
for name in ["KICK", "HAT"]
  say pad_right(name, 6, ".") + "x..x"
end
```

```result
KICK..x..x
HAT...x..x
```

See also: [`pad_left`](lib-lists.md#pad-left), [`join`](functions.md#join).

## Related topics

- [SPL, a tour](../spl.md)
- [Types and values](../spl-types.md)
