include_guard(GLOBAL) # (the plug-ins and the tests both want it)
# The plug-ins' own engine: the app's sources, built with one track. Each track of the engine has 64 voices made ahead of time
# (32 of its own and 32 for its layers), so the app's 32 tracks are some 600 MB in every plug-in, and a plug-in's song has one.
# How many notes it plays is a track's number and stays as it is; plugins/render-check.cpp hears that nothing else changed.
add_library(s88_engine_one STATIC ${S88_ENGINE_SOURCES})
foreach(P COMPILE_OPTIONS COMPILE_DEFINITIONS COMPILE_FEATURES LINK_LIBRARIES INTERFACE_COMPILE_OPTIONS INTERFACE_COMPILE_DEFINITIONS
    INTERFACE_COMPILE_FEATURES INTERFACE_LINK_LIBRARIES)
  get_target_property(V s88_engine ${P}) # (all it is built with, read from the app's, so the two cannot drift apart)
  if(V)
    set_property(TARGET s88_engine_one PROPERTY ${P} "${V}")
  endif()
endforeach()
target_compile_definitions(s88_engine_one PUBLIC S88_TRACKS=1)
set_target_properties(s88_engine_one PROPERTIES CXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON)
