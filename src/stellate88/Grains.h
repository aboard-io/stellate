// THE GRAIN TOOLKIT (docs/STELLATE88.md 56.2, 57.11, 71.1): what SPECTRA's GRAINS and PARTICLES and the GRANULAR insert
// share. A grain's window (a raised cosine's rise and fall, from square-shouldered to struck), when the next one
// begins (a stream from evenly spaced to left to chance, its mean rate kept), how loud a pile of them is (so more or
// longer grains change the texture and not the level), a point read between samples, and a bound on the sum.
// All of it plain functions over the caller's own state: nothing is allocated, and the dice are the caller's seeded ones.
#pragma once
#include "Kinds.h"
#include "Maths.h"
#include "Tables.h"
#include <cmath>

namespace s88 {
namespace grain {

struct Half { // a raised cosine's rise, 0 to 1 over 256 steps
    float w[258];
    Half() { for (int i = 0; i <= 256; ++i) w[i] = float(0.5 - 0.5 * s88m::cos(3.14159265358979323846 * i / 256)); w[257] = 1; }
};
inline const Half HALF;
inline float rise(float x) { // x 0..1
    const float p = x * 256;
    const int i = int(p);
    return HALF.w[i] + (HALF.w[i + 1] - HALF.w[i]) * (p - float(i));
}

// a grain's window: its rise and its fall as shares of it. shape 0 square-shouldered, 0.5 a raised cosine, 1 struck
struct Window {
    float wr = 0.5f, wf = 0.5f;
    static Window of(float s) {
        Window w;
        w.wr = s <= 0.5f ? (s < 0.03f ? 0.03f : s) : 0.5f - (s - 0.5f) * 0.94f;
        w.wf = s <= 0.5f ? w.wr : 1 - w.wr;
        return w;
    }
    float at(float x) const { return x < wr ? rise(x / wr) : x > 1 - wf ? rise((1 - x) / wf) : 1.f; } // x 0..1
    float mean() const { return 1 - (wr + wf) / 2; }
    float power() const { return 1 - (wr + wf) * 0.625f; } // (its square's mean: a raised cosine's rise has 3/8)
};

// the wait to the next grain, in periods of the stream: 1 at scatter 0; at 1 exponential (a Poisson stream, as rain
// falls); between them part of each. Its mean is 1 throughout, so scatter never changes how many grains there are
inline double wait(float scatter, kind::Rng& r) {
    if (scatter <= 0) return 1;
    const double u = (double(r.next() >> 8) + 0.5) / double(1 << 24);
    const double w = (1 - double(scatter)) - double(scatter) * s88m::log(u);
    return w < 0.02 ? 0.02 : w;
}

// the scale for a pile: over grains sounding at once (each counted as its window's mean, or power), loose 0 when they
// agree in phase (they add as amplitudes) to 1 when they do not (as powers). Never above 1: grains apart are as they are
inline float level(float overMean, float overPower, float loose) {
    const double a = overMean > 1 ? double(overMean) : 1, p = overPower > 1 ? double(overPower) : 1;
    return float(s88m::pow(a, -(1 - double(loose))) * s88m::pow(p, -0.5 * double(loose)));
}

// four points, a cubic through them (Hermite): x between b and c
inline float cubic(float a, float b, float c, float d, float x) {
    const float c1 = 0.5f * (c - a), c2 = a - 2.5f * b + 2 * c - 0.5f * d, c3 = 0.5f * (d - a) + 1.5f * (b - c);
    return ((c3 * x + c2) * x + c1) * x + b;
}

// the wave x (0..1) along a set: the frame there on its first axis, the others in their middle (a plain set has one),
// and how far on to the next. Returns the frame; frame + 1 is the other
inline int waveAt(const WaveSet& s, float x, float& mix) {
    const int n = s.dims[0] > 0 && s.dims[0] * s.dims[1] * s.dims[2] == s.frames ? s.dims[0] : s.frames;
    const int row = n == s.frames ? 0 : n * ((s.dims[1] - 1) / 2 + s.dims[1] * ((s.dims[2] - 1) / 2));
    if (n < 2) { mix = 0; return row; }
    const float at = kind::clip(x, 0, 1) * float(n - 1);
    const int i = int(at) > n - 2 ? n - 2 : int(at);
    mix = at - float(i);
    return row + i;
}

// a bound: as it is to +-1, then bent, never past +-2 (chance can pile a scattered stream up)
inline float bound(float x) {
    const float a = x < 0 ? -x : x;
    if (a <= 1) return x;
    const float y = 2 - 1 / a; // (its slope at 1 is 1: no corner)
    return x < 0 ? -y : y;
}

} // namespace grain
} // namespace s88
