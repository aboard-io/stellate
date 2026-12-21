#!/bin/sh
# The VOX-ML card mended after its training, and heard by a recogniser: tools/vox2_train/refit/run.sh TRAINED.bin OUT.bin
# (python3 with numpy, scipy and pocketsphinx; an engine built: cmake --build build/engine --target s88_engine)
set -e
here=$(cd "$(dirname "$0")" && pwd); root=$here/../../..; w=$(mktemp -d); lib=${ENGINE:-$root/build/engine}
# Speech.cpp with a tap: each frame's speaker, sung, phoneme and progress, the decoder's state and its outputs
python3 "$here/tap.py" "$root/src/stellate88/Speech.cpp" "$w/Speech.cpp"
c++ -std=c++20 -O3 -w -I"$root/src/stellate88" -I"$root/src" "$here/tap.cpp" "$w/Speech.cpp" "$lib/libs88_engine.a" "$lib/libs88_musl_math.a" -lpthread -o "$w/tap"
node "$here/jobs.mjs" train | "$w/tap" "$1" "$w/frames"
python3 "$here/fit.py" "$1" "$w/fit.bin" "$w/frames"
python3 "$here/sharp.py" "$w/fit.bin" "$2"
node "$here/jobs.mjs" test 4 "$w/was" | "$w/tap" "$1"; node "$here/jobs.mjs" test 4 "$w/now" | "$w/tap" "$2"
python3 "$here/pick.py" "$w/was" "$w/now"
rm -r "$w"
