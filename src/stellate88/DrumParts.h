// What the drum circuits are made of, for Drums.cpp and DrumsMore.cpp: a noise, a pulse, a triangle through two diodes, an
// amplifier of one transistor, and the state-variable filter that is a resonator, a low-pass or a high-pass.
#pragma once
#include "Drums.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"
#include "Model.h"

namespace s88::drum {
constexpr int EVERY = 16; // samples between two looks at the knobs
constexpr double TWO_PI = 6.283185307179586;
inline float noise(uint32_t& s) { s = s * 1664525u + 1013904223u; return float(int32_t(s)) / 2147483648.f; }
inline float blep(double t, double dt) {
    if (t < dt) { const double x = t / dt; return float(x + x - x * x - 1); }
    if (t > 1 - dt) { const double x = (t - 1) / dt; return float(x * x + x + x + 1); }
    return 0;
}
inline double frac(double x) { return x - std::floor(x); }
inline void turn(double& ph, double inc) { ph += inc; if (ph >= 1) ph -= 1; }
// a pulse 48% wide, from a phase that has just been moved by inc
inline float pulse(double ph, double inc) { return (ph < .48 ? 1.f : -1.f) + blep(ph, inc) - blep(frac(ph + .52), inc); }
// a triangle rounded by two diodes back to back, starting at 0 on its way up: nearly a sine, with a little of its corners left
inline float rounded(double ph) {
    const double x = frac(ph + .25), tri = x < .5 ? 4 * x - 1 : 3 - 4 * x;
    return float(tri * (1.5 - .5 * tri * tri)) * .93f + .07f * float(tri);
}
// what an amplifier of one transistor does to a wide swing: one side bends before the other
inline float swing(float x) { return x > 0 ? x / (1 + .55f * x) : x / (1 - 1.1f * x); }
inline float soft(float x) { const float a = std::fabs(x); return a < 1.2f ? x : std::copysign(1.2f + .5f * float(s88m::tanh((a - 1.2f) / .5f)), x); }

// ---- filters: a state-variable filter by number; its peak is 1 whatever its Q in BAND
enum Mode { BAND, LOW, HIGH };
inline void tuneTo(DrumState& s, int n, double hz, double q, double sr) {
    const float g = float(s88m::tan(PI * std::clamp(hz, 5., sr * .45) / sr)), k = float(1 / std::max(.05, q));
    float* c = s.c + 3 * n;
    c[0] = g; c[1] = k; c[2] = 1 / (1 + g * (g + k));
}
inline float pass(DrumState& s, int n, float x, Mode m) {
    const float* c = s.c + 3 * n; float* z = s.z + 2 * n;
    const float a2 = c[0] * c[2], v3 = x - z[1], v1 = c[2] * z[0] + a2 * v3, v2 = z[1] + a2 * z[0] + c[0] * a2 * v3;
    z[0] = 2 * v1 - z[0]; z[1] = 2 * v2 - z[1];
    return m == BAND ? c[1] * v1 : m == LOW ? v2 : x - c[1] * v1 - v2;
}
// a one-pole low-pass, its coefficient in c[3n]
inline void pole(DrumState& s, int n, double hz, double sr) { s.c[3 * n] = float(1 - s88m::exp(-TWO_PI * std::min(hz, sr * .45) / sr)); }
inline float low1(DrumState& s, int n, float x) { float& z = s.z[2 * n]; z += (x - z) * s.c[3 * n]; return z; }

inline float fall(double tau, double sr) { return float(s88m::exp(-1 / (std::max(1e-5, tau) * sr))); }
constexpr double T20 = 2.302585; // a fall to a tenth, in time constants
inline double qOf(double t20, double hz) { return t20 * PI * hz / T20; } // the Q that rings that long
/** the gain a resonator (HZ, Q) needs in front, for a trigger falling in TAU seconds to ring it to about 1 */
inline float strike(double hz, double q, double tau) { const double w = TWO_PI * hz; return float(q * std::sqrt(1 + w * w * tau * tau) / (w * tau)); }

} // namespace s88::drum
