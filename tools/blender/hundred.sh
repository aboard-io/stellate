#!/bin/zsh
# The series 100's parts rendered and packed: zsh tools/blender/hundred.sh OUT [part ...]  (hundred.py; SPP=samples; cwebp on the PATH)
set -e
"${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python "${0:h}/hundred.py" -- "$@" | grep -v "^Fra:\|^Saved\|^ Time"
for f in "$1"/{knob-dome,knob-bell,hundred-stage,hundred-touch,jack-hex}.png; do [[ -f $f ]] || continue
  q=86; [[ $f == *touch* ]] && q=72; cwebp -quiet -m 6 -q $q -sharp_yuv -alpha_q 100 "$f" -o "${0:h}/../../ui/kit/parts/${f:t:r}.webp"; done
ls -l "${0:h}"/../../ui/kit/parts/{knob-dome,knob-bell,hundred-*,jack-hex}.webp
