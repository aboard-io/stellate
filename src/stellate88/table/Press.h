// A blow that takes a while: wood or felt lies on the metal for a thousandth of a second or a few, pressing harder and then less, and only
// what swings slower than that is set going. So how soft a mallet is needs no filter, and no stroke begins at once.
#pragma once
#include "World.h"
#include "../ModeBank.h"

namespace s88 {
namespace tabletop {

template <int MODES> struct Press {
    float kick[MODES] = {};
    int from = 0, to = 0, left = 0;
    float c = 0, s = 0, dc = 1, ds = 0, part = 0;
    void rest() { left = 0; }
    // what each of the modes [a, b) is to get, all told, and how long it takes. One that is not over yet gives the rest of it at once
    float* start(unit::ModeBank& bank, int a, int b, double seconds, double sr) {
        if (left > 0) { const float rest = 0.5f * part * float(left); for (int i = from; i < to; ++i) bank.q[i] += kick[i - from] * rest; }
        const int n = std::max(2, int(seconds * sr));
        from = a; to = b; left = n; part = 2 / float(n); c = 1; s = 0;
        dc = float(std::cos(6.283185307179586 / n)); ds = float(std::sin(6.283185307179586 / n));
        return kick;
    }
    void tick(unit::ModeBank& bank) {
        if (left <= 0) return;
        const float x = c * dc - s * ds, now = 0.5f * (1 - x) * part;
        s = c * ds + s * dc; c = x; --left;
        for (int i = from; i < to; ++i) bank.q[i] += kick[i - from] * now;
    }
};

} // namespace tabletop
} // namespace s88
