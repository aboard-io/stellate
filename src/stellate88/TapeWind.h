// What the Table does to the tape that stands on it (docs/TABLE.md): the wind there, and the knocks that come through the wood.
// The Table is played after the tape in a block, so what it finds is written down against the sample it was found at, and the
// tape feels it a fixed time later: the same in blocks of any size, live and in an export.
#pragma once
#include <cstdint>

namespace s88 {
struct TapeWind {
    static constexpr int STEP = 16, PLACES = 1024, LATE = 4096; // samples, places kept, samples later (a twelfth of a second)
    float x[PLACES] = {}, y[PLACES] = {}, knock[PLACES] = {};
    uint64_t is[PLACES] = {};                                   // which step a place holds, and one
    void put(uint64_t sample, float wx, float wy, float how) {
        const uint64_t s = sample / STEP;
        const int k = int(s % PLACES);
        if (is[k] == s + 1) { knock[k] += how; return; }
        x[k] = wx; y[k] = wy; knock[k] = how; is[k] = s + 1;
    }
    // the wind over the `n` samples before one, and every knock in them
    void at(uint64_t sample, int n, float& wx, float& wy, float& how) const {
        wx = wy = how = 0;
        if (sample < uint64_t(LATE + n)) return;
        const uint64_t to = (sample - LATE) / STEP, from = (sample - LATE - uint64_t(n)) / STEP;
        for (uint64_t s = from; s < to; ++s) {
            const int k = int(s % PLACES);
            if (is[k] != s + 1) continue;
            wx = x[k]; wy = y[k]; how += knock[k];
        }
    }
};
} // namespace s88
