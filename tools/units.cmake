# The list of units (src/stellate88/Unit.h), read from the files themselves: every S88_UNIT(name) at the start of a line in a
# Unit*.cpp. (By a script and not by static objects, which a linker drops from a static library.) wasm/build.sh does the same.
#   cmake -DOUT=UnitList.h "-DFILES=a.cpp,b.cpp" -P tools/units.cmake
string(REPLACE "," ";" FILES "${FILES}")
set(text "// written by tools/units.cmake from the S88_UNIT lines of the units' files\n#define S88_UNITS(X)")
foreach(f IN LISTS FILES)
  file(STRINGS "${f}" lines REGEX "^S88_UNIT\\([a-z0-9_]+\\)")
  foreach(l IN LISTS lines)
    string(REGEX REPLACE "^S88_UNIT\\(([a-z0-9_]+)\\).*" "\\1" name "${l}")
    string(APPEND text " X(${name})")
  endforeach()
endforeach()
file(WRITE "${OUT}.new" "${text}\n")
execute_process(COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${OUT}.new" "${OUT}")
