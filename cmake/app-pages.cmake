# The pages in the Mac and iOS apps and in the plug-in: one folder, "ui" in the bundle's resources, which Plugin.cpp reads.
# It is what a site gets (tools/build.mjs), without what only a browser needs to work offline. A folder has a name of its
# own, so no command line or environment has to hold thousands of files (Xcode's could not).
find_program(S88_NODE node REQUIRED)
set(S88_PAGES ${CMAKE_BINARY_DIR}/pages) # (and pages.json beside it: what is in it. It is new only when the pages are)
add_custom_target(s88_pages BYPRODUCTS ${S88_PAGES}.json
  COMMAND ${S88_NODE} ${CMAKE_SOURCE_DIR}/tools/build.mjs pages --out ${S88_PAGES} --if-changed
  COMMENT "The app's pages" VERBATIM)

# s88_put_pages(target folder): the pages into FOLDER of TARGET's bundle after each link; and new pages link it again
function(s88_put_pages target folder)
  add_dependencies(${target} s88_pages)
  set_property(TARGET ${target} APPEND PROPERTY LINK_DEPENDS ${S88_PAGES}.json)
  add_custom_command(TARGET ${target} POST_BUILD
    COMMAND ${CMAKE_COMMAND} -DFROM=${S88_PAGES} "-DTO=${folder}" -P ${CMAKE_SOURCE_DIR}/cmake/put_pages.cmake VERBATIM)
endfunction()
