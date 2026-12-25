// The peak between the samples (ITU-R BS.1770-5, annex 2, asks for 4 points a sample; this takes 8): one block for the
// master's limiter, its meter and the LIMITER insert. A 32-tap sinc (Kaiser window, beta 4) at the seven points
// between two samples, true within 0.07 dB up to 20 kHz at 44.1 kHz and 0.03 at 48.
#pragma once
#include "Maths.h"
#include <algorithm>
#include <cmath>
namespace s88 {
struct TruePeak {
    static constexpr int HALF = 16, LEN = 2 * HALF, POINTS = 7;
    struct Taps {
        float t[POINTS][LEN];
        float most = 1; // the most a peak can stand over the loudest sample of its window (the taps' sum, all signs one way)
        Taps() {
            auto i0 = [](double x) { double s = 1, term = 1; for (int k = 1; k < 24; ++k) { term *= x * x / (4.0 * k * k); s += term; } return s; };
            for (int p = 0; p < POINTS; ++p) {
                double sum = 0;
                for (int j = 0; j < LEN; ++j) {
                    const double x = j - (HALF - 1) - (p + 1) / double(POINTS + 1), pi = 3.14159265358979323846;
                    const double w = i0(4 * std::sqrt(std::max(0.0, 1 - x * x / (HALF * HALF)))) / i0(4);
                    t[p][j] = float((std::fabs(x) < 1e-9 ? 1 : s88m::sin(pi * x) / (pi * x)) * w);
                    sum += std::fabs(double(t[p][j]));
                }
                most = std::max(most, float(sum));
            }
        }
    };
    static const Taps& taps() { static const Taps t; return t; } // (asked for in prepare(), so never made on the audio thread)
    static float point(const float* t, const float* w) {
        float a[8] = {}; // (eight running sums, so the multiplies run side by side)
        for (int j = 0; j < LEN; j += 8) for (int q = 0; q < 8; ++q) a[q] += w[j + q] * t[j + q];
        return std::fabs(((a[0] + a[4]) + (a[1] + a[5])) + ((a[2] + a[6]) + (a[3] + a[7])));
    }
    // the largest of the points between w[HALF - 1] and w[HALF], where it can pass `over`; else whatever was found first.
    // (Halfway, then the quarters, then the eighths: a band-limited peak of M is still M cos(pi d) at d samples from it,
    // so with a point every half sample none stands over 1.42 of the largest, and with one every quarter, over 1.09)
    static float between(const Taps& T, const float* w, float over = 0) {
        float top = std::max(std::max(std::fabs(w[HALF - 1]), std::fabs(w[HALF])), point(T.t[3], w));
        if (top * 1.42f <= over) return top;
        top = std::max(top, std::max(point(T.t[1], w), point(T.t[5], w)));
        if (top * 1.09f <= over) return top;
        for (int p = 0; p < POINTS; p += 2) top = std::max(top, point(T.t[p], w));
        return top;
    }
    // one channel's last LEN samples, always in one piece (a ring written twice)
    struct Line {
        float h[2 * LEN] = {};
        int at = 0;
        const float* push(float x) { h[at] = h[at + LEN] = x; const float* w = h + at + 1; if (++at >= LEN) at = 0; return w; }
        float loudest() const { float m = 0; for (int j = 0; j < LEN; ++j) m = std::max(m, std::fabs(h[j])); return m; }
        void reset() { std::fill_n(h, 2 * LEN, 0.f); at = 0; }
    };
};
} // namespace s88
