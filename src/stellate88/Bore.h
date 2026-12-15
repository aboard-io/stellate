// WIND (docs/WIND.md part 2): the parts of a wind instrument's air column that its exciter plays into, written once for
// the reed (Reed.cpp) and for the lips to come. Delay lines in an operator's memory, read between samples; the open
// end's reflection, a low-pass at the tone-hole lattice's or the bell's cutoff (Benade 1960, 1976), whose complement is
// what leaves the horn; the walls' viscothermal loss, rising as the square root of frequency (Fletcher and Rossing,
// after Benade), fitted by a one-pole; a side hole as a shunt (the register key); a resonator upstream (the vocal tract,
// Chen, Smith and Wolfe 2008). Each filter can say its phase delay at a frequency, so a line is shortened by it and the
// instrument plays in tune. Real-time rules as Kinds.h: nothing allocated, a fixed amount of work a sample.
#pragma once
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include <cmath>

namespace s88 {
namespace wind {

constexpr double C_AIR = 345.0; // the speed of sound, m/s (docs/WIND.md 3.1)

// a ring of floats in the operator's memory: [base, base + mask], mask + 1 a power of two
struct Line { int base = 0, mask = 0; };
inline float rd(const float* b, Line l, int w, int d) { return b[l.base + ((w - d) & l.mask)]; }
inline void wr(float* b, Line l, int w, float v) { b[l.base + (w & l.mask)] = v; }
// the line read d samples back (d >= 2), between samples by third-order Lagrange: flat in level and delay to a quarter of
// the rate, so a bore's brightness does not change with the fraction of its length
inline float lagrange(const float* b, Line l, int w, double d) {
    const int i = int(d);
    const float D = 1.f + float(d - double(i)); // (the taps at i-1 .. i+2, the point at 1 + the fraction)
    const float x0 = rd(b, l, w, i - 1), x1 = rd(b, l, w, i), x2 = rd(b, l, w, i + 1), x3 = rd(b, l, w, i + 2);
    const float d1 = D - 1, d2 = D - 2, d3 = D - 3;
    return -x0 * d1 * d2 * d3 * (1.f / 6) + x1 * D * d2 * d3 * 0.5f - x2 * D * d1 * d3 * 0.5f + x3 * D * d1 * d2 * (1.f / 6);
}

// a biquad (transposed direct form II): its coefficients may move under it a block at a time
struct Biquad {
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    float run(float x) {
        const float y = b0 * x + z1;
        z1 = kind::snap0(b1 * x - a1 * y + z2);
        z2 = kind::snap0(b2 * x - a2 * y);
        return y;
    }
    void set(double B0, double B1, double B2, double A0, double A1, double A2) {
        b0 = float(B0 / A0); b1 = float(B1 / A0); b2 = float(B2 / A0); a1 = float(A1 / A0); a2 = float(A2 / A0);
    }
    // a low-pass at fc (the bilinear transform, prewarped: R. Bristow-Johnson's cookbook)
    void lowpass(double fc, double q, double sr) {
        const double w = 2 * PI * clampd(fc, 10, sr * 0.45) / sr, cw = s88m::cos(w), al = s88m::sin(w) / (2 * q);
        set((1 - cw) / 2, 1 - cw, (1 - cw) / 2, 1 + al, -2 * cw, 1 - al);
    }
    // a band-pass at fc whose peak is `peak`
    void bandpass(double fc, double q, double peak, double sr) {
        const double w = 2 * PI * clampd(fc, 10, sr * 0.45) / sr, cw = s88m::cos(w), al = s88m::sin(w) / (2 * q);
        set(peak * al, 0, -peak * al, 1 + al, -2 * cw, 1 - al);
    }
    // its response at w (radians a sample): re, im
    void response(double w, double& re, double& im) const {
        const double c1 = s88m::cos(w), s1 = s88m::sin(w), c2 = s88m::cos(2 * w), s2 = s88m::sin(2 * w);
        const double nr = b0 + b1 * c1 + b2 * c2, ni = -(b1 * s1 + b2 * s2);
        const double dr = 1 + a1 * c1 + a2 * c2, di = -(a1 * s1 + a2 * s2), dd = dr * dr + di * di;
        re = (nr * dr + ni * di) / dd;
        im = (ni * dr - nr * di) / dd;
    }
    // its phase delay at w, in samples (its phase taken in (-2 pi, 0])
    double phaseDelay(double w) const { double re, im; response(w, re, im); return phaseDelayOf(re, im, w); }
    static double phaseDelayOf(double re, double im, double w) {
        double ph = s88m::atan2(im, re);
        while (ph > 0) ph -= 2 * PI;
        return -ph / w;
    }
    static double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
};

// the walls' loss over a trip: |H| = exp(-k sqrt(f)) (k in nepers a root hertz) met at two frequencies by a one-pole
// g (1 - b) / (1 - b/z)
struct WallLoss {
    float g = 1, b = 0, y = 0;
    float run(float x) { y = kind::snap0(g * (1 - b) * x + b * y); return y; }
    void fit(double k, double f1, double f2, double sr) {
        const double w1 = 2 * PI * f1 / sr, w2 = 2 * PI * f2 / sr;
        const double a1 = s88m::exp(-k * std::sqrt(f1)), a2 = s88m::exp(-k * std::sqrt(f2));
        const double r2 = (a2 / a1) * (a2 / a1), c1 = s88m::cos(w1), c2 = s88m::cos(w2);
        double bb = 0;
        if (r2 < 0.999999) { // (1 - r2) b^2 - 2 (c1 - r2 c2) b + (1 - r2) = 0: the root inside the unit circle
            const double A = 1 - r2, Bh = c1 - r2 * c2, disc = Bh * Bh - A * A;
            bb = disc > 0 ? (Bh - std::sqrt(disc)) / A : 0;
            bb = bb < 0 ? 0 : bb > 0.98 ? 0.98 : bb;
        }
        b = float(bb);
        const double mag1 = (1 - bb) / std::sqrt(1 - 2 * bb * c1 + bb * bb);
        g = float(a1 / mag1);
    }
    double phaseDelay(double w) const { return s88m::atan2(double(b) * s88m::sin(w), 1 - double(b) * s88m::cos(w)) / w; }
};

// the viscothermal loss of a cone (half angle `angle` radians) from x0 to x1 metres from its apex, there and back, in
// nepers a root hertz: the integral of 3e-5 sqrt(f) / r(x) dx with r = x tan(angle) (Fletcher and Rossing's plane-wave
// attenuation in a tube of radius r, after Benade)
inline double coneLoss(double angle, double x0, double x1) {
    if (x1 <= x0 || x0 <= 0) return 0;
    return 2 * 3e-5 / s88m::tan(angle) * s88m::log(x1 / x0);
}

// a side hole as a shunt at a junction of two lines: the pressure there less the part of it that leaks out, `open`
// (0 shut .. 1 open) of a one-pole low-pass at the hole's corner (an inertance in parallel with the bore leaks the low
// frequencies, Benade's tone hole at its simplest). Its state runs whether the hole is open or not, so opening and
// shutting it glide
// A hole with resistance R and inertance M on a bore of impedance Zc leaks Zc / (Zc + 2R + 2 j w M) of the pressure:
// a one-pole low-pass whose gain under its corner is 1 / (1 + 2R / Zc), so a narrow hole damps what it leaks
struct SideHole {
    float lp = 0, k = 0, g = 1, open = 0, target = 0, travel = 0.002f;
    void set(double f, double gain, double sr) {
        k = float(1 - s88m::exp(-2 * PI * f / sr)); g = float(gain);
        travel = float(1 - s88m::exp(-1 / (0.0104 * sr))); // (a key travels in about 10 ms, at any rate)
    }
    float run(float pj) {
        open += (target - open) * travel;
        lp = kind::snap0(lp + (pj - lp) * k);
        return pj - open * g * lp;
    }
};

} // namespace wind
} // namespace s88
