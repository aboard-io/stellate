#!/bin/sh
# Bakes the VSE-88's TYPE CARTRIDGE 1 (docs/STELLATE88.md 43.13): src/vse88/VseCartData.inc (checked in, so a build
# needs neither the outlines nor the tool) from eight OFL outlines in tools/fonts, the station-ident families of 1988,
# each at 64 pixels, the same way as the type ROM (tools/bake_vse_fonts.sh).
#   tools/bake_vse_cart.sh      (needs stb_truetype.h: STB=the folder it is in)
set -e
cd "$(dirname "$0")/.."
STB=${STB:?the folder stb_truetype.h is in}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
c++ -std=c++17 -O2 -I "$STB" tools/vse_fontbake.cpp -o "$TMP/vse_fontbake"
"$TMP/vse_fontbake" src/vse88/VseCartData.inc --table=CART_FONTS --what="the VSE-88's TYPE CARTRIDGE 1" \
  --credit="Oswald, Varela Round, Pacifico, Orbitron, Zilla Slab, VT323, Racing Sans One and Saira Stencil One" \
  news:tools/fonts/Oswald.ttf:64:bold round:tools/fonts/VarelaRound-Regular.ttf:64:bold script:tools/fonts/Pacifico-Regular.ttf:64 \
  techno:tools/fonts/Orbitron.ttf:64:bold slab:tools/fonts/ZillaSlab-Bold.ttf:64 terminal:tools/fonts/VT323-Regular.ttf:64 \
  sport:tools/fonts/RacingSansOne-Regular.ttf:64 stencil:tools/fonts/SairaStencilOne-Regular.ttf:64
echo "wrote src/vse88/VseCartData.inc ($(wc -c < src/vse88/VseCartData.inc) bytes)"
