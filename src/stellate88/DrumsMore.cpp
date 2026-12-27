// The drum machines of docs/CLONES.md, each voice its circuit's way of making sound. What is published of a voice is in
// docs/CLASSICS.md and tests/classics.cpp holds it to that; what is not is ours, and is said to be.
//   FLY   (MAYFLY)         a small analogue box on batteries. Resonators rung by a trigger that sags when many are struck at once,
//                          and six square waves, always running, through a band and an amplifier. BEND pulls the six apart
//   SB    (SIDEBOARD)      the preset box: soft triggers, noise through bands, a scrape
//   JQ    (JACQUARD)       coils and condensers. A coil that swings wide saturates: its pitch goes up. BEND is how far
//   LG    (LOOKING GLASS)  the digital one: nothing here is a recording. Each voice is worked out at 28 thousand steps a second,
//                          kept in 8 bits by a mu-law, and played by a clock that TUNE turns, with no filter after most of them,
//                          so what is above half the clock comes back below it. GRIT is fewer bits
//   CS    (CASCADE)        a triangle that falls, and noise through a 24 dB filter, one circuit for all five. BEND is how far it
//                          falls, GRIT the click of the stick
// No two hits of the analogue four are quite the same: each has its own LUCK, a trigger that comes soon after another finds its
// condenser half empty (SINCE), and struck with others it is a little lower (LOAD). The digital one repeats itself exactly, but
// for its hats, whose loop never stops and is only let through.
#include "Drums.h"
#include <initializer_list>
#include "DrumParts.h"
#include "Model.h"

namespace s88 {
using namespace drum;
namespace {
constexpr int FIRST = DR_RIDE + 1;
/** what brings each voice to about half of full scale without an accent */
const float LEVEL[DR_COUNT - FIRST] = {
    0.468f, 0.542f, 0.571f, 1.745f, 1.402f, 1.193f,
    0.571f, 0.595f, 0.694f, 0.382f, 0.876f, 1.167f, 0.447f, 0.864f, 0.513f, 0.614f, 0.289f, 0.633f,
    0.803f, 0.679f, 0.758f, 0.743f, 1.081f, 0.562f, 0.393f,
    0.579f, 0.568f, 0.648f, 0.755f, 0.747f, 0.518f, 1.277f, 0.617f, 0.586f, 0.667f, 2.483f, 1.010f, 1.296f,
    0.680f, 0.587f, 0.529f, 0.904f, 0.704f, 0.655f };

const double SIX[6] = { 245, 306, 365, 415, 437, 619 }; // (simulated from the circuit: docs/CLONES.md)
constexpr double SIX_MID = 384;                         // (their geometric middle)
constexpr double CLOCK = 28000, LOOP = 32768;           // the steps a second the digital one was made at, and its hats' loop

inline float db(double x) { return float(s88m::pow(10., x / 20)); }
inline double lerpLog(double lo, double hi, double x) { return lo * s88m::pow(hi / lo, x); }

/** a ring: resonator N at HZ falling to a tenth in T20 s, and what a trigger of TAU needs in front of it to ring it to 1 */
float ring(DrumState& s, int n, double hz, double t20, double tau, double sr) { const double q = std::max(.6, qOf(t20, hz)); tuneTo(s, n, hz, q, sr); return strike(hz, q, tau); }

void look(DrumState& s, const DrumParams& p, bool first) {
    const double sr = p.sr, D = std::max(.05f, p.decay), tone = p.tone, snap = p.snap;
    if (first) { s.luck = noise(s.rng) * .5f + noise(s.rng) * .5f; s.step = std::sqrt(sr / 48000); } // (STEP: a hiss spread over more samples a second is as loud)
    const double T = p.tune * (1 + .004 * s.luck);
    // the trigger: higher with an accent, lower for a condenser not yet full and for a supply that others are pulling on
    const double hit = (1 + 1.9 * p.accent) * (1 + .05 * s.luck) * (1 - .5 * s88m::exp(-s.since / .035)) * (1 - .16 * std::min(1.f, s.load));
    auto env = [&](int i, double tau, double top = 1) { s.m[i] = fall(tau, sr); if (first) s.e[i] = float(top); };
    auto six = [&](double times, double apart) { // the six oscillators, from where they have come to
        for (int i = 0; i < 6; ++i) {
            const double f = SIX_MID * s88m::pow(SIX[i] / SIX_MID, 1 + apart) * times * p.tune;
            s.inc[i] = f / sr; if (first) s.ph[i] = frac(f * std::max(0., s.at));
        }
    };
    switch (p.model) {
    // ---- MAYFLY
    case DR_FLY_KICK: { // two resonators, 60 Hz with a Q of 7 and 130 with 3
        env(0, .0009, hit); env(1, .0855 / T20 * D);
        s.g[1] = ring(s, 1, 130 * T, .0169 * std::sqrt(D), .0009, sr) * float(.15 + .9 * tone);
        s.g[2] = float(60 * T); s.g[3] = float(7 * D); s.g[0] = strike(60 * T, 7 * D, .0009); s.g[4] = float(.1 + .7 * snap); pole(s, 2, 2600, sr);
        break;
    }
    case DR_FLY_SNARE: {
        env(0, .0007, hit); env(1, .075 / T20 * D * (.7 + .6 * snap), hit); env(2, .05 / T20 * D);
        s.g[2] = float(190 * T); s.g[3] = float(qOf(.05 * D, 190 * T)); s.g[0] = strike(190 * T, s.g[3], .0007);
        tuneTo(s, 1, lerpLog(1300, 4200, tone), .8, sr); tuneTo(s, 2, 9000, .7, sr); s.g[4] = float(snap * 1.5);
        break;
    }
    case DR_FLY_TOM: {
        const double f = 150 * T, t = .13 * D * std::sqrt(150 / f);
        env(0, .0008, hit); env(1, t * .7 / T20, hit); env(2, t / T20);
        s.g[2] = float(f); s.g[3] = float(qOf(t, f)); s.g[0] = strike(f, s.g[3], .0008); s.g[4] = float(snap * .5); s.g[5] = float(.05 + .4 * tone); tuneTo(s, 1, 5 * f, .8, sr);
        break;
    }
    case DR_FLY_CLOSED: case DR_FLY_OPEN: case DR_FLY_CYMBAL: {
        const bool cym = p.model == DR_FLY_CYMBAL, shut = p.model == DR_FLY_CLOSED;
        six(1, p.bend * 1.6); env(0, (shut ? .045 : cym ? .70 : .30) / T20 * D, hit); env(1, .24 / T20 * D, hit);
        const double wide = 1 + 1.4 * p.bend; // (pulled apart, the doors they leave by stand open further down, and each is heard by itself)
        tuneTo(s, 0, lerpLog(5600, 10500, tone) / wide, 2 / s88m::pow(wide, .7), sr); tuneTo(s, 1, 3300 / wide, 1.8, sr); tuneTo(s, 2, (shut ? 7200 : 6200) / wide, .9, sr); s.g[0] = float(.1 + .5 * snap); if (cym) tuneTo(s, 3, lerpLog(3600, 9800, tone), .6, sr);
        break;
    }
    // ---- SIDEBOARD
    case DR_SB_KICK: env(0, .0028, hit); env(1, .11 / T20 * D); s.g[0] = ring(s, 0, 64 * T, .11 * D, .0028, sr); pole(s, 1, lerpLog(140, 2400, tone), sr); s.g[1] = float(.3 * snap); break;
    case DR_SB_SNARE:
        env(0, .0012, hit); env(1, .10 / T20 * D, hit); s.g[0] = ring(s, 0, 225 * T, .045 * D, .0012, sr); s.g[1] = ring(s, 1, 410 * T, .028 * D, .0012, sr) * .5f;
        tuneTo(s, 2, lerpLog(1500, 5200, tone), .75, sr); s.g[2] = float(1.5 * snap); s.g[3] = .0018f;
        break;
    case DR_SB_RIM: env(0, .0002, hit); env(1, .012 / T20 * D); s.g[0] = ring(s, 0, 1720 * T, .011 * D, .0002, sr); s.g[1] = ring(s, 1, 540 * T, .012 * D, .0002, sr) * float(tone * 1.4); break;
    case DR_SB_CLAVES: env(0, .0002, hit); env(1, .032 / T20 * D); s.g[0] = ring(s, 0, 2350 * T, .032 * D, .0002, sr); break;
    case DR_SB_HAT: env(0, .045 / T20 * D, hit); tuneTo(s, 0, 7800 * T * (.6 + .8 * tone), 1.4, sr); s.g[0] = .0012f; break;
    case DR_SB_CYMBAL: // (a little of METAL's three notes is under its noise)
        for (int i = 0; i < 3; ++i) { const double f[3] = { 892, 1214, 1669 }; s.inc[i] = f[i] * T / sr; if (first) s.ph[i] = frac(f[i] * T * std::max(0., s.at)); }
        env(0, .28 / T20 * D, hit); env(1, .09 / T20, hit); tuneTo(s, 0, 3650 * T, 5, sr); tuneTo(s, 1, 5400 * T, 6, sr); tuneTo(s, 2, 8300 * T, 4, sr); s.g[0] = float(1.5 * (1 - tone)); s.g[1] = float(.2 + .9 * tone); s.g[2] = .002f;
        break;
    case DR_SB_MARACAS: env(0, .036 / T20 * D, hit); tuneTo(s, 0, 6400 * T * (.6 + .8 * tone), 1.8, sr); s.g[0] = float(.003 + .010 * (1 - snap)); break;
    case DR_SB_COWBELL: {
        s.inc[0] = 562 * T / sr; s.inc[1] = 845 * T / sr; env(0, .012, hit * .7); env(1, .13 / T20 * D, hit * .5); tuneTo(s, 0, 1150 * T * s88m::pow(2., tone - .5), 1.6, sr);
        break;
    }
    case DR_SB_BONGO: { const double f = 400 * T, t = .062 * D * std::sqrt(400 / f); env(0, .0009, hit); env(1, t / T20); s.g[2] = float(f); s.g[3] = float(qOf(t, f)); s.g[0] = strike(f, s.g[3], .0009); s.g[5] = .06f; env(2, .003, hit); s.g[4] = float(.5 * snap); tuneTo(s, 1, 2600, .8, sr); break; }
    case DR_SB_TAMB: env(0, .15 / T20 * D, hit); env(1, .012 / T20, hit); tuneTo(s, 0, 7300 * T * (.7 + .6 * tone), 2.6, sr); tuneTo(s, 1, 10400 * T, 5, sr); s.g[1] = float(snap * 1.6); break;
    case DR_SB_GUIRO: // a stick over notches: a train of ticks that hurries, each ringing the wood
        env(0, .0006, first ? hit : 0); env(1, .19 * D); tuneTo(s, 0, 2900 * T, 4.5, sr); tuneTo(s, 1, 5200 * T, 3, sr); s.g[0] = float(hit); s.g[1] = float(.19 * D); s.g[2] = float(.3 + 1.2 * tone);
        break;
    case DR_SB_METAL: { const double f[3] = { 892, 1214, 1669 }; for (int i = 0; i < 3; ++i) { s.inc[i] = f[i] * p.tune / sr; if (first) s.ph[i] = frac(f[i] * p.tune * std::max(0., s.at)); } env(0, .085 / T20 * D, hit); tuneTo(s, 0, lerpLog(3000, 7800, tone), 1.8, sr); break; }
    // ---- JACQUARD
    case DR_JQ_KICK: case DR_JQ_TOM: {
        const bool k = p.model == DR_JQ_KICK; const double f = (k ? 56 : 170) * T, t = (k ? .23 : .14) * D * (k ? 1 : std::sqrt(170 / f));
        env(0, k ? .0022 : .0010, hit); env(1, t / T20); env(2, .0035, hit); s.g[2] = float(f); s.g[3] = float(qOf(t, f)); s.g[0] = strike(f, s.g[3], k ? .0022 : .0010); s.g[4] = float(.4 * snap); s.g[5] = float((.05 + .5 * p.bend) * (k ? .5 : 1)); tuneTo(s, 1, lerpLog(600, 5000, tone), .8, sr);
        break;
    }
    case DR_JQ_SNARE:
        env(0, .0010, hit); env(1, .11 / T20 * D, hit); env(2, .05 / T20 * D); s.g[2] = float(238 * T); s.g[3] = float(qOf(.05 * D, 238 * T)); s.g[0] = strike(238 * T, s.g[3], .0010) * .8f; s.g[4] = float(1.7 * snap); s.g[5] = float(.05 + .5 * p.bend); tuneTo(s, 1, lerpLog(1700, 6200, tone), 1.3, sr);
        break;
    case DR_JQ_WOOD: { const double f = 1450 * T, t = .019 * D * s88m::pow(1450 / f, .4); env(0, .00025, hit); env(1, t / T20); s.g[2] = float(f); s.g[3] = float(qOf(t, f)); s.g[0] = strike(f, s.g[3], .00025); s.g[4] = 0; s.g[5] = float(.02 + .3 * p.bend); env(2, .001); tuneTo(s, 1, 3000, 1, sr); break; }
    case DR_JQ_SHAKER: env(0, .042 / T20 * D, hit); tuneTo(s, 0, 6100 * T * (.6 + .8 * tone), 2.2, sr); s.g[0] = float(.0015 + .009 * (1 - snap)); break;
    case DR_JQ_CYMBAL: env(0, .50 / T20 * D, hit); env(1, .20 / T20 * D, hit); tuneTo(s, 0, 3100 * T, 7, sr); tuneTo(s, 1, 5650 * T, 7, sr); tuneTo(s, 2, 9200 * T, 5, sr); s.g[0] = float(1.6 * (1 - tone)); s.g[1] = float(.3 + 1.6 * tone); s.g[2] = .0008f; break;
    case DR_JQ_BELL: env(0, .0003, hit); env(1, .26 / T20 * D); s.g[0] = ring(s, 0, 815 * T, .26 * D, .0003, sr); s.g[1] = ring(s, 1, 1236 * T, .20 * D, .0003, sr) * float(.2 + 1.2 * tone); break;
    // ---- CASCADE
    case DR_CS_KICK: case DR_CS_SNARE: case DR_CS_TOM: {
        const bool k = p.model == DR_CS_KICK, sn = p.model == DR_CS_SNARE; const double t = (k ? .26 : sn ? .20 : .42) * D;
        env(0, t / T20, hit); env(1, std::max(.006, t * .28 / T20 * 1.4)); env(2, .0016, hit); // (its amplifier, its fall, the stick)
        s.g[0] = float((k ? 50 : sn ? 172 : 104) * T); s.g[1] = float(3.2 * p.bend * (1 + .5 * p.accent)); s.g[2] = float(s88m::cos(snap * PI / 2)); s.g[3] = float(s88m::sin(snap * PI / 2) * (sn ? 1.5 : 1.2)); s.g[4] = float(p.grit * 1.6); s.g[5] = float(lerpLog(180, 13000, tone) * (1 + .6 * p.accent));
        break;
    }
    case DR_CS_CLOSED: case DR_CS_OPEN: case DR_CS_CYMBAL: {
        const bool shut = p.model == DR_CS_CLOSED, cym = p.model == DR_CS_CYMBAL; const double t = (shut ? .050 : cym ? .74 : .38) * D;
        six(cym ? 4.1 : 5.3, .35); env(0, t / T20, hit); env(1, std::max(.01, t * .35)); s.g[0] = float(lerpLog(cym ? 2600 : 4200, 12000, tone)); s.g[1] = float(2.2 * p.bend); s.g[2] = float(1 - snap); s.g[3] = float(snap * 1.1); tuneTo(s, 1, cym ? 1800 : 4800, .8, sr);
        break;
    }
    default: break;
    }
}

inline float hiss(DrumState& s) { return noise(s.rng) * float(s.step); }
/** a resonator whose pitch leans on how wide it swings; its settings are in g[2] (Hz), g[3] (Q) and g[5] (how far) */
inline float lean(DrumState& s, float in, double sr, float bend) {
    if (s.tick % 4 == 1) tuneTo(s, 0, s.g[2] * (1 + s.g[5] * std::min(2.2f, s.g[7])) * bend, s.g[3], sr);
    const float y = pass(s, 0, in, BAND);
    s.g[7] += (std::fabs(y) - s.g[7]) * (std::fabs(y) > s.g[7] ? float(2400 / sr) : float(14 / sr));
    return y;
}

// ======================================================================= LOOKING GLASS: one step of what would be in its memory
inline float hash(uint32_t i) { i = (i ^ 0x9e3779b9u) * 0x85ebca6bu; i ^= i >> 13; i *= 0xc2b2ae35u; i ^= i >> 16; return float(int32_t(i)) / 2147483648.f; }
// sin(2 pi ph), to 4 parts in a million: far under eight bits, and a hat asks for fourteen of them a step
inline float near(double ph) { if (ph > .5) ph -= 1; if (ph > .25) ph = .5 - ph; else if (ph < -.25) ph = -.5 - ph; const double a = TWO_PI * ph, b = a * a; return float(a * (1 - b / 6 * (1 - b / 20 * (1 - b / 42 * (1 - b / 72))))); } // (PH: -.5 to 1.5)
inline float sine(double ph) { return near(ph); }

/** the filters and the falls of a voice, set once, at the hit: they are in the memory, so no knob moves them */
void cut(DrumState& s, int model) {
    const double R = CLOCK; auto env = [&](int i, double t20, double top = 1) { s.m[i] = fall(t20 / T20, R); s.e[i] = float(top); };
    auto modes = [&](int n, double lo, double hi, double ms) { for (int i = 0; i < n; ++i) { const double u = (i + .4 * s88m::sin(i * 2.399963 + .7)) / (n - 1), f = lo * s88m::pow(hi / lo, std::clamp(u, 0., 1.)); tuneTo(s, i, f, std::min(500., PI * f * ms * s88m::pow(2500 / f, .45)), R); } };
    for (double& x : s.ph) x = 0;
    s.rng = 0x51a7u + uint32_t(model) * 7919u;
    switch (model) {
    case DR_LG_KICK: env(1, .030); env(2, .26); env(3, .012); tuneTo(s, 0, 2600, .8, R); break;
    case DR_LG_SNARE: env(1, .07); env(2, .16); env(3, .02); env(4, .05); tuneTo(s, 0, 1900, .7, R); tuneTo(s, 1, 6200, 1.2, R); tuneTo(s, 2, 9000, .7, R); break;
    case DR_LG_CLAP: env(1, .010); env(2, .16); tuneTo(s, 0, 1250, 1.7, R); tuneTo(s, 1, 2700, 1.1, R); s.g[6] = 0; break;
    case DR_LG_TOM: case DR_LG_CONGA: { const bool t = model == DR_LG_TOM; env(1, t ? .06 : .02); env(2, t ? .50 : .22); env(3, t ? .16 : .07); env(4, .010); tuneTo(s, 0, t ? 1800 : 3200, .8, R); break; }
    case DR_LG_STICK: env(1, .003); env(2, .05); tuneTo(s, 0, 520, 12, R); tuneTo(s, 1, 1710, 46, R); tuneTo(s, 2, 3950, 50, R); break;
    case DR_LG_BELL: env(1, .02); env(2, .30); env(3, .10); break;
    case DR_LG_CABASA: env(1, .07); tuneTo(s, 0, 7600, 1.3, R); tuneTo(s, 1, 4300, .8, R); break;
    case DR_LG_TAMB: env(1, .20); env(2, .02); modes(6, 5200, 12600, .03); break;
    case DR_LG_CRASH: env(1, .010); env(2, .20); env(3, .95); modes(14, 460, 12800, .22); tuneTo(s, 20, 5600, .7, R); break;
    case DR_LG_RIDE: env(1, .004); env(2, .06); env(3, 1.1); modes(14, 610, 12400, .34); tuneTo(s, 20, 7000, .8, R); break;
    default: break;
    }
}
/** its next step, and where the loop of the hats has come to */
float memory(DrumState& s, int model, double when) {
    const double r = 1 / CLOCK; float x = 0; const float n = noise(s.rng);
    switch (model) {
    case DR_LG_KICK: s.ph[1] = frac(s.ph[1] + 54 * (1 + 1.9 * s.e[1]) * r); x = sine(s.ph[1]) * s.e[2] * .92f + pass(s, 0, n, BAND) * s.e[3] * .9f; break;
    case DR_LG_SNARE:
        s.ph[1] = frac(s.ph[1] + 186 * (1 + .35 * s.e[3]) * r); s.ph[2] = frac(s.ph[2] + 331 * (1 + .2 * s.e[3]) * r);
        x = sine(s.ph[1]) * s.e[1] * .55f + sine(s.ph[2]) * s.e[4] * .35f + (pass(s, 0, n, HIGH) * .30f + pass(s, 1, n, BAND) * .55f) * s.e[2] * std::min(1.f, .45f + float(s.t * 60)) + pass(s, 2, n, HIGH) * s.e[3] * .3f;
        break;
    case DR_LG_CLAP: { // hands that are not together, and the room
        static const double at[4] = { 0, .0093, .0174, .0282 }; const int k = int(s.g[6]); if (k < 4 && s.step * r >= at[k]) { s.e[1] = k == 3 ? 1.1f : .75f + .1f * float(k); s.g[6] += 1; }
        x = (pass(s, 0, n, BAND) * 1.6f + pass(s, 1, n, BAND) * .7f) * (s.e[1] + (k > 3 ? .42f * s.e[2] : 0.f)); break;
    }
    case DR_LG_CLOSED: case DR_LG_OPEN: { // a loop that is always going round: only its address is known
        // (each of its fourteen sines goes a whole number of times round in the loop, so where one is, is a whole number of steps too)
        static const struct Rounds { uint32_t one[7], two[7]; Rounds() { const double f[7] = { 3187, 4111, 5237, 6373, 7561, 9013, 10831 }; for (int i = 0; i < 7; ++i) { const double k = std::round(f[i] * LOOP / CLOCK); one[i] = uint32_t(k); two[i] = uint32_t(std::round(k * .377)); } } } round;
        constexpr uint32_t END = uint32_t(LOOP) - 1; const uint32_t a = uint32_t(int64_t(when * CLOCK)) & END;
        for (int i = 0; i < 7; ++i) x += near(double(a * round.one[i] & END) / LOOP + .09 * near(double(a * round.two[i] & END) / LOOP)) * (i & 1 ? -.12f : .12f);
        const uint32_t i = a; x += (hash(i) - hash((i + uint32_t(LOOP) - 1) % uint32_t(LOOP))) * .22f; break;
    }
    case DR_LG_TOM: case DR_LG_CONGA: {
        const bool t = model == DR_LG_TOM; const double f = (t ? 112 : 205) * (1 + (t ? .28 : .10) * s.e[1]) * r; s.ph[1] = frac(s.ph[1] + f); s.ph[2] = frac(s.ph[2] + f * (t ? 1.59 : 2.23)); s.ph[3] = frac(s.ph[3] + f * (t ? 2.14 : 3.31));
        x = sine(s.ph[1]) * s.e[2] * .72f + sine(s.ph[2]) * s.e[3] * .28f + sine(s.ph[3]) * s.e[4] * .3f + pass(s, 0, n, BAND) * s.e[4] * (t ? .7f : .9f); break;
    }
    case DR_LG_STICK: { const float h = n * s.e[1] * 5; x = pass(s, 0, h, BAND) * 1.2f + pass(s, 1, h, BAND) * 2.4f + pass(s, 2, h, BAND) * 1.4f; break; }
    case DR_LG_BELL: s.ph[1] = frac(s.ph[1] + 563 * r); s.ph[2] = frac(s.ph[2] + 847 * r); x = (float(s88m::tanh(2.2 * sine(s.ph[1]))) * .42f + float(s88m::tanh(2.2 * sine(s.ph[2]))) * .48f) * (s.e[2] * .6f + s.e[3] * .4f) + n * s.e[1] * .2f; break;
    case DR_LG_CABASA: { const float up = std::min(1.f, float(s.step * r / .018)); x = (pass(s, 0, n, BAND) * 1.0f + pass(s, 1, n, HIGH) * .35f) * (up * up * (.35f + .65f * (up < 1 ? 1.f : 0.f)) + (up < 1 ? 0.f : .65f * s.e[1] * 2.2f)); break; }
    case DR_LG_TAMB: { const double q = s.step * r; const float rattle = float(.55 + .45 * s88m::sin(TWO_PI * 38 * q) * s88m::exp(-q * 14)); float m = 0; for (int i = 0; i < 6; ++i) m += pass(s, i, n, BAND); x = m * (s.e[1] * rattle + s.e[2] * .5f) * 5.f; break; }
    case DR_LG_CRASH: case DR_LG_RIDE: {
        const bool ride = model == DR_LG_RIDE; const float push = n * (s.e[1] * (ride ? 12.f : 7.f) + (ride ? .10f : .55f) * s.e[2]); float m = 0; for (int i = 0; i < 14; ++i) m += pass(s, i, push, BAND) * (i & 1 ? -1.f : 1.f);
        x = m * (ride ? 1.f : .7f) + pass(s, 20, n, HIGH) * (ride ? .10f * s.e[3] + .25f * s.e[2] : .42f * s.e[3] + .2f * s.e[2]); break;
    }
    default: break;
    }
    for (int i = 1; i < 6; ++i) s.e[i] *= s.m[i];
    s.step += 1;
    return x;
}
/** eight bits by a mu-law: fine near nothing, coarse where it is loud. N: how many steps to the top */
inline float word(float x, float n) {
    const float a = std::min(1.f, std::fabs(x));
    const float c = std::round(float(s88m::log(1 + 255. * a) / 5.545177444479562) * n) / n;
    return std::copysign(float((s88m::exp(c * 5.545177444479562) - 1) / 255), x);
}
constexpr bool filtered(int m) { return m == DR_LG_KICK || m == DR_LG_TOM || m == DR_LG_CONGA; }

constexpr double MOST_STEPS = 4; // (in a sample: the clock goes no faster, or a voice bent upwards costs ten times what it does at rest)

float glass(DrumState& s, const DrumParams& p, float bend, float& amp) {
    const bool hat = p.model == DR_LG_CLOSED || p.model == DR_LG_OPEN;
    if (s.t == 0) { cut(s, p.model); s.e[0] = 1; s.ph[0] = 1; s.held = 0; s.g[5] = 0; }
    if (s.tick == 0) {
        static const float len[DR_LG_RIDE - DR_LG_KICK + 1] = { .42f, .30f, .32f, .050f, .34f, .70f, .16f, .34f, .32f, .16f, .30f, 1.25f, 1.35f };
        s.m[0] = fall(len[p.model - DR_LG_KICK] / T20 * p.decay, p.sr); // (the amplifier after it, which is all a hat's length is)
        s.g[0] = std::max(1.f, std::round(127.f / float(s88m::exp2(double(p.grit) * 4.5)))); // (GRIT takes bits away)
        if (filtered(p.model)) tuneTo(s, 24, lerpLog(500, 9000, p.tone) * (.35 + .65 * s.e[0]) * (1 + .4 * p.accent), .75, p.sr);
    }
    // the steps this sample passes. Each is a corner, rounded so that the images of it are the clock's and not our own
    float y = s.g[5]; s.g[5] = 0; const double inc = std::min(MOST_STEPS, CLOCK * p.tune * bend / p.sr); s.ph[0] += inc; float now = s.held;
    while (s.ph[0] >= 1) {
        s.ph[0] -= 1; const float d = std::min(1.f, float(s.ph[0] / inc)); const float next = word(memory(s, p.model, hat ? s.at + s.t * p.tune : 0) * .8f, s.g[0]), by = next - s.held;
        y += by * .5f * d * d; s.g[5] -= by * .5f * (1 - d) * (1 - d); s.held = next;
    }
    s.g[5] += s.held; if (s.t == 0) y = now;
    if (filtered(p.model)) y = pass(s, 24, y, LOW);
    amp = hat ? s.e[0] : s.e[0] * std::min(1.f, 30 * std::max({ s.e[1], s.e[2], s.e[3], s.e[4] })); s.e[0] *= s.m[0];
    return y * s.e[0] * float(1 + 1.6 * p.accent); // (an accent here is only louder: nothing in the memory can change)
}
} // namespace

float moreDrums(DrumState& s, const DrumParams& p, float pm) {
    const double sr = p.sr, t = s.t; const float bend = 1 + std::clamp(pm, -.9f, 8.f); float y = 0, amp = 0;
    if (p.model >= DR_LG_KICK && p.model <= DR_LG_RIDE) { y = glass(s, p, bend, amp); s.tick = (s.tick + 1) % EVERY; }
    else {
        if (s.tick == 0) look(s, p, s.t == 0);
        s.tick = (s.tick + 1) % EVERY;
        const auto up = [&](float secs) { const float u = std::min(1.f, float(t / secs)); return u * (2 - u); };
        switch (p.model) {
        case DR_FLY_KICK: {
            s.g[5] = .09f; const float a = lean(s, s.e[0] * s.g[0], sr, bend), b = pass(s, 1, s.e[0] * s.g[1], BAND);
            y = a + b * .5f + low1(s, 2, s.e[0]) * s.g[4]; amp = s.e[1]; break;
        }
        case DR_FLY_SNARE: { s.g[5] = .12f; const float n = hiss(s), a = lean(s, s.e[0] * s.g[0], sr, bend); y = a * .75f + pass(s, 2, pass(s, 1, n, HIGH), LOW) * s.e[1] * s.g[4] * .55f; amp = std::max(s.e[1], s.e[2]); break; }
        case DR_FLY_TOM: case DR_SB_BONGO: case DR_JQ_KICK: case DR_JQ_TOM: case DR_JQ_WOOD: {
            const float a = lean(s, s.e[0] * s.g[0], sr, bend); const bool coil = p.model == DR_JQ_KICK || p.model == DR_JQ_TOM || p.model == DR_JQ_WOOD, fly = p.model == DR_FLY_TOM;
            const float body = coil ? float(s88m::tanh(a * (1 + 1.6f * p.bend)) / (1 + .5f * p.bend)) : a;
            y = body * .85f + pass(s, 1, hiss(s), LOW) * (fly ? s.e[1] : s.e[2]) * s.g[4]; amp = fly ? s.e[2] : s.e[1]; break;
        }
        case DR_JQ_SNARE: { const float a = float(s88m::tanh(lean(s, s.e[0] * s.g[0], sr, bend) * (1 + p.bend))); y = a * .7f + pass(s, 1, hiss(s), BAND) * s.e[1] * s.g[4]; amp = std::max(s.e[1], s.e[2]); break; }
        case DR_FLY_CLOSED: case DR_FLY_OPEN: case DR_FLY_CYMBAL: {
            float m = 0; for (int i = 0; i < 6; ++i) { turn(s.ph[i], s.inc[i]); m += pulse(s.ph[i], s.inc[i]); }
            m = m / 6 + hiss(s) * s.g[0] * .25f; const float hi = swing(pass(s, 0, m, BAND) * 3.f) * s.e[0]; float x = hi;
            if (p.model == DR_FLY_CYMBAL) { // (the long one is driven less, as it falls less still, and what is over the bands is worn down: it was harsh for as long as it rang)
                const float e = s.e[0], soft_ = std::sqrt(std::min(1.f, std::max(0.f, e))), drive = 1 + 1.2f * soft_; x = pass(s, 3, swing(pass(s, 0, m, BAND) * drive) * (3.f / drive) * e * 2.7f + swing(pass(s, 1, m, BAND) * drive) * (2.5f / drive) * s.e[1] * .72f, LOW);
            }
            y = (p.model == DR_FLY_CYMBAL ? x * .7f + pass(s, 2, x, HIGH) * .3f : pass(s, 2, x, HIGH)) * up(.0004f); amp = s.e[0]; break;
        }
        case DR_SB_KICK: { const float r = pass(s, 0, s.e[0] * s.g[0] * bend, BAND); y = low1(s, 1, r + s.e[0] * s.g[1]); amp = s.e[1]; break; }
        case DR_SB_SNARE: { const float n = hiss(s); y = pass(s, 0, s.e[0] * s.g[0], BAND) * .55f + pass(s, 1, s.e[0] * s.g[1], BAND) * .5f + pass(s, 2, n, HIGH) * s.e[1] * s.g[2] * up(s.g[3]) * .42f; amp = s.e[1]; break; }
        case DR_SB_RIM: y = swing(pass(s, 0, s.e[0] * s.g[0], BAND) + pass(s, 1, s.e[0] * s.g[1], BAND)); amp = s.e[1]; break;
        case DR_SB_CLAVES: y = pass(s, 0, s.e[0] * s.g[0], BAND); amp = s.e[1]; break;
        case DR_SB_HAT: y = pass(s, 0, hiss(s), HIGH) * s.e[0] * up(s.g[0]); amp = s.e[0]; break;
        case DR_SB_CYMBAL: case DR_JQ_CYMBAL: { float n = hiss(s); if (p.model == DR_SB_CYMBAL) { float m = 0; for (int i = 0; i < 3; ++i) { turn(s.ph[i], s.inc[i]); m += pulse(s.ph[i], s.inc[i]); } n = .8f * n + .25f * m; } y = ((pass(s, 0, n, BAND) + pass(s, 1, n, BAND)) * s.e[0] * s.g[0] + pass(s, 2, n, BAND) * (p.model == DR_SB_CYMBAL ? s.e[0] * .7f + s.e[1] * .4f : s.e[0] * .5f + s.e[1] * .6f) * s.g[1]) * up(s.g[2]); amp = s.e[0]; break; }
        case DR_SB_MARACAS: case DR_JQ_SHAKER: y = pass(s, 0, hiss(s), BAND) * s.e[0] * up(s.g[0]); amp = s.e[0]; break;
        case DR_SB_COWBELL: turn(s.ph[0], s.inc[0] * bend); turn(s.ph[1], s.inc[1] * bend); y = pass(s, 0, swing((pulse(s.ph[0], s.inc[0] * bend) + pulse(s.ph[1], s.inc[1] * bend)) * .6f) * (s.e[0] + s.e[1]), BAND); amp = std::max(s.e[0], s.e[1]); break;
        case DR_SB_TAMB: { // two shakes of the jingles, the second after 26 ms
            if (t >= .026 && s.g[6] == 0) { s.g[6] = 1; s.e[1] = .7f; } const float n = hiss(s); y = (pass(s, 0, n, BAND) + pass(s, 1, n, BAND) * .8f) * (s.e[0] * .55f + s.e[1] * s.g[1]) * up(.0006f); amp = std::max(s.e[0], s.e[1]); break;
        }
        case DR_SB_GUIRO: {
            const bool on = t < s.g[1]; if (on) { s.ph[0] += (62 + 70 * t / s.g[1]) / sr; if (s.ph[0] >= 1) { s.ph[0] -= 1; s.e[0] = s.g[0] * (.7f + .3f * float(t / s.g[1])) * (1 + .2f * hiss(s)); } }
            const float x = s.e[0] * (1 + hiss(s)) * 3.f; y = pass(s, 0, x, BAND) + pass(s, 1, x, BAND) * s.g[2]; amp = on ? 1.f : s.e[0]; break;
        }
        case DR_SB_METAL: { float m = 0; for (int i = 0; i < 3; ++i) { turn(s.ph[i], s.inc[i]); m += pulse(s.ph[i], s.inc[i]); } y = pass(s, 0, m / 3, HIGH) * s.e[0] * up(.0005f); amp = s.e[0]; break; }
        case DR_JQ_BELL: y = pass(s, 0, s.e[0] * s.g[0], BAND) * .7f + pass(s, 1, s.e[0] * s.g[1], BAND) * .7f; amp = s.e[1]; break;
        case DR_CS_KICK: case DR_CS_SNARE: case DR_CS_TOM: {
            s.ph[0] = frac(s.ph[0] + s.g[0] * (1 + s.g[1] * s.e[1]) * bend / sr); const double x = frac(s.ph[0] + .25), go = s.g[0] * (1 + s.g[1] * s.e[1]) * bend / sr;
            // (what it was over the sample, and not at the end of it: its corners, bent far up, folded back)
            const auto area = [](double u) { return u < .5 ? 2 * u * u - u : 3 * u - 2 * u * u - 1; }; const double tri = go > 1e-7 && go < .5 ? (area(x) - area(frac(x - go))) / go : x < .5 ? 4 * x - 1 : 3 - 4 * x;
            // (the filter follows the fall: a tom's spray shuts as it lands, a snare's wires go on)
            if (s.tick % 8 == 1) { const double low = p.model == DR_CS_SNARE ? .8 : .3, c = s.g[5] * (low + (1 - low) * s.e[1]); tuneTo(s, 0, c, .8, sr); tuneTo(s, 1, c, 1.1, sr); }
            const float n = hiss(s), f = pass(s, 1, pass(s, 0, n * s.g[3] + s.e[2] * s.g[4] * (1 + n) * 1.4f, LOW), LOW);
            y = (float(tri) * s.g[2] * .9f * std::min(1.f, float(t / .0006)) + f * 1.3f) * s.e[0]; amp = s.e[0]; break;
        }
        case DR_CS_CLOSED: case DR_CS_OPEN: case DR_CS_CYMBAL: {
            float m = 0; for (int i = 0; i < 6; ++i) { turn(s.ph[i], s.inc[i]); m += pulse(s.ph[i], s.inc[i]); }
            if (s.tick % 8 == 1) tuneTo(s, 0, std::min(17000.f, s.g[0] * (1 + s.g[1] * s.e[1])), 1.8 * s88m::exp2(2.6 * p.grit), sr); // (GRIT: how sharply the band rings)
            y = pass(s, 1, pass(s, 0, m / 4 * s.g[2] + hiss(s) * s.g[3], BAND), HIGH) * s.e[0] * up(.0005f) * 1.4f; amp = s.e[0]; break;
        }
        default: break;
        }
        for (int i = 0; i < 6; ++i) s.e[i] *= s.m[i];
    }
    if (p.model >= FIRST && p.model < DR_COUNT) y = 2 * soft(y * LEVEL[p.model - FIRST]);
    s.amp = amp; s.t += 1 / sr;
    if (amp < 7e-4f && t > .02) s.done = true;
    if (!std::isfinite(y)) { s.done = true; y = 0; }
    return y;
}

} // namespace s88
