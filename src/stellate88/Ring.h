// The ring of 16-bit samples the inserts keep of a track (+-2 full scale: Insert.cpp's CHOPPER, FxPack.cpp's TAPE and
// VINYL, Doomed.cpp's echoes), read between its samples. One reader for the three files that each had their own.
//
// A place is worked out once (RingAt) and read from as many rings as lie side by side: the two channels of a track are
// read at the same place, and the place cost more than the read. The arithmetic is what each copy did, to the bit:
//   - a place inside one turn of the ring, as nearly every one is, is its own remainder (fmod gives it back exactly),
//     so fmod is skipped there;
//   - the next sample's index wraps by a compare, not a remainder by the ring's length (a 64-bit division a read).
#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <vector>

namespace s88 {

// Four neighboring samples in a circular buffer, interpolated from i toward i+1.
template<typename T>
inline float cubicAt(const std::vector<T>& r, size_t n, size_t i, float f) {
    const size_t h = i == 0 ? n - 1 : i - 1, j = i + 1 >= n ? i + 1 - n : i + 1, k = i + 2 >= n ? i + 2 - n : i + 2;
    const float y0 = r[h], y1 = r[i], y2 = r[j], y3 = r[k];
    const float c1 = 0.5f * (y2 - y0), c2 = y0 - 2.5f * y1 + 2 * y2 - 0.5f * y3, c3 = 0.5f * (y3 - y0) + 1.5f * (y1 - y2);
    return (((c3 * f + c2) * f + c1) * f + y1);
}

struct RingAt {
    size_t n, i; // the ring's length; the sample at or before the place
    float f;     // how far past it, 0..1
    RingAt(size_t len, double p) : n(len) {
        const double dn = double(len);
        double q = p < dn && p > -dn ? p : std::fmod(p, dn);
        if (!(q >= 0)) q = q < 0 ? q + dn : 0;
        i = std::min(len - 1, size_t(q));
        f = float(q - double(i));
    }
    // by two points (a line)
    float line(const std::vector<int16_t>& r) const {
        const size_t j = i + 1 == n ? 0 : i + 1;
        return (float(r[i]) + float(r[j] - r[i]) * f) * (1.f / 16384);
    }
    // by four points (a Hermite cubic): flat to 12 kHz between samples, where the line loses 3 dB (VINYL's)
    float cubic(const std::vector<int16_t>& r) const {
        return cubicAt(r, n, i, f) * (1.f / 16384);
    }
};
inline float ringAt(const std::vector<int16_t>& r, double p) { return RingAt(r.size(), p).line(r); }

} // namespace s88
