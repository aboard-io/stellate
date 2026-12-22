# DMAOS: the STELLATE 88's system software

The Studio (`ui/index.html`) uses the lower half: host, music and doc, with SPL and the tables from core. Its own screens are SPL
([Architecture](../../docs/ARCHITECTURE.md)).

Everything the full machine (`ui/machine.html`) does above the sound engine and the video chip: the song as a document, the commands, the
pages, and the surfaces that show them. It is plain JavaScript loaded by `<script>` with no build step, in the browser,
in the plugin's web view, in the native machine (QuickJS on CPU A) and headless in node.

It is organised as **packages**. A package is a folder with a `README.md`. Each one exports a few `window.S88*` globals,
and those are its whole public API. It may use only the packages it names. `packages.json` is the map, and
`tools/os_packages.mjs` keeps the map true (see [The rules](#the-rules)).

## The layers

```
 surfaces     shell ── lores ── hires          (draw, take input; each puts in a host)
                 \        \      |
 retro kit        toolkit (G, K, Text)         (vector graphics, immediate-mode widgets)
                          |
 the core     app ── core ── doc ── music      (the song, the commands, the pages' logic: no drawing)
                          |
 services     host                             (what the core asks of a surface)
 chips        video (S88Vse)   engine (S88)    (the VSE-88, the sound engine)
```

| package | folder | exports | uses | what it is |
|---|---|---|---|---|
| engine | `ui/` | `S88`, `S88Boot`, `S88Web` | nothing | The sound engine's interface (`bridge.js`, one command function), its tables (`model.js`), the browser's WebAssembly backend (`web-backend.js`). It stays in `ui/`, where the plugin, the native machine and the web build look for it. |
| [host](host/README.md) | `host/` | `S88Host` | nothing | What the core asks of the surface: say, confirm, prompt, the clock, files in and out. |
| [music](music/README.md) | `music/` | `S88Chords` | engine | Music theory: chords, degrees, spellings, what comes next. |
| [doc](doc/README.md) | `doc/` | `S88Ops`, `S88Schema`, `S88Doc`, `S88Edits`, `S88Names`, `S88Fold` | engine, music | The song as a document: its schema, its ops, undo. |
| composer | `ui/` | (adds `S88.band`) | engine, doc | The Stellate band composer, `stellate.js`. It is optional: a build without it still starts. |
| library | `ui/` | `S88Library` | nothing | Every sound, kit, effect and phrase in one index, by the name it has or one it had, `library.js` (docs/PRESET-LIBRARY.md). |
| [core](core/README.md) | `core/` | `S88C`, `S88App`, `S88State`, `S88D`, `S88Transport`, `S88PNG`, `S88Inst`, `S88L` | engine, host, music, doc, library | The command registry, the screen's state, tables, the transport, files. |
| [app](app/README.md) | `app/` | (on `S88App`) | the core | Each page's logic and commands, with no drawing. |
| [video](video/README.md) | `video/` | `S88Vse` | engine | The VSE-88 video chip's interface. |
| [toolkit](toolkit/README.md) | `toolkit/` | `S88G`, `S88K`, `S88Text` | engine, host, music, core | The retro surfaces' graphics and widgets. |
| [hires](hires/README.md) | `hires/` | `S88V`, `S88BootScreen` | all of the above | HI-RES, the desktop surface, with its pages. |
| [lores](lores/README.md) | `lores/` | (on `S88V.lo`) | all of the above, and hires | LO-RES, the phone surface. |
| [shell](shell/README.md) | `shell/` | nothing | everything | The frame that starts and runs the machine. Loaded last. |

## How a surface works

A surface (HI-RES, LO-RES, the accessible one to come, or a phone's native app) needs only the core and the host:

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

`C.all()` lists the commands, and each one's `scope` is its page. `tests/core.test.mjs` does exactly this with no screen
at all.

## The rules

`node tools/os_packages.mjs --check` enforces these. It runs in both of `tools/check.sh`'s tiers, and the UI tests run it
too.

1. Every `.js` file under `ui/os` belongs to exactly one package in `packages.json`.
2. The manifest is the one list of files and their order. `ui/machine.html`, the native machine (`CpuA.cpp`), the UI tests
   and `tools/build_pwa.mjs` all read it, and an `optional` package is one a build may go without. `phone` names the few
   files a phone studio opens with. The engine is `bootstrap`: the page loads it first, choosing its backend.
3. A package uses only itself and the packages it names in `uses`, and those load before it. A package calls up to no
   package above it. Where a lower layer must reach a higher one, it offers a hook and the higher one fills it (see
   `S88Edits.keyRemap`, `S88Web.budgetRaw`, `S88Host`).
4. `exports` lists exactly the `window.S88*` globals the package defines. No two packages define the same one.
   `X = X || {}` adds to a global; it does not define it.
5. Every package's `README.md` describes each of its exports.
6. The core (host, music, doc, core, app) names no toolkit, no drawing, no screen and no DOM. `tests/core.test.mjs`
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

  Widgets name commands. They never edit the song themselves.
- **Every change to the song is ops** through `S88Doc.dispatch`, so it is undoable, checked against the schema, and sent
  to the engine as values.
- **Words** to the person are plain and short. See the copy lint, `tools/check_copy.js`.
- **Types**: `ui/types/*.d.ts` hold the public shapes. `tsconfig.json` checks the core strictly; `tsconfig.ui.json`
  checks the rest against a baseline. See `npm run typecheck`.

## Adding things

- **A command** goes in its page's file in `app/` (or, until that page moves, beside its drawing in `hires/pages/`).
  - If its value is not a place in the song, declare `get` and `opts` or `range`, so every surface can describe it.
  - LO-RES needs a way in for it, or a reason in `lores/lo-parity.js`.
- **A page** needs:
  - its logic and commands in `app/<page>.js`
  - its HI-RES drawing in `hires/pages/v-<page>.js` (`V.add`)
  - its LO-RES card in `lores/lo-<page>.js` (`LO.add`)

  Add each file to `packages.json`.
- **A package** needs:
  - a folder and a `README.md`
  - an entry in `packages.json`, in load order, with `exports` and `uses`
  - a run of `--check`
- **A surface** needs:
  - a package above the core
  - its host put in (`S88Host.use`)
  - pages drawn from `C.describe` and worked with `C.act`

## Moving to the core (in progress)

Commands that still sit beside their drawing in `hires/pages` and `lores` are moving to `app/` a page at a time
(spec 48 has the measure). When a page moves:
- its commands declare `get`, `opts` and `range`
- LO-RES's copies (`LO.opts`, `LO.gets`) go
- `tests/core.test.mjs` works the page by name
