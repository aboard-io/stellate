# SPL, the language

SPL is what the machine is scripted in. The songs, effects, pictures and lessons that come with it are SPL files in this folder, and so is most of the Studio's own screen. You can read any of them, change it and run it.

This page teaches the language. The rest is in four more:

| Page | What it is for |
| --- | --- |
| [Reference](REFERENCE.md) | Every statement, operator, function and library, in tables |
| [Effects](EFFECTS.md) | Writing an effect, and every word an effect can use |
| [Pictures](PICTURES.md) | Drawing scenes, pixel programs, wipes and changes to a clip |
| [Adding a file](CONTRIBUTING.md) | Where files go, the lines at the top, the checks, translation |

There are guides for two kinds of script with a layout of their own: [phone and desktop studios](studios/README.md) and [note tools](../../docs/SPL-PANELS.md).

## Run something

There are four places to run SPL.

- **A document.** [A first song in five minutes](../docs/first-song.md) opens in the Studio at `#/docs/first-song`. Its boxes run when you press RUN, on a song of their own. Start here.
- **The REPL.** The line at the top of the timeline takes its own short commands, and anything else is tried as SPL. It works on your song. [How the REPL thinks](../docs/repl.md) teaches it.
- **The Library.** LIBRARY, then SYSTEM, lists every script here with its source. EVAL runs the line or the selection. RUN / OPEN does what the file is for: it loads a song, or installs an effect. [Echo](effects/delay/echo.spl) is at `#/source/effects/echo`.
- **A terminal.** `node tools/spl.js FILE.spl OUT.json` runs a script on an empty song, prints what it says and writes the song it made. It needs Node and nothing else.

```sh
node tools/spl.js ui/spl/examples/answer.spl answer.json
```

## Values and names

`let` makes a name. After that, `=` changes it. `say` prints.

```spl
let root = 48
root = root + 12
say "The root is " + root
```

A value is a number, a string in double quotes, `true`, `false`, `none`, a list or a map. `+` adds numbers, and joins strings and lists. `#` starts a comment.

```spl
let steps = [0, 3, 7, 10]
let note = {s: 0, n: 60, l: 4, v: 100}
say steps[1]
say note.n
note.v = 80
push(steps, 12)
say len(steps)
say note
```

Lists count from 0. So do tracks, sections, patterns and steps everywhere in SPL, though the screen counts from 1.

A bracket left open goes on to the next line. Everything else is one statement a line.

## Choosing and repeating

```spl
let key = 63
if key < 48
  say "low"
elif key < 72
  say "middle"
else
  say "high"
end

repeat 4 as i
  say "beat " + (i + 1)
end

for n in [60, 64, 67] as i
  say i + ": " + n
end

let gap = 16
while gap > 1
  gap = gap / 2
end
say gap
```

`break` leaves a loop and `continue` goes to its next turn. For a choice inside an expression, write `key < 48 ? "low" : "high"`.

`??` gives a value to use when the first is `none`, and `?.` reads a part of something that may be `none`.

```spl
let pad = {name: "KICK"}
say pad.level ?? 100
say pad.tone?.cutoff ?? "no tone set"
```

## Functions

A function is made at the top of a file, not inside another block. It may be used above the line that makes it.

```spl
def arch(root, steps)
  let up = map(steps, "octave")
  return steps + reverse(up)
end

def octave(n)
  return n + 12
end

say arch(60, [0, 4, 7])
```

A function's name alone is the function. `map`, `filter`, `find`, `any` and `all` take a list and a function. `call(f, 1, 2)` runs one that a name holds.

A function sees what it is given and the names it makes itself, and nothing else. Pass in what it needs. `song` and `here` can be read anywhere.

## Libraries

`use` brings in the functions of a [library](libraries). It goes at the top.

```spl
use "theory"
say scale_notes("A3", "MINOR", 1)
say triad("C4", "MAJOR", 4)
say chord_name([57, 60, 64])
```

Libraries are SPL too, so you can open one and read how it works. Four hold the everyday things: `theory` for scales and chords, `rhythm` for where hits fall, `notes` for making and moving notes, `lists` for lists. `songs` has the words the shipped songs are written with. [The reference](REFERENCE.md#libraries) lists them all.

## Commands

A command changes the song or the machine. It is a name with a dot in it, then its arguments by name.

```spl
song.init
song.name value="FOUR NOTES"
song.bpm value=96
track.select t=2
preset.load for="patch" name="FM piano, sampled" t=2
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 64, l: 4, v: 90}, {s: 8, n: 67, l: 8, v: 80}]
```

These are the same commands the machine's buttons use, with the same checks. A command that cannot run stops the script and says why. A script's edits undo together.

In a note, `s` is the step it starts on, `n` its key (60 is middle C), `l` its length in steps and `v` how hard it is struck. A bar of 4/4 is sixteen steps.

To find a command, ask for it by part of its name.

```sh
node tools/spl.js --commands track.
```

## Reading the song

`song` is the song as it stands. Reading it gives you a copy, and only a command can change it. `here` says what is selected.

```spl
song.init
track.select t=1
note.add notes=[{s: 0, n: 36, l: 2, v: 110}, {s: 6, n: 43, l: 2, v: 90}]
let bass = song.tracks[1].patterns[0]
say song.bpm + " BPM"
say len(bass.notes) + " notes in " + bass.len + " steps"
say "Track " + here.track + " is selected"
```

`node tools/spl.js ui/spl/songs/river.spl song.json` writes a whole song to look through.

## Chance that repeats

`rand()`, `randint(low, high)` and `pick(list)` roll dice. The dice start from the same place on every run, so a script gives the same answer twice. `seed(n)` starts them somewhere else.

```spl
seed(7)
let line = []
repeat 8 as i
  push(line, pick([0, 3, 5, 7, 10]))
end
say line
```

## A song from a script

This is a whole song. `drums`, `beat`, `setup` and `part` come from the `songs` library.

```spl
use "songs"
song.init
song.name value="SHORT WALK"
song.bpm value=112
song.key value=9
song.scale value="MINOR"

drums(0, "DRUMS", "Club kit", 74, [0, 0, 10])
beat("WALK", {
  K: "x.....x.x.......",
  C: "....x.......x...",
  H: "x.x.x.x.x.x.x.xx"
}, 100, 70, 118, 0)

setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=1 text="a1@3 a1@3 c2@2 e2@4 g1@4"

part(0, "DRUMS", 2, [0, -1, -1, -1, -1, -1, -1, -1])
part(1, "BOTH", 4, [0, 0, -1, -1, -1, -1, -1, -1])
say "This song has " + len(song.sections) + " sections."
```

`part` names a section, gives its length in bars, and says which pattern each of the eight tracks plays. `-1` is silence.

To turn a song you made on the screen into a script, choose SONG, Save, As a file (.json), then run `node tools/spl.js --write SONG.json SONG.spl`. The shipped songs are in [songs](songs), and 108 public-domain pieces are in [scores](scores).

## Blocks that become programs

Two blocks are not run a line at a time. They are compiled for the engine and run while the sound plays.

An **effect** is worked out for every sample. `left` and `right` are the sound, and a knob reads from 0 to 1.

```spl
effect "HALF SHUT"
  about "Turn the level down on every other beat."
  knob DEPTH = 60
  let phase = beatPhase(2)
  let gain = 1
  if phase >= 0.5
    gain = 1 - DEPTH
  end
  left = left * gain
  right = right * gain
end
```

[Write an effect and hear it](../docs/effects.md) builds three. [The effects guide](EFFECTS.md) has the rest.

A **mangle** changes notes as they play and leaves the written ones alone. Each line sets what a note becomes. This one plays each note again, an octave up and softer.

```spl
mangle SHADOW
  about "Each note again, an octave up, a little later and softer."
  knob LATE = 24
  copies = 2
  shift = copy * LATE
  note = note + copy * 12
  vel = pick(copy, vel / 2, vel)
end
```

`shift` counts in twelfths of a step, so 24 is two steps. [The reference](REFERENCE.md#mangles) lists what a mangle can read and set. [Music that writes itself](../docs/generative.md) plays with them.

## When it goes wrong

A script stops at the first line that fails and names the line.

```spl part
let chord = pitches("C4", [0, 4, 7]
```

says `Add ) to close (`. An error that starts `WHAT IS` means the line is not a statement: often a misspelt word, or a function that needs its `use` line.

What ran before the line that failed has already changed the song. Undo takes it back.

A run may take 50 million steps and 5,000 commands, and a list may hold 65,536 things. A loop that never ends stops there and says so.
