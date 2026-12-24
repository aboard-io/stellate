// The engine's anti-aliasing (spec section 12): what keeps the chip's nonlinearities and hard edges from
// folding back below 20 kHz.
//
//   Adaa1Tanh    the DRIVE shaper, tanh with first-order antiderivative anti-aliasing: the output is the mean
//                of tanh over the segment between this input and the last, (F(x) - F(x1)) / (x - x1) with
//                F = log cosh (from a table, cubic Hermite with tanh as its slope), which costs half a sample
//                of delay and takes the shaper's aliasing down by about the slope of a first-order filter (its
//                gentle low-pass is given back by a one-pole emphasis after it)
//   Halfband2x   a 2x decimator: a polyphase IIR half-band (two chains of two first-order allpasses, Valenzuela
//                and Constantinides' elliptic design, about -53 dB from 26.4 kHz up at 2x 48 kHz), for the FM
//                feedback operator, which runs at twice the rate (a feedback loop has no antiderivative)
//   Lp2          a two-pole TPT low-pass: the CRUSH's anti-alias filter, at the crushed rate's Nyquist, so what
//                the sample-and-hold folds down is the signal's top octave rather than every harmonic above it;
//                its stair-step images (the crush's sound) stay
//   pdLimit      PD's band-limited edges: the DCW is held back at high notes so the shape's steepest segment
//                spans at least two samples, and RESO's resonance stays under 0.45 of the rate
//   FlushDenormals  flush-to-zero and denormals-are-zero for the audio thread (SSE MXCSR, ARM FPCR), scoped
//
// The grit shaper (GRIT: the filter's states rounded to 1/2048, its cutoff to 1/8 octave) is a fixed-point DSP's
// error inside a feedback loop: no antiderivative applies, and it measures as low-level noise (s88measure 2).
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstdint>
#if defined(__SSE2__) || defined(_M_X64)
#include <xmmintrin.h>
#endif

#ifndef S88_INLINE
#if defined(__GNUC__) || defined(__clang__)
#define S88_INLINE __attribute__((always_inline)) inline
#else
#define S88_INLINE __forceinline
#endif
#endif

namespace s88 {
namespace isd {

// log cosh x and tanh x at |x| = i / 32, i = 0..512 (Antialias.cpp)
struct LogCoshTable {
    static constexpr int N = 512;
    static constexpr float scale = 32;
    float F[N + 2], T[N + 2];
    LogCoshTable();
};
extern const LogCoshTable logCoshTable;

inline float logCosh(float x) {
    const float a = std::fabs(x);
    if (a < 0.5f) { // near zero its series (to x^10, within 3e-7), with no table
        const float x2 = x * x;
        return x2 * (0.5f + x2 * (-1.f / 12 + x2 * (1.f / 45 + x2 * (-17.f / 2520 + x2 * (31.f / 14175)))));
    }
    const float u = a * LogCoshTable::scale;
    if (u >= float(LogCoshTable::N)) return a - 0.69314718f;
    const int i = int(u);
    const float t = u - float(i), h = 1 / LogCoshTable::scale;
    const float* F = logCoshTable.F;
    const float* T = logCoshTable.T;
    // cubic Hermite on F with its slope tanh at both ends
    const float t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * F[i] + (t3 - 2 * t2 + t) * h * T[i] + (-2 * t3 + 3 * t2) * F[i + 1] + (t3 - t2) * h * T[i + 1];
}

inline float tanhRational(float x) { // rev A's ftanh
    if (x > 4.97f) return 1;
    if (x < -4.97f) return -1;
    const float x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}

struct Adaa1Tanh {
    float x1 = 0, f1 = 0, e1 = 0;
    S88_INLINE float run(float x) {
        const float f = logCosh(x), d = x - x1;
        // close inputs: the antiderivative's difference loses its digits, and the mean is the midpoint's tanh
        const float y = std::fabs(d) > 1.f / 128 ? (f - f1) / d : tanhRational(0.5f * (x + x1));
        x1 = x;
        f1 = f;
        // the mean over a sample is a gentle low-pass (cos(pi f / rate): -5 dB at 15 kHz); a one-pole emphasis
        // gives most of the top back (net -0.1 dB at 5 kHz, -0.7 at 10, -2.2 at 15): a balance, since it lifts the
        // aliases left near the top as well
        e1 = 1.3f * y - 0.3f * e1;
        return e1;
    }
    void take(float x) { x1 = x; f1 = logCosh(x); e1 = tanhRational(x); } // (as if x had been its input for a while)
    void reset() { x1 = f1 = e1 = 0; }
};

struct Halfband2x {
    // the allpass coefficients: chain 0 takes the even (later) sample, chain 1 the odd (earlier)
    static constexpr float c0a = 0.12073212f, c1a = 0.39036219f, c0b = 0.66320202f, c1b = 0.89078683f;
    float x0a = 0, y0a = 0, x0b = 0, y0b = 0, x1a = 0, y1a = 0, x1b = 0, y1b = 0;
    static float ap(float c, float x, float& xs, float& ys) { const float y = c * (x - ys) + xs; xs = x; ys = y; return y; }
    // two samples at twice the rate, earlier then later: one sample out
    float run(float early, float late) {
        const float p0 = ap(c0b, ap(c0a, late, x0a, y0a), x0b, y0b);
        const float p1 = ap(c1b, ap(c1a, early, x1a, y1a), x1b, y1b);
        return 0.5f * (p0 + p1);
    }
    void reset() { *this = Halfband2x(); }
    void flush() {
        float* v[] = { &x0a, &y0a, &x0b, &y0b, &x1a, &y1a, &x1b, &y1b };
        for (float* p : v) if (std::fabs(*p) < 1e-20f) *p = 0;
    }
};

struct Lp2 {
    float g = 0, a1 = 1, a2 = 0, a3 = 0;
    float s[2][2] = {};
    void set(double fc, double sr) { // Butterworth (k = sqrt 2)
        g = float(s88m::tan(3.14159265358979323846 * std::min(fc, sr * 0.45) / sr));
        const float k = 1.41421356f;
        a1 = 1 / (1 + g * (g + k));
        a2 = g * a1;
        a3 = g * a2;
    }
    float run(int c, float x) {
        float& ic1 = s[c][0];
        float& ic2 = s[c][1];
        const float v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
        ic1 = 2 * v1 - ic1;
        ic2 = 2 * v2 - ic2;
        return v2;
    }
    void flush() { for (auto& c : s) for (auto& v : c) if (std::fabs(v) < 1e-20f) v = 0; }
};

// PD's amount a (0..1) for shape at a phase step of dt (Hz / rate), held back so no edge is steeper than two samples
inline float pdLimit(int shape, float a, double dt) {
    const double m = 2 * dt; // two samples, as a fraction of the period
    double lim = 1;
    switch (shape) {
    case 0: lim = (0.5 - m) / 0.495; break;                                         // SAW: the rise is 0.5 - 0.495 a
    case 1: lim = (1 - 2 * m) / 0.97; break;                                        // SQUARE: each half's rise (1 - 0.97 a) / 2
    case 2: lim = (1 - m) / 0.97; break;                                            // PULSE: the rise is 1 - 0.97 a
    case 4: lim = std::min((0.25 - m) / 0.245, (1 - 2 * m) / 0.97); break;          // SAW-PULSE: both halves
    case 5: case 6: case 7: lim = (0.45 / std::max(dt, 1e-9) - 1) / 15; break;      // RESO: 1 + 15 a times the pitch
    default: break;
    }
    return lim < 1 ? float(std::max(0.0, std::min(double(a), lim))) : a;
}

// flush-to-zero and denormals-are-zero while it lives (the plugin's host may not set them; WebAssembly cannot)
class FlushDenormals {
public:
    FlushDenormals() {
#if defined(__SSE2__) || defined(_M_X64)
        const unsigned csr = _mm_getcsr();
        old = csr;
        _mm_setcsr(csr | 0x8040u);
#elif defined(__aarch64__)
        uint64_t f;
        __asm__ __volatile__("mrs %0, fpcr" : "=r"(f));
        old = f;
        f |= (1ull << 24);
        __asm__ __volatile__("msr fpcr, %0" : : "r"(f));
#endif
    }
    ~FlushDenormals() {
#if defined(__SSE2__) || defined(_M_X64)
        _mm_setcsr(static_cast<unsigned>(old));
#elif defined(__aarch64__)
        const uint64_t f = old;
        __asm__ __volatile__("msr fpcr, %0" : : "r"(f));
#endif
    }
    FlushDenormals(const FlushDenormals&) = delete;
    FlushDenormals& operator=(const FlushDenormals&) = delete;

private:
    uint64_t old = 0;
};

// The edge of a saw or a pulse, band-limited by a windowed sinc 24 samples long (Kaiser, 70 dB; its half-way point at 0.448 of
// the rate, 21.5 kHz at 48): flat to 17 kHz, and what folds back lands above 22. c[]: the kernel's integral up to |x| samples
// before its middle, so the residual of a unit step is c before the step and -c after it. g[]: the integral of that residual,
// the same before and after: what a corner (a slope that changes by 1 a sample) lacks.
struct FineStep {
    static constexpr int HALF = 12, OS = 128;
    float c[HALF * OS + 2] = {}, g[HALF * OS + 2] = {};
    FineStep();
    float at(double x) const {
        const double a = (x < 0 ? -x : x) * OS;
        if (!(a < HALF * OS)) return 0;
        const int i = int(a);
        const float y = c[i] + (c[i + 1] - c[i]) * float(a - i);
        return x < 0 ? y : -y;
    }
    float corner(double x) const {
        const double a = (x < 0 ? -x : x) * OS;
        if (!(a < HALF * OS)) return 0;
        const int i = int(a);
        return g[i] + (g[i + 1] - g[i]) * float(a - i);
    }
};
extern const FineStep fineStep;
} // namespace isd
} // namespace s88
