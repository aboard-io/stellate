# Statements

<!-- language -->

A statement is one instruction of a script. It makes a name, changes a value, chooses, repeats, prints, stops, or gives a command to the program. A script runs its statements in order from the first line to the last.

## The statements

Table: The statements of SPL

| Statement | Work |
| --- | --- |
| `let name = value` | [Makes a name](#let) |
| `name = value` | [Gives a name another value](#assignment) |
| `if`, `elif`, `else`, `end` | [Chooses](#if) |
| `repeat n`, `end` | [Does something a number of times](#repeat) |
| `for x in xs`, `end` | [Goes through a list](#for) |
| `while test`, `end` | [Goes on while something is true](#while) |
| `break`, `continue` | [Leaves a loop, or goes to its next time round](#break-and-continue) |
| `say value` | [Prints](#say) |
| `fail value` | [Stops the script with a message](#fail) |
| `name.name arg=value` | [Runs a command](#commands) |
| `f(a, b)` | [Calls a function for what it does](#an-expression-as-a-statement) |
| `def`, `return`, `end` | [Makes a function](spl-functions.md) |
| `use "name"` | [Loads a library](spl-modules.md) |
| `effect`, `mangle`, `end` | [A block of another kind](spl-blocks.md) |

A statement takes one line. [A line inside an open bracket](spl-lexical.md#continuing-a-statement-on-the-next-line) goes on to the next one.

## Blocks and end

`if`, `repeat`, `for`, `while` and `def` begin a block, and `end` on its own line ends it. Blocks can stand inside one another. Each `end` belongs to the last block that is still open.

```spl alone
for i in range(2)
  if i > 0
    say "again"
  else
    say "first"
  end
end
```

```result
first
again
```

The indentation is for the reader and is not checked. A block that is not ended is reported at the line that began it.

```text wrong
repeat 4
  say "tick"
```

```result
Line 1: REPEAT WITHOUT END
```

```text wrong
say "done"
end
```

```result
Line 2: END WITH NOTHING TO END
```

## Let

```text
let NAME = EXPRESSION
```

`let` makes a name and gives it a value. The value cannot be left out. One `let` makes one name.

```spl alone
let tempo = 120
let half = tempo / 2
say half
```

```result
60
```

A name can be made once in its [scope](spl-evaluation.md#scope-of-names). After that, change it without `let`.

```text wrong
let tempo = 120
let tempo = 90
```

```result
Line 2: TEMPO IS ALREADY A NAME: SET IT WITHOUT LET
```

Table: Errors of let

| Message | Cause |
| --- | --- |
| `X IS ALREADY A NAME: SET IT WITHOUT LET` | The name was made before in this scope. |
| `X IS A RESERVED WORD: PICK ANOTHER NAME` | The name belongs to the language. |
| `LET WANTS A NAME` | What follows `let` is not a plain name, as in `let a.b = 1`. |
| `LET WANTS =` | The sign `=` is missing. |

## Assignment

```text
NAME = EXPRESSION
NAME PART { PART } = EXPRESSION
PART = "." NAME | "[" EXPRESSION "]"
```

Assignment gives another value to a name that exists, or to a part of a list or a map.

```spl alone
let bar = {steps: 16, hits: [0, 4]}
bar.steps = 12
bar.hits[1] = 6
bar["name"] = "WALTZ"
say bar
```

```result
{steps: 12, hits: [0, 6], name: "WALTZ"}
```

There are no short forms such as `+=`. Write `n = n + 1`.

The rules for a part are these.

- A place in a list must be a whole number that exists. Places from the end are allowed, so `xs[-1] = 0` sets the last item. To add an item, use [`push`](ref/functions.md#push).
- A name in a map can be new. It is made.
- Every part before the last one must exist. `bar.accent.level = 1` is an error when `bar` has no part `accent`.
- A string, a number, a boolean and `none` have no parts to set.

```text wrong
let bar = {steps: 16}
bar.accent.level = 1
```

```result
Line 2: NOTHING AT ACCENT
```

```text wrong
temp = 120
```

```result
Line 1: NO NAME TEMP: LET MAKES ONE
```

`song` and `here` cannot be assigned, and neither can their parts. The song is changed by [commands](spl-commands.md) only.

```text wrong
song.bpm = 96
```

```result
Line 1: THE SONG CHANGES BY ITS COMMANDS, NOT BY =
```

A copy of a part can be changed, but the song does not follow it.

```spl alone
let t = song.tracks[2]
t.name = "MINE"
say t.name
say song.tracks[2].name
```

```result
MINE
KEYS
```

## If

```text
if TEST
  STATEMENTS
{ elif TEST
  STATEMENTS }
[ else
  STATEMENTS ]
end
```

`if` runs the statements under the first test that [counts as true](spl-types.md#truth). When no test does, it runs those under `else`, if there is one. Tests after the chosen one are not worked out.

```spl alone
def feel(bpm)
  if bpm < 90
    return "slow"
  elif bpm < 130
    return "medium"
  else
    return "fast"
  end
end
say feel(72)
say feel(128)
```

```result
slow
medium
```

An `if` does not make a scope. A name made inside one still exists after the `end`, provided that the branch ran.

For a choice between two values, the [conditional](spl-expressions.md#the-conditional) is shorter: `let feel = bpm < 90 ? "slow" : "fast"`.

Table: Errors of if

| Message | Cause |
| --- | --- |
| `ELSE WITHOUT IF`, `ELIF WITHOUT IF` | There is no open `if`, or a line comes after the `else` of the same `if`. |
| `IF WITHOUT END` | The block is not ended. |

## Repeat

```text
repeat COUNT [ as NAME ]
  STATEMENTS
end
```

`repeat` runs its statements a number of times. The name after `as` holds the number of the present time round, counted from 0.

```spl alone
repeat 3 as i
  say "bar " + (i + 1)
end
```

```result
bar 1
bar 2
bar 3
```

The count is worked out once, before the first time. A fraction is rounded down, and a count of 0 runs nothing. The largest count is 1,048,576. A value given to the name inside the loop lasts until the end of that time round and does not change the count.

```text wrong
repeat -1
  say "never"
end
```

```result
Line 1: REPEAT WANTS A NUMBER, 0 OR MORE
```

## For

```text
for NAME in VALUES [ as NAME ]
  STATEMENTS
end
```

`for` runs its statements once for each item. The first name holds the item, and the name after `as` holds its place, counted from 0.

Table: What for goes through

| Values | The name holds |
| --- | --- |
| A list | Each item, from the first |
| A string | Each character |
| A map | Each name of the map, as `keys` gives them |

```spl alone
for pad in ["kick", "snare"] as i
  say i + " " + pad
end
let note = {n: 60, v: 100}
for part in note
  say part + " is " + note[part]
end
```

```result
0 kick
1 snare
n is 60
v is 100
```

To count through numbers, use [`range`](ref/functions.md#range). The end of the range is not included.

```spl alone
let sum_ = 0
for i in range(1, 5)
  sum_ = sum_ + i
end
say sum_
```

```result
10
```

The items are read once, before the first time round. Adding to the list inside the loop does not make the loop longer. An item that is a list or a map is [shared](spl-types.md#copying-and-sharing), so a change to it stays.

```spl alone
let notes = [{n: 60}, {n: 64}]
for x in notes
  x.v = 80
end
say notes
```

```result
[{n: 60, v: 80}, {n: 64, v: 80}]
```

```text wrong
for i in 16
  say i
end
```

```result
Line 1: FOR WANTS A LIST, A STRING OR A MAP
```

## While

```text
while TEST
  STATEMENTS
end
```

`while` works out the test, runs its statements when the test counts as true, and starts again. When the test counts as false the first time, nothing is run.

```spl alone
let n = 27
let count = 0
while n != 1
  n = n % 2 == 0 ? n / 2 : n * 3 + 1
  count = count + 1
end
say count
```

```result
111
```

A `while` whose test never becomes false is stopped by [the limit on steps](spl-evaluation.md#limits).

## Break and continue

`break` leaves the innermost `repeat`, `for` or `while`. `continue` leaves out the rest of the present time round and goes to the next. Neither has a form that names an outer loop. To leave two loops at once, put them in a function and use `return`.

```spl alone
for x in [3, 8, -1, 5]
  if x < 0
    break
  end
  if x > 6
    continue
  end
  say x
end
```

```result
3
```

```text wrong
break
```

```result
Line 1: BREAK OUTSIDE A LOOP
```

A loop outside a `def` does not count for the statements inside it, so `break` in a function needs a loop in that function.

## Names made in a loop

A name that is made with `let` inside a loop is new each time round, and it is gone after the loop. The same holds for the names after `for`, `repeat` and `as`. When such a name existed before the loop, it has its former value again afterwards.

```spl alone
let i = "before"
repeat 2 as i
  let double = i * 2
  say double
end
say i
```

```result
0
2
before
```

To keep a result, make the name before the loop and assign it inside.

## Say

`say` prints one value. In a cell of this manual the line appears under the cell. In the console it appears after the command. [How a value is shown](spl-types.md#how-a-value-is-shown) gives the form.

```spl alone
say "tempo " + song.bpm
say [1, 2]
say ""
```

```result
tempo 120
[1, 2]

```

`say` takes a single expression. Join several values with `+`, or put them in a list. A script keeps the last 2,000 lines that it printed.

```text wrong
say 1, 2
```

```result
Line 1: MORE THAN WANTED: , 2
```

## Fail

`fail` stops the script with an error. Its value is the message, exactly as written. Use it when a function is given something it cannot work with.

```text wrong
def bars(steps)
  if steps % 16 != 0
    fail "Give a whole number of bars. " + steps + " steps is not one"
  end
  return steps / 16
end
say bars(20)
```

```result
Line 3: Give a whole number of bars. 20 steps is not one
```

The line in the message is that of the `fail`. There is no statement that catches an error. [When a script fails](spl-evaluation.md#when-a-script-fails) says what happens to the song.

## Commands

A line that begins with a dotted name is a command. Arguments follow as `name=value`.

```spl alone
song.bpm value=96
track.select t=2
say song.bpm
```

```result
96
```

A command is a statement, not an expression. It cannot stand after `=` or inside brackets, and it gives no value. Read the song afterwards to see what it did. [Commands in a script](spl-commands.md) gives the rules.

## An expression as a statement

A call can stand alone on a line. Its value is dropped.

```spl alone
let xs = []
push(xs, 60)
say xs
```

```result
[60]
```

No other expression can stand alone in a script.

```text wrong
1 + 2
```

```result
Line 1: WHAT IS 1?
```

> **Note:** The last line of a cell in this manual can be an expression of any kind. The page shows its value: a list of notes as a staff, a list of numbers as a curve. This is a convenience of the page, and a script in a file does not have it.

```spl
let curve = []
for i in range(64)
  push(curve, sin(i / 64 * 6.2832))
end
curve
```

## Related topics

- [Functions](spl-functions.md)
- [How a script runs](spl-evaluation.md)
- [Expressions](spl-expressions.md)
- [Commands in a script](spl-commands.md)
