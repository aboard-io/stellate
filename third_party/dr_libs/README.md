# dr_libs

Unmodified single-header decoders from [mackron/dr_libs](https://github.com/mackron/dr_libs/tree/dfbebc36e7a17a0f9511798c1bd77d96f0e74413), revision `dfbebc36e7a17a0f9511798c1bd77d96f0e74413` (2026-11-26), MIT-0 / Public Domain (`LICENSE`).

Files vendored: `dr_wav.h`, `dr_flac.h`, `dr_mp3.h`, `LICENSE`.

Compiled exclusively inside `src/stellate88/Audio.cpp` with `DR_WAV_NO_STDIO`, `DR_FLAC_NO_STDIO`, and `DR_MP3_NO_STDIO` for Emscripten `-sFILESYSTEM=0` compatibility.

To update: replace the three headers and `LICENSE` together, then run `s88_third_party`, `s88audio`, and `s88import`.
