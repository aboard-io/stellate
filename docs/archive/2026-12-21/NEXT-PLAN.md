# Stellate 88 — Master Plan: Next Generation

A structured architecture and product plan to make Stellate 88 more cohesive, visually refined, musically boundless, and extensible by both humans and LLMs—while keeping its fast, offline, retro-workstation soul.

```mermaid
flowchart LR
  T1["1. Visuals, Look & UX Polish"] --> T2["2. ABC Notation (abc2svg + SDL3)"]
  T1 --> T6["6. LLM-Native SPL Platform"]
  T3["3. Borrow, Platform & Scalability"] --> T2
  T3 --> T5["5. 100 Hz PlayerNet & Neural-DDSP"]
  T3 --> T4["4. Universal Instrument (GM + Surreal Synth)"]
  T5 --> T4
  T4 --> T6
  T5 --> T6
  T6 --> T7["7. Studios v2 & Creative Workflow"]
```

---

## Guiding Principles

1. **Keep the classic "fake" sounds—and add Neural-DDSP alongside them.** Every retro/synthetic voice (`OSC`, `FM`, `TABLE`, `PD`, `FM6`, `FM4`, `CHIP`, `KLATT`, `TUBE`, `FOF`, `CUBE`, drum synths) stays intact, proud, and first-class. Physical modeling (`BUILT`) and lightweight 100 Hz Neural-DDSP (`PlayerNet`) expand the palette wherever they add realism, expression, or surreal hybrid synthesis—never erasing the classic machine.
2. **Stop reinventing commodity infrastructure (open platform).** Freely borrow best-in-class open libraries (`abc2svg` + SMuFL, ThorVG, Phosphor Duotone, Signalsmith Stretch, pffft, libebur128, eSpeak-NG) and spend engineering effort on what makes Stellate unique.
3. **Clean, modular code & proper SPL language infrastructure.** Build real modular compiler infrastructure for SPL (Lexer → AST with spans → Type/Unit/Domain Checker → Compiler → Verifier) and clean module boundaries across C++, JS, and Python so both humans and LLMs can extend Stellate reliably.
4. **Preserve the retro-workstation ethos & ear-first validation.** Fast startup, offline-first, deterministic, zero-latency live playability, ROM-card asset packs, Floppy PNG cartridges, and real listening checks ([FIRST-PLAY.md](../../../docs/FIRST-PLAY.md)).

---

## Track 1: Visual Craft, Two Looks & Immediate UX Polish

**Goal:** Make both `PIXEL` and `SMOOTH` feel museum-grade, fix the demo-song drift, and close the UI gaps left by the Dec 15 physical-modeling merges.

### 1.1 Fix `LOOK = SMOOTH` (Icons, Color, Typography)
- **Upgrade [`G.vec`](../../../ui/os/toolkit/gfx.js#L424-L435) beyond 2 colors:** Today [`iconsvg.js`](../../../ui/os/toolkit/iconsvg.js#L1-L7) only allows `ink` + 1 flat accent, stripping out the rich 3-tone shading (`G.MAT` highlight/face/shade) that makes the pixel icons charming. Extend `G.vec` to support full palette material slots (`ink`, `fill`, `hi`, `shade`, `acc1`, `acc2`) + clean layer fills.
- **Replace ~300 generic UI chrome icons with Phosphor Duotone (MIT):** Play/stop, folders, arrows, undo/redo, lock, sliders, zoom, copy, search, gear, etc. Map them cleanly into `tools/icons/` so optical weight and geometry are consistent across the whole OS.
- **Curate ~80–100 bespoke music/synth/effect SVGs with full Stellate color:** Re-author the domain-specific icons (operators, effects, modular jacks, drums, studio emblems) using the upgraded multi-color `G.vec` material palette (brass, wood, phosphor green, cobalt, coral).
- **Real condensed sans typography:** Bundle a clean condensed SIL OFL font (e.g., **Barlow Condensed** or **Inter Tight**) for `SMOOTH` and remove the horizontal-squish `g.fillText(..., maxWidth)` distortion in [`gfx.js`](../../../ui/os/toolkit/gfx.js#L377-L380).

### 1.2 Elevate `LOOK = PIXEL` (Smart AA, Bitmap Type, Complete Icon Coverage)
- **Selective intelligent antialiasing:** Keep chassis chrome, bevels, borders, icons, and pixel text 100% razor-sharp on the pixel grid, while permitting **antialiased / alpha-blended phosphor traces inside dark `well` displays** (waveforms, filter curves, scopes, effect pictures, 3D cubes).
- **Crisp bitmap text on Web in `PIXEL` mode:** Eliminate the mismatch between 1-bit Bresenham lines and blurry fractional-scale browser font AA by rendering bitmap glyphs (matching [`Fonts88Data.inc`](../../../src/machine/Fonts88Data.inc)) or snapping `PIXEL` font scale cleanly; upgrade the cramped 8px `small` face (`cap: 5`) to a sharper 9–10px pixel face.
- **Single icon manifest & completeness gate:** Unify `iconpack.js` and `ICONS` in [`icons.js`](../../../ui/os/toolkit/icons.js#L978-L1007) so missing sizes (`12`, `16`, `24`, `32`) fail the icon build rather than silently falling back to mismatched sizes or empty boxes.

### 1.3 Close Immediate Dec 15 UX Gaps & Demo Songs
- **Resolve demo-song drift (`tools/make_songs.js` / `tools/check_songs.js`):** Reconcile the checked-in demo songs so `check_songs.js` and `s88songs` pass cleanly.
- **Remove dead ADSR/VEL controls on `PIANO` cards:** [`Synth.cpp`](../../../src/stellate88/Synth.cpp#L919-L924) ignores `op.env` and `op.vel` for `OP_PIANO` (`ownsEnvelope`), yet [`v-sound.js`](../../../ui/os/hires/pages/v-sound.js#L516) still draws a draggable ADSR box. Replace it with an honest `PIANO` control view (e.g., `HAMMER × STRIKE` pad + pedal/damper state).
- **Musical modulation labels for all `M.KINDS`:** Update [`A.destLabel`](../../../ui/os/app/mod.js#L203-L211) to resolve `TABLE X/Y/Z`, `DAMP`, `SNAP`, `CONS`, `BREATH`, `SUB` through `M.kindFields(op)` so `MOD` and `NOTES` lanes show `BREATH`, `LIP`, `SLIDE`, `MUTE`, `HAMMER`, `LID`, `GROWL` instead of raw table axes.
- **Honest thumbnails & manual docs:** Give `PIANO`, `WIND`, `BRASS`, and `BUILT` real visuals in [`D.soundArt`](../../../ui/os/core/defs.js#L182-L189) and document them in [`ui/manual/sound.json`](../../../ui/manual/sound.json).
- **Organize the 22-kind picker without hiding classic sounds:** Group operator kinds cleanly by family (`CLASSIC SYNTH`, `SAMPLER & GRANULAR`, `PHYSICAL & BUILT`, `VOICE & DRUMS`) so both classic "fake" synthesis and physical/neural models are one click away.
- **Burn down the last HIG breaches:** Finish the remaining baseline breaches (`colour 31, text 63, height 22, font 5, offset 2`) and remaining effect pictures (sends A/B/C, `FILTER` band/high, `TRANCE GATE`).

---

## Track 2: Real Music Notation via ABC + `abc2svg` (Web & SDL3)

**Goal:** Replace inconsistent hand-drawn notation with one real engraving engine shared across every host.

- **Single engraving pipeline (`pattern ↔ ABC → abc2svg`):**
  - Integrate **`abc2svg`** (LGPL/GPL, compatible with Stellate's `GPL-3.0-or-later`; or **`abcjs`** MIT if permissive licensing is preferred) with **Leland / Bravura** SMuFL glyphs (SIL OFL).
  - Build a clean bidirectional bridge `ui/os/music/abc.js`:
    - Serializes any Stellate pattern (or multi-track slice, key, meter, chords, lyrics `w:`, ties, triplets, swing) into canonical ABC 2.2 with deterministic note-index tags.
    - Maps clicks/drags on engraved SVG note elements (using `abc2svg`'s source-offset metadata) straight into Stellate's existing undoable commands (`note.add`, `note.remove`, `note.move`, `note.len`).
    - Syncs live playhead highlighting across bars without re-engraving per frame (re-engrave only on document edits, cache rendered SVG/surface).
- **Render identically in native SDL3:**
  - Because [`src/machine/main.cpp`](../../../src/machine/main.cpp) already runs QuickJS (`CpuA.cpp`), `abc2svg` executes identically in Browser, WebView, and native SDL3.
  - Embed **ThorVG** (MIT, C++) in the native host to rasterize the `abc2svg` SVG cleanly into an SDL3 texture / `Vdp88` surface at full HiDPI resolution—zero duplicate engraving code.
- **Unified Score views:** Wire a **Grid ↔ Staff** toggle into `NOTES`, `FUX`, `MELODY`, `CHORDS` (`VOICES`), and repertoire studies.

---

## Track 3: Borrowed Foundations, Platform Convergence & Scalability

**Goal:** Cut maintenance drag, shrink core WASM, and keep the codebase fast to build and test as content grows.

### 3.1 Borrow Proven Audio/Graphics Libraries
| Capability | Library | License | Replaces / Unlocks |
|---|---|---|---|
| Native 2D vector + SVG | **ThorVG** | MIT | Unifies `SMOOTH` rendering & `abc2svg` in SDL3 |
| Time-stretch & pitch-shift | **Signalsmith Stretch** | MIT | Replaces custom WSOLA (`SPECTRA`, `AUDIO`, `DJ` keylock) |
| Fast SIMD FFT | **pffft** or **KissFFT** | BSD | Consolidates duplicate FFTs across `Tables`, `Chip`, `Glottis`, `Kinds` |
| Loudness / true peak | **libebur128** | MIT | Broadcast-accurate master meter |
| Multi-language G2P | **eSpeak-NG** data or tiny FST | GPL / MIT | Upgrades 1976 NRL rules in [`Words.cpp`](../../../src/stellate88/Words.cpp#L151) |

### 3.2 Platform & Code Architecture
- **Thin 2D Display List:** Standardize rendering behind a minimal command list (`Rect`, `Path`, `Text`, `Image`, `Svg`, `Clip`, `Well`) executed by Canvas2D on Web/WebView and **SDL3 + ThorVG** natively.
- **Route heavy live SPL previews to WASM DSP:** Run expensive effects (`vinyl.spl` at 1,203 cycles/sample) in the WASM AudioWorklet rather than the JS interpreter to eliminate live knob-sweep gaps.
- **Migrate `ui/os/` to native ES Modules:** Supported natively by browsers, WKWebView, Node, and QuickJS—no bundler needed, eliminates `window.S88*` globals and `packages.json` order fragility, and lets `tsc` check real types directly.
- **Single-source-of-truth schema codegen:** Generate `ui/model.js`, `schema.js`, `A.destLabel` metadata, and C++ enums from one manifest (extending `tools/instructions.mjs`).
- **Incremental build DAG (`tools/build.mjs`):** Replace manual regeneration steps (`spl:index`, `presets.js`, `make_icon_svgs`, `wasm/build.sh`, `make_songs`) with one content-hashed builder; resolve the checked-in demo-song drift (`ctest s88songs`).

### 3.3 Asset & Binary Scalability (ROM Card Architecture)
- `ui/s88engine.wasm` is now **3.32 MB** (growing rapidly with `BuiltLib.h`, `FitTables.h`, `PianoProfiles.h`, `CmuDictData.inc`), plus 18.6 MB `tables.wav`.
- Move large data tables—CMUdict, fitted GM instrument tables, ML voice weights, wavetables, and genre catalogs—out of the core binary into **lazy-loaded, compressed binary ROM packs** (`ui/cards/*.bin`) cached offline by the Service Worker / disk. Target **< 1.5 MB** core WASM for instant boot on mobile and desktop.

---

## Track 4: The Universal Instrument (`BUILT` v2) — All of General MIDI + Surreal Synthesis

**Goal:** Expand [`BUILT`](../../../src/stellate88/Built.h) / [`Instrument.h`](../../../src/stellate88/Instrument.h) so **one composable graph engine** covers all 128 General MIDI instruments + the full GM Drum Kit *and* unlocks multi-oscillator and surreal electro-acoustic synthesis never heard before.

### 4.1 Add Electronic Synthesis & Modulation Parts to `BUILT`
Extend the `Port.h` / `PortNet.h` graph so physical Kirchhoff ports `(effort, flow)` coexist with active electronic signal ports and electromechanical transducers:

1. **Multi-Oscillator & Signal Sources:**
   - `osc.blep` (saw/pulse/tri/sine with PWM, hard sync, sub), `osc.cube` (Stellate's 3D wave cube!), `osc.supersaw` (up to 7-voice stereo unison with detune/spread curves), `osc.fm` (through-zero FM / phase mod with feedback), `osc.noise` (colored/velvet/crackle/LFSR), `osc.sample` / `osc.grain` (short attack transients or granular clouds).
2. **Analog Circuit Processors (reusing existing `FilterLib.cpp` / `Shaper.cpp` math):**
   - `filter.ladder` (ZDF 24 dB), `filter.svf`, `filter.sallenkey` (screaming 12 dB), `filter.diode` (WDF clipper/ladder), `filter.comb`, `shaper.fold`, `shaper.clip`, `ringmod`, `freqshift`, `vca`, `mixer`, `delay.short`.
3. **Per-Voice Modulation Matrix inside `Instrument.h`:**
   - First-class `env` (ADSR), `mseg`, `lfo` (including `LFO CUBE`), `vel`, `keytrack`, `aftertouch`, `modwheel`, `random` sources routable to **any** physical or electronic parameter (hammer stiffness, reed pressure, oscillator detune, wave-cube X/Y/Z, filter cutoff, transducer coupling).
4. **Electro-Acoustic Transducers (the bridge to surreal synthesis):**
   - `driver` (electrical signal → mechanical force / acoustic pressure, e.g., a loudspeaker/coil driving a string, bar, membrane, tube, or vocal tract).
   - `pickup` (resonator velocity/displacement → electrical signal, feeding wavefolders, FM modulators, ZDF filters, or feedback back into `driver`!).
   - `coupler` (arbitrary physical-to-electronic or resonator-to-resonator nonlinear coupling, e.g., snare buzz, sitar jawari, sympathetic harp bed).
5. **Performance & Compilation (`PortFast` v2):**
   - Compile `BUILT` graphs at voice-pool creation into a flat, block-processed SIMD execution plan (eliminating per-sample virtual dispatch overhead noted in [`Instrument.h:541`](../../../src/stellate88/Instrument.h#L541)) so 16-voice polyphonic synths and dense hybrids stay well inside real-time budgets.

### 4.2 Full General MIDI Coverage (128 Programs + Channel 10 Drum Kit)
Build and fit a complete GM-128 + GM-Percussion library as clean SPL scripts in `ui/spl/instruments/gm/` backed by [`tools/fit/`](../../../tools/fit/fit.mjs):

- **Piano & Chromatic Percussion (GM 1–16):** `Grand piano, model` (acoustic/bright/honky-tonk), Electric Grand, Rhodes/Wurlitzer (struck tine/reed + magnetic pickup + bell), Harpsichord (plectrum), Clavinet (tangent + pickup), Celesta / Glockenspiel / Music Box / Vibraphone (motor tremolo) / Marimba / Xylophone / Tubular Bells / Dulcimer (modal bars + cavity resonators).
- **Organ, Guitar & Bass (GM 17–40):** Drawbar/Percussive/Rock/Church/Reed Organs + Accordion/Harmonica (additive/reed bank + rotary/cabinet), Nylon/Steel/Jazz/Clean/Muted/Overdriven/Distortion Guitars (plectrum + string + pickup + diode/amp), Acoustic/Finger/Pick/Fretless/Slap/Synth Basses.
- **Strings, Ensemble, Brass & Reed/Pipe (GM 41–80):** Bowed Violin/Viola/Cello/Contrabass + Tremolo/Pizzicato/Harp/Timpani + String Ensembles (multi-player `BUILT` sections), Brass (Trumpet, Trombone, Tuba, Muted, Horn, Brass Section, Synth Brass), Woodwinds (Soprano/Alto/Tenor/Bari Sax, Oboe, English Horn, Bassoon, Clarinet, Piccolo, Flute, Recorder, Pan Flute, Shakuhachi, Whistle, Ocarina).
- **Synth Leads, Pads, FX & Ethnic (GM 81–128):** Multi-oscillator Square/Saw/Calliope/Chiff/Charang/Fifths/Bass+Lead, Warm/Polysynth/Choir/Bowed/Metallic/Halo/Sweep Pads, Sitar (jawari bridge), Banjo, Shamisen, Koto, Kalimba, Bagpipe (drone + chanter), Fiddle, Shanai, Steel Drums, Taiko, Melodic Tom.
- **Full GM Percussion Kit (Channel 10, Notes 35–81) via `BUILT` Kits:**
  - Add a **multi-zone / key-mapped kit mode** to `BUILT` so one kit instrument maps each drum note to its own lightweight physical/synth voice:
    - **Membranes:** Kicks, Toms, Congas, Bongos, Timbales, Timpani, Tabla (nonlinear tension pitch-drop + body cavity).
    - **Snares & Wires:** Acoustic/Rim/Brush Snares (membrane + rattling snare-wire nonlinearity + shell modes).
    - **Cymbals & Metals:** Hi-Hats (open/closed/pedal choke), Crash, Ride, Splash, China, Cowbell, Agogo, Triangle, Cabasa, Maracas (inharmonic modal clusters + bandpassed metallic FM/noise).
    - **Woods & Hand Perc:** Clave, Woodblock, Guiro, Tambourine, Clap (multi-burst filtered noise).
  - Run an automated **GM-128 + Drum Kit Quality & CPU Audit** (`tools/gm_audit.mjs`) measuring pitch accuracy, loudness balance, articulation, and CPU ns/sample across all 128 programs + 47 percussion notes.

### 4.3 Surreal & Cross-Instrument Synthesis ("Never Imagined Before")
Ship a curated bank of flagship electro-acoustic & neural-driven hybrids impossible on conventional synths or samplers:
- **Supersaw Piano:** A 7-voice detuned supersaw driving a grand piano's coupled string bed & soundboard through a virtual transducer.
- **Bowed Wavecube:** Bow stick-slip friction exciting a modal string whose pickup phase-modulates a 3D wavetable cube.
- **Talking Supersaw / Singing Guitar:** `PlayerNet`'s 100 Hz vocal formant & consonant trajectories driving a detuned supersaw, FM brass, or electric guitar—a playable, pitch-locked talkbox that pronounces lyrics cleanly.
- **Reed-Into-Choir-Tract:** A saxophone reed blowing through a polyphonic morphing vocal tract with tunable jawari buzz.
- **Soul-Phrased Trumpet:** `PlayerNet`'s melodic vocal breath/phrasing contour driving `BRASS` for hyper-expressive legato slurs and bends.
- **Feedback Bell Organ:** Brass lips exciting an inharmonic tubular-bell resonator with a diode wavefolder in the acoustic feedback loop.
- **Whispering Percussion:** Struck drum membranes and metallic plates excited by `PlayerNet`'s consonant noise bursts and formant trajectories.

---

## Track 5: Shared 100 Hz Neural Player & DDSP Core (`PlayerNet` / `VOX-88`)

**Goal:** Build **one ~150-line pure-C++ 100 Hz neural controller (`PlayerNet`)** that fixes the vocal/DECtalk intelligibility regression, gives `WIND`/`BRASS`/`STRINGS`/`BUILT` human-like instrumental coarticulation (slurs, bowing, phrasing), and supplies a lightweight DDSP generator for the hardest General MIDI instruments—all in tiny `int8` ROM cards (< 0.5% CPU/voice in WASM, zero live latency).

### 5.1 Immediate Triage on Existing [`Speech.cpp`](../../../src/stellate88/Speech.cpp)
- Decouple **consonant articulation timing** from macro singing expression: stop 175 ms pitch scoops, wide vibrato, and 400 ms vowel onsets (`ONSET_MS`) from smearing stop bursts, VOT, and 30–60 ms CV transitions.
- Add an automated **word-intelligibility listening & ASR/CTC test harness** (`tools/voice_words.mjs`) so future voice tuning can never silently regress lyric clarity again.

### 5.2 One Shared Runtime (`src/stellate88/PlayerNet.h`, ~150 lines C++)
- **Core architecture:** Causal 2-layer GRU or ConvNeXt-1D (`hidden = 64..96`, **30k–150k parameters → 30–180 KB `int8` weights**), ticking once every **10 ms (100 Hz)**.
- **Execution:** Plain C++ `int8` SIMD matrix-vector multiply + `tanh`/`sigmoid`, zero external ML runtimes, zero heap allocations on the audio thread, deterministic to the sample, **< 0.5% CPU/voice in WASM**, zero latency on live keyboard play.
- **Packaged as lazy-loaded ROM cards** (`ui/cards/vox-ml.bin`, `ui/cards/player-brass.bin`, `ui/cards/player-bow.bin`, `ui/cards/ddsp-gm.bin`), keeping all retro workstation quirks intact on top (DAC bits/rate, `AGE`, `SLOP`, choir harmony, vowel square override, and `BUILT` routing).

### 5.3 Three Applications of the Same `PlayerNet` Engine
1. **Melodic Singing & Speech (`VOX-88` ROM card, ~100–180 KB):**
   - **Inputs (100 Hz):** Phoneme context `[prev2, prev1, curr, next1, next2]` (from [`Words.cpp`](../../../src/stellate88/Words.cpp) / CMUdict / upgraded G2P), position-in-phoneme, stress, syllable boundary, hard-conditioned melody `f0` (strictly locked to sequencer/MIDI/Scala), `effort/velocity`, `voice_type`, and continuous **`ENUNCIATION` (`0.0..1.0`)**.
   - **Outputs:**
     - **Phase A (Neural Klatt/FOF Controller):** `[F1..F5, B1..B5, nasal_pole/zero, glottal_Rd, voicing, aspiration, 8-band frication/bursts, gain]` driving Stellate's existing `Glottis` + `Klatt`/`FOF` DSP.
     - **Phase B (Neural Harmonic+Noise DDSP):** 32-band harmonic spectral envelope (sampled at exact `k * f0`) + 16-band filtered noise + voicing mix.
   - **`ENUNCIATION` control:** Smoothly scales consonant burst energy, formant contrast, and phoneme-embedding interpolation toward a neutral vowel latent—ranging from dreamy, ethereal melodic vowel-wash (`0.2`) to crisp lyrics clearer than DECtalk (`0.9`).
2. **Instrumental Coarticulation ("Neural Player" ROM cards, ~30–60 KB/family):**
   - Trained offline on real solo recordings (**URMP**, **Maestro**, **NSynth**, **VocalSet**) to map note transitions (`[prev_note, curr_note, next_note]`, interval, legato/slur, velocity, tempo) into smooth 100 Hz physical controls:
     - **Brass (`player("brass")`):** Coordinates `breath`, `lip`, `tongue`, and `slide` ahead of each transition so legato lip slurs stop hiccuping (closing the -22 dB slur gap in [WIND.md §9.3](../../../docs/WIND.md#L958-L963)).
     - **Woodwinds (`player("wind")`):** Coordinates `breath`, `embouchure`, and `throat` across register breaks and altissimo.
     - **Bowed Strings (`player("bow")`):** Coordinates `bow_speed`, `bow_force`, `bow_position`, and micro-intonation across string crossings and détaché/legato phrases.
3. **Lightweight DDSP & Neural Body Residual for General MIDI (`ddsp-gm.bin`):**
   - Reuses the exact same 100 Hz harmonic + 16-band noise DDSP synthesizer to cover the hardest-to-waveguide GM instruments (**solo violin/cello, oboe, bassoon, shakuhachi, accordion, harmonica, choir aahs/oohs**) in kilobytes of ROM with exact pitch/Scala lock.
   - Optionally attaches as a tiny (~30 KB) **neural body/mute/rosin residual filter** on top of any `BUILT` physical model where hand-tuned modes miss acoustic sheen (e.g., harmon mutes, piano top-octave knock).

### 5.4 Offline Training Pipeline (`tools/playernet_train/`)
- PyTorch offline trainer supporting open aligned singing & solo instrument corpora (**VocalSet**, **M4Singer**, **OpenCpop**, **GTSinger**, **LibriTTS-R**, **URMP**, **NSynth**) with multi-resolution STFT + formant/pitch/coarticulation losses and `int8` ROM export.

---

## Track 6: LLM-Native SPL & Extensible Authoring Platform

**Goal:** Make Stellate the easiest music environment in the world for an LLM (or human + LLM) to extend safely via SPL—creating effects, instruments, studios, and learning modules on the first try with zero C++/JS edits.

### 6.1 Four Clean, First-Class SPL Extension Contracts
Unify and formalize SPL authoring around four declarative/scriptable artifact types:

| Artifact | SPL Entry | What an LLM Can Build |
|---|---|---|
| **Effect** | `effect "NAME" { ... }` | Custom DSP-88 audio processor + `faceplate` + `picture` + `handle` + `cube` axes |
| **Instrument** | `instrument "NAME" { ... }` | Any `BUILT` physical, multi-oscillator synth, drum kit, `player(...)` / `ddsp(...)` voice, or surreal hybrid + `controls` + `mod` + `radar`/`cube` face |
| **Studio** | `studio "NAME" { ... }` | Curated workspace (standalone *or* targeting the user's active track/song) with chosen surface, big knobs/controls, and interactive flow |
| **Learning Module** | `module "NAME" { ... }` | Multi-lesson curriculum combining listening questions, ABC notation examples, `show` choreography, live checks (pitch, rhythm, harmony, patching, acoustics), and recaps |

- **First-class `player()` and `ddsp()` primitives in SPL:** Expose `PlayerNet` cleanly as composable `BUILT` nodes (`player("vox-88")`, `player("brass")`, `player("bow")`, `ddsp("oboe")`) that emit named 100 Hz control/formant/audio signals an LLM can wire into *any* physical or electronic instrument.
- **Separate static declarations from imperative scripts:** Metadata, controls, studio surfaces, and lesson trees live in a pure, side-effect-free SPL data subset that indexes instantly without executing arbitrary code.
- **Typed units & domain safety:** Add real unit literals and static checking (`440 Hz`, `25 ms`, `-6 dB`, `7 st`, `1/8 bar`, audio vs. control vs. physical-port domains) so LLMs never confuse raw `0..127` ints with physical units.

### 6.2 Auto-Generated LLM Context Pack (`tools/spl_schema.mjs`)
Generate compact, always-in-sync reference files straight from the live codebase:
- `docs/llm/spl-spec.json` — machine-readable JSON Schema of every SPL command, `BUILT` part/param/range/unit, `PlayerNet`/`ddsp` ROM card, `DSP-88` op, studio `surface`/`check`/`action`, and `picture`/`panel` widget.
- `docs/llm/SPL-LLM-GUIDE.md` — a tight (< 8k token) prompt-ready cheat sheet with **one canonical 20-line working template** for each of the 4 artifact types (effect, instrument, studio, learning module).

### 6.3 Single-Command Verification & Audition Loop (`tools/spl_verify.mjs`)
Give any LLM/agent a fast (< 500 ms) closed-loop verifier:
```sh
node tools/spl_verify.mjs path/to/thing.spl [--audition out.wav] [--json]
```
1. **Static Parse, Type & Unit Check:** Exact `file:line:col` errors with **actionable repair suggestions** (e.g., *"unknown part `ladder`; did you mean `filter.ladder`? Valid params: `cutoff` [20..20000 Hz], `res` [0..1]"*).
2. **Engine Compile & Safety Check:** Verifies DSP-88 cycle/register limits or `BUILT` voice-slot budget, runs a headless WASM render checking for NaNs, clipping, runaway energy, and silent output, and returns basic acoustic stats (RMS, peak, centroid, pitch cents error).
3. **Studio / Lesson Auto-Playthrough:** For studios and learning modules, headlessly executes every step's `show` sequence against its `check` predicate and runs HI-RES + LO-RES layout lints (no overlapping text, no clipped controls).

### 6.4 Hot-Load, Safe Sandbox & Cartridge Export
- **In-app drop/paste & hot-reload:** Paste or drop any `.spl` effect, instrument, studio, or learning module into Stellate → verified before install → immediately live in `MINE` → one-step undo if reverted.
- **Floppy PNG Cartridges for every artifact:** Export any custom `.spl` + fitted weights/presets as a self-contained draggable PNG cartridge.
- **Thin Agent/MCP Tool Interface (optional):** Expose `inspect_song`, `verify_spl`, `audition_spl`, and `install_spl` so external LLMs or an in-app copilot can iterate on a sound or lesson safely without touching engine internals.

---

## Track 7: Studios v2 & Creative Workflow

**Goal:** Turn Studios from a walled-off tutorial wing into an everyday creative environment for desktop and phone.

### 7.1 "Use on My Song" Mode
- Every studio supports two entry modes:
  - **Guided Lesson** (curated demo song + flowing lesson), and
  - **Work on My Song** (opens `MELODY`'s contour grid over *your* song's chords, `MIX` on *your* tracks, `CABINET`/`WEST 200`/`BUILT` on *your* selected track, `FUX` checking *your* two tracks—with **`KEEP ON MY SONG`** committing one undo step).

### 7.2 Curated Lobby & In-Room Upgrades
- **Categorized, scrollable `STUDIOS` lobby:** Fix the 24-tile overflow in [`v-studios.js`](../../../ui/os/hires/pages/v-studios.js#L26-L31) with tabs (**Foundations**, **Instruments & Patching**, **Styles & Beats**, **Tools & Mine**), a **"Continue / Your Takes"** replay strip, and disambiguated `TAPE` room names.
- **Instant `BEFORE / AFTER` compare** right beside the 44px `NEXT` button on completed steps while playback loops continuously.
- **Live pulsing signal flow on modular racks:** Highlight active modules for the current lesson step and animate signal activity along cables so learners *see* why a patch is silent or speaking.
- **Step-focused `LO-RES` touch racks:** Show only the 2–3 modules relevant to the active step on phones instead of a long scrolling button list ([`lo-studios.js`](../../../ui/os/lores/lo-studios.js#L83-L109)).
- **"Break It & Keep It" finale:** End every studio with a 2-minute creative remix challenge + export to song or Floppy PNG.

### 7.3 Five Flagship New Studios (Built Using the Track 6 LLM-SPL Contract)
1. **`PIANO & PEDALS`** (`Grand piano, model` touch, strike point, una corda, sympathetic ring, `GRAND 1/2/3`).
2. **`HORNS`** (`WIND` + `BRASS` with `PlayerNet` legato lip slurs, trombone slide, aftertouch brassiness, mutes).
3. **`SING A LINE`** (`VOX-88` melodic lyrics, `ENUNCIATION` sweep from choir wash to crisp words, 3-part harmony, plus talking-synth routing).
4. **`BUILD AN INSTRUMENT`** (`BUILT` v2 wiring physical exciters + multi-oscillator synths + `PlayerNet` + transducers).
5. **`BREAKS & RESAMPLING`** (real CC0 acoustic drum breaks + one-button resampling of Stellate's own audio).

### 7.4 Core Composer Workflow Upgrades
- **A / B / C Sketchbook** on patterns, chord progressions, and sections (compare takes live while looping).
- **Live Performance Capture** (count-in, MIDI/QWERTY/touch take recording with pedal/aftertouch, non-destructive quantize strength).
- **4 Universal Macro Knobs** per track/preset (`TONE`, `DYNAMICS`, `MOTION`, `SPACE`) across `MIX`, `PERFORM`, and `LO-RES`.
- **One-Button Resample** from any track/studio/mic straight into `SAMPLE`, `SPECTRA`, or `WAVE CUBE`.

---

## Phased Delivery Roadmap

| Phase | Focus | Concrete Milestone / Exit Check |
|---|---|---|
| **Phase 1: Polish & Foundations** | Track 1 (Icons, `G.vec` multi-color, Phosphor Duotone, condensed font, `PIANO`/MOD fixes, `STUDIOS` lobby) + Track 3.3 (incremental build & demo-song sync) | Both `PIXEL` and `SMOOTH` look cohesive; `hig.mjs` near zero; `PIANO`/`WIND`/`BRASS` first-class on `SOUND`/`MOD`/Manual; `STUDIOS` tabs & scroll working |
| **Phase 2: LLM-Native SPL** | Track 6 (`spl_schema.mjs`, `spl_verify.mjs`, `SPL-LLM-GUIDE.md`, typed units, hot-load) | An LLM can generate a valid effect, instrument, studio, and learning module from `SPL-LLM-GUIDE.md` alone and pass `spl_verify.mjs` on first or second pass |
| **Phase 3: Shared `PlayerNet` & `VOX-88`** | Track 5 (`Speech.cpp` intelligibility triage + `PlayerNet.h` 100 Hz C++ runner + `vox-ml.bin` singing card + brass/wind/bow player cards + DDSP core) | Clearer lyric intelligibility than DECtalk at high `ENUNCIATION`, lush melodic wash at low `ENUNCIATION`, smooth brass/wind slurs, < 0.5% WASM CPU/voice |
| **Phase 4: Universal Instrument v2** | Track 4 (multi-oscillator/unison/cube/FM + ZDF filters + mod matrix + transducers + `player()`/`ddsp()` in `BUILT`, `PortFast` v2, GM-128 + GM Drum Kit + Surreal Hybrids) | All 128 GM programs + 47 GM drums pass `gm_audit.mjs` within CPU budget; 7 surreal electro-acoustic & talking-synth hybrids ship and play cleanly |
| **Phase 5: Notation & Native Convergence** | Track 2 (`abc2svg` + SMuFL + ThorVG in SDL3) + Track 3.1/3.2 (Display List, Signalsmith Stretch, pffft, ROM packs) | Identical engraved ABC staff in Web & SDL3 across `NOTES`, `FUX`, `MELODY`, `CHORDS`; core WASM < 1.5 MB |
| **Phase 6: Studios v2 & Listening Validation** | Track 7 ("Use on My Song", `BEFORE/AFTER`, signal-flow racks, 5 flagship studios, Floppy PNG studio cartridges, A/B Sketchbook, resampling, uncoached player sessions) | 3–5 uncoached musicians complete a short original piece and a studio without assistance; Studio Floppy PNG round-trips cleanly |
