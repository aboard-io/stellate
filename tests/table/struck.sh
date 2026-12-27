# Run from the repository root with sh tests/table/struck.sh. Blows within one step, natively, without rebuilding wasm.
set -eu
dir=tests/table/build-native
src=src/stellate88
mkdir -p "$dir"
( cd "$dir"; math=../../../third_party/musl-math; cc -c -std=gnu99 -O2 -ffp-contract=off -fno-builtin -w -U__FP_FAST_FMA -U__FP_FAST_FMAF -I"$math" -include "$math/s88m_prefix.h" "$math"/*.c )
sed -n '/^double tanPi(/,/^}/p' "$src"/Unit.cpp > "$dir"/tan.inc
sed -n '/^Breath breathOf(/,/^}/p' "$src"/Kinds.cpp > "$dir"/breath.inc
c++ -std=c++20 -O1 -ffp-contract=off -D_GLIBCXX_ASSERTIONS tests/table/struck.cpp "$src"/Guitar.cpp "$src"/Struck.cpp "$src"/StruckKeys.cpp $(ls "$dir"/*.o | grep -v yyjson) -o "$dir"/struck
"$dir"/struck
