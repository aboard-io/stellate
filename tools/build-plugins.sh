#!/bin/bash
# Local macOS bundles and offline probes. No installation or registration.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ $(uname -s) == Darwin ]] || { echo 'macOS required' >&2; exit 1; }
out=build/native
export TMPDIR="$PWD/build/tmp" CLANG_MODULE_CACHE_PATH="$PWD/build/modules" CCACHE_DISABLE=1
mkdir -p "$TMPDIR" "$out"
archs='arm64;x86_64'
# Test both compiler and linker before selecting a single-architecture build.
printf 'int main(){}\n' >"$out/probe.cpp"
if ! clang++ -arch arm64 -arch x86_64 "$out/probe.cpp" -o "$out/probe"; then
  archs=$(uname -m)
  echo "Universal link unavailable. Building $archs." >&2
fi
cmake -S . -B "$out" -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_OSX_ARCHITECTURES="$archs" -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0 \
  -DS88_MAC_VSTS=ON -DS88_NATIVE_PLUGINS=ON -DS88_PLUGINS=OFF \
  -DS88_CHECK_JUCE= -DS88_PRODUCTS= -DCLAP_WRAPPER_COPY_AFTER_BUILD=OFF
# The aggregate plugins target also opens a browser.
cmake --build "$out" --parallel "${JOBS:-4}" --target plugin_binaries_target \
  clap-check au-check vst-check incoming-check notes-check lab-check editor-check suite-check set-check bank-check
base="$out/Stellate_artefacts/Release"
for name in CLAP/Stellate.clap VST3/Stellate.vst3 AU/Stellate.component Standalone/Stellate.app; do
  bundle="$base/$name"
  for arch in ${archs//;/ }; do
    lipo "$bundle/Contents/MacOS/Stellate" -verify_arch "$arch"
  done
  if [[ ${S88_UNSIGNED:-0} != 1 ]]; then
    codesign --force --sign - --timestamp=none "$bundle"
    codesign --verify --strict "$bundle"
  fi
  du -sh "$bundle"
done
