# hires: HI-RES, the desktop surface

The canvas desktop at 1024 x 640: the start-up screen, what every page shares, and the pages, drawn with the toolkit.

## Public API

- **`S88V`**: what every page shares. It reads through to `S88App`.
  - The page registry: `add`, `pages`, `page`, `go`.
  - The song's helpers: `patch`, `pattern`, `tr`, `playingScene` ...
  - The screen's state: `U`.
  - Each page's own namespace: `V.vid`, `V.channel`, `V.lo` (LO-RES's).
- **`S88BootScreen`**: the start-up screen: its log, the memory test, and the logotype (`mode`, `setMode`, `showing`,
  `settled`, `draw`).

## The pages

`pages/v-<page>.js`: each calls `V.add({key, name, icon, tip, draw})` and draws with `S88K`. Pages whose commands have
not moved to `app/` yet define them here too (the root README says how they move). `vid.js` is the VSE-88's driver,
`channel.js` is BLOCKS, `words.js` is the lyrics, `budget.js` is the memory budget, and `cube.js` is RESAMPLE TO CUBE.

## Files

`packages.json` lists every file, in the order they load. The first line of each says what it is.

The pages are in `pages/`, one `v-<page>.js` each, with a page's larger panels beside it (`v-paint-*.js`). Four have no tab of their own: `v-zones.js`, `v-looper.js` and `v-place.js` open from a button by the keyboard or in MIX, and `v-fm.js` is drawn inside SOUND. `spl-editor.js` joins the script being written to the text field on both displays.

Uses: engine, composer, host, music, doc, core, app, video, toolkit.
