// Measures shared by tests/portnet.cpp, tests/instrument.cpp and tools/port_render.cpp: YIN, rms, levels, a DFT
// magnitude, peaks, an envelope and a line fit, a WAV writer.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

namespace pm {

constexpr double PI = 3.14159265358979323846;

// YIN (de Cheveigne and Kawahara 2002) over [start, start + W + tmax): the period between f/2.2 and 4.5 f
struct Pitch { double hz = 0, ap = 1; };
inline Pitch yin(const std::vector<double>& x, int start, double sr, double hz, double lo = 2.2, double hi = 4.5) {
    const int tmin = std::max(2, int(sr / (hz * hi))), tmax = int(sr / (hz / lo));
    const int W = std::max(2 * tmax, int(0.04 * sr));
    if (start < 0 || start + W + tmax + 2 > int(x.size())) return {};
    std::vector<double> d(size_t(tmax + 2), 0.0);
    for (int t = 1; t <= tmax + 1; ++t) {
        double s = 0;
        for (int i = 0; i < W; ++i) { const double e = x[size_t(start + i)] - x[size_t(start + i + t)]; s += e * e; }
        d[size_t(t)] = s;
    }
    std::vector<double> dn(d.size(), 1.0);
    double run = 0;
    for (int t = 1; t <= tmax + 1; ++t) { run += d[size_t(t)]; dn[size_t(t)] = run > 0 ? d[size_t(t)] * t / run : 1; }
    int best = -1;
    for (int t = tmin; t <= tmax; ++t)
        if (dn[size_t(t)] < 0.15) { while (t + 1 <= tmax && dn[size_t(t + 1)] < dn[size_t(t)]) ++t; best = t; break; }
    if (best < 0) { best = tmin; for (int t = tmin; t <= tmax; ++t) if (dn[size_t(t)] < dn[size_t(best)]) best = t; }
    double tt = best;
    if (best > 1 && best < tmax) {
        const double a = dn[size_t(best - 1)], b = dn[size_t(best)], c = dn[size_t(best + 1)], den = a - 2 * b + c;
        if (den > 0) tt = best + 0.5 * (a - c) / den;
    }
    return { sr / tt, dn[size_t(best)] };
}
inline double rms(const std::vector<double>& x, int a, int b) {
    double s = 0;
    a = std::max(0, a);
    b = std::min(b, int(x.size()));
    for (int i = a; i < b; ++i) s += x[size_t(i)] * x[size_t(i)];
    return b > a ? std::sqrt(s / (b - a)) : 0;
}
inline double sq2(double v) { return v * v; }
inline double db(double v) { return 20 * std::log10(std::max(v, 1e-15)); }
inline double cents(double f, double ref) { return f > 0 && ref > 0 ? 1200 * std::log2(f / ref) : 0; }

// the magnitude at f over [a, a + n) with a Hann window
inline double mag(const std::vector<double>& x, int a, int n, double f, double sr) {
    const double w = 2 * PI * f / sr;
    double s1 = 0, s2 = 0;
    const double c = 2 * std::cos(w);
    for (int i = 0; i < n && a + i < int(x.size()); ++i) {
        const double win = 0.5 - 0.5 * std::cos(2 * PI * i / n);
        const double s0 = x[size_t(a + i)] * win + c * s1 - s2;
        s2 = s1; s1 = s0;
    }
    return std::sqrt(std::max(0.0, s1 * s1 + s2 * s2 - c * s1 * s2)) / n;
}
// the lowest partial near hz (within 40 cents), by the top of its peak over [a, a + n): what a note with partials that
// are not harmonics is tuned by. ap: 0 where it stands out (within 34 dB of the strongest of the first eight), else 1
inline Pitch partial(const std::vector<double>& x, int a, int n, double sr, double hz) {
    n = std::min(n, int(x.size()) - a);
    if (n < 256) return {};
    const double step = std::min(0.004, 0.25 * sr / n / hz); // (a fraction of the peak's width)
    double best = hz, top = 0;
    for (double r = -0.0235; r <= 0.0245; r += step) { const double m = mag(x, a, n, hz * (1 + r), sr); if (m > top) { top = m; best = hz * (1 + r); } }
    const double h = hz * step, l = db(mag(x, a, n, best - h, sr)), c = db(top), u = db(mag(x, a, n, best + h, sr)), den = l - 2 * c + u;
    if (den < 0) best += h * std::max(-1.0, std::min(1.0, 0.5 * (l - u) / den));
    double strongest = top;
    for (int k = 2; k <= 8 && k * hz < 0.45 * sr; ++k)
        for (double r = -0.02; r <= 0.02; r += std::max(0.0005, 0.5 * sr / n / (k * hz))) strongest = std::max(strongest, mag(x, a, n, k * hz * (1 + r), sr));
    const bool edge = std::fabs(best / hz - 1) > 0.022;
    return { best, !edge && db(top) > db(strongest) - 34 ? 0.0 : 1.0 };
}
// the note whose first six harmonics stand out most over [a, a + n), within 40 cents of hz: for a sound with an exact
// string in it and others beside it whose partials are off (a prepared string, a board's own tone under the bass). Each
// harmonic votes by the root of its level. ap: 0 found, 1 at the edge of the search
inline Pitch comb(const std::vector<double>& x, int a, int n, double sr, double hz) {
    n = std::min(n, int(x.size()) - a);
    if (n < 256) return {};
    constexpr int R = 160;
    const double d = 0.0235 / R;
    std::vector<double> sum(2 * R + 1, 0.0), m(2 * R + 1);
    for (int k = 1; k <= 6 && k * hz < 0.45 * sr; ++k) {
        double top = 0;
        for (int i = 0; i <= 2 * R; ++i) top = std::max(top, m[size_t(i)] = mag(x, a, n, k * hz * (1 + (i - R) * d), sr));
        if (top > 0) for (int i = 0; i <= 2 * R; ++i) sum[size_t(i)] += m[size_t(i)] / std::sqrt(top);
    }
    int b = 0;
    for (int i = 0; i <= 2 * R; ++i) if (sum[size_t(i)] > sum[size_t(b)]) b = i;
    if (b < 3 || b > 2 * R - 3) return { hz * (1 + (b - R) * d), 1.0 };
    const double l = sum[size_t(b - 1)], c = sum[size_t(b)], u = sum[size_t(b + 1)], den = l - 2 * c + u;
    return { hz * (1 + (b - R + (den < 0 ? 0.5 * (l - u) / den : 0)) * d), 0.0 };
}
// the spectrum's peaks between f1 and f2 (step df), strongest first, at most k, each refined by a parabola
inline std::vector<std::pair<double, double>> peaks(const std::vector<double>& x, int a, int n, double sr, double f1, double f2,
                                                     double df, int k, double minDb = -60) {
    std::vector<double> m;
    for (double f = f1; f <= f2; f += df) m.push_back(db(mag(x, a, n, f, sr)));
    double top = -1e9;
    for (double v : m) top = std::max(top, v);
    std::vector<std::pair<double, double>> p;
    for (size_t i = 1; i + 1 < m.size(); ++i)
        if (m[i] > m[i - 1] && m[i] >= m[i + 1] && m[i] > top + minDb) {
            const double a2 = m[i - 1], b = m[i], c = m[i + 1], den = a2 - 2 * b + c;
            const double off = den < 0 ? 0.5 * (a2 - c) / den : 0;
            p.push_back({ f1 + (double(i) + off) * df, b });
        }
    std::sort(p.begin(), p.end(), [](auto& u, auto& v) { return u.second > v.second; });
    if (int(p.size()) > k) p.resize(size_t(k));
    return p;
}
// the level (dB) every `hop` samples, a window of `win`
inline std::vector<double> envelope(const std::vector<double>& x, int win, int hop) {
    std::vector<double> e;
    for (int a = 0; a + win <= int(x.size()); a += hop) e.push_back(db(rms(x, a, a + win)));
    return e;
}
// least squares slope of y over [i0, i1) (per index)
inline double slope(const std::vector<double>& y, int i0, int i1) {
    i1 = std::min(i1, int(y.size()));
    double sx = 0, sy = 0, sxx = 0, sxy = 0;
    const int n = i1 - i0;
    if (n < 2) return 0;
    for (int i = i0; i < i1; ++i) { sx += i; sy += y[size_t(i)]; sxx += double(i) * i; sxy += i * y[size_t(i)]; }
    return (n * sxy - sx * sy) / (n * sxx - sx * sx);
}

inline bool writeWav(const std::string& path, const std::vector<float>& x, int sr) {
    FILE* f = std::fopen(path.c_str(), "wb");
    if (!f) return false;
    const uint32_t n = uint32_t(x.size()), bytes = n * 2;
    auto u32 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); };
    auto u16 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
    std::fwrite("RIFF", 1, 4, f); u32(36 + bytes); std::fwrite("WAVEfmt ", 1, 8, f);
    u32(16); u16(1); u16(1); u32(uint32_t(sr)); u32(uint32_t(sr) * 2); u16(2); u16(16);
    std::fwrite("data", 1, 4, f); u32(bytes);
    for (float v : x) { const float c = std::max(-1.f, std::min(1.f, v)); const int16_t s = int16_t(std::lround(c * 32767)); std::fwrite(&s, 2, 1, f); }
    std::fclose(f);
    return true;
}
// a whole take scaled so its peak is -1 dBFS, with short fades (the parts' levels are physical, not audio)
inline std::vector<float> normalise(const std::vector<double>& x, double peakDb = -1) {
    double p = 1e-30;
    for (double v : x) p = std::max(p, std::fabs(v));
    const double g = std::pow(10.0, peakDb / 20) / p;
    std::vector<float> o(x.size());
    for (size_t i = 0; i < x.size(); ++i) o[i] = float(x[i] * g);
    return o;
}

} // namespace pm
