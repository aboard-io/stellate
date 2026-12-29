# A matching library travels beside the instruments, once per format.
# Different engine revisions must never replace one another on partial upgrades.
set(engine_dir "${CMAKE_SOURCE_DIR}/src/stellate88")
file(GLOB_RECURSE inputs CONFIGURE_DEPENDS "${engine_dir}/*.h" "${engine_dir}/*.inc")
list(APPEND inputs ${S88_ENGINE_SOURCES} ${S88_MICRO_SOURCES} ${S88_DSP_CORE_SOURCES}
  "${CMAKE_CURRENT_LIST_FILE}" "${CMAKE_CURRENT_LIST_DIR}/forms.mjs")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${inputs})
set(signature "${S88_PLUGIN_VERSION}:${S88_USE_ACCELERATE}:${CMAKE_CXX_COMPILER_VERSION}:${CMAKE_OSX_ARCHITECTURES}:${CMAKE_BUILD_TYPE}:${CMAKE_OSX_DEPLOYMENT_TARGET}")
foreach(input IN LISTS inputs)
  get_filename_component(input "${input}" ABSOLUTE BASE_DIR "${CMAKE_SOURCE_DIR}")
  file(SHA256 "${input}" hash)
  string(APPEND signature "${hash}")
endforeach()
file(SHA256 "${S88_PLUGIN_BAKED}/Assets.cpp" assets)
string(SHA256 signature "${signature}${assets}")
string(SUBSTRING "${signature}" 0 16 revision)
execute_process(COMMAND "${S88_NODE}" "${CMAKE_CURRENT_LIST_DIR}/forms.mjs"
  "${engine_dir}/table/Forms.h" "${CMAKE_BINARY_DIR}" COMMAND_ERROR_IS_FATAL ANY)
add_library(PlugRuntime SHARED "${S88_PLUGIN_BAKED}/Assets.cpp" ${S88_ENGINE_SOURCES} "${CMAKE_BINARY_DIR}/PlugForms.cpp")
target_link_libraries(PlugRuntime PRIVATE z $<TARGET_PROPERTY:s88_engine,LINK_LIBRARIES>)
target_compile_options(PlugRuntime PRIVATE -Os -ffp-contract=off -fvisibility-inlines-hidden)
target_compile_definitions(PlugRuntime PUBLIC $<TARGET_PROPERTY:s88_engine,INTERFACE_COMPILE_DEFINITIONS>)
target_include_directories(PlugRuntime PUBLIC "${engine_dir}" "$<TARGET_PROPERTY:s88_engine,INTERFACE_INCLUDE_DIRECTORIES>")
set_target_properties(PlugRuntime PROPERTIES PREFIX "" OUTPUT_NAME "Stellate-${revision}"
  BUILD_WITH_INSTALL_NAME_DIR YES INSTALL_NAME_DIR "@loader_path/../../..")
foreach(t PlugRuntime PlugCore)
  target_compile_options(${t} PRIVATE -ivfsoverlay "${CMAKE_BINARY_DIR}/forms.json")
endforeach()
file(WRITE "${CMAKE_BINARY_DIR}/runtime.txt" "Stellate-${revision}.dylib\n")
