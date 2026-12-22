#!/bin/sh
# VOX-ML trained again from the recordings, in one command: tools/vox2_train/retrain.sh [CORPUS_DIR] [OUT.bin]
# Fetches the five CMU Arctic speakers (http://festvox.org/cmu_arctic/) unless they are there already, then trains.
# On a Mac it uses the GPU. The new card is written beside the shipped one's and does not replace it.
set -e
root=$(cd "$(dirname "$0")/../.." && pwd); corpus=${1:-$root/build/vox-corpus}; out=${2:-$root/build/vox-ml-new.bin}
mkdir -p "$corpus" "$(dirname "$out")"
for s in bdl slt rms clb jmk; do
    d=cmu_us_${s}_arctic
    [ -d "$corpus/$d/lab" ] && continue
    echo "fetching $d"
    curl -fL --retry 3 -o "$corpus/$d.part" "http://festvox.org/cmu_arctic/cmu_arctic/packed/$d-0.95-release.tar.bz2"   # (packed/ alone has no labels)
    tar -xjf "$corpus/$d.part" -C "$corpus"; rm "$corpus/$d.part"
    [ -d "$corpus/$d/lab" ] || { echo "$d has no lab folder in $corpus" >&2; exit 1; }
done
venv=$root/build/vox-venv
[ -x "$venv/bin/python" ] || python3 -m venv "$venv"
"$venv/bin/python" -c 'import torch, numpy' 2>/dev/null || "$venv/bin/pip" install -q torch numpy
"$venv/bin/python" "$root/tools/vox2_train/train_vox_v4.py" --corpus-root "$corpus" --cache "$corpus/v5_cache.pt" --out-card "$out"
echo "wrote $out"
