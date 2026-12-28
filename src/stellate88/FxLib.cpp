// The DSP-88's library inserts (FxLib.h; docs/STELLATE88.md section 71).
#include "FxLib.h"
#include "Taps.h"
#include "Shaper.h"
#include "Antialias.h"
#include "Insert.h"
#include "Tempo.h"
#include "Maths.h"
#include "TruePeak.h"
#include <algorithm>
#include <cmath>
#include <cstring>
#include <vector>

namespace s88 {
namespace fxl {

namespace {
constexpr double PI_D = 3.14159265358979323846;
inline float u01(float p) { return clampf(p, 0, 100) / 100; }
inline int pick(float p, int n) { return std::clamp(int(std::lround(p)), 0, n - 1); }
// a one-pole low-pass's coefficient for a corner (Hz) by the bilinear transform: G = g / (1 + g)
inline float onePoleG(double hz, double sr) { const double g = s88m::tan(PI_D * std::min(hz, 0.45 * sr) / sr); return float(g / (1 + g)); }
inline float lp1(float& z, float x, float G) { const float v = (x - z) * G, y = v + z; z = y + v; return y; }
inline float soft(float x) { // a soft limit, 1 at +-1.5 .. flat past 3
    if (x > 3) return 1;
    if (x < -3) return -1;
    return x * (27 + x * x) / (27 + 9 * x * x);
}
// an allpass on a line: w = x + g d, y = d - g w, d the line's w from `len` ago (fractional)
inline float apRun(DelayLine& l, float x, double len, float g) {
    const float d = l.tap(len);
    const float w = x + g * d;
    l.push(w);
    return d - g * w;
}
// a quadrature oscillator: (c, s) turned by (cr, sr) a sample
struct Quad {
    float c = 1, s = 0, cr = 1, si = 0;
    void rate(double hz, double sr) { cr = float(s88m::cos(2 * PI_D * hz / sr)); si = float(s88m::sin(2 * PI_D * hz / sr)); }
    void phase(double ph) { c = float(s88m::cos(2 * PI_D * ph)); s = float(s88m::sin(2 * PI_D * ph)); }
    void step() { const float c2 = c * cr - s * si; s = s * cr + c * si; c = c2; }
    void norm() { const float k = (3 - (c * c + s * s)) * 0.5f; c *= k; s *= k; }
};
const double DIVS[numEchoSync] = { 0.25, 1.0 / 3, 0.5, 0.75, 2.0 / 3, 1, 1.5, 2, 4 }; // (ECHO_SYNC_BEATS: 1/16 .. 1 BAR)
} // namespace

// ============================================================================ HALL 16
// Sixteen lines, 25 to 81 ms at SIZE 50 (x0.5 .. x1.6), each read where a slow sine (0.07 .. 0.9 Hz, 0.25 ms deep)
// puts it, filtered by two first-order splits (250 Hz, 4 kHz) so a band's loop gain is 10^(-3 d / (sr T)) for its
// own T, mixed by a 16-point Hadamard matrix (scaled to be orthogonal: lossless), fed back. Each side's input goes to
// eight lines through two diffusing allpasses; each output is a sum of all sixteen with its own signs.
namespace {
float timeOf(float p) { return 0.3f * s88m::pow(100.f, u01(p)); }
float multOf(float p, int band) { return band == 0 ? 0.25f * s88m::pow(16.f, u01(p)) : 0.05f * s88m::pow(20.f, u01(p)); }

class Hall16 final : public Fx {
public:
    static constexpr int N = 16;
    void prepare(double rate) override {
        sr = rate;
        for (int i = 0; i < N; ++i) line[i].init(size_t(BASE[i] * 1.6 * 1e-3 * sr + 0.5e-3 * sr + 8));
        for (int c = 0; c < 2; ++c) for (int k = 0; k < 2; ++k) dif[c][k].init(size_t(DIF[c][k] * 1e-3 * sr + 4));
        G1 = onePoleG(250, sr); G2 = onePoleG(4000, sr);
        glide = float(1 - s88m::exp(-1 / (0.05 * sr)));
        for (int i = 0; i < N; ++i) { osc[i].rate(0.07 + 0.83 * i / (N - 1.0) * (i % 2 ? 0.9 : 1), sr); }
        reset();
    }
    void reset() override {
        for (auto& l : line) l.clear();
        for (auto& c : dif) for (auto& l : c) l.clear();
        std::memset(zl, 0, sizeof zl); std::memset(zh, 0, sizeof zh);
        for (int i = 0; i < N; ++i) { osc[i].phase(i * 0.618034 - std::floor(i * 0.618034)); len[i] = -1; }
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        const float size = 0.5f + 1.1f * u01(p[0]), tm = timeOf(p[1]), tl = tm * multOf(p[2], 0), th = tm * multOf(p[3], 2);
        const float depth = float(0.25e-3 * sr);
        for (int i = 0; i < N; ++i) {
            target[i] = float(BASE[i] * size * 1e-3 * sr);
            if (len[i] < 0) len[i] = target[i];
            // (the gains for this block, from the length where the glide is now)
            const float d = len[i] + 0.0f;
            gm[i] = s88m::pow(10.f, -3 * d / (float(sr) * tm));
            gl[i] = s88m::pow(10.f, -3 * d / (float(sr) * tl));
            rh[i] = s88m::pow(10.f, -3 * d / (float(sr) * th)) / gm[i];
            osc[i].norm();
        }
        const float dl0 = float(DIF[0][0] * 1e-3 * sr), dl1 = float(DIF[0][1] * 1e-3 * sr), dr0 = float(DIF[1][0] * 1e-3 * sr), dr1 = float(DIF[1][1] * 1e-3 * sr);
        for (int j = 0; j < n; ++j) {
            const float a = apRun(dif[0][1], apRun(dif[0][0], xl[j], dl0, 0.6f), dl1, 0.6f);
            const float b = apRun(dif[1][1], apRun(dif[1][0], xr[j], dr0, 0.6f), dr1, 0.6f);
            float o[N], y[N];
            float sl = 0, sR = 0;
            for (int i = 0; i < N; ++i) {
                len[i] += (target[i] - len[i]) * glide;
                osc[i].step();
                o[i] = line[i].tap(double(len[i] + depth * (1 + osc[i].s)));
                sl += OL[i] ? o[i] : -o[i];
                sR += OR[i] ? o[i] : -o[i];
                const float lo = lp1(zl[i], o[i], G1);
                const float v = gl[i] * lo + gm[i] * (o[i] - lo);
                const float hlp = lp1(zh[i], v, G2);
                y[i] = hlp + rh[i] * (v - hlp);
            }
            hadamard(y);
            for (int i = 0; i < N; ++i) {
                const float in = (i & 1 ? b : a) * (INS[i] ? 0.35f : -0.35f);
                const float w = y[i] + in;
                line[i].push(std::fabs(w) < 1e-20f ? 0.f : w);
            }
            yl[j] = sl * 0.3f;
            yr[j] = sR * 0.3f;
        }
        for (int i = 0; i < N; ++i) { if (std::fabs(zl[i]) < 1e-20f) zl[i] = 0; if (std::fabs(zh[i]) < 1e-20f) zh[i] = 0; }
    }

private:
    static void hadamard(float* v) {
        for (int h = 1; h < N; h <<= 1)
            for (int i = 0; i < N; i += h << 1)
                for (int k = i; k < i + h; ++k) { const float a = v[k], b = v[k + h]; v[k] = a + b; v[k + h] = a - b; }
        for (int i = 0; i < N; ++i) v[i] *= 0.25f;
    }
    static constexpr double BASE[N] = { 25.3, 28.9, 31.7, 34.1, 37.3, 40.9, 43.7, 47.3, 50.9, 54.1, 57.7, 61.3, 65.9, 70.3, 75.1, 80.9 };
    static constexpr double DIF[2][2] = { { 4.7, 3.6 }, { 5.3, 3.1 } };
    static constexpr bool OL[N] = { 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 0 };
    static constexpr bool OR[N] = { 1, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0 };
    static constexpr bool INS[N] = { 1, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 0, 1 };
    double sr = 48000;
    DelayLine line[N], dif[2][2];
    Quad osc[N];
    float len[N] = {}, target[N] = {}, gm[N] = {}, gl[N] = {}, rh[N] = {}, zl[N] = {}, zh[N] = {};
    float G1 = 0, G2 = 0, glide = 0;
};
constexpr double Hall16::BASE[];
constexpr double Hall16::DIF[2][2];
constexpr bool Hall16::OL[], Hall16::OR[], Hall16::INS[];
} // namespace

// ============================================================================ TANK
// The figure-eight plate, its lengths as published at 29761 Hz, scaled to the rate and by SIZE (x0.6 .. x1.4): the
// track (mono) pre-delayed (PRE, 0 .. 150 ms), through a one-pole band limit and four input allpasses (142, 107, 379,
// 277; 0.75, 0.75, 0.625, 0.625), into a tank of two halves, each fed by the other's end: a modulated allpass (672 or
// 908, -0.7, 16 samples of excursion at about 1 Hz), a delay (4453 or 4217), a damping low-pass, x DECAY, an allpass
// (1800 or 2656, DECAY + 0.15 between 0.25 and 0.5), a delay (3720 or 3163), x DECAY. Each side a sum of seven taps.
namespace {
class Tank final : public Fx {
public:
    void prepare(double rate) override {
        sr = rate;
        const double k = 1.45 * sr / REF;
        pre.init(size_t(0.16 * sr) + 4);
        for (int i = 0; i < 4; ++i) inAp[i].init(size_t(IN_LEN[i] * k) + 4);
        for (int h = 0; h < 2; ++h) {
            modAp[h].init(size_t((MOD_LEN[h] + 20) * k) + 4);
            d1[h].init(size_t(D1[h] * k) + 4);
            ap2[h].init(size_t(AP2[h] * k) + 4);
            d2[h].init(size_t(D2[h] * k) + 4);
        }
        lfo.rate(0.83, sr);
        glide = float(1 - s88m::exp(-1 / (0.05 * sr)));
        reset();
    }
    void reset() override {
        pre.clear();
        for (auto& l : inAp) l.clear();
        for (int h = 0; h < 2; ++h) { modAp[h].clear(); d1[h].clear(); ap2[h].clear(); d2[h].clear(); damp[h] = 0; }
        bw = 0; fbA = fbB = 0; sc = -1;
        lfo.phase(0);
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        const float decay = 0.1f + 0.87f * u01(p[0]), dmp = 0.85f * u01(p[1]), dd2 = clampf(decay + 0.15f, 0.25f, 0.5f);
        const float tsc = float((0.6 + 0.8 * u01(p[2])) * sr / REF), preLen = float(0.15 * u01(p[3]) * sr);
        if (sc < 0) sc = tsc;
        const float exc = float(16 * sr / REF);
        lfo.norm();
        for (int j = 0; j < n; ++j) {
            sc += (tsc - sc) * glide;
            lfo.step();
            pre.push(0.5f * (xl[j] + xr[j]));
            float x = pre.tap(std::max(1.0, double(preLen)));
            bw += (x - bw) * 0.9995f;
            x = bw;
            for (int i = 0; i < 4; ++i) x = apRun(inAp[i], x, double(IN_LEN[i] * sc), IN_G[i]);
            // the two halves, each fed by the other's end (last sample's)
            const float inA = x + fbB, inB = x + fbA;
            float a = apRun(modAp[0], inA, double((MOD_LEN[0] + exc * lfo.s / sc) * sc), -0.7f);
            d1[0].push(a);
            float ta = d1[0].tap(double(D1[0] * sc));
            damp[0] += (ta - damp[0]) * (1 - dmp);
            ta = apRun(ap2[0], damp[0] * decay, double(AP2[0] * sc), dd2);
            d2[0].push(ta);
            float b = apRun(modAp[1], inB, double((MOD_LEN[1] + exc * lfo.c / sc) * sc), -0.7f);
            d1[1].push(b);
            float tb = d1[1].tap(double(D1[1] * sc));
            damp[1] += (tb - damp[1]) * (1 - dmp);
            tb = apRun(ap2[1], damp[1] * decay, double(AP2[1] * sc), dd2);
            d2[1].push(tb);
            fbA = d2[0].tap(double(D2[0] * sc)) * decay;
            fbB = d2[1].tap(double(D2[1] * sc)) * decay;
            auto t = [&](DelayLine& l, double at) { return l.tap(at * sc); };
            const float L = t(d1[1], 266) + t(d1[1], 2974) - t(ap2[1], 1913) + t(d2[1], 1996) - t(d1[0], 1990) - t(ap2[0], 187) - t(d2[0], 1066);
            const float R = t(d1[0], 353) + t(d1[0], 3627) - t(ap2[0], 1228) + t(d2[0], 2673) - t(d1[1], 2111) - t(ap2[1], 335) - t(d2[1], 121);
            yl[j] = 0.6f * L;
            yr[j] = 0.6f * R;
        }
        if (std::fabs(damp[0]) < 1e-20f) damp[0] = 0;
        if (std::fabs(damp[1]) < 1e-20f) damp[1] = 0;
        if (std::fabs(bw) < 1e-20f) bw = 0;
    }

private:
    static constexpr double REF = 29761;
    static constexpr float IN_LEN[4] = { 142, 107, 379, 277 }, IN_G[4] = { 0.75f, 0.75f, 0.625f, 0.625f };
    static constexpr float MOD_LEN[2] = { 672, 908 }, D1[2] = { 4453, 4217 }, AP2[2] = { 1800, 2656 }, D2[2] = { 3720, 3163 };
    double sr = 48000;
    DelayLine pre, inAp[4], modAp[2], d1[2], ap2[2], d2[2];
    float damp[2] = {}, bw = 0, fbA = 0, fbB = 0, sc = -1, glide = 0;
    Quad lfo;
};
constexpr float Tank::IN_LEN[], Tank::IN_G[], Tank::MOD_LEN[], Tank::D1[], Tank::AP2[], Tank::D2[];
} // namespace


std::unique_ptr<Fx> space(bool hall) {
    if (hall) return std::make_unique<Hall16>();
    return std::make_unique<Tank>();
}
float hall16Time(float p) { return timeOf(p); }
float hall16Mult(float p, int band) { return multOf(p, band); }

std::unique_ptr<Fx> make(int t) {
    switch (t) {
    case INS_GRANULAR: return makeGranular();
    case INS_SAWMILL: return makeSawmill();
    case INS_CAMSHAFT: return makeCamshaft();

#define LAB(id,name,n,price,matrix,block) case INS_##id:
#include "LabRegistry.inc"
#undef LAB
    return makeLab(t);
    default: return nullptr;
    }
}

} // namespace fxl
} // namespace s88
