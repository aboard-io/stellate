# Self-Contained Mac VST3 + AU Instrument Plugins
# Each plugin statically links s88_engine + ONLY its own compact embedded UI/preset
# files (zero external framework dependency, zero workstation media bloat).
# Enable with: cmake -B build-vsts -G Ninja -DS88_MAC_VSTS=ON -DS88_PLUGINS=ON -DS88_LTO=OFF

function(s88_add_instrument_plugin TARGET_NAME PLUGIN_ID PRODUCT_NAME PLUGIN_CODE MODE OP_TYPE DEFAULT_PATCH ENTRY_HTML WIN_W WIN_H)
  set(ASSET_FILES ${ARGN})
  set(FLAT_DIR "${CMAKE_BINARY_DIR}/plugin_assets/${TARGET_NAME}")
  set(FLAT_LIST "")
  foreach(PAIR ${ASSET_FILES})
    string(REPLACE "::" ";" PARTS "${PAIR}")
    list(GET PARTS 0 SRC_FILE)
    list(GET PARTS 1 REL_NAME)
    string(REPLACE "/" "__" FLAT_NAME "${REL_NAME}")
    configure_file("${SRC_FILE}" "${FLAT_DIR}/${FLAT_NAME}" COPYONLY)
    list(APPEND FLAT_LIST "${FLAT_DIR}/${FLAT_NAME}")
  endforeach()

  juce_add_plugin(${TARGET_NAME}
    COMPANY_NAME "Stellate"
    BUNDLE_ID "com.stellate.vst.${PLUGIN_ID}"
    PLUGIN_MANUFACTURER_CODE Stlt
    PLUGIN_CODE ${PLUGIN_CODE}
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    NEEDS_WEB_BROWSER TRUE
    FORMATS VST3 AU
    PRODUCT_NAME "${PRODUCT_NAME}")

  juce_add_binary_data(${TARGET_NAME}Data
    NAMESPACE BinaryData
    SOURCES ${FLAT_LIST})

  target_sources(${TARGET_NAME} PRIVATE "${CMAKE_SOURCE_DIR}/plugins/PluginShell.cpp")
  target_include_directories(${TARGET_NAME} PRIVATE "${CMAKE_SOURCE_DIR}/src/stellate88")
  target_compile_definitions(${TARGET_NAME} PRIVATE
    S88_PLUGIN_ID="${PLUGIN_ID}"
    S88_PLUGIN_NAME="${PRODUCT_NAME}"
    S88_PLUGIN_MODE="${MODE}"
    S88_PLUGIN_OP_TYPE="${OP_TYPE}"
    S88_PLUGIN_DEFAULT_PATCH="${DEFAULT_PATCH}"
    S88_PLUGIN_ENTRY="${ENTRY_HTML}"
    S88_PLUGIN_W=${WIN_W}
    S88_PLUGIN_H=${WIN_H}
    JUCE_WEB_BROWSER=1
    JUCE_USE_CURL=0
    JUCE_VST3_CAN_REPLACE_VST2=0)

  target_link_libraries(${TARGET_NAME}
    PRIVATE s88_engine ${TARGET_NAME}Data juce::juce_audio_utils juce::juce_gui_extra
    PUBLIC juce::juce_recommended_config_flags ${S88_LTO_FLAGS})

  if(APPLE)
    target_link_options(${TARGET_NAME} PRIVATE -Wl,-dead_strip)
  endif()
endfunction()

# 1. West Distributor — Hand-drawn West Coast quadraphonic modular synth
s88_add_instrument_plugin(WestDistributor "west-distributor" "West Distributor" StWd "west" "" "sf1966" "west-plugin.html" 1160 820
  "${CMAKE_SOURCE_DIR}/plugins/ui/west-plugin.html::west-plugin.html"
  "${CMAKE_SOURCE_DIR}/ui/west-distributor.css::west-distributor.css"
  "${CMAKE_SOURCE_DIR}/ui/kit/sketch-paper.js::sketch-paper.js"
  "${CMAKE_SOURCE_DIR}/ui/west-distributor-dsp.js::west-distributor-dsp.js"
  "${CMAKE_SOURCE_DIR}/ui/os/core/lab-store.js::lab-store.js"
  "${CMAKE_SOURCE_DIR}/ui/os/core/lab-west.js::lab-west.js"
  "${CMAKE_SOURCE_DIR}/ui/west-distributor.js::west-distributor.js")

# 2. Drone Lab — Microtonal 4-voice drone & feedback circle
s88_add_instrument_plugin(DroneLab "drone-lab" "Drone Lab" StDr "drone" "" "cab55" "drone-plugin.html" 1100 740
  "${CMAKE_SOURCE_DIR}/plugins/ui/drone-plugin.html::drone-plugin.html"
  "${CMAKE_SOURCE_DIR}/ui/raw.css::raw.css"
  "${CMAKE_SOURCE_DIR}/ui/kit/kit.css::kit/kit.css"
  "${CMAKE_SOURCE_DIR}/ui/kit/parts.css::kit/parts.css"
  "${CMAKE_SOURCE_DIR}/ui/hw-controls.css::hw-controls.css"
  "${CMAKE_SOURCE_DIR}/ui/kit/iconsvg.js::kit/iconsvg.js"
  "${CMAKE_SOURCE_DIR}/ui/kit/icons.js::kit/icons.js"
  "${CMAKE_SOURCE_DIR}/ui/kit/kit.js::kit/kit.js"
  "${CMAKE_SOURCE_DIR}/ui/kit/parts.js::kit/parts.js"
  "${CMAKE_SOURCE_DIR}/ui/kit/cube.js::kit/cube.js"
  "${CMAKE_SOURCE_DIR}/ui/hw-controls.js::hw-controls.js"
  "${CMAKE_SOURCE_DIR}/ui/scope-engine.js::scope-engine.js"
  "${CMAKE_SOURCE_DIR}/ui/kit/labs.css::kit/labs.css"
  "${CMAKE_SOURCE_DIR}/ui/kit/labs.js::kit/labs.js"
  "${CMAKE_SOURCE_DIR}/ui/model.js::model.js"
  "${CMAKE_SOURCE_DIR}/ui/bridge.js::bridge.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-tunings.js::drone-tunings.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-kinds.js::drone-kinds.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-voices.js::drone-voices.js"
  "${CMAKE_SOURCE_DIR}/ui/os/core/lab-store.js::lab-store.js"
  "${CMAKE_SOURCE_DIR}/ui/os/core/drone-player.js::drone-player.js"
  "${CMAKE_SOURCE_DIR}/ui/os/core/lab-drone.js::lab-drone.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-tubes.js::drone-tubes.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-desk.js::drone-desk.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-machine.js::drone-machine.js"
  "${CMAKE_SOURCE_DIR}/ui/drone-lab.js::drone-lab.js")

# 3–8. Modeled Instruments (share compact modeled-plugin faceplate + patches.json)
set(S88_MODELED_ASSETS
  "${CMAKE_SOURCE_DIR}/plugins/ui/modeled-plugin.html::modeled-plugin.html"
  "${CMAKE_SOURCE_DIR}/plugins/ui/modeled-plugin.css::modeled-plugin.css"
  "${CMAKE_SOURCE_DIR}/plugins/ui/modeled-plugin.js::modeled-plugin.js"
  "${CMAKE_SOURCE_DIR}/ui/hw-controls.css::hw-controls.css"
  "${CMAKE_SOURCE_DIR}/ui/hw-controls.js::hw-controls.js"
  "${CMAKE_SOURCE_DIR}/ui/presets/patches.json::presets/patches.json")

s88_add_instrument_plugin(StellatePiano   "stellate-piano"   "Stellate Piano"   StPn "modeled" "PIANO"  "Grand piano, model"  "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
s88_add_instrument_plugin(StellateGuitar  "stellate-guitar"  "Stellate Guitar"  StGt "modeled" "GUITAR" "Nylon guitar, model" "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
s88_add_instrument_plugin(StellateStrings "stellate-strings" "Stellate Strings" StSt "modeled" "PHYS"   "Violin, model"       "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
s88_add_instrument_plugin(StellateBrass   "stellate-brass"   "Stellate Brass"   StBr "modeled" "BRASS"  "Trumpet, model"      "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
s88_add_instrument_plugin(StellateWinds   "stellate-winds"   "Stellate Winds"   StWn "modeled" "WIND"   "Flute, model"        "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
s88_add_instrument_plugin(StellateStruck  "stellate-struck"  "Stellate Struck"  StSk "modeled" "STRUCK" "Tine piano, model"   "modeled-plugin.html" 880 560 ${S88_MODELED_ASSETS})
