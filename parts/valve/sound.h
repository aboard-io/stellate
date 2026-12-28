#pragma once
#include <algorithm>

namespace s88::parts {
// Ask the fitted player for its fingering, including the family extensions.
int trumpetValves(int note);
double trumpetLength();
double trumpetRim();

template<class P>
double lengthRatio(int mask, const float* valves, double scale) {
    double actual = P::open * scale, reference = trumpetLength();
    for (int i = 0; i < 3; ++i) {
        actual += P::add[i] * valves[i];
        if (mask & (1 << i)) reference += P::normal[i];
    }
    return std::clamp(actual / reference, .5, 2.);
}
}
