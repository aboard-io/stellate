// The engine's memory is a given amount (wasm/build.sh), and nothing makes it larger by asking malloc for more. So before a
// thing is made that takes more than a little, its size is reckoned and asked for here, on the message thread.
//   heap::fits(bytes, piece)  is there room for so many bytes, in blocks no larger than `piece`, and the reserve besides?
//   heap::more(bytes, piece)  the same, for what the song cannot do without: where it does not fit, the memory is made larger,
//                             in one step to a whole 16 MB that holds it, and never past the top (raise: for several things, up to it)
// Memory once taken is never given back to the browser, so what the song before still holds is let go first, and only then is
// more asked for (Studio::askAgain). Where even the top is too small a thing is not made: an effect, a sound or a song is left
// out, the page is told which (Reckon.h, LeftOut), and what plays goes on.
// The reserve is for all that is too small to ask: a song's edit, a status, the page's own calls. Under it there is a cushion,
// one block that is let go when an allocation finds nothing: from then on nothing fits until it is back (tidy).
// The app and the plug-ins have the computer's memory, and there it all fits, unless a test says otherwise (pretend).
#pragma once
#include <cstddef>

namespace s88 {
namespace heap {

constexpr size_t KB = 1024, MB = 1024 * KB;
constexpr size_t STEP = 16 * MB, TOP = 256 * MB; // (a page may say less: a phone's, top)
constexpr size_t RESERVE = 2 * MB, CUSHION = MB; // (and more in the reserve for a large song: keep)

bool fits(size_t bytes, size_t piece = 64 * KB);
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
