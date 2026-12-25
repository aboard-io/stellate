cmake_minimum_required(VERSION 3.20)
project(atlas_fixture LANGUAGES CXX)

include(cmake/warnings.cmake)

set(CORE_SOURCES
  src/dsp.cpp
  src/filter.cpp
)

add_library(core STATIC ${CORE_SOURCES})
add_executable(demo src/main.cpp)
target_link_libraries(demo PRIVATE core)
