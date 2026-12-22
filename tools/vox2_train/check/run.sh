#!/bin/sh
# Does the trainer still work, without the recordings? tools/vox2_train/check/run.sh [DIR]
# The engine's own SUNG says made-up sentences (MADE=240 of them), a recogniser times them, the trainer reads them and
# trains for two rounds, and what it was told to learn is played back and picked out by the recogniser.
set -e
here=$(cd "$(dirname "$0")" && pwd); refit=$here/../refit; d=${1:-$here/../../../build/vox-check}
mkdir -p "$d/raw"; rm -f "$d"/raw/u-*.f32 "$d/cache.pt"
sh "$refit/tap.sh" "$d/tap"
node "$refit/jobs.mjs" made 5 "$d/raw/u" | "$d/tap" "$here/../../../ui/cards/vox-ml.bin"
python3 "$here/align.py" "$d"
python3 "$here/../train_vox_v4.py" --corpus-root "$d" --cache "$d/cache.pt" --out-card "$d/card.bin" --epochs 2 --adv-from 2
python3 "$here/targets.py" "$d" "$d/cache.pt" "$d"
SENTENCES=$d/sentences.txt python3 "$refit/pick.py" "$d/was" "$d/targets"
