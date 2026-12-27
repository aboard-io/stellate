#!/bin/bash
# Link one focused Wasm probe against the existing build/mine engine objects.
set -eu
export EM_CACHE=$PWD/build/mine/em-cache TMPDIR=$PWD/build/mine/cache
case "${1:-}" in
  kernels) node tools/labs-kernels.mjs; source=tools/labs-kernels.cpp ;;
  review|insert|parts) source=tests/labs-$1.cpp ;;
  *) echo "usage: bash tools/labs-check.sh review|insert|parts|kernels"; exit 2 ;;
esac
objects=()
for file in build/mine/obj/*.o; do
  case "$file" in
    */WasmApi.o) continue ;;
    */Labs.o) if [ "$1" = review ]; then continue; fi ;;
  esac
  objects+=("$file")
done
em++ -std=c++17 -O3 -ffp-contract=off -msimd128 -fexceptions -fwasm-exceptions \
  -Isrc/stellate88 -Ibuild/mine "$source" "${objects[@]}" build/mine/obj/musl/*.o \
  --js-library wasm/memory.js -sSTACK_SIZE=2097152 -sINITIAL_MEMORY=64MB -o "build/mine/labs-$1.cjs"
node "build/mine/labs-$1.cjs"
