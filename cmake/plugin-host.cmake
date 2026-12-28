# s88-plugin-host.app (docs/PLUGIN-HOSTING.md): the process of one VST3 or Audio Unit. It goes into the app's own
# Contents/Helpers, of a build that hosts (-DS88_HOSTING=ON), and it is not built for any other, but for the tests. The app never
# loads another maker's plug-in itself, and has none of this.
# The tests want plug-ins of their own as well, which take a while to build: -DS88_HOST_TESTS=ON
option(S88_HOST_TESTS "Build the plug-in host's tests, with the probe plug-ins they open" OFF)
if(TARGET STELLATE88_Standalone AND NOT S88_HOSTING) # (one that an earlier build put there must not be shipped)
  add_custom_command(TARGET STELLATE88_Standalone POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E rm -rf "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_Standalone>/Helpers/s88-plugin-host.app" VERBATIM)
endif()
if(NOT S88_HOSTING AND NOT S88_HOST_TESTS)
  return()
endif()
juce_add_gui_app(s88-plugin-host PRODUCT_NAME "s88-plugin-host" BUNDLE_ID com.stellate88.plugin-host
  COMPANY_NAME emuvst DOCUMENT_EXTENSIONS "" PLIST_TO_MERGE "<plist version='1.0'><dict><key>LSUIElement</key><true/></dict></plist>")
target_sources(s88-plugin-host PRIVATE src/host/PluginHelper.mm src/host/JucePlugin.mm src/host/PluginWindow.mm ${S88_HOST_SERVER})
set(S88_JUCE_HOSTS JUCE_PLUGINHOST_VST3=1 JUCE_PLUGINHOST_AU=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0)
target_compile_definitions(s88-plugin-host PRIVATE ${S88_JUCE_HOSTS})
set_source_files_properties(src/host/PluginHelper.mm src/host/JucePlugin.mm src/host/PluginWindow.mm PROPERTIES COMPILE_OPTIONS "-fobjc-arc")
target_link_libraries(s88-plugin-host PRIVATE s88_host_system s88_yyjson juce::juce_audio_processors juce::juce_gui_basics
  juce::juce_recommended_config_flags "-framework AudioToolbox" "-framework CoreAudioKit" "-framework AppKit")
if(TARGET STELLATE88_Standalone AND S88_HOSTING)
  add_dependencies(STELLATE88_Standalone s88-plugin-host)
  add_custom_command(TARGET STELLATE88_Standalone POST_BUILD
    COMMAND ${CMAKE_COMMAND} -E copy_directory "$<TARGET_BUNDLE_DIR:s88-plugin-host>"
            "$<TARGET_BUNDLE_CONTENT_DIR:STELLATE88_Standalone>/Helpers/s88-plugin-host.app" VERBATIM)
endif()

if(NOT S88_HOST_TESTS)
  return()
endif()
juce_add_plugin(S88Probe PRODUCT_NAME "s88 Probe" COMPANY_NAME emuvst BUNDLE_ID com.stellate88.probe PLUGIN_MANUFACTURER_CODE Stlt PLUGIN_CODE S8pr
  IS_SYNTH FALSE NEEDS_MIDI_INPUT TRUE AU_MAIN_TYPE kAudioUnitType_MusicEffect VST3_CATEGORIES Fx FORMATS VST3 AU COPY_PLUGIN_AFTER_BUILD FALSE)
target_sources(S88Probe PRIVATE tests/plugins/Probe.cpp)
target_compile_definitions(S88Probe PRIVATE JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0)
target_link_libraries(S88Probe PRIVATE juce::juce_audio_processors juce::juce_audio_utils juce::juce_recommended_config_flags)
foreach(HOW Crash Hang)
  add_library(s88Bad${HOW} MODULE tests/plugins/BadVst3.c)
  set_target_properties(s88Bad${HOW} PROPERTIES BUNDLE TRUE BUNDLE_EXTENSION vst3 LIBRARY_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bad_plugins")
endforeach()
target_compile_definitions(s88BadHang PRIVATE BAD_HANGS)

add_executable(s88pluginhost tests/s88pluginhost.cpp)
target_link_libraries(s88pluginhost PRIVATE s88_host juce::juce_data_structures juce::juce_recommended_config_flags)
target_compile_definitions(s88pluginhost PRIVATE S88_HELPER_PATH="$<TARGET_FILE:s88-plugin-host>" S88_BUNDLES="${CMAKE_BINARY_DIR}/../bundles"
  S88_PROBE_VST3="$<TARGET_BUNDLE_DIR:S88Probe_VST3>" S88_PROBE_AU="$<TARGET_BUNDLE_DIR:S88Probe_AU>"
  S88_BAD_CRASH="$<TARGET_BUNDLE_DIR:s88BadCrash>" S88_BAD_HANG="$<TARGET_BUNDLE_DIR:s88BadHang>")
add_dependencies(s88pluginhost s88-plugin-host S88Probe_VST3 S88Probe_AU s88BadCrash s88BadHang)
add_test(NAME s88pluginhost COMMAND s88pluginhost)

# (the plug-in itself, as a music program has it: what is saved of a song with other makers' plug-ins)
add_executable(s88project tests/s88project.cpp)
target_link_libraries(s88project PRIVATE STELLATE88) # (JUCE is in it already: only its headers are needed)
target_include_directories(s88project PRIVATE $<TARGET_PROPERTY:STELLATE88,INCLUDE_DIRECTORIES>)
target_compile_definitions(s88project PRIVATE $<TARGET_PROPERTY:STELLATE88,COMPILE_DEFINITIONS>)
add_test(NAME s88project COMMAND s88project)

add_executable(s88hostcost tests/s88hostcost.mm src/host/JucePlugin.mm src/host/PluginWindow.mm) # (a measurement, not a test)
target_compile_definitions(s88hostcost PRIVATE ${S88_JUCE_HOSTS} JUCE_STANDALONE_APPLICATION=1 S88_HELPER_PATH="$<TARGET_FILE:s88-plugin-host>")
target_link_libraries(s88hostcost PRIVATE s88_host juce::juce_audio_processors juce::juce_gui_basics juce::juce_recommended_config_flags
  "-framework AudioToolbox" "-framework CoreAudioKit" "-framework AppKit")
add_dependencies(s88hostcost s88-plugin-host)

add_executable(s88plugintrial tests/s88plugintrial.mm) # (by hand, on one plug-in that its owner has named)
target_compile_definitions(s88plugintrial PRIVATE ${S88_JUCE_HOSTS} JUCE_STANDALONE_APPLICATION=1 S88_HELPER_PATH="$<TARGET_FILE:s88-plugin-host>")
set_source_files_properties(tests/s88plugintrial.mm PROPERTIES COMPILE_OPTIONS "-fobjc-arc")
target_link_libraries(s88plugintrial PRIVATE s88_host juce::juce_audio_processors juce::juce_gui_basics juce::juce_recommended_config_flags "-framework AppKit" "-framework AudioToolbox" "-framework CoreAudioKit")
add_dependencies(s88plugintrial s88-plugin-host)
