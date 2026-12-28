// Nonlinear curves shared by Fuzzlab stages and their level estimates.
#include "Furnace.h"
#include "Shaper.h"
#include "Tempo.h"
#include <algorithm>
#include <cmath>
#include <complex>

namespace s88 {
namespace furnace {
using simd::d4;
using simd::f4;
namespace {
constexpr double TAU = 6.283185307179586;
constexpr int TICK = 16;
inline double u01(double p) { return p < 0 ? 0 : p > 100 ? 1 : p / 100; }
inline double lin(double p, double a, double b) { return a + (b - a) * u01(p); }
inline double lg(double p, double a, double b) { return a * s88m::pow(b / a, u01(p)); }
inline double gain(double db) { return s88m::pow(10.0, db / 20); }
inline double fin(double x) { return x > -16 && x < 16 ? x : x >= 16 ? 16 : x <= -16 ? -16 : 0; } // (a NaN: 0)
// ---- the curves: f, and F its antiderivative. r is how far the ones that are not a gain have gone, 0..1
struct Knee { // x / sqrt(1 + x^2)
    static d4 f(d4 x) { return x / simd::sqrt(1 + x * x); }
    static d4 F(d4 x) { return simd::sqrt(1 + x * x) - 1; }
};
// (Shaper.h's two, their polynomials summed by pairs: a sum in a row is waited on)
struct Soft {
    d4 f(d4 x) const { return curve::Soft::f(x); }
    d4 F(d4 x) const {
        const d4 a = simd::abs(x), m = simd::sel(a < 3.0, a, curve::all(3)), t = m * m * (1 / 9.0), u = t * t, v = u * u;
        const d4 lo = (4.4999661298244 + -5.9954952666429 * t) + (11.864316076479 + -25.134379921759 * t) * u, hi = (49.907188944777 + -82.817366368062 * t) + (105.19867519232 + -95.447780656818 * t) * u;
        return (lo + (hi + ((57.465976467820 + -20.421385628915 * t) + 3.2286775697900 * u) * v) * v) * t + (a - m);
    }
};
struct Tape {
    d4 f(d4 x) const { return curve::Tanh::f(x); }
    d4 F(d4 x) const { const d4 a = simd::abs(x), m = simd::sel(a < 4.97, a, curve::all(4.97)), t = m * m * (1 / (4.97 * 4.97)); return curve::Bend::sum(t) * t + (a - m); }
};
// (up it is held at 1, down at 0.55, and it rests off the middle: even harmonics from the first)
struct Valve {
    static constexpr double AT = 0.25, LOW = 0.55;
    d4 f(d4 x) const { x = x + AT; const d4 s = simd::sel(x > 0.0, curve::all(1), curve::all(1 / LOW)); const d4 u = x * s; return x / simd::sqrt(1 + u * u); }
    d4 F(d4 x) const { x = x + AT; const d4 s = simd::sel(x > 0.0, curve::all(1), curve::all(1 / LOW)); const d4 u = x * s; return (simd::sqrt(1 + u * u) - 1) / (s * s); }
};
struct Diode { d4 f(d4 x) const { return Knee::f(x); } d4 F(d4 x) const { return Knee::F(x); } };
struct Hard { curve::Flat c; d4 f(d4 x) const { return c.f(x); } d4 F(d4 x) const { return c.F(x); } };
struct Fold { d4 f(d4 x) const { return curve::Fold::f(x); } d4 F(d4 x) const { return curve::Fold::F(x); } };
// (the lower half taken away, or turned up)
struct Rect {
    double low = 1;
    d4 f(d4 x) const { const d4 y = Knee::f(x); return simd::sel(x > 0.0, y, low * y); }
    d4 F(d4 x) const { const d4 y = Knee::F(x); return simd::sel(x > 0.0, y, low * y); }
};
// the fifth Chebyshev polynomial between its last two turns: up, over, down and held
struct Poly {
    static constexpr double C = 0.8090169943749475, S = 1 / (5 * C);
    d4 f(d4 x) const { const d4 u = curve::hold(x * S, 1) * C, t = u * u; return u * (5 + t * (16 * t - 20)); }
    d4 F(d4 x) const {
        const d4 a = simd::abs(x * S), m = simd::sel(a < 1.0, a, curve::all(1)), u = m * C, t = u * u;
        return (t * (2.5 + t * (16.0 / 6 * t - 5)) / C - (a - m)) / S; // (held at -1 past its end)
    }
};
// steps of Q, held at 1
struct Bits {
    double q = 0.01;
    d4 f(d4 x) const { return simd::floor(curve::hold(x, 1) / q + 0.5) * q; }
    d4 F(d4 x) const {
        const d4 a = simd::abs(x), m = simd::sel(a < 1.0, a, curve::all(1)), n = simd::floor(m / q + 0.5);
        return q * n * (m - 0.5 * q * n) + std::floor(1 / q + 0.5) * q * (a - m);
    }
};
// a pane in pieces, each lying a little otherwise: straight lines between places thrown once and for all
struct Pane {
    static constexpr int N = 1024;
    static constexpr double WIDE = 4;
    float y[N + 1] = {}; double sum[N + 1] = {};
    Pane() {
        uint32_t r = 0x9E3779B9u;
        auto die = [&] { r = r * 1664525u + 1013904223u; return double(r >> 8) / double(1 << 24); };
        double from = 0, to = 0, low = 0, high = 0; int i = 0, a = 0, b = 0;
        for (; i <= N; ++i) {
            if (i >= b) {
                a = b; from = -WIDE + 2 * WIDE * a / N;
                b = a + 3 + int(die() * die() * 48); to = -WIDE + 2 * WIDE * b / N;
                low = high + (die() - 0.5) * 0.5; // (it breaks: the next begins elsewhere)
                low = from / std::sqrt(1 + from * from) * 0.6 + low * 0.4;
                high = to / std::sqrt(1 + to * to) + (die() - 0.5) * 0.9;
            }
            const double x = -WIDE + 2 * WIDE * i / N;
            y[i] = float(low + (high - low) * (x - from) / (to - from));
        }
        for (i = 0; i < N; ++i) sum[i + 1] = sum[i] + 0.5 * (double(y[i]) + double(y[i + 1])) * (2 * WIDE / N);
    }
    double f(double x) const { const double p = std::clamp((x + WIDE) * (N / (2 * WIDE)), 0.0, double(N)); const int i = std::min(int(p), N - 1); return double(y[i]) + (double(y[i + 1]) - double(y[i])) * (p - i); }
    double F(double x) const {
        const double p = (x + WIDE) * (N / (2 * WIDE)), w = 2 * WIDE / N;
        if (p <= 0) return p * w * double(y[0]);
        if (p >= N) return sum[N] + (p - N) * w * double(y[N]);
        const int i = int(p); const double t = p - i;
        return sum[i] + w * t * (double(y[i]) + 0.5 * t * (double(y[i + 1]) - double(y[i])));
    }
};
const Pane& pane() { static const Pane p; return p; }
struct Glass {
    const Pane* p = nullptr; double r = 0;
    d4 f(d4 x) const { d4 g {}; for (int i = 0; i < 4; ++i) g[i] = p->f(x[i]); return (1 - r) * Knee::f(x) + r * g; }
    d4 F(d4 x) const { d4 g {}; for (int i = 0; i < 4; ++i) g[i] = p->F(x[i]); return (1 - r) * Knee::F(x) + r * g; }
};
// folds in the folds, three times as many and half as high each time
struct Fractal {
    double r = 0;
    d4 f(d4 x) const { d4 y = Knee::f(x), g {}; double k = 3, h = 0.5; for (int i = 0; i < 4; ++i, k *= 3, h *= 0.5) g = g + h * curve::Fold::f(k * x); return y + r * g; }
    d4 F(d4 x) const { d4 y = Knee::F(x), g {}; double k = 3, h = 0.5; for (int i = 0; i < 4; ++i, k *= 3, h *= 0.5) g = g + (h / k) * curve::Fold::F(k * x); return y + r * g; }
};
// the last clip: as it is to 0.7, never over 0.95
struct Safe {
    static constexpr double AT = 0.7, ROOM = 0.25;
    static d4 f(d4 x) { const d4 a = simd::abs(x), y = AT + ROOM * Knee::f((a - AT) / ROOM); return simd::sel(a < AT, x, simd::sel(x > 0.0, y, -y)); }
    static d4 F(d4 x) { const d4 a = simd::abs(x), o = a - AT; return simd::sel(a < AT, 0.5 * a * a, 0.5 * AT * AT + AT * o + ROOM * ROOM * Knee::F(o / ROOM)); }
};

// what an amount is to each curve: a gain into it, and how far it has gone
struct Set { int curve = SOFT; double g = 1, r = 0, noise = 0; };
Set setOf(int curve, double db) {
    Set s; s.curve = curve;
    const double far = std::clamp(db / 48, 0.0, 1.5), full = std::min(1.0, db / 18);
    switch (curve) {
    case HALF: s.g = gain(db); s.r = full; break;
    case FULL: s.g = gain(db); s.r = full; break;
    case BITS: s.g = gain(db * 0.4); s.r = s88m::exp2(-9 + 8.5 * std::min(1.0, far)); break; // (the step: ten bits to one and a half)
    case NOISE: s.g = gain(db * 0.5); s.noise = far * 1.2; break;
    case GLASS: case FRACTAL: s.g = gain(db * 0.7); s.r = std::min(1.0, db / 30); break;
    default: s.g = gain(db);
    }
    return s;
}
// GO with the curve a set names
template <class G> inline auto with(const Set& s, const G& go) {
    switch (s.curve) {
    case TAPE: return go(Tape());
    case VALVE: return go(Valve());
    case DIODE: return go(Diode());
    case HARD: return go(Hard());
    case FOLD: return go(Fold());
    case HALF: { Rect c; c.low = 1 - s.r; return go(c); }
    case FULL: { Rect c; c.low = 1 - 2 * s.r; return go(c); }
    case POLY: return go(Poly());
    case BITS: { Bits c; c.q = s.r; return go(c); }
    case GLASS: { Glass c; c.p = &pane(); c.r = s.r; return go(c); }
    case FRACTAL: { Fractal c; c.r = s.r; return go(c); }
    default: return go(Soft()); // (and under the noise)
    }
}
constexpr double LEANS = 0.8; // how far off the middle a full lean stands
inline d4 still(const Set& s, d4 x) { return with(s, [&](const auto& c) { return c.f(x); }); }

// where a lean stands. Not on the edge between two crushed steps: there the smallest sound is a whole step, and a loop never ends
double leanOf(const Set& s, double lean) {
    double b = lean * LEANS;
    if (s.curve == BITS) { const double n = std::floor(b / s.r + 0.5); b = n * s.r + std::clamp(b - n * s.r, -0.25 * s.r, 0.25 * s.r); }
    return b;
}
} // namespace
// Average the curve over each step, using the same definitions as Furnace.
void bendSteps(simd::f4* v,int times,double* previous,int curve,double amount,double lean) {
    const auto s=setOf(curve,amount);
    const double b=leanOf(s,lean);
    with(s,[&](const auto& c) {
        const double rest=c.f(curve::all(b))[0];
        for (int i=0;i<times;i+=2) {
            // Store input, not the biased operating point. Silence after
            // reset must not integrate a fictitious step from zero to b.
            const d4 raw=simd::tod(simd::f4{v[i][0],v[i][1],v[i+1][0],v[i+1][1]});
            const d4 x=raw*s.g+b;
            const d4 prev{previous[0]*s.g+b,previous[1]*s.g+b,x[0],x[1]}, step=x-prev;
            const auto far=simd::abs(step)>1e-3;
            const auto f=c.F(x);
            const auto fp=c.F(prev);
            const auto avg=(f-fp)/simd::sel(far,step,curve::all(1));
            const auto y=simd::tof((simd::all(far)?avg:simd::sel(far,avg,c.f(.5*(x+prev))))-rest);
            previous[0]=raw[2]; previous[1]=raw[3];
            v[i][0]=y[0]; v[i][1]=y[1]; v[i+1][0]=y[2]; v[i+1][1]=y[3];
        }
        return 0;
    });
}
double nearBend(Near& memory, int curve, double amount, double lean, double x) {
    const Set s = setOf(curve, amount);
    const double b = leanOf(s, lean);
    return with(s, [&](const auto& c) {
        return memory.run(c, x*s.g+b) - c.f(s88::curve::all(b))[0];
    });
}
double shape(int curve, double db, double lean, double x) {
    const Set s = setOf(curve, db); const double b = leanOf(s, lean);
    return still(s, s88::curve::all(x * s.g + b))[0] - still(s, s88::curve::all(b))[0];
}
} // namespace furnace
} // namespace s88
