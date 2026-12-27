#include "Eq.h"
#include "Fx.h"
#include <algorithm>
#include <complex>
#include "Maths.h"

namespace s88 {

namespace eq { constexpr double PI_ = 3.14159265358979323846; }

// (here and not in Fx.cpp: the reverb needs them, and the core library is linked without the effects)
void Biquad::lowpass(double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * eq::PI_ * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b0 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; b2 = b0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
}

void Biquad::highpass(double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * eq::PI_ * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b0 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; b2 = b0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
}

void Biquad::allpass(double hz, double q, double sr) {
    hz = std::clamp(hz, 10.0, sr * 0.45);
    const double w = 2 * eq::PI_ * hz / sr, al = s88m::sin(w) / (2 * q), c = s88m::cos(w), a0 = 1 + al;
    b0 = (1 - al) / a0; b1 = -2 * c / a0; b2 = (1 + al) / a0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
}

namespace eq {
// b0 + b1 z^-1 + b2 z^-2 over 1 + a1 z^-1 + a2 z^-2, as the filter that runs it: the same poles from g and k, the zeros
// from the mix, so what follows costs no more a sample than the bilinear one did and glides as it did
static Band fromZ(double b0, double b1, double b2, double a1, double a2) {
    Band b;
    const double dc = 1 + a1 + a2, ny = 1 - a1 + a2, gg = dc / ny, gk = 2 * (1 - a2) / ny;
    b.g = std::sqrt(gg);
    b.k = gk / b.g;
    b.m0 = (b0 - b1 + b2) / ny;
    b.m2 = (b0 + b1 + b2) / dc - b.m0;
    b.m1 = (b0 - b2) * (1 + gk + gg) / (2 * b.g) - b.m0 * b.k;
    return b;
}
// The bell, matched to the analogue one (after Vicanek, "Matched Second Order Digital Filters", 2016): its poles are the
// analogue ones sampled, its gain is exact at DC, at the centre and at half the rate, where the bilinear transform pinches
// it shut (+15 dB at 8 kHz: 3.3 dB out by 18 kHz at 44.1 kHz). Designed as a boost; a cut is the same filter upside down,
// so a cut undoes its boost
static Band matchedBell(double hz, double q, double db, double sr) {
    const bool cut = db < 0;
    const double G = s88m::pow(10.0, std::fabs(db) / 20), G2 = G * G, w0 = 2 * PI_ * std::min(hz, sr * 0.45) / sr, z = 1 / (2 * std::sqrt(G) * q);
    const double e = s88m::exp(-z * w0), r = std::sqrt(std::fabs(z * z - 1)) * w0;
    const double c = z <= 1 ? s88m::cos(r) : 0.5 * (s88m::exp(r) + s88m::exp(-r));
    const double a1 = -2 * e * c, a2 = e * e;
    const double sn = s88m::sin(w0 / 2), p1 = sn * sn, p0 = 1 - p1, p2 = 4 * p0 * p1;
    const double x = sr / 2 / std::min(hz, sr * 0.45), u = (1 - x * x) * (1 - x * x), top = (u + x * x * G / (q * q)) / (u + x * x / (G * q * q)); // (its power at half the rate)
    const double A0 = (1 + a1 + a2) * (1 + a1 + a2), A1 = (1 - a1 + a2) * (1 - a1 + a2), A2 = -4 * a2;
    const double B0 = A0, B1 = A1 * top, B2 = ((A0 * p0 + A1 * p1 + A2 * p2) * G2 - B0 * p0 - B1 * p1) / p2;
    const double W = 0.5 * (std::sqrt(B0) + std::sqrt(B1));
    const double b0 = 0.5 * (W + std::sqrt(std::max(0.0, W * W + B2))), b1 = 0.5 * (std::sqrt(B0) - std::sqrt(B1)), b2 = -B2 / (4 * b0);
    return cut ? fromZ(1 / b0, a1 / b0, a2 / b0, b1 / b0, b2 / b0) : fromZ(b0, b1, b2, a1, a2);
}
// The high shelf, matched (after Vicanek, "Matched Two-Pole Digital Shelving Filters", 2019): exact at DC, at half the
// rate and at two points between, chosen by the corner
static Band matchedShelf(double hz, double db, double sr) {
    const double fc = std::min(hz, sr * 0.45) / (sr / 2), g = s88m::pow(10.0, db / 20), f4 = fc * fc * fc * fc;
    auto h = [&](double x) { const double x4 = x * x * x * x; return (f4 + x4 * g) / (f4 + x4 / g); };
    const double ny = h(1), f1 = fc / std::sqrt(0.160 + 1.543 * fc * fc), f2 = fc / std::sqrt(0.947 + 3.806 * fc * fc), h1 = h(f1), h2 = h(f2);
    const double s1 = s88m::sin(PI_ / 2 * f1), s2 = s88m::sin(PI_ / 2 * f2), p1 = s1 * s1, p2 = s2 * s2;
    const double d1 = (h1 - 1) * (1 - p1), c11 = -p1 * d1, c12 = p1 * p1 * (ny - h1), d2 = (h2 - 1) * (1 - p2), c21 = -p2 * d2, c22 = p2 * p2 * (ny - h2);
    const double al = (c22 * d1 - c12 * d2) / (c11 * c22 - c12 * c21), A1 = (d1 - c11 * al) / c12, B1 = ny * A1, A2 = 0.25 * (al - A1), B2 = 0.25 * (al - B1);
    const double v = 0.5 * (1 + std::sqrt(A1)), w = 0.5 * (1 + std::sqrt(B1)), a0 = 0.5 * (v + std::sqrt(v * v + A2)), b0 = 0.5 * (w + std::sqrt(w * w + B2));
    return fromZ(b0 / a0, (1 - w) / a0, -0.25 * B2 / (b0 * a0), (1 - v) / a0, -0.25 * A2 / (a0 * a0));
}

Band design(int kind, double hz, double q, double db, double sr) {
    Band b;
    // (a boost or cut too small to divide by: under a hundredth of a decibel, where the two designs are the same)
    if (std::fabs(db) > 0.01 && kind == BELL) return matchedBell(hz, q, db, sr);
    if (std::fabs(db) > 0.01 && kind == HIGH_SHELF) return matchedShelf(hz, db, sr);
    const double A = s88m::pow(10.0, db / 40), w = s88m::tan(PI_ * std::min(hz, sr * 0.49) / sr);
    switch (kind) {
    case LOW_SHELF: // Simper: g = tan / sqrt(A), m1 = k (A - 1), m2 = A^2 - 1
        b.k = 1.4142135623730951;
        b.g = w / std::sqrt(A);
        b.m0 = 1; b.m1 = b.k * (A - 1); b.m2 = A * A - 1;
        break;
    case HIGH_SHELF: // g = tan * sqrt(A), m0 = A^2, m1 = k (1 - A) A, m2 = 1 - A^2
        b.k = 1.4142135623730951;
        b.g = w * std::sqrt(A);
        b.m0 = A * A; b.m1 = b.k * (1 - A) * A; b.m2 = 1 - A * A;
        break;
    case HIGH_PASS: // the SVF's high-pass, x - k band - low (Butterworth); hz 0: off, the input as it is
        b.k = 1.4142135623730951;
        b.g = s88m::tan(PI_ * std::min(hz > 0 ? hz : 20.0, sr * 0.49) / sr);
        b.m0 = 1; b.m1 = hz > 0 ? -b.k : 0; b.m2 = hz > 0 ? -1 : 0;
        break;
    case LOW_PASS: // the SVF's low (Butterworth); hz 0: off
        b.k = 1.4142135623730951;
        b.g = s88m::tan(PI_ * std::min(hz > 0 ? hz : 20000.0, sr * 0.49) / sr);
        b.m0 = hz > 0 ? 0 : 1; b.m1 = 0; b.m2 = hz > 0 ? 1 : 0;
        break;
    default: // the bell: k = 1 / (Q A), m1 = k (A^2 - 1)
        b.k = 1 / (q * A);
        b.g = w;
        b.m0 = 1; b.m1 = b.k * (A * A - 1); b.m2 = 0;
    }
    return b;
}

double response(const Band& b, double f, double sr) {
    // the SVF's low and band outputs, 1/D and s/D, D = s^2 + k s + 1, at s = j tan(pi f / sr) / g
    const std::complex<double> s(0, s88m::tan(PI_ * f / sr) / b.g);
    const std::complex<double> D = s * s + b.k * s + 1.0;
    return std::abs(b.m0 + (b.m1 * s + b.m2) / D);
}
double stripPower(const EqSettings& s, double f, double sr) {
    if (s.flat()) return 1;
    double g = 1;
    if (s.cut > 0) { const double r = response(design(HIGH_PASS, cutHz(s.cut), 0.7071, 0, sr), f, sr); g *= r * r; }
    if (s.top > 0) { const double r = response(design(LOW_PASS, topHz(s.top), 0.7071, 0, sr), f, sr); g *= r * r; }
    if (std::fabs(s.mid2 - 64) > 0) { const double r = response(design(BELL, midHz(s.mid2F), midQ(s.mid2Q), gainDb(s.mid2), sr), f, sr); g *= r * r; }
    const Band b[3] = { design(LOW_SHELF, lowHz(s.lowF), 0.7071, gainDb(s.low), sr), design(BELL, midHz(s.midF), midQ(s.midQ), gainDb(s.mid), sr),
                        design(HIGH_SHELF, highHz(s.highF), 0.7071, gainDb(s.high), sr) };
    for (const Band& x : b) { const double r = response(x, f, sr); g *= r * r; }
    return g;
}
} // namespace eq

void StripEq::prepare(double rate) { sr = rate; reset(); }

void StripEq::reset() {
    for (auto& a : ic1) a[0] = a[1] = 0;
    for (auto& a : ic2) a[0] = a[1] = 0;
    live = false;
}

void StripEq::designAll(const EqSettings& s, eq::Band* out) const {
    out[3] = eq::design(eq::HIGH_PASS, s.on ? eq::cutHz(s.cut) : 0, 0.7071, 0, sr);
    out[4] = eq::design(eq::BELL, eq::midHz(s.mid2F), eq::midQ(s.mid2Q), s.on ? eq::gainDb(s.mid2) : 0, sr);
    out[5] = eq::design(eq::LOW_PASS, s.on ? eq::topHz(s.top) : 0, 0.7071, 0, sr);
    out[0] = eq::design(eq::LOW_SHELF, eq::lowHz(s.lowF), 0.7071, s.on ? eq::gainDb(s.low) : 0, sr);
    out[1] = eq::design(eq::BELL, eq::midHz(s.midF), eq::midQ(s.midQ), s.on ? eq::gainDb(s.mid) : 0, sr);
    out[2] = eq::design(eq::HIGH_SHELF, eq::highHz(s.highF), 0.7071, s.on ? eq::gainDb(s.high) : 0, sr);
}

void StripEq::process(const EqSettings& s, float* L, float* R, int n) {
    if (s.flat() && !live) return; // bypassed: not a sample touched (the golden renders hold)
    if (live && s.same(last)) std::copy(prev, prev + BANDS, next);
    else { designAll(s, next); last = s; }
    if (!live) { std::copy(next, next + BANDS, prev); reset(); live = true; } // from flat: no glide from where it never was
    // the LOW CUT first (off at both ends of the block: not run, so the shelves alone are what they always were)
    // (the second bell and the HIGH CUT the same: not run at rest)
    int order[BANDS], runs = 0;
    for (int b : { 3, 0, 1, 4, 2, 5 }) {
        const bool rests = b == 3 || b == 4 ? !(prev[b].m1 != 0 || next[b].m1 != 0) : b == 5 && !(prev[b].m2 != 0 || next[b].m2 != 0);
        if (rests) ic1[b][0] = ic1[b][1] = ic2[b][0] = ic2[b][1] = 0;
        else order[runs++] = b;
    }
    const double inv = 1.0 / std::max(1, n);
    // a band that does not move in this block: its interpolation is its own value at every sample (p + (p - p) * f is
    // p), so its coefficients are worked out once here, the same numbers bit for bit (most blocks: an EQ held still)
    bool still[BANDS];
    double ca1[BANDS], ca2[BANDS], ca3[BANDS];
    for (int b = 0; b < BANDS; ++b) {
        const eq::Band& p = prev[b];
        const eq::Band& q = next[b];
        still[b] = p.g == q.g && p.k == q.k && p.m0 == q.m0 && p.m1 == q.m1 && p.m2 == q.m2;
        if (still[b]) { const double g = p.g, k = p.k; ca1[b] = 1 / (1 + g * (g + k)); ca2[b] = g * ca1[b]; ca3[b] = g * ca2[b]; }
    }
    for (int i = 0; i < n; ++i) {
        const double f = double(i + 1) * inv;
        double x[2] = { L[i], R[i] };
        for (int bi = 0; bi < runs; ++bi) {
            const int b = order[bi];
            const eq::Band& p = prev[b];
            const eq::Band& q = next[b];
            double m0, m1, m2, a1, a2, a3;
            if (still[b]) { m0 = p.m0; m1 = p.m1; m2 = p.m2; a1 = ca1[b]; a2 = ca2[b]; a3 = ca3[b]; }
            else {
                const double g = p.g + (q.g - p.g) * f, k = p.k + (q.k - p.k) * f;
                m0 = p.m0 + (q.m0 - p.m0) * f; m1 = p.m1 + (q.m1 - p.m1) * f; m2 = p.m2 + (q.m2 - p.m2) * f;
                a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
            }
            for (int c = 0; c < 2; ++c) {
                const double v0 = x[c], v3 = v0 - ic2[b][c];
                const double v1 = a1 * ic1[b][c] + a2 * v3, v2 = ic2[b][c] + a2 * ic1[b][c] + a3 * v3;
                ic1[b][c] = 2 * v1 - ic1[b][c];
                ic2[b][c] = 2 * v2 - ic2[b][c];
                x[c] = m0 * v0 + m1 * v1 + m2 * v2;
            }
        }
        L[i] = float(x[0]);
        R[i] = float(x[1]);
    }
    std::copy(next, next + BANDS, prev);
    if (s.flat()) live = false; // it has glided to flat: bypassed from the next block (the state starts clean then)
}

} // namespace s88
