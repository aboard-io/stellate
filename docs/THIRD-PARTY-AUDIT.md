# Third-Party Replacement Audit (Build vs. Buy)

Stellate 88 is **MIT** (it was GPL-3.0-or-later when this was written, and the licences below were judged against that), works offline in both native plugins and WebAssembly, and enforces bit-exact determinism via `third_party/musl-math`. Every candidate below is license-compatible with GPL-3.0-or-later and works offline without cloud services.

> **What came of it (December 2026).** In use: PocketFFT, dr_libs and yyjson in the engine; mp4-muxer and marked in the page. Tried and left out: Rubber Band and r8brain (nothing called them), and fflate, webm-muxer, midi-file and Tonal in the page (each stood beside code of our own that did the same and had to stay, or that the browser does itself). `MicroFrame` keeps its own FFT: the page computes the same bits. The line counts below are from before.

Already adopted cleanly under `third_party/`:
- `third_party/musl-math` (MIT) — bit-exact transcendentals across macOS/Linux/WASM.
- `third_party/surge-tunings` (MIT) — Scala `.scl`/`.kbm` reader via `src/stellate88/Scala.cpp`.
- `third_party/mts-esp` (0BSD) — runtime microtuning client (`Plugin.cpp`).

---

## Tier 1 — Strong Replace Candidates (Highest ROI)

| Subsystem in Stellate | Evidence (this worktree) | Recommended Replacement | License | Why Replace | WASM / Offline Fit |
| --- | --- | --- | --- | --- | --- |
| Time-stretch & extreme stretch | `src/stellate88/Warp.cpp` (485 LOC), `Stretch.cpp` (95 LOC) | **Rubber Band Library** (`librubberband` R3) | GPL-2.0+ (GPL-3.0 compatible) | Industry-standard transient preservation, formant-preserving pitch shift, well-tested edge cases. | Compiles cleanly to native + WASM; ~150–250 KB gzip. Gate behind existing `Warp.h` interface. |
| Duplicate radix-2 FFTs | **8 separate implementations**: `Audio.cpp:162`, `Chip.cpp:102`, `Glottis.cpp:14`, `Kinds.cpp:441`, `OscLib.cpp:17`, `Stretch.cpp:14`, `Tables.cpp:14`, `MicroFrame.h:48` | **PFFFT** or **PocketFFT** | BSD-like / BSD-3 | Eliminates 8 copies of hand-rolled radix-2 FFT, adds non-power-of-2 sizes (PocketFFT) or SIMD speedups (PFFFT), single audited unit. | Header-only (PocketFFT) or 2 C files (PFFFT); tiny WASM delta, deterministic float/double paths. |
| Audio file decoding/encoding (WAV/FLAC/MP3) | `src/stellate88/Audio.cpp` (270 LOC, manual RIFF/chunk parsing) | **dr_libs** (`dr_wav.h`, `dr_flac.h`, `dr_mp3.h`) | MIT-0 / Public Domain | Gains FLAC, MP3, RF64, IEEE float, and BWF chunk handling in audited single-header C files. | Zero dependencies, single-header, ideal for native + Emscripten. |
| CLAP host ABI & JUCE bridging | Native plugin host foundation | **`free-audio/clap` + `clap-helpers` + `clap-juce-extensions`** | MIT | Canonical spec headers, validated thread/extension negotiation, zero drift from CLAP 1.2+. | Native-only (guarded by plugin-host flag). |
| Sample-rate conversion | `src/stellate88/Sinc.h` (28 LOC), `Converter.cpp` (191 LOC) | **`r8brain-free-src`** | MIT | Mastering-grade minimum/linear-phase SRC for sample import and offline export. | Pure C++ headers, zero deps; keep lightweight linear/cubic paths for RT voice pitch shift. |
| ZIP / CRC32 / Deflate utilities | `ui/os/core/png.js` (242 LOC) + DAWproject/export ZIP helpers | **`fflate`** | MIT | Battle-tested sync + async deflate/inflate/ZIP in ~8 KB minified, replacing custom CRC/chunk compression glue. | Pure JS, zero deps, runs in Node + Browser + Web Workers. |
| Video container muxing | `ui/os/host/mkv.js` (135 LOC, MKV/WebM only) | **`webm-muxer` + `mp4-muxer`** (or `Mediabunny`) | MIT | Adds native `.mp4` (H.264/AAC) export so exported films play natively in QuickTime and iOS Photos without FFmpeg. | Zero-dep pure JS, browser + Node compatible. |

---

## Tier 2 — Evaluate Against Bundle Size & Determinism Budget

| Subsystem in Stellate | Evidence (this worktree) | Candidate Library | License | Tradeoff / Notes |
| --- | --- | --- | --- | --- |
| Singing G2P & pronunciation dictionary | `src/stellate88/CmuDictData.inc` (10,499 LOC / ~1.46 MB, English-only) + `Words.cpp` (1,059 LOC) | **eSpeak NG** | GPL-3.0 | Covers 100+ languages to IPA and drops hand-maintained G2P rules, **but** brings a multi-MB phoneme/voice data bundle (evaluate lazy-loaded WASM data pack for Web). |
| Music notation / ABC engraving | `ui/os/music/abc.js` (1,076 LOC) | **abc2svg** (already wired as optional adapter at `abc.js:848`) / **VexFlow** / **OpenSheetMusicDisplay** | GPL-3.0 / MIT / BSD-3 | Complete standard notation engraving; keep `abc.js`'s lightweight pattern↔ABC codec for headless tools. |
| Chord/scale music theory tables | `ui/os/music/theory.js` (383 LOC; build already uses `@tonaljs/interval`) | **`tonal`** | MIT | Mature spelling/inversion/scale database; verify offline bundling stays compact vs current ~15 KB standalone `theory.js`. |
| Manual Markdown rendering | `ui/chapter.js` (45 LOC) + doc viewers | **`marked`** | MIT | Full CommonMark/GFM correctness (nested lists, tables, escaping) instead of custom regex passes. |
| Standard MIDI File parsing/writing | `ui/os/doc/midi-file.js` (170 LOC) | **`midi-file`** or **`@tonejs/midi`** | MIT | Covers obscure SMPTE/running-status/SysEx edge cases cleanly. |
| JSON parser/serializer | `src/stellate88/Json.h` (68 LOC) + `Json.cpp` (280 LOC) | **`yyjson`** | MIT | Insertion-order preserving C parser (matches Stellate's round-trip guarantee) with far faster large-song parsing and hardened fuzz resilience. |
| Cross-arch SIMD lanes | `src/stellate88/VoiceSimd.cpp` (712 LOC) + `Simd.h` (76 LOC) | **Google Highway** or **`xsimd`** / **`SIMDe`** | Apache-2.0 / BSD-3 / MIT | Unifies NEON, SSE4.1, AVX2, and WASM SIMD128 behind one abstraction; requires careful `-ffp-contract=off` bit-identity audit. |
| Generic chrome UI icons | `ui/kit/iconsvg.js` (125 KB, 445 icons + 15 pointers) | **Lucide** (generic UI chrome only) | ISC | Optional for generic UI arrows/trash/search; **keep bespoke** synth/waveform/FX/studio icons. |

---

## Tier 3 — Keep Bespoke (Stellate's Signature Open-Source Assets)

Do **not** replace these with generic third-party packages; they are the unique core libraries Stellate should publish and maintain:

- **`ui/lib/surface/`** — Semantic-zooming 2D canvas + DOM stage (van Wijk & Nuij trajectories, trackpad/mouse discrimination, auto-fitting scaled boxes, strip treemap layout).
- **`ui/lib/plain/` & `ui/lib/audio-visuals/`** — Accessible `dragId`-coalesced audio controls, semantic parameter hues, measured DSP effect curves (`fx-measure`/`fx-pictures`), and seeded hand-drawn procedural panels (`sketch-paper`).
- **`ui/lib/ops/`** — Tiny structural-sharing JSON-path op store (~116 LOC + store wrapper); simpler and more predictable than CRDT/state-management frameworks.
- **SPL + DSP-88 `Micro` VM + `vse88` + physical modeling voices** — Unique fantasy-workstation architecture, deterministic cycle budget, and native↔WASM bit identity.
- **Ableton Live `.als` donor splicer** — Specialized Live XML round-tripping with no drop-in equivalent.

---

## Suggested Migration Sequence

1. **Consolidate the 8 FFT sites onto PocketFFT (or PFFFT)** first — lowest risk, zero external build complexity, immediate code-deletion win.
2. **Swap `Audio.cpp` WAV parsing for `dr_wav.h` / `dr_flac.h`** — unlocks FLAC and RF64/BWF with minimal API churn.
3. **Add `fflate` and `mp4-muxer` on the JS side** — removes bespoke compression glue and unlocks universal `.mp4` video exports.
4. **Evaluate `librubberband` behind `Warp.h`** — compare WASM size and CPU before committing; keep Stellate's deterministic `REPITCH` path untouched.
5. **Audit `eSpeak NG` as an optional downloadable WASM pack** for multilingual singing G2P beyond English.
