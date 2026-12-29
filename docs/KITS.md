# Stellate 88 SDK: The 16-Kit Architecture (`docs/KITS.md`)

Stellate 88 is organized as a **layered, acyclic bundle of 16 zero-build ES module Kits** inside `aboard-io/stellate`, keeping `ftrain/command-graph` and `ftrain/zoom-atlas` as independent upstream repositories vendored via `tools/atlas-vendor.mjs`.

Every browser-capable Kit has **zero static `node:*` imports** and runs identically under raw browser ESM (`fetch()`) and Node (`lazy node:fs`). **Pure factories, validators, and evaluators are `sync`; asset/file/WASM loaders and verifiers are `async`.**

---

## 1. The 16 Kits (4 Acyclic Layers)

A Kit may only import from Kits listed in its `uses` in [`kits/manifest.json`](../kits/manifest.json) (strictly lower layers or acyclic same-layer dependencies), never from `apps/` or UI application scripts. Enforced mechanically by `node tools/kits.mjs --check` (including browser ESM purity, `.mjs` ↔ `.d.ts` runtime export parity, and Studio Template + SPL verification).

```text
Layer 3 · Composition, Docs & QA    studio-kit      doc-kit         verify-kit
                                    ─────────────────────────────────────────────────────────
Layer 2 · Space & Interface         atlas-kit       control-kit     room-kit
                                    ─────────────────────────────────────────────────────────
Layer 1 · Sound, Models & Lang      audio-kit       model-kit       effect-kit
                                    mod-kit         spl-kit         video-kit*
                                    ─────────────────────────────────────────────────────────
Layer 0 · Pure Core Foundation      locale-kit      command-kit     music-kit       song-kit*

(* optional: minimal experimental apps only import the Kits they actually need)
```

| Layer | Kit ID | Name | Env | Uses | Owns |
| --- | --- | --- | --- | --- | --- |
| **0** | `locale-kit` | `LocaleKit` | node, browser | — | Fluent i18n (`ui/lib/l10n/`), `locales` (`Record<string, LocaleMeta>`), localized `Units`, note-naming (`letter`, `solfege`, `german`), RTL/LTR rules. |
| **0** | `command-kit` | `CommandKit` | node, browser | `locale-kit` | `ftrain/command-graph` (`createEngine`, `explore`, `fuzz`, `tour`, `rehearse`, `createHelp`, `createHand`), `ui/lib/ops` (`createDocumentStore`), and `createS88CommandAdapter` over `S88C`. |
| **0** | `music-kit` | `MusicKit` | node, browser | `locale-kit` | Pure theory from `ui/lib/music/` (`Chords`, `Phrase`, `Counterpoint`, `Harmony`, `Bass`, `Drums`, `Rhythm`, `Abc`, `Automata`) plus pitch/note helpers. |
| **0** | `song-kit` *(opt.)* | `SongKit` | node, browser | `locale-kit`, `command-kit`, `music-kit` | Canonical `SOUND_KINDS` (`MODEL`, `QUARTET`, `CUBE`, `SAMPLE`, `AUDIO`, `STUDIO`, `VOICE` — aligned with `ui/sound-kinds.js`), **Quartet** 4-instrument blender, async classic score catalog (`ui/spl/scores/index.json`), and `Ops` re-exports. |
| **1** | `audio-kit` | `AudioKit` | node, browser, cpp | — | Canonical `AudioHost` contract, `createAudioEngine(host)`, async `createNodeHeadlessHost` (real 48 kHz `ui/s88engine.wasm` + optional `loadBanks` for `samples`/`tables`/`gm`), `createBrowserHost`, `createMockHost`, `analyzeBuffer`, C++17 target map. |
| **1** | `model-kit` | `ModelKit` | node, browser, cpp | `command-kit`, `audio-kit`, `spl-kit` | Physical modeling SDK: `RESONATORS`, `EXCITERS`, `RADIATORS`, `BUILT_LIMITS`, `createModelSpec`/`validateModelSpec`/`modelSpecToSpl`, and async `loadModelRegistry()` over `docs/MODEL_REGISTRY.json`, `instruments/`, `parts/`. |
| **1** | `effect-kit` | `EffectKit` | node, browser, cpp | `locale-kit`, `command-kit`, `audio-kit`, `spl-kit` | The 10 Effect Labs (`Fuzzlab`–`Looplab`), `EFFECT_LIMITS`, `defineEffectLab` -> `CommandKit` part, async `loadEffectLabFaces()`, `FxMeasure`, `FxPictures`. |
| **1** | `mod-kit` | `ModKit` | node, browser | `locale-kit`, `command-kit`, `audio-kit` | Unified modulation: `LFO_SHAPES`, `MOD_SOURCES`, deterministic `evaluateLfo` & `evaluateLane`, and `createModPart`. |
| **1** | `spl-kit` | `SPLKit` | node, browser | `command-kit`, `music-kit`, `audio-kit` | `createSplHost`, `compileSplStudioToAtlas` (converging `use "sdk"` onto Zoom Atlas), async `loadSplSpec()`, and Node `verifySplFile()`. |
| **1** | `video-kit` *(opt.)* | `VideoKit` | node, browser, cpp | `command-kit`, `audio-kit` | VSE-88 fantasy video chip constants (`VIDEO_MODES`, `VIDEO_SPEC`) and `createVideoEngine(host)` facade. |
| **2** | `atlas-kit` | `AtlasKit` | node, browser, cpp | `command-kit`, `locale-kit` | `ftrain/zoom-atlas` (`createAtlas`, `definePlugin`, `defineShell`, `defineTheme`, `fromRows`, `fromPages`, `check`, `tell`, `proveExplore`, `flow`) plus `MUSIC_SHELLS` (`daw`, `instrument`, `pocket`). |
| **2** | `control-kit` | `ControlKit` | browser, node | `locale-kit`, `command-kit`, `atlas-kit` | Semantic `HUES`, `ui/lib/audio-visuals`, lazy `loadPlain()` (`ui/lib/plain`), and command-bound `bindControl(graph, commandId, opts)`. |
| **2** | `room-kit` | `RoomKit` | node, browser | `locale-kit`, `command-kit`, `audio-kit`, `song-kit`, `atlas-kit`, `control-kit` | 3D acoustic Room (`ROOM_MATERIALS` aligned with `ui/table/things.js`), Barron `seatAcoustics`, `micProximity`/`applyMicEq`, async `loadConsoles()`/`loadMics()`/`loadLibraryIndex()`/`loadStudioTemplates()`/`verifyStudioTemplate()`, executable zero-warning `templateToSpl()`, and `createRoomPart`. |
| **3** | `studio-kit` | `StudioKit` | node, browser | Layers 0–2 | `STUDIO_KINDS` (14 mountable Atlas music views including `quartet` and `room_3d`), `createStudioPlugin`, and `validateAppManifest`. |
| **3** | `doc-kit` | `DocKit` | node, browser | `locale-kit`, `command-kit`, `spl-kit`, `audio-kit`, `atlas-kit`, `control-kit`, `studio-kit` | `createContextualHelp` (live `can`/`why`/`way`/`next` + unified search), `parsePlayableDoc`, and async barrel-resolving `generateKitSummary(kitIdOrDir)`. |
| **3** | `verify-kit` | `VerifyKit` | node | `locale-kit`, `command-kit`, `atlas-kit`, `spl-kit`, `audio-kit` | Closed-loop LLM verification: `verifyCommandParts` (`explore`/`clashes`/`vouch`), `verifyAudio` (real 48 kHz WASM sanity + mutation `deltaRms`), `verifyTheme`, and `verifyApp`. |

---

## 2. Content Library Packs (`library/`)

- **`library/studio-templates/`** — `index.json` + 6 genre/workflow templates (`house`, `techno`, `string-quartet`, `classical-orchestra`, `drone-cathedral`, `tape-lab`) pairing a 3D room, console, microphones, verified `ui/presets/library.json` refs (including 4-slot `quartet` blends), and arrangement sections. Every template compiles via `RoomKit.templateToSpl()` to executable, zero-warning SPL.
- **`ui/spl/scores/`** *(target: `library/scores/`)* — 478 public-domain classical notation scores indexed by `ui/spl/scores/index.json` and loaded via `SongKit.listScores()`.
- **`ui/presets/consoles.json`, `mics.json`, `library.json`** — 28 historical consoles, 6 microphone profiles, and 2,123 verified library items consumed by `RoomKit`.
- **`ui/spl/repertoire/`, `genres/`, `racks/`, `instruments/`, `voices/`, `ui/docs/`** — Content packs kept separate from Kit code.

---

## 3. Applications & Targets

- **Suite Apps:** **Studio**, **Handwriting** (first-class tactile instrument), **Composer**, **Rack**, **Modeler & Quartet**, **Voice**, **Sight**, **Workbench**.
- **Pocket Studios, Worlds, Visual Labs & Pure-SPL Studios:** See `kits/manifest.json` and `docs/PRODUCTS.md`.
- **Targets:** 21 VST3/AU/Standalone plug-ins (`plugins/`), macOS/iOS (`src/ios/`), Ableton Move (`move/`), CLI (`tools/spl-cli.mjs`).

---

## 4. Product Ownership & The 5-File App Contract

All SDK files live under the dedicated shared `"kits"` product in `products/products.json` (`kits/**`, `library/**`, `docs/KITS.md`, `tools/kits.mjs`, `tests/kits.test.mjs`, `tsconfig.kits.json`), keeping Phase 1 strictly additive without disrupting `ui/`, `ui/os/`, `ui/room/`, `src/`, or `plugins/`.

```text
apps/<name>/
  app.json          # id, title, kits[], shell ('daw'|'instrument'|'pocket'), entry
  commands.js       # CommandKit part: pure state + undoable commands
  sound.spl         # SPLKit: DSP-88 effects, ModelKit instrument, rack, or Studio Template SPL
  surface.js        # AtlasKit definePlugin + defineShell using ControlKit (bindControl) & StudioKit
  verify.test.mjs   # VerifyKit: explore + clashes + vouch + theme contrast + 48 kHz WASM check
```

---

## 5. Progressive Disclosure & Verification Commands

```sh
node tools/kits.mjs inspect              # compact table of all 16 Kits by layer
node tools/kits.mjs inspect room-kit     # SKILL.md + full inlined .d.ts surface (follows barrels)
node tools/kits.mjs inspect --json       # machine-readable manifest + resolved exports
node tools/kits.mjs --check              # DAG, browser ESM purity, .mjs/.d.ts parity, templates + SPL
node --test tests/kits.test.mjs          # 18 tests incl. WASM + banks + real headless Chromium ESM
npx tsc --noEmit -p tsconfig.kits.json   # strict TypeScript check across all Kit declarations
```

---

## 6. Upstream Notes & Migration Phases

1. **Phase 1 (`kits-sdk` off `origin/next`):** Complete — strictly additive, browser-safe ESM, real template refs, executable zero-warning SPL, dedicated `"kits"` product, and full Node + WASM + Chrome verification.
2. **Phase 2:** Wire first real consumer slice (e.g., Studio Templates in `ui/room` or one `use "sdk"` studio onto `SPLKit.compileSplStudioToAtlas` + `ControlKit.bindControl`), and coordinate `NEURON` → `MODEL` + `QUARTET` and `Handwriting` promotion with active workstreams.
3. **Phase 3:** Remove `room.html` iframes and converge declarative studios onto `AtlasKit`.
4. **Phase 4:** Physical directory separation into `kits/`, `library/`, `apps/`, `targets/` once parallel branches merge.
5. **Known upstream note:** Vendored `zoom-atlas` `ecaaff48`'s built-in `'paper'` theme flags one upstream contrast warning (`color.live: '#ff7a1a'` at 8.05:1 vs. 10:1 target → `'#fe9a62'`). Fix upstream in `ftrain/zoom-atlas` and re-vendor via `tools/atlas-vendor.mjs`.
