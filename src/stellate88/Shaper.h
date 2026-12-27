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
//   Near     one channel a sample a call, for a rack's voice, where a cable may come round again and a dry cord run beside:
//            the same two ideas, 0.6 of a sample late in place of 3.75
//   Corner   an oscillator's steps and corners, which have the same trouble and need no higher rate
#pragma once
#include <algorithm>
#include <cmath>
#include <type_traits>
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
// ---- a rack's four (Near): the drive's tanh as Tanh has it, F summed by pairs (it is waited on: a sum in a row is slow)
struct Bend {
    template <class T> static inline T sum(T t) { // Tanh's polynomial
        const T u = t * t, v = u * u, w = v * v;
        return (((12.348298075653 + -50.344641951610 * t) + (307.84724422706 + -1810.1201256653 * t) * u) + ((8771.7698284571 + -32653.079473057 * t) + (90769.805824312 + -186151.92800126 * t) * u) * v)
             + (((278852.33424334 + -300342.66024310 * t) + (226009.04067697 + -112639.44181083 * t) * u) + (33378.248367465 + -4449.5432293733 * t) * v) * w;
    }
    static inline simd::d4 f(simd::d4 x) { return Tanh::f(x); }
    static inline simd::d4 F(simd::d4 x) {
        const simd::d4 a = simd::abs(x), m = simd::sel(a < 4.97, a, all(4.97)), t = m * m * (1 / (4.97 * 4.97));
        return t * sum(t) + (a - m);
    }
    static inline double f(double x) { x = x < 4.97 ? x : 4.97; x = x > -4.97 ? x : -4.97; const double u = x * x; return x * (135135 + u * (17325 + u * (378 + u))) / (135135 + u * (62370 + u * (3150 + u * 28))); }
    static inline double F(double x) { const double a = std::fabs(x), m = a < 4.97 ? a : 4.97, t = m * m * (1 / (4.97 * 4.97)); return t * sum(t) + (a - m); }
};
// x - 4/27 x^3, held from 1.5 on
struct Cubic {
    static inline simd::d4 f(simd::d4 x) { x = hold(x, 1.5); return x * (1 - x * x * (4.0 / 27)); }
    static inline simd::d4 F(simd::d4 x) { const simd::d4 a = simd::abs(x), m = simd::sel(a < 1.5, a, all(1.5)), u = m * m; return u * (0.5 - u * (1.0 / 27)) + (a - m); }
};
// cut flat at TOP
struct Flat {
    double top = 1;
    inline simd::d4 f(simd::d4 x) const { return hold(x, top); }
    inline simd::d4 F(simd::d4 x) const { const simd::d4 a = simd::abs(x), m = simd::sel(a < top, a, all(top)); return m * m * 0.5 + top * (a - m); }
};
// turned back at 1 and -1, for as long as it takes
struct Fold {
    static inline simd::d4 place(simd::d4 x) { const simd::d4 t = (x + 1) * 0.25; return t - simd::floor(t); }
    static inline simd::d4 f(simd::d4 x) { const simd::d4 t = place(x); return simd::sel(t < 0.5, 4 * t - 1, 3 - 4 * t); }
    static inline simd::d4 F(simd::d4 x) { const simd::d4 t = place(x); return simd::sel(t < 0.5, 4 * (2 * t * t - t), 4 * (3 * t - 2 * t * t - 1)); }
};
} // namespace curve

// One channel through a curve, a sample a call. The three points between the last sample and this one are drawn from five
// samples (none to come, so nothing is waited for); the curve's mean over each quarter step, as Shaper's; and back down by 16
// weights. Both sets are least squares fits that trade what no ear is owed (over 20 kHz) for a short wait: 0.6 of a sample
// in all, level within 0.05 dB to 5 kHz and 0.5 dB to 20 at 48 kHz. (The curve averaged a sample at a time is
// half a sample late, and 12 dB cleaner than nothing; this is 25 to 40.) A signal that stands still comes out as the curve
// has it, exactly: a control may go through. No memory longer than nine samples, so a bad number is gone by then
struct Near {
    void reset() { met = false; }
    // (MicroRest.h) the most it remembers of the sound; and as it is after a long silence
    double most() const { double m = 0; for (double x : { x1, x2, x3, x4, px }) m = std::max(m, std::fabs(x)); return m == m && still >= STILL ? m : 1; }
    void calm() { x1 = x2 = x3 = x4 = px = 0; v0 = v1 = v2 = {}; still = STILL; met = true; }
    double from(const Near& o) const { double m = 0; for (double v : { x1 - o.x1, x2 - o.x2, x3 - o.x3, x4 - o.x4, px - o.px }) m = !(std::fabs(v) <= m) ? std::fabs(v) : m; return still >= STILL && m == m ? m : 1; } // (how far it moved since)
    template <class C> double run(const C& c, double x) {
        x = std::fabs(x) < 1e6 ? std::fabs(x) < 1e-30 ? 0 : x : x > 0 ? 1e6 : x < 0 ? -1e6 : 0; // (a NaN: 0)
        if (!met) { met = true; still = STILL; x1 = x; }
        if (x == x1) { if (still >= STILL) return c.f(curve::all(x))[0]; ++still; }
        else {
            if (still >= STILL) { x2 = x3 = x4 = px = x1; v0 = v1 = v2 = c.f(curve::all(x1)); } // (it moves again)
            still = 0;
        }
        const simd::d4 q = U0 * x + U1 * x1 + U2 * x2 + U3 * x3 + U4 * x4, y { px, q[0], q[1], q[2] }, step = q - y;
        const simd::d4 Q = c.F(q), P { c.F(curve::all(px))[0], Q[0], Q[1], Q[2] };
        const auto near = simd::abs(step) < 1e-4; // (the mean is the middle's: no digits lost)
        const simd::d4 mean = simd::any(near) ? simd::sel(near, c.f(0.5 * (q + y)), (Q - P) / simd::sel(near, curve::all(1), step)) : (Q - P) / step;
        const simd::d4 s = mean * D0 + v0 * D1 + v1 * D2 + v2 * D3;
        x4 = x3; x3 = x2; x2 = x1; x1 = x; px = q[3];
        v2 = v1; v1 = v0; v0 = mean;
        return (s[0] + s[1]) + (s[2] + s[3]);
    }

    // Stateful curves need all four time steps even when the input stands still.
    // Centre each step as in run(), but advance the circuit exactly once per step.
    template<class Tick> double circuit(double x, Tick tick) {
        if (!std::isfinite(x) || std::abs(x)<1e-30) x=0;
        if (!met) { met = true; x1 = x2 = x3 = x4 = px = x; v0 = v1 = v2 = {}; }
        const simd::d4 q = U0*x + U1*x1 + U2*x2 + U3*x3 + U4*x4;
        simd::d4 mean;
        for (int j=0;j<4;++j) { mean[j] = tick(.5*(px+q[j])); px=q[j]; }
        const auto s = mean*D0 + v0*D1 + v1*D2 + v2*D3;
        x4=x3; x3=x2; x2=x1; x1=x;
        v2=v1; v1=v0; v0=mean;
        return (s[0]+s[1])+(s[2]+s[3]);
    }

private:
    static constexpr int STILL = 9;
    static constexpr simd::d4 U0 { 0.138584296421, 0.357788163488, 0.650686558334, 1 }, U1 { 1.03012301118, 0.868561009913, 0.514724041378, 0 }, U2 { -0.243062081465, -0.334152540833, -0.24835587391, 0 },
        U3 { 0.099393617527, 0.145533644475, 0.112985870373, 0 }, U4 { -0.025038843663, -0.037730277043, -0.030040596175, 0 };
    static constexpr simd::d4 D0 { 0.300719906793, 0.250299905989, 0.180533229258, 0.10441639245 }, D1 { -0.107033897765, 0.004014289386, 0.113857034228, 0.202501611897 },
        D2 { 0.06708629208, 0.000966991006, -0.048631164873, -0.068876015018 }, D3 { -0.037072301433, -0.00527456394, 0.016991244569, 0.025501045373 };
    simd::d4 v0 = {}, v1 = {}, v2 = {};
    double x1 = 0, x2 = 0, x3 = 0, x4 = 0, px = 0;
    int still = 0;
    bool met = false;
};

// The two ends of a filter that runs itself twice a sample and bends its own feedback (a rack's ladders): what goes in at the
// half sample drawn from five samples, the bend averaged over its step, and what comes out brought down by 8 weights, 0.55
// of a sample late. The mean is half a step late, so the filter hands it its feedback half a step ahead (y + (y - before) / 2)
// and stays in tune
struct Twice {
    void reset() { *this = Twice(); }
    double most() const { double m = 0; for (double v : { before, x1, x2, x3, x4, px, P, a, b, c, d, e, f }) m = !(std::fabs(v) <= m) ? std::fabs(v) : m; return m == m ? m : 1; }
    void calm() { *this = Twice(); met = true; }
    double from(const Twice& o) const {
        double m = 0;
        for (double v : { before - o.before, x1 - o.x1, x2 - o.x2, x3 - o.x3, x4 - o.x4, px - o.px, P - o.P, a - o.a, b - o.b, c - o.c, d - o.d, e - o.e, f - o.f }) m = !(std::fabs(v) <= m) ? std::fabs(v) : m;
        return m == m ? m : 1;
    }
    void in(double x, double* u) {
        x = std::fabs(x) < 1e6 ? x : x > 0 ? 1e6 : x < 0 ? -1e6 : 0; // (a NaN: 0)
        if (!met) { met = true; x1 = x2 = x3 = x4 = x; }
        u[0] = 0.397165754457 * x + 0.798232423318 * x1 - 0.296162058516 * x2 + 0.148871621033 * x3 - 0.048107740292 * x4;
        u[1] = x;
        x4 = x3; x3 = x2; x2 = x1; x1 = x;
    }
    double bend(double x) {
        if (!(std::fabs(x) < 1e9)) x = 0;
        const double Q = curve::Bend::F(x), step = x - px, y = std::fabs(step) < 1e-4 ? curve::Bend::f(0.5 * (x + px)) : (Q - P) / step;
        px = x; P = Q;
        return y;
    }
    double out(double y0, double y1) {
        const double s0 = y1 * 0.28752295568 + c * -0.165496630212, s1 = y0 * 0.589875755634 + d * 0.073769283899, s2 = a * 0.341149914435 + e * 0.06329879291, s3 = b * -0.14309291487 + f * -0.047027157476;
        e = c; f = d; c = a; d = b; a = y1; b = y0;
        return (s0 + s1) + (s2 + s3);
    }
    double before = 0; // (the filter's: its output a step ago)

private:
    double x1 = 0, x2 = 0, x3 = 0, x4 = 0, px = 0, P = 0, a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
    bool met = false;
};

// A step or a corner in a wave that is drawn a sample at a time (a rack's oscillator), rounded over four samples: what to
// add to the wave, a sample late, in the sample after the step and the three that follow. The step is the integral of a
// bump made of four quartics, a least squares fit. Under 20 kHz the bump's level is that of the triangle, two samples wide,
// that rounds a corner in a polyBLEP (within 0.08 dB to 16 kHz, 0.4 at 20), so a wave has the tone it had with that;
// round the rate and its multiples, whence a harmonic folds down, it is 15 to 20 dB lower. Its middle is LAG
// past one sample, where a fit of four samples is at its best (at one sample exactly it is 7 dB worse, and 0.3 later no better),
// so what stands still between the steps is moved back by LAG too. It goes 4% past a step's end and comes back
struct Corner {
    static constexpr double LAG = 0.2;
    double a = 0, b = 0; // (what is still to be added two samples on, and three)
    // a step of 1, T of a sample ago; a corner, its slope up by 1
    static inline simd::d4 step(double t) { return ((((S5 * t + S4) * t + S3) * t + S2) * t + S1) * t + S0; }
    static inline simd::d4 bend(double t) { return (((((R6 * t + R5) * t + R4) * t + R3) * t + R2) * t + R1) * t + R0; }

private:
    static constexpr simd::d4 S0 { 0, -0.677996805368, -0.00925622949, -0.012524851183 }, S1 { 0, 0.753116453728, 0.277280384965, -0.038384367847 },
        S2 { 0.283197500671, 0.075448949518, -0.394074270898, 0.066399259112 }, S3 { -0.181896768659, 0.211636747536, -0.100248703034, 0.013171424522 },
        S4 { 0.371100554739, -0.595663664116, 0.295639938288, -0.009378899078 }, S5 { -0.150398092119, 0.224202089211, -0.081865971013, -0.019282565526 };
    static constexpr simd::d4 R0 { 0, 0.298078736987, -0.007066722748, 0.011380633342 }, R1 { 0, -0.677996805368, -0.00925622949, -0.012524851183 },
        R2 { 0, 0.376558226864, 0.138640192482, -0.019192183924 }, R3 { 0.09439916689, 0.025149649839, -0.131358090299, 0.022133086371 },
        R4 { -0.045474192165, 0.052909186884, -0.025062175759, 0.003292856131 }, R5 { 0.074220110948, -0.119132732823, 0.059127987658, -0.001875779816 },
        R6 { -0.025066348686, 0.037367014869, -0.013644328502, -0.003213760921 };
};

class Shaper {
public:
    void prepare(double sr) { o.prepare(sr); reset(); }
    void reset() { o.reset(); for (double& x : last) x = 0; whose = nullptr; }
    // in[2] through f(in * gain + bias); dry[2], beside[2] as late as the wet is
    template <class C> void run(const C& curve, const float* in, const float* beside, double gain, double bias, float* wet, float* dry) {
        simd::f4 v[4];
        o.up(simd::f4 { in[0], in[1], beside[0], beside[1] }, v);
        // two frames of two channels at once: x the samples, y the ones before them
        simd::d4 before = { last[0], last[1], 0, 0 }, Fb = { lastF[0], lastF[1], 0, 0 };
        // (the antiderivative at the sample before is the last one worked out: kept from frame to frame, and from call to call
        // while the curve is the same one)
        bool known = std::is_empty<C>::value && whose == &mark<C>;
        for (int i = 0; i < o.times; i += 2) {
            const simd::f4 two { v[i][0], v[i][1], v[i + 1][0], v[i + 1][1] };
            const simd::d4 x = simd::tod(two) * gain + bias, y = { before[0], before[1], x[0], x[1] }, step = x - y, mid = 0.5 * (x + y);
            const auto far = simd::abs(step) > 1e-3; // (nearer, the mean is the middle's: no digits lost)
            simd::d4 mean;
            if (simd::any(far)) {
                if (!known) Fb = curve.F(before);
                const simd::d4 Fx = curve.F(x), Fy = { Fb[0], Fb[1], Fx[0], Fx[1] };
                mean = simd::all(far) ? (Fx - Fy) / step : simd::sel(far, (Fx - Fy) / simd::sel(far, step, curve::all(1)), curve.f(mid));
                Fb = simd::d4 { Fx[2], Fx[3], 0, 0 };
                known = true;
            } else { mean = curve.f(mid); known = false; } // (a quiet sound needs no antiderivative at all)
            const simd::f4 out = simd::tof(mean + curve.plus(mid));
            v[i] = simd::f4 { out[0], out[1], v[i][2], v[i][3] };
            v[i + 1] = simd::f4 { out[2], out[3], v[i + 1][2], v[i + 1][3] };
            before = simd::d4 { x[2], x[3], 0, 0 };
        }
        last[0] = before[0]; last[1] = before[1];
        lastF[0] = Fb[0]; lastF[1] = Fb[1];
        whose = known ? &mark<C> : nullptr;
        const simd::f4 out = o.down(v);
        wet[0] = out[0]; wet[1] = out[1]; dry[0] = out[2]; dry[1] = out[3];
    }
    void flush() { o.flush(); }

private:
    Over4 o;
    template <class C> static constexpr char mark = 0;
    double last[2] = {}, lastF[2] = {};
    const char* whose = nullptr; // (the curve lastF is of)
};
} // namespace s88
