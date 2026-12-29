# SPL, STELLATE 88's own language

Use SPL, the Stellate Programming Language, to create songs, define genres and presets, build effects or teach a technique. Scripts also supply controls for the Studio.

- **Write your first script.** Try [A first song](../../ui/docs/first-song.md) in [the console](../../ui/docs/repl.md).
- **Reuse an existing function.** Check [the libraries](#libraries) and the [language reference](../../ui/docs/spl.md).
- **Run a script without the Studio.** Start with [the command line](#from-the-command-line).
- **Contribute a script.** Read the [authoring guide](../../ui/spl/README.md) and check [where it belongs](#54-what-is-written-in-spl).

## 53. The language

[The runtime](../../ui/os/core/spl.js) exposes `S88Spl`. A script combines ordinary language statements with commands that perform the same checks as the controls in the Studio. Commands have a dotted name and `name=value` arguments.

The example below prints three bar labels, sets the tempo to 124 BPM and reads the track count. On an eight-track song it also shows how `clamp` keeps a velocity within the MIDI range.

```spl
# Names, a list, a loop, a function and a read of the song.
let roots = ["c2", "f2", "g2"]

def louder(v, by)
  return clamp(v + by, 1, 127)
end

for r in roots as i
  say f"Bar {i + 1}: {r}"
end

song.bpm value=124
if song.bpm > 120 and len(song.tracks) == 8
  say f"Fast, on {len(song.tracks)} tracks. {louder(100, 40)}"
elif song.bpm > 100
  say "Medium"
else
  say "Slow"
end
```

**Values** are numbers, text in quotes, `true`, `false`, `none`, lists such as `[1, 2]` and maps such as `{name: "A", gain: 2}`. `x[0]` is the first item of a list and `x[-1]` the last. `x.name` reads a map.

| Kind | Words |
| --- | --- |
| Names | `let x = 1`, then `x = 2` |
| Choices | `if`, `elif`, `else`, `end` |
| Loops | `repeat N as i`, `for x in list as i`, `while`, `break`, `continue`, `end` |
| Functions | `def name(a, b)`, `return`, `end` |
| Libraries | `use "name"` |
| Output | `say` prints a line. `fail` stops the script with a message |
| Logic | `and`, `or`, `not` |
| Arithmetic | `+ - * / %`, and `+` also joins text and lists |
| Comparison | `== != < <= > >=` |
| Short forms | `a ? b : c` chooses. `a ?? b` gives `b` when `a` is `none`. `a?.b` reads a part only if `a` is there |

| Functions | Names |
| --- | --- |
| Numbers | `min` `max` `floor` `ceil` `round` `abs` `sign` `sqrt` `pow` `exp` `log` `log2` `sin` `cos` `tan` `atan2` `clamp` `float32` |
| Text | `len` `str` `num` `upper` `lower` `trim` `split` `join` `slice` `format` `index` |
| Lists and maps | `len` `list` `range` `push` `pop` `sort` `reverse` `sum` `slice` `index` `keys` `has` `copy` `fill` `type` |
| Functions of functions | `map` `filter` `find` `any` `all` `call` |
| Chance | `rand` `randint` `pick` `seed` |
| Controls | `knobvalue(control, text)` turns a measurement such as "2 kHz" into a knob's setting |

Random functions start with the seed 88. Use `seed(n)` to select another sequence. The same seed and the same sequence of calls give the same numbers.

Read the current song through `song`. For example, `song.tracks[2].name` reads the third track’s name. The script receives a copy. To change the original, issue a command.

**Undo.** A run counts as one undo step. If a line fails, SPL stops and reports the line and reason. Earlier changes remain together in the undo history. A run that used `song.init` restores the previous song on failure.

**Safety.** A script cannot reach the browser or its JavaScript. It has the commands, the copy of the song, and its own names.

| Limit | Value |
| --- | --- |
| Steps in a run | 50,000,000 |
| Steps in a line typed at the console | 5,000,000 |
| Commands in a run | 5,000 |
| Times round one `repeat` | 1,048,576 |
| Length of a list or a text | 65,536 |
| Calls inside calls | 256 |
| Libraries | 128 |

### 53.1 How a script is run

To inspect a script, call `S88Spl.ir(src)`. The parser turns the text into a syntax tree. The checker resolves names and determines which functions can reach a command that must wait. The compiler then selects a back end.

| Back end | Used for | Output |
| --- | --- | --- |
| JavaScript | scripts, the console, the Studio's screens | each `def` becomes one JavaScript function |
| microcode | `effect` and `mangle` blocks | a program for the effects processor or the note processor |

Only functions that can reach a command need to wait. Other functions run synchronously. The compiler prefixes script names in the generated JavaScript to keep them separate from browser names.

A block such as `effect ... end` is read by its own reader, added with `S88Spl.block(word, reader)`. The readers are `ui/os/core/spl-effect.js` and `ui/os/core/spl-mangle.js`. See sections [55](microcode.md#55-mangles-written-in-spl) and [74](microcode.md#74-the-effect-block) in [microcode](microcode.md).

The focused checks cover [execution](../../tests/spl.test.mjs), [language syntax](../../tests/spl-lang.test.mjs), [the standard library](../../tests/spl-stdlib.test.mjs), [strings](../../tests/spl-strings.test.mjs) and [the reference](../../tests/spl-reference.test.mjs).

## 54. What is written in SPL

Start from a script that already does part of the job. You can read, run and change the files in [ui/spl](../../ui/spl/).

| Folder in `ui/spl` | What a script there is |
| --- | --- |
| `songs`, `scores`, `repertoire` | a song |
| `genres` | a genre. `node tools/genres.js` runs them all and writes `ui/genres.json` |
| `presets` | sounds, kits, grooves and effects. `node tools/presets.js` writes `ui/presets` |
| `libraries` | shared functions for songs, lessons, controls and DSP |
| `effects`, `mangles`, `clip-mangles` | an effect, or a change to notes |
| `instruments`, `voices` | an instrument, or a singer |
| `panels`, `studios`, `racks`, `faces` | a tool with controls on it. See [Controls and note tools](../../ui/docs/panels.md) |
| `pictures` | a video scene. See [video](video.md) |
| `lessons`, `courses` | something to learn, step by step |
| `examples` | short scripts to start from |

`npm run spl:index` reads the folders and writes the lists the screens show. `npm run spl:check` fails if the lists are out of date. `node tools/genres.js --check` and `node tools/presets.js --check` do the same for the two generated folders.

### Libraries

A `use` statement loads a library by name. For example, `use "songs"` loads [songs.spl](../../ui/spl/libraries/songs.spl). Look up a function in the table below, or start with the small [rhythm library](../../ui/spl/libraries/euclid.spl).

```include
spl-euclid#picture
```

In an effect, import a DSP module with an alias and pipe samples into its functions. Here is the example maintained alongside [the filter](../../ui/spl/libraries/dsp.spl).

```include
spl-dsp#onepole
```

| Library | What it gives |
| --- | --- |
| `songs` | `setup`, `drums`, `beat`, `part` and other words for writing a song |
| `theory`, `pitch`, `intervals` | scales, chords and note names |
| `euclid`, `rhythm` | hits spread evenly over a bar, and other rhythms |
| `effects`, `mangles` | parts for building effects and mangles |
| `genres`, `grooves` | the words a genre is written with, and shared drum patterns |
| `course`, `writing`, `lesson` | the words courses and lessons are written with |
| `panels`, `controls`, `widgets` | the parts of a tool's face |

### From the command line

`tools/spl.js` runs the whole machine without a screen.

| Command | What it does |
| --- | --- |
| `node tools/spl.js FILE.spl OUT.json` | runs the script from an empty song and writes the song it makes |
| `node tools/spl.js --keep FILE.spl` | runs it on the first song that comes with the machine |
| `node tools/spl.js --write SONG.json OUT.spl` | turns a song into a script |
| `node tools/spl.js --commands PART` | lists the commands whose names match, with their arguments. Add `--json` for data |
| `node tools/spl.js --reference TOPIC` | gives the reference for a command group as data |
| `node tools/spl.js --repl` | starts the console in a terminal |

### The console

The Studio’s REPL and terminal console accept one line at a time. Names and functions persist across lines. A block runs when you enter its closing `end`. See [console.js](../../ui/os/app/console.js) for the command handlers.

| Word | What it does |
| --- | --- |
| `help`, `?` | finds commands, or explains one |
| `where` | says which song and part you are in |
| `in`, `out`, `..` | goes into a section, scene, track or pattern, and comes out |
| `play`, `stop`, `loop`, `ls`, `lx` | plays the song, stops it, loops a pattern, a scene or a section |
| `open` | opens a script that came with the machine |
| `undo`, `redo` | steps back and forward |
| `history`, `!N` | shows the lines you typed, or runs line N again |
| `alias` | makes a short form of a line. They are kept in the browser under `s88.console.alias` |
| `lesson`, `course` | starts something to learn |

Tab completes a word. Tests: `tests/commands/console.js` and `tests/commands/spl.js`.

### The script editor

The Studio opens the source of almost anything in its script editor. It colors the words and marks the line with a mistake. Change the text and apply it to hear the result. [SPL tools](../../ui/docs/spl-tools.md) in the manual has the rest.

### 54.1 Opening a script by name

A script's name is its folder and file, such as `songs/fugue`, or the file alone. `spl.open name="fugue"` puts it in the editor. At the console, `open` lists the folders, `open songs` lists one of them, `open fugue` opens a script, `open run` runs it and `open show` reads it out.

### 54.2 Courses

A course teaches a craft in phases. Each phase has four parts.

| Part | What it is |
| --- | --- |
| Card | a few lines with one idea |
| Example | music on two tracks of its own. HEAR plays it and SHOW opens its notes |
| Task | what you write, on the course's line track |
| Check | rules that read what you wrote. Each broken rule marks a note and says why |

There are courses for counterpoint, harmony, bass lines and drum grooves. Two voices are explained in [Write two voices](../../ui/docs/counterpoint.md).

### 54.3 How a course is written

A course is a script in `ui/spl/courses`. It uses the library `course`, whose functions mark where each part starts.

| Function | Meaning |
| --- | --- |
| `course(title)` | names the course |
| `voices(cantus, line, excantus, exline)` | the four tracks it uses |
| `phase(title)` | starts a phase |
| `card(text)`, `cue(text)`, `guide(prompt, segments, duration)` | what the card says, and the pieces of the line to write |
| `example(rules)`, `mistake(rules)` | the lines after it write the example. A mistake breaks a rule on purpose |
| `task(text)` | the lines after it set up the task |
| `answer()` | the lines after it are a model answer. The course does not run them |
| `check(rules)` | which rules to check |
| `cantus(given, model, mend)` | another tune to write against |

Run from the command line, a course script makes all its examples and answers. The tests use that to hold the course to its own rules.

### 54.4 The course commands

`ui/os/app/course.js` runs a course. The commands are `course.open`, `next`, `skip`, `back`, `hear`, `show`, `check`, `card`, `map`, `visit`, `cantus`, `mend`, `resume`, `forget` and `stop`, all after `course.`.

NEXT waits until the check holds. SKIP does not. BACK undoes the phase. Each phase is one undo step.

### 54.5 The counterpoint checker

`S88Counterpoint` in `ui/os/music/counterpoint.js` reads two lines and marks what the old rules forbid: a clash on a strong beat, parallel fifths and octaves, awkward leaps, crossing voices, and beginnings and endings that do not settle. `check({cf, cp, species, key, scale})` returns the marks. The species are 1 to 5, or `consonance`. Tests: `tests/counterpoint.test.mjs`.

### 54.6 The counterpoint course

`ui/spl/courses/counterpoint.spl`. A cello plays the given tune and you write the oboe's. MAP shows every phase. `course.visit phase=7 cantus=2` goes to one task.

### 54.7 What is remembered

The machine keeps, for each course, which phases you passed or skipped, how far you got and what you wrote. It is in the browser under `s88.courses`. RESUME goes back to where you were. FORGET PROGRESS clears it.

### 54.8 More than one tune

A task may offer several tunes to write against. NEW CANTUS moves to the next. The check runs on the one that is up.

### 54.9 The nearest mend

`S88Counterpoint.mends` looks for the smallest change of one note that clears a mark and makes no new one. The card offers it as TRY THE MEND.

### 54.10 Hearing a phase

Each phase makes two scenes, EXAMPLE and YOURS. HEAR plays one of them through once on the transport, so the mixer and the cursor work as usual.

### 54.20 The other checkers

A check names its checker before a colon: `check("harmony:cadences")`, `check("bass:walking")`. Without a colon it is counterpoint. The library `writing` has the words these courses write music with: `chorale`, `changes`, `bassline` and `groove`. Tests: `tests/commands/course.js`.

### 54.21 Harmony

`S88Harmony` in `ui/os/music/harmony.js` reads four voices as chords and names each one, such as `V7` or `ii6`.

| Voice | Range |
| --- | --- |
| Soprano | C4 to G5 |
| Alto | G3 to D5 |
| Tenor | C3 to G4 |
| Bass | E2 to D4 |

It marks a voice out of range, voices too far apart or crossing, a chord with no third, a doubled leading tone, parallel fifths and octaves, and a seventh that does not fall. It also names cadences. Tests: `tests/harmony.test.mjs`.

### 54.22 Bass lines

`S88Bass` in `ui/os/music/bassline.js` reads a bass line against the chords. It wants the root where a chord begins, chord tones on beats 1 and 3, and a note near the new root just before a change. The range is E1 to C4. A walking line may not repeat a note. An acid line needs a MONO track, slides and accents. Tests: `tests/bassline.test.mjs`.

### 54.23 Drum grooves

`S88Drums` in `ui/os/music/drums.js` reads a drum pattern by its pads: kick, snare, clap, hat, open hat, tom, rim and bell. It knows a kick on every beat, a backbeat, hats that are louder on the beat, ghost notes, swing, half time, the clave, a broken beat and a fill. A note of velocity 70 or more is loud, and 50 or less is a ghost note. Tests: `tests/drums.test.mjs`.
