// FM4: the four-operator, eight-waveform FM voice of the late-80s rack module, in one operator slot (docs/STELLATE88.md
// 70; Kinds.h, FmVoice.h). Four operators in one of 8 algorithms, operator 4 fed back on itself; each operator a sine
// or one of the seven shapes made from it (squared, halved, doubled); its envelope the module's: an attack rate, a
// first decay to D1L, a second decay while held, a release, in decibels of attenuation, sped up up the keyboard by RS,
// squeezed into the top of its range by EG SHIFT; fine ratios and fixed frequencies in eight ranges; the LFO (four
// waves, delay, pitch and amp mod, amp mod on the operators that take it); the reverb rate, a slower tail once a
// released note has fallen a way. CLEAN and VINTAGE as FM6's (Fm6.cpp).
#include "Kinds.h"
#include "FmVoice.h"
#include "Model.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace kind {
namespace {
using namespace fmv;

struct Eg4 { float att; int ix; };    // dB down; 0 attack, 1 first decay, 2 second decay, 3 release, 4 done
struct Op4 { double ph, inc; float g, gStep, gMul; Eg4 eg; int wave; };
struct V4 {
    Op4 op[OPS4];
    double lfoPh, dly; float lfoSh;
    double peg, pegTarget, pegStep; int pegIx; // the pitch envelope: octaves, where it goes, how fast (octaves a sample)
    float fb0, fb1, fbScale;
    double sr;
    uint32_t rng;
    int note, vel, alg;
    bool down;
};
static_assert(sizeof(V4) <= stateBytes, "the voice fits its state");

const uint8_t* paramsOf(const Ctl& c) { return c.op->fmLen >= LEN4 ? c.op->fm.data() : INIT4; }
const uint8_t* opP(const uint8_t* p, int i) { return p + block4(i + 1) * OPLEN4; }       // operator i + 1's numbers
const uint8_t* opX(const uint8_t* p, int i) { return p + VLEN4 + block4(i + 1) * 5; }    // and its additional ones
int bright(const Ctl& c) { return int(std::lround((c.pos * 127 - 64) / 63 * 20)); }
int timeOff(const Ctl& c) { return int(std::lround((c.posY * 127 - 64) / 63 * 8)); }

// a rate (with the key's scaling in) as dB a second; the time it takes to fall the whole 96 dB halves every four
double dbPerSec(int r) { return r <= 0 ? 0 : 96.0 / (0.0067 * s88m::exp2((63 - std::min(63, r)) / 4.0)); }
int keyScale(int key, int rs) { return std::clamp((key - 12) / 3, 0, 31) >> (3 - std::clamp(rs, 0, 3)); }
int effRate(int r, int ks, int tOff) { return r <= 0 ? 0 : std::clamp(2 * r + ks - tOff, 1, 63); }
float susAtt(int d1l) { return d1l <= 0 ? 96.f : float(15 - std::min(15, d1l)) * 3.f; }

void egRun(Eg4& e, double dt, const uint8_t* o, const uint8_t* x, int ks, int tOff, int rev) {
    while (dt > 0 && e.ix < 4) {
        switch (e.ix) {
        case 0: { // the attack: from far down quickly, slowing as it nears the top
            const int r = effRate(o[AR], ks, tOff);
            if (r >= 62) { e.att = 0; e.ix = 1; break; }
            if (r <= 0) return;
            const double k = 3.5 / (96.0 / dbPerSec(r) / 5); // (an attack takes about a fifth of the same rate's decay)
            e.att = float((e.att + 3) * s88m::exp(-k * dt) - 3);
            if (e.att <= 0) { e.att = 0; e.ix = 1; }
            return; }
        case 1: {
            const float s = susAtt(o[D1L]);
            if (e.att >= s) { e.ix = 2; break; }
            const double v = dbPerSec(effRate(o[D1R], ks, tOff));
            if (v <= 0) return;
            const double need = (s - e.att) / v;
            if (need > dt) { e.att += float(v * dt); return; }
            e.att = s; dt -= need; e.ix = 2;
            break; }
        case 2: {
            const double v = dbPerSec(effRate(o[D2R], ks, tOff));
            e.att = float(std::min(96.0, e.att + v * dt));
            if (e.att >= 96) e.ix = 4;
            return; }
        default: { // the release; past 24 dB down the reverb rate's slower tail, when it is set
            int r = std::min(63, 4 * std::clamp(int(o[RR4]), 0, 15) + 2 + ks - tOff);
            if (rev > 0 && e.att > 24) r = std::min(r, 32 - 3 * rev);
            e.att = float(std::min(96.0, e.att + dbPerSec(std::max(1, r)) * dt));
            if (e.att >= 96) e.ix = 4;
            return; }
        }
    }
    (void)x;
}

// the pitch envelope the file stores (PR1..PR3, PL1..PL3 at PEG4): from PL3 at the key to PL1 at PR1, on to PL2 at PR2,
// held; at the release back to PL3 at PR3. Its levels and rates on FM6's tables (FmVoice.cpp: a reconstruction)
void pegStage(V4& v, int ix, const uint8_t* p) {
    v.pegIx = ix;
    if (ix >= 3) return;
    v.pegTarget = pegLevel(p[PEG4 + 3 + ix]);
    v.pegStep = pegRate(p[PEG4 + ix]) / v.sr;
}
void pegRun(V4& v, int n, const uint8_t* p) {
    if (v.pegIx >= 3 || (v.pegIx == 1 && v.peg == v.pegTarget)) return; // (done, or holding at PL2 while the key is down)
    const double d = v.pegStep * n;
    v.peg = v.peg < v.pegTarget ? std::min(v.pegTarget, v.peg + d) : std::max(v.pegTarget, v.peg - d);
    if (v.peg == v.pegTarget) { if (v.pegIx == 0) pegStage(v, 1, p); else if (v.pegIx == 2) v.pegIx = 3; }
}

uint32_t rnd(uint32_t& s) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; }
// the LFO now, 0..1: SAW UP, SQUARE, TRIANGLE, S&H
float lfoNow(const V4& v, int wave) {
    const double p = v.lfoPh;
    switch (wave) {
    case 0: return float(p);
    case 1: return p < 0.5 ? 1.f : 0.f;
    case 2: return float(p < 0.5 ? 2 * p : 2 - 2 * p);
    default: return v.lfoSh;
    }
}

void update(V4& v, const Ctl& c, int n) {
    const uint8_t* p = paramsOf(c);
    v.alg = std::clamp(int(p[ALG4]), 0, 7);
    const Alg& A = ALGS4[v.alg];
    v.fbScale = p[FBL] ? 1.f / float(1 << (9 - std::clamp(int(p[FBL]), 1, 7))) : 0.f;
    const int key = std::clamp(c.note + int(p[TRPS]) - 24, 0, 127), br = bright(c), tOff = timeOff(c);
    const int lw = std::clamp(int(p[LFW4]), 0, 3);
    if (c.lfo != nullptr) sharedLfo(*c.lfo, c.now, v.sr, p[LFS4], p[LFD4], v.lfoPh, v.lfoSh, v.dly); // (the instrument's one)
    const float lfo = lfoNow(v, lw), dl = v.dly < 1 ? 0.f : v.dly >= 2 ? 1.f : float(v.dly - 1);
    if (n > 0) {
        if (c.lfo == nullptr) { // (a voice's own: a pad's, a layer's, a model run alone)
            v.lfoPh += lfoHz(p[LFS4]) * n / v.sr;
            if (v.lfoPh >= 1) { v.lfoPh -= double(long(v.lfoPh)); v.lfoSh = float(rnd(v.rng) >> 8) / float(1 << 24); }
            double wait, fade;
            lfoDelay(p[LFD4], wait, fade);
            if (wait <= 0) v.dly = 2;
            else if (v.dly < 1) v.dly += n / (wait * v.sr);
            else if (v.dly < 2) v.dly = std::min(2.0, v.dly + n / (fade * v.sr));
        }
        pegRun(v, n, p);
    }
    const double pmd = (p[PMD4] * 165 >> 6) / 255.0 * dl, amd = (p[AMD4] * 165 >> 6) / 255.0 * dl;
    const double pitchMod = v.peg + pmd * PMS_TAB[std::clamp(int(p[PMS4]), 0, 7)] * (lfo - 0.5) * 2 * 0.99;
    const double keyHz = c.hz * s88m::exp2((int(p[TRPS]) - 24) / 12.0), pm2 = s88m::exp2(pitchMod);
    const double am = amd * AMS_TAB[std::clamp(int(p[AMS4]), 0, 3)] * (1 - lfo) * 24; // (dB, on the operators with AME)
    for (int i = 0; i < OPS4; ++i) {
        Op4& q = v.op[i];
        const uint8_t *o = opP(p, i), *x = opX(p, i);
        const bool carrier = (A.out >> i) & 1;
        const int ks = keyScale(key, o[RS4]);
        if (n > 0) egRun(q.eg, double(n) / v.sr, o, x, ks, tOff, std::clamp(int(p[REV]), 0, 7));
        q.wave = std::clamp(int(x[OSW]), 0, 7);
        // the attenuation: the envelope (squeezed by EG SHIFT), the output level, the key's level scaling, velocity, amp mod
        const int out = std::clamp(int(o[OUT]) + (carrier ? 0 : br), 0, 99);
        double att = q.eg.att / double(1 << std::clamp(int(x[SHFT]), 0, 3));
        att += out <= 0 ? 200 : (99 - out) * 0.75;
        att += o[LS] / 99.0 * std::max(0, key - 36) * 0.375;
        att += o[KVS4] / 7.0 * (1 - v.vel / 127.0) * 32;
        if (o[AME]) att += am;
        const double g = q.eg.ix >= 4 || att >= 140 ? 0 : 2 * s88m::pow(10.0, -att / 20);
        ramp(q.g, q.gStep, q.gMul, g, n);
        const double hz = x[FIX] ? fixed4(o[CRS], x[FINE4], x[FIXRG]) * pm2 // (a fixed operator takes the LFO and the pitch envelope too)
                                 : keyHz * pm2 * ratio4(o[CRS], x[FINE4]) * s88m::exp2(detuneOct(7 + 2 * (std::clamp(int(o[DET4]), 0, 6) - 3), keyHz));
        q.inc = std::min(0.49, hz / v.sr);
    }
}

void start(Mem m, const Ctl& c) {
    V4& v = state<V4>(m);
    std::memset(&v, 0, sizeof v);
    const uint8_t* p = paramsOf(c);
    v.sr = c.sr > 1000 ? c.sr : 48000;
    v.rng = c.seed | 1;
    v.down = true;
    v.note = c.note;
    v.vel = std::clamp(int(std::lround(c.vel * 127)), 0, 127);
    for (int i = 0; i < OPS4; ++i) { v.op[i].ph = 0; v.op[i].eg = { 96.f, 0 }; } // (the module's operators start at the note)
    v.lfoPh = p[SY] ? 0 : double(rnd(v.rng) >> 8) / double(1 << 24);
    v.lfoSh = float(rnd(v.rng) >> 8) / float(1 << 24);
    if (c.lfo != nullptr) c.lfo->noteOn(c.now, p[SY] != 0, 0, c.seed); // (the instrument's: synced, every voice's restarts with it)
    v.peg = pegLevel(p[PEG4 + 5]);
    pegStage(v, 0, p);
    update(v, c, 0);
}

void block(Mem m, const Ctl& c) {
    V4& v = state<V4>(m);
    if (v.down && !c.held) { v.down = false; for (auto& q : v.op) if (q.eg.ix < 4) q.eg.ix = 3; pegStage(v, 2, paramsOf(c)); }
    update(v, c, c.n);
}

// the eight waves, from a sine: whole, squared (its peaks narrowed), half, half squared, and the four again at twice the
// speed in the cycle's first half (the second half silent; the last two of them folded up)
inline float wave8(double x, int w, bool steps) {
    double f = x - double((long long)x);
    if (f < 0) f += 1;
    if (w >= 4) { if (f >= 0.5) return 0; f *= 2; }
    const float s = steps ? sinStep(f) : sinCycle(f);
    switch (w & 3) {
    case 0: return w == 6 ? (s < 0 ? -s : s) : s;
    case 1: { const float q = s * (s < 0 ? -s : s); return w == 7 ? (q < 0 ? -q : q) : q; }
    case 2: return w == 6 ? (s < 0 ? -s : s) : s > 0 ? s : 0;
    default: { const float q = s * (s < 0 ? -s : s); return w == 7 ? (q < 0 ? -q : q) : q > 0 ? q : 0; }
    }
}

float dac(float x) {
    const float a = x < 0 ? -x : x;
    if (a < 1e-9f) return 0;
    int e = 0;
    float t = a;
    while (t < 0.5f && e < 7) { t *= 2; ++e; }
    const float step = 1.f / float(1 << (11 + e));
    return float(std::lround(x / step)) * step;
}

template <bool VINTAGE> float run(Mem m, float pm) {
    V4& v = state<V4>(m);
    const Alg& A = ALGS4[v.alg];
    float y[OPS4];
    const float fbIn = (v.fb0 + v.fb1) * v.fbScale;
    float out = 0;
    for (int i = OPS4 - 1; i >= 0; --i) {
        Op4& q = v.op[i];
        float mod = 0;
        for (int j = i + 1; j < OPS4; ++j) if ((A.mods[i] >> j) & 1) mod += y[j];
        if (i == 3) mod += fbIn;
        const bool carrier = (A.out >> i) & 1;
        if (carrier) mod += pm;
        float s = wave8(q.ph + mod, q.wave, VINTAGE) * q.g;
        if (VINTAGE) s = float(std::lround(s * 4096)) / 4096;
        y[i] = s;
        q.g = q.g * q.gMul + q.gStep;
        q.ph += q.inc;
        if (q.ph >= 1) q.ph -= 1;
        if (carrier) out += s;
    }
    v.fb0 = v.fb1;
    v.fb1 = y[3];
    out *= 0.25f;
    return VINTAGE ? dac(out) : out;
}
float tickClean(Mem m, float pm) { return run<false>(m, pm); }
float tickVintage(Mem m, float pm) { return run<true>(m, pm); }

bool done(Mem m) {
    const V4& v = state<V4>(m);
    if (v.down) return false;
    const Alg& A = ALGS4[v.alg];
    for (int i = 0; i < OPS4; ++i)
        if (((A.out >> i) & 1) && v.op[i].eg.ix < 4 && v.op[i].g > 1e-4f) return false;
    return true;
}

} // namespace

const Model FM4_CLEAN { "CLEAN", start, block, tickClean, false, done };
const Model FM4_VINTAGE { "VINTAGE", start, block, tickVintage, false, done };

} // namespace kind
} // namespace s88
