#!/bin/sh
# The hand on the Table (wasm/hand.cpp) as ui/table/hand.wasm. It is kept with the page's files: build it again, and commit it, when that file,
# table/Shapes.h, table/Solid.h or third_party/box3d has changed.   sh wasm/hand.sh
set -e
cd "$(dirname "$0")/.."
OBJ=${S88_HAND_OBJ:-build/hand}; OUT=${1:-ui/table/hand.wasm}; MUSL=third_party/musl-math
mkdir -p $OBJ
FLAGS="-O2 -msimd128 -msse2 -ffp-contract=off -DNDEBUG -DB3_MAX_WORLDS=2 -w -flto"
export FLAGS OBJ MUSL
ls third_party/box3d/src/*.c | xargs -P "${JOBS:-4}" -n1 sh -c 'emcc -std=gnu17 $FLAGS -Ithird_party/box3d/include -Ithird_party/box3d/src -c "$1" -o "$OBJ/$(basename "$1" .c).o" || exit 255' sh
for f in $MUSL/*.c; do echo "$f"; done | xargs -P "${JOBS:-4}" -n1 sh -c 'emcc -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$MUSL -include $MUSL/s88m_prefix.h -w -c "$1" -o "$OBJ/m_$(basename "$1" .c).o" || exit 255' sh
em++ -std=c++17 $FLAGS -fno-exceptions -fno-rtti -Isrc/stellate88 -Ithird_party/box3d/include wasm/hand.cpp $OBJ/*.o -o "$OUT" \
  -sSTANDALONE_WASM -sFILESYSTEM=0 -sINITIAL_MEMORY=4MB -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=256KB --no-entry
ls -l "$OUT"
