// FURNACE (docs/FURNACE.md). A sample goes: the loop's return joins the input; the bands are split; up to four times the rate;
// drive and tilt; the stages; the tilt undone; the last gain and the clip; down. All of it happens between one Over4 up and one
// down, so it is as late whatever is on, and the dry goes through the same two filters beside it.
//
//   a stage    filter, curve, filter: one of the two is off. The curve is the mean over each step, from its antiderivative
//              (Shaper.h), whichever it is: the crushed bits, the glass and the fractal have one too. The noise has none
//   even       what the curve does to loudness is worked out from how loud music is how often (LOUD, measured on 29 tracks and mixes of five songs), not
//              from the sound as it plays: so nothing pumps, and a song exports the same
//   the loop   the sum before its compressor, late, through its band. It is divided by what the stages give a quiet sound, so
//              100 % is where it begins to howl whatever the amount is. HOLD is a limiter on what comes back, and a clamp follows
//              it: what enters the stages is bounded, every curve and filter is stable, so nothing can run away. Neither has
//              a memory that can stay shut: it cannot go silent for good
//   a step     of a list or a switch: 3 ms to the dry, the change, 6 ms back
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
// the most that a curve makes of any sound, out for in, about where it rests: 1 for a line. A loop that takes this off cannot grow
double most(const Set& s, double b) {
    if (s.curve == BITS) { const double off = std::fabs(b - std::floor(b / s.r + 0.5) * s.r); return 1 / (0.5 - off / s.r); }
    const d4 rest = still(s, curve::all(b)); double top = 0;
    auto at = [&](d4 x) { const d4 y = simd::abs((still(s, b + x) - rest) / x); for (int i = 0; i < 4; ++i) top = std::max(top, y[i]); };
    for (int k = 0; k < 12; ++k) { const double x = 4 * std::ldexp(1.0, -k); at(d4 { x, -x, 0.7 * x, -0.7 * x }); }
    if (s.curve == GLASS) { // (its breaks are as thin as its places)
        constexpr double w = 2 * Pane::WIDE / Pane::N; const double n = std::floor(b / w), f = b - n * w;
        for (int k = 0; k < 40; k += 2) { const double u = w - f + 1e-6 + k * w, d = f + 1e-6 + k * w; at(d4 { u, u + w, -d, -d - w }); }
    }
    return top * (s.noise > 0 ? std::sqrt(1 + 1.2 * s.noise * s.noise) : 1);
}

// a value on its way in a straight line to the next tick
struct Way {
    double v = 0, d = 0, end = 0;
    void to(double x) { v = end; end = x; d = (x - v) / TICK; }
    void at(double x) { v = end = x; d = 0; }
    double next() { return v += d; }
};

struct Tilt { // (g s + w) / (s + g w): g up, 1 / g down, 1 at the pivot; its inverse is itself with 1 / g
    f4 s {};
    f4 run(f4 x, f4 b0, f4 b1, f4 a1) { const f4 y = b0 * x + s; s = b1 * x - a1 * y; return y; }
};
struct TiltAt {
    f4 b0 {}, b1 {}, a1 {}, end[3] {}, by[3] {};
    void to(double g, double w, bool four, bool now, double steps) { // (w: tan of half the pivot's step; the dry lanes are left as they are unless FOUR)
        const double k = 1 / (1 + g * w), x0 = (g + w) * k, x1 = (w - g) * k, y1 = (g * w - 1) * k;
        const f4 one { 1, 1, 1, 1 }, z {};
        auto all = [&](double v, f4 rest) { const float f = float(v); return four ? f4 { f, f, f, f } : f4 { f, f, rest[2], rest[3] }; };
        if (!now) { b0 = end[0]; b1 = end[1]; a1 = end[2]; }
        end[0] = all(x0, one); end[1] = all(x1, z); end[2] = all(y1, z);
        if (now) stop();
        const float k1 = float(1 / steps); by[0] = (end[0] - b0) * k1; by[1] = (end[1] - b1) * k1; by[2] = (end[2] - a1) * k1;
    }
    void stop() { b0 = end[0]; b1 = end[1]; a1 = end[2]; by[0] = by[1] = by[2] = f4 {}; }
    void next() { b0 = b0 + by[0]; b1 = b1 + by[1]; a1 = a1 + by[2]; }
};

// ---- a stage
struct Stage {
    // as it stands (its lists), and where its numbers are going
    int curve = SOFT, filter = NONE, after = 0;
    Set set; double stood = 0; // (where its lean was a sample ago)
    Way g, b, bent, rest, out, noise, tan, damp, m0, m1, m2, time, ring;
    bool turning = false;
    // what it remembers
    d4 last {}, Fb {}; bool known = false;
    double dc[2] = {}, ic1[2] = {}, ic2[2] = {}, pre[2] = {}, post[2] = {}, a1 = 1, a2 = 0, a3 = 0;
    double env = 0, hiss[2] = {}, was_ = 0, hold[2] = {}, phase = 1, period = 1, lp[2] = {};
    d4 s1[4] = {}, s2[4] = {}, was[4] = {}; // (SMEAR: four allpasses of a channel at a time, each on the one before it a step ago)
    std::vector<float> line; int mask = 0, w = 0, filled = 0;
    uint32_t dice = 1;
    float lo = 0, hi = 0, olo = 0, ohi = 0; // (what its picture shows)
    void prepare(double fast) { int n = 256; while (n < int(fast / 30) + 8) n *= 2; line.assign(size_t(2 * n), 0.f); mask = n - 1; }
    void calm() {
        last = Fb = d4 {}; known = false;
        for (int c = 0; c < 2; ++c) dc[c] = ic1[c] = ic2[c] = pre[c] = post[c] = hold[c] = lp[c] = 0;
        for (int i = 0; i < 4; ++i) s1[i] = s2[i] = was[i] = d4 {};
        env = hiss[0] = hiss[1] = 0; was_ = 0; phase = period = 1; w = filled = 0; dice = 0x5338u;
        last = curve::all(b.v); stood = b.v;
    }
    // a frame of x[0..times): left and right by turns, two steps in a d4
    void filtered(d4* x, int times) {
        const double t = tan.next(), k = damp.next();
        if (filter <= MORPHING) {
            const double n0 = m0.next(), n1 = m1.next(), n2 = m2.next();
            if (turning) { a1 = 1 / (1 + t * (t + k)); a2 = t * a1; a3 = t * a2; }
            for (int i = 0; i < times; ++i) for (int c = 0; c < 2; ++c) {
                const int at = 2 * (i & 1) + c;
                const double v0 = x[i >> 1][at], v3 = v0 - ic2[c], v1 = a1 * ic1[c] + a2 * v3, v2 = ic2[c] + a2 * ic1[c] + a3 * v3;
                ic1[c] = 2 * v1 - ic1[c]; ic2[c] = 2 * v2 - ic2[c];
                x[i >> 1][at] = n0 * v0 + n1 * v1 + n2 * v2;
            }
            return;
        }
        if (filter == COMB) {
            const double to = time.next(), fb = ring.next(), soft = m0.next(), from = was_ > 0 ? was_ : to;
            was_ = to;
            for (int i = 0; i < times; ++i) {
                const double D = from + (to - from) * (i + 1) / times; const int n = int(D); const double f = D - n; // (its length moves at every step)
                const bool there = filled > n + 2;
                for (int c = 0; c < 2; ++c) {
                    const int at = 2 * (i & 1) + c;
                    double y = 0;
                    if (there) { const double p = double(line[size_t(((w - n) & mask) * 2 + c)]), q = double(line[size_t(((w - n - 1) & mask) * 2 + c)]); y = (p + (q - p) * f) * std::min(1.0, (filled - n - 2) / 512.0); }
                    lp[c] += (y - lp[c]) * soft;
                    const double z = x[i >> 1][at] + fb * lp[c];
                    line[size_t(w * 2 + c)] = float(z);
                    x[i >> 1][at] = z * (1 - 0.7 * fb);
                }
                w = (w + 1) & mask; filled += filled <= mask;
            }
            return;
        }
        if (filter == RATE) {
            const double step = 1 / time.next(), uneven = ring.next();
            for (int i = 0; i < times; ++i) {
                if ((phase += step) >= period) {
                    phase -= period; if (phase >= period) phase = 0;
                    dice = dice * 1664525u + 1013904223u;
                    period = 1 + uneven * (double(dice >> 8) / double(1 << 23) - 1);
                    for (int c = 0; c < 2; ++c) hold[c] = x[i >> 1][2 * (i & 1) + c];
                }
                for (int c = 0; c < 2; ++c) x[i >> 1][2 * (i & 1) + c] = hold[c];
            }
            return;
        }
        if (turning) { a1 = 1 / (1 + t * (t + k)); a2 = t * a1; a3 = t * a2; }
        for (int i = 0; i < times; ++i) for (int c = 0; c < 2; ++c) {
            const int at = 2 * (i & 1) + c;
            double v = x[i >> 1][at];
            for (int h = 0; h < 2; ++h) {
                const int j = 2 * c + h;
                const d4 in { v, was[j][0], was[j][1], was[j][2] }, v3 = in - s2[j], v1 = a1 * s1[j] + a2 * v3, v2 = s2[j] + a2 * s1[j] + a3 * v3;
                s1[j] = 2 * v1 - s1[j]; s2[j] = 2 * v2 - s2[j];
                was[j] = in - 2 * k * v1;
                v = was[j][3];
            }
            x[i >> 1][at] = v;
        }
    }
    template <class C> void bend(const C& c, d4* x, int times, double gn, double bn) {
        const bool fresh = turning;
        if (fresh) known = false;
        for (int i = 0; i < times / 2; ++i) {
            const d4 v = x[i] * gn + bn, y { last[0], last[1], v[0], v[1] }, step = v - y, mid = 0.5 * (v + y);
            const auto far = simd::abs(step) > 1e-3;
            d4 mean;
            if (simd::any(far)) {
                if (!known) Fb = c.F(last);
                const d4 Fv = c.F(v), Fy { Fb[0], Fb[1], Fv[0], Fv[1] };
                mean = simd::all(far) ? (Fv - Fy) / step : simd::sel(far, (Fv - Fy) / simd::sel(far, step, curve::all(1)), c.f(mid));
                Fb = d4 { Fv[2], Fv[3], 0, 0 }; known = true;
            } else { mean = c.f(mid); known = false; }
            last = d4 { v[2], v[3], 0, 0 };
            x[i] = mean;
        }
    }
    void run(d4* x, int times, double emph, double follow, double fade) {
        if (filter != NONE && !after) filtered(x, times);
        const float a = float(x[0][0]);
        lo = std::min(lo, a); hi = std::max(hi, a);
        const double gn = g.next(), bn = b.next(); set.r = bent.next();
        double rn = rest.end, r0 = rn; // (what silence would come out as: taken from it, at the first step on its way there)
        if (turning) with(set, [&](const auto& q) {
            rn = q.f(curve::all(bn))[0]; const double step = bn - stood;
            r0 = std::fabs(step) > 1e-3 ? (q.F(curve::all(bn))[0] - q.F(curve::all(stood))[0]) / step : q.f(curve::all(0.5 * (bn + stood)))[0];
            return 0;
        });
        stood = bn;
        const double on = out.next(), nn = noise.next();
        if (curve == TAPE) { // (the top is lifted into it and let down again: it gives way first)
            for (int i = 0; i < times; ++i) for (int c = 0; c < 2; ++c) { const int at = 2 * (i & 1) + c; const double v = x[i >> 1][at]; pre[c] += (v - pre[c]) * emph; x[i >> 1][at] = 2 * v - pre[c]; }
        }
        with(set, [&](const auto& c) { bend(c, x, times, gn, bn); return 0; });
        if (curve == TAPE) { // (y + p) / 2 = the inverse, where p is the same low-pass of what comes out
            for (int i = 0; i < times; ++i) for (int c = 0; c < 2; ++c) { const int at = 2 * (i & 1) + c; const double at0 = i ? rn : r0, y = (x[i >> 1][at] - at0 + (1 - emph) * post[c]) / (2 - emph); post[c] += (y - post[c]) * emph; x[i >> 1][at] = y + at0; }
        }
        if (curve == NOISE) {
            const double level = std::max(std::fabs(x[0][0] - rn), std::fabs(x[0][1] - rn));
            env += (level - env) * (level > env ? follow : fade);
            for (int i = 0; i < times; ++i) {
                for (int c = 0; c < 2; ++c) { // (each side its own: wide, and there in mono)
                    dice = dice * 1664525u + 1013904223u;
                    hiss[c] += (double(int32_t(dice)) / 2147483648.0 - hiss[c]) * 0.4;
                    x[i >> 1][2 * (i & 1) + c] += nn * env * hiss[c] * 1.5;
                }
            }
        }
        // the constant a leaning curve makes, out: under 5 Hz
        const int h = times / 2;
        const d4 sum = h == 2 ? x[0] + x[1] : x[0];
        for (int c = 0; c < 2; ++c) dc[c] += ((sum[c] + sum[c + 2] - r0 + rn) / times - rn - dc[c]) * fall;
        const d4 off { rn + dc[0], rn + dc[1], rn + dc[0], rn + dc[1] };
        x[0] = x[0] - d4 { r0 - rn, r0 - rn, 0, 0 };
        for (int i = 0; i < h; ++i) x[i] = (x[i] - off) * on;
        if (filter != NONE && after) filtered(x, times);
        const float o = float(x[0][0]);
        olo = std::min(olo, o); ohi = std::max(ohi, o);
    }
    double fall = 6.5e-4, rings = 1; // (and how much its filter can lift a tone)
};

struct One {
    // how far it turns a tone, radians: what is under A, or what is over it
    static double turn(double cut, double hz, double sr, bool high) {
        const double k = 1 - s88m::exp(-TAU * std::min(cut, sr * 0.45) / sr), w = TAU * hz / sr, re = 1 - (1 - k) * s88m::cos(w), im = (1 - k) * s88m::sin(w), n = k / (re * re + im * im);
        return high ? s88m::atan2(n * im, 1 - n * re) : s88m::atan2(-n * im, n * re);
    }
    double a = 0; double s[2] = {}; double low(double x, int c) { return s[c] += (x - s[c]) * a; } void set(double hz, double sr) { a = 1 - s88m::exp(-TAU * std::min(hz, sr * 0.45) / sr); } };
// two crossovers of the fourth order (Linkwitz and Riley), and beside them the allpass that each adds up to: for what misses
// one of them, and for the dry. Four at a time
struct Split {
    static constexpr double K = 1.4142135623730951;
    struct At { double g = 0, a1 = 1, a2 = 0, a3 = 0; void set(double hz, double sr) { g = s88m::tan(TAU / 2 * std::min(hz, sr * 0.45) / sr); a1 = 1 / (1 + g * (g + K)); a2 = g * a1; a3 = g * a2; } } low, high;
    d4 s[5][2] = {};
    struct Out { d4 v1, v2; };
    Out pole(d4 x, const At& a, int n) { d4* q = s[n]; const d4 v3 = x - q[1], v1 = a.a1 * q[0] + a.a2 * v3, v2 = q[1] + a.a2 * q[0] + a.a3 * v3; q[0] = 2 * v1 - q[0]; q[1] = 2 * v2 - q[1]; return { v1, v2 }; }
    void calm() { for (auto& a : s) a[0] = a[1] = d4 {}; }
    // left and right in, and dry; the lows with the dry, the mids with the highs
    void run(const double* in, const double* dry, f4& a, f4& b) {
        const d4 x { in[0], in[1], dry[0], dry[1] }; Out o = pole(x, low, 0); const d4 h = x - K * o.v1 - o.v2, all = x - 2 * K * o.v1;
        const d4 y { o.v2[0], o.v2[1], h[0], h[1] }; o = pole(y, low, 1); const d4 z = y - K * o.v1 - o.v2; // (the low twice low, the rest twice high)
        const d4 u { z[2], z[3], o.v2[0], o.v2[1] }, e { all[2], all[3], 0, 0 };
        o = pole(u, high, 2); const d4 g = u - K * o.v1 - o.v2, l = u - 2 * K * o.v1, t { o.v2[0], o.v2[1], g[0], g[1] };
        o = pole(t, high, 3); const d4 r = t - K * o.v1 - o.v2; const Out d = pole(e, high, 4); const d4 q = e - 2 * K * d.v1;
        a = f4 { float(l[2]), float(l[3]), float(q[0]), float(q[1]) }; b = f4 { float(o.v2[0]), float(o.v2[1]), float(r[2]), float(r[3]) };
    }
};

// the lists as they stand
struct Lists {
    int join = -1, order = 0, clock = 0; int on[3] = {}, curve[3] = {}, filter[3] = {}, after[3] = {};
    bool operator==(const Lists& o) const {
        if (join != o.join || order != o.order || clock != o.clock) return false;
        for (int i = 0; i < 3; ++i) if (on[i] != o.on[i] || curve[i] != o.curve[i] || filter[i] != o.filter[i] || after[i] != o.after[i]) return false;
        return true;
    }
};
constexpr int ORDERS[6][3] = { { 0, 1, 2 }, { 0, 2, 1 }, { 1, 0, 2 }, { 1, 2, 0 }, { 2, 0, 1 }, { 2, 1, 0 } };
constexpr int PLACES[JOINS] = { 1, 3, 3, 3, 2, 2, 2 };
Lists listsOf(const float* p) {
    Lists l;
    l.join = choice(p[JOIN], JOINS); l.order = choice(p[ORDER], 6); l.clock = choice(p[CLOCK], 4);
    for (int i = 0; i < 3; ++i) {
        const float* s = p + STAGES + i * EACH;
        l.on[i] = s[ON] >= 50; l.curve[i] = choice(s[CURVE], CURVES); l.filter[i] = choice(s[FILTER], FILTERS); l.after[i] = s[WHERE] >= 50;
    }
    return l;
}
// what of them is heard: a stage that does not sound, and the order of those behind it, may change without a sound
Lists heardOf(Lists l) {
    int who[3]; std::copy_n(ORDERS[l.order], 3, who); const int n = PLACES[l.join];
    for (int o = 0; o < 6; ++o) if (std::equal(who, who + n, ORDERS[o])) { l.order = o; break; }
    for (int i = 0; i < 3; ++i) { l.on[i] = l.on[i] && std::find(who, who + n, i) != who + n; if (!l.on[i]) l.curve[i] = l.filter[i] = l.after[i] = 0; }
    return l;
}
constexpr double BEATS[14] = { 1.0 / 12, 1.0 / 8, 3.0 / 16, 1.0 / 6, 0.25, 0.375, 1.0 / 3, 0.5, 0.75, 2.0 / 3, 1, 1.5, 4.0 / 3, 2 };
constexpr double LONGEST = 1.2;

class Furnace final : public fxl::Fx {
public:
    void prepare(double rate) override {
        sr = rate; up.prepare(sr); side.prepare(sr); times = up.times; fast = sr * times;
        for (auto& s : st) { s.prepare(fast); s.fall = 1 - s88m::exp(-TAU * 5 / sr); }
        int n = 256; while (n < int(LONGEST * sr) + 16) n *= 2;
        line.assign(size_t(2 * n), 0.f); mask = n - 1;
        easy = 1 - s88m::exp(-TICK / (0.004 * sr));
        emph = 1 - s88m::exp(-TAU * 3500 / fast);
        noiseUp = 1 - s88m::exp(-1 / (0.002 * sr)); noiseDown = 1 - s88m::exp(-1 / (0.03 * sr));
        pane();
        reset();
    }
    void reset() override { met = false; calm(); }
    const float* lateDry(int c) const override { return dry[c]; }
    int meters(float* d) const override { std::copy_n(said, METERS, d); return METERS; }
    bool waiting() const override { return !asleep; }

    // (the host gives 256 at most, InsertProc; more is taken in pieces, though the dry is then the last piece's alone)
    void process(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        FxCtx part = c;
        for (int i = 0; i < n; i += 256) { part.side = c.side ? c.side + i : nullptr; piece(p, xl + i, xr + i, yl + i, yr + i, std::min(256, n - i), part); }
    }
    void piece(const float* p, float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) {
        const Lists want = heardOf(listsOf(p));
        if (!met) { now = want; for (int q = 0; q < COUNT; ++q) sm[q] = set(p, q); met = true; tick = 0; fresh = true; swap = 1; }
        float in = 0;
        for (int i = 0; i < n; ++i) in = std::max(in, std::max(std::fabs(xl[i]), std::fabs(xr[i])));
        if (!(in <= 1e-7f)) quiet = 0;
        if (asleep) {
            if (quiet > 0) {
                for (int i = 0; i < n; ++i) { dry[0][i] = float(fin(double(xl[i]))); dry[1][i] = float(fin(double(xr[i]))); yl[i] = yr[i] = 0; }
                std::fill_n(said, METERS, 0.f); said[13] = 1; now = want; fresh = true;
                for (int q = 0; q < COUNT; ++q) sm[q] = set(p, q);
                return;
            }
            asleep = false; fresh = true; tick = 0;
        }
        float most = 0;
        const double down = 1 / (0.003 * sr), back = 1 / (0.006 * sr);
        for (int i = 0; i < n; ++i) {
            if (!(want == now)) {
                swap -= down;
                if (swap <= 0) { change(want); swap = 0; fresh = true; tick = 0; }
            } else if (swap < 1) swap = std::min(1.0, swap + back);
            if (tick-- <= 0) { tick = TICK - 1; settle(p, c); }
            const double x[2] = { fin(double(xl[i])), fin(double(xr[i])) };
            double e[2], d[2];
            const double key = c.side ? fin(double(c.side[i])) : 0.5 * (x[0] + x[1]), loud = c.side ? std::fabs(key) : std::max(std::fabs(x[0]), std::fabs(x[1]));
            sample(x, e, d, key, loud, c.side != nullptr);
            for (int k = 0; k < 2; ++k) dry[k][i] = float(d[k]);
            yl[i] = float(d[0] + (e[0] - d[0]) * swap); yr[i] = float(d[1] + (e[1] - d[1]) * swap);
            most = std::max(most, std::max(std::fabs(yl[i]), std::fabs(yr[i])));
            if (!std::isfinite(yl[i]) || !std::isfinite(yr[i])) { calm(); fresh = true; tick = 0; yl[i] = dry[0][i] = float(x[0]); yr[i] = dry[1][i] = float(x[1]); most = 1; }
        }
        up.flush(); side.flush();
        say(most, n);
        // (nothing in, nothing out, and nothing on its way round: it stops)
        quiet = in <= 1e-7f && most < 2e-7f ? quiet + n : 0;
        if (quiet > int((LONGEST + 0.1) * sr)) { calm(); asleep = true; quiet = 1; }
    }

private:
    static double set(const float* p, int q) { return std::isfinite(p[q]) ? double(p[q]) : double(unset(q)); }
    double sr = 48000, fast = 192000; int times = 4;
    Over4 up, side; Stage st[3]; Split split;
    std::vector<float> line; int mask = 0, w = 0, filled = 0;
    float dry[2][256] = {}, said[METERS] = {};
    double sm[COUNT] = {}, easy = 1, emph = 0, noiseUp = 0, noiseDown = 0, swap = 1;
    Lists now; bool met = false, fresh = true, asleep = false, moving = false; int tick = 0, quiet = 0;
    int seat[3] = { 0, 1, 2 }, seats = 1; // (who stands where, and how many places the join has)
    bool on[3] = {};
    // on their way
    Way drive, weight[3], feed, flip, under, last, clip, holdAt, lines[2];
    TiltAt tiltA, tiltB, tiltU; Tilt tA, tB, tU;
    bool tilted = false, undone = false, looped = false;
    // the loop
    double head = 100, other = 100, cross = 1, crossBy = 0.001, glide = 0.001, wantD = 100;
    One loopLow, loopHigh; One soonLow, soonHigh; double heldEnv = 0, holding = 1, gate = 0, gateEnv = 0, gateUp = 0.01, gateDown = 0.001, gateFall = 0.001, holdFall = 0.001;
    double small[3] = { 1, 1, 1 }, tiltG = 1, tiltW = 1, tiltBack = 1; // (what each stage can make of a sound; the tilts)
    double floorAt = 0; bool hush = false; float loopPeak = 0;
    // the follower
    One earLow, earHigh; double ear = 0, earUp = 0.01, earDown = 0.001, heard = 0; bool listens = false;
    // the end
    One keyLow; double thr = 0, ratio = 1, atk = 0, rel = 0, gr = 0, pk = 0, ms = 0, pkFall = 0, msK = 0, before[2] = {}; bool squeezes = false; float grMost = 0;
    d4 clipLast {}; f4 behind[8] = {}; int spot = 0; // (the dry's last steps: it waits as many as the wet's means take)
    Way lift[2], waits[5]; d4 past[3] = {}, half[3] = {}; // (the top that the means will take, given first; a band that is off is late too)

    void calm() {
        up.reset(); side.reset();
        for (auto& s : st) s.calm();
        split.calm(); past[0] = past[1] = past[2] = half[0] = half[1] = half[2] = d4 {};
        w = filled = 0; tA = tB = tU = Tilt();
        for (auto* q : { &loopLow, &loopHigh, &soonLow, &soonHigh, &earLow, &earHigh, &keyLow }) q->s[0] = q->s[1] = 0;
        heldEnv = gate = gateEnv = ear = heard = gr = pk = ms = 0; before[0] = before[1] = 0; cross = holding = 1;
        clipLast = d4 {}; for (auto& q : behind) q = f4 {}; quiet = 0; asleep = false;
        for (float& v : said) v = 0;
    }
    void change(const Lists& to) {
        for (int i = 0; i < 3; ++i) if (to.join != now.join || to.on[i] != now.on[i] || to.curve[i] != now.curve[i] || to.filter[i] != now.filter[i] || to.after[i] != now.after[i]) { st[i].calm(); }
        if (to.join != now.join) split.calm();
        half[0] = half[1] = half[2] = d4 {};
        now = to;
    }
    // every sixteen samples: the settings on their way, and what follows from them
    void settle(const float* p, const FxCtx& c) {
        bool moved = fresh, hand = fresh; // (by a hand or a lane, or by the ear alone)
        for (int q = 0; q < COUNT; ++q) {
            const double goal = set(p, q), d = goal - sm[q];
            if (std::fabs(d) < 1e-9) continue;
            moved = hand = true;
            sm[q] = fresh || std::fabs(d) < 0.002 ? goal : sm[q] + d * easy;
        }
        const double* v = sm;
        listens = std::fabs(v[MOVEAMOUNT] - 50) > 0.05 || std::fabs(v[MOVEFILTER] - 50) > 0.05;
        const double h = listens ? std::clamp(1 + s88m::log10(ear + 1e-9) * 0.5, 0.0, 1.0) : 0; // (-40 dBFS nothing, 0 all of it)
        if (std::fabs(h - heard) > 1e-4) { heard = h; moved = true; } // (it is gone to in a line, sixteen samples long)
        const double tune = now.clock < 2 ? 0 : noteOf(v, c); const bool other_ = moved || tune != tuned || c.bpm != tempo; tuned = tune; tempo = c.bpm;
        if (!moved) { if (moving) { moving = false; arrive(); } if (other_) time(v, c); empty(); return; }
        arrive(); moving = true;
        auto go = [&](Way& a, double x) { if (fresh) a.at(x); else a.to(x); };
        const double even = u01(v[EVEN]), D0 = gain(lin(v[DRIVE], -12, 36)), more = heard * lin(v[MOVEAMOUNT], -24, 24), oct = heard * lin(v[MOVEFILTER], -4, 4);
        go(drive, D0);
        // who stands where
        seats = PLACES[now.join]; int many = 0;
        for (int i = 0; i < 3; ++i) { seat[i] = ORDERS[now.order][i]; on[i] = i < seats && now.on[seat[i]]; many += on[i]; }
        // the stages, each with what is expected to reach it
        double loudest = 1, chain = 1, pts[16]; const double usual = now.join == BANDS ? 0.55 : 1;
        for (int k = 0; k < 16; ++k) pts[k] = LOUD[k] * USUAL * usual;
        double from[16], to[16]; for (int k = 0; k < 16; ++k) { from[k] = pts[k]; to[k] = -pts[k]; }
        for (double& k : small) k = 1;
        bool first = true;
        for (int i = 0; i < seats; ++i) {
            if (!on[i]) continue;
            Stage& s = st[seat[i]]; const double* q = v + STAGES + seat[i] * EACH;
            const bool row = now.join == ROW, back = (now.join == ROUND || now.join == LATE) && i == 1;
            if (!row || first) for (int k = 0; k < 16; ++k) { const double sideways = now.join == MIDSIDE && i == 1 ? 0.35 : 1; from[k] = pts[k] * sideways; to[k] = -from[k]; }
            const double driven = (row && !first) || back ? 1 : D0;
            small[i] = stage(s, q, seat[i], more, oct, even, driven, from, to, go);
            first = false;
            chain *= small[i]; loudest = std::max(loudest, small[i]);
        }
        const double b = lin(v[BALANCE], -1, 1); double widest = 1;
        for (int i = 0; i < 3; ++i) {
            double g = 1;
            if (now.join == SIDE) { g = on[i] ? (1 - std::fabs(b)) / std::max(1, many) : 0; if (many) { int end = -1; for (int k = 0; k < 3; ++k) if (on[k] && (end < 0 || b > 0)) end = k; if (i == end) g += std::fabs(b); } }
            else if (now.join == BANDS) { g = gain(12 * b * (i - 1)); widest = std::max(widest, g * small[i]); }
            else if (now.join == MIDSIDE) g = gain(i == 0 ? -12 * std::max(0.0, b) : i == 1 ? 12 * std::min(0.0, b) : 0);
            else if (now.join == LATE) g = i == 0 ? std::min(1.0, 1 - b) : std::min(1.0, 1 + b);
            go(weight[i], g);
        }
        // with no stage the drive is only a level
        const bool bare = many == 0 || (now.join == BANDS && many < 3) || (now.join == MIDSIDE && many < 2) || (now.join == ROUND && !on[0]) || (now.join == LATE && !on[0]);
        for (int k = 0; k < 2; ++k) go(lines[k], bare ? s88m::pow(D0, -even) : 1);
        // the tilt, and what it gives the loop
        const double tg = gain(lin(v[TONE], -12, 12)), un = u01(v[UNDO]), wp = s88m::tan(TAU / 2 * std::min(lg(v[PIVOT], 100, 5000), fast * 0.2) / fast);
        tiltG = tg; tiltW = wp; tiltBack = s88m::pow(tg, -un);
        tilted = std::fabs(v[TONE] - 50) > 0.01; undone = tilted && un > 0.001;
        tiltA.to(tg, wp, false, fresh, TICK); tiltB.to(tg, wp, true, fresh, TICK); tiltU.to(tiltBack, wp, true, fresh, TICK);
        // (round the stages it is the two tilts, one of which may undo the other; what comes back in Feedback meets the second alone, an echo neither)
        const double tilts = now.join == LATE ? 1 : s88m::pow(std::max(tg, 1 / tg), now.join == ROUND ? un : 1 - un);
        if (!tilted) tA = tB = Tilt();
        if (!undone) tU = Tilt();
        // the loop
        const double round = now.join == ROW || now.join == ROUND ? chain : now.join == LATE ? small[1] : now.join == BANDS ? widest : loudest;
        const double fd = lin(v[FEED], 0, 1.5);
        looped = fd > 1e-6 || now.join == LATE;
        go(feed, fd); go(under, 1 / std::max(1.0, 1.01 * round * tilts * (now.join == LATE ? 1 : D0)));
        go(flip, 1 - 2 * u01(v[FLIP])); go(holdAt, now.join == LATE && on[1] ? held(st[seat[1]], gain(lin(v[HOLD], -36, 0)), std::min(1.0, 1 + b) * (undone ? std::max(tiltBack, 1 / tiltBack) : 1)) : gain(lin(v[HOLD], -36, 0)));
        hush = v[HUSH] >= 50; floorAt = gain(lin(v[FLOOR], -70, -20));
        gateUp = 1 - s88m::exp(-1 / (0.002 * sr)); gateDown = 1 - s88m::exp(-1 / (lg(v[DIE], 0.02, 2) * sr)); gateFall = s88m::exp(-1 / (0.03 * sr)); holdFall = s88m::exp(-1 / (0.08 * sr));
        if (!hand) { time(v, c); empty(); return; }
        // the ear
        earUp = 1 - s88m::exp(-1 / (lg(v[EARATTACK], 0.0002, 0.2) * sr)); earDown = 1 - s88m::exp(-1 / (lg(v[EARRELEASE], 0.01, 2) * sr));
        earLow.set(lg(v[EARLOW], 20, 2000), sr); earHigh.set(lg(v[EARHIGH], 200, 18000), sr);
        // the end
        thr = lin(v[THRESHOLD], -48, 0); ratio = lg(v[RATIO], 1, 20); squeezes = ratio > 1.005;
        atk = s88m::exp(-1 / (lg(v[ATTACK], 0.0001, 0.1) * sr)); rel = s88m::exp(-1 / (lg(v[RELEASE], 0.01, 1) * sr)); pkFall = rel; msK = 1 - s88m::exp(-1 / (0.005 * sr));
        keyLow.set(lg(v[KEYLOW], 20, 500), sr);
        go(last, gain(lin(v[OUTPUT], -24, 24) + (squeezes ? even * makeup(thr, ratio) : 0))); go(clip, u01(v[CLIP]));
        split.low.set(lg(v[LOW], 60, 1000), sr); split.high.set(lg(v[HIGH], 1000, 12000), sr);
        // how many means the sound goes through, each half a step late and a little dull at the very top: that is given back
        // before them (three steps wide, so one step late), and the dry waits as long. A half step is read between four
        const int means = 1 + (now.join == ROW ? many : now.join == ROUND || now.join == LATE ? on[0] : many > 0);
        constexpr double TOP[5] = { 0, 0.1353, 0.278, 0.43, 0.589 };
        go(lift[0], 1 + 2 * TOP[means]); go(lift[1], -TOP[means]);
        const int whole = 1 + means / 2; const bool between = means & 1;
        for (int k = 0; k < 5; ++k) go(waits[k], between ? (k == whole || k == whole + 1 ? 0.5625 : k == whole - 1 || k == whole + 2 ? -0.0625 : 0) : k == whole);
        time(v, c); empty();
        fresh = false;
    }
    double tuned = 0, tempo = 0;
    void empty() { if (filled == 0) { head = wantD; cross = 1; } }
    static double down(double x, double t, double r) { const double o = x - t; return o < -3 ? 0 : o > 3 ? (1 / r - 1) * o : (1 / r - 1) * (o + 3) * (o + 3) / 12; }
    static double makeup(double t, double r) { return -down(-14, t, r); } // (what it takes off music at its usual level: half its peak, half its mean)
    void arrive() {
        auto stop = [](Way& a) { a.v = a.end; a.d = 0; };
        for (auto& s : st) { for (Way* a : { &s.g, &s.b, &s.bent, &s.rest, &s.out, &s.noise, &s.tan, &s.damp, &s.m0, &s.m1, &s.m2, &s.time, &s.ring }) stop(*a); if (s.turning) { s.turning = false; s.a1 = 1 / (1 + s.tan.v * (s.tan.v + s.damp.v)); s.a2 = s.tan.v * s.a1; s.a3 = s.tan.v * s.a2; s.known = false; } }
        for (Way* a : { &drive, &weight[0], &weight[1], &weight[2], &feed, &flip, &under, &last, &clip, &holdAt, &lines[0], &lines[1], &lift[0], &lift[1] }) stop(*a);
        for (Way& a : waits) stop(a);
        tiltA.stop(); tiltB.stop(); tiltU.stop();
    }
    // one stage's numbers. FROM and TO: the two sides of what reaches it, and on the way out what leaves it. Its gain for a quiet sound
    template <class G> double stage(Stage& s, const double* q, int which, double more, double oct, double even, double driven, double* from, double* to, const G& go) {
        s.curve = now.curve[which]; s.filter = now.filter[which]; s.after = now.after[which]; s.turning = true;
        const double db = std::max(0.0, lin(q[AMOUNT], 0, 48) + more), lean = leanOf(setOf(s.curve, db), lin(q[LEAN], -1, 1));
        const Set set = setOf(s.curve, db); s.set = set;
        const double rest = still(set, curve::all(lean))[0], level = gain(lin(q[LEVEL], -24, 24));
        double was = 0, is = 0, mean = 0;
        for (int down_ = 0; down_ < 2; ++down_) for (int k = 0; k < 16; k += 4) {
            double* a = (down_ ? to : from) + k; const d4 x { a[0], a[1], a[2], a[3] }, y = still(set, x * (driven * s.set.g) + lean) - rest;
            for (int j = 0; j < 4; ++j) { was += a[j] * a[j]; is += y[j] * y[j]; mean += y[j]; a[j] = y[j]; }
        }
        mean /= 32; is = std::max(1e-9, is / 32 - mean * mean); was /= 32;
        double comp = s88m::pow(std::sqrt(was / is) / (s.set.noise > 0 ? std::sqrt(1 + 0.35 * s.set.noise * s.set.noise) : 1), even);
        comp = std::min(comp, 16.0);
        for (int k = 0; k < 16; ++k) { from[k] = (from[k] - mean) * comp * level; to[k] = (to[k] - mean) * comp * level; }
        go(s.g, s.set.g); go(s.b, lean); go(s.bent, set.r); go(s.rest, rest); go(s.out, comp * level); go(s.noise, s.set.noise);
        if (fresh) { s.last = curve::all(lean); s.stood = lean; }
        // its filter
        const double hz = std::clamp(lg(q[FREQ], 30, 18000) * s88m::exp2(oct), 20.0, sr * 0.45), r = u01(q[RES]), m = u01(q[MORPH]), Q = 0.5 * s88m::pow(32.0, r);
        double k = 1 / Q, n0 = 0, n1 = 0, n2 = 0;
        switch (s.filter) {
        case LP: n2 = 1; break;
        case BP: n1 = k; break;
        case HP: n0 = 1; n1 = -k; n2 = -1; break;
        case NOTCH: n0 = 1; n1 = -k; break;
        case PEAK: { const double A = gain(lin(q[BELL], -18, 18) / 2); k = 1 / (Q * A); n0 = 1; n1 = k * (A * A - 1); break; }
        case MORPHING: { const double a = std::max(0.0, 1 - 2 * m), c = std::max(0.0, 2 * m - 1), b = 1 - a - c; n2 = a - c; n1 = b * k - c * k; n0 = c; break; }
        case COMB: n0 = 1 - s88m::exp(-TAU * lg(100 - 100 * m, 400, 20000) / fast); break;
        default: break;
        }
        go(s.tan, s88m::tan(TAU / 2 * hz / fast)); go(s.damp, k); go(s.m0, n0); go(s.m1, n1); go(s.m2, n2);
        go(s.time, std::clamp(fast / hz, 2.0, double(s.mask - 4))); go(s.ring, s.filter == COMB ? 0.3 + 0.67 * r : r * 0.9);
        const double sharp = Q > 0.70711 ? Q / std::sqrt(1 - 0.25 / (Q * Q)) : 1;
        s.rings = s.filter == NONE || s.filter == SMEAR || s.filter == RATE || s.filter == NOTCH || s.filter == BP ? 1 : s.filter == PEAK ? std::max(1.0, gain(lin(q[BELL], -18, 18))) : s.filter == COMB ? (1 - 0.7 * s.ring.end) / (1 - s.ring.end) : sharp;
        return most(set, lean) * set.g * comp * level * s.rings;
    }
    // how loud an echo may come into its stage, so that it comes out of it no louder than AT
    static double held(const Stage& s, double at, double weight) {
        Set set = s.set; set.r = s.bent.end; const d4 rest = still(set, curve::all(s.b.end)); double t = at, was = 0, x = at / 64;
        const double much = s.out.end * s.rings * weight * (set.noise > 0 ? 1 + set.noise : 1);
        for (int k = 0; k < 7; ++k, x *= 2) {
            const d4 y = simd::abs(still(set, s.b.end + d4 { x, -x, 0.75 * x, -0.75 * x } * (s.g.end * s.rings)) - rest) * (much / s.rings); const double z = std::max(std::max(y[0], y[1]), std::max(y[2], y[3]));
            if (z > at) { t = k ? x * (0.5 + 0.5 * (at - was) / (z - was)) : x * at / z; break; }
            was = z;
        }
        return t;
    }
    typedef std::complex<double> C;
    // what a stage's filter does to a tone, and the constant it takes out
    C through(const Stage& s, double hz) const {
        const double turn = TAU * hz / fast; const C dc = C(0, hz) / C(5, hz);
        if (s.filter == NONE) return dc;
        if (s.filter == COMB) { const double k = s.m0.end; const C z = std::polar(1.0, -turn); return dc * (1 - 0.7 * s.ring.end) / (1.0 - s.ring.end * (k / (1.0 - (1 - k) * z)) * std::polar(1.0, -turn * s.time.end)); }
        if (s.filter == RATE) return dc * std::polar(1.0, -turn * s.time.end / 2);
        const C q(0, s88m::tan(turn / 2) / s.tan.end), n = q * q + s.damp.end * q + 1.0;
        if (s.filter == SMEAR) { const C one = (q * q - s.damp.end * q + 1.0) / n, two = one * one, four = two * two; return dc * four * four * std::polar(1.0, -6 * turn); }
        return dc * (s.m0.end + (s.m1.end * q + s.m2.end) / n);
    }
    // what everything in the loop but its own band does to a tone
    C passed(double hz) const {
        const auto one = [&](int i) { return on[i] ? through(st[seat[i]], hz) * small[i] : C(1); };
        C all = 1;
        if (now.join == ROW) all = one(0) * one(1) * one(2);
        else if (now.join == SIDE) { all = 0; for (int i = 0; i < 3; ++i) all += weight[i].end * (on[i] ? one(i) : C(0)); if (std::abs(all) < 1e-9) all = 1; }
        else if (now.join == BANDS) {
            const double t = s88m::tan(TAU / 2 * hz / sr); const C a(0, t / split.low.g), b(0, t / split.high.g), p = a * a + Split::K * a + 1.0, q = b * b + Split::K * b + 1.0, h = a * a * a * a / (p * p);
            all = weight[0].end * one(0) * (b * b - Split::K * b + 1.0) / (q * p * p) + weight[1].end * one(1) * h / (q * q) + weight[2].end * one(2) * h * (b * b * b * b) / (q * q);
        } else all = now.join == LATE ? one(1) : now.join == ROUND ? one(0) * one(1) : one(0);
        if (tilted && now.join != LATE) { // (g s + w) / (s + g w), and what of it is undone
            const C q(0, s88m::tan(TAU / 2 * hz / fast)); const auto tilt = [&](double g) { return (g * q + tiltW) / (q + g * tiltW); };
            if (now.join != ROUND) all *= tilt(tiltG);
            if (undone) all *= tilt(tiltBack);
        }
        return all;
    }
    // nothing in the loop favours one tone over another, but its own band
    bool plain() const { if (now.join == BANDS || (tilted && now.join != LATE)) return false; for (int i = 0; i < 3; ++i) if (on[i] && now.filter[seat[i]] != NONE) return false; return true; }
    // how late the loop is
    void time(const double* v, const FxCtx& c) {
        double T, a = lg(v[LOOPLOW], 20, 2000), b = lg(v[LOOPHIGH], 500, 18000); const int in = now.join == LATE ? on[1] : now.join == ROW || now.join == ROUND ? on[0] + on[1] + on[2] : many(on) > 0;
        const double pass = 1 + (times == 4 ? 3.63 : 1.88) + (0.5 * in + (now.join == ROUND || now.join == LATE ? 0 : 1)) / times; // (up, down, the half step each curve is, and the top's step)
        glide = 1 - s88m::exp(-1 / (0.02 * sr));
        crossBy = 1 / (0.03 * sr);
        const int k = now.clock;
        if (k == 0) T = lg(v[MS], 0.001, 1) * sr;
        else if (k == 1) T = beatFits(BEATS[std::clamp(int(std::lround(v[LENGTH] / 100 * 13)), 0, 13)] * 60 / std::clamp(c.bpm, 10.0, 999.0), LONGEST) * sr;
        else {
            const double hz = std::max(20.0, 440 * s88m::exp2((tuned - 69) / 12));
            a = std::min(a, hz / 15); b = std::min(b, hz * 10); // (tuned, the note goes round best, not its overtones, which the band puts out of tune)
            // (what its band and the stages' own low cut turn it by at that pitch is part of the time; turned over, half of it goes round)
            // which of its overtones goes round best (a filter may leave the note itself little): that one is put in tune
            const bool over = v[FLIP] >= 50; int best = 1; double loud = 0, turn = 0;
            for (int n = 1; n < 12 && n * hz < 0.3 * sr; n += over ? 2 : 1) {
                const double f = n * hz; const C all = passed(f); const double g = std::abs(all) / std::sqrt((1 + a * a / (f * f)) * (1 + f * f / (b * b)));
                if (g > loud * 1.06) { loud = g; best = n; turn = std::arg(all) + One::turn(a, f, sr, true) + One::turn(b, f, sr, false); }
                if (n == best) turn /= n;
                else if (best == 1 && n < 4 && hz < 150 && std::fabs(std::arg(all)) < 1) { const double t = (std::arg(all) + One::turn(a, f, sr, true) + One::turn(b, f, sr, false)) / n; if (std::fabs(t - turn) < 0.2) turn = 0.5 * (turn + t); } // (a low note and its next tone are not turned alike: between them)
                if (n > 1 && plain()) break;
            }
            T = sr / hz * ((over ? 0.5 : 1) + (turn - 0.014 / best) / TAU); // (the last: measured, with the curves bending what goes round. It is 0 to 0.028 by how hard)
            while (T - pass < 2) T += sr / hz; // (a note too high for one turn goes round two at a time)
            crossBy = 1 / (0.008 * sr);
        }
        if (a != bandLow || b != bandHigh) { bandLow = a; bandHigh = b; loopLow.set(a, sr); loopHigh.set(b, sr); soonLow.a = loopLow.a; soonHigh.a = loopHigh.a; }
        wantD = std::clamp(T - pass, 2.0, double(mask - 4));
    }
    // the note the loop is on: its own, or the last that was played
    double noteOf(const double* v, const FxCtx& c) {
        if (now.clock == 3) {
            if (const int key = c.note; key >= 0) { const double at_ = (c.tune && key < 128 ? double(c.tune[key]) : key) + double(c.bend); if (std::isfinite(at_)) played = at_; }
            if (played >= 0) return played;
        }
        return 24 + double(std::lround(v[NOTE] / 100 * 60));
    }
    double played = -1, bandLow = 0, bandHigh = 0;
    static int many(const bool* q) { return q[0] + q[1] + q[2]; }

    double read(double d, int c) const {
        const int n = int(d); if (filled < n + 3) return 0;
        const double t = d - n;
        auto at = [&](int k) { return double(line[size_t(((w - 1 - n - k) & mask) * 2 + c)]); };
        const double a = at(-1 + (n == 0)), b = at(0), q = at(1), e = at(2), c1 = 0.5 * (q - a), c2 = a - 2.5 * b + 2 * q - 0.5 * e, c3 = 0.5 * (e - a) + 1.5 * (b - q);
        return (((c3 * t + c2) * t + c1) * t + b) * std::min(1.0, (filled - n - 2) / 256.0); // (it begins in the middle of a sound: from nothing)
    }
    double soon(double d, int c) const { const int n = std::max(0, int(d) - 16); return filled < n + 3 ? 0 : double(line[size_t(((w - 1 - n) & mask) * 2 + c)]); }
    static void put(const f4* v, int times, int lane, d4* x, double g) {
        for (int i = 0; i < times; i += 2) x[i >> 1] = d4 { double(v[i][lane]), double(v[i][lane + 1]), double(v[i + 1][lane]), double(v[i + 1][lane + 1]) } * g;
    }

    void sample(const double x[2], double out[2], double dryOut[2], double key, double loud, bool keyed) {
        const int join = now.join; const bool late = join == LATE, round = join == ROUND;
        // the ear
        if (listens) {
            const double q = key - earLow.low(key, 0), z = std::fabs(earHigh.low(q, 0)) * 1.5708;
            ear += (z - ear) * (z > ear ? earUp : earDown);
        }
        // what comes back
        double ret[2] = { 0, 0 };
        const double fd = feed.next(), nu = under.next(), fl = flip.next(), ha = holdAt.next();
        if (looped) {
            const double far = std::fabs(wantD - head);
            if (cross < 1) { cross = std::min(1.0, cross + crossBy); }
            else if (far > std::min(0.08 * head + 1, 48.0) || filled < 4) { other = head; head = wantD; cross = 0; }
            if (cross >= 1 && std::fabs(wantD - head) <= 48) head += (wantD - head) * glide; // (further: it jumps, at the next sample)
            const double fade = cross * cross * (3 - 2 * cross);
            for (int c = 0; c < 2; ++c) {
                double r = read(head, c);
                if (cross < 1) r = r * fade + read(other, c) * (1 - fade);
                r = r - loopLow.low(r, c); r = loopHigh.low(r, c);
                ret[c] = r * fl;
            }
            // how loud it will be sixteen samples from now, in its band: the holder is there before it is
            double big = 0;
            for (int c = 0; c < 2; ++c) { double r = soon(head, c); if (cross < 1) r = std::fabs(r) > std::fabs(soon(other, c)) ? r : soon(other, c); r = r - soonLow.low(r, c); big = std::max(big, std::fabs(soonHigh.low(r, c))); }
            gateEnv = std::max(std::max(std::fabs(x[0]), std::fabs(x[1])), gateEnv * gateFall);
            const double open = !hush || gateEnv > floorAt ? 1 : 0;
            gate += (open - gate) * (open > gate ? gateUp : gateDown);
            const double back = late ? 1 : fd; // (an echo's own first time round is no feedback)
            heldEnv = std::max(big * back, heldEnv * holdFall);
            holding += ((heldEnv > ha ? ha / heldEnv : 1) - holding) * 0.22;
            const double g = back * gate * holding, near = 0.9 * ha, room = 0.1 * ha;
            for (int c = 0; c < 2; ++c) { const double q = ret[c] * g, over = std::fabs(q) - near; ret[c] = over <= 0 ? q : std::copysign(near + room * over / std::sqrt(room * room + over * over), q); } // (what is left over it bends, and never passes)
            loopPeak = std::max(loopPeak, float(big * g));
        }
        // apart, and up
        f4 a, b {}; const bool wide = join == BANDS || round || late;
        double in[2] = { x[0], x[1] };
        if (looped && !late && !round) for (int c = 0; c < 2; ++c) in[c] += ret[c] * nu;
        if (join == BANDS) {
            split.run(in, x, a, b);
        } else {
            a = f4 { float(in[0]), float(in[1]), float(x[0]), float(x[1]) };
            if (join == MIDSIDE) { a[0] = float(0.5 * (in[0] + in[1])); a[1] = float(0.5 * (in[0] - in[1])); }
            if (wide) b = f4 { float(ret[0]), float(ret[1]), 0, 0 };
        }
        f4 u[4] {}, v[4] {};
        up.up(a, u);
        if (wide) side.up(b, v);
        if (tilted && moving) { tiltA.next(); tiltB.next(); if (undone) tiltU.next(); }
        if (tilted) for (int i = 0; i < times; ++i) { u[i] = tA.run(u[i], tiltA.b0, tiltA.b1, tiltA.a1); if (join == BANDS) v[i] = tB.run(v[i], tiltB.b0, tiltB.b1, tiltB.a1); }
        // the stages
        const double dg = drive.next(), pl = lines[0].next(), w0 = weight[0].next(), w1 = weight[1].next(), w2 = weight[2].next();
        const int h = times / 2;
        d4 y[2] {}, z[2] {}, sent[2] {};
        auto go = [&](int i, d4* q) { st[seat[i]].run(q, times, emph, noiseUp, noiseDown); };
        // (the top that the means will take, given first)
        const double l0 = lift[0].next(), l1 = lift[1].next();
        const auto top = [&](d4* q, int k) { for (int i = 0; i < h; ++i) { const d4 is = q[i], was = past[k], one { was[2], was[3], is[0], is[1] }; q[i] = l0 * one + l1 * (is + was); past[k] = is; } };
        // (a place with no stage in it is as late as the others)
        const auto wait = [&](d4* q, int k) { if (on[0] || on[1] || on[2]) for (int i = 0; i < h; ++i) { const d4 is = q[i]; q[i] = 0.5 * (is + d4 { half[k][2], half[k][3], is[0], is[1] }); half[k] = is; } };
        put(u, times, 0, y, dg); top(y, 0);
        switch (join) {
        case ROW: { bool any = false; for (int i = 0; i < 3; ++i) if (on[i]) { go(i, y); any = true; } if (!any) for (int i = 0; i < h; ++i) y[i] = y[i] * pl; break; }
        case SIDE: {
            if (!on[0] && !on[1] && !on[2]) { for (int i = 0; i < h; ++i) y[i] = y[i] * pl; break; }
            d4 s[2] {}; const double g[3] = { w0, w1, w2 };
            for (int k = 0; k < 3; ++k) if (on[k]) { for (int i = 0; i < h; ++i) z[i] = y[i]; go(k, z); for (int i = 0; i < h; ++i) s[i] = s[i] + z[i] * g[k]; }
            for (int i = 0; i < h; ++i) y[i] = s[i];
            break;
        }
        case BANDS: {
            const double g[3] = { w0, w1, w2 }; d4 s[2] {};
            for (int k = 0; k < 3; ++k) { if (k) { put(v, times, 2 * (k - 1), y, dg); top(y, k); } if (on[k]) go(k, y); else wait(y, k); for (int i = 0; i < h; ++i) s[i] = s[i] + y[i] * (on[k] ? g[k] : g[k] * pl); }
            for (int i = 0; i < h; ++i) y[i] = s[i];
            break;
        }
        case MIDSIDE:
            for (int k = 0; k < 2; ++k) { // (each alone, in both lanes)
                for (int i = 0; i < h; ++i) z[i] = d4 { y[i][k], y[i][k], y[i][k + 2], y[i][k + 2] };
                if (on[k]) go(k, z); else { for (int i = 0; i < h; ++i) z[i] = z[i] * pl; wait(z, k); }
                const double g = k ? w1 : w0;
                for (int i = 0; i < h; ++i) sent[i] = sent[i] + z[i] * g * (k ? d4 { 1, -1, 1, -1 } : d4 { 1, 1, 1, 1 });
            }
            for (int i = 0; i < h; ++i) y[i] = sent[i];
            break;
        case ROUND:
            put(v, times, 0, z, 1); if (on[1]) go(1, z);
            for (int i = 0; i < h; ++i) y[i] = y[i] + z[i] * (nu * dg);
            if (on[0]) go(0, y); else for (int i = 0; i < h; ++i) y[i] = y[i] * pl;
            break;
        case LATE:
            if (on[0]) go(0, y); else for (int i = 0; i < h; ++i) y[i] = y[i] * pl;
            put(v, times, 0, z, 1); if (on[1]) go(1, z);
            for (int i = 0; i < h; ++i) { sent[i] = y[i] + z[i] * (fd * nu); y[i] = y[i] * w0 + z[i] * w1; }
            break;
        default: if (on[0]) go(0, y); else for (int i = 0; i < h; ++i) y[i] = y[i] * pl;
        }
        if (undone) for (int i = 0; i < h; ++i) for (int j = 0; j < 4; j += 2) { const f4 q = tU.run(f4 { float(y[i][j]), float(y[i][j + 1]), 0, 0 }, tiltU.b0, tiltU.b1, tiltU.a1); y[i][j] = double(q[0]); y[i][j + 1] = double(q[1]); }
        if (looped) { // (what goes round)
            const d4* q = late ? sent : y; f4 t[4] {};
            for (int i = 0; i < times; ++i) t[i] = f4 { float(q[i >> 1][2 * (i & 1)]), float(q[i >> 1][2 * (i & 1) + 1]), 0, 0 };
            const f4 s = side.down(t);
            for (int c = 0; c < 2; ++c) line[size_t(w * 2 + c)] = float(fin(double(s[c])) * swap); // (a list that changes is not heard again as it comes round)
            w = (w + 1) & mask; filled += filled <= mask;
        } else filled = 0;
        // the end: its gain is from the sample before, and the clip is run with the rest
        double cut = 1;
        if (squeezes || gr < -1e-3) {
            double e = 0, sq = 0;
            for (int c = 0; c < 2; ++c) { const double q = before[c] - keyLow.low(before[c], c); e = std::max(e, std::fabs(q)); sq += 0.5 * q * q; }
            if (keyed) { e = loud; sq = loud * loud; }
            pk = e > pk ? e : pk * pkFall; ms += (sq - ms) * msK;
            const double lv = 5 * s88m::log10((pk + 1e-9) * (pk + 1e-9) * (ms + 1e-12)), to = squeezes ? down(lv, thr, ratio) : 0;
            gr = to < gr ? to + (gr - to) * atk : to + (gr - to) * rel;
            cut = s88m::exp2(gr * 0.16609640474436813); grMost = std::min(grMost, float(gr));
        }
        const double og = cut * last.next(), cl = clip.next();
        before[0] = before[1] = 0;
        for (int i = 0; i < h; ++i) { before[0] += (y[i][0] + y[i][2]) / times; before[1] += (y[i][1] + y[i][3]) / times; }
        for (int i = 0; i < h; ++i) {
            const d4 q = curve::hold(y[i] * og, 16), p { clipLast[0], clipLast[1], q[0], q[1] }, mid = 0.5 * (q + p);
            d4 m = mid;
            if (cl > 0 && (simd::any(simd::abs(q) > 0.69) || simd::any(simd::abs(p) > 0.69))) {
                const d4 step = q - p, d = Safe::F(q) - Safe::F(p); const auto far = simd::abs(step) > 1e-3;
                m = mid + (simd::sel(far, d / simd::sel(far, step, curve::all(1)), Safe::f(mid)) - mid) * cl;
            }
            clipLast = d4 { q[2], q[3], 0, 0 };
            y[i] = m;
        }
        f4 t[4] {}, k[5];
        for (int j = 0; j < 5; ++j) k[j] = simd::f4 {} + float(waits[j].next());
        for (int i = 0; i < times; ++i) {
            behind[spot] = u[i]; f4 d {};
            for (int j = 0; j < 5; ++j) d = d + k[j] * behind[(spot - j) & 7];
            spot = (spot + 1) & 7; t[i] = f4 { float(y[i >> 1][2 * (i & 1)]), float(y[i >> 1][2 * (i & 1) + 1]), d[2], d[3] };
        }
        const f4 o = up.down(t);
        const double most_ = 4 - 3 * cl;
        for (int c = 0; c < 2; ++c) { out[c] = std::clamp(double(o[c]), -most_, most_); dryOut[c] = double(o[c + 2]); if (o[c] != o[c]) out[c] = double(o[c]); }
    }
    void say(float most, int n) {
        const float fade = float(s88m::exp(-double(n) / (0.12 * sr)));
        for (int i = 0; i < 3; ++i) { Stage& s = st[i]; const float q[4] = { s.lo, s.hi, s.olo, s.ohi }; std::copy_n(q, 4, said + 4 * i); s.lo *= fade; s.hi *= fade; s.olo *= fade; s.ohi *= fade; }
        said[12] = loopPeak; said[13] = float(gate); said[14] = grMost; said[15] = std::max(most, said[15] * fade);
        loopPeak *= fade; grMost *= fade;
    }
};
} // namespace

float unset(int q) {
    constexpr float HEAD[STAGES] = { 25, 50, 59, 0, 0, 0, 50, 43, 43 };
    constexpr float EACHS[3][EACH] = {
        { 100, 8, 17, 50, 50, 0, 0, 70, 20, 50, 50 }, // tape, 8 dB
        { 100, 17, 20, 50, 50, 0, 0, 70, 20, 50, 50 },  // valve
        { 100, 0, 20, 50, 50, 0, 100, 80, 20, 50, 50 } }; // soft
    constexpr float REST[COUNT - FEED] = { 0, 0, 70, 54, 50, 35, 70, 0, 100, 40, 50, 70, 50, 50, 50, 50, 0, 100, 60, 0, 60, 60, 30, 50, 100, 100 };
    return q < 0 || q >= COUNT ? 0 : q < STAGES ? HEAD[q] : q < FEED ? EACHS[(q - STAGES) / EACH][(q - STAGES) % EACH] : REST[q - FEED];
}
bool steps(int q) {
    if (q < STAGES) return q == JOIN || q == ORDER;
    if (q < FEED) { const int k = (q - STAGES) % EACH; return k == ON || k == CURVE || k == FILTER || k == WHERE; }
    return q == CLOCK || q == LENGTH || q == NOTE || q == HUSH || q >= COUNT;
}
int choice(float p, int many) { return std::clamp(int(std::lround(p / 100 * float(many - 1))), 0, many - 1); }
int late(double sr) { return sr > 50000 ? 3 : 4; }
int used(const float* p, int* out) {
    const Lists l = listsOf(p); int n = 0;
    for (int i = 0; i < PLACES[l.join]; ++i) if (const int k = ORDERS[l.order][i]; l.on[k]) out[n++] = k;
    return n;
}
// (measured, tools/furnace_lab.cpp, cost: three cycles to a nanosecond. ui/model.js says the same)
int cost(const float* p) {
    constexpr int CURVE_AT[CURVES] = { 120, 280, 120, 120, 120, 120, 120, 120, 120, 120, 170, 160, 180 }, FILTER_AT[FILTERS] = { 0, 45, 45, 45, 45, 45, 45, 105, 130, 130 };
    const Lists l = listsOf(p); int who[3], c = 200; const int n = used(p, who);
    for (int i = 0; i < n; ++i) c += CURVE_AT[l.curve[who[i]]] + FILTER_AT[l.filter[who[i]]];
    if (l.join == SIDE) c += 50 * n;
    if (l.join == BANDS) c += 175;
    if (p[FEED] > 0 || l.join == LATE) c += 165;
    if (p[RATIO] > 0) c += 30;
    if (std::fabs(p[MOVEAMOUNT] - 50) > 0.05f || std::fabs(p[MOVEFILTER] - 50) > 0.05f) c += 100;
    if (std::fabs(p[TONE] - 50) > 0.01f) c += 40;
    return c;
}
// Stereo oversampled stream, packed alongside its untouched dry reference.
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
std::unique_ptr<fxl::Fx> fxl::makeFurnace() { return std::unique_ptr<Fx>(new furnace::Furnace()); }
} // namespace s88
