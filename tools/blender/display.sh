#!/bin/zsh
# The displays' housings, and the panels round them, rendered and packed: zsh tools/blender/display.sh OUT [part ...]  (display.py; SPP=samples; cwebp on the PATH)
set -e
${=NICE:-taskpolicy -c utility nice -n 19} "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" --background --factory-startup -noaudio --python-exit-code 1 --python "${0:h}/display.py" -- "$@" | grep -v "Fra:\|Saved\|^ Time" || true
# ---- and as the page has them (ui/kit/parts; ui/kit/display.css and parts.css name them)
to=${0:h}/../../ui/kit/parts
pack() { if [[ -f $1 ]]; then cwebp -quiet -m 6 "${@:3}" "$1" -o "$to/$2.webp"; fi }
for n in tube scope window lens; do pack $1/dp-$n.png dp-$n -q 70 -alpha_q 70; done
for n in glass bulb neon nozzle rail bead pane; do pack $1/dp-$n.png dp-$n -q 86 -alpha_q 92; done
if [[ -f $1/dp-flip.png ]]; then cwebp -quiet -m 6 -lossless $1/dp-flip.png -o $to/dp-flip.webp; fi
for n in edge well cap capin; do pack $1/dp-$n.png dp-$n -q 80 -alpha_q 84; done
for n in cast press; do pack $1/dp-$n.png dp-$n -q 60; done
for n in paint moulded walnut hammered; do pack $1/dp-$n.png $n -q 74; done
ls -l $to/dp-*.webp $to/{paint,moulded,walnut,hammered}.webp | awk '{ all += $5 } END { print all, "bytes" }'
