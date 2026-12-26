// SPECTRA's GRAINS: THE GRANULAR OSCILLATOR (roadmap 1b.3; docs/STELLATE88.md 56.2) as a keyboard voice. Short grains
// of the operator's sample, each under a window, begun DENSITY times a second and read at the key's pitch (the
// sample's own rate and root, as a SAMPLE plays it). Each grain starts as far into one of the sample's periods (at its
// root) as the key has turned since the note, so grains of a pitched sound join in phase and the key's pitch is heard,
// not the rate the grains come at. PLACE is where in the sample they come from, SIZE how long each
// is (5 ms to 400 ms), SPRAY how far each one's place and start are thrown by the note's own dice (a seeded xorshift:
// the same note plays the same grains), SPRD each grain's pitch thrown up to that many cents, and PW the window:
// 0 square-shouldered, 50 a raised cosine, 100 struck (all attack, a long fall). Up to 32 grains sound at once; one
// that finds no room is not begun. The sum is scaled by the square root of how many overlap, so DENSITY and SIZE
// change the texture, not the level.
#include "Grains.h"
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"
#include <cmath>

namespace s88 {
namespace kind {
namespace {

constexpr int MAXG = 32;
struct Grain { double at, step; int t, len; float wr, wf; };
struct Cloud {
    Grain g[MAXG];
    int live;            // grains sounding
    double next;         // samples until the next grain begins
    double rate;         // the sample read at the key's pitch: frames a sample
    double period, turn; // one period of the sample at its root (frames), and how far into one the key has gone
    float place, size, spray, cents, shape, dens; // this block's settings (size in samples)
    float wr, wf;        // the window: its rise and its fall, as shares of a grain (from PW)
    float gain, gwant, gstep; // the overlap's scale, ramped across a block to what it wants
    long begun;          // grains begun since the note (the tests count them)
    const Sample* smp;
    double sr;
    Rng rng;
};
static_assert(sizeof(Cloud) <= stateBytes, "a cloud fits a model's state");

void set(Mem m, const Ctl& c) {
    Cloud& v = state<Cloud>(m);
    v.smp = c.smp != nullptr && c.smp->length() > 64 ? c.smp : nullptr;
    v.sr = c.sr;
    if (v.smp == nullptr) return;
    v.rate = double(v.smp->rate) / c.sr * (c.op->keytrack ? c.hz / sampleHz(*v.smp) : 1.0);
    v.rate = v.rate < 0.01 ? 0.01 : v.rate > 8 ? 8 : v.rate;
    v.period = double(v.smp->rate) / sampleHz(*v.smp);
    if (v.period < 1) v.period = 1;
    v.place = clip(c.pos, 0, 1);
    v.size = float(c.sr * 0.005 * s88m::pow(80.0, double(clip(c.posY, 0, 1)))); // 5 ms .. 400 ms
    v.spray = clip(c.posZ, 0, 1);
    v.cents = clip(c.op->detune, 0, 100);
    v.shape = clip(c.op->pw / 100, 0, 1);
    v.dens = float(2 * s88m::pow(100.0, double(clip(c.op->dens / 100, 0, 1)))); // 2 .. 200 grains a second
    // how many grains overlap, each counted by its window's mean (a raised cosine half): in phase (no SPRAY) they add
    // as amplitudes, thrown (SPRAY) as powers; the sum is scaled back by that
    const float s = v.shape;
    const grain::Window w = grain::Window::of(s);
    v.wr = w.wr; v.wf = w.wf;
    float over = (v.dens * v.size / float(c.sr) > MAXG ? float(MAXG) : v.dens * v.size / float(c.sr)) * (1 - (v.wr + v.wf) / 2);
    if (over < 1) over = 1;
    const float want = 1 / float(s88m::pow(double(over), 1 - 0.5 * double(v.spray)));
    const int n = c.n > 0 ? c.n : 1;
    v.gwant = want;
    if (c.n == 0) { v.gain = want; v.gstep = 0; }
    else v.gstep = (want - v.gain) / float(n);
}

// a grain begun: its place, its pitch and its window, by the dice
void begin(Cloud& v) {
    ++v.begun;
    int k = 0;
    while (k < MAXG && v.g[k].len > 0) ++k;
    if (k == MAXG) return; // (no room: this one is not heard)
    Grain& g = v.g[k];
    const double L = double(v.smp->length());
    g.len = int(v.size) < 16 ? 16 : int(v.size);
    g.step = v.rate * (v.cents > 0 ? s88m::pow(2.0, double(v.cents * v.rng.bi()) / 1200) : 1.0);
    const double need = double(g.len) * g.step + 2, room = L - need > 0 ? L - need : 0;
    double at = double(v.place) * room + v.turn + double(v.spray * v.spray * v.rng.bi()) * 0.5 * L;
    g.at = at < 0 ? 0 : at > room ? room : at;
    g.t = 0;
    g.wr = v.wr; g.wf = v.wf;
    ++v.live;
}

void startGrains(Mem m, const Ctl& c) {
    Cloud& v = state<Cloud>(m);
    v.rng.s = c.seed | 1;
    for (Grain& g : v.g) g.len = 0;
    v.live = 0;
    v.next = 0;
    v.turn = 0;
    v.begun = 0;
    set(m, c);
}

float tick(Mem m, float) {
    Cloud& v = state<Cloud>(m);
    if (v.smp == nullptr) return 0;
    v.turn += v.rate;
    if (v.turn >= v.period) v.turn -= v.period * std::floor(v.turn / v.period);
    if (--v.next <= 0) {
        begin(v);
        const double gap = v.sr / double(v.dens);
        v.next += gap * (1 + 0.9 * double(v.spray * v.rng.bi())); // (SPRAY throws the starts too)
        if (v.next < 1) v.next = 1;
    }
    const FrameRef d = v.smp->data->data();
    const long L = long(v.smp->length());
    float out = 0;
    for (int k = 0, seen = 0; k < MAXG && seen < v.live; ++k) {
        Grain& g = v.g[k];
        if (g.len <= 0) continue;
        ++seen;
        const float x = float(g.t) / float(g.len);
        const float w = x < g.wr ? grain::rise(x / g.wr) : x > 1 - g.wf ? grain::rise((1 - x) / g.wf) : 1.f;
        const long i = long(g.at);
        const float f = float(g.at - double(i));
        const float a = i < L ? d[i] : 0.f, b = i + 1 < L ? d[i + 1] : 0.f;
        out += (a + (b - a) * f) * w;
        g.at += g.step;
        if (++g.t >= g.len) { g.len = 0; --v.live; }
    }
    if (v.gstep != 0) { v.gain += v.gstep; if ((v.gstep > 0) == (v.gain >= v.gwant)) { v.gain = v.gwant; v.gstep = 0; } }
    return out * v.gain;
}

} // namespace
const Model GRAINS = { "GRAINS", startGrains, set, tick };
long grainsBegun(const void* st) { return static_cast<const Cloud*>(st)->begun; }
} // namespace kind
} // namespace s88
