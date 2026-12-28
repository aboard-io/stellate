#pragma once
#include "Shaper.h"
#include "Model.h"
#include <algorithm>
#include <memory>
#include <vector>

namespace s88 {

struct Biquad {
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1[2] = { 0, 0 }, z2[2] = { 0, 0 };
    void lowpass(double hz, double q, double sr);
    void allpass(double hz, double q, double sr);
    void highpass(double hz, double q, double sr);
    void coefs(const Biquad& o) { b0 = o.b0; b1 = o.b1; b2 = o.b2; a1 = o.a1; a2 = o.a2; } // another's coefficients, its own state
    void reset() { z1[0] = z1[1] = z2[0] = z2[1] = 0; }
    float run(float x, int c) {
        const double y = b0 * x + z1[c];
        z1[c] = b1 * x - a1 * y + z2[c];
        z2[c] = b2 * x - a2 * y;
        return float(y);
    }
};

struct DelayLine {
    std::vector<float> buf;
    size_t w = 0;
    void init(size_t n) { buf.assign(n + 4, 0.f); w = 0; }
    void clear() { std::fill(buf.begin(), buf.end(), 0.f); }
    void free() { std::vector<float>().swap(buf); w = 0; }
    void push(float x) { buf[w] = x; if (++w == buf.size()) w = 0; }
    float at(size_t d) const { // d whole samples ago (1 .. size - 2), 1 = the last sample pushed
        const size_t n = buf.size();
        return buf[w >= d ? w - d : w + n - d];
    }
    float tap(double d) const { // d samples ago (fractional), 1 = the last sample pushed
        const size_t n = buf.size();
        d = d < 1 ? 1 : d > double(n - 2) ? double(n - 2) : d;
        const size_t i = size_t(d);
        const float fr = float(d - double(i));
        size_t ia = w + n - i; // in [2, 2n): one subtraction, no division (the reverbs read 20 taps a sample)
        if (ia >= n) ia -= n;
        const size_t ib = ia == 0 ? n - 1 : ia - 1;
        const float a = buf[ia], b = buf[ib];
        return a + (b - a) * fr;
    }
    // a tap that stands still for a block, its place worked out once
    struct Still { size_t i = 1; float fr = 0; };
    Still still(double d) const {
        const size_t n = buf.size();
        d = d < 1 ? 1 : d > double(n - 2) ? double(n - 2) : d;
        const size_t i = size_t(d);
        return { i, float(d - double(i)) };
    }
    float tap(const Still& t) const {
        const size_t n = buf.size();
        const size_t ia = w >= t.i ? w - t.i : w + n - t.i, ib = ia == 0 ? n - 1 : ia - 1;
        const float a = buf[ia], b = buf[ib];
        return a + (b - a) * t.fr;
    }
};

} // namespace s88
