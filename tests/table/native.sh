# Run from the repository root with sh tests/table/native.sh [stress].
# Exercise the actual Unit, including its round clock, without rebuilding wasm.
set -eu
export LC_ALL=C
dir=tests/table/build-native
mkdir -p "$dir"
(
    cd "$dir"
    math=../../../third_party/musl-math
    cc -c -std=gnu99 -O2 -ffp-contract=off -fno-builtin -w \
        -U__FP_FAST_FMA -U__FP_FAST_FMAF -I"$math" \
        -include "$math/s88m_prefix.h" "$math"/*.c
    cc -c ../../../third_party/yyjson/yyjson.c
    box=../../../third_party/box3d
    cc -c -std=gnu17 -O2 -ffp-contract=off -DNDEBUG -w -I"$box"/include -I"$box"/src "$box"/src/*.c
)
src=src/stellate88
# Only the shared maths is needed from the unit registry.
sed -n '/^double tanPi(/,/^}/p' "$src"/Unit.cpp > "$dir"/tan.inc
sed -n '/^Breath breathOf(/,/^}/p' "$src"/Kinds.cpp > "$dir"/breath.inc
flags="-std=c++20 -O2 -ffp-contract=off -Ithird_party/box3d/include -D_GLIBCXX_ASSERTIONS -D_LIBCPP_HARDENING_MODE=_LIBCPP_HARDENING_MODE_EXTENSIVE"
mkdir -p "$dir"/own
for f in tests/table/native.cpp "$src"/Tabletop.cpp "$src"/Bodies.cpp "$src"/Json.cpp "$src"/Piano.cpp "$src"/PreparedStrings.cpp "$src"/FreeReed.cpp \
    "$src"/Brass.cpp "$src"/Reed.cpp "$src"/Bowed.cpp "$src"/Wood.cpp "$src"/Guitar.cpp "$src"/Struck.cpp "$src"/StruckKeys.cpp; do echo "$f"; done |
    xargs -P 4 -I{} sh -c 'c++ $1 -c "$2" -o "$3/$(basename "$2" .cpp).o" || exit 255' sh "$flags" {} "$dir"/own
c++ "$dir"/own/*.o "$dir"/[a-z_]*.o -lpthread -o "$dir"/check
"$dir"/check high
"$dir"/check "$@"
