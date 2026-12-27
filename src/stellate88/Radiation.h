// RADIATION (docs/FIT.md 9): how an instrument's body, bell or holes send each frequency to the listener, the part of its
// sound that does not change with the note or how hard it is blown. A few biquads fixed in hertz (a shelf at each end,
// broad peaks between), one set an instrument, solved from recordings by tools/model_lab/tonefit.py and written into
// RadiationTables.h. Shared: any model runs one at its output. Real-time rules as Kinds.h.
#pragma once
#include "Bore.h"
#include "Fit.h"

namespace s88 {
namespace radiation {
struct Band { int type; float hz, db, q; }; // type: 0 peak, 1 low shelf, 2 high shelf, 3 low-pass (db ignored)
constexpr int BANDS = 10; // (the most a table holds; the winds use six)
struct Table { int n; float gain; Band b[BANDS]; };
#include "RadiationTables.h"

inline void design(wind::Biquad& q, const Band& d, double sr) {
    const double f = d.hz > sr * 0.45 ? sr * 0.45 : double(d.hz), A = s88m::pow(10.0, double(d.db) / 40), w = 2 * PI * f / sr;
    const double c = s88m::cos(w), a = s88m::sin(w) / (2 * double(d.q)), r = 2 * std::sqrt(A) * a;
    if (d.type == 0) q.set(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A);
    else if (d.type == 1) q.set(A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r), (A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r);
    else if (d.type == 2) q.set(A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r), (A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r);
    else q.lowpass(f, double(d.q), sr);
}
template <int M> struct RadiatorOf {
    wind::Biquad q[M];
    int n = 0;
    float g = 1;
    void set(const Table& t, double sr) {
        if (FITP("radoff", 0) > 0.5) { n = 0; g = 1; return; } // (the fitter solves the bands itself)
        n = t.n < M ? t.n : M; g = t.gain;
        for (int i = 0; i < n; ++i) design(q[i], t.b[i], sr);
    }
    void lead(const RadiatorOf& to, float k) { for (int i = 0; i < n; ++i) wind::leadTo(q[i], to.q[i], k); }
    float run(float x) { for (int i = 0; i < n; ++i) x = q[i].run(x); return x * g; }
};
using Radiator = RadiatorOf<6>;
} // namespace radiation
} // namespace s88
