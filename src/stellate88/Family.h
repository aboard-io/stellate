// THE NEXT SIZE OF THE FAMILY (docs/WIND.md 16): what a blown model does past the ends of its range. A real player reaches
// for another instrument: under the tenor trombone a bass trombone, over the oboe a musette. So here: the note at the
// end of the range, on an instrument built longer or shorter by just the ratio between the two notes. Everything the maker
// builds (bore, bell, holes, reed or lips, the mouth's jet, how it radiates) is worked out as for the end note at a
// sample rate `size` times the real one, so every frequency of it moves by the same ratio; everything the player does
// (the breath, the tongue, the vibrato, the releases) stays in real seconds. No step at the end of the range, and a
// note out there is as loud, as quick and as well in tune as the end note is.
#pragma once
#include "Maths.h"

namespace s88 {
namespace wind {
// how many times as long the instrument is: 1 in its range lo..hi, 2 an octave under it, 1/2 an octave over it
inline double familySize(int note, double lo, double hi) {
    const double over = note < lo ? lo - note : note > hi ? hi - note : 0;
    return over == 0 ? 1.0 : s88m::pow(2.0, over / 12);
}
// a model worked out at its own rate, its samples given at the engine's: K of the engine's to one of its own (a line
// between them), or the mean of N of its own to one of the engine's; or both, a short instrument at a high rate
template <class S, class Core> inline float tickAt(S& s, Core core) {
    const auto next = [&] {
        float o = core();
        for (int i = 1; i < s.N; ++i) o += core();
        return o / float(s.N);
    };
    if (s.K <= 1) return next();
    if (s.sub == 0) { s.o0 = s.o1; s.o1 = next(); }
    const float f = float(s.sub + 1) / float(s.K);
    s.sub = s.sub + 1 >= s.K ? 0 : s.sub + 1;
    return s.o0 + (s.o1 - s.o0) * f;
}
} // namespace wind
} // namespace s88
