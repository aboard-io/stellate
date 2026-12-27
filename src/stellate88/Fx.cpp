#include "Fx.h"
#include "Reverb.h"
#include "FxPack.h"
#include <algorithm>
#include <cmath>
#include "Maths.h"

namespace s88 {

namespace {
inline float fastTanh(float x) { // Pade approximation, exact enough for a drive stage
    if (x > 4.97f) return 1;
    if (x < -4.97f) return -1;
    const float x2 = x * x;
    return x * (135135 + x2 * (17325 + x2 * (378 + x2))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}
// WebAudio's StereoPannerNode on a stereo input
// (its two gains are the pan's alone: worked out once a block, not once a sample)
struct PanGains {
    float pan, gl, gr;
    explicit PanGains(float pn) : pan(pn) { const float x = pan <= 0 ? pan + 1 : pan; gl = s88m::cos(x * float(PI) / 2); gr = s88m::sin(x * float(PI) / 2); }
    void run(float& L, float& R) const {
        if (pan <= 0) { const float l = L + R * gl; R = R * gr; L = l; }
        else { const float r = R + L * gr; L = L * gl; R = r; }
    }
};
inline bool isVerb(int t) { return t == FX_HALL || t == FX_PLATE || t == FX_ROOM || t == FX_GATED || t == FX_SHIMMER; }
inline bool isEcho(int t) { return t == FX_ECHO || t == FX_PINGPONG || t == FX_TAPE; }
} // namespace

FxSlotProc::FxSlotProc() = default;
FxSlotProc::~FxSlotProc() = default;

void FxSlotProc::prepare(double rate, int one) {
    sr = rate;
    only = one;
    for (Near& b : bend) b.reset();
    // what the program runs on, and no more: a slot is made anew for another
    auto make = [&](auto& p, bool want) {
        if (!want) { p.reset(); return; }
        if (!p) p = std::make_unique<typename std::decay_t<decltype(p)>::element_type>();
        p->prepare(sr);
    };
    const bool all = only == ALL;
    make(verb, all || isVerb(only)); // (Reverb.cpp)
    make(echo, all || isEcho(only));
    make(rvs, all || only == FX_REVERSE);
    make(spring, all || only == FX_SPRING); // (FxPack.h)
    make(harm, all || only == FX_HARMONIZER);
    make(rotary, all || only == FX_ROTARY);
    make(dim, all || only == FX_SPACE);
    make(reso, all || only == FX_RESONATOR);
    for (auto& d : dl) if (all || only == FX_FLANGER) d.init(size_t(sr * 0.02)); else d.free();
    for (auto& d : ens) if (all || only == FX_ENSEMBLE) d.init(size_t(sr * 0.06)); else d.free();
    dirty = true;
    reset();
}

bool FxSlotProc::has(int t) const {
    switch (t) {
    case FX_REVERSE: return rvs != nullptr;
    case FX_SPRING: return spring != nullptr;
    case FX_HARMONIZER: return harm != nullptr;
    case FX_ROTARY: return rotary != nullptr;
    case FX_SPACE: return dim != nullptr;
    case FX_RESONATOR: return reso != nullptr;
    case FX_FLANGER: return !dl[0].buf.empty();
    case FX_ENSEMBLE: return !ens[0].buf.empty();
    default: return isVerb(t) ? verb != nullptr : isEcho(t) ? echo != nullptr : true;
    }
}

void FxSlotProc::reset() {
    if (verb) verb->reset();
    if (echo) echo->reset();
    if (rvs) rvs->reset();
    if (spring) spring->reset();
    if (harm) harm->reset();
    if (rotary) rotary->reset();
    if (dim) dim->reset();
    if (reso) reso->reset();
    ensSlow = ensFast = 0;
    lfo[0] = lfo[1] = lfo[2] = 0; // (a reset slot as a new one: its oscillators where they start)
    for (auto& d : dl) d.clear();
    for (auto& d : ens) d.clear();
    tone.reset();
    for (Near& b : bend) b.reset();
    lp2.reset();
    for (auto& b : aps) b.reset();
    phFb[0] = phFb[1] = 0;
    phNow = 0;
    for (int i = 0; i < 4; ++i) was[i] = p[i];
    hold[0] = hold[1] = 0;
    holdN = 0;
}

void FxSlotProc::restart() {
    if (verb) verb->restart();
    if (echo) echo->restart();
    ensSlow = ensFast = 0;
    lfo[0] = lfo[1] = lfo[2] = 0;
}

void FxSlotProc::set(const FxSlot& slot, double newBpm) {
    const int want = has(slot.type) ? slot.type : FX_OFF;
    float np[4];
    for (int i = 0; i < 4; ++i) np[i] = clampf(slot.p[i], 0, 100) / 100;
    for (int i = 0; i < 4; ++i) raw[i] = clampf(slot.p[i], 0, 100);
    const bool changed = want != type || np[0] != p[0] || np[1] != p[1] || np[2] != p[2] || np[3] != p[3]
        || slot.sync != sync || slot.div != div || (slot.sync && newBpm != bpm);
    if (!changed && !dirty) return;
    const bool other = want != type;
    if (other) reset();
    type = want;
    for (int i = 0; i < 4; ++i) { p[i] = np[i]; if (other) was[i] = np[i]; }
    sync = slot.sync; div = slot.div; bpm = newBpm;
    dirty = false;

    switch (type) {
    // the reverbs and echoes take their parameters (Reverb.cpp)
    case FX_HALL: case FX_PLATE: case FX_ROOM: case FX_GATED: case FX_SHIMMER:
        verb->set(type, p);
        break;
    case FX_REVERSE:
        rvs->set(p);
        break;
    case FX_ECHO: case FX_PINGPONG: case FX_TAPE:
        echo->set(type, p, sync, div, bpm);
        break;
    case FX_ENSEMBLE:
        lp2.lowpass(2000 + p[3] * 16000, 0.75, sr);
        break;
    case FX_CRUSHER:
        tone.lowpass(1200 + p[3] * 16000, 0.75, sr);
        break;
    case FX_DRIVE:
        tone.lowpass(1500 + p[1] * 15000, 0.75, sr);
        break;
    default: break;
    }
}

double FxSlotProc::lfoInc(double freeHz, int k) {
    if (!sync) return freeHz / sr;
    const double beats = RATE_SYNC_BEATS[std::clamp(div, 0, numRateSync - 1)];
    (void)k;
    return clkInc / (beats * 4);
}

// ENSEMBLE: the string machines' ensemble (bucket-brigade lines whose delays move with
// the sum of a slow chorus and a fast vibrato, their phases spread round the cycle), four lines a side, the right side's
// oscillators an eighth of a cycle on from the left's (as a stereo chorus runs its lines in antiphase). RATE moves both
// oscillators (the slow 0.25..3 Hz, the fast 5..8.5 Hz), DEPTH both depths, WIDTH how far apart the sides are, TONE the
// lines' low-pass (the BBD's clock filter, one a side after the lines). SYNC locks the slow oscillator to the bar.
void FxSlotProc::ensemble(const float* inL, const float* inR, float* outL, float* outR, int n) {
    constexpr int LINES = 4;
    const double slowHz = 0.25 + p[0] * 2.75, fastHz = 5 + p[0] * 3.5;
    const double dSlow = (0.0006 + p[1] * 0.0034) * sr, dFast = (0.00008 + p[1] * 0.00022) * sr, base = 0.0095 * sr;
    const float w = p[2];
    const double incSlow = sync ? lfoInc(slowHz, 0) : slowHz / sr, incFast = fastHz / sr;
    if (sync) { const double beats = RATE_SYNC_BEATS[std::clamp(div, 0, numRateSync - 1)]; ensSlow = clkPos / (beats * 4); ensSlow -= std::floor(ensSlow); }
    double co[2][LINES], so[2][LINES]; // each line's phase offset, as a rotation
    for (int c = 0; c < 2; ++c) for (int k = 0; k < LINES; ++k) { const double off = 2 * PI * (double(k) / LINES + c / 8.0); co[c][k] = s88m::cos(off); so[c][k] = s88m::sin(off); }
    // the two oscillators as rotations: their sin and cos taken once a block (at the first sample's phase), then turned
    // a step a sample (the phases still counted, for SYNC and the next block)
    const double rcS = s88m::cos(2 * PI * incSlow), rsS = s88m::sin(2 * PI * incSlow), rcF = s88m::cos(2 * PI * incFast), rsF = s88m::sin(2 * PI * incFast);
    double cs = s88m::cos(2 * PI * (ensSlow + incSlow)), ss = s88m::sin(2 * PI * (ensSlow + incSlow));
    double cf = s88m::cos(2 * PI * (ensFast + incFast)), sf = s88m::sin(2 * PI * (ensFast + incFast));
    for (int i = 0; i < n; ++i) {
        ens[0].push(inL[i]);
        ens[1].push(inR[i]);
        ensSlow += incSlow; if (ensSlow >= 1) ensSlow -= 1;
        ensFast += incFast; if (ensFast >= 1) ensFast -= 1;
        float side[2] = { 0, 0 };
        for (int c = 0; c < 2; ++c) {
            float acc = 0;
            for (int k = 0; k < LINES; ++k) {
                const double d = base + k * 0.0009 * sr + dSlow * (1 + ss * co[c][k] + cs * so[c][k]) + dFast * (1 + sf * co[c][k] + cf * so[c][k]);
                acc += ens[c].tap(d);
            }
            side[c] = lp2.run(acc, c);
        }
        // the sides, 1.19 each; WIDTH from mono to apart
        const float l = side[0] * 1.19f, r = side[1] * 1.19f, m = (l + r) * 0.5f;
        outL[i] = m + (l - m) * w;
        outR[i] = m + (r - m) * w;
        const double cs2 = cs * rcS - ss * rsS, cf2 = cf * rcF - sf * rsF;
        ss = ss * rcS + cs * rsS; cs = cs2;
        sf = sf * rcF + cf * rsF; cf = cf2;
    }
}

// A slot asleep: its input and its output both under -140 dBFS (QUIET) for half a second and the
// time its lines can hold a sound unheard (holds: an echo of a bar is silent for a bar), it is cleared and does no work,
// its output silence, until its input comes back (ENGINE-REVIEW change 7). Not bit-exact: a tail is cut off at -140 dB
// (a hall's takes 20 s or more to reach zero), below a 24-bit converter's floor. sleepOn: tests compare it off.
bool FxSlotProc::sleepOn = true;
double FxSlotProc::holds() const {
    switch (type) {
    case FX_ECHO: case FX_PINGPONG: case FX_TAPE: return echo->holds();
    case FX_REVERSE: return rvs->holds();
    default: return 0; // (the rest are heard, or done, well inside the half second)
    }
}
void FxSlotProc::process(const float* inL, const float* inR, float* outL, float* outR, int n) {
    constexpr float QUIET = 1e-7f;
    float in = 0;
    for (int i = 0; i < n; ++i) in = std::max(in, std::max(std::fabs(inL[i]), std::fabs(inR[i])));
    if (type != sleptType) { asleep = false; quietN = 0; sleptType = type; }
    if (asleep && in < QUIET && sleepOn) {
        std::fill(outL, outL + n, 0.f);
        std::fill(outR, outR + n, 0.f);
        return;
    }
    asleep = false;
    run(inL, inR, outL, outR, n);
    float out = 0;
    for (int i = 0; i < n; ++i) out = std::max(out, std::max(std::fabs(outL[i]), std::fabs(outR[i])));
    quietN = in < QUIET && out < QUIET ? quietN + n : 0;
    if (type != FX_OFF && quietN >= sr * 0.5 + holds() && sleepOn) { reset(); asleep = true; quietN = 0; }
}

void FxSlotProc::run(const float* inL, const float* inR, float* outL, float* outR, int n) {
    if (sync && (type == FX_ENSEMBLE || type == FX_FLANGER || type == FX_PHASER)) { // locked to the bar
        const double beats = RATE_SYNC_BEATS[std::clamp(div, 0, numRateSync - 1)];
        for (int k = 0; k < 3; ++k) { double ph = clkPos / (beats * 4) + k / 3.0; lfo[k] = ph - std::floor(ph) + 1e-9; }
    }
    switch (type) {
    // the reverbs and echoes (Reverb.cpp)
    case FX_HALL: case FX_PLATE: case FX_ROOM: case FX_GATED: case FX_SHIMMER:
        verb->process(inL, inR, outL, outR, n);
        return;
    // the effects pack (FxPack.h, section 37): the same programs the inserts run
    case FX_SPRING: case FX_HARMONIZER: case FX_ROTARY: case FX_SPACE: case FX_RESONATOR: {
        static const FxCtx none;
        const FxCtx& c = ctx ? *ctx : none;
        if (type == FX_SPRING) spring->process(raw, inL, inR, outL, outR, n, c);
        else if (type == FX_HARMONIZER) harm->process(raw, inL, inR, outL, outR, n, c);
        else if (type == FX_ROTARY) rotary->process(raw, inL, inR, outL, outR, n, c);
        else if (type == FX_SPACE) dim->process(raw, inL, inR, outL, outR, n, c);
        else reso->process(raw, inL, inR, outL, outR, n, c);
        return;
    }
    case FX_ECHO: case FX_PINGPONG: case FX_TAPE:
        echo->process(inL, inR, outL, outR, n);
        return;
    case FX_REVERSE:
        rvs->process(inL, inR, outL, outR, n);
        return;
    case FX_ENSEMBLE:
        ensemble(inL, inR, outL, outR, n);
        return;
    case FX_FLANGER: {
        const float each = 1.f / float(n), dg = (p[2] - was[2]) * each, dw = (p[1] - was[1]) * each, dm = (p[3] - was[3]) * each;
        for (int i = 0; i < n; ++i) {
            const float k = float(i + 1), g = (was[2] + dg * k) * 0.9f, deep = was[1] + dw * k, manual = was[3] + dm * k;
            lfo[0] += lfoInc(0.05 + p[0] * 3, 0);
            if (lfo[0] >= 1) lfo[0] -= 1;
            const double d = (0.001 + manual * 0.006 + s88m::sin(2 * PI * lfo[0]) * (0.0005 + deep * 0.003)) * sr;
            const float yl = dl[0].tap(d), yr = dl[1].tap(d);
            dl[0].push(inL[i] + yl * g);
            dl[1].push(inR[i] + yr * g);
            outL[i] = yl + inL[i];
            outR[i] = yr + inR[i];
        }
        for (int i = 0; i < 4; ++i) was[i] = p[i];
        return;
    }
    case FX_PHASER: {
        // Another number of stages comes in over 15 ms, both heard from the one chain; those that join it start empty.
        const int want = 2 + int(std::lround(p[3] * 4)) * 2;
        if (phNow == 0) { phNow = phOld = want; phIn = 1; }
        const float dIn = float(1 / (0.015 * sr)), each = 1.f / float(n), df = (p[2] - was[2]) * each, dw = (p[1] - was[1]) * each;
        for (int i = 0; i < n; i += 16) {
            const int m = std::min(16, n - i);
            lfo[0] += lfoInc(0.05 + p[0] * 4, 0) * m;
            if (lfo[0] >= 1) lfo[0] -= 1;
            if (phIn >= 1 && want != phNow) {
                phOld = phNow; phNow = want; phIn = 0;
                for (int k = phOld; k < phNow; ++k) aps[k].reset();
            }
            const int stages = phIn < 1 ? std::max(phOld, phNow) : phNow;
            const double hz = std::max(20.0, 700 + s88m::sin(2 * PI * lfo[0]) * (100 + (was[1] + dw * float(i + m)) * 1500));
            aps[0].allpass(hz, 1.0, sr); // (every stage's coefficients are the same: worked out once, a sine and a cosine)
            for (int k = 1; k < stages; ++k) aps[k].coefs(aps[0]);
            for (int j = i; j < i + m; ++j) {
                const float fbk = (was[2] + df * float(j + 1)) * 0.7f; // engine.js leaves FEEDBACK unused
                float l = inL[j] + phFb[0] * fbk, r = inR[j] + phFb[1] * fbk, ends[2][2] = {};
                for (int k = 0; k < stages; ++k) {
                    l = aps[k].run(l, 0); r = aps[k].run(r, 1);
                    if (phIn < 1) { if (k + 1 == phOld) { ends[0][0] = l; ends[0][1] = r; } if (k + 1 == phNow) { ends[1][0] = l; ends[1][1] = r; } }
                }
                if (phIn < 1) {
                    phIn = std::min(1.f, phIn + dIn);
                    const float x = phIn * phIn * (3 - 2 * phIn);
                    l = ends[0][0] + (ends[1][0] - ends[0][0]) * x; r = ends[0][1] + (ends[1][1] - ends[0][1]) * x;
                }
                phFb[0] = l; phFb[1] = r;
                outL[j] = l + inL[j];
                outR[j] = r + inR[j];
            }
        }
        for (int i = 0; i < 4; ++i) was[i] = p[i];
        return;
    }
    case FX_CRUSHER: case FX_DRIVE: {
        const bool crusher = type == FX_CRUSHER;
        const float steps = crusher ? s88m::pow(2.f, 2 + std::round((1 - p[0]) * 10)) : 0;
        const float drive = 1 + (crusher ? p[2] : p[0]) * 10;
        const float bite = crusher ? 1 : 1 - p[2] * 0.3f;
        const float gain = crusher ? 1 : p[3] * 1.4f;
        const int every = crusher ? 1 + int(p[1] * p[1] * 24) : 1; // RATE: sample-rate reduction (engine.js used it as a tone control)
        for (int i = 0; i < n; ++i) {
            float io[2] = { inL[i], inR[i] };
            if (--holdN <= 0) {
                holdN = every;
                if (!crusher) { // (the crusher's folding is its sound; the drive's is not)
                    for (int c = 0; c < 2; ++c) hold[c] = float(bend[c].run(curve::Bend(), double(io[c]) * drive)) * bite;
                } else
                for (int c = 0; c < 2; ++c) {
                    float x = fastTanh(clampf(io[c], -1, 1) * drive) * bite;
                    if (steps > 0) x = std::round(x * steps) / steps;
                    hold[c] = x;
                }
            }
            outL[i] = tone.run(hold[0], 0) * gain;
            outR[i] = tone.run(hold[1], 1) * gain;
        }
        return;
    }
    default:
        std::fill(outL, outL + n, 0.f);
        std::fill(outR, outR + n, 0.f);
    }
}

} // namespace s88
