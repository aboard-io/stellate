// A BANK OF MODES THAT MAY CHANGE SIZE (docs/MODELLER.md 5): the resonator every modal unit is made of.
//
// A mode is kept as two numbers whose squares are its energy, p = sqrt(m) v and q = sqrt(k) x, and stepped at the
// midpoint:
//     p' = p + dt (-w q_m - 2 sigma p_m + b e),   q' = q + dt w p_m,   p_m = (p + p') / 2
// so that  (p'^2 + q'^2 - p^2 - q^2) / 2 = dt e (b p_m) - 2 sigma dt p_m^2  whatever w, b and sigma do from one sample to the
// next. A length, a tension, a mass that moves under a sounding note turns the pair faster or slower and never lengthens
// it: a body that grows is lower, not louder. (What a real hand would add or take in stretching it is left out.)
//
// Ports: b is the mode's shape at the port over sqrt(m). The port's line is flow = f0 + Y effort, f0 from the free step,
// Y = sum b^2 D dt / 2.
#pragma once
#include "Unit.h"
#include <cstring>

namespace s88 {
namespace unit {

#ifdef S88_BANK_DOUBLE
using Real = double; // (to show that what the books are out by is a float's rounding)
#else
using Real = float;
#endif

struct ModeBank {
    static constexpr int P = 3, O = 2, W = 8; // ports, outputs, the lanes the sums are kept in
    int cap = 0, n = 0;
    double sr = 48000;
    Real h = 0;
    std::vector<Real> mem;
    Real *p = nullptr, *q = nullptr, *a = nullptr, *s = nullptr, *D = nullptr, *pm = nullptr, *b[P] = {}, *op[O] = {}, *oq[O] = {};
    double lost = 0;

    void prepare(int modes, double sampleRate) { // off the audio thread
        cap = (modes + W - 1) / W * W; sr = sampleRate; h = Real(.5 / sampleRate);
        mem.assign(size_t(cap) * (6 + P + 2 * O) + 8, Real(0));
        Real* at = mem.data();
        for (Real** r : { &p, &q, &a, &s, &D, &pm, &b[0], &b[1], &b[2], &op[0], &op[1], &oq[0], &oq[1] }) { *r = at; at += cap; }
        n = 0;
    }
    void rest() { std::fill(p, p + cap, Real(0)); std::fill(q, q + cap, Real(0)); std::fill(pm, pm + cap, Real(0)); lost = 0; }
    // mode i: its pitch and how fast it dies (sigma, amplitude e-folds a second); past the top it is let go of gently
    float mode(int i, double hz, double sigma) {
        const double x = hz / sr;
        if (x >= .47) { a[i] = Real(tanPi(.47)); s[i] = Real(2000 / sr); D[i] = 1 / (1 + s[i] + a[i] * a[i]); return 0; }
        a[i] = Real(tanPi(x)); s[i] = Real(std::max(0.0, sigma) / sr); D[i] = 1 / (1 + s[i] + a[i] * a[i]);
        return x < .40 ? 1.f : float((.47 - x) / .07);
    }
    void count(int modes) { // (the lanes past the last mode ring nothing; what a mode let go of still held is lost with it)
        const int to = std::min(cap, (modes + W - 1) / W * W);
        for (int i = modes; i < std::max(to, n); ++i) lost += .5 * (double(p[i]) * p[i] + double(q[i]) * q[i]);
        for (int i = modes; i < to; ++i) { a[i] = s[i] = 0; D[i] = 1; p[i] = q[i] = pm[i] = 0; for (int k = 0; k < P; ++k) b[k][i] = 0; for (int k = 0; k < O; ++k) op[k][i] = oq[k][i] = 0; }
        for (int i = to; i < n; ++i) p[i] = q[i] = pm[i] = 0;
        n = to;
    }
    double Y(int i, int k) const { double y = 0; for (int j = 0; j < n; ++j) y += double(b[i][j]) * b[k][j] * D[j]; return y * h; }
    // the free step: each port's flow with no effort anywhere
    void free(Real* f0, int ports) {
        for (int i = 0; i < n; ++i) pm[i] = D[i] * (p[i] - a[i] * q[i]);
        for (int k = 0; k < ports; ++k) f0[k] = sum(b[k], pm);
    }
    // the efforts found: the modes advance, and out is each output's sum over the midpoint
    void step(const Real* e, int ports, float* out, int outs, bool books) {
        for (int k = 0; k < ports; ++k) if (e[k] != 0) { const Real g = h * e[k]; const Real* bk = b[k]; for (int i = 0; i < n; ++i) pm[i] += D[i] * g * bk[i]; }
        for (int k = 0; k < outs; ++k) {
            Real acc[W] = {};
            for (int i = 0; i < n; i += W) for (int j = 0; j < W; ++j) acc[j] += op[k][i + j] * pm[i + j] + oq[k][i + j] * (q[i + j] + a[i + j] * pm[i + j]);
            Real t = 0; for (Real x : acc) t += x;
            out[k] = float(t);
        }
        if (books) for (int i = 0; i < n; ++i) lost += 2.0 * s[i] * pm[i] * pm[i];
        for (int i = 0; i < n; ++i) {
            const Real qn = q[i] + 2 * a[i] * pm[i], pn = 2 * pm[i] - p[i];
            q[i] = qn; p[i] = pn;
        }
    }
    void still() { for (int i = 0; i < n; ++i) { if (std::fabs(p[i]) < 1e-18f) p[i] = 0; if (std::fabs(q[i]) < 1e-18f) q[i] = 0; } } // (once a block: no denormals)
    double energy() const { double e = 0; for (int i = 0; i < n; ++i) e += double(p[i]) * p[i] + double(q[i]) * q[i]; return .5 * e; }

private:
    Real sum(const Real* x, const Real* y) const {
        Real acc[W] = {};
        for (int i = 0; i < n; i += W) for (int j = 0; j < W; ++j) acc[j] += x[i + j] * y[i + j];
        Real t = 0; for (Real v : acc) t += v;
        return t;
    }
};

} // namespace unit
} // namespace s88
