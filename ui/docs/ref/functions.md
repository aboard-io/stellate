# Built-in functions

<!-- reference -->

The built-in functions are the 52 functions that every SPL script has without a `use` line. They work on numbers, text, lists and maps, and none of them changes the song.

A function stands in an expression: its name, then its values in round brackets. In the lines at the top of an entry, `...` stands for more values of the same kind. Where a function has more than one line, each is a way to call it.

- **Places.** The first place of a list or a string is 0. Reading a place that is not there, as in `list[99]`, gives `none` and no error. In a list, `list[-1]` is the last item.
- **Values that are left out.** A value that is not given is read as `none`, and a value too many is ignored. Neither gives an error of its own, except where an entry says so.
- **Numbers.** `NaN` means not a number, and `Infinity` means past every limit. They come from sums that have no result. They are not errors.
- **True and false.** `false`, `none`, 0, `NaN` and `""` count as false. Everything else counts as true, an empty list and an empty map included.
- **New values.** `push`, `pop` and `seed` change something. All the others leave their values as they are and return a new one.
- **Names.** The name of a built-in function cannot be the name of a function in a script: `MAX IS RESERVED (ONE OF SPL'S OWN FUNCTIONS): PICK ANOTHER NAME`.
- **Errors.** A message is in capital letters and comes with the number of its line. The script stops there.

Table: Built-in functions

| Function | What it does |
| --- | --- |
| [`abs`](#abs) | Returns the size of a number without its sign. |
| [`all`](#all) | Tells whether a function is true for every item of a list. |
| [`any`](#any) | Tells whether a function is true for one or more items of a list. |
| [`atan2`](#atan2) | Returns the angle of the point that is `x` to the right and `y` up from the center. |
| [`call`](#call) | Runs a function whose name is held in a variable, and returns its result. |
| [`ceil`](#ceil) | Returns the smallest whole number that is not below a number. |
| [`clamp`](#clamp) | Returns a number held between two limits. |
| [`copy`](#copy) | Returns a copy of a value, with every list and map inside it copied too. |
| [`cos`](#cos) | Returns the cosine of an angle. |
| [`exp`](#exp) | Returns the number e, about 2.718, raised to a power. |
| [`fill`](#fill) | Returns a value filled in from a default: what is given wins, and the default supplies the rest. |
| [`filter`](#filter) | Returns the items of a list for which a function is true, in the same order. |
| [`find`](#find) | Returns the first item of a list for which a function is true. |
| [`float32`](#float32) | Returns the nearest number that the sound engine can hold in 32 bits. |
| [`floor`](#floor) | Returns the largest whole number that is not above a number. |
| [`format`](#format) | Returns a text in which each name in braces is replaced by its value from a map. |
| [`has`](#has) | Tells whether a map has a name, a list holds a value, or a text holds another text. |
| [`index`](#index) | Returns the first place at which a list holds a value, or at which one text stands in another. |
| [`join`](#join) | Returns the items of a list as one text. |
| [`keys`](#keys) | Returns the names in a map. |
| [`kind_tones`](#kind-tones) |  |
| [`knobvalue`](#knobvalue) | Returns the place from 0 to 100 at which a control has a value that is written with its unit. |
| [`len`](#len) | Returns how many items a list has, how many characters a string has, or how many names a map has. |
| [`list`](#list) | Returns a list with the same value in every place. |
| [`log`](#log) | Returns the natural logarithm of a number, which is the power of e that gives it. |
| [`log2`](#log2) | Returns the logarithm of a number to base 2: how many times 1 is doubled to reach it. |
| [`lower`](#lower) | Returns a text in small letters. |
| [`map`](#map) | Returns a list with the result of a function for each item of another list. |
| [`max`](#max) | Returns the largest of its values. |
| [`min`](#min) | Returns the smallest of its values. |
| [`num`](#num) | Returns the number that a text holds. |
| [`pick`](#pick) | Returns a random item of a list. |
| [`pop`](#pop) | Takes the last item off a list and returns it. |
| [`pow`](#pow) | Returns a number raised to a power. |
| [`push`](#push) | Adds a value at the end of a list. |
| [`rand`](#rand) | Returns the next random number. |
| [`randint`](#randint) | Returns a random whole number between two limits. |
| [`range`](#range) | Returns a list of numbers at equal distances. |
| [`read_kind`](#read-kind) |  |
| [`reverse`](#reverse) | Returns a list or a text from its end to its start. |
| [`round`](#round) | Returns the whole number nearest to a number. |
| [`scale_steps`](#scale-steps) |  |
| [`seed`](#seed) | Sets the starting point of the random functions. |
| [`sign`](#sign) | Returns the direction of a number: -1 below zero, 1 above zero and 0 for zero. |
| [`sin`](#sin) | Returns the sine of an angle. |
| [`slice`](#slice) | Returns a part of a list or of a string. |
| [`sort`](#sort) | Returns a list in rising order. |
| [`split`](#split) | Returns the parts of a text that stand between a separator. |
| [`sqrt`](#sqrt) | Returns the square root of a number. |
| [`str`](#str) | Returns a value as text, in the form that `say` prints. |
| [`sum`](#sum) | Returns the total of a list of numbers. |
| [`tan`](#tan) | Returns the tangent of an angle. |
| [`trim`](#trim) | Returns a text without the spaces, tabs and line ends at its start and its end. |
| [`type`](#type) | Returns the name of the type of a value. |
| [`upper`](#upper) | Returns a text in capital letters. |

## abs

```text
abs(x)
```

Returns the size of a number without its sign.

Table: Parameters of abs

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number, whole or not. |

Returns: a number, 0 or more.

Errors: `ABS WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say abs(60 - 67)
say abs(67 - 60)
say abs(0)
```

```result
7
7
0
```

See also: [`sign`](functions.md#sign), [`min`](functions.md#min), [`max`](functions.md#max), [`interval`](lib-pitch.md#interval).

## all

```text
all(list, f)
```

Tells whether a function is true for every item of a list. It stops at the first item that fails.

Table: Parameters of all

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. |
| `f` | function | The name of a function, bare or in double quotes: one of your own, one of a library, or one on this page. It gets one item. `false`, `none`, 0, `NaN` and empty text count as false. A function of your own with two parameters also gets the place, counted from 0. |

Returns: `true` or `false`. An empty list gives `true`.

Errors: `ALL WANTS A LIST` when the first value is not a list. It gives `ALL WANTS A FUNCTION'S NAME` when the second is a text or a value that names no function, and `NO NAME DOUBLE` when a bare name `double` is nowhere. It gives `ALL WANTS (LIST, FN)` when there are not two values. It gives `ALL RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: use `for`.

```spl alone
def white(key)
  return has([0, 2, 4, 5, 7, 9, 11], key % 12)
end
say all([60, 64, 67], white)
say all([60, 63, 67], white)
say all([], white)
```

```result
true
false
true
```

See also: [`any`](functions.md#any), [`filter`](functions.md#filter).

## any

```text
any(list, f)
```

Tells whether a function is true for one or more items of a list. It stops at the first one.

Table: Parameters of any

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. |
| `f` | function | The name of a function, bare or in double quotes: one of your own, one of a library, or one on this page. It gets one item. `false`, `none`, 0, `NaN` and empty text count as false. A function of your own with two parameters also gets the place, counted from 0. |

Returns: `true` or `false`. An empty list gives `false`.

Errors: `ANY WANTS A LIST` when the first value is not a list. It gives `ANY WANTS A FUNCTION'S NAME` when the second is a text or a value that names no function, and `NO NAME DOUBLE` when a bare name `double` is nowhere. It gives `ANY WANTS (LIST, FN)` when there are not two values. It gives `ANY RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: use `for`.

```spl alone
def high(key)
  return key > 84
end
say any([60, 90], high)
say any([60, 72], high)
say any([], high)
```

```result
true
false
false
```

See also: [`all`](functions.md#all), [`find`](functions.md#find), [`has`](functions.md#has).

## atan2

```text
atan2(y, x)
```

Returns the angle of the point that is `x` to the right and `y` up from the center.

Table: Parameters of atan2

| Parameter | Type | Description |
| --- | --- | --- |
| `y` | number | The distance up. It comes first. |
| `x` | number | The distance to the right. |

Returns: an angle in radians, from about -3.1416 to 3.1416. For a point at the center it returns 0.

Errors: `ATAN2 WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
let pi = atan2(0, -1)
say pi
say atan2(1, 1) * 180 / pi
say atan2(0, 0)
```

```result
3.141592653589793
45
0
```

See also: [`sin`](functions.md#sin), [`cos`](functions.md#cos), [`tan`](functions.md#tan).

## call

```text
call(f)
call(f, a, b, ...)
```

Runs a function whose name is held in a variable, and returns its result.

Table: Parameters of call

| Parameter | Type | Description |
| --- | --- | --- |
| `f` | function | The name of a function of the script or of a library, bare or in double quotes. A function on this page does not work here. |
| `a` | any value | The first value for that function. Give as many values as it has parameters. |

Returns: what the function returns, or `none` when it returns nothing.

Errors: `CALL WANTS A FUNCTION'S NAME, NOT ABS` when the name is not one of the script or of a library. It gives `ADD TAKES 2, GOT 1. Try add(a, b)` when the number of values is wrong. It gives `CALL RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: call it by its name. It gives `CALL WANTS A FUNCTION: call(f, ...)` when nothing is given.

```spl alone
def up(key, n)
  return key + n
end
def down(key, n)
  return key - n
end
for move in [up, down]
  say call(move, 60, 7)
end
```

```result
67
53
```

See also: [`map`](functions.md#map), [SPL, a tour](../spl.md).

## ceil

```text
ceil(x)
```

Returns the smallest whole number that is not below a number. A negative number moves toward zero.

Table: Parameters of ceil

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number. |

Returns: a whole number.

Errors: `CEIL WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
let steps = 40
say ceil(steps / 16)
say ceil(3)
say ceil(-1.5)
```

```result
3
3
-1
```

See also: [`floor`](functions.md#floor), [`round`](functions.md#round).

## clamp

```text
clamp(x, low, high)
```

Returns a number held between two limits. A number below the lower limit becomes the lower limit, and one above the upper limit becomes the upper limit.

Table: Parameters of clamp

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The number to hold. |
| `low` | number | The lower limit. |
| `high` | number | The upper limit. |

Returns: a number from `low` to `high`.

Errors: `CLAMP WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

> **Note:** When `low` is above `high`, the result is `low`.

> **Note:** Give all three values. With one left out the result is `NaN`, and there is no error.

```spl alone
say clamp(140, 0, 127)
say clamp(-5, 0, 127)
say clamp(64, 0, 127)
say clamp(5, 10, 0)
```

```result
127
0
64
10
```

See also: [`min`](functions.md#min), [`max`](functions.md#max).

## copy

```text
copy(x)
```

Returns a copy of a value, with every list and map inside it copied too. A change to the copy does not change the original.

Table: Parameters of copy

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | The value to copy. Numbers, text, `none`, `true` and `false` are returned as they are. |

Returns: a value equal to `x`. A list or a map more than 32 levels down becomes `none`.

> **Note:** Writing `let b = a` does not copy a list or a map: both names then hold the same one.

```spl alone
let a = [60, [64, 67]]
let same = a
let other = copy(a)
a[1][0] = 63
say same
say other
```

```result
[60, [63, 67]]
[60, [64, 67]]
```

See also: [`fill`](functions.md#fill), [`list`](functions.md#list), [`push`](functions.md#push).

## cos

```text
cos(x)
```

Returns the cosine of an angle.

Table: Parameters of cos

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | An angle in radians, not in degrees: a full turn is about 6.2832. |

Returns: a number from -1 to 1.

Errors: `COS WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
let turn = 2 * atan2(0, -1)
say cos(0)
say cos(turn / 2)
say round(cos(turn / 4))
say cos(180)
```

```result
1
-1
0
-0.5984600690578581
```

See also: [`sin`](functions.md#sin), [`tan`](functions.md#tan), [`atan2`](functions.md#atan2).

## exp

```text
exp(x)
```

Returns the number e, about 2.718, raised to a power. A falling power gives the curve of a decay.

Table: Parameters of exp

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The power. |

Returns: a number above 0. A power above about 709 gives `Infinity`, and one below about -745 gives 0.

Errors: `EXP WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say exp(0)
for i in range(4)
  say round(127 * exp(-i))
end
say exp(1000)
```

```result
1
127
47
17
6
Infinity
```

See also: [`log`](functions.md#log), [`pow`](functions.md#pow).

## fill

```text
fill(default, given)
```

Returns a value filled in from a default: what is given wins, and the default supplies the rest. It works through maps and lists at every level.

Table: Parameters of fill

| Parameter | Type | Description |
| --- | --- | --- |
| `default` | any value | The value that supplies what is missing. |
| `given` | any value | What is known. A map is filled in name by name, and a list place by place. Anything else is taken as it is, `none` included. |

Returns: a new value. Neither of the two changes.

Errors: `FILL GOES 32 DEEP AT MOST` when lists and maps stand more than 32 levels inside each other. It gives `A LIST OF 65536 AT MOST` when a list becomes longer than that.

> **Note:** A name that is given as `none` stays `none`. When all of the second value is `none`, or it is left out, the result is `none` and not the default.

```spl alone
let plain = {wave: "SAW", env: {attack: 0, release: 40}}
say fill(plain, {env: {release: 90}, pan: 20})
say fill([1, 2, 3], [9])
say fill([1], [7, 8])
say fill(plain, {wave: none}).wave
```

```result
{wave: "SAW", env: {attack: 0, release: 90}, pan: 20}
[9, 2, 3]
[7, 8]
none
```

See also: [`copy`](functions.md#copy), [`list`](functions.md#list), [Genres and the composer](../genres.md).

## filter

```text
filter(list, f)
```

Returns the items of a list for which a function is true, in the same order.

Table: Parameters of filter

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. |
| `f` | function | The name of a function, bare or in double quotes: one of your own, one of a library, or one on this page. It gets one item. The item stays unless the result is `false`, `none`, 0, `NaN` or empty text. A function of your own with two parameters also gets the place, counted from 0. |

Returns: a new list. It is empty when nothing passes.

Errors: `FILTER WANTS A LIST` when the first value is not a list. It gives `FILTER WANTS A FUNCTION'S NAME` when the second is a text or a value that names no function, and `NO NAME DOUBLE` when a bare name `double` is nowhere. It gives `FILTER WANTS (LIST, FN)` when there are not two values. It gives `FILTER RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: use `for`.

```spl alone
def low(key)
  return key < 60
end
say filter([36, 64, 48, 72], low)
say filter([72, 84], low)
say filter([3, 0, 5], abs)
```

```result
[36, 48]
[]
[3, 5]
```

See also: [`find`](functions.md#find), [`map`](functions.md#map), [`any`](functions.md#any).

## find

```text
find(list, f)
```

Returns the first item of a list for which a function is true. It does not look at the items after it.

Table: Parameters of find

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. |
| `f` | function | The name of a function, bare or in double quotes: one of your own, one of a library, or one on this page. It gets one item. The item is found unless the result is `false`, `none`, 0, `NaN` or empty text. A function of your own with two parameters also gets the place, counted from 0. |

Returns: the item itself, not its place. It returns `none` when nothing passes or the list is empty.

Errors: `FIND WANTS A LIST` when the first value is not a list. It gives `FIND WANTS A FUNCTION'S NAME` when the second is a text or a value that names no function, and `NO NAME DOUBLE` when a bare name `double` is nowhere. It gives `FIND WANTS (LIST, FN)` when there are not two values. It gives `FIND RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: use `for`.

```spl alone
def loud(note)
  return note.v > 100
end
let notes = [{n: 60, v: 90}, {n: 64, v: 120}]
say find(notes, loud)
say find([], loud)
```

```result
{n: 64, v: 120}
none
```

See also: [`filter`](functions.md#filter), [`index`](functions.md#index), [`any`](functions.md#any).

## float32

```text
float32(x)
```

Returns the nearest number that the sound engine can hold in 32 bits. Use it to compare a value of a script with a value that has been through the engine.

Table: Parameters of float32

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number. |

Returns: a number, close to `x` to about 7 digits.

Errors: `FLOAT32 WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say float32(0.5)
say float32(0.1)
say float32(0.1) == 0.1
```

```result
0.5
0.10000000149011612
false
```

See also: [`round`](functions.md#round).

## floor

```text
floor(x)
```

Returns the largest whole number that is not above a number. A negative number moves away from zero.

Table: Parameters of floor

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number. |

Returns: a whole number.

Errors: `FLOOR WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

> **Note:** The result of `floor(x / 12)` for a key number `x` is its octave plus 1, and it is correct for negative numbers too.

```spl alone
say floor(61 / 12)
say floor(2.9)
say floor(-1.5)
```

```result
5
2
-2
```

See also: [`ceil`](functions.md#ceil), [`round`](functions.md#round).

## format

```text
format(s, values)
```

Returns a text in which each name in braces is replaced by its value from a map. The text stays one sentence, so it can be translated as one.

Table: Parameters of format

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The text, with places such as `{knob}`. A name in braces starts with a letter and holds letters and digits only. |
| `values` | map | The value for each name. A value that is not text is written as `str` writes it. |

Returns: a string. A name that is not in the map stays as it is written, with its braces.

Errors: `FORMAT WANTS A STRING AND A MAP` when the first value is not text or the second is not a map.

> **Note:** A name with an underscore, a space or a full stop is not replaced.

```spl alone
say format("Turn {knob} to {value}", {knob: "CUTOFF", value: 64})
say format("{a} and {b}", {a: 1})
```

```result
Turn CUTOFF to 64
1 and {b}
```

See also: [`str`](functions.md#str), [`join`](functions.md#join).

## has

```text
has(x, value)
```

Tells whether a map has a name, a list holds a value, or a text holds another text.

Table: Parameters of has

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | map, list or string | Where to look. A number is written as text first. |
| `value` | any value | What to look for: a name in a map, an item in a list, or a text in a text. |

Returns: `true` or `false`.

> **Note:** A map has a name also when its value is `none`.

> **Note:** In a list the type counts: `has([5], "5")` is false. A list inside a list is found only when it is the same one, not an equal one.

```spl alone
let sound = {wave: "SAW", detune: none}
say has(sound, "detune")
say has(sound, "SAW")
say has([60, 64, 67], 64)
say has("SUPER SAW", "SAW")
```

```result
true
false
true
true
```

See also: [`index`](functions.md#index), [`keys`](functions.md#keys), [`any`](functions.md#any).

## index

```text
index(x, value)
```

Returns the first place at which a list holds a value, or at which one text stands in another.

Table: Parameters of index

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | list or string | Where to look. A number is written as text first. |
| `value` | any value | What to look for. In a list the type counts too: `"5"` is not 5. |

Returns: a place, counted from 0, or -1 when it is not there.

> **Note:** A list or a map inside a list is found only when it is the same one, not an equal one.

> **Note:** Test the result against 0 and not as true or false: the first place is 0, and -1 counts as true.

```spl alone
let names = ["kick", "snare", "hat"]
say index(names, "hat")
say index(names, "tom")
say index("c d ef g a b", "g")
say index([5, 6], "5")
```

```result
2
-1
7
-1
```

See also: [`has`](functions.md#has), [`find`](functions.md#find), [`slice`](functions.md#slice).

## join

```text
join(list)
join(list, separator)
```

Returns the items of a list as one text.

Table: Parameters of join

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. An item that is not text is written as `str` writes it. |
| `separator` | string | The text to put between two items. Without it, nothing stands between them. |

Returns: a string. An empty list gives an empty string.

Errors: `JOIN WANTS A LIST` when the first value is not a list.

```spl alone
say join(["C4", "E4", "G4"], " ")
say join([60, 64, 67], ", ")
say join(["x", ".", "x"])
say join([], ", ") == ""
```

```result
C4 E4 G4
60, 64, 67
x.x
true
```

See also: [`split`](functions.md#split), [`str`](functions.md#str), [`format`](functions.md#format).

## keys

```text
keys(map)
```

Returns the names in a map. They come in the order in which they were added, but names that are whole numbers come first, from low to high.

Table: Parameters of keys

| Parameter | Type | Description |
| --- | --- | --- |
| `map` | map | The map to read. |

Returns: a list of strings. An empty map gives an empty list.

Errors: `KEYS WANTS A MAP` when the value is not a map, `none` included.

> **Note:** To visit each name, `for name in map` does the same without this function.

```spl alone
let mix = {bass: 100, lead: 80}
say keys(mix)
say mix[keys(mix)[0]]
say keys({b: 1, "2": 1})
say keys({})
```

```result
["bass", "lead"]
100
["2", "b"]
[]
```

See also: [`has`](functions.md#has), [`len`](functions.md#len), [`map`](functions.md#map).

## kind_tones

```text
kind_tones()
```

## knobvalue

```text
knobvalue(control, text)
```

Returns the place from 0 to 100 at which a control has a value that is written with its unit. It picks the nearest of the 101 places.

Table: Parameters of knobvalue

| Parameter | Type | Description |
| --- | --- | --- |
| `control` | map | The control: `low` and `high` are the numbers at its two ends, `unit` is its unit, and `scale` is `"linear"` or `"exp"`. `label` is a name for the error message, and can be left out. |
| `text` | string | A value with its unit, such as `"440 Hz"`. A control in Hz also takes `"1.5 kHz"`, and one in ms also takes `"0.5 s"`. Capital letters do not matter. |

Returns: a whole number from 0 to 100.

Errors: `CUTOFF. Use 20Hz to 20000Hz in quotes or a whole number from 0 to 100.` when the value is out of range, has another unit or has none. It gives `Use a whole number from 0 to 100 for this knob.` when the control has no unit, has another scale, or has a `high` that is not above its `low`.

> **Note:** With the scale `"exp"`, equal steps of the knob are equal ratios, and `low` must be above 0.

```spl alone
let cutoff = {label: "CUTOFF", low: 20, high: 20000, unit: "Hz", scale: "exp"}
say knobvalue(cutoff, "440 Hz")
say knobvalue(cutoff, "1.5 kHz")
say knobvalue(cutoff, "20 Hz")
```

```result
45
62
0
```

See also: [`num`](functions.md#num), [`clamp`](functions.md#clamp), [`log`](functions.md#log).

## len

```text
len(x)
```

Returns how many items a list has, how many characters a string has, or how many names a map has.

Table: Parameters of len

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | list, string or map | The value to measure. |

Returns: a whole number, 0 or more. A number, `none`, `true` and `false` have the length 0, and give no error.

```spl alone
say len([60, 64, 67])
say len("x..x")
say len({bpm: 96})
say len([])
say len(127)
```

```result
3
4
1
0
0
```

See also: [`type`](functions.md#type), [`range`](functions.md#range), [`keys`](functions.md#keys).

## list

```text
list(n)
list(n, value)
```

Returns a list with the same value in every place.

Table: Parameters of list

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | How many places, from 0 to 65536. A number that is not whole is rounded down. |
| `value` | any value | What to put in each place. Without it, `none`. A list or a map is copied for each place, so that a change to one does not change the others. |

Returns: a new list.

Errors: `A LIST OF 0 TO 65536` when `n` is not a number, is below 0 or is above 65536.

```spl alone
let row = list(4, ".")
row[0] = "x"
say join(row)
say list(2)
say list(0, 1)
```

```result
x...
[none, none]
[]
```

See also: [`range`](functions.md#range), [`copy`](functions.md#copy), [`fill`](functions.md#fill).

## log

```text
log(x)
```

Returns the natural logarithm of a number, which is the power of e that gives it. It is the opposite of `exp`.

Table: Parameters of log

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | A number above 0. |

Returns: a number. It returns `-Infinity` for 0 and `NaN` for a number below 0, with no error.

Errors: `LOG WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

> **Note:** For decibels, write `20 * log(x) / log(10)`.

```spl alone
say log(1)
say round(20 * log(0.5) / log(10))
say log(0)
say log(-1)
```

```result
0
-6
-Infinity
NaN
```

See also: [`log2`](functions.md#log2), [`exp`](functions.md#exp).

## log2

```text
log2(x)
```

Returns the logarithm of a number to base 2: how many times 1 is doubled to reach it. The result for a ratio of two frequencies is their distance in octaves.

Table: Parameters of log2

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | A number above 0. |

Returns: a number. It returns `-Infinity` for 0 and `NaN` for a number below 0, with no error.

Errors: `LOG2 WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say log2(880 / 220)
say round(12 * log2(660 / 440))
say log2(0)
```

```result
2
7
-Infinity
```

See also: [`log`](functions.md#log), [`pow`](functions.md#pow).

## lower

```text
lower(s)
```

Returns a text in small letters. Use it to compare two texts without regard to capital letters.

Table: Parameters of lower

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The text. A number is written as text first. |

Returns: a string of the same words. Digits and signs do not change.

```spl alone
say lower("SUPER SAW")
say lower("Bass") == lower("BASS")
say lower("")
```

```result
super saw
true

```

See also: [`upper`](functions.md#upper), [`trim`](functions.md#trim).

## map

```text
map(list, f)
```

Returns a list with the result of a function for each item of another list.

Table: Parameters of map

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. |
| `f` | function | The name of a function, bare or in double quotes: one of your own, one of a library, or one on this page. It gets one item and returns the new one. A function of your own with two parameters also gets the place, counted from 0. |

Returns: a new list, as long as the first. An empty list gives an empty list.

Errors: `MAP WANTS A LIST` when the first value is not a list. It gives `MAP WANTS A FUNCTION'S NAME` when the second is a text or a value that names no function, and `NO NAME DOUBLE` when a bare name `double` is nowhere. It gives `MAP WANTS (LIST, FN)` when there are not two values. It gives `MAP RUNS NO FUNCTION THAT RUNS A COMMAND: SETBPM` when the function `setbpm` runs a command: use `for`.

> **Note:** A function with no `return` gives `none`.

> **Note:** A function on this page gets the item alone. The functions of numbers do not check it here: `map(["a"], abs)` gives `NaN` and no error.

```spl alone
def octave(key)
  return key + 12
end
def rise(key, place)
  return key + place
end
say map([60, 64, 67], octave)
say map([60, 60, 60], rise)
```

```result
[72, 76, 79]
[60, 61, 62]
```

See also: [`filter`](functions.md#filter), [`range`](functions.md#range), [`any`](functions.md#any).

## max

```text
max(a, b, ...)
```

Returns the largest of its values.

Table: Parameters of max

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | number | The first number. |
| `b` | number | The second number. More numbers can follow it, and one alone is returned as it is. |

Returns: a number. With no values it returns `-Infinity`.

Errors: `MAX WANTS NUMBERS` when a value is not a number. A list is not a number: use `sort(xs)[-1]` for the largest item of a list.

```spl alone
say max(1, 0)
say max(127, 90, 40)
say sort([64, 100, 36])[-1]
```

```result
1
127
100
```

See also: [`min`](functions.md#min), [`clamp`](functions.md#clamp), [`sort`](functions.md#sort).

## min

```text
min(a, b, ...)
```

Returns the smallest of its values.

Table: Parameters of min

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | number | The first number. |
| `b` | number | The second number. More numbers can follow it, and one alone is returned as it is. |

Returns: a number. With no values it returns `Infinity`.

Errors: `MIN WANTS NUMBERS` when a value is not a number. A list is not a number: use `sort(xs)[0]` for the smallest item of a list.

```spl alone
say min(64, 100)
say min(127, 90, 40)
say sort([64, 100, 36])[0]
```

```result
64
40
36
```

See also: [`max`](functions.md#max), [`clamp`](functions.md#clamp), [`sort`](functions.md#sort).

## num

```text
num(x)
```

Returns the number that a text holds. Spaces around it do not count.

Table: Parameters of num

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | Usually a string, such as `"96"`, `"-3.5"` or `"1e3"`. A number is returned as it is. |

Returns: a number. Empty text, `none`, `false` and an empty list give 0, and `true` gives 1.

Errors: `NOT A NUMBER: C4` when the text is not a whole number or a decimal number, with the value after the colon. A unit or a fraction, as in `"5 st"` or `"1/4"`, gives this error too.

> **Note:** To read the name of a note, use `pitch` of the library `pitch`.

```spl alone
say num("96") + 4
say num(" 7 ")
say num("")
say num(true)
```

```result
100
7
0
1
```

See also: [`str`](functions.md#str), [`type`](functions.md#type), [`pitch`](lib-pitch.md#pitch).

## pick

```text
pick(list)
```

Returns a random item of a list. Each place is as likely as the others, so an item that is there twice comes twice as often.

Table: Parameters of pick

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items to choose from. |

Returns: one item. The list does not change.

Errors: `PICK WANTS A LIST WITH SOMETHING IN IT` when the list is empty, or when the value is not a list. For a text, write `pick(split(s))`.

```spl alone
seed(2)
let tune = []
repeat 8
  push(tune, pick([60, 62, 64, 67, 69]))
end
say tune
say pick(split("abc"))
```

```result
[67, 62, 62, 64, 69, 67, 64, 62]
c
```

See also: [`randint`](functions.md#randint), [`seed`](functions.md#seed), [`find`](functions.md#find).

## pop

```text
pop(list)
```

Takes the last item off a list and returns it. It changes the list itself.

Table: Parameters of pop

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The list to take from. |

Returns: the item, or `none` when the list is empty.

Errors: `POP WANTS A LIST` when the value is not a list.

```spl alone
let line = [60, 64, 67]
say pop(line)
say line
say pop([])
```

```result
67
[60, 64]
none
```

See also: [`push`](functions.md#push), [`slice`](functions.md#slice).

## pow

```text
pow(x, power)
```

Returns a number raised to a power. A power that is not whole gives a root, so `pow(2, 1 / 12)` is the ratio of one semitone.

Table: Parameters of pow

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | The number to raise. |
| `power` | number | The power. It can be negative or not whole. |

Returns: a number. A negative `x` with a power that is not whole gives `NaN`.

Errors: `POW WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say pow(2, 7)
say 440 * pow(2, (60 - 69) / 12)
say pow(5, 0)
say pow(-8, 1 / 3)
```

```result
128
261.6255653005986
1
NaN
```

See also: [`sqrt`](functions.md#sqrt), [`log2`](functions.md#log2), [`exp`](functions.md#exp).

## push

```text
push(list, value)
```

Adds a value at the end of a list. It changes the list itself.

Table: Parameters of push

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The list to add to. |
| `value` | any value | The value to add. A list is added as one item: to join two lists, use `+`. |

Returns: the same list, now one item longer.

Errors: `PUSH WANTS A LIST` when the first value is not a list. It gives `A LIST OF 65536 AT MOST` when the list is full.

> **Note:** Every name that holds this list sees the new item. Use `copy` first to keep the old list.

```spl alone
let line = [60, 64]
push(line, 67)
say line
push(line, [72, 76])
say line
say [60] + [64, 67]
```

```result
[60, 64, 67]
[60, 64, 67, [72, 76]]
[60, 64, 67]
```

See also: [`pop`](functions.md#pop), [`copy`](functions.md#copy), [`list`](functions.md#list).

## rand

```text
rand()
```

Returns the next random number.

Returns: a number from 0 up to 1. It can be 0 and it is never 1.

> **Note:** For a chance of 30 percent, write `if rand() < 0.3`.

```spl alone
seed(7)
let row = ""
repeat 16
  row = row + (rand() < 0.3 ? "x" : ".")
end
say row
```

```result
xx.....x..xx..x.
```

See also: [`randint`](functions.md#randint), [`pick`](functions.md#pick), [`seed`](functions.md#seed).

## randint

```text
randint(low, high)
```

Returns a random whole number between two limits. Each number is as likely as the others, and both limits are included.

Table: Parameters of randint

| Parameter | Type | Description |
| --- | --- | --- |
| `low` | number | The lowest result, a whole number. |
| `high` | number | The highest result, a whole number. |

Returns: a whole number from `low` to `high`.

Errors: `RANDINT WANTS NUMBERS` when a limit is not a number or is left out.

> **Note:** Give the lower limit first. The other way round gives numbers that are not certain to be between the two.

> **Note:** When `low` is not whole, the result has its fraction: `randint(0.5, 2.5)` gives 0.5, 1.5 or 2.5.

```spl alone
seed(3)
let velocities = []
repeat 6
  push(velocities, randint(70, 100))
end
say velocities
say randint(5, 5)
```

```result
[92, 71, 84, 72, 93, 84]
5
```

See also: [`rand`](functions.md#rand), [`pick`](functions.md#pick), [`seed`](functions.md#seed).

## range

```text
range(to)
range(from, to)
range(from, to, step)
```

Returns a list of numbers at equal distances. The end is never in the list, so `range(16)` holds 0 to 15.

Table: Parameters of range

| Parameter | Type | Description |
| --- | --- | --- |
| `from` | number | The first number. With one value given, the list starts at 0. |
| `to` | number | The end, which is not in the list. |
| `step` | number | The distance from one number to the next. Without it, 1. Below 0 it counts down. It does not have to be whole. |

Returns: a list of numbers. It is empty when `from` is at or past `to`.

Errors: `RANGE WANTS NUMBERS` when a value is not a number, or when `step` is 0. It gives `A LIST OF 65536 AT MOST` when the list is longer than that.

> **Note:** To count down, give a step below 0: `range(4, 0)` is empty, and `range(4, 0, -1)` is not.

```spl alone
say range(4)
say range(0, 16, 4)
say range(4, 0, -1)
say range(4, 0)
say range(0, 1, 0.25)
```

```result
[0, 1, 2, 3]
[0, 4, 8, 12]
[4, 3, 2, 1]
[]
[0, 0.25, 0.5, 0.75]
```

See also: [`list`](functions.md#list), [`len`](functions.md#len), [`map`](functions.md#map).

## read_kind

```text
read_kind()
```

## reverse

```text
reverse(x)
```

Returns a list or a text from its end to its start. The original does not change.

Table: Parameters of reverse

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | list or string | What to turn around. A number is written as text first. |

Returns: a new list, or a string.

```spl alone
let tune = [60, 64, 67]
say reverse(tune)
say tune
say reverse("x..x..x.")
say reverse([])
```

```result
[67, 64, 60]
[60, 64, 67]
.x..x..x
[]
```

See also: [`sort`](functions.md#sort), [`slice`](functions.md#slice), [`index`](functions.md#index).

## round

```text
round(x)
```

Returns the whole number nearest to a number. A number halfway between two goes up, also below zero.

Table: Parameters of round

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number. |

Returns: a whole number.

Errors: `ROUND WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

> **Note:** There is no parameter for decimal places. For two places, write `round(x * 100) / 100`.

```spl alone
say round(98.6)
say round(2.5)
say round(-2.5)
say round(2 / 3 * 100) / 100
```

```result
99
3
-2
0.67
```

See also: [`floor`](functions.md#floor), [`ceil`](functions.md#ceil), [`float32`](functions.md#float32).

## scale_steps

```text
scale_steps()
```

## seed

```text
seed(n)
```

Sets the starting point of the random functions. The same seed gives the same numbers after it, in the same order.

Table: Parameters of seed

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | Any number. Only its whole part counts. |

Returns: `none`.

Errors: `SEED WANTS A NUMBER` when the value is not a number or is left out.

> **Note:** Every run starts at the seed 88, so a script without `seed` gives the same result each time. Change the seed to hear another version.

```spl alone
seed(4)
say [randint(1, 6), randint(1, 6), randint(1, 6)]
seed(4)
say [randint(1, 6), randint(1, 6), randint(1, 6)]
seed(5)
say [randint(1, 6), randint(1, 6), randint(1, 6)]
```

```result
[6, 2, 2]
[6, 2, 2]
[5, 5, 2]
```

See also: [`rand`](functions.md#rand), [`randint`](functions.md#randint), [`pick`](functions.md#pick).

## sign

```text
sign(x)
```

Returns the direction of a number: -1 below zero, 1 above zero and 0 for zero.

Table: Parameters of sign

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | Any number, whole or not. |

Returns: -1, 0 or 1.

Errors: `SIGN WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
let tune = [60, 64, 62, 62]
say sign(tune[1] - tune[0])
say sign(tune[2] - tune[1])
say sign(tune[3] - tune[2])
```

```result
1
-1
0
```

See also: [`abs`](functions.md#abs), [`clamp`](functions.md#clamp).

## sin

```text
sin(x)
```

Returns the sine of an angle.

Table: Parameters of sin

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | An angle in radians, not in degrees: a full turn is about 6.2832. |

Returns: a number from -1 to 1.

Errors: `SIN WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

> **Note:** SPL has no name for pi. `atan2(0, -1)` returns it.

```spl alone
let turn = 2 * atan2(0, -1)
for step in range(4)
  say round(64 + 40 * sin(turn * step / 4))
end
say sin(90)
```

```result
64
104
64
24
0.8939966636005579
```

See also: [`cos`](functions.md#cos), [`tan`](functions.md#tan), [`atan2`](functions.md#atan2).

## slice

```text
slice(x)
slice(x, from)
slice(x, from, to)
```

Returns a part of a list or of a string. The item at the end place is not in it, and the original does not change.

Table: Parameters of slice

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | list or string | What to take a part of. |
| `from` | number | The first place, counted from 0. A place below 0 counts from the end: -1 is the last item. Without it, 0. |
| `to` | number | The place to stop before. Below 0 it counts from the end. Without it, the part runs to the end. |

Returns: a new list or a string. It is empty when `from` is at or past `to`, or past the end. A place that is not whole loses its fraction.

Errors: `SLICE WANTS A LIST OR A STRING` when the first value is something else, `none` included.

```spl alone
let scale = [0, 2, 4, 5, 7, 9, 11]
say slice(scale, 0, 3)
say slice(scale, -2)
say slice("C#4", 1, 2)
say slice(scale, 5, 2)
say slice(scale, 5, 99)
```

```result
[0, 2, 4]
[9, 11]
#
[]
[9, 11]
```

See also: [`split`](functions.md#split), [`len`](functions.md#len), [`reverse`](functions.md#reverse).

## sort

```text
sort(list)
```

Returns a list in rising order. The original does not change.

Table: Parameters of sort

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The items. Two numbers are compared as numbers. Any other two are compared as text, letter by letter, and capital letters come before small ones. |

Returns: a new list.

Errors: `SORT WANTS A LIST` when the value is not a list.

> **Note:** Do not mix numbers and texts of digits in one list: their order is not certain. For falling order, write `reverse(sort(xs))`.

```spl alone
let chord = [67, 100, 60, 64]
say sort(chord)
say chord
say sort(["snare", "Kick", "hat"])
say sort([])
```

```result
[60, 64, 67, 100]
[67, 100, 60, 64]
["Kick", "hat", "snare"]
[]
```

See also: [`reverse`](functions.md#reverse), [`min`](functions.md#min), [`max`](functions.md#max).

## split

```text
split(s)
split(s, separator)
```

Returns the parts of a text that stand between a separator.

Table: Parameters of split

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The text. A number is written as text first. |
| `separator` | string | The text to cut at. It is not in the result. Without it, or with `""`, the text is cut into single characters. |

Returns: a list of strings. Two separators in a row give an empty string between them. An empty text gives `[""]`, or `[]` when there is no separator.

Errors: `A LIST OF 65536 AT MOST` when there are more parts than that.

> **Note:** The parts are strings. To get numbers, write `map(split(s, " "), num)`.

```spl alone
say split("C4 E4 G4", " ")
say split("x..x")
say split("60,,67", ",")
say map(split("60 64 67", " "), num)
```

```result
["C4", "E4", "G4"]
["x", ".", ".", "x"]
["60", "", "67"]
[60, 64, 67]
```

See also: [`join`](functions.md#join), [`slice`](functions.md#slice), [`trim`](functions.md#trim).

## sqrt

```text
sqrt(x)
```

Returns the square root of a number.

Table: Parameters of sqrt

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | A number, 0 or more. |

Returns: a number, 0 or more. For a number below 0 it returns `NaN`, which means not a number, and gives no error.

Errors: `SQRT WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say sqrt(16)
say sqrt(2)
say sqrt(-1)
```

```result
4
1.4142135623730951
NaN
```

See also: [`pow`](functions.md#pow).

## str

```text
str(x)
```

Returns a value as text, in the form that `say` prints.

Table: Parameters of str

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | The value to write. Text is returned as it is. In a list or a map, text stands in double quotes. |

Returns: a string. For `none` it is `"none"`.

> **Note:** The operator `+` does this by itself when one side is text.

```spl alone
say "BPM " + str(96)
say str([60, "C4", none])
say len(str(100))
say str(1 / 3)
```

```result
BPM 96
[60, "C4", none]
3
0.3333333333333333
```

See also: [`num`](functions.md#num), [`format`](functions.md#format), [`join`](functions.md#join).

## sum

```text
sum(list)
```

Returns the total of a list of numbers.

Table: Parameters of sum

| Parameter | Type | Description |
| --- | --- | --- |
| `list` | list | The numbers. |

Returns: a number. An empty list gives 0.

Errors: `SUM WANTS A LIST OF NUMBERS` when the value is not a list, or when one item is not a number.

> **Note:** The mean is `sum(xs) / len(xs)`. For an empty list that gives the error `DIVIDED BY 0`.

```spl alone
let lengths = [4, 4, 2, 2, 4]
say sum(lengths)
say sum(lengths) / len(lengths)
say sum([])
```

```result
16
3.2
0
```

See also: [`len`](functions.md#len), [`max`](functions.md#max), [`map`](functions.md#map).

## tan

```text
tan(x)
```

Returns the tangent of an angle.

Table: Parameters of tan

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | number | An angle in radians, not in degrees: a full turn is about 6.2832. |

Returns: a number. Close to a quarter turn it is very large.

Errors: `TAN WANTS NUMBERS` when a value is not a number. Text such as `"3"` is not turned into a number: use `num` first.

```spl alone
say tan(0)
say tan(1)
say round(tan(atan2(3, 4)) * 100) / 100
```

```result
0
1.5574077246549023
0.75
```

See also: [`sin`](functions.md#sin), [`cos`](functions.md#cos), [`atan2`](functions.md#atan2).

## trim

```text
trim(s)
```

Returns a text without the spaces, tabs and line ends at its start and its end. Spaces between words stay.

Table: Parameters of trim

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The text. A number is written as text first. |

Returns: a string.

```spl alone
say trim("  C4 E4  ") + "."
say len(trim("   "))
```

```result
C4 E4.
0
```

See also: [`split`](functions.md#split), [`lower`](functions.md#lower).

## type

```text
type(x)
```

Returns the name of the type of a value.

Table: Parameters of type

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | The value to name. |

Returns: `"none"`, `"list"`, `"map"`, `"bool"`, `"number"` or `"string"`.

> **Note:** `NaN` and `Infinity` have the type `"number"`. The name of a function, written without brackets, has the type `"string"`.

```spl alone
say type(60)
say type("60")
say type([])
say type(1 < 2)
say type(song.nowhere)
```

```result
number
string
list
bool
none
```

See also: [`num`](functions.md#num), [`str`](functions.md#str), [`len`](functions.md#len).

## upper

```text
upper(s)
```

Returns a text in capital letters.

Table: Parameters of upper

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | string | The text. A number is written as text first. |

Returns: a string of the same words. Digits and signs do not change.

```spl alone
say upper("cutoff")
say upper("c#4")
say upper("")
```

```result
CUTOFF
C#4

```

See also: [`lower`](functions.md#lower), [`trim`](functions.md#trim).

## Related topics

- [Types and values](../spl-types.md)
- [Expressions](../spl-expressions.md)
- [Error messages](../spl-errors.md)
- [Writing a library](../libraries.md)
- [SPL, a tour](../spl.md)
