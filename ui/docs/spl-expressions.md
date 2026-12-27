# Expressions

<!-- language -->

An expression is a part of a script that has a value. A literal, a name, a call and two values joined by an operator are expressions. An expression stands after `=`, after `say`, in the brackets of a call, in an argument of a command, and wherever a statement needs a value.

## Simple expressions

Table: Expressions without an operator

| Expression | Value |
| --- | --- |
| `60`, `2.5` | The number |
| `"C4"` | The string |
| `true`, `false`, `none` | The value of that name |
| `name` | The value that the name has now |
| `song`, `here` | [The song and the place in it](spl-song.md), as they are now |
| `f` | The function `f`. [Functions as values](spl-types.md#functions-as-values) |
| `f(a, b)` | What the function returns |
| `[a, b]` | A new list |
| `{a: 1, b: 2}` | A new map |
| `(a)` | The value of `a` |

A name that has no value is an error. The message names a near spelling when there is one.

```text wrong
let counter = 1
say countr
```

```result
Line 2: There is no name countr. Did you mean counter?
```

## Precedence

Precedence is the order in which operators take their values when there are no brackets. An operator higher in this table takes its values first.

Table: Operators, from the first applied to the last

| Level | Operators | Work | Groups from |
| --- | --- | --- | --- |
| 1 | `x[i]` `x.name` `x?.name` `x?.[i]` `f(x)` | Part, call | Left |
| 2 | `-x` | Minus | |
| 3 | `*` `/` `%` | Multiply, divide, remainder | Left |
| 4 | `+` `-` | Add or join, subtract | Left |
| 5 | `<` `<=` `>` `>=` | Order | Left |
| 6 | `==` `!=` | Equality | Left |
| 7 | `not` | Opposite | |
| 8 | `and` | Both | Left |
| 9 | `or` | Either | Left |
| 10 | `??` | In place of `none` | Left |
| 11 | `a ? b : c` | Choice | Right |

```spl alone
say 2 + 3 * 4
say (2 + 3) * 4
say 10 - 3 - 2
say not 1 == 2
say -2 * 3
```

```result
14
20
5
true
-6
```

`not 1 == 2` means `not (1 == 2)`, because equality is applied before `not`.

Two consequences need care.

- `??` is applied after every operator except the conditional. `x ?? 0 + 1` means `x ?? (0 + 1)`. Write `(x ?? 0) + 1`.
- Comparisons do not chain. `1 < x < 5` compares `true` or `false` with 5, and is an error. Write `1 < x and x < 5`.

```text wrong
let x = 3
say 1 < x < 5
```

```result
Line 2: < wants numbers, not true
```

## Arithmetic

Table: Arithmetic operators

| Operator | Types | Result |
| --- | --- | --- |
| `a + b` | Two numbers | The sum |
| `a + b` | One side or both a string | A string: both values as text, joined |
| `a + b` | Two lists | A new list: the items of `a`, and after them those of `b` |
| `a - b` | Two numbers | The difference |
| `a * b` | Two numbers | The product |
| `a / b` | Two numbers | The quotient, with its fraction |
| `a % b` | Two numbers | The remainder of the division, with the sign of `b` |
| `-a` | A number | The number with its sign changed |

```spl alone
say 7 / 2
say 7 % 3
say -1 % 12
say 5.5 % 2
say [1, 2] + [3]
```

```result
3.5
1
11
1.5
[1, 2, 3]
```

`%` gives a result from 0 up to `b` when `b` is above 0. A pitch class is therefore `n % 12`, for negative numbers too. There is no operator for a power or for whole division. Use `pow(a, b)` and `floor(a / b)`.

`+` groups from the left, so numbers before the first string are added first.

```spl alone
say f"{1 + 2} bars"
say f"bars: {1}{2}"
say f"bars: {1 + 2}"
```

```result
3 bars
bars: 12
bars: 3
```

A type that is not in the table is an error.

```text wrong
say 4 * "2"
```

```result
Line 1: * wants numbers, not "2"
```

```text wrong
say 1 + none
```

```result
Line 1: + wants numbers, not none
```

```text wrong
say -"4"
```

```result
Line 1: - wants a number
```

Division by zero is an error for both `/` and `%`.

```text wrong
let steps = 0
say 16 / steps
```

```result
Line 2: This divides by 0
```

## Comparison

Table: Comparison operators

| Operator | Types | Result |
| --- | --- | --- |
| `a == b` | Any | `true` when the two are [equal](spl-types.md#equality) |
| `a != b` | Any | The opposite of `==` |
| `a < b` `a <= b` `a > b` `a >= b` | Two numbers or two strings | `true` when the order is so |

Strings are ordered by the code of each character. Digits come before capital letters, and capital letters before small ones.

```spl alone
say "bass" < "kick"
say "Z" < "a"
say 1 != "1"
```

```result
true
true
true
```

```text wrong
say "4" < 5
```

```result
Line 1: < wants numbers, not "4"
```

## Logic

`not a` is `true` when `a` [counts as false](spl-types.md#truth), and `false` otherwise. `and` and `or` give `true` or `false`, never one of the values themselves.

`and` does not work out its right side when the left side is false. `or` does not when the left side is true. This allows a test that protects the one after it.

```spl alone
let xs = []
say len(xs) > 0 and xs[0].n > 60
say 5 or none
say not ""
```

```result
false
true
true
```

To use a value when it exists and another when it does not, use `??`, not `or`.

## A value in place of none

`a ?? b` is `a`, unless `a` is `none`. In that case it is `b`. The right side is worked out only when it is used. `0`, `false` and `""` are values and are kept.

```spl alone
let note = {n: 60, a: 0}
say note.v ?? 100
say note.a ?? 1
say none ?? none ?? "last"
```

```result
100
0
last
```

## The conditional

`test ? a : b` is `a` when the test counts as true, and `b` otherwise. Only the chosen side is worked out. Conditionals can be chained, and each `:` begins the next choice.

```spl alone
let v = 90
say v > 100 ? "loud" : v > 60 ? "medium" : "soft"
```

```result
medium
```

Put brackets around a conditional that is part of a larger expression.

```spl alone
let n = 1
say n + (n == 1 ? " bar" : " bars")
```

```result
1 bar
```

```text wrong
say 1 > 0 ? "yes"
```

```result
Line 1: Here a : is wanted
```

## Reading a part

Square brackets read a part by its place or its name. A dot reads a part by its name.

Table: Reading a part

| Written | On a list | On a map | On a string |
| --- | --- | --- | --- |
| `x[2]` | The third item | The part with the name `2` | The third character |
| `x[-1]` | The last item | The part with the name `-1` | `none` |
| `x["BASS"]`, `x.BASS` | The first item that is a map with the `name` `"BASS"` | The part with that name | `none` |
| `x.length` | The number of items | The part with the name `length` | `none` |

Tracks, scenes, patterns and presets are maps with a `name`, so each is found by it. Small and capital letters are the same here.

```spl alone
say song.tracks["BASS"].mode
say song.tracks["bass"].patterns[0].len
```

```result
1
16
```

Use [`len`](ref/functions.md#len) for a length. It works on all three.

The expression in the brackets can be of any kind, and parts can follow one another.

```spl alone
let kit = {pads: [{name: "KICK"}, {name: "SNARE"}]}
let i = 0
say kit.pads[i + 1].name
say kit.pads[-1].name
say [60, 64, 67][1]
say split("c4 e4", " ")[0]
```

```result
SNARE
SNARE
64
c4
```

A number literal or a string literal cannot be followed by a part. Put it in brackets.

```text wrong
say "c4 e4"[0]
```

```result
Line 1: This does not belong at the end of the line: [ 0 ]
```

```spl alone
say ("c4 e4")[0]
```

```result
c
```

## A part that is not there

Reading a part that does not exist gives `none`. So does reading any part of `none`, of a number or of a boolean. A chain of parts ends in `none` when any part of it is missing, and no error is raised.

```spl alone
let xs = [1, 2]
say xs[5]
say xs[0.5]
say song.tracks[40].patterns[0].notes
```

```result
none
none
none
```

A name that does not exist is still an error. Only parts can be missing.

`?.` reads a part in the same way as `.` and `[ ]`. It states to a reader of the script that the value before it may be `none`. The result is the same without it.

```spl alone
let note = none
say note?.n
say note?.["n"] ?? "no note"
```

```result
none
no note
```

Setting is stricter than reading. [Assignment](spl-statements.md#assignment) describes it.

## Slicing

SPL has no sign for a slice. The function [`slice`](ref/functions.md#slice) returns the items from one place up to, and not including, another. Negative places count from the end.

```spl alone
let xs = [10, 20, 30, 40]
say slice(xs, 1, 3)
say slice(xs, -2)
say slice("C#4", 0, 2)
```

```result
[20, 30]
[30, 40]
C#
```

## Calls

A call is the name of a function, a round bracket, the values and a closing bracket. The value of the call is what the function returns, or `none`.

```spl alone
say max(3, 9, 4)
say len(split("a b c", " "))
```

```result
9
3
```

A space before the round bracket is allowed. A value that is a function can be called too, such as an entry of a map. What is called must be a function.

```text wrong
let m = {}
say m.play(1)
```

```result
Line 2: Only a function can be called, not none
```

A built-in function reads a missing value as `none` and ignores a value too many. A function made with `def` needs the exact number. [Functions](spl-functions.md) describes both.

## List and map expressions

Each time a list or a map literal is reached, a new list or map is made. The values inside are worked out from left to right.

```spl alone
let rows = []
for i in 0..2
  push(rows, [i, i * 2])
end
say rows
say {a: 1, a: 2}
```

```result
[[0, 0], [1, 2]]
{a: 2}
```

When a name occurs twice in a map literal, the last value is kept.

```text wrong
say {1: "one"}
```

```result
Line 1: A map's names are words, or text in quotes: {a: 1, "b c": 2}
```

```text wrong
say {a: 1 b: 2}
```

```result
Line 1: Here a , is wanted
```

## An expression with a control

The cell shows the notes of a chord whose third is chosen by a conditional. Turn **Minor** on to lower the third by a semitone.

```spl
use "widgets"
let minor = toggle("minor", "Minor", false)
```

```spl staff
let root = 60
let third = minor.value ? 3 : 4
[{s: 0, n: root, l: 16, v: 100}, {s: 0, n: root + third, l: 16, v: 100}, {s: 0, n: root + 7, l: 16, v: 100}]
```

## Related topics

- [Statements](spl-statements.md)
- [Types and values](spl-types.md)
- [Order of evaluation](spl-evaluation.md#order-of-evaluation)
- [Built-in functions](ref/functions.md)
