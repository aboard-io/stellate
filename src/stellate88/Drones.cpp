// DRONES (docs/WIND.md 18): a bagpipe's drones. Three pipes in the bag's stock, each a cylinder with a single reed that
// never stops: a bass, and two tenors an octave over it, tuned to each other by hand and so a hair apart, which is the
// slow swell a listener knows. The bag holds its pressure, so nothing here follows the touch. They stand on the song's
// key, or, with the operator's pitch FIXED, wherever that is; the notes played do not move them.
// There is one set, whatever is played: every voice reads the same three pipes from the song's own clock, so two voices
// are in step, and only one sounds them at a time. The newest takes them from the last, and when it ends a note still
// held takes them back; both passes are crossfades of one and the same wave, and cannot be heard.
#include "Bore.h"
#include "BowPlayer.h"
#include "Kinds.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace kind {
namespace {
using namespace wind;
constexpr int WAVE = 1024, MOST = 44; // (a cycle in the operator's memory, twice: a tenor's and the bass's)
constexpr int OURS = 1000;            // (this model's mark on the track's hand: BowPlayer.h)

struct Drones {
    double ph[3], inc[3];
    float env, rest, kUp, kDown, share, shareT, kShare, g, gT, hiss, hissG, sr;
    bool held;
    uint32_t me;
    Rng rng;
    Biquad air;
};
static_assert(sizeof(Drones) <= stateBytes, "the drones' state fits an operator's");

// a cycle: a reed that shuts for part of it sends a pulse, so every harmonic, dipped where the shut time fits a whole
// number of them (a sinc); a cylinder closed at the reed holds back the even ones, its stepped bore lets most of them
// through; the open end sends the higher the better up to its cutoff. By rotation: no sine a sample
void cycle(float* t, double hz, double shut, double even, double cut, double sr) {
    for (int i = 0; i < WAVE; ++i) t[i] = 0;
    double power = 0;
    for (int h = 1; h <= MOST && h * hz < .42 * sr; ++h) {
        const double f = h * hz, x = PI * h * shut;
        double a = s88m::sin(x) / x * f / std::sqrt(f * f + 700 * 700) * h / (1 + (f / cut) * (f / cut));
        a *= (h & 1 ? 1 : even) / std::sqrt(double(h));
        power += a * a;
        const double w = 2 * PI * h / WAVE, cr = s88m::cos(w), ci = s88m::sin(w), p = 1.9 * h * h; // (phases spread: no spike)
        double c = a * s88m::cos(p), s = a * s88m::sin(p);
        for (int i = 0; i < WAVE; ++i) { t[i] += float(s); const double n = c * cr - s * ci; s = c * ci + s * cr; c = n; }
    }
    const float g = float(1 / std::sqrt(power + 1e-12));
    for (int i = 0; i < WAVE; ++i) t[i] *= g;
}

void control(Mem m, const Ctl& c, bool first) {
    Drones& S = state<Drones>(m);
    const Op& o = *c.op;
    const double sr = c.sr;
    // the tenor nearest the F# under middle C to the F over it, on the song's key
    const int root = ((c.root % 12) + 12) % 12, key = root >= 6 ? 48 + root : 60 + root;
    const double hz = o.fixed ? clip(o.hz, 60, 1000) : c.keyHz(key);
    if (first) {
        cycle(m.buf, hz, .21 + .1 * (1 - o.damp / 100), .55, 2600, sr);
        cycle(m.buf + WAVE, hz / 2, .13 + .06 * (1 - o.damp / 100), .5, 2100, sr);
        S.sr = float(sr); S.me = c.seed | 1; S.rng.s = S.me;
        S.air.bandpass(1800, .5, 1, sr);
        S.kShare = float(1 / (.012 * sr));
    }
    const double clock = double(c.now) / sr, tau = 2 * PI;
    const double part[3] = { 1, 1.00042, .5 }; // (.73 cents: at middle C, a swell every nine seconds, over the bass's own)
    for (int i = 0; i < 3; ++i) {
        const double f = hz * part[i];
        // the bag is squeezed and breathed into: the pressure is never quite still (a third of a cent)
        const double way = .0000455 * s88m::sin(tau * clock * (.31 + .13 * i) + i) * f / (.31 + .13 * i);
        double p = f * clock + way; p -= double((long long)p); if (p < 0) p += 1;
        if (first) S.ph[i] = p;
        else { double e = p - S.ph[i]; e -= e > .5 ? 1 : e < -.5 ? -1 : 0; S.inc[i] = f / sr + e / 2048; }
        if (first) S.inc[i] = f / sr;
    }
    S.held = c.held;
    if (S.held) S.rest = float(.12 * sr); // (the bag gives for a moment after the fingers stop: a gap in the tune is not one in the drones)
    const Breath breath = breathOf(c);
    S.kUp = float(1 / ((breath.a < 5 ? 5 : breath.a) * .001 * sr));
    S.kDown = float(1 - s88m::exp(-4.6 / ((breath.r < 30 ? 30 : breath.r) * .001 * sr)));
    S.gT = .30f * clip(c.pos, 0, 1); S.hissG = clip(o.breath / 100, 0, 1);
    if (first) S.g = S.gT;
    // ---- whose they are
    S.shareT = 1;
    if (c.hand != nullptr) {
        bow::BowHand& H = *c.hand;
        // (either way round: a note may start a little later in the block than the block's own time)
        const bool live = H.model == OURS && std::fabs(double(int64_t(c.now - H.when))) < .05 * sr;
        if (first) {
            if (live) S.env = H.env; // (they were sounding: no new start)
            S.share = live ? 0.f : 1.f;
            H.model = OURS; H.load = float(S.me & 0xffff); H.when = c.now;
        }
        const bool mine = H.model == OURS && H.load == float(S.me & 0xffff);
        if (!mine && !live && S.held) { H.model = OURS; H.load = float(S.me & 0xffff); H.when = c.now; } // (the newer note has gone)
        else if (!mine) S.shareT = 0;
        else if (S.held || S.env > .05f) { H.when = c.now; H.env = S.env; }
    } else if (first) S.share = 1;
}
void start(Mem m, const Ctl& c) { control(m, c, true); }
void block(Mem m, const Ctl& c) { control(m, c, false); }

inline float at(const float* t, double ph) {
    const double x = ph * WAVE; const int i = int(x); const float f = float(x - i);
    const float a = t[i & (WAVE - 1)], b = t[(i + 1) & (WAVE - 1)];
    return a + (b - a) * f;
}
float tick(Mem m, float) {
    Drones& S = state<Drones>(m);
    if (S.held) { S.env += S.kUp; if (S.env > 1) S.env = 1; } else if (S.rest > 0) S.rest -= 1; else S.env = snap0(S.env - S.env * S.kDown);
    S.share += S.shareT > S.share ? S.kShare : S.shareT < S.share ? -S.kShare : 0;
    S.share = clip(S.share, 0, 1);
    S.g += (S.gT - S.g) * .002f;
    float v[3];
    for (int i = 0; i < 3; ++i) {
        v[i] = at(i == 2 ? m.buf + WAVE : m.buf, S.ph[i]);
        S.ph[i] += S.inc[i]; if (S.ph[i] >= 1) S.ph[i] -= 1;
    }
    const float level = S.g * S.env * S.share;
    if (level <= 0) return 0;
    // (a reed as it starts or dies is duller: the breath's square on the way)
    return level * S.env * (.62f * v[0] + .58f * v[1] + .75f * v[2] + .05f * S.hissG * S.air.run(S.rng.bi()));
}
bool done(Mem m) { const Drones& S = state<Drones>(m); return !S.held && (S.env < 1e-4f || (S.share <= 0 && S.shareT <= 0)); }
} // namespace
const Model DRONES = { "DRONES", start, block, tick, false, done };
} // namespace kind
} // namespace s88
