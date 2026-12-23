// The one clean way to bend a waveform. A curve makes harmonics without end, and those over half the rate come back as
// tones that belong to nothing being played. So a curve is run at four times the rate (twice, over 50 kHz), and each of its samples
// is the curve's mean over the step to it, from the curve's antiderivative (Parker, Zavalishin and Le Bivic, DAFx 2016;
// Bilbao et al. 2017). Either alone is not enough: a tone at 5 kHz driven ten times over, what folds back under 16 kHz at
// 48 kHz: neither -16 dB, the mean alone -28, 4x alone -59, both -89.
//
//   Over4    up and back down by polyphase half-band allpasses (Valenzuela and Constantinides 1983), eight to 20 kHz and
//            85 dB down past it, then four. No look-ahead; 3.75 samples late in the bass
//            (2.1 over 50 kHz), more at the very top: an insert that uses it says so (insertLatency). Up and
//            straight down again is an allpass, so a dry signal taken through beside the wet one is in phase with it at
//            every frequency, and MIX does not comb
//   Shaper   two channels through one curve, with their dry
#pragma once
#include <algorithm>
#include <cmath>
#include "Simd.h"
namespace s88 {

struct Over4 {
    static constexpr int A = 8, B = 4;
    static constexpr float CA[A] = { 0.0536623561f, 0.1935880011f, 0.3725592346f, 0.5469696372f, 0.6932915448f, 0.8069088257f, 0.8941437166f, 0.9659202227f };
    static constexpr float CB[B] = { 0.0707659490f, 0.2578530785f, 0.5131675747f, 0.8173173544f };
    int times = 4;
    void prepare(double sr) { times = sr > 50000 ? 2 : 4; reset(); }
    void reset() { for (auto* s : { &u1, &u2, &d1, &d2 }) for (auto& c : *s) c = simd::f4 {}; }
    // one frame of four signals in, `times` frames out, in time order
    void up(simd::f4 in, simd::f4* v) {
        if (times == 2) { split<B>(CB, u1, in, v[0], v[1]); return; }
        simd::f4 a, b;
        split<A>(CA, u1, in, a, b);
        split<B>(CB, u2, a, v[0], v[1]);
        split<B>(CB, u2, b, v[2], v[3]);
    }
    simd::f4 down(const simd::f4* v) {
        if (times == 2) return join<B>(CB, d1, v[0], v[1]);
        const simd::f4 a = join<B>(CB, d2, v[0], v[1]), b = join<B>(CB, d2, v[2], v[3]);
        return join<A>(CA, d1, a, b);
    }
    void flush() { for (auto* s : { &u1, &u2, &d1, &d2 }) for (auto& c : *s) c = simd::sel(simd::abs(c) < 1e-20f, simd::f4 {}, c); }

private:
    using State = simd::f4[A + 2]; // (a chain's allpasses share: one's last output is the next one's last input. Even chain, odd chain)
    // N / 2 allpasses in a row: s[0] the last input, s[k + 1] the k'th one's last output
    template <int N> static inline simd::f4 chain(const float* c, simd::f4* s, simd::f4 x) {
        for (int k = 0; k < N / 2; ++k) { const simd::f4 y = c[2 * k] * (x - s[k + 1]) + s[k]; s[k] = x; x = y; }
        s[N / 2] = x;
        return x;
    }
    template <int N> static inline void split(const float* c, State& s, simd::f4 in, simd::f4& early, simd::f4& late) { early = chain<N>(c, s, in); late = chain<N>(c + 1, s + N / 2 + 1, in); }
    template <int N> static inline simd::f4 join(const float* c, State& s, simd::f4 early, simd::f4 late) { return 0.5f * (chain<N>(c, s, late) + chain<N>(c + 1, s + N / 2 + 1, early)); }
    State u1 = {}, u2 = {}, d1 = {}, d2 = {};
};

// ---- the curves: f, F its antiderivative, and what is added to it (taken at the middle of each step, with no antiderivative)
namespace curve {
inline simd::d4 all(double x) { return simd::d4 { x, x, x, x }; }
inline simd::d4 hold(simd::d4 x, double top) { x = simd::sel(x < top, x, all(top)); return simd::sel(x > -top, x, all(-top)); }
// x (27 + x^2) / (27 + 9 x^2), 1 from 3 on: the DRIVE's (its antiderivative a polynomial in x^2, its slope the curve's
// within 1.2e-5)
struct Soft {
    static inline simd::d4 plus(simd::d4) { return {}; }
    static inline simd::d4 f(simd::d4 x) { x = hold(x, 3); return x * (27 + x * x) / (27 + 9 * x * x); }
    static inline simd::d4 F(simd::d4 x) {
        const simd::d4 a = simd::abs(x), m = simd::sel(a < 3.0, a, all(3)), t = m * m * (1 / 9.0);
        return ((((((((((3.2286775697900 * t - 20.421385628915) * t + 57.465976467820) * t - 95.447780656818) * t + 105.19867519232) * t - 82.817366368062) * t + 49.907188944777) * t - 25.134379921759) * t + 11.864316076479) * t - 5.9954952666429) * t + 4.4999661298244) * t + (a - m);
    }
};
// tanh, as the engine's rational has it, 1 from 4.97 on (its slope within 2.6e-4)
struct Tanh {
    static inline simd::d4 plus(simd::d4) { return {}; }
    static inline simd::d4 f(simd::d4 x) { x = hold(x, 4.97); const simd::d4 u = x * x; return x * (135135 + u * (17325 + u * (378 + u))) / (135135 + u * (62370 + u * (3150 + u * 28))); }
    static inline simd::d4 F(simd::d4 x) {
        const simd::d4 a = simd::abs(x), m = simd::sel(a < 4.97, a, all(4.97)), t = m * m * (1 / (4.97 * 4.97));
        return (((((((((((((-4449.5432293733 * t + 33378.248367465) * t - 112639.44181083) * t + 226009.04067697) * t - 300342.66024310) * t + 278852.33424334) * t - 186151.92800126) * t + 90769.805824312) * t - 32653.079473057) * t + 8771.7698284571) * t - 1810.1201256653) * t + 307.84724422706) * t - 50.344641951610) * t + 12.348298075653) * t + (a - m);
    }
};
// x / sqrt(1 + x^2), a diode pair's knee: the FUZZ's
struct Diode {
    static inline simd::d4 plus(simd::d4) { return {}; }
    static inline simd::d4 f(simd::d4 x) { return x / simd::sqrt(1 + x * x); }
    static inline simd::d4 F(simd::d4 x) { return simd::sqrt(1 + x * x); }
};
// the EXCITER's: from Soft (odd harmonics) to a one-sided bend (even ones)
struct Excite {
    double odd = 1, even = 0;
    inline simd::d4 f(simd::d4 x) const { return odd * Soft::f(x); }
    inline simd::d4 F(simd::d4 x) const { return odd * Soft::F(x); }
    inline simd::d4 plus(simd::d4 x) const { return even * (x * x / (1 + x * x)); }
};
} // namespace curve

class Shaper {
public:
    void prepare(double sr) { o.prepare(sr); reset(); }
    void reset() { o.reset(); for (double& x : last) x = 0; }
    // in[2] through f(in * gain + bias); dry[2], beside[2] as late as the wet is
    template <class C> void run(const C& curve, const float* in, const float* beside, double gain, double bias, float* wet, float* dry) {
        simd::f4 v[4];
        o.up(simd::f4 { in[0], in[1], beside[0], beside[1] }, v);
        // two frames of two channels at once: x the samples, y the ones before them
        simd::d4 before = { last[0], last[1], 0, 0 };
        for (int i = 0; i < o.times; i += 2) {
            const simd::f4 two { v[i][0], v[i][1], v[i + 1][0], v[i + 1][1] };
            const simd::d4 x = simd::tod(two) * gain + bias, y = { before[0], before[1], x[0], x[1] }, step = x - y, mid = 0.5 * (x + y);
            const auto far = simd::abs(step) > 1e-3; // (nearer, the mean is the middle's: no digits lost)
            const simd::f4 out = simd::tof(simd::sel(far, (curve.F(x) - curve.F(y)) / simd::sel(far, step, curve::all(1)), curve.f(mid)) + curve.plus(mid));
            v[i] = simd::f4 { out[0], out[1], v[i][2], v[i][3] };
            v[i + 1] = simd::f4 { out[2], out[3], v[i + 1][2], v[i + 1][3] };
            before = simd::d4 { x[2], x[3], 0, 0 };
        }
        last[0] = before[0]; last[1] = before[1];
        const simd::f4 out = o.down(v);
        wet[0] = out[0]; wet[1] = out[1]; dry[0] = out[2]; dry[1] = out[3];
    }
    void flush() { o.flush(); }

private:
    Over4 o;
    double last[2] = {};
};
} // namespace s88
