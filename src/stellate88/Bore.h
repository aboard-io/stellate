// WIND (docs/WIND.md part 2): the parts of a wind instrument's air column that its exciter plays into, written once for
// the reed (Reed.cpp) and for the lips to come. Delay lines in an operator's memory, read between samples; the open
// end's reflection, a low-pass at the tone-hole lattice's or the bell's cutoff (Benade 1960, 1976), whose complement is
// what leaves the horn; the walls' viscothermal loss, rising as the square root of frequency (Fletcher and Rossing,
// after Benade), fitted by a one-pole; a side hole as a shunt (the register key); a resonator upstream (the vocal tract,
// Chen, Smith and Wolfe 2008). Each filter can say its phase delay at a frequency, so a line is shortened by it and the
// instrument plays in tune. Real-time rules as Kinds.h: nothing allocated, a fixed amount of work a sample.
#pragma once
#include "Kinds.h"
#include "OneBreath.h"
#include "Maths.h"
#include "Model.h"
#include <cmath>

namespace s88 {
namespace wind {

constexpr double C_AIR = 345.0; // the speed of sound, m/s (docs/WIND.md 3.1)
// how hard a player tongues (TONGUE over 100) before the tongue, not the breath alone, stops a note at its release. The
// tongue comes on over its travel (25 ms) and damps the reed or the lips as it closes their opening (docs/WIND.md
// 10.0): shut at once, or pressing the reed onto its lay, it clicked
constexpr float STOP_TG = 0.5f;

// Crossing the midpoint on a held wind note briefly closes the air path.
// Release the tongue again without resetting the bore or the breath envelope.
template<class Player>
inline void tongueGesture(Player& s, float lane, bool first, double sampleRate) {
    if (!first && s.held && lane >= STOP_TG && s.tongue < STOP_TG) {
        s.tauT = 1;
        s.tHold = s.t + .004 + .014*lane;
        s.tauK = float(1-s88m::exp(-1/(sampleRate*.002)));
    }
    if (lane >= 0) s.tongue = lane;
}

// The tongue put to a breath that goes on (OneBreath.h): on in a millisecond and a half, there a moment, and away at its own pace. A
// tongue already part way there, stopping the last note, goes on from where it is
template<class Player>
inline void touchBreath(Player& s, const Touch& u, double sampleRate) {
    const auto rate = [&](double secs) { return float(1 - s88m::exp(-1 / (sampleRate * secs))); };
    s.stopped = false; s.stage = 0;
    s.tauT = std::max(u.shut, std::min(s.tau, .97f)); s.tauK = rate(.0015); s.tauOff = rate(u.off);
    s.tHold = s.t + double(u.hold);
}
// the hold is over: once a sample
template<class Player>
inline void tongueAway(Player& s) {
    if (s.stopped || !(s.t > s.tHold)) return;
    s.tauT = 0;
    if (s.tauOff > 0) { s.tauK = s.tauOff; s.tauOff = 0; }
}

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

// a filter's way over to another setting on sound that goes on through it, k of what is left a sample: set at once, what it
// still holds is read by the new numbers, a step
inline void leadTo(Biquad& q, const Biquad& to, float k) {
    q.b0 += (to.b0 - q.b0) * k; q.b1 += (to.b1 - q.b1) * k; q.b2 += (to.b2 - q.b2) * k; q.a1 += (to.a1 - q.a1) * k; q.a2 += (to.a2 - q.a2) * k;
}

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

// The far end of one fingering, the low-pass there and the walls' loss, and the way over to it from the last one's on air that sounds
// on: k of what is left a sample. Changed at once they are a step in the air column, a click at the start of the note
struct FarEnd {
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, g = 1, b = 0;
    void read(const Biquad& q, const WallLoss& w) { b0 = q.b0; b1 = q.b1; b2 = q.b2; a1 = q.a1; a2 = q.a2; g = w.g; b = w.b; }
    void write(Biquad& q, WallLoss& w) const { q.b0 = b0; q.b1 = b1; q.b2 = b2; q.a1 = a1; q.a2 = a2; w.g = g; w.b = b; }
    void lead(Biquad& q, WallLoss& w, float k) const {
        q.b0 += (b0 - q.b0) * k; q.b1 += (b1 - q.b1) * k; q.b2 += (b2 - q.b2) * k; q.a1 += (a1 - q.a1) * k; q.a2 += (a2 - q.a2) * k;
        w.g += (g - w.g) * k; w.b += (b - w.b) * k;
    }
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

// The player's ear for the pitch (docs/WIND.md 10.4): how far the note sounding is off the note meant, in cents,
// slowly. A player hears a note go sharp as it is blown harder and lips it back (the embouchure follows the note:
// Boutin, Smith and Wolfe 2020 measured trombonists lipping a note over about 10 % either side of the bore's
// resonance). Heard here as the period between upward zero crossings of the mouthpiece's pressure through two
// band-passes at the note (the fundamental alone), interpolated within a sample, against the note's period; a period
// more than 30 % off is not the note (a crack, a start) and is not heard. The error is smoothed over `secs`. Set
// once a block; run once a sample (two biquads and a compare).
struct PitchEar {
    Biquad b1, b2;
    float last = 0, since = 0, per = 100, err = 0, k = 0.001f;
    void set(double f, double sr, double secs) {
        b1.bandpass(f, 1.5, 1, sr); b2.bandpass(f, 1.5, 1, sr);
        per = float(sr / (f < 10 ? 10 : f));
        k = float(1 - s88m::exp(-1 / (secs * sr)));
    }
    void reset() { err = 0; since = 0; }
    // x the pressure; returns the error (cents, + sharp)
    float run(float x) {
        const float y = b2.run(b1.run(x));
        since += 1;
        if (last < 0 && y >= 0) {
            const float frac = y - last > 1e-12f ? -last / (y - last) : 0; // (the crossing within the sample)
            const float P = since - 1 + frac;
            since = 1 - frac;
            const float r = per / P;
            if (r > 0.77f && r < 1.3f) { const float a = k * P < 1 ? k * P : 1; err += (1200 * float(s88m::log2(double(r))) - err) * a; }
        }
        if (since > 4 * per) since = 4 * per;
        last = y;
        return err;
    }
};

} // namespace wind
} // namespace s88
