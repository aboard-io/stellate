// HAND (docs/HANDS.md): what is struck, scraped, shaken and rubbed by hand, most of it met in a street, a temple or a dance
// hall rather than an orchestra. Three ways of making a sound, shared by all of them:
//   a STROKE    one to six blows on the skins, bars and bronze of Struck.h, each with its place, its moment and its weight: a
//               tabla's dha is the bass drum and the treble drum in one, a dancer's flap a brush and a tap (HandKind.cpp). Claps, snaps
//               and shoes are contacts, a pocket of air or a plate, a floor and a room (HandBlows.cpp);
//   a SCRAPE    a stick over ridges: every ridge is a small blow on the same gourd or board (guiro, washboard), and a SHAKE:
//               every bell that is thrown against another is (sleigh bells);
//   a VOICE     a thing with a motion of its own: a cloth rubbing a stick tied to a drumhead (CUICA, Cuica.cpp), a steel
//               tongue in front of a mouth (JAW HARP, JawHarp.cpp).
#pragma once
#include "Kinds.h"

namespace s88 {
namespace kind {

enum HandModel { HAND_CLAPS, HAND_SNAPS, HAND_TAPS, HAND_GUIRO, HAND_WASHBOARD, HAND_SLEIGH, HAND_SURDO, HAND_TIMBALES, HAND_DHOL,
    HAND_TABLA, HAND_PAKHAWAJ, HAND_MRIDANGAM, HAND_KENDANG, HAND_SARON, HAND_KENONG, HAND_GONG, HAND_CUICA, HAND_JAW, HAND_JANGGU, HAND_COUNT };

extern const Model HANDS_CLAPS, HANDS_SNAPS, HANDS_TAPS, HANDS_GUIRO, HANDS_WASHBOARD, HANDS_SLEIGH, HANDS_SURDO, HANDS_TIMBALES,
    HANDS_DHOL, HANDS_TABLA, HANDS_PAKHAWAJ, HANDS_MRIDANGAM, HANDS_KENDANG, HANDS_SARON, HANDS_KENONG, HANDS_GONG, HANDS_JANGGU; // HandKind.cpp; the first three HandBlows.cpp
extern const Model HANDS_CUICA; // Cuica.cpp
extern const Model HANDS_JAW;   // JawHarp.cpp

// a voice taken away, or let go at once: it strikes no more, and what it had still to strike touches nothing (the tabla). now: the
// sample it is of, as Ctl::now
void handsOff(Play& s, float* buf, int opType, uint64_t now);
// the instrument plays strokes of its own accord (a held tabla's roll): its track's voices are rendered a chunk at a time, for each
// says a chunk ahead what it will strike
bool handsRoll(const Play& s, int opType);

// the strokes an instrument has, and what its player calls each (the manual and the tests read them); null past the last
const char* handStroke(int model, int stroke);
const char* blowStroke(int model, int stroke); // (the claps, snaps and shoes: HandBlows.cpp)

} // namespace kind
} // namespace s88
