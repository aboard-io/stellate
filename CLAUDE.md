# STELLATE 88: working notes

The spec is docs/STELLATE88.md, the plan docs/ROADMAP.md. docs/ARCHITECTURE.md has the map: the Studio
(`ui/index.html`, `ui/spl-ui.js`) and the machine (`ui/machine.html`, `ui/os/`) are two surfaces over one engine.

## Testing: test less, move faster

Progress comes first. Run the smallest check that can catch the mistake you might
have made, and nothing more.

**While working**, after each change, run only the tests that change can break. This takes seconds:

    node tools/test.mjs "/^spl:/"      # the UI tests whose names match: the page or feature you touched
    node tests/spl.test.mjs            # a unit test file, when the change is in its code
    node tests/browser/run.mjs studio  # the browser tests whose file names match: the Studio, or a real page

- Choose the pattern from the change: the page's tests (`/^design:/`, `/^lo-res:/`), the feature's, the command's.
- Don't run the whole UI suite to "be safe". Don't rerun tests that passed when nothing they cover has changed.
- Don't start a long run while you are still editing: a result from a tree that changed under it means nothing.

**Test small things.** Never run the gate (`node tools/test.mjs gate`, every UI test on every core with both walks,
the type and copy checks, ctest) unless the user asks for it, and don't offer it. stellate88 moves
(`git push origin HEAD:stellate88`, a fast-forward from the working branch) only when the user says so.

**In between**, `node tools/test.mjs` with no argument is the fast suite. It runs every UI test except the walks, split
across the cores, plus the unit tests, in a few minutes. Run it only when the user asks.

The walks (`the command graph, walked`, `the LO-RES walk, by touch`) take minutes each and run only with `WALK=1`, or
when named. Run one only when the user asks. They
write reports, `tests/ui/commands-covered*.json` and `tests/ui/commands.dot` (what was reached, what a missed command
tried last), which git ignores.

`zsh tools/check.sh quick|full` is for the engine and the builds (C++, wasm, fuzzers). The CPU-time tests (s88sound,
s88smarteq, s88smartmix, s88budget) want a quiet machine, so leave them out. A failure of theirs on a shared
or busy machine is the machine, not the change.

## Live DAW tests (Vite + Vitest + Playwright)

Tests under `tests/daw/` boot the live `ui/` app via Vite (with automatic offline COOP/COEP route fallback when loopback is sandboxed) and assert real-browser geometry, interactions, surfaces, and audio:

    npm run dev                # start Vite dev server for ui/ (with COOP/COEP headers)
    npm run test:daw           # run all 4 live DAW layers
    npm run test:daw:layout    # Layer 1: alignment, borders, EQ/COF/piano bounds, idle LFOs
    npm run test:daw:interact  # Layer 2: Note Editor + REPL + drag handles + FX + SYS browser
    npm run test:daw:surfaces  # Layer 3: MODULES, SCORE, CPU, Scala, BUSES, multi-viewport sweep
    npm run test:daw:audio     # Layer 4: command graph, genre score, 24 songs, WASM audio checks
