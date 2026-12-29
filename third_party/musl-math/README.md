# musl's maths, for the STELLATE 88 engine

The engine's transcendental functions (sin, cos, tan, exp, exp2, expm1, log, log2, log10, log1p, pow, tanh, sinh,
cosh, atan, atan2, asin, hypot, each in double and float), so the plugin (macOS's clang) and the browser (emscripten)
compute every value alike, bit for bit. Without it macOS's libm and emscripten's musl disagree in the last bit of every
one of them, and the demos rendered -52 to -61 dBFS apart.

- **Source**: musl 1.2.5, the v1.2.5 snapshot from git.musl-libc.org, 2026-12-08: `src/math/*.c` and `*_data.h` for
  the functions above and their helpers, `src/internal/libm.h`, `arch/generic/fp_arch.h`, `COPYRIGHT`.
- **Licence**: MIT (COPYRIGHT, in full). Credited in ui/CREDITS.txt, section 7.
- **Unchanged**: every file copied from musl is as it was.
- **Ours**: `s88m_prefix.h` (forced in front of every file: `hidden`, and every symbol renamed `s88m_*`, so nothing meets
  the platform's libm), `features.h` and `endian.h` (stand-ins for musl's own headers), this file.
- **How it is built** (CMakeLists.txt `s88_musl_math`, wasm/build.sh the same flags): `-std=gnu99 -O2 -ffp-contract=off
  -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -include s88m_prefix.h`. With `__FP_FAST_FMA` undefined musl takes the
  same path on arm64 as in wasm (which has no fused multiply-add).
- **Used through** src/stellate88/Maths.h: `s88m::sin` where `std::sin` would be, with std's overloads.
- **A function added**: copy its file (and any helper it calls) from musl, then `sh tools/musl_prefix.sh` to regenerate
  s88m_prefix.h, and add it to Maths.h.
- **Checked by** ctest `s88wasmvsnative`: every demo song through both builds, bit for bit.
