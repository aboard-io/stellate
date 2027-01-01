# Stellate for the Mac, the iPhone and the iPad: the engine, the page and a host of our own (src/app).
#   node tools/build.mjs mac      the Mac app, in dist/mac
#   node tools/build.mjs ios      the iPhone app, for the simulator, in dist/ios
# The page comes from dist/pages (node tools/build.mjs pages), which those two make first.
set(S88_PAGES "${CMAKE_SOURCE_DIR}/dist/pages" CACHE PATH "The page's files, as tools/build.mjs pages makes them")
set(S88_APP_ID "io.github.ftrain.stellate" CACHE STRING "The app's bundle id")
set(S88_TEAM "" CACHE STRING "The Apple team that signs the app for a phone (empty: choose it in Xcode)")

if(NOT CMAKE_SYSTEM_NAME STREQUAL "iOS")
  add_executable(s88app tests/s88app.cpp src/app/App.cpp)
  target_link_libraries(s88app PRIVATE s88_engine)
  add_test(NAME s88app COMMAND s88app "${CMAKE_SOURCE_DIR}/ui")
endif()

if(NOT S88_APP)
  return()
endif()
enable_language(OBJC OBJCXX)
set(CMAKE_OBJCXX_STANDARD 17)
file(READ "${CMAKE_SOURCE_DIR}/targets/targets.json" targets)
string(JSON S88_APP_VERSION GET "${targets}" version)
if(CMAKE_SYSTEM_NAME STREQUAL "iOS")
  set(face src/app/Phone.mm)
  set(kits UIKit UniformTypeIdentifiers)
  set(plist Phone.plist.in)
else()
  set(face src/app/Mac.mm src/app/Settings.mm src/app/Update.mm)
  set(kits Cocoa Security UniformTypeIdentifiers)
  set(plist Mac.plist.in)
endif()
add_executable(Stellate MACOSX_BUNDLE src/app/App.cpp src/app/Shell.mm src/app/Sound.mm ${face})
target_compile_options(Stellate PRIVATE -Wall -Wextra $<$<COMPILE_LANGUAGE:OBJCXX>:-fobjc-arc>)
option(S88_APP_TEST "An app that tests/app.mjs can look into (never a release)" OFF)
if(S88_APP_TEST)
  target_compile_definitions(Stellate PRIVATE S88_APP_TEST=1)
endif()
target_link_libraries(Stellate PRIVATE s88_engine "-framework WebKit" "-framework AudioToolbox" "-framework AVFoundation"
  "-framework CoreMIDI" "-framework CoreAudio")
foreach(kit ${kits})
  target_link_libraries(Stellate PRIVATE "-framework ${kit}")
endforeach()
set_target_properties(Stellate PROPERTIES
  MACOSX_BUNDLE_INFO_PLIST "${CMAKE_SOURCE_DIR}/src/app/${plist}"
  MACOSX_BUNDLE_BUNDLE_NAME "Stellate"
  MACOSX_BUNDLE_GUI_IDENTIFIER "${S88_APP_ID}"
  MACOSX_BUNDLE_BUNDLE_VERSION "${S88_APP_VERSION}"
  MACOSX_BUNDLE_SHORT_VERSION_STRING "${S88_APP_VERSION}"
  XCODE_ATTRIBUTE_PRODUCT_BUNDLE_IDENTIFIER "${S88_APP_ID}"
  XCODE_ATTRIBUTE_CLANG_ENABLE_OBJC_ARC YES
  XCODE_ATTRIBUTE_TARGETED_DEVICE_FAMILY "1,2"
  XCODE_ATTRIBUTE_DEVELOPMENT_TEAM "${S88_TEAM}"
  XCODE_ATTRIBUTE_CODE_SIGN_STYLE "Automatic"
  XCODE_ATTRIBUTE_ASSETCATALOG_COMPILER_APPICON_NAME "AppIcon")
# The icon
set(icon "${CMAKE_SOURCE_DIR}/src/ios/AppIcon-1024.png")
if(CMAKE_SYSTEM_NAME STREQUAL "iOS")
  set(art "${CMAKE_BINARY_DIR}/Stellate.xcassets")
  configure_file("${icon}" "${art}/AppIcon.appiconset/AppIcon.png" COPYONLY)
  file(WRITE "${art}/Contents.json" [[{"info":{"author":"xcode","version":1}}]])
  file(WRITE "${art}/AppIcon.appiconset/Contents.json"
    [[{"images":[{"filename":"AppIcon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"author":"xcode","version":1}}]])
  target_sources(Stellate PRIVATE "${art}")
  set_source_files_properties("${art}" PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
else()
  find_program(S88_NODE node REQUIRED)
  set(art "${CMAKE_BINARY_DIR}/Stellate.icns")
  execute_process(COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/icon.mjs" "${icon}" "${art}" COMMAND_ERROR_IS_FATAL ANY)
  target_sources(Stellate PRIVATE "${art}")
  set_source_files_properties("${art}" PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
endif()
# The page goes in whole, as it is. (Not listed one by one: there are seven thousand files.)
if(CMAKE_SYSTEM_NAME STREQUAL "iOS")
  set(into "$<TARGET_BUNDLE_DIR:Stellate>/ui")
else()
  set(into "$<TARGET_BUNDLE_DIR:Stellate>/Contents/Resources/ui")
endif()
if(CMAKE_GENERATOR STREQUAL "Xcode") # (within the target: Xcode signs the app when this is done)
  add_custom_command(TARGET Stellate POST_BUILD COMMAND rsync -a --delete "${S88_PAGES}/" "${into}/") # (not VERBATIM: the shell has a part of the path)
else()
  add_custom_target(StellatePages ALL COMMAND rsync -a --delete "${S88_PAGES}/" "${into}/" VERBATIM)
  add_dependencies(StellatePages Stellate)
endif()
