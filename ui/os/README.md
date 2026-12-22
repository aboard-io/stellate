# The song's commands

Everything between the Studio's screens and the sound engine: the song as a document, the commands that change it, and
the logic behind them. It draws nothing. It is plain JavaScript loaded by `<script>` with no build step.

- The Studio (`ui/index.html`) loads the lower half on its own page: host, music and doc, with SPL and the tables from
  core. Its screens are SPL ([Architecture](../../docs/ARCHITECTURE.md)).
- All of it runs in a hidden page of the same site, `ui/script.html`, opened by [kernel.js](../kernel.js). Scripts,
  lessons, loops and picture scripts run there, on a song of their own.
- All of it runs in node, for the tests and the tools (`tests/headless.js`).

It is organized as **packages**. A package is a folder with a `README.md`. Each one exports a few `window.S88*` globals,
and those are its whole public API. It may use only the packages it names. `packages.json` is the map, and
`tools/os_packages.mjs` keeps the map true (see [The rules](#the-rules)).

## The layers

```
 the core     app ── core ── doc ── music      (the song, the commands, their logic: no drawing)
                          |
 services     host                             (what the core asks of the page that uses it)
 chips        video (S88Vse)   engine (S88)    (the video chip, the sound engine)
```

| package | folder | exports | uses | what it is |
|---|---|---|---|---|
| engine | `ui/` | `S88`, `S88Boot`, `S88Web` | nothing | The sound engine's interface (`bridge.js`, one command function), its tables (`model.js`), the browser's WebAssembly backend (`web-backend.js`). It stays in `ui/`, where the plugin and the web build look for it. |
| [host](host/README.md) | `host/` | `S88Host` | nothing | What the core asks of the page that uses it: say, confirm, prompt, the clock, files in and out. |
| [music](music/README.md) | `music/` | `S88Chords` | engine | Music theory: chords, degrees, spellings, what comes next. |
| [doc](doc/README.md) | `doc/` | `S88Ops`, `S88Schema`, `S88Doc`, `S88Edits`, `S88Names`, `S88Fold` | engine, music | The song as a document: its schema, its ops, undo. |
| composer | `ui/` | (adds `S88.band`) | engine, doc | The Stellate band composer, `stellate.js`. It is optional: a build without it still starts. |
| library | `ui/` | `S88Library` | nothing | Every sound, kit, effect and phrase in one index, by the name it has or one it had, `library.js` (docs/PRESET-LIBRARY.md). |
| [core](core/README.md) | `core/` | `S88C`, `S88App`, `S88State`, `S88D`, `S88Transport`, `S88PNG`, `S88Inst`, `S88L` | engine, host, music, doc, library | The command registry, what is in front, tables, the transport, files. |
| [app](app/README.md) | `app/` | (on `S88App`) | the core | The commands, by subject, and their logic. No drawing. |
| [video](video/README.md) | `video/` | `S88Vse` | engine | The video chip's interface, and the driver that plays a song's video into it. |

## How a page uses it

A page needs only the core and the host. [lesson-room.js](../lesson-room.js) and [loop-studio.js](../loop-studio.js) do
this with the hidden page's window:

```js
const C = window.S88C, Host = window.S88Host;
Host.use({ say: text => banner(text), confirm: (q, yes) => askYesNo(q.title, q.text, yes) });  // its own services
const d = C.describe('chord.q', { p: 0, i: 0 });  // {kind: 'choice', label: 'QUALITY', opts: [...], value, text, enabled, why}
C.act('chord.q', { p: 0, i: 0 }, 4);              // the 5th choice: one undo step, sent to the engine
C.act('edit.undo');
```

`C.describe` gives every command as data:
- `kind`: action, toggle, number, choice, text, or ask
- its label, tip, keys and icon
- the value now, and how it reads
- its range or its choices
- whether it is enabled, and why not in words when it is not

`C.all()` lists the commands, and each one's `scope` is its subject. `tests/core.test.mjs` does exactly this with no screen
at all.

## The rules

`node tools/os_packages.mjs --check` enforces these. `tools/check.sh` runs it.

1. Every `.js` file under `ui/os` belongs to exactly one package in `packages.json`.
2. The manifest is the one list of files and their order. `ui/script.html`, `tests/headless.js` and the tools read it. An
   `optional` package is one a build may go without. The engine is `bootstrap`: the page loads it first.
3. A package uses only itself and the packages it names in `uses`, and those load before it. A package calls up to no
   package above it. Where a lower layer must reach a higher one, it offers a hook and the higher one fills it (see
   `S88Edits.keyRemap`, `S88Web.budgetRaw`, `S88Host`).
4. `exports` lists exactly the `window.S88*` globals the package defines. No two packages define the same one.
   `X = X || {}` adds to a global; it does not define it.
5. Every package's `README.md` describes each of its exports.
6. The core (host, music, doc, core, app) names no drawing, no screen and no DOM. `tests/core.test.mjs`
   loads it alone and checks this.

## Conventions

- A file is an IIFE, `'use strict'`. It starts with a comment that says what it is (and its spec section in
  `docs/STELLATE88.md`) and which global it defines. Its imports are `const X = window.S88X` at the top.
- **Every action is a command** (`C.defs(scope, [...])`) with:
  - an `id`
  - `args` (a schema)
  - `label`, `tip` (80 characters at most) and `icon`, or a `noIcon` reason
  - `run` returning ops, or `value` (a place in the song)
  - its needs as data (`requires`) and its effects (`writes`)

  A control names a command. It never edits the song itself.
- **Every change to the song is ops** through `S88Doc.dispatch`, so it is undoable, checked against the schema, and sent
  to the engine as values.
- **Words** to the person are plain and short. See the copy lint, `tools/check_copy.js`.
- **Types**: `ui/types/*.d.ts` hold the public shapes. `tsconfig.json` checks the core strictly; `tsconfig.ui.json`
  checks the rest against a baseline. See `npm run typecheck`.

## Adding things

- **A command** goes in its subject's file in `app/`. If its value is not a place in the song, declare `get` and `opts`
  or `range`, so `C.describe` is whole.
- **A file** is added to `packages.json`, in load order.
- **A package** needs:
  - a folder and a `README.md`
  - an entry in `packages.json`, in load order, with `exports` and `uses`
  - a run of `--check`
- **A page of the Studio** is SPL or a file in `ui/`, not here. It works the commands with `C.describe` and `C.act`.
