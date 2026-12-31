# Commands and the console

<!-- language -->

A command such as `song.bpm` changes the song or the app. Type a command in the console to run it right away.

## Two kinds of command

Table: Kinds of command

| Kind | Example | Used in |
| --- | --- | --- |
| Short words | `bpm 96`, `= c4 e4 g4` | The console |
| Commands of SPL | `song.bpm value=96` | Scripts and the console |

The short words are made for typing: they take values without names, and work on the place chosen with `in`. [The command line](repl.md) teaches them, and [REPL commands](ref/ref-repl.md) lists every one.

The commands of SPL cover the whole song. Each has a dot in its name, and takes its values as `name=value`. [Commands in a script](spl-commands.md) has the rules for writing them.

## Two consoles

The Studio has a console, and so has the program for the terminal. They accept different things.

Table: The consoles

| | Studio | Terminal |
| --- | --- | --- |
| Where | The foot of the [Script room](spl-tools.md#the-script-room) | `node tools/spl.js --repl` |
| Short words | Those in [REPL commands](ref/ref-repl.md) | A few: `help`, `where`, `alias`, `history`, `undo`, `redo` |
| Commands of SPL | Use `help menu` to browse | All |
| Libraries | Those that the Studio has loaded, such as `pitch` and `theory` | All |
| A block, such as `repeat` | On one line | On one line or several |
| Information on a command | `help WORD` | `? COMMAND` |

Type `help Track > Sound` to browse a menu or `help track.level` to see the arguments. Try `track.level track=2 value=60`. The third track changes level.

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

1. Click the command line below the script.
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

There are three ways, and each suits another question.

### By the name

The first part of a name says what the command works on. The page of that group lists all of its commands with a sentence and an example for each.

Table: First parts of command names

| Begins with | Works on | Page |
| --- | --- | --- |
| `song.`, `file.` | The whole song and files | [Song](ref/cmd-song.md) |
| `section.`, `scene.`, `arrange.` | Sections and scenes | [Arrange](ref/cmd-arrange.md) |
| `track.`, `tuning.` | Tracks and the tuning | [Track](ref/cmd-track.md) |
| `pattern.`, `note.`, `phrase.`, `step.` | Patterns and notes | [Pattern](ref/cmd-pattern.md) |
| `sel.`, `sub.` | The selected notes, and sub-patterns | [Select](ref/cmd-select.md) |
| `chord.`, `prog.` | Chords and progressions | [Chord](ref/cmd-chord.md) |
| `drum.`, `pad.` | Drum kits | [Drum](ref/cmd-drum.md) |
| `preset.`, `sound.` | The sound of a track | [Sound](ref/cmd-sound.md) |
| `op.`, `fm.` | Operators | [Operator](ref/cmd-op.md) |
| `lfo.`, `env.`, `filter.`, `mod.` | Modulation and filters | [Modulation](ref/cmd-modulation.md) |
| `insert.` | Effects of a track | [Insert](ref/cmd-insert.md) |
| `mix.`, `bus.` | The mix and its buses | [Mix](ref/cmd-mix.md) |
| `lane.`, `auto.` | Changes over time | [Automation](ref/cmd-automation.md) |
| `mangle.` | Changes to notes while they play | [Mangle](ref/cmd-mangle.md) |
| `video.`, `motion.`, `paint.` | Pictures | [Video](ref/cmd-video.md), [Motion](ref/cmd-motion.md), [Paint](ref/cmd-paint.md) |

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
preset.load for="patch" name="Poly synth" track=3
phrase.put track=3 bar=1 bars=2 text="[d4,f4,a4,c5]@16 | [g3,b3,d4,f4]@16"
insert.add track=3 type="MODLAB"
insert.param track=3 slot=0 setting=1 value=wide.value
say song.tracks[3].inserts
```

A greater depth makes the chord waver more. [A report on the song](spl-song.md#a-report-on-the-song) shows how to print other parts.

### By a script that does it

The scripts of the program use the same commands. The [Script room](spl-tools.md#the-script-room) shows them. The shelf **Commands** of the Library lists all the commands. In a terminal, `node tools/spl.js --commands` prints the names of all commands, and a word after it chooses those that have the word in them.

## Reading an entry

The entry of a command shows its form, what it does, its arguments, the part of the song that it changes and an example. The entry of [`track.level`](ref/cmd-track.md#track-level) is typical.

- The form shows every argument. One in square brackets can be left out.
- `INT` is a whole number, `NUM` a number, `STR` a text, `BOOL` `true` or `false`, and `OBJ` a map.
- Use `track` to choose a track. Many commands use the selected track if you omit it.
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

| Message | What to do |
| --- | --- |
| `There is no command ...` | Check the spelling or type `help` to list valid names. |
| `... takes no ...` | Use one of the argument names listed in the message. |
| `... needs ...` | Supply the missing required argument or value. |
| `... cannot run here` | Select the right track, pattern, or room before running the command. |

[Commands in a script](spl-commands.md) has the full rules, and [Error messages](spl-errors.md) has each message with an example.

```text wrong
track.level level=60
```

```result
Line 1: track.level takes no level. It takes track, value
```

## Related topics

- [The command line](repl.md)
- [Commands in a script](spl-commands.md)
- [REPL commands](ref/ref-repl.md)
- [Tools](spl-tools.md)
