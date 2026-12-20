// PHYS: a modal bank (Kinds.h). Twelve tuned two-pole resonators, each a mode of the thing struck: its place in the
// spectrum (a ratio to the note, mostly not a whole number: a bell's, a bar's), its own decay (the high modes die
// first) and how hard the blow drives it (where it is struck). The blow is a short pulse, wider for a soft mallet; the
// modulators' sum drives the bank too.
#include "Kinds.h"
#include "Model.h"

namespace s88 {
namespace kind {
namespace {

constexpr int MODES = 12;
// the modes as ratios to the note: a church bell's partials (hum, prime, tierce, quint, nominal ...), a free bar's,
// a mallet's tuned bar (undercut to 1 : 4 : 10), a disc's (a stretched head's) and a tube's (a hung chime's)
const float RATIO[5][MODES] = {
    { 0.5f, 1, 1.183f, 1.506f, 2, 2.514f, 2.662f, 3.011f, 4.166f, 5.433f, 6.796f, 8.215f },
    { 1, 2.756f, 5.404f, 8.933f, 13.344f, 18.64f, 24.81f, 31.87f, 0, 0, 0, 0 },
    { 1, 3.984f, 10.07f, 17.4f, 27.3f, 38.9f, 0, 0, 0, 0, 0, 0 },
    { 1, 1.593f, 2.136f, 2.296f, 2.653f, 2.918f, 3.156f, 3.501f, 3.6f, 3.652f, 4.06f, 4.154f },
    { 0.222f, 0.617f, 1.21f, 2, 2.988f, 4.173f, 5.556f, 7.136f, 8.914f, 10.89f, 0, 0 },
};
struct Bank {
    float a1[MODES], r2[MODES], g[MODES], y1[MODES], y2[MODES];
    int which, n;
    int left, len; // the blow: samples still to come, its length
    float amp;
};

void set(Mem m, const Ctl& c) {
    Bank& b = state<Bank>(m);
    const float damp = clip(c.op->damp / 100, 0, 1);
    const double t0 = 12 * s88m::pow(0.0125, double(damp)); // seconds for the lowest mode to fall 60 dB
    const float place = 0.05f + 0.45f * c.posY;
    b.n = 0;
    for (int i = 0; i < MODES; ++i) {
        const float ratio = RATIO[b.which][i];
        const double f = c.hz * double(ratio);
        if (ratio <= 0 || f > 0.45 * c.sr || f < 16) { b.g[i] = 0; b.a1[i] = b.r2[i] = 0; continue; }
        const double t60 = t0 / (ratio < 0.5f ? 0.57 : s88m::pow(double(ratio), 0.8));
        const double r = s88m::exp(-6.91 / (t60 * c.sr)), w = 2 * PI * f / c.sr;
        b.a1[i] = float(2 * r * s88m::cos(w));
        b.r2[i] = float(r * r);
        float where = s88m::sin(float(PI) * float(i + 1) * place); // where it is struck: the modes with a node there are quiet
        where = 0.25f + 0.75f * (where < 0 ? -where : where);
        b.g[i] = float(s88m::sin(w)) * where;
        b.n = i + 1;
    }
}
void strike(Mem m, const Ctl& c, int which) {
    Bank& b = state<Bank>(m);
    b.which = which;
    const float soft = 1 - c.pos;
    b.len = 2 + int(float(c.sr) * (0.00015f + 0.004f * soft * soft));
    b.left = b.len;
    b.amp = 0.35f + 0.65f * c.vel;
    set(m, c);
}
void startBell(Mem m, const Ctl& c) { strike(m, c, 0); }
void startBar(Mem m, const Ctl& c) { strike(m, c, 1); }
void startMallet(Mem m, const Ctl& c) { strike(m, c, 2); }
void startDisc(Mem m, const Ctl& c) { strike(m, c, 3); }
void startTube(Mem m, const Ctl& c) { strike(m, c, 4); }

float tick(Mem m, float pm) {
    Bank& b = state<Bank>(m);
    float x = pm * 0.05f + m.reaction * 0.001f;
    if (b.left > 0) { // a raised cosine, its area one whatever its length
        const float t = float(b.len - b.left) / float(b.len);
        x += b.amp * 2 * t * (1 - t) * 3 / float(b.len) * 8;
        --b.left;
    }
    float out = 0;
    for (int i = 0; i < b.n; ++i) {
        const float y = b.g[i] * x + b.a1[i] * b.y1[i] - b.r2[i] * b.y2[i];
        b.y2[i] = b.y1[i];
        b.y1[i] = snap0(y);
        out += y;
    }
    return out * 0.25f;
}

} // namespace
const Model BELL = { "BELL", startBell, set, tick };
const Model BAR = { "BAR", startBar, set, tick };
const Model MALLET = { "MALLET", startMallet, set, tick };
const Model DISC = { "DISC", startDisc, set, tick };
const Model TUBE = { "TUBE", startTube, set, tick };
} // namespace kind
} // namespace s88
