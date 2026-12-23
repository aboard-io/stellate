#!/bin/zsh
# The parts rendered: zsh tools/blender/render.sh OUT [part ...]  (see parts.py; SPP=samples, FRAMES=angles in the strip)
exec "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup --python-exit-code 1 --python "${0:h}/parts.py" -- "$@"
