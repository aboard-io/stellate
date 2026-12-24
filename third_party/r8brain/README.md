# r8brain-free-src

Unmodified header-only sample-rate converter (v7.7) from [avaneev/r8brain-free-src](https://github.com/avaneev/r8brain-free-src/tree/5792291ad66b04e87fd61a3d92606214632c6cfc), revision `5792291ad66b04e87fd61a3d92606214632c6cfc` (2026-11-11), MIT (`LICENSE`).

Sample rate converter designed by Aleksey Vaneev of Voxengo.

Files vendored: root `*.h`, `*.inc`, `fft/fft4g.h`, and `LICENSE`. Upstream v7.7 is header-only (no `r8bbase.cpp` required); built via the `s88_r8brain` `INTERFACE` target with `R8B_PFFFT=0`. Wrapped for offline multi-channel resampling in `src/stellate88/Resampler.h`.

To update: replace the root `*.h`, `*.inc`, `fft/fft4g.h`, and `LICENSE` together, then run `s88_third_party` and `s88audio`.
