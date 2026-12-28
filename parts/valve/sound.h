#pragma once
#include <algorithm>

namespace s88::parts {
double fittedLength(int model);
double fittedRim(int model);
int fingering(int model, int note, int count);

// At centre the hand lets go. Blend into the hand's position over
// the first eighth of its travel. Both ports leak at half travel.
inline float finger(float hand, bool down) {
    const float grip = std::min(1.f, 8 * std::abs(hand));
    return down + grip * (.5f + .5f * hand - down);
}

template<class P>
double lengthRatio(int mask, const float* valves, double scale, float grip) {
    const double open = P::reference > 0 ? P::reference : fittedLength(P::model);
    double actual = P::open * scale, reference = open;
    int steps = 0;
    for (int i = 0; i < P::valves; ++i) {
        if (valves[i] > .5f) actual += P::add[i];
        if (mask & (1 << i)) {
            reference += P::normal[i];
            steps += P::steps[i];
        }
    }
    // The fitted player compensates for combinations. Taking the
    // valves by hand leaves the shortfall of the separate loops.
    if (grip > 0 && steps) reference += grip * (open * s88m::exp2(steps / 12.) - reference);
    return std::clamp(actual / reference, .5, 2.);
}
}
