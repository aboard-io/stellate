# SPL reference

[The guide](README.md) teaches the language. This page is for looking things up. For every command and library function as data, with their arguments, run `node tools/spl.js --reference`, or give it names: `node tools/spl.js --reference theory song.bpm`.

- [Statements](#statements)
- [Expressions](#expressions)
- [Functions every script has](#functions-every-script-has)
- [Commands and reads](#commands-and-reads)
- [Libraries](#libraries)
- [Mangles](#mangles)
- [Leading into a section](#leading-into-a-section)
- [Loop machines](#loop-machines)
- [Limits](#limits)

The words for effects are in [their own guide](EFFECTS.md#reference), and the ones for pictures in [theirs](PICTURES.md).

## Statements

One to a line. An open `(`, `[` or `{` carries on to the next line.

| Write | It does |
| --- | --- |
| `# words` | Nothing: a comment, to the end of the line |
| `let n = 4` | Makes a name |
| `n = n + 1`, `xs[2] = 5`, `m.name = "A"` | Changes a name, an item of a list or a part of a map |
| `if x` ... `elif y` ... `else` ... `end` | Chooses |
| `repeat 4 as i` ... `end` | Goes round 4 times, `i` from 0 to 3. `as i` may be left out |
| `for x in xs as i` ... `end` | Takes each item of a list, letter of a string or name of a map, and its place |
| `while x` ... `end` | Goes round while `x` holds |
| `break`, `continue` | Leaves the loop, or goes to its next turn |
| `def f(a, b)` ... `return a` ... `end` | Makes a function. At the top of the file only |
| `f(1, 2)` | Runs a function |
| `use "music"` | Brings in a library. At the top of the file only |
| `say x` | Prints |
| `fail "WHY"` | Stops the script and says why |
| `song.bpm value=124` | A command: its name, then `name=value` arguments |
| `effect NAME` ... `end` | [An effect](EFFECTS.md) |
| `mangle NAME` ... `end` | [A mangle](#mangles) |

These words cannot be names: `let repeat as end if elif else say fail and or not true false song for in while break continue def return use none here`, and the functions below.

## Expressions

From the loosest to the tightest:

| Operator | What it gives |
| --- | --- |
| `a ? b : c` | `b` when `a` holds, or `c` |
| `a ?? b` | `a`, or `b` when `a` is `none` |
| `or`, `and`, `not` | The two sides combined, or one turned over |
| `==` `!=` `<` `<=` `>` `>=` | A comparison |
| `+` `-` | Sum and difference. `+` also joins strings and lists |
| `*` `/` `%` | Product, quotient, remainder |
| `x[i]`, `x.name`, `x?.name`, `x?.[i]` | A part. With `?.`, a part of `none` is `none` |

Strings take `\n`, `\t`, `\"` and `\\`. Numbers may be written `4`, `2.5`, `.5` or `1e3`. A map's names are words, or strings: `{step: 0, "two words": 1}`.

## Functions every script has

**Numbers**

| Function | Gives |
| --- | --- |
| `min` `max` `abs` `sign` `sqrt` `pow` `exp` `log` `log2` | The usual |
| `floor` `ceil` `round` | A whole number: down, up, nearest |
| `clamp(x, low, high)` | `x` kept inside the two |
| `sin` `cos` `tan` `atan2` | Angles in radians |
| `float32(x)` | `x` as the engine's 32-bit number holds it |
| `sum(list)` | A list of numbers added up |

**Lists and maps**

| Function | Gives |
| --- | --- |
| `len(x)` | How many items, letters or names |
| `range(n)`, `range(from, to)`, `range(from, to, step)` | A list of numbers, the last one left out |
| `list(n, value)` | `n` copies of a value |
| `push(xs, x)`, `pop(xs)` | Adds to the end, or takes the last. These change the list |
| `slice(xs, from, to)` | Part of a list or string |
| `sort` `reverse` | A new list, in order or backwards |
| `index(xs, x)` | Where `x` is, or -1 |
| `has(x, y)` | Whether a list holds `y`, a map has that name, or a string has that text |
| `keys(map)` | Its names |
| `copy(x)` | A copy all the way down |
| `fill(defaults, given)` | The defaults with what is given laid over them |
| `map` `filter` `find` `any` `all` | Given `(list, function)`: each item changed, those that pass, the first that passes, whether one does, whether all do |

**Words**

| Function | Gives |
| --- | --- |
| `str(x)`, `num(text)` | A string from a value, a number from a string |
| `upper` `lower` `trim` | The string changed |
| `split(text, sep)`, `join(list, sep)` | A list from a string, a string from a list |
| `format("Turn {knob} up", {knob: "CUTOFF"})` | A sentence with its values in place |
| `type(x)` | `"number"`, `"string"`, `"bool"`, `"list"`, `"map"` or `"none"` |

**Dice**

| Function | Gives |
| --- | --- |
| `rand()` | From 0 up to 1 |
| `randint(low, high)` | A whole number, both ends included |
| `pick(list)` | One item |
| `seed(n)` | Nothing. Starts the dice from another place. A run begins at seed 88 |

`call(f, ...)` runs a function given by its name. `knobvalue(control, "350 Hz")` gives the knob position, 0 to 100, for a measurement.

```spl
say fill({level: 80, pan: 0}, {level: 60})
say format("{n} notes in {k}", {n: 4, k: "D"})
say slice(range(0, 32, 4), 2, 5)
say has([60, 64], 64) and not has({a: 1}, "b")
```

## Commands and reads

| To find | Run |
| --- | --- |
| Every command with a word in its name | `node tools/spl.js --commands filter` |
| The same, with a label and a tip for each | `node tools/spl.js --commands --json song.bpm` |
| A command's arguments and their types | `node tools/spl.js --reference song.bpm` |

A type ending in `?` may be left out. The first part of a command's name is what it works on:

| Names | Work on |
| --- | --- |
| `song` `section` `scene` `form` `chord` `groove` | The whole piece |
| `track` `pattern` `note` `phrase` `step` `lane` `drum` `pad` | What is played |
| `sound` `patch` `op` `env` `lfo` `mod` `filter` `voice` `table` `sub` `fm` | How it sounds |
| `insert` `mix` `group` `fx` `loop` `loss` | The mixer and the loop machines |
| `preset` `design` `mangle` | Loading and building sounds, effects and mangles |
| `vid` `motion` `solid` `paint` | [Pictures](PICTURES.md) |
| `play` `go` `room` | Playing, getting about, and [rooms](studios/README.md) |

`song` reads the song. The names in it are the ones in a saved song file.

| Read | What it is |
| --- | --- |
| `song.name` `song.bpm` `song.key` `song.scale` `song.swing` | As they say. `key` is 0 to 11, from C |
| `song.sections[k]` | A section: which `scene` it plays, for how many `bars` |
| `song.scenes[k]` | A scene: `name`, `prog`, and in `pats` the pattern each track plays, or -1 |
| `song.progs[k]` | A chord sequence |
| `song.tracks[t]` | A track: `name`, `level`, `pan`, `patterns`, its sound in `patch` or `kit`, its effects in `inserts` |
| `song.tracks[t].patterns[p]` | A pattern: `len` in steps, and `notes` |

`here` reads what is selected: `track` `section` `pattern` `pad` `op` `page`. In a [panel](../../docs/SPL-PANELS.md) `here.notes` is the notes picked. `here.clip` is the settings of the picked [video clip](PICTURES.md#change-one-clip).

A note is a map. Only `s` and `n` are needed.

| Name | Means |
| --- | --- |
| `s` | The step it starts on, from 0. A bar of 4/4 is 16 |
| `n` | Its key, 60 for middle C. On a drum track, the pad from 0 |
| `l` | Its length in steps |
| `v` | How hard, 1 to 127 |
| `a` | 1 for an accent |
| `g` | 1 to slide into it |
| `p` | The chance that it plays, 0 to 100 |

## Libraries

`node tools/spl.js --reference NAME` prints a library's functions and what each takes. The source is in [libraries](libraries).

**For writing music**

| Library | What it has |
| --- | --- |
| [theory](libraries/theory.spl) | Scales, degrees, chords, numerals, voice leading. Brings `pitch`, `notename` and `interval` with it |
| [rhythm](libraries/rhythm.spl) | Where hits fall, counting aloud, exact fractions of a beat. Brings `euclid` with it |
| [notes](libraries/notes.spl) | Notes made, moved and picked, a bar of drums from lines, a tune from words |
| [lists](libraries/lists.spl) | `unique`, `tally`, `rotate_list`, `flatten` and others |
| [music](libraries/music.spl) | A tune as pitches and lengths, stretched, moved and turned into notes |
| [songs](libraries/songs.spl) | What the shipped songs use: `setup`, `drums`, `beat`, `part`, `sing`, `lane` |
| [writing](libraries/writing.spl) | Four voices, a walking bass or a groove in a line of text |
| [genres](libraries/genres.spl) | [A genre's file](../../docs/GENRES.md) |
| [river-form](libraries/river-form.spl) | [A form where one chord changes on the return](../../docs/RIVER.md) |

**For sound**

| Library | What it has |
| --- | --- |
| [effects](libraries/effects.spl) | `turn("TIME", 45)` moves an effect's control, `turn_on` one on a named track and slot |
| [cube](libraries/cube.spl) | Cubes of waves, chords and rhythms, and paths through them |
| [parts](libraries/parts.spl) | An instrument in a few lines: what plays it, what rings, what sends the sound out |
| [instrument](libraries/instrument.spl) | The same at full length ([its document](../../docs/INSTRUMENT.md)) |
| [racks](libraries/modular/racks.spl) | A modular synth: panels, knobs and cables. `east`, `west`, `west200` and `cabinet` are the panels |
| [fm](libraries/fm.spl) | Four and six operator FM voices |
| [presets](libraries/presets.spl) | The words the factory's sounds are written in |

**For things people press**

| Library | What it has |
| --- | --- |
| [widgets](libraries/widgets.spl) | Knobs, switches, pads and grids under a box in a [document](../docs/documents.md) |
| [controls](libraries/controls.spl) | `slider`, `choice`, `steps` and `field`, for pictures and panels |
| [panels](libraries/panels.spl) | [Tools for the notes you pick](../../docs/SPL-PANELS.md) |
| [studio](libraries/studio.spl) | [A phone or desktop studio](studios/README.md) |
| [room](libraries/room.spl) | [A room with a lesson that listens](studios/README.md#make-a-room) |
| [sdk](libraries/sdk.spl) | Rooms built from the machine's own editors and controls |
| [lesson](libraries/lesson.spl), [course](libraries/course.spl) | [Lessons and courses](CONTRIBUTING.md#lessons-and-courses) |
| [neon](libraries/neon.spl), [broadcast](libraries/broadcast.spl) | Shapes, captions and titles for [scenes](PICTURES.md) |

The files whose names start `ui-` draw the Studio's own screen.

## Mangles

A mangle is up to four knobs, 0 to 127, and formulas in whole numbers. It is compiled to a small program that the engine runs on each note as it plays. [The shipped ones](mangles) are written this way.

```spl
mangle "ODD ONES UP"
  about "Every other note goes up by RISE."
  knob RISE = 12
  note = pick(index % 2, note + RISE, note)
end
```

| It can set | Meaning |
| --- | --- |
| `note` | The key. Off 0 to 127, -1 say, drops the note |
| `vel` | How hard |
| `len` | Its length, in twelfths of a step |
| `shift` | How far to move it, in twelfths of a step |
| `copies` | How many notes to make of one. The formulas run for each, with `copy` 0, 1, 2 ... |

| It can read | Meaning |
| --- | --- |
| `note` `vel` `accent` | The note going past. On drums `note` is the pad |
| `start`, `len` | Where it starts in the bar and how long it is, in twelfths of a step |
| `index`, `count` | Which note of the bar it is, from 0, and how many the bar has |
| `bar`, `steps`, `root` | The bar from the start, the steps in one, the root of the chord there (0 for C) |
| `copy` | Which copy this is |

| Function | Gives |
| --- | --- |
| `pick(test, yes, no)` | One of two |
| `min` `max` `abs` `mod` | As in SPL. `/` drops the fraction, and dividing by 0 gives 0 |
| `less` `same` `not` | 1 or 0. `<` and `==` are the same as `less` and `same` |
| `and` `or` `xor` | The bits of two numbers combined |
| `dice(x)`, `dice(x, stream)` | A number from 0 to 99, the same for the same `x` in the same bar, so a bar plays alike each time |
| `snap(n)` | The nearest note of the song's scale |
| `degrees(n, d)` | `n` moved `d` steps of the scale, down when `d` is below 0 |
| `tone(n, k)` | Tone `k` of the chord, 0 its root, at or above `n` |
| `digit(number, k)` | Digit `k` of a number, 0 the ones: a short table in one number |
| `fade(percent, n)` | 1000 made that much softer `n` times. `vel * fade(40, copy) / 1000` fades each copy |
| `shift(x, bits)` | `x` with its bits moved left, or right below 0 |

`mangle NAME makes` makes notes in place of changing them. It runs once a step with `index` as the step, has no note to read, and `note = -1` leaves a step empty. [Euclid](mangles/euclid.spl) and [Acid](mangles/acid.spl) are two.

## Leading into a section

`section.transition` says what the song does in the last bar before a section ends.

```spl
section.transition k=0 mode="BREATH" steps=[
  {op: "DRY", parts: 2},
  {op: "REST", parts: 1},
  {op: "PICKUP", parts: 1}
]
```

The parts share out the bar. Here two beats play as written, one is silent and one repeats a short slice. Use 1 to 16 steps of 1 to 16 parts each. The operations are `DRY` `REST` `STUTTER` `SLOWDOWN` `SPEEDUP` `HALF` `DOUBLE` `REVERSE` `SHUFFLE` `SCRATCH` `GATE` `BUILD` `ECHOOUT` `FILTERDROP` `PICKUP` `CHOPPER`, and `AUTO` and `SPLICER`, which each take the whole move. `section.txLen` moves and stretches it. The ready-made ones are in [ui/transitions](../transitions).

## Loop machines

The machine has eight loops that record a track and copy it again and again through a worn machine: digital memory, tape, a room, film or a disc. [Scenes and loss](../../docs/SCENES-AND-LOSS.md) is the guide. `loss.set` moves one control of one loop, by number or by the words on its panel.

```spl
loss.send k=0 t=1 value=100
loss.set k=0 key="medium" value=1
loss.set k=0 key="speed" value="3.75 ips"
loss.set k=0 key="dropout" value=25
loss.set k=0 key="copy" value=2
```

| Command | Does |
| --- | --- |
| `loss.send k t value` | Sends a track to a loop. A loop needs one before its controls move |
| `loss.set k key value` | Moves a control. The keys and their values are in [ui/loss](../loss), a file for each machine |
| `loss.reset k` | Goes back to the first recording |
| `loss.age k` | Solos the newest copy and goes on copying it to tape |
| `loss.phase k` | Restarts the loop's own slow movement |
| `loss.dry value` | How loud the song is under the loops |
| `loop.level k value` | One loop's level |

`copy` is 0 to freeze and 2 to copy each time round. `medium` is 0 to 4 in the order above.

## Limits

| What | Most |
| --- | --- |
| Work in one run | 50 million steps. 5 million for a line typed in the console |
| Commands in one run | 5,000 |
| Turns of one loop | 1,048,576 |
| Things in a list | 65,536 |
| Functions inside functions | 256 deep |
| Libraries in one run | 128 |
