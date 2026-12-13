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

- `spl-editor.js` connects the active SPL draft and its diagnostics to the text field on both displays.
- `boot.js`
- `screen.js`
- `words.js`
- `budget.js`
- `pages/v-arrange.js`
- `pages/v-chords.js`
- `pages/v-notes.js`
- `pages/v-sound.js`
- `pages/v-table.js`
- `pages/v-driver.js`
- `pages/v-mod.js`
- `pages/v-sample.js`
- `pages/v-audio.js`
- `pages/v-memory.js`
- `pages/v-zones.js`: KEY ZONES, the keyboard split and layered across tracks (no tab: ZONES by the keyboard)
- `pages/v-looper.js`: THE LOOPER, four loops from the input (no tab: the loop button by the keyboard)
- `pages/v-place.js`: PLACE, where each track sits around the listener (no tab: PLACE in MIX's header)
- `cube.js`
- `pages/v-voice.js`
- `pages/v-desk.js`
- `pages/v-mix.js`
- `pages/v-perform.js`
- `pages/v-band.js`
- `pages/v-files.js`
- `pages/v-design.js`
- `pages/v-design-genre.js`
- `vid.js`
- `channel.js`
- `pages/v-paint.js`
- `pages/v-vid.js`
- `course-card.js`: a course's card over any page, both screens, and its marks on the notes

Uses: engine, composer, host, music, doc, core, app, video, toolkit.
