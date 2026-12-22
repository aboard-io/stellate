#!/bin/sh
# Builds the tap: the engine with a program round it that renders jobs.mjs's lines, and can write each frame the voice's
# decoder saw. tools/vox2_train/refit/tap.sh OUT      (the engine first: cmake --build build/engine --target s88_engine)
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$here/../../..; w=$(mktemp -d); lib=${ENGINE:-$root/build/engine}
# Speech.cpp with a tap: each frame's speaker, sung, phoneme and progress, the decoder's state and its outputs
python3 "$here/tap.py" "$root/src/stellate88/Speech.cpp" "$w/Speech.cpp"
c++ -std=c++20 -O3 -w -I"$root/src/stellate88" -I"$root/src" "$here/tap.cpp" "$w/Speech.cpp" "$lib/libs88_engine.a" "$lib/libs88_musl_math.a" -lpthread -o "$1"
rm -r "$w"
