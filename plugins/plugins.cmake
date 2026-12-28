# The Mac plug-ins (docs/TARGETS.md): one for each entry of plugins/catalog.json, from one shell (PluginShell.cpp). What a
# plug-in is made of is data: its parameters and presets (plugins/bake.mjs, into the build folder) and its page (plugins/page.mjs,
# likewise: only the files that page asks for). Built by `node tools/build.mjs plugins`; or by hand, with -DS88_MAC_VSTS=ON.
find_program(S88_NODE node REQUIRED)
set(S88_PLUGIN_BAKED "${CMAKE_BINARY_DIR}/plugin_data")
execute_process(COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/bake.mjs" "${S88_PLUGIN_BAKED}" COMMAND_ERROR_IS_FATAL ANY OUTPUT_QUIET)
execute_process(COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/page.mjs" "${S88_PLUGIN_BAKED}" COMMAND_ERROR_IS_FATAL ANY OUTPUT_QUIET)

file(READ "${CMAKE_SOURCE_DIR}/plugins/catalog.json" S88_CATALOG)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_SOURCE_DIR}/plugins/catalog.json" "${CMAKE_SOURCE_DIR}/plugins/param-ids.json")
string(JSON S88_PLUGIN_VERSION GET "${S88_CATALOG}" version)
string(JSON S88_PLUGIN_VENDOR GET "${S88_CATALOG}" vendor)
string(JSON S88_PLUGIN_PREFIX GET "${S88_CATALOG}" bundlePrefix)
string(JSON S88_PLUGIN_COUNT LENGTH "${S88_CATALOG}" plugins)
math(EXPR S88_PLUGIN_LAST "${S88_PLUGIN_COUNT} - 1")

add_custom_target(plugins)
# (sixty copies of the engine are installed, twenty plug-ins in three formats: what none calls is left out of each, and what is not its sound is made small)

include("${CMAKE_SOURCE_DIR}/cmake/engine-one.cmake") # s88_engine_one: the engine with one track
foreach(I RANGE ${S88_PLUGIN_LAST})
  foreach(KEY id target name code kind)
    string(JSON P_${KEY} GET "${S88_CATALOG}" plugins ${I} ${KEY})
  endforeach()
  set(DATA "${S88_PLUGIN_BAKED}/${P_id}")
  if(P_kind STREQUAL "effect")
    set(KIND IS_SYNTH FALSE NEEDS_MIDI_INPUT FALSE AU_MAIN_TYPE kAudioUnitType_Effect VST3_CATEGORIES Fx)
  else()
    set(KIND IS_SYNTH TRUE NEEDS_MIDI_INPUT TRUE AU_MAIN_TYPE kAudioUnitType_MusicDevice VST3_CATEGORIES Instrument)
  endif()
  set(ICON "")
  if(EXISTS "${CMAKE_SOURCE_DIR}/plugins/icons/${P_id}.png")
    set(ICON ICON_BIG "${CMAKE_SOURCE_DIR}/plugins/icons/${P_id}.png")
  endif()
  juce_add_plugin(${P_target} VERSION "${S88_PLUGIN_VERSION}" COMPANY_NAME "${S88_PLUGIN_VENDOR}" BUNDLE_ID "${S88_PLUGIN_PREFIX}.${P_id}"
    PLUGIN_MANUFACTURER_CODE Stlt PLUGIN_CODE ${P_code} ${KIND} NEEDS_MIDI_OUTPUT FALSE NEEDS_WEB_BROWSER TRUE
    MICROPHONE_PERMISSION_ENABLED TRUE MICROPHONE_PERMISSION_TEXT "${P_name} plays the sound that comes in through it."
    HARDENED_RUNTIME_ENABLED TRUE HARDENED_RUNTIME_OPTIONS com.apple.security.device.audio-input
    FORMATS VST3 AU Standalone PRODUCT_NAME "${P_name}" DESCRIPTION "${P_name}" ${ICON})
  file(GLOB FILES CONFIGURE_DEPENDS "${DATA}/*.json" "${DATA}/bank.txt" "${DATA}/page/*")
  juce_add_binary_data(${P_target}Data NAMESPACE BinaryData SOURCES ${FILES})
  target_sources(${P_target} PRIVATE "${CMAKE_SOURCE_DIR}/plugins/PluginShell.cpp")
  target_include_directories(${P_target} PRIVATE "${CMAKE_SOURCE_DIR}/src/stellate88")
  target_compile_definitions(${P_target} PRIVATE JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_USE_FLAC=0 JUCE_USE_OGGVORBIS=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_DISPLAY_SPLASH_SCREEN=0)
  target_link_libraries(${P_target} PRIVATE s88_engine_one ${P_target}Data juce::juce_audio_utils juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags ${S88_LTO_FLAGS})
  target_compile_options(${P_target} PRIVATE -Os)
  target_link_options(${P_target} PUBLIC -Wl,-dead_strip -Wl,-x)
  add_dependencies(plugins ${P_target}_All)
endforeach()

# The check that each one works as a host uses it (plugins/check.mm): it opens the built plug-ins where they are, and installs nothing
juce_add_console_app(PluginCheck)
target_sources(PluginCheck PRIVATE "${CMAKE_SOURCE_DIR}/plugins/check.mm")
target_compile_definitions(PluginCheck PRIVATE JUCE_PLUGINHOST_VST3=1 JUCE_PLUGINHOST_AU=1 JUCE_MODAL_LOOPS_PERMITTED=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0)
target_link_libraries(PluginCheck PRIVATE juce::juce_audio_utils juce::juce_recommended_config_flags "-framework WebKit" "-framework Cocoa")
add_dependencies(plugins PluginCheck)

# The check of the shell by itself (plugins/shell-check.cpp), in one plug-in of each sort whose shell differs
add_custom_target(shell_checks)
foreach(T WestDistributor Bucket DroneLab StellateBrass)
  juce_add_console_app(ShellCheck${T})
  target_sources(ShellCheck${T} PRIVATE "${CMAKE_SOURCE_DIR}/plugins/shell-check.cpp")
  target_include_directories(ShellCheck${T} PRIVATE "${CMAKE_SOURCE_DIR}/src/stellate88")
  target_compile_definitions(ShellCheck${T} PRIVATE JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_USE_FLAC=0 JUCE_USE_OGGVORBIS=0 JUCE_MODAL_LOOPS_PERMITTED=1)
  target_link_libraries(ShellCheck${T} PRIVATE s88_engine_one ${T}Data juce::juce_audio_utils juce::juce_gui_extra juce::juce_recommended_config_flags)
  add_dependencies(shell_checks ShellCheck${T})
endforeach()
add_dependencies(plugins shell_checks)

# The check of every plug-in's settings (plugins/settings-check.cpp): one program, given each plug-in's baked data in turn
juce_add_console_app(SettingsCheck)
target_sources(SettingsCheck PRIVATE "${CMAKE_SOURCE_DIR}/plugins/settings-check.cpp")
target_include_directories(SettingsCheck PRIVATE "${CMAKE_SOURCE_DIR}/src/stellate88")
target_compile_definitions(SettingsCheck PRIVATE S88_BAKED=1 JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_USE_FLAC=0 JUCE_USE_OGGVORBIS=0 JUCE_MODAL_LOOPS_PERMITTED=1)
target_link_libraries(SettingsCheck PRIVATE s88_engine_one juce::juce_audio_utils juce::juce_gui_extra juce::juce_recommended_config_flags)
add_dependencies(plugins SettingsCheck)
add_test(NAME plugin_settings COMMAND SettingsCheck "${S88_PLUGIN_BAKED}")

# The check that a plug-in with one track sounds as one with the app's 32 did (plugins/render-check.cpp): `plugin_tracks` builds the
# two programs; the first keeps the sound and the second compares. By hand, for it plays every preset of every plug-in twice
add_custom_target(plugin_tracks)
foreach(W RenderCheckFull:s88_engine RenderCheck:s88_engine_one)
  string(REPLACE ":" ";" W "${W}")
  list(GET W 0 T)
  list(GET W 1 ENGINE)
  juce_add_console_app(${T})
  set_target_properties(${T} PROPERTIES EXCLUDE_FROM_ALL ON)
  target_sources(${T} PRIVATE "${CMAKE_SOURCE_DIR}/plugins/render-check.cpp")
  target_include_directories(${T} PRIVATE "${CMAKE_SOURCE_DIR}/src/stellate88")
  target_compile_definitions(${T} PRIVATE S88_BAKED=1 JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_USE_FLAC=0 JUCE_USE_OGGVORBIS=0 JUCE_MODAL_LOOPS_PERMITTED=1)
  target_link_libraries(${T} PRIVATE ${ENGINE} juce::juce_audio_utils juce::juce_gui_extra juce::juce_recommended_config_flags)
  add_dependencies(plugin_tracks ${T})
endforeach()
