# Commands and the console

<!-- language -->

A command is an instruction that changes the song or the program, such as `song.bpm`. The console is a line in which one command or one line of SPL is typed and run at once. This chapter shows how to find the command for a task, how to run it, and what to do when it is refused.

## Two kinds of command

Table: Kinds of command

| Kind | Example | Used in |
| --- | --- | --- |
| Short words | `bpm 96`, `= c4 e4 g4` | The console |
| Commands of SPL | `song.bpm value=96` | Scripts, and in part the console |

The short words are made for typing: they take values without names, and work on the place chosen with `in`. [The command line](repl.md) teaches them, and [REPL commands](ref/ref-repl.md) lists every one.

The commands of SPL cover every control of the program. Each has a dot in its name, and takes its values as `name=value`. [Commands in a script](spl-commands.md) has the rules for writing them.

## Two consoles

The Studio and the full machine each have a console. They accept different things.

Table: The consoles

| | Studio | Full machine |
| --- | --- | --- |
| Where | The REPL row over the timeline, and the foot of the [SYSTEM page](spl-tools.md#the-system-page) | `node tools/spl.js --repl` in a terminal |
| Short words | Those in [REPL commands](ref/ref-repl.md) | A few: `help`, `where`, `alias`, `history`, `undo`, `redo` |
| Commands of SPL | The 13 listed below | All |
| Libraries | Those that the Studio has loaded, such as `pitch` and `theory` | All |
| A block, such as `repeat` | On one line | On one line or several |
| Information on a command | `help WORD` | `? COMMAND` |

Table: Commands of SPL in the Studio console

| Command | Arguments |
| --- | --- |
| `song.bpm`, `song.key`, `song.scale` | `value` |
| `transport.play`, `transport.stop` | None |
| `track.select`, `track.mute`, `track.solo` | `t` |
| `track.vol` | `t`, `value` |
| `note.add` | `step`, `pitch`, `len`, `vel` |
| `phrase.put` | `text`, `step` |
| `view.set` | A page |

A script on the SYSTEM page or in this manual runs in the full program, and can use every command.

## Running lines in the console

Each cell below is a console. It runs its lines one after another on a song of its own. `help` lists the short words.

```repl new
help
```

`help` and a group explain the words of that group.

```repl
help compose
```

These words change nothing. They show where the next command works and what is there.

```repl
where
ls tracks
in b
show
```

A line does one thing, and a cell can hold as many lines as needed. This one writes a bass line, a drum beat and two chords. Listen for the open filter of the chords against the short bass notes.

```repl new
bpm 104
key D DORIAN
in b
preset sub bass
unit 1/8
gate 60
= d2 d2 a1 d2 f2 d2 c2 a1
in d
preset club
drums kick x...x...x...x... hat ..x...x...x...x.
in 3
preset poly synth
unit off
= [d4,f4,a4]@3 [c4,e4,g4]@5
vol 55
```

## Finding a short word

To find a short word in the Studio:

1. Click the line in the REPL row.
2. Type the first letters of the word, such as `pre`.
   A list opens with the words that match and what each one does.
3. Press Tab to take the word that is lit.
4. Type a space.
   The list shows what can come next, such as the names of presets.

Table: Short words by task

| Task | Words |
| --- | --- |
| Write notes | `=`, `append`, `drums`, `euclid`, `cloud`, `chord` |
| Change notes | `up`, `down`, `oct`, `step`, `inv`, `rev`, `harm`, `vel`, `pitch`, `hold` |
| Change how notes play | `slide`, `accent`, `gate`, `mangle`, `sub`, `cascade` |
| Choose a sound | `preset`, `cutoff`, `mono`, `poly` |
| Set the song | `bpm`, `key`, `scale`, `swing`, `meter`, `tuning`, `section`, `bars` |
| Mix | `vol`, `pan`, `mute`, `solo`, `master` |
| Move to a place | `in`, `out`, `where`, `ls`, `view` |
| Go back | `undo`, `redo`, `history` |

## Finding a command of SPL

There are four ways, and each suits another question.

### By the control on the screen

The reference has an entry for each page of the full machine, such as [NOTES](ref/page-notes.md), [SOUND](ref/page-sound.md) and [MIX](ref/page-mix.md). It names the commands that the controls of the page send. Use this way when you know where the work is done on the screen.

### By the name

The first part of a name says what the command works on. The page of that group lists all of its commands with a sentence and an example for each.

Table: First parts of command names

| Begins with | Works on | Page |
| --- | --- | --- |
| `song.`, `file.` | The whole song and files | [Song](ref/cmd-song.md) |
| `section.`, `scene.`, `arrange.` | Sections and scenes | [Arrange](ref/cmd-arrange.md) |
| `track.`, `group.`, `tuning.` | Tracks, groups and the tuning | [Track](ref/cmd-track.md) |
| `pattern.`, `note.`, `phrase.`, `step.` | Patterns and notes | [Pattern](ref/cmd-pattern.md) |
| `sel.`, `sub.` | The selected notes, and sub-patterns | [Select](ref/cmd-select.md) |
| `chord.`, `prog.` | Chords and progressions | [Chord](ref/cmd-chord.md) |
| `drum.`, `pad.` | Drum kits | [Drum](ref/cmd-drum.md) |
| `preset.`, `sound.` | The sound of a track | [Sound](ref/cmd-sound.md) |
| `op.`, `fm.` | Operators | [Operator](ref/cmd-op.md) |
| `lfo.`, `env.`, `filter.`, `mod.` | Modulation and filters | [Modulation](ref/cmd-modulation.md) |
| `insert.` | Effects of a track | [Insert](ref/cmd-insert.md) |
| `mix.`, `fx.` | The mix | [Mix](ref/cmd-mix.md) |
| `lane.`, `auto.` | Changes over time | [Automation](ref/cmd-automation.md) |
| `mangle.` | Changes to notes while they play | [Mangle](ref/cmd-mangle.md) |
| `vid.`, `motion.`, `paint.` | Pictures | [Video](ref/cmd-video.md), [Motion](ref/cmd-motion.md), [Paint](ref/cmd-paint.md) |

[Index of SPL words](ref/index-spl.md) lists every command, function and block word in the order of the alphabet.

### By the change in the song

The song shows which part a control has changed, and the name of the part is often the name in the command. This cell changes an insert and shows the part of the song that holds it. Move the slider, and compare the list `p` with its value.

```spl
use "widgets"
let wide = slider("wide", "Depth", 0, 100, 60)
```

```spl
song.init
song.bpm value=104
preset.load for="patch" name="Poly synth" t=3
phrase.put t=3 bar=1 bars=2 text="[d4,f4,a4,c5]@16 | [g3,b3,d4,f4]@16"
insert.add t=3 type="ENSEMBLE"
insert.param t=3 slot=0 k=1 value=wide.value
say song.tracks[3].inserts
```

A greater depth makes the chord waver more. [A report on the song](spl-song.md#a-report-on-the-song) shows how to print other parts.

### By a script that does it

The scripts of the program use the same commands. The [SYSTEM page](spl-tools.md#the-system-page) shows them, and **CALLERS** lists the lines that use a function. In a terminal, `node tools/spl.js --commands` prints the names of all commands, and a word after it chooses those that have the word in them.

## Reading an entry

The entry of a command shows its form, what it does, its arguments, the part of the song that it changes and an example. The entry of [`track.level`](ref/cmd-track.md#track-level) is typical.

- The form shows every argument. One in square brackets can be left out.
- `INT` is a whole number, `NUM` a number, `STR` a text, `BOOL` `true` or `false`, and `OBJ` a map.
- An argument `t` is a track. When a command has no `t`, it works on the selected track.
- Numbers of tracks, patterns, slots and sections start at 0.

## Making a word of your own

`alias` gives a line of the console a name. After this line, `louder` means `vol 90`.

```repl
alias louder=vol 90
louder
where
```

A function does more than a name. One that is defined in the console stays until the page is loaded again.

```repl
def third(n) return n + 4 end
say third(60)
```

## When a command is refused

Table: Answers and remedies

| Answer | Cause | Remedy |
| --- | --- | --- |
| `NO COMMAND X` | The name is not known. | Use the near name that follows, or look in the [index](ref/index-spl.md). |
| `X: TAKES NO T` | The command works on the selected track. | Write `track.select t=2` on the line before it. |
| `X: NEEDS Y` | A value is missing. | Add `Y=` and the value. |
| `A COMMAND'S ARGUMENTS ARE NAME=VALUE` | A value has no name before it. | Write the name and `=`. |
| `X REFUSED` | The command cannot be done now, or the thing named does not exist. | Check the names of presets and inserts, letter by letter. |
| `Unknown command "x"` | The console does not know the word. | Type `help`. |

[Errors of commands](spl-commands.md#errors-of-commands) has the full rules, and [Error messages](spl-errors.md) has each message with an example. A command can also do nothing without an answer, when a [value is out of range](spl-commands.md#values-and-ranges).

```text wrong
track.level level=60
```

```result
Line 1: TRACK.LEVEL: TAKES NO LEVEL
```

## Related topics

- [The command line](repl.md)
- [Commands in a script](spl-commands.md)
- [REPL commands](ref/ref-repl.md)
- [Tools](spl-tools.md)
