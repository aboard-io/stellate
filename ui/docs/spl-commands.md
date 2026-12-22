# Commands in a script

<!-- language -->

A command is an instruction to the program, such as to set the tempo, add notes or load a sound. Every control of the full machine works through a command, and a script can give nearly all of them. This chapter gives the rules that all commands share.

[Finding and running commands](commands.md) tells how to look for a command. The [command pages](ref/cmd-song.md) describe each one.

## The form of a command

```text
command  = name "." name { "." name } { argument }
argument = name "=" expression
```

A command is a statement of its own. Its name has at least two parts, joined by dots. The arguments follow in any order, separated by spaces.

```spl alone
song.bpm value=96
track.select t=2
phrase.put t=2 bar=1 text="c4 eb4 g4 bb4"
insert.add type="ENSEMBLE" t=2
say song.tracks[2].inserts[0].type
```

```result
ENSEMBLE
```

An argument can be any expression. Spaces around `=` are allowed, though scripts of the program have none. The value ends where the next argument begins, so an expression with operators needs no brackets.

```spl alone
let slow = 80
song.bpm value=slow + 16
say song.bpm
```

```result
96
```

A value without a name is an error. So is a comma between arguments.

```text wrong
song.bpm 120
```

```result
Line 1: A COMMAND'S ARGUMENTS ARE NAME=VALUE
```

A command name is not a value. It cannot be kept in a variable, and it cannot be built from a string.

## Checking of arguments

Before a command runs, its arguments are checked against its declaration. The page of each command shows the declaration as a line, such as `track.select t=WHOLE`. Square brackets mark an argument that can be left out.

Table: Types of an argument

| On the command's page | In the message | Takes |
| --- | --- | --- |
| `WHOLE` | `INT` | A whole number |
| `NUMBER` | `NUM` | Any ordinary number |
| `TEXT` | `STR` | A string |
| `TRUE` | `BOOL` | `true` or `false` |
| `LIST` | `LIST` | A list |
| `MAP` | `OBJ` | A map |

A type is never converted. The string `"2"` is not the number 2.

```text wrong
song.bmp value=96
```

```result
Line 1: NO COMMAND song.bmp. Did you mean song.bpm?
```

```text wrong
track.select t="2"
```

```result
Line 1: TRACK.SELECT: T IS "2", NOT INT
```

```text wrong
note.add
```

```result
Line 1: NOTE.ADD: NEEDS NOTES
```

```text wrong
note.add notes=[{n: 60}] t=2
```

```result
Line 1: NOTE.ADD: TAKES NO T
```

The last message is common. The command works on the selected track, and has no argument to name one. Put `track.select t=2` before it.

An argument that is written twice has its last value.

## Values and ranges

Commands that set one value take it as `value`. A number outside the range is brought to the nearest end of the range.

```spl alone
song.bpm value=5000
say song.bpm
```

```result
300
```

A setting with a list of choices takes the name of the choice, as the program shows it. Write it in capital letters: some settings accept small letters too, and some do not.

The song stores some choices by name and others by their place in the list, counted from 0.

```spl alone
song.scale value="DORIAN"
say song.scale
song.key value="Bb"
say song.key
track.select t=2
track.div value="1/32"
say song.tracks[2].div
```

```result
DORIAN
10
2
```

> **Warning:** A `value` that a setting cannot have is not always an error. After `song.scale value="NOPE"`, or a song name of more than 24 characters, the setting is as it was and the script goes on. Read the setting afterwards when it matters.

## Refusal

A command can be correct and still not be possible now. The preset does not exist, the track has three inserts already, or the page has nothing to work on. The command refuses, and the script stops.

```text wrong
insert.add t=2 type="NOPE"
```

```result
Line 1: insert.add REFUSED: NO INSERT CALLED NOPE
```

The words after `REFUSED` are the reason. Some commands give none.

```text wrong
track.select t=99
```

```result
Line 1: track.select REFUSED
```

When a refusal has no reason, check these points in order.

- The track, pattern, section or slot exists. Places are counted from 0.
- The names are spelled as in the [lists](ref/ref-inserts.md), in capital letters. A search by a part of a name works in the console, and not in a script.
- The right kind of track is selected. A command for a kit refuses a melodic track.
- A note is inside its range: `s` from 0, `n` from 0 to 127.

A script cannot ask whether a command would refuse. Test the condition first.

```spl alone
def add_effect(t, name)
  if len(song.tracks[t].inserts) >= 3
    say song.tracks[t].name + " has no free insert"
    return none
  end
  insert.add t=t type=name
end
repeat 4
  add_effect(2, "ENSEMBLE")
end
say len(song.tracks[2].inserts)
```

```result
KEYS has no free insert
3
```

## Commands that work on the selection

Many commands name no track, pattern or operator. They work on [what is selected](spl-song.md#the-selection), as the buttons of the program do.

Table: How to select from a script

| To select | Command |
| --- | --- |
| A track | [`track.select t=2`](ref/cmd-track.md#track-select) |
| A pattern of that track | [`pattern.launch`](ref/cmd-pattern.md#pattern-launch) |
| A section | [`section.select k=1`](ref/cmd-arrange.md#section-select) |
| All notes of the pattern | [`sel.all`](ref/cmd-select.md#sel-all) |
| Some notes, by their places in the list | [`sel.set`](ref/cmd-select.md#sel-set) |

```spl alone
track.select t=2
phrase.put text="c4 eb4 g4 bb4"
sel.set idxs=[1, 3]
sel.velocity v=60
for x in song.tracks[2].patterns[0].notes
  say x.v
end
```

```result
100
60
100
60
```

A script changes the selection of the program, and leaves it changed.

## Commands that need a page

Some commands belong to a page of the full machine. Those that change the song usually work from any page. Those that change what a page shows have a result only when the page is open. `go.` and the name of a page opens it, as in [`go.mix`](ref/cmd-view.md).

In a cell of this manual or in a song's script there is no screen. Commands that move or colour the display run there without a visible result.

A few commands cannot be given by a script at all: those that begin with `spl.`, `menu.`, `help.` and `console.`.

## Commands that ask

A command that asks for confirmation when you click it does not ask in a script. The script is the confirmation. Take care with `song.init`, which empties the song, and with commands that delete.

A command that asks for text needs that text as `value`.

```text wrong
track.rename t=2
```

```result
Line 1: track.rename ASKS FOR A VALUE: GIVE IT VALUE=
```

## Commands that take time

A command that loads or builds something is finished before the next statement runs. [Waiting](spl-evaluation.md#waiting) gives the rule.

## Undo of commands

All commands of one run are [one undo step](spl-evaluation.md#undo). A script can also give `edit.undo` and `edit.redo`. They act on the history of the program, including steps from before the script, so they are rarely what a script needs.

## Many commands or one

A command is checked, run and recorded each time, and a run has at most 5,000. Where a command takes a list, give it one list.

```spl alone
let notes = []
for s in range(0, 16, 2)
  push(notes, {s: s, n: 60 + s, l: 2, v: 90})
end
track.select t=2
note.add notes=notes
say len(song.tracks[2].patterns[0].notes)
```

```result
8
```

## Errors of commands

Table: Messages about commands

| Message | Cause |
| --- | --- |
| `A COMMAND'S ARGUMENTS ARE NAME=VALUE` | A value without a name, or a comma |
| `NO COMMAND X` | No command has the name. A near name follows when there is one. |
| `X: TAKES NO Y` | The command has no argument `y` |
| `X: NEEDS Y` | The argument `y` was left out |
| `X: Y IS V, NOT T` | The value of `y` has the wrong type |
| `X REFUSED` | The command cannot run now |
| `X REFUSED: REASON` | The same, with the reason |
| `X ASKS FOR A VALUE: GIVE IT VALUE=` | The command needs a text |
| `MORE THAN 5000 COMMANDS` | The run has too many commands |

## Related topics

- [Finding and running commands](commands.md)
- [The song in a script](spl-song.md)
- [Song commands](ref/cmd-song.md)
- [Error messages](spl-errors.md)
