#!/bin/sh
# Builds the STELLATE 88 engine for the browser: ui/s88engine.js + ui/s88engine.wasm (run from anywhere).
# The same C++ as the plugin (src/stellate88, without Plugin.cpp), behind the C API in WasmApi.cpp.
# S88_ENGINE_DIR=build keeps a test engine separate from the shipping files.
# Needs Emscripten (em++). The module runs in an AudioWorklet (ui/worklet.js) and in node (tests/wasm.test.mjs).
# Incremental: each file compiles to build-wasm/<name>.o, again only when it or a header it includes changed (the
# compiler's .d files say which), all at once on every core; then the link. CLEAN=1 compiles everything.
set -e
cd "$(dirname "$0")/.."
SRC=src/stellate88
EMCC=${EMCC:-em++}
OBJ=build-wasm
if [ -n "$S88_ENGINE_DIR" ]; then OBJ="$S88_ENGINE_DIR/obj"; fi
# every engine source but the plugin's own (Plugin.cpp and AppInput.cpp, and Files.cpp: the desktop's disk): a new file needs no line here
SRCS=$(for f in $SRC/*.cpp; do n=$(basename $f .cpp); case $n in (Plugin|Files|AppInput) ;; (*) echo $n ;; esac; done)
# Optional multi-core WebAssembly threads (requires COOP/COEP headers, e.g. node tools/serve.mjs):
#   MT=1 sh wasm/build.sh   -> outputs ui/s88engine-mt.js + ui/s88engine-mt.wasm
#   sh wasm/build.sh        -> outputs ui/s88engine.js + ui/s88engine.wasm (default single-threaded)
THREAD_FLAGS=""
OUT_BASE="${S88_ENGINE_DIR:-ui}/s88engine"
if [ -n "$MT" ] || [ -n "$PTHREADS" ]; then
  THREAD_FLAGS="-pthread -sUSE_PTHREADS=1 -sPTHREAD_POOL_SIZE=4"
  OBJ=build-wasm-mt
  OUT_BASE="${S88_ENGINE_DIR:-ui}/s88engine-mt"
fi
# the list of the Table's things comes first: an engine built with an old one leaves the new things out, and says nothing
node tools/table-things.mjs >/dev/null || exit 1
mkdir -p "${S88_ENGINE_DIR:-ui}"
CFLAGS="-I$OBJ -Ithird_party/box3d/include -std=c++17 -O3 -msimd128 -fno-exceptions -DNDEBUG -ffp-contract=off $THREAD_FLAGS" # (off, as CMakeLists.txt: nothing fuses, here or in the plugin; ENGINE-REVIEW change 10)
# the engine's maths (src/stellate88/Maths.h): musl's, renamed s88m_*, built as CMakeLists.txt builds s88_musl_math
MUSL=third_party/musl-math
MFLAGS="-std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF -I$MUSL -include $MUSL/s88m_prefix.h -w"

# (other flags, another compiler: start over)
mkdir -p $OBJ
STAMP="$CFLAGS $($EMCC --version | head -1)"
if [ -n "$CLEAN" ] || [ "$(cat $OBJ/flags 2>/dev/null)" != "$STAMP" ]; then rm -f $OBJ/*.o $OBJ/*.d; echo "$STAMP" > $OBJ/flags; fi

# what is out of date: no object, or the source or a header it includes newer than it
# the units' list, from the S88_UNIT lines of their own files (tools/units.cmake does the same for the native build)
{ echo "// written by wasm/build.sh from the S88_UNIT lines of the units' files"; printf '#define S88_UNITS(X)'; sed -n 's/^S88_UNIT(\([a-z0-9_]*\)).*/ X(\1)/p' $SRC/Unit*.cpp | tr -d '\n'; echo; } > $OBJ/UnitList.h.new
if cmp -s $OBJ/UnitList.h.new $OBJ/UnitList.h; then rm $OBJ/UnitList.h.new; else mv $OBJ/UnitList.h.new $OBJ/UnitList.h; fi

STALE=""
for n in $SRCS; do
  o=$OBJ/$n.o; d=$OBJ/$n.d
  if [ "$n" = Scala ]; then
    if [ ! -f "$o" ] || [ "$SRC/Scala.cpp" -nt "$o" ] || [ wasm/build.sh -nt "$o" ] ||
       [ -n "$(find third_party/surge-tunings "$SRC" -name '*.h' -newer "$o" | head -1)" ]; then
      $EMCC $CFLAGS -std=c++20 -fexceptions -fwasm-exceptions -Ithird_party/surge-tunings -c "$SRC/Scala.cpp" -o "$o"
    fi
    continue
  fi
  if [ ! -f $o ] || [ ! -f $d ]; then STALE="$STALE $n"; continue; fi
  for f in $(sed -e 's/^[^:]*://' -e 's/\\$//' $d); do
    if [ ! -f "$f" ] || [ "$f" -nt $o ]; then STALE="$STALE $n"; break; fi
  done
done

if [ -n "$STALE" ]; then
  echo "compiling:$STALE"
  JOBS=${JOBS:-$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 8)}
  export EMCC CFLAGS OBJ SRC # (each name as $1: xargs -I caps its command's length. Under another name until it is whole)
  printf '%s\n' $STALE | xargs -P "$JOBS" -n1 sh -c '$EMCC $CFLAGS -MMD -MF $OBJ/$1.d -c $SRC/$1.cpp -o $OBJ/$1.part.o && mv $OBJ/$1.part.o $OBJ/$1.o || exit 255' sh
fi

# the maths library: a file again only when it or a header here is newer than its object
EMC=${EMCC%++}; EMC=${EMC%em}emcc
mkdir -p $OBJ/musl
MSTALE=""
for f in $MUSL/*.c; do n=$(basename $f .c); o=$OBJ/musl/$n.o
  if [ ! -f $o ] || [ $f -nt $o ] || [ -n "$(find $MUSL/*.h wasm/build.sh -newer $o 2>/dev/null)" ]; then MSTALE="$MSTALE $n"; fi
done
if [ -n "$MSTALE" ]; then
  echo "compiling maths:$MSTALE"
  export EMC MFLAGS MUSL OBJ # (each name as $1: xargs -I caps its command's length)
  printf '%s\n' $MSTALE | xargs -P "${JOBS:-8}" -n1 sh -c '$EMC $MFLAGS -c $MUSL/$1.c -o $OBJ/musl/$1.o || { rm -f $OBJ/musl/$1.o; exit 255; }' sh
  STALE="$STALE musl"
fi

# vendored third-party C/C++ libraries (pocketfft, yyjson)
POCKET=third_party/pocketfft
if [ ! -f "$OBJ/pocketfft.o" ] || [ "$POCKET/pocketfft.c" -nt "$OBJ/pocketfft.o" ] || [ "$POCKET/pocketfft.h" -nt "$OBJ/pocketfft.o" ] || [ wasm/build.sh -nt "$OBJ/pocketfft.o" ]; then
  echo "compiling: pocketfft"
  $EMC -std=c99 -O3 -ffp-contract=off -w -I$POCKET $THREAD_FLAGS -c "$POCKET/pocketfft.c" -o "$OBJ/pocketfft.o"
  STALE="$STALE pocketfft"
fi
YYJSON=third_party/yyjson
if [ ! -f "$OBJ/yyjson.o" ] || [ "$YYJSON/yyjson.c" -nt "$OBJ/yyjson.o" ] || [ "$YYJSON/yyjson.h" -nt "$OBJ/yyjson.o" ] || [ wasm/build.sh -nt "$OBJ/yyjson.o" ]; then
  echo "compiling: yyjson"
  $EMC -std=c99 -Os -ffp-contract=off -w -include src/stellate88/JsonRatio.h -DYYJSON_READER_ESTIMATED_MINIFY_RATIO=s88_json_ratio -DYYJSON_READER_ESTIMATED_PRETTY_RATIO=s88_json_ratio -DYYJSON_DISABLE_FILE=1 -DYYJSON_DISABLE_INCR_READER=1 -DYYJSON_DISABLE_UTILS=1 -DYYJSON_DISABLE_NON_STANDARD=1 -I$YYJSON $THREAD_FLAGS -c "$YYJSON/yyjson.c" -o "$OBJ/yyjson.o"
  STALE="$STALE yyjson"
fi

# the engine that moves what is on the Table (docs/PHYSICS.md): Box3D, as one library, and again only when a file of it is newer
BOX=third_party/box3d
if [ ! -f "$OBJ/box3d.o" ] || [ -n "$(find $BOX wasm/build.sh -newer "$OBJ/box3d.o" -type f 2>/dev/null | head -1)" ]; then
  echo "compiling: box3d"
  mkdir -p $OBJ/box3d
  export EMC BOX OBJ THREAD_FLAGS
  ls $BOX/src/*.c | xargs -P "${JOBS:-8}" -n1 sh -c '$EMC -std=gnu17 -O3 -msimd128 -msse2 -ffp-contract=off -DNDEBUG -w -I$BOX/include -I$BOX/src $THREAD_FLAGS -c "$1" -o "$OBJ/box3d/$(basename "$1" .c).o" || exit 255' sh
  $EMC -r $OBJ/box3d/*.o -o "$OBJ/box3d.o"
  STALE="$STALE box3d"
fi

OBJS=""; for n in $SRCS; do OBJS="$OBJS $OBJ/$n.o"; done
OBJS="$OBJS $(ls $OBJ/musl/*.o | tr '\n' ' ') $OBJ/pocketfft.o $OBJ/yyjson.o $OBJ/box3d.o"
# (nothing compiled and the module newer than every object, post.js and this script: nothing to link)
if [ -z "$STALE" ] && [ -f "${OUT_BASE}.wasm" ] && [ -z "$(find $OBJ/*.o wasm/post.js wasm/started.js wasm/memory.js wasm/build.sh -newer "${OUT_BASE}.wasm" 2>/dev/null)" ]; then
  echo "up to date"; ls -l "${OUT_BASE}.js" "${OUT_BASE}.wasm"; exit 0
fi
# The engine's memory: 64 MB, and more only for a song that needs it, in one step as it is opened (src/stellate88/Heap.h,
# wasm/memory.js). What does not fit in all of it is refused, and the song plays on (malloc answers 0, and does not stop the
# engine). S88_HEAP=96: another amount to begin with. S88_HEAP=grow: as it likes, to measure with, in a folder of its own (S88_ENGINE_DIR)
HEAP_FLAGS="-sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=${S88_HEAP:-64}MB -sMAXIMUM_MEMORY=256MB -sABORTING_MALLOC=0 --js-library wasm/memory.js"
[ "$S88_HEAP" != grow ] || HEAP_FLAGS="-sALLOW_MEMORY_GROWTH=1 -sINITIAL_MEMORY=64MB -sMAXIMUM_MEMORY=2GB -sABORTING_MALLOC=0 --js-library wasm/memory.js"
$EMCC $CFLAGS -fexceptions -fwasm-exceptions $OBJS \
  --post-js wasm/started.js --extern-post-js wasm/post.js -o "${OUT_BASE}.js" \
  -sMODULARIZE=1 -sEXPORT_NAME=S88Engine -sENVIRONMENT=web,worker,node $THREAD_FLAGS \
  $HEAP_FLAGS -sSTACK_SIZE=2MB \
  -sFILESYSTEM=0 -sINCOMING_MODULE_JS_API=wasmBinary,instantiateWasm,locateFile,print,printErr \
  -sEXPORTED_FUNCTIONS=_s88_init,_s88_load_library,_s88_load_tables,_s88_load_card,_s88_need,_s88_piece,_s88_pieces_done,_s88_lacked,_s88_call,_s88_midi,_s88_live,_s88_process,_s88_out_left,_s88_out_right,_s88_in_left,_s88_in_right,_s88_input,_s88_status,_s88_status_numbers,_s88_idle,_s88_resting,_s88_midi_out,_s88_midi_out_data,_s88_host_clock,_s88_stems,_s88_stem_layout,_s88_take_put,_s88_take_part,_s88_take_part_frames,_s88_tap_watch,_s88_tap_stop,_s88_tap_stop_all,_s88_tap_active,_s88_tap_pack,_s88_tap_data,_s88_tap_error,_s88_heap,_s88_heap_top,_s88_heap_ask,_malloc,_free \
  -sEXPORTED_RUNTIME_METHODS=UTF8ToString,stringToUTF8,lengthBytesUTF8,HEAPU8,HEAP32,HEAPF32
ls -l "${OUT_BASE}.js" "${OUT_BASE}.wasm"
