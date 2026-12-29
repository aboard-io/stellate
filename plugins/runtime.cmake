# Static runtime, linked privately into each executable.
set(engine_dir "${CMAKE_SOURCE_DIR}/src/stellate88")
file(GLOB_RECURSE inputs CONFIGURE_DEPENDS "${engine_dir}/*.h" "${engine_dir}/*.inc")
file(GLOB_RECURSE shell_inputs CONFIGURE_DEPENDS
  "plugins/*.h" "plugins/Mac.mm" "plugins/Suite.mm" "plugins/Clap.cpp" "plugins/plugins.cmake"
  "third_party/clap-wrapper/src/*" "third_party/clap-wrapper/cmake/*")
list(APPEND inputs ${shell_inputs} ${S88_ENGINE_SOURCES} ${S88_MICRO_SOURCES} ${S88_DSP_CORE_SOURCES}
  "${CMAKE_CURRENT_LIST_FILE}" "${CMAKE_CURRENT_LIST_DIR}/forms.mjs")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS ${inputs})
set(signature "${S88_PLUGIN_VERSION}:${S88_USE_ACCELERATE}:${CMAKE_CXX_COMPILER_VERSION}:${CMAKE_OSX_ARCHITECTURES}:${CMAKE_BUILD_TYPE}:${CMAKE_OSX_DEPLOYMENT_TARGET}:${CMAKE_CXX_FLAGS}:${CMAKE_OBJCXX_FLAGS}")
foreach(input IN LISTS inputs)
  get_filename_component(input "${input}" ABSOLUTE BASE_DIR "${CMAKE_SOURCE_DIR}")
  file(SHA256 "${input}" hash)
  string(APPEND signature "${hash}")
endforeach()
file(SHA256 "${S88_PLUGIN_BAKED}/suite/Stellate.data" assets)
string(SHA256 signature "${signature}${assets}")
string(SUBSTRING "${signature}" 0 16 revision)
execute_process(COMMAND "${S88_NODE}" "${CMAKE_CURRENT_LIST_DIR}/forms.mjs"
  "${engine_dir}/table/Forms.h" "${CMAKE_BINARY_DIR}" COMMAND_ERROR_IS_FATAL ANY)
add_library(PlugRuntime STATIC ${S88_ENGINE_SOURCES} "${CMAKE_BINARY_DIR}/PlugForms.cpp")
target_link_libraries(PlugRuntime PRIVATE z $<TARGET_PROPERTY:s88_engine,LINK_LIBRARIES>)
target_compile_options(PlugRuntime PRIVATE -Os -ffp-contract=off -fvisibility=hidden -fvisibility-inlines-hidden)
target_compile_definitions(PlugRuntime PUBLIC $<TARGET_PROPERTY:s88_engine,INTERFACE_COMPILE_DEFINITIONS>)
target_include_directories(PlugRuntime PUBLIC "${engine_dir}" "$<TARGET_PROPERTY:s88_engine,INTERFACE_INCLUDE_DIRECTORIES>")
foreach(t PlugRuntime PlugCore)
  target_compile_options(${t} PRIVATE -ivfsoverlay "${CMAKE_BINARY_DIR}/forms.json")
endforeach()
