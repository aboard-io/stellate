#!/bin/bash
# Link one focused Wasm probe against the existing wasm/build.sh objects.
set -eu
export EM_CACHE=$PWD/build/mine/em-cache TMPDIR=$PWD/build/mine/cache
case "${1:-}" in
  kernels) node tools/labs-kernels.mjs; source=tools/labs-kernels.cpp ;;
  review|insert|parts|beat) source=tests/labs-$1.cpp ;;
  *) echo "usage: bash tools/labs-check.sh review|insert|parts|beat|kernels"; exit 2 ;;
esac
objects=()
# Incremental builds can leave objects from sources removed on another branch.
for file in build-wasm/*.o; do
  case "$file" in
    */WasmApi.o|*/Plugin.o|*/AppInput.o|*/Files.o) continue ;;
    */yyjson.o|*/pocketfft.o) ;;
    */Labs.o) if [ "$1" = review ]; then continue; fi ;;
    *) [ -f "src/stellate88/$(basename "$file" .o).cpp" ] || continue ;;
  esac
  objects+=("$file")
done
em++ -std=c++17 -O3 -ffp-contract=off -msimd128 -fexceptions -fwasm-exceptions \
  -Isrc/stellate88 -Ibuild/mine "$source" "${objects[@]}" build-wasm/musl/*.o \
  --js-library wasm/memory.js -sSTACK_SIZE=2097152 -sINITIAL_MEMORY=64MB -o "build/mine/labs-$1.cjs"
node "build/mine/labs-$1.cjs"
