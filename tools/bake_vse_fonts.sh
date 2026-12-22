#!/bin/sh
# Bakes the VSE-88's type ROM (docs/STELLATE88.md 43.10): src/vse88/VseFontData.inc (checked in, so a build needs
# neither the outlines nor the tool) from the three OFL outlines in tools/fonts: SANS (Archivo Black), WIDE (Michroma,
# made heavier), SERIF (Playfair Display at its default weight, made heavier), each at 64 pixels.
#   tools/bake_vse_fonts.sh      (needs stb_truetype.h: STB=the folder it is in)
set -e
cd "$(dirname "$0")/.."
STB=${STB:?the folder stb_truetype.h is in}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
c++ -std=c++17 -O2 -I "$STB" tools/vse_fontbake.cpp -o "$TMP/vse_fontbake"
"$TMP/vse_fontbake" src/vse88/VseFontData.inc --what="the VSE-88's type ROM" \
  sans:tools/fonts/ArchivoBlack-Regular.ttf:64 wide:tools/fonts/Michroma-Regular.ttf:64:bold serif:tools/fonts/PlayfairDisplay.ttf:64:bold
echo "wrote src/vse88/VseFontData.inc ($(wc -c < src/vse88/VseFontData.inc) bytes)"
