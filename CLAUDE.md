# STELLATE 88: working notes

**Rehearse with the page closed.** For /rehearsal, beginner journeys and command usability, read [the rehearsal skill](ui/lib/command-graph/skills/rehearsal/SKILL.md). Start with `node tools/rehearse.mjs`. Use the real map in Node, never screenshots or browser automation in the rehearsal loop. If something cannot be discovered or checked, extend the map and replay. Reserve separate rendering tests for actual presentation questions.

The spec is docs/STELLATE88.md, the plan docs/ROADMAP.md. docs/ARCHITECTURE.md has the map: the page
(`ui/index.html`: `ui/surface*.js`, `ui/daw*.js`, `ui/room*.js`) is the one interface. `ui/os/` holds the song's commands, which draw nothing: a script runs
them in `ui/script.html` in the browser, and in `tests/headless.js` in node. docs/PRODUCTS.md says which product a file is in.

## Testing: test less, move faster

Progress comes first. Run the smallest check that can catch the mistake you might
have made, and nothing more.

**While working**, after each change, run only the tests that change can break. This takes seconds:

    node tools/test.mjs "/^spl:/"      # the command tests (tests/commands) whose names match
    node tools/test.mjs rack           # one product's tests, by its name in products/products.json
    node tests/spl.test.mjs            # a unit test file, when the change is in its code
    node tests/browser/run.mjs plane   # the browser tests whose file names match

- Choose the pattern from the change: the feature's tests (`/^design:/`), the command's, the product's.
- Don't run every test to "be safe". Don't rerun tests that passed when nothing they cover has changed.
- Don't start a long run while you are still editing: a result from a tree that changed under it means nothing.

**Test small things.** Never run the gate (`node tools/test.mjs gate`, every command and unit test, the type and
copy checks, ctest) unless the user asks for it, and don't offer it. stellate88 moves
(`git push origin HEAD:stellate88`, a fast-forward from the working branch) only when the user says so.

**In between**, `node tools/test.mjs` with no argument is the fast suite. It runs every command test, split across
the cores, plus the unit tests, in a few minutes. Run it only when the user asks. It leaves out the long ones (30 s or
more in `tools/checks.tsv`), which the gate runs, and takes a quarter of the slow ones (8 to 30 s) and of the longest
tables of sounds and songs: another quarter each day.

**Don't test every instrument** unless the change reaches every instrument. Most long tests play them all, or turn every
control and listen. When one instrument changes, run its own test file, or the long one for it alone
(`ONLY=` or a name after the file: the head of each test says). When the engine changes, compare all the sounds:
`ctest --test-dir build/engine -j 12 -R s88golden`.

`zsh tools/check.sh quick|full` is for the engine and the builds (C++, wasm, fuzzers). The CPU-time tests (s88sound,
s88smarteq, s88smartmix, s88budget) want a quiet machine, so leave them out. A failure of theirs on a shared
or busy machine is the machine, not the change.

## Live audio test (Vite + Vitest)

    npm run dev                # serve ui/ with Vite (with COOP/COEP headers)
    npm run test:daw           # tests/daw/audio-engine.test.mjs: the command graph, a genre's score, 24 songs, the WASM engine

## Commands: keep the map in step

Everything Stellate can do is a command in `ui/os/app`. Read docs/GRAPH.md before adding or changing one.

- Change the command first, then the page. A page changes the song with `C.exec`, never by writing to it.
- Look for a command that does nearly the same, and widen it, before adding one.
- After adding, renaming or changing a command: `npm run -s spl:index`, then search docs, ui and tests for the old name.
- While you work: `node tools/test.mjs graph op,env` (the families you changed, a few seconds).
- Before saying that such work is done: `node tools/test.mjs graph`, once, at the end (under a minute, and it includes `tests/graph.test.mjs`).
- Never raise a count in tools/graph_exceptions.json or tools/graph_doors.json, or add a name to tools/graph_reads.json, to get green. What acts is a command; only what answers is named there.
- A command that reaches outside (a sound, a file, a wait) says so in `outside`, and says it was done only when it was.
- What must hold for every command is a rule in `tests/rules`, not a test of one.
- Never edit ui/lib/command-graph, ui/lib/atlas or ui/os/core/command-graph.js. Mend the library in its own repository, then run tools/atlas-vendor.mjs.
