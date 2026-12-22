#!/bin/sh
# The VOX-ML card mended after its training, and heard by a recogniser: tools/vox2_train/refit/run.sh TRAINED.bin OUT.bin
# (python3 with numpy, scipy and pocketsphinx; an engine built: cmake --build build/engine --target s88_engine)
set -e
here=$(cd "$(dirname "$0")" && pwd); w=$(mktemp -d)
sh "$here/tap.sh" "$w/tap"
node "$here/jobs.mjs" train | "$w/tap" "$1" "$w/frames"
python3 "$here/fit.py" "$1" "$w/fit.bin" "$w/frames"
python3 "$here/sharp.py" "$w/fit.bin" "$2"
node "$here/jobs.mjs" test 4 "$w/was" | "$w/tap" "$1"; node "$here/jobs.mjs" test 4 "$w/now" | "$w/tap" "$2"
python3 "$here/pick.py" "$w/was" "$w/now"
rm -r "$w"
