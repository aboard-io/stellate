# STELLATE 88 for iPhone and iPad: the plugin as an iOS app (Standalone) with an Audio Unit extension (AUv3) inside
# it, for GarageBand, AUM and the rest. Only the engine and the plugin: no tests.
# CMakeLists.txt includes this when CMAKE_SYSTEM_NAME is iOS:
#   cmake -B build-ios -G Xcode -DCMAKE_SYSTEM_NAME=iOS -DCMAKE_OSX_DEPLOYMENT_TARGET=16.0
#   cmake --build build-ios --target STELLATE88_Standalone -- -sdk iphonesimulator      (the simulator: no signing)
#   open build-ios/emuvst.xcodeproj                                                     (a phone: docs/IPHONE.md)
#
# >>> CHANGE THESE for your own Apple account (or in Xcode, Signing & Capabilities). The bundle id must be one no one
# >>> else has used; the AUv3's is made from it (JUCE's rule: <id>.stellate88AUv3). The team id is in Xcode >
# >>> Settings > Accounts, or developer.apple.com > Membership. Empty: pick the team in Xcode.
set(S88_BUNDLE_ID "io.github.ftrain.stellate88" CACHE STRING "The iOS app's bundle id (change to your own)")
set(S88_DEVELOPMENT_TEAM "4984LAJC8A" CACHE STRING "The Apple development team id that signs the app (empty: choose in Xcode)")
option(S88_IOS_MIX_WITH_OTHERS "Play along with other apps' sound (AVAudioSessionCategoryOptionMixWithOthers)" ON)

if(NOT CMAKE_GENERATOR STREQUAL "Xcode")
  message(FATAL_ERROR "STELLATE 88 for iOS: use the Xcode generator (-G Xcode); the AUv3 extension needs it")
endif()
if(NOT CMAKE_OSX_DEPLOYMENT_TARGET)
  set(CMAKE_OSX_DEPLOYMENT_TARGET 16.0 CACHE STRING "" FORCE)
endif()
# signing: automatic, by the team above; Xcode makes the certificate and the profile when building for a device
set(CMAKE_XCODE_ATTRIBUTE_CODE_SIGN_STYLE "Automatic")
set(CMAKE_XCODE_ATTRIBUTE_DEVELOPMENT_TEAM "${S88_DEVELOPMENT_TEAM}")
set(CMAKE_XCODE_ATTRIBUTE_CODE_SIGN_IDENTITY "Apple Development")
set(CMAKE_XCODE_ATTRIBUTE_ONLY_ACTIVE_ARCH[variant=Debug] "YES")

FetchContent_Declare(juce GIT_REPOSITORY https://github.com/juce-framework/JUCE.git GIT_TAG 9.0.6 GIT_SHALLOW TRUE)
FetchContent_MakeAvailable(juce)

add_library(s88_engine STATIC ${S88_ENGINE_SOURCES} ${S88_DSP_CORE_SOURCES} ${S88_MICRO_SOURCES})
target_link_libraries(s88_engine PUBLIC s88_musl_math s88_pocketfft s88_yyjson)
target_compile_features(s88_engine PUBLIC cxx_std_17)
target_compile_options(s88_engine PRIVATE -Wall -Wextra -Wshadow -Wconversion -Wno-sign-conversion -O2)

juce_add_plugin(STELLATE88
  COMPANY_NAME emuvst
  BUNDLE_ID ${S88_BUNDLE_ID}
  PLUGIN_MANUFACTURER_CODE Emuv
  PLUGIN_CODE S88a
  IS_SYNTH TRUE
  NEEDS_MIDI_INPUT TRUE
  NEEDS_WEB_BROWSER TRUE
  FORMATS AUv3 Standalone
  PRODUCT_NAME "STELLATE 88"
  ICON_BIG ${CMAKE_SOURCE_DIR}/src/ios/AppIcon-1024.png
  TARGETED_DEVICE_FAMILY "1,2"
  # (the page is made for a phone held upright first, and turns with it)
  IPHONE_SCREEN_ORIENTATIONS UIInterfaceOrientationPortrait UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight
  IPAD_SCREEN_ORIENTATIONS UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight
  STATUS_BAR_HIDDEN TRUE
  REQUIRES_FULL_SCREEN TRUE
  # the app keeps playing with the screen off or another app in front (UIBackgroundModes audio)
  BACKGROUND_AUDIO_ENABLED TRUE
  # songs, presets and exports in Documents, which the Files app shows as On My iPhone > STELLATE 88
  FILE_SHARING_ENABLED TRUE
  PLIST_TO_MERGE "<plist><dict><key>LSSupportsOpeningDocumentsInPlace</key><true/></dict></plist>"
  # no microphone: the machine has no audio input
  MICROPHONE_PERMISSION_ENABLED FALSE)

# ui/ into the binary, as on the desktop (Plugin.cpp's resource provider serves it to the WKWebView): every file under
# its path with the folders as "__", but for the big audio and the browser-only engine
file(GLOB_RECURSE STELLATE88_UI CONFIGURE_DEPENDS ${CMAKE_SOURCE_DIR}/ui/*)
set(STELLATE88_BIG ${CMAKE_SOURCE_DIR}/ui/samples.wav ${CMAKE_SOURCE_DIR}/ui/tables.wav)
set(STELLATE88_CARDS ${CMAKE_SOURCE_DIR}/ui/cards/gm.bin ${CMAKE_SOURCE_DIR}/ui/cards/archive.bin) # (THE GM CARD's data, section 58, and THE ARCHIVE CARD's, 72: into Resources/cards, read when put in)
list(FILTER STELLATE88_UI EXCLUDE REGEX "/ui/(samples|tables)\\.wav$|/ui/cards/[^/]*\\.bin$|/ui/s88engine\\.(js|wasm)$|/ui/(worklet|web-backend|sw)\\.js$|/ui/sheet\\.html$|/\\.[^/]*$")
set(STELLATE88_FLAT)
foreach(f ${STELLATE88_UI})
  file(RELATIVE_PATH rel ${CMAKE_SOURCE_DIR}/ui ${f})
  string(REPLACE "/" "__" flat ${rel})
  configure_file(${f} ${CMAKE_BINARY_DIR}/ui_flat/${flat} COPYONLY)
  list(APPEND STELLATE88_FLAT ${CMAKE_BINARY_DIR}/ui_flat/${flat})
endforeach()
juce_add_binary_data(STELLATE88Data SOURCES ${STELLATE88_FLAT})
# (the desktop's list, CMakeLists.txt: keep the two alike)
target_sources(STELLATE88 PRIVATE src/stellate88/Plugin.cpp src/stellate88/IosWebView.mm
  src/host/HostIo.cpp src/host/PluginHostManager.cpp src/host/SongPlugins.cpp src/host/OfflineRender.cpp src/host/StateStore.cpp src/host/PluginScanner.cpp src/host/PluginList.cpp src/host/PluginConsent.cpp src/host/SandboxClient.cpp src/host/SandboxBells.cpp src/host/SandboxProtocol.cpp third_party/mts-esp/libMTSClient.cpp)
set_source_files_properties(third_party/mts-esp/libMTSClient.cpp PROPERTIES COMPILE_OPTIONS "-w")
target_link_libraries(STELLATE88 PRIVATE "-framework WebKit" "-framework UIKit")
target_compile_definitions(STELLATE88 PUBLIC JUCE_WEB_BROWSER=1 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0
  $<$<NOT:$<BOOL:${S88_IOS_MIX_WITH_OTHERS}>>:JUCE_DISABLE_AUDIO_MIXING_WITH_OTHER_APPS=1>)
target_link_libraries(STELLATE88 PRIVATE s88_engine STELLATE88Data juce::juce_audio_utils juce::juce_audio_formats juce::juce_gui_extra
  PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_warning_flags)
target_include_directories(STELLATE88 PRIVATE src/stellate88 third_party/mts-esp)
target_sources(STELLATE88_Standalone PRIVATE src/stellate88/AppInput.cpp)

# the big audio (samples.wav, tables.wav) into the app's bundle, once: the AUv3 inside it (STELLATE 88.app/PlugIns/
# ...appex) reads it from the app around it (Plugin.cpp resourceDirs)
add_custom_command(TARGET STELLATE88_Standalone POST_BUILD
  COMMAND ${CMAKE_COMMAND} -DDEST=$<TARGET_BUNDLE_DIR:STELLATE88_Standalone> "-DFILES=${STELLATE88_BIG}"
          -P ${CMAKE_SOURCE_DIR}/cmake/copy_if_exists.cmake
  COMMAND ${CMAKE_COMMAND} -DDEST=$<TARGET_BUNDLE_DIR:STELLATE88_Standalone>/cards "-DFILES=${STELLATE88_CARDS}"
          -P ${CMAKE_SOURCE_DIR}/cmake/copy_if_exists.cmake
  VERBATIM)
