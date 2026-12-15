// THE FIT's hook (docs/FIT.md): a model's fitted constants read through FITP, so tools/fit/fit.cpp (built with S88_FIT)
// can set them for one render while the engine reads the shipped values. FITP(name, value) is `value` in the engine;
// in the fitter it is the value the fitter set for this render under `name`, or `value` when it set none. The value
// is read once a render (a render bumps fitp::gen), so a FITP's default must not change within one note.
// The shipped values are tools/fit/fitted/*.json, written into FitTables.h by node tools/fit/fit.mjs --apply.
#pragma once
#include "FitTables.h"

namespace s88 {
namespace fitted {
// a fitted line's value at x, 0 at the model's lowest key and 1 at its highest (clamped)
inline double at(const Line& l, double x) { const double k = x < 0 ? 0 : x > 1 ? 1 : x; return double(l.lo) + (double(l.hi) - double(l.lo)) * k; }
// a value a key: table t's row m at d semitones over the model's lowest note, between the keys a line (held past the ends)
template <int M, int N> inline double keyAt(const float (&t)[M][N], int m, double d) {
    const double x = d < 0 ? 0 : d > N - 1 ? N - 1 : d;
    const int j = x >= N - 1 ? N - 2 : int(x);
    return double(t[m][j]) + (double(t[m][j + 1]) - double(t[m][j])) * (x - j);
}
} // namespace fitted
#ifdef S88_FIT
namespace fitp {
extern thread_local int gen;              // bumped by the fitter before each render
double get(const char* name, double def); // the value set for this render under name, or def
} // namespace fitp
#define FITP(name, def) ([&]() -> double { static thread_local int g_ = -1; static thread_local double v_ = 0; \
    if (g_ != ::s88::fitp::gen) { g_ = ::s88::fitp::gen; v_ = ::s88::fitp::get(name, double(def)); } return v_; }())
#else
#define FITP(name, def) (double(def))
#endif
} // namespace s88
