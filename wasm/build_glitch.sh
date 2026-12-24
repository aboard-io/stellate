#!/bin/sh
# Builds the film's breaker for the browser: ui/video-glitch.wasm, on its own, with no JavaScript of Emscripten's
# (ui/video-glitch.js calls it). The same C++ is compiled for the machine by tests/glitch.test.mjs.
set -e
cd "$(dirname "$0")/.."
EMCC=${EMCC:-em++}
$EMCC -std=c++17 -O3 -msimd128 -fno-exceptions -fno-rtti -DNDEBUG src/vse88/Glitch.cpp -o ui/video-glitch.wasm \
  --no-entry -sSTANDALONE_WASM=1 -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=256KB -sFILESYSTEM=0 -sMALLOC=emmalloc
ls -l ui/video-glitch.wasm
