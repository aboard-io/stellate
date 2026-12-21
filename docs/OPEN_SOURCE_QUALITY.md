# Open-Source Quality Architecture

Stellate 88 studied three mature open-source audio projects—**Surge XT**, **Shortcircuit XT**, and **Airwindows / Airwindows Consolidated (`airwin2rack`)**—and adopted their highest-leverage testing, structural, and CI practices into Stellate's own C++17 engine, tooling, and GitHub workflows.

## What we learned and applied

| Source project | Practice studied | Implemented in Stellate 88 |
| --- | --- | --- |
| **Surge XT** (`surge-synthesizer/surge`) | Headless `surge-testrunner` binary decoupling DSP verification from JUCE/GUI hosts | [`tests/s88_test_kit.h`](../tests/s88_test_kit.h) zero-dependency test kit with `--list`, `--filter`, and `--json` |
| **Surge XT** (`UnitTestDSP` / `UnitTestFX`) | Multi-sample-rate (44.1–192 kHz) and odd block-size sweeps | [`tests/s88_dsp_matrix.cpp`](../tests/s88_dsp_matrix.cpp) (`s88dspmatrix`) sweeping every filter, send FX, insert FX, oscillator wave, and drum model |
| **Surge XT** (`code-quality-pipeline-checks`) | Single unified quality check target wired into CMake and CI | [`tools/code_quality_check.mjs`](../tools/code_quality_check.mjs), `npm run quality:check`, and CMake target `code-quality-pipeline-checks` |
| **Surge XT** & **Shortcircuit XT** | Cross-platform CI matrix, `-Werror`, ASan/UBSan fuzzers, `.clang-format`, issue/PR templates | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml), [`.clang-format`](../.clang-format), [`.editorconfig`](../.editorconfig), [`CONTRIBUTING.md`](../CONTRIBUTING.md), [`SECURITY.md`](../SECURITY.md), `.github/ISSUE_TEMPLATE/` |
| **Shortcircuit XT** (`surge-synthesizer/shortcircuit-xt`) | Strict audio-thread isolation (lock-free, allocation-free) and concurrent messaging stress tests | [`tests/s88_rt_contract.cpp`](../tests/s88_rt_contract.cpp) (`s88rtcontract`) with opt-in `ScopedNoAlloc` (`S88_TEST_RT_ALLOC_GUARD`), multi-threaded producer/consumer stress, and block-size invariance |
| **Shortcircuit XT** (`host_state_tests.cpp`) | Save/load state round-trip fidelity and malformed-input resilience | [`tests/s88_state_roundtrip.cpp`](../tests/s88_state_roundtrip.cpp) (`s88stateroundtrip`) verifying bit-identical `A -> B -> C` audio across every factory song in `ui/songs/*.json` plus adversarial JSON fuzz cases |
| **Airwindows / Consolidated** (`airwindows/airwindows`, `baconpaul/airwin2rack`) | Single registry contract (`AirwinRegistry`) keeping DSP catalog and UI aligned | [`tools/dsp_registry_audit.mjs`](../tools/dsp_registry_audit.mjs) (`npm run audit:dsp`) verifying C++ enums/tables (`FX_NAMES`, `INSERT_NAMES`, `FilterLib.h`, `Wave`, `DrumModel`, `VoiceType`, `PdShape`, `PluckExcite`, `Harmony`) against `ui/model.js` |
| **Airwindows / Consolidated** | Exhaustive silence, subnormal/denormal (`1e-30f`), corner-parameter, `mix = 0` dry, and `reset()` parity checks | Embedded across every registered filter, send FX, and insert FX in `s88dspmatrix` |
| **Surge XT** & **Airwindows Consolidated** | Automated host-compliance validation (`pluginval` strictness 10 & `clap-validator`) | [`tools/validate_plugin.sh`](../tools/validate_plugin.sh) and manual `plugin-validate` workflow job |

## Real-time & DSP verification commands

```sh
# Build the three headless quality suites (no JUCE/SDL needed)
cmake -S . -B build -DS88_PLUGINS=OFF -DS88_NATIVE=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --target s88dspmatrix s88rtcontract s88stateroundtrip -j

# Run individually (with optional --list / --filter / --json)
./build/s88dspmatrix
./build/s88rtcontract
./build/s88stateroundtrip

# Or run via CTest
ctest --test-dir build -R '^(s88dspmatrix|s88rtcontract|s88stateroundtrip)$' --output-on-failure

# Unified registry + command graph + SPL + hygiene check
npm run quality:check
```

## Real bugs caught & fixed by the new suites

1. **Critical 705 KB stack overflow in `Engine::start()` (`src/stellate88/Synth.cpp:542`)**
   - Caught by `s88rtcontract` (`threaded-lock-free-stress`) crashing with `SIGBUS` inside `___chkstk_darwin` on a secondary `std::thread` (512 KB stack — the same stack budget used by real macOS/CoreAudio/DAW audio threads!).
   - Root cause: `*v.choirs[i] = Choir();` constructed a **704,800-byte (`0xac120`)** temporary `Choir` on the stack.
   - Fix: in-place re-initialization (`v.choirs[i]->~Choir(); new (v.choirs[i]) Choir();`) with **0-byte stack temporary** and **0 heap allocations**.
   - Verified with `-Wframe-larger-than=32768` (0 warnings) and `s88rtcontract` (`zero-audio-thread-allocations` + `threaded-lock-free-stress`).

2. **Incomplete `InsertProc::reset()` (`src/stellate88/Insert.cpp:115`)**
   - Caught by `s88dspmatrix`'s Airwindows-style `reset()` parity check failing on 51/57 inserts.
   - Root cause: `InsertProc::reset()` did not reset `type`, `wet`, `lat`, `w`, `lastP`, `uLast`, or zero `ring[0]` / `ring[1]`, leaving stale state after resets and after NaN healing (`hushInserts()`).
   - Fix: reset all of those fields and zero-fill the pre-allocated ring buffers (0 allocations).
   - Verified: `s88dspmatrix` now passes **8,764 / 8,764** checks in ~2.2 s.

3. **Additional verified baselines**
   - `tools/dsp_registry_audit.mjs`: **9 / 9** C++ ↔ UI DSP registries in exact parity (20 send FX, 59 inserts, 41 filters, 39 waves, 12 drum models, 39 voice types, 8 PD shapes, 4 pluck excites, 5 harmony modes).
   - `tools/command_graph_audit.mjs`: **PASS (100% mapped, 0 gaps)** across 1,563 DMAOS commands, 325 SPL actions, and 67 REPL specs.
   - `s88stateroundtrip`: **23 / 23** factory songs round-tripped **bit-identically (`A -> B -> C`)** + **11 / 11** adversarial JSON cases handled cleanly (**197 / 197** passed).
   - `s88rtcontract`: **0 audio-thread heap allocations** across `Engine::process()`, all provisioned `InsertProc`, and all `FxSlotProc`; concurrent producer/consumer lock-free stress passes with zero crashes/NaNs/heals.
   - Pre-existing warnings surfaced by `tools/code_quality_check.mjs`: `ui-home.spl` and `universal-gm.spl` exceed `spl_catalog.mjs`'s 20,000-char editor limit, and `ui/spl/strings.json` is stale; both are reported non-fatally until intentionally split/regenerated.
