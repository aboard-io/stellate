# Functions

<!-- language -->

A function is a named piece of a script that takes values and can return one. SPL has [52 built-in functions](ref/functions.md), the functions of its [libraries](spl-modules.md), and those that a script makes with `def`. This chapter describes the last kind, and how any function is called.

## Making a function

```text
def NAME ( [ NAME { , NAME } [ , ] ] )
  STATEMENTS
end
```

`def` makes a function. The names in the brackets are its parameters. The brackets are needed when there are none.

```spl alone
def midi_to_hz(n)
  return 440 * pow(2, (n - 69) / 12)
end
say midi_to_hz(69)
say round(midi_to_hz(60))
```

```result
440
262
```

A `def` can also stand inside a loop, an `if` or another `def`. It is made when the run reaches its line, and it sees the names around it.

```spl alone
for i in 0..2
  def tens()
    return (i + 1) * 10
  end
  say tens()
end
```

```result
10
20
```

All the functions of a script are made before its first statement runs. A function can be called on a line above its `def`, and two functions can call each other.

```spl alone
say beats(4)
def beats(bars)
  return bars * 4
end
```

```result
16
```

One script can have one function of each name. The name of a [built-in function](ref/functions.md) cannot be used.

```text wrong
def max(a, b)
  return a
end
```

```result
Line 1: MAX IS RESERVED (ONE OF SPL'S OWN FUNCTIONS): PICK ANOTHER NAME
```

## Parameters

A parameter is a name that exists while the function runs. It holds the value given in the same place of the call. The number of values must be the number of parameters.

```text wrong
def octave(n, up)
  return n + up * 12
end
say octave(60)
```

```result
Line 4: OCTAVE TAKES 2, GOT 1. Try octave(n, up)
```

A parameter can have a default value, which the function uses when the call leaves that value out. A call can also name a parameter.

```spl alone
def octave(n, up = 1)
  return n + up * 12
end
say octave(60)
say octave(60, up = 3)
```

```result
72
96
```

A function with many settings can take one map. Fill in what is missing with [`fill`](ref/functions.md#fill).

```spl alone
def hit(options)
  let o = fill({n: 36, l: 1, v: 100}, options)
  return {s: o.s, n: o.n, l: o.l, v: o.v}
end
say hit({s: 4})
say hit({s: 8, v: 60})
```

```result
{s: 4, n: 36, l: 1, v: 100}
{s: 8, n: 36, l: 1, v: 60}
```

A new value for a parameter does not reach the caller. A change inside a list or a map does, because a list or a map is [shared](spl-types.md#copying-and-sharing).

```spl alone
def louder(note, by)
  note.v = note.v + by
  by = 0
end
let x = {n: 60, v: 80}
let step = 10
louder(x, step)
say f"{x.v} {step}"
```

```result
90 10
```

To leave the caller's value alone, start with `let note = copy(note_)`, or build a new list and return it.

## What a function sees

A function sees its parameters, the names that it makes, `song`, `here`, and every function. It does not see the other names of the script, wherever they were made. Give it what it needs in the brackets.

```text wrong
let key = 9
def degree(n)
  return key + n
end
say degree(4)
```

```result
Line 3: NO NAME KEY
```

A function cannot change a name of the script either. It returns a value, and the script assigns it.

## Return

```text
return [ EXPRESSION ]
```

`return` ends the function and gives its value to the caller. `return` alone gives `none`, and so does a function that reaches its `end`. A `return` inside a loop leaves the loop too.

```spl alone
def first_above(xs, limit)
  for x in xs
    if x > limit
      return x
    end
  end
end
say first_above([3, 9, 12], 5)
say first_above([1, 2], 5)
```

```result
9
none
```

A function returns one value. To return several, return a list or a map.

```spl alone
def spread(xs)
  let s = sort(xs)
  return {low: s[0], high: s[-1]}
end
let r = spread([67, 60, 72])
say r.high - r.low
```

```result
12
```

`return` outside a function is an error: `RETURN OUTSIDE A FUNCTION`.

## Functions that call themselves

A function can call itself. Each call has its own parameters and names.

```spl alone
def fold(n)
  if n > 72
    return fold(n - 12)
  end
  return n
end
say fold(100)
```

```result
64
```

Calls can be 256 deep, counting every function that has not returned yet. One more is an error, and the usual cause is a function with no case in which it stops.

```text wrong
def f(n)
  return f(n + 1)
end
say f(0)
```

```result
Line 2: CALLS 256 DEEP AT MOST
```

The next cells build a melody in this way. The function puts a smaller copy of a shape on each note of the shape. The slider sets how deep it goes.

```spl
use "widgets"
use "theory"
use "songs"
let depth = slider("depth", "Copies inside copies", 1, 3, 2)
let shape = steps("shape", "Which of the four notes", [1, 0, 1, 1])
def grow(pattern, at, length, degree, level)
  if level == 0
    let tones = scale_run("A2", "MINOR", 30)
    return [{s: at, n: tones[clamp(degree, 0, 29)], l: max(1, length), v: at % 16 == 0 ? 110 : 80}]
  end
  let out = []
  for on in pattern as i
    if on
      out = out + grow(pattern, at + i * length / 4, length / 4, degree + i * 2, level - 1)
    end
  end
  return out
end
```

```spl
song.init
song.bpm value=108
setup(2, 0, "BELLS", 78, [0, 20, 30])
preset.load for="patch" name="Kalimba, sampled" track=2
track.select track=2
pattern.length value=64
let grown = grow(shape.value, 0, 64, 4, depth.value)
if len(grown) > 0
  note.add notes=grown
end
say f"{len(grown)} notes"
```

At a depth of 1 the line has three long notes. Each further level replaces every note by the same shape at a quarter of the length.

## Functions given to functions

The name of a function without brackets is a string that holds the name. Six built-in functions take such a name and call the function.

Table: Functions that call another function

| Function | Returns |
| --- | --- |
| [`call(f, a, b, ...)`](ref/functions.md#call) | What `f(a, b, ...)` returns |
| [`map(xs, f)`](ref/functions.md#map) | A list of what `f` returns for each item |
| [`filter(xs, f)`](ref/functions.md#filter) | The items for which `f` returns something that counts as true |
| [`find(xs, f)`](ref/functions.md#find) | The first such item, or `none` |
| [`any(xs, f)`](ref/functions.md#any) | `true` when there is such an item |
| [`all(xs, f)`](ref/functions.md#all) | `true` when every item is one |

```spl alone
def loud(note)
  return note.v > 90
end
def pitch_of(note)
  return note.n
end
let notes = [{n: 60, v: 100}, {n: 64, v: 70}, {n: 67, v: 95}]
say map(filter(notes, loud), pitch_of)
say find(notes, loud).n
say any(notes, loud)
```

```result
[60, 67]
60
true
```

All but `call` take a list first and a function second. The function is given the item. When it has a second parameter, it is given the place of the item too.

```spl alone
def ramp(note, i)
  return {n: note.n, v: 60 + i * 10}
end
say map([{n: 60}, {n: 62}], ramp)
```

```result
[{n: 60, v: 60}, {n: 62, v: 70}]
```

`map`, `filter`, `find`, `any` and `all` accept a built-in function also, as in `map(words, upper)`. `call` accepts only a function made with `def`, in the script or in a library.

```spl alone
say map(["kick", "snare"], upper)
```

```result
["KICK", "SNARE"]
```

```text wrong
say call(abs, -1)
```

```result
Line 1: CALL WANTS A FUNCTION'S NAME, NOT ABS
```

A function can be chosen while the script runs, because its name is a string.

```spl alone
def up(n)
  return n + 1
end
def down(n)
  return n - 1
end
let way = song.bpm > 100 ? up : down
say way(60)
```

```result
61
```

[`sort`](ref/functions.md#sort) takes no function. It puts numbers in order of size, and all other values in order of their text. To sort notes by a part, sort the values of that part, or use a function of the [`lists`](ref/lib-lists.md) library.

## Functions that run commands

A function can contain commands. It is then a way to give a name to a piece of work on the song.

```spl alone
def part(t, name, text)
  track.select track=t
  track.rename track=t value=name
  phrase.put track=t text=text
end
part(1, "LOW", "c2 c2 g1 c2")
part(2, "HIGH", "[c4,eb4,g4]@8 ~@8")
say f"{song.tracks[1].name} {song.tracks[2].name}"
```

```result
LOW HIGH
```

Such a function is called by its name. It can be called inside an expression, and the work is done at that point. The six functions of the table above refuse it, since they work out a value without waiting for a command.

```text wrong
def quiet(t)
  track.level track=t value=20
end
map([1, 2], quiet)
```

```result
Line 4: MAP RUNS NO FUNCTION THAT RUNS A COMMAND: QUIET
```

A function that calls such a function is refused in the same way. Use a `for` loop:

```spl alone
def quiet(t)
  track.level track=t value=20
end
for t in [1, 2]
  quiet(t)
end
say song.tracks[1].level
```

```result
20
```

## Errors of functions

Table: Messages about functions

| Message | Cause |
| --- | --- |
| `DEF WANTS A NAME` | No plain name after `def` |
| `DEF F(A, B)` | The brackets are missing, or a comma between two parameters is |
| `A FUNCTION'S INPUTS ARE NAMES` | A parameter is not a name |
| `A TWICE` | Two parameters have one name |
| `F IS MADE TWICE` | Two functions have one name |
| `F TAKES 2, GOT 1. Try f(a, b)` | The wrong number of values |
| `NO FUNCTION F` | No function has the name |
| `NO NAME X` | A name of the script was used inside the function. It must be given in the brackets. |
| `CALLS 256 DEEP AT MOST` | Too many calls inside one another |
| `CALL WANTS A FUNCTION'S NAME, NOT X` | `call` was given something else |
| `MAP RUNS NO FUNCTION THAT RUNS A COMMAND: F` | A function with commands, given to `map` or its relations |

## Related topics

- [Modules](spl-modules.md)
- [Built-in functions](ref/functions.md)
- [Scope of names](spl-evaluation.md#scope-of-names)
- [Writing a library](libraries.md)
