// The memory that there is (Heap.h)
#include "Heap.h"
#include <algorithm>
#include <cstdint>
#include <cstdlib>
#include <new>
#ifdef __EMSCRIPTEN__
#include <emscripten/heap.h>
#include <malloc.h>
#include <unistd.h>
extern "C" int s88_memory_grow(size_t to); // (wasm/memory.js)
extern "C" char __heap_base;
#endif

namespace s88 {
namespace heap {

namespace {
size_t kept = 0, most = 0, highest = TOP;
bool pretending = false, larger = false;

#ifdef __EMSCRIPTEN__
void* cushion = nullptr;
// (operator new found nothing: once more, without the cushion. Nothing asked for with fits() comes to this)
void nothingLeft() {
#ifdef S88_TRAP_NEW
    __builtin_trap(); // (a build that shows who asked without fits())
#endif
    if (cushion == nullptr) { std::set_new_handler(nullptr); return; }
    std::free(cushion);
    cushion = nullptr;
}
// the blocks taken and given back: what is free is in pieces, and no count of it says what fits in them
bool rehearse(size_t bytes, size_t piece, size_t rest) {
    struct Block { Block* next; };
    Block* all = nullptr;
    bool ok = true;
    const auto take = [&](size_t n, size_t each) {
        while (ok && n > 0) {
            const size_t k = std::max(sizeof(Block), std::min(n, each));
            auto* b = static_cast<Block*>(std::malloc(k));
            if (b == nullptr) { ok = false; break; }
            b->next = all; all = b;
            n -= std::min(n, k);
        }
    };
    take(bytes, piece);
    take(rest, 64 * KB);
    while (all != nullptr) { Block* next = all->next; std::free(all); all = next; }
    return ok;
}
#endif
} // namespace

namespace {
bool there(size_t bytes, size_t piece, size_t rest) {
    if (pretending) return bytes <= most;
#ifdef __EMSCRIPTEN__
    if (cushion == nullptr) { tidy(); if (cushion == nullptr) return false; }
    const size_t top = size_t(reinterpret_cast<uintptr_t>(sbrk(0))), end = size();
    if (end - top > bytes + rest + MB) return true; // (ground that nothing has stood on yet)
    if (end - top + size_t(mallinfo().keepcost) > bytes + rest + MB) return true; // (and what was given back beside it: one piece)
    return rehearse(bytes, std::max(piece, size_t(4 * KB)), rest);
#else
    (void)piece; (void)rest;
    return true;
#endif
}
} // namespace

bool fits(size_t bytes, size_t piece) { return there(bytes, piece, RESERVE + kept); }
bool spare(size_t bytes, size_t piece) { return there(bytes, piece, 512 * KB); }

size_t room() {
    if (pretending) return most;
#ifdef __EMSCRIPTEN__
    const size_t top = size_t(reinterpret_cast<uintptr_t>(sbrk(0))), end = size(), all = end - top + size_t(mallinfo().fordblks);
    return all - std::min(all, RESERVE + kept);
#else
    return size_t(1) << 31;
#endif
}

void keep(size_t bytes) { kept = bytes; }

size_t size() {
#ifdef __EMSCRIPTEN__
    const size_t is = emscripten_get_heap_size(), most = emscripten_get_heap_max();
    return most > TOP ? most : is; // (a build that grows as it likes, to measure with)
#else
    return pretending ? most : 0;
#endif
}
bool canGrow() { return size() < highest && size() > 0; }
size_t grown() { return larger ? size() : 0; }
void top(size_t n) { highest = std::min(n, TOP); }

namespace {
// the memory there would be with so many bytes more in it
size_t with(size_t bytes) {
    if (pretending) return bytes;
#ifdef __EMSCRIPTEN__
    return size_t(reinterpret_cast<uintptr_t>(&__heap_base)) + used() + bytes + RESERVE + kept + 2 * MB; // (the cushion, and what the blocks cost beside themselves)
#else
    return 0;
#endif
}
bool growTo(size_t to) {
    if (to <= size()) return false;
#ifdef __EMSCRIPTEN__
    if (!pretending && s88_memory_grow(to) == 0) { highest = size(); return false; } // (the browser has no more: not asked again)
#endif
    if (pretending) most = to;
    larger = true;
    tidy();
    return true;
}
} // namespace

bool raise(size_t bytes, size_t piece) {
    const size_t was = size();
    size_t to = std::max(with(bytes), was + 1);
    do to = std::min((to + STEP - 1) / STEP * STEP, highest); // (what is free lies in pieces, so that much may not do yet)
    while (growTo(to) && !fits(bytes, std::min(bytes, piece)) && ++to <= highest);
    return size() > was;
}

bool more(size_t bytes, size_t piece) {
    if (fits(bytes, piece)) return true;
    return with(bytes) <= highest && raise(bytes, piece) && fits(bytes, piece); // (not for what would not fit then either)
}

size_t used() {
#ifdef __EMSCRIPTEN__
    return size_t(mallinfo().uordblks);
#else
    return 0;
#endif
}

void begin() {
#ifdef __EMSCRIPTEN__
    std::set_new_handler(nothingLeft);
    tidy();
#endif
}

void tidy() {
#ifdef __EMSCRIPTEN__
    if (cushion == nullptr) { cushion = std::malloc(CUSHION); if (cushion != nullptr) std::set_new_handler(nothingLeft); }
#endif
}

bool low() {
#ifdef __EMSCRIPTEN__
    return cushion == nullptr;
#else
    return false;
#endif
}

void pretend(size_t n, size_t high) { pretending = n > 0; most = n; larger = false; highest = high > 0 ? high : pretending ? n : TOP; }

} // namespace heap
} // namespace s88
