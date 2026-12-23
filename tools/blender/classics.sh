#!/bin/zsh
# The classics' parts rendered and packed: zsh tools/blender/classics.sh OUT [part ...]  (classics.py; SPP=samples; cwebp on the PATH)
set -e
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python "${0:h}/classics.py" -- "$@" | grep -v "^Fra:\|^Saved\|^ Time"
for f in "$1"/cl-*.png; do cwebp -quiet -m 6 -q 86 -sharp_yuv -alpha_q 100 "$f" -o "${0:h}/../../ui/kit/parts/${f:t:r}.webp"; done
ls -l "${0:h}"/../../ui/kit/parts/cl-*.webp
