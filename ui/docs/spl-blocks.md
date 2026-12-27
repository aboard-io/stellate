# Blocks and other programs

<!-- language -->

A block is a part of a script that is written for another reader than the script itself. It begins with a word such as `effect`, `mangle` or `game` and a name, and ends with `end`. This chapter gives the form that all blocks share, and the kinds of SPL file that are built in other ways.

## Kinds of program

Table: Programs written in SPL

| Program | Written as | Runs | Described in |
| --- | --- | --- | --- |
| Effect | A block, `effect NAME` | For each sample of the sound | [The effect block](effects.md) |
| Mangle | A block, `mangle NAME` | For each note, while a pattern plays | [The mangle block](spl-mangles.md) |
| Game | A block, `game NAME` | At each pace of the song, in the room that plays it | [The game block](spl-games.md) |
| Picture mangle | A script with [`vid.mangle`](ref/cmd-video.md) | Once, to set a clip | [Changing a clip of video](spl-mangles.md#changing-a-clip-of-video) |
| Controls | A cell with `use "widgets"` | Again when a control changes | [Panels and controls](panels.md) |
| Picture | A script with drawing commands | Once, to make the picture | [Picture programs](spl-pictures.md) |
| Rack | A script with a library such as [`east`](ref/lib-east.md) | Once, to build the instrument | [Racks](racks.md) |
| Voice | A script with [`design` commands](ref/cmd-design.md) | Once, to build the program | [Models of instruments](models.md) |
| Studio | A script that makes a `room` | When the studio opens | [The `room` library](ref/lib-room.md) |
| Tutorial | A map called `tutorial` | As the person works | [Tutorials](#tutorials) |

Only the first two are blocks of the language. Each of them is a small program that goes into the song and keeps working after the script has ended. The others are ordinary scripts of a given shape.

`panel "NAME"`, `rack "NAME"` and similar lines are not blocks. The language does not know them.

```text wrong
rack "MINE"
end
```

```result
Line 1: What is rack?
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
track.select track=2
insert.add track=2 type="USER"
say f"{song.tracks[2].inserts[0].type} {song.tracks[2].inserts[0].prog}"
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

An effect may hold `if`, `repeat`, `for`, `while`, `def` and [`oversample`](effects.md#oversampling), each with its own `end`. A mangle and a game have no blocks inside them, so their first `end` is the last line.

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
Line 2: There is no name nope. Did you mean note?
```

```text wrong
effect "A" loud
end
```

```result
Line 1: It is written effect "NAME"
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

A detail that is repeated is reported as `Duplicate @title`, and one of the wrong length as `@title needs 1 to 40 characters`, by the lists that read it.

## Tutorials

A tutorial is a card beside the song. It asks for one thing at a time, and the person does it with the real controls. The card reads the song to see whether the step is done, so any way of doing it counts. When it is done, the card lets the music go round once more before the next step comes.

The file is a script that gives a map to the name `tutorial`. It runs no commands.

```text
let tutorial = {
  title: "Three notes",
  about: "Write a short tune and hear it go round.",
  finish: "That is a loop. Change one note and play it again.",
  steps: [
    {goal: "Hear it", ask: "Press PLAY.", at: "top", focus: ["play"],
     check: {listen: 2}, recap: "The pattern goes round once in every bar."},
  ],
}
```

Table: The fields of a tutorial

| Field | Meaning |
| --- | --- |
| `title`, `about`, `finish` | Its name, what it is for, and its last words |
| `order` | Its place in the list, a number |
| `song` | `"yours"` to work in the open song. Without it the tutorial starts a new one |
| `steps` | The steps, in order |

Table: The fields of a step

| Field | Meaning |
| --- | --- |
| `goal`, `ask` | A short heading, and the words that say what to do |
| `at` | Where it happens: `top`, `mix`, `video`, `part 1`, `sound 2` or `notes 1 3`. **Show me** goes there |
| `focus` | The places on the screen to mark |
| `check` | What has to be true of the song, such as `{bpm: 124}` or `{track: 3, notes: 3}` |
| `recap` | What doing the step showed |

The file is checked like a script, and [its errors](spl-errors.md#errors-of-a-tutorial-file) name the line.

## Related topics

- [The effect block](effects.md)
- [The mangle block](spl-mangles.md)
- [Panels and controls](panels.md)
- [Picture programs](spl-pictures.md)
