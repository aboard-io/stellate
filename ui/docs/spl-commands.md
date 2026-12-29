# Commands in a script

<!-- language -->

A command is an instruction to the program, such as to set the tempo, add notes or load a sound. A script can give more than a thousand of them. This chapter gives the rules that all commands share.

[Finding and running commands](commands.md) tells how to look for a command. The [command pages](ref/cmd-song.md) describe each one.

## The form of a command

```text
command  = name "." name { "." name } { argument }
argument = name "=" expression
```

A command is a statement of its own. Its name has at least two parts, joined by dots. The arguments follow in any order, separated by spaces.

```spl alone
song.bpm value=96
track.select track=2
phrase.put track=2 bar=1 text="c4 eb4 g4 bb4"
insert.add type="MODLAB" track=2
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
Line 1: song.bpm is given its value by name: song.bpm value=120
```

A name that is no command is answered with the one that was probably meant, when there is one.

```text wrong
song.tempo value=120
```

```result
Line 1: There is no command song.tempo. Did you mean song.bpm?
```

A command name is not a value. It cannot be kept in a variable, and it cannot be built from a string.

## Checking of arguments

Before a command runs, its arguments are checked against its declaration. The page of each command shows the declaration as a line, such as `track.select track=WHOLE`. Square brackets mark an argument that can be left out.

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
Line 1: There is no command song.bmp. Did you mean song.bpm?
```

```text wrong
track.select track="2"
```

```result
Line 1: track.select: there is no track "2". It is one of DRUMS, BASS, KEYS, PAD, PERC, LEAD, VOICE, TEXTURE
```

```text wrong
note.add
```

```result
Line 1: note.add needs notes=: the notes: each {s, n, l, v}: step, MIDI note, length in steps, velocity 1 to 127. In a script, a row: [0, "C4", 4, 100]
```

```text wrong
note.add notes=[{n: 60}] t=2
```

```result
Line 1: note.add takes no t. It takes mono, notes, words, heardAt
```

The last message is common. The command works on the selected track, and has no argument to name one. Put `track.select track=2` before it.

An argument that is written twice has its last value.

## Values and ranges

Commands that set one value take it as `value`. A number outside the range stops the script, and the message has the range.

```text wrong
song.bpm value=5000
```

```result
Line 1: song.bpm: value is 5000. It goes from 1 to 1000
```

A setting with a list of choices takes the name of the choice, as the program shows it. Write it in capital letters: some settings accept small letters too, and some do not.

The song stores some choices by name and others by their place in the list, counted from 0.

```spl alone
song.scale value="DORIAN"
say song.scale
song.key value="Bb"
say song.key
track.select track=2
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
insert.add track=2 type="NOPE"
```

```result
Line 1: insert.add cannot run here: No insert called NOPE
```

The words after `REFUSED` are the reason. Some commands give none.

```text wrong
track.select track=99
```

```result
Line 1: track.select: there is no track 99. It is one of 0 DRUMS, 1 BASS, 2 KEYS, 3 PAD, 4 PERC, 5 LEAD, 6 VOICE, 7 TEXTURE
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
    say f"{song.tracks[t].name} has no free insert"
    return none
  end
  insert.add track=t type=name
end
repeat 4
  add_effect(2, "MODLAB")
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
| A track | [`track.select track=2`](ref/cmd-track.md#track-select) |
| A pattern of that track | [`pattern.launch`](ref/cmd-pattern.md#pattern-launch) |
| A section | [`section.select section=1`](ref/cmd-arrange.md#section-select) |
| All notes of the pattern | [`sel.all`](ref/cmd-select.md#sel-all) |
| Some notes, by their places in the list | [`sel.set`](ref/cmd-select.md#sel-set) |

```spl alone
track.select track=2
phrase.put text="c4 eb4 g4 bb4"
sel.set notes=[1, 3]
sel.velocity velocity=60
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

## Commands and the screen

A script has no screen. A command that chooses something, such as [`track.select`](ref/cmd-track.md#track-select), sets what the next commands act on, and opens no window. Use the windows of the Studio, or [the command line](repl.md), to choose what the screen shows.

## Commands that ask

A command that asks for confirmation when you click it does not ask in a script. The script is the confirmation. Take care with `song.init`, which empties the song, and with commands that delete.

A command that asks for text needs that text as `value`.

```text wrong
track.rename track=2
```

```result
Line 1: track.rename asks for a value. Give it value=
```

## Commands that take time

A command that loads or builds something is finished before the next statement runs. [Waiting](spl-evaluation.md#waiting) gives the rule.

## Undo of commands

All commands of one run are [one undo step](spl-evaluation.md#undo). A script can also give `edit.undo` and `edit.redo`. They act on the history of the program, including steps from before the script, so they are rarely what a script needs.

## Many commands or one

A command is checked, run and recorded each time, and a run has at most 5,000. Where a command takes a list, give it one list.

```spl alone
let notes = []
for s in 0..16 by 2
  push(notes, {s: s, n: 60 + s, l: 2, v: 90})
end
track.select track=2
note.add notes=notes
say len(song.tracks[2].patterns[0].notes)
```

```result
8
```

## Related topics

- [Finding and running commands](commands.md)
- [The song in a script](spl-song.md)
- [Song commands](ref/cmd-song.md)
- [Error messages](spl-errors.md)
