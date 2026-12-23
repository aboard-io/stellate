// Reading between samples, for the takes (Warp.cpp) and the sampler's SINC (Vintage.h): 32 taps of a Blackman-windowed sinc, 256 places between two samples (and straight between those), cut lower the faster
// the take is read, so what would fold back is gone
#pragma once
#include "Maths.h"
#include <cmath>
namespace s88 {
constexpr double PI_S = 3.14159265358979323846;
struct SincTab {
    static constexpr int half = 16, taps = 32, phases = 256, banks = 10;
    float w[banks][phases + 1][taps];
    static double cutOf(int b) { return b == 0 ? 1.0 : s88m::pow(0.8, double(b)); }
    SincTab() {
        for (int b = 0; b < banks; ++b)
            for (int p = 0; p <= phases; ++p) {
                double t[taps], sum = 0;
                for (int k = 0; k < taps; ++k) {
                    const double x = double(k - half + 1) - double(p) / phases, y = cutOf(b) * x, u = x / half;
                    t[k] = std::fabs(u) >= 1 ? 0 : (std::fabs(y) < 1e-9 ? 1.0 : s88m::sin(PI_S * y) / (PI_S * y)) * (0.42 + 0.5 * s88m::cos(PI_S * u) + 0.08 * s88m::cos(2 * PI_S * u));
                    sum += t[k];
                }
                for (int k = 0; k < taps; ++k) w[b][p][k] = float(t[k] / sum);
            }
    }
    // (one comparison a bank: no power worked out a sample)
    static int bankOf(double step) { int b = 0; step = std::fabs(step); for (double cut = 1; b + 1 < banks && step * cut > 1.0001; cut *= 0.8) ++b; return b; }
};
inline const SincTab& sincTab() { static const SincTab* t = new SincTab(); return *t; }
} // namespace s88
