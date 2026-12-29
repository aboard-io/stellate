# SPL

The language that songs, sounds, racks, effects, lessons and tests are written in, and that calls every command of the program. The
manual teaches it ([ui/docs/spl.md](../ui/docs/spl.md)). This page has the rules that keep it one language, and where each is held.
Run `node tools/spl-survey.mjs` to count the constructs in the current scripts.

## One spelling

| For | Write | Not |
| --- | --- | --- |
| Count | `0..8`, `0..=8`, `0..16 by 4` | `range(8)`, `repeat 8 as i` |
| Text with a value in it | `f"BAR {n}"` | `"BAR " + str(n)`, `format` |
| Call a function that is a value | `f(x)` | `call(f, x)` |
| The last one | `xs[-1]` | `xs[len(xs) - 1]` |
| One of a list of things with names | `song.tracks["BASS"]` | a loop that looks for it |
| A command's argument | `track.level track="BASS" value=60` | `t=1` |
| A note that is written | `[0, "C4", 4, 100]` | `{s: 0, n: 60, l: 4, v: 100}` |
| A type | `num str bool list map fn none any` | `number`, `string` |

- **A command is a thing and what is done to it.** `remove` takes away, `duplicate` makes a second, `length` is how long. One thing has one
  word in every command (`track`, `pad`, `slot`), and only `x`, `y` and `z` are letters. The short names inside the program
  stay there: `ui/os/core/arg-words.js` has the words.
- **An argument always has its name.** A value alone is refused with the line as it should be written.
- **A note is written as a row and read as a map.** Rows are short to write. A map has names for a script that changes notes. A command takes both.
- **A choice is given by its name**, a track by its name or its number from 0.

`node tools/spl-one.mjs --write` puts every script, example, template and test into these forms, and `--check` fails if one is not.
Change the language there first, and then nothing is left in the old form.

## Errors

A sentence with the line of the writer's own script: what is wrong, the thing as it was written, and what would work. What would work
comes from the graph of commands (`C.whyNot`, `C.outOfReach`, the choices, `instead` in `ui/os/app/spl.js`). A guess that is not good is worse than none.

## How it runs

The reader (`parse`) gives a tree. The top of a script runs as closures and loops and functions as JavaScript that is made from it. The
two must do the same. An effect is another compiler (`spl-effect.js`), to the machine's own program.

A step is a line, a time round a loop, or the work a function does on a long list, so nothing holds the page for long.
Limits are at the top of `ui/os/core/spl.js`.

## Tools

| Run | Does |
| --- | --- |
| `npm run spl -- fmt FILE --write` | Lays a script out, one way (`spl-fmt.js`) |
| `npm run spl -- lint [FILE]` | Finds what is wrong or left over: `name`, `function`, `arguments`, `use`, `command`, `unused`, `never-runs`, `always`, `two-libraries` (`spl-lint.js`). `# lint: WHY` keeps it quiet for a line |
| `npm run spl -- run FILE` | Runs one. `check`, `asm`, `test` and `lsp` are there too |
| `node tools/spl-made.mjs` | Whether each script still makes what it made. `--write` keeps what it makes now |
| `node tools/spl-survey.mjs` | Counts what is used |

## Tests

| Run | Holds |
| --- | --- |
| `node tools/spl-test.mjs language` | The language, in SPL (`ui/spl/tests/language.test.spl`) |
| `node tests/spl.test.mjs`, `spl-v2`, `spl-lang` | The reader, the compilers, the limits |
| `node tests/spl-fuzz.test.mjs SEED MANY` | Scripts made from the grammar in the manual: laid out, checked, and run three ways that must agree |
| `node tests/spl-commands-fuzz.test.mjs SEED WORD` | Every command, called with what the graph says it takes and with what it does not |
| `node tests/spl-round.test.mjs` | A song written as a script makes that song. `all` for every script that makes one |
| `node tests/spl-lint.test.mjs` | Every script is laid out and has nothing left over |

## Beside it

`song.line text="Am 126 AAaA; acid:a1 a2 a1 c2 a1 e2 b1 xDB"` writes a whole song in a line. It is a command whose
argument is text, as `phrase.put` is, so the language does not change for it: its short forms of notes and rhythms live inside the text
and are read by `ui/os/music/one-line.js` alone. A script uses rows for a few notes, `phrase.put` for a tune, `song.line` for a sketch.
A song made from a line is a song like any other, so *New from song* writes it out as a script.

When a branch with scripts in it is merged, run `node tools/spl-one.mjs --write` and `npm run spl -- fmt ui/spl --write` once.
