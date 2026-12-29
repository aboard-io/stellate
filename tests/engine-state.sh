# Focused native DSP checks. Run from the root after the private WASM build.
# sh tests/engine-state.sh carry|strings|impact|worker
set -eu
dir=build/engine-state
src=src/stellate88
math=third_party/musl-math
mkdir -p "$dir"
if [ ! -f "$dir/math.a" ] || [ -n "$(find "$math" -newer "$dir/math.a" -type f | head -1)" ]; then
    for file in "$math"/*.c; do
        ${CC:-cc} -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF \
            -I"$math" -include "$math/s88m_prefix.h" -w -c "$file" -o "$dir/$(basename "$file" .c).o"
    done
    ar rcs "$dir/math.a" "$dir"/*.o
fi
case $(uname) in
    Darwin) strip=-Wl,-dead_strip ;;
    *) strip=-Wl,--gc-sections ;;
esac
case "$1" in
    carry) sources="tests/singer-carry.cpp $src/SingerPlan.cpp $src/SingerPhrase.cpp" ;;
    strings) sources="tests/string-state.cpp tests/section-state.cpp $src/Wood.cpp" ;;
    worker) sources="tests/worker-state.cpp $src/AudioGraph.cpp" ;;
    impact) sources="tests/table/impact-state.cpp $src/PreparedStrings.cpp $src/Piano.cpp" ;;
    *) exit 2 ;;
esac
${CXX:-clang++} -std=c++20 -O1 -g -ffp-contract=off -ffunction-sections -fdata-sections "$strip" \
    -fsanitize=address,undefined -fno-sanitize-recover=all -Ibuild/engine/obj -Ithird_party/box3d/include \
    $sources "$dir/math.a" -o "$dir/$1"
"$dir/$1"
