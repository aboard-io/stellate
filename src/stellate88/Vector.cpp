// VECTOR: vector synthesis and wave sequencing (Kinds.h), over a wavetable set. JOYSTICK: four sources (the set's
// frames at its start, a third, two thirds and its end: a set of four frames is the four), each its own oscillator a
// little apart in pitch, mixed by where the stick is (X, Y; a route or an envelope to them moves the stick).
// SEQUENCE: the set's frames one after another in time, each lasting STEP (by the tempo), cut or crossfaded (BLEND),
// round and round. SHUFFLE: the same, the next frame drawn by lot.
#include "Kinds.h"
#include "Model.h"
#include "Tables.h"

namespace s88 {
namespace kind {
namespace {

struct Vec {
    const WaveSet* tab;
    double ph[4], inc[4];
    float w[4], step[4];
    int fr[4], lev, n;
    double at;     // SEQUENCE: steps since the note
    int cur, next, model;
    Rng rng;
};
const double STEP_BEATS[8] = { 0.125, 0.25, 0.5, 1, 2, 4, 8, 16 };

void set(Mem m, const Ctl& c) {
    Vec& v = state<Vec>(m);
    const int n = c.n > 0 ? c.n : 1;
    v.tab = c.tab != nullptr && c.tab->ready() && c.tab->frames > 0 ? c.tab : nullptr;
    if (v.tab == nullptr) return;
    const int F = v.tab->frames;
    float want[4] = { 0, 0, 0, 0 };
    const double base = c.hz / c.sr;
    if (v.model == 0) {
        const double cents = double(clip(c.op->detune, 0, 100));
        for (int i = 0; i < 4; ++i) {
            v.fr[i] = int(double(i) * (F - 1) / 3 + 0.5);
            v.inc[i] = base * s88m::pow(2.0, cents * (double(i) * 2 / 3 - 1) / 1200);
        }
        const float x = clip(c.pos, 0, 1), y = clip(c.posY, 0, 1);
        want[0] = (1 - x) * (1 - y); want[1] = x * (1 - y); want[2] = (1 - x) * y; want[3] = x * y;
        v.n = 4;
    } else {
        const double beats = STEP_BEATS[int(clip(c.op->dens, 0, 100) / 100 * 7.99f)];
        v.at += double(n) / c.sr * c.bpm / 60 / beats;
        while (v.at >= 1) { // (a block is far shorter than a step: once, or not at all)
            v.at -= 1;
            v.cur = v.next;
            v.next = v.model == 2 && F > 1 ? int((v.cur + 1 + int(v.rng.next() % uint32_t(F - 1))) % F) : (v.cur + 1) % F;
            if (v.at >= 1) v.at = 0;
        }
        const float xf = clip(c.op->damp / 100, 0, 1), f = float(v.at);
        const float mix = xf > 0 ? clip((f - (1 - xf)) / xf, 0, 1) : 0.f;
        v.fr[0] = v.cur % F; v.fr[1] = v.next % F;
        v.inc[0] = v.inc[1] = base;
        want[0] = 1 - mix; want[1] = mix;
        v.n = 2;
    }
    v.lev = v.tab->levelFor(base * 1.01);
    for (int i = 0; i < 4; ++i) v.step[i] = (want[i] - v.w[i]) / float(n);
}
void begin(Mem m, const Ctl& c, int model) {
    Vec& v = state<Vec>(m);
    v.model = model;
    v.rng.s = c.seed | 1;
    v.cur = 0;
    v.next = c.tab != nullptr && c.tab->frames > 1 ? 1 : 0;
    set(m, c);
    for (int i = 0; i < 4; ++i) { v.w[i] = v.step[i]; v.step[i] = 0; v.ph[i] = double(c.phase); }
    v.at = 0;
}
void startJoy(Mem m, const Ctl& c) { begin(m, c, 0); }
void startSeq(Mem m, const Ctl& c) { begin(m, c, 1); }
void startShuffle(Mem m, const Ctl& c) { begin(m, c, 2); }

float tick(Mem m, float pm) {
    Vec& v = state<Vec>(m);
    if (v.tab == nullptr) return 0;
    float out = 0;
    for (int i = 0; i < v.n; ++i) {
        v.ph[i] += v.inc[i];
        if (v.ph[i] >= 1) v.ph[i] -= 1;
        double p = v.ph[v.model == 0 ? i : 0] + double(pm);
        p -= std::floor(p);
        out += v.w[i] * v.tab->at(v.fr[i], v.lev, p);
        v.w[i] += v.step[i];
    }
    return out;
}

} // namespace
const Model JOYSTICK = { "JOYSTICK", startJoy, set, tick };
const Model SEQUENCE = { "SEQUENCE", startSeq, set, tick, true };
const Model SHUFFLE = { "SHUFFLE", startShuffle, set, tick, true };
} // namespace kind
} // namespace s88
