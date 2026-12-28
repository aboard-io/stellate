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
    // The thumb swaps the entire bank. Interpolate both the open tube
    // and each slide between its F and B flat lengths.
    constexpr bool dual = P::valves == 4 && P::steps[3] < 0;
    const double thumb = dual ? valves[3] : 0;
    const double side = dual && (mask & 8) ? open + P::normal[3] : open;
    double actual = P::open * scale, reference = side;
    if constexpr (dual) actual += thumb * P::add[3];
    int steps = 0;
    for (int i = 0; i < P::valves - int(dual); ++i) {
        double add = P::add[i];
        if constexpr (dual) add += thumb * (P::shortAdd[i] - add);
        actual += valves[i] * add;
        if (mask & (1 << i)) {
            if constexpr (dual) reference += mask & 8 ? P::shortNormal[i] : P::normal[i];
            else reference += P::normal[i];
            steps += P::steps[i];
        }
    }
    // Only the player compensates for combinations of separate loops.
    if (grip > 0 && steps) reference += grip * (side * s88m::exp2(steps / 12.) - reference);
    return std::clamp(actual / reference, .5, 2.);
}
}
