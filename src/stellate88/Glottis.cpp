#include "Glottis.h"
#include "S88Fft.h"
#include <algorithm>
#include <cmath>
#include <complex>
#include "Maths.h"

namespace s88 {
namespace sing {

namespace {
constexpr double PI_ = 3.14159265358979323846;
using cd = std::complex<double>;
} // namespace

PulseShape pulseShape(double rd) {
    rd = std::clamp(rd, 0.3, 2.7);
    // the four-parameter model as revised in 1995: the R parameters predicted from Rd
    const double ra = (-1 + 4.8 * rd) / 100, rk = (22.4 + 11.8 * rd) / 100;
    const double x = 0.11 * rd / (0.5 + 1.2 * rk) - ra;
    const double rg = rk / (4 * x);
    PulseShape s;
    s.tp = 1 / (2 * rg);
    s.te = s.tp * (1 + rk);
    s.ta = ra;
    const double tb = 1 - s.te; // the return phase's span (tc = 1)
    // epsilon: eps ta = 1 - exp(-eps (tc - te)), by Newton from 1 / ta
    double e = 1 / s.ta;
    for (int i = 0; i < 60; ++i) {
        const double f = e * s.ta - 1 + s88m::exp(-e * tb), df = s.ta - tb * s88m::exp(-e * tb);
        const double ne = e - f / df;
        if (!(ne > 0)) { e *= 0.5; continue; }
        if (std::fabs(ne - e) < 1e-12 * e) { e = ne; break; }
        e = ne;
    }
    s.eps = e;
    const double w = PI_ / s.tp;
    // the return phase's area (Ee = 1)
    const double i2 = -(1 / (e * s.ta)) * ((1 - s88m::exp(-e * tb)) / e - tb * s88m::exp(-e * tb));
    // alpha: the open phase's area balances it (zero net flow over a period); f falls as alpha grows
    auto f = [&](double a) {
        const double e0 = -1 / (s88m::exp(a * s.te) * s88m::sin(w * s.te));
        const double i1 = (s88m::exp(a * s.te) * (a * s88m::sin(w * s.te) - w * s88m::cos(w * s.te)) + w) / (a * a + w * w);
        return e0 * i1 + i2;
    };
    double lo = -60, hi = 200;
    for (int i = 0; i < 200; ++i) {
        const double m = (lo + hi) / 2;
        if (f(m) > 0) lo = m; else hi = m;
    }
    s.alpha = (lo + hi) / 2;
    s.E0 = -1 / (s88m::exp(s.alpha * s.te) * s88m::sin(w * s.te));
    return s;
}

double pulseValue(const PulseShape& s, double t) {
    if (t <= s.te) return s.E0 * s88m::exp(s.alpha * t) * s88m::sin(PI_ / s.tp * t);
    return -(1 / (s.eps * s.ta)) * (s88m::exp(-s.eps * (t - s.te)) - s88m::exp(-s.eps * (1 - s.te)));
}

PulseTables::PulseTables() {
    int o = 0;
    for (int m = 0; m < MIPS; ++m) {
        harm[m] = int(std::floor(2 * s88m::pow(2.0, m / 2.0) + 1e-9)); // 2, 2.83 -> 2 ...: half octaves
        if (m == 1) harm[m] = 3;
        int L = 64;
        while (L < 8 * harm[m]) L <<= 1;
        len[m] = L;
        off[m] = o;
        o += L + 1;
    }
    rowLen = o;
    d.assign(size_t(rowLen) * RD_N, 0.f);
    constexpr int M = 16384;
    std::vector<cd> X(M);
    const FftPlan fwdPlan(M);
    std::vector<FftPlan> invPlans(MIPS);
    for (int m = 0; m < MIPS; ++m) invPlans[size_t(m)].init(len[m]);
    for (int r = 0; r < RD_N; ++r) {
        const double rd = RD_LO + RD_STEP * float(r);
        const PulseShape s = pulseShape(rd);
        te[r] = float(s.te);
        std::vector<double> x(M);
        for (int i = 0; i < M; ++i) x[size_t(i)] = pulseValue(s, double(i) / M);
        // the flow, integrated (zero at the start, and back to zero by the area balance)
        double u = 0, umax = 1e-12;
        std::vector<double> U(M + 1);
        for (int i = 0; i < M; ++i) { U[size_t(i)] = u; u += x[size_t(i)] / M; }
        U[M] = u;
        double umin = 0;
        for (double v : U) { umin = std::min(umin, v); umax = std::max(umax, v); }
        for (int i = 0; i <= FLOW_N; ++i) flow[r][i] = float((U[size_t(i * (M / FLOW_N))] - umin) / (umax - umin));
        flow[r][FLOW_N] = flow[r][0];
        for (int i = 0; i < M; ++i) X[size_t(i)] = cd(x[size_t(i)], 0);
        fwdPlan.run(X, false, false);
        // the power from 300 Hz to 4 kHz at 150 Hz (harmonics 2..26), made the same for every row
        double p = 0;
        for (int h = 2; h <= 26; ++h) p += std::norm(X[size_t(h)]) / (double(M) * M);
        const double g = 1 / std::sqrt(2 * p);
        gain[r] = float(g);
        hmag[r][0] = 0;
        for (int h = 1; h <= MAXH; ++h) hmag[r][h] = float(2 * s88m::hypot(X[size_t(h)].real(), X[size_t(h)].imag()) / M * g);
        for (int m = 0; m < MIPS; ++m) {
            const int L = len[m];
            std::vector<cd> Y(size_t(L), cd(0, 0));
            for (int h = 1; h <= harm[m] && h < L / 2; ++h) {
                Y[size_t(h)] = X[size_t(h)] / double(M) * g;
                Y[size_t(L - h)] = std::conj(Y[size_t(h)]);
            }
            invPlans[size_t(m)].run(Y, true, false);
            float* t = d.data() + size_t(r) * size_t(rowLen) + size_t(off[m]);
            for (int i = 0; i < L; ++i) t[i] = float(Y[size_t(i)].real());
            t[L] = t[0];
        }
    }
}

const PulseTables& pulseTables() {
    static const PulseTables t;
    return t;
}

int lfMip(double f0, double sr) {
    const double hmax = 0.46 * sr / std::max(1.0, f0);
    const PulseTables& T = pulseTables();
    int m = 0;
    while (m < MIPS - 1 && double(T.harm[m + 1]) <= hmax) ++m;
    return m;
}

} // namespace sing
} // namespace s88
