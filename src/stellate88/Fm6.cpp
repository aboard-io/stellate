// FM6: the six-operator FM voice in one operator slot (docs/STELLATE88.md section 70; Kinds.h, FmVoice.h). Six
// operators in one of 32 algorithms, a feedback loop, an envelope of four rates and four levels on each, run in the
// chip's own log units with its own integer steps (FmVoice.cpp): a decay falls in level at a steady rate, an attack
// climbs fast from far down and slows as it nears the top (its step a whole number of octaves still to go), the
// sustain holds at level 3 while the key is down. Keyboard rate and level scaling, velocity, the output levels on the
// chip's log scale, ratio or fixed frequency with fine and detune, the pitch envelope, the LFO (six waves, delay, pitch
// and amp mod depth, each operator's amp mod sensitivity), the transpose and OSC KEY SYNC.
// The envelopes and the LFO move once a control block (the operator's gains ramp across it, as the chip's own
// interpolated between its frames); the operators run a sample at a time. CLEAN reads a smooth sine; VINTAGE reads the
// chip's 4096 steps, rounds each operator's output to its word and the sum through a converter of a 12-bit mantissa
// and a 3-bit exponent.
#include "Kinds.h"
#include "FmShape.h"
#include "Model.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>
#include <cstring>

namespace s88 {
namespace kind {
namespace {
using namespace fmv;

struct Eg {
    long long level, target, inc; // Q24 log2 units (1 << 24 an octave)
    int ix, ol;                    // the stage (4: done), the output level it was set for
    bool rising;
};
struct Op6 { double ph, inc; float g, gStep, gMul; Eg eg; Eg4 db; int wave; };
struct V6 {
    Op6 op[OPS6];
    double peg, pegTarget, pegStep; int pegIx; // the pitch envelope: octaves, where it goes, how fast (octaves a sample)
    double lfoPh, dly; float lfoSh;            // the LFO's phase, its delay's place (0..2: waiting, fading in), S&H's value
    float fb0, fb1, fbScale;
    double sr;
    uint32_t rng;
    int note, vel;
    Alg alg;                                   // as the voice has it now
    float last[OPS6];                          // each operator a sample ago, for an algorithm of one's own
    float* taps;                               // where each operator is told (Moves), or null
    bool down, vintage, moved, smooth, db;
};
static_assert(sizeof(V6) <= stateBytes, "the voice fits its state");

const uint8_t* paramsOf(const Ctl& c) { return c.op->fmLen >= LEN6 ? c.op->fm.data() : INIT6; }
const uint8_t* opP(const uint8_t* p, int i) { return p + (OPS6 - 1 - i) * OPLEN6; } // operator i + 1's numbers

// the performance knobs (the kind's fields): BRIGHT moves the modulators' output levels, TIME every rate
int bright(const Ctl& c) { return int(std::lround((c.pos * 127 - 64) / 63 * 20 + (c.moves ? c.moves->bright : 0))); }
int timeOff(const Ctl& c) { return int(std::lround((c.posY * 127 - 64) / 63 * 20 + (c.moves ? c.moves->time : 0))); }
const Alg& algOf(const Ctl& c, const uint8_t* p) { return c.moves && c.moves->alg ? *c.moves->alg : ALGS6[std::clamp(int(p[ALG]), 0, 31)]; }

// an operator's output level as its envelope takes it: the level on the chip's scale, the key's scaling, the velocity
int outLevel(const uint8_t* o, int note, int vel, int extra) {
    int ol = scaleOut(std::clamp(int(o[OL]) + extra, 0, 99)) + scaleLevel(note, o[BP], o[LD], o[RD], o[LC], o[RC]);
    ol = std::min(127, ol) * 32; // (scaled down far enough it is below zero: no shift)
    return std::max(0, ol + scaleVel(vel, o[KVS]));
}
void egStage(Eg& e, int ix, const uint8_t* o, int rateScale, int tOff, double k44) {
    e.ix = ix;
    if (ix >= 4) return;
    e.target = egTarget(o[L1 + ix], e.ol);
    e.rising = e.target > e.level;
    e.inc = (long long)(double(egInc(egQrate(std::clamp(int(o[R1 + ix]) - tOff, 0, 99), rateScale))) * k44);
    if (e.inc < 1) e.inc = 1;
}
// n samples of an envelope, in steps of at most 8 (the chip's: of 64 at its rate, which a block of ours may not be)
void egRun(Eg& e, int n, bool down, const uint8_t* o, int rateScale, int tOff, double k44) {
    while (n > 0) {
        if (!(e.ix < 3 || (e.ix < 4 && !down))) return; // (holding at level 3, or done)
        const int m = n < 8 ? n : 8;
        n -= m;
        if (e.rising) {
            constexpr long long jump = 1716LL << 16; // (an attack starts from here, not from silence)
            if (e.level < jump) e.level = jump;
            e.level += (((17LL << 24) - e.level) >> 24) * e.inc * m;
            if (e.level >= e.target) { e.level = e.target; egStage(e, e.ix + 1, o, rateScale, tOff, k44); }
        } else {
            e.level -= e.inc * m;
            if (e.level <= e.target) { e.level = e.target; egStage(e, e.ix + 1, o, rateScale, tOff, k44); }
        }
    }
}
double gainOf(long long level) { return s88m::exp2(double(level) / double(1 << 24) - 14); }

void pegStage(V6& v, int ix, const uint8_t* p) {
    v.pegIx = ix;
    if (ix >= 4) return;
    v.pegTarget = pegLevel(p[PL1 + ix]);
    v.pegStep = pegRate(p[PR1 + ix]) / v.sr;
}
void pegRun(V6& v, int n, const uint8_t* p) {
    if (!(v.pegIx < 3 || (v.pegIx < 4 && !v.down))) return;
    const double d = v.pegStep * n;
    if (v.peg < v.pegTarget) { v.peg += d; if (v.peg >= v.pegTarget) { v.peg = v.pegTarget; pegStage(v, v.pegIx + 1, p); } }
    else { v.peg -= d; if (v.peg <= v.pegTarget) { v.peg = v.pegTarget; pegStage(v, v.pegIx + 1, p); } }
}

uint32_t rnd(uint32_t& s) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s; }
// the LFO now, 0..1 (TRI, SAW DOWN, SAW UP, SQUARE, SINE, S&H)
float lfoNow(const V6& v, int wave) {
    const double p = v.lfoPh;
    switch (wave) {
    case 0: return float(p < 0.5 ? 2 * p : 2 - 2 * p);
    case 1: return float(1 - p);
    case 2: return float(p);
    case 3: return p < 0.5 ? 1.f : 0.f;
    case 4: return 0.5f + 0.5f * sinCycle(p);
    default: return v.lfoSh;
    }
}
// the delay's share now: 0 while waiting, then fading in to 1
float lfoDelayNow(const V6& v) { return v.dly < 1 ? 0.f : v.dly >= 2 ? 1.f : float(v.dly - 1); }

// once a block: the numbers read again (an edit is heard under a held note), the envelopes and the LFO moved on by n
// samples, and each operator's pitch and its gain at the block's end (its gain ramps there from where it is)
void update(V6& v, const Ctl& c, int n) {
    const uint8_t* p = paramsOf(c);
    v.alg = algOf(c, p);
    v.moved = c.moves != nullptr; v.smooth = v.moved && c.moves->smooth; v.taps = v.moved ? c.moves->taps : nullptr;
    const Alg& A = v.alg;
    v.fbScale = p[FB] ? 1.f / float(1 << (9 - std::clamp(int(p[FB]), 1, 7))) : 0.f; // ((y0 + y1) >> (8 - FB + 1))
    if (c.moves && c.moves->feed != 0) { const float fb = std::clamp(p[FB] + c.moves->feed, 0.f, 7.f); v.fbScale = float(s88m::exp2(double(fb) - 9)) * std::min(1.f, fb); }
    const int key = std::clamp(c.note + int(p[TRNSP]) - 24, 0, 127), br = bright(c), tOff = timeOff(c);
    const double k44 = 44100.0 / v.sr;
    // the LFO: where it is, and its delay
    const int wave = std::clamp(int(p[LFW]), 0, 5);
    if (c.lfo != nullptr) sharedLfo(*c.lfo, c.now, v.sr, p[LFS], p[LFD], v.lfoPh, v.lfoSh, v.dly); // (the instrument's one)
    const float lfo = lfoNow(v, wave), dl = lfoDelayNow(v);
    if (n > 0) {
        if (c.lfo == nullptr) { // (a voice's own: a pad's, a layer's, a model run alone)
            v.lfoPh += lfoHz(p[LFS]) * n / v.sr;
            if (v.lfoPh >= 1) { v.lfoPh -= double(long(v.lfoPh)); v.lfoSh = float(rnd(v.rng) >> 8) / float(1 << 24); }
            double wait, fade;
            lfoDelay(p[LFD], wait, fade);
            if (wait <= 0) v.dly = 2;
            else if (v.dly < 1) v.dly += n / (wait * v.sr);
            else if (v.dly < 2) v.dly = std::min(2.0, v.dly + n / (fade * v.sr));
        }
        pegRun(v, n, p);
    }
    const double pmd = (p[PMD] * 165 >> 6) / 255.0 * dl, amd = (p[AMD] * 165 >> 6) / 255.0 * dl;
    const double pitchMod = v.peg + pmd * PMS_TAB[std::clamp(int(p[PMS]), 0, 7)] * (lfo - 0.5) * 2 * 0.99 // (octaves)
                          + (c.moves ? c.moves->wheel * (lfo - 0.5) * 2 : 0);
    const double keyHz = c.hz * s88m::exp2((int(p[TRNSP]) - 24) / 12.0);
    const double pm2 = s88m::exp2(pitchMod);
    for (int i = 0; i < OPS6; ++i) {
        Op6& q = v.op[i];
        const uint8_t* o = opP(p, i);
        const bool carrier = (A.out >> i) & 1;
        q.wave = c.op->fmWave[i];
        double g;
        if (v.db) {
            // Same 0..99 controls, quantized to the module's 31/15 steps. R3=0 holds at L2.
            const auto scaled = [&](int k, int top) { return uint8_t((o[k] * top + 49) / 99); };
            const uint8_t rates[] = { scaled(R1, 31), scaled(R2, 31), scaled(R3, 31), scaled(R4, 15), scaled(L2, 15) };
            if (n > 0) egRun(q.db, double(n) / v.sr, rates, keyScale(key, o[RS] / 2), tOff, 0);
            const int level = std::clamp(int(o[OL]) + (carrier ? 0 : br) + scaleLevel(key, o[BP], o[LD], o[RD], o[LC], o[RC]), 0, 99);
            double att = q.db.att + (99 - level) * 0.75;
            att += o[KVS] / 7.0 * (1 - v.vel / 127.0) * 32;
            att += amd * AMS_TAB[std::clamp(int(o[AMS]), 0, 3)] * (1 - lfo) * 24;
            g = !level || q.db.ix >= 4 || att >= 140 ? 0 : 2 * s88m::pow(10.0, -att / 20);
        } else {
            const int rs = scaleRate(key, o[RS]);
            const int ol = outLevel(o, key, v.vel, carrier ? 0 : br);
            if (ol != q.eg.ol) { // (an edit, or BRIGHT moved: the envelope moves with it, its shape kept)
                const long long d = (long long)(ol - q.eg.ol) * 65536;
                q.eg.ol = ol;
                if (q.eg.ix < 4) q.eg.target = egTarget(o[L1 + q.eg.ix], ol);
                q.eg.level = std::max(0LL, q.eg.level + d);
            }
            egRun(q.eg, n, v.down, o, rs, tOff, k44);
            // amp mod: its sensitivity's share of AMD, the LFO (as the chip: up to about six octaves down at the deepest)
            const double am = amd * AMS_TAB[std::clamp(int(o[AMS]), 0, 3)] * (1 - lfo) * 6;
            g = gainOf(q.eg.level) * s88m::exp2(-am);
            if (q.eg.level <= (16LL << 16)) g = 0; // (the envelope's floor is silence)
        }
        ramp(q.g, q.gStep, q.gMul, g, n);
        const double hz = o[MODE] ? opFixedHz(o[FC], o[FF]) * s88m::exp2((o[DET] > 7 ? (o[DET] - 7) * 13457.0 / (1 << 24) : 0) + pitchMod)
                                  : keyHz * pm2 * opRatio(o[FC], o[FF]) * s88m::exp2(detuneOct(o[DET], keyHz));
        const double off = c.moves && !carrier && !o[MODE] ? s88m::exp2(c.moves->stretch) : 1;
        q.inc = std::min(0.49, hz * off / v.sr);
    }
}

void start(Mem m, const Ctl& c, bool vintage) {
    V6& v = state<V6>(m);
    std::memset(&v, 0, sizeof v);
    const uint8_t* p = paramsOf(c);
    v.sr = c.sr > 1000 ? c.sr : 48000;
    v.rng = c.seed | 1;
    v.vintage = vintage;
    v.db = c.op->fmDb;
    v.down = true;
    v.note = c.note;
    v.vel = std::clamp(int(std::lround(c.vel * 127)), 0, 127);
    // OSC KEY SYNC on: every operator starts at the top of its cycle; off: where it happened to be
    for (int i = 0; i < OPS6; ++i) { v.op[i].ph = p[OKS] ? 0 : double(rnd(v.rng) >> 8) / double(1 << 24); v.op[i].eg.ol = -1; }
    // the LFO: key sync starts it at the note (as the chip: at its middle); else where it happened to be
    v.lfoPh = p[LKS] ? 0.5 : double(rnd(v.rng) >> 8) / double(1 << 24);
    v.lfoSh = float(rnd(v.rng) >> 8) / float(1 << 24);
    if (c.lfo != nullptr) c.lfo->noteOn(c.now, p[LKS] != 0, 0.5, c.seed); // (the instrument's: synced, every voice's restarts with it)
    v.peg = pegLevel(p[PL1 + 3]);
    pegStage(v, 0, p);
    // each envelope from silence to its first stage
    const int key = std::clamp(c.note + int(p[TRNSP]) - 24, 0, 127), br = bright(c), tOff = timeOff(c);
    const Alg& A = algOf(c, p);
    for (int i = 0; i < OPS6; ++i) {
        const uint8_t* o = opP(p, i);
        if (v.db) { v.op[i].db = { 96.f, 0 }; continue; }
        Eg& e = v.op[i].eg;
        e.level = 0;
        e.ol = outLevel(o, key, v.vel, (A.out >> i) & 1 ? 0 : br);
        egStage(e, 0, o, scaleRate(key, o[RS]), tOff, 44100.0 / v.sr);
    }
    update(v, c, 0);
}
void startClean(Mem m, const Ctl& c) { start(m, c, false); }
void startVintage(Mem m, const Ctl& c) { start(m, c, true); }

void block(Mem m, const Ctl& c) {
    V6& v = state<V6>(m);
    if (v.down && !c.held) { // the key let go: every envelope to its last stage
        v.down = false;
        const uint8_t* p = paramsOf(c);
        const int key = std::clamp(c.note + int(p[TRNSP]) - 24, 0, 127), tOff = timeOff(c);
        for (int i = 0; i < OPS6; ++i) {
            if (v.db) { if (v.op[i].db.ix < 4) v.op[i].db.ix = 3; continue; }
            const uint8_t* o = opP(p, i);
            egStage(v.op[i].eg, 3, o, scaleRate(key, o[RS]), tOff, 44100.0 / v.sr);
        }
        pegStage(v, 3, p);
    }
    update(v, c, c.n);
}

// the converter: a 12-bit mantissa under a 3-bit exponent (quiet sounds keep their detail, loud ones their grain)
float dac(float x) {
    const float a = x < 0 ? -x : x;
    if (a < 1e-9f) return 0;
    int e = 0;
    float t = a;
    while (t < 0.5f && e < 7) { t *= 2; ++e; }
    const float step = 1.f / float(1 << (11 + e));
    return float(std::lround(x / step)) * step;
}

// MOVED: with what Moves brings, an algorithm whose bends may come from any operator among it
template <bool VINTAGE, bool MOVED> float run(Mem m, float pm) {
    V6& v = state<V6>(m);
    const Alg& A = v.alg;
    float y[OPS6];
    if (MOVED) std::copy(v.last, v.last + OPS6, y);
    const float fbIn = (v.fb0 + v.fb1) * v.fbScale;
    float out = 0;
    for (int i = OPS6 - 1; i >= 0; --i) {
        Op6& q = v.op[i];
        float mod = 0;
        if (MOVED) { for (unsigned b = A.mods[i]; b; b &= b - 1) mod += y[__builtin_ctz(b)]; } // (one numbered below has not moved yet: y is what it was)
        else for (int j = i + 1; j < OPS6; ++j) if ((A.mods[i] >> j) & 1) mod += y[j]; // (a modulator is always numbered above what it modulates)
        if (i == A.fbTo - 1) mod += fbIn;
        const bool carrier = (A.out >> i) & 1;
        if (carrier) mod += pm; // (the slot's own modulators, from the patch's algorithm: into the carriers' phase)
        float s;
        if (VINTAGE && !(MOVED && v.smooth)) { s = opWave(q.ph + mod, q.wave, true) * q.g; s = (MOVED ? std::floor(s * 4096 + .5f) : float(std::lround(s * 4096))) / 4096; } // (the operator's word)
        else s = opWave(q.ph + mod, q.wave, false) * q.g;
        y[i] = s;
        q.g = q.g * q.gMul + q.gStep;
        q.ph += q.inc;
        if (q.ph >= 1) q.ph -= 1;
        if (carrier) out += s;
    }
    v.fb0 = v.fb1;
    v.fb1 = y[A.fbFrom - 1];
    if (MOVED) { std::copy(y, y + OPS6, v.last); if (v.taps) std::copy(y, y + OPS6, v.taps); }
    out *= 0.25f;
    return VINTAGE && !(MOVED && v.smooth) ? dac(out) : out;
}
float tickClean(Mem m, float pm) { return state<V6>(m).moved ? run<false, true>(m, pm) : run<false, false>(m, pm); }
float tickVintage(Mem m, float pm) { return state<V6>(m).moved ? run<true, true>(m, pm) : run<true, false>(m, pm); }

// over when the key is up and every carrier has finished its last stage under the threshold of hearing
bool done(Mem m) {
    const V6& v = state<V6>(m);
    if (v.down) return false;
    const Alg& A = v.alg;
    for (int i = 0; i < OPS6; ++i)
        if (((A.out >> i) & 1) && (v.db ? v.op[i].db.ix < 4 && v.op[i].g > 1e-4f : v.op[i].eg.ix < 4 || v.op[i].g > 1e-4f)) return false;
    return true;
}

} // namespace

const Model FM6_CLEAN { "CLEAN", startClean, block, tickClean, false, done };
const Model FM6_VINTAGE { "VINTAGE", startVintage, block, tickVintage, false, done };

} // namespace kind
} // namespace s88
