// The engine's memory is a given amount and never grows (wasm/build.sh). So before a thing is made that takes more than a
// little, its size is reckoned and asked for here, on the message thread. Where it does not fit it is not made: an effect,
// a sound or a song is left out, the page is told which (Reckon.h, LeftOut), and what plays goes on.
//   heap::fits(bytes, piece)  is there room for so many bytes, in blocks no larger than `piece`, and the reserve besides?
// The reserve is for all that is too small to ask: a song's edit, a status, the page's own calls. Under it there is a cushion,
// one block that is let go when an allocation finds nothing: from then on nothing fits until it is back (tidy).
// The app and the plug-ins have the computer's memory, and there it all fits, unless a test says otherwise (pretend).
#pragma once
#include <cstddef>

namespace s88 {
namespace heap {

constexpr size_t KB = 1024, MB = 1024 * KB;
constexpr size_t RESERVE = 2 * MB, CUSHION = MB; // (and more in the reserve for a large song: keep)

bool fits(size_t bytes, size_t piece = 64 * KB);
void keep(size_t bytes);    // what is held in reserve beside RESERVE: a song's edit makes a copy or two of it
bool spare(size_t bytes, size_t piece = 64 * KB); // and for that edit itself: is it there, reserve and all?
size_t room();              // the bytes that are free and not in reserve, wherever they lie (a very large number where nobody counts)
size_t used();              // the bytes in use (0 where nobody counts)
void begin();               // the cushion made
void tidy();                // and made again, once there is room (idle)
bool low();                 // it has gone, and is not back
void pretend(size_t most);  // a test: no more than this is to be had at once (0: as it is)

} // namespace heap
} // namespace s88
