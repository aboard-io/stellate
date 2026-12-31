// The DSP-88's frame instructions: spectra on a hop, the bin instructions, convolution (MicroFrame.h; docs/STELLATE88.md
// 49.6). The core's copy is ui/os/core/micro-frame.js: the same operations in the same order.
#include "MicroFrame.h"
#include "Json.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <functional>

namespace s88::mc {

namespace {
constexpr double PI_2 = 1.5707963267948966;
// sin and cos of a quarter turn's part, x in [0, pi/2): Taylor to the 23rd power (below a double's last bit)
void sincosQ(double x, double& s, double& c) {
    const double x2 = x * x;
    double ts = x, tc = 1, ss = x, cc = 1;
    for (int k = 1; k <= 11; ++k) {
        ts = -ts * x2 / double((2 * k) * (2 * k + 1));
        tc = -tc * x2 / double((2 * k - 1) * (2 * k));
        ss += ts;
        cc += tc;
    }
    s = ss; c = cc;
}
// sin and cos of a fraction of a turn
void sincosT(double turns, double& s, double& c) {
    turns -= std::floor(turns);
    const double q4 = turns * 4;
    const double qf = std::floor(q4);
    const int q = int(qf) & 3;
    double a, b;
    sincosQ((q4 - qf) * PI_2, a, b);
    switch (q) {
    case 0: s = a; c = b; break;
    case 1: s = b; c = -a; break;
    case 2: s = -a; c = -b; break;
    default: s = -b; c = a; break;
    }
}
// 2^x (Micro.cpp's pow2: a power of two, exact, times a polynomial over half an octave either side)
double exp2D(double x) {
    if (!(x >= -60)) x = -60;
    if (x > 60) x = 60;
    const double n = std::floor(x), y = (x - n - 0.5) * 0.6931471805599453;
    const double e = 1 + y * (1 + y * (0.5 + y * (1.0 / 6 + y * (1.0 / 24 + y * (1.0 / 120 + y * (1.0 / 720 + y * (1.0 / 5040)))))));
    return e * 1.4142135623730951 * std::ldexp(1.0, int(n));
}
constexpr double LOG2E = 1.4426950408889634, LOG2_10 = 3.321928094887362, TWO_PI = 6.283185307179586;
// one-pole coefficient for a corner at hz: 1 - e^(-2 pi hz / sr)
double onePole(double hz, double sr) { return 1 - exp2D(-TWO_PI * hz / sr * LOG2E); }
struct Rng {
    uint32_t s;
    double next() { s = s * 1664525u + 1013904223u; return double(s >> 8) / double(1 << 23) - 1; }
};
void normalise(std::vector<float>& y) {
    double e = 0;
    for (float v : y) e += double(v) * double(v);
    if (!(e > 0)) return;
    const double g = 1 / std::sqrt(e);
    for (float& v : y) v = float(double(v) * g);
}
int sizeIndex(int n) { return n == 256 ? 0 : n == 512 ? 1 : n == 1024 ? 2 : n == 2048 ? 3 : -1; }
int pow2Above(int n) { int r = 1; while (r < n) r <<= 1; return r; }
} // namespace

void sincos2pi(long k, long n, double& s, double& c) {
    long r = n > 0 ? k % n : 0;
    if (r < 0) r += n;
    sincosT(n > 0 ? double(r) / double(n) : 0, s, c);
}

void Fft::init(int size) {
    n = size;
    int lg = 0;
    while ((1 << lg) < n) ++lg;
    rev.assign(size_t(n), 0);
    for (int i = 0; i < n; ++i) { int r = 0; for (int b = 0; b < lg; ++b) if (i & (1 << b)) r |= 1 << (lg - 1 - b); rev[size_t(i)] = r; }
    c.assign(size_t(n / 2), 0); s.assign(size_t(n / 2), 0);
    for (int k = 0; k < n / 2; ++k) sincos2pi(k, n, s[size_t(k)], c[size_t(k)]);
}

void Fft::run(double* re, double* im, bool inverse) const {
    for (int i = 0; i < n; ++i) {
        const int j = rev[size_t(i)];
        if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); }
    }
    for (int i = 0; i + 1 < n; i += 2) { // (the first stage: its turn is 1)
        const double tr = re[i + 1], ti = im[i + 1];
        re[i + 1] = re[i] - tr; im[i + 1] = im[i] - ti;
        re[i] = re[i] + tr; im[i] = im[i] + ti;
    }
    const double* cs = c.data();
    const double* sn = s.data();
    const double sg = inverse ? 1 : -1;
    for (int len = 4; len <= n; len <<= 1) {
        const int half = len >> 1, step = n / len;
        for (int i = 0; i < n; i += len)
            for (int k = 0; k < half; ++k) {
                const double wr = cs[k * step], wi = sg * sn[k * step];
                const int a = i + k, b = a + half;
                const double tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
                re[b] = re[a] - tr; im[b] = im[a] - ti;
                re[a] = re[a] + tr; im[a] = im[a] + ti;
            }
    }
}

// ---------------------------------------------------------------- the factory's impulses, by technique
const char* const IMPULSE_NAMES[NIMPULSE] = { "HOLLOW ROOM", "SHEET", "COIL", "BOX 1X12", "BOX 4X12" };

int impulseIndex(const std::string& name) {
    const std::string n = !name.empty() && name[0] == '@' ? name.substr(1) : name;
    for (int i = 0; i < NIMPULSE; ++i) if (n == IMPULSE_NAMES[i]) return i;
    return -1;
}

namespace {
const double LEN[NIMPULSE] = { 0.9, 2.4, 2.0, 0.02, 0.03 };
}
double impulseSecs(int which) { return which >= 0 && which < NIMPULSE ? LEN[which] : 0; }

std::vector<float> factoryImpulse(int which, int channel, double sr, double maxSecs) {
    const double secs = std::min(LEN[std::clamp(which, 0, NIMPULSE - 1)], maxSecs);
    const size_t n = size_t(std::max(1.0, std::floor(secs * sr)));
    std::vector<double> y(n, 0.0);
    Rng r { uint32_t(0x1234u + uint32_t(which) * 977u + uint32_t(channel) * 7919u) };
    auto decayOf = [&](double rt60) { return exp2D(-3 * LOG2_10 / (rt60 * sr)); };
    switch (which) {
    case 0: { // HOLLOW ROOM: a room's first reflections, then a tail of noise decaying (0.65 s), darkening as it goes
        for (int i = 0; i < 14; ++i) {
            const double at = (0.004 + 0.05 * (r.next() + 1) / 2) * sr, g = 0.8 * (1 - double(i) / 14) * (r.next() < 0 ? -1 : 1);
            const size_t k = size_t(at);
            if (k < n) y[k] += g;
        }
        const double dec = decayOf(0.65), start = 0.012 * sr, rise = 0.015 * sr;
        double env = 1, lp = 0;
        for (size_t i = 0; i < n; ++i) {
            const double t = double(i);
            env *= dec;
            if (t < start) continue;
            const double up = t - start < rise ? (t - start) / rise : 1, a = 0.15 + 0.5 * t / double(n);
            lp += (r.next() - lp) * (1 - a);
            y[i] += lp * env * up * 0.35;
        }
        break;
    }
    case 1: { // SHEET: a plate's body: dense from the start, bright, long (2.2 s), its highs dying first
        const double dec = decayOf(2.2), rise = 0.002 * sr;
        double env = 1, lp = 0;
        for (size_t i = 0; i < n; ++i) {
            const double t = double(i), a = 0.05 + 0.3 * t / double(n);
            env *= dec;
            lp += (r.next() - lp) * (1 - a);
            y[i] = lp * env * (t < rise ? t / rise : 1);
        }
        break;
    }
    case 2: { // COIL: a spring's: clicks coming back round the coil, each smeared into a chirp by a chain of all-passes
        const double per = (channel ? 0.041 : 0.036) * sr, dec = decayOf(1.8);
        double env = 1, sgn = 1;
        for (size_t i = 0; i < n; ++i) {
            env *= dec;
            if (std::floor(double(i) / per) != std::floor(double(i + 1) / per) || i == 0) { y[i] += sgn * env; sgn = -sgn; }
            y[i] += r.next() * env * 0.02;
        }
        std::vector<double> z(30, 0.0); // (first-order all-passes, a = 0.55: y = -a x + x1 + a y1)
        std::vector<double> x1(30, 0.0);
        for (size_t i = 0; i < n; ++i) {
            double v = y[i];
            for (int st = 0; st < 30; ++st) { const double o = -0.55 * v + x1[size_t(st)] + 0.55 * z[size_t(st)]; x1[size_t(st)] = v; z[size_t(st)] = o; v = o; }
            y[i] = v;
        }
        const double hc = onePole(150, sr), lc = onePole(4500, sr);
        double hl = 0, l = 0;
        for (size_t i = 0; i < n; ++i) { hl += (y[i] - hl) * hc; l += ((y[i] - hl) - l) * lc; y[i] = l; }
        break;
    }
    default: { // BOX 1X12, BOX 4X12: a speaker in a closed box: its resonances, the cone's breakup, the highs falling off
        struct Res { double hz, tau, amp; };
        static const Res one[4] = { { 95, 0.004, 0.6 }, { 1800, 0.0008, 0.5 }, { 2900, 0.0006, 0.45 }, { 4200, 0.0003, 0.25 } };
        static const Res four[4] = { { 80, 0.006, 0.7 }, { 650, 0.0015, 0.3 }, { 2200, 0.0007, 0.4 }, { 3300, 0.0005, 0.3 } };
        const Res* rs = which == 3 ? one : four;
        y[0] += 0.3;
        for (int k = 0; k < 4; ++k) {
            double s, c;
            sincosT(rs[k].hz / sr, s, c);
            const double d = exp2D(-LOG2E / (rs[k].tau * sr));
            const double tw = 1 + 0.03 * r.next() * double(channel); // (the right a little apart)
            double zr = 0, zi = rs[k].amp * tw;
            for (size_t i = 0; i < n; ++i) { y[i] += zi; const double nr = (zr * c - zi * s) * d, ni = (zr * s + zi * c) * d; zr = nr; zi = ni; }
        }
        const double lc = onePole(which == 3 ? 5000 : 3800, sr), hc = onePole(70, sr);
        double a = 0, b = 0, c = 0, h = 0;
        for (size_t i = 0; i < n; ++i) { h += (y[i] - h) * hc; a += ((y[i] - h) - a) * lc; b += (a - b) * lc; c += (b - c) * lc; y[i] = c; }
        if (which == 4) { // (four speakers: a copy a third of a millisecond late, a notch where they cancel)
            const size_t dl = size_t(0.00035 * sr);
            for (size_t i = n; i-- > dl;) y[i] += 0.6 * y[i - dl];
        }
        break;
    }
    }
    std::vector<float> out(n);
    for (size_t i = 0; i < n; ++i) out[i] = float(y[i]);
    normalise(out);
    return out;
}

std::vector<float> sampleImpulse(const float* x, size_t n, double rate, double sr, double maxSecs) {
    if (!x || n == 0 || !(rate > 0) || !(sr > 0)) return std::vector<float>(1, 0.f);
    const size_t len = size_t(std::max(1.0, std::min(std::floor(double(n) * sr / rate), std::floor(maxSecs * sr))));
    std::vector<float> out(len);
    const double step = rate / sr;
    for (size_t i = 0; i < len; ++i) {
        const double p = double(i) * step, f = std::floor(p);
        const size_t k = size_t(f);
        const double a = k < n ? double(x[k]) : 0, b = k + 1 < n ? double(x[k + 1]) : 0;
        out[i] = float(a + (b - a) * (p - f));
    }
    normalise(out);
    return out;
}

// ---------------------------------------------------------------- the convolver
template <class Store> void ConvolverOf<Store>::build(const std::vector<std::vector<float>>& ir, int channels, const std::vector<int>& sizes, const std::vector<int>& until) {
    ch = std::max(1, channels);
    irCh = std::max(1, int(ir.size()));
    len = ir.empty() ? 0 : int(ir[0].size());
    head.assign(size_t(irCh * CONV_HEAD), 0.0);
    for (int c = 0; c < irCh; ++c)
        for (int j = 0; j < CONV_HEAD && j < int(ir[size_t(c)].size()); ++j) head[size_t(c * CONV_HEAD + j)] = ir[size_t(c)][size_t(j)];
    hist.assign(size_t(ch * 2 * CONV_HEAD), 0.0);
    lv.clear();
    int start = CONV_HEAD, ringNeed = 0;
    for (size_t i = 0; i < sizes.size() && start < len; ++i) {
        Level L;
        L.P = sizes[i];
        L.O = start;
        const int end = i + 1 < sizes.size() ? std::min(until[i], len) : len;
        if (end <= start) continue;
        L.K = (end - start + L.P - 1) / L.P;
        const int P = L.P, nb = P + 1;
        L.fft.init(2 * P);
        L.H.assign(size_t(irCh * L.K * nb * 2), Store(0));
        L.wr.assign(size_t(2 * P), 0.0); L.wi.assign(size_t(2 * P), 0.0);
        L.ar.assign(size_t(nb), 0.0); L.ai.assign(size_t(nb), 0.0); L.br.assign(size_t(nb), 0.0); L.bi.assign(size_t(nb), 0.0);
        for (int c = 0; c < irCh; ++c)
            for (int k = 0; k < L.K; ++k) {
                std::fill(L.wr.begin(), L.wr.end(), 0.0); std::fill(L.wi.begin(), L.wi.end(), 0.0);
                for (int j = 0; j < P; ++j) { const int at = start + k * P + j; if (at < end) L.wr[size_t(j)] = ir[size_t(c)][size_t(at)]; }
                L.fft.run(L.wr.data(), L.wi.data(), false);
                Store* h = &L.H[size_t(((c * L.K + k) * nb) * 2)];
                for (int b = 0; b < nb; ++b) { h[2 * b] = Store(L.wr[size_t(b)]); h[2 * b + 1] = Store(L.wi[size_t(b)]); }
            }
        L.X.assign(size_t(ch * L.K * nb * 2), Store(0));
        L.in.assign(size_t(ch * 2 * P), Store(0));
        L.gain.assign(size_t(L.K), 1.0);
        ringNeed = std::max(ringNeed, L.O + 2 * P);
        lv.push_back(std::move(L));
        start = end;
    }
    R = pow2Above(std::max(ringNeed, 64));
    ring.assign(size_t(ch * R), Store(0));
    reset();
}

template <class Store> void ConvolverOf<Store>::reset() {
    std::fill(hist.begin(), hist.end(), 0.0);
    std::fill(ring.begin(), ring.end(), Store(0));
    for (Level& L : lv) { std::fill(L.X.begin(), L.X.end(), Store(0)); std::fill(L.in.begin(), L.in.end(), Store(0)); L.at = 0; L.fill = 0; }
    hp = 0; t = 0;
}

template <class Store> void ConvolverOf<Store>::setDecay(double perSample, double end) {
    for (Level& L : lv)
        for (int k = 0; k < L.K; ++k) {
            const double at = double(L.O + k * L.P), far = end > 0 ? std::max(0.0, end - at) : at;
            L.gain[size_t(k)] = perSample > 0 ? exp2D(-perSample * far * LOG2E) : 1.0;
        }
}

template <class Store> double ConvolverOf<Store>::macsPerSample() const {
    double w = CONV_HEAD * irCh;
    for (const Level& L : lv) {
        int lg = 0;
        while ((1 << lg) < 2 * L.P) ++lg;
        w += (2.0 * double(L.P) * lg * 2 + double(L.K) * double(L.P + 1) * 4) / double(L.P); // (two FFTs of 2P, K products of P+1 bins)
    }
    return w;
}

template <class Store> void ConvolverOf<Store>::tick(const double* x, double* y) {
    hp = (hp + CONV_HEAD - 1) & (CONV_HEAD - 1);
    const size_t rt = size_t(t & long(R - 1));
    for (int c = 0; c < ch; ++c) {
        double* hs = &hist[size_t(c * 2 * CONV_HEAD)];
        hs[hp] = x[c]; hs[hp + CONV_HEAD] = x[c];
        const double* h = &head[size_t((irCh == 1 ? 0 : c) * CONV_HEAD)];
        const double* w = hs + hp;
        double a0 = 0, a1 = 0, a2 = 0, a3 = 0; // (four sums, in this order: the core's are the same)
        for (int j = 0; j < CONV_HEAD; j += 4) { a0 += h[j] * w[j]; a1 += h[j + 1] * w[j + 1]; a2 += h[j + 2] * w[j + 2]; a3 += h[j + 3] * w[j + 3]; }
        Store& rv = ring[size_t(c * R) + rt];
        y[c] = (a0 + a1) + (a2 + a3) + rv;
        rv = 0;
    }
    for (Level& L : lv) {
        const int P = L.P, nb = P + 1, M = 2 * P;
        for (int c = 0; c < ch; ++c) L.in[size_t(c * M + P + L.fill)] = Store(x[c]);
        if (++L.fill < P) continue;
        L.fill = 0;
        const long blockStart = t + 1 - P;
        // one FFT for both sides: left the real part, right the imaginary; their spectra parted after
        const Store* in0 = &L.in[0];
        const Store* in1 = ch > 1 ? &L.in[size_t(M)] : nullptr;
        for (int j = 0; j < M; ++j) { L.wr[size_t(j)] = in0[j]; L.wi[size_t(j)] = in1 ? in1[j] : 0; }
        L.fft.run(L.wr.data(), L.wi.data(), false);
        for (int c = 0; c < ch; ++c) {
            Store* xs = &L.X[size_t(((c * L.K + L.at) * nb) * 2)];
            for (int k = 0; k < nb; ++k) {
                const int mk = k == 0 ? 0 : M - k;
                const double zr = L.wr[size_t(k)], zi = L.wi[size_t(k)], mr = L.wr[size_t(mk)], mi = L.wi[size_t(mk)];
                if (ch == 1) { xs[2 * k] = Store(zr); xs[2 * k + 1] = Store(zi); }
                else if (c == 0) { xs[2 * k] = Store((zr + mr) * 0.5); xs[2 * k + 1] = Store((zi - mi) * 0.5); }
                else { xs[2 * k] = Store((zi + mi) * 0.5); xs[2 * k + 1] = Store((mr - zr) * 0.5); }
            }
        }
        for (int c = 0; c < ch; ++c) { Store* in = &L.in[size_t(c * M)]; for (int j = 0; j < P; ++j) in[j] = in[j + P]; }
        // each side's sum of products, then both back in one inverse FFT (left real, right imaginary)
        for (int c = 0; c < ch; ++c) {
            double* ar = c == 0 ? L.ar.data() : L.br.data();
            double* ai = c == 0 ? L.ai.data() : L.bi.data();
            std::fill(ar, ar + nb, 0.0); std::fill(ai, ai + nb, 0.0);
            const int hc = irCh == 1 ? 0 : c;
            for (int k = 0; k < L.K; ++k) {
                int slot = L.at - k;
                if (slot < 0) slot += L.K;
                const Store* xk = &L.X[size_t(((c * L.K + slot) * nb) * 2)];
                const Store* hk = &L.H[size_t(((hc * L.K + k) * nb) * 2)];
                const double g = L.gain[size_t(k)];
                for (int b = 0; b < nb; ++b) {
                    const double xr = xk[2 * b], xi = xk[2 * b + 1], hr = hk[2 * b], hi = hk[2 * b + 1], pr = xr * hr - xi * hi, pi = xr * hi + xi * hr;
                    ar[b] += pr * g; ai[b] += pi * g;
                }
            }
        }
        const double* lr = L.ar.data(); const double* li = L.ai.data();
        const double* rr = L.br.data(); const double* ri = L.bi.data();
        for (int k = 0; k < nb; ++k) { L.wr[size_t(k)] = ch > 1 ? lr[k] - ri[k] : lr[k]; L.wi[size_t(k)] = ch > 1 ? li[k] + rr[k] : li[k]; }
        for (int k = 1; k < P; ++k) { L.wr[size_t(M - k)] = ch > 1 ? lr[k] + ri[k] : lr[k]; L.wi[size_t(M - k)] = ch > 1 ? rr[k] - li[k] : -li[k]; }
        L.fft.run(L.wr.data(), L.wi.data(), true);
        const double sc = 1.0 / double(M);
        for (int c = 0; c < ch; ++c) {
            const double* v = c == 0 ? L.wr.data() : L.wi.data();
            Store* rg = &ring[size_t(c * R)];
            for (int j = 0; j < P; ++j) rg[size_t((blockStart + L.O + j) & long(R - 1))] = Store(rg[size_t((blockStart + L.O + j) & long(R - 1))] + v[P + j] * sc);
        }
        L.at = L.at + 1 == L.K ? 0 : L.at + 1;
    }
    ++t;
}

template class ConvolverOf<double>;
template class ConvolverOf<float>;

size_t insertConvolverBytes(long len, int irCh, int ch, size_t& piece) {
    size_t all = 4096, ring = 64;
    piece = 0;
    const auto add = [&](size_t n) { all += n + 16; piece = std::max(piece, n); };
    long start = CONV_HEAD;
    const auto &sizes = convolverSizes(), &until = convolverUntil();
    for (size_t i = 0; i < sizes.size() && start < len; ++i) {
        const long P = sizes[i], end = i + 1 < sizes.size() ? std::min(long(until[i]), len) : len;
        if (end <= start) continue;
        const size_t K = size_t((end - start + P - 1) / P), bins = K * size_t(P + 1) * 2;
        add(size_t(irCh) * bins * sizeof(float)); // (the impulse's spectra)
        add(size_t(ch) * bins * sizeof(float));   // (and the sound's)
        add(size_t(ch * 2 * P) * sizeof(float));
        all += size_t(P) * (4 + 4 + 2) * sizeof(double) + size_t(2 * P) * sizeof(int) + 256;
        ring = std::max(ring, size_t(start + 2 * P));
        start = end;
    }
    add(size_t(ch) * size_t(pow2Above(int(ring))) * sizeof(float));
    return all;
}

// ---------------------------------------------------------------- the program's frames and convolutions
namespace {
struct Frame {
    int N = 0, bins = 0;
    std::vector<double> re, im, st[5], ring, ola;
    long cnt = 0, T = 0, oPos = 0;
    int rp = 0;
    bool fresh = false;
    double sv[2] = {};
};
} // namespace

struct FrameMem {
    double sr = 48000;
    std::vector<Frame> F;
    Fft fft[4];
    std::vector<double> win[4];
    std::vector<double> wr, wi, s1, s2, s3;
    std::vector<std::unique_ptr<Convolver>> conv; // by the instruction's place
    std::vector<std::vector<float>> imp;          // the impulses, as loaded
};

void FrameFree::operator()(FrameMem* f) const { delete f; }

bool isFrameOp(int op) { return op >= FFT && op <= CONV; }

void framesFromJson(Prog& p, const Json& j) {
    const Json& fr = j["frames"];
    if (fr.isArray()) for (const Json& x : fr.items()) p.frames.push_back(x.integer(0));
    const Json& ir = j["irs"];
    if (ir.isArray())
        for (const Json& x : ir.items()) {
            Prog::Impulse m;
            m.name = x[size_t(0)].str("");
            m.secs = x[size_t(1)].num(IR_SECS);
            p.irs.push_back(m);
        }
}

std::string verifyFrames(const Prog& p) {
    if (p.frames.size() > size_t(NF)) return "TOO MANY SPECTRA";
    for (int n : p.frames) if (sizeIndex(n) < 0) return "A SPECTRUM OF 256, 512, 1024 OR 2048";
    if (p.irs.size() > size_t(NIR)) return "TOO MANY IMPULSES";
    for (const auto& m : p.irs) {
        if (m.name.empty() || m.name.size() > 40) return "AN IMPULSE'S NAME";
        if (!std::isfinite(m.secs) || m.secs <= 0 || m.secs > IR_SECS + 1e-9) return "AN IMPULSE OF 50 MS AT MOST";
    }
    return "";
}

// the prices, cycles a sample at each size (256, 512, 1024, 2048), measured against BQ's 10 as the rest were priced
// (tests/s88micro.cpp measures and prints them beside these). The FFT's work is done once a hop and charged a sample: a
// frame of N on a hop of N/4 comes to about 2 log2 N butterflies a sample. A bin instruction works on N/2 + 1 bins a
// hop of N/4, about two bins a sample at any size
namespace {
const int FRAME_PRICE[CONV - FFT][4] = { // (each at least 1.1 times its best of six runs of s88micro's print, 2026-12-12)
    { 80, 86, 96, 108 },   // FFT: the window, the transform (measured 71, 78, 86, 96)
    { 104, 110, 118, 132 }, // IFFT: the transform, the window, the overlap-add (93, 100, 106, 120)
    { 4, 4, 4, 4 },       // FBAND
    { 26, 26, 26, 26 },   // FCURVE: two square roots a bin, the curve read (23 at most)
    { 16, 16, 16, 16 },   // FFREEZE: a square root, a division, the phase turned (14)
    { 12, 12, 12, 12 },   // FBLUR (9)
    { 8, 8, 8, 8 },       // FSHIFT
    { 56, 56, 56, 56 },   // FMORPH: three square roots, four divisions a bin (50)
    { 62, 62, 62, 62 },   // FKEEP: the loudest found (a partial sort) (55)
    { 24, 24, 24, 24 },   // FROBOT (the whisper's: two random numbers and a square root a bin) (22)
    { 20, 20, 20, 20 },   // FVOCODE: two envelopes across the bins (17)
};
// CONV: the direct 64 points; then a 128-point FFT each way every 64 samples, and the products, 3 cycles a partition
// (measured: 120 cycles at 5 ms, 153 at 20, 219 at 50)
int convPrice(double secs) {
    const int len = int(std::floor(secs * 48000)), K = len > CONV_HEAD ? (len - CONV_HEAD + CONV_HEAD - 1) / CONV_HEAD : 0;
    return 40 + (K > 0 ? 70 + 3 * K : 0);
}
bool writesFrame(int op) { return op == FFT || (op >= FBAND && op < CONV); }
bool stateful(int op) { return op == FFREEZE || op == FBLUR || op == FSHIFT || op == FROBOT; }
} // namespace

int frameCost(const Prog& p, size_t at, std::string& err) {
    const Ins& in = p.code[at];
    const int op = in.op;
    if (in.f) { err = "A FLAG"; return -1; }
    if (op == CONV) {
        if (!(in.imm < double(p.irs.size()))) { err = "NO SUCH IMPULSE"; return -1; }
        return convPrice(p.irs[size_t(in.imm)].secs);
    }
    // the spectra it reads, each made by an instruction before it; the one it makes, made by it alone
    auto madeBefore = [&](int f) { for (size_t i = 0; i < at; ++i) if (writesFrame(p.code[i].op) && p.code[i].d == f) return true; return false; };
    std::vector<int> reads;
    if (op != FFT) reads.push_back(in.a);
    if (op == FMORPH || op == FVOCODE) {
        if (!(in.imm < double(p.frames.size()))) { err = "NO SUCH SPECTRUM"; return -1; }
        reads.push_back(int(in.imm));
    }
    for (int f : reads) if (!madeBefore(f)) { err = "A SPECTRUM READ BEFORE IT IS MADE"; return -1; }
    if (writesFrame(op))
        for (size_t i = 0; i < p.code.size(); ++i) if (i != at && writesFrame(p.code[i].op) && p.code[i].d == in.d) { err = "A SPECTRUM MADE TWICE"; return -1; }
    if (op == IFFT)
        for (size_t i = 0; i < p.code.size(); ++i) if (i != at && p.code[i].op == IFFT && p.code[i].a == in.a) { err = "A SPECTRUM HEARD TWICE"; return -1; }
    const int size = p.frames[size_t(op == FFT ? in.d : in.a)];
    if (op != FFT && op != IFFT && p.frames[size_t(in.d)] != size) { err = "SPECTRA OF TWO SIZES"; return -1; }
    for (int f : reads) if (p.frames[size_t(f)] != size) { err = "SPECTRA OF TWO SIZES"; return -1; }
    (void)stateful;
    return FRAME_PRICE[op - FFT][sizeIndex(size)];
}

int frameLatency(const Prog& p) {
    int n = 0;
    for (const Ins& in : p.code) if (in.op == IFFT && in.a < p.frames.size()) n = std::max(n, p.frames[in.a]);
    return n;
}

uint64_t frameHash(const Prog& p, uint64_t h) {
    auto mix = [&](const void* d, size_t n) { const auto* c = static_cast<const unsigned char*>(d); for (size_t i = 0; i < n; ++i) { h ^= c[i]; h *= 1099511628211ull; } };
    for (int n : p.frames) mix(&n, sizeof n);
    for (const auto& m : p.irs) { mix(m.name.data(), m.name.size()); mix("", 1); mix(&m.secs, sizeof m.secs); }
    return h;
}

uint64_t impulseKey(const Prog& p) {
    uint64_t h = 0;
    for (const auto& m : p.irs) h = h * 1099511628211ull + uint64_t(reinterpret_cast<uintptr_t>(m.data.get())) + uint64_t(m.rate);
    return h;
}

std::unique_ptr<FrameMem, FrameFree> makeFrames(const Prog& p, double sr) {
    bool any = !p.frames.empty();
    for (const Ins& in : p.code) any = any || in.op == CONV;
    if (!p.ok || !any) return nullptr;
    std::unique_ptr<FrameMem, FrameFree> f(new FrameMem());
    f->sr = sr;
    int most = 0;
    for (int n : p.frames) {
        Frame F;
        F.N = n; F.bins = n / 2 + 1;
        F.re.assign(size_t(F.bins), 0.0); F.im.assign(size_t(F.bins), 0.0);
        for (auto& s : F.st) s.assign(size_t(F.bins), 0.0);
        F.ring.assign(size_t(n), 0.0); F.ola.assign(size_t(2 * n), 0.0);
        f->F.push_back(std::move(F));
        most = std::max(most, n);
    }
    for (int i = 0; i < 4; ++i) {
        const int n = 256 << i;
        bool used = false;
        for (int m : p.frames) used = used || m == n;
        if (!used) continue;
        f->fft[i].init(n);
        f->win[i].assign(size_t(n), 0.0);
        for (int j = 0; j < n; ++j) { double s, c; sincos2pi(j, n, s, c); f->win[i][size_t(j)] = 0.5 - 0.5 * c; }
    }
    f->wr.assign(size_t(most), 0.0); f->wi.assign(size_t(most), 0.0);
    f->s1.assign(size_t(most / 2 + 2), 0.0); f->s2.assign(size_t(most / 2 + 2), 0.0); f->s3.assign(size_t(most / 2 + 2), 0.0);
    // the impulses, at this rate: a factory one made, a sample's resampled (none found: silence)
    for (const auto& m : p.irs) {
        const int k = impulseIndex(m.name);
        if (k >= 0 && !m.name.empty() && m.name[0] == '@') f->imp.push_back(factoryImpulse(k, 0, sr, m.secs));
        else if (m.data && !m.data->empty()) f->imp.push_back(sampleImpulse(m.data->data(), m.data->size(), m.rate, sr, m.secs));
        else f->imp.push_back(std::vector<float>(1, 0.f));
    }
    f->conv.resize(p.code.size());
    for (size_t i = 0; i < p.code.size(); ++i)
        if (p.code[i].op == CONV) {
            f->conv[i].reset(new Convolver());
            f->conv[i]->build({ f->imp[size_t(p.code[i].imm)] }, 1, { CONV_HEAD }, { 1 << 30 });
        }
    resetFrames(*f);
    return f;
}

void resetFrames(FrameMem& f) {
    for (Frame& F : f.F) {
        std::fill(F.re.begin(), F.re.end(), 0.0); std::fill(F.im.begin(), F.im.end(), 0.0);
        for (auto& s : F.st) std::fill(s.begin(), s.end(), 0.0);
        std::fill(F.st[1].begin(), F.st[1].end(), 1.0); // (FREEZE: each bin's phase and turn start at 1)
        std::fill(F.st[3].begin(), F.st[3].end(), 1.0);
        std::fill(F.ring.begin(), F.ring.end(), 0.0); std::fill(F.ola.begin(), F.ola.end(), 0.0);
        F.cnt = 0; F.T = 0; F.oPos = 0; F.rp = 0; F.fresh = false;
        F.sv[0] = 0; F.sv[1] = double(0x2545F491u);
    }
    for (auto& c : f.conv) if (c) c->reset();
}

// (st: 0 the magnitudes FREEZE and BLUR hold; 1 to 4 phases, which are no sound)
bool framesQuiet(const FrameMem& f, double most) {
    const auto quiet = [&](const std::vector<double>& x) { bool ok = true; for (double v : x) ok = ok && std::fabs(v) < most; return ok; };
    for (const Frame& F : f.F) if (!(quiet(F.ring) && quiet(F.ola) && quiet(F.re) && quiet(F.im) && quiet(F.st[0]))) return false;
    return true;
}
void framesCalm(FrameMem& f) {
    for (Frame& F : f.F) {
        F.fresh = false;
        for (auto* x : { &F.ring, &F.ola, &F.re, &F.im, &F.st[0], &F.st[2], &F.st[4] }) std::fill(x->begin(), x->end(), 0.0);
        std::fill(F.st[1].begin(), F.st[1].end(), 1.0); // (as silence leaves them)
        std::fill(F.st[3].begin(), F.st[3].end(), 1.0);
    }
}
void framesSkip(FrameMem& f, const Prog& p, int n) {
    long hops[NF] = {}; // (each spectrum's, gone by: a chunk is never longer than a hop, so none is missed)
    for (const Ins& in : p.code) {
        if (!isFrameOp(in.op) || in.op == CONV) continue;
        if (in.op == IFFT) { f.F[in.a].oPos += n; continue; }
        Frame& D = f.F[in.d];
        if (in.op == FFT) {
            const long H = D.N / 4;
            hops[in.d] = (D.cnt + n) / H - D.cnt / H;
            D.cnt += n;
            D.rp = int((D.rp + long(n)) & (D.N - 1));
            continue;
        }
        hops[in.d] = hops[in.a];
        if (in.op == FSHIFT) D.sv[0] = double((long(D.sv[0]) + hops[in.d]) % 4);
        if (in.op == FROBOT && in.imm != 0) { // (the whisper: two random numbers a bin a hop, gone past at once)
            uint32_t a = 1664525u, c = 1013904223u, s = uint32_t(D.sv[1]);
            for (uint64_t k = uint64_t(hops[in.d]) * 2u * uint64_t(D.bins); k; k >>= 1) { if (k & 1) s = s * a + c; c *= a + 1; a *= a; }
            D.sv[1] = double(s);
        }
    }
}

void frameChunk(FrameMem& f) { for (Frame& F : f.F) F.fresh = false; }

const std::vector<float>* frameImpulse(const FrameMem& f, int k) { return k >= 0 && k < int(f.imp.size()) ? &f.imp[size_t(k)] : nullptr; }

void frameRun(FrameMem& f, size_t at, const Ins& in, double (*B)[CHUNK], double* K, int m) {
    const int op = in.op;
    if (op == CONV) {
        Convolver* c = at < f.conv.size() ? f.conv[at].get() : nullptr;
        double* d = B[in.d];
        const double* a = B[in.a];
        if (!c) { for (int i = 0; i < m; ++i) d[i] = 0; return; }
        for (int i = 0; i < m; ++i) { const double x = a[i]; double y; c->tick(&x, &y); d[i] = y; }
        return;
    }
    if (op == FFT) {
        Frame& F = f.F[in.d];
        const int N = F.N, H = N / 4, si = sizeIndex(N);
        const double* a = B[in.a];
        F.fresh = false;
        for (int i = 0; i < m; ++i) {
            F.ring[size_t(F.rp)] = a[i];
            F.rp = (F.rp + 1) & (N - 1);
            if (++F.cnt % H != 0) continue;
            const double* w = f.win[si].data();
            for (int j = 0; j < N; ++j) { f.wr[size_t(j)] = F.ring[size_t((F.rp + j) & (N - 1))] * w[j]; f.wi[size_t(j)] = 0; }
            f.fft[si].run(f.wr.data(), f.wi.data(), false);
            for (int k = 0; k < F.bins; ++k) { F.re[size_t(k)] = f.wr[size_t(k)]; F.im[size_t(k)] = f.wi[size_t(k)]; }
            F.fresh = true;
            F.T = F.cnt;
        }
        return;
    }
    if (op == IFFT) {
        Frame& F = f.F[in.a];
        const int N = F.N, si = sizeIndex(N), M = 2 * N;
        if (F.fresh) {
            for (int k = 0; k < F.bins; ++k) { f.wr[size_t(k)] = F.re[size_t(k)]; f.wi[size_t(k)] = F.im[size_t(k)]; }
            for (int k = 1; k < N / 2; ++k) { f.wr[size_t(N - k)] = F.re[size_t(k)]; f.wi[size_t(N - k)] = -F.im[size_t(k)]; }
            f.fft[si].run(f.wr.data(), f.wi.data(), true);
            const double g = 1.0 / (1.5 * double(N));
            const double* w = f.win[si].data();
            for (int j = 0; j < N; ++j) F.ola[size_t((F.T + N + j) % M)] += f.wr[size_t(j)] * w[j] * g;
        }
        double* d = B[in.d];
        for (int i = 0; i < m; ++i) { double& v = F.ola[size_t((F.oPos + N) % M)]; d[i] = v; v = 0; ++F.oPos; }
        return;
    }
    // the bin instructions: their work done when the spectrum they read is new
    Frame& A = f.F[in.a];
    Frame& D = f.F[in.d];
    D.fresh = A.fresh;
    D.T = A.T;
    if (!A.fresh) return;
    const int nb = A.bins;
    double* ar = A.re.data();
    double* ai = A.im.data();
    double* dr = D.re.data();
    double* di = D.im.data();
    auto mag = [](double r, double i) { return std::sqrt(r * r + i * i); };
    switch (op) {
    case FBAND: {
        const double lo = K[in.b], hi = K[in.b + 1], gin = K[in.b + 2], gout = K[in.b + 3], hzBin = K[4] / double(A.N);
        for (int k = 0; k < nb; ++k) { const double hz = double(k) * hzBin, g = hz >= lo && hz <= hi ? gin : gout; dr[k] = ar[k] * g; di[k] = ai[k] * g; }
        break;
    }
    case FCURVE: {
        const double* c = B[in.b];
        const double top = double(m - 1);
        for (int k = 0; k < nb; ++k) {
            const double pos = std::sqrt(std::sqrt(double(k) / double(nb - 1))) * top, fl = std::floor(pos);
            const int j = int(fl);
            const double v0 = c[j], v1 = j + 1 < m ? c[j + 1] : c[j];
            double g = v0 + (v1 - v0) * (pos - fl);
            g = !(g >= 0) ? 0 : g > 16 ? 16 : g;
            dr[k] = ar[k] * g; di[k] = ai[k] * g;
        }
        break;
    }
    case FFREEZE: {
        const bool hold = K[in.b] > 0.5;
        double* sm = D.st[0].data(); double* ur = D.st[1].data(); double* ui = D.st[2].data(); double* rr = D.st[3].data(); double* ri = D.st[4].data();
        for (int k = 0; k < nb; ++k) {
            if (!hold) {
                const double xr = ar[k], xi = ai[k], mg = mag(xr, xi);
                const double nr = mg > 1e-12 ? xr / mg : 1, ni = mg > 1e-12 ? xi / mg : 0;
                rr[k] = nr * ur[k] + ni * ui[k]; ri[k] = ni * ur[k] - nr * ui[k];
                sm[k] = mg; ur[k] = nr; ui[k] = ni;
                dr[k] = xr; di[k] = xi;
            } else {
                double nr = ur[k] * rr[k] - ui[k] * ri[k], ni = ur[k] * ri[k] + ui[k] * rr[k];
                const double n = mag(nr, ni);
                if (n > 1e-12) { nr /= n; ni /= n; } else { nr = 1; ni = 0; }
                ur[k] = nr; ui[k] = ni;
                dr[k] = sm[k] * nr; di[k] = sm[k] * ni;
            }
        }
        break;
    }
    case FBLUR: {
        double c = K[in.b];
        c = !(c >= 0) ? 0 : c > 0.999 ? 0.999 : c;
        double* sm = D.st[0].data();
        for (int k = 0; k < nb; ++k) {
            const double xr = ar[k], xi = ai[k], mg = mag(xr, xi);
            sm[k] = sm[k] * c + mg * (1 - c);
            if (mg > 1e-12) { const double g = sm[k] / mg; dr[k] = xr * g; di[k] = xi * g; } else { dr[k] = sm[k]; di[k] = 0; }
        }
        break;
    }
    case FSHIFT: {
        double sv = std::floor(K[in.b] + 0.5);
        sv = !(sv >= -(nb - 1)) ? -(nb - 1) : sv > nb - 1 ? nb - 1 : sv;
        const int s = int(sv);
        const int q = int(((long(s) * long(D.sv[0])) % 4 + 4) % 4);
        for (int k = 0; k < nb; ++k) { f.s1[size_t(k)] = ar[k]; f.s2[size_t(k)] = ai[k]; }
        for (int k = 0; k < nb; ++k) {
            const int j = k - s;
            double r = 0, i = 0;
            if (j >= 0 && j < nb) { r = f.s1[size_t(j)]; i = f.s2[size_t(j)]; }
            switch (q) { // (times i^q: the phase each hop moves by for s bins more)
            case 0: dr[k] = r; di[k] = i; break;
            case 1: dr[k] = -i; di[k] = r; break;
            case 2: dr[k] = -r; di[k] = -i; break;
            default: dr[k] = i; di[k] = -r; break;
            }
        }
        D.sv[0] = double((long(D.sv[0]) + 1) % 4);
        break;
    }
    case FMORPH: {
        const Frame& Bf = f.F[size_t(in.imm)];
        double mx = K[in.b], px = K[in.b + 1];
        mx = !(mx >= 0) ? 0 : mx > 1 ? 1 : mx;
        px = !(px >= 0) ? 0 : px > 1 ? 1 : px;
        for (int k = 0; k < nb; ++k) {
            const double xr = ar[k], xi = ai[k], yr = Bf.re[size_t(k)], yi = Bf.im[size_t(k)];
            const double ma = mag(xr, xi), mb = mag(yr, yi), mg = ma + (mb - ma) * mx;
            const double uar = ma > 1e-12 ? xr / ma : 1, uai = ma > 1e-12 ? xi / ma : 0, ubr = mb > 1e-12 ? yr / mb : 1, ubi = mb > 1e-12 ? yi / mb : 0;
            double ur = uar + (ubr - uar) * px, ui = uai + (ubi - uai) * px;
            const double n = mag(ur, ui);
            if (n > 1e-12) { ur /= n; ui /= n; } else if (px < 0.5) { ur = uar; ui = uai; } else { ur = ubr; ui = ubi; }
            dr[k] = mg * ur; di[k] = mg * ui;
        }
        break;
    }
    case FKEEP: {
        double nv = std::floor(K[in.b] + 0.5);
        nv = !(nv >= 0) ? 0 : nv > nb ? nb : nv;
        const int n = int(nv);
        double* m2 = f.s1.data();
        for (int k = 0; k < nb; ++k) m2[k] = ar[k] * ar[k] + ai[k] * ai[k];
        if (n >= nb) { for (int k = 0; k < nb; ++k) { dr[k] = ar[k]; di[k] = ai[k]; } break; }
        if (n <= 0) { for (int k = 0; k < nb; ++k) { dr[k] = 0; di[k] = 0; } break; }
        std::copy(m2, m2 + nb, f.s2.begin());
        std::nth_element(f.s2.begin(), f.s2.begin() + (n - 1), f.s2.begin() + nb, std::greater<double>());
        const double thr = f.s2[size_t(n - 1)];
        int kept = 0;
        for (int k = 0; k < nb; ++k) if (m2[k] > thr) ++kept;
        int ties = n - kept;
        for (int k = 0; k < nb; ++k) {
            const bool keep = m2[k] > thr || (m2[k] == thr && ties-- > 0);
            dr[k] = keep ? ar[k] : 0; di[k] = keep ? ai[k] : 0;
        }
        break;
    }
    case FROBOT: {
        if (in.imm == 0) { for (int k = 0; k < nb; ++k) { dr[k] = mag(ar[k], ai[k]); di[k] = 0; } break; }
        uint32_t s = uint32_t(D.sv[1]);
        for (int k = 0; k < nb; ++k) {
            const double mg = mag(ar[k], ai[k]);
            s = s * 1664525u + 1013904223u;
            const double x = double(s >> 8) / double(1 << 23) - 1;
            s = s * 1664525u + 1013904223u;
            const double y = double(s >> 8) / double(1 << 23) - 1;
            const double r = mag(x, y);
            if (r > 1e-9) { dr[k] = mg * x / r; di[k] = mg * y / r; } else { dr[k] = mg; di[k] = 0; }
        }
        D.sv[1] = double(s);
        break;
    }
    case FVOCODE: {
        const Frame& Mf = f.F[size_t(in.imm)];
        double wv = std::floor(K[in.b] + 0.5);
        wv = !(wv >= 1) ? 1 : wv > 64 ? 64 : wv;
        const int w = int(wv);
        double* pa = f.s1.data();
        double* pb = f.s2.data();
        pa[0] = 0; pb[0] = 0;
        for (int k = 0; k < nb; ++k) { pa[k + 1] = pa[k] + mag(ar[k], ai[k]); pb[k + 1] = pb[k] + mag(Mf.re[size_t(k)], Mf.im[size_t(k)]); }
        for (int k = 0; k < nb; ++k) {
            const int lo = std::max(0, k - w), hi = std::min(nb, k + w + 1);
            const double sa = pa[hi] - pa[lo], sb = pb[hi] - pb[lo];
            double g = sb / (sa + 1e-6);
            if (g > 1000) g = 1000;
            dr[k] = ar[k] * g; di[k] = ai[k] * g;
        }
        break;
    }
    default: break;
    }
}

} // namespace s88::mc
