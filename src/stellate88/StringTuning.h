#pragma once
#include <cmath>

// Distinguish altered intervals on a twelve-key keyboard (e.g. Bayati)
// from a global reference shift or a different number of keys per octave.
// A C on a 31-key octave should still select the ordinary C piano string.
namespace stringTuning {
inline bool alteredIntervals(const float* keys) {
    if (!keys || std::abs(keys[72] - keys[60] - 12.f) > .001f) return false;
    for (int i=1; i<12; ++i)
        if (std::abs(keys[60+i] - keys[60] - float(i)) > .001f) return true;
    return false;
}
}
