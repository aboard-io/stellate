# Tests written in SPL

A test of anything made in SPL is written in SPL, beside what it tests. The same test runs in a terminal, in the Script room, at the console and in a document. The language of tests, with examples, is in the manual: [Tests](../ui/docs/spl-tests.md). This page is for those who work on the repository.

    node tools/spl-test.mjs                every test, on most of the cores, and what no test touches
    node tools/spl-test.mjs theory         a file's, by its name or part of its path
    node tools/spl-test.mjs "a fifth up"   those whose names have these words, or "/a pattern/"
    node tools/spl-test.mjs theory --watch again at each change to a file
    node tools/spl-test.mjs --help         the rest

`node tools/test.mjs "/pattern/"` finds SPL tests by name along with the command tests, and `node tools/test.mjs rack` runs a product's own. With no argument it runs them all, as part of the fast suite, with one row in four of each table of more than 60 (`--some`): every drum, every genre and the like. Each day plays another quarter, and the gate plays every row. While working, run the file you changed: most take about a second.

## Where a test goes

| It is about | It goes in |
| --- | --- |
| A library | `ui/spl/libraries/NAME.test.spl` |
| Every script of a kind: effects, racks, genres, studios | A law in `ui/spl/tests`, once for all of them |
| One effect, rack or genre, and nothing like it | The script itself, below what it makes |
| A command of the song | `ui/spl/tests/commands.test.spl`, or `tests/commands` when it needs the page |
| The reader, the two compilers, the judge and the runner | `tests/spl*.test.mjs`: a language cannot vouch for itself |

A law is a test `for name in scripts("effects")`. It covers a new file from the day it is added. Write by hand what a law cannot know: what a function returns, what it refuses, what a chord is.

## Everything has a test

A whole run ends with a list by kind: how many functions, effects, instruments, racks, genres, studios, lessons and presets a test touches. A function counts when a test runs it, also from inside another. The report names separately those that a test calls by name.

Something new that no test touches makes the run fail. What was missing when the check began is in [spl-untested.json](../tools/spl-untested.json). That list may only get shorter: an entry that has a test now, or that is gone, fails until it is taken out. `node tools/spl-test.mjs --write` takes it out.

## How it works

| Part | File |
| --- | --- |
| `test` and `expect`, read | [spl.js](../ui/os/core/spl.js) |
| Judging, made-up values, making a failure simpler, measuring a sound | [spl-test.js](../ui/os/core/spl-test.js) |
| The empty song, the engine, `scripts`, `sound` and the others, and the command `spl.test` | [app/spl-test.js](../ui/os/app/spl-test.js) |
| The runner, its workers, and what is covered | [spl-test.mjs](../tools/spl-test.mjs), [spl-test-worker.js](../tools/spl-test-worker.js), [spl_coverage.mjs](../tools/spl_coverage.mjs) |
| The names of the tests, for the page | `ui/spl/tests.json`, written by `npm run spl:index` |

A test's body is kept as text until it runs, so a file with tests loads at the same speed as one without. Every case starts from an empty song that no command has touched, and runs the file's own lines again. A case may take 20 million steps. The runner stops a worker whose test takes more than 30 seconds, and goes on with the others.

The engine is kept from one sound to the next, since starting it costs more than most tests. Before each sound it runs until it is silent, 20 seconds at most.

A new way to look at the program is one entry in `natives` in [app/spl-test.js](../ui/os/app/spl-test.js), and a row in the manual's table.
