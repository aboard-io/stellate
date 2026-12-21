# Security Policy

## Reporting a vulnerability

If you discover a security vulnerability in Stellate 88—especially in parsers or loaders handling untrusted input—please report it privately via GitHub Security Advisories instead of opening a public issue.

Areas of particular sensitivity:
- **Song & preset JSON parsing** (`src/stellate88/Json.cpp`, `src/stellate88/Model.cpp`, `src/stellate88/Song3.cpp`)
- **Audio, sample, and card file loaders** (WAV/AIFF/SF2/SYX/ROM cards, `src/stellate88/Files.cpp`, `src/stellate88/Samples.cpp`)
- **Scala tuning imports** (`src/stellate88/Scala.cpp`, `third_party/surge-tunings/`)
- **DSP-88 & VSE-88 microcode verifiers** (`src/stellate88/Micro.cpp`, `ui/os/core/micro.js`)
- **Floppy PNG & media decoding**

## Fuzzing & sanitizers

Stellate 88 ships AddressSanitizer + UndefinedBehaviorSanitizer libFuzzer targets configured in [`tests/fuzz/fuzz.cmake`](tests/fuzz/fuzz.cmake):

```sh
cmake -S . -B build-fuzz -G Ninja -DS88_FUZZ=ON \
  -DCMAKE_CXX_COMPILER=clang++ -DCMAKE_C_COMPILER=clang
ninja -C build-fuzz
ctest --test-dir build-fuzz --output-on-failure
```

Targets cover `fuzz_json`, `fuzz_song`, `fuzz_loaders`, `fuzz_commands`, and `fuzz_vse`.
If you find a crashing or UB-triggering input, include the minimized reproducer so it can be added to `tests/fuzz/regressions/`.

## Supported versions

Security fixes are applied to the current development branch and upcoming releases.
