// SAWS STACKED, WAVES DRAWN FROM PARTIALS, AND WHAT BENDS THEM (docs/RACK-MACHINES.md, FEVER). Nothing here imitates a circuit. Everything runs at
// twice the sample rate, a short run of ticks at a time, and allocates nothing once its tables are made.
//   Stack     up to twelve saws, each with a step, a level for the left and one for the right, four to an instruction. A saw's corner is spread over the
//             four ticks round it, by how far off it is, forwards or backwards: so a phase that is pushed about, even back through nought, stays clean
//   Spectra   sixteen tables of eight waves, each wave the sum of up to 64 partials, and made again for every octave with the partials that would
//             fold left out. About 1 MB, worked out once, the first time one is asked for, and shared by all
//   Bent      a shape bent by its integral (the mean of the shape between two ticks, not its height at one), which folds far less
#pragma once
#include "Analog.h"
#include "Simd.h"
#include <cstdint>
#include <cstring>
#include <vector>

namespace s88 {
namespace digital {
constexpr int LONG = 32; constexpr double WHOLE = 4294967296.; constexpr float PART = float(1 / WHOLE);
// two ears side by side
#if S88_SIMD
typedef float two __attribute__((ext_vector_type(2)));
inline two both(float l, float r) { return two { l, r }; }
#else
struct two { float v[2]; float operator[](int i) const { return v[i]; } };
inline two both(float l, float r) { return two { { l, r } }; }
inline two operator+(two a, two b) { return both(a[0] + b[0], a[1] + b[1]); }
inline two operator-(two a, two b) { return both(a[0] - b[0], a[1] - b[1]); }
inline two operator*(float k, two a) { return both(k * a[0], k * a[1]); }
#endif
// what is missing from a jump of one, D ticks from it: the integral of a cubic B-spline
inline float missing(float d) { float u = 2 - d, v = 1 - d; u = u > 0 ? u : 0; v = v > 0 ? v : 0; u *= u; v *= v; return (u * u - 4 * v * v) * float(1 / 24.); }
inline uint32_t turns(double t) { return uint32_t(int64_t((t - std::floor(t)) * WHOLE)); }

// what an oscillator writes into: two ticks late, so that a jump can still round what was before it
struct Late {
    float l[LONG + 4] = {}, r[LONG + 4] = {};
    void begin(int n) { const float a[3] = { l[last], l[last + 1], l[last + 2] }, b[3] = { r[last], r[last + 1], r[last + 2] }; std::memset(l, 0, sizeof l); std::memset(r, 0, sizeof r); for (int i = 0; i < 3; ++i) { l[i] = a[i]; r[i] = b[i]; } last = n; }
    // (l[t + 2] is tick t's. What comes out at tick t is l[t])
    void jump(int t, float after, float hl, float hr) {
        const float q[4] = { missing(2 - after), missing(1 - after), -missing(after), -missing(after + 1) };
        for (int i = 0; i < 4; ++i) { l[t + i] += hl * q[i]; r[t + i] += hr * q[i]; }
    }
    int last = 0;
};

struct Stack {
    static constexpr int MOST = 12;
    uint32_t ph[MOST] = {}; float l[MOST] = {}, r[MOST] = {}; // (the levels as they are; they go to where they are told within a run)
    struct Told { int n = 0; uint32_t step[MOST] = {}; float l[MOST] = {}, r[MOST] = {}; };
    // ticks A to B of a run of N. PUSH: how far the phase is pushed at each tick, in turns, PUSH[-1] the one before; or null
    void run(const Told& q, int a, int b, int n, const float* push, Late& o) {
        for (int g = 0; g < q.n; g += 4) {
            float gl[4], gr[4], dl[4], dr[4], over[4], st[4]; uint32_t p[4], s[4];
            for (int k = 0; k < 4; ++k) { p[k] = ph[g + k]; s[k] = q.step[g + k]; st[k] = float(s[k]) * PART; over[k] = 1 / std::max(st[k], 1e-7f); dl[k] = (q.l[g + k] - l[g + k]) / float(n); dr[k] = (q.r[g + k] - r[g + k]) / float(n); gl[k] = l[g + k] + dl[k] * float(a); gr[k] = r[g + k] + dr[k] * float(a); }
            if (!push) for (int t = a; t < b; ++t) {
                float y[4], x[4]; int soon = 0; for (int k = 0; k < 4; ++k) { p[k] += s[k]; x[k] = float(p[k]) * PART; y[k] = 2 * x[k] - 1; gl[k] += dl[k]; gr[k] += dr[k]; } for (int k = 0; k < 4; ++k) soon |= int(p[k] + 2 * s[k] < 4 * s[k]); // (within two ticks of its corner, one side or the other)
                if (soon) for (int k = 0; k < 4; ++k) y[k] += 2 * missing(x[k] * over[k]) - 2 * missing((1 - x[k]) * over[k]);
                float L = 0, R = 0; for (int k = 0; k < 4; ++k) { L += y[k] * gl[k]; R += y[k] * gr[k]; } o.l[t + 2] += L; o.r[t + 2] += R;
            } else for (int t = a; t < b; ++t) {
                const uint32_t off = turns(push[t]); const float d = push[t] - push[t - 1];
                float y[4]; for (int k = 0; k < 4; ++k) { p[k] += s[k]; const float x = float(p[k] + off) * PART, go = std::min(.24f, std::max(1e-5f, std::fabs(st[k] + d))), ov = 1 / go; y[k] = 2 * x - 1 + 2 * missing(x * ov) - 2 * missing((1 - x) * ov); gl[k] += dl[k]; gr[k] += dr[k]; }
                float L = 0, R = 0; for (int k = 0; k < 4; ++k) { L += y[k] * gl[k]; R += y[k] * gr[k]; } o.l[t + 2] += L; o.r[t + 2] += R;
            }
            for (int k = 0; k < 4; ++k) ph[g + k] = p[k];
        }
    }
    void settle(const Told& q) { for (int k = 0; k < MOST; ++k) { l[k] = q.l[k]; r[k] = q.r[k]; } }
    // begun again AFTER a part of a tick before tick T, each at FROM: what was to come does not, and what comes is no corner of its own
    void again(const Told& q, int t, float after, const uint32_t* from, const float* push, Late& o) {
        const uint32_t off = push ? turns(push[t]) : 0; float hl = 0, hr = 0;
        for (int k = 0; k < q.n; ++k) {
            const float st = float(q.step[k]) * PART, over = 1 / std::max(st, 1e-7f), gl = q.l[k], gr = q.r[k]; const uint32_t was = ph[k] + uint32_t(double(q.step[k]) * (1 - after)) + off, is = from[k] + off; const float x = float(was) * PART, y = float(is) * PART;
            hl += 2 * (y - x) * gl; hr += 2 * (y - x) * gr;
            if (!push) {
                const float e = (1 - x) * over; for (int j = 0; j < 2; ++j) { const float m = 2 * missing(e + float(j + 1) - after); o.l[t + 1 - j] += m * gl; o.r[t + 1 - j] += m * gr; }
                const float d = x * over; for (int j = 0; j < 2; ++j) { const float m = 2 * missing(d + after + float(j)); o.l[t + 2 + j] += m * gl; o.r[t + 2 + j] += m * gr; } // (and the end of a corner it had just gone round)
                if (y * over < 1e-3f) for (int j = 0; j < 2; ++j) { const float m = 2 * missing(after + float(j)); o.l[t + 2 + j] -= m * gl; o.r[t + 2 + j] -= m * gr; }
            }
            ph[k] = from[k] + uint32_t(int64_t(double(q.step[k]) * (after - 1.)));
        }
        o.jump(t, after, hl, hr);
    }
};

// ---- the tables
struct Spectra {
    static constexpr int TABLES = 16, WAVES = 8, MOST = 64, LEVELS = 7, TOP = 1024; // (level 0 has 64 partials in 1024 points, and each after it half of both, down to 64 points)
    static constexpr int size(int level) { return std::max(64, TOP >> level); }
    static constexpr int start(int level) { int at = 0; for (int i = 0; i < level; ++i) at += size(i); return at; }
    std::vector<float> all;
    const float* wave(int table, int w, int level) const { return all.data() + (table * WAVES + w) * start(LEVELS) + start(level); }
    static const Spectra& get() { static const Spectra s; return s; }
    static double roll(uint32_t& r) { r = r * 1664525u + 1013904223u; return double(r >> 8) / 16777216.; }
    // how loud partial N of table T is where the scan is at U, 0 to 1
    static double partial(int t, int n, double u) {
        const auto hill = [&](double at, double wide) { const double d = (n - at) / wide; return s88m::exp(-d * d); }; const double one = 1. / n;
        switch (t) {
            case 0: { static constexpr int bar[9] = { 1, 2, 3, 4, 6, 8, 10, 12, 16 }; for (int i = 0; i < 9; ++i) if (bar[i] == n) return std::clamp(1 + u * 9 - i, 0., 1.) * (i ? .8 : 1); return 0; }            // organ: a bar more at each wave
            case 1: case 11: { // vowels (ah eh ee oh oo), of a voice at 130 Hz; and talk, whose two hills cross
                static constexpr double F[5][3] = { { 5.6, 8.4, 18.8 }, { 4.1, 14.2, 19.1 }, { 2.1, 17.6, 23.2 }, { 3.5, 6.5, 18.5 }, { 2.3, 5.1, 17.2 } }; if (t == 11) return (.25 * one + hill(3 + 21 * u, 2.2) + .8 * hill(26 - 21 * u, 2.2)) * .5;
                const double x = u * 4; const int i = std::min(3, int(x)); const double f = x - i; double s = .12 * one; for (int k = 0; k < 3; ++k) s += (k == 0 ? 1 : k == 1 ? .6 : .3) * hill(F[i][k] + f * (F[i + 1][k] - F[i][k]), 1.1 + .5 * k); return s; }
            case 2: { bool prime = n > 1; for (int i = 2; i * i <= n; ++i) prime = prime && n % i; return n == 1 ? 1 : prime ? std::clamp(1.4 + 18 * u - prime_(n), 0., 1.) / std::sqrt(n) : 0; }                       // glass: a prime more, and another
            case 3: { static constexpr int P[9] = { 1, 3, 5, 8, 13, 17, 24, 33, 45 }; for (int i = 0; i < 9; ++i) if (P[i] == n) return s88m::exp(-std::fabs(i - 8 * u) * .55) + (i == 0 ? .35 : 0); return 0; }        // bell: the weight goes up it
            case 4: { const double every = 2 + 7 * u, d = n / every - std::round(n / every); return (s88m::exp(-d * d * every * every * 3) + .02) / s88m::pow(n, .55); }                                                 // comb: teeth ever further apart
            case 5: return n & 1 ? one : one * u;                                                                                                                                                                      // hollow, and filled in
            case 6: return one * .5 + .9 * hill(1 + 38 * u * u, 1.2 + 2 * u) * s88m::pow(n, -.25);                                                                                                                       // sweep: a ring that goes up a saw
            case 7: { uint32_t r = uint32_t(n * 7919 + 13); roll(r); const double a = roll(r), b = roll(r), c = roll(r); return s88m::pow(n, -.62) * s88m::pow(u < .5 ? a + (b - a) * 2 * u : b + (c - b) * (2 * u - 1), 2.2); }   // teeth: some in, some out
            case 9: return std::fabs(s88m::sin(3.14159265358979 * n * (.5 - .465 * u))) * one * (1 + 3 * u);                                                                                                            // pinch: a pulse squeezed thin
            case 10: return n == 1 ? .5 : (hill(9 + 20 * u, .9) + .8 * hill(14 + 27 * u, .7) + .6 * hill(23 + 36 * u, .7));                                                                                            // metal: three close clusters
            case 12: { for (int i = 0; i < 7; ++i) if (n == 1 << i) { const double d = (i - 6 * u) / 1.7; return s88m::exp(-d * d); } return 0; }                                                                        // octaves only
            case 13: { uint32_t r = uint32_t(n * 104729 + 7); roll(r); const double a = roll(r), b = roll(r); return (.15 + .85 * (.5 + .5 * s88m::sin(6.283185 * (a + u * (.6 + 1.5 * b))))) * s88m::pow(n, -.45) * (n == 1 ? 1.5 : 1); }  // rust: every partial comes and goes
            case 14: return one * std::fabs(s88m::cos(n * (.12 + 1.35 * u)));                                                                                                                                          // reed: holes that close up
            case 15: return (n == 1 ? 1 : 0) + .55 * hill(4.5 + 3 * u, 2.4) + .32 * hill(8 + 6 * u, 3) + (.05 + .2 * u) * hill(22, 7);                                                                                  // choir
            default: return 0;
        }
    }
    static double prime_(int n) { int c = 0; for (int q = 2; q < n; ++q) { bool p = true; for (int i = 2; i * i <= q; ++i) p = p && q % i; c += p; } return c; }
    Spectra() : all(size_t(TABLES * WAVES * start(LEVELS))) {
        std::vector<double> sine(TOP); for (int i = 0; i < TOP; ++i) sine[size_t(i)] = s88m::sin(2 * 3.14159265358979323846 * i / TOP);
        for (int t = 0; t < TABLES; ++t) for (int w = 0; w < WAVES; ++w) {
            const double u = w / double(WAVES - 1); double a[MOST + 1] = {}; int at[MOST + 1] = {}; uint32_t r = uint32_t(77 + t);
            for (int n = 1; n <= MOST; ++n) { at[n] = n == 1 ? 0 : int(roll(r) * TOP) & (TOP - 1); a[n] = partial(t, n, u); if (t == 5 || t == 9 || t == 6 || t == 14) at[n] = 0; } // (each partial begins where it does in every wave of a table, so that between two of them nothing cancels)
            if (t == 8) { const double steps = s88m::exp2(5 - 4.2 * u); for (int n = 1; n <= MOST; ++n) { double s = 0; for (int i = 0; i < TOP; ++i) s += std::round(sine[size_t(i)] * steps) / steps * sine[size_t(i * n & (TOP - 1))]; a[n] = s * 2 / TOP; at[n] = 0; } } // bits: a sine in ever fewer steps
            double e = 0; for (int n = 1; n <= MOST; ++n) e += a[n] * a[n] / 2; double g = .5 / std::sqrt(std::max(1e-9, e));
            for (int level = 0; level < LEVELS; ++level) {
                const int z = size(level), by = TOP / z, most = MOST >> level; float* o = all.data() + (t * WAVES + w) * start(LEVELS) + start(level); double top = 0;
                for (int i = 0; i < z; ++i) { double s = 0; for (int n = 1; n <= most; ++n) if (a[n] != 0) s += a[n] * sine[size_t((i * by * n + at[n]) & (TOP - 1))]; o[i] = float(s * g); top = std::max(top, std::fabs(s * g)); }
                if (level == 0 && top > 1.7) { const double k = 1.7 / top; g *= k; for (int i = 0; i < z; ++i) o[i] *= float(k); }
            }
        }
    }
    // between four points
    static float read(const float* w, int mask, float x) { const int i = int(x); const float f = x - float(i), a = w[(i - 1) & mask], b = w[i & mask], c = w[(i + 1) & mask], d = w[(i + 2) & mask]; return b + .5f * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
};

// one place to read from: a table, how far along it, and for how high a note
struct Reader {
    const float* a[2] = {}; const float* b[2] = {}; int mask[2] = { 63, 63 }; float half[2] = { 64, 64 }, mix = 0, step_ = 0, thin = 0;
    // STEP in turns a tick: partials past .27 of the doubled rate would be heard to fold, and go little by little before that
    void set(int table, double scan, double step) {
        const Spectra& s = Spectra::get(); const double x = std::clamp(scan, 0., 1.) * (Spectra::WAVES - 1); const int i = std::min(Spectra::WAVES - 2, int(x)); mix = float(x - i);
        double oct = s88m::log2(std::max(1e-9, step * Spectra::MOST / .27)) + .35; oct = std::clamp(oct, 0., double(Spectra::LEVELS - 1)); const int q = std::min(Spectra::LEVELS - 2, int(oct)); thin = float(std::clamp((oct - q) / .35, 0., 1.));
        for (int k = 0; k < 2; ++k) { a[k] = s.wave(table, i, q + k); b[k] = s.wave(table, i + 1, q + k); mask[k] = Spectra::size(q + k) - 1; half[k] = float(Spectra::size(q + k)); }
    }
    float at(float x) const { // X: turns, 0 to 1
        const float p = x * half[0]; float y = 0; if (thin < 1) { const float u = Spectra::read(a[0], mask[0], p), v = Spectra::read(b[0], mask[0], p); y = u + mix * (v - u); } if (thin <= 0) return y;
        const float q = x * half[1], u = Spectra::read(a[1], mask[1], q), v = Spectra::read(b[1], mask[1], q); return y + thin * (u + mix * (v - u) - y);
    }
};

// ---- bent by the mean of a shape between two ticks (Parker, Zavalishin and Le Bivic, 2016). The last two are crushed, and mean it
struct Bent {
    enum Kind { Soft, Hard, Fold, Rectify, Bits, RateOf, KINDS }; double x1 = 0, F1 = 0; float xs = 0, Fs = 1, held = 0; double wait = 0;
    static double shape(int kind, double x) { switch (kind) { case Soft: return x / std::sqrt(1 + x * x); case Hard: return std::clamp(x, -1., 1.); case Fold: { const double p = x * .25 + .25, t = p - std::floor(p); return t < .5 ? 4 * t - 1 : 3 - 4 * t; } default: return std::fabs(x); } }
    static double whole(int kind, double x) { switch (kind) { case Soft: return std::sqrt(1 + x * x); case Hard: { const double a = std::fabs(x); return a < 1 ? .5 * x * x : a - .5; } case Fold: { const double p = x * .25 + .25, t = p - std::floor(p); return 4 * (t < .5 ? 2 * t * t - t : 3 * t - 2 * t * t - 1); } default: return .5 * x * std::fabs(x); } }
    void begin(int kind) { if (kind < Bits) F1 = whole(kind, x1); }
    // (for the soft one the two integrals' difference is known without taking it)
    float soft(float x) { const float F = std::sqrt(1 + x * x), y = (x + xs) / (F + Fs); xs = x; Fs = F; return y; }
    double run(int kind, double x) { const double F = whole(kind, x), d = x - x1, y = std::fabs(d) > 1e-4 ? (F - F1) / d : shape(kind, .5 * (x + x1)); x1 = x; F1 = F; return y; }
    float bits(float x, float steps) { return std::round(x * steps) / steps; }
    float rate(float x, double ticks) { if ((wait -= 1) <= 0) { wait += ticks; if (wait < 0) wait = 0; held = x; } return held; }
};
} // namespace digital
} // namespace s88
