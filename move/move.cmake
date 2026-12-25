# The instrument for the Ableton Move (docs/CONTROLS.md, step 3): one library that Schwung loads, and on a machine that can
# run it the stand-in host that tries it. Built by `node tools/build.mjs move`, which bakes S88_MOVE_DATA first.
set(S88_MOVE_DATA "" CACHE PATH "The folder with Baked.h (move/bake.mjs)")
# One fixed bank, no recording, send effects, parallel tracks or sample bridges.
target_compile_definitions(s88_dsp_core PUBLIC S88_TRACKS=1)
target_compile_definitions(s88_engine PUBLIC S88_MOVE_SILVERFISH=1)
add_library(stellate_move MODULE move/Module.cpp)
target_include_directories(stellate_move PRIVATE "${S88_MOVE_DATA}")
target_link_libraries(stellate_move PRIVATE s88_engine)
target_compile_options(stellate_move PRIVATE -Wall -Wextra -Wshadow -O2)
set_target_properties(stellate_move s88_engine s88_micro s88_dsp_core PROPERTIES CXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON)
set_target_properties(stellate_move PROPERTIES PREFIX "" OUTPUT_NAME dsp SUFFIX .so)
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # (only the one name is seen from outside; the C++ library is inside, whatever the Move has; and it can be unloaded)
  target_link_options(stellate_move PRIVATE -static-libstdc++ -static-libgcc
    -Wl,--exclude-libs,ALL -Wl,--gc-sections -Wl,-z,defs -s
    "-Wl,--version-script=${CMAKE_CURRENT_SOURCE_DIR}/move/exports.map")
  set_property(TARGET stellate_move APPEND PROPERTY LINK_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/move/exports.map")
else()
  target_link_options(stellate_move PRIVATE -Wl,-dead_strip -Wl,-x -Wl,-exported_symbol,_move_plugin_init_v2)
endif()
# (tries the library here; on a Move, with --time, it measures it, before anything is installed there)
add_executable(move_host tests/move/host.cpp)
target_include_directories(move_host PRIVATE move)
target_link_libraries(move_host PRIVATE s88_engine ${CMAKE_DL_LIBS})
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # (what it does not use goes: the C++ library's random numbers want a newer glibc than the Move may have)
  target_link_options(move_host PRIVATE -static-libstdc++ -static-libgcc -Wl,--gc-sections -s)
endif()
