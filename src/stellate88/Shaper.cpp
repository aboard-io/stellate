// SHAPER: waveshaping (Kinds.h). A sine pushed through a transfer curve; how far it is pushed (DRIVE, and the
// envelope by ENV) is the timbre, so a note brightens as it swells. HARMONIC: the curve is a sum of the harmonic
// polynomials, bar k the weight of the k-th, and at full drive the sine comes out as exactly those harmonics.
// CURVE: the sixteen bars are the curve itself, from the input's bottom to its top (bar 50 is zero), drawn through
// smoothly. BIAS pushes the sine off centre (the even harmonics).
#include "Kinds.h"
#include "Model.h"

namespace s88 {
namespace kind {
namespace {

constexpr int NP = numPartials;
struct Shape {
    double ph, inc;
    float w[NP], pt[NP + 3];
    float drive, step, bias, dcX, dcY;
    int n;
    bool curve;
};

void set(Mem m, const Ctl& c) {
    Shape& s = state<Shape>(m);
    const Op& o = *c.op;
    const int n = c.n > 0 ? c.n : 1;
    s.inc = c.hz / c.sr;
    const float want = clip(c.pos + c.posY * c.env, 0, 1);
    s.step = (want - s.drive) / float(n);
    s.bias = (c.posZ) * 0.7f;
    if (s.curve) {
        for (int i = 0; i < NP; ++i) s.pt[i + 1] = o.partials[size_t(i)] / 50 - 1;
        s.pt[0] = 2 * s.pt[1] - s.pt[2];
        s.pt[NP + 1] = 2 * s.pt[NP] - s.pt[NP - 1];
        s.pt[NP + 2] = s.pt[NP + 1];
        return;
    }
    float sum = 0;
    s.n = 0;
    for (int k = 0; k < NP; ++k) {
        const bool fits = c.hz * (k + 1) < 0.45 * c.sr; // (a harmonic past the top is left out)
        s.w[k] = fits ? o.partials[size_t(k)] : 0.f;
        sum += s.w[k];
        if (s.w[k] > 0) s.n = k + 1;
    }
    if (sum <= 0) { s.w[0] = 1; sum = 1; s.n = 1; }
    for (int k = 0; k < NP; ++k) s.w[k] /= sum;
}
void begin(Mem m, const Ctl& c, bool curve) {
    Shape& s = state<Shape>(m);
    s.curve = curve;
    s.ph = double(c.phase);
    set(m, c);
    s.drive = s.step * float(c.n > 0 ? c.n : 1);
    s.step = 0;
}
void startHarmonic(Mem m, const Ctl& c) { begin(m, c, false); }
void startCurve(Mem m, const Ctl& c) { begin(m, c, true); }

float tick(Mem m, float pm) {
    Shape& s = state<Shape>(m);
    s.ph += s.inc;
    if (s.ph >= 1) s.ph -= 1;
    s.drive += s.step;
    const float x = clip(s88m::sin(float(2 * PI * (s.ph + double(pm)))) * s.drive + s.bias * s.drive, -1, 1);
    float y = 0;
    if (s.curve) { // through the drawn points (a 4-point cubic)
        const float q = (x + 1) * 0.5f * float(NP - 1);
        const int i = q >= float(NP - 1) ? NP - 2 : int(q);
        const float t = q - float(i);
        const float* p = s.pt + i; // p[0] before, p[1] and p[2] either side, p[3] after
        y = p[1] + 0.5f * t * (p[2] - p[0] + t * (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3] + t * (3 * (p[1] - p[2]) + p[3] - p[0])));
    } else {        // T1 = x, T2 = 2x^2 - 1, each from the two before
        float t0 = 1, t1 = x;
        for (int k = 0; k < s.n; ++k) {
            y += s.w[k] * t1;
            const float t2 = 2 * x * t1 - t0;
            t0 = t1;
            t1 = t2;
        }
    }
    const float dc = y - s.dcX + 0.995f * s.dcY;
    s.dcX = y;
    s.dcY = snap0(dc);
    return dc;
}

// ---- COMPLEX (2026-12-12; Paul asked for SHAPER as a complex oscillator, as the west coast's modular makers built
// them): a modulation oscillator at a RATIO of the note bends the principal by FM (FM: its depth, through zero), the
// principal's wave goes sine to triangle to square (TIMBRE), and the result is folded back on itself (FOLD, pushed
// further by the envelope: ENV), the folds pushed off centre by SYMMETRY. A sine folded by a sine: smooth, no hard
// corners to alias
constexpr double RATIOS[15] = { 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8 };
struct Complex {
    double ph, mph, inc, minc;
    float fold, step, sym, index, timbre, dcX, dcY;
};
void cset(Mem m, const Ctl& c) {
    Complex& s = state<Complex>(m);
    const Op& o = *c.op;
    const int n = c.n > 0 ? c.n : 1;
    s.inc = c.hz / c.sr;
    { const int r = int(clip(o.damp / 100 * 14 + 0.5f, 0, 14)); s.minc = s.inc * RATIOS[r]; }
    const float want = clip(c.pos + c.posY * c.env, 0, 1);
    s.step = (want - s.fold) / float(n);
    s.sym = c.posZ;
    s.index = clip(o.dens / 100, 0, 1) * 3;
    s.timbre = clip(o.pw / 100, 0, 1);
}
void cstart(Mem m, const Ctl& c) {
    Complex& s = state<Complex>(m);
    s.ph = double(c.phase); s.mph = 0; s.dcX = s.dcY = 0;
    s.fold = 0;
    cset(m, c);
    s.fold = s.step * float(c.n > 0 ? c.n : 1);
    s.step = 0;
}
float ctick(Mem m, float pm) {
    Complex& s = state<Complex>(m);
    s.mph += s.minc; if (s.mph >= 1) s.mph -= 1;
    const float mod = s88m::sin(float(2 * PI * s.mph));
    s.ph += s.inc * (1 + double(s.index * mod)); // (through zero: the phase may run backwards)
    if (s.ph >= 1) s.ph -= 1; else if (s.ph < 0) s.ph += 1;
    double p = s.ph + double(pm); p -= double(long(p)); if (p < 0) p += 1;
    const float sn = s88m::sin(float(2 * PI * p)), q = float(p);
    const float tri = q < 0.25f ? 4 * q : q < 0.75f ? 2 - 4 * q : 4 * q - 4;
    const float sq = clip(sn * 6, -1, 1); // (a square softened at its edges)
    const float t = s.timbre * 2, w = t < 1 ? sn + (tri - sn) * t : tri + (sq - tri) * (t - 1);
    s.fold += s.step;
    const float x = (w + (s.sym - 0.5f) * 0.8f) * (1 + s.fold * 5);
    const float y = s88m::sin(float(PI / 2) * x); // (folded: past the top it turns back)
    const float dc = y - s.dcX + 0.995f * s.dcY;
    s.dcX = y; s.dcY = snap0(dc);
    return dc;
}

} // namespace
const Model HARMONIC = { "HARMONIC", startHarmonic, set, tick, true };
const Model COMPLEX = { "COMPLEX", cstart, cset, ctick, true };
const Model CURVE = { "CURVE", startCurve, set, tick, true };
} // namespace kind
} // namespace s88
