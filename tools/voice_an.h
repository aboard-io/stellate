// The sung voice analysed for copy synthesis and for the SUNG engine's tables (docs/VOICE.md): a recording read, frame
// by frame (5 ms), into f0 (YIN with octave checks), the harmonics' complex amplitudes at k f0 up to 10 kHz (projected
// on the f0 track's own phase, so a vibrato's chirp is followed by every harmonic), the residual noise in ERB bands with
// its pitch-synchronous modulation (breath pulses with the glottis), and the level. Header-only, used by
// tools/voice_copy.cpp and tools/voice_fit.cpp. Measurement only: nothing here ships.
#pragma once
#include <algorithm>
#include <cmath>
#include <complex>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <string>
#include <vector>

namespace van {

using cd = std::complex<double>;
constexpr double PI = 3.14159265358979323846;
constexpr double HOP_S = 0.005; // the frame hop
constexpr double FMAX = 10000;  // the harmonics and the bands go to here
constexpr int NB = 20;          // the noise's bands

// ------------------------------------------------------------------ WAV in and out (PCM 16/24/32, float32; mixed to mono)
inline bool readWav(const std::string& path, std::vector<float>& x, double& sr) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    std::vector<char> b((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    if (b.size() < 44 || std::memcmp(b.data(), "RIFF", 4) != 0) return false;
    auto u16 = [&](size_t p) { return uint16_t(uint8_t(b[p]) | uint8_t(b[p + 1]) << 8); };
    auto u32 = [&](size_t p) { return uint32_t(u16(p)) | uint32_t(u16(p + 2)) << 16; };
    size_t p = 12;
    int fmt = 1, ch = 1, bits = 16;
    while (p + 8 <= b.size()) {
        const uint32_t n = u32(p + 4);
        if (std::memcmp(&b[p], "fmt ", 4) == 0) { fmt = u16(p + 8); ch = u16(p + 10); sr = u32(p + 12); bits = u16(p + 22); if (fmt == 0xFFFE) fmt = u16(p + 32); }
        else if (std::memcmp(&b[p], "data", 4) == 0) {
            const size_t bytes = std::min<size_t>(n, b.size() - p - 8), bps = size_t(bits / 8), frames = bytes / (bps * size_t(ch));
            x.assign(frames, 0.f);
            const char* d = &b[p + 8];
            for (size_t i = 0; i < frames; ++i) {
                double s = 0;
                for (int c = 0; c < ch; ++c) {
                    const char* q = d + (i * size_t(ch) + size_t(c)) * bps;
                    double v = 0;
                    if (fmt == 3 && bits == 32) { float fv; std::memcpy(&fv, q, 4); v = fv; }
                    else if (bits == 16) v = int16_t(uint16_t(uint8_t(q[0]) | uint8_t(q[1]) << 8)) / 32768.0;
                    else if (bits == 24) v = double(int32_t((uint32_t(uint8_t(q[0])) << 8) | (uint32_t(uint8_t(q[1])) << 16) | (uint32_t(uint8_t(q[2])) << 24))) / 2147483648.0;
                    else if (bits == 32) { int32_t iv; std::memcpy(&iv, q, 4); v = iv / 2147483648.0; }
                    s += v;
                }
                x[i] = float(s / ch);
            }
            return true;
        }
        p += 8 + n + (n & 1);
    }
    return false;
}
inline void writeWav(const std::string& path, const std::vector<float>& x, double sr) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write(reinterpret_cast<const char*>(&v), 4); };
    auto u16 = [&](uint16_t v) { f.write(reinterpret_cast<const char*>(&v), 2); };
    const uint32_t bytes = uint32_t(x.size() * 2);
    f.write("RIFF", 4); u32(36 + bytes); f.write("WAVEfmt ", 8); u32(16); u16(1); u16(1); u32(uint32_t(sr)); u32(uint32_t(sr) * 2); u16(2); u16(16);
    f.write("data", 4); u32(bytes);
    for (float v : x) u16(uint16_t(int16_t(std::lround(std::clamp(v, -1.f, 1.f) * 32767))));
}

// ------------------------------------------------------------------ FFT (radix 2, in place)
inline void fft(std::vector<cd>& a, bool inv = false) {
    const size_t n = a.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap(a[i], a[j]);
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double ang = 2 * PI / double(len) * (inv ? 1 : -1);
        const cd wl(std::cos(ang), std::sin(ang));
        for (size_t i = 0; i < n; i += len) {
            cd w(1);
            for (size_t j = 0; j < len / 2; ++j) { const cd u = a[i + j], v = a[i + j + len / 2] * w; a[i + j] = u + v; a[i + j + len / 2] = u - v; w *= wl; }
        }
    }
    if (inv) for (cd& v : a) v /= double(n);
}

inline double erbNum(double f) { return 21.4 * std::log10(1 + 0.00437 * f); }
inline double erbHz(double e) { return (std::pow(10.0, e / 21.4) - 1) / 0.00437; }
inline double db(double p) { return 10 * std::log10(std::max(1e-20, p)); }

// a two-pole band-pass, unity at its centre; two in a row for the bands
struct Bp2 {
    double g = 0, b = 0, c = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    void set(double f, double bw, double sr) { const double r = std::exp(-PI * bw / sr); b = 2 * r * std::cos(2 * PI * f / sr); c = -r * r; g = (1 - r * r) / 2; }
    double run(double x) { const double y = g * (x - x2) + b * y1 + c * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
};
struct Bands {
    double lo[NB], hi[NB], fc[NB], cal[NB];
    Bp2 f[NB][2];
    explicit Bands(double sr) {
        const double top = std::min(FMAX, 0.47 * sr), e0 = erbNum(80), e1 = erbNum(top);
        for (int b = 0; b < NB; ++b) {
            lo[b] = erbHz(e0 + (e1 - e0) * b / NB); hi[b] = erbHz(e0 + (e1 - e0) * (b + 1) / NB); fc[b] = std::sqrt(lo[b] * hi[b]);
            for (auto& q : f[b]) q.set(fc[b], (hi[b] - lo[b]) * 1.3, sr);
        }
        // calibrated on white noise of unit variance: each band's output power
        uint32_t s = 7;
        std::vector<double> p(NB, 0);
        const int N = int(sr * 2);
        for (int i = 0; i < N; ++i) {
            s = s * 1664525u + 1013904223u;
            const double w = (double(int32_t(s)) / 2147483648.0) * std::sqrt(3.0);
            for (int b = 0; b < NB; ++b) { const double y = f[b][1].run(f[b][0].run(w)); if (i > N / 10) p[b] += y * y; }
        }
        for (int b = 0; b < NB; ++b) { cal[b] = p[b] / (N - N / 10 - 1); f[b][0] = f[b][1] = Bp2(); f[b][0].set(fc[b], (hi[b] - lo[b]) * 1.3, sr); f[b][1].set(fc[b], (hi[b] - lo[b]) * 1.3, sr); }
    }
    void reset() { for (auto& b : f) for (auto& q : b) { q.x1 = q.x2 = q.y1 = q.y2 = 0; } }
};

struct Frame {
    double t = 0, f0 = 0, yin = 1, rms = 0;
    bool voiced = false;
    std::vector<cd> h; // harmonic k+1's complex amplitude (x ~ sum |h| cos(k Phi + arg h))
    double np[NB] = {}, nm[NB] = {}, nph[NB] = {}; // the noise per band: power, pitch-synchronous power modulation 0..2, its phase
    double hp = 0, npow = 0; // harmonic and noise power (the noise: its power within the bands, 80 Hz .. 10 kHz)
    double wq = 0;           // the harmonic window's sum w^2 / (sum w)^2: how much noise a harmonic's estimate takes in
    double hnr() const { return db(hp) - db(npow); }
};

struct Analysis {
    double sr = 44100;
    std::vector<float> x;
    std::vector<Frame> fr;
    std::vector<double> phi, f0s; // per sample: the f0 track's phase (radians) and f0
    std::vector<float> harm, resid;
    double peakRms = 0;
};

// ------------------------------------------------------------------ f0: YIN on 23 ms, FFT correlation, octave checks
inline void trackF0(Analysis& A, double fmin = 55, double fmax = 1300) {
    const double sr = A.sr;
    const int W = int(std::lround(0.0232 * sr)), tmin = int(sr / fmax), tmax = int(sr / fmin);
    size_t N = 1;
    while (N < size_t(W + tmax + 2)) N <<= 1;
    const auto& x = A.x;
    const int nF = int(double(x.size()) / sr / HOP_S);
    A.fr.assign(size_t(std::max(0, nF)), Frame());
    std::vector<double> sq(x.size() + 1, 0);
    for (size_t i = 0; i < x.size(); ++i) sq[i + 1] = sq[i] + double(x[i]) * x[i];
    std::vector<cd> a(N), b(N);
    std::vector<double> d(size_t(tmax + 2)), dn(size_t(tmax + 2));
    std::vector<std::vector<double>> dnAll(A.fr.size());
    for (int j = 0; j < nF; ++j) {
        Frame& F = A.fr[size_t(j)];
        F.t = j * HOP_S;
        const long c = long(F.t * sr), s0 = c - (W + tmax) / 2;
        auto at = [&](long i) { return i >= 0 && i < long(x.size()) ? double(x[size_t(i)]) : 0.0; };
        {   // the level: a 20 ms Hann window
            const int L = int(0.02 * sr);
            double e = 0, ws = 0;
            for (int i = 0; i < L; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / L); e += w * at(c - L / 2 + i) * at(c - L / 2 + i); ws += w; }
            F.rms = std::sqrt(e / ws);
            A.peakRms = std::max(A.peakRms, F.rms);
        }
        for (size_t i = 0; i < N; ++i) { a[i] = i < size_t(W) ? at(s0 + long(i)) : 0.0; b[i] = i < size_t(W + tmax) ? at(s0 + long(i)) : 0.0; }
        fft(a); fft(b);
        for (size_t i = 0; i < N; ++i) a[i] = std::conj(a[i]) * b[i];
        fft(a, true);
        auto e = [&](long from, long len) { const long p0 = std::clamp(from, 0L, long(x.size())), p1 = std::clamp(from + len, 0L, long(x.size())); return sq[size_t(p1)] - sq[size_t(p0)]; };
        const double e0 = e(s0, W);
        double run = 0;
        dn[0] = 1;
        for (int t = 1; t <= tmax; ++t) {
            d[size_t(t)] = std::max(0.0, e0 + e(s0 + t, W) - 2 * a[size_t(t)].real());
            run += d[size_t(t)];
            dn[size_t(t)] = run > 0 ? d[size_t(t)] * t / run : 1;
        }
        int best = -1;
        for (int t = tmin; t < tmax; ++t)
            if (dn[size_t(t)] < 0.15 && dn[size_t(t)] <= dn[size_t(t - 1)] && dn[size_t(t)] <= dn[size_t(t + 1)]) { best = t; break; }
        if (best < 0) { // (a noisy voice: no dip under the threshold. Its period's multiples dip about as deep as the period
            // itself, so the deepest may be a multiple: the first dip near the deepest's depth is taken)
            int g = tmin;
            for (int t = tmin; t < tmax; ++t) if (dn[size_t(t)] < dn[size_t(g)]) g = t;
            const double th = std::min(0.6, dn[size_t(g)] * 1.25 + 0.05);
            best = g;
            for (int t = tmin + 1; t < g; ++t) if (dn[size_t(t)] < th && dn[size_t(t)] <= dn[size_t(t - 1)] && dn[size_t(t)] <= dn[size_t(t + 1)]) { best = t; break; }
        }
        // (a dip under the threshold that is only a ripple on the way down to a deeper one: take the deeper one)
        while (best + 1 < tmax && dn[size_t(best + 1)] < dn[size_t(best)]) ++best;
        double tau = best;
        if (best > tmin && best < tmax - 1) { const double y0 = dn[size_t(best - 1)], y1 = dn[size_t(best)], y2 = dn[size_t(best + 1)], den = y0 - 2 * y1 + y2; if (den > 1e-12) tau += 0.5 * (y0 - y2) / den; }
        F.f0 = sr / tau;
        // an octave too high? (YIN's first dip at half the period when the odd harmonics are weak): the power at the odd
        // multiples of f0 / 2 against that at the multiples of f0, under a 4-period window of the half pitch
        {
            const double fh = F.f0 / 2;
            if (fh >= fmin) {
                const int Lw = std::min(int(4 * sr / fh), W + tmax);
                // (and against the quarter positions, odd multiples of f0 / 4, where neither pitch has a harmonic: in a
                // noisy voice the half positions carry the noise's power too, and only power over that is a harmonic)
                double po = 0, pe = 0, pq = 0;
                for (int k = 1; k <= 24; ++k) {
                    const double w0 = 2 * PI * fh / 2 * k / sr;
                    cd acc = 0;
                    for (int i = 0; i < Lw; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / Lw); acc += w * at(c - Lw / 2 + i) * std::polar(1.0, -w0 * i); }
                    (k & 1 ? pq : (k / 2) & 1 ? po : pe) += std::norm(acc);
                }
                if (po > 0.03 * pe && po > 4 * pq) { F.f0 = fh; tau *= 2; }
            }
        }
        F.yin = dn[size_t(best)];
        dnAll[size_t(j)] = std::vector<double>(dn.begin(), dn.begin() + tmax + 1);
    }
    for (Frame& F : A.fr) F.voiced = F.yin < 0.3 && F.rms > A.peakRms * std::pow(10.0, -40 / 20.0);
    // octave checks: against the median of the voiced frames 150 ms around; a frame an octave off takes the dip near
    // the other lag if it is a dip at all
    std::vector<double> lf(A.fr.size(), 0);
    for (size_t j = 0; j < A.fr.size(); ++j) lf[j] = std::log2(A.fr[j].f0);
    for (int pass = 0; pass < 2; ++pass)
        for (size_t j = 0; j < A.fr.size(); ++j) {
            if (!A.fr[j].voiced) continue;
            std::vector<double> nb;
            for (long k = long(j) - 30; k <= long(j) + 30; ++k) if (k >= 0 && k < long(A.fr.size()) && A.fr[size_t(k)].voiced) nb.push_back(lf[size_t(k)]);
            std::nth_element(nb.begin(), nb.begin() + long(nb.size() / 2), nb.end());
            const double med = nb[nb.size() / 2], dlt = lf[j] - med;
            if (std::fabs(std::fabs(dlt) - 1) < 0.3) {
                const double want = sr / std::exp2(lf[j] - std::round(dlt));
                const auto& dd = dnAll[j];
                int bt = -1;
                for (int t = std::max(tmin, int(want * 0.85)); t <= std::min(tmax - 1, int(want * 1.15) + 1); ++t) if (bt < 0 || dd[size_t(t)] < dd[size_t(bt)]) bt = t;
                if (bt > 0 && dd[size_t(bt)] < 0.5) {
                    double tau = bt;
                    if (bt > 1 && bt < tmax - 1) { const double y0 = dd[size_t(bt - 1)], y1 = dd[size_t(bt)], y2 = dd[size_t(bt + 1)], den = y0 - 2 * y1 + y2; if (den > 1e-12) tau += 0.5 * (y0 - y2) / den; }
                    A.fr[j].f0 = sr / tau;
                    lf[j] = std::log2(A.fr[j].f0);
                }
            }
        }
    // a 3-frame median on the voiced track
    std::vector<double> sm(A.fr.size());
    for (size_t j = 0; j < A.fr.size(); ++j) {
        double v[3]; int n = 0;
        for (long k = long(j) - 1; k <= long(j) + 1; ++k) if (k >= 0 && k < long(A.fr.size()) && A.fr[size_t(k)].voiced) v[n++] = A.fr[size_t(k)].f0;
        std::sort(v, v + n);
        sm[j] = n ? v[n / 2] : A.fr[j].f0;
    }
    for (size_t j = 0; j < A.fr.size(); ++j) if (A.fr[j].voiced) A.fr[j].f0 = sm[j];
    // a voiced run shorter than 30 ms is noise
    for (size_t j = 0; j < A.fr.size();) {
        if (!A.fr[j].voiced) { ++j; continue; }
        size_t k = j;
        while (k < A.fr.size() && A.fr[k].voiced) ++k;
        if (k - j < 6) for (size_t q = j; q < k; ++q) A.fr[q].voiced = false;
        j = k;
    }
}

// the f0 at every sample (linear between frames; an unvoiced stretch holds its neighbour's) and its phase
inline void phaseTrack(Analysis& A) {
    const size_t n = A.x.size(), F = A.fr.size();
    std::vector<double> f(F, 0);
    double last = 0;
    for (size_t j = 0; j < F; ++j) if (A.fr[j].voiced) { last = A.fr[j].f0; break; }
    if (last == 0) last = 150;
    for (size_t j = 0; j < F; ++j) { if (A.fr[j].voiced) last = A.fr[j].f0; f[j] = last; }
    // (back-fill the start with the first voiced)
    A.f0s.assign(n, 0);
    A.phi.assign(n, 0);
    double ph = 0;
    for (size_t i = 0; i < n; ++i) {
        const double u = double(i) / A.sr / HOP_S;
        const size_t j = std::min(F ? F - 1 : 0, size_t(u));
        const double w = u - double(j);
        const double fi = F == 0 ? 150 : j + 1 < F ? f[j] + (f[j + 1] - f[j]) * w : f[j];
        A.f0s[i] = fi;
        A.phi[i] = ph;
        ph += 2 * PI * fi / A.sr;
    }
}

// the f0 track refined by the harmonics' own phases: a pitch a little off makes each harmonic's phase (taken against
// the track's) drift by 2 pi k df a second. The drift of harmonics 1..8 between neighbouring frames, weighted by their
// power, corrects each frame's f0; then the phase track is made again. A vibrato's fast slopes need it: YIN's 23 ms
// window reads them late and the higher harmonics' estimates fall into the residual
inline void harmonics(Analysis& A, double fmax);
inline void refineF0(Analysis& A, size_t K = 8) {
    const size_t F = A.fr.size();
    std::vector<double> df(F, 0);
    for (size_t j = 1; j + 1 < F; ++j) {
        const Frame &a = A.fr[j - 1], &b = A.fr[j + 1], &m = A.fr[j];
        if (!m.voiced || !a.voiced || !b.voiced || a.h.empty() || b.h.empty()) continue;
        double s = 0, w = 0;
        for (size_t k = 0; k < K && k < a.h.size() && k < b.h.size(); ++k) {
            const double d = std::arg(b.h[k] * std::conj(a.h[k])); // (within +-pi: the drift over 10 ms)
            const double wt = std::abs(a.h[k]) * std::abs(b.h[k]);
            s += wt * d / (2 * PI * double(k + 1) * 2 * HOP_S);
            w += wt;
        }
        if (w > 0) df[j] = s / w;
    }
    // (smoothed over three frames: in a noisy voice one frame's phases are themselves noisy)
    std::vector<double> sm(F, 0);
    for (size_t j = 0; j < F; ++j) { double s = 0; int c = 0; for (long q = long(j) - 1; q <= long(j) + 1; ++q) if (q >= 0 && q < long(F) && A.fr[size_t(q)].voiced) { s += df[size_t(q)]; ++c; } sm[j] = c ? s / c : 0; }
    for (size_t j = 0; j < F; ++j) if (A.fr[j].voiced) A.fr[j].f0 = std::max(30.0, A.fr[j].f0 + std::clamp(sm[j], -0.05 * A.fr[j].f0, 0.05 * A.fr[j].f0));
}

// the harmonics, each frame: projected on exp(-i k Phi) under a Hann window four periods long
inline void harmonics(Analysis& A, double fmax) {
    const double sr = A.sr;
    for (Frame& F : A.fr) {
        F.h.clear();
        F.hp = 0;
        if (!F.voiced) continue;
        const int K = std::max(1, int(std::min(fmax, 0.47 * sr) / F.f0));
        const int L = std::clamp(int(4 * sr / F.f0), int(0.004 * sr), int(0.06 * sr));
        const long c = long(F.t * sr), s0 = c - L / 2;
        std::vector<cd> acc(size_t(K), 0);
        double ws = 0;
        for (int i = 0; i < L; ++i) {
            const long p = s0 + i;
            if (p < 0 || p >= long(A.x.size())) continue;
            const double w = 0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / L), v = w * A.x[size_t(p)];
            ws += w;
            const cd e1 = std::polar(1.0, -A.phi[size_t(p)]);
            cd e = e1;
            for (int k = 0; k < K; ++k) { acc[size_t(k)] += v * e; e *= e1; }
        }
        if (ws <= 0) continue;
        { double w2 = 0; for (int i = 0; i < L; ++i) { const double w = 0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / L); w2 += w * w; } F.wq = w2 / (ws * ws); }
        F.h.resize(size_t(K));
        for (int k = 0; k < K; ++k) { F.h[size_t(k)] = acc[size_t(k)] * (2 / ws); F.hp += std::norm(F.h[size_t(k)]) / 2; }
    }
}

// the harmonic part resynthesised from the frames (complex amplitudes interpolated: the measured phases, smoothly)
inline std::vector<float> harmonicPart(const Analysis& A, const std::vector<double>& phi, const std::vector<double>& f0s, double sr, double gainK = 1, const std::vector<Frame>* frames = nullptr) {
    const std::vector<Frame>& fr = frames ? *frames : A.fr;
    const size_t n = phi.size(), F = fr.size();
    std::vector<float> y(n, 0);
    for (size_t i = 0; i < n; ++i) {
        const double u = double(i) / sr / HOP_S;
        const size_t j = std::min(F - 1, size_t(u));
        const double w = std::min(1.0, u - double(j));
        const Frame& a = fr[j];
        const Frame& b = fr[std::min(F - 1, j + 1)];
        const size_t K = std::max(a.h.size(), b.h.size());
        if (K == 0) continue;
        const double top = std::min(FMAX, 0.47 * sr);
        const cd e1 = std::polar(1.0, phi[i]);
        cd e = e1;
        double s = 0;
        for (size_t k = 0; k < K; ++k) {
            if (double(k + 1) * f0s[i] > top) break;
            const cd ha = k < a.h.size() ? a.h[k] : cd(0), hb = k < b.h.size() ? b.h[k] : cd(0);
            // (one side unvoiced: that side's amplitude 0 and the other's phase)
            const cd h = ha == cd(0) ? hb * w : hb == cd(0) ? ha * (1 - w) : ha + (hb - ha) * w;
            s += (h * e).real();
            e *= e1;
        }
        y[i] = float(s * gainK);
    }
    return y;
}

// the residual's bands: power and the power's modulation at f0 (a 20 ms Hann window each frame)
inline void noiseBands(Analysis& A) {
    const double sr = A.sr;
    Bands B(sr);
    const size_t n = A.x.size();
    std::vector<std::vector<float>> e2(NB, std::vector<float>(n));
    for (int b = 0; b < NB; ++b) for (size_t i = 0; i < n; ++i) { const double y = B.f[b][1].run(B.f[b][0].run(A.resid[i])); e2[size_t(b)][i] = float(y * y); }
    const int L = int(0.02 * sr);
    for (Frame& F : A.fr) {
        const long c = long(F.t * sr), s0 = c - L / 2;
        F.npow = 0;
        for (int b = 0; b < NB; ++b) {
            double P = 0, ws = 0;
            cd M = 0;
            for (int i = 0; i < L; ++i) {
                const long p = s0 + i;
                if (p < 0 || p >= long(n)) continue;
                const double w = 0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / L), v = e2[size_t(b)][size_t(p)];
                P += w * v; ws += w;
                M += w * v * std::polar(1.0, -A.phi[size_t(p)]);
            }
            P = ws > 0 ? P / ws : 0;
            M = ws > 0 ? M / ws : 0;
            // (the band filter's output power as the noise's power within the band's own edges: white noise of
            // variance v gives v cal through the filter and v 2 B / sr within the band)
            const double Pin = P / B.cal[b] * 2 * (B.hi[b] - B.lo[b]) / sr;
            F.np[b] = Pin;
            // (only where the band can carry a pulse at f0: its width over f0; below, no modulation is measured)
            F.nm[b] = F.voiced && P > 0 && (B.hi[b] - B.lo[b]) > 0.8 * F.f0 ? std::min(2.0, 2 * std::abs(M) / P) : 0;
            F.nph[b] = std::arg(M);
            F.npow += Pin;
        }
    }
}

// the leak, measured and taken back out. A harmonic's estimate takes in the noise within its window's bandwidth (about
// three eighths of f0 for four periods of Hann), so a breathy voice reads too harmonic: its harmonics too strong by that
// noise, its residual short of it. The same analysis is run on white noise along the same f0 track: the share of each
// band's noise that the harmonic part took is measured there and given back to the residual, and each harmonic's
// estimate loses the noise power its window let in (2 sigma^2 wq at its own frequency).
inline void unleak(Analysis& A, uint32_t seed = 12345) {
    const double sr = A.sr;
    const size_t n = A.x.size();
    Analysis N;
    N.sr = sr;
    N.x.resize(n);
    uint32_t s = seed;
    for (size_t i = 0; i < n; ++i) { // (Gaussian, variance 1: the sum of four uniforms)
        double g = 0;
        for (int q = 0; q < 4; ++q) { s = s * 1664525u + 1013904223u; g += double(int32_t(s)) / 2147483648.0; }
        N.x[i] = float(g * std::sqrt(3.0) / 2);
    }
    N.fr = A.fr;
    N.phi = A.phi; N.f0s = A.f0s;
    harmonics(N, FMAX);
    N.harm = harmonicPart(N, N.phi, N.f0s, sr);
    N.resid.resize(n);
    for (size_t i = 0; i < n; ++i) N.resid[i] = N.x[i] - N.harm[i];
    noiseBands(N);
    Bands B(sr);
    const size_t F = A.fr.size();
    // the share kept by the residual, each band, smoothed over +-100 ms (it follows f0, which moves slowly)
    for (int b = 0; b < NB; ++b) {
        const double want = 2 * (B.hi[b] - B.lo[b]) / sr;
        std::vector<double> r(F);
        for (size_t j = 0; j < F; ++j) r[j] = N.fr[j].np[b] / want;
        for (size_t j = 0; j < F; ++j) {
            if (!A.fr[j].voiced) continue;
            double sm = 0; int c = 0;
            for (long q = long(j) - 20; q <= long(j) + 20; ++q) if (q >= 0 && q < long(F) && A.fr[size_t(q)].voiced) { sm += r[size_t(q)]; ++c; }
            const double k = std::clamp(c ? sm / c : 1.0, 0.25, 1.0);
            A.fr[j].np[b] /= k;
        }
    }
    for (Frame& Fr : A.fr) {
        Fr.npow = 0;
        for (int b = 0; b < NB; ++b) Fr.npow += Fr.np[b];
        if (Fr.h.empty()) continue;
        Fr.hp = 0;
        for (size_t k = 0; k < Fr.h.size(); ++k) {
            const double f = double(k + 1) * Fr.f0;
            int b = 0;
            while (b < NB - 1 && f > B.hi[b]) ++b;
            const double var = f < B.lo[0] ? Fr.np[0] * sr / (2 * (B.hi[0] - B.lo[0])) : Fr.np[b] * sr / (2 * (B.hi[b] - B.lo[b]));
            const double p = std::norm(Fr.h[k]) / 2, excess = 2 * var * Fr.wq;
            const double pt = std::max(p - excess, 0.01 * p);
            if (p > 0) Fr.h[k] *= std::sqrt(pt / p);
            Fr.hp += pt;
        }
    }
}

inline bool doUnleak = true; // (off: the analysis as pass one had it, for the before and after)
inline Analysis analyse(const std::vector<float>& x, double sr) {
    Analysis A;
    A.x = x;
    A.sr = sr;
    trackF0(A);
    phaseTrack(A);
    harmonics(A, FMAX);
    for (int it = 0; it < 3; ++it) { refineF0(A, it == 0 ? 8 : 24); phaseTrack(A); harmonics(A, FMAX); }
    A.harm = harmonicPart(A, A.phi, A.f0s, sr);
    A.resid.resize(x.size());
    for (size_t i = 0; i < x.size(); ++i) A.resid[i] = x[i] - A.harm[i];
    noiseBands(A);
    if (doUnleak) unleak(A);
    return A;
}

// the noise resynthesised: white noise through the same bands, each at its measured power, pulsed at f0 as measured
inline std::vector<float> noisePart(const Analysis& A, const std::vector<double>& phi, double sr, uint32_t seed = 99) {
    Bands B(sr);
    const size_t n = phi.size(), F = A.fr.size();
    std::vector<float> y(n, 0);
    const uint32_t s = seed;
    double sc = 0, sw = 0;
    for (int q = 0; q < NB; ++q) { sc += B.cal[q]; sw += 2 * (B.hi[q] - B.lo[q]) / sr; }
    const double ov = sc / sw;
    // (each band its own noise: one noise through overlapping band-passes sums coherently where they overlap, and their
    // phases there, one leading and one lagging, cancel: 5..7 dB of the noise lost)
    uint32_t rs[NB];
    for (int q = 0; q < NB; ++q) rs[q] = s + uint32_t(q) * 0x9E3779B9u;
    for (size_t i = 0; i < n; ++i) {
        const double u = double(i) / sr / HOP_S;
        const size_t j = std::min(F - 1, size_t(u));
        const double t = std::min(1.0, u - double(j));
        const Frame& a = A.fr[j];
        const Frame& b = A.fr[std::min(F - 1, j + 1)];
        double out = 0;
        for (int q = 0; q < NB; ++q) {
            const double P = a.np[q] + (b.np[q] - a.np[q]) * t, m = a.nm[q] + (b.nm[q] - a.nm[q]) * t;
            // (the phase from the nearer frame: the pulse's place in the period changes slowly)
            const double ph = t < 0.5 ? a.nph[q] : b.nph[q];
            // (P is the power within the band: a white noise of variance P sr / 2B there, through a filter that
            // passes cal of it, the bands' overlap taken out by ov)
            const double g = std::sqrt(std::max(0.0, P * sr / (2 * (B.hi[q] - B.lo[q])) / ov * (1 + m * std::cos(phi[i] - ph))));
            rs[q] = rs[q] * 1664525u + 1013904223u;
            const double w = (double(int32_t(rs[q])) / 2147483648.0) * std::sqrt(3.0);
            out += B.f[q][1].run(B.f[q][0].run(w)) * g;
        }
        y[i] = float(out);
    }
    return y;
}

// ------------------------------------------------------------------ measures between a reference and a copy
// a log spectrum on 40 ERB-spaced bands (50 Hz .. 10 kHz), each frame (23 ms Hann, the frame hop)
inline std::vector<std::vector<double>> erbSpec(const std::vector<float>& x, double sr, int nf) {
    const int N = 1024 * (sr > 60000 ? 2 : 1);
    const int NBE = 40;
    const double e0 = erbNum(50), e1 = erbNum(std::min(FMAX, 0.47 * sr));
    std::vector<std::vector<double>> out(size_t(nf), std::vector<double>(NBE, 0));
    std::vector<cd> a(static_cast<size_t>(N));
    for (int j = 0; j < nf; ++j) {
        const long c = long(j * HOP_S * sr);
        for (int i = 0; i < N; ++i) { const long p = c - N / 2 + i; a[size_t(i)] = (p >= 0 && p < long(x.size()) ? x[size_t(p)] : 0.f) * (0.5 - 0.5 * std::cos(2 * PI * (i + 0.5) / N)); }
        fft(a);
        for (int k = 1; k < N / 2; ++k) {
            const double f = k * sr / N, e = erbNum(f);
            const double pos = (e - e0) / (e1 - e0) * NBE;
            if (pos < 0 || pos >= NBE) continue;
            out[size_t(j)][size_t(pos)] += std::norm(a[size_t(k)]);
        }
        for (double& v : out[size_t(j)]) v = db(v);
    }
    return out;
}

struct Score { double lsd = 0, hnrErr = 0, hnrRef = 0, hnrBias = 0, f0Cents = 0, amCorr = 0, amRatio = 0; int frames = 0; };

// the harmonics' level (dB) through a vibrato, each with its slow trend removed (200 ms), for harmonics 1..10
inline std::vector<std::vector<double>> harmAm(const Analysis& A, int K = 10) {
    std::vector<std::vector<double>> L(size_t(K), std::vector<double>(A.fr.size(), NAN));
    for (size_t j = 0; j < A.fr.size(); ++j)
        for (int k = 0; k < K; ++k) if (A.fr[j].voiced && size_t(k) < A.fr[j].h.size()) L[size_t(k)][j] = 20 * std::log10(std::max(1e-9, std::abs(A.fr[j].h[size_t(k)])));
    for (auto& v : L) {
        std::vector<double> o(v.size(), NAN);
        for (size_t j = 0; j < v.size(); ++j) {
            if (std::isnan(v[j])) continue;
            double s = 0; int n = 0;
            for (long q = long(j) - 20; q <= long(j) + 20; ++q) if (q >= 0 && q < long(v.size()) && !std::isnan(v[size_t(q)])) { s += v[size_t(q)]; ++n; }
            o[j] = v[j] - s / n;
        }
        v = o;
    }
    return L;
}

inline Score compare(const Analysis& R, const Analysis& C) {
    Score S;
    const int nf = int(std::min(R.fr.size(), C.fr.size()));
    const auto sr = erbSpec(R.x, R.sr, nf), sc = erbSpec(C.x, C.sr, nf);
    double lsd = 0, he = 0, fe = 0;
    int nl = 0, nh = 0, nfz = 0;
    for (int j = 0; j < nf; ++j) {
        const Frame &a = R.fr[size_t(j)], &b = C.fr[size_t(j)];
        if (a.rms < R.peakRms * 0.03) continue; // (-30 dB under the peak: the note, not the room)
        // (each band floored 60 dB under the frame's loudest, the reference's)
        const double mx = *std::max_element(sr[size_t(j)].begin(), sr[size_t(j)].end());
        double d = 0;
        for (size_t q = 0; q < sr[size_t(j)].size(); ++q) { const double x = std::max(sr[size_t(j)][q], mx - 60), y = std::max(sc[size_t(j)][q], mx - 60); d += (x - y) * (x - y); }
        lsd += std::sqrt(d / double(sr[size_t(j)].size()));
        ++nl;
        if (a.voiced) {
            he += std::fabs(std::clamp(a.hnr(), -5.0, 40.0) - std::clamp(b.hnr(), -5.0, 40.0));
            S.hnrBias += std::clamp(b.hnr(), -5.0, 40.0) - std::clamp(a.hnr(), -5.0, 40.0);
            S.hnrRef += std::clamp(a.hnr(), -5.0, 40.0);
            ++nh;
            if (b.voiced) { fe += std::fabs(1200 * std::log2(b.f0 / a.f0)); ++nfz; }
        }
    }
    S.frames = nl;
    S.lsd = nl ? lsd / nl : 0;
    S.hnrErr = nh ? he / nh : 0;
    S.hnrBias = nh ? S.hnrBias / nh : 0;
    S.hnrRef = nh ? S.hnrRef / nh : 0;
    S.f0Cents = nfz ? fe / nfz : 0;
    // the harmonics' AM: correlation and size against the reference, over the frames voiced in both
    const auto ra = harmAm(R), ca = harmAm(C);
    double cs = 0, rs = 0;
    int nk = 0;
    for (size_t k = 0; k < ra.size(); ++k) {
        double sxy = 0, sxx = 0, syy = 0;
        int n = 0;
        for (int j = 0; j < nf; ++j) { const double x = ra[k][size_t(j)], y = ca[k][size_t(j)]; if (std::isnan(x) || std::isnan(y)) continue; sxy += x * y; sxx += x * x; syy += y * y; ++n; }
        if (n < 40 || sxx <= 0 || syy <= 0) continue;
        cs += sxy / std::sqrt(sxx * syy);
        rs += std::sqrt(syy / sxx);
        ++nk;
    }
    S.amCorr = nk ? cs / nk : 0;
    S.amRatio = nk ? rs / nk : 0;
    return S;
}

} // namespace van
