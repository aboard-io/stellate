# Stellate 88 Modules & Libraries (`MODULES.md`)

Stellate 88 is licensed **GPL-3.0-or-later** (downstream of JUCE). Every reusable subsystem is organized into three layers:

1. **Standalone zero-build JS libraries** under [`ui/lib/`](ui/lib/index.html) (also exported from `package.json`).
2. **Internal headless OS packages** under [`ui/os/`](ui/os/README.md) (checked by `tools/os_packages.mjs`).
3. **Composable JUCE-free C++17 static libraries** in [`CMakeLists.txt`](CMakeLists.txt).

---

## 1. Standalone JavaScript Libraries (`ui/lib/`)

Open [`ui/lib/index.html`](ui/lib/index.html) for the live portal hub. Every library ships `index.mjs`, `index.d.ts`, `README.md`, and a standalone `demo.html`.

| Export | Directory | Environment | Contents | Key Files |
| --- | --- | --- | --- | --- |
| `stellate88/surface` | `ui/lib/surface/` | Browser + Node math | `ZoomStage`, `holdRect`, `zoomAtPoint`, `flyTrajectory`, `createWheelClassifier`, `isVisible`, `fitScaledBox`, `packStrips`, `packFolder`, `buildTree` | `camera.js`, `layout.js`, `stage.mjs`, `surface.css` |
| `stellate88/plain` | `ui/lib/plain/` | Browser DOM | `knob`, `fader`, `slider`, `choice`, `menu`, `control`, `modules`, `HUES`, `Icons` (445 SVG icons), light/dark CSS tokens | `theme.css` + `ui/kit/{plain,controls,icons,iconsvg}.js` |
| `stellate88/audio-visuals` | `ui/lib/audio-visuals/` | Browser DOM / SVG | `FxMeasure`, `FxPictures`, `Sketch`, `drawEffectPicture`, `compileSketchPage` | `ui/kit/{fx-measure,fx-pictures,sketch-paper}.js` |
| `stellate88/music` | `ui/lib/music/` | Browser + Node 24 | `Chords`, `Phrase`, `Counterpoint`, `Harmony`, `Bass`, `Drums`, `Rhythm`, `Abc`, `Automata` | `ui/os/music/*.js` |
| `stellate88/ops` | `ui/lib/ops/` | Browser + Node 24 | `createDocumentStore`, `apply`, `invert`, `diff`, `set`, `splice`, `insert`, `remove`, `move` | `store.mjs` + `ui/os/doc/ops.js` |

### Zero-build consumption patterns

- **In a browser:** serve `ui/` and load `<script type="module">` pointing at `./lib/<name>/index.mjs`.
- **In Node 24:** `import { flyTrajectory, packStrips } from './ui/lib/surface/index.mjs';` (no bundler or transpiler required).
- **Classic `<script>` compatibility:** `ui/lib/surface/camera.js` and `ui/lib/surface/layout.js` also publish `globalThis.S88SurfaceCore` and `globalThis.S88SurfaceLayout`, which Stellate's own `ui/surface.js` and `ui/surface-folders.js` dogfood directly.

---

## 2. Internal OS Package DAG (`ui/os/`)

Managed by [`ui/os/packages.json`](ui/os/packages.json) and enforced by `node tools/os_packages.mjs --check`:

```text
engine (model.js, midi-io.js, web-backend.js, bridge.js)
  ├── host   (host.js, browser.js, mkv.js, encoder.js)
  ├── music  (theory, phrase, counterpoint, harmony, bassline, drums, rhythm, abc, automata)
  │     └── doc (ops, names, fold, limits, schema, edits, clips, store, song-spl, midi-file, musicxml)
  │           └── composer (optional: stellate.js, generators/*, genre-spl.js)
  ├── library (library.js)
  └── core (commands, state, transport, micro*, spl*, racks*, png)
        └── app (command implementations; zero DOM)
```

---

## 3. Composable C++17 Static Libraries (`CMakeLists.txt`)

All five targets compile with **zero JUCE dependency** (`-DS88_PLUGINS=OFF`) and `-ffp-contract=off` for deterministic output:

```text
s88_musl_math (MIT, third_party/musl-math/)
  └── s88_dsp_core (Json, Eq, Filter, FilterLib, Bbd, Reverb, Antialias, Converter, Glottis, FmVoice)
        └── s88_micro (Micro.cpp, MicroFrame.cpp — SPL DSP-88 VM)
              └── s88_engine (full DAW/synthesis/speech engine)

vse88 / alias s88_vse (src/vse88/ — standalone fantasy video chip)
```

### Example downstream CMake usage

```cmake
add_subdirectory(stellate88)

# Just the fantasy video chip:
target_link_libraries(my_visual_app PRIVATE s88_vse)

# Just filters, EQ, reverb, BBD, JSON, Glottis, FM voice:
target_link_libraries(my_dsp_app PRIVATE s88_dsp_core)

# Embed the SPL DSP-88 bytecode VM:
target_link_libraries(my_micro_fx PRIVATE s88_micro)
```

---

## 4. Note on Remaining Coupled Areas

The physical modeling voices (`Piano.cpp`, `Guitar.cpp`, `Brass.cpp`, `Bowed.cpp`, `Reed.cpp`, `Drone.cpp`, etc.) still include `Model.h`/`Engine.h` for preset/table definitions and currently live inside `s88_engine` rather than separate per-instrument libraries. See [`docs/THIRD-PARTY-AUDIT.md`](docs/THIRD-PARTY-AUDIT.md) for where vendored third-party libraries can shrink engine maintenance further.
