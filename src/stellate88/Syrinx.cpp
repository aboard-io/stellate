// SYRINX (docs/WILD.md): a bird's voice. A bird has two sources, one in each bronchus, under two muscles it moves at
// once: the push of the air sacs and the pull on the labia. A syllable is one loop drawn in that plane, pressure one
// way and tension the other, and the loop's phase alone makes it rise, fall, arch or dip (Gardner, Cecchi, Magnasco,
// Laje and Mindlin 2001; Mindlin and Laje, The Physics of Birdsong, 2005).
//
// The labia are the two normal forms the published models reduce to at the threshold of sound: a Hopf bifurcation, which
// starts as a pure whistle, and a saddle-node on its cycle, which starts as a train of pulses full of harmonics (Amador
// and Mindlin 2008). TONE goes from one to the other. In this form the pitch is exact, so a bird may be played.
// Above them the windpipe, a stopped pipe, and the throat, a chamber the bird tunes to what it sings.
#include "Wild.h"

namespace s88 {
namespace kind {
namespace {
using namespace wild;

enum Phrase { HOLD, TRILL, ACCEL, TWO_NOTE, WARBLE, BUZZ, FLOURISH, THREES, nPhrases };

struct Side { double ph; float amp, hz, r, press; Ramp want, tone; float hzTo, dHz; };
struct Syr {
    Rng rng;
    Side side[2];
    double gest;         // the gesture's phase, in syllables
    int syl;             // which syllable
    float motif[3][4];   // (WARBLE and THREES: a syllable's shape, sweep, lift and length)
    float shape, sweep, lift, len; // this syllable's
    float t;
    bool rest;                     // a breath instead
    Svf pipe[2], throat;
    float noise, brAmp, pf, follow, pmK;
    Wander drift, press;
    NoDc out;
    float level, per; // (per: seconds a sample)
    bool said;
};

void newSyllable(Syr& s, int phrase) { // what the next syllable is
    const auto dice = [&](float* q) { q[0] = s.rng.uni(); q[1] = 0.35f + 1.1f * s.rng.uni(); q[2] = 0.55f * s.rng.bi(); q[3] = 0.6f + 0.9f * s.rng.uni(); };
    s.shape = 0; s.sweep = 1; s.lift = 0; s.len = 1; s.rest = false;
    switch (phrase) {
    case ACCEL: { // (each sooner than the last and a little lower, then a breath, then again)
        const int k = s.syl % 21;
        s.rest = k == 20; s.len = s.rest ? 1.8f : std::max(0.2f, 1.6f * s88m::exp(-0.15f * float(k))); s.lift = -0.02f * float(std::min(k, 14));
        break;
    }
    case TWO_NOTE: s.lift = (s.syl & 1) ? -0.30f : 0.f; s.len = (s.syl & 1) ? 1.35f : 1; break; // (a falling third, as a cuckoo's)
    case WARBLE: { float q[4]; dice(q); s.shape = q[0]; s.sweep = q[1]; s.lift = q[2]; s.len = q[3]; break; }
    case FLOURISH: if (s.syl % 13 == 12) { s.rest = true; s.len = 1.5f; } else if (s.syl % 13 >= 8) { float q[4]; dice(q); s.shape = q[0]; s.sweep = 1.5f * q[1]; s.lift = q[2] + 0.15f; s.len = 1.4f * q[3]; } break;
    case THREES: { // a motif sung three times over, then another
        if (s.syl % 9 == 0) for (auto& q : s.motif) dice(q);
        const float* q = s.motif[(s.syl / 3) % 3];
        s.shape = q[0]; s.sweep = q[1]; s.lift = q[2]; s.len = q[3];
        break;
    }
    default: break;
    }
}

void set(Mem m, const Ctl& c) {
    Syr& s = state<Syr>(m);
    const Op& o = *c.op;
    const float sr = float(c.sr), dt = float(c.n) / sr;
    const int phrase = std::clamp(int(clip(o.cons, 0, 100) / 100 * float(nPhrases - 1) + 0.5f), 0, nPhrases - 1);
    if (!s.said) {
        s.said = true;
        s.rng.s = c.seed | 1;
        for (int i = 0; i < 4; ++i) s.rng.next();
        for (auto& q : s.motif) { q[0] = s.rng.uni(); q[1] = 0.35f + 1.1f * s.rng.uni(); q[2] = 0.55f * s.rng.bi(); q[3] = 0.6f + 0.9f * s.rng.uni(); }
        newSyllable(s, phrase);
        s.drift.b = s.rng.bi(); s.press.b = s.rng.bi();
    }
    s.t += dt;
    // SPEED: syllables a second, 1.5 to 45: a robin's phrase to a wren's trill, and past what can be counted
    const float rate = 1.5f * s88m::exp2(4.9f * clip(o.dens / 100, 0, 1));
    double at = s.gest + double(dt * rate / s.len);
    if (phrase == HOLD) at = std::min(at, 0.5); // (one gesture, held at its middle while the key is down)
    if (at >= 1) { at -= std::floor(at); if (s.syl < 1000000) ++s.syl; newSyllable(s, phrase); }
    s.gest = at;
    const float g = float(s.gest);
    const float shape = clip(c.posY, 0, 1) + s.shape;
    // the loop: pressure up and back, tension the same but turned by the shape's angle
    const float up = -cos1(g);
    const float open = clip(c.pos, 0, 1) * (0.55f + 0.45f * c.vel);
    float press = open * 1.75f - 0.42f + 0.62f * up + 0.10f * s.press.step(s.rng, dt * 3);
    if (phrase == HOLD) press = open * 1.75f - 0.42f + 0.62f * std::min(1.f, up + 0.4f);
    if (phrase == BUZZ) press = open * 1.6f - 0.1f + 0.5f * sin1(g); // (the buzz is the rate itself, at any speed)
    // (a dip at 0, a rise at a quarter, an arch at a half, a fall at three quarters; the key is the pitch at the loudest moment)
    if (s.rest) press = -1;
    const float pull = phrase == HOLD ? -sin1(shape) * (1 - 2 * g) : cos1(g + shape) - cos1(0.5f + shape);
    const float oct = clip(c.posZ, 0, 1) * clip(c.posZ, 0, 1) * 1.8f * s.sweep * pull * 0.5f + s.lift * (0.35f + 0.65f * clip(c.posZ, 0, 1));
    const float two = clip(o.sub / 100, 0, 1);
    const float wander = 0.004f * s.drift.step(s.rng, dt * 4);
    float base = float(c.hz);
    while (base > 7000) base *= 0.5f; // (no bird sings higher: the top keys sing the octave under)
    for (int i = 0; i < 2; ++i) {
        Side& v = s.side[i];
        // the second side sings an interval of its own, from nearly the first's pitch (it beats) to a twelfth, and turns the other way
        const float apart = i ? 0.004f + 1.58f * two : 0.f;
        const float bend = i ? oct * (1 - 1.6f * two) : oct;
        const float hz = clip(base * s88m::exp2(bend + apart + wander), 20, 0.32f * sr);
        v.hzTo = hz;
        if (c.n <= 0 || !(v.hz > 0)) { v.hz = hz; v.dHz = 0; } else v.dHz = (hz - v.hz) / float(c.n);
        const float p = press * (i ? clip(two * 6, 0, 1) : 1.f);
        v.want.to(p > 0 && c.env > -1 ? std::sqrt(std::min(p, 1.4f)) : 0.f, c.n);
        // near the threshold a pulse train is richest, and pushed it rounds off
        const float tone = clip(o.snap / 100, 0, 1);
        v.tone.to(tame(0.97f * std::sqrt(tone) * (1 - 0.18f * clip(p, 0, 1)), hz, sr), c.n);
    }
    // the windpipe: from a wren's (1.5 cm) to a crane's (80 cm), its first two resonances; the throat follows the song
    const float len = 0.015f * s88m::exp2(5.7f * clip(o.damp / 100, 0, 1)), f0 = 345.f / (4 * len);
    s.pipe[0].set(std::min(f0, 0.4f * sr), std::max(180.f, 0.16f * f0), sr);
    s.pipe[1].set(std::min(3 * f0, 0.42f * sr), std::max(300.f, 0.4f * f0), sr);
    s.throat.set(std::max(300.f, s.side[0].hz * 1.05f), std::max(300.f, 0.75f * s.side[0].hz), sr);
    s.brAmp = 0.30f * clip(o.breath / 100, 0, 1);
    s.follow = poleK(700, sr);
    s.level = 0.27f;
    s.per = 1 / sr;
}
void start(Mem m, const Ctl& c) { set(m, c); }

float tick(Mem m, float pm) {
    Syr& s = state<Syr>(m);
    const float in = push(pm);
    s.pf += s.follow * (in - s.pf); // (a muscle follows no faster than this: a trill, not a carrier)
    float y = 0, flow = 0;
    float was[2] = { s.side[0].amp, s.side[1].amp };
    for (int i = 0; i < 2; ++i) {
        Side& v = s.side[i];
        v.hz += v.dHz;
        const float want = std::max(0.f, v.want.next() + (v.want.v > 0.001f ? 0.35f * s.pf : 0.12f * std::max(0.f, s.pf)));
        const float r = v.tone.next();
        if (want < 1e-4f && v.amp < 1e-4f) { v.amp = 0; continue; }
        const float f = v.hz * s.per;
        // the labia's swing grows and dies over a few of its own cycles
        v.amp += clip(want - v.amp, -1, 1) * std::min(0.5f, 0.22f * f);
        v.ph += double(f) * (1 + 0.22 * double(clip(s.pf, -3, 3)));
        v.ph -= std::floor(v.ph);
        // each side feels the other's flow through the air they share
        const float shared = 1 - 0.30f * was[1 - i] * (0.5f + 0.5f * cos1(float(s.side[1 - i].ph)));
        const float w = (r < 0.01f ? cos1(float(v.ph)) : pulses(float(v.ph), r) * (1 + 1.2f * r * r)) * std::min(v.amp, 1.5f) * shared;
        y += w; flow += v.amp;
    }
    if (flow > 0 && s.brAmp > 0) y += s.brAmp * flow * s.rng.bi() * (0.6f + 0.4f * y);
    const float pipe = s.pipe[0].band(y) + 0.6f * s.pipe[1].band(y);
    const float throat = s.throat.band(y);
    return knee(s.out.high((0.30f * y + 0.62f * throat + 0.55f * pipe) * s.level));
}
} // namespace

const Model WILD_SYRINX = { "SYRINX", start, set, tick };
} // namespace kind
} // namespace s88
