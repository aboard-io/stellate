#pragma once
#include "Maths.h"
#include <algorithm>
#include <cstddef>
#include <cstdint>

namespace s88 {
inline double rotorHz(float z) {
    return z < .06f ? 0 : .8 * s88m::pow(8.4, std::max(0., (double(z) - .3) / .7));
}

// No audio lives here. Each operator remembers its last position so a
// chord following a long ramp only integrates that ramp once.
struct RotorHistory {
    struct Motor {
        double turns = 0, speed = 0, rate = 0;
        // Sum the one-pole recurrence, updating speed before phase.
        void advance(double target, double frames) {
            const double keep = s88m::pow(1 - rate, frames);
            turns += frames * target + (speed - target) * (1 - rate) * (1 - keep) / rate;
            speed = target + (speed - target) * keep;
        }
    };
    Motor horn{.1}, drum;
    uint64_t serial = 0;
    int sound = -1;
    size_t cc = 0;
    double at = 0, sr = 0, outside = 0;
    float mod = 0, turn = 0, initial = -1, base = 0;
    bool changed = false;
};
}
