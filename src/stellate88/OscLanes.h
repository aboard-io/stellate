// OSCILLATORS SIDE BY SIDE (docs/CLASSICS.md, CHANDELIER): up to four of a voice's, each a saw, a triangle and a pulse at once, mixed
// before their corners are rounded. Between two corners such a wave is a straight line, whatever is mixed in it. So a sample
// of all four is a few sums and products side by side, written as loops of four that the compiler turns into one instruction
// each, and only a corner, a few in a hundred samples, is worked out by itself. The corners are Analog.h's, two samples late.
// A phase is a whole number of 32 bits: it comes round by itself and never wears.
#pragma once
#include "Analog.h"
#include "Simd.h"
#include <cstdint>
#include <cstring>

namespace s88 {
namespace analog {

// 2^x, within a millionth of itself, by sums and products alone
inline double pow2(double x) {
    const int near = int(x), e = near - (x < near); const double f = x - e; // (e: x rounded down)
    const double p = 1 + f * (.6931471806 + f * (.2402264791 + f * (.0555041087 + f * (.0096181291 + f * (.0013333558 + f * .000154035 + f * f * .0000152)))));
    const uint64_t bits = uint64_t(1023 + std::clamp(e, -30, 30)) << 52; double whole; std::memcpy(&whole, &bits, 8); return p * whole; // (2^e, written straight into its exponent)
}
// what a filter's corner OCT octaves over 1 Hz is to its integrators, tan(pi f / rate); HALF is 1 / (2 rate). This is unit::tanPi's series
// to within a rounding, with its divisions by constants made products: it may be asked for twice a sample
inline double cornerOf(double oct, double half) {
    const double x = 1.57079632679489661923 * std::min(.42, pow2(std::clamp(oct, 3., 14.4)) * half), y = x * x;
    const double s = x * (1 - y * (1 / 6.) * (1 - y * (1 / 20.) * (1 - y * (1 / 42.) * (1 - y * (1 / 72.) * (1 - y * (1 / 110.))))));
    const double k = 1 - y * .5 * (1 - y * (1 / 12.) * (1 - y * (1 / 30.) * (1 - y * (1 / 56.) * (1 - y * (1 / 90.) * (1 - y * (1 / 132.))))));
    return 2 * s * k / (k * k - s * s);
}

inline float near_(float v, float to, double sr) { const float by = float(1 / (.004 * sr)); return v < to ? std::min(to, v + by) : std::max(to, v - by); }
struct Lanes {
    static constexpr int N = 4; static constexpr double WHOLE = 4294967296.; static constexpr uint32_t HALF = 1u << 31;
    uint32_t ph[N] = {}, inc[N] = {}, next[N] = {}, duty[N] = { HALF, HALF, HALF, HALF }; // (next: the corner it comes to)
    bool high[N] = { true, true, true, true };
    float saw[N] = {}, tri[N] = {}, pulse[N] = {};                    // how much of each wave
    float a[N] = {}, b[N] = {}, y[N] = {}, d1[N] = {}, d2[N] = {}, q[4][N] = {}; int turn = 0; // the line it is on; what comes out
    bool wrapped = false; double at = 0;                              // the first came round in this sample, and how long ago

    static uint32_t phase(double cycles) { return uint32_t(int64_t(cycles * WHOLE)); }
    static uint32_t step(double cycles) { return uint32_t(std::clamp(cycles, 1e-9, .45) * WHOLE); }
    void line(int k) { // the straight line from here to the next corner
        const bool up = ph[k] < HALF; const float d = float(duty[k]) * float(1 / WHOLE);
        b[k] = saw[k] + (up ? 2.f : -2.f) * tri[k]; a[k] = tri[k] + pulse[k] * ((high[k] ? 1.f : -1.f) - (2 * d - 1));
        uint32_t to = up ? HALF : 0; if (high[k] && duty[k] > ph[k] && (duty[k] < to || to == 0)) to = duty[k]; next[k] = to;
    }
    void corner(int k, double after, double jump, double bend) { // spread over the four samples round it
        const auto R = Corners::rise; const auto P = Corners::ramp; float* const w[4] = { q[turn & 3], q[(turn + 1) & 3], q[(turn + 2) & 3], q[(turn + 3) & 3] };
        w[0][k] += float(jump * R(after - 2) + bend * P(after - 2)); w[1][k] += float(jump * R(after - 1) + bend * P(after - 1));
        w[2][k] += float(-jump * R(-after) + bend * P(-after)); w[3][k] += float(-jump * R(-after - 1) + bend * P(-after - 1));
    }
    // on by DIST with a corner or more on the way, and REST of the sample still to come after it
    void go(int k, uint32_t dist, double rest) {
        const double one = inc[k]; uint32_t left = dist;
        for (int guard = 0; guard < 4; ++guard) {
            const uint32_t to = next[k] - ph[k]; if (to > left) break;
            left -= to; ph[k] = next[k]; const double after = std::clamp(double(left) / one + rest, 0., 1.), slope = 8 * (one / WHOLE) * tri[k];
            if (ph[k] == 0) { corner(k, after, -2 * saw[k] + (high[k] || duty[k] == 0 ? 0 : 2 * pulse[k]), slope); if (duty[k] != 0) high[k] = true; if (k == 0) { wrapped = true; at = after; } }
            else if (ph[k] == duty[k] && high[k]) { high[k] = false; corner(k, after, -2 * pulse[k], ph[k] == HALF ? -slope : 0); }
            else corner(k, after, 0, -slope);
            line(k); if (ph[k] == next[k]) break;
        }
        ph[k] += left;
    }
    // struck back to the start AFTER of a sample ago, by another
    void sync(int k, double after) {
        go(k, uint32_t(double(inc[k]) * (1 - after)), after); const double p = double(ph[k]) / WHOLE;
        corner(k, after, -2 * p * saw[k] + (p < .5 ? -4 * p : 4 * p - 4) * tri[k] + (high[k] || duty[k] == 0 ? 0 : 2 * pulse[k]), p >= .5 ? 8. * inc[k] / WHOLE * tri[k] : 0);
        ph[k] = 0; high[k] = duty[k] != 0; line(k); go(k, uint32_t(double(inc[k]) * after), 0);
    }
    // the pulse's width, 0 to 1: moved past where the wave is, it falls or rises there and then
    void width(int k, double d) {
        const uint32_t to = d <= 0 ? 0 : d >= 1 ? 0xffffffffu : uint32_t(d * WHOLE); if (to == duty[k]) return; duty[k] = to;
        const bool now = ph[k] < to; if (now != high[k]) { high[k] = now; if (pulse[k] != 0) corner(k, .5, now ? 2 * pulse[k] : -2 * pulse[k], 0); } line(k);
    }
    // one sample of all of them, in y; SYNCED: the second starts again with the first
    void run(bool synced) {
        wrapped = false; uint32_t hit = 0;
        for (int k = 0; k < N; ++k) hit |= uint32_t(next[k] - ph[k] - 1 < inc[k]) << k; // (a corner is in the way)
        if (hit == 0) for (int k = 0; k < N; ++k) ph[k] += inc[k];
        else for (int k = 0; k < N; ++k) { if (k == 1 && synced && wrapped) sync(1, at); else if (hit >> k & 1) go(k, inc[k], 0); else ph[k] += inc[k]; }
        float* const c = q[turn & 3]; turn = (turn + 1) & 3;
        for (int k = 0; k < N; ++k) {
            const float now = a[k] + b[k] * (float(int32_t(ph[k] ^ HALF)) * float(1 / 2147483648.));
            y[k] = d2[k] + c[k]; c[k] = 0; d2[k] = d1[k]; d1[k] = now;
        }
    }
    float plain(int k) const { return d1[k]; } // the wave as it is drawn, not late
};

// The transistor ladder of Analog.h with its four curves worked out side by side. The same filter, to the last bits but for its
// curve, which is a shorter one (within .007 of tanh where it matters)
struct FastLadder {
    double s[4] = {}, v[4] = {}, u = 0, leak = 0, lean = 0; Lead fb;
    void into(double ohms, double farads, double sr) { leak = 1 / (4 * ohms * farads * sr); }
    void reset() { for (int i = 0; i < 4; ++i) s[i] = v[i] = 0; u = 0; fb.s = 0; }
    static double over(double x) { const double a = x * x, r = (945 + a * (105 + a)) / (945 + a * (420 + 15 * a)); return a > 20 ? std::min(r, 1 / std::fabs(x)) : r; }
    // Each stage's curve is N / M (Pade's), and it would divide by 1 + g N / M: with the M's cancelled there is one division a stage, two
    // at a time. The four are a straight line in u, so u is solved for at once, and what comes out is only the last of them.
    double run(double x, double g, double k) {
        using simd::d4; const d4 V = { v[0], v[1], v[2], v[3] }, S = { s[0], s[1], s[2], s[3] }, more = { 1, 1, 1, 1 + leak }, w = V * V, ww = w * w;
        const d4 W = g * (945 + 105 * w + ww), M = 945 + 420 * w + 15 * ww, e = 1 / (M * more + W), r = W * e, m = M * e;
        const double c0 = g * over(u), c1 = r[0] * c0, c2 = r[1] * c1, both = r[1] * r[2], c3 = both * c1;
        const double a1 = S[1] + r[0] * S[0], a2 = S[2] + r[1] * a1, a3 = S[3] + r[2] * S[2] + both * a1, K = k * fb.through() * m[3];
        u = (x + lean - k * fb.rest() - K * a3) / (1 + K * c3);
        const d4 A = { S[0], a1, a2, a3 }, C = { c0, c1, c2, c3 }, to = (A + C * u) * m, on = 2 * to - S;
        for (int i = 0; i < 4; ++i) { v[i] = to[i]; s[i] = on[i]; }
        fb.run(v[3]); return v[3];
    }
    bool sane() { for (int i = 0; i < 4; ++i) { if (!(std::fabs(s[i]) < 1e4)) { reset(); return false; } if (std::fabs(s[i]) < 1e-18) s[i] = 0; } if (std::fabs(fb.s) < 1e-18) fb.s = 0; return true; }
};

// A short line of the bucket kind, read anywhere between its samples (a cubic through four of them)
struct Bucket {
    static constexpr int SIZE = 4096; float x[SIZE] = {}; int w = 0;
    void put(float v) { w = (w + 1) & (SIZE - 1); x[w] = std::fabs(v) < 1e-18f ? 0.f : v; }
    float read(double late) const {
        late = std::clamp(late, 1., double(SIZE - 4)); const int i = int(late); const float f = float(late - i), a = x[(w - i + 1) & (SIZE - 1)], b = x[(w - i) & (SIZE - 1)], c = x[(w - i - 1) & (SIZE - 1)], d = x[(w - i - 2) & (SIZE - 1)];
        return b + .5f * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
    }
};

// Two-pole filters side by side, twelve of them: each gives its middle, as loud as what came in at its own pitch
struct Bands {
    static constexpr int N = 12; float s1[N] = {}, s2[N] = {}, a1[N] = {}, a2[N] = {}, k[N] = {};
    void set(int i, double hz, double q, double sr) { const double g = s88m::tan(3.14159265358979 * std::min(.45, hz / sr)), r = 1 / q, d = 1 / (1 + g * (g + r)); a1[i] = float(d); a2[i] = float(g * d); k[i] = float(r); }
    void run(const float* in, float* out) {
        for (int i = 0; i < N; ++i) { const float v3 = in[i] - s2[i], v1 = a1[i] * s1[i] + a2[i] * v3, v2 = s2[i] + a2[i] * s1[i] + (1 - a1[i] - k[i] * a2[i]) * v3; s1[i] = 2 * v1 - s1[i]; s2[i] = 2 * v2 - s2[i]; out[i] = k[i] * v1; }
    }
    void calm() { for (int i = 0; i < N; ++i) { if (!(std::fabs(s1[i]) < 1e4f) || std::fabs(s1[i]) < 1e-18f) s1[i] = 0; if (!(std::fabs(s2[i]) < 1e4f) || std::fabs(s2[i]) < 1e-18f) s2[i] = 0; } }
};

} // namespace analog
} // namespace s88
