# PocketFFT (C99)

Vendored from [mreineck/pocketfft](https://github.com/mreineck/pocketfft/tree/81d171a6d5562e3aaa2c73489b70f564c633ff81) (`master` C99 branch), revision `81d171a6d5562e3aaa2c73489b70f564c633ff81` (2019-05-10), BSD-3-Clause (`LICENSE.md`).

Files vendored: `pocketfft.h`, `pocketfft.c`, `LICENSE.md`.

Local patch (for zero-allocation real-time audio use in `src/stellate88/S88Fft.h`):
- Extracted `pass_all_s(..., cmplx *ext_ch)` from `pass_all(...)` in `pocketfft.c` so callers can pass pre-allocated scratch storage (`2 * length` doubles) and avoid per-call `malloc`/`free` for smooth transform sizes (including all powers of two).
- Added `cfft_forward_scratch` and `cfft_backward_scratch` in `pocketfft.h` / `pocketfft.c`; existing `cfft_forward` / `cfft_backward` remain unchanged and pass `NULL`.

To update: replace `pocketfft.h`, `pocketfft.c`, and `LICENSE.md` together, re-apply the `pass_all_s` / `*_scratch` patch, and run `s88_third_party`, `s88micro`, `s88osc`, `s88kinds`, and `s88dac`.
