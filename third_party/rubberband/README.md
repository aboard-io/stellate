# Rubber Band Library

Unmodified sources and single-file amalgamation from [breakfastquay/rubberband](https://github.com/breakfastquay/rubberband/tree/da48b9ac0961c3ce31b85ee3f51473e1300a86fa), revision `da48b9ac0961c3ce31b85ee3f51473e1300a86fa` (2026-12-09), GPL-2.0+ (`COPYING`).

Files vendored: `single/RubberBandSingle.cpp`, `rubberband/*.h`, `src/**` (included by `RubberBandSingle.cpp` via relative paths), and `COPYING`.

Built as `s88_rubberband` with `ALREADY_CONFIGURED`, `USE_BQRESAMPLER`, `USE_BUILTIN_FFT`, `NO_THREADING`, `NO_THREAD_CHECKS`, `NO_TIMING`, and `LACK_SINCOS` so it has zero external framework or threading dependencies (including under WebAssembly with `-fexceptions -fwasm-exceptions`). Exposed offline via `s88::rubberbandStretch(...)` in `src/stellate88/Warp.h`.

To update: replace `single/RubberBandSingle.cpp`, `rubberband/`, `src/`, and `COPYING` together, then run `s88_third_party` and `s88rtcontract`.
