#!/bin/sh
# build/struckplay: presets through the whole engine (play.cpp)
set -e
cd "$(dirname "$0")/../../.."
c++ -std=c++17 -O2 tools/fit/struck/play.cpp build/engine/libs88_engine.a build/engine/libs88_musl_math.a -framework Accelerate -framework Foundation -o build/struckplay
