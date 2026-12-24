cmake_minimum_required(VERSION 3.24)
project(signal_kit VERSION 1.2.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
option(SIGNAL_KIT_TESTS "Build unit tests" ON)
option(SIGNAL_KIT_SIMD "Enable vector instructions" OFF)

find_package(Threads REQUIRED)

add_library(signal_core STATIC src/filter.cpp src/window.cpp)
target_link_libraries(signal_core PUBLIC Threads::Threads)

add_executable(signal_cli src/main.cpp)
target_link_libraries(signal_cli PRIVATE signal_core)

add_subdirectory(examples)
