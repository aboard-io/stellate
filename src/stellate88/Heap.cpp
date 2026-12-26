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
#endif

namespace s88 {
namespace heap {

namespace {
size_t more = 0, most = 0;
bool pretending = false;
void* cushion = nullptr;

#ifdef __EMSCRIPTEN__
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
    const size_t top = size_t(reinterpret_cast<uintptr_t>(sbrk(0))), end = emscripten_get_heap_max();
    if (end - top > bytes + rest + MB) return true; // (ground that nothing has stood on yet)
    return rehearse(bytes, std::max(piece, size_t(4 * KB)), rest);
#else
    (void)piece; (void)rest;
    return true;
#endif
}
} // namespace

bool fits(size_t bytes, size_t piece) { return there(bytes, piece, RESERVE + more); }
bool spare(size_t bytes, size_t piece) { return there(bytes, piece, 512 * KB); }

size_t room() {
    if (pretending) return most;
#ifdef __EMSCRIPTEN__
    const size_t top = size_t(reinterpret_cast<uintptr_t>(sbrk(0))), end = emscripten_get_heap_max(), all = end - top + size_t(mallinfo().fordblks);
    return all - std::min(all, RESERVE + more);
#else
    return size_t(1) << 31;
#endif
}

void keep(size_t bytes) { more = bytes; }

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

void pretend(size_t n) { pretending = n > 0; most = n; }

} // namespace heap
} // namespace s88
