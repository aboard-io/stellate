// THE FIT core implementation (tools/fit/fit_core.h): pure C++17 with PocketFFT, no files, no threads, no OS clocks.
// Its maths is the engine's (Maths.h), so the native tool and the browser's fitter give the same answer to the bit.
#include "fit_core.h"
#include "FilterLib.h"
#include "Fit.h"
#include "Json.h"
#include "Maths.h"
#include "Model.h"
#include "StringBody.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

extern "C" {
#include "pocketfft.h"
}

namespace s88 {

// Fit.h hook: points at the current worker's flat parameter array (no map allocations inside models).
namespace fitp {
thread_local int gen = 0;
thread_local const std::pair<std::string, double>* ptr = nullptr;
thread_local size_t count = 0;
double get(const char* name, double def) {
    const char c0 = name[0];
    for (size_t i = 0; i < count; ++i) {
        const std::string& k = ptr[i].first;
        if (!k.empty() && k[0] == c0 && k == name) return ptr[i].second;
    }
    return def;
}
} // namespace fitp

namespace fitcore {

constexpr double TWO_PI = 6.28318530717958647692;
const double EARLY_T[NEARLY] = { 0.02, 0.05, 0.09, 0.15, 0.22 };
static constexpr int CHEAP_EARLY_IDX[3] = { 0, 2, 4 }; // 20, 90, 220 ms

struct Scratch::Plan {
    int N = 0;
    double sr = 0;
    rfft_plan rfft = nullptr;
    std::vector<double> win;
    std::vector<int8_t> bandIdx; // precomputed third-octave band per FFT bin (-1 if out of 0..NBAND-1)
    ~Plan() { if (rfft) destroy_rfft_plan(rfft); }
};

Scratch::~Scratch() {
    for (auto& [k, p] : plans) delete p;
}

namespace {
int pow2(double v) { int n = 1; while (n < v) n <<= 1; return n; }
double dB(double p) { return 10.0 * s88m::log10(std::max(p, 1e-30)); }

// Reusable per-N PocketFFT rfft plan, Blackman-Harris window, and bin->third-octave lookup table.
Scratch::Plan& getPlan(Scratch& sc, int N, double sr) {
    const int key = (N << 4) ^ (int(std::lround(sr)) & 15);
    auto it = sc.plans.find(key);
    if (it != sc.plans.end() && it->second->N == N && std::fabs(it->second->sr - sr) < 1.0) return *it->second;
    if (it != sc.plans.end()) { delete it->second; sc.plans.erase(it); }
    auto* p = new Scratch::Plan();
    p->N = N; p->sr = sr;
    p->rfft = make_rfft_plan(size_t(N));
    p->win.resize(size_t(N));
    for (int i = 0; i < N; ++i) {
        const double t = TWO_PI * i / N;
        p->win[size_t(i)] = 0.35875 - 0.48829 * s88m::cos(t) + 0.14128 * s88m::cos(2 * t) - 0.01168 * s88m::cos(3 * t);
    }
    p->bandIdx.assign(size_t(N / 2 + 1), -1);
    for (int k = 1; k <= N / 2; ++k) {
        const double f = k * sr / N;
        const int bi = int(std::floor(3.0 * s88m::log2(f / 50.0) + 0.5));
        if (bi >= 0 && bi < NBAND) p->bandIdx[size_t(k)] = int8_t(bi);
    }
    sc.plans[key] = p;
    return *p;
}

// Power spectrum of x[at .. at + N) using PocketFFT real-to-complex transform (zero heap alloc after warmup).
void spectrum(const float* x, size_t len, long at, int N, double sr, Scratch& sc) {
    Scratch::Plan& pl = getPlan(sc, N, sr);
    sc.fftBuf.resize(size_t(N));
    const double* w = pl.win.data();
    double* b = sc.fftBuf.data();
    const long L = long(len);
    for (int i = 0; i < N; ++i) {
        const long k = at + i;
        b[i] = (k >= 0 && k < L ? double(x[size_t(k)]) : 0.0) * w[i];
    }
    const int rc = rfft_forward(pl.rfft, b, 1.0);
    (void)rc;
    sc.power.resize(size_t(N / 2 + 1));
    const double sc2 = (2.0 / (N * 0.35875)) * (2.0 / (N * 0.35875));
    sc.power[0] = b[0] * b[0] * sc2;
    for (int k = 1; k < N / 2; ++k) {
        const double re = b[2 * k - 1], im = b[2 * k];
        sc.power[size_t(k)] = (re * re + im * im) * sc2;
    }
    sc.power[size_t(N / 2)] = b[N - 1] * b[N - 1] * sc2;
}

void harmonics(const std::vector<double>& P, int N, double sr, double f0, int maxH, Scratch& sc, double& nhr, bool wantNhr) {
    const double bin = sr / N;
    const int top = std::min(N / 2 - 5, int(std::min(12000.0, sr / 2) / bin));
    if (wantNhr) sc.lobe.assign(P.size(), 0);
    const int span = f0 / bin < 10 ? std::max(1, int(f0 / bin / 2) - 1) : 4;
    sc.amp.clear();
    for (int h = 1; h <= maxH && h * f0 / bin < top; ++h) {
        const int k0 = std::max(1, int(std::lround(h * f0 / bin)));
        int pk = k0;
        for (int k = std::max(1, k0 - 2); k <= k0 + 2; ++k) if (P[size_t(k)] > P[size_t(pk)]) pk = k;
        const double l = s88m::log(P[size_t(pk - 1)] + 1e-30);
        const double m = s88m::log(P[size_t(pk)] + 1e-30);
        const double r = s88m::log(P[size_t(pk + 1)] + 1e-30);
        const double den = l - 2 * m + r;
        const double off = den < 0 ? 0.5 * (l - r) / den : 0;
        sc.amp.push_back(s88m::exp(m - 0.25 * (l - r) * off));
        if (wantNhr) for (int k = std::max(0, pk - span); k <= std::min(N / 2, pk + span); ++k) sc.lobe[size_t(k)] = 1;
    }
    if (!wantNhr) { nhr = -45.0; return; }
    double noise = 0, lobes = 0;
    int nn = 0, na = 0;
    for (int k = std::max(1, int(std::ceil(20.0 / bin))); k <= top; ++k) {
        ++na;
        if (sc.lobe[size_t(k)]) lobes += P[size_t(k)];
        else { noise += P[size_t(k)]; ++nn; }
    }
    const double dens = nn ? noise / nn : 0;
    const double np = dens * na;
    const double hp = std::max({ 1e-30, lobes - dens * (na - nn), lobes * 1e-3 });
    nhr = 10.0 * s88m::log10(std::max(np, 1e-30) / hp);
}

double gval(const Note& n, const ParamList& P, const char* name, double def, double t = 0) {
    const auto g = n.gesture.find(name);
    if (g == n.gesture.end()) return def;
    const GVal& G = g->second;
    if (!G.param.empty()) {
        for (const auto& [k, v] : P) if (k == G.param) return v;
        return def;
    }
    if (!G.curve.empty()) {
        const auto& c = G.curve;
        if (t <= c[0].first) return c[0].second;
        for (size_t i = 1; i < c.size(); ++i)
            if (t <= c[i].first) return c[i - 1].second + (c[i].second - c[i - 1].second) * (t - c[i - 1].first) / (c[i].first - c[i - 1].first);
        return c.back().second;
    }
    return G.v;
}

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
} // namespace

// ---- in-memory audio decode/encode -------------------------------------------------------------------------------
Audio decodeAudio(const uint8_t* b, size_t len) {
    Audio a;
    if (!b || len < 12) return a;
    auto be32 = [&](size_t o) { return uint32_t(b[o]) << 24 | uint32_t(b[o + 1]) << 16 | uint32_t(b[o + 2]) << 8 | b[o + 3]; };
    auto be16 = [&](size_t o) { return uint16_t(b[o] << 8 | b[o + 1]); };
    auto le32 = [&](size_t o) { return uint32_t(b[o]) | uint32_t(b[o + 1]) << 8 | uint32_t(b[o + 2]) << 16 | uint32_t(b[o + 3]) << 24; };
    auto le16 = [&](size_t o) { return uint16_t(b[o] | b[o + 1] << 8); };
    if (!std::memcmp(b, "FORM", 4)) {
        int ch = 1, bits = 16;
        uint32_t frames = 0;
        size_t data = 0;
        for (size_t o = 12; o + 8 <= len;) {
            const uint32_t size = be32(o + 4);
            if (!std::memcmp(b + o, "COMM", 4)) {
                ch = be16(o + 8); frames = be32(o + 10); bits = be16(o + 14);
                const int e = be16(o + 16) & 0x7fff;
                const double m = double(be32(o + 18)) * 4294967296.0 + double(be32(o + 22));
                a.sr = std::round(m * s88m::pow(2.0, e - 16383 - 63));
            }
            if (!std::memcmp(b + o, "SSND", 4)) data = o + 16 + be32(o + 8);
            o += 8 + size + (size & 1);
        }
        const int by = (bits + 7) / 8;
        if (by <= 0 || ch <= 0 || data >= len) return a;
        const size_t n = std::min<size_t>(frames, (len - data) / size_t(by * ch));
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
    if (!std::memcmp(b, "RIFF", 4)) {
        int tag = 1, ch = 1, bits = 16;
        for (size_t o = 12; o + 8 <= len;) {
            const uint32_t size = le32(o + 4);
            if (!std::memcmp(b + o, "fmt ", 4)) { tag = le16(o + 8); ch = le16(o + 10); a.sr = le32(o + 12); bits = le16(o + 22); }
            if (!std::memcmp(b + o, "data", 4)) {
                const int by = bits / 8;
                if (by <= 0 || ch <= 0) return a;
                const size_t n = std::min<size_t>(size, len - o - 8) / size_t(by * ch);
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

std::vector<uint8_t> encodeWav(const std::vector<float>& x, double sr) {
    std::vector<uint8_t> out(44 + x.size() * 4);
    auto put32 = [&](size_t o, uint32_t v) { std::memcpy(out.data() + o, &v, 4); };
    auto put16 = [&](size_t o, uint16_t v) { std::memcpy(out.data() + o, &v, 2); };
    std::memcpy(out.data(), "RIFF", 4); put32(4, uint32_t(36 + x.size() * 4));
    std::memcpy(out.data() + 8, "WAVEfmt ", 8); put32(16, 16); put16(20, 3); put16(22, 1);
    put32(24, uint32_t(sr)); put32(28, uint32_t(sr * 4)); put16(32, 4); put16(34, 32);
    std::memcpy(out.data() + 36, "data", 4); put32(40, uint32_t(x.size() * 4));
    if (!x.empty()) std::memcpy(out.data() + 44, x.data(), x.size() * 4);
    return out;
}

// ---- job parsing and precomputation ------------------------------------------------------------------------------
void Job::prepare() {
    auto getW = [&](const Note& nt, const char* k) {
        const auto f = w.find(k);
        const auto g = nt.mask.find(k);
        return (f == w.end() ? 0.0 : f->second) * (g == nt.mask.end() ? 1.0 : g->second);
    };
    baseParams.resize(notes.size());
    for (size_t i = 0; i < notes.size(); ++i) {
        Note& nt = notes[i];
        nt.wH = getW(nt, "H"); nt.wT = getW(nt, "T"); nt.wA = getW(nt, "A");
        nt.wN = getW(nt, "N"); nt.wB = getW(nt, "B"); nt.wL = getW(nt, "L"); nt.wD = getW(nt, "D");
        nt.isMust = nt.group == "must" || !std::isnan(nt.must);
        nt.isHeld = !nt.isMust && nt.group == "held";
        nt.isFit = !nt.isMust && !nt.isHeld;
        std::map<std::string, double> m = set;
        for (const auto& [k, v] : nt.set) m[k] = v;
        baseParams[i].assign(m.begin(), m.end());
    }
    dimNames.clear();
    dimParamIdx.resize(dims.size());
    std::map<std::string, int> idx;
    for (size_t i = 0; i < dims.size(); ++i) {
        auto it = idx.find(dims[i].param);
        if (it == idx.end()) {
            const int id = int(dimNames.size());
            idx[dims[i].param] = id;
            dimNames.push_back(dims[i].param);
            dimParamIdx[i] = id;
        } else dimParamIdx[i] = it->second;
    }
}

bool parseJobJson(const std::string& jsonText, Job& j, std::string* err) {
    bool ok = false;
    const Json J = Json::parse(jsonText, &ok);
    if (!ok) { if (err) *err = "the job is not JSON"; return false; }
    j = Job {};
    j.kind = J["kind"].str("brass");
    if (J.has("type")) for (int t = 0; t < OP_TYPE_COUNT; ++t) if (J["type"].str() == OP_TYPE_NAMES[t]) j.type = t;
    j.sr = J["sr"].num(44100);
    j.budget = J["budget"].num(0);
    j.sigma0 = J["sigma0"].num(0.2);
    j.cDead = J["cDead"].num(15);
    j.threads = std::max(1, J["threads"].integer(8));
    j.seed = J["seed"].integer(1);
    j.gens = J["gens"].integer(400);
    j.maxEvals = J["maxEvals"].integer(0);
    j.pull = J["pull"].num(0);
    j.stale = std::max(1, J["stale"].integer(1));
    if (J.has("fast")) j.fast = J["fast"].num(1) > 0;
    if (J.has("drum")) j.drum = J["drum"].num(0) > 0;
    j.cache = J["cache"].str("");
    for (const auto& [k, v] : J["weights"].members()) j.w[k] = v.num();
    for (const Json& d : J["dims"].items()) {
        Dim D;
        D.param = d["param"].str(); D.at = d["at"].integer(-1);
        D.lo = d["lo"].num(); D.hi = d["hi"].num(); D.x0 = d["x0"].num();
        D.log = d["log"].num() > 0;
        j.dims.push_back(D);
    }
    for (const auto& [k, v] : J["set"].members()) j.set[k] = v.num();
    for (const Json& n : J["notes"].items()) {
        Note N;
        N.id = n["id"].str(); N.group = n["group"].str("fit");
        N.model = n["model"].integer(0); N.wave = n.has("wave") ? n["wave"].integer(N.model) : N.model; N.key = n["key"].integer(60);
        N.frac = n["frac"].num(0);
        N.f0 = n["f0"].num(440 * s88m::pow(2.0, (N.key - 69) / 12.0));
        N.weight = n["weight"].num(1); N.dur = n["dur"].num(1.5);
        for (const auto& [k, v] : n["set"].members()) N.set[k] = v.num();
        if (n.has("must")) { N.must = n["must"].num(); N.group = "must"; }
        for (const auto& [k, v] : n["mask"].members()) N.mask[k] = v.num();
        if (n.has("brighterThan")) { N.brighterThan = int(n["brighterThan"].num()); N.ratio = n["ratio"].num(1.2); }
        if (n.has("ref")) { N.file = n["ref"]["file"].str(); N.a = n["ref"]["start"].num(); N.b = n["ref"]["end"].num(); }
        if (n.has("modelFile")) N.modelFile = n["modelFile"].str();
        for (const auto& [k, v] : n["op"].members()) N.op[k] = v.num();
        for (const auto& [k, v] : n["gesture"].members()) {
            GVal g;
            if (v.isString()) g.param = v.str();
            else if (v.isArray()) for (const Json& p : v.items()) g.curve.push_back({ p[0].num(), p[1].num() });
            else g.v = v.num();
            N.gesture[k] = g;
        }
        j.notes.push_back(std::move(N));
    }
    for (const Json& row : J["batch"].items()) {
        Vals v;
        for (const Json& x : row.items()) v.push_back(x.num());
        j.batch.push_back(std::move(v));
    }
    j.prepare();
    return true;
}

void paramsFor(const Job& j, const Vals& v, size_t noteIdx, ParamList& out) {
    out = j.baseParams[noteIdx];
    const size_t nd = j.dimNames.size();
    if (!nd || v.empty()) return;
    double lo[64], hi[64], c[64];
    uint8_t hasLo[64] = {}, hasHi[64] = {}, hasC[64] = {};
    const size_t cap = std::min<size_t>(nd, 64);
    for (size_t i = 0; i < j.dims.size() && i < v.size(); ++i) {
        const int id = j.dimParamIdx[i];
        if (id < 0 || size_t(id) >= cap) continue;
        const int at = j.dims[i].at;
        if (at < 0) { c[id] = v[i]; hasC[id] = 1; }
        else if (at == 0) { lo[id] = v[i]; hasLo[id] = 1; }
        else { hi[id] = v[i]; hasHi[id] = 1; }
    }
    const double frac = std::clamp(j.notes[noteIdx].frac, 0.0, 1.0);
    auto put = [&](const std::string& name, double val) {
        for (auto& kv : out) if (kv.first == name) { kv.second = val; return; }
        out.emplace_back(name, val);
    };
    for (size_t id = 0; id < cap; ++id) {
        if (hasC[id]) put(j.dimNames[id], c[id]);
        else if (hasLo[id]) put(j.dimNames[id], hasHi[id] ? lo[id] + (hi[id] - lo[id]) * frac : lo[id]);
    }
}

// ---- features ----------------------------------------------------------------------------------------------------
Feat features(const float* x, size_t len, double sr, double f0nom, Scratch& sc, bool cheap, bool wantEarly, bool drum) {
    Feat F;
    if (!x || len < size_t((drum ? 0.15 : 0.3) * sr)) return F;
    const int e = int(std::clamp(sr / f0nom, 0.002 * sr, 0.025 * sr));
    const int eh = int((cheap ? 0.002 : 0.001) * sr);
    std::vector<double> env;
    env.reserve(len / size_t(std::max(1, eh)) + 1);
    for (size_t i = 0; i + size_t(e) <= len; i += size_t(eh)) {
        double s = 0;
        for (int j = 0; j < e; ++j) { const double v = x[i + size_t(j)]; s += v * v; }
        env.push_back(dB(s / e));
    }
    if (env.empty()) return F;
    const double top = *std::max_element(env.begin(), env.end());
    if (drum) {
        double peakAbs = 0;
        for (size_t i = 0; i < len; ++i) peakAbs = std::max(peakAbs, double(std::fabs(x[i])));
        if (peakAbs < 1e-6) return F;
        size_t i0 = 0;
        while (i0 < len && std::fabs(x[i0]) < peakAbs * 0.12) ++i0;
        const double ta = double(i0) / sr;
        F.level = top;
        const int aw = std::max(1, int(std::lround(0.005 * sr)));
        for (int i = 0; i < NATT; ++i) {
            const size_t at = size_t(std::lround((ta + i * 0.005) * sr));
            double s = 0;
            int cnt = 0;
            for (int j = 0; j < aw && at + size_t(j) < len; ++j) { const double v = x[at + size_t(j)]; s += v * v; ++cnt; }
            F.att[i] = std::max(-45.0, (cnt > 0 ? dB(s / cnt) : -200.0) - top);
        }
        for (int i = 0; i < NLONG; ++i) {
            const double t = ta + 0.05 + i * 0.05;
            if (t * sr + e >= double(len)) break;
            const size_t k = size_t(t * sr / eh);
            if (k >= env.size()) break;
            F.fall.push_back(std::max(-45.0, env[k] - top));
        }
        // Resting fundamental pitch after the head settles (140..360 ms, independent of note length), searching -180..+280 cents around f0nom.
        const double durS = double(len) / sr;
        const size_t pStart = std::min(len, size_t(std::lround((ta + 0.14) * sr)));
        const size_t pEnd = std::min(len, size_t(std::lround((ta + 0.36) * sr)));
        const size_t wStart = pEnd > pStart + size_t(0.06 * sr) ? pStart : std::min(len, size_t(std::lround((ta + 0.06) * sr)));
        const size_t wLen = len > wStart ? std::min(len - wStart, size_t(std::lround(0.22 * sr))) : 0;
        if (wLen < 256) return F;
        // At 96/192 kHz the 220 ms window outgrows the cheap/full FFT respectively.
        const int NL = std::max(cheap ? 16384 : 32768, pow2(double(wLen)));
        {
            Scratch::Plan& pl = getPlan(sc, NL, sr);
            sc.fftBuf.assign(size_t(NL), 0.0);
            for (size_t i = 0; i < wLen; ++i) {
                const double win = 0.5 - 0.5 * s88m::cos(TWO_PI * double(i) / double(wLen));
                sc.fftBuf[i] = double(x[wStart + i]) * win;
            }
            const int rc = rfft_forward(pl.rfft, sc.fftBuf.data(), 1.0);
            (void)rc;
            sc.power.resize(size_t(NL / 2 + 1));
            sc.power[0] = sc.fftBuf[0] * sc.fftBuf[0];
            for (int k = 1; k < NL / 2; ++k) {
                const double re = sc.fftBuf[size_t(2 * k - 1)], im = sc.fftBuf[size_t(2 * k)];
                sc.power[size_t(k)] = re * re + im * im;
            }
            sc.power[size_t(NL / 2)] = sc.fftBuf[size_t(NL - 1)] * sc.fftBuf[size_t(NL - 1)];
        }
        const std::vector<double>& PL = sc.power;
        const auto peakHz = [&](const std::vector<double>& P, int N, double fLo, double fHi) {
            const int kLo = std::max(1, int(std::floor(fLo * N / sr)));
            const int kHi = std::min(N / 2 - 2, int(std::ceil(fHi * N / sr)));
            if (kLo > kHi) return 0.0;
            int pk = kLo;
            for (int k = kLo + 1; k <= kHi; ++k) if (P[size_t(k)] > P[size_t(pk)]) pk = k;
            const double l = s88m::log(P[size_t(std::max(0, pk - 1))] + 1e-30);
            const double m = s88m::log(P[size_t(pk)] + 1e-30);
            const double r = s88m::log(P[size_t(std::min(N / 2, pk + 1))] + 1e-30);
            const double den = l - 2 * m + r;
            const double off = den < 0 ? std::clamp(0.5 * (l - r) / den, -0.5, 0.5) : 0.0;
            return (pk + off) * sr / N;
        };
        const double fBody = peakHz(PL, NL, f0nom * s88m::pow(2.0, -180.0 / 1200.0), std::min(sr * 0.45, f0nom * s88m::pow(2.0, 280.0 / 1200.0)));
        if (fBody <= 0) return F;
        F.cents = 1200.0 * s88m::log2(std::max(20.0, fBody) / f0nom);
        F.f0 = f0nom * s88m::pow(2.0, F.cents / 1200.0);
        F.wideCents = F.cents;
        // Early fundamental band centroid right after impact (ta + 25 ms): smooth, cliff-free head pitch fall (cents).
        const int NG = 2048;
        const long gAt = std::clamp(long((ta + 0.025) * sr) - NG / 2, 0L, std::max(0L, long(len) - NG));
        spectrum(x, len, gAt, NG, sr, sc);
        const int gLo = std::max(1, int(std::floor(F.f0 * 0.88 * NG / sr)));
        const int gHi = std::min(NG / 2 - 1, int(std::ceil(std::min(sr * 0.45, F.f0 * 1.35) * NG / sr)));
        double gNum = 0, gDen = 0;
        for (int k = gLo; k <= gHi; ++k) {
            const double p = sc.power[size_t(k)];
            gNum += p * 1200.0 * s88m::log2((k * sr / NG) / F.f0);
            gDen += p;
        }
        F.glide = gDen > 0 ? std::clamp(gNum / gDen, -50.0, 450.0) : 0.0;
        // Full-hit third-octave bands at 4096-point resolution aligned to strike onset.
        const int N = 4096;
        Scratch::Plan& stPlan = getPlan(sc, N, sr);
        double bandP[NBAND] = {};
        const double step = cheap ? 0.042667 : 0.021333;
        const double tEnd = std::min(durS, ta + (cheap ? 0.50 : 1.15));
        int frames = 0;
        for (double t = ta + 0.042667; t <= tEnd; t += step) {
            const long pos = std::clamp(long(t * sr) - N / 2, 0L, std::max(0L, long(len) - N));
            spectrum(x, len, pos, N, sr, sc);
            const int8_t* bi = stPlan.bandIdx.data();
            for (int k = 1; k <= N / 2; ++k) if (bi[k] >= 0) bandP[bi[k]] += sc.power[size_t(k)];
            ++frames;
        }
        if (!frames) return F;
        double bt = 0;
        for (double p : bandP) bt += p;
        double sa = 0, ska = 0;
        for (int i = 0; i < NBAND; ++i) {
            F.band[i] = std::max(-70.0, dB(bandP[i] / (bt + 1e-30)));
            const double aB = std::sqrt(bandP[i]);
            sa += aB; ska += (50.0 * s88m::pow(2.0, i / 3.0)) * aB;
        }
        F.centroid = sa > 0 ? ska / sa : 0;
        // Harmonics on the body window (for completeness / diagnostics; weighted low for drums).
        double nh = -45.0;
        const int maxH = std::max(1, std::min(20, int(10500.0 / F.f0)));
        const int NH = 4096;
        const long mid = std::clamp(long(wStart + wLen / 2) - NH / 2, 0L, std::max(0L, long(len) - NH));
        spectrum(x, len, mid, NH, sr, sc);
        harmonics(sc.power, NH, sr, F.f0, maxH, sc, nh, true);
        double htot = 0;
        for (double v : sc.amp) htot += v;
        F.harm.resize(sc.amp.size());
        for (size_t h = 0; h < sc.amp.size(); ++h) F.harm[h] = std::max(-60.0, dB(sc.amp[h] / (htot + 1e-30)));
        F.nhr = nh;
        // Early attack colour: 4 crisp windows (12, 35, 80, 160 ms) x 12 two-third-octave bands (hears strike hardness & fast modes).
        if (wantEarly) {
            static constexpr double DRUM_T[4] = { 0.012, 0.035, 0.080, 0.160 };
            const int NE = 1024;
            Scratch::Plan& ep = getPlan(sc, NE, sr);
            const int8_t* bi = ep.bandIdx.data();
            double eTot = 0;
            double eGrid[4][NEH] = {};
            for (int i = 0; i < 4; ++i) {
                const long pos = std::clamp(long((ta + DRUM_T[i]) * sr) - NE / 2, 0L, std::max(0L, long(len) - NE));
                spectrum(x, len, pos, NE, sr, sc);
                for (int k = 1; k <= NE / 2; ++k) {
                    if (bi[k] >= 0) { const int h = bi[k] / 2; if (h < NEH) { eGrid[i][h] += sc.power[size_t(k)]; eTot += sc.power[size_t(k)]; } }
                }
            }
            for (int i = 0; i < 4; ++i)
                for (int h = 0; h < NEH; ++h)
                    F.early[i][h] = std::max(-60.0, dB(eGrid[i][h] / (eTot + 1e-30)));
            for (int h = 0; h < NEH; ++h) F.early[4][h] = -60.0;
        }
        F.ok = true;
        return F;
    }
    size_t on = 0;
    while (on < env.size() && env[on] < top - 30) ++on;
    const size_t stOff = size_t(std::lround(0.3 * sr / eh));
    const size_t stTail = size_t(std::lround(0.05 * sr / eh));
    const size_t stMin = size_t(std::lround(0.05 * sr / eh));
    std::vector<double> st;
    for (size_t i = on + stOff; i + stTail < env.size(); ++i) st.push_back(env[i]);
    if (st.size() < stMin) {
        const size_t fb = size_t(std::lround(0.1 * sr / eh));
        for (size_t i = on + fb; i < env.size(); ++i) st.push_back(env[i]);
    }
    if (st.empty()) return F;
    std::nth_element(st.begin(), st.begin() + st.size() / 2, st.end());
    F.level = st[st.size() / 2];
    size_t a = 0;
    while (a < env.size() && env[a] < F.level - 15) ++a;
    const double ta = double(a) * eh / sr + 0.001;
    const double msPerEnv = 1000.0 * eh / sr;
    for (int i = 0; i < NATT; ++i) {
        const long k = long(std::lround(double(a) + (-10.0 + i * 5.0) / msPerEnv)) - e / (2 * eh);
        F.att[i] = std::max(-40.0, (k >= 0 && k < long(env.size()) ? env[size_t(k)] : -200.0) - F.level);
    }
    const int NL = pow2(std::max(cheap ? 4096.0 : 8192.0, (cheap ? 8.0 : 16.0) * sr / f0nom));
    const long midStart = long((ta + 0.3) * sr);
    const long mid = std::max(0L, midStart + (long(len) - midStart) / 2 - NL / 2);
    spectrum(x, len, mid, NL, sr, sc);
    const std::vector<double>& PL = sc.power;
    double bestC = 0, bestS = -1e300;
    const int cStep = cheap ? 4 : 2;
    for (int c = -100; c <= 100; c += cStep) {
        const double f = f0nom * s88m::pow(2.0, c / 1200.0);
        double s = 0;
        for (int h = 1; h <= 8 && h * f < sr / 2 - 100; ++h) {
            const int k = int(std::lround(h * f * NL / sr));
            if (k >= 1 && k < NL / 2) s += s88m::log(std::max({ PL[size_t(k - 1)], PL[size_t(k)], PL[size_t(k + 1)] }) + 1e-20);
        }
        if (s > bestS) { bestS = s; bestC = c; }
    }
    {
        double sw = 0, scC = 0;
        for (int h = 1; h <= 4; ++h) {
            const double f = f0nom * s88m::pow(2.0, bestC / 1200.0) * h;
            if (f >= sr * 0.5 - 100.0) break;
            const int k0 = int(std::lround(f * NL / sr));
            if (k0 < 1 || k0 >= NL / 2) break;
            int pk = k0;
            for (int k = std::max(1, k0 - 3); k <= std::min(NL / 2 - 1, k0 + 3); ++k) if (PL[size_t(k)] > PL[size_t(pk)]) pk = k;
            const double l = s88m::log(PL[size_t(pk - 1)] + 1e-30);
            const double m = s88m::log(PL[size_t(pk)] + 1e-30);
            const double r = s88m::log(PL[size_t(pk + 1)] + 1e-30);
            const double den = l - 2 * m + r;
            const double fk = (pk + (den < 0 ? 0.5 * (l - r) / den : 0)) * sr / NL / h;
            const double w = PL[size_t(pk)];
            sw += w; scC += w * 1200.0 * s88m::log2(fk / f0nom);
        }
        F.cents = sw > 0 ? scC / sw : bestC;
    }
    F.f0 = f0nom * s88m::pow(2.0, F.cents / 1200.0);
    const int maxH = std::max(1, std::min(40, int(10500.0 / F.f0)));
    // The whole note's loudness: how it dies away, or does not.
    // For a sustained recording whose clip includes a note-off release tail while renderOp holds the note,
    // stop tracking fall before the sudden end-of-note release drop so release does not masquerade as decay.
    bool sustained = false;
    {
        const size_t s1 = size_t((ta + 0.30) * sr / eh), s2 = size_t((ta + 0.65) * sr / eh);
        if (s2 < env.size()) {
            double mn = 1e9;
            for (size_t k = s1; k <= s2; ++k) mn = std::min(mn, env[k]);
            sustained = (mn > F.level - 6.0);
        }
    }
    for (int i = 0; i < NLONG; ++i) {
        const double t = ta + 0.05 + i * 0.05;
        if (t * sr + e >= double(len)) break;
        const size_t k = size_t(t * sr / eh);
        if (k >= env.size()) break;
        if (sustained && i >= 6 && env[k] < F.level - 6.0) break;
        F.fall.push_back(std::max(-45.0, env[k] - top));
    }
    // Wide-range check over +-12 semitones to catch slot/register jumps without slow JS YIN.
    if (!cheap) {
        double wb = 0, ws = -1e300;
        for (int semi = -12; semi <= 12; ++semi) {
            const double f = f0nom * s88m::pow(2.0, semi / 12.0);
            if (f < 25.0 || f > sr / 4) continue;
            double s = 0; int cnt = 0;
            for (int h = 1; h <= 6 && h * f < sr / 2 - 100; ++h) {
                const int k = int(std::lround(h * f * NL / sr));
                if (k >= 1 && k < NL / 2) { s += s88m::log(std::max({ PL[size_t(k - 1)], PL[size_t(k)], PL[size_t(k + 1)] }) + 1e-20); ++cnt; }
            }
            if (cnt) s /= cnt;
            if (s > ws) { ws = s; wb = semi * 100.0; }
        }
        F.wideCents = std::fabs(wb) < 50.0 ? F.cents : wb;
    } else {
        F.wideCents = F.cents;
    }
    int N = std::max(2048, pow2((cheap ? 8.0 : 10.0) * sr / F.f0));
    while (N > 2048 && size_t(N) > len) N >>= 1;
    Scratch::Plan& stPlan = getPlan(sc, N, sr);
    std::vector<std::vector<double>> hs;
    std::vector<double> nhrs;
    double bandP[NBAND] = {};
    const double tEnd = (double(len) - N * 0.5) / sr;
    const double tBeg = ta + 0.3;
    if (cheap) {
        const int nf = 4;
        const double span = std::max(0.0, tEnd - tBeg);
        for (int fi = 0; fi < nf; ++fi) {
            const double t = tBeg + (nf > 1 ? span * fi / (nf - 1) : 0.0);
            if (t * sr + N / 2 >= double(len)) break;
            spectrum(x, len, long(t * sr) - N / 2, N, sr, sc);
            double nh = -45.0;
            harmonics(sc.power, N, sr, F.f0, maxH, sc, nh, true);
            hs.push_back(sc.amp); nhrs.push_back(nh);
            const int8_t* bi = stPlan.bandIdx.data();
            for (int k = 1; k <= N / 2; ++k) if (bi[k] >= 0) bandP[bi[k]] += sc.power[size_t(k)];
        }
    } else {
        for (double t = tBeg; t * sr + N / 2 < double(len) && hs.size() < 25; t += 0.04) {
            spectrum(x, len, long(t * sr) - N / 2, N, sr, sc);
            double nh = -45.0;
            harmonics(sc.power, N, sr, F.f0, maxH, sc, nh, true);
            hs.push_back(sc.amp); nhrs.push_back(nh);
            const int8_t* bi = stPlan.bandIdx.data();
            for (int k = 1; k <= N / 2; ++k) if (bi[k] >= 0) bandP[bi[k]] += sc.power[size_t(k)];
        }
    }
    if (hs.empty()) {
        // fallback when cheap duration is slightly shorter than ta + 0.3 + N/2: take one centered late frame
        const long pos = std::max(0L, long(len) - N);
        if (pos + N <= long(len)) {
            spectrum(x, len, pos, N, sr, sc);
            double nh = -45.0;
            harmonics(sc.power, N, sr, F.f0, maxH, sc, nh, true);
            hs.push_back(sc.amp); nhrs.push_back(nh);
            const int8_t* bi = stPlan.bandIdx.data();
            for (int k = 1; k <= N / 2; ++k) if (bi[k] >= 0) bandP[bi[k]] += sc.power[size_t(k)];
        } else return F;
    }
    size_t H = hs[0].size();
    for (auto& h : hs) H = std::min(H, h.size());
    std::vector<double> med(H), col(hs.size());
    double tot = 0;
    for (size_t h = 0; h < H; ++h) {
        for (size_t f = 0; f < hs.size(); ++f) col[f] = hs[f][h];
        std::nth_element(col.begin(), col.begin() + col.size() / 2, col.end());
        med[h] = col[col.size() / 2];
        tot += med[h];
    }
    F.harm.resize(H);
    double sa = 0, ska = 0;
    for (size_t h = 0; h < H; ++h) {
        F.harm[h] = std::max(-60.0, dB(med[h] / (tot + 1e-30)));
        const double aH = std::sqrt(med[h]);
        sa += aH; ska += (h + 1) * aH;
    }
    F.centroid = sa > 0 ? ska / sa * F.f0 : 0;
    std::nth_element(nhrs.begin(), nhrs.begin() + nhrs.size() / 2, nhrs.end());
    F.nhr = nhrs[nhrs.size() / 2];
    double bt = 0;
    for (double p : bandP) bt += p;
    for (int i = 0; i < NBAND; ++i) F.band[i] = std::max(-70.0, dB(bandP[i] / (bt + 1e-30)));

    if (wantEarly) {
        const int NE = std::max(512, pow2(3.0 * sr / F.f0));
        if (cheap) {
            for (int idx = 0; idx < 3; ++idx) {
                const int i = CHEAP_EARLY_IDX[idx];
                spectrum(x, len, long((ta + EARLY_T[i]) * sr) - NE / 2, NE, sr, sc);
                double nh = 0;
                harmonics(sc.power, NE, sr, F.f0, NEH, sc, nh, false);
                for (int h = 0; h < NEH; ++h) F.early[i][h] = h < int(sc.amp.size()) ? std::max(-60.0, dB(sc.amp[size_t(h)] / (tot + 1e-30))) : -60.0;
            }
        } else {
            for (int i = 0; i < NEARLY; ++i) {
                spectrum(x, len, long((ta + EARLY_T[i]) * sr) - NE / 2, NE, sr, sc);
                double nh = 0;
                harmonics(sc.power, NE, sr, F.f0, NEH, sc, nh, false);
                for (int h = 0; h < NEH; ++h) F.early[i][h] = h < int(sc.amp.size()) ? std::max(-60.0, dB(sc.amp[size_t(h)] / (tot + 1e-30))) : -60.0;
            }
        }
    }
    F.ok = true;
    return F;
}

// ---- model renderer ----------------------------------------------------------------------------------------------
namespace {
// An operator's settings by the names a song gives them.
struct Dial { const char* name; float Op::* at; };
constexpr Dial DIALS[] = { { "op.pos", &Op::pos }, { "op.posY", &Op::posY }, { "op.posZ", &Op::posZ }, { "op.damp", &Op::damp },
    { "op.snap", &Op::snap }, { "op.cons", &Op::cons }, { "op.breath", &Op::breath }, { "op.dens", &Op::dens },
    { "op.detune", &Op::detune }, { "op.sub", &Op::sub }, { "op.vel", &Op::vel }, { "op.level", &Op::level },
    { "op.fine", &Op::fine } };
constexpr int CTL = 16; // (the engine's control rate, EngineImpl.h)
double cutHz(double cut) { return 20 * s88m::pow(2.0, cut / 127 * 9.8); } // (Synth.cpp's CUTOFF)

// Match Engine::start -> kindStart (Synth.cpp:623) first-note rnd(0) from seeds[0]=0x1234567u
// (v.rnd + LFO1/2 lfoHold + op0 drift + op0 ph[0..7] + kindStart = 13 xorshift32 draws).
inline uint32_t engineFirstVoiceSeed() {
    uint32_t s = 0x1234567u;
    for (int i = 0; i < 13; ++i) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; }
    return s;
}
inline bool usesEngineSeed(int type, int wave) {
    return (type == OP_PHYS && wave == 45)
        || (type == OP_BRASS && wave == 5)
        || (type == OP_WIND && (wave == 17 || wave == 19 || wave == 20));
}

// Any model of Kinds.h as the engine plays it for a preset of one operator: its settings, its envelope and VEL (where the
// model has no loudness of its own), then the patch's two filters, a TILT and a PEAK, which carry the recording's colour.
void renderOp(const Job& j, const Note& n, const ParamList& P, Scratch& sc, std::vector<float>& y) {
    const double sr = j.sr;
    Op o;
    applyTypeDefaults(o, j.type);
    o.wave = n.model;
    float player = 0, handling = 0;
    double velShift = 0;
    double tilt = 64, pivot = 64, peak = 64, at = 80, wide = 20;
    for (const auto& [k, v] : P) {
        for (const Dial& d : DIALS) if (k == d.name) o.*d.at = float(v);
        if (k == "op.ratio") o.ratio = int(std::lround(v));
        else if (k == "op.coarse") o.coarse = int(std::lround(v));
        else if (k == "env.a") o.env.a = float(v);
        else if (k == "env.d") o.env.d = float(v);
        else if (k == "env.s") o.env.s = float(v);
        else if (k == "env.r") o.env.r = float(v);
        else if (k == "play.player") player = float(v) * .01f;
        else if (k == "play.handling") handling = float(v) * .02f;
        else if (k == "play.vel") velShift = v;
        else if (k == "tone.tilt") tilt = v;
        else if (k == "tone.pivot") pivot = v;
        else if (k == "tone.peak") peak = v;
        else if (k == "tone.at") at = v;
        else if (k == "tone.wide") wide = v;
    }
    kind::Ctl c;
    float lanes[LD_COUNT];
    std::fill(lanes, lanes + LD_COUNT, -1.f);
    c.op = &o; c.wave = n.model; c.sr = sr; c.note = n.key; c.lanes = lanes;
    const double rawVel = gval(n, P, "vel", 100);
    c.vel = velShift == 0 ? float(rawVel / 127.0) : float(std::clamp((rawVel + velShift) / 127.0, 0.02, 1.0));
    c.key = c.hz = 440.0 * s88m::pow(2.0, (n.key - 69) / 12.0);
    if (o.ratio != 3) c.hz *= RATIOS[std::clamp(o.ratio, 0, int(std::size(RATIOS)) - 1)];
    if (o.coarse != 0 || o.fine != 0) c.hz *= s88m::pow(2.0, (double(o.coarse) * 100.0 + double(o.fine)) / 1200.0);
    c.seed = usesEngineSeed(j.type, n.model) ? engineFirstVoiceSeed() : 12345u;
    c.pos = kind::clip(o.pos / 127, 0, 1);
    c.posY = kind::clip(o.posY / 127, 0, 1);
    c.posZ = kind::clip(o.posZ / 127, 0, 1);
    // Match Engine::articulate (KindVoice.cpp): PHYS waves past PHYS_MELODICA (AGOGO, TAIKO, TOM) leave c.damping at 0.
    const bool physDamp = j.type != OP_PHYS || ((n.model >= 9 && n.model <= kind::PHYS_MELODICA && n.model != 24) || kind::bowedOf(n.model) >= 0 || kind::freeReed(n.model));
    c.damping = physDamp ? kind::clip(o.damp / 100, 0, 1) : 0.f;
    const bool own = kind::ownsEnvelope(j.type);
    const float gain = own ? o.level / 100 : o.level / 100 * (1 - o.vel / 100 * (1 - c.vel));
    const double hold = gval(n, P, "hold", 1e9);
    std::memset(sc.voiceBuf, 0, sizeof sc.voiceBuf);
    sc.voiceSt = kind::State();
    kind::noteOn(sc.voiceSt, sc.voiceBuf, c);
    isd::XFilter lean, bump;
    const bool leans = tilt != 64, bumps = peak != 64;
    if (leans) { lean.set(isd::FILTER_TILT, std::min(cutHz(pivot), sr * .45), 0, tilt / 127, sr, 0); }
    if (bumps) { bump.set(isd::FILTER_PEAK, std::min(cutHz(at), sr * .45), wide / 127, peak / 127, sr, 0); }
    // A bowed string's whole voice goes into its body (Engine::renderWood), which hangs on after it.
    const int box = j.type == OP_PHYS && n.model >= 9 && n.model <= 12 ? n.model - 9 : -1;
#ifndef S88_FIT_DRUMS
    if (box >= 0) {
        if (sc.woodRate != sr) { for (auto& w : sc.woods) w.reset(); sc.woodRate = sr; }
        if (!sc.woods[box]) { sc.woods[box] = std::make_unique<wood::Voicing>(); wood::make(*sc.woods[box], box, sr); }
        sc.body.rest();
        sc.body.model = box;
    }
#endif
    // The hand that holds the bow is never still (KindVoice.cpp, perform): it is part of what a violin sounds like.
    const double hz = c.hz;
    const auto hand = [&](int at) {
        if (box < 0 || player <= 0) return;
        // Each measured note starts on its own, without a slur or a score.
        const auto h = bow::hold(box, kind::bowedLike(box), n.key, c.vel, c.seed,
                                 at / sr, float(at / sr), player, c.sings, 0.f);
        c.player = player; c.handling = player * handling;
        c.bowMotion = h.speed; c.hz = hz * h.pitch;
    };
    float env = 0, was = own ? gain : 0;
    bool rising = true;
    const int N = int(y.size());
    for (int i = 0; i < N; i += CTL) {
        const int m = std::min(CTL, N - i);
        c.held = i / sr < hold;
        c.n = CTL;
        c.now = uint64_t(i);
        hand(i);
        if (!own) { // (envStep, Synth.cpp)
            if (!c.held) env -= env * float(1 - s88m::exp(-4.6 * CTL / std::max(1.0, o.env.r * sr / 1000)));
            else if (rising) { env += float(CTL / std::max(1.0, o.env.a * sr / 1000)); if (env >= 1) { env = 1; rising = false; } }
            else env += (o.env.s / 100 - env) * float(1 - s88m::exp(-4.6 * CTL / std::max(1.0, o.env.d * sr / 1000)));
        }
        c.env = own ? 1.f : env;
        kind::control(sc.voiceSt, sc.voiceBuf, c);
        const float to = own ? gain : gain * env;
        if (i == 0 && j.drum) was = to; // match Synth.cpp:1820 ("A note's first block is there at once")
        for (int k = 0; k < m; ++k) {
            float v = kind::tickCopy(sc.voiceSt, sc.voiceBuf, 0, 0);
            if (!std::isfinite(v)) v = 0;
            v *= was + (to - was) * float(k + 1) / CTL;
            if (leans) { lean.step(); v = lean.run(0, v); }
            if (bumps) { bump.step(); v = bump.run(0, v); }
            y[size_t(i + k)] = v;
        }
        was = to;
#ifndef S88_FIT_DRUMS
        if (box >= 0) {
            float l[CTL] = {}, r[CTL] = {}, x[CTL] = {};
            std::copy_n(&y[size_t(i)], m, x);
            const unsigned busy = c.held ? 1u << int((strings::Body::notch(box + 1, n.key) + 1) * 1.5f + .5f) : 0;
            sc.body.run(*sc.woods[box], x, l, r, m, o.dens / 50, o.breath * o.breath / 2500, busy, sr);
            for (int k = 0; k < m; ++k) y[size_t(i + k)] = .5f * (l[k] + r[k]);
        }
#endif
    }
    // Match Engine's track 5 Hz DC blocker (Engine.cpp) and master 120 Hz mono-bass allpass (Master.cpp) for drums and phase-sensitive attacks.
    if (j.drum || j.w.count("phase")) {
        const float R = 1.f - float(2.0 * PI * 5.0 / sr);
        float dx1 = 0, dy1 = 0;
        const double w0 = 2.0 * PI * 120.0 / sr, al = s88m::sin(w0) / (2.0 * 0.70710678), a0 = 1.0 + al;
        const double b0 = (1.0 - al) / a0, b1 = -2.0 * s88m::cos(w0) / a0, b2 = (1.0 + al) / a0;
        double s1 = 0, s2 = 0;
        for (int i = 0; i < N; ++i) {
            const float x = y[size_t(i)];
            dy1 = x - dx1 + R * dy1;
            dx1 = x;
            const double v = dy1, out = b0 * v + s1;
            s1 = b1 * v - b1 * out + s2;
            s2 = b2 * v - b0 * out;
            y[size_t(i)] = float(out);
        }
    }
}
} // namespace

void renderModel(const Job& j, size_t noteIdx, const ParamList& P, Scratch& sc, std::vector<float>& y, double maxDur) {
    fitp::ptr = P.data();
    fitp::count = P.size();
    ++fitp::gen;
    const Note& n = j.notes[noteIdx];
    const double sr = j.sr;
    const double dur = (maxDur > 0 && maxDur < n.dur) ? maxDur : n.dur;
    const int N = int(dur * sr);
    y.assign(size_t(N), 0.f);
    const auto op = [&](const char* k, double d) { const auto f = n.op.find(k); return f == n.op.end() ? d : f->second; };
    const double hold = gval(n, P, "hold", n.dur);
    if (j.kind == "op") return renderOp(j, n, P, sc, y);
    if (j.kind == "synth") {
        double tilt = -9.0, nz = -30.0, atk = 30.0, br = 3.0;
        for (const auto& [k, v] : P) {
            if (k == "synth.tilt") tilt = v;
            else if (k == "synth.noise") nz = v;
            else if (k == "synth.attack") atk = v;
            else if (k == "synth.bright") br = v;
        }
        const double breath = gval(n, P, "breath", 100) / 127.0;
        const double f0 = 440.0 * s88m::pow(2.0, (n.key - 69) / 12.0);
        const int H = std::max(1, int(10000.0 / f0));
        std::vector<double> amp(static_cast<size_t>(H));
        double pw = 0;
        for (int h = 0; h < H; ++h) {
            amp[size_t(h)] = s88m::pow(10.0, (tilt + br * (breath - 1.0)) * s88m::log2(h + 1.0) / 20.0);
            pw += amp[size_t(h)] * amp[size_t(h)] * 0.5;
        }
        const double nAmp = std::sqrt(pw * s88m::pow(10.0, nz / 10.0));
        uint32_t s = 12345u + uint32_t(n.key);
        for (int i = 0; i < N; ++i) {
            const double t = i / sr, ea = t * 1000 < atk ? 0.5 - 0.5 * s88m::cos(M_PI * t * 1000 / atk) : 1.0;
            double v = 0;
            for (int h = 0; h < H; ++h) v += amp[size_t(h)] * s88m::sin(TWO_PI * f0 * (h + 1) * t + 0.7 * h * h);
            s ^= s << 13; s ^= s >> 17; s ^= s << 5;
            v += nAmp * std::sqrt(3.0) * (double(s >> 8) / double(1 << 24) * 2.0 - 1.0);
            y[size_t(i)] = float(0.05 * breath * ea * v);
        }
        return;
    }
    Op o;
    o.type = j.kind == "wind" ? OP_WIND : j.kind == "phys" ? OP_PHYS : OP_BRASS; // (the free reeds are PHYS 13 to 15)
    const int wave = n.wave >= 0 ? n.wave : n.model;
    o.wave = wave;
    o.pos = float(op("pos", 90)); o.posY = float(op("posY", 64)); o.posZ = float(op("posZ", 0));
    o.damp = float(op("damp", 50)); o.snap = float(op("snap", 0));
    o.cons = float(gval(n, P, "tongue", op("cons", 60)));
    o.breath = float(gval(n, P, "noise", op("breath", 0)));
    double atkX = gval(n, P, "attackx", 1);
    for (const auto& [k, v] : P) if (k == "play.attackx") atkX = v;
    o.env = Env(float(std::clamp(gval(n, P, "attack", op("a", 30)) * atkX, 1.0, 400.0)), float(op("d", 400)), float(op("s", 100)), float(op("r", 120)));
    kind::Ctl c;
    c.op = &o; c.wave = wave; c.sr = sr; c.note = n.key;
    c.vel = float(gval(n, P, "vel", 100) / 127.0);
    c.hz = 440.0 * s88m::pow(2.0, (n.key - 69) / 12.0);
    c.seed = usesEngineSeed(j.type, n.model) ? engineFirstVoiceSeed() : 12345u;
    const auto set = [&](double t) {
        c.pos = kind::clip(float(gval(n, P, "breath", o.pos, t)) / 127.0f, 0.f, 1.f);
        c.posY = kind::clip(float(gval(n, P, "lip", o.posY)) / 127.0f, 0.f, 1.f);
        c.posZ = kind::clip(o.posZ / 127.0f, 0.f, 1.f);
        c.held = t < hold;
    };
    std::memset(sc.voiceBuf, 0, sizeof sc.voiceBuf);
    sc.voiceSt = kind::State();
    set(0);
    kind::noteOn(sc.voiceSt, sc.voiceBuf, c);
    for (int i = 0; i < N; i += 32) {
        set(i / sr);
        c.n = 32;
        kind::control(sc.voiceSt, sc.voiceBuf, c);
        for (int k = 0; k < 32 && i + k < N; ++k) {
            const float v = kind::tickCopy(sc.voiceSt, sc.voiceBuf, 0, 0);
            y[size_t(i + k)] = std::isfinite(v) ? v : 0.f;
        }
    }
}

// ---- objective ---------------------------------------------------------------------------------------------------
Parts compare(const Job& j, const Note& nt, const Feat& r, const Feat& m, bool cheap) {
    Parts p;
    p.evaluated = true;
    if (!m.ok || !r.ok) { p.total = 60; return p; }
    p.ok = true;
    const size_t H = std::min(r.harm.size(), m.harm.size());
    double s = 0;
    for (size_t h = 0; h < H; ++h) s += std::min(30.0, std::fabs(r.harm[h] - m.harm[h]));
    p.H = H ? s / H : 30;
    s = 0;
    int n = 0;
    if (nt.wT > 0) {
        if (j.drum) {
            for (int i = 0; i < 4; ++i)
                for (int h = 0; h < NEH; ++h) {
                    if (r.early[i][h] <= -60 && m.early[i][h] <= -60) continue;
                    s += std::min(30.0, std::fabs(r.early[i][h] - m.early[i][h])); ++n;
                }
        } else if (cheap) {
            for (int idx = 0; idx < 3; ++idx) {
                const int i = CHEAP_EARLY_IDX[idx];
                for (int h = 0; h < NEH; ++h) {
                    if (r.early[i][h] <= -60 && m.early[i][h] <= -60) continue;
                    s += std::min(30.0, std::fabs(r.early[i][h] - m.early[i][h])); ++n;
                }
            }
        } else {
            for (int i = 0; i < NEARLY; ++i)
                for (int h = 0; h < NEH; ++h) {
                    if (r.early[i][h] <= -60 && m.early[i][h] <= -60) continue;
                    s += std::min(30.0, std::fabs(r.early[i][h] - m.early[i][h])); ++n;
                }
        }
    }
    p.T = n ? s / n : 0;
    s = 0;
    for (int i = 0; i < NATT; ++i) s += std::fabs(r.att[i] - m.att[i]);
    p.A = s / NATT;
    p.N = std::fabs(std::max(-45.0, r.nhr) - std::max(-45.0, m.nhr));
    s = 0; n = 0;
    for (int i = 0; i < NBAND; ++i) {
        if (r.band[i] <= -60 && m.band[i] <= -60) continue;
        s += std::min(30.0, std::fabs(r.band[i] - m.band[i])); ++n;
    }
    p.B = n ? s / n : 0;
    p.cents = m.cents; p.level = m.level; p.centroid = m.centroid; p.nhr = m.nhr;
    p.dCents = m.cents - (std::isfinite(r.cents) ? r.cents : 0);
    if (j.drum) p.C = (std::max(0.0, std::fabs(p.dCents) - j.cDead) * 2.0 + std::max(0.0, std::fabs(m.glide - r.glide) - 6.0) * 0.5) / 10.0;
    if (nt.wD > 0) {
        s = 0;
        // Compare over all reference fall points (clamping m.fall at its end) so a slower attack
        // cannot shrink m.fall.size() to skip tail samples of r.fall.
        const size_t nd = m.fall.empty() ? 0 : r.fall.size();
        for (size_t i = 0; i < nd; ++i) s += std::fabs(r.fall[i] - m.fall[std::min(i, m.fall.size() - 1)]);
        p.D = nd ? s / nd : 0;
    }
    p.total = nt.wH * p.H + nt.wT * p.T + nt.wA * p.A + nt.wN * p.N + nt.wB * p.B + nt.wD * p.D;
    return p;
}

Parts scoreNote(const Job& j, const Note& n, const Feat& m, bool cheap) {
    if (std::isnan(n.must)) return compare(j, n, n.ref, m, cheap);
    Parts p;
    p.evaluated = true;
    p.level = m.ok ? m.level : -300;
    p.total = 10.0 * std::min(20.0, std::max(0.0, n.must + 1 - p.level));
    p.cents = m.ok ? m.cents : 1e3;
    p.nhr = m.ok ? m.nhr : 0;
    p.centroid = m.ok ? m.centroid : 0;
    if (!m.ok || std::fabs(m.cents) > 40 || m.nhr > -10) p.total += 50;
    return p;
}

void finish(const Job& j, Score& S, const std::vector<uint8_t>* mask) {
    std::map<int, std::vector<double>> diff, dc;
    for (size_t i = 0; i < j.notes.size(); ++i) {
        if (mask && !(*mask)[i]) continue;
        if (S.parts[i].ok) {
            if (j.notes[i].wL > 0) diff[j.notes[i].model].push_back(S.parts[i].level - j.notes[i].ref.level);
            dc[j.notes[i].model].push_back(S.parts[i].dCents);
        }
    }
    std::map<int, double> off, offC;
    const auto med = [](std::vector<double> v) { std::nth_element(v.begin(), v.begin() + v.size() / 2, v.end()); return v[v.size() / 2]; };
    for (auto& [m, d] : diff) off[m] = med(d);
    for (auto& [m, d] : dc) offC[m] = med(d);
    const double wC = j.w.count("C") ? j.w.at("C") : 1.0;
    double sf = 0, wf = 0, sh = 0, wh = 0, pen = 0;
    for (size_t i = 0; i < j.notes.size(); ++i) {
        if (mask && !(*mask)[i]) continue;
        Parts& p = S.parts[i];
        const Note& nt = j.notes[i];
        if (p.ok) {
            p.L = std::min(20.0, std::fabs(p.level - nt.ref.level - off[nt.model]));
            if (!j.drum) p.C = std::max(0.0, std::fabs(p.dCents - offC[nt.model]) - j.cDead) / 5.0;
            p.total += nt.wL * p.L + wC * p.C;
        }
        const double w = nt.weight;
        if (nt.isMust) {
            pen += p.total;
            if (nt.brighterThan >= 0 && size_t(nt.brighterThan) < j.notes.size()) {
                const double lo = S.parts[size_t(nt.brighterThan)].centroid;
                const double r = lo > 0 ? p.centroid / lo : 0;
                pen += 100.0 * std::max(0.0, nt.ratio * 1.05 - r);
            }
            continue;
        }
        if (nt.isHeld) { sh += w * p.total; wh += w; } else { sf += w * p.total; wf += w; }
    }
    S.fit = wf > 0 ? sf / wf : 0;
    S.must = pen;
    S.held = wh > 0 ? sh / wh : 0;
}

// Align the attacks by cross-correlation. The first few cycles carry
// information about the tongue and the opening that steady bands lose.
constexpr double attackSeconds = .11, alignSeconds = .02;
void attackSpectrum(const float* x, size_t len, double sr, Scratch& sc, std::vector<double>& out) {
    const int N = pow2((attackSeconds + 2 * alignSeconds) * sr);
    out.assign(size_t(N), 0.);
    double sum = 0;
    for (int i = 0; i < int(attackSeconds * sr) && size_t(i) < len; ++i) {
        const double v = x[i];
        out[size_t(i)] = v;
        sum += v * v;
    }
    rfft_forward(getPlan(sc, N, sr).rfft, out.data(), 1 / std::sqrt(sum + 1e-30));
}

static double phaseError(const Note& n, double sr, Scratch& sc) {
    const auto& r = n.onset;
    auto& m = sc.fftBuf;
    const size_t N = r.size();
    const int span = int(attackSeconds * sr), margin = int(alignSeconds * sr);
    m.assign(N, 0.);
    std::copy_n(sc.audio.begin(), std::min(sc.audio.size(), size_t(span + margin)), m.begin());
    rfft_forward(getPlan(sc, int(N), sr).rfft, m.data(), 1.);
    m[0] *= r[0];
    for (size_t i = 1; i + 1 < N; i += 2) {
        const double a = m[i], b = m[i + 1];
        m[i] = a * r[i] + b * r[i + 1];
        m[i + 1] = b * r[i] - a * r[i + 1];
    }
    m.back() *= r.back();
    rfft_backward(getPlan(sc, int(N), sr).rfft, m.data(), 1. / N);
    const auto power = [&](int i) {
        const double x = size_t(i) < sc.audio.size() ? sc.audio[size_t(i)] : 0.;
        return x * x;
    };
    double energy = 0, peak = 0;
    for (int i = 0; i < span - margin; ++i) energy += power(i);
    for (int d = -margin; d <= margin; ++d) {
        const double corr = m[d < 0 ? N + d : size_t(d)];
        peak = std::max(peak, corr / std::sqrt(std::max(0., energy) + 1e-30));
        energy += power(d + span) - power(d);
    }
    return .12 * s88m::log(1. + 100. * std::max(0., 1. - peak * peak));
}

Parts evalNote(const Job& j, const Vals& v, size_t noteIdx, Scratch& sc, bool cheap, Feat* outFeat) {
    const Note& n = j.notes[noteIdx];
    paramsFor(j, v, noteIdx, sc.params);
    // Cheap screening renders enough for attack + steady spectrum (about 0.58 s instead of 1.5 s).
    const double cheapDur = j.drum ? std::min(n.dur, 0.55)
        : std::isnan(n.must)
        ? std::max(0.58, 0.34 + std::max(2048, pow2(8.0 * j.sr / n.f0)) / j.sr)
        : std::max(0.55, 0.32 + std::max(2048, pow2(8.0 * j.sr / n.f0)) / j.sr);
    renderModel(j, noteIdx, sc.params, sc, sc.audio, cheap ? cheapDur : 0.0);
    const bool wantEarly = n.wT > 0 && std::isnan(n.must);
    Feat F = features(sc.audio.data(), sc.audio.size(), j.sr, n.f0, sc, cheap, wantEarly, j.drum);
    if (outFeat) *outFeat = F;
    Parts p = scoreNote(j, n, F, cheap);
    if (p.ok && !n.onset.empty()) {
        const double loss = j.w.at("phase") * phaseError(n, j.sr, sc);
        p.total += loss;
        // Keep the attack contribution in the browser’s held-out distance too.
        if (n.wT > 0) p.T += loss / n.wT;
    }
    return p;
}

Score scoreOne(const Job& j, const Vals& v, Scratch& sc, const std::vector<uint8_t>* mask, bool cheap) {
    Score S;
    S.parts.resize(j.notes.size());
    for (size_t i = 0; i < j.notes.size(); ++i) {
        if (mask && !(*mask)[i]) continue;
        S.parts[i] = evalNote(j, v, i, sc, cheap);
    }
    finish(j, S, mask);
    return S;
}

// ---- steppable CMA-ES --------------------------------------------------------------------------------------------
double Rng::u() { s ^= s << 13; s ^= s >> 7; s ^= s << 17; return double(s >> 11) / double(1ull << 53); }
double Rng::g() { const double a = u(), b = u(); return std::sqrt(-2.0 * s88m::log(a + 1e-300)) * s88m::cos(TWO_PI * b); }
double toPhys(const Dim& d, double u) { u = std::clamp(u, 0.0, 1.0); return d.log ? d.lo * s88m::pow(d.hi / d.lo, u) : d.lo + (d.hi - d.lo) * u; }
double toUnit(const Dim& d, double v) { return std::clamp(d.log ? s88m::log(v / d.lo) / s88m::log(d.hi / d.lo) : (v - d.lo) / (d.hi - d.lo), 0.0, 1.0); }

Vals CmaSession::decode(const std::vector<double>& u) const {
    Vals v(static_cast<size_t>(n));
    for (int i = 0; i < n; ++i) v[size_t(i)] = toPhys(job->dims[size_t(i)], u[size_t(i)]);
    return v;
}
double CmaSession::penalty(const std::vector<double>& u) const {
    double p = 0;
    for (double v : u) p += v < 0 ? v * v : v > 1 ? (v - 1) * (v - 1) : 0;
    // (job "pull": what moving away from the start costs, so a few notes cannot drag a setting to its end for a trifle)
    double far = 0;
    for (size_t i = 0; i < u.size(); ++i) far += (u[i] - start[i]) * (u[i] - start[i]);
    return 20.0 * p + job->pull * far;
}

void CmaSession::refreshMasks(const Score& fullRef) {
    const size_t N = job->notes.size();
    fullFitMask.assign(N, 0);
    cheapMask.assign(N, 0);
    std::vector<std::pair<double, size_t>> fitNotes;
    for (size_t i = 0; i < N; ++i) {
        if (job->notes[i].isMust) {
            fullFitMask[i] = 1;
            // Skip must notes in cheap screening when they already pass cleanly with >= 6 dB margin (always checked on full eval).
            const bool hasDep = job->notes[i].brighterThan >= 0;
            bool easyPass = false;
            if (job->fast && !hasDep && i < fullRef.parts.size() && fullRef.parts[i].evaluated) {
                const Parts& p = fullRef.parts[i];
                easyPass = (p.total == 0.0 && p.level >= job->notes[i].must + 6.0 && std::fabs(p.cents) < 25.0 && p.nhr < -15.0);
            }
            if (!easyPass) cheapMask[i] = 1;
            if (hasDep && size_t(job->notes[i].brighterThan) < N) cheapMask[size_t(job->notes[i].brighterThan)] = 1;
        } else if (job->notes[i].isFit) {
            fullFitMask[i] = 1;
            const double loss = i < fullRef.parts.size() ? fullRef.parts[i].total : 1e9;
            fitNotes.push_back({ loss, i });
        }
    }
    if (!job->fast || fitNotes.size() <= 10) {
        for (const auto& [loss, idx] : fitNotes) cheapMask[idx] = 1;
        return;
    }
    // Keep the worst ~55% of fit notes + notes above threshold, skipping notes already well-fitted.
    std::sort(fitNotes.begin(), fitNotes.end(), [](const auto& a, const auto& b) { return a.first > b.first || (a.first == b.first && a.second < b.second); });
    const size_t keep = std::max<size_t>(8, (fitNotes.size() * 55 + 99) / 100);
    const double med = fitNotes[fitNotes.size() / 2].first;
    const double goodThresh = std::min(med * 0.70, 15.0);
    for (size_t r = 0; r < fitNotes.size(); ++r) {
        if (r < keep || fitNotes[r].first >= goodThresh) cheapMask[fitNotes[r].second] = 1;
    }
    std::map<int, int> cnt;
    for (size_t i = 0; i < N; ++i) if (cheapMask[i] && job->notes[i].isFit) ++cnt[job->notes[i].model];
    for (const auto& [loss, idx] : fitNotes) {
        const int m = job->notes[idx].model;
        if (!cheapMask[idx] && cnt[m] < 2) { cheapMask[idx] = 1; ++cnt[m]; }
    }
}

void CmaSession::init(const Job& j, const Score& s0) {
    job = &j;
    polishCentre.clear();
    polishIndex = 0;
    n = int(j.dims.size());
    x0.resize(size_t(n));
    start.resize(size_t(n));
    for (int i = 0; i < n; ++i) {
        x0[size_t(i)] = j.dims[size_t(i)].x0;
        start[size_t(i)] = toUnit(j.dims[size_t(i)], x0[size_t(i)]);
    }
    best = start;
    bestCost = s0.fit + s0.must;
    bestScore = s0;
    evals = 1; cheapEvals = 0; fullEvals = 1; runs = 0; totalGens = 0;
    rng = Rng { 0x9E3779B97F4A7C15ull ^ uint64_t(j.seed) * 7919 };
    lambda0 = std::max(4 + int(3 * s88m::log(double(std::max(1, n)))), std::min(j.threads, 16));
    large = 0; spentLarge = 0; spentSmall = 0; staleRestarts = 0;
    beforeRestartBest = bestCost;
    finished = (n == 0);
    refreshMasks(s0);
    if (!finished) startRun(start, j.sigma0, lambda0, j.gens);
}

void CmaSession::startRun(const std::vector<double>& m, double sig, int lam, int g) {
    mean = m; sigma = sig; sigmaInit = sig; lambda = lam; maxGens = g;
    mu = lambda / 2;
    wts.resize(size_t(mu));
    double wsum = 0, w2 = 0;
    for (int i = 0; i < mu; ++i) { wts[size_t(i)] = s88m::log(mu + 0.5) - s88m::log(i + 1.0); wsum += wts[size_t(i)]; }
    for (double& w : wts) { w /= wsum; w2 += w * w; }
    mueff = 1.0 / w2;
    cc = (4.0 + mueff / n) / (n + 4.0 + 2.0 * mueff / n);
    cs = (mueff + 2.0) / (n + mueff + 5.0);
    c1 = 2.0 / ((n + 1.3) * (n + 1.3) + mueff);
    cmu = std::min(1.0 - c1, 2.0 * (mueff - 2.0 + 1.0 / mueff) / ((n + 2.0) * (n + 2.0) + mueff));
    damps = 1.0 + 2.0 * std::max(0.0, std::sqrt((mueff - 1.0) / (n + 1.0)) - 1.0) + cs;
    chiN = std::sqrt(double(n)) * (1.0 - 1.0 / (4.0 * n) + 1.0 / (21.0 * n * n));
    pc.assign(size_t(n), 0); ps.assign(size_t(n), 0);
    C.assign(size_t(n * n), 0); B.assign(size_t(n * n), 0); D.assign(size_t(n), 1);
    for (int i = 0; i < n; ++i) { C[size_t(i * n + i)] = 1; B[size_t(i * n + i)] = 1; }
    runBest = 1e300;
    beforeRestartBest = bestCost;
    gen = 0; since = 0; activeRun = true;
    ++runs;
}

bool CmaSession::polishing() const {
    return job->w.count("phase") && job->type == OP_WIND && job->maxEvals >= 1000 && evals >= .75 * job->maxEvals;
}

const std::vector<Vals>& CmaSession::askCheap() {
    X.assign(size_t(lambda), std::vector<double>(size_t(n), 0.0));
    Z.assign(size_t(lambda), std::vector<double>(size_t(n), 0.0));
    V.clear(); V.reserve(size_t(lambda));
    for (int k = 0; k < lambda; ++k) {
        std::vector<double> z(size_t(n), 0.0), y(size_t(n), 0.0);
        for (int i = 0; i < n; ++i) z[size_t(i)] = rng.g();
        for (int i = 0; i < n; ++i)
            for (int q = 0; q < n; ++q) y[size_t(i)] += B[size_t(i * n + q)] * D[size_t(q)] * z[size_t(q)];
        for (int i = 0; i < n; ++i) X[size_t(k)][size_t(i)] = mean[size_t(i)] + sigma * y[size_t(i)];
        // Use the end of a phase-sensitive fit to check nearby panel settings.
        // The same continuous control changes can land on either side of a
        // register break, so try the dial steps around the best as a group.
        if (polishing() && polishIndex < 61 * 7) {
            // Pressure and tongue are strongly coupled. Recheck them together
            // with the throat closed and a flat microphone response.
            if (polishCentre.empty()) polishCentre = best;
            const int row = polishIndex / 7;
            const int pressure = row % 2 ? (row + 1) / 2 : -row / 2;
            const int tongue = polishIndex % 7 - 3;
            ++polishIndex;
            for (size_t i = 0; i < y.size(); ++i) {
                const Dim& d = job->dims[i];
                double v = toPhys(d, polishCentre[i]);
                if (d.param == "op.pos") v += pressure;
                if (d.param == "op.cons") v += .2 * pressure + tongue;
                if (d.param == "op.posZ") v = 0;
                if (d.param.compare(0, 5, "tone.") == 0) v = 64;
                X[size_t(k)][i] = toUnit(d, std::round(v));
            }
        } else if (polishing()) {
            for (size_t i = 0; i < y.size(); ++i) {
                const Dim& d = job->dims[i];
                const double centre = toPhys(d, best[i]);
                double step = z[i] * (k % 2 ? .4 : 1.);
                if (d.param == "op.pos") step *= 3.;
                if (d.param == "op.posZ") step *= 12.;
                if (d.param == "tone.tilt") step *= 4.;
                X[size_t(k)][i] = toUnit(d, std::round(centre + step));
            }
        } else if (job->w.count("phase") && k % 3 == 0) {
            for (size_t i = 0; i < y.size(); ++i) {
                const Dim& d = job->dims[i];
                if (d.param.compare(0, 3, "op.") != 0) continue;
                double& x = X[size_t(k)][i];
                x = toUnit(d, std::round(toPhys(d, x)));
                y[i] = (x - mean[i]) / sigma;
            }
        }
        Z[size_t(k)] = std::move(y);
        V.push_back(decode(X[size_t(k)]));
    }
    return V;
}

std::vector<int> CmaSession::tellCheap(const std::vector<Score>& cheapScores) {
    cheapCosts.resize(size_t(lambda));
    std::vector<std::pair<double, int>> order(static_cast<size_t>(lambda));
    for (int k = 0; k < lambda; ++k) {
        const double c = cheapScores[size_t(k)].fit + cheapScores[size_t(k)].must + penalty(X[size_t(k)]);
        cheapCosts[size_t(k)] = c;
        order[size_t(k)] = { c, k };
        ++evals;
        if (job->fast) ++cheapEvals; else ++fullEvals;
    }
    std::sort(order.begin(), order.end());
    if (!job->fast) {
        // Non-fast mode already evaluated full fidelity; pass all directly to tellFull via empty promote list.
        for (int k = 0; k < lambda; ++k) {
            if (cheapCosts[size_t(k)] < bestCost) { bestCost = cheapCosts[size_t(k)]; best = X[size_t(k)]; bestScore = cheapScores[size_t(k)]; }
        }
        return {};
    }
    // Promote the top 2 candidates to exact full-fidelity scoring.
    const int kFull = std::min(lambda, 2);
    std::vector<int> promote;
    promote.reserve(size_t(kFull));
    for (int i = 0; i < kFull; ++i) promote.push_back(order[size_t(i)].second);
    return promote;
}

void CmaSession::tellFull(const std::vector<int>& indices, const std::vector<Score>& fullScores) {
    bool updatedBest = false;
    double biasSum = 0;
    int biasN = 0;
    for (size_t i = 0; i < indices.size() && i < fullScores.size(); ++i) {
        const int k = indices[i];
        const double c = fullScores[i].fit + fullScores[i].must + penalty(X[size_t(k)]);
        ++fullEvals;
        if (c < bestCost) { bestCost = c; best = X[size_t(k)]; bestScore = fullScores[i]; updatedBest = true; }
        biasSum += (c - cheapCosts[size_t(k)]);
        ++biasN;
    }
    if (biasN > 0) {
        const double bias = biasSum / biasN;
        for (size_t i = 0; i < indices.size() && i < fullScores.size(); ++i) {
            const int k = indices[i];
            const double c = fullScores[i].fit + fullScores[i].must + penalty(X[size_t(k)]);
            cheapCosts[size_t(k)] = c - bias;
        }
    }
    ++gensSinceRefresh;
    if (updatedBest || gensSinceRefresh >= 6) {
        refreshMasks(bestScore);
        gensSinceRefresh = 0;
    }
    if (polishing()) {
        finished = evals >= job->maxEvals;
        return;
    }
    std::vector<std::pair<double, int>> f(static_cast<size_t>(lambda));
    for (int k = 0; k < lambda; ++k) f[size_t(k)] = { cheapCosts[size_t(k)], k };
    std::sort(f.begin(), f.end());
    ++totalGens; ++gen;
    const double genBest = indices.empty() ? f[0].first : bestCost;
    const double relTol = std::max(1e-3, 5e-4 * std::fabs(runBest));
    if (genBest < runBest - relTol) { runBest = genBest; since = 0; } else ++since;

    std::vector<double> yw(size_t(n), 0);
    for (int i = 0; i < n; ++i) {
        mean[size_t(i)] = 0;
        for (int k = 0; k < mu; ++k) {
            const int idx = f[size_t(k)].second;
            mean[size_t(i)] += wts[size_t(k)] * X[size_t(idx)][size_t(i)];
            yw[size_t(i)] += wts[size_t(k)] * Z[size_t(idx)][size_t(i)];
        }
    }
    std::vector<double> t(size_t(n), 0), cy(size_t(n), 0);
    for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) t[size_t(i)] += B[size_t(q * n + i)] * yw[size_t(q)];
    for (int i = 0; i < n; ++i) t[size_t(i)] /= D[size_t(i)];
    for (int i = 0; i < n; ++i) for (int q = 0; q < n; ++q) cy[size_t(i)] += B[size_t(i * n + q)] * t[size_t(q)];
    double psn = 0;
    for (int i = 0; i < n; ++i) {
        ps[size_t(i)] = (1.0 - cs) * ps[size_t(i)] + std::sqrt(cs * (2.0 - cs) * mueff) * cy[size_t(i)];
        psn += ps[size_t(i)] * ps[size_t(i)];
    }
    psn = std::sqrt(psn);
    const bool hs = psn / std::sqrt(1.0 - s88m::pow(1.0 - cs, 2 * gen)) / chiN < 1.4 + 2.0 / (n + 1);
    for (int i = 0; i < n; ++i)
        pc[size_t(i)] = (1.0 - cc) * pc[size_t(i)] + (hs ? std::sqrt(cc * (2.0 - cc) * mueff) * yw[size_t(i)] : 0.0);
    for (int i = 0; i < n; ++i)
        for (int q = 0; q < n; ++q) {
            double r = 0;
            for (int k = 0; k < mu; ++k) {
                const int idx = f[size_t(k)].second;
                r += wts[size_t(k)] * Z[size_t(idx)][size_t(i)] * Z[size_t(idx)][size_t(q)];
            }
            C[size_t(i * n + q)] = (1.0 - c1 - cmu) * C[size_t(i * n + q)]
                + c1 * (pc[size_t(i)] * pc[size_t(q)] + (hs ? 0.0 : cc * (2.0 - cc) * C[size_t(i * n + q)]))
                + cmu * r;
        }
    sigma *= s88m::exp((cs / damps) * (psn / chiN - 1.0));
    sigma = std::min(sigma, 0.5);
    std::vector<double> A = C, w;
    eigen(n, A, B, w);
    for (int i = 0; i < n; ++i) D[size_t(i)] = std::sqrt(w[size_t(i)]);

    const int patience = job->fast && !job->w.count("phase") ? 10 : 25;
    const double spread = f[size_t(std::max(0, mu - 1))].first - f[0].first;
    const bool converged = sigma < 1e-3 * sigmaInit || since >= patience || (gen >= 8 && spread < 1e-3) || gen >= maxGens;
    if (job->maxEvals > 0 && evals >= job->maxEvals) { finished = true; return; }
    if (!converged) return;

    // Early stop across restarts when nothing is gained.
    if (runs > 1) {
        const double gain = beforeRestartBest - bestCost;
        if (gain < std::max(0.05, 0.005 * std::fabs(beforeRestartBest))) ++staleRestarts;
        else staleRestarts = 0;
    }
    if ((job->fast && staleRestarts >= job->stale) || (job->budget <= 0 && job->maxEvals <= 0)) {
        finished = true;
        return;
    }
    if (spentLarge <= spentSmall) {
        ++large;
        const int e0 = evals;
        startRun(best, job->sigma0, lambda0 << std::min(large, 3), job->gens);
        spentLarge += std::max(1, e0);
    } else {
        const double u = rng.u();
        const int lam = std::max(lambda0, int(lambda0 * s88m::pow(0.5 * (lambda0 << std::max(large, 1)) / lambda0, rng.u() * rng.u())));
        startRun(best, job->sigma0 * s88m::pow(10.0, -2.0 * u), lam, job->gens);
        spentSmall += std::max(1, lambda);
    }
}

// ---- JSON output -------------------------------------------------------------------------------------------------
std::string numStr(double v) { char b[48]; std::snprintf(b, sizeof b, "%.6g", std::isfinite(v) ? v : 0.0); return b; }

std::string featJson(const Feat& F) {
    std::string s = "{\"ok\":" + std::string(F.ok ? "true" : "false") + ",\"f0\":" + numStr(F.f0) + ",\"cents\":" + numStr(F.cents) + ",\"wideCents\":" + numStr(F.wideCents) + ",\"level\":" + numStr(F.level) +
        ",\"nhr\":" + numStr(F.nhr) + ",\"centroid\":" + numStr(F.centroid) + ",\"harm\":[";
    for (size_t h = 0; h < F.harm.size(); ++h) s += (h ? "," : "") + numStr(F.harm[h]);
    s += "],\"att\":[";
    for (int i = 0; i < NATT; ++i) s += (i ? "," : "") + numStr(F.att[i]);
    s += "],\"band\":[";
    for (int i = 0; i < NBAND; ++i) s += (i ? "," : "") + numStr(F.band[i]);
    s += "],\"early\":[";
    for (int i = 0; i < NEARLY; ++i) for (int h = 0; h < NEH; ++h) s += (i || h ? "," : "") + numStr(F.early[i][h]);
    if (!F.fall.empty()) {
        s += "],\"fall\":[";
        for (size_t i = 0; i < F.fall.size(); ++i) s += (i ? "," : "") + numStr(F.fall[i]);
    }
    return s + "]}";
}

std::string scoreJson(const Job& j, const Score& S) {
    std::string s = "{\"fit\":" + numStr(S.fit) + ",\"held\":" + numStr(S.held) + ",\"must\":" + numStr(S.must) + ",\"notes\":[";
    for (size_t i = 0; i < S.parts.size(); ++i) {
        const Parts& p = S.parts[i];
        s += std::string(i ? "," : "") + "{\"id\":\"" + j.notes[i].id + "\",\"total\":" + numStr(p.total) + ",\"H\":" + numStr(p.H) + ",\"T\":" + numStr(p.T) + ",\"A\":" + numStr(p.A) +
            ",\"N\":" + numStr(p.N) + ",\"B\":" + numStr(p.B) + ",\"C\":" + numStr(p.C) + ",\"L\":" + numStr(p.L) + ",\"D\":" + numStr(p.D) + ",\"cents\":" + numStr(p.cents) + ",\"centroid\":" + numStr(p.centroid) + ",\"nhr\":" + numStr(p.nhr) + ",\"level\":" + numStr(p.level) + "}";
    }
    return s + "]}";
}

std::string valsJson(const Job& j, const Vals& v) {
    std::string s = "[";
    for (size_t i = 0; i < v.size(); ++i)
        s += std::string(i ? "," : "") + "{\"param\":\"" + j.dims[i].param + "\",\"at\":" + std::to_string(j.dims[i].at) + ",\"value\":" + numStr(v[i]) + "}";
    return s + "]";
}

} // namespace fitcore
} // namespace s88
