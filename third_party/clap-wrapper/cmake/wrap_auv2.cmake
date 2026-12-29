# Local single-component version of clap-wrapper's AUv2 target.
# CMake regenerates Info.plist even without relinking. Configure the actual
# component description here so it never falls back to the generic app plist.
function(target_add_auv2_wrapper)
    set(fields TARGET OUTPUT_NAME BUNDLE_IDENTIFIER BUNDLE_VERSION MANUFACTURER_NAME
        MANUFACTURER_CODE SUBTYPE_CODE INSTRUMENT_TYPE)
    cmake_parse_arguments(AUV2 "" "${fields}" "" ${ARGN})
    set(t ${AUV2_TARGET})
    set(src "${CLAP_WRAPPER_CMAKE_CURRENT_SOURCE_DIR}/src")
    set(gen "${CMAKE_CURRENT_BINARY_DIR}/${t}-config")
    string(REPLACE "." ";" version "${AUV2_BUNDLE_VERSION}")
    list(GET version 0 major)
    list(GET version 1 minor)
    list(GET version 2 patch)
    math(EXPR version_number "(${major} << 16) + (${minor} << 8) + ${patch}")
    set(AUV2_FACTORY AUMusicDeviceFactory)
    if(AUV2_INSTRUMENT_TYPE STREQUAL "aufx")
        set(AUV2_FACTORY AUBaseFactory)
    endif()
    foreach(file AU.plist generated_entrypoints.hxx generated_cocoaclasses.hxx)
        configure_file("${CMAKE_CURRENT_FUNCTION_LIST_DIR}/${file}.in" "${gen}/${file}")
    endforeach()
    target_sources(${t} PRIVATE
        ${src}/detail/os/macos.mm ${src}/wrapasauv2.cpp
        ${src}/detail/auv2/auv2_shared.mm ${src}/detail/auv2/process.cpp
        ${src}/detail/auv2/wrappedview.mm ${src}/detail/auv2/parameter.cpp)
    target_include_directories(${t} PRIVATE "${gen}" "${src}")
    target_compile_options(${t} PRIVATE -fno-char8_t)
    target_link_libraries(${t} PRIVATE clap base-sdk-auv2 clap-wrapper-extensions
        clap-wrapper-shared-detail clap-wrapper-compile-options
        "-framework Foundation" "-framework CoreFoundation" "-framework AppKit"
        "-framework AudioToolbox" "-framework CoreMIDI")
    set_target_properties(${t} PROPERTIES
        BUNDLE TRUE BUNDLE_EXTENSION component LIBRARY_OUTPUT_NAME "${AUV2_OUTPUT_NAME}"
        MACOSX_BUNDLE_GUI_IDENTIFIER "${AUV2_BUNDLE_IDENTIFIER}"
        MACOSX_BUNDLE_BUNDLE_NAME "${AUV2_OUTPUT_NAME}"
        MACOSX_BUNDLE_BUNDLE_VERSION "${AUV2_BUNDLE_VERSION}"
        MACOSX_BUNDLE_SHORT_VERSION_STRING "${AUV2_BUNDLE_VERSION}"
        MACOSX_BUNDLE_INFO_PLIST "${gen}/AU.plist")
    macos_bundle_flag(TARGET ${t})
endfunction()
