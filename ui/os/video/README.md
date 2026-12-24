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

## Public API: `S88PixShader`

`pix-shader.js` compiles VSE-88 pixel microcode (`PixProg`, `src/vse88/Pix.h` / `ui/os/core/micro-pix.js`) to exact
32-bit wrapping WGSL (WebGPU) and GLSL ES 3.00 (WebGL2) fragment shaders across all 32 opcodes:

- `toWGSL(prog, opts)` and `toGLSL(prog, opts)`
- `signature(prog, opts)` (stable GPU pipeline cache key)
- `meta(prog)`, `paletteRGBA(prog, ctx)`, `fitBounds(prog, ctx)`, `packUniforms(out, prog, ctx, opts)`

The driver that feeds the song's video to the chip each frame is `driver.js`.

## Public API: `S88Mp4` and `S88Footage`

- `S88Mp4.read(blob)`: an MP4's pictures and their times, for a decoder. It reads the tables and not the film.
- `S88Footage.library()`: the clips of `ui/clips/index.json`. `card(ref)` is one of them, or one of the person's own.
- `S88Footage.film(ref)`: a film. `at(seconds)` is the nearest picture there is, at once; `exact(seconds)` waits for it.
- `add(blob, title)` keeps a person's film in this browser and gives its name, `own:` and what it holds. `mine()` lists them.
- `pack(song)` and `unpack(song)` put a song's own films in its file, and take them out.

## Files

- `mp4.js`
- `footage.js`

- `vse.js`
- `pix-shader.js`
- `driver.js`

Uses: engine, host, music, core, app, doc, library.
