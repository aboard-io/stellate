set(S88_PRODUCTS "" CACHE STRING "Comma-separated catalog IDs, empty for all")
string(REPLACE "," ";" products "${S88_PRODUCTS}")
find_program(S88_NODE node REQUIRED)
set(S88_PLUGIN_BAKED "${CMAKE_BINARY_DIR}/plugin_data")
execute_process(COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/bake.mjs" "${S88_PLUGIN_BAKED}" ${products} COMMAND_ERROR_IS_FATAL ANY OUTPUT_QUIET)
execute_process(COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/page.mjs" "${S88_PLUGIN_BAKED}" ${products} COMMAND_ERROR_IS_FATAL ANY OUTPUT_QUIET)

execute_process(COMMAND "${S88_NODE}" --input-type=module -e
  "import {licenseText} from './tools/package_mac_vsts.mjs'; process.stdout.write(licenseText())"
  WORKING_DIRECTORY "${CMAKE_SOURCE_DIR}" OUTPUT_FILE "${S88_PLUGIN_BAKED}/suite/Licenses.txt" COMMAND_ERROR_IS_FATAL ANY)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_SOURCE_DIR}/credits.json"
  "${CMAKE_SOURCE_DIR}/ui/CREDITS.txt" "${CMAKE_SOURCE_DIR}/tools/package_mac_vsts.mjs" "${CMAKE_SOURCE_DIR}/tools/credits.mjs")
file(STRINGS "${S88_PLUGIN_BAKED}/page-inputs.txt" page_inputs)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${page_inputs})
file(GLOB factory_scores CONFIGURE_DEPENDS "${CMAKE_SOURCE_DIR}/ui/spl/room/clockwork/*.spl" "${CMAKE_SOURCE_DIR}/ui/spl/racks/*.spl")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${factory_scores})
file(READ "${CMAKE_SOURCE_DIR}/plugins/catalog.json" S88_CATALOG)
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS "${CMAKE_SOURCE_DIR}/plugins/catalog.json" "${CMAKE_SOURCE_DIR}/plugins/param-ids.json"
  "${CMAKE_SOURCE_DIR}/ui/presets/inserts.json" "${CMAKE_SOURCE_DIR}/plugins/model-patches.json" "${CMAKE_SOURCE_DIR}/plugins/bake.mjs"
  "${CMAKE_SOURCE_DIR}/ui/instrument-tree.js" "${CMAKE_SOURCE_DIR}/ui/instrument-photos.js"
  "${CMAKE_SOURCE_DIR}/ui/instrument-picker.js" "${CMAKE_SOURCE_DIR}/ui/presets/library.json"
  "${CMAKE_SOURCE_DIR}/plugins/cabinet.mjs"
  "${CMAKE_SOURCE_DIR}/plugins/families.mjs" "${CMAKE_SOURCE_DIR}/plugins/response.mjs" "${CMAKE_SOURCE_DIR}/plugins/responses.json" "${CMAKE_SOURCE_DIR}/plugins/rack-strips.json" "${CMAKE_SOURCE_DIR}/plugins/rack-panels.json" "${CMAKE_SOURCE_DIR}/ui/tables.json" "${CMAKE_SOURCE_DIR}/plugins/model-variations.json"
  "${CMAKE_SOURCE_DIR}/plugins/drone-presets.json" "${CMAKE_SOURCE_DIR}/kits/instrument-kit/spec.mjs"
  "${CMAKE_SOURCE_DIR}/ui/spl/racks.json" "${CMAKE_SOURCE_DIR}/ui/presets/patches.json" "${CMAKE_SOURCE_DIR}/ui/presets/kits.json"
  "${CMAKE_SOURCE_DIR}/plugins/settings.mjs" "${CMAKE_SOURCE_DIR}/plugins/resources.mjs"
  "${CMAKE_SOURCE_DIR}/plugins/page.mjs" "${CMAKE_SOURCE_DIR}/plugins/page-parts.mjs" "${CMAKE_SOURCE_DIR}/plugins/shared.mjs"
  "${CMAKE_SOURCE_DIR}/tools/later.mjs"
  "${CMAKE_SOURCE_DIR}/plugins/ui/plugin.html" "${CMAKE_SOURCE_DIR}/plugins/ui/shell.css"
  "${CMAKE_SOURCE_DIR}/plugins/ui/shell.js")
string(JSON S88_PLUGIN_VERSION GET "${S88_CATALOG}" version)
string(JSON S88_PLUGIN_VENDOR GET "${S88_CATALOG}" vendor)
string(JSON S88_PLUGIN_PREFIX GET "${S88_CATALOG}" bundlePrefix)
string(JSON S88_PLUGIN_COUNT LENGTH "${S88_CATALOG}" plugins)
math(EXPR S88_PLUGIN_LAST "${S88_PLUGIN_COUNT} - 1")
add_custom_target(plugins)
enable_language(OBJC OBJCXX)
set(CMAKE_OBJCXX_STANDARD 17)
set(CLAP_WRAPPER_CMAKE_CURRENT_SOURCE_DIR "${CMAKE_SOURCE_DIR}/third_party/clap-wrapper")
set(VST3_SDK_ROOT "${CMAKE_SOURCE_DIR}/third_party/vst3sdk")
set(AUDIOUNIT_SDK_ROOT "${CMAKE_SOURCE_DIR}/third_party/AudioUnitSDK")
set(CLAP_WRAPPER_DOWNLOAD_DEPENDENCIES OFF)
add_library(clap ALIAS s88_clap_headers)
add_library(base-sdk-clap ALIAS s88_clap_headers)
add_subdirectory(third_party/clap-wrapper)


add_library(PlugCore OBJECT plugins/Clap.cpp)
target_compile_features(PlugCore PRIVATE cxx_std_20)
include(plugins/runtime.cmake)
target_link_libraries(PlugCore PRIVATE s88_clap_headers PlugRuntime)
target_compile_options(PlugCore PRIVATE -ffp-contract=off -Os -fvisibility=hidden -fvisibility-inlines-hidden)
set_source_files_properties(plugins/Mac.mm PROPERTIES COMPILE_OPTIONS -fobjc-arc)
# Resolve the embedded entry by address, never by bundle ID or search path.
target_compile_definitions(clap-wrapper-shared-detail PRIVATE STATICALLY_LINKED_CLAP_ENTRY=1)
function(stellate_bundle t target format data)
  set(out "${CMAKE_BINARY_DIR}/${target}_artefacts/${CMAKE_BUILD_TYPE}/${format}")
  set(asset "${S88_PLUGIN_BAKED}/${data}/Stellate.data" "${S88_PLUGIN_BAKED}/${data}/Licenses.txt")
  # The sounds are in a language's folder, which a signature lets be missing: the installer brings them once and links them in
  # (tools/package_mac_vsts.mjs, BANK). Anywhere else, a bundle without them has a broken signature, and Apple refuses the package
  set_source_files_properties("${S88_PLUGIN_BAKED}/${data}/Stellate.data" PROPERTIES MACOSX_PACKAGE_LOCATION Resources/en.lproj)
  set_source_files_properties("${S88_PLUGIN_BAKED}/${data}/Licenses.txt" PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
  set_target_properties(${t} PROPERTIES
    LIBRARY_OUTPUT_DIRECTORY "${out}" RUNTIME_OUTPUT_DIRECTORY "${out}"
    CXX_VISIBILITY_PRESET hidden OBJCXX_VISIBILITY_PRESET hidden VISIBILITY_INLINES_HIDDEN ON)
  target_sources(${t} PRIVATE plugins/Mac.mm ${asset})
  target_compile_definitions(${t} PRIVATE S88EmbeddedPage=S88Page_${t}_${revision} S88WebView=S88Web_${t}_${revision})
  target_link_libraries(${t} PRIVATE PlugCore PlugRuntime s88_clap_headers "-framework Cocoa" "-framework WebKit" z)
  target_link_options(${t} PRIVATE -Wl,-dead_strip -Wl,-x)
  add_dependencies(plugin_binaries_target ${t})
  list(APPEND plugin_binaries "$<TARGET_FILE:${t}>")
  set(plugin_binaries "${plugin_binaries}" PARENT_SCOPE)
endfunction()

add_custom_target(plugin_binaries_target)
add_custom_target(plugin_pages COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/page-check.mjs"
  "${S88_PLUGIN_BAKED}" "" ${products} VERBATIM)
add_dependencies(plugins plugin_pages plugin_binaries_target)
set(class_ids "")
foreach(I RANGE ${S88_PLUGIN_LAST})
  foreach(KEY id target name code kind)
    string(JSON P_${KEY} GET "${S88_CATALOG}" plugins ${I} ${KEY})
  endforeach()
  if(products AND NOT P_id IN_LIST products)
    continue()
  endif()
  set(type aumu)
  if(P_kind STREQUAL "effect")
    set(type aufx)
  endif()
  list(APPEND suite_ids ${P_id})
  list(APPEND suite_names "${P_name}")
  list(APPEND suite_codes ${P_code})
  list(APPEND suite_types ${type})
  string(HEX "Stlt${P_code}" uid)
  string(APPEND class_ids " \"ABCDEF019182FAEB${uid}\",")
endforeach()

set(t Stellate_Standalone)
set(icon_file AppIcon.icns)
set(art "${CMAKE_SOURCE_DIR}/src/ios/AppIcon-1024.png")
set(icon "${S88_PLUGIN_BAKED}/suite/${icon_file}")
add_custom_command(OUTPUT "${icon}"
  COMMAND "${S88_NODE}" "${CMAKE_SOURCE_DIR}/plugins/icon.mjs" "${art}" "${icon}"
  DEPENDS "${art}" "${CMAKE_SOURCE_DIR}/plugins/icon.mjs" VERBATIM)
set_source_files_properties("${icon}" PROPERTIES MACOSX_PACKAGE_LOCATION Resources)
set_source_files_properties(plugins/Suite.mm PROPERTIES COMPILE_OPTIONS -fobjc-arc)
add_executable(${t} MACOSX_BUNDLE plugins/Suite.mm "${icon}")
set(S88_MICROPHONE "<key>NSMicrophoneUsageDescription</key><string>Process sound from the audio input you choose.</string>")
target_add_standalone_wrapper(TARGET ${t} OUTPUT_NAME Stellate BUNDLE_VERSION "${S88_PLUGIN_VERSION}"
  BUNDLE_IDENTIFIER "${S88_PLUGIN_PREFIX}.suite.app" STATICALLY_LINKED_CLAP_ENTRY TRUE)
set_target_properties(${t} PROPERTIES MACOSX_BUNDLE_ICON_FILE "${icon_file}")
target_link_options(${t} PRIVATE "-Wl,-exported_symbol,_main")
stellate_bundle(${t} Stellate Standalone suite)
set(icon_file "")
file(CONFIGURE OUTPUT "${CMAKE_BINARY_DIR}/StellateIDs.h"
  CONTENT "static constexpr const char *classIDs[] = { ${class_ids} };\n")
foreach(format CLAP VST3 AU)
  set(t Stellate_${format})
  add_library(${t} MODULE)
  set(args OUTPUT_NAME Stellate BUNDLE_VERSION "${S88_PLUGIN_VERSION}" BUNDLE_IDENTIFIER "${S88_PLUGIN_PREFIX}.suite")
  if(format STREQUAL CLAP)
    target_add_clap_configuration(TARGET ${t} ${args})
    set(exports _clap_entry)
  elseif(format STREQUAL VST3)
    target_add_vst3_wrapper(TARGET ${t} ${args})
    target_include_directories(${t}-clap-wrapper-vst3-lib PRIVATE "${CMAKE_BINARY_DIR}")
    target_compile_definitions(${t}-clap-wrapper-vst3-lib PRIVATE STELLATE_CLASS_IDS=1)
    set(exports _GetPluginFactory _bundleEntry _bundleExit)
  else()
    target_compile_options(${t} PRIVATE -Wno-error=gnu-statement-expression-from-macro-expansion -Wno-error=perf-constraint-implies-noexcept)
    set_target_properties(${t} PROPERTIES CXX_STANDARD 23 OBJCXX_STANDARD 23)
    target_add_auv2_wrapper(TARGET ${t} ${args} MANUFACTURER_NAME "${S88_PLUGIN_VENDOR}"
      MANUFACTURER_CODE Stlt BUNDLE_PREFIX "${S88_PLUGIN_PREFIX}")
    set(exports "")
    foreach(code IN LISTS suite_codes)
      list(APPEND exports "_wrapAsAUV2_${code}Factory")
    endforeach()
  endif()
  foreach(symbol IN LISTS exports)
    target_link_options(${t} PRIVATE "-Wl,-exported_symbol,${symbol}")
  endforeach()
  stellate_bundle(${t} Stellate ${format} suite)
endforeach()
include(plugins/checks.cmake)
