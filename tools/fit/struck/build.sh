#!/bin/sh
# The STRUCK voice alone, as a library the fit calls (its table the fit's): build/struckfit.dylib
set -e
cd "$(dirname "$0")/../../.."
c++ -std=c++17 -O3 -shared -fPIC -DS88_STRUCK_FIT -Isrc/stellate88 -Wall -Wextra src/stellate88/StruckKeys.cpp \
  build/engine/libs88_engine.a build/engine/libs88_musl_math.a -framework Accelerate -framework Foundation -o build/struckfit.new && mv build/struckfit.new build/struckfit.dylib
