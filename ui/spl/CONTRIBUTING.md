# Adding a script to the machine

Copy a file close to your idea, change it, and run two commands. No package is needed to write SPL. The checks use a few, so run `npm ci` once first.

- [Where files go](#where-files-go)
- [The lines at the top](#the-lines-at-the-top)
- [Check it](#check-it)
- [Effects, voices and pictures in the machine's lists](#effects-voices-and-pictures-in-the-machines-lists)
- [Lessons and courses](#lessons-and-courses)
- [Data beside the scripts](#data-beside-the-scripts)
- [Words and translation](#words-and-translation)

## Where files go

| Folder | What is in it |
| --- | --- |
| [songs](songs), [scores](scores), [repertoire](repertoire) | Songs that come with the machine, public-domain pieces, and pieces worked out by SPL |
| [examples](examples) | Short scripts to learn from. [First](examples/first.spl) is four lines |
| [lines](lines) | [Whole songs in one line](../docs/one-line.md) |
| [effects](effects) | [Effects](../docs/effects.md), in folders by family |
| [mangles](mangles) | [Changes to notes as they play](../docs/spl-mangles.md) |
| [voices](voices), [instruments](instruments), [racks](racks) | Waves, instruments made of parts, modular synths |
| [presets](presets) | The factory's sounds, kits, effect settings and grooves |
| [genres](genres) | [What the composer knows of each genre](../../docs/GENRES.md) |
| [rooms](rooms) | [What stands ready in the rooms](../../docs/SPL-CONTENT.md): presets of the sequencers, plates, drones, tunings, forks |
| [stoats](stoats) | [The drum patterns of STOATS](../../docs/STOATS.md), a file to a family |
| [band](band) | [What the band knows of each style](../../docs/SPL-CONTENT.md): words to sing, chord progressions, fills, drummers, rooms and mixes |
| [film](film) | [Wipes, transitions, backdrops and Loss Studio panels](#data-beside-the-scripts) |
| [starts](starts) | [What stands ready to begin from](../../docs/SPL-CONTENT.md): chips, envelopes, picture sources, the sounds of a one-line song, skies |
| [styles](styles) | [The ways a genre's players know by name](../../docs/SPL-CONTENT.md) |
| [theory](theory) | [Rhythms, scales and tunings of the world](../../docs/THEORY-PLAN.md), a folder for each place |
| [pictures](pictures), [clip-mangles](clip-mangles) | [Scenes, and changes to a clip](../docs/spl-pictures.md) |
| [studios](studios) | [Phone studios, rooms and desks](studios/README.md) |
| [panels](panels) | [Tools for the notes you pick](../docs/panels.md) |
| [lessons](lessons), [courses](courses) | [Things that teach](#lessons-and-courses) |
| [libraries](libraries) | Functions other scripts `use` |

A folder may have folders in it, one deep. A script is still known by its name alone, `effects/wah` for `effects/filter/wah.spl`, so names may not repeat within a kind, and moving a file breaks nothing. Names are lowercase letters, digits and hyphens. A library's is 32 letters at most.

`scores` is written by `node tools/import_midi.mjs` from [tools/repertoire.json](../../tools/repertoire.json), with each piece's source and licence at the top. Do not edit those by hand.

## The lines at the top

Tags come first, one to a line, then `use`.

```spl part
# @title East Coast
# @icon studioEast
# @about A big black cabinet modular. Patch oscillators through the ladder filter.
use "room"
```

| Tag | Is |
| --- | --- |
| `@title` | The name people see |
| `@about` | A sentence or two: what to do and what to listen for |
| `@icon` | A drawing's name. It must have a 12 and a 24 pixel version ([tools/icons](../../tools/icons)) |
| `@author` | Your name |

Comments after that are for the next person to edit the file.

## Check it

```sh
npm run spl:index
npm run spl:check
```

The first writes the lists the machine reads: the catalogue, the compiled effects, the words. The second reads every script, compiles what compiles, and fails if a list is out of date. It takes a few seconds. Commit what the first one wrote along with your script. If two people's lists collide, put the scripts together and run it again.

Give it a test. An effect, a rack, a genre or a studio is covered by the tests that hold for all of its kind, so run those with its name: `node tools/spl-test.mjs tests/effects`. A new function in a library needs one of its own, in `NAME.test.spl` beside the library. A run of every test fails if something new has none. [Tests written in SPL](../../docs/SPL-TESTS.md) says where each goes, and [Tests](../docs/spl-tests.md) how to write one.

```spl
use "theory"

test "a triad on the first step of a key is its own chord"
  expect triad(60, "MAJOR", 0) plays "C4 E4 G4"
end
```

Then listen. Start the page and find your file in the Library.

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

Open <http://127.0.0.1:8088/>, press LIBRARY, then SYSTEM. A script can pass every check and still put the accent on the wrong beat.

For one file at a time, `node tools/spl.js FILE.spl` runs it, and `node tools/spl_verify.mjs FILE.spl` says what it makes and whether it is sound.

In a pull request say where to find the change, what to listen for and how you tried it. Leave out recordings, builds and changes to layout.

## Effects, voices and pictures in the machine's lists

A number in the comments puts a file in one of the machine's fixed lists. Songs remember these numbers. Take the next free one and never change one that is used.

| Tag | Puts it in | Needs |
| --- | --- | --- |
| `@factory 15` | The effects you can open and change | `@title`, `@icon`, `@about` |
| `@insert NAME` | The machine's own effect of that name, written in SPL | The same four controls in the same order as before |
| `@voice 15` | The waves, in that order | One voice in the file |
| `@pixel 12` | The pixel pictures, effects and wipes | `design.tool` first, and plain values, not names |
| `@patch 18` | The effect patches | `design.dsp` |
| `@gallery Optical Toys` | A collection in the pictures | `@title`, `@icon`, `@about` |
| `@section Picture` | A group in the clip changes | One `vid.mangle` at the end |

Without a number the file is still in the Library.

Genres and presets have lists of their own. A genre goes in one of the folders in [genres/families.json](genres/families.json): run `node tools/genre-folders.js`, which writes the list, then `node tools/genres.js`. After adding a preset, add its name to [presets/index.json](presets/index.json) and run `node tools/presets.js`. Add `--check` to see whether the data is up to date.

## Lessons and courses

A **lesson** is a script in steps that the player goes through one at a time. `say` is what they read.

```spl
# @study 15 Hear a melody against a held note.
use "lesson"
lesson("HELD NOTE")

step("The low one")
song.init
preset.load for="patch" name="FM piano, sampled" track=2
track.select track=2
note.add notes=[[0, "C3", 16, 90]]
say "One note, four beats long."

step("A tune over it")
# @explore pitch last 2
note.add notes=[[0, "E4", 4, 90], [4, "G4", 4, 90], [8, "F4", 8, 90]]
say "Move the last two notes. Which ones want to go somewhere?"
```

The number after `@study` is its place among the lessons. Keep the first `say` of a step short enough to read in two lines on a phone.

| Tag inside a step | Does |
| --- | --- |
| `# @explore pitch last 2` | Waits for the player to change the pitch of the last two notes. Also `time last 1` and `move pad 0` |
| `# @try step.slide step=2` | Suggests a command, which runs only if they press it |
| `# @view picture` | Shows the picture, `steps` or `chords` while it plays. Above the first step, it holds for all |
| `# @beats 8` | How long the step's listening lasts. It is 4 without it |
| `# @course counterpoint FUX` | At the end, a button to a course |
| `# @listen` | A paragraph on something to listen to, from [Listening](../docs/lessons.md) |

A **course** has phases with an example, a task and a check that reads what the player wrote. The four checks are in the machine, so a new course has to use one of them: [counterpoint](courses/counterpoint.spl), [harmony](courses/harmony.spl), [bass](courses/bass.spl) or [drums](courses/drums.spl). `guide(prompt, bars, length)` before a `task` puts a question under the grid.

A **tutorial** is a card beside the Studio that checks the open song as the player works on it. Its steps are one list: see [tutorials](../tutorials/README.md). A **document** is a page with boxes that run: see [How these documents work](../docs/documents.md). For most teaching, a document is the easiest to write.

## Data beside the scripts

The film side's lists of values are scripts in [film](film), a script to a kind. `node tools/content.mjs` makes the JSON that the page and
the engine's builder read from them, in `ui/wipes`, `ui/transitions`, `ui/backdrops` and `ui/loss`. `npm run spl:index` does both.

| Script | One entry is | To add one |
| --- | --- | --- |
| [wipes-classic](film/wipes-classic.spl), [wipes-shapes](film/wipes-shapes.spl), [wipes-patterns](film/wipes-patterns.spl) | A family of wipes: a graph, and lists of `variants` for its numbers | `slot` is its first slot. All 372 slots are taken, so a new wipe goes in [pictures](../docs/spl-pictures.md) |
| [transitions](film/transitions.spl) | [A lead into a section](../docs/spl-blocks.md) | Take the next free `slot`, then rebuild the engine with `sh wasm/build.sh` |
| [backdrops](film/backdrops.spl) | A moving picture's settings: `gen`, `speed` and up to eight `knobs` from 0 to 255 | Give it a name of 24 letters at most, an icon and an `about` |
| [loss](film/loss.spl) | One loop machine's controls | The controls belong to the engine. Change words and order only |

After changing a wipe, or a palette in [palettes](libraries/palettes.spl), rebuild the video chip with `sh wasm/build_vse88.sh` and run `node tests/vse88.test.mjs`. Both builds need Emscripten. They were not run for this guide.

## Words and translation

Every word a script shows people is kept in [strings.json](strings.json), with an id, its placeholders and sometimes the most letters it may have. Scripts stay in English. A translation is a table from id to text, and

```sh
node tools/spl_strings.mjs --pseudo /tmp/pseudo
```

makes a pretend one, longer and accented, to see what would break. The real thing is `node tools/spl_strings.mjs --build LANG TABLE OUT`, or `S88_LANG=fr S88_STRINGS=strings.fr.json node tools/build.mjs web` for the whole web app. We have no table to run those two with yet.

What counts as words is where they stand:

- **Words**: what `say` and `fail` print, the `@title`, `@about` and `@study` tags, a map's value under a name like `title`, `about`, `tip`, `label` or `text`, and what is given to a function whose input has such a name.
- **Names**: all the rest, among them commands, presets, songs, genres and the knobs and sockets of a module. They are never translated.

Put a value in a sentence with `format("Turn {knob} up", {knob: k})`. A sentence joined up with `+` is translated in pieces and reads badly.
