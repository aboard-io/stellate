// PIPE ORGAN (docs/WIND.md 13): ranks of pipes, each one an air jet across a pipe (AirJet.h), on one wind. Six ranks: a
// stopped 16', the 8' principal, a stopped 8' flute, the 4' octave, the 2' fifteenth and a mixture's quint that falls back
// an octave as it runs out of pipes. Each pipe speaks in its own time (a number of its own cycles, so the bass is slow and
// the mixture instant) with its own chip of air at the mouth, is tuned a hair off its neighbours, and leans on the wind the
// others take. STOPS draws the ranks from one soft flute to the full organ; only the ranks drawn cost anything.
#include "AirJet.h"
#include "Fit.h"
#include "Kinds.h"
#include "Model.h"
#include "Radiation.h"
#include <algorithm>

namespace s88 {
namespace kind {
namespace {
using namespace wind;
constexpr int RANKS = 6;
// semitones over the key; stopped; the row of its voicing (0 a flute's, 1 a principal's); the bore's radius at middle C (m)
struct RankDef { int up; bool stopped; int row; double radius; float pan; Line pipe, jet; };
const RankDef RANK[RANKS] = {
    { -12, true, 0, .034, 0, { 0, 1023 }, { 3456, 127 } },  // 16' bourdon
    { 0, false, 1, .021, 0, { 1024, 1023 }, { 3584, 127 } }, // 8' principal
    { 0, true, 0, .024, 0, { 2048, 511 }, { 3712, 127 } },  // 8' stopped flute
    { 12, false, 1, .012, 0, { 2560, 511 }, { 3840, 63 } }, // 4' octave
    { 24, false, 1, .007, 0, { 3072, 255 }, { 3904, 31 } }, // 2' fifteenth
    { 31, false, 1, .005, 0, { 3328, 127 }, { 3936, 15 } }, // mixture
};
// what STOPS draws, in five steps: a flute, flutes, principal 8 and 4, the chorus, everything
const float DRAWN[5][RANKS] = { { 0, 0, 1, 0, 0, 0 }, { .5f, .35f, .8f, .25f, 0, 0 }, { .55f, 1.2f, .5f, .9f, .28f, 0 }, { .6f, 1.1f, .45f, .9f, .6f, .35f }, { .9f, 1, .6f, .95f, .8f, .6f } };

struct Pipes {
    struct Rank { AirJet a; Biquad eddy, eddy2; float vol, g, gT, foot, env, grow, chiff, chiffK, off, nj, nd, mixE, hp, lean; double jd; bool on; } r[RANKS];
    float wind, windT, trem, tremD, tremK, out, dcX, dcY, dcR, o0, o1, kOff, kMouth, hpK, rel, sag, kSag, load;
    int w, K, sub, first;
    bool held;
    double sr;
    Rng rng;
    radiation::Radiator radi[2]; // the stopped pipes', the open ones'
};
static_assert(sizeof(Pipes) <= stateBytes, "the pipe organ's state fits an operator's");

void control(Mem m, const Ctl& c, bool first) {
    auto& S = state<Pipes>(m);
    const Op& o = *c.op;
    if (first) {
        S.K = c.sr > 60000 ? 2 : 1;
        if (c.note < 36) S.K *= 2; // (under the keyboard: the longer pipes at half the rate)
        S.sr = c.sr / S.K; S.sub = 0; S.rel = 1;
    }
    const double sr = S.sr;
    const auto rate = [sr](double secs) { return float(1 - s88m::exp(-1 / (secs * sr))); };
    const auto fit = [&](const fitted::Line (&t)[2], int row, double key) { return fitted::at(t[row], (key - 36) / 72); };
    S.held = c.held;
    const float stops = clip(c.pos, 0, 1) * 4; const int s0 = std::min(3, int(stops)); const float sf = stops - float(s0);
    S.windT = (.86f + .28f * clip(c.posY, 0, 1)) * (.985f + .015f * clip(c.vel, 0, 1));
    S.tremD = .10f * clip(c.posZ, 0, 1); S.tremK = float(5.2 / sr);
    const float chip = clip(o.cons / 50, 0, 2), air = clip(o.breath / 30, 0, 3);
    for (int i = 0; i < RANKS; ++i) {
        const RankDef& D = RANK[i];
        auto& R = S.r[i];
        int up = D.up;
        if (i == 5) while (c.note + up > 108) up -= 12; // (the mixture breaks back)
        if (i == 4) while (c.note + up > 110) up -= 12;
        const double key = c.note + up, hz = c.hz * s88m::pow(2.0, up / 12.0);
        const bool can = hz < sr * .24 && hz > 14;
        const double only = FITP("only", -1.); // (the fitter hears one rank, or, from 10, the open ones)
        R.gT = only >= 0 ? (int(only) == i && can ? 1.f : only > 9 && D.row && can ? DRAWN[s0][i] + (DRAWN[s0 + 1][i] - DRAWN[s0][i]) * sf : 0.f) : can ? DRAWN[s0][i] + (DRAWN[s0 + 1][i] - DRAWN[s0][i]) * sf : 0;
        if (first) { R.on = R.gT > .01f; R.g = R.gT; }
        if (!R.on && R.gT > .01f && !first) { R.on = true; R.g = 0; }
        if (!R.on) continue;
        const int row = D.row;
        // each pipe a hair out (a fixed one for a key and rank), and what the fit measured off it
        const uint32_t h = (uint32_t(c.note) * 2654435761u ^ uint32_t(i + 1) * 40503u) >> 16;
        const double hair = ((h & 255) / 255.0 - .5) * 4.4 * clip(o.snap / 50, 0, 2);
        const double cents = FITP(row ? "tune1" : "tune0", fitted::keyAt(fitted::ORGAN_TUNE, row, (key - 24) / 2)) + hair;
        const double radius = D.radius * s88m::pow(2.0, -(c.note - 60) / 16.0); // (halved every sixteenth pipe, as Toepfer scaled them)
        R.vol = float(s88m::pow(262 / hz, 1 - FITP(row ? "even1" : "even0", fit(fitted::ORGAN_EVEN, row, key)) / 6.02)); // (a mouth radiates its flow's rise: the voicer evens the rank by the wind let into each foot)
        R.a.pipe = D.pipe; R.a.jet = D.jet; R.a.stopped = D.stopped;
        R.a.jg = float(FITP(row ? "jg1" : "jg0", fit(fitted::ORGAN_JG, row, key))); R.a.kd = float(FITP(row ? "kd1" : "kd0", fit(fitted::ORGAN_KD, row, key))); R.a.kv = float(FITP(row ? "kv1" : "kv0", fit(fitted::ORGAN_KV, row, key)));
        R.a.d = R.a.tune(hz, cents, FITP(row ? "fc1" : "fc0", fit(fitted::ORGAN_FC, row, key)) * .25 * C_AIR / (2 * PI * radius) , radius, sr);
        R.a.follow(FITP(row ? "fj1" : "fj0", fit(fitted::ORGAN_FJ, row, key)) * hz, sr);
        const double jd = FITP(row ? "tj1" : "tj0", fit(fitted::ORGAN_TJ, row, key)) * sr / hz * s88m::pow(2.0, (.5 - o.damp / 100) * .6);
        R.jd = jd < 2 ? 2 : jd > D.jet.mask - 4 ? D.jet.mask - 4 : jd;
        R.off = float(FITP(row ? "off1" : "off0", fit(fitted::ORGAN_OFF, row, key)));
        R.nj = float(FITP(row ? "nj1" : "nj0", fit(fitted::ORGAN_NJ, row, key))) * air; R.nd = .3f * R.nj;
        R.mixE = float(FITP(row ? "mixe1" : "mixe0", fit(fitted::ORGAN_MIXE, row, key)));
        R.eddy.bandpass(std::min(2.5 * hz, 7000.), .5, 1, sr);
        R.eddy2.lowpass(std::min(4 * hz, 8000.), .6, sr);
        if (first) {
            R.grow = rate(std::min(.09, 5 / hz)); // (the pallet opens at once, the foot of a long pipe fills slowly)
            R.chiff = chip * float(FITP(row ? "chiff1" : "chiff0", fit(fitted::ORGAN_CHIFF, row, key)));
            R.chiffK = float(s88m::exp(-1 / (std::min(.05, 9 / hz) * sr)));
        }
    }
    S.kOff = rate(.012); S.kMouth = rate(.004); S.kSag = rate(.05); S.hpK = float(1 - s88m::exp(-2 * PI * 3000 / sr));
    S.dcR = float(s88m::exp(-2 * PI * 10 / sr));
    S.out = 1.5f;
    if (first) { for (int i = 0; i < 2; ++i) S.radi[i].set(radiation::ORGAN_RAD[i], sr); S.wind = S.windT; S.trem = S.rng.uni(); }
}
void start(Mem m, const Ctl& c) { state<Pipes>(m).rng.s = c.seed | 1; control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }

float core(Pipes& S, float* b) {
    S.trem += S.tremK; if (S.trem >= 1) S.trem -= 1;
    const float shake = S.tremD > 0 ? 1 + S.tremD * s88m::sin(2 * float(PI) * S.trem) : 1;
    S.wind += (S.windT - S.wind) * .002f;
    S.sag += (S.load - S.sag) * S.kSag; // (the wind a chord of pipes takes as they fill)
    const float wind = S.wind * shake * (1 - .02f * S.sag);
    const float n = S.rng.bi();
    float row[2] = { 0, 0 }; S.load = 0;
    for (int i = 0; i < RANKS; ++i) {
        auto& R = S.r[i];
        if (!R.on) continue;
        R.g += (R.gT - R.g) * .001f;
        R.foot += ((S.held ? 1.f : 0.f) - R.foot) * (S.held ? R.grow : S.kOff); // (the wind in the foot, then at the mouth)
        R.env += (R.foot - R.env) * (S.held ? S.kMouth : S.kMouth * .6f);
        S.load += R.g * (1 - R.env);
        const float u = R.env * wind;
        const float eddy = R.eddy2.run(R.eddy.run(n)), burst = R.chiff * R.env;
        R.chiff *= R.chiffK;
        const float dp = R.a.push(b, S.w, u, R.jd, R.off + (R.nj + .5f * burst) * eddy);
        float tx;
        const float v = R.a.column(b, S.w, dp, S.held || R.env > 1e-3f ? 1.f : .999f, tx);
        R.a.feel(b, S.w, v);
        const float mv = v + R.mixE * tx;
        R.hp = snap0(R.hp + (mv - R.hp) * S.hpK);
        row[RANK[i].row] += R.g * R.vol * (mv - R.hp + (R.nd + .15f * burst) * u * eddy);
    }
    S.w = (S.w + 1) & 4095;
    const float sum = S.radi[0].run(row[0]) + S.radi[1].run(row[1]);
    const float dc = sum - S.dcX + S.dcR * S.dcY;
    S.dcX = sum; S.dcY = snap0(dc);
    const float o = dc * S.out;
    return o == o ? clip(o, -4, 4) : 0.f;
}
float tick(Mem m, float) {
    auto& S = state<Pipes>(m);
    if (S.sub == 0) { S.o0 = S.o1; S.o1 = core(S, m.buf); }
    const float f = float(S.sub + 1) / float(S.K);
    S.sub = S.sub + 1 >= S.K ? 0 : S.sub + 1;
    return S.o0 + (S.o1 - S.o0) * f;
}
} // namespace
const Model PIPE_ORGAN = { "PIPE ORGAN", start, block, tick };
} // namespace kind
} // namespace s88
