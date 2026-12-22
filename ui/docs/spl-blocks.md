# Blocks and other programs

<!-- language -->

A block is a part of a script that is written for another reader than the script itself. It begins with a word such as `effect` or `mangle` and a name, and ends with `end`. This chapter gives the form that all blocks share, and the kinds of SPL file that are built in other ways.

## Kinds of program

Table: Programs written in SPL

| Program | Written as | Runs | Described in |
| --- | --- | --- | --- |
| Effect | A block, `effect NAME` | For each sample of the sound | [The effect block](effects.md) |
| Mangle | A block, `mangle NAME` | For each note, while a pattern plays | [The mangle block](spl-mangles.md) |
| Picture mangle | A script with [`vid.mangle`](ref/cmd-video.md) | Once, to set a clip | [Changing a clip of video](spl-mangles.md#changing-a-clip-of-video) |
| Panel | A script with `use "panels"` that makes a `panel` | When a control changes | [Panels and controls](panels.md) |
| Picture | A script with drawing commands | Once, to make the picture | [Picture programs](spl-pictures.md) |
| Rack | A script with a library such as [`east`](ref/lib-east.md) | Once, to build the instrument | [Racks](racks.md) |
| Voice | A script with [`design` commands](ref/cmd-design.md) | Once, to build the program | [Models of instruments](models.md) |
| Studio | A script that makes a `room` | When the studio opens | [The `room` library](ref/lib-room.md) |
| Tutorial | A list of `tutorial` and `watch` calls | As the person works | [Tutorials](#tutorials) |

Only the first two are blocks of the language. Each of them is a small program that goes into the song and keeps working after the script has ended. The others are ordinary scripts of a given shape.

`panel "NAME"`, `rack "NAME"` and similar lines are not blocks. The language does not know them.

```text wrong
rack "MINE"
end
```

```result
Line 1: WHAT IS RACK?
```

## The form of a block

```text
block = WORD ( NAME | STRING ) [ extra ] newline
        { line }
        "end"
```

The word is `effect` or `mangle`. The name is a plain name, or a string when it has a space or another sign in it. A `mangle` can have the word `makes` after its name.

```spl alone
effect "SOFT CUT"
  knob AMOUNT = 50
  left = left * (1 - AMOUNT / 2)
  right = right * (1 - AMOUNT / 2)
end
say song.micro[0].name
```

```result
SOFT CUT
```

When the run reaches a block, the program in it is built and added to `song.micro`, the list of the song's own programs. The rest of the script can then use it.

```spl alone
effect "HALF"
  left = left / 2
  right = right / 2
end
track.select t=2
insert.add t=2 type="USER"
say song.tracks[2].inserts[0].type + " " + song.tracks[2].inserts[0].prog
```

```result
USER 0
```

## What may stand in a block

The lines of a block are read by the reader of that block. They look like SPL, and they are not the same language.

- Numbers, names, strings, comments and operators are written as in a script.
- The words that begin a line are those of the block. `knob` and `about` occur in both. Others, such as `line`, `state` and `control`, belong to effects.
- The names that can be read are fixed by the block: `left`, `right` and `bpm` in an effect, `note`, `vel` and `index` in a mangle.
- Names and functions of the script are not known inside. The functions of the block are its own, listed in [words of the effect block](ref/words-effect.md) and [words of the mangle block](ref/words-mangle.md).
- Commands, `say`, `song` and `here` cannot be used.

An effect may hold `if`, `repeat`, `for`, `while`, `def` and [`oversample`](effects.md#oversampling), each with its own `end`. A mangle has no blocks inside it, so its first `end` is its last line.

## Where a block may stand

A block is a statement. It can stand at the top level, in an `if`, in a loop and in a function. The program is built when the statement runs.

```spl alone
def lift()
  mangle LIFT
    knob UP = 12
    note = note + UP
  end
end
lift()
say song.micro[0].name
```

```result
LIFT
```

This is how [`use "fx-NAME"`](spl-modules.md#effects-as-functions) brings an effect into a script. The words `effect` and `mangle` begin a block only when a name or a string follows on the line, so `let mangle = 1` is a variable.

## Comments that belong to a block

The comment lines directly over a block belong to it, and are kept with the program in the song. When the program is opened as a script again, they are there. The line `about "WORDS"` inside a block is the description that the program shows.

## Errors in a block

A block is checked before the script runs, together with the rest. Its messages have the number of the line in the script. Some are those of the [language](spl-errors.md), and each block adds its own: [errors of effects](effects.md#errors), [errors of mangles](spl-mangles.md#errors).

```text wrong
mangle LIFT
  note = nope + 12
end
```

```result
Line 2: NO NAME NOPE. Did you mean note?
```

```text wrong
effect "A" loud
end
```

```result
Line 1: EFFECT NAME
```

## Details at the top of a file

A script in a file can begin with comments that describe it. The program reads them to show the file in its lists. They have no effect on a run.

```text
# @title Half speed
# @icon clipHalf
# @about Let one beat of movement take two beats.
```

They must stand before the first line that is not a comment. Each can occur once.

Table: Details of a file

| Detail | Holds | Characters at most |
| --- | --- | --- |
| `@title` | The name shown in lists | 40 |
| `@about` | One or two sentences on what the script does | 180 |
| `@icon` | The name of a picture | 48 |
| `@author` | Who wrote it | 48 |
| `@section` | The heading of the list under which it stands | 20 |
| `@pad` | A sound to try it with | 80 |
| `@gallery` | The group in which it is shown | 24 |
| `@insert` | The insert that an effect is | 32 |
| `@factory` | A mark on programs that come with STELLATE | 3 |
| `@revision` | The [version of an insert](spl-stability.md#versions-of-a-block) | 1 |

A detail that is repeated is reported as `Duplicate @title`, and one of the wrong length as `@title needs 1 to 40 characters`, by the lists that read it.

## Panels run as a session

A [note tool](panels.md#a-note-tool) is run again each time a control changes. It runs as a [console session](spl-evaluation.md#the-console-session) does, so a `let` in it can make a name again. It cannot run commands. What it changes is written in its variables, and the program reads those when it ends.

## Tutorials

A tutorial is a file that names a list of actions for a person to do. The program shows each instruction and waits for the action.

```text
tutorial("TITLE" [ , OPTIONS ])
watch("COMMAND", "INSTRUCTION" [ , OPTIONS ])
...
```

The first line is `tutorial`, and every other line is `watch`. No other statement may stand in the file, and every value is written out: there are no names and no arithmetic. The options are a map.

Table: The parts of a tutorial that all have

| Line | Values | Meaning |
| --- | --- | --- |
| `tutorial` | Title | The name of the tutorial |
| | `about`, `page`, `finish`, `order`, `chapters` | Its description, first page, last words, place in the list and chapter names |
| `watch` | Command | The action that completes the step |
| | Instruction | The words shown |
| | `args` | The step is complete only when the command has these arguments |
| | `miss`, `done` | Words shown for another choice, and at the end of the step |

The other options of `watch` say which part of the screen is marked and how the step is judged. A name that is not one of them gives the error `Unknown watch option`.

```text wrong
tutorial("FIRST NOTES")
watch("song.bpn", "Set the tempo to 96", {args: {value: 96}})
```

```result
Line 2: Did you mean song.bpm?
```

The file is checked like a script, and [its errors](spl-errors.md#errors-of-a-tutorial-file) name the line. It has a result only in the full machine, where [the lesson page](ref/cmd-lesson.md) shows it.

## Related topics

- [The effect block](effects.md)
- [The mangle block](spl-mangles.md)
- [Panels and controls](panels.md)
- [Picture programs](spl-pictures.md)
