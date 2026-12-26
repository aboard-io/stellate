// SPLICE: a sampled attack spliced onto a synthesised sustain (Kinds.h). The ear places a sound by its
// first moments, so those are sampled (the operator's sample: a bow's bite, a breath, a hammer), and the rest, which
// would cost the memory, is a plain synthesised wave (the model: SAW, SQUARE, PULSE, TRIANGLE, SINE) through a
// low-pass. JOIN is how long the attack plays before the sustain has taken over; the two cross as it ends.
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"

namespace s88 {
namespace kind {
namespace {

struct Splice {
    const Sample* smp;
    double sp, srate, ph, inc;
    float age, join, mix, lpK, lp, pw;
    int wave;
};

inline float blep(double t, double dt) { // a step's corner rounded over two samples
    if (t < dt) { const double x = t / dt; return float(x + x - x * x - 1); }
    if (t > 1 - dt) { const double x = (t - 1) / dt; return float(x * x + x + x + 1); }
    return 0;
}
void set(Mem m, const Ctl& c) {
    Splice& a = state<Splice>(m);
    const Op& o = *c.op;
    a.smp = c.smp != nullptr && c.smp->length() > 2 ? c.smp : nullptr;
    a.inc = c.hz / c.sr;
    if (a.inc > 0.45) a.inc = 0.45;
    if (a.smp != nullptr) a.srate = double(a.smp->rate) / c.sr * (o.keytrack ? c.hz / sampleHz(*a.smp) : 1.0);
    a.join = float(c.sr) * (0.01f + 0.5f * c.pos * c.pos);
    a.mix = clip(o.snap / 100, 0, 1) * 2;
    const double fc = 200 * s88m::pow(2.0, double(c.posY) * 7);
    a.lpK = float(1 - s88m::exp(-2 * PI * (fc < 0.45 * c.sr ? fc : 0.45 * c.sr) / c.sr));
    a.pw = clip(o.pw, 5, 95) / 100;
}
void begin(Mem m, const Ctl& c, int wave) {
    Splice& a = state<Splice>(m);
    a.wave = wave;
    a.ph = double(c.phase);
    if (c.smp != nullptr) a.sp = double(clip(c.op->start, 0, 100)) / 100 * double(c.smp->length()) * 0.95;
    set(m, c);
}
void startSaw(Mem m, const Ctl& c) { begin(m, c, 0); }
void startSquare(Mem m, const Ctl& c) { begin(m, c, 1); }
void startPulse(Mem m, const Ctl& c) { begin(m, c, 2); }
void startTri(Mem m, const Ctl& c) { begin(m, c, 3); }
void startSine(Mem m, const Ctl& c) { begin(m, c, 4); }

float tick(Mem m, float pm) {
    Splice& a = state<Splice>(m);
    // the attack: the sample, until JOIN and half as long again fading
    float att = 0;
    const float fade = a.age < a.join ? 1.f : 1 - (a.age - a.join) / (a.join * 0.5f + 64);
    if (a.smp != nullptr && fade > 0 && a.sp < double(a.smp->length() - 1)) {
        const FrameRef d = a.smp->data->data();
        const size_t i = size_t(a.sp);
        const float f = float(a.sp - double(i));
        att = (d[i] + (d[i + 1] - d[i]) * f) * fade * a.mix;
        a.sp += a.srate;
    }
    // the sustain: rising as the attack plays
    a.ph += a.inc;
    if (a.ph >= 1) a.ph -= 1;
    double p = a.ph + double(pm);
    p -= std::floor(p);
    float s = 0;
    switch (a.wave) {
    case 0: s = float(2 * p - 1) - blep(p, a.inc); break;
    case 1: case 2: {
        const double w = a.wave == 1 ? 0.5 : double(a.pw);
        double q = p + 1 - w;
        q -= std::floor(q);
        s = (p < w ? 1.f : -1.f) + blep(p, a.inc) - blep(q, a.inc);
        break;
    }
    case 3: s = float(p < 0.5 ? 4 * p - 1 : 3 - 4 * p); break;
    default: s = s88m::sin(float(2 * PI * p)); break;
    }
    a.lp += (s - a.lp) * a.lpK;
    a.lp = snap0(a.lp);
    const float rise = a.age < a.join ? a.age / a.join : 1.f;
    a.age += 1;
    return att + a.lp * rise * rise;
}

} // namespace
const Model SPLICE_SAW = { "SAW", startSaw, set, tick, true };
const Model SPLICE_SQUARE = { "SQUARE", startSquare, set, tick, true };
const Model SPLICE_PULSE = { "PULSE", startPulse, set, tick, true };
const Model SPLICE_TRIANGLE = { "TRIANGLE", startTri, set, tick, true };
const Model SPLICE_SINE = { "SINE", startSine, set, tick, true };
} // namespace kind
} // namespace s88
