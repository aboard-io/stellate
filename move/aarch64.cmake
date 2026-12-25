# To build for the Ableton Move, which is 64-bit ARM Linux:
#   cmake -DCMAKE_TOOLCHAIN_FILE=move/aarch64.cmake ...
# MOVE_CROSS names the compiler: the part before "gcc" and "g++", with its folder if it is not on the path.
set(CMAKE_SYSTEM_NAME Linux)
set(CMAKE_SYSTEM_PROCESSOR aarch64)
set(MOVE_CROSS "$ENV{MOVE_CROSS}")
if(NOT MOVE_CROSS)
  set(MOVE_CROSS aarch64-linux-gnu-)
endif()
set(CMAKE_C_COMPILER "${MOVE_CROSS}gcc")
set(CMAKE_CXX_COMPILER "${MOVE_CROSS}g++")
# ARMv8-A, without later cores' optional instructions. Keep the engine's
# floating point rules. GNU unique symbols can prevent dlclose.
set(MOVE_FLAGS "-mcpu=cortex-a72 -ffp-contract=off -ffunction-sections -fdata-sections")
set(CMAKE_C_FLAGS_INIT "${MOVE_FLAGS}")
set(CMAKE_CXX_FLAGS_INIT "${MOVE_FLAGS} -fno-gnu-unique")
set(CMAKE_FIND_ROOT_PATH_MODE_PROGRAM NEVER)
set(CMAKE_FIND_ROOT_PATH_MODE_LIBRARY ONLY)
set(CMAKE_FIND_ROOT_PATH_MODE_INCLUDE ONLY)
