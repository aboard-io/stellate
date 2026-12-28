# Builds tests/table/bodies.cpp by itself (or, with MAIN and WITH set, another test and the sources it needs), with the physics engine and the engine's own maths (run from the repository's root):
#   sh tests/table/bodies.sh FOLDER              for this machine
#   CC=emcc CXX=em++ sh tests/table/bodies.sh FOLDER    for the browser: FOLDER/bodies.js
set -e
dir=$1; mkdir -p "$dir/box" "$dir/math"
BOX=third_party/box3d MATH=third_party/musl-math
case "${CC:=cc}" in (*emcc) SIMD="-msimd128 -msse2" OUT="$dir/bodies.js" MORE="-sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=2MB" ;; (*) SIMD="" OUT="${OUT:-$dir/bodies}" MORE="-lpthread" ;; esac
if [ ! -f "$dir/done" ] || [ -n "$(find $BOX $MATH tests/table/bodies.sh -newer "$dir/done" -type f | head -1)" ]; then
  export CC BOX MATH SIMD dir
  ls $BOX/src/*.c | xargs -P "${JOBS:-8}" -n1 sh -c '$CC -std=gnu17 -O2 $SIMD -ffp-contract=off -DNDEBUG -w -I$BOX/include -I$BOX/src -c "$1" -o "$dir/box/$(basename "$1" .c).o" || exit 255' sh
  ls $MATH/*.c | xargs -P "${JOBS:-8}" -n1 sh -c '$CC -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$MATH -include $MATH/s88m_prefix.h -w -c "$1" -o "$dir/math/$(basename "$1" .c).o" || exit 255' sh
  touch "$dir/done"
fi
# Compile separately. On a case-insensitive volume em++ would put
# bodies.cpp and Bodies.cpp into the same temporary object file.
${CXX:-c++} -std=c++20 -O2 $SIMD -ffp-contract=off -I$BOX/include -c src/stellate88/Bodies.cpp -o "$dir/motion.o"
${CXX:-c++} -std=c++20 -O2 $SIMD -ffp-contract=off -I$BOX/include ${MAIN:-tests/table/bodies.cpp} ${WITH:-} "$dir/motion.o" "$dir"/box/*.o "$dir"/math/*.o -o "$OUT" $MORE
