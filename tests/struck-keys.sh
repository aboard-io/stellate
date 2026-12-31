# After building s88_engine in a Release build, run from the repository root.
set -eu
B=${S88_ENGINE_DIR:-build/keys-engine}/native
CXX=${CXX:-c++}
flags="-std=c++17 -O2 -ffp-contract=off -Wall -Wextra -Werror -Isrc/stellate88 -Ithird_party/box3d/include"
platform=""
if [ "$(uname -s)" = Darwin ] && grep -q '^S88_USE_ACCELERATE:BOOL=ON' "$B/CMakeCache.txt"; then
    platform="-DS88_USE_ACCELERATE=1 -framework Accelerate"
fi
"$CXX" $flags tests/struck-keys.cpp src/stellate88/StruckKeys.cpp "$B/libs88_musl_math.a" -o "$B/keys"
"$B/keys"
"$CXX" $flags tests/struck-track.cpp "$B/libs88_engine.a" "$B/libs88_micro.a" "$B/libs88_dsp_core.a" \
    "$B/libs88_musl_math.a" "$B/libs88_pocketfft.a" "$B/libs88_yyjson.a" "$B/libs88_box3d.a" $platform -pthread -o "$B/keys-track"
"$B/keys-track"
