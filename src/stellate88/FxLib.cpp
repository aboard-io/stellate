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

// ============================================================================ CLOUD
// TIME (a division, 1/16 .. 1 BAR, at most 2 s) is the loop's whole length: the line is read that long ago less the
// diffusers' own lengths, so at DIFFUSE 0 the echoes come on the beat. In the loop, each side: four allpasses (11 to
// 32 ms, their coefficients 0.75 x DIFFUSE, each read where a slow sine puts it, MOD deep), the line, a damping
// low-pass (6.5 kHz) and a high-pass (60 Hz), a soft limit; the two sides' feedback turned 30 degrees into each other.
namespace {
class Cloud final : public Fx {
public:
    void prepare(double rate) override {
        sr = rate;
        for (int c = 0; c < 2; ++c) {
            line[c].init(size_t(2.2 * sr) + 8);
            for (int k = 0; k < 4; ++k) { ap[c][k].init(size_t((AP_MS[c][k] + 2.5) * 1e-3 * sr) + 8); osc[c][k].rate(0.11 + 0.07 * (4 * c + k), sr); }
        }
        mosc.rate(0.37, sr);
        Gd = onePoleG(6500, sr); Gh = onePoleG(60, sr);
        glide = float(1 - s88m::exp(-1 / (0.08 * sr)));
        reset();
    }
    void reset() override {
        for (int c = 0; c < 2; ++c) { line[c].clear(); for (auto& l : ap[c]) l.clear(); zd[c] = zh[c] = fb[c] = 0; for (int k = 0; k < 4; ++k) osc[c][k].phase(0.13 * (4 * c + k)); }
        mosc.phase(0); tNow = modAt = -1; stand.reset();
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        const double beats = DIVS[pick(p[0], numEchoSync)];
        const auto samples = [&](double bpm) { return float(beatFits(beats * 60 / std::max(BPM_MIN, bpm), 2.0) * sr); };
        const float fbk = u01(p[1]), g = 0.75f * u01(p[2]), mod = u01(p[3]);
        double apSum[2] = { 0, 0 };
        for (int ch = 0; ch < 2; ++ch) for (int k = 0; k < 4; ++k) apSum[ch] += AP_MS[ch][k] * 1e-3 * sr;
        // the tempo moved: a second read head, and the old one fades out (TempoStand). TIME turned glides, as it did
        if (stand.aim(c.bpm, n, sr) && tNow >= 0) { tOld = tNow; tNow *= samples(stand.now) / samples(stand.was); }
        const float target = samples(stand.now);
        if (tNow < 0) tNow = target;
        if (modAt < 0) modAt = mod;
        const float dMod = (mod - modAt) / float(n); // (MOD turned is led there over the block: how late a line is never jumps)
        static const float CS = 0.8660254f, SN = 0.5f;
        for (int ch = 0; ch < 2; ++ch) for (int k = 0; k < 4; ++k) osc[ch][k].norm();
        mosc.norm();
        for (int j = 0; j < n; ++j) {
            tNow += (target - tNow) * glide;
            mosc.step();
            const float deep = modAt + dMod * float(j + 1), apDepth = float(deep * 2e-3 * sr), lineDepth = float(deep * 4e-3 * sr);
            float out[2];
            const float past = stand.two() ? stand.old() : 0.f;
            for (int ch = 0; ch < 2; ++ch) {
                const auto head = [&](float t) { return line[ch].tap(std::max(2.0, double(t) - apSum[ch] + lineDepth * (1 + (ch ? mosc.c : mosc.s)))); };
                out[ch] = head(tNow);
                if (past > 0) out[ch] += (head(tOld) - out[ch]) * past;
            }
            // the feedback, damped, the two sides turned into each other
            float f[2];
            for (int ch = 0; ch < 2; ++ch) { const float lo = lp1(zd[ch], out[ch], Gd); const float hi = lo - lp1(zh[ch], lo, Gh); f[ch] = hi; }
            fb[0] = CS * f[0] - SN * f[1];
            fb[1] = SN * f[0] + CS * f[1];
            const float in[2] = { xl[j], xr[j] };
            for (int ch = 0; ch < 2; ++ch) {
                float v = in[ch] + fbk * soft(fb[ch]);
                for (int k = 0; k < 4; ++k) {
                    osc[ch][k].step();
                    v = apRun(ap[ch][k], v, double(AP_MS[ch][k] * 1e-3 * sr + apDepth * (1 + osc[ch][k].s)), g);
                }
                line[ch].push(std::fabs(v) < 1e-20f ? 0.f : v);
            }
            yl[j] = out[0];
            yr[j] = out[1];
        }
        modAt = mod;
        for (int ch = 0; ch < 2; ++ch) { if (std::fabs(zd[ch]) < 1e-20f) zd[ch] = 0; if (std::fabs(zh[ch]) < 1e-20f) zh[ch] = 0; }
    }

private:
    static constexpr double AP_MS[2][4] = { { 11.3, 17.9, 23.1, 31.7 }, { 12.7, 16.1, 25.9, 29.3 } };
    double sr = 48000;
    DelayLine line[2], ap[2][4];
    Quad osc[2][4], mosc;
    float zd[2] = {}, zh[2] = {}, fb[2] = {}, Gd = 0, Gh = 0, glide = 0, tNow = -1, tOld = 0, modAt = -1;
    TempoStand stand;
};
constexpr double Cloud::AP_MS[2][4];
} // namespace

// ============================================================================ MULTIBAND
// The bands: low = LR4 low-pass at f1 then the f2 crossover's allpass; mid = LR4 high-pass at f1, low-pass at f2;
// high = high-pass at f1, high-pass at f2. An LR4 low-pass and high-pass at one frequency sum to a 2nd-order allpass
// (Q 0.707), so low + mid + high is that allpass at f1 times the one at f2: flat. SPLIT sets f1 (60 .. 480 Hz) and f2
// (14 x f1). Each band a peak detector (stereo-linked: the larger side), THRESHOLD -50 .. 0 dB, RATIO 1 .. 20, a 6 dB
// knee (Insert.h dyn::compGainDb), SPEED: attack 30 .. 1 ms, release 600 .. 40 ms (the low band's twice as long, the
// high's half), one makeup for the three (the original -18 dB reference).
namespace {
class Multiband final : public Fx {
public:
    void prepare(double rate) override { sr = rate; f1Now = -1; reset(); }
    void setTapSink(TapGrSink* sink, int off = 0) override { tapSink = sink; tapOff = off; }
    void reset() override {
        for (Biquad* b : { &lp1a, &lp1b, &hp1a, &hp1b, &ap2, &lp2a, &lp2b, &hp2a, &hp2b }) b->reset();
        for (double& e : env) e = 0;
        for (double& g : gr) g = 0;
        hitArmed = true;
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        const float t = -50 + 0.5f * clampf(p[0], 0, 100), r = s88m::pow(20.f, u01(p[1])), sp = u01(p[2]);
        const double f1 = 60 * s88m::exp2(3.0 * u01(p[3])), f2 = std::min(14 * f1, 0.4 * sr);
        if (std::fabs(f1 - f1Now) > 1e-6 * f1) { // (the crossovers: new coefficients, the states kept)
            f1Now = f1;
            const double q = 0.70710678118654752;
            lp1a.lowpass(f1, q, sr); lp1b.coefs(lp1a); hp1a.highpass(f1, q, sr); hp1b.coefs(hp1a);
            lp2a.lowpass(f2, q, sr); lp2b.coefs(lp2a); hp2a.highpass(f2, q, sr); hp2b.coefs(hp2a); ap2.allpass(f2, q, sr);
        }
        const double att = 30 * s88m::pow(1 / 30.0, double(sp)), rel = 600 * s88m::pow(40 / 600.0, double(sp));
        const double SLOW[3] = { 2, 1, 0.5 };
        double ka[3], kr[3];
        for (int b = 0; b < 3; ++b) { ka[b] = 1 - s88m::exp(-1 / (att * 1e-3 * sr * SLOW[b])); kr[b] = 1 - s88m::exp(-1 / (rel * 1e-3 * sr * SLOW[b])); }
        const float mk = s88m::pow(10.f, (-dyn::compGainDb(-18.f, t, r)) / 20);
        const float floorLin = s88m::pow(10.f, (t - dyn::KNEE_DB / 2 - 0.5f) / 20); // (under the knee: no reduction, no logarithm)
        for (int j = 0; j < n; ++j) {
            float bl[3], br[3];
            for (int c = 0; c < 2; ++c) {
                const float x = c ? xr[j] : xl[j];
                const float lo = ap2.run(lp1b.run(lp1a.run(x, c), c), c);
                const float rest = hp1b.run(hp1a.run(x, c), c);
                const float mid = lp2b.run(lp2a.run(rest, c), c), hi = hp2b.run(hp2a.run(rest, c), c);
                (c ? br : bl)[0] = lo; (c ? br : bl)[1] = mid; (c ? br : bl)[2] = hi;
            }
            float ol = 0, orr = 0;
            for (int b = 0; b < 3; ++b) {
                const double lvl = std::max(std::fabs(bl[b]), std::fabs(br[b]));
                env[b] += (lvl - env[b]) * (lvl > env[b] ? ka[b] : kr[b]);
                const float want = env[b] > floorLin ? dyn::compGainDb(20 * s88m::log10(float(env[b]) + 1e-12f), t, r) : 0.f;
                gr[b] = want;
                const float g = s88m::pow(10.f, float(gr[b]) / 20);
                ol += bl[b] * g; orr += br[b] * g;
            }
            if (tapSink) {
                tapSink->pushSample3(float(gr[0]), float(gr[1]), float(gr[2]));
                if (tapSink->wantHits) {
                    const float worst = float(std::min(gr[0], std::min(gr[1], gr[2])));
                    if (hitArmed && worst < -1.f) {
                        tapSink->pushHit(tapOff + j, clampf(-worst / 24.f, 0.f, 1.f));
                        hitArmed = false;
                    } else if (!hitArmed && worst > -0.3f) {
                        hitArmed = true;
                    }
                }
            }
            yl[j] = ol * mk;
            yr[j] = orr * mk;
        }
        for (double& e : env) if (e < 1e-20) e = 0;
        for (Biquad* b : { &lp1a, &lp1b, &hp1a, &hp1b, &ap2, &lp2a, &lp2b, &hp2a, &hp2b }) b->settle();
    }

private:
    double sr = 48000, f1Now = -1;
    Biquad lp1a, lp1b, hp1a, hp1b, ap2, lp2a, lp2b, hp2a, hp2b;
    double env[3] = {}, gr[3] = {};
    TapGrSink* tapSink = nullptr;
    int tapOff = 0;
    bool hitArmed = true;
};
} // namespace

// ============================================================================ LIMITER
// INPUT 0 .. +24 dB, CEILING -24 .. 0 dB, RELEASE 10 .. 1000 ms, LOOK 0.5 .. 5 ms (L samples; the true peaks are known 15 later). The gain each sample
// needs (1, or the ceiling over the larger side's true peak: the ones between the samples too, TruePeak.h), its minimum over the last L + 1 samples (a monotonic queue),
// that averaged over the last L (a box): at the sample the line hands out L + 15 later, every value the box holds has seen
// it, so the gain there is no more than it needs. The release lets the gain rise no faster than RELEASE; it never
// falls slower than the box. Last, a clip at the ceiling, which the gain leaves nothing to do.
namespace {
class Limiter final : public Fx {
public:
    void prepare(double rate) override {
        sr = rate;
        maxL = int(std::ceil(5e-3 * sr)) + 2;
        T = &TruePeak::taps();
        for (auto& d : dly) d.assign(size_t(maxL + LATE + 1), 0.f);
        qv.assign(size_t(maxL + 4), 0.f); qi.assign(size_t(maxL + 4), 0);
        box.assign(size_t(maxL + 2), 1.f);
        L = -1;
        reset();
    }
    void setTapSink(TapGrSink* sink, int off = 0) override { tapSink = sink; tapOff = off; }
    void reset() override {
        for (auto& d : dly) std::fill(d.begin(), d.end(), 0.f);
        for (auto& h : hist) h.reset();
        restart(L < 1 ? 1 : L);
        rel = 1;
        hitArmed = true;
    }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        const float gin = s88m::pow(10.f, 0.24f * clampf(p[0], 0, 100) / 20), ceil = s88m::pow(10.f, limiterCeilingDb(p[1]) / 20);
        const float kRel = float(1 - s88m::exp(-1 / (10 * s88m::pow(100.0, double(u01(p[2]))) * 1e-3 * sr)));
        const int want = limiterLook(p[3], sr) - LATE;
        if (want != L) restart(want); // (a new look-ahead: the queue and the box begun again; the line kept)
        const int D = int(dly[0].size());
        float seen = 0;
        for (int j = 0; j < n; ++j) seen = std::max(seen, std::max(std::fabs(xl[j]), std::fabs(xr[j])));
        for (auto& h : hist) seen = std::max(seen, h.loudest() / gin);
        const bool easy = seen * gin * T->most < ceil; // (nothing between samples as low as these can reach the ceiling)
        for (int j = 0; j < n; ++j) {
            const float a = xl[j] * gin, b = xr[j] * gin;
            const float *wa = hist[0].push(a), *wb = hist[1].push(b);
            float pk = std::max(std::fabs(wa[LATE]), std::fabs(wb[LATE]));
            if (!easy) pk = std::max(pk, std::max(TruePeak::between(*T, wa, ceil), TruePeak::between(*T, wb, ceil)));
            const float need = pk > ceil ? ceil / pk : 1.f;
            // the queue: values rising from its head; those the new one beats are gone, the head when it is too old
            while (qn > 0 && qv[size_t(back())] >= need) --qn;
            const int at = (qh + qn) % Q;
            qv[size_t(at)] = need; qi[size_t(at)] = t; ++qn;
            while (t - qi[size_t(qh)] > L) { qh = (qh + 1) % Q; --qn; }
            const float m = qv[size_t(qh)];
            boxSum += double(m) - double(box[size_t(bw)]);
            box[size_t(bw)] = m;
            if (++bw >= L) bw = 0;
            const float g = std::min(1.f, float(boxSum / L));
            rel = g < rel ? g : rel + (g - rel) * kRel;
            if (tapSink) {
                const float grDb = rel < 0.99999f ? 20.f * s88m::log10(std::max(1e-5f, rel)) : 0.f;
                tapSink->pushSample1(grDb);
                if (tapSink->wantHits) {
                    if (hitArmed && grDb < -0.5f) {
                        tapSink->pushHit(tapOff + j, clampf(-grDb / 18.f, 0.f, 1.f));
                        hitArmed = false;
                    } else if (!hitArmed && grDb > -0.15f) {
                        hitArmed = true;
                    }
                }
            }
            // the line: L + 15 samples late
            dly[0][size_t(dw)] = a; dly[1][size_t(dw)] = b;
            int rd = dw - L - LATE; if (rd < 0) rd += D;
            if (++dw >= D) dw = 0;
            const float da = dly[0][size_t(rd)], db = dly[1][size_t(rd)];
            yl[j] = clampf(da * rel, -ceil, ceil);
            yr[j] = clampf(db * rel, -ceil, ceil);
            // the dry, as late (MIX lines up), at the input's level
            xl[j] = da / gin; xr[j] = db / gin;
            ++t;
        }
        if (t > (1 << 30)) { for (int k = 0; k < qn; ++k) qi[size_t((qh + k) % Q)] -= (1 << 29); t -= (1 << 29); }
    }

private:
    int back() const { return (qh + qn - 1) % Q; }
    void restart(int l) {
        L = std::clamp(l, 1, maxL - 1);
        Q = int(qv.size());
        qh = qn = 0; t = 0;
        std::fill(box.begin(), box.end(), 1.f);
        boxSum = L; bw = 0;
    }
    double sr = 48000;
    static constexpr int LATE = TruePeak::HALF - 1;
    const TruePeak::Taps* T = nullptr;
    TruePeak::Line hist[2];
    int maxL = 1, L = -1, Q = 1, qh = 0, qn = 0, t = 0, bw = 0, dw = 0;
    std::vector<float> dly[2], qv, box;
    std::vector<int> qi;
    double boxSum = 1;
    float rel = 1;
    TapGrSink* tapSink = nullptr;
    int tapOff = 0;
    bool hitArmed = true;
};
} // namespace

// ============================================================================ FREQ SHIFT
// The Hilbert pair: two chains of seven first-order allpasses, their corners (in the analog prototype) placed by a
// minimax search so the chains' phases differ by 90 degrees within 0.6 of a degree from 15 Hz to 100 kHz (by the
// bilinear transform, 15 Hz to past 20 kHz at 44.1 kHz and up). The track's analytic pair (I, Q) turned by a carrier
// at SHIFT hertz: I cos - Q sin, every partial up (or down) by SHIFT. FEEDBACK sends the output back in (a spiral of
// shifts); SPREAD turns the right side's shift the other way (100: opposite). CARRIER NOTE: the shift is the track's
// newest note's frequency times |SHIFT| (0 .. 2, its sign SHIFT's): single-sideband ring modulation in tune.
namespace {
constexpr double HPOLE[2][7] = { { 6.340748, 56.95575, 257.5577, 883.5121, 3088.242, 11582, 63057.01 },
                                 { 23.50765, 126.6097, 476.5716, 1687.765, 5678.449, 25885.62, 234570.9 } };
class FreqShift final : public Fx {
public:
    void prepare(double rate) override {
        sr = rate;
        for (int k = 0; k < 2; ++k) for (int i = 0; i < 7; ++i) { const double t = PI_D * HPOLE[k][i] / sr; a[k][i] = float((t - 1) / (t + 1)); }
        glide = float(1 - s88m::exp(-1 / (0.02 * sr)));
        reset();
    }
    void reset() override { std::memset(x1, 0, sizeof x1); std::memset(y1, 0, sizeof y1); ph[0] = ph[1] = 0; fb[0] = fb[1] = 0; hzNow[0] = hzNow[1] = 0; first = true; }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx& c) override {
        double hz = shiftHz(p[0]);
        if (pick(p[3], 2) == 1) { // NOTE
            const double s = (clampf(p[0], 0, 100) - 50) / 50;
            const double note = c.note >= 0 ? 440 * s88m::exp2(((c.tune && c.note < 128 ? double(c.tune[c.note]) : double(c.note)) - 69) / 12.0) : 220;
            hz = note * 2 * s;
        }
        const float fbk = 0.9f * u01(p[1]), sp = u01(p[2]);
        const double target[2] = { hz, hz * (1 - 2 * sp) };
        if (first) { hzNow[0] = target[0]; hzNow[1] = target[1]; first = false; }
        for (int j = 0; j < n; ++j) {
            const float in[2] = { xl[j], xr[j] };
            float out[2];
            for (int ch = 0; ch < 2; ++ch) {
                hzNow[ch] += (target[ch] - hzNow[ch]) * glide;
                const float v = in[ch] + fbk * soft(fb[ch]);
                float s[2];
                for (int k = 0; k < 2; ++k) {
                    float x = v;
                    for (int i = 0; i < 7; ++i) {
                        const float y = a[k][i] * x + x1[ch][k][i] - a[k][i] * y1[ch][k][i];
                        x1[ch][k][i] = x; y1[ch][k][i] = y;
                        x = y;
                    }
                    s[k] = x;
                }
                ph[ch] += hzNow[ch] / sr;
                ph[ch] -= std::floor(ph[ch]);
                const float cs = float(s88m::cos(2 * PI_D * ph[ch])), sn = float(s88m::sin(2 * PI_D * ph[ch]));
                out[ch] = s[1] * cs - s[0] * sn;
                fb[ch] = out[ch];
            }
            yl[j] = out[0];
            yr[j] = out[1];
        }
        for (auto& ch : y1) for (auto& k : ch) for (float& v : k) if (std::fabs(v) < 1e-20f) v = 0;
        for (auto& ch : x1) for (auto& k : ch) for (float& v : k) if (std::fabs(v) < 1e-20f) v = 0;
    }

private:
    double sr = 48000, ph[2] = {}, hzNow[2] = {};
    float a[2][7] = {}, x1[2][2][7] = {}, y1[2][2][7] = {}, fb[2] = {}, glide = 0;
    bool first = true;
};
} // namespace

// ============================================================================ DIODE CLIP
// The circuit: the track (x DRIVE, 0 .. +36 dB, a volt a unit) through 2.2 kilohms into a capacitor to ground, an
// antiparallel pair of silicon diodes across it; its voltage out. Wave digital: the source and its resistance a port,
// the capacitor a port (its resistance T / 2C, its wave last sample's), a parallel adaptor, the diodes at the root,
// solved in closed form: b = sgn(a) (|a| + 2 R Is - 2 nVt omega(log(R Is / nVt) + (|a| + R Is) / nVt)), the pair
// as one diode a side (the published closed form of 2015). TONE sets the capacitor (its corner 800 Hz .. 12 kHz); ASYM
// makes the negative side's diode a different one (a higher knee: even harmonics); LEVEL the output (-12 .. +6 dB, the
// diodes' 0.6 V brought to about full scale). At four times the rate (Over4: twice over 50 kHz), its DC taken out.
namespace {
class DiodeClip final : public Fx {
public:
    void prepare(double rate) override { sr = rate; dcK = float(1 - s88m::exp(-2 * PI_D * 8 / sr)); over.prepare(sr); reset(); }
    const float* lateDry(int c) const override { return dry[c]; }
    void reset() override { for (int c = 0; c < 2; ++c) { cap[c] = 0; dc[c] = 0; } over.reset(); }
    void process(const float p[4], float* xl, float* xr, float* yl, float* yr, int n, const FxCtx&) override {
        const float drive = s88m::pow(10.f, 36 * u01(p[0]) / 20);
        const double fc = 800 * s88m::pow(15.0, double(u01(p[1])));
        const double R = 2200, C = 1 / (2 * PI_D * R * fc), T = 1 / (over.times * sr), Rc = T / (2 * C);
        const float Gs = float(1 / R), Gc = float(1 / Rc), Rp = float(R * Rc / (R + Rc));
        const float asym = u01(p[2]), level = s88m::pow(10.f, (-12 + 18 * u01(p[3])) / 20) / 0.7f;
        const float Is[2] = { 2.52e-9f, 2.52e-9f * (1 - 0.9f * asym) }, nVt[2] = { 0.04529f, 0.04529f * (1 + 1.2f * asym) };
        float kA[2], kB[2];
        for (int s = 0; s < 2; ++s) { kA[s] = s88m::log(Rp * Is[s] / nVt[s]); kB[s] = Rp * Is[s]; }
        for (int j = 0; j < n; ++j) {
            simd::f4 v[4];
            over.up(simd::f4 { xl[j], xr[j], xl[j], xr[j] }, v);
            for (int i = 0; i < over.times; ++i) for (int ch = 0; ch < 2; ++ch) v[i][ch] = step(ch, v[i][ch] * drive, Gs, Gc, nVt, kA, kB);
            const simd::f4 all = over.down(v);
            dry[0][j] = all[2]; dry[1][j] = all[3];
            float out[2];
            for (int ch = 0; ch < 2; ++ch) {
                const float y = all[ch];
                dc[ch] += (y - dc[ch]) * dcK;
                out[ch] = (y - dc[ch]) * level;
            }
            yl[j] = out[0];
            yr[j] = out[1];
        }
        over.flush();
        for (int c = 0; c < 2; ++c) { if (std::fabs(cap[c]) < 1e-20f) cap[c] = 0; if (std::fabs(dc[c]) < 1e-20f) dc[c] = 0; }
    }

private:
    float step(int ch, float vin, float Gs, float Gc, const float* nVt, const float* kA, const float* kB) {
        const float bs = vin, bc = cap[ch];
        const float a = (Gs * bs + Gc * bc) / (Gs + Gc); // the wave up to the diodes
        const int s = a < 0 ? 1 : 0;
        const float aa = std::fabs(a);
        const float w = omega(kA[s] + (aa + kB[s]) / nVt[s]);
        const float bm = aa + 2 * kB[s] - 2 * nVt[s] * w;
        const float b = s ? -bm : bm;
        const float v = 0.5f * (a + b);
        cap[ch] = 2 * v - bc; // (the capacitor's wave next sample: what reaches it now)
        return v;
    }
    double sr = 48000;
    float cap[2] = {}, dc[2] = {}, dcK = 0, dry[2][256] = {};
    Over4 over;
};
} // namespace

// ============================================================================ the parameters, the omega function
float hall16Time(float p) { return timeOf(p); }
float hall16Mult(float p, int band) { return multOf(p, band); }
float limiterCeilingDb(float p) { return -24 + 0.24f * clampf(p, 0, 100); }
int limiterLook(float p, double sr) { return TruePeak::HALF - 1 + std::max(1, int(std::lround(0.5e-3 * s88m::pow(10.0, double(u01(p))) * sr))); } // (and the 15 a peak between samples takes to know)
float shiftHz(float p) {
    const float s = (clampf(p, 0, 100) - 50) / 50;
    const float m = s88m::exp2(std::fabs(s) * 11) - 1;
    return s < 0 ? -m : m;
}
// omega(x): y with y + log y = x. A first guess within 2.5% (e^x (1 - e^x + 1.5 e^2x) under -1.5, two least-squares
// cubics to 9, x - log x + log x / x above), then one step of third-order Newton iteration (about 2e-6 relative)
float omega(float x) {
    float y;
    if (x < -1.5f) { const float e = s88m::exp(x); y = e * (1 - e + 1.5f * e * e); if (x < -12) return y; }
    else if (x < 2) y = 0.568062494f + x * (0.363125046f + x * (0.0702811857f - x * 0.00201818305f));
    else if (x < 9) y = 0.44531122f + x * (0.473017328f + x * (0.0432014479f - x * 0.00158936202f));
    else { const float l = s88m::log(x); y = x - l + l / x; }
    const float f = y + s88m::log(y) - x, d1 = 1 + 1 / y, d2 = -1 / (y * y);
    return y - 2 * f * d1 / (2 * d1 * d1 - f * d2);
}

std::unique_ptr<Fx> make(int t) {
    switch (t) {
    case INS_HALL16: return std::unique_ptr<Fx>(new Hall16());
    case INS_TANK: return std::unique_ptr<Fx>(new Tank());
    case INS_CLOUD: return std::unique_ptr<Fx>(new Cloud());
    case INS_MULTIBAND: return std::unique_ptr<Fx>(new Multiband());
    case INS_LIMITER: return std::unique_ptr<Fx>(new Limiter());
    case INS_FREQSHIFT: return std::unique_ptr<Fx>(new FreqShift());
    case INS_DIODE: return std::unique_ptr<Fx>(new DiodeClip());
    case INS_GRANULAR: return makeGranular();
    case INS_AMP: return makeAmp();
    case INS_POST: return makePost();
    case INS_FURNACE: return makeFurnace();
    default: return nullptr;
    }
}

} // namespace fxl
} // namespace s88
