// THE FIT, native (docs/FIT.md): a modelled instrument rendered and scored against recorded notes, and its fitted
// constants searched by CMA-ES. Generic over a small interface: a kind renders one note with the constants the job
// sets (Fit.h's FITP names) and a gesture (breath curve, velocity, tongue, the breath's attack); the measuring, the
// loss and the search know nothing of the kind. tools/fit/fit.mjs writes the job, reads the answer, and is the one
// command; this is its engine:
//   build/s88fit eval JOB      every note scored with the job's values, one JSON object
//   build/s88fit fit JOB       the CMA-ES (BIPOP restarts while the budget lasts) from the job's values, one JSON object
//   build/s88fit render JOB DIR   every note rendered with the job's values, DIR/<id>.wav (float, the job's rate)
// JOB is JSON: { kind: "brass" | "wind" | "synth", sr, threads, budget (s), seed, sigma0, cache (a directory for the
// recordings' features), weights { H, T, A, N, B, C, L },
//   dims: [{ param, at (-1 a constant, 0 / 1 a line's ends), lo, hi, log, x0 }]   the searched coordinates
//   set:  { param: value }                                                          values held for every note
//   notes: [{ id, model, key, frac, f0, group ("fit" | "held"), weight, dur, ref: { file, start, end },
//             op: { pos, posY, posZ, damp, snap, cons, breath, a, d, s, r }, gesture: { breath, vel, tongue, attack,
//             hold } }] }  where a gesture's value is a number or the name of a param ("play.breath.mf"), and
//   breath may be a curve [[t, v], ...] (v 0..127).
// The features (each the same for a recording and a render; the recording's cached by file, span and rate):
//   the steady harmonics (dB against the steady harmonics' power, Blackman-Harris, peak-interpolated, the median of
//   frames 40 ms apart from 0.3 s), the harmonics of five early frames (20 to 220 ms after the onset, against the
//   steady power: how the spectrum builds), the attack envelope (RMS over a period, 2 to 25 ms, from 10 ms before the onset to 300 ms after,
//   dB against the steady level), the noise between the harmonics (NHR, as tools/wind_measure.mjs reads it), the
//   steady third-octave bands (50 Hz to 12 kHz, against the whole: the low band and the energy between partials), the
//   pitch (cents off the note) and the steady level.
// The loss a note: wH H + wT T + wA A + wN N + wB B + wC C (mean absolute dB differences; C the cents past 15, a
// fifth), and wL L over the notes of a model: each note's level less the model's common offset (one gain a model).
// Built by cmake (target s88fit), with the BRASS and WIND models compiled with S88_FIT so FITP reads the job's values.
#include "Fit.h"
#include "Json.h"
#include "Kinds.h"
#include "Model.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <ctime>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <map>
#include <mutex>
#include <sstream>
#include <string>
#include <sys/stat.h>
#include <thread>
#include <vector>

using namespace s88;

// ---- Fit.h: the values a render reads ----------------------------------------------------------------------------
namespace s88 {
namespace fitp {
thread_local int gen = 0;
thread_local std::vector<std::pair<std::string, double>> vals;
double get(const char* name, double def) {
    for (const auto& [n, v] : vals) if (n == name) return v;
    return def;
}
} // namespace fitp
} // namespace s88

namespace {
constexpr double TWO_PI = 6.283185307179586;

// ---- audio in and out ------------------------------------------------------------------------------------------
struct Audio { double sr = 0; std::vector<float> x; };
Audio readAudio(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::vector<unsigned char> b((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    Audio a;
    if (b.size() < 12) return a;
    auto be32 = [&](size_t o) { return uint32_t(b[o]) << 24 | uint32_t(b[o + 1]) << 16 | uint32_t(b[o + 2]) << 8 | b[o + 3]; };
    auto be16 = [&](size_t o) { return uint16_t(b[o] << 8 | b[o + 1]); };
    auto le32 = [&](size_t o) { return uint32_t(b[o]) | uint32_t(b[o + 1]) << 8 | uint32_t(b[o + 2]) << 16 | uint32_t(b[o + 3]) << 24; };
    auto le16 = [&](size_t o) { return uint16_t(b[o] | b[o + 1] << 8); };
    if (!std::memcmp(&b[0], "FORM", 4)) { // AIFF: big-endian PCM, the rate an 80-bit extended float
        int ch = 1, bits = 16;
        uint32_t frames = 0;
        size_t data = 0;
        for (size_t o = 12; o + 8 <= b.size();) {
            const uint32_t size = be32(o + 4);
            if (!std::memcmp(&b[o], "COMM", 4)) {
                ch = be16(o + 8); frames = be32(o + 10); bits = be16(o + 14);
                const int e = be16(o + 16) & 0x7fff;
                const double m = double(be32(o + 18)) * 4294967296.0 + double(be32(o + 22));
                a.sr = std::round(m * std::pow(2.0, e - 16383 - 63));
            }
            if (!std::memcmp(&b[o], "SSND", 4)) data = o + 16 + be32(o + 8);
            o += 8 + size + (size & 1);
        }
        const int by = (bits + 7) / 8;
        const size_t n = std::min<size_t>(frames, (b.size() - data) / size_t(by * ch));
        a.x.resize(n);
        for (size_t i = 0; i < n; ++i) {
            double s = 0;
            for (int c = 0; c < ch; ++c) {
                const size_t o = data + (i * ch + c) * by;
                if (by == 2) s += int16_t(be16(o)) / 32768.0;
                else if (by == 3) s += double(int32_t((uint32_t(b[o]) << 24) | (uint32_t(b[o + 1]) << 16) | (uint32_t(b[o + 2]) << 8)) >> 8) / 8388608.0;
                else if (by == 4) s += int32_t(be32(o)) / 2147483648.0;
                else s += int8_t(b[o]) / 128.0;
            }
            a.x[i] = float(s / ch);
        }
        return a;
    }
    if (!std::memcmp(&b[0], "RIFF", 4)) { // WAV: PCM 16, 24, 32 or float 32, the first channel
        int tag = 1, ch = 1, bits = 16;
        for (size_t o = 12; o + 8 <= b.size();) {
            const uint32_t size = le32(o + 4);
            if (!std::memcmp(&b[o], "fmt ", 4)) { tag = le16(o + 8); ch = le16(o + 10); a.sr = le32(o + 12); bits = le16(o + 22); }
            if (!std::memcmp(&b[o], "data", 4)) {
                const int by = bits / 8;
                const size_t n = std::min<size_t>(size, b.size() - o - 8) / size_t(by * ch);
                a.x.resize(n);
                for (size_t i = 0; i < n; ++i) {
                    const size_t q = o + 8 + i * by * ch;
                    if (tag == 3) { uint32_t u = le32(q); float v; std::memcpy(&v, &u, 4); a.x[i] = v; }
                    else if (by == 2) a.x[i] = float(int16_t(le16(q)) / 32768.0);
                    else if (by == 3) a.x[i] = float(double(int32_t((uint32_t(b[q + 2]) << 24) | (uint32_t(b[q + 1]) << 16) | (uint32_t(b[q]) << 8)) >> 8) / 8388608.0);
                    else a.x[i] = float(int32_t(le32(q)) / 2147483648.0);
                }
                return a;
            }
            o += 8 + size + (size & 1);
        }
    }
    return a;
}
void writeWav(const std::string& path, const std::vector<float>& x, double sr) {
    std::ofstream f(path, std::ios::binary);
    auto u32 = [&](uint32_t v) { f.write((const char*)&v, 4); };
    auto u16 = [&](uint16_t v) { f.write((const char*)&v, 2); };
    f.write("RIFF", 4); u32(uint32_t(36 + x.size() * 4)); f.write("WAVEfmt ", 8); u32(16); u16(3); u16(1); u32(uint32_t(sr)); u32(uint32_t(sr * 4)); u16(4); u16(32);
    f.write("data", 4); u32(uint32_t(x.size() * 4)); f.write((const char*)x.data(), std::streamsize(x.size() * 4));
}

// ---- the transform ------------------------------------------------------------------------------------------------
void fft(std::vector<double>& re, std::vector<double>& im) {
    const size_t n = re.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); }
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double a = -TWO_PI / double(len), wr = std::cos(a), wi = std::sin(a);
        for (size_t i = 0; i < n; i += len) {
            double cr = 1, ci = 0;
            for (size_t k = 0; k < len / 2; ++k) {
                const size_t p = i + k, q = p + len / 2;
                const double tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
                re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
                const double nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
            }
        }
    }
}
int pow2(double v) { int n = 1; while (n < v) n <<= 1; return n; }
double dB(double p) { return 10 * std::log10(std::max(p, 1e-30)); } // (of a power)

// the power spectrum of x[at .. at + N) under the 4-term Blackman-Harris window (its coherent gain 0.35875)
std::vector<double> spectrum(const std::vector<float>& x, long at, int N) {
    static thread_local std::map<int, std::vector<double>> wins;
    std::vector<double>& w = wins[N];
    if (w.empty()) { w.resize(N); for (int i = 0; i < N; ++i) { const double t = TWO_PI * i / N; w[i] = 0.35875 - 0.48829 * std::cos(t) + 0.14128 * std::cos(2 * t) - 0.01168 * std::cos(3 * t); } }
    std::vector<double> re(N), im(N, 0);
    for (int i = 0; i < N; ++i) { const long k = at + i; re[i] = (k >= 0 && k < long(x.size()) ? x[size_t(k)] : 0.f) * w[i]; }
    fft(re, im);
    std::vector<double> P(N / 2 + 1);
    const double sc = 2 / (N * 0.35875);
    for (int k = 0; k <= N / 2; ++k) P[k] = (re[k] * re[k] + im[k] * im[k]) * sc * sc;
    return P;
}
// the harmonics of f0 in P (amplitude of a sine reads its amplitude; returned as power), and the noise between them:
// its density between the harmonics' main lobes times the band, against the lobes' power over it (dB)
void harmonics(const std::vector<double>& P, int N, double sr, double f0, int maxH, std::vector<double>& amp, double& nhr) {
    const double bin = sr / N;
    const int top = std::min(N / 2 - 5, int(std::min(12000.0, sr / 2) / bin));
    std::vector<char> lobe(P.size(), 0);
    const int span = f0 / bin < 10 ? std::max(1, int(f0 / bin / 2) - 1) : 4;
    amp.clear();
    for (int h = 1; h <= maxH && h * f0 / bin < top; ++h) {
        const int k0 = int(std::lround(h * f0 / bin));
        int pk = k0;
        for (int k = std::max(1, k0 - 2); k <= k0 + 2; ++k) if (P[k] > P[pk]) pk = k;
        const double l = std::log(P[pk - 1] + 1e-30), m = std::log(P[pk] + 1e-30), r = std::log(P[pk + 1] + 1e-30), den = l - 2 * m + r;
        const double off = den < 0 ? 0.5 * (l - r) / den : 0;
        amp.push_back(std::exp(m - 0.25 * (l - r) * off));
        for (int k = std::max(0, pk - span); k <= std::min(N / 2, pk + span); ++k) lobe[k] = 1;
    }
    double noise = 0, lobes = 0;
    int nn = 0, na = 0;
    for (int k = std::max(1, int(std::ceil(20 / bin))); k <= top; ++k) { ++na; if (lobe[k]) lobes += P[k]; else { noise += P[k]; ++nn; } }
    const double dens = nn ? noise / nn : 0, np = dens * na, hp = std::max({ 1e-30, lobes - dens * (na - nn), lobes * 1e-3 });
    nhr = 10 * std::log10(std::max(np, 1e-30) / hp);
}

// ---- the features --------------------------------------------------------------------------------------------------
constexpr int NEARLY = 5, NEH = 12, NATT = 63, NBAND = 24;
const double EARLY_T[NEARLY] = { 0.02, 0.05, 0.09, 0.15, 0.22 };
struct Feat {
    bool ok = false;
    double f0 = 0, cents = 0, level = -200, nhr = 0, centroid = 0;
    std::vector<double> harm;              // steady harmonics, dB against the steady harmonics' power (floor -60)
    double early[NEARLY][NEH] = {};       // early frames' harmonics, dB against the steady power (floor -60)
    double att[NATT] = {};                 // the attack envelope, dB against the steady level (floor -40)
    double band[NBAND] = {};               // steady third-octave bands, dB against the whole (floor -70)
};
double bandLo(int i) { return 50 * std::pow(2.0, (i - 0.5) / 3); }

Feat features(const std::vector<float>& x, double sr, double f0nom) {
    Feat F;
    if (x.size() < size_t(0.3 * sr)) return F;
    // the envelope: the RMS over a period (2 to 25 ms) every 1 ms
    const int e = int(std::clamp(sr / f0nom, 0.002 * sr, 0.025 * sr)), eh = int(0.001 * sr);
    std::vector<double> env;
    for (size_t i = 0; i + e <= x.size(); i += eh) { double s = 0; for (int j = 0; j < e; ++j) s += double(x[i + j]) * x[i + j]; env.push_back(dB(s / e)); }
    if (env.empty()) return F;
    const double top = *std::max_element(env.begin(), env.end());
    size_t on = 0;
    while (on < env.size() && env[on] < top - 30) ++on;
    // the steady level: the median of the envelope from 0.3 s past that to the end less 50 ms
    std::vector<double> st;
    for (size_t i = on + 300; i + 50 < env.size(); ++i) st.push_back(env[i]);
    if (st.size() < 50) for (size_t i = on + 100; i < env.size(); ++i) st.push_back(env[i]);
    if (st.empty()) return F;
    std::nth_element(st.begin(), st.begin() + st.size() / 2, st.end());
    F.level = st[st.size() / 2];
    // the onset: the envelope first within 15 dB of the steady level
    size_t a = 0;
    while (a < env.size() && env[a] < F.level - 15) ++a;
    const double ta = double(a) * eh / sr + 0.001;
    // (an envelope point stands for its window's start: shifted so it stands for the middle)
    for (int i = 0; i < NATT; ++i) { const long k = long(a) - 10 - e / (2 * eh) + i * 5; F.att[i] = std::max(-40.0, (k >= 0 && k < long(env.size()) ? env[size_t(k)] : -200) - F.level); }
    // the pitch: the harmonic comb's best fit within 100 cents of the note, on a long steady frame
    const int NL = pow2(std::max(8192.0, 16 * sr / f0nom));
    const long mid = long((ta + 0.3) * sr) + (long(x.size()) - long((ta + 0.3) * sr)) / 2 - NL / 2;
    const std::vector<double> PL = spectrum(x, mid, NL);
    double bestC = 0, bestS = -1e300;
    for (int c = -100; c <= 100; c += 2) {
        const double f = f0nom * std::pow(2.0, c / 1200.0);
        double s = 0;
        for (int h = 1; h <= 8 && h * f < sr / 2 - 100; ++h) { const int k = int(std::lround(h * f * NL / sr)); s += std::log(std::max({ PL[k - 1], PL[k], PL[k + 1] }) + 1e-20); }
        if (s > bestS) { bestS = s; bestC = c; }
    }
    { // refined on the first harmonics' peaks
        double sw = 0, sc = 0;
        for (int h = 1; h <= 4; ++h) {
            const double f = f0nom * std::pow(2.0, bestC / 1200.0) * h;
            const int k0 = int(std::lround(f * NL / sr));
            int pk = k0;
            for (int k = k0 - 3; k <= k0 + 3; ++k) if (k > 0 && k < NL / 2 && PL[k] > PL[pk]) pk = k;
            const double l = std::log(PL[pk - 1] + 1e-30), m = std::log(PL[pk] + 1e-30), r = std::log(PL[pk + 1] + 1e-30), den = l - 2 * m + r;
            const double fk = (pk + (den < 0 ? 0.5 * (l - r) / den : 0)) * sr / NL / h;
            const double w = PL[pk];
            sw += w; sc += w * 1200 * std::log2(fk / f0nom);
        }
        F.cents = sw > 0 ? sc / sw : bestC;
    }
    F.f0 = f0nom * std::pow(2.0, F.cents / 1200);
    const int maxH = std::max(1, std::min(40, int(10500 / F.f0)));
    // the steady frames: 40 ms apart from 0.3 s after the onset, at most 25
    const int N = std::max(2048, pow2(10 * sr / F.f0));
    std::vector<std::vector<double>> hs;
    std::vector<double> nhrs, bandP(NBAND, 0);
    int nb = 0;
    for (double t = ta + 0.3; t * sr + N / 2 < double(x.size()) && hs.size() < 25; t += 0.04) {
        const std::vector<double> P = spectrum(x, long(t * sr) - N / 2, N);
        std::vector<double> amp;
        double nh;
        harmonics(P, N, sr, F.f0, maxH, amp, nh);
        hs.push_back(amp); nhrs.push_back(nh);
        for (int k = 1; k <= N / 2; ++k) {
            const double f = k * sr / N;
            const int bi = int(std::floor(3 * std::log2(f / 50) + 0.5));
            if (bi >= 0 && bi < NBAND) bandP[bi] += P[k];
        }
        ++nb;
    }
    if (hs.empty()) return F;
    size_t H = hs[0].size();
    for (auto& h : hs) H = std::min(H, h.size());
    std::vector<double> med(H);
    double tot = 0;
    for (size_t h = 0; h < H; ++h) {
        std::vector<double> v;
        for (auto& f : hs) v.push_back(f[h]);
        std::nth_element(v.begin(), v.begin() + v.size() / 2, v.end());
        med[h] = v[v.size() / 2];
        tot += med[h];
    }
    F.harm.resize(H);
    double sa = 0, ska = 0;
    for (size_t h = 0; h < H; ++h) { F.harm[h] = std::max(-60.0, dB(med[h] / tot)); sa += std::sqrt(med[h]); ska += (h + 1) * std::sqrt(med[h]); }
    F.centroid = sa > 0 ? ska / sa * F.f0 : 0;
    std::nth_element(nhrs.begin(), nhrs.begin() + nhrs.size() / 2, nhrs.end());
    F.nhr = nhrs[nhrs.size() / 2];
    double bt = 0;
    for (double p : bandP) bt += p;
    for (int i = 0; i < NBAND; ++i) F.band[i] = std::max(-70.0, dB(bandP[i] / (bt + 1e-30)));
    // the early frames: about three periods long (at least 512 samples), against the steady harmonics' power
    const int NE = std::max(512, pow2(3 * sr / F.f0));
    for (int i = 0; i < NEARLY; ++i) {
        const std::vector<double> P = spectrum(x, long((ta + EARLY_T[i]) * sr) - NE / 2, NE);
        std::vector<double> amp;
        double nh;
        harmonics(P, NE, sr, F.f0, NEH, amp, nh);
        for (int h = 0; h < NEH; ++h) F.early[i][h] = h < int(amp.size()) ? std::max(-60.0, dB(amp[size_t(h)] / tot)) : -60;
    }
    F.ok = true;
    return F;
}

// ---- the cache of the recordings' features --------------------------------------------------------------------------
std::string cacheDir;
const int FEAT_VERSION = 3;
std::string cacheName(const std::string& file, double a, double b, double sr, double f0) {
    char buf[512];
    std::snprintf(buf, sizeof buf, "%s|%.4f|%.4f|%.0f|%.3f|v%d", file.c_str(), a, b, sr, f0, FEAT_VERSION);
    uint64_t h = 1469598103934665603ull;
    for (const char* p = buf; *p; ++p) { h ^= uint64_t(uint8_t(*p)); h *= 1099511628211ull; }
    char out[64];
    std::snprintf(out, sizeof out, "%016llx.feat", (unsigned long long)h);
    return cacheDir + "/" + out;
}
bool loadFeat(const std::string& path, Feat& F) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    int v = 0; size_t H = 0;
    f.read((char*)&v, sizeof v);
    if (v != FEAT_VERSION) return false;
    f.read((char*)&F.f0, sizeof(double) * 5);
    f.read((char*)&H, sizeof H);
    if (H > 64) return false;
    F.harm.resize(H);
    f.read((char*)F.harm.data(), std::streamsize(sizeof(double) * H));
    f.read((char*)F.early, sizeof F.early); f.read((char*)F.att, sizeof F.att); f.read((char*)F.band, sizeof F.band);
    F.ok = bool(f);
    return F.ok;
}
void saveFeat(const std::string& path, const Feat& F) {
    std::ofstream f(path + ".tmp", std::ios::binary);
    const size_t H = F.harm.size();
    f.write((const char*)&FEAT_VERSION, sizeof FEAT_VERSION);
    f.write((const char*)&F.f0, sizeof(double) * 5);
    f.write((const char*)&H, sizeof H);
    f.write((const char*)F.harm.data(), std::streamsize(sizeof(double) * H));
    f.write((const char*)F.early, sizeof F.early); f.write((const char*)F.att, sizeof F.att); f.write((const char*)F.band, sizeof F.band);
    f.close();
    std::rename((path + ".tmp").c_str(), path.c_str());
}

// ---- the job ----------------------------------------------------------------------------------------------------
struct Dim { std::string param; int at = -1; double lo = 0, hi = 1, x0 = 0; bool log = false; };
struct GVal { double v = 0; std::string param; std::vector<std::pair<double, double>> curve; }; // a number, a param, or a curve
struct Note {
    std::string id, group = "fit";
    int model = 0, key = 60;
    double frac = 0, f0 = 0, weight = 1, dur = 1.5;
    std::string file; double a = 0, b = 0;
    std::map<std::string, double> op, set; // (set: this note's own values, under the job's and the search's)
    double must = NAN; // (a note with no recording that must sound: its level at least this, dB; group "must")
    int brighterThan = -1; double ratio = 0;
    std::map<std::string, double> mask; // (the loss's terms this note's recording is not a measure of, by weight: 0 off) // (a must note whose centroid must be ratio times another must note's)
    std::map<std::string, GVal> gesture;
    Feat ref;
};
struct Job {
    std::string kind = "brass";
    double sr = 44100, budget = 0, sigma0 = 0.2, cDead = 15; // (cDead: the cents of pitch the C term forgives)
    int threads = 8, seed = 1, gens = 400;
    std::map<std::string, double> w { { "H", 1 }, { "T", 0.3 }, { "A", 0.3 }, { "N", 0.3 }, { "B", 0.5 }, { "C", 1 }, { "L", 0.2 } };
    std::vector<Dim> dims;
    std::map<std::string, double> set;
    std::vector<Note> notes;
};
Job readJob(const std::string& path) {
    std::ifstream f(path);
    std::stringstream ss;
    ss << f.rdbuf();
    bool ok = false;
    const Json J = Json::parse(ss.str(), &ok);
    if (!ok) { std::fprintf(stderr, "the job is not JSON: %s\n", path.c_str()); std::exit(1); }
    Job j;
    j.kind = J["kind"].str("brass");
    j.sr = J["sr"].num(44100); j.budget = J["budget"].num(0); j.sigma0 = J["sigma0"].num(0.2); j.cDead = J["cDead"].num(15);
    j.threads = std::max(1, J["threads"].integer(8)); j.seed = J["seed"].integer(1); j.gens = J["gens"].integer(400);
    cacheDir = J["cache"].str("");
    for (const auto& [k, v] : J["weights"].members()) j.w[k] = v.num();
    for (const Json& d : J["dims"].items()) {
        Dim D;
        D.param = d["param"].str(); D.at = d["at"].integer(-1); D.lo = d["lo"].num(); D.hi = d["hi"].num(); D.x0 = d["x0"].num(); D.log = d["log"].num() > 0;
        j.dims.push_back(D);
    }
    for (const auto& [k, v] : J["set"].members()) j.set[k] = v.num();
    for (const Json& n : J["notes"].items()) {
        Note N;
        N.id = n["id"].str(); N.group = n["group"].str("fit");
        N.model = n["model"].integer(0); N.key = n["key"].integer(60);
        N.frac = n["frac"].num(0); N.f0 = n["f0"].num(440 * std::pow(2.0, (N.key - 69) / 12.0)); N.weight = n["weight"].num(1); N.dur = n["dur"].num(1.5);
        for (const auto& [k, v] : n["set"].members()) N.set[k] = v.num();
        if (n.has("must")) { N.must = n["must"].num(); N.group = "must"; }
        for (const auto& [k, v] : n["mask"].members()) N.mask[k] = v.num();
        if (n.has("brighterThan")) { N.brighterThan = int(n["brighterThan"].num()); N.ratio = n["ratio"].num(1.2); }
        if (n.has("ref")) { N.file = n["ref"]["file"].str(); N.a = n["ref"]["start"].num(); N.b = n["ref"]["end"].num(); }
        for (const auto& [k, v] : n["op"].members()) N.op[k] = v.num();
        for (const auto& [k, v] : n["gesture"].members()) {
            GVal g;
            if (v.isString()) g.param = v.str();
            else if (v.isArray()) for (const Json& p : v.items()) g.curve.push_back({ p[0].num(), p[1].num() });
            else g.v = v.num();
            N.gesture[k] = g;
        }
        j.notes.push_back(N);
    }
    return j;
}

// a candidate: each dim's value; a note's params from them (a constant, or a line's ends at the note's place)
using Vals = std::vector<double>;
std::vector<std::pair<std::string, double>> paramsFor(const Job& j, const Vals& v, const Note& n) {
    std::map<std::string, double> lo, hi, c;
    for (size_t i = 0; i < j.dims.size(); ++i) {
        const Dim& d = j.dims[i];
        if (d.at < 0) c[d.param] = v[i]; else if (d.at == 0) lo[d.param] = v[i]; else hi[d.param] = v[i];
    }
    std::map<std::string, double> out = j.set;
    for (auto& [k, x] : n.set) out[k] = x;
    for (auto& [k, x] : c) out[k] = x;
    for (auto& [k, x] : lo) { const auto h = hi.find(k); out[k] = h == hi.end() ? x : x + (h->second - x) * std::clamp(n.frac, 0.0, 1.0); }
    return { out.begin(), out.end() };
}
double gval(const Note& n, const std::vector<std::pair<std::string, double>>& P, const char* name, double def, double t = 0) {
    const auto g = n.gesture.find(name);
    if (g == n.gesture.end()) return def;
    const GVal& G = g->second;
    if (!G.param.empty()) { for (const auto& [k, v] : P) if (k == G.param) return v; return def; }
    if (!G.curve.empty()) {
        const auto& c = G.curve;
        if (t <= c[0].first) return c[0].second;
        for (size_t i = 1; i < c.size(); ++i) if (t <= c[i].first) return c[i - 1].second + (c[i].second - c[i - 1].second) * (t - c[i - 1].first) / (c[i].first - c[i - 1].first);
        return c.back().second;
    }
    return G.v;
}

// ---- the kinds: one note rendered -----------------------------------------------------------------------------------
struct Voice { alignas(16) float buf[kind::memLen]; kind::State st; };
thread_local Voice voice;
std::vector<float> renderModel(const Job& j, const Note& n, const std::vector<std::pair<std::string, double>>& P) {
    fitp::vals = P;
    ++fitp::gen;
    const double sr = j.sr;
    const int N = int(n.dur * sr);
    std::vector<float> y(size_t(N), 0.f);
    const auto op = [&](const char* k, double d) { const auto f = n.op.find(k); return f == n.op.end() ? d : f->second; };
    const double hold = gval(n, P, "hold", n.dur);
    if (j.kind == "synth") {
        // a known instrument for the fitter's own test: harmonics falling `synth.tilt` dB an octave (less by
        // `synth.bright` dB an octave a unit of breath over 1), noise at `synth.noise` dB under them, an attack of
        // `synth.attack` ms (a raised cosine), a breath that scales the level
        const double tilt = [&] { for (auto& [k, v] : P) if (k == "synth.tilt") return v; return -9.0; }();
        const double nz = [&] { for (auto& [k, v] : P) if (k == "synth.noise") return v; return -30.0; }();
        const double atk = [&] { for (auto& [k, v] : P) if (k == "synth.attack") return v; return 30.0; }();
        const double br = [&] { for (auto& [k, v] : P) if (k == "synth.bright") return v; return 3.0; }();
        const double breath = gval(n, P, "breath", 100) / 127;
        const double f0 = 440 * std::pow(2.0, (n.key - 69) / 12.0);
        const int H = std::max(1, int(10000 / f0));
        std::vector<double> amp(H);
        double pw = 0;
        for (int h = 0; h < H; ++h) { amp[h] = std::pow(10.0, (tilt + br * (breath - 1)) * std::log2(h + 1.0) / 20); pw += amp[h] * amp[h] / 2; }
        const double nAmp = std::sqrt(pw * std::pow(10.0, nz / 10)); // (white noise of that power over the band)
        uint32_t s = 12345u + uint32_t(n.key);
        for (int i = 0; i < N; ++i) {
            const double t = i / sr, ea = t * 1000 < atk ? 0.5 - 0.5 * std::cos(M_PI * t * 1000 / atk) : 1;
            double v = 0;
            for (int h = 0; h < H; ++h) v += amp[h] * std::sin(TWO_PI * f0 * (h + 1) * t + 0.7 * h * h);
            s ^= s << 13; s ^= s >> 17; s ^= s << 5;
            v += nAmp * std::sqrt(3.0) * (double(s >> 8) / double(1 << 24) * 2 - 1);
            y[size_t(i)] = float(0.05 * breath * ea * v);
        }
        return y;
    }
    Op o;
    o.type = j.kind == "wind" ? OP_WIND : OP_BRASS;
    o.wave = n.model;
    o.pos = float(op("pos", 90)); o.posY = float(op("posY", 64)); o.posZ = float(op("posZ", 0));
    o.damp = float(op("damp", 50)); o.snap = float(op("snap", 0)); o.cons = float(gval(n, P, "tongue", op("cons", 60)));
    o.breath = float(gval(n, P, "noise", op("breath", 0)));
    // (the breath's attack: the gesture's, times its factor: the gesture's own `attackx` (a play value by dynamic), or
    // play.attackx when the job fits one for every note)
    double atkX = gval(n, P, "attackx", 1);
    for (const auto& [k, v] : P) if (k == "play.attackx") atkX = v;
    o.env = Env(float(std::clamp(gval(n, P, "attack", op("a", 30)) * atkX, 1.0, 400.0)), float(op("d", 400)), float(op("s", 100)), float(op("r", 120)));
    kind::Ctl c;
    c.op = &o; c.wave = n.model; c.sr = sr; c.note = n.key; c.vel = float(gval(n, P, "vel", 100) / 127);
    c.hz = 440 * std::pow(2.0, (n.key - 69) / 12.0); c.seed = 12345;
    const auto set = [&](double t) {
        c.pos = kind::clip(float(gval(n, P, "breath", o.pos, t)) / 127, 0, 1);
        c.posY = kind::clip(float(gval(n, P, "lip", o.posY)) / 127, 0, 1); c.posZ = kind::clip(o.posZ / 127, 0, 1);
        c.held = t < hold;
    };
    std::memset(voice.buf, 0, sizeof voice.buf);
    voice.st = kind::State();
    set(0);
    kind::noteOn(voice.st, voice.buf, c);
    for (int i = 0; i < N; i += 32) {
        set(i / sr);
        c.n = 32;
        kind::control(voice.st, voice.buf, c);
        for (int k = 0; k < 32 && i + k < N; ++k) { const float v = kind::tickCopy(voice.st, voice.buf, 0, 0); y[size_t(i + k)] = std::isfinite(v) ? v : 0.f; }
    }
    return y;
}

// ---- the loss ---------------------------------------------------------------------------------------------------
struct Parts { double H = 0, T = 0, A = 0, N = 0, B = 0, C = 0, L = 0, total = 0; double dCents = 0, level = 0, cents = 0, centroid = 0, nhr = 0; bool ok = false; };
Parts compare(const Job& j, const Note& nt, const Feat& r, const Feat& m) {
    Parts p;
    if (!m.ok || !r.ok) { p.total = 60; return p; }
    p.ok = true;
    const size_t H = std::min(r.harm.size(), m.harm.size());
    double s = 0;
    for (size_t h = 0; h < H; ++h) s += std::min(30.0, std::fabs(r.harm[h] - m.harm[h]));
    p.H = H ? s / H : 30;
    s = 0;
    int n = 0;
    for (int i = 0; i < NEARLY; ++i) for (int h = 0; h < NEH; ++h) { if (r.early[i][h] <= -60 && m.early[i][h] <= -60) continue; s += std::min(30.0, std::fabs(r.early[i][h] - m.early[i][h])); ++n; }
    p.T = n ? s / n : 0;
    s = 0;
    for (int i = 0; i < NATT; ++i) s += std::fabs(r.att[i] - m.att[i]);
    p.A = s / NATT;
    p.N = std::fabs(std::max(-45.0, r.nhr) - std::max(-45.0, m.nhr));
    s = 0; n = 0;
    for (int i = 0; i < NBAND; ++i) { if (r.band[i] <= -60 && m.band[i] <= -60) continue; s += std::min(30.0, std::fabs(r.band[i] - m.band[i])); ++n; }
    p.B = n ? s / n : 0;
    p.cents = m.cents; p.level = m.level; p.centroid = m.centroid; p.nhr = m.nhr;
    // (the pitch against the recording's own, its offset over the model's notes taken off in finish(): the players
    // are off the keys and loud notes run sharp, while the model's own tuning is set after the fit, at its presets)
    p.dCents = m.cents - (std::isfinite(r.cents) ? r.cents : 0);
    auto W = [&](const char* k) { const auto f = j.w.find(k); const auto g = nt.mask.find(k); return (f == j.w.end() ? 0.0 : f->second) * (g == nt.mask.end() ? 1.0 : g->second); };
    p.total = W("H") * p.H + W("T") * p.T + W("A") * p.A + W("N") * p.N + W("B") * p.B;
    return p;
}

// a note scored: against its recording, or (a "must" note) by how far under its least level it fell, 10 a dB, and 50
// more when it does not play its own note (off it by over 40 c, or no clean tone there: another slot, a squeal)
Parts scoreNote(const Job& j, const Note& n, const Feat& m) {
    if (std::isnan(n.must)) return compare(j, n, n.ref, m);
    Parts p;
    p.level = m.ok ? m.level : -300;
    // (aimed a dB over the least, so the search does not park on the line the acceptance draws)
    p.total = 10 * std::min(20.0, std::max(0.0, n.must + 1 - p.level));
    p.cents = m.ok ? m.cents : 1e3; p.nhr = m.ok ? m.nhr : 0; p.centroid = m.ok ? m.centroid : 0;
    if (!m.ok || std::fabs(m.cents) > 40 || m.nhr > -10) p.total += 50;
    return p;
}
// every note of the job scored with one candidate's values: the parts a note, then the level term by model
struct Score { std::vector<Parts> parts; double fit = 0, held = 0, must = 0; }; // (must: the musts' penalty, searched on, judged apart)
void finish(const Job& j, Score& S) {
    std::map<int, std::vector<double>> diff, dc;
    const auto maskOf = [&](size_t i, const char* k) { const auto g = j.notes[i].mask.find(k); return g == j.notes[i].mask.end() ? 1.0 : g->second; };
    for (size_t i = 0; i < j.notes.size(); ++i) if (S.parts[i].ok) {
        if (maskOf(i, "L") > 0) diff[j.notes[i].model].push_back(S.parts[i].level - j.notes[i].ref.level);
        dc[j.notes[i].model].push_back(S.parts[i].dCents);
    }
    std::map<int, double> off, offC;
    const auto med = [](std::vector<double> v) { std::nth_element(v.begin(), v.begin() + v.size() / 2, v.end()); return v[v.size() / 2]; };
    for (auto& [m, d] : diff) off[m] = med(d);
    for (auto& [m, d] : dc) offC[m] = med(d);
    const double wL = j.w.count("L") ? j.w.at("L") : 0, wC = j.w.count("C") ? j.w.at("C") : 1;
    double sf = 0, wf = 0, sh = 0, wh = 0, pen = 0;
    for (size_t i = 0; i < j.notes.size(); ++i) {
        Parts& p = S.parts[i];
        if (p.ok) {
            p.L = std::min(20.0, std::fabs(p.level - j.notes[i].ref.level - off[j.notes[i].model]));
            p.C = std::max(0.0, std::fabs(p.dCents - offC[j.notes[i].model]) - j.cDead) / 5;
            p.total += wL * maskOf(i, "L") * p.L + wC * p.C;
        }
        const double w = j.notes[i].weight;
        if (j.notes[i].group == "must") {
            pen += p.total;
            // (brighter blown harder: its centroid at least ratio times the other's, aimed 5 % over; 100 a unit short)
            const Note& n = j.notes[i];
            if (n.brighterThan >= 0 && size_t(n.brighterThan) < j.notes.size()) {
                const double lo = S.parts[size_t(n.brighterThan)].centroid, r = lo > 0 ? p.centroid / lo : 0;
                pen += 100 * std::max(0.0, n.ratio * 1.05 - r);
            }
            continue;
        }
        if (j.notes[i].group == "held") { sh += w * p.total; wh += w; } else { sf += w * p.total; wf += w; }
    }
    S.fit = wf > 0 ? sf / wf : 0;
    S.must = pen;
    S.held = wh > 0 ? sh / wh : 0;
}
Score scoreOne(const Job& j, const Vals& v) {
    Score S;
    S.parts.resize(j.notes.size());
    for (size_t i = 0; i < j.notes.size(); ++i) {
        const Note& n = j.notes[i];
        const auto P = paramsFor(j, v, n);
        const std::vector<float> y = renderModel(j, n, P);
        S.parts[i] = scoreNote(j, n, features(y, j.sr, n.f0));
    }
    finish(j, S);
    return S;
}
// many candidates, their (candidate, note) pairs spread over the threads
std::vector<Score> scoreMany(const Job& j, const std::vector<Vals>& X) {
    std::vector<Score> out(X.size());
    for (auto& s : out) s.parts.resize(j.notes.size());
    const size_t total = X.size() * j.notes.size();
    std::atomic<size_t> next { 0 };
    auto work = [&] {
        for (size_t k; (k = next++) < total;) {
            const size_t c = k / j.notes.size(), i = k % j.notes.size();
            const Note& n = j.notes[i];
            const auto P = paramsFor(j, X[c], n);
            out[c].parts[i] = scoreNote(j, n, features(renderModel(j, n, P), j.sr, n.f0));
        }
    };
    std::vector<std::thread> pool;
    for (int t = 1; t < std::min<int>(j.threads, int(total)); ++t) pool.emplace_back(work);
    work();
    for (auto& t : pool) t.join();
    for (auto& s : out) finish(j, s);
    return out;
}

void loadRefs(Job& j) {
    std::map<std::string, Audio> files;
    std::mutex mu;
    if (!cacheDir.empty()) mkdir(cacheDir.c_str(), 0755);
    std::atomic<size_t> next { 0 };
    auto work = [&] {
        for (size_t i; (i = next++) < j.notes.size();) {
            Note& n = j.notes[i];
            if (n.file.empty()) continue;
            const std::string cp = cacheDir.empty() ? "" : cacheName(n.file, n.a, n.b, j.sr, n.f0);
            if (!cp.empty() && loadFeat(cp, n.ref)) continue;
            Audio A;
            { std::lock_guard<std::mutex> l(mu); if (!files.count(n.file)) files[n.file] = readAudio(n.file); A = files[n.file]; }
            if (A.x.empty()) { std::fprintf(stderr, "cannot read %s\n", n.file.c_str()); continue; }
            if (std::fabs(A.sr - j.sr) > 1) { std::fprintf(stderr, "%s is at %.0f Hz, the job at %.0f\n", n.file.c_str(), A.sr, j.sr); continue; }
            const size_t a = size_t(std::max(0.0, n.a * A.sr)), b = std::min(A.x.size(), size_t(n.b * A.sr));
            const std::vector<float> seg(A.x.begin() + long(std::min(a, b)), A.x.begin() + long(b));
            if (std::getenv("FIT_DEBUG")) { double pk = 0; for (float v : seg) pk = std::max(pk, double(std::fabs(v))); std::fprintf(stderr, "%s %zu..%zu of %zu peak %g\n", n.id.c_str(), a, b, A.x.size(), pk); }
            n.ref = features(seg, A.sr, n.f0);
            if (!cp.empty() && n.ref.ok) saveFeat(cp, n.ref);
        }
    };
    std::vector<std::thread> pool;
    for (int t = 1; t < j.threads; ++t) pool.emplace_back(work);
    work();
    for (auto& t : pool) t.join();
}

// ---- the answer as JSON -------------------------------------------------------------------------------------------
std::string num(double v) { char b[48]; std::snprintf(b, sizeof b, "%.6g", std::isfinite(v) ? v : 0.0); return b; }
std::string featJson(const Feat& F) {
    std::string s = "{\"ok\":" + std::string(F.ok ? "true" : "false") + ",\"f0\":" + num(F.f0) + ",\"cents\":" + num(F.cents) + ",\"level\":" + num(F.level) +
        ",\"nhr\":" + num(F.nhr) + ",\"centroid\":" + num(F.centroid) + ",\"harm\":[";
    for (size_t h = 0; h < F.harm.size(); ++h) s += (h ? "," : "") + num(F.harm[h]);
    s += "],\"att\":[";
    for (int i = 0; i < NATT; ++i) s += (i ? "," : "") + num(F.att[i]);
    s += "],\"band\":[";
    for (int i = 0; i < NBAND; ++i) s += (i ? "," : "") + num(F.band[i]);
    s += "],\"early\":[";
    for (int i = 0; i < NEARLY; ++i) for (int h = 0; h < NEH; ++h) s += (i || h ? "," : "") + num(F.early[i][h]);
    return s + "]}";
}
std::string scoreJson(const Job& j, const Score& S) {
    std::string s = "{\"fit\":" + num(S.fit) + ",\"held\":" + num(S.held) + ",\"must\":" + num(S.must) + ",\"notes\":[";
    for (size_t i = 0; i < S.parts.size(); ++i) {
        const Parts& p = S.parts[i];
        s += std::string(i ? "," : "") + "{\"id\":\"" + j.notes[i].id + "\",\"total\":" + num(p.total) + ",\"H\":" + num(p.H) + ",\"T\":" + num(p.T) + ",\"A\":" + num(p.A) +
            ",\"N\":" + num(p.N) + ",\"B\":" + num(p.B) + ",\"C\":" + num(p.C) + ",\"L\":" + num(p.L) + ",\"cents\":" + num(p.cents) + ",\"centroid\":" + num(p.centroid) + ",\"nhr\":" + num(p.nhr) + ",\"level\":" + num(p.level) + "}";
    }
    return s + "]}";
}
std::string valsJson(const Job& j, const Vals& v) {
    std::string s = "[";
    for (size_t i = 0; i < v.size(); ++i) s += std::string(i ? "," : "") + "{\"param\":\"" + j.dims[i].param + "\",\"at\":" + std::to_string(j.dims[i].at) + ",\"value\":" + num(v[i]) + "}";
    return s + "]";
}

// ---- CMA-ES (Hansen, "The CMA Evolution Strategy: A Tutorial", 2016) on the unit cube, BIPOP restarts (Hansen 2009) --
struct Rng { uint64_t s; double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return double(s >> 11) / double(1ull << 53); } double g() { const double a = u(), b = u(); return std::sqrt(-2 * std::log(a + 1e-300)) * std::cos(TWO_PI * b); } };
void eigen(int n, std::vector<double>& A, std::vector<double>& V, std::vector<double>& w) {
    V.assign(size_t(n * n), 0);
    for (int i = 0; i < n; ++i) V[size_t(i * n + i)] = 1;
    for (int sweep = 0; sweep < 60; ++sweep) {
        double off = 0;
        for (int p = 0; p < n; ++p) for (int q = p + 1; q < n; ++q) off += A[size_t(p * n + q)] * A[size_t(p * n + q)];
        if (off < 1e-22) break;
        for (int p = 0; p < n; ++p)
            for (int q = p + 1; q < n; ++q) {
                const double apq = A[size_t(p * n + q)];
                if (std::fabs(apq) < 1e-30) continue;
                const double th = (A[size_t(q * n + q)] - A[size_t(p * n + p)]) / (2 * apq);
                const double t = (th >= 0 ? 1 : -1) / (std::fabs(th) + std::sqrt(th * th + 1)), c = 1 / std::sqrt(t * t + 1), s = t * c;
                for (int k = 0; k < n; ++k) { const double a = A[size_t(k * n + p)], b = A[size_t(k * n + q)]; A[size_t(k * n + p)] = c * a - s * b; A[size_t(k * n + q)] = s * a + c * b; }
                for (int k = 0; k < n; ++k) { const double a = A[size_t(p * n + k)], b = A[size_t(q * n + k)]; A[size_t(p * n + k)] = c * a - s * b; A[size_t(q * n + k)] = s * a + c * b; }
                for (int k = 0; k < n; ++k) { const double a = V[size_t(k * n + p)], b = V[size_t(k * n + q)]; V[size_t(k * n + p)] = c * a - s * b; V[size_t(k * n + q)] = s * a + c * b; }
            }
    }
    w.resize(size_t(n));
    for (int i = 0; i < n; ++i) w[size_t(i)] = std::max(A[size_t(i * n + i)], 1e-20);
}
double toPhys(const Dim& d, double u) { u = std::clamp(u, 0.0, 1.0); return d.log ? d.lo * std::pow(d.hi / d.lo, u) : d.lo + (d.hi - d.lo) * u; }
double toUnit(const Dim& d, double v) { return std::clamp(d.log ? std::log(v / d.lo) / std::log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo), 0.0, 1.0); }

int fitJob(const Job& j) {
    const auto t0 = std::chrono::steady_clock::now();
    auto elapsed = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); };
    const int n = int(j.dims.size());
    Vals x0 = Vals(size_t(n));
    for (int i = 0; i < n; ++i) x0[size_t(i)] = j.dims[size_t(i)].x0;
    const Score S0 = scoreOne(j, x0);
    if (n == 0) { std::printf("{\"before\":%s,\"after\":%s,\"vals\":[],\"evals\":1,\"seconds\":%s}\n", scoreJson(j, S0).c_str(), scoreJson(j, S0).c_str(), num(elapsed()).c_str()); return 0; }
    std::vector<double> start = std::vector<double>(size_t(n));
    for (int i = 0; i < n; ++i) start[size_t(i)] = toUnit(j.dims[size_t(i)], x0[size_t(i)]);
    auto decode = [&](const std::vector<double>& u) { Vals v = Vals(size_t(n)); for (int i = 0; i < n; ++i) v[size_t(i)] = toPhys(j.dims[size_t(i)], u[size_t(i)]); return v; };
    auto penalty = [&](const std::vector<double>& u) { double p = 0; for (double v : u) p += v < 0 ? v * v : v > 1 ? (v - 1) * (v - 1) : 0; return 20 * p; };
    Rng rng { 0x9E3779B97F4A7C15ull ^ uint64_t(j.seed) * 7919 };
    std::vector<double> best = start;
    double bestCost = S0.fit + S0.must;
    int evals = 1, runs = 0, totalGens = 0;
    const int lambda0 = std::max(4 + int(3 * std::log(double(n))), std::min(j.threads, 16));
    auto run = [&](std::vector<double> mean, double sigma, int lambda, int g) {
        const int mu = lambda / 2;
        std::vector<double> wts = std::vector<double>(size_t(mu));
        double wsum = 0, w2 = 0;
        for (int i = 0; i < mu; ++i) { wts[size_t(i)] = std::log(mu + 0.5) - std::log(i + 1.0); wsum += wts[size_t(i)]; }
        for (double& w : wts) { w /= wsum; w2 += w * w; }
        const double mueff = 1 / w2;
        const double cc = (4 + mueff / n) / (n + 4 + 2 * mueff / n), cs = (mueff + 2) / (n + mueff + 5);
        const double c1 = 2 / ((n + 1.3) * (n + 1.3) + mueff), cmu = std::min(1 - c1, 2 * (mueff - 2 + 1 / mueff) / ((n + 2) * (n + 2) + mueff));
        const double damps = 1 + 2 * std::max(0.0, std::sqrt((mueff - 1) / (n + 1)) - 1) + cs, chiN = std::sqrt(double(n)) * (1 - 1.0 / (4 * n) + 1.0 / (21.0 * n * n));
        std::vector<double> pc(size_t(n), 0), ps(size_t(n), 0), C(size_t(n * n), 0), B(size_t(n * n), 0), D(size_t(n), 1);
        for (int i = 0; i < n; ++i) { C[size_t(i * n + i)] = 1; B[size_t(i * n + i)] = 1; }
        const double sigma0 = sigma;
        double runBest = 1e300;
        int since = 0;
        ++runs;
        for (int gen = 0; gen < g; ++gen) {
            if (j.budget > 0 && elapsed() > j.budget) break;
            std::vector<std::vector<double>> X(size_t(lambda), std::vector<double>(size_t(n), 0.0)), Z(size_t(lambda), std::vector<double>(size_t(n), 0.0));
            for (int k = 0; k < lambda; ++k) {
                std::vector<double> z(size_t(n), 0.0), y(size_t(n), 0.0);
                for (int i = 0; i < n; ++i) z[size_t(i)] = rng.g();
                for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) y[size_t(i)] += B[size_t(i * n + q)] * D[size_t(q)] * z[size_t(q)];
                for (int i = 0; i < n; ++i) X[size_t(k)][size_t(i)] = mean[size_t(i)] + sigma * y[size_t(i)];
                Z[size_t(k)] = y;
            }
            std::vector<Vals> V;
            for (auto& x : X) V.push_back(decode(x));
            const std::vector<Score> sc = scoreMany(j, V);
            std::vector<std::pair<double, int>> f = std::vector<std::pair<double, int>>(size_t(lambda));
            for (int k = 0; k < lambda; ++k) {
                const double c = sc[size_t(k)].fit + sc[size_t(k)].must + penalty(X[size_t(k)]);
                f[size_t(k)] = { c, k };
                ++evals;
                if (c < bestCost) { bestCost = c; best = X[size_t(k)]; }
            }
            ++totalGens;
            std::sort(f.begin(), f.end());
            if (f[0].first < runBest - 1e-3) { runBest = f[0].first; since = 0; } else ++since;
            std::vector<double> yw(size_t(n), 0);
            for (int i = 0; i < n; ++i) { mean[size_t(i)] = 0; for (int k = 0; k < mu; ++k) { mean[size_t(i)] += wts[size_t(k)] * X[size_t(f[size_t(k)].second)][size_t(i)]; yw[size_t(i)] += wts[size_t(k)] * Z[size_t(f[size_t(k)].second)][size_t(i)]; } }
            std::vector<double> t(size_t(n), 0), cy(size_t(n), 0);
            for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) t[size_t(i)] += B[size_t(q * n + i)] * yw[size_t(q)];
            for (int i = 0; i < n; ++i) t[size_t(i)] /= D[size_t(i)];
            for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) cy[size_t(i)] += B[size_t(i * n + q)] * t[size_t(q)];
            double psn = 0;
            for (int i = 0; i < n; ++i) { ps[size_t(i)] = (1 - cs) * ps[size_t(i)] + std::sqrt(cs * (2 - cs) * mueff) * cy[size_t(i)]; psn += ps[size_t(i)] * ps[size_t(i)]; }
            psn = std::sqrt(psn);
            const bool hs = psn / std::sqrt(1 - std::pow(1 - cs, 2 * (gen + 1))) / chiN < 1.4 + 2.0 / (n + 1);
            for (int i = 0; i < n; ++i) pc[size_t(i)] = (1 - cc) * pc[size_t(i)] + (hs ? std::sqrt(cc * (2 - cc) * mueff) * yw[size_t(i)] : 0);
            for (int i = 0; i < n; ++i)
                for (int q = 0; q < n; ++q) {
                    double r = 0;
                    for (int k = 0; k < mu; ++k) r += wts[size_t(k)] * Z[size_t(f[size_t(k)].second)][size_t(i)] * Z[size_t(f[size_t(k)].second)][size_t(q)];
                    C[size_t(i * n + q)] = (1 - c1 - cmu) * C[size_t(i * n + q)] + c1 * (pc[size_t(i)] * pc[size_t(q)] + (hs ? 0 : cc * (2 - cc) * C[size_t(i * n + q)])) + cmu * r;
                }
            sigma *= std::exp((cs / damps) * (psn / chiN - 1));
            sigma = std::min(sigma, 0.5);
            std::vector<double> A = C, w;
            eigen(n, A, B, w);
            for (int i = 0; i < n; ++i) D[size_t(i)] = std::sqrt(w[size_t(i)]);
            if (std::getenv("FIT_VERBOSE")) std::fprintf(stderr, "run %d gen %d lambda %d best %.3f median %.3f sigma %.3f %.1f s\n", runs, gen, lambda, bestCost, f[size_t(lambda / 2)].first, sigma, elapsed());
            if (sigma < 1e-3 * sigma0 || since >= 25) break;
        }
    };
    run(start, j.sigma0, lambda0, j.gens);
    if (j.budget > 0) {
        int large = 0, spentLarge = 0, spentSmall = 0;
        while (elapsed() < j.budget) {
            const int e0 = evals;
            if (spentLarge <= spentSmall) { ++large; run(best, j.sigma0, lambda0 << std::min(large, 4), j.gens); spentLarge += evals - e0; }
            else {
                const double u = rng.u();
                const int lam = std::max(lambda0, int(lambda0 * std::pow(0.5 * (lambda0 << std::max(large, 1)) / lambda0, rng.u() * rng.u())));
                run(best, j.sigma0 * std::pow(10.0, -2 * u), lam, j.gens);
                spentSmall += evals - e0;
            }
        }
    }
    const Vals vb = decode(best);
    const Score S1 = scoreOne(j, vb);
    std::printf("{\"before\":%s,\"after\":%s,\"vals\":%s,\"evals\":%d,\"generations\":%d,\"runs\":%d,\"seconds\":%s}\n", scoreJson(j, S0).c_str(), scoreJson(j, S1).c_str(),
        valsJson(j, vb).c_str(), evals, totalGens, runs, num(elapsed()).c_str());
    return 0;
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 3) { std::fprintf(stderr, "s88fit eval|fit|render|features JOB [DIR]\n"); return 1; }
    const std::string cmd = argv[1];
    if (cmd == "probe") { const Audio A = readAudio(argv[2]); double pk = 0; for (float v : A.x) pk = std::max(pk, double(std::fabs(v))); std::printf("%.0f Hz, %zu samples, peak %.4f\n", A.sr, A.x.size(), pk); return 0; }
    Job j = readJob(argv[2]);
    Vals x0(j.dims.size());
    for (size_t i = 0; i < j.dims.size(); ++i) x0[i] = j.dims[i].x0;
    if (cmd == "render") {
        const std::string dir = argc > 3 ? argv[3] : ".";
        mkdir(dir.c_str(), 0755);
        std::atomic<size_t> next { 0 };
        auto work = [&] { for (size_t i; (i = next++) < j.notes.size();) writeWav(dir + "/" + j.notes[i].id + ".wav", renderModel(j, j.notes[i], paramsFor(j, x0, j.notes[i])), j.sr); };
        std::vector<std::thread> pool;
        for (int t = 1; t < j.threads; ++t) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
        return 0;
    }
    if (cmd != "time") loadRefs(j);
    if (cmd == "features") { // the recordings' features and the model's as the job sets it, note by note
        std::printf("[");
        for (size_t i = 0; i < j.notes.size(); ++i) {
            const Note& n = j.notes[i];
            const Feat m = features(renderModel(j, n, paramsFor(j, x0, n)), j.sr, n.f0);
            std::printf("%s{\"id\":\"%s\",\"ref\":%s,\"model\":%s}", i ? ",\n" : "", n.id.c_str(), featJson(n.ref).c_str(), featJson(m).c_str());
        }
        std::printf("]\n");
        return 0;
    }
    if (cmd == "eval") {
        const Score S = scoreMany(j, { x0 })[0];
        std::printf("%s\n", scoreJson(j, S).c_str());
        return 0;
    }
    if (cmd == "fit") return fitJob(j);
    if (cmd == "time") { // ns a sample of the model alone, rendering each note (one thread, best of three; the thread's
        // own CPU time, not the clock's: a machine busy with other work does not count against the model)
        const auto cpuNow = [] { timespec t; clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t); return double(t.tv_sec) * 1e9 + double(t.tv_nsec); };
        double best = 1e300;
        for (int rep = 0; rep < 3; ++rep) {
            double ns = 0, smp = 0;
            for (const Note& n : j.notes) {
                const auto P = paramsFor(j, x0, n);
                const double t0 = cpuNow();
                const std::vector<float> y = renderModel(j, n, P);
                ns += cpuNow() - t0;
                smp += double(y.size());
            }
            best = std::min(best, ns / std::max(1.0, smp));
        }
        std::printf("{\"nsPerSample\":%s}\n", num(best).c_str());
        return 0;
    }
    std::fprintf(stderr, "unknown command %s\n", cmd.c_str());
    return 1;
}
