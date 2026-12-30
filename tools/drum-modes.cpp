// Preserve the rounding of the original factory heads. Run via drum-tables.py.
#include "../src/stellate88/Maths.h"
#include <cstdio>
constexpr double PI = 3.14159265358979323846;
// J_m(x) = (1 / pi) int_0^pi cos(m t - x sin t) dt, by the trapezoidal rule (exact to rounding for a periodic integrand
// with enough points: 96 for x under 40)
inline double besselJ(int mm, double xx) {
    const int n = 96;
    double s = 0;
    for (int i = 0; i <= n; ++i) {
        const double t = PI * i / n, w = (i == 0 || i == n) ? 0.5 : 1;
        s += w * s88m::cos(mm * t - xx * s88m::sin(t));
    }
    return s / n;
}
// the k-th positive zero of J_m (k from 1), searched
inline double besselZeroSearch(int mm, int k) {
    double x = mm == 0 ? 0.5 : mm, prev = besselJ(mm, x);
    int found = 0;
    while (x < 80) {
        const double xn = x + 0.05, cur = besselJ(mm, xn);
        if ((prev < 0) != (cur < 0) && xn > 0.1) {
            double lo = x, hi = xn;
            for (int i = 0; i < 60; ++i) { const double mid = 0.5 * (lo + hi); if ((besselJ(mm, mid) < 0) == (besselJ(mm, lo) < 0)) lo = mid; else hi = mid; }
            if (++found == k) return 0.5 * (lo + hi);
        }
        x = xn; prev = cur;
    }
    return 80;
}


int main() {
    for (int m = 0; m < 8; ++m) for (int k = 1; k <= 6; ++k) {
        const double z = besselZeroSearch(m, k);
        const double kettle = .2 + (.85 - .2) * double(.85f);
        const double bass = .05 + (.85 - .05) * .5;
        std::printf("    { %.17g, %.17g, %.17g, %.17g, %.17g },\n", z, besselJ(m+1,z),
                    besselJ(m,z*.45)*s88m::cos(m*.7), besselJ(m,z*kettle), besselJ(m,z*bass));
    }
}
