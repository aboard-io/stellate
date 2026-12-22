// SPECTRA's PARTICLES and WAVE PARTICLES: PARTICLE SYNTHESIS on the keyboard (docs/STELLATE88.md 57.11). A stream of
// very short grains, each with its own pitch, place, window, length, pan and loudness (Grains.h: the toolkit), of the
// operator's sample or of a frame of its wavetable set. After the published accounts of particle and pulsar synthesis.
//
// RATE is how often the stream's grains come: at 0 one a second, at 100 the key's own frequency, between them the
// key's frequency to that power, so the stream passes from separate grains to an audible pitch and is exactly in tune
// at the top. Below the top a grain starts where its own wave has got to since the note, so grains that overlap agree
// and the pitch heard is the grains'. At the top each grain starts its wave afresh: the pitch heard is the stream's and
// the grain's own pitch (the card's RATIO, or FIXED) is a formant over it, a train of pulses.
// SCATTER leaves the stream's timing to chance (0 a clock, 100 as rain falls), its mean rate kept. SPRD throws each
// grain's pitch, WIDTH its place between the speakers, VARY its place in the source, its length, window and loudness.
// At most 32 grains sound at once: SIZE gives way where RATE would need more.
#include "Grains.h"
#include "Kinds.h"
#include "Model.h"
#include "Samples.h"
#include "Tables.h"

namespace s88 {
namespace kind {
namespace {

constexpr int MAXP = 32;
constexpr float FULL = 24; // the overlap SIZE may ask for at most (a scattered stream piles up past its mean)
struct Particle {
    double at, step; // the point read: frames of the sample, or cycles of the wave; and its step a sample
    float t, len;    // samples since it began (a part of one at first: it begins between samples), and its length
    grain::Window w;
    float gain, pan; // its loudness; -1 left .. 1 right
    float mix;       // WAVE: between frame fr and the next
    int fr, lev;
};
struct Stream {
    Particle p[MAXP];
    const Sample* smp;
    const WaveSet* tab;
    double wait;         // periods until the next grain
    double inc;          // periods of the stream a sample
    double own;          // a grain's own step a sample, before SPRD (frames, or cycles)
    double period, turn; // the source's period (frames; a wave's is 1), and how far into one the note has run
    float place, size, scatter, cents, width, vary, shape;
    float gain, gwant, gstep;
    float x1[2], y1[2], dc; // a high-pass at 5 Hz: a window over part of a wave leaves an average
    int live;
    bool wave, afresh;
    long begun;
    Rng rng;
};
static_assert(sizeof(Stream) <= stateBytes, "a stream fits a model's state");

void set(Mem m, const Ctl& c) {
    Stream& v = state<Stream>(m);
    v.smp = !v.wave && c.smp != nullptr && c.smp->length() > 64 ? c.smp : nullptr;
    v.tab = v.wave && c.tab != nullptr && c.tab->ready() && c.tab->frames > 0 ? c.tab : nullptr;
    if (v.smp == nullptr && v.tab == nullptr) return;
    if (v.wave) {
        v.period = 1;
        v.own = c.hz / c.sr;
        v.own = v.own > 0.45 ? 0.45 : v.own;
    } else {
        v.period = double(v.smp->rate) / sampleHz(*v.smp);
        if (v.period < 1) v.period = 1;
        v.own = double(v.smp->rate) / c.sr * (c.op->keytrack || c.op->fixed ? c.hz / sampleHz(*v.smp) : 1.0);
        v.own = v.own < 0.01 ? 0.01 : v.own > 8 ? 8 : v.own;
    }
    const float dens = clip(c.op->dens / 100, 0, 1);
    const double key = c.key < 8 ? 8 : c.key > 12000 ? 12000 : c.key;
    v.afresh = dens > 0.995f;
    const double rate = v.afresh ? key : s88m::pow(key, double(dens));
    v.inc = rate / c.sr;
    v.place = clip(c.pos, 0, 1);
    v.size = float(c.sr * 0.001 * s88m::pow(400.0, double(clip(c.posY, 0, 1)))); // 1 ms .. 400 ms
    if (double(v.size) * v.inc > double(FULL)) v.size = float(double(FULL) / v.inc);
    v.scatter = clip(c.posZ, 0, 1);
    const float d = clip(c.op->detune, 0, 100) / 100;
    v.cents = 1200 * d * d; // (an octave either way at the top, the fine part of it in the first half)
    v.width = clip(c.op->snap / 100, 0, 1);
    v.vary = clip(c.op->breath / 100, 0, 1);
    v.shape = clip(c.op->pw / 100, 0, 1);
    v.dc = float(1 - 2 * PI * 5 / c.sr);
    // the scale: SPRD turns the grains' phases apart by its cents over a grain's length; a sample read at other places
    // does so at once; and at the top of RATE, a grain not at a multiple of the key's pitch does not meet the last
    const grain::Window w = grain::Window::of(v.shape);
    const float over = float(double(v.size) * v.inc) * (1 - 0.42f * v.vary);
    float loose = clip(float(v.own / v.period * double(v.size) * double(v.cents) * 0.0012), 0, 1);
    if (!v.wave) loose = clip(loose + v.vary * 4, 0, 1);
    const float want = grain::level(over * w.mean(), over * w.power(), loose);
    v.gwant = want;
    if (c.n <= 0) { v.gain = want; v.gstep = 0; }
    else v.gstep = (want - v.gain) / float(c.n);
}

// a grain begun, `late` samples before the sample now
void begin(Stream& v, float late) {
    ++v.begun;
    int k = 0;
    while (k < MAXP && v.p[k].len > 0) ++k;
    if (k == MAXP) return; // (no room: this one is not heard)
    Particle& g = v.p[k];
    const float any = v.vary;
    g.len = v.size * (any > 0 ? float(s88m::pow(2.0, -2.0 * double(any * v.rng.uni()))) : 1.f);
    if (g.len < 8) g.len = 8;
    g.t = late;
    g.gain = any > 0 ? 1 - 0.8f * any * v.rng.uni() : 1.f;
    g.w = grain::Window::of(any > 0 ? clip(v.shape + 0.5f * any * v.rng.bi(), 0, 1) : v.shape);
    g.pan = v.width > 0 ? v.width * v.rng.bi() : 0.f;
    g.step = v.own * (v.cents > 0 ? s88m::pow(2.0, double(v.cents * v.rng.bi()) / 1200) : 1.0);
    const double from = v.afresh ? 0 : v.turn;
    if (v.wave) {
        if (g.step > 0.45) g.step = 0.45;
        g.fr = grain::waveAt(*v.tab, v.place + (any > 0 ? 0.5f * any * v.rng.bi() : 0.f), g.mix);
        g.lev = v.tab->levelFor(g.step);
        g.at = from + double(late) * g.step;
        g.at -= std::floor(g.at);
    } else {
        const double L = double(v.smp->length()), need = double(g.len) * g.step + v.period + 3, room = L - need > 0 ? L - need : 0;
        double at = double(v.place) * room + (any > 0 ? double(any * v.rng.bi()) * 0.25 * L : 0.0);
        at = at < 0 ? 0 : at > room ? room : at;
        g.at = std::floor(at / v.period) * v.period + from + double(late) * g.step; // (whole periods in: grains agree wherever they are read)
        g.fr = g.lev = 0;
        g.mix = 0;
    }
    ++v.live;
}

void start(Mem m, const Ctl& c, bool wave) {
    Stream& v = state<Stream>(m);
    v.wave = wave;
    v.rng.s = c.seed | 1;
    set(m, c);
}
void startSample(Mem m, const Ctl& c) { start(m, c, false); }
void startWave(Mem m, const Ctl& c) { start(m, c, true); }

float tick(Mem m, float pm) {
    Stream& v = state<Stream>(m);
    if (v.smp == nullptr && v.tab == nullptr) return 0;
    v.turn += v.own;
    if (v.turn >= v.period) v.turn -= v.period * std::floor(v.turn / v.period);
    v.wait -= v.inc;
    for (int k = 0; k < 4 && v.wait <= 0; ++k) {
        float late = float(-v.wait / v.inc);
        if (!(late < 1)) late = 0; // (the first of a note, and a rate just changed)
        begin(v, late);
        v.wait += grain::wait(v.scatter, v.rng);
    }
    float mid = 0, side = 0;
    const float* d = v.smp != nullptr ? v.smp->data->data() : nullptr;
    const long L = v.smp != nullptr ? long(v.smp->length()) : 0;
    const double push = double(pm) * v.period;
    for (int k = 0, left = v.live; k < MAXP && left > 0; ++k) {
        Particle& g = v.p[k];
        if (g.len <= 0) continue;
        --left; // (counted down apart from `live`: one that ends here must not hide the last)
        float x;
        if (d != nullptr) {
            const double at = g.at + push;
            const double fl = std::floor(at);
            const long i = fl < -4 ? -4 : fl > double(L + 4) ? L + 4 : long(fl);
            const auto pt = [&](long q) { return q >= 0 && q < L ? d[q] : 0.f; };
            x = i >= 1 && i + 2 < L ? grain::cubic(d[i - 1], d[i], d[i + 1], d[i + 2], float(at - fl))
                                    : grain::cubic(pt(i - 1), pt(i), pt(i + 1), pt(i + 2), float(at - fl));
            g.at += g.step;
        } else {
            double at = g.at + push;
            at -= std::floor(at);
            if (at >= 1) at = 0;
            x = v.tab->at(g.fr, g.lev, at);
            if (g.mix > 0) x += (v.tab->at(g.fr + 1, g.lev, at) - x) * g.mix;
            g.at += g.step;
            if (g.at >= 1) g.at -= 1;
        }
        x *= g.w.at(g.t / g.len) * g.gain;
        mid += x;
        side += x * g.pan;
        g.t += 1;
        if (g.t >= g.len) { g.len = 0; --v.live; }
    }
    if (v.gstep != 0) { v.gain += v.gstep; if ((v.gstep > 0) == (v.gain >= v.gwant)) { v.gain = v.gwant; v.gstep = 0; } }
    const float in[2] = { grain::bound(mid * v.gain), grain::bound(side * v.gain) };
    for (int q = 0; q < 2; ++q) {
        v.y1[q] = snap0(in[q] - v.x1[q] + v.dc * v.y1[q]);
        v.x1[q] = in[q];
    }
    if (m.side != nullptr) *m.side = v.y1[1];
    return v.y1[0];
}

} // namespace
const Model PARTICLES = { "PARTICLES", startSample, set, tick };
const Model WAVE_PARTICLES = { "WAVE PARTICLES", startWave, set, tick };
long particlesBegun(const void* st) { return static_cast<const Stream*>(st)->begun; }
} // namespace kind
} // namespace s88
