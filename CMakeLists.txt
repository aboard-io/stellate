cmake_minimum_required(VERSION 3.22)
project(emuvst VERSION 0.1.0 LANGUAGES C CXX)

# ccache when it is there (brew install ccache): a fresh worktree's build, and a branch switched back to, reuse the
# objects any checkout already compiled
find_program(CCACHE_PROGRAM ccache)
if(CCACHE_PROGRAM)
  set(CMAKE_C_COMPILER_LAUNCHER ${CCACHE_PROGRAM})
  set(CMAKE_CXX_COMPILER_LAUNCHER ${CCACHE_PROGRAM})
endif()

# Link-time optimisation for the plugins (JUCE's recommended flags): on for releases; a working build turns it off
# (cmake -B build -DS88_LTO=OFF), because each plugin's link takes about 50 s with it and ccache cannot keep links
option(S88_LTO "Link the plugins with link-time optimisation" ON)
set(S88_LTO_FLAGS $<$<BOOL:${S88_LTO}>:juce::juce_recommended_lto_flags>)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)

# Composable JUCE-free static libraries (downstream projects can link s88_dsp_core, s88_micro, or all of s88_engine)
set(S88_DSP_CORE_SOURCES
  src/stellate88/Json.cpp src/stellate88/Eq.cpp src/stellate88/Filter.cpp src/stellate88/FilterLib.cpp
  src/stellate88/Reverb.cpp src/stellate88/Antialias.cpp src/stellate88/Converter.cpp
  src/stellate88/Glottis.cpp src/stellate88/FmVoice.cpp)
set(S88_MICRO_SOURCES
  src/stellate88/Micro.cpp src/stellate88/MicroFrame.cpp src/stellate88/MicroRest.cpp)

# The STELLATE 88 engine's sources (plain C++17: the plugin, the tests, WebAssembly and the fuzzers build them)
set(S88_ENGINE_SOURCES
  src/stellate88/FreeForm.cpp src/stellate88/Model.cpp src/stellate88/Samples.cpp src/stellate88/Regions.cpp
  src/stellate88/Fx.cpp src/stellate88/FxPack.cpp src/stellate88/Doomed.cpp src/stellate88/Turning.cpp src/stellate88/FxLib.cpp src/stellate88/Engine.cpp src/stellate88/Parts.cpp src/stellate88/Heap.cpp src/stellate88/Reckon.cpp src/stellate88/Studio.cpp
  src/stellate88/Tables.cpp src/stellate88/Phonemes.cpp src/stellate88/Words.cpp src/stellate88/CmuDict.cpp src/stellate88/Speech.cpp src/stellate88/Drums.cpp src/stellate88/DrumsMore.cpp src/stellate88/Synth.cpp src/stellate88/Neural9.cpp
  src/stellate88/Harmony.cpp src/stellate88/Octave.cpp src/stellate88/Mangles.cpp src/stellate88/Life.cpp src/stellate88/Insert.cpp src/stellate88/Sequencer.cpp
  src/stellate88/Live.cpp src/stellate88/Hands.cpp src/stellate88/MidiOut.cpp src/stellate88/Perform.cpp src/stellate88/Lanes.cpp src/stellate88/Process.cpp src/stellate88/Commands.cpp
  src/stellate88/Song3.cpp src/stellate88/Audio.cpp src/stellate88/Stretch.cpp src/stellate88/TakeEdit.cpp src/stellate88/StudioTakes.cpp src/stellate88/StudioPieces.cpp src/stellate88/StudioStreams.cpp src/stellate88/StudioTape.cpp src/stellate88/StudioStatus.cpp src/stellate88/TapeTable.cpp src/stellate88/TapeAir.cpp src/stellate88/Weather.cpp src/stellate88/AdvanceNotice.cpp src/stellate88/Pitch.cpp src/stellate88/SurgicalEq.cpp src/stellate88/SungTake.cpp src/stellate88/TapeHeads.cpp src/stellate88/TapeMotion.cpp src/stellate88/Warp.cpp src/stellate88/Looper.cpp src/stellate88/Fold.cpp src/stellate88/Chords.cpp src/stellate88/Files.cpp src/stellate88/Spatial.cpp src/stellate88/Stage.cpp src/stellate88/VoiceSimd.cpp src/stellate88/OscLib.cpp src/stellate88/Furnace.cpp src/stellate88/Labs.cpp
  src/stellate88/Prof.cpp src/stellate88/Taps.cpp src/stellate88/Mix.cpp src/stellate88/Master.cpp src/stellate88/Remix.cpp src/stellate88/Dests.cpp src/stellate88/SmartMix.cpp src/stellate88/SmartListen.cpp src/stellate88/SmartClear.cpp src/stellate88/SmartEq.cpp
  src/stellate88/Kinds.cpp src/stellate88/KindVoice.cpp src/stellate88/Wind.cpp src/stellate88/Bowed.cpp src/stellate88/Section.cpp src/stellate88/Wood.cpp src/stellate88/FreeReed.cpp src/stellate88/HandPercussion.cpp src/stellate88/MaterialVoice.cpp src/stellate88/Modal.cpp src/stellate88/Scanned.cpp src/stellate88/Additive.cpp src/stellate88/Spectral.cpp src/stellate88/Granular.cpp src/stellate88/Vector.cpp src/stellate88/Splice.cpp src/stellate88/Shaper.cpp src/stellate88/Fof.cpp src/stellate88/Vosim.cpp src/stellate88/Choir.cpp src/stellate88/Lpc.cpp src/stellate88/Chaos.cpp src/stellate88/Fm6.cpp src/stellate88/Fm4.cpp
  src/stellate88/Reed.cpp src/stellate88/Flue.cpp src/stellate88/Drones.cpp src/stellate88/Tonewheel.cpp src/stellate88/Organ.cpp # (WIND: docs/WIND.md)
  src/stellate88/Brass.cpp # (BRASS: docs/WIND.md 9)
  src/stellate88/BuiltKind.cpp # (BUILT: docs/INSTRUMENT.md 11)
  src/stellate88/Vintage.cpp)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Chip.cpp) # CHIP (spec 63)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Drone.cpp) # the Drone Lab's instrument (docs/DRONE.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Tabletop.cpp src/stellate88/Bodies.cpp) # the Table and what stands on it (docs/TABLE-THINGS.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/FourthHand.cpp) # the Fourth Hand (docs/FOURTH-HAND.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/SongLimits.cpp) # LIMITS, song.limits
list(APPEND S88_ENGINE_SOURCES src/stellate88/Mpe.cpp) # per-note expression: MPE in, a note's curves (Mpe.h)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Tempo.cpp) # the tempo curve (docs/STELLATE88.md, "The tempo curve")
list(APPEND S88_ENGINE_SOURCES src/stellate88/Particles.cpp src/stellate88/GrainFx.cpp) # the grains' (57.11, 71.1)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Piano.cpp) # PIANO, the modelled grand (docs/PIANO.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/PreparedStrings.cpp) # its strings, open to a hand: the piano on the Table
list(APPEND S88_ENGINE_SOURCES src/stellate88/StruckKeys.cpp) # STRUCK, struck keyboards, bars and bells (docs/STRUCK.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/HandKind.cpp src/stellate88/HandBlows.cpp src/stellate88/Cuica.cpp src/stellate88/JawHarp.cpp) # HAND (docs/HANDS.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Shout.cpp src/stellate88/Syrinx.cpp src/stellate88/Machine.cpp src/stellate88/Strange.cpp
    src/stellate88/Outdoors.cpp src/stellate88/Indoors.cpp src/stellate88/Tutti.cpp) # WILD (docs/WILD.md; its units are found below)
list(APPEND S88_ENGINE_SOURCES src/stellate88/SingerPhrase.cpp src/stellate88/SingerPlan.cpp src/stellate88/SingerNet.cpp src/stellate88/SingerSound.cpp src/stellate88/SingerLife.cpp src/stellate88/SingerLine.cpp src/stellate88/SingerTrack.cpp) # THE SINGER (docs/SINGER.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Room.cpp) # the voices, and what they borrow while they sound (Lender.h)
list(APPEND S88_ENGINE_SOURCES src/stellate88/Struck.cpp) # drums, cymbals and small percussion, a stroke's modes and its noise
list(APPEND S88_ENGINE_SOURCES src/stellate88/Joint.cpp src/stellate88/Graph.cpp src/stellate88/NetKind.cpp src/stellate88/NetInsert.cpp) # Neural 9's graph (docs/MODELLER-GUIDE.md)
# its units: a new model is one file, Unit*.cpp, with S88_UNIT(name) in it. The list is read from the files as they are built
file(GLOB S88_UNIT_SOURCES CONFIGURE_DEPENDS src/stellate88/Unit*.cpp)
list(APPEND S88_ENGINE_SOURCES ${S88_UNIT_SOURCES})
set(S88_UNIT_LIST ${CMAKE_BINARY_DIR}/units/UnitList.h)
file(MAKE_DIRECTORY ${CMAKE_BINARY_DIR}/units)
string(REPLACE ";" "," S88_UNIT_FILES "${S88_UNIT_SOURCES}")
add_custom_command(OUTPUT ${S88_UNIT_LIST}.new BYPRODUCTS ${S88_UNIT_LIST}
  COMMAND ${CMAKE_COMMAND} -DOUT=${S88_UNIT_LIST} "-DFILES=${S88_UNIT_FILES}" -P ${CMAKE_SOURCE_DIR}/tools/units.cmake
  DEPENDS ${S88_UNIT_SOURCES} ${CMAKE_SOURCE_DIR}/tools/units.cmake VERBATIM)
set_source_files_properties(src/stellate88/Unit.cpp PROPERTIES INCLUDE_DIRECTORIES ${CMAKE_BINARY_DIR}/units OBJECT_DEPENDS "${S88_UNIT_LIST}.new;${S88_UNIT_LIST}")
list(APPEND S88_ENGINE_SOURCES src/stellate88/Guitar.cpp) # GUITAR, the modelled guitars (docs/GUITAR.md)
list(APPEND S88_ENGINE_SOURCES src/stellate88/IoMatrix.cpp src/stellate88/AudioGraph.cpp src/stellate88/HwAccel.cpp src/stellate88/Midi2Ump.cpp) # Multi-bus I/O matrix, lock-free DAG engine, Accelerate fast path, MIDI 2.0 UMP
# Only the Surge adapter needs C++20 concepts.
list(APPEND S88_ENGINE_SOURCES src/stellate88/Scala.cpp)
set_source_files_properties(src/stellate88/Scala.cpp PROPERTIES
  COMPILE_OPTIONS "$<IF:$<CXX_COMPILER_ID:MSVC>,/std:c++20,-std=c++20>;$<IF:$<CXX_COMPILER_ID:MSVC>,/I,-isystem>${CMAKE_SOURCE_DIR}/third_party/surge-tunings")
# The engine's maths: musl's sin, exp, pow and the rest (third_party/musl-math, MIT), renamed s88m_*, so the plugin
# and the browser (wasm/build.sh builds the same files) compute alike, bit for bit (src/stellate88/Maths.h; ENGINE-REVIEW
# change 10). No fused multiply-adds and musl's FMA paths off (__FP_FAST_FMA undefined), as wasm has none.
file(GLOB S88_MUSL_MATH_SOURCES ${CMAKE_SOURCE_DIR}/third_party/musl-math/*.c)
add_library(s88_musl_math STATIC ${S88_MUSL_MATH_SOURCES})
target_include_directories(s88_musl_math PRIVATE ${CMAKE_SOURCE_DIR}/third_party/musl-math)
if(NOT MSVC)
  target_compile_options(s88_musl_math PRIVATE -std=gnu99 -O2 -ffp-contract=off -fno-builtin -U__FP_FAST_FMA -U__FP_FAST_FMAF
    -include ${CMAKE_SOURCE_DIR}/third_party/musl-math/s88m_prefix.h -w)
endif()

# Vendored third-party C/C++ libraries (all offline in third_party/)
add_library(s88_pocketfft STATIC ${CMAKE_SOURCE_DIR}/third_party/pocketfft/pocketfft.c)
target_include_directories(s88_pocketfft PUBLIC ${CMAKE_SOURCE_DIR}/third_party/pocketfft)
if(MSVC)
  target_compile_options(s88_pocketfft PRIVATE /w)
else()
  target_compile_options(s88_pocketfft PRIVATE -std=c99 -O2 -ffp-contract=off -w)
endif()

add_library(s88_yyjson STATIC ${CMAKE_SOURCE_DIR}/third_party/yyjson/yyjson.c)
target_include_directories(s88_yyjson PUBLIC ${CMAKE_SOURCE_DIR}/third_party/yyjson)
target_compile_definitions(s88_yyjson PRIVATE YYJSON_DISABLE_FILE=1 YYJSON_DISABLE_INCR_READER=1 YYJSON_DISABLE_UTILS=1 YYJSON_DISABLE_NON_STANDARD=1) # (only the reader and the writer)
if(MSVC)
  target_compile_options(s88_yyjson PRIVATE /w)
else()
  target_compile_options(s88_yyjson PRIVATE -std=c99 -O2 -w)
endif()

# what moves on the Table (docs/PHYSICS.md). gnu17: it asks the system's clock; no fused multiply-adds, so it moves as in the browser
file(GLOB S88_BOX3D_SOURCES ${CMAKE_SOURCE_DIR}/third_party/box3d/src/*.c)
add_library(s88_box3d STATIC ${S88_BOX3D_SOURCES})
target_include_directories(s88_box3d PUBLIC ${CMAKE_SOURCE_DIR}/third_party/box3d/include PRIVATE ${CMAKE_SOURCE_DIR}/third_party/box3d/src)
target_compile_definitions(s88_box3d PRIVATE NDEBUG)
set_target_properties(s88_box3d PROPERTIES C_STANDARD 17 C_EXTENSIONS ON POSITION_INDEPENDENT_CODE ON)
if(MSVC)
  target_compile_options(s88_box3d PRIVATE /w /experimental:c11atomics)
else()
  target_compile_options(s88_box3d PRIVATE -O2 -ffp-contract=off -w)
endif()

add_library(s88_clap_headers INTERFACE)
target_include_directories(s88_clap_headers INTERFACE ${CMAKE_SOURCE_DIR}/third_party/clap/include)

option(S88_USE_ESPEAK_NG "Enable optional system eSpeak NG phonemizer for native builds" OFF)
# S88_FUZZ: only the engine, sanitized, with its libFuzzer targets and tests (tests/fuzz/fuzz.cmake); nothing else
option(S88_FUZZ "Build the STELLATE 88 engine with ASan+UBSan and libFuzzer targets (a clang with libFuzzer)" OFF)
if(S88_FUZZ)
  include(tests/fuzz/fuzz.cmake)
  return()
endif()
include(FetchContent)
# iPhone and iPad (cmake -G Xcode -DCMAKE_SYSTEM_NAME=iOS): the plugin as an app and an AUv3, nothing else (docs/IPHONE.md)
if(CMAKE_SYSTEM_NAME STREQUAL "iOS")
  include(cmake/ios.cmake)
  return()
endif()

# S88_PLUGINS=OFF: the engine and its tests alone, with no JUCE and nothing fetched (a Linux box or a
# cloud session without the plugins' GUI libraries): cmake -B build -G Ninja -DS88_PLUGINS=OFF
option(S88_MAC_VSTS "Build individual Mac plug-ins" OFF)
option(S88_NATIVE_PLUGINS "Use the native plug-in shell" ON)
set(studio_default ON)
if(S88_MAC_VSTS AND S88_NATIVE_PLUGINS)
  set(studio_default OFF)
endif()
option(S88_PLUGINS "Build the JUCE studio targets" ${studio_default})
if(S88_PLUGINS)
FetchContent_Declare(juce GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 9.0.6 GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(juce)
endif() # S88_PLUGINS
enable_testing()

# =============================================================================
# STELLATE 88: an imaginary 1986 groovebox (src/stellate88, ui/)
# =============================================================================
# The engine is plain C++17 with no JUCE, so it can run headless (and in WebAssembly).
find_package(Threads REQUIRED)
# Composable sub-libraries (s88_dsp_core, s88_micro) expose standalone DSP primitives and the DSP-88 VM without Engine.h/Model.h.
add_library(s88_dsp_core STATIC ${S88_DSP_CORE_SOURCES})
target_include_directories(s88_dsp_core PUBLIC ${CMAKE_SOURCE_DIR}/src/stellate88)
target_link_libraries(s88_dsp_core PUBLIC s88_musl_math s88_pocketfft s88_yyjson)
target_compile_features(s88_dsp_core PUBLIC cxx_std_17)

add_library(s88_micro STATIC ${S88_MICRO_SOURCES})
target_include_directories(s88_micro PUBLIC ${CMAKE_SOURCE_DIR}/src/stellate88)
target_link_libraries(s88_micro PUBLIC s88_dsp_core s88_musl_math)
target_compile_features(s88_micro PUBLIC cxx_std_17)

add_library(s88_engine STATIC ${S88_ENGINE_SOURCES})
target_link_libraries(s88_engine PUBLIC s88_micro s88_dsp_core s88_musl_math Threads::Threads s88_pocketfft s88_yyjson s88_box3d)
target_compile_features(s88_engine PUBLIC cxx_std_17)
# Optional Apple Accelerate (vDSP) fast path for display/metering/convolution (never alters golden voice renders)
option(S88_USE_ACCELERATE "Use Apple Accelerate vDSP on macOS/iOS for display/convolution acceleration" ON)
if(S88_USE_ACCELERATE AND APPLE AND NOT EMSCRIPTEN AND NOT CMAKE_CXX_COMPILER_ID STREQUAL "GNU")
  target_compile_definitions(s88_engine PUBLIC S88_USE_ACCELERATE=1)
  target_link_libraries(s88_engine PUBLIC "-framework Accelerate")
endif()
if(MSVC)
  target_compile_options(s88_dsp_core PRIVATE /W4)
  target_compile_options(s88_micro PRIVATE /W4)
  target_compile_options(s88_engine PRIVATE /W4)
else()
  target_compile_options(s88_dsp_core PRIVATE -Wall -Wextra -Wshadow -Wconversion -Wno-sign-conversion -O2)
  target_compile_options(s88_micro PRIVATE -Wall -Wextra -Wshadow -Wconversion -Wno-sign-conversion -O2)
  target_compile_options(s88_dsp_core PUBLIC -ffp-contract=off)
  target_compile_options(s88_micro PUBLIC -ffp-contract=off)
  target_compile_options(s88_engine PRIVATE -Wall -Wextra -Wshadow -Wconversion -Wno-sign-conversion -O2)
  # GCC reads these more widely than clang, which has already checked the same code: a member shadowed by a local, two
  # statements on a line, a plain struct cleared with memset. Its array-bounds check trips inside std::sort itself.
  if(CMAKE_CXX_COMPILER_ID STREQUAL "GNU")
    target_compile_options(s88_engine PRIVATE -Wno-shadow -Wno-misleading-indentation -Wno-class-memaccess -Wno-array-bounds -Wno-dangling-reference)
  endif()
  # (what the engine tells clang about one stretch of code is no fault in GCC, which has never heard of it)
  target_compile_options(s88_engine PRIVATE $<$<CXX_COMPILER_ID:GNU>:-Wno-unknown-pragmas>)
  # (x86-64 without AVX: the four-voice lanes' double and mask vectors are 256 bits wide and pass in memory, between the
  # engine's own functions only; the compiler's note on that ABI is not a fault)
  # S88_SSE41 (x86-64 only; on by default): the engine built for SSE4.1, which has floor and round as instructions. Without
  # it the four-voice lanes' floor (Simd.h) is four calls into the C library a vector, a sample, an operator: with it
  # TRANCE GATE renders 26% faster, RIVER and CHANNEL 88 8%, and to the same bit (the
  # instructions round exactly as the calls do). Every x86-64 processor since 2008 (Intel) and 2011 (AMD) has it;
  # -DS88_SSE41=OFF builds for the ones before.
  option(S88_SSE41 "x86-64: build the engine for SSE4.1 (floor and round as instructions)" ON)
  if(CMAKE_SYSTEM_PROCESSOR MATCHES "x86_64|AMD64|amd64")
    target_compile_options(s88_engine PRIVATE -Wno-psabi)
    if(S88_SSE41)
      target_compile_options(s88_engine PRIVATE -msse4.1)
    endif()
  elseif(S88_SSE41 AND "x86_64" IN_LIST CMAKE_OSX_ARCHITECTURES)
    target_compile_options(s88_engine PRIVATE "SHELL:-Xarch_x86_64 -msse4.1") # (a universal build on an Apple Silicon Mac)
  endif()
  # S88_WERROR=ON (tools/check.sh full builds the engine so): any warning stops the build
  option(S88_WERROR "the engine built with -Werror" OFF)
  if(S88_WERROR)
    target_compile_options(s88_engine PRIVATE -Werror)
  endif()
  # multiply-adds fused by an expression's shape, the same for a vector as for a scalar (Simd.h): stated, not left to
  # the compiler's default, so a toolchain change cannot silently change the sound (ENGINE-REVIEW change 9)
  # off (Paul, 2026-12-08: ENGINE-REVIEW change 10): wasm has no fused multiply-add, so neither does the plugin; with
  # the one maths library (s88_musl_math) the two render bit for bit
  target_compile_options(s88_engine PUBLIC -ffp-contract=off)
endif()

# the tests keep whole engines on the stack, and an engine of 32 tracks is larger than a Mac's 8 MB (the app's are on the heap)
if(APPLE AND NOT CMAKE_CROSSCOMPILING)
  add_link_options("$<$<STREQUAL:$<TARGET_PROPERTY:TYPE>,EXECUTABLE>:-Wl,-stack_size,0x4000000>") # (a plug-in is a bundle, which has no stack of its own)
endif()
add_executable(s88freeform tests/s88freeform.cpp)
target_link_libraries(s88freeform PRIVATE s88_engine)
add_test(NAME s88freeform COMMAND s88freeform)
add_executable(s88taps tests/s88taps.cpp src/stellate88/WasmApi.cpp)
target_link_libraries(s88taps PRIVATE s88_engine)
add_test(NAME s88taps COMMAND s88taps)
add_executable(s88test tests/s88test.cpp)
target_link_libraries(s88test PRIVATE s88_engine)
target_compile_definitions(s88test PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
find_program(NODE_EXECUTABLE node)
if(NODE_EXECUTABLE)
  add_test(NAME s88test COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/s88test.mjs $<TARGET_FILE:s88test>)
else()
  add_test(NAME s88test COMMAND s88test noscenes WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endif()
# the zoomable map's core, held to the same vectors as ui/lib/atlas/math.js
add_executable(s88atlas tests/atlas/vectors.cpp)
target_include_directories(s88atlas PRIVATE ${CMAKE_SOURCE_DIR}/src/atlas)
target_compile_features(s88atlas PRIVATE cxx_std_17)
target_link_libraries(s88atlas PRIVATE s88_yyjson)
add_test(NAME s88atlas COMMAND s88atlas ${CMAKE_SOURCE_DIR}/tests/atlas-vectors.json)
foreach(k RANGE 11) # (the scenes test's twelve combinations, side by side: they were 190 of its 217 s)
  add_test(NAME s88test_scenes_${k} COMMAND s88test scenes ${k} WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()
# the same engine as WebAssembly (wasm/build.sh makes ui/s88engine.*), and the bridge on it, in node
if(NODE_EXECUTABLE AND EXISTS ${CMAKE_SOURCE_DIR}/ui/s88engine.wasm)
  add_test(NAME s88admission COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/s88-admission.test.mjs $<TARGET_FILE:s88stateroundtrip> WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
  add_test(NAME s88wasm COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/wasm.test.mjs)
  add_test(NAME s88bridge COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/bridge.test.mjs)
  add_test(NAME s88microcompile COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/micro.test.mjs) # (the microcode's compiler in the core, section 49)
  add_test(NAME s88racks COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/racks.test.mjs) # (THE RACKS' blocks: each as it should sound, the core against the engine, 49)
  add_test(NAME s88microops COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/microops.test.mjs) # (the second batch: DLOOP, BCOMB, BSVF, BDIODE, BUP/BDOWN, TREAD, the core against the engine, 49.5)
  add_test(NAME s88spl COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/spl.test.mjs) # (SPL, the language alone, 53)
  add_test(NAME s88studios COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/studios.test.mjs) # (THE STUDIOS: each tool does what it says, each piece is heard)
  add_test(NAME s88notemicro COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/note.test.mjs) # (MANGLER DESIGN's note microcode, core against engine, 49)
  add_test(NAME s88manglespl COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/mangle.test.mjs) # (mangles written in SPL: the block, the scripts, against the factory's, 55)
  add_test(NAME s88voiceprint COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/voice.test.mjs) # (VOICE DESIGN: the core's DSP-88 against the engine's, the machine's own waves printed, 49)
  add_test(NAME paint COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/paint.test.mjs) # (PAINT's raster and the DVE's maths, 43.18)
  add_test(NAME paint_shapes COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/paint-shapes.test.mjs) # (its shape tools' geometry)
  add_test(NAME paint_palette COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/paint-palette.test.mjs) # (cycling, SPREAD, the TV's legal colours)
  # the browser's engine against the plugin's: the same songs through the same C API, within -90 dBFS (change 9)
  add_executable(s88rawrender tests/s88rawrender.cpp src/stellate88/WasmApi.cpp)
  target_link_libraries(s88rawrender PRIVATE s88_engine)
  add_test(NAME s88wasmvsnative COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tests/wasm_vs_native.mjs $<TARGET_FILE:s88rawrender>)
  # the demo songs' files are what their scripts make (ui/spl/songs)
  add_test(NAME s88songs COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/make_songs.js --check)
  # every genre BAND builds keeps its style's idiom (tools/idiom_check.js, docs/STELLATE88.md 28.10)
  add_test(NAME s88idiom COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/idiom_check.js)
endif()

# Round 3: the wavetable cube, smoothed ramps, one ARP, the key lift, three inserts, the fuzzers' regressions
add_executable(s88playback tests/s88playback.cpp)
target_link_libraries(s88playback PRIVATE s88_engine)
target_compile_definitions(s88playback PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TESTS_DIR="${CMAKE_SOURCE_DIR}/tests")
add_test(NAME s88playback COMMAND s88playback rest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
foreach(k RANGE 15) # (the perform sweep, every demo song's tracks, in 16 parts side by side: over 5 minutes alone)
  add_test(NAME s88playback_sweep_${k} COMMAND s88playback sweep ${k} 16 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()
# Everything modulatable: every destination reached by a route and a lane, the old numbers, no zipper, the cost
# section 31: the oscillator library, the noises, the mod matrix's new parts (docs/STELLATE88.md 31)
add_executable(s88osc tests/s88osc.cpp)
target_link_libraries(s88osc PRIVATE s88_engine)
add_test(NAME s88osc COMMAND s88osc WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
add_executable(s88wild tools/wild/play.cpp) # WILD's models by themselves (docs/WILD.md)
target_link_libraries(s88wild PRIVATE s88_engine)
add_test(NAME s88wild COMMAND s88wild fuzz 60)
add_test(NAME s88hand COMMAND s88wild HAND fuzz 60) # (docs/HANDS.md)
add_executable(s88tabla tests/s88tabla.cpp) # (a pair of drums: what one stroke takes from another)
target_link_libraries(s88tabla PRIVATE s88_engine)
add_test(NAME s88tabla COMMAND s88tabla)
add_executable(s88beaten tests/s88beaten.cpp) # (a clockwork's hammers: what rings of the last blow goes on under the next)
target_link_libraries(s88beaten PRIVATE s88_engine)
add_test(NAME s88beaten COMMAND s88beaten)
add_executable(s88skinread tests/s88skinread.cpp src/stellate88/Struck.cpp) # (the numbers of a drum, read from a file by the tools that fit it)
target_compile_definitions(s88skinread PRIVATE GUITAR_FIT)
target_link_libraries(s88skinread PRIVATE s88_engine)
add_test(NAME s88skinread COMMAND s88skinread)
add_executable(s88wildunits tests/s88wildunits.cpp) # WILD's units, joined to things
target_link_libraries(s88wildunits PRIVATE s88_engine)
add_test(NAME s88wildunits COMMAND s88wildunits)
add_executable(s88bpm tests/s88bpm.cpp) # (the tempo at 1 and at 1000, and thrown about between them)
target_link_libraries(s88bpm PRIVATE s88_engine)
add_test(NAME s88bpm COMMAND s88bpm)
add_executable(s88edges tests/s88edges.cpp) # (every model at the ends of the keyboard, at two rates)
target_link_libraries(s88edges PRIVATE s88_engine)
add_test(NAME s88edges COMMAND s88edges WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
add_executable(s88kinds tests/s88kinds.cpp)
target_link_libraries(s88kinds PRIVATE s88_engine)
add_test(NAME s88kinds COMMAND s88kinds WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (section 55: the kinds past DRUM)
add_executable(s88built tests/s88built.cpp)
target_link_libraries(s88built PRIVATE s88_engine)
add_test(NAME s88built COMMAND s88built WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (BUILT: docs/INSTRUMENT.md 11, the instruments through the engine)
add_executable(s88graph tests/s88graph.cpp)
target_link_libraries(s88graph PRIVATE s88_engine)
add_test(NAME s88graph COMMAND s88graph WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (Neural 9's graph: docs/MODELLER.md 7)
add_executable(classics tests/classics.cpp) # the six classic machines against their published figures (docs/CLASSICS.md)
target_link_libraries(classics PRIVATE s88_engine)
add_test(NAME classics COMMAND classics)
add_executable(new_synths tests/new-synths.cpp) # the twenty that came together: reset, clicks, sample rates
target_link_libraries(new_synths PRIVATE s88_engine)
add_test(NAME new_synths COMMAND new_synths)
add_executable(monos tests/monos.cpp) # the monosynths' circuits and machines (docs/CLONES.md)
target_link_libraries(monos PRIVATE s88_engine)
add_test(NAME monos COMMAND monos)
add_executable(drum_clones tests/drum-clones.cpp) # the drum machines of docs/CLONES.md, each voice measured
target_link_libraries(drum_clones PRIVATE s88_engine)
add_test(NAME drum_clones COMMAND drum_clones)
add_executable(complexvoices tests/complexvoices.cpp) # the four complex voices: tuning, aliasing, clicks, cost (docs/COMPLEX-VOICES.md)
target_link_libraries(complexvoices PRIVATE s88_engine)
add_test(NAME complexvoices COMMAND complexvoices)
add_executable(s88tape tests/s88tape.cpp)
target_link_libraries(s88tape PRIVATE s88_engine)
add_executable(s88tapeair tests/s88tapeair.cpp)
target_link_libraries(s88tapeair PRIVATE s88_engine)
add_test(NAME s88tapeair COMMAND s88tapeair WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (loudspeakers and microphones round a tape loop)
add_executable(s88weather tests/s88weather.cpp)
target_link_libraries(s88weather PRIVATE s88_engine)
add_test(NAME s88weather COMMAND s88weather WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88pitchtest tests/s88pitch.cpp)
target_link_libraries(s88pitchtest PRIVATE s88_engine)
add_test(NAME s88pitchtest COMMAND s88pitchtest WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
add_executable(s88notice tests/s88notice.cpp)
target_link_libraries(s88notice PRIVATE s88_engine)
add_test(NAME s88notice COMMAND s88notice WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88stage tests/s88stage.cpp)
target_link_libraries(s88stage PRIVATE s88_engine)
add_test(NAME s88stage COMMAND s88stage WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (THE STAGE: places heard, no click, what it costs)
add_executable(s88room tests/s88room.cpp)
target_link_libraries(s88room PRIVATE s88_engine)
add_test(NAME s88room COMMAND s88room WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (what a thing is reckoned to take, and what is refused)

add_executable(s88rows tests/s88rows.cpp)
target_link_libraries(s88rows PRIVATE s88_engine)
add_test(NAME s88rows COMMAND s88rows WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (a row of inserts as long as anybody likes)

add_test(NAME s88tape COMMAND s88tape WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (the Tape Table)
add_executable(s88tapeheads tests/s88tapeheads.cpp)
target_link_libraries(s88tapeheads PRIVATE s88_engine)
add_test(NAME s88tapeheads COMMAND s88tapeheads WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (its broken heads, and bias)
add_executable(s88labadmission tests/lab-admission.cpp)
target_link_libraries(s88labadmission PRIVATE s88_engine)
add_test(NAME s88labadmission COMMAND s88labadmission)
add_executable(s88drone tests/s88drone.cpp)
target_link_libraries(s88drone PRIVATE s88_engine)
add_test(NAME s88drone COMMAND s88drone WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (the Drone Lab's instrument)
add_executable(s88fourth tests/s88fourth.cpp)
target_link_libraries(s88fourth PRIVATE s88_engine)
add_test(NAME s88fourth COMMAND s88fourth WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (the Fourth Hand: its movement)
add_executable(s88net tests/s88net.cpp)
target_link_libraries(s88net PRIVATE s88_engine)
add_test(NAME s88net COMMAND s88net WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (NET: the graph through the engine)
add_executable(s88built_v2 tests/s88built_v2.cpp)
target_link_libraries(s88built_v2 PRIVATE s88_engine)
add_test(NAME s88built_v2 COMMAND s88built_v2 WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (BUILT v2: synth parts, Neural-DDSP, GM-128, multi-zone kits, hybrids)
add_executable(s88playernet tests/s88playernet.cpp)
target_link_libraries(s88playernet PRIVATE s88_engine)
add_test(NAME s88playernet COMMAND s88playernet WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (PlayerNet 100 Hz int8 GRU + VOX-ML + DDSP + speech CV clarity)
add_executable(s88grains tests/s88grains.cpp)
target_link_libraries(s88grains PRIVATE s88_engine)
add_test(NAME s88grains COMMAND s88grains WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (56.2: THE GRANULAR OSCILLATOR, SPECTRA's GRAINS)

add_executable(s88particles tests/s88particles.cpp)
target_link_libraries(s88particles PRIVATE s88_engine)
add_test(NAME s88particles COMMAND s88particles WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (57.11, 71.1: PARTICLES, HOLD, CROSS, the GRANULAR insert)
add_executable(s88dests tests/s88dests.cpp)
target_link_libraries(s88dests PRIVATE s88_engine)
foreach(k RANGE 7) # (its destinations in eight parts, side by side: it took 290 s alone; s88dests with no arguments: all)
  add_test(NAME s88dests_${k} COMMAND s88dests part ${k} 8 WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
endforeach()

add_executable(s88trumpet tests/trumpet.cpp)
target_link_libraries(s88trumpet PRIVATE s88_engine)
add_test(NAME s88trumpet COMMAND s88trumpet)

# A TABLE operator moved by a slider, a lane, an LFO or the automorph: no steps (the period-difference measure)
add_executable(s88tablesmooth tests/s88tablesmooth.cpp)
target_link_libraries(s88tablesmooth PRIVATE s88_engine)
add_test(NAME s88tablesmooth COMMAND s88tablesmooth WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})

# MXA-88 strip EQ: the response against the analytic curve, flat is untouched, no zipper, lanes and perform
# the filter library (section 50): every type stable at full resonance under a thrown cutoff, the low-passes cut
add_executable(s88filters tests/s88filters.cpp)
target_link_libraries(s88filters PRIVATE s88_engine)
add_test(NAME s88filters COMMAND s88filters WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

add_executable(s88eq tests/s88eq.cpp)
target_link_libraries(s88eq PRIVATE s88_engine)
add_test(NAME s88eq COMMAND s88eq WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# The demo songs' mix, measured (a tool, not a test): build/s88mixcheck ui/songs/*.json
add_executable(s88mixcheck tools/mix_check.cpp)
target_link_libraries(s88mixcheck PRIVATE s88_engine)
target_compile_definitions(s88mixcheck PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")

# Catalogue arrangements, sections and scenes, render vs. playback, lanes, JOIN/SPLIT, motions and chords
add_executable(s88arrange tests/s88arrange.cpp)
target_link_libraries(s88arrange PRIVATE s88_engine)
target_compile_definitions(s88arrange PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TESTS_DIR="${CMAKE_SOURCE_DIR}/tests")
add_test(NAME s88arrange COMMAND s88arrange WORKING_DIRECTORY ${CMAKE_BINARY_DIR}) # (its note checks play notes only: 47 s to 5)

# TRANSITION (the REMIX in the code): armed for the scene's end, the length before it, to the sample
add_executable(s88transition tests/s88transition.cpp)
target_link_libraries(s88transition PRIVATE s88_engine)
add_test(NAME s88transition COMMAND s88transition WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# The sung voice: as loud as a saw, legato phrases without holes or clicks, the vowel on the beat
add_executable(s88voice tests/s88voice.cpp)
target_link_libraries(s88voice PRIVATE s88_engine)
target_compile_definitions(s88voice PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88voice COMMAND s88voice WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# The choir tuned (COARSE, FINE) and the voice types' tracts, ranges and levels (roadmap 14.2, 14.3)
add_executable(s88limiter tests/s88limiter.cpp)
target_link_libraries(s88limiter PRIVATE s88_engine)
add_test(NAME s88limiter COMMAND s88limiter)
add_executable(s88monobass tests/s88monobass.cpp)
target_link_libraries(s88monobass PRIVATE s88_engine)
add_test(NAME s88monobass COMMAND s88monobass)
add_executable(s88doomed tests/s88doomed.cpp)
target_link_libraries(s88doomed PRIVATE s88_engine)
add_test(NAME s88doomed COMMAND s88doomed WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# The DSP-88's microcode (section 49): the ECHO in it sample for sample as the C++, the verifier, the USER insert
add_executable(s88micro tests/s88micro.cpp)
target_link_libraries(s88micro PRIVATE s88_engine)
target_compile_definitions(s88micro PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88micro COMMAND s88micro WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# Accelerated microcode tests: MachineQuad SIMD parity, block superinstructions, SAMPLE auto-hoist, zero RT allocs, AOT kernels
add_executable(s88_micro_fast tests/s88_micro_fast.cpp)
target_link_libraries(s88_micro_fast PRIVATE s88_engine)
target_compile_definitions(s88_micro_fast PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TEST_RT_ALLOC_GUARD)
if(NODE_EXECUTABLE)
  set(S88_MICRO_AOT_HEADER ${CMAKE_BINARY_DIR}/generated/micro_aot_ported.h)
  add_custom_command(OUTPUT ${S88_MICRO_AOT_HEADER}
    COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/micro_to_cpp.mjs --out ${S88_MICRO_AOT_HEADER}
    DEPENDS ${CMAKE_SOURCE_DIR}/tools/micro_to_cpp.mjs ${CMAKE_SOURCE_DIR}/ui/os/core/micro.js ${CMAKE_SOURCE_DIR}/ui/os/core/micro-ported.js
    COMMENT "Transpiling factory DSP-88 microcode to C++17 AOT kernels"
    VERBATIM)
  add_custom_target(s88_micro_aot_gen DEPENDS ${S88_MICRO_AOT_HEADER})
  add_dependencies(s88_micro_fast s88_micro_aot_gen)
  target_include_directories(s88_micro_fast PRIVATE ${CMAKE_BINARY_DIR}/generated ${CMAKE_SOURCE_DIR}/src/stellate88)
  target_compile_definitions(s88_micro_fast PRIVATE S88_HAVE_MICRO_AOT)
endif()
add_test(NAME s88_micro_fast COMMAND s88_micro_fast WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the microcode's speed (not a test: a measure): ECHO against its C++, EAST and WEST LIVE
add_executable(s88microbench tests/s88microbench.cpp)
target_link_libraries(s88microbench PRIVATE s88_engine)
target_compile_definitions(s88microbench PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_FIXTURES="${CMAKE_SOURCE_DIR}/tests/fixtures")
add_executable(s88voicetypes tests/s88voicetypes.cpp)
target_link_libraries(s88voicetypes PRIVATE s88_engine)
add_test(NAME s88voicetypes COMMAND s88voicetypes WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# The ISD-88's sound, measured: every operator type, the drums, glide, a 303 line, a morph, the choir
add_executable(s88sound tests/s88sound.cpp)
target_link_libraries(s88sound PRIVATE s88_engine)
target_compile_definitions(s88sound PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88sound COMMAND s88sound rest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
foreach(k RANGE 5) # (every patch preset at C3 and C5, in six parts side by side: 33 of its 39 s)
  add_test(NAME s88sound_presets_${k} COMMAND s88sound presets ${k} 6 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

# Pitch: vibrato and glide only where asked for, at the size asked for (factory patches, demo songs)
add_executable(s88tune tests/s88tune.cpp)
target_link_libraries(s88tune PRIVATE s88_engine)
target_compile_definitions(s88tune PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
foreach(k 1 3 4 5 6 7) # (its sections side by side, section 2 in six parts: they took 310 s in a row; no argument: all)
  add_test(NAME s88tune_${k} COMMAND s88tune ${k} WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()
foreach(k RANGE 5)
  add_test(NAME s88tune_2_${k} COMMAND s88tune 2 ${k} 6 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

# The ISD-88 measured (spec section 12): aliasing, THD, filters, CPU per voice and per song, voice spread, preset
# loudness. Not a test (it times things): run it before and after a change to the voice and compare the M lines.
add_executable(s88figures tests/s88survey.cpp)
target_link_libraries(s88figures PRIVATE s88_engine)
target_compile_definitions(s88figures PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
target_compile_options(s88figures PRIVATE -O2)
add_executable(s88measure tests/s88measure.cpp)
target_link_libraries(s88measure PRIVATE s88_engine)
target_compile_definitions(s88measure PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
target_compile_options(s88measure PRIVATE -O2)

if(S88_PLUGINS)
# Exercise the actual host buffer separately from the JUCE-free RT contract.
add_executable(s88pluginmidi tests/s88_plugin_midi.cpp)
target_link_libraries(s88pluginmidi PRIVATE s88_engine juce::juce_audio_basics)
target_compile_definitions(s88pluginmidi PRIVATE JUCE_USE_CURL=0)
add_test(NAME s88pluginmidi COMMAND s88pluginmidi)

# The plugin: the engine, MIDI from the host, host sync, nine stereo outputs, and the
# screen (the pages of ui/, a folder in each bundle, shown in a WebBrowserComponent).
juce_add_plugin(STELLATE88
  COMPANY_NAME emuvst
  PLUGIN_MANUFACTURER_CODE Emuv
  PLUGIN_CODE S88a
  IS_SYNTH TRUE
  NEEDS_MIDI_INPUT TRUE
  NEEDS_MIDI_OUTPUT TRUE # (section 60: the tracks' MIDI out and the clock, for the host to route)
  NEEDS_WEB_BROWSER TRUE
  FORMATS VST3 AU Standalone
  MICROPHONE_PERMISSION_ENABLED TRUE # (the AUDIO track's recorder, section 44: the standalone app's input)
  MICROPHONE_PERMISSION_TEXT "STELLATE 88 records audio from the input onto its AUDIO tracks."
  PRODUCT_NAME "STELLATE 88")
target_sources(STELLATE88 PRIVATE src/stellate88/Plugin.cpp src/host/ClapHost.cpp src/host/PluginHostManager.cpp third_party/mts-esp/libMTSClient.cpp) # (MTS-ESP's client, 0BSD)
option(S88_HOSTING_DEFAULT "Enable native plug-in hosting and offline audio export by default" OFF)
target_compile_definitions(STELLATE88 PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_PLUGINHOST_VST3=1 $<$<PLATFORM_ID:Darwin>:JUCE_PLUGINHOST_AU=1> S88_HAS_JUCE=1 S88_HOSTING_DEFAULT=$<BOOL:${S88_HOSTING_DEFAULT}>)
target_link_libraries(STELLATE88 PRIVATE s88_engine juce::juce_audio_utils juce::juce_audio_formats juce::juce_gui_extra ${CMAKE_DL_LIBS}
  PUBLIC juce::juce_recommended_config_flags ${S88_LTO_FLAGS} juce::juce_recommended_warning_flags)
target_include_directories(STELLATE88 PRIVATE src/stellate88 third_party/mts-esp)
if(TARGET STELLATE88_Standalone)
  target_sources(STELLATE88_Standalone PRIVATE src/stellate88/AppInput.cpp)
  if(APPLE)
    target_sources(STELLATE88_Standalone PRIVATE src/stellate88/MacWake.mm)
  endif()
  add_dependencies(STELLATE88_Standalone s88-plugin-worker)
  add_custom_command(TARGET STELLATE88_Standalone POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E make_directory "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_Standalone>/Helpers/s88-plugin-host.app/Contents/MacOS"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different "$<TARGET_FILE:s88-plugin-worker>" "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_Standalone>/Helpers/s88-plugin-host.app/Contents/MacOS/s88-plugin-host"
    COMMAND ${CMAKE_COMMAND} -E copy_if_different "${CMAKE_SOURCE_DIR}/cmake/s88-plugin-host-Info.plist" "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_Standalone>/Helpers/s88-plugin-host.app/Contents/Info.plist"
    VERBATIM)
endif()
set_source_files_properties(third_party/mts-esp/libMTSClient.cpp PROPERTIES COMPILE_OPTIONS "-w") # (ODDSound's code as it comes: its warnings are not ours)

# the standalone app opens the mix and every track's output on the device (34 channels: 1-2 the mix, 3-4 track 1, ...),
# and two inputs (JUCE's settings mute them until the user turns them on)
if(TARGET STELLATE88_Standalone)
  target_compile_definitions(STELLATE88_Standalone PRIVATE "JucePlugin_PreferredChannelConfigurations={2,34}") # (the input: the AUDIO track's recorder)
endif()

# the pages, with the sounds and tables among them, into every bundle's Resources
include(cmake/app-pages.cmake)
foreach(fmt VST3 AU Standalone)
  if(TARGET STELLATE88_${fmt})
    s88_put_pages(STELLATE88_${fmt} "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_${fmt}>/Resources/ui")
  endif()
endforeach()
endif() # S88_PLUGINS

# MXA-88 and DSP-88 rev B: the trim, the master, the reverbs and the REMIX, by the numbers
add_executable(s88mix tests/s88mix.cpp)
target_link_libraries(s88mix PRIVATE s88_engine)
target_compile_definitions(s88mix PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88mix COMMAND s88mix rest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
foreach(k RANGE 5) # (REMIX at every mode and length, in six parts side by side by mode: 32 of its 38 s)
  add_test(NAME s88mix_remix_${k} COMMAND s88mix remix ${k} 6 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

# host sync and MIDI timing (roadmap 2b.3): a note on its sample at every block size; ten minutes on the host's grid
add_executable(s88sync tests/s88sync.cpp)
target_link_libraries(s88sync PRIVATE s88_engine)
add_test(NAME s88sync COMMAND s88sync WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# the ROM cards (roadmap 2b.5): cubes of 1024-point frames, worked out when played; partials past the 128th, no aliasing
add_executable(s88cards tests/s88cards.cpp)
target_link_libraries(s88cards PRIVATE s88_engine)
add_test(NAME s88cards COMMAND s88cards WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# THE GM CARD (section 58): put in and taken out, every program sounding, the drum kit by GM's notes, program changes
add_executable(s88gm tests/s88gm.cpp)
target_link_libraries(s88gm PRIVATE s88_engine)
add_test(NAME s88gm COMMAND s88gm WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# alternate tunings (roadmap 2b.4): just, 19 equal, a map's reference, a track's own, drums untouched
add_executable(s88tunings tests/s88tunings.cpp third_party/mts-esp/libMTSClient.cpp)
target_link_libraries(s88tunings PRIVATE s88_engine)
target_include_directories(s88tunings PRIVATE third_party/mts-esp)
add_test(NAME s88tunings COMMAND s88tunings WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Golden renders: every preset and demo song, hashed (S88_UPDATE_GOLDEN=1 build/s88golden rewrites tests/golden)
add_executable(s88golden tests/s88golden.cpp)
target_link_libraries(s88golden PRIVATE s88_engine)
target_compile_definitions(s88golden PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_GOLDEN_DIR="${CMAKE_SOURCE_DIR}/tests/golden")
foreach(k RANGE 7) # (in eight parts side by side, by name: 48 s whole)
  add_test(NAME s88golden_${k} COMMAND s88golden part ${k} 8 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

# MXA-88's leveller: presets to a common loudness, the demo songs balanced (build/s88level presets|songs [ui] [--write])
add_executable(s88level tools/level_presets.cpp)
target_link_libraries(s88level PRIVATE s88_engine)
# The library's sounds in numbers: loudness, pitch, tone, cost (build/s88survey; tools/library.js reads what it prints)
add_executable(s88survey tools/preset_survey.cpp)
target_link_libraries(s88survey PRIVATE s88_engine)
add_test(NAME s88levels COMMAND s88level presets ${CMAKE_SOURCE_DIR}/ui --check)

# The ISD-88's budget against the demo songs (section 22): peak slots, time over the pool, notes taken (build/s88budget [ui] [songs])
# The voices' cost (roadmap 7): song files rendered and timed (build/s88voicebench SECS a.json ...)
add_executable(s88voicebench tools/voice_bench.cpp)
target_link_libraries(s88voicebench PRIVATE s88_engine)
target_compile_definitions(s88voicebench PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_executable(s88budget tools/budget_check.cpp)
target_link_libraries(s88budget PRIVATE s88_engine)

# The DSP-88 reverbs measured: a note's tail on pitch, RT60 per band, warble, CPU (build/s88reverb [HALL|PLATE|...])
add_executable(s88reverb tools/reverb_check.cpp)
target_link_libraries(s88reverb PRIVATE s88_engine)

# The singing voice (spec 21): the TUBE's tract data (build/s88tractfit > src/stellate88/TractData.h) and renders for the
# ear (build/s88sing [ui] phrase|choir|song ...)
add_executable(s88tractfit tools/tract_fit.cpp)
target_link_libraries(s88tractfit PRIVATE s88_musl_math)
add_executable(s88sing tools/sing_render.cpp)
target_link_libraries(s88sing PRIVATE s88_engine)

# The formant choir's gain staging: peak and crest per stage, and how linear (build/s88voicegain [ui])
# Copy synthesis of the sung voice (docs/VOICE.md): recordings analysed and resynthesised, harmonic-plus-noise and through
# each engine, scored (build/s88voicecopy run <reference dir> <out dir> [ui])
add_executable(s88voicecopy tools/voice_copy.cpp)
target_link_libraries(s88voicecopy PRIVATE s88_engine)
# The SUNG engine's tables fitted from VocalSet and judged on held-out singers and notes (build/s88voicefit fit <vocalset/FULL>)
add_executable(s88voicefit tools/voice_fit.cpp)
target_link_libraries(s88voicefit PRIVATE s88_engine)
# SUNG heard and timed: the listening renders and the cost (build/s88voicesung renders <dir> [ui] | cpu)
add_executable(s88voicesung tools/voice_sung.cpp)
target_link_libraries(s88voicesung PRIVATE s88_engine)
add_executable(s88voicegain tools/voice_gain.cpp)
target_link_libraries(s88voicegain PRIVATE s88_engine)

# The dynamics inserts: the compressor's curve, times, no zipper, parallel; the transient designer on a drum; the cost
add_executable(s88dynamics tests/s88dynamics.cpp)
target_link_libraries(s88dynamics PRIVATE s88_engine)
add_test(NAME s88dynamics COMMAND s88dynamics WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# SMART MIX: quick, deterministic, the estimate against the engine, idempotent, a track 20 dB too loud
# Voices you design: an operator's own voice values; each factory voice written out sings bit for bit as before
add_executable(s88voicedesign tests/s88voicedesign.cpp)
target_link_libraries(s88voicedesign PRIVATE s88_engine)
target_compile_definitions(s88voicedesign PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88voicedesign COMMAND s88voicedesign WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88smartmix tests/s88smartmix.cpp)
target_link_libraries(s88smartmix PRIVATE s88_engine)
target_compile_definitions(s88smartmix PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88smartmix COMMAND s88smartmix WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# SMART MIX's EQ and dynamics (17.3): the spectra against renders, idempotent, the low end's owners, the genres, restraint
add_executable(s88smarteq tests/s88smarteq.cpp)
target_link_libraries(s88smarteq PRIVATE s88_engine)
target_compile_definitions(s88smarteq PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_FIX_DIR="${CMAKE_SOURCE_DIR}/tests/fixtures/smarteq")
add_test(NAME s88smarteq COMMAND s88smarteq WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# The big sounds (3.1): ui/presets/chains.json rendered and measured, chain and dry (build/s88big [ui] [outdir])
add_executable(s88big tools/big_sounds.cpp)
target_link_libraries(s88big PRIVATE s88_engine)

# The DSP-88's chain (3.1): the feeds' math, reverbs last, old songs unchanged, FUZZ DOUBLER REVERSE WIDTH, rev C, the
# DSP-88's budget, determinism, the cost
add_executable(s88fxchain tests/s88fxchain.cpp)
target_link_libraries(s88fxchain PRIVATE s88_engine)
target_compile_definitions(s88fxchain PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88fxchain COMMAND s88fxchain WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# The effects pack (section 37): each program's core behaviour, the sends' programs as inserts, determinism and the SIMD
# voices, SMART MIX's estimates against the DSP, the cost
add_executable(s88fxpack tests/s88fxpack.cpp)
target_link_libraries(s88fxpack PRIVATE s88_engine)
add_test(NAME s88fxpack COMMAND s88fxpack WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# SUBs (section 19): two chains of variants on loops 1..13, live and rendered; a song without SUBs sample for sample
# The budget (section 22): eight tracks and the fold-down, sound changes, the shared pool and its steals, RAM
add_executable(s88budgettest tests/s88budget.cpp)
target_link_libraries(s88budgettest PRIVATE s88_engine)
target_compile_definitions(s88budgettest PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TESTS_DIR="${CMAKE_SOURCE_DIR}/tests")
add_test(NAME s88budget COMMAND s88budgettest rest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
foreach(k RANGE 7) # (every demo song played through, in eight parts side by side: 82 of its 85 s; the pool counts cycles, not time)
  add_test(NAME s88budget_songs_${k} COMMAND s88budgettest songs ${k} 8 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

add_executable(s88subseq tests/s88subseq.cpp)
target_link_libraries(s88subseq PRIVATE s88_engine)
add_test(NAME s88subseq COMMAND s88subseq WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88subrules tests/s88subrules.cpp)
target_link_libraries(s88subrules PRIVATE s88_engine)
add_test(NAME s88subrules COMMAND s88subrules WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88life tests/s88life.cpp) # LIFE SUBs (19.2): the same pictures as the screen's machine, played and played again
target_link_libraries(s88life PRIVATE s88_engine)
target_compile_definitions(s88life PRIVATE S88_LIFE_FIXTURE="${CMAKE_SOURCE_DIR}/tests/fixtures/life.json")
add_test(NAME s88life COMMAND s88life WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the music driver (section 20): tick tables, the SID's waves and tricks
add_executable(s88driver tests/s88driver.cpp)
target_link_libraries(s88driver PRIVATE s88_engine)
add_test(NAME s88driver COMMAND s88driver WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88chip tests/s88chip.cpp) # CHIP (spec 63): macros, chip voices, the console mix
target_link_libraries(s88chip PRIVATE s88_engine)
target_compile_definitions(s88chip PRIVATE S88_SRC="${CMAKE_SOURCE_DIR}")
add_test(NAME s88chip COMMAND s88chip WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Track workers, kit slots and the physical models across strikes and pedal changes.
add_executable(s88modelmends tests/model-mends.cpp)
target_link_libraries(s88modelmends PRIVATE s88_engine)
add_test(NAME s88modelmends COMMAND s88modelmends WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})

# The words (spec 21.x): the CMU dictionary, the NRL rules, syllables, melismas, Latin and kana, the stream's timing,
# and the engine singing the syllables on the notes (a SUB's variants, a choir part by time, an ARP)
add_executable(s88singer tests/s88singer.cpp) # (THE SINGER against tools/sing, her other half in Python)
target_link_libraries(s88singer PRIVATE s88_engine)
add_test(NAME s88singer COMMAND s88singer WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
add_executable(s88words tests/s88words.cpp)
target_link_libraries(s88words PRIVATE s88_engine)
target_compile_definitions(s88words PRIVATE S88_CMUDICT_SOURCE="${CMAKE_SOURCE_DIR}/tools/cmudict/cmudict.dict")
add_test(NAME s88words COMMAND s88words WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# what the letter-to-sound rules say for every dictionary word (tools/make_cmudict.js keeps only what they get wrong)
add_executable(s88cmurules tools/cmudict_rules.cpp)
target_link_libraries(s88cmurules PRIVATE s88_engine)

# pad mute and solo on a DRUMS track: live, a scene's mask over loops, a lane, the choke, SMART MIX; songs without them as before
add_executable(s88padmute tests/s88padmute.cpp)
target_link_libraries(s88padmute PRIVATE s88_engine)
add_test(NAME s88padmute COMMAND s88padmute WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# a drum struck hard by a hand is an accent (the Mac drum machines)
add_executable(s88accent tests/s88accent.cpp)
target_link_libraries(s88accent PRIVATE s88_engine)
add_test(NAME s88accent COMMAND s88accent)
# more MIDI than a block has room for: none of it is left out
add_executable(s88dense tests/s88dense.cpp)
target_link_libraries(s88dense PRIVATE s88_engine)
add_test(NAME s88dense COMMAND s88dense)
# a kit of 9 to 16 pads: the note-to-pad rule, each pad's mute, strip and drum lanes on it alone
add_executable(s88kit16 tests/s88kit16.cpp)
target_link_libraries(s88kit16 PRIVATE s88_engine)
add_test(NAME s88kit16 COMMAND s88kit16 WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88zones tests/s88zones.cpp)
target_link_libraries(s88zones PRIVATE s88_engine)
add_test(NAME s88zones COMMAND s88zones WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# PLAYS INTO (Hands.cpp): two tracks on one instrument
add_executable(s88slides tests/s88slides.cpp) # the hand that slides, and a cornett's run
target_link_libraries(s88slides PRIVATE s88_engine)
add_test(NAME s88slides COMMAND s88slides WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# what they may not do; with a Guitar.cpp of its own that stops at a read past an array's end
add_library(s88_guitar_bounds OBJECT src/stellate88/Guitar.cpp)
target_include_directories(s88_guitar_bounds PRIVATE src/stellate88)
target_compile_features(s88_guitar_bounds PRIVATE cxx_std_20)
if(CMAKE_CXX_COMPILER_ID MATCHES "Clang" AND NOT MSVC)
    target_compile_options(s88_guitar_bounds PRIVATE -fsanitize=bounds -fsanitize-trap=bounds)
elseif(CMAKE_CXX_COMPILER_ID STREQUAL "GNU")
    target_compile_options(s88_guitar_bounds PRIVATE -fsanitize=bounds -fsanitize-undefined-trap-on-error)
endif()
add_executable(s88gestures tests/s88gestures.cpp $<TARGET_OBJECTS:s88_guitar_bounds>)
target_link_libraries(s88gestures PRIVATE s88_engine)
add_test(NAME s88gestures COMMAND s88gestures WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# a score's plucked notes and its waits, between threads, songs, tracks and clocks
add_executable(s88pizz tests/s88pizz.cpp)
target_link_libraries(s88pizz PRIVATE s88_engine)
add_test(NAME s88pizz COMMAND s88pizz WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the touch: strokes that differ, the same in any block and from any bar (Touch.h)
add_executable(s88touch tests/s88touch.cpp)
target_link_libraries(s88touch PRIVATE s88_engine)
add_test(NAME s88touch COMMAND s88touch WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# a reed's quick notes; with Reed.cpp inside it, to look into the bore
add_executable(s88reeds tests/s88reeds.cpp)
target_include_directories(s88reeds PRIVATE src/stellate88)
target_link_libraries(s88reeds PRIVATE s88_engine)
add_test(NAME s88reeds COMMAND s88reeds WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88hands tests/s88hands.cpp)
target_link_libraries(s88hands PRIVATE s88_engine)
add_test(NAME s88hands COMMAND s88hands WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the old instruments (sections 64..68): MSEG, PARAPHONIC, BBD, PLACE, the chips' filters and the LED
add_executable(s88voicefx tests/s88voicefx.cpp)
target_link_libraries(s88voicefx PRIVATE s88_engine)
add_test(NAME s88voicefx COMMAND s88voicefx WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88midiout tests/s88midiout.cpp)
target_link_libraries(s88midiout PRIVATE s88_engine)
add_test(NAME s88midiout COMMAND s88midiout WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# the AUDIO track (roadmap 14.5, section 44): clips sample-exact on the grid, edits, effects rendered in, the recorder
add_executable(s88audio tests/s88audio.cpp)
target_link_libraries(s88audio PRIVATE s88_engine)
add_test(NAME s88audio COMMAND s88audio WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88clips tests/s88clips.cpp)
target_link_libraries(s88clips PRIVATE s88_engine)
add_test(NAME s88clips COMMAND s88clips WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the tempo curve: notes on its integral whatever the blocks, each pass alike, PLAY from a bar, clips, takes, the host
add_executable(s88tempo tests/s88tempo.cpp)
target_link_libraries(s88tempo PRIVATE s88_engine)
add_test(NAME s88tempo COMMAND s88tempo WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88loss tests/s88loss.cpp src/stellate88/Looper.cpp)
target_link_libraries(s88loss PRIVATE s88_musl_math)
add_test(NAME s88loss COMMAND s88loss WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88lossins tests/s88lossins.cpp) # (the Loss Studio's loop inserts)
target_link_libraries(s88lossins PRIVATE s88_engine)
add_test(NAME s88lossins COMMAND s88lossins WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

add_executable(s88looper tests/s88looper.cpp)
target_link_libraries(s88looper PRIVATE s88_engine)
add_test(NAME s88looper COMMAND s88looper WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# the vintage sample path (section 62): INTERP's kernels, the codecs' round trips, the loop's crossfade, FIR ECHO
add_executable(s88vintage tests/s88vintage.cpp)
target_link_libraries(s88vintage PRIVATE s88_engine)
add_test(NAME s88vintage COMMAND s88vintage WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# lane shapes (roadmap 14.1): STEP, GLIDE, CURVE, RISE, FALL followed each control block; old songs as STEP, sample for sample
add_executable(s88laneshape tests/s88laneshape.cpp)
target_link_libraries(s88laneshape PRIVATE s88_engine)
add_test(NAME s88laneshape COMMAND s88laneshape WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# the MXA-88 desk (section 35): the sidechain key, the NOISE GATE, pre-fader sends, polarity, the GROUPs, the pad strips,
# the master EQ, the phase meter, MONO, the host parameters; songs without them sample for sample as before
add_executable(s88mixdesk tests/s88mixdesk.cpp)
target_link_libraries(s88mixdesk PRIVATE s88_engine)
add_test(NAME s88mixdesk COMMAND s88mixdesk WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88limits tests/s88limits.cpp) # (LIMITS, song.limits: src/stellate88/SongLimits.h)
target_link_libraries(s88limits PRIVATE s88_engine)
add_test(NAME s88limits COMMAND s88limits WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88mpe tests/s88mpe.cpp) # (MPE in, a note's curves, their sources and destinations: Mpe.h)
target_link_libraries(s88mpe PRIVATE s88_engine)
add_test(NAME s88mpe COMMAND s88mpe WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88import tests/s88import.cpp) # (a sound brought in keeps its own rate: Samples.h)
target_link_libraries(s88import PRIVATE s88_engine)
add_test(NAME s88import COMMAND s88import WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88edge tests/s88edge.cpp) # (dsp D: a saw and a pulse with nothing folded back, Antialias.h)
target_link_libraries(s88edge PRIVATE s88_engine)
add_test(NAME s88edge COMMAND s88edge WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(s88unison tests/s88unison.cpp) # (docs/SIGNAL-CHAIN.md: a unison as loud as one voice, its sides even, its synced copies apart)
target_link_libraries(s88unison PRIVATE s88_engine)
add_test(NAME s88unison COMMAND s88unison WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# PDC, the delay compensation (section 69), and ramped knobs (1r)
add_executable(s88pdc tests/s88pdc.cpp)
target_link_libraries(s88pdc PRIVATE s88_engine)
target_compile_definitions(s88pdc PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88pdc COMMAND s88pdc WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# a rack's AUX OUTs into GROUPs (docs/RACKS.md, Other outputs)
add_executable(s88rackouts tests/s88rackouts.cpp)
target_link_libraries(s88rackouts PRIVATE s88_engine)
add_test(NAME s88rackouts COMMAND s88rackouts WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# MANGLE operators: a layer's own notes (an ARP over a held pad, two layers, the FM rule, live keys, words), SIMD equals
# scalar, the pool, SMART MIX
add_executable(s88opmangle tests/s88opmangle.cpp)
target_link_libraries(s88opmangle PRIVATE s88_engine)
add_test(NAME s88opmangle COMMAND s88opmangle WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# a song replaced while it plays (COMPOSE's MIX IN and UNDO): at the next bar, the arrangement's place kept
add_executable(s88replace tests/s88replace.cpp)
target_link_libraries(s88replace PRIVATE s88_engine)
add_test(NAME s88replace COMMAND s88replace WORKING_DIRECTORY ${CMAKE_BINARY_DIR})


# Casting, heard (docs/STELLATE88.md 27): a band song's mix to WAV, its singer's pitch and roughness (build/s88cast);
# the test builds DEATH METAL and GRAND OPERA and holds the growl low and rough, the soprano high and clean
add_executable(s88cast tools/cast_render.cpp)
target_link_libraries(s88cast PRIVATE s88_engine)
if(NODE_EXECUTABLE)
  add_test(NAME s88cast COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/cast_render_check.js $<TARGET_FILE:s88cast> ${CMAKE_BINARY_DIR}/cast)
endif()

# The genre evaluation (section 25): BAND's songs for every genre rendered and measured against tools/genre_targets.json:
# node tools/genre_eval_corpus.js DIR; build/s88genreeval DIR; node tools/genre_eval.js DIR (or: cmake --build build --target genreeval)
add_executable(s88genreeval tools/genre_eval.cpp)
target_link_libraries(s88genreeval PRIVATE s88_engine)
set(S88_GENREEVAL_DIR "${CMAKE_BINARY_DIR}/genreeval" CACHE PATH "Where the genre evaluation renders")
add_custom_target(genreeval
  COMMAND node ${CMAKE_SOURCE_DIR}/tools/genre_eval_corpus.js ${S88_GENREEVAL_DIR}
  COMMAND $<TARGET_FILE:s88genreeval> ${S88_GENREEVAL_DIR} ${CMAKE_SOURCE_DIR}/ui
  COMMAND node ${CMAKE_SOURCE_DIR}/tools/genre_eval.js ${S88_GENREEVAL_DIR}
  DEPENDS s88genreeval WORKING_DIRECTORY ${CMAKE_SOURCE_DIR} USES_TERMINAL VERBATIM)

# Pitch through the engine: every patch's steadiness, vibrato and glide, each song track's tuning (build/s88pitch)
add_executable(s88pitch tools/pitch_check.cpp)
target_link_libraries(s88pitch PRIVATE s88_engine)

# SMART MIX's rule against the meter, over the demo songs (a tool, not a test): build/s88smartaudit ui/songs/*.json
add_executable(s88smartaudit tools/smart_audit.cpp)
target_link_libraries(s88smartaudit PRIVATE s88_engine)
target_compile_definitions(s88smartaudit PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
# SMART MIX judged by ears that are not its own (docs/SMART-MIX.md; a tool: minutes)
add_executable(s88smartlab tools/smart_lab.cpp)
target_link_libraries(s88smartlab PRIVATE s88_engine)
target_compile_definitions(s88smartlab PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")

# MXA-88 / DSP-88 measurements (loudness, masking, reverbs, CPU), before and after: build/s88mixmeasure ui [seconds]
add_executable(s88mixmeasure tools/mix_measure.cpp)
target_link_libraries(s88mixmeasure PRIVATE s88_engine)
target_compile_definitions(s88mixmeasure PRIVATE S88_MIX_STATUS)

# The signal chain audited, stage by stage, against the limits in docs/SIGNAL-CHAIN.md: build/s88chain [--only PART]
add_executable(s88chain tools/chain_audit.cpp)
target_link_libraries(s88chain PRIVATE s88_engine)

# The strip EQ's response, measured, for the test of the curve the Studio draws (tests/eq-curve.test.mjs):
# build/s88eqpoints > tests/fixtures/eq-response.json
add_executable(s88eqpoints tools/eq_points.cpp src/stellate88/Eq.cpp)
target_link_libraries(s88eqpoints PRIVATE s88_musl_math)

# The ISD-88's converter, measured (spec section 20): the ladder's THD, the clock's aliasing, the filter, determinism
add_executable(s88dac tests/s88dac.cpp)
target_link_libraries(s88dac PRIVATE s88_engine)
target_compile_definitions(s88dac PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88dac COMMAND s88dac WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

add_executable(s88fm tests/s88fm.cpp)
target_link_libraries(s88fm PRIVATE s88_engine)
add_test(NAME s88fm COMMAND s88fm WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}) # (section 70: FM6 and FM4)
# FM's measurement hook (70.5): test voices as .syx for the reference and as .wav as this machine plays them
# (build/s88fmrender <out-dir>; compared off this machine, nothing measured here)
add_executable(s88fmrender tools/fm_render.cpp)
target_link_libraries(s88fmrender PRIVATE s88_engine)
# THE JOIN (docs/INSTRUMENT.md): every exciter of Port.h on every resonator; fails on NaN, runaway or energy made
add_executable(porttest tests/port.cpp)
target_link_libraries(porttest PRIVATE s88_musl_math)
target_compile_options(porttest PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2 -Wall -Wextra -Wshadow>)
add_test(NAME port COMMAND porttest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
# THE JOIN, extended (docs/INSTRUMENT.md 9): the fast path, the vector port, two-sided and three-way joins, moving
# resonators, the jet, more parts (PortNet.h, PortFast.h); the instrument graph (Instrument.h) and its renderer
add_executable(portnettest tests/portnet.cpp src/stellate88/Glottis.cpp src/stellate88/Json.cpp src/stellate88/FmVoice.cpp)
target_compile_options(portnettest PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2 -Wall -Wextra -Wshadow>)
target_link_libraries(portnettest PRIVATE s88_musl_math s88_pocketfft s88_yyjson)
add_test(NAME portnet COMMAND portnettest WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
add_executable(instrumenttest tests/instrument.cpp src/stellate88/Glottis.cpp src/stellate88/Json.cpp src/stellate88/FmVoice.cpp)
target_compile_options(instrumenttest PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2 -Wall -Wextra -Wshadow>)
target_link_libraries(instrumenttest PRIVATE s88_musl_math s88_pocketfft s88_yyjson)
add_test(NAME instrument COMMAND instrumenttest ui/spl/instruments WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
# instruments written with the "parts" words (docs/INSTRUMENT.md 12): tune, velocity, every corner of their knobs
add_executable(s88parts tests/parts.cpp src/stellate88/Glottis.cpp src/stellate88/Json.cpp src/stellate88/FmVoice.cpp)
target_compile_options(s88parts PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2 -Wall -Wextra -Wshadow>)
target_link_libraries(s88parts PRIVATE s88_musl_math s88_pocketfft s88_yyjson)
add_test(NAME s88parts COMMAND s88parts WORKING_DIRECTORY ${CMAKE_SOURCE_DIR})
# THE TUNING PASS (docs/INSTRUMENT.md 11.3): a description's keys measured and its table kept (node tools/instrument_build.mjs runs it)
add_executable(s88instrumenttune tools/instrument_tune.cpp)
target_compile_options(s88instrumenttune PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2>)
target_link_libraries(s88instrumenttune PRIVATE s88_engine)
# what a description does, note by note: pitch, level, brightness against loudness, decay, the attack's noise (docs/INSTRUMENT.md 12)
add_executable(s88instrumentmeasure tools/instrument_measure.cpp src/stellate88/Glottis.cpp src/stellate88/Json.cpp src/stellate88/FmVoice.cpp)
target_compile_options(s88instrumentmeasure PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2>)
target_link_libraries(s88instrumentmeasure PRIVATE s88_musl_math s88_pocketfft s88_yyjson)
# renders any description or exciter-resonator pairing to a WAV (build/s88portrender: its usage)
add_executable(s88portrender tools/port_render.cpp src/stellate88/Glottis.cpp src/stellate88/Json.cpp src/stellate88/FmVoice.cpp)
target_compile_options(s88portrender PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2>)
target_link_libraries(s88portrender PRIVATE s88_musl_math s88_pocketfft s88_yyjson)
# THE FIT (docs/FIT.md): the modelled winds rendered and scored against recordings, their fitted constants searched
# (node tools/fit/fit.mjs drives it). The BRASS and WIND models compiled again with S88_FIT, so FITP reads the job's values
add_executable(s88fit tools/fit/fit.cpp tools/fit/fit_core.cpp src/stellate88/Brass.cpp src/stellate88/Reed.cpp src/stellate88/Flue.cpp src/stellate88/Drones.cpp src/stellate88/FreeReed.cpp src/stellate88/Organ.cpp)
target_compile_options(s88fit PRIVATE "SHELL:-iquote ${CMAKE_SOURCE_DIR}/src/stellate88") # (quoted includes only: no header of ours may be found for a system one)
target_compile_definitions(s88fit PRIVATE S88_FIT)
target_compile_options(s88fit PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2>)
find_package(Threads)
target_link_libraries(s88fit PRIVATE s88_engine Threads::Threads)
# notes through the whole engine to WAVs (tools/fit/play.cpp): what a preset sounds like
add_executable(s88play tools/fit/play.cpp)
target_compile_options(s88play PRIVATE "SHELL:-iquote ${CMAKE_SOURCE_DIR}/src/stellate88") # (quoted includes only: no header of ours may be found for a system one)
target_link_libraries(s88play PRIVATE s88_engine Threads::Threads)
# the same with the fitted constants open to the job (tools/model_lab/tonefit.py searches with it)
add_executable(s88playfit EXCLUDE_FROM_ALL tools/fit/play.cpp src/stellate88/Brass.cpp src/stellate88/Reed.cpp src/stellate88/Flue.cpp src/stellate88/Drones.cpp src/stellate88/FreeReed.cpp src/stellate88/Organ.cpp src/stellate88/Bowed.cpp)
target_compile_options(s88playfit PRIVATE "SHELL:-iquote ${CMAKE_SOURCE_DIR}/src/stellate88") # (quoted includes only: no header of ours may be found for a system one)
target_compile_definitions(s88playfit PRIVATE S88_FIT)
target_compile_options(s88playfit PRIVATE $<$<NOT:$<CXX_COMPILER_ID:MSVC>>:-O2>)
target_link_libraries(s88playfit PRIVATE s88_engine Threads::Threads)

# =============================================================================
# Open-Source Quality Suites (Surge XT / Shortcircuit XT / Airwindows patterns)
# =============================================================================
# Exhaustive DSP matrix: filters, send FX, inserts, waves & drums across SRs & edge block sizes
add_executable(s88dspmatrix tests/s88_dsp_matrix.cpp)
target_link_libraries(s88dspmatrix PRIVATE s88_engine)
add_test(NAME s88dspmatrix COMMAND s88dspmatrix WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Real-time contract: zero audio-thread allocations (ScopedNoAlloc), lock-free stress, block-size invariance
add_executable(s88rtcontract tests/s88_rt_contract.cpp)
target_link_libraries(s88rtcontract PRIVATE s88_engine s88_host Threads::Threads)
target_compile_definitions(s88rtcontract PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TEST_RT_ALLOC_GUARD S88_WORKER_PATH="$<TARGET_FILE:s88-plugin-worker>")
add_dependencies(s88rtcontract s88-plugin-worker)
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  target_compile_definitions(s88rtcontract PRIVATE S88_WRAP_MALLOC)
  target_link_options(s88rtcontract PRIVATE -Wl,--wrap=malloc,--wrap=free,--wrap=calloc,--wrap=realloc)
endif()
add_test(NAME s88rtcontract COMMAND s88rtcontract WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# State round-trip (bit-identical save/load across all factory songs) & adversarial JSON resilience
add_executable(s88stateroundtrip tests/s88_state_roundtrip.cpp)
target_link_libraries(s88stateroundtrip PRIVATE s88_engine)
target_compile_definitions(s88stateroundtrip PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
add_test(NAME s88stateroundtrip COMMAND s88stateroundtrip WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Unified code-quality pipeline target (Surge XT pattern)
if(NODE_EXECUTABLE)
  add_custom_target(code-quality-pipeline-checks
    COMMAND ${NODE_EXECUTABLE} ${CMAKE_SOURCE_DIR}/tools/code_quality_check.mjs
    WORKING_DIRECTORY ${CMAKE_SOURCE_DIR}
    COMMENT "Running Stellate 88 unified code quality pipeline checks"
    VERBATIM)
endif()
add_executable(circuit_ladder EXCLUDE_FROM_ALL tools/circuit/ladder.cpp) # WALNUT's filter against its circuit, part by part (docs/CLASSICS.md)
target_link_libraries(circuit_ladder PRIVATE s88_engine)

# The one-sided contact (OneSided.h): passive at any stiffness, and no folding
add_executable(s88onesided tests/one-sided.cpp)
target_include_directories(s88onesided PRIVATE ${CMAKE_SOURCE_DIR}/src/stellate88)
add_test(NAME s88onesided COMMAND s88onesided)

# Native West Distributor DSP unit test
add_executable(s88_west_distributor tests/s88_west_distributor.cpp src/stellate88/Json.cpp)
target_include_directories(s88_west_distributor PRIVATE ${CMAKE_SOURCE_DIR}/src/stellate88)
target_link_libraries(s88_west_distributor PRIVATE s88_yyjson s88_musl_math)
add_test(NAME s88_west_distributor COMMAND s88_west_distributor)

# Out-of-process plugin sandbox worker (built even with -DS88_PLUGINS=OFF) & native host test
add_executable(s88-plugin-worker src/host/SandboxWorker.cpp src/host/ClapHost.cpp src/stellate88/Json.cpp)
target_link_libraries(s88-plugin-worker PRIVATE s88_yyjson ${CMAKE_DL_LIBS} Threads::Threads)
target_compile_features(s88-plugin-worker PRIVATE cxx_std_17)
target_include_directories(s88-plugin-worker PRIVATE ${CMAKE_SOURCE_DIR}/src)
if(S88_PLUGINS)
  target_compile_definitions(s88-plugin-worker PRIVATE
    S88_HAS_JUCE=1
    JUCE_PLUGINHOST_VST3=1
    $<$<PLATFORM_ID:Darwin>:JUCE_PLUGINHOST_AU=1>
    JUCE_WEB_BROWSER=0
    JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0
    JUCE_MODAL_LOOPS_PERMITTED=1
    JUCE_STANDALONE_APPLICATION=1)
  target_link_libraries(s88-plugin-worker PRIVATE juce::juce_audio_processors juce::juce_audio_utils juce::juce_gui_extra)
endif()

add_library(s88_host STATIC src/host/ClapHost.cpp src/host/PluginHostManager.cpp)
target_compile_features(s88_host PUBLIC cxx_std_17)
target_link_libraries(s88_host PUBLIC s88_engine ${CMAKE_DL_LIBS} Threads::Threads)
target_include_directories(s88_host PUBLIC ${CMAKE_SOURCE_DIR}/src)

# Self-contained multi-plugin CLAP test bundle for s88host (no installed Mac plugins needed)
add_library(s88_test_clap_bundle MODULE tests/s88_test_clap_bundle.cpp)
target_link_libraries(s88_test_clap_bundle PRIVATE s88_clap_headers)
target_compile_features(s88_test_clap_bundle PRIVATE cxx_std_17)
set_target_properties(s88_test_clap_bundle PROPERTIES PREFIX "" SUFFIX ".clap" OUTPUT_NAME "s88_test_bundle")

add_executable(s88host tests/s88host.cpp)
target_link_libraries(s88host PRIVATE s88_host s88_engine Threads::Threads)
target_compile_definitions(s88host PRIVATE
  S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui"
  S88_WORKER_PATH="$<TARGET_FILE:s88-plugin-worker>"
  S88_TEST_CLAP_BUNDLE="$<TARGET_FILE:s88_test_clap_bundle>")
add_dependencies(s88host s88-plugin-worker s88_test_clap_bundle)
add_test(NAME s88host COMMAND s88host WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Our own plug-ins tried in our own host, by folder: not a test that runs by itself, as it wants them built first
add_executable(s88hosttrial EXCLUDE_FROM_ALL tests/s88hosttrial.cpp)
target_link_libraries(s88hosttrial PRIVATE s88_host s88_engine Threads::Threads)
target_include_directories(s88hosttrial PRIVATE ${CMAKE_SOURCE_DIR}/src)
target_compile_definitions(s88hosttrial PRIVATE S88_WORKER_PATH="$<TARGET_FILE:s88-plugin-worker>")
add_dependencies(s88hosttrial s88-plugin-worker)
# Vendored third-party libraries verification suite
add_executable(s88_third_party tests/s88_third_party.cpp)
target_link_libraries(s88_third_party PRIVATE s88_engine s88_clap_headers)
target_compile_definitions(s88_third_party PRIVATE S88_TEST_RT_ALLOC_GUARD)
add_test(NAME s88_third_party COMMAND s88_third_party WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Apple Silicon AudioGraph / Accelerate / MIDI 2.0 UMP verification suite
add_executable(s88_hw_silicon tests/s88_hw_silicon.cpp)
target_link_libraries(s88_hw_silicon PRIVATE s88_engine Threads::Threads)
add_test(NAME s88_hw_silicon COMMAND s88_hw_silicon WORKING_DIRECTORY ${CMAKE_BINARY_DIR})

# Self-contained individual Mac VST3/AU instrument plugins (plugins/)
if(S88_MAC_VSTS)
  include(plugins/plugins.cmake)
endif()

# The instrument for the portable controller (tools/portable/), with no JUCE
option(S88_PORTABLE "Build the portable controller module and its stand-in host" OFF)
if(S88_PORTABLE)
  include(tools/portable/portable.cmake)
endif()
