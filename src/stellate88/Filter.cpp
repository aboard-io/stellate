// The engine's filters: setting them, and keeping them clean (Filter.h has the per-sample work).
#include "Filter.h"
#include "Maths.h"

namespace s88 {
namespace isd {

void Filter::set(int m, double fc, double res, double sr, bool gritOn, int ramp, double shape) {
    if (m >= FILTER_FIRST_X) { // the library's (FilterLib.h)
        if (m != mode) { reset(); mode = m; }
        grit = gritOn;
        xf.set(m, fc, res, shape, sr, ramp);
        return;
    }
    const double ta = 3.14159265358979323846 * fc / sr; // (a held note asks the same: the last answer kept)
    if (ta != tanX) { tanX = ta; tanY = float(s88m::tan(ta)); }
    const float gT = tanY;
    const float kT = float(m == FILTER_LP24 || m == FILTER_ACID ? res * 4.3 : 2 - res * 1.92);
    grit = gritOn;
    // a change of under a thousandth (a held note's filter) jumps: nothing to glide, nothing to work out per sample
    if (ramp > 0 && m == mode && (std::fabs(gT - g) > 1e-3f * gT || std::fabs(kT - k) > 1e-3f)) {
        dg = (gT - g) / float(ramp);
        dk = (kT - k) / float(ramp);
        left = ramp;
    } else {
        if (m != mode) reset();
        g = gT;
        k = kT;
        dg = dk = 0;
        left = 0;
        mode = m;
        coeffs();
    }
    mode = m;
}

void Filter::reset() {
    for (auto& c : s) for (auto& v : c) v = 0;
    for (auto& c : z) for (auto& v : c) v = 0;
    for (auto& c : nd) for (auto& v : c) v = 0;
    xf.reset();
}

void Filter::flush() {
    for (auto& c : s) for (auto& v : c) if (std::fabs(v) < 1e-30) v = 0;
    for (auto& c : z) for (auto& v : c) if (std::fabs(v) < 1e-15f) v = 0;
    for (auto& c : nd) for (auto& v : c) if (std::fabs(v) < 1e-15f) v = 0;
    if (mode >= FILTER_FIRST_X) xf.flush();
}

} // namespace isd
} // namespace s88
