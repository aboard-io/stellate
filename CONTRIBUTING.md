# Contributing to Stellate 88

Thank you for contributing to Stellate 88! The project is open source and designed so anyone can build, test, and improve the headless C++17 audio engine, SPL musical library, and browser/native workstation without proprietary dependencies.

## Quick start (headless C++ engine)

You only need CMake 3.22+ and a C++17 compiler (C++20 for `Scala.cpp`):

```sh
cmake -S . -B build -DS88_PLUGINS=OFF -DS88_NATIVE=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build --target s88dspmatrix s88rtcontract s88stateroundtrip -j
ctest --test-dir build -R '^(s88dspmatrix|s88rtcontract|s88stateroundtrip)$' --output-on-failure
```

All three suites use [`tests/s88_test_kit.h`](tests/s88_test_kit.h), supporting `--list`, `--filter <substr>`, and `--json`.

## Code-quality gate

Run the unified check before opening a pull request (also wired as the `code-quality-pipeline-checks` CMake target):

```sh
npm run quality:check
```

This verifies:
- **C++ ↔ UI DSP registry parity** (`tools/dsp_registry_audit.mjs`)
- **Command graph completeness** (`tools/command_graph_audit.mjs`)
- **SPL generated data & catalog parity** (`npm run spl:check`)
- **C++ header hygiene** (`#pragma once` / include guards, LF endings)
- **Hot RT path scan** (no unguarded debug prints in audio processing code)
- **`clang-format` check** on modified C++ files when `clang-format` is installed

## Real-time audio & DSP rules

1. **Zero allocations or locks on the audio thread**: `Engine::process()`, `InsertProc::process()`, and `FxSlotProc::process()` must never allocate, lock, block, or perform I/O. Heavy allocations happen in `prepare()` or `provision*()` off the audio thread and are verified by `s88rtcontract` (`S88_TEST_RT_ALLOC_GUARD`).
2. **Cross-platform determinism**: use `s88m::*` from `src/stellate88/Maths.h` instead of platform `std::sin/cos/exp/pow/...` so native plugins and WebAssembly compute bit-identically.
3. **Denormal & NaN safety**: guard feedback loops and recursive states against subnormals and non-finite inputs across 44.1–192 kHz and arbitrary block sizes (verified by `s88dspmatrix`).
4. **State compatibility**: any change to song JSON fields must preserve round-trip bit identity (verified by `s88stateroundtrip`) and gracefully clamp or reject malformed inputs.
5. **Single source of truth**: when adding a send FX, insert FX, filter, wave, drum model, or voice type, update both `src/stellate88/` and `ui/model.js` and run `npm run audit:dsp`.

## Browser / UI & SPL tests

```sh
npm ci
npm run test:daw          # Vitest + Playwright live DAW suites
node tests/spl.test.mjs   # SPL language tests
```

See [CLAUDE.md](CLAUDE.md) for fast targeted test commands and [ui/spl/README.md](ui/spl/README.md) for contributing musical tools, effects, or studies in SPL.

## Pull request checklist

- Focused tests added or updated for the change (`tests/s88_test_kit.h` or `tests/daw/`)
- `npm run quality:check` passes
- C++ changes follow `.clang-format` (4-space indent, 120 columns, LF endings)
- Plugin bundle validation passes when modifying plugin wrapper code (`tools/validate_plugin.sh`)
