# How a script runs

<!-- language -->

A run is one pass through a script, from reading its text to its last statement. This chapter states the order in which things happen, where names exist, what limits a run has, and what becomes of the song when a run stops early.

## The stages of a run

Every run has the same stages.

- *Reading.* The whole text is read and checked against the [grammar](spl-grammar.md). An error here stops the run before any statement.
- *Loading.* The libraries named by `use` are loaded, wherever the `use` line stands. A library that uses others loads those first.
- *Making functions.* Every `def` of the script is made.
- *Running.* The other statements run in order.

A mistake on the last line therefore stops a script whose first lines are correct.

```text wrong
song.bpm value=96
let a = (1 + 2
```

```result
Line 2: Add ) to close (
```

A name, a function or a command that does not exist is found only when its statement is reached. A misspelled name in a branch that does not run is not reported.

```spl alone
if false
  say nosuchname
end
say "ok"
```

```result
ok
```

[The verifier](spl-tools.md#the-verifier) reads a script without running it, and reports such names.

## Scope of names

A scope is the part of a script in which a name exists. There are two kinds of scope that hold variables.

- The script itself. A name made at the top level exists from its `let` to the end of the script.
- A call of a function. Its parameters and the names made in it exist until it returns. Each call has its own.

A function does not see the variables of the script, and the script does not see those of a function.

```text wrong
def f()
  let inside = 1
end
f()
say inside
```

```result
Line 5: NO NAME INSIDE
```

`if` does not make a scope. A loop does not make a separate scope either, but it ends the life of what is made in it. A name made by a loop, or by a `let` in its body, is new each time round and gone after the loop.

```text wrong
for x in [60, 64]
  let last = x
end
say last
```

```result
Line 4: NO NAME LAST
```

A `let` in a loop body cannot hide a name from outside it. The name exists already, so the message is `X IS ALREADY A NAME: SET IT WITHOUT LET`. The names after `for`, `repeat` and `as` can repeat an outer name. The outer one has its value again after the loop.

Functions are in one table of their own, apart from variables. A variable and a function can have the same name. In `f(1)` the function is meant, and in `f` alone the variable.

## Order of evaluation

Values are worked out from left to right, and each one is complete before the next begins.

Table: Order in each form

| Form | Order |
| --- | --- |
| `a + b`, `a < b` | `a`, then `b`, then the operator |
| `a and b`, `a or b`, `a ?? b` | `a`, and `b` only when it is needed |
| `t ? a : b` | `t`, then one of the two |
| `f(a, b)` | `a`, then `b`, then the call |
| `[a, b]`, `{x: a, y: b}` | `a`, then `b` |
| `x[a].y[b] = c` | `a`, then `b`, then `c`, then the change |
| `id p=a q=b` | `a`, then `b`, then the command |
| `for x in xs` | `xs` once, before the first time round |
| `repeat n` | `n` once, before the first time round |
| `while t` | `t` before each time round |

```spl alone
def show(n)
  say "read " + n
  return n
end
let xs = [show(1), show(2) * show(3)]
say false and show(4)
```

```result
read 1
read 2
read 3
false
```

## Waiting

A command can take time: it may load a sound or build a song. The next statement runs when the command has finished. A script has no other way to wait, no pause in seconds, and no two things that run at once.

A script does not run while the music plays. It writes the song, and the song is what plays. For something that is worked out again each time a pattern repeats, use a [mangle](spl-mangles.md).

## Random numbers

`rand`, `randint` and `pick` take their numbers from one series. The series starts at the same point in every run, so a script gives the same result each time it runs.

```spl alone
say randint(1, 6) + " " + randint(1, 6) + " " + randint(1, 6)
seed(7)
say randint(1, 6) + " " + randint(1, 6) + " " + randint(1, 6)
seed(7)
say randint(1, 6) + " " + randint(1, 6) + " " + randint(1, 6)
```

```result
6 5 3
1 1 6
1 1 6
```

[`seed`](ref/functions.md#seed) chooses another point by a whole number. A fraction is cut to a whole number. A run starts as if by `seed(88)`. Every function that uses chance takes the next numbers of the same series, so an added call changes all the results after it. To keep two parts independent, call `seed` before each.

SPL cannot read the date or the time, so there is no way to get a different result at each run except to change the script or a control.

## The console session

A script is one run, and its names are gone when it ends. At a console, each line is a run of its own, and the session keeps these between lines:

- the variables, so `let n = 4` on one line can be read on the next
- the functions made with `def`, and those of the libraries that a line has loaded
- the place in the series of random numbers

Two rules differ at a console. A `let` can make a name again, and a `def` can replace a function. When a line fails, what it did before the failure is kept.

A console reads a whole block at once. In the Studio, write it on one line, as in `repeat 3 as i say i end`. The Studio's console keeps its session until the page is loaded again. The cells of a document are described in [About the documents](documents.md): each has its own copy of what the cells before it made.

## Limits

A run stops with an error when it passes one of these limits.

Table: Limits of a run

| Limit | Value | Message |
| --- | --- | --- |
| Steps | 50,000,000. At a console, 5,000,000 for each line. | `MORE THAN 50000000 STEPS` |
| Commands | 5,000 | `MORE THAN 5000 COMMANDS` |
| Times round a `repeat` | 1,048,576 | `REPEAT 1048576 AT MOST` |
| Items in a list | 65,536 | `A LIST OF 65536 AT MOST` |
| Characters in a string made with `+` | 65,536 | `A STRING OF 65536 AT MOST` |
| Calls inside one another | 256 | `CALLS 256 DEEP AT MOST` |
| Libraries | 128 | `128 LIBRARIES AT MOST` |
| Depth of `copy` | 32 | None. What is deeper becomes `none`. |
| Depth of `fill` | 32 | `FILL GOES 32 DEEP AT MOST` |
| Lines kept from `say` | 2,000 | None. The first ones are dropped. |

A step is one statement, or one time that a `while` works out its test. An expression has no steps of its own, but a statement inside a function that it calls does.

```text wrong
while true
end
```

```result
Line 1: MORE THAN 50000000 STEPS
```

A pattern, a note and a song have limits of their own. [Limits](limits.md) lists those.

## When a script fails

An error ends the run at once. There is no statement that catches one. The message has the number of a line, and the statements before it have already run. What happens to their changes depends on where the script ran.

Table: The song after a failure

| Where the script ran | The song |
| --- | --- |
| A cell of a document | As it was before the cell |
| A song's script in the Studio's **SYSTEM** page | As it was. The script works on a song of its own, which is opened only when it succeeds. |
| The console of the Studio | The changes made before the failure stay |
| **SCRIPT** in the full machine | The changes made before the failure stay, as one undo step. When the script had begun with `song.init`, the former song comes back, and the message ends with ` Song restored.` |
| `tools/spl.js` | No file is written, unless the option `--keep` is given |

An error message from inside a library names the function, the library and the line there, after the message itself.

```text wrong
use "pitch"
say notename(200)
```

```result
Line 2: Give a whole key number from 0 to 127. (IN PITCH, LINE 63)
```

When the function that stopped was called by another function of its library, the number at the front is a line of the library too. Look for the call in the script by the name of the library.

## Undo

One run of a script is one undo step, whatever number of commands it has. Undo after a run brings back the song from before it. In the console of the full machine, each line is one step. In the console of the Studio, each command that changes the song is one step.

The steps for sound and notes are recorded by the program in the usual way, so undo and redo work after a script as after an edit by hand. [Making changes](making-changes.md) describes them.

## Reading what a command has done

`song` is read afresh each time it occurs. After a command, the next expression with `song` sees the change. A copy that was taken before does not.

```spl alone
let before = song.tracks[2].patterns[0]
track.select t=2
note.add notes=[{s: 0, n: 60}]
say len(before.notes)
say len(song.tracks[2].patterns[0].notes)
```

```result
0
1
```

## Related topics

- [Statements](spl-statements.md)
- [Functions](spl-functions.md)
- [Modules](spl-modules.md)
- [Error messages](spl-errors.md)
