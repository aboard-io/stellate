# Types and values

<!-- language -->

A type is a kind of value: what it can hold and what can be done with it. SPL has numbers, strings, booleans, lists, maps, functions and `none`. A name has no type of its own, so the same name can hold a number now and a list later.

## The types

The function [`type`](ref/functions.md#type) gives the type of a value as a string.

Table: The types

| Type | `type` gives | Written as | Holds |
| --- | --- | --- | --- |
| Number | `num` | `60`, `2.5`, `1e3` | One number, whole or not |
| String | `str` | `"C4"` | Text |
| Boolean | `bool` | `true`, `false` | One of two answers |
| List | `list` | `[60, 64, 67]` | Values in order |
| Map | `map` | `{s: 0, n: 60}` | Values, each with a name |
| Function | `fn` | `x => x + 1` | A function value |
| None | `none` | `none` | The absence of a value |

```spl alone
say type(60)
say type("C4")
say type(true)
say type([60, 64])
say type({s: 0, n: 60})
say type(none)
```

```result
num
str
bool
list
map
none
```

There is no type for a note, a chord or a color. A note is a map, a chord is a list of numbers or a string, and a color is a string.

## Numbers

There is one type of number. A number has a sign, a size and about 15 significant decimal digits, and it can be a whole number or a fraction. A whole number is exact up to 9,007,199,254,740,991.

```spl alone
say 7 / 2
say 6 / 2
say 0.1 + 0.2
```

```result
3.5
3
0.30000000000000004
```

A fraction such as 0.1 is held as the nearest value that the program can store. Compare fractions with a margin, as in `abs(a - b) < 0.001`.

Two results of arithmetic are not ordinary numbers. The first, `Infinity`, is a number past the largest one, which is about 1.8 times 10 to the power 308. The second, `NaN`, meaning not a number, is the result of a sum that has no answer.

```spl alone
say 1e400
say sqrt(-1)
say sqrt(-1) == sqrt(-1)
```

```result
Infinity
NaN
false
```

`NaN` is not equal to anything, itself included. No operator of SPL raises an error for `NaN` or `Infinity`, but a command that receives one can refuse it. Division by zero is an error, not `Infinity`.

Numbers are shown without zeros at the end. A number of 1e21 or more, or one below 0.000001, is shown with an exponent.

## Strings

A string holds up to 65,536 UTF-16 code units. Some characters take two units. [String literals](spl-lexical.md#string-literals) describes how one is written. Characters are counted from 0, and `text[i]` reads one of them.

```spl alone
let title = "Night bus"
say len(title)
say title[0]
say slice(title, 0, 5)
say f"{title}, {2}"
```

```result
9
N
Night
Night bus, 2
```

A string cannot be changed in place. A function such as `upper` returns a new string.

```text wrong
let title = "night bus"
title[0] = "N"
```

```result
Line 2: Only a list or a map has parts to set
```

Length counts the units in which the browser stores text. Most characters are one unit. An emoji and some rare characters are two or more.

## Booleans

`true` and `false` are the two booleans. A comparison gives one. So do `not`, `and`, `or`, and the functions `has`, `any` and `all`.

## Truth

`if`, `elif`, `while`, `not`, `and`, `or` and `? :` accept a value of any type. Five values count as false, and every other value counts as true.

Table: What counts as false

| Value | Counts as |
| --- | --- |
| `false` | False |
| `none` | False |
| `0` | False |
| `NaN` | False |
| `""`, the empty string | False |
| `[]` and `{}`, an empty list and an empty map | True |
| `"0"`, `"false"` and any other string | True |

```spl alone
for x in [0, "", none, [], {}, "0"]
  say f"{x} counts as " + (x ? "true" : "false")
end
```

```result
0 counts as false
 counts as false
none counts as false
[] counts as true
{} counts as true
0 counts as true
```

To test for an empty list, compare its length: `len(xs) == 0`.

## Lists

A list holds up to 65,536 values in order. They can be of different types, and a list can hold other lists. The first place is 0. The last item is also at place -1.

```spl alone
let tones = [60, 63, 67]
push(tones, 70)
tones[1] = 64
say tones
say f"{tones[0]} to {tones[-1]}"
say len(tones)
```

```result
[60, 64, 67, 70]
60 to 70
4
```

A list grows with [`push`](ref/functions.md#push) and shrinks with [`pop`](ref/functions.md#pop). Setting a place that is not there is an error, not a way to add one.

```text wrong
let tones = [60, 63]
tones[2] = 67
```

```result
Line 2: There is no place 2 in a list of 2
```

[`list`](ref/functions.md#list) makes a list of a given length, and `a..b by c` makes a list of numbers at equal distances. `+` joins two lists into a new one.

## Maps

A map holds values that each have a name. The names are strings, and a name occurs once. A note, a track and the whole song are maps.

```spl alone
let note = {s: 0, n: 69, l: 4, v: 100}
note.v = 80
note.a = 1
say note
say note.n
say keys(note)
```

```result
{s: 0, n: 69, l: 4, v: 80, a: 1}
69
["s", "n", "l", "v", "a"]
```

In a map literal, a name is a word or a string. The string form allows spaces and any other characters. Read such a part with square brackets.

```spl alone
let level = {kick: 90, "open hat": 60}
say level["open hat"]
level["low tom"] = 70
say len(level)
```

```result
60
3
```

Setting a part that does not exist makes it. SPL has no way to remove a name from a map. Set the part to `none`, or build a new map without it.

The names are kept in the order in which they were made, with one exception. Names that are whole numbers come first, from low to high.

```spl alone
let m = {b: 1, a: 2}
m[10] = "ten"
m[2] = "two"
say m
```

```result
{2: "two", 10: "ten", b: 1, a: 2}
```

Use text for keys. A number becomes text, so `m[2]` and `m["2"]` are the same part. A list joins its items with commas. Three names cannot be used in a map: `__proto__`, `prototype` and `constructor`.

## None

`none` means that there is no value. It is what these give:

- a part that is not in a map, or a place that is not in a list
- a function that ends without `return`
- a parameter that a built-in function was not given
- `pop` of an empty list, and `find` when nothing fits

`none` equals only itself. The operator [`??`](spl-expressions.md#a-value-in-place-of-none) gives another value in its place.

```spl alone
let note = {n: 60}
say note.v
say note.v ?? 100
say none == false
```

```result
none
100
false
```

## Functions as values

A function can be given a name, kept in a list and handed to another function. `x => x * 2` makes one on the spot.

```spl alone
def twice(x)
  return x * 2
end
let half = x => x / 2
let shapes = [twice, half, abs]
say [f(-6) for f in shapes]
say map([1, 2, 3], twice)
say type(half)
```

```result
[-12, -3, 6]
[2, 4, 6]
fn
```

The name of a function made with `def`, or of one of the language's own, is kept as text until it is called: `type(twice)` is `str`.

## Equality

`==` compares numbers, strings and booleans by their value. Values of different types are never equal, and no conversion takes place.

```spl alone
say 1 == 1.0
say 1 == "1"
say 1 == true
say "a" == "A"
```

```result
true
false
false
false
```

Two lists, or two maps, are equal only when they are the same one. To compare what they hold, compare their text.

```spl alone
let a = [1, 2]
let b = [1, 2]
say a == b
say str(a) == str(b)
```

```result
false
true
```

For maps, the text depends on the order in which the names were made. The functions `has` and `index` compare in the same way as `==`, so they do not find a list inside a list by what it holds.

## Copying and sharing

A number, a string or a boolean is copied when it is given to another name. A list or a map is shared. After `let b = a`, both names mean one list, and a change through either is seen through both.

```spl alone
let a = [1, 2]
let b = a
let c = copy(a)
push(b, 3)
say a
say c
```

```result
[1, 2, 3]
[1, 2]
```

The same is true of a list given to a function, stored in a map or put in another list. The function [`copy`](ref/functions.md#copy) makes a separate copy, with every list and map inside it copied too, to a depth of 32.

`list(4, [0, 0])` makes four separate lists. `[row, row]` holds one list twice.

```spl alone
let grid = list(2, [0, 0])
grid[0][0] = 1
say grid
let row = [0, 0]
let same = [row, row]
same[0][0] = 1
say same
```

```result
[[1, 0], [0, 0]]
[[1, 0], [1, 0]]
```

What `song` and `here` give is always a copy. [The song in a script](spl-song.md#what-is-a-copy) gives the consequences.

## Conversion

SPL converts a value in three places only: `+` with a string, the test of a condition, and a name of a map. Everywhere else, use a function.

Table: Functions that convert

| From | To | Write | Remark |
| --- | --- | --- | --- |
| Any value | String | `str(x)` | The form that `say` prints |
| String | Number | `num(s)` | An error when `s` is not a number |
| Fraction | Whole number | `floor(x)`, `round(x)`, `ceil(x)` | Below, nearest, above |
| Any value | Boolean | `x ? true : false` | By the rules under [Truth](#truth) |
| String | List of characters | `split(s)` | |
| String | List of words | `split(s, " ")` | |
| List | String | `join(xs, " ")` | |
| Map | List of names | `keys(m)` | |

```spl alone
say num("120") + 5
say num(" 2.5 ")
say num("") + num(true)
```

```result
125
2.5
1
```

```text wrong
let tempo = num("fast")
```

```result
Line 1: This is no number: fast
```

`num` gives 0 for an empty string and for `none`, 1 for `true`, and reads `"0x10"` as 16. Test the string before the conversion when these answers matter.

## How a value is shown

`say` and `str` show a value in this form. A string alone is shown without quotes, and inside a list or a map with them.

```spl alone
say "kick"
say ["kick", 1, true, none]
say {name: "BASS", notes: [{s: 0, n: 36}]}
```

```result
kick
["kick", 1, true, none]
{name: "BASS", notes: [{s: 0, n: 36}]}
```

Names of a map are shown without quotes, even when they have spaces.

## Units used by commands

A number has no unit in SPL. The command or function that receives it gives it one. These are the units that commands use most.

Table: Units

| Quantity | Unit | Range |
| --- | --- | --- |
| Position and length of a note | Step, a sixteenth note | From 0, fractions allowed |
| Bar in a command, as in `bar=1` | Bar, counted from 1 | |
| Section, track, pattern and pad | Place in a list, counted from 0 | |
| Pitch | Semitones. Middle C, `C4`, is 60. | 0 to 127 |
| Velocity | | 1 to 127 |
| Level, amount, chance | Percent | 0 to 100 |
| Pan | From left to right | -100 to 100 |
| Tempo | Beats per minute | 1 to 1000 |
| Key | Semitones above C | 0 to 11 |
| Switch | 0 is off, 1 is on | |

The page of each command gives its own range. [Time](spl-time.md) describes steps, beats and bars.

## Related topics

- [Expressions](spl-expressions.md)
- [Built-in functions](ref/functions.md)
- [The song in a script](spl-song.md)
- [Lexical structure](spl-lexical.md)
