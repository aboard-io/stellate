// The engine's memory starts at 64 MB (wasm/build.sh), and no malloc makes it larger: what does not fit answers 0. Only
// s88_memory_grow does, which src/stellate88/Heap.cpp asks for between two blocks, for a song that needs it.
// (S88_HEAP=grow, a build to measure with, grows as it likes.)
addToLibrary({
#if MAXIMUM_MEMORY <= 268435456
  emscripten_resize_heap: () => 0,
#endif
  s88_memory_grow__deps: ['$growMemory'],
  s88_memory_grow: to => growMemory(to) || 0,
});
