# The instrument for the portable controller (docs/CONTROLS.md, step 3): one library that Schwung loads, and on a machine that can
# run it the stand-in host that tries it. Built by `node tools/build.mjs portable`, which bakes S88_PORTABLE_DATA first.
set(S88_PORTABLE_DATA "" CACHE PATH "The folder with Baked.h (tools/portable/bake.mjs)")
# One fixed bank, no recording, send effects, parallel tracks or sample bridges.
target_compile_definitions(s88_dsp_core PUBLIC S88_TRACKS=1)
target_compile_definitions(s88_engine PUBLIC S88_PORTABLE_SILVERFISH=1)
add_library(stellate_portable MODULE tools/portable/Module.cpp)
target_include_directories(stellate_portable PRIVATE "${S88_PORTABLE_DATA}")
target_link_libraries(stellate_portable PRIVATE s88_engine)
target_compile_options(stellate_portable PRIVATE -Wall -Wextra -Wshadow -O2)
set_target_properties(stellate_portable s88_engine s88_micro s88_dsp_core PROPERTIES CXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON)
set_target_properties(stellate_portable PROPERTIES PREFIX "" OUTPUT_NAME dsp SUFFIX .so)
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # (only the one name is seen from outside; the C++ library is inside, whatever the controller has; and it can be unloaded)
  target_link_options(stellate_portable PRIVATE -static-libstdc++ -static-libgcc
    -Wl,--exclude-libs,ALL -Wl,--gc-sections -Wl,-z,defs -s
    "-Wl,--version-script=${CMAKE_CURRENT_SOURCE_DIR}/tools/portable/exports.map")
  set_property(TARGET stellate_portable APPEND PROPERTY LINK_DEPENDS "${CMAKE_CURRENT_SOURCE_DIR}/tools/portable/exports.map")
else()
  target_link_options(stellate_portable PRIVATE -Wl,-dead_strip -Wl,-x -Wl,-exported_symbol,_move_plugin_init_v2)
endif()
# (tries the library here; on a controller, with --time, it measures it, before anything is installed there)
add_executable(portable_host tests/portable/host.cpp)
target_include_directories(portable_host PRIVATE tools/portable)
target_link_libraries(portable_host PRIVATE s88_engine ${CMAKE_DL_LIBS})
if(CMAKE_SYSTEM_NAME STREQUAL "Linux")
  # (what it does not use goes: the C++ library's random numbers want a newer glibc than the controller may have)
  target_link_options(portable_host PRIVATE -static-libstdc++ -static-libgcc -Wl,--gc-sections -s)
endif()
