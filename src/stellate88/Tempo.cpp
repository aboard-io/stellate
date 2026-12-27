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

void TempoMap::clear() { segs.clear(); segOf.clear(); cum.clear(); breaths.clear(); first = whole = 0; swell = 0; cells = 0; unit = false; }

double TempoMap::tempoIn(int cell, double f) const {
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
    return b;
}

double TempoMap::lengthIn(int cell, double f) const {
    const double t = 15 / tempoIn(cell, f);
    return swell == 0 ? t : t * (1 - swell * s88m::sin(TAU * ((double(cell % 16) + f) / 16)));
}

double TempoMap::within(int cell, double f) const {
    double t = 0;
    for (int i = 0; i < 5; ++i) t += GW[i] * lengthIn(cell, GX[i] * f);
    return t * f;
}

void TempoMap::makeSwell(double sw) {
    clear();
    if (sw != 0) makeSteady(sw, 16);
}

void TempoMap::makeSteady(double sw, int n) {
    clear();
    if (n <= 0 || n > maxCells) return;
    swell = std::clamp(sw, -50.0, 50.0) / 100;
    unit = true;
    cells = n;
    cum.assign(size_t(n) + 1, 0.0);
    for (int c = 0; c < n; ++c) cum[size_t(c) + 1] = cum[size_t(c)] + within(c, 1);
    whole = cum.back();
}

void TempoMap::breathe(const std::vector<Breath>& list) {
    if (!on()) return;
    breaths.clear();
    for (const Breath& b : list)
        if (b.late > 0 && b.at > 0 && b.at <= double(cells) && (breaths.empty() || b.at > breaths.back().at)) breaths.push_back(b);
    const std::vector<Breath> asked = breaths;
    for (size_t i = 0; i < asked.size(); ++i) {
        double near = APART;
        if (i > 0) near = std::min(near, asked[i].at - asked[i - 1].at);
        if (i + 1 < asked.size()) near = std::min(near, asked[i + 1].at - asked[i].at);
        breaths[i].late *= near / APART;
    }
    first = late(0);
    whole = plain(double(cells) + late(double(cells)) - first);
}

double TempoMap::late(double p, double* slope) const {
    double out = 0, turn = 0;
    for (auto b = std::upper_bound(breaths.begin(), breaths.end(), p - AFTER, [](double x, const Breath& y) { return x < y.at; }); b != breaths.end() && b->at < p + BEFORE; ++b) {
        const double d = p - b->at, over = d <= 0 ? BEFORE : AFTER, u = 1 - std::fabs(d) / over;
        out += b->late * u * u;
        turn += b->late * 2 * u / (d <= 0 ? over : -over);
    }
    if (slope != nullptr) *slope = turn;
    return out;
}

double TempoMap::plain(double p) const {
    const int c = std::clamp(int(p), 0, cells - 1);
    const double f = p - double(c);
    return cum[size_t(c)] + (f > 1 ? within(c, 1) + (f - 1) * lengthIn(c, 1) : f > 0 ? within(c, f) : 0);
}

double TempoMap::unplain(double t) const {
    if (t > cum.back()) return double(cells) + (t - cum.back()) / lengthIn(cells - 1, 1);
    const int c = std::clamp(int(std::upper_bound(cum.begin(), cum.end(), t) - cum.begin()) - 1, 0, cells - 1);
    const double want = t - cum[size_t(c)];
    double f = std::clamp(want / (cum[size_t(c) + 1] - cum[size_t(c)]), 0.0, 1.0);
    for (int i = 0; i < 12; ++i) { // (Newton: the slope is the length itself, so two or three reach a double's end)
        const double d = (within(c, f) - want) / lengthIn(c, f);
        f = std::clamp(f - d, 0.0, 1.0);
        if (std::fabs(d) < 1e-13) break;
    }
    return double(c) + f;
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
    whole = cum.back();
}

double TempoMap::at(double p) const {
    const double L = double(cells), pass = std::floor(p / L), q = std::clamp(p - pass * L, 0.0, L);
    return pass * whole + plain(breaths.empty() ? q : q + late(q) - first);
}

double TempoMap::place(double t) const {
    const double L = double(cells), pass = std::floor(t / whole);
    const double want = unplain(std::clamp(t - pass * whole, 0.0, whole));
    if (breaths.empty()) return pass * L + want;
    // (the place whose lateness brings it there: Newton between two sides, for the slope has corners)
    double lo = 0, hi = L, q = std::min(want, L);
    for (int i = 0; i < 60; ++i) {
        double slope = 0;
        const double off = q + late(q, &slope) - first - want;
        (off > 0 ? hi : lo) = q;
        if (std::fabs(off) < 1e-11) break;
        q -= off / (1 + slope);
        if (q < lo || q > hi) q = (lo + hi) / 2;
    }
    return pass * L + q;
}

double TempoMap::length(double p) const {
    const double L = double(cells);
    double q = std::clamp(p - std::floor(p / L) * L, 0.0, L), slope = 0;
    if (!breaths.empty()) q += late(q, &slope) - first;
    const int c = std::min(int(q), cells - 1);
    return lengthIn(c, std::min(1.0, q - double(c))) * (1 + slope);
}

double TempoMap::written(double p) const {
    if (unit || !on()) return 1;
    const double L = double(cells), q = std::clamp(p - std::floor(p / L) * L, 0.0, L);
    const int c = std::min(int(q), cells - 1);
    return bpmIn(tempoIn(c, std::min(1.0, q - double(c))));
}

double TempoMap::steady(double a, double b) const {
    if (swell != 0 || !on() || b <= a) return 0;
    const double L = double(cells);
    double one = 0;
    for (double pass = std::floor(a / L); pass * L < b; ++pass) { // (each pass of the song it reaches into)
        const double from = std::max(0.0, a - pass * L), to = std::min(L, b - pass * L);
        for (const Breath& w : breaths) if (w.at + AFTER > from && w.at - BEFORE < to) return 0;
        if (unit) { one = 1; continue; }
        for (const Seg& s : segs) {
            if (s.end <= from - first + 1e-9 || s.at >= to - first - 1e-9) continue;
            if (s.to > TEMPO_HOLD && s.b1 != s.b0) return 0;
            if (one != 0 && s.b0 != one) return 0;
            one = s.b0;
        }
    }
    return one;
}

} // namespace s88
