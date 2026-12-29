# S88_FUZZ: the STELLATE 88 engine under AddressSanitizer and UndefinedBehaviorSanitizer, its libFuzzer targets,
# and the engine's own tests on the same sanitized build. Needs a clang with libFuzzer (Apple's has none: on a Mac,
# Homebrew's llvm):
#
#   cmake -S . -B build-fuzz -G Ninja -DS88_FUZZ=ON -DCMAKE_CXX_COMPILER=/opt/homebrew/opt/llvm/bin/clang++ \
#         -DCMAKE_C_COMPILER=/opt/homebrew/opt/llvm/bin/clang
#   ninja -C build-fuzz && ctest --test-dir build-fuzz       (a smoke run of each fuzzer from its corpus, the tests)
#   build-fuzz/fuzz_song build-fuzz/corpus/song -dict=build-fuzz/corpus/song.dict -max_total_time=600   (a real run)
#
# No JUCE and no plugin here: only the engine.
set(SAN -fsanitize=address,undefined -fno-sanitize-recover=undefined -fno-omit-frame-pointer -g -O1)
add_library(s88_engine_san STATIC ${S88_ENGINE_SOURCES} ${S88_DSP_CORE_SOURCES} ${S88_MICRO_SOURCES})
target_link_libraries(s88_engine_san PUBLIC s88_musl_math s88_pocketfft s88_yyjson s88_box3d)
target_compile_features(s88_engine_san PUBLIC cxx_std_17)
target_compile_options(s88_engine_san PUBLIC ${SAN} PRIVATE -fsanitize=fuzzer-no-link)
target_link_options(s88_engine_san PUBLIC -fsanitize=address,undefined)
enable_testing()

find_package(Python3 REQUIRED COMPONENTS Interpreter)
set(FUZZ_CORPUS ${CMAKE_BINARY_DIR}/corpus)
add_custom_command(OUTPUT ${FUZZ_CORPUS}/song.dict
  COMMAND ${Python3_EXECUTABLE} -I ${CMAKE_SOURCE_DIR}/tests/fuzz/make_corpus.py ${CMAKE_SOURCE_DIR}/ui ${FUZZ_CORPUS}
  DEPENDS ${CMAKE_SOURCE_DIR}/tests/fuzz/make_corpus.py
  COMMENT "Seeding the fuzzers' corpora from ui/songs and ui/presets")
add_custom_target(s88_corpus ALL DEPENDS ${FUZZ_CORPUS}/song.dict)

foreach(f json song loaders commands net)
  add_executable(fuzz_${f} ${CMAKE_SOURCE_DIR}/tests/fuzz/fuzz_${f}.cpp)
  target_link_libraries(fuzz_${f} PRIVATE s88_engine_san)
  target_compile_options(fuzz_${f} PRIVATE -fsanitize=fuzzer)
  target_link_options(fuzz_${f} PRIVATE -fsanitize=fuzzer)
  target_compile_definitions(fuzz_${f} PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui")
  add_dependencies(fuzz_${f} s88_corpus)
  # the smoke run: the seeds and the regressions, then a few thousand mutations (new finds go to a scratch folder)
  set(runs 3000)
  if(f STREQUAL "song" OR f STREQUAL "commands" OR f STREQUAL "net")
    set(runs 1500)
  endif()
  # (a whole studio is some hundreds of MB, more with the sanitizer's guards; what is freed is held back in the quarantine)
  add_test(NAME fuzz_${f}_smoke
    COMMAND ${CMAKE_COMMAND} -E env ASAN_OPTIONS=detect_leaks=0:abort_on_error=1:quarantine_size_mb=64 UBSAN_OPTIONS=print_stacktrace=1:halt_on_error=1
      $<TARGET_FILE:fuzz_${f}> -rss_limit_mb=4096 -runs=${runs} -seed=1 -max_len=200000 -dict=${FUZZ_CORPUS}/song.dict
      ${CMAKE_BINARY_DIR}/fuzz_new_${f} ${FUZZ_CORPUS}/${f} ${CMAKE_SOURCE_DIR}/tests/fuzz/regressions/${f})
  file(MAKE_DIRECTORY ${CMAKE_BINARY_DIR}/fuzz_new_${f} ${FUZZ_CORPUS}/${f} ${CMAKE_SOURCE_DIR}/tests/fuzz/regressions/${f})
endforeach()

# the engine's tests, sanitized
foreach(t s88test s88sound s88playback s88arrange s88voice s88eq s88bpm)
  add_executable(${t} tests/${t}.cpp)
  target_link_libraries(${t} PRIVATE s88_engine_san)
  target_compile_definitions(${t} PRIVATE S88_UI_DIR="${CMAKE_SOURCE_DIR}/ui" S88_TESTS_DIR="${CMAKE_SOURCE_DIR}/tests" S88_CPU_SCALE=12)
  add_test(NAME ${t} COMMAND ${t} WORKING_DIRECTORY ${CMAKE_BINARY_DIR})
endforeach()

# fuzz_vse: the VSE-88's C API, as the screen drives it (no corpus: it starts from nothing)
file(GLOB VSE88_SOURCES CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/src/vse88/*.cpp) # (all of it: a new file needs no line here)
add_library(vse88_san STATIC ${VSE88_SOURCES})
target_compile_features(vse88_san PUBLIC cxx_std_17)
target_compile_options(vse88_san PUBLIC ${SAN} PRIVATE -fsanitize=fuzzer-no-link)
target_link_options(vse88_san PUBLIC -fsanitize=address,undefined)
add_executable(fuzz_vse ${CMAKE_SOURCE_DIR}/tests/fuzz/fuzz_vse.cpp)
target_link_libraries(fuzz_vse PRIVATE vse88_san)
target_compile_options(fuzz_vse PRIVATE -fsanitize=fuzzer)
target_link_options(fuzz_vse PRIVATE -fsanitize=fuzzer)
add_test(NAME fuzz_vse_smoke
  COMMAND ${CMAKE_COMMAND} -E env ASAN_OPTIONS=detect_leaks=0:abort_on_error=1 UBSAN_OPTIONS=print_stacktrace=1:halt_on_error=1
    $<TARGET_FILE:fuzz_vse> -runs=2000 -seed=1 -max_len=4096
      ${CMAKE_BINARY_DIR}/fuzz_new_vse ${CMAKE_SOURCE_DIR}/tests/fuzz/regressions/vse) # (new finds go to the scratch folder, not into the source)
file(MAKE_DIRECTORY ${CMAKE_BINARY_DIR}/fuzz_new_vse)
