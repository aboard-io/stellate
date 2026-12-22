// STELLATE 88: the tempo curve (Tempo.h).
#include "Tempo.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

const char* const TEMPO_TO_NAMES[TEMPO_TO_COUNT] = { "HOLD", "LINE", "LATE", "EARLY" };

namespace {
constexpr double TAU = 6.283185307179586;
// five-point Gauss-Legendre on 0..1: exact to a degree-9 polynomial, and a sixteenth of any curve here is close to one
constexpr double GX[5] = { 0.046910077030668, 0.23076534494715845, 0.5, 0.7692346550528415, 0.953089922969332 };
constexpr double GW[5] = { 0.11846344252809454, 0.23931433524968324, 0.28444444444444444, 0.23931433524968324, 0.11846344252809454 };
} // namespace

void TempoMap::clear() { segs.clear(); segOf.clear(); cum.clear(); swell = 0; cells = 0; unit = false; }

double TempoMap::lengthIn(int cell, double f) const {
    double b = 1;
    const double p = double(cell) + f;
    if (!unit) {
        const Seg& s = segs[size_t(segOf[size_t(cell)])];
        b = s.b0;
        if (s.to > TEMPO_HOLD && s.b1 != s.b0) {
            const double x = (p - s.at) / (s.end - s.at);
            b += (s.b1 - s.b0) * (s.to == TEMPO_LATE ? x * x : s.to == TEMPO_EARLY ? x * (2 - x) : x);
        }
    }
    const double t = 15 / b;
    return swell == 0 ? t : t * (1 - swell * s88m::sin(TAU * ((double(cell % 16) + f) / 16)));
}

double TempoMap::within(int cell, double f) const {
    double t = 0;
    for (int i = 0; i < 5; ++i) t += GW[i] * lengthIn(cell, GX[i] * f);
    return t * f;
}

void TempoMap::makeSwell(double sw) {
    clear();
    if (sw == 0) return;
    swell = std::clamp(sw, -50.0, 50.0) / 100;
    unit = true;
    cells = 16;
    cum.assign(17, 0.0);
    for (int c = 0; c < 16; ++c) cum[size_t(c) + 1] = cum[size_t(c)] + within(c, 1);
}

void TempoMap::make(double bpm, const std::vector<TempoPoint>& points, double sw, int n) {
    clear();
    if (n <= 0 || n > maxCells || points.empty()) return;
    cells = n;
    swell = std::clamp(sw, -50.0, 50.0) / 100;
    if (points[0].at > 0) segs.push_back({ 0, double(points[0].at), bpm, bpm, TEMPO_HOLD });
    for (size_t i = 0; i < points.size(); ++i) {
        const TempoPoint& p = points[i];
        const bool last = i + 1 >= points.size();
        const double end = last ? 1e18 : double(points[i + 1].at);
        if (end <= p.at) continue; // (two points at one place: the way in to the first, the way out of the last)
        segs.push_back({ double(p.at), end, p.bpm, last ? p.bpm : points[i + 1].bpm, last ? int(TEMPO_HOLD) : p.to });
    }
    segOf.resize(size_t(n));
    cum.assign(size_t(n) + 1, 0.0);
    int s = 0;
    for (int c = 0; c < n; ++c) {
        while (double(c) >= segs[size_t(s)].end) ++s;
        segOf[size_t(c)] = s;
        cum[size_t(c) + 1] = cum[size_t(c)] + within(c, 1);
    }
}

double TempoMap::at(double p) const {
    const double L = double(cells), pass = std::floor(p / L);
    const double q = std::clamp(p - pass * L, 0.0, L);
    const int c = std::min(int(q), cells - 1);
    const double f = q - double(c);
    return pass * cum.back() + cum[size_t(c)] + (f > 0 ? within(c, f) : 0);
}

double TempoMap::place(double t) const {
    const double T = cum.back(), pass = std::floor(t / T);
    const double r = std::clamp(t - pass * T, 0.0, T);
    const int c = std::clamp(int(std::upper_bound(cum.begin(), cum.end(), r) - cum.begin()) - 1, 0, cells - 1);
    const double want = r - cum[size_t(c)];
    double f = std::clamp(want / (cum[size_t(c) + 1] - cum[size_t(c)]), 0.0, 1.0);
    for (int i = 0; i < 12; ++i) { // (Newton: the slope is the length itself, so two or three reach a double's end)
        const double d = (within(c, f) - want) / lengthIn(c, f);
        f = std::clamp(f - d, 0.0, 1.0);
        if (std::fabs(d) < 1e-13) break;
    }
    return pass * double(cells) + double(c) + f;
}

double TempoMap::length(double p) const {
    const double L = double(cells), q = std::clamp(p - std::floor(p / L) * L, 0.0, L);
    const int c = std::min(int(q), cells - 1);
    return lengthIn(c, q - double(c));
}

double TempoMap::steady(double a, double b) const {
    if (swell != 0 || unit || segs.empty()) return 0;
    double one = 0;
    for (const Seg& s : segs) {
        if (s.end <= a + 1e-9 || s.at >= b - 1e-9) continue;
        if (s.to > TEMPO_HOLD && s.b1 != s.b0) return 0;
        if (one != 0 && s.b0 != one) return 0;
        one = s.b0;
    }
    return one;
}

} // namespace s88
