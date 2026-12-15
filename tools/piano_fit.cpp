// The PIANO kind fitted to a recorded grand, key by key: a CMA-ES (a derivative-free evolution strategy: Hansen's
// covariance matrix adaptation) over each key's physics, minimising a perceptual loss between the model and the
// recorded takes of that key at pp, mf and ff together (docs/PIANO.md 9). Not a test: the tool that made Piano.cpp's
// tables. tools/piano_fit.mjs drives it (the takes, the keys in parallel, the smoothing across the keyboard); built by
// it, or by hand after the native build (cmake --build build):
//   c++ -std=c++17 -O2 -pthread -DPIANO_FIT -Isrc/stellate88 -Ithird_party/musl-math tools/piano_fit.cpp src/stellate88/Piano.cpp \
//       build/libs88_engine.a build/libs88_musl_math.a [-framework Accelerate] -o build/piano_fit
//   build/piano_fit fit JOB [generations]     one key: the CMA-ES from the tables' values, the best as one JSON line
//   build/piano_fit eval JOB                  one key with the tables as built (no fit), its loss as one JSON line
//   build/piano_fit wav JOB OUT               the model's takes as built, raw float 44.1 kHz, for listening
//   build/piano_fit level KEY VEL             the tables' note: its peak and the RMS of its first second
//   build/piano_fit tailcheck JOB             the closed-form ring against the voice rendered to its end, window by window
// JOB is a text file: `key K`, `cents C` and `B B` (partial 1's tuning and the inharmonicity, measured), then one
// `take DYN VEL FILE` a take (an AIFF; DYN pp, mf or ff; VEL the velocity the tables play it at), and for fit and
// eval with given physics, `set NAME VALUE` lines (the names of fit::Over); for fit, `prior W` pulls the search to
// its start (the tables' values) by W x the squared distance in the unit cube, and `sigma0 S` is its first step.
// The speed (docs/PIANO.md 9.7): `threads N` scores a generation's candidates N at a time; `budget S` restarts the
// search (BIPOP) until S seconds have passed; `start NAME VALUE` starts it elsewhere than the tables; `cache DIR` keeps
// the takes' features there; `exact 1` renders every sample instead of the ring in closed form past 1.6 s. Built with
// -pthread (and -framework Accelerate on macOS, for its FFT).
//
// The loss, each take read the same way for the recording and the model (both aligned where their 1 ms envelope first
// reaches a tenth of its peak), every level floored at the recording's own noise (its last second, + 3 dB), so the
// model is not asked to copy the room:
//   S  multi-resolution log-magnitude STFT: Hann frames of 256, 1024 and 4096 samples (5.8, 23 and 93 ms), hop a
//      quarter, over the first 1.5 s, the power summed in third-octave bands 40 Hz to 16 kHz (a band only where the
//      frame resolves it: at least one bin wide), the mean absolute dB difference over the cells either one sounds in
//   L  partial by partial over the long ring: partials 1 to 16 (below 10 kHz), one DFT bin a frame of four periods,
//      each window's mean level (0.05-0.3, 0.3-1, 1-3, 3-10, 10-25 s) where the recording's partial stands 10 dB over
//      the level half way to its neighbours: the mean absolute dB difference
//   D  the same windows' decay rates (a line through each): |difference| dB/s x min(window, 4 s) / 2, in dB
//   A  the attack: an RMS envelope over one period (2 to 10 ms), 1 ms steps, 5 ms before to 150 ms after the
//      alignment, in dB (not scored where the take's first frame is within 12 dB of its top: the precursor, 9.8)
//   E  partials 1 to 16 frame by frame (a 0.25 s hop to 25 s), the mean absolute dB difference, 40 at most
//   O  the onset: the 256-sample STFT's cells in the first 60 ms, as S reads them
//   M  the beats: partials 1 to 6, 0.3 to 15 s, where the recording's partial is within 35 dB of its top, each trace
//      less a quadratic, its modulation at 21 rates from 0.08 to 2.5 Hz (a quarter octave apart), in dB
//   loss = S + L / 4 + E / 2 + D / 2 + wA A + O / 4 + wM M a take (wA 2, wM 1: the job's `wA` and `wM` lines), the
//   mean over a key's takes. One gain a key (the recording's level is the room's and the microphone's) is the best
//   for the key's takes together, found for each candidate. docs/PIANO.md 9.8 has why each term is there.
// `piano_fit joint LIST [generations]` fits chosen parameters for every key at once, as straight lines between keys
// 21, 50, 79 and 108 on the tables' values, the mean loss over the keys: the instrument fitted as one (9.8).
// The dimensions include, since 9.11, epsX and epsXq (the bridge's reactance by partial), phantom (THE TWO ENDS) and
// radHz (the radiation's high-pass). KNOCK_TILT's dimension is gone with the table.
#include "Kinds.h"
#include "Model.h"
#include "Piano.h"
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <functional>
#include <map>
#include <sstream>
#include <string>
#include <sys/stat.h>
#include <thread>
#include <vector>
#ifdef __APPLE__
#include <Accelerate/Accelerate.h> // (the transform: vDSP's where there is one, the plan below elsewhere)
#endif

using namespace s88;

namespace {
constexpr double SR = 44100;
constexpr double TWO_PI = 6.283185307179586;
const double WIN[5][2] = { { 0.05, 0.3 }, { 0.3, 1 }, { 1, 3 }, { 3, 10 }, { 10, 25 } };
constexpr int NWIN = 5, NPART = 16, NRES = 3;
const int RES[NRES] = { 256, 1024, 4096 };
constexpr double STFT_S = 1.5;
constexpr int ATTACK_MS = 150;  // the attack's envelope, ms after the alignment
constexpr double ONSET_S = 0.06; // the attack's spectrum: the finest STFT's frames centred in the first 60 ms

// ---- AIFF, big-endian PCM; channels averaged ---------------------------------------------------------------------
std::vector<float> readAiff(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    std::vector<unsigned char> b((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    auto u32 = [&](size_t o) { return uint32_t(b[o]) << 24 | uint32_t(b[o + 1]) << 16 | uint32_t(b[o + 2]) << 8 | b[o + 3]; };
    auto u16 = [&](size_t o) { return uint16_t(b[o] << 8 | b[o + 1]); };
    if (b.size() < 12 || std::memcmp(&b[0], "FORM", 4) || (std::memcmp(&b[8], "AIFF", 4) && std::memcmp(&b[8], "AIFC", 4))) { std::fprintf(stderr, "not AIFF: %s\n", path.c_str()); std::exit(1); }
    int ch = 0, bits = 0;
    uint32_t frames = 0;
    size_t data = 0, dlen = 0;
    for (size_t o = 12; o + 8 <= b.size();) {
        const uint32_t size = u32(o + 4);
        if (!std::memcmp(&b[o], "COMM", 4)) { ch = int16_t(u16(o + 8)); frames = u32(o + 10); bits = int16_t(u16(o + 14)); }
        if (!std::memcmp(&b[o], "SSND", 4)) { const uint32_t off = u32(o + 8); data = o + 16 + off; dlen = size - 8 - off; }
        o += 8 + size + (size & 1);
    }
    const int by = (bits + 7) / 8;
    const size_t n = std::min<size_t>(frames, dlen / (by * ch));
    std::vector<float> x(n);
    for (size_t i = 0; i < n; ++i) {
        double s = 0;
        for (int c = 0; c < ch; ++c) {
            const size_t o = data + (i * ch + c) * by;
            if (by == 2) s += int16_t(u16(o)) / 32768.0;
            else if (by == 3) s += double(int32_t((uint32_t(b[o]) << 24) | (uint32_t(b[o + 1]) << 16) | (uint32_t(b[o + 2]) << 8)) >> 8) / 8388608.0;
            else if (by == 4) s += int32_t(u32(o)) / 2147483648.0;
        }
        x[i] = float(s / ch);
    }
    return x;
}

// the note's start in a take (tools/piano_measure.mjs noteStart, the same rule)
size_t noteStart(const std::vector<float>& x) {
    size_t p = 0;
    for (size_t i = 0; i < x.size(); ++i) if (std::fabs(x[i]) > std::fabs(x[p])) p = i;
    const double peak = std::fabs(x[p]);
    size_t i = p > size_t(SR) ? p - size_t(SR) : 0;
    while (i < p && std::fabs(x[i]) < 0.1 * peak) ++i;
    const int w = int(0.05 * SR);
    double noise = 1e30;
    for (size_t a = 0; a + w < x.size(); a += w) { double s = 0; for (size_t j = a; j < a + w; ++j) s += double(x[j]) * x[j]; noise = std::min(noise, std::sqrt(s / w)); }
    const int e = int(0.001 * SR);
    auto env = [&](size_t at) { double s = 0; for (size_t j = at; j < std::min(x.size(), at + e); ++j) s += double(x[j]) * x[j]; return std::sqrt(s / e); };
    const size_t stop = i > size_t(0.03 * SR) ? i - size_t(0.03 * SR) : 0;
    while (i > stop && env(i - e / 2) > 2 * noise) --i;
    return i > size_t(0.002 * SR) ? i - size_t(0.002 * SR) : 0;
}

// where the 1 ms envelope first reaches a tenth of its peak in the first 0.5 s
size_t alignAt(const std::vector<float>& x, size_t from) {
    const int e = int(0.001 * SR);
    const size_t end = std::min(x.size(), from + size_t(0.5 * SR));
    std::vector<double> env;
    double s = 0, top = 0;
    for (size_t i = from; i < end; ++i) {
        s += double(x[i]) * x[i];
        if (i >= from + e) s -= double(x[i - e]) * x[i - e];
        env.push_back(std::sqrt(std::max(s, 0.0) / e));
        top = std::max(top, env.back());
    }
    for (size_t i = 0; i < env.size(); ++i) if (env[i] >= 0.1 * top) return from + (i > size_t(e / 2) ? i - e / 2 : 0);
    return from;
}

void fft(std::vector<double>& re, std::vector<double>& im) {
    const size_t n = re.size();
    for (size_t i = 1, j = 0; i < n; ++i) {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); }
    }
    for (size_t len = 2; len <= n; len <<= 1) {
        const double a = -TWO_PI / len, wr = std::cos(a), wi = std::sin(a);
        for (size_t i = 0; i < n; i += len) {
            double cr = 1, ci = 0;
            for (size_t k = 0; k < len / 2; ++k) {
                const size_t p = i + k, q = p + len / 2;
                const double tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
                re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
                const double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
            }
        }
    }
}
double dB(double p) { return 10 * std::log10(std::max(p, 1e-20)); } // (of a power)
// the same transform with its bit reversal and twiddles worked out once a size (a thread's own)
struct Plan {
    int n = 0;
    std::vector<int> rev;
    std::vector<double> wr, wi; // e^(-2 pi i k / n), k < n / 2
#ifdef __APPLE__
    int log2n = 0;
    FFTSetupD setup = nullptr;
#endif
    explicit Plan(int N) : n(N), rev(N), wr(N / 2), wi(N / 2) {
        for (int i = 1, j = 0; i < N; ++i) { int bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; rev[i] = j; }
        for (int k = 0; k < N / 2; ++k) { wr[k] = std::cos(TWO_PI * k / N); wi[k] = -std::sin(TWO_PI * k / N); }
#ifdef __APPLE__
        while ((1 << log2n) < N) ++log2n;
        setup = vDSP_create_fftsetupD(log2n, kFFTRadix2);
#endif
    }
    Plan(const Plan&) = delete;
#ifdef __APPLE__
    ~Plan() { if (setup) vDSP_destroy_fftsetupD(setup); }
#endif
    void run(double* re, double* im) const {
#ifdef __APPLE__
        if (setup) { DSPDoubleSplitComplex z { re, im }; vDSP_fft_zipD(setup, &z, 1, log2n, kFFTDirection_Forward); return; }
#endif
        for (int i = 1; i < n; ++i) if (i < rev[i]) { std::swap(re[i], re[rev[i]]); std::swap(im[i], im[rev[i]]); }
        for (int len = 2; len <= n; len <<= 1) {
            const int h = len / 2, st = n / len;
            for (int i = 0; i < n; i += len)
                for (int k = 0; k < h; ++k) {
                    const int p = i + k, q = p + h;
                    const double cr = wr[k * st], ci = wi[k * st];
                    const double tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
                    re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
                }
        }
    }
};
const Plan& planFor(int N) {
    static thread_local std::map<int, Plan> plans;
    auto it = plans.find(N);
    return it != plans.end() ? it->second : plans.emplace(std::piecewise_construct, std::forward_as_tuple(N), std::forward_as_tuple(N)).first->second;
}

// ---- the features of one take ------------------------------------------------------------------------------------
struct Bands { std::vector<int> lo, hi; };
Bands bandsFor(int N) {
    Bands b;
    const double df = SR / N;
    for (int i = 0; i < 27; ++i) {
        const double fc = 40 * std::pow(2.0, i / 3.0), a = fc * std::pow(2.0, -1 / 6.0), z = fc * std::pow(2.0, 1 / 6.0);
        if (z - a < df || z > 0.49 * SR) continue;
        b.lo.push_back(int(std::ceil(a / df))); b.hi.push_back(int(std::ceil(z / df)));
    }
    return b;
}
struct Feat {
    std::vector<float> st[NRES]; // frames x bands, dB
    int frames[NRES] = {}, nb[NRES] = {};
    double lev[NPART][NWIN], slo[NPART][NWIN]; // a partial's window: mean dB, slope dB/s (NaN: not read)
    std::vector<float> tr[NPART]; // a partial's level at each of the grid's frames (NaN: not read), dB
    std::vector<float> env;      // dB
    double seconds = 0, peak = 0; // (peak: dBFS over the first second, the level a key is balanced by)
};
struct Shape { double f[NPART]; int np = 0; double frameS = 0.05; };

// The model past its rendered head (docs/PIANO.md, THE FIT, FASTER): once the hammer has gone the voice is a sum of
// decaying phasors through linear filters, so sample Y of the take is the sum of Re(c p^(Y - base)) over its modes
// (Piano.cpp fit::freeModes), each until the look at which the voice would drop it (kill). A frame's DFT is then a
// few geometric series a mode, not the samples: the 3-10 and 10-25 s windows cost next to nothing to render
struct Tail {
    bool on = false;
    long base = 0, size = 0;  // the take's sample of exponent 0, and the take's whole length (samples)
    std::vector<std::complex<double>> c, p;
    std::vector<double> hz, lr, ph; // a mode's frequency, ln|p|, arg p
    std::vector<long> kill;   // the last exponent it sounds at
    std::vector<std::complex<double>> pN; // p to the frame's length
    std::map<long, std::vector<std::complex<double>>> K; // c p^k a frame's start k, each mode (the same for every partial)
    const std::vector<std::complex<double>>& at(long k) {
        auto it = K.find(k);
        if (it != K.end()) return it->second;
        std::vector<std::complex<double>>& v = K[k];
        v.resize(c.size());
        for (size_t m = 0; m < c.size(); ++m) v[m] = c[m] * std::polar(std::exp(lr[m] * double(k)), ph[m] * double(k));
        return v;
    }
};
// one DFT bin over a Hann frame: the window times the phasor, ready (the same sums as a phasor stepped sample by sample)
struct Bin { int frame = 0; double f = 0, ws = 0; std::vector<float> c, s; std::vector<std::complex<double>> g, gc; }; // (g, gc: each mode's and its image's whole-frame sum)
Bin makeBin(double f, int frame) {
    Bin b;
    b.frame = frame; b.f = f;
    b.c.resize(frame); b.s.resize(frame);
    const double w0 = TWO_PI * f / SR;
    for (int i = 0; i < frame; ++i) {
        const double w = 0.5 - 0.5 * std::cos(TWO_PI * (i + 0.5) / frame);
        b.ws += w;
        b.c[i] = float(w * std::cos(w0 * i)); b.s[i] = float(w * std::sin(w0 * i));
    }
    return b;
}
// sum over i < M of w_i r^i, w the Hann window of N
std::complex<double> hannSum(std::complex<double> r, int N, int M) {
    using C = std::complex<double>;
    const double th = TWO_PI / N;
    auto S = [&](C q) { // (1 - q^M) / (1 - q)
        const C d = 1.0 - q;
        if (std::abs(d) < 1e-12) return C(M, 0);
        return (1.0 - std::pow(q, M)) / d;
    };
    const C e = std::polar(1.0, th), eh = std::polar(1.0, th / 2);
    return 0.5 * S(r) - 0.25 * eh * S(r * e) - 0.25 * std::conj(eh) * S(r * std::conj(e));
}
// the same over the whole frame, r^N given (the three series share it: e^(i 2 pi / N) to the N is 1)
std::complex<double> hannSumN(std::complex<double> r, std::complex<double> rN, int N) {
    using C = std::complex<double>;
    const double th = TWO_PI / N;
    const C one = 1.0 - rN, e = std::polar(1.0, th), eh = std::polar(1.0, th / 2);
    auto S = [&](C q) { const C d = 1.0 - q; return std::abs(d) < 1e-12 ? C(N, 0) : one / d; };
    return 0.5 * S(r) - 0.25 * eh * S(r * e) - 0.25 * std::conj(eh) * S(r * std::conj(e));
}
// a partial's level in dB (power of the amplitude) at one frame centred at t (s), x from its alignment point
double binDb(const std::vector<float>& x, Tail* tail, size_t a, const Bin& b, double t) {
    const int frame = b.frame;
    const long c = long(a) + long(t * SR) - frame / 2;
    const long size = tail && tail->on ? tail->size : long(x.size());
    if (c < 0 || c + frame > size) return NAN;
    double re = 0, im = 0;
    if (c + frame <= long(x.size())) {
        // (in float, sixteen lanes, each block of 256 summed into double: a part in 10^6 of the double sum, 10^-5 dB)
        const float *v = &x[c], *bc = b.c.data(), *bs = b.s.data();
        int i = 0;
        while (i < frame) {
            const int end = std::min(frame, i + 256);
            float ar[16] = {}, ai[16] = {};
            for (; i + 16 <= end; i += 16)
                for (int l = 0; l < 16; ++l) { ar[l] += v[i + l] * bc[i + l]; ai[l] += v[i + l] * bs[i + l]; }
            for (; i < end; ++i) { ar[0] += v[i] * bc[i]; ai[0] += v[i] * bs[i]; }
            for (int l = 0; l < 16; ++l) { re += ar[l]; im -= ai[l]; }
        }
    } else { // the frame from the modes: X = 1/2 sum (K hannSum(p e^-jw) + conj K hannSum(conj p e^-jw)), K = c p^(c - base)
        std::complex<double> X {};
        const long k0 = c - tail->base;
        const std::vector<std::complex<double>>& K = tail->at(k0);
        const double w0 = TWO_PI * b.f / SR;
        for (size_t m = 0; m < K.size(); ++m) {
            const int M = int(std::clamp<long>(tail->kill[m] - k0 + 1, 0, frame));
            if (M == frame) X += K[m] * b.g[m] + std::conj(K[m]) * b.gc[m];
            else if (M > 0) X += K[m] * hannSum(tail->p[m] * std::polar(1.0, -w0), frame, M) + std::conj(K[m]) * hannSum(std::conj(tail->p[m]) * std::polar(1.0, -w0), frame, M);
        }
        X *= 0.5;
        re = X.real(); im = X.imag();
    }
    return dB(4 * (re * re + im * im) / (b.ws * b.ws));
}
double hopFor(double t) { return t < 0.3 ? 0.01 : t < 1 ? 0.02 : t < 3 ? 0.05 : t < 10 ? 0.1 : 0.2; }
// every frame the windows read, in order (the trace E compares them one by one): its time and its window
struct Grid { std::vector<double> t; std::vector<int> w; Grid() { for (int wi = 0; wi < NWIN; ++wi) for (double t = WIN[wi][0]; t < WIN[wi][1]; t += hopFor(t)) { this->t.push_back(t); w.push_back(wi); } } };
const Grid& grid() { static const Grid g; return g; }

// mask: for the recording, where each window may be read (its floor); for the model, the recording's mask is used
struct Mask { bool ok[NPART][NWIN]; std::vector<float> stFloor[NRES]; float envFloor = -200; bool attack = true; }; // (attack: the take's onset is a clean blow)

Feat features(const std::vector<float>& x, Tail* tail, size_t a, const Shape& sh, double seconds, Mask* make, const Mask* use) {
    Feat F;
    const long size = tail && tail->on ? tail->size : long(x.size());
    F.seconds = std::min(seconds, double(size - long(a)) / SR);
    for (size_t i = a > size_t(0.01 * SR) ? a - size_t(0.01 * SR) : 0; i < std::min(x.size(), a + size_t(SR)); ++i) F.peak = std::max(F.peak, double(std::fabs(x[i])));
    F.peak = 20 * std::log10(std::max(F.peak, 1e-10));
    // the STFTs
    for (int r = 0; r < NRES; ++r) {
        const int N = RES[r], hop = N / 4;
        const Bands b = bandsFor(N);
        F.nb[r] = int(b.lo.size());
        std::vector<double> re(N), im(N), w(N);
        double ws = 0;
        for (int i = 0; i < N; ++i) { w[i] = 0.5 - 0.5 * std::cos(TWO_PI * (i + 0.5) / N); ws += w[i] * w[i]; }
        int fr = 0;
        std::vector<long> at;
        for (long s = long(a) - N / 2; s + N <= long(a + STFT_S * SR) && s + N <= long(x.size()); s += hop, ++fr) at.push_back(s);
        // two real frames a transform: one the real part, the other the imaginary, parted by symmetry after
        const Plan& plan = planFor(N);
        F.st[r].resize(size_t(fr) * b.lo.size());
        for (int f = 0; f < fr; f += 2) {
            const long s0 = at[f], s1 = f + 1 < fr ? at[f + 1] : -1;
            for (int i = 0; i < N; ++i) {
                re[i] = s0 + i >= 0 ? x[s0 + i] * w[i] : 0;
                im[i] = f + 1 < fr && s1 + i >= 0 ? x[s1 + i] * w[i] : 0;
            }
            plan.run(re.data(), im.data());
            for (int h = 0; h < 2 && f + h < fr; ++h)
                for (size_t k = 0; k < b.lo.size(); ++k) {
                    double p = 0;
                    for (int j = b.lo[k]; j < b.hi[k]; ++j) {
                        const int c = (N - j) & (N - 1);
                        // X0 = (Z[j] + conj Z[N-j]) / 2, X1 = (Z[j] - conj Z[N-j]) / 2i
                        const double xr = h ? 0.5 * (im[j] + im[c]) : 0.5 * (re[j] + re[c]), xi = h ? -0.5 * (re[j] - re[c]) : 0.5 * (im[j] - im[c]);
                        p += xr * xr + xi * xi;
                    }
                    F.st[r][size_t(f + h) * b.lo.size() + k] = float(dB(2 * p / ws));
                }
        }
        F.frames[r] = fr;
        if (make) { // the floor: the take's last second, each band's mean power, + 3 dB
            make->stFloor[r].assign(F.nb[r], -200);
            std::vector<double> acc(F.nb[r], 0);
            int cnt = 0;
            for (long s = long(x.size()) - long(SR); s + N <= long(x.size()); s += hop, ++cnt) {
                for (int i = 0; i < N; ++i) { re[i] = x[s + i] * w[i]; im[i] = 0; }
                fft(re, im);
                for (size_t k = 0; k < b.lo.size(); ++k) for (int j = b.lo[k]; j < b.hi[k]; ++j) acc[k] += 2 * (re[j] * re[j] + im[j] * im[j]) / ws;
            }
            for (int k = 0; k < F.nb[r]; ++k) make->stFloor[r][k] = float(dB(acc[k] / std::max(cnt, 1)) + 3);
        }
    }
    // the partials, window by window
    const int frame = int(sh.frameS * SR);
    for (int n = 0; n < NPART; ++n) {
        if (n >= sh.np) {
            for (int wi = 0; wi < NWIN; ++wi) F.lev[n][wi] = F.slo[n][wi] = NAN;
            continue;
        }
        Bin bin = makeBin(sh.f[n], frame), up, down;
        if (make) { up = makeBin(sh.f[n] + 0.5 * sh.f[0], frame); down = makeBin(std::max(sh.f[n] - 0.5 * sh.f[0], 0.25 * sh.f[0]), frame); }
        if (tail && tail->on) {
            const std::complex<double> e = std::polar(1.0, -TWO_PI * sh.f[n] / SR), eN = std::polar(1.0, -TWO_PI * sh.f[n] / SR * frame);
            if (tail->pN.size() != tail->c.size()) { tail->pN.resize(tail->c.size()); for (size_t m = 0; m < tail->c.size(); ++m) tail->pN[m] = std::pow(tail->p[m], double(frame)); }
            for (size_t m = 0; m < tail->c.size(); ++m) {
                bin.g.push_back(hannSumN(tail->p[m] * e, tail->pN[m] * eN, frame));
                bin.gc.push_back(hannSumN(std::conj(tail->p[m]) * e, std::conj(tail->pN[m]) * eN, frame));
            }
        }
        const Grid& G = grid();
        F.tr[n].assign(G.t.size(), NAN);
        for (int wi = 0; wi < NWIN; ++wi) {
            F.lev[n][wi] = F.slo[n][wi] = NAN;
            if (n >= sh.np || WIN[wi][0] >= F.seconds - sh.frameS) continue;
            if (use && !use->ok[n][wi]) continue;
            const double w0 = WIN[wi][0], w1 = std::min(WIN[wi][1], F.seconds - sh.frameS);
            std::vector<double> ts, ys;
            int above = 0, all = 0;
            for (size_t g = 0; g < G.t.size(); ++g) {
                if (G.w[g] != wi) continue;
                const double t = G.t[g];
                if (t >= w1) break;
                const double l = binDb(x, tail, a, bin, t);
                if (!(l == l)) continue;
                ++all;
                if (make) {
                    const double nb = std::max(binDb(x, nullptr, a, up, t), binDb(x, nullptr, a, down, t));
                    if (!(l > nb + 10)) continue;
                    ++above;
                }
                ts.push_back(t); ys.push_back(l);
                F.tr[n][g] = float(l);
            }
            if (make) make->ok[n][wi] = ts.size() >= 5 && above >= 0.6 * all && w1 - w0 > 0.5 * (WIN[wi][1] - WIN[wi][0]);
            if (make && !make->ok[n][wi]) for (size_t g = 0; g < G.t.size(); ++g) if (G.w[g] == wi) F.tr[n][g] = NAN;
            if (ts.size() < 3 || (make && !make->ok[n][wi])) continue;
            double st = 0, sy = 0, stt = 0, sty = 0;
            const double m = double(ts.size());
            for (size_t i = 0; i < ts.size(); ++i) { st += ts[i]; sy += ys[i]; stt += ts[i] * ts[i]; sty += ts[i] * ys[i]; }
            F.lev[n][wi] = sy / m;
            F.slo[n][wi] = (m * sty - st * sy) / (m * stt - st * st);
        }
    }
    // the attack's envelope: the RMS over a period of partial 1 (2 to 10 ms), so that it follows the energy and not the
    // waveform's crests
    const int e = int(std::clamp(SR / sh.f[0], 0.002 * SR, 0.01 * SR));
    for (int k = -5; k <= ATTACK_MS; ++k) {
        const long c = long(a) + long(k * 0.001 * SR) - e / 2;
        double s = 0;
        for (int i = 0; i < e; ++i) { const long j = c + i; if (j >= 0 && j < long(x.size())) s += double(x[j]) * x[j]; }
        F.env.push_back(float(dB(s / e)));
    }
    if (make) { // the envelope's floor: the take's last second
        double s = 0;
        for (size_t j = x.size() - size_t(SR); j < x.size(); ++j) s += double(x[j]) * x[j];
        make->envFloor = float(dB(s / SR) + 3);
        // a take whose envelope is within 12 dB of its top 5 ms before the blow has something else at its start (A4 pp:
        // 200 ms of a sound 17 dB under the note): its attack and its onset's spectrum are not scored
        const float top = *std::max_element(F.env.begin(), F.env.end());
        make->attack = F.env[0] < top - 12;
    }
    return F;
}

double gWA = 2;   // (job line `wA W`: the attack envelope's weight in the loss)
double gWM = 1;   // (job line `wM W`: the beats')
struct Parts { double S = 0, L = 0, D = 0, A = 0, E = 0, O = 0, M = 0, total = 0; };
// M, the beats: partials 1 to 6, their frames from 0.3 to 15 s less a quadratic in time (the decay), each one's
// modulation at 21 rates from 0.08 to 2.5 Hz (a quarter octave apart), the amplitude in dB; the mean |difference|.
// Unlike E it does not ask the swells to fall at the same moment, only to come as often and as deep
constexpr int MPART = 6, MRATES = 21;
constexpr double M_FROM = 0.3, M_TO = 15;
bool modulation(const std::vector<float>& tr, const std::vector<float>* mask, double* out) {
    const Grid& G = grid();
    std::vector<double> ts, ys;
    // (the frames read: where the recording's partial is within 35 dB of its loudest; under that, its late frames
    // swing with the room's noise, which no model should follow)
    const std::vector<float>& ref = mask ? *mask : tr;
    float top = -400;
    for (float v : ref) if (v == v) top = std::max(top, v);
    for (size_t q = 0; q < tr.size(); ++q) {
        if (G.t[q] < M_FROM || G.t[q] >= M_TO) continue;
        if (!(ref[q] == ref[q]) || ref[q] < top - 35) continue;
        ts.push_back(G.t[q]); ys.push_back(tr[q] == tr[q] ? tr[q] : -200.0);
    }
    if (ts.size() < 20 || ts.back() - ts.front() < 3) return false;
    // the quadratic, least squares (in u = t - mean)
    // (each frame weighted by its hop: the frames are denser early, and the sums are integrals over time)
    std::vector<double> wt(ts.size());
    double mt = 0, W = 0;
    for (size_t i = 0; i < ts.size(); ++i) { wt[i] = hopFor(ts[i]); W += wt[i]; mt += wt[i] * ts[i]; }
    mt /= W;
    double A[3][4] = {};
    for (size_t i = 0; i < ts.size(); ++i) {
        const double u = ts[i] - mt, b[3] = { 1, u, u * u };
        for (int r = 0; r < 3; ++r) { A[r][3] += wt[i] * b[r] * ys[i]; for (int c = 0; c < 3; ++c) A[r][c] += wt[i] * b[r] * b[c]; }
    }
    for (int i = 0; i < 3; ++i) for (int r = i + 1; r < 3; ++r) { const double f = A[r][i] / A[i][i]; for (int c = i; c < 4; ++c) A[r][c] -= f * A[i][c]; }
    double c[3];
    for (int i = 2; i >= 0; --i) { double v = A[i][3]; for (int k = i + 1; k < 3; ++k) v -= A[i][k] * c[k]; c[i] = v / A[i][i]; }
    for (size_t i = 0; i < ts.size(); ++i) { const double u = ts[i] - mt; ys[i] -= c[0] + c[1] * u + c[2] * u * u; ys[i] = std::clamp(ys[i], -30.0, 30.0); }
    for (int k = 0; k < MRATES; ++k) {
        const double f = 0.08 * std::pow(2.0, k / 4.0);
        double re = 0, im = 0;
        for (size_t i = 0; i < ts.size(); ++i) { re += wt[i] * ys[i] * std::cos(TWO_PI * f * ts[i]); im += wt[i] * ys[i] * std::sin(TWO_PI * f * ts[i]); }
        out[k] = 4 * std::sqrt(re * re + im * im) / W; // (peak to peak, dB)
    }
    return true;
}
// the loss of a model's features against a recording's, the model g dB louder
Parts loss(const Feat& r, const Feat& m, const Mask& k, double g) {
    Parts P;
    for (int q = 0; q < NRES; ++q) {
        const int fr = std::min(r.frames[q], m.frames[q]), nb = r.nb[q];
        double s = 0;
        int c = 0;
        const float* fls = k.stFloor[q].data();
        for (int f = 0; f < fr; ++f) { // (no branches: a row of bands at a time, in lanes; a cell under both floors adds 0)
            const float *rv = &r.st[q][f * nb], *mv = &m.st[q][f * nb];
            float sr = 0;
            int cr = 0;
            for (int b = 0; b < nb; ++b) {
                const float fl = fls[b], a = std::max(rv[b], fl), z = std::max(float(mv[b] + g), fl);
                const bool on = a > fl || z > fl;
                sr += on ? std::fabs(a - z) : 0.f; cr += on;
            }
            s += sr; c += cr;
            if (q == 0 && f == int(ONSET_S * SR / (RES[0] / 4))) P.O = c ? s / c : 0; // (the onset's cells: the first 60 ms)
        }
        P.S += (c ? s / c : 0) / NRES;
    }
    double l = 0, d = 0;
    int c = 0;
    for (int n = 0; n < NPART; ++n)
        for (int w = 0; w < NWIN; ++w) {
            if (!k.ok[n][w] || !(r.lev[n][w] == r.lev[n][w])) continue;
            const double ml = m.lev[n][w] == m.lev[n][w] ? m.lev[n][w] + g : -200, ms = m.slo[n][w] == m.slo[n][w] ? m.slo[n][w] : 0;
            l += std::min(std::fabs(r.lev[n][w] - ml), 60.0);
            d += std::min(std::fabs(r.slo[n][w] - ms) * std::min(WIN[w][1] - WIN[w][0], 4.0) / 2, 60.0);
            ++c;
        }
    if (c) { P.L = l / c; P.D = d / c; }
    // E: the partials' level frame by frame over the whole ring (the double decay, the swells and the beats)
    double e = 0;
    int ce = 0;
    for (int n = 0; n < NPART; ++n) {
        const std::vector<float>&rt = r.tr[n], &mt = m.tr[n];
        for (size_t q = 0; q < rt.size() && q < mt.size(); ++q) {
            if (!(rt[q] == rt[q])) continue;
            e += std::min(std::fabs(rt[q] - (mt[q] == mt[q] ? mt[q] + g : -200.0)), 40.0);
            ++ce;
        }
    }
    P.E = ce ? e / ce : 0;
    double mm = 0;
    int cm = 0;
    for (int n = 0; n < MPART; ++n) {
        double a[MRATES], b[MRATES];
        if (!modulation(r.tr[n], nullptr, a) || !modulation(m.tr[n], &r.tr[n], b)) continue;
        if (std::getenv("FIT_MOD")) { std::fprintf(stderr, "p%d rec", n + 1); for (int q = 0; q < MRATES; ++q) std::fprintf(stderr, " %.1f", a[q]); std::fprintf(stderr, "\n   mod"); for (int q = 0; q < MRATES; ++q) std::fprintf(stderr, " %.1f", b[q]); std::fprintf(stderr, "\n"); }
        for (int q = 0; q < MRATES; ++q) mm += std::fabs(a[q] - b[q]);
        cm += MRATES;
    }
    P.M = cm ? mm / cm : 0;
    double s = 0;
    int ca = 0;
    for (size_t i = 0; i < r.env.size() && i < m.env.size(); ++i) {
        const float a = std::max(r.env[i], k.envFloor), z = std::max(float(m.env[i] + g), k.envFloor);
        if (a <= k.envFloor && z <= k.envFloor) continue;
        s += std::fabs(a - z); ++ca;
    }
    P.A = ca ? s / ca : 0;
    if (!k.attack) P.A = P.O = 0;
    P.total = P.S + P.L / 4 + P.E / 2 + P.D / 2 + gWA * P.A + P.O / 4 + gWM * P.M;
    return P;
}

// ---- the model ---------------------------------------------------------------------------------------------------
struct Voice {
    alignas(16) float buf[kind::memLen];
    alignas(16) unsigned char st[kind::stateBytes];
};
thread_local Voice voice; // (a thread's own: a generation's candidates render in parallel)
Op grandOp() {
    Op o;
    o.type = OP_PIANO; o.wave = 0; o.detune = 12; o.damp = 50; o.snap = 50; o.sub = 0; o.dens = 50;
    return o;
}
const Op OP = grandOp();
int gProfile = 0; // (PROFILES, docs/PIANO.md 9.14: job line `profile N`, the grand whose tables the fit starts from and renders)
const kind::Model& modelOf(int p) { return p == 1 ? kind::GRAND_2 : p == 2 ? kind::GRAND_3 : kind::GRAND; }
bool gExact = false; // (job line `exact 1`: every take rendered sample by sample to its end, as before the tail)
constexpr double HEAD_S = 1.6; // what is rendered before the tail takes over: the STFT's 1.5 s, the attack and the peak
std::vector<float> render(int key, double vel, double seconds, Tail* tail = nullptr) {
    kind::Ctl c;
    c.op = &OP;
    c.hz = 440 * std::pow(2.0, (key - 69) / 12.0);
    c.sr = SR; c.note = key; c.vel = float(vel); c.pos = c.posY = c.posZ = 64.f / 127; c.held = true;
    std::memset(voice.buf, 0, sizeof voice.buf);
    std::memset(voice.st, 0, sizeof voice.st);
    kind::Mem m { voice.buf, voice.st };
    const kind::Model& GR = modelOf(gProfile);
    GR.start(m, c);
    const int lead = int(0.02 * SR), n = int(seconds * SR);
    std::vector<float> y(lead + n, 0.f);
    // with a tail: the head sample by sample, to a whole chunk of the voice's (16) and a block's (128) past HEAD_S;
    // then the modes as they stand, and the rest of y is left to them
    const int head = tail && !gExact ? std::min(n, (int(HEAD_S * SR) + 127) / 128 * 128) : n;
    int i = 0;
    for (; i < head; ++i) {
        if (i % 128 == 0) GR.block(m, c);
        const float v = GR.tick(m, 0);
        y[lead + i] = std::isfinite(v) ? v : 0.f;
        if (GR.done(m)) break;
    }
    if (tail) {
        tail->on = false;
        if (head < n && i == head) {
            static thread_local std::vector<piano::fit::FreeMode> fm(1024);
            double floor = 0;
            int next = 256;
            const int nm = piano::fit::freeModes(voice.buf, fm.data(), int(fm.size()), floor, next);
            tail->on = true;
            tail->base = lead + head - 1;
            tail->size = long(y.size());
            y.resize(lead + head);
            tail->c.clear(); tail->p.clear(); tail->hz.clear(); tail->lr.clear(); tail->ph.clear(); tail->kill.clear(); tail->K.clear(); tail->pN.clear();
            const long last = tail->size - tail->base;
            for (int k = 0; k < nm; ++k) {
                const piano::fit::FreeMode& f = fm[k];
                const std::complex<double> p(f.pr, f.pi), z(f.zr, f.zi);
                const double r = std::abs(p);
                // the look at which the voice drops it: |Re z| + |Im z| under floor, at next, next + 256, ...
                long kill = last + 1;
                const double az = std::abs(z), lr = std::log(r);
                if (az < floor || lr < 0) { // (|Re| + |Im| is at least |z|: no look drops it before |z| is under the floor)
                    long k0 = next;
                    if (az >= floor) { const double kmin = std::log(floor / az) / lr; if (kmin > k0) k0 = next + long(std::ceil((kmin - next) / 256)) * 256; }
                    std::complex<double> zk = z * std::pow(p, double(k0));
                    const std::complex<double> step = std::pow(p, 256.0);
                    for (long kk = k0; kk <= last; kk += 256, zk *= step)
                        if (std::fabs(zk.real()) + std::fabs(zk.imag()) < floor) { kill = kk; break; }
                }
                tail->c.push_back({ f.cr, f.ci }); tail->p.push_back(p);
                tail->hz.push_back(std::arg(p) * SR / TWO_PI); tail->lr.push_back(lr); tail->ph.push_back(std::arg(p));
                tail->kill.push_back(kill);
            }
        }
    }
    return y;
}

// ---- a key: its takes, the parameters ----------------------------------------------------------------------------
struct Take { std::string dyn, path; double vel = 1; std::vector<float> x; size_t a = 0; Mask mask; Feat feat; double render = 10; };
struct Job {
    int key = 60; double cents = 0, B = 3e-4, prior = 0, sigma0 = 0.2; std::string free, fix; std::vector<Take> takes; std::vector<std::pair<std::string, double>> sets; Shape shape;
    std::string cache;                                   // a folder for the takes' features (outside the repository)
    int threads = 1;                                     // a generation's candidates scored this many at a time
    double budget = 0;                                   // seconds: restarts (BIPOP) while there is time; 0: one run
    std::vector<std::pair<std::string, double>> start;   // where the search starts, instead of the tables (a warm start)
};

// ---- the takes' features, kept between runs: a file a take under the cache folder, named for what made it ----------
constexpr int FEAT_VERSION = 3; // (up it when features() or the floor changes)
uint64_t fnv(const std::string& s) { uint64_t h = 1469598103934665603ull; for (unsigned char c : s) { h ^= c; h *= 1099511628211ull; } return h; }
std::string cacheName(const Job& j, const Take& t) {
    struct stat st {};
    stat(t.path.c_str(), &st);
    char b[512];
    std::snprintf(b, sizeof b, "v%d key %d cents %.6g B %.6g dyn %s %s size %lld mtime %lld frame %.6g np %d", FEAT_VERSION, j.key, j.cents, j.B, t.dyn.c_str(),
                  t.path.c_str(), (long long)st.st_size, (long long)st.st_mtime, j.shape.frameS, j.shape.np);
    return b;
}
struct Out { std::ofstream f; template <class T> void put(const T& v) { f.write((const char*)&v, sizeof v); } template <class T> void vec(const std::vector<T>& v) { put(size_t(v.size())); f.write((const char*)v.data(), sizeof(T) * v.size()); } };
struct In { std::ifstream f; template <class T> void get(T& v) { f.read((char*)&v, sizeof v); } template <class T> void vec(std::vector<T>& v) { size_t n = 0; get(n); if (n > (1u << 26)) { f.setstate(std::ios::failbit); return; } v.resize(n); f.read((char*)v.data(), sizeof(T) * n); } };
bool readCached(const std::string& file, const std::string& name, Take& t) {
    In in { std::ifstream(file, std::ios::binary) };
    if (!in.f) return false;
    std::string head;
    std::getline(in.f, head);
    if (head != name) return false;
    in.get(t.a); in.get(t.render);
    for (auto& r : t.mask.ok) for (bool& b : r) in.get(b);
    for (auto& v : t.mask.stFloor) in.vec(v);
    in.get(t.mask.envFloor); in.get(t.mask.attack);
    Feat& F = t.feat;
    for (auto& v : F.st) in.vec(v);
    for (int& v : F.frames) in.get(v);
    for (int& v : F.nb) in.get(v);
    in.get(F.lev); in.get(F.slo);
    for (auto& v : F.tr) in.vec(v);
    in.vec(F.env); in.get(F.seconds); in.get(F.peak);
    return bool(in.f);
}
void writeCached(const std::string& file, const std::string& name, const Take& t) {
    Out o { std::ofstream(file + ".tmp", std::ios::binary) };
    o.f << name << '\n';
    o.put(t.a); o.put(t.render);
    for (auto& r : t.mask.ok) for (bool b : r) o.put(b);
    for (auto& v : t.mask.stFloor) o.vec(v);
    o.put(t.mask.envFloor); o.put(t.mask.attack);
    const Feat& F = t.feat;
    for (auto& v : F.st) o.vec(v);
    for (int v : F.frames) o.put(v);
    for (int v : F.nb) o.put(v);
    o.put(F.lev); o.put(F.slo);
    for (auto& v : F.tr) o.vec(v);
    o.vec(F.env); o.put(F.seconds); o.put(F.peak);
    o.f.close();
    std::rename((file + ".tmp").c_str(), file.c_str()); // (whole or not at all: keys load in parallel)
}

double* field(piano::fit::Over& o, const std::string& n) {
    if (n == "Mh") return &o.Mh; if (n == "F1") return &o.F1; if (n == "p") return &o.p; if (n == "mu") return &o.mu;
    if (n == "x0") return &o.x0; if (n == "sigma") return &o.sigma; if (n == "b3") return &o.b3; if (n == "eps") return &o.eps;
    if (n == "detune") return &o.detune; if (n == "horiz") return &o.horiz; if (n == "uneven") return &o.uneven;
    if (n == "epsTilt") return &o.epsTilt;
    if (n == "bloom") return &o.bloom; if (n == "bloomMs") return &o.bloomMs;
    if (n == "hloss") return &o.hloss; if (n == "hdetune") return &o.hdetune;
    if (n == "knock") return &o.knock; if (n == "board") return &o.board; if (n == "gain") return &o.gain; if (n == "B") return &o.B;
    if (n == "cents") return &o.cents; if (n == "speed") return &o.speed;
    if (n == "epsX") return &o.epsX; if (n == "epsXq") return &o.epsXq; if (n == "radHz") return &o.radHz; // (THE BEATS)
    if (n == "phantom") return &o.phantom; if (n == "esT") return &o.esT; // (THE TWO ENDS)
    if (n == "polHz") return &o.polHz; if (n == "polQ") return &o.polQ; if (n == "polShare") return &o.polShare; if (n == "horizQ") return &o.horizQ; if (n == "polPhase") return &o.polPhase; // (THE STRING)
    if (n == "boardDb") return &o.boardDb; if (n == "boardPow") return &o.boardPow; if (n == "polDepth") return &o.polDepth; // (THE BOARD)
    return nullptr;
}

Job load(const char* path) {
    Job j;
    std::ifstream f(path);
    std::string line;
    while (std::getline(f, line)) {
        std::istringstream s(line);
        std::string w;
        s >> w;
        if (w == "key") s >> j.key;
        else if (w == "cents") s >> j.cents;
        else if (w == "B") s >> j.B;
        else if (w == "prior") s >> j.prior;   // (a pull to the start, the tables' values: prior x the squared distance in the unit cube)
        else if (w == "sigma0") s >> j.sigma0;
        else if (w == "fix") s >> j.fix;       // (THE TWO ENDS: parameters held at their start, the knock measured apart)
        else if (w == "free") s >> j.free;     // (one parameter the prior does not pull: a new one, its start a guess) // (the search's first step, in the unit cube)
        else if (w == "set") { std::string n; double v; s >> n >> v; j.sets.push_back({ n, v }); }
        else if (w == "take") { Take t; s >> t.dyn >> t.vel; std::getline(s >> std::ws, t.path); j.takes.push_back(t); }
        else if (w == "cache") std::getline(s >> std::ws, j.cache);
        else if (w == "threads") s >> j.threads;
        else if (w == "budget") s >> j.budget;
        else if (w == "wA") s >> gWA;
        else if (w == "wM") s >> gWM;
        else if (w == "exact") { int e = 0; s >> e; gExact = e != 0; }
        else if (w == "profile") s >> gProfile; // (PROFILES)
        else if (w == "start") { std::string n; double v; s >> n >> v; j.start.push_back({ n, v }); }
    }
    j.threads = std::max(1, j.threads);
    // the partials' frequencies: partial 1 where the recording has it, the rest on the stiff string's curve
    const double p1 = 440 * std::pow(2.0, (j.key - 69) / 12.0 + j.cents / 1200), f0 = p1 / std::sqrt(1 + j.B);
    for (int n = 0; n < NPART; ++n) {
        const double f = (n + 1) * f0 * std::sqrt(1 + j.B * (n + 1) * (n + 1));
        if (f > std::min(10000.0, 0.45 * SR)) break;
        j.shape.f[n] = f; j.shape.np = n + 1;
    }
    j.shape.frameS = std::clamp(4 / f0, 0.012, 0.15);
    for (Take& t : j.takes) {
        std::string file, name;
        if (!j.cache.empty()) {
            name = cacheName(j, t);
            char h[32];
            std::snprintf(h, sizeof h, "%016llx", (unsigned long long)fnv(name));
            mkdir(j.cache.c_str(), 0755);
            file = j.cache + "/" + h + ".feat";
            if (readCached(file, name, t)) continue;
            t.mask = Mask {}; t.feat = Feat {};
        }
        const std::vector<float> raw = readAiff(t.path);
        const size_t s = noteStart(raw);
        t.x.assign(raw.begin() + long(s > size_t(0.02 * SR) ? s - size_t(0.02 * SR) : 0), raw.end());
        t.a = alignAt(t.x, 0);
        const double len = double(t.x.size() - t.a) / SR - 1.2; // (its last second is the floor)
        t.render = std::min(len, t.dyn == "ff" ? 25.0 : 10.0);
        t.feat = features(t.x, nullptr, t.a, j.shape, t.render, &t.mask, nullptr);
        if (!file.empty()) writeCached(file, name, t);
    }
    return j;
}

// the model's loss on a key's takes, with the over's physics; speeds[] a take (NaN: the velocity's); the best gain
struct Result { double total = 0, gain = 0; std::vector<Parts> parts; std::vector<double> peaks; };
Result evaluate(const Job& j, const double* speeds, std::vector<Feat>* keep = nullptr) {
    std::vector<Feat> mf;
    piano::fit::Over& o = piano::fit::over;
    for (size_t i = 0; i < j.takes.size(); ++i) {
        const Take& t = j.takes[i];
        o.speed = speeds ? speeds[i] : NAN;
        Tail tail;
        std::vector<float> y = render(j.key, t.vel, t.render + 0.2, &tail);
        size_t a = alignAt(y, 0);
        if (tail.on && a + size_t(STFT_S * SR) + 8 > y.size()) { y = render(j.key, t.vel, t.render + 0.2); tail.on = false; a = alignAt(y, 0); } // (a late start: the head would not hold the STFT)
        mf.push_back(features(y, &tail, a, j.shape, t.render, nullptr, &t.mask));
    }
    o.speed = NAN;
    auto total = [&](double g) { double s = 0; for (size_t i = 0; i < j.takes.size(); ++i) s += loss(j.takes[i].feat, mf[i], j.takes[i].mask, g).total; return s / j.takes.size(); };
    // the gain: a start from the loudest STFT cells, then golden sections
    double g0 = 0;
    {
        std::vector<double> d;
        for (size_t i = 0; i < j.takes.size(); ++i) {
            const Feat& r = j.takes[i].feat;
            const int q = 1, nb = r.nb[q], fr = std::min(r.frames[q], mf[i].frames[q]);
            for (int f = 0; f < fr; ++f) for (int b = 0; b < nb; ++b) if (r.st[q][f * nb + b] > j.takes[i].mask.stFloor[q][b] + 20) d.push_back(r.st[q][f * nb + b] - mf[i].st[q][f * nb + b]);
        }
        if (!d.empty()) { std::nth_element(d.begin(), d.begin() + d.size() / 2, d.end()); g0 = d[d.size() / 2]; }
    }
    double lo = g0 - 20, hi = g0 + 20;
    const double phi = 0.6180339887;
    double c = hi - phi * (hi - lo), d = lo + phi * (hi - lo), fc = total(c), fd = total(d);
    for (int it = 0; it < 30; ++it) {
        if (fc < fd) { hi = d; d = c; fd = fc; c = hi - phi * (hi - lo); fc = total(c); }
        else { lo = c; c = d; fc = fd; d = lo + phi * (hi - lo); fd = total(d); }
    }
    Result R;
    R.gain = 0.5 * (lo + hi);
    for (size_t i = 0; i < j.takes.size(); ++i) R.parts.push_back(loss(j.takes[i].feat, mf[i], j.takes[i].mask, R.gain));
    for (const Parts& p : R.parts) R.total += p.total / R.parts.size();
    for (const Feat& f : mf) R.peaks.push_back(f.peak);
    if (keep) *keep = mf;
    return R;
}

// ---- the search space: each coordinate 0..1 onto a physical range (lin or log) ---------------------------------------
struct Dim { const char* name; double lo, hi; bool log; };
const Dim DIMS[] = {
    { "Mh", 0.002, 0.025, true }, { "F1", 0.5, 4.8, false }, { "p", 1.6, 3.6, false }, { "mu", 0.0, 1.5, false },
    { "x0", 0.04, 0.2, true }, { "sigma", 0.02, 8, true }, { "b3", 2e-11, 2e-7, true }, { "eps", 0.05, 30, true },
    { "detune", 0.1, 12, true }, { "horiz", 0.0, 1.2, false }, { "uneven", 0.0, 0.6, false }, { "knock", 0.02, 30, true },
    { "board", 0.0, 4, false }, { "epsX", 0.0, 4, false }, { "hloss", 0.002, 1, true }, { "hdetune", 0.02, 8, true }, { "bloom", 0.0, 0.95, false }, { "bloomMs", 1, 60, true }, { "epsTilt", -1.5, 1.5, false }, { "epsXq", -2, 1, false }, { "phantom", 0.01, 4, true }, { "radHz", 40, 400, true },
};
constexpr int NPHYS = int(sizeof DIMS / sizeof DIMS[0]);
double toPhys(const Dim& d, double u) { u = std::clamp(u, 0.0, 1.0); return d.log ? d.lo * std::pow(d.hi / d.lo, u) : d.lo + (d.hi - d.lo) * u; }
double toUnit(const Dim& d, double v) { return std::clamp(d.log ? std::log(v / d.lo) / std::log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo), 0.0, 1.0); }
constexpr double SPEED_LO = 0.15, SPEED_HI = 10;

// the key as the tables build it (at the velocity of each take), its physics in the search's terms
void tablesOf(const Job& j, double* phys, double* speeds) {
    piano::Settings st;
    st.hammer = st.strike = st.stiff = 64.0 / 127;
    st.profile = gProfile;
    const piano::Key d = piano::design(j.key, st);
    const double vals[NPHYS] = { d.Mh, std::log10(d.K * std::pow(1e-3, d.p)), d.p, d.mu, d.x0, d.sigma, d.b3, d.eps, d.detune / piano::fit::ownShare(j.key, gProfile), d.horiz, d.uneven, d.knock, d.board, d.epsX, d.hloss, d.hdetune, d.bloom, d.bloomMs, d.epsTilt, d.epsXq, d.phantom, d.radHz };
    for (int i = 0; i < NPHYS; ++i) phys[i] = vals[i];
    for (size_t i = 0; i < j.takes.size(); ++i) speeds[i] = piano::hammerSpeed(j.takes[i].vel, j.key, gProfile);
}
void apply(const double* phys) {
    piano::fit::Over& o = piano::fit::over;
    for (int i = 0; i < NPHYS; ++i) *field(o, DIMS[i].name) = phys[i];
}

// ---- CMA-ES (Hansen, "The CMA Evolution Strategy: A Tutorial", 2016), on [0,1]^n with a penalty outside ----------
struct Rng { uint64_t s; double u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return double(s >> 11) / double(1ull << 53); } double g() { double a = u(), b = u(); return std::sqrt(-2 * std::log(a + 1e-300)) * std::cos(TWO_PI * b); } };
void eigen(int n, std::vector<double>& A, std::vector<double>& V, std::vector<double>& w) { // Jacobi, A symmetric n x n
    V.assign(n * n, 0); for (int i = 0; i < n; ++i) V[i * n + i] = 1;
    for (int sweep = 0; sweep < 60; ++sweep) {
        double off = 0;
        for (int p = 0; p < n; ++p) for (int q = p + 1; q < n; ++q) off += A[p * n + q] * A[p * n + q];
        if (off < 1e-22) break;
        for (int p = 0; p < n; ++p)
            for (int q = p + 1; q < n; ++q) {
                if (std::fabs(A[p * n + q]) < 1e-30) continue;
                const double th = (A[q * n + q] - A[p * n + p]) / (2 * A[p * n + q]);
                const double t = (th >= 0 ? 1 : -1) / (std::fabs(th) + std::sqrt(th * th + 1)), c = 1 / std::sqrt(t * t + 1), s = t * c;
                for (int k = 0; k < n; ++k) { const double a = A[k * n + p], b = A[k * n + q]; A[k * n + p] = c * a - s * b; A[k * n + q] = s * a + c * b; }
                for (int k = 0; k < n; ++k) { const double a = A[p * n + k], b = A[q * n + k]; A[p * n + k] = c * a - s * b; A[q * n + k] = s * a + c * b; }
                for (int k = 0; k < n; ++k) { const double a = V[k * n + p], b = V[k * n + q]; V[k * n + p] = c * a - s * b; V[k * n + q] = s * a + c * b; }
            }
    }
    w.resize(n);
    for (int i = 0; i < n; ++i) w[i] = std::max(A[i * n + i], 1e-20);
}

void printResult(const Job& j, const char* what, const Result& R, const double* phys, const double* speeds, double before, int evals) {
    std::printf("{\"key\":%d,\"what\":\"%s\",\"loss\":%.4f,\"before\":%.4f,\"evals\":%d,\"gain\":%.3f,\"takes\":[", j.key, what, R.total, before, evals, R.gain);
    for (size_t i = 0; i < j.takes.size(); ++i)
        std::printf("%s{\"dyn\":\"%s\",\"vel\":%.4f,\"speed\":%.4f,\"loss\":%.3f,\"S\":%.3f,\"L\":%.3f,\"D\":%.3f,\"A\":%.3f,\"E\":%.3f,\"O\":%.3f,\"M\":%.3f,\"peak\":%.2f,\"recPeak\":%.2f}", i ? "," : "", j.takes[i].dyn.c_str(), j.takes[i].vel, speeds ? speeds[i] : NAN,
                    R.parts[i].total, R.parts[i].S, R.parts[i].L, R.parts[i].D, R.parts[i].A, R.parts[i].E, R.parts[i].O, R.parts[i].M, R.peaks[i], j.takes[i].feat.peak);
    std::printf("],\"phys\":{");
    for (int i = 0; phys && i < NPHYS; ++i) std::printf("%s\"%s\":%.6g", i ? "," : "", DIMS[i].name, phys[i]);
    std::printf("}}\n");
    std::fflush(stdout);
}

// ---- the joint fit (docs/PIANO.md 9.8): some parameters for every key at once, as smooth curves across the keyboard --
// Each chosen parameter's place in the search's unit cube is the tables' plus a shift that runs straight between
// control keys (21, 50, 79, 108); the CMA-ES moves the shifts, and a candidate's cost is the mean loss over every key.
// So the result is already one instrument: nothing is lost to smoothing, and a key cannot buy its loss with a value its
// neighbours do not share. `piano_fit joint LIST [generations]`: LIST names the jobs (`job FILE`), the parameters
// (`param NAME`), `threads N`, `sigma0 S`, `budget S`; prints each key's result as `fit` does
int joint(const char* listPath, int gens) {
    std::vector<std::string> files, names;
    int threads = 16;
    double sigma0 = 0.1, budget = 0;
    {
        std::ifstream f(listPath);
        std::string line;
        while (std::getline(f, line)) {
            std::istringstream s(line);
            std::string w;
            s >> w;
            if (w == "job") { std::string p; std::getline(s >> std::ws, p); files.push_back(p); }
            else if (w == "param") { std::string p; s >> p; names.push_back(p); }
            else if (w == "threads") s >> threads;
            else if (w == "sigma0") s >> sigma0;
            else if (w == "budget") s >> budget;
        }
    }
    std::vector<Job> jobs;
    for (const std::string& f : files) jobs.push_back(load(f.c_str()));
    std::vector<int> dimOf;
    for (const std::string& nm : names) for (int i = 0; i < NPHYS; ++i) if (nm == DIMS[i].name) dimOf.push_back(i);
    const double CK[4] = { 21, 50, 79, 108 };
    const int NC = 4, n = int(dimOf.size()) * NC;
    // each key's tables in the unit cube, and its takes' speeds
    std::vector<std::vector<double>> ubase(jobs.size(), std::vector<double>(NPHYS)), speeds(jobs.size(), std::vector<double>(8));
    std::vector<piano::fit::Over> bases(jobs.size());
    for (size_t k = 0; k < jobs.size(); ++k) {
        piano::fit::over = piano::fit::Over {};
        piano::fit::over.B = jobs[k].B; piano::fit::over.cents = jobs[k].cents;
        bases[k] = piano::fit::over;
        double phys[NPHYS];
        tablesOf(jobs[k], phys, speeds[k].data());
        for (int i = 0; i < NPHYS; ++i) ubase[k][i] = toUnit(DIMS[i], phys[i]);
    }
    auto physOf = [&](const std::vector<double>& x, size_t k, double* phys) {
        const double key = jobs[k].key;
        int seg = 0;
        while (seg < NC - 2 && key > CK[seg + 1]) ++seg;
        const double t = std::clamp((key - CK[seg]) / (CK[seg + 1] - CK[seg]), 0.0, 1.0);
        double u[NPHYS];
        for (int i = 0; i < NPHYS; ++i) u[i] = ubase[k][i];
        for (size_t q = 0; q < dimOf.size(); ++q) u[dimOf[q]] += x[q * NC + seg] * (1 - t) + x[q * NC + seg + 1] * t;
        for (int i = 0; i < NPHYS; ++i) phys[i] = toPhys(DIMS[i], u[i]);
    };
    auto cost = [&](const std::vector<double>& x) {
        double sum = 0, pen = 0;
        for (double v : x) pen += v * v > 0.25 ? v * v - 0.25 : 0;
        for (size_t k = 0; k < jobs.size(); ++k) {
            double phys[NPHYS];
            physOf(x, k, phys);
            piano::fit::over = bases[k];
            apply(phys);
            sum += evaluate(jobs[k], speeds[k].data()).total;
        }
        return sum / jobs.size() + 20 * pen;
    };
    const auto t0 = std::chrono::steady_clock::now();
    auto elapsed = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); };
    Rng rng { 0x51ED2701ull };
    const int lambda = std::max(4 + int(3 * std::log(double(n))), std::min(threads, 32));
    const int mu = lambda / 2;
    std::vector<double> wts(mu);
    double wsum = 0, w2 = 0;
    for (int i = 0; i < mu; ++i) { wts[i] = std::log(mu + 0.5) - std::log(i + 1.0); wsum += wts[i]; }
    for (double& w : wts) { w /= wsum; w2 += w * w; }
    const double mueff = 1 / w2, cc = (4 + mueff / n) / (n + 4 + 2 * mueff / n), cs = (mueff + 2) / (n + mueff + 5);
    const double c1 = 2 / ((n + 1.3) * (n + 1.3) + mueff), cmu = std::min(1 - c1, 2 * (mueff - 2 + 1 / mueff) / ((n + 2) * (n + 2) + mueff));
    const double damps = 1 + 2 * std::max(0.0, std::sqrt((mueff - 1) / (n + 1)) - 1) + cs, chiN = std::sqrt(double(n)) * (1 - 1.0 / (4 * n) + 1.0 / (21 * n * n));
    std::vector<double> mean(n, 0), pc(n, 0), ps(n, 0), C(n * n, 0), B(n * n, 0), D(n, 1);
    for (int i = 0; i < n; ++i) C[i * n + i] = B[i * n + i] = 1;
    double sigma = sigma0;
    std::vector<double> best = mean;
    const double before = cost(mean);
    double bestCost = before;
    int evals = 1;
    for (int gen = 0; gen < gens; ++gen) {
        if (budget > 0 && elapsed() > budget) break;
        std::vector<std::vector<double>> X(lambda, std::vector<double>(n)), Z(lambda, std::vector<double>(n));
        for (int k = 0; k < lambda; ++k) {
            std::vector<double> z(n), y(n, 0);
            for (int i = 0; i < n; ++i) z[i] = rng.g();
            for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) y[i] += B[i * n + q] * D[q] * z[q];
            for (int i = 0; i < n; ++i) X[k][i] = mean[i] + sigma * y[i];
            Z[k] = y;
        }
        std::vector<double> fv(lambda);
        std::atomic<size_t> next { 0 };
        auto work = [&] { for (size_t k; (k = next++) < size_t(lambda);) fv[k] = cost(X[k]); };
        std::vector<std::thread> pool;
        for (int t = 1; t < std::min(threads, lambda); ++t) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
        std::vector<std::pair<double, int>> f(lambda);
        for (int k = 0; k < lambda; ++k) { f[k] = { fv[k], k }; ++evals; if (fv[k] < bestCost) { bestCost = fv[k]; best = X[k]; } }
        std::sort(f.begin(), f.end());
        std::vector<double> yw(n, 0);
        for (int i = 0; i < n; ++i) { mean[i] = 0; for (int k = 0; k < mu; ++k) { mean[i] += wts[k] * X[f[k].second][i]; yw[i] += wts[k] * Z[f[k].second][i]; } }
        std::vector<double> t(n, 0), cy(n, 0);
        for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) t[i] += B[q * n + i] * yw[q];
        for (int i = 0; i < n; ++i) t[i] /= D[i];
        for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) cy[i] += B[i * n + q] * t[q];
        double psn = 0;
        for (int i = 0; i < n; ++i) { ps[i] = (1 - cs) * ps[i] + std::sqrt(cs * (2 - cs) * mueff) * cy[i]; psn += ps[i] * ps[i]; }
        psn = std::sqrt(psn);
        const bool hs = psn / std::sqrt(1 - std::pow(1 - cs, 2 * (gen + 1))) / chiN < 1.4 + 2.0 / (n + 1);
        for (int i = 0; i < n; ++i) pc[i] = (1 - cc) * pc[i] + (hs ? std::sqrt(cc * (2 - cc) * mueff) * yw[i] : 0);
        for (int i = 0; i < n; ++i)
            for (int q = 0; q < n; ++q) {
                double r = 0;
                for (int k = 0; k < mu; ++k) r += wts[k] * Z[f[k].second][i] * Z[f[k].second][q];
                C[i * n + q] = (1 - c1 - cmu) * C[i * n + q] + c1 * (pc[i] * pc[q] + (hs ? 0 : cc * (2 - cc) * C[i * n + q])) + cmu * r;
            }
        sigma = std::min(sigma * std::exp((cs / damps) * (psn / chiN - 1)), 0.5);
        std::vector<double> A = C, w;
        eigen(n, A, B, w);
        for (int i = 0; i < n; ++i) D[i] = std::sqrt(w[i]);
        std::fprintf(stderr, "joint gen %d best %.4f median %.4f sigma %.4f %.0f s\n", gen, bestCost, f[lambda / 2].first, sigma, elapsed());
    }
    std::fprintf(stderr, "joint: %d evaluations of %zu keys, %.4f from %.4f, %.0f s\n", evals, jobs.size(), bestCost, before, elapsed());
    for (size_t k = 0; k < jobs.size(); ++k) {
        double phys[NPHYS];
        physOf(best, k, phys);
        piano::fit::over = bases[k];
        apply(phys);
        const Result R = evaluate(jobs[k], speeds[k].data());
        printResult(jobs[k], "joint", R, phys, speeds[k].data(), before, evals);
    }
    return 0;
}
} // namespace

int main(int argc, char** argv) {
    if (argc < 3) { std::fprintf(stderr, "usage: piano_fit fit|eval|wav JOB [generations | OUT]\n"); return 1; }
    const std::string what = argv[1];
    if (const char* e = std::getenv("PIANO_PROFILE")) gProfile = std::atoi(e); // (THE UNISONS, 9.15: note, modes and level for a profile)
    if (what == "level") { // key vel: the tables' note, its peak and the RMS of its first second, dB (MODEL GRAND's level kept)
        const int key = std::atoi(argv[2]);
        const std::vector<float> y = render(key, std::atof(argv[3]) / 127, 1.0);
        double pk = 0, s = 0;
        for (float v : y) { pk = std::max(pk, double(std::fabs(v))); s += double(v) * v; }
        std::printf("key %d vel %s: peak %.2f dB, rms %.2f dB\n", key, argv[3], 20 * std::log10(pk), 10 * std::log10(s / SR));
        return 0;
    }
    if (what == "note" && argc > 5) { // (THE TWO ENDS) key vel seconds out [NAME=VALUE ...]: the tables' note, raw float 44.1 kHz
        for (int a = 6; a < argc; ++a) { const std::string kv = argv[a]; const size_t e = kv.find('='); if (double* p = e == std::string::npos ? nullptr : field(piano::fit::over, kv.substr(0, e))) *p = std::atof(kv.c_str() + e + 1); }
        const std::vector<float> y = render(std::atoi(argv[2]), std::atof(argv[3]) / 127, std::atof(argv[4]));
        FILE* f = std::fopen(argv[5], "wb");
        std::fwrite(y.data(), sizeof(float), y.size(), f);
        std::fclose(f);
        return 0;
    }
    if (what == "design") { // (THE STRING) key: the tables' physics at a key, one JSON line (tools/piano_string.mjs --solve starts there)
        piano::Settings st;
        st.profile = gProfile; // (THE UNISONS: PIANO_PROFILE)
        const piano::Key d = piano::design(std::atof(argv[2]), st);
        std::printf("{\"key\":%g,\"strings\":%d,\"sigma\":%.6g,\"b3\":%.6g,\"eps\":%.6g,\"epsTilt\":%.6g,\"horiz\":%.6g,\"hloss\":%.6g,\"uneven\":%.6g,\"epsX\":%.6g,\"epsXq\":%.6g,"
                    "\"polHz\":%.6g,\"polQ\":%.6g,\"polShare\":%.6g,\"horizQ\":%.6g,\"polPhase\":%.6g,\"detune\":%.6g,\"hdetune\":%.6g,\"B\":%.6g,\"cents\":%.6g,\"own\":%.6g,\"spread\":%.6g}\n",
                    d.key, d.strings, d.sigma, d.b3, d.eps, d.epsTilt, d.horiz, d.hloss, d.uneven, d.epsX, d.epsXq, d.polHz, d.polQ, d.polShare, d.horizQ, d.polPhase,
                    d.detune / piano::fit::ownShare(int(d.key + 0.5), gProfile), d.hdetune, d.B, d.cents, piano::fit::ownShare(int(d.key + 0.5), gProfile), d.detune);
        return 0;
    }
    if (what == "modes" && argc > 3) { // (THE STRING) key vel [NAME=VALUE ...]: the free note's modes as the hammer leaves, one a line: Hz, dB/s, dB
        for (int a = 4; a < argc; ++a) { const std::string kv = argv[a]; const size_t e = kv.find('='); if (double* p = e == std::string::npos ? nullptr : field(piano::fit::over, kv.substr(0, e))) *p = std::atof(kv.c_str() + e + 1); }
        kind::Ctl c;
        c.op = &OP; c.hz = 440 * std::pow(2.0, (std::atoi(argv[2]) - 69) / 12.0); c.sr = SR; c.note = std::atoi(argv[2]); c.vel = float(std::atof(argv[3]) / 127);
        c.pos = c.posY = c.posZ = 64.f / 127; c.held = true;
        std::memset(voice.buf, 0, sizeof voice.buf); std::memset(voice.st, 0, sizeof voice.st);
        kind::Mem m { voice.buf, voice.st };
        const kind::Model& GR = modelOf(gProfile); GR.start(m, c);
        std::vector<piano::fit::FreeMode> fm(1024);
        double floor = 0; int next = 0, nm = 0;
        for (int i = 0; i < int(0.1 * SR) && !nm; ++i) { if (i % 128 == 0) GR.block(m, c); GR.tick(m, 0); nm = piano::fit::freeModes(voice.buf, fm.data(), int(fm.size()), floor, next); }
        for (int k = 0; k < nm; ++k) {
            const std::complex<double> p(fm[k].pr, fm[k].pi), cc(fm[k].cr, fm[k].ci);
            std::printf("%.4f %.3f %.2f\n", std::arg(p) * SR / TWO_PI, -20 * std::log10(std::abs(p)) * SR, 20 * std::log10(std::abs(cc) + 1e-30));
        }
        return 0;
    }
    if (what == "joint") return joint(argv[2], argc > 3 ? std::atoi(argv[3]) : 200);
    Job j = load(argv[2]);
    piano::fit::Over& o = piano::fit::over;
    o = piano::fit::Over {};
    o.B = j.B; o.cents = j.cents; // (the strings' curve and tuning as measured: the fit is of the tone, not the pitch)
    for (auto& [n, v] : j.sets) if (double* p = field(o, n)) *p = v;
    const int T = int(j.takes.size());
    if (what == "eval") {
        std::vector<double> sp(T, NAN);
        bool given = false;
        for (auto& [n, v] : j.sets) if (n.rfind("speed", 0) == 0 && n.size() > 5) { const int i = std::atoi(n.c_str() + 5); if (i < T) { sp[i] = v; given = true; } }
        const Result R = evaluate(j, given ? sp.data() : nullptr);
        double phys[NPHYS], speeds[8];
        tablesOf(j, phys, speeds);
        for (int i = 0; i < T; ++i) if (given) speeds[i] = sp[i];
        printResult(j, "eval", R, phys, speeds, R.total, 1);
        return 0;
    }
    if (what == "diag") { // the tables' takes against the recording: each third-octave band's level (the first 0.5 s, power
        // averaged, 4096-sample frames; the first 50 ms from the 256s), and each partial's window levels, model less recording
        std::vector<Feat> mf;
        const Result R = evaluate(j, nullptr, &mf);
        for (size_t i = 0; i < j.takes.size(); ++i) {
            const Feat& r = j.takes[i].feat;
            for (int q : { 2, 0 }) {
                const Bands b = bandsFor(RES[q]);
                const int nb = r.nb[q], fr = std::min(int((q == 2 ? 0.5 : 0.05) * SR / (RES[q] / 4)), std::min(r.frames[q], mf[i].frames[q]));
                std::printf("%s %s band dB (model - rec, rec):", j.takes[i].dyn.c_str(), q == 2 ? "0-0.5 s" : "0-50 ms");
                for (int k = 0; k < nb; ++k) {
                    double pr = 0, pm = 0;
                    for (int f = 0; f < fr; ++f) { pr += std::pow(10.0, r.st[q][f * nb + k] / 10); pm += std::pow(10.0, (mf[i].st[q][f * nb + k] + R.gain) / 10); }
                    const double fc = b.lo[k] * SR / RES[q] * std::pow(2.0, 1 / 6.0);
                    std::printf(" %.0f:%+.0f(%.0f)", fc, dB(pm / fr) - dB(pr / fr), dB(pr / fr));
                }
                std::printf("\n");
            }
            std::printf("%s partial window levels, model - rec:", j.takes[i].dyn.c_str());
            for (int n = 0; n < NPART; ++n) {
                bool any = false;
                for (int w = 0; w < NWIN; ++w) if (r.lev[n][w] == r.lev[n][w]) { if (!any) std::printf(" | p%d", n + 1); any = true; std::printf(" %+.0f", (mf[i].lev[n][w] == mf[i].lev[n][w] ? mf[i].lev[n][w] + R.gain : -200) - r.lev[n][w]); }
            }
            std::printf("\n");
        }
        printResult(j, "diag", R, nullptr, nullptr, R.total, 1);
        return 0;
    }
    if (what == "tailcheck") { // the tail against the voice sample by sample: each partial's window level and slope, both ways
        for (const Take& t : j.takes) {
            Tail tail;
            const std::vector<float> y = render(j.key, t.vel, t.render + 0.2, &tail), z = render(j.key, t.vel, t.render + 0.2);
            const Feat A = features(y, &tail, alignAt(y, 0), j.shape, t.render, nullptr, &t.mask), Z = features(z, nullptr, alignAt(z, 0), j.shape, t.render, nullptr, &t.mask);
            double worst = 0;
            for (int q = 0; q < NPART; ++q) for (int w = 0; w < NWIN; ++w) {
                if (!(Z.lev[q][w] == Z.lev[q][w])) continue;
                const double dl = A.lev[q][w] - Z.lev[q][w], ds = A.slo[q][w] - Z.slo[q][w];
                worst = std::max(worst, std::fabs(dl));
                if (std::fabs(dl) > 0.05 || std::fabs(ds) > 0.05) std::printf("%s p%d w%d: level %.2f vs %.2f, slope %.3f vs %.3f\n", t.dyn.c_str(), q + 1, w, A.lev[q][w], Z.lev[q][w], A.slo[q][w], Z.slo[q][w]);
            }
            std::printf("%s: %zu modes, worst level difference %.4f dB\n", t.dyn.c_str(), tail.c.size(), worst);
        }
        return 0;
    }
    if (what == "wav") {
        for (const Take& t : j.takes) {
            const std::vector<float> y = render(j.key, t.vel, std::min(t.render, 15.0));
            FILE* f = std::fopen((std::string(argv[3]) + "." + t.dyn + ".f32").c_str(), "wb");
            std::fwrite(y.data(), sizeof(float), y.size(), f);
            std::fclose(f);
        }
        return 0;
    }
    // fit: start from the tables (the over left empty), or from `start` lines, then the CMA-ES over the physics and a
    // speed a take; the candidates of a generation scored on j.threads threads, each with its own voice and over
    const int gens = argc > 3 ? std::atoi(argv[3]) : 90;
    const auto t0 = std::chrono::steady_clock::now();
    auto elapsed = [&] { return std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count(); };
    double phys0[NPHYS], speed0[8];
    tablesOf(j, phys0, speed0);
    const Result R0 = evaluate(j, nullptr);
    for (auto& [nm, v] : j.start) {
        for (int i = 0; i < NPHYS; ++i) if (nm == DIMS[i].name) phys0[i] = v;
        if (nm.rfind("speed", 0) == 0 && nm.size() > 5) { const int i = std::atoi(nm.c_str() + 5); if (i < T) speed0[i] = v; }
    }
    const int n = NPHYS + T;
    std::vector<double> start(n);
    for (int i = 0; i < NPHYS; ++i) start[i] = toUnit(DIMS[i], phys0[i]);
    for (int i = 0; i < T; ++i) start[NPHYS + i] = std::log(std::clamp(speed0[i], SPEED_LO, SPEED_HI) / SPEED_LO) / std::log(SPEED_HI / SPEED_LO);
    auto decode = [&](const std::vector<double>& u, double* phys, double* sp) {
        for (int i = 0; i < NPHYS; ++i) phys[i] = toPhys(DIMS[i], (',' + j.fix + ',').find(',' + std::string(DIMS[i].name) + ',') == std::string::npos ? u[i] : start[i]);
        for (int i = 0; i < T; ++i) sp[i] = SPEED_LO * std::pow(SPEED_HI / SPEED_LO, std::clamp(u[NPHYS + i], 0.0, 1.0));
    };
    const piano::fit::Over base = o; // (the job's B, cents and sets: each thread's over starts from them)
    auto cost = [&](const std::vector<double>& u) {
        double phys[NPHYS], sp[8], pen = 0;
        for (double v : u) pen += v < 0 ? v * v : v > 1 ? (v - 1) * (v - 1) : 0;
        for (int i = 0; i < n; ++i) if (i >= NPHYS || (',' + j.free + ',').find(',' + std::string(DIMS[i].name) + ',') == std::string::npos) pen += j.prior / 20 * (u[i] - start[i]) * (u[i] - start[i]);
        decode(u, phys, sp);
        piano::fit::over = base;
        apply(phys);
        return evaluate(j, sp).total + 20 * pen;
    };
    // a list of candidates scored, j.threads at a time
    auto scoreAll = [&](const std::vector<std::vector<double>>& X, std::vector<double>& f) {
        f.assign(X.size(), 0);
        std::atomic<size_t> next { 0 };
        auto work = [&] { for (size_t k; (k = next++) < X.size();) f[k] = cost(X[k]); };
        const int nt = std::min<int>(j.threads, int(X.size()));
        std::vector<std::thread> pool;
        for (int t = 1; t < nt; ++t) pool.emplace_back(work);
        work();
        for (auto& t : pool) t.join();
    };
    Rng rng { 0x9E3779B97F4A7C15ull ^ uint64_t(j.key * 7919) };
    std::vector<double> best = start;
    double bestCost = cost(start);
    int evals = 1, runs = 0, totalGens = 0;
    const int lambda0 = 4 + int(3 * std::log(double(n))) + 2;
    // one run of the CMA-ES (Hansen's tutorial form) from m0 with step s0 and population lambda, at most g generations;
    // it stops early when the step has shrunk a thousandfold or the best has not moved in 30 generations
    auto run = [&](std::vector<double> mean, double sigma, int lambda, int g) {
        const int mu = lambda / 2;
        std::vector<double> wts(mu);
        double wsum = 0, w2 = 0;
        for (int i = 0; i < mu; ++i) { wts[i] = std::log(mu + 0.5) - std::log(i + 1.0); wsum += wts[i]; }
        for (double& w : wts) { w /= wsum; w2 += w * w; }
        const double mueff = 1 / w2;
        const double cc = (4 + mueff / n) / (n + 4 + 2 * mueff / n), cs = (mueff + 2) / (n + mueff + 5);
        const double c1 = 2 / ((n + 1.3) * (n + 1.3) + mueff), cmu = std::min(1 - c1, 2 * (mueff - 2 + 1 / mueff) / ((n + 2) * (n + 2) + mueff));
        const double damps = 1 + 2 * std::max(0.0, std::sqrt((mueff - 1) / (n + 1)) - 1) + cs, chiN = std::sqrt(double(n)) * (1 - 1.0 / (4 * n) + 1.0 / (21 * n * n));
        std::vector<double> pc(n, 0), ps(n, 0), C(n * n, 0), B(n * n, 0), D(n, 1);
        for (int i = 0; i < n; ++i) { C[i * n + i] = 1; B[i * n + i] = 1; }
        const double sigma0 = sigma;
        double runBest = 1e300;
        int since = 0;
        ++runs;
        for (int gen = 0; gen < g; ++gen) {
            if (j.budget > 0 && elapsed() > j.budget) break;
            std::vector<std::vector<double>> X(lambda, std::vector<double>(n)), Z(lambda, std::vector<double>(n));
            for (int k = 0; k < lambda; ++k) {
                std::vector<double> z(n), y(n, 0);
                for (int i = 0; i < n; ++i) z[i] = rng.g();
                for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) y[i] += B[i * n + q] * D[q] * z[q];
                for (int i = 0; i < n; ++i) X[k][i] = mean[i] + sigma * y[i];
                Z[k] = y;
            }
            std::vector<double> fv;
            scoreAll(X, fv);
            std::vector<std::pair<double, int>> f(lambda);
            for (int k = 0; k < lambda; ++k) {
                f[k] = { fv[k], k };
                ++evals;
                if (fv[k] < bestCost) { bestCost = fv[k]; best = X[k]; }
            }
            ++totalGens;
            std::sort(f.begin(), f.end());
            if (f[0].first < runBest - 1e-3) { runBest = f[0].first; since = 0; } else ++since;
            std::vector<double> yw(n, 0);
            for (int i = 0; i < n; ++i) { mean[i] = 0; for (int k = 0; k < mu; ++k) { mean[i] += wts[k] * X[f[k].second][i]; yw[i] += wts[k] * Z[f[k].second][i]; } }
            // C^(-1/2) yw
            std::vector<double> t(n, 0), cy(n, 0);
            for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) t[i] += B[q * n + i] * yw[q];
            for (int i = 0; i < n; ++i) t[i] /= D[i];
            for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) cy[i] += B[i * n + q] * t[q];
            double psn = 0;
            for (int i = 0; i < n; ++i) { ps[i] = (1 - cs) * ps[i] + std::sqrt(cs * (2 - cs) * mueff) * cy[i]; psn += ps[i] * ps[i]; }
            psn = std::sqrt(psn);
            const bool hs = psn / std::sqrt(1 - std::pow(1 - cs, 2 * (gen + 1))) / chiN < 1.4 + 2.0 / (n + 1);
            for (int i = 0; i < n; ++i) pc[i] = (1 - cc) * pc[i] + (hs ? std::sqrt(cc * (2 - cc) * mueff) * yw[i] : 0);
            for (int i = 0; i < n; ++i)
                for (int q = 0; q < n; ++q) {
                    double r = 0;
                    for (int k = 0; k < mu; ++k) r += wts[k] * Z[f[k].second][i] * Z[f[k].second][q];
                    C[i * n + q] = (1 - c1 - cmu) * C[i * n + q] + c1 * (pc[i] * pc[q] + (hs ? 0 : cc * (2 - cc) * C[i * n + q])) + cmu * r;
                }
            sigma *= std::exp((cs / damps) * (psn / chiN - 1));
            sigma = std::min(sigma, 0.5);
            std::vector<double> A = C, w;
            eigen(n, A, B, w);
            for (int i = 0; i < n; ++i) D[i] = std::sqrt(w[i]);
            if (std::getenv("FIT_VERBOSE")) std::fprintf(stderr, "key %d run %d gen %d lambda %d best %.3f median %.3f sigma %.3f %.1f s\n", j.key, runs, gen, lambda, bestCost, f[lambda / 2].first, sigma, elapsed());
            if (j.budget > 0 && (sigma < 1e-3 * sigma0 || since >= 30)) break; // (with time to spare, a restart does better)
        }
    };
    run(start, j.sigma0, lambda0, gens);
    // BIPOP restarts (Hansen 2009) while the budget lasts: each from the best so far rather than from anywhere (the
    // tables are a strong prior), the large regime doubling the population each time, the small one a random step and a
    // small population, whichever has spent fewer evaluations going next
    if (j.budget > 0) {
        int large = 0, spentLarge = 0, spentSmall = 0;
        while (elapsed() < j.budget) {
            const int e0 = evals;
            if (spentLarge <= spentSmall) { ++large; run(best, j.sigma0, lambda0 << large, gens); spentLarge += evals - e0; }
            else {
                const double u = rng.u();
                const int lam = std::max(lambda0, int(lambda0 * std::pow(0.5 * (lambda0 << std::max(large, 1)) / lambda0, rng.u() * rng.u())));
                run(best, j.sigma0 * std::pow(10.0, -2 * u), lam, gens);
                spentSmall += evals - e0;
            }
        }
    }
    double phys[NPHYS], sp[8];
    decode(best, phys, sp);
    piano::fit::over = base;
    apply(phys);
    const Result R = evaluate(j, sp);
    printResult(j, "fit", R, phys, sp, R0.total, evals);
    if (std::getenv("FIT_VERBOSE")) std::fprintf(stderr, "key %d: %d evaluations, %d generations, %d runs, %.1f s\n", j.key, evals, totalGens, runs, elapsed());
    return 0;
}
