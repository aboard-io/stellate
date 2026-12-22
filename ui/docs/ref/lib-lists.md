# The lists library

<!-- reference -->

LISTS, part of SPL's standard library: the small things done to lists and words that SPL's own functions leave out.

```text
use "lists"
```

Table: Functions of lists

| Function | What it does |
| --- | --- |
| [`unique`](#unique) | The list with each value once, in the order first met. |
| [`tally`](#tally) | How many times V is in the list. |
| [`wrap_at`](#wrap-at) | The place I of the list, going round: -1 the last, len(xs) the first again. |
| [`rotate_list`](#rotate-list) | The list turned K places to the left: rotate_list([1, 2, 3], 1) is [2, 3, 1]. |
| [`flatten`](#flatten) | Lists inside the list laid end to end, one level deep. |
| [`lerp`](#lerp) | The value T of the way from A to B: 0 is A, 1 is B, 0.5 halfway. |
| [`pad_left`](#pad-left) | A value as words, filled out to N letters with CH before it (or after it, pad_right). |
| [`pad_right`](#pad-right) |  |

## unique

```text
unique(xs)
```

The list with each value once, in the order first met.

Table: Parameters of unique

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` |  |  |

## tally

```text
tally(xs, v)
```

How many times V is in the list.

Table: Parameters of tally

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` |  |  |
| `v` |  |  |

## wrap_at

```text
wrap_at(xs, i)
```

The place I of the list, going round: -1 the last, len(xs) the first again.

Table: Parameters of wrap_at

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` |  |  |
| `i` |  |  |

## rotate_list

```text
rotate_list(xs, k)
```

The list turned K places to the left: rotate_list([1, 2, 3], 1) is [2, 3, 1].

Table: Parameters of rotate_list

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` |  |  |
| `k` |  |  |

## flatten

```text
flatten(xs)
```

Lists inside the list laid end to end, one level deep.

Table: Parameters of flatten

| Parameter | Type | Description |
| --- | --- | --- |
| `xs` |  |  |

## lerp

```text
lerp(a, b, t)
```

The value T of the way from A to B: 0 is A, 1 is B, 0.5 halfway.

Table: Parameters of lerp

| Parameter | Type | Description |
| --- | --- | --- |
| `a` |  |  |
| `b` |  |  |
| `t` |  |  |

## pad_left

```text
pad_left(x, n, ch)
```

A value as words, filled out to N letters with CH before it (or after it, pad_right).

Table: Parameters of pad_left

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `n` |  |  |
| `ch` |  |  |

## pad_right

```text
pad_right(x, n, ch)
```

Table: Parameters of pad_right

| Parameter | Type | Description |
| --- | --- | --- |
| `x` |  |  |
| `n` |  |  |
| `ch` |  |  |
