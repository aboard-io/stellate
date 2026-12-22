# video: the video chip's interface

`S88Vse`: every call to the VSE-88 video chip by name, in plain values: numbers, strings, and byte arrays. Behind it is
a backend: here, the chip's own WebAssembly module (`ui/vse88.js`). `vse.js` is the only code that knows the module's
functions (`_vse_*`) or its memory. A port hands in its own backend with `S88Vse.use(backend)`. The protocol is written
at the head of `vse.js`, and spec 43.17 explains it.

## Public API: `S88Vse`

- Loading: `load()`, `ready()`, `state`, `why`, `use(backend)`, `backend()`, `useFactory(f)`, `wasmBinary`.
- Running:
  - `start(fps, wide)`
  - `set(ch, param, v)` and `master(param, v)`; the parameters by number are `P` and `MS`
  - `text`, `title`, `crawl`, `cart`, `clip`, `pitch`
  - `noteOn`, `noteOff`, `allOff`
  - `tick()`
- Reading: `stats()`, `opacity`, `note`, `checksum`, `rgba(copy)`, and the wipes (`wipeCount`, `wipeName`, `wipeFamily`,
  `familyName`, `wipeIcon`).

The driver that feeds the song's video to the chip each frame is `driver.js`.

## Files

- `vse.js`
- `driver.js`

Uses: engine, host, music, core, app, doc, library.
