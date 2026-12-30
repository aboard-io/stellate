#!/bin/sh
# Builds the model fitter for the browser: ui/s88fit.js + ui/s88fit.wasm and the lazy drum module
# ui/s88fit-drums.js + ui/s88fit-drums.wasm (run from anywhere; docs/FIT.md).
# The native fitter's own core (tools/fit/fit_core.cpp) with the physical models it can fit, behind the C interface in
# tools/fit/fit_wasm.cpp. It is a module by itself: the engine (wasm/build.sh, ui/s88engine.*) is not touched, and it
# needs neither threads nor shared memory: ui/fit-worker.js runs one in each worker. CLEAN=1 compiles everything.
set -e
cd "$(dirname "$0")/.."
SRC=src/stellate88
EMCC=${EMCC:-em++}
OBJ=build-fit
OUT=${S88_FIT_DIR:-ui}/s88fit
SRCS="Bowed Section Brass Reed Flue Drones FreeReed Guitar StruckKeys Piano Organ Tonewheel Modal Wood Kinds Model Json FilterLib"
DRUM_SRCS="Struck HandPercussion Kinds Model Json FilterLib"
FLAGS="-I$OBJ -I$SRC -Itools/fit -Ithird_party/pocketfft -DS88_FIT -std=c++17 -O3 -msimd128 -fno-exceptions -fno-rtti -DNDEBUG -ffp-contract=off -w"
MUSL=third_party/musl-math
MFLAGS="-std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$MUSL -include $MUSL/s88m_prefix.h -w"
YFLAGS="-std=c99 -Os -w -DYYJSON_DISABLE_FILE=1 -DYYJSON_DISABLE_INCR_READER=1 -DYYJSON_DISABLE_UTILS=1 -DYYJSON_DISABLE_NON_STANDARD=1 -Ithird_party/yyjson"
CC=${EMCC%++}; CC=${CC%em}emcc
mkdir -p $OBJ/musl "$(dirname "$OUT")"
if [ "$(cat $OBJ/flags 2>/dev/null)" != "$FLAGS" ]; then CLEAN=1; echo "$FLAGS" > $OBJ/flags; fi
{ printf '#define S88_UNITS(X)'; sed -n 's/^S88_UNIT(\([a-z0-9_]*\)).*/ X(\1)/p' $SRC/Unit*.cpp | tr -d '\n'; echo; } > $OBJ/UnitList.h.new
cmp -s $OBJ/UnitList.h.new $OBJ/UnitList.h || cp $OBJ/UnitList.h.new $OBJ/UnitList.h

# out of date: no object, or the source or a header it includes newer than it (the compiler's .d files say which)
stale() {
  if [ -n "$CLEAN" ] || [ ! -f "$2" ] || [ "$1" -nt "$2" ]; then return 0; fi
  if [ -f "$2.d" ]; then for f in $(sed -e 's/^[^:]*://' -e 's/\\$//' "$2.d"); do if [ "$f" -nt "$2" ]; then return 0; fi; done; fi
  return 1
}
# an object takes its name only once it is whole
object() { # compiler and flags, source, object
  if stale "$2" "$3"; then $1 -MMD -MF "$3.d" -c "$2" -o "$3.part" && mv "$3.part" "$3"; fi
}
JOBS=${JOBS:-3}
PIDS=""
NJOBS=0
wait_all() {
  for pid in $PIDS; do wait "$pid" || exit 1; done
  PIDS=""
  NJOBS=0
}
spawn() {
  object "$@" &
  PIDS="$PIDS $!"
  NJOBS=$((NJOBS + 1))
  if [ "$NJOBS" -ge "$JOBS" ]; then wait_all; fi
}
for n in $SRCS Struck HandPercussion; do spawn "$EMCC $FLAGS" $SRC/$n.cpp $OBJ/$n.o; done
for n in fit_core fit_wasm fit_absent fit_absent_drums; do spawn "$EMCC $FLAGS" tools/fit/$n.cpp $OBJ/$n.o; done
spawn "$EMCC $FLAGS -DS88_FIT_DRUMS" tools/fit/fit_core.cpp $OBJ/fit_core_drums.o
for f in $MUSL/*.c; do spawn "$CC $MFLAGS" $f $OBJ/musl/$(basename $f .c).o; done
spawn "$CC -std=c99 -O3 -ffp-contract=off -w" third_party/pocketfft/pocketfft.c $OBJ/pocketfft.o
spawn "$CC $YFLAGS" third_party/yyjson/yyjson.c $OBJ/yyjson.o
wait_all

OBJS=""; for n in $SRCS fit_core fit_wasm fit_absent pocketfft yyjson; do OBJS="$OBJS $OBJ/$n.o"; done
DRUM_OBJS=""; for n in $DRUM_SRCS fit_core_drums fit_wasm fit_absent_drums pocketfft yyjson; do DRUM_OBJS="$DRUM_OBJS $OBJ/$n.o"; done
NAMES=$(grep -o 's88fit_[a-z_]*(' tools/fit/fit_wasm.cpp | tr -d '(' | sort -u | sed 's/^/_/' | tr '\n' ',')
LINK_FLAGS="-O3 -msimd128 -fno-exceptions -sMODULARIZE=1 -sENVIRONMENT=web,worker,node -sFILESYSTEM=0 -sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=16MB -sSTACK_SIZE=1MB -sINCOMING_MODULE_JS_API=wasmBinary,locateFile"
$EMCC $LINK_FLAGS $OBJS $OBJ/musl/*.o -o "$OUT.js" \
  -sEXPORT_NAME=S88Fit \
  -sEXPORTED_FUNCTIONS="${NAMES}_malloc,_free" \
  -sEXPORTED_RUNTIME_METHODS=UTF8ToString,stringToUTF8,lengthBytesUTF8,HEAPF32,HEAPF64,HEAP32
$EMCC $LINK_FLAGS $DRUM_OBJS $OBJ/musl/*.o -o "${OUT}-drums.js" \
  -sEXPORT_NAME=S88FitDrums \
  -sEXPORTED_FUNCTIONS="${NAMES}_malloc,_free" \
  -sEXPORTED_RUNTIME_METHODS=UTF8ToString,stringToUTF8,lengthBytesUTF8,HEAPF32,HEAPF64,HEAP32
ls -l "$OUT.js" "$OUT.wasm" "${OUT}-drums.js" "${OUT}-drums.wasm"
