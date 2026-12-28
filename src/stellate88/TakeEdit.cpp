// Takes made and changed (docs/machine/recording.md 44.5, 44.12): from any audio, to another rate, and the editor's ops, each a
// new take written a part at a time, so an hour's needs no hour's buffer beside it. Not the audio thread.
#include "Audio.h"
#include "FxPack.h"
#include "Insert.h"
#include "Mangles.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {

namespace {
constexpr double PI_A = 3.14159265358979323846;
// the windowed-sinc kernel's half width (taps each side) for resampling
constexpr int SINC_HALF = 16;
inline double sinc(double x) { return std::fabs(x) < 1e-9 ? 1.0 : s88m::sin(PI_A * x) / (PI_A * x); }
inline double blackman(double x) { // x in [-1, 1]
    return 0.42 + 0.5 * s88m::cos(PI_A * x) + 0.08 * s88m::cos(2 * PI_A * x);
}


// n frames written by make(i, l, r), a few at a time
template <class Make> bool fill(TakeWriter& w, long n, Make make) {
    constexpr long B = 1024;
    float x[B * 2];
    for (long i = 0; i < n;) {
        const long m = std::min(B, n - i);
        for (long k = 0; k < m; ++k) make(i + k, x[k * 2], x[k * 2 + 1]);
        if (!w.add(x, m)) return false;
        i += m;
    }
    return true;
}

// an insert (or the EQ) over n frames, as the track's slot would play it: read(first, L, R, count) gives them, write takes them
template <class Read, class Write> bool renderEffect(long n, const EffectSpec& fx, double sr, Read read, Write write) {
    constexpr int B = 256;
    float L[B], R[B];
    if (fx.eq) {
        StripEq e;
        e.prepare(sr);
        // (the strip EQ glides from its last block's settings: a pre-roll of silence first, settled as a track's is)
        std::vector<float> zl(size_t(B), 0.f), zr(size_t(B), 0.f);
        for (int k = 0; k < 64; ++k) { std::fill(zl.begin(), zl.end(), 0.f); std::fill(zr.begin(), zr.end(), 0.f); e.process(fx.eqs, zl.data(), zr.data(), B); }
        for (long i = 0; i < n; i += B) { const int m = int(std::min<long>(B, n - i)); read(i, L, R, m); e.process(fx.eqs, L, R, m); if (!write(L, R, m)) return false; }
        return true;
    }
    if (fx.ins.type == INS_OFF) return false;
    auto proc = std::make_unique<InsertProc>();
    proc->prepare(sr, true, false);
    proc->provisionRing(fx.ins.type);
    proc->provisionPack(fx.ins.type);
    FxCtx ctx;
    ctx.bpm = fx.bpm;
    ctx.tune = fx.tuning;
    ctx.running = true;
    ctx.keyPc = ((fx.key % 12) + 12) % 12;
    ctx.scale = pack::scaleMask(scaleSteps(fx.scale));
    Clock clk;
    clk.bpm = fx.bpm;
    clk.sr = sr;
    clk.running = true;
    clk.inc16 = fx.bpm / 60.0 * 4 / sr;
    InsertSlot s = fx.ins;
    s.on = 1;
    s.key = -1; s.keyPad = -1; // (a key from another track is not there: the take keys itself)
    // (a pre-roll of silence first, as the track's insert has had before the clip: its parameters' glides settled)
    const long pre = long(sr / 2) / B * B;
    std::vector<float> zl(size_t(B), 0.f), zr(size_t(B), 0.f);
    // Flush the detector delay and keep exactly the selected length.
    if (s.type == INS_NOTICE) { Song at; at.bpm = fx.bpm; proc->provisionMicro(s, at); }
    const int delay = s.type == INS_PITCHLAB && intone::listens(s.p) ? intone::delay(sr) : s.type == INS_NOTICE ? s.netLate : 0;
    for (long i = -pre; i < n + delay; i += B) {
        const int m = int(std::min<long>(B, n + delay - i));
        clk.pos16 = fx.pos16 + double(i) * clk.inc16;
        ctx.pos16 = clk.pos16; ctx.inc16 = clk.inc16;
        if (i < 0) { std::fill(zl.begin(), zl.end(), 0.f); std::fill(zr.begin(), zr.end(), 0.f); proc->process(s, zl.data(), zr.data(), B, clk, fx.seed, &ctx, nullptr); continue; }
        const int valid = int(std::clamp(n-i,0L,long(m)));
        read(i, L, R, valid);
        std::fill(L+valid,L+m,0.f);
        std::fill(R+valid,R+m,0.f);
        proc->process(s, L, R, m, clk, fx.seed, &ctx, nullptr);
        int skip = int(std::clamp(delay-i,0L,long(m)));
        if (skip<m && !write(L+skip, R+skip, m-skip)) return false;
    }
    return true;
}

} // namespace

const char* const AUDIO_EDIT_NAMES[AE_COUNT] = { "CUT", "COPY", "PASTE", "SILENCE", "REVERSE", "NORMALISE", "FADE IN", "FADE OUT", "GAIN", "CROP", "EFFECT", "STRETCH" };
int audioEditIndex(const std::string& name) {
    for (int k = 0; k < AE_COUNT; ++k) if (name == AUDIO_EDIT_NAMES[k]) return k;
    return -1;
}

std::shared_ptr<const Take> makeTake(const float* x, size_t frames, int ch, double rate) {
    if (x == nullptr || frames == 0 || ch < 1 || !(rate >= 1000 && rate <= 384000)) return nullptr;
    TakeWriter w(int(std::lround(rate)));
    const size_t c1 = ch >= 2 ? 1 : 0;
    if (!fill(w, long(frames), [&](long i, float& l, float& r) { const float* p = x + size_t(i) * size_t(ch); l = p[0]; r = p[c1]; })) return nullptr;
    return w.done();
}

std::shared_ptr<const Take> takeAt(const std::shared_ptr<const Take>& t, int rate) {
    if (!t || rate < 1000 || t->rate == rate) return t;
    const double step = double(t->rate) / rate; // source frames an output frame
    const double cut = std::min(1.0, 1 / step) * 0.95; // (below the lower Nyquist)
    const int half = std::min(256, int(std::ceil(SINC_HALF * std::max(1.0, step)))), W = 2 * half; // (going down, a wider kernel for the lower cut)
    constexpr int PH = 1024; // places between two frames, and straight between those
    std::vector<float> tab(size_t(PH + 1) * size_t(W));
    for (int ph = 0; ph <= PH; ++ph)
        for (int k = 0; k < W; ++k) { const double d = double(k - half + 1) - double(ph) / PH; tab[size_t(ph) * size_t(W) + size_t(k)] = float(cut * sinc(cut * d) * blackman(std::clamp(d / (half + 1), -1.0, 1.0))); }
    TakeWriter w(rate, !t->packed.empty());
    const Take& in = *t;
    const bool ok = fill(w, std::max(1L, long(std::lround(double(in.n) / step))), [&](long i, float& l, float& r) {
        const double p = double(i) * step;
        const long i0 = long(std::floor(p)), k0 = i0 - half + 1;
        const float x = float(p - double(i0)) * PH;
        const int ph = std::min(int(x), PH - 1);
        const float g = x - float(ph), *a = &tab[size_t(ph) * size_t(W)], *b = a + W;
        double sl = 0, sr = 0;
        const float* q = nullptr;
        if (in.run(k0, W, q) == W) for (int k = 0; k < W; ++k) { const double c = a[k] + g * (b[k] - a[k]); sl += c * q[k * 2]; sr += c * q[k * 2 + 1]; }
        else for (int k = 0; k < W; ++k) { const double c = a[k] + g * (b[k] - a[k]); sl += c * in.at(k0 + k, 0); sr += c * in.at(k0 + k, 1); }
        l = float(sl); r = float(sr);
    });
    return ok ? w.done() : nullptr;
}

std::vector<float> takeFrames(const std::shared_ptr<const Take>& t, int rate, size_t most) {
    const auto at = rate > 0 ? takeAt(t, rate) : t;
    if (!at) return {};
    const long n = most > 0 ? std::min(at->n, long(most)) : at->n;
    std::vector<float> x(size_t(n) * 2);
    const float* p = nullptr;
    for (long f = 0; f < n;) { const long m = at->run(f, n - f, p); std::copy_n(p, m * 2, x.data() + f * 2); f += m; }
    return x;
}

TakePtr editTake(const Take& in, int op, long from, long to, TakePtr& clip, float gainDb, const EffectSpec* fx) {
    const long N = in.n;
    from = std::clamp(from, 0L, N);
    to = std::clamp(to, from, N);
    const long n = to - from;
    auto region = [&]() -> TakePtr { TakeWriter w(in.rate); return w.add(in, from, to) ? w.done() : nullptr; };
    if (op == AE_COPY || op == AE_CUT) clip = region();
    if (op == AE_COPY) return nullptr;
    if (op == AE_CROP) return region();
    const TakePtr put = op == AE_PASTE ? takeAt(clip, in.rate) : nullptr;
    if (op == AE_PASTE && !put) return nullptr;
    TakeWriter w(in.rate);
    if (!w.add(in, 0, from)) return nullptr;
    auto scaled = [&](auto gain) { return fill(w, n, [&](long i, float& l, float& r) { const float g = float(gain(i)); l = in.at(from + i, 0) * g; r = in.at(from + i, 1) * g; }); };
    bool ok = true;
    switch (op) {
    case AE_CUT: break;
    case AE_PASTE: ok = w.add(*put, 0, put->n); break;
    case AE_SILENCE: ok = fill(w, n, [](long, float& l, float& r) { l = r = 0; }); break;
    case AE_REVERSE: ok = fill(w, n, [&](long i, float& l, float& r) { l = in.at(to - 1 - i, 0); r = in.at(to - 1 - i, 1); }); break;
    case AE_NORMALISE: { // the region's peak to full scale less 0.1 dB, both sides by one gain
        float pk = 0;
        for (long i = from; i < to; ++i) pk = std::max({ pk, std::fabs(in.at(i, 0)), std::fabs(in.at(i, 1)) });
        const double g = pk > 0 ? s88m::pow(10.0, -0.1 / 20) / double(pk) : 1;
        ok = scaled([g](long) { return g; });
        break;
    }
    case AE_FADE_IN: case AE_FADE_OUT: // a smooth fade (sin squared) across the region
        ok = scaled([&](long i) { const double u = n > 1 ? double(i) / double(n - 1) : 1.0, s = s88m::sin(PI_A / 2 * (op == AE_FADE_IN ? u : 1 - u)); return op == AE_FADE_OUT && i == n - 1 ? 0.0 : s * s; });
        break;
    case AE_GAIN: { const double g = s88m::pow(10.0, double(gainDb) / 20); ok = scaled([g](long) { return g; }); break; }
    case AE_EFFECT:
        if (fx == nullptr) return nullptr;
        ok = renderEffect(n, *fx, in.rate, [&](long i, float* L, float* R, int m) { for (int k = 0; k < m; ++k) { L[k] = in.at(from + i + k, 0); R[k] = in.at(from + i + k, 1); } },
                          [&](const float* L, const float* R, int m) { float x[512]; for (int k = 0; k < m; ++k) { x[k * 2] = L[k]; x[k * 2 + 1] = R[k]; } return w.add(x, m); });
        break;
    default: return nullptr;
    }
    return ok && w.add(in, to, N) ? w.done() : nullptr;
}

} // namespace s88
