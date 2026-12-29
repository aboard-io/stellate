#pragma once
#include <cstddef>

namespace s88 {
namespace heap {

constexpr size_t KB = 1024, MB = 1024 * KB;
// @handbook heap-budget
// A browser engine starts with 64 MiB by default. Before allocating a large buffer,
// the message thread checks both its total size and the largest block it needs.
// Release the previous song’s buffers before asking for more space. WebAssembly
// keeps any extra pages until the engine closes.
//
// Growth rounds up to a multiple of 16 MiB. The host can lower the 256 MiB ceiling.
// If a request still fails, check the omission report in `Reckon.h` before
// diagnosing a silent instrument. Native hosts use the system allocator.
// @endhandbook
constexpr size_t STEP = 16 * MB, TOP = 256 * MB; // (a page may say less: a phone's, top)
constexpr size_t RESERVE = 2 * MB, CUSHION = MB; // (and more in the reserve for a large song: keep)

/// Check the current heap without growing it. Both arguments are byte counts.
bool fits(size_t bytes, size_t piece = 64 * KB);
/// Try to fit the request, growing the heap on the message thread if needed.
bool more(size_t bytes, size_t piece = 64 * KB);
bool raise(size_t bytes, size_t piece = 3 * MB); // true: there is more now than there was, for as much of so many bytes as the top allows
bool canGrow();             // it is not at its top yet
size_t size();              // the memory there is now (0 where nobody counts)
size_t grown();             // the same, once it has been made larger (0: it is as it began)
void top(size_t most);      // the most it may ever be
void keep(size_t bytes);    // what is held in reserve beside RESERVE: a song's edit makes a copy or two of it
bool spare(size_t bytes, size_t piece = 64 * KB); // and for that edit itself: is it there, reserve and all?
size_t room();              // the bytes that are free and not in reserve, wherever they lie (a very large number where nobody counts)
size_t used();              // the bytes in use (0 where nobody counts)
void begin();               // the cushion made
void tidy();                // and made again, once there is room (idle)
bool low();                 // it has gone, and is not back
void pretend(size_t most, size_t high = 0); // a test: no more than this is to be had at once (0: as it is), and up to `high` for the asking

} // namespace heap
} // namespace s88
