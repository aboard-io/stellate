// The units that only carry signal: an oscillator, noise, an envelope, an LFO, a filter, a drive, a gain and a
// delay (Unit.h). None has a port; everything they do is in end().
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {

constexpr double PI = 3.14159265358979323846;
template <class T> std::unique_ptr<Unit> makeOf(const Decl& d, const Json& c, double sr, std::string* why) {
    auto u = std::make_unique<T>();
    u->decl = &d; u->sr = sr;
    if (!u->prepare(c, why)) return nullptr;
    u->reset();
    return u;
}
struct Dice { uint32_t s = 1; float bi() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return float(int32_t(s)) * (1.f / 2147483648.f); } };
inline float turnSine(double x) { x -= std::floor(x); return s88m::sin(float(x * 2 * PI)); }
inline float blep(double t, double dt) { // the step's band-limited corner (polyBLEP)
    if (t < dt) { const double x = t / dt; return float(x + x - x * x - 1); }
    if (t > 1 - dt) { const double x = (t - 1) / dt; return float(x * x + x + x + 1); }
    return 0;
}

struct Osc : Unit {
    enum { Phase, Tune, Shape, Width, Sync };
    double ph = 0, inc = 0; float shape = 0, width = .5f, last = 0;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { ph = 0; last = 0; }
    void start(const NoteOn& n) override { if (!n.slur) ph = 0; }
    void control(const Block& c) override { inc = std::min(.45, c.hz * s88m::exp2(c.in[Tune] / 12.0) / sr); shape = c.in[Shape]; width = c.in[Width]; }
    float wave(int w, double t) const {
        switch (w) {
        case 0: return turnSine(t);
        case 1: return float(t < .5 ? 4 * t - 1 : 3 - 4 * t);
        case 2: return float(2 * t - 1) - blep(t, inc);
        default: { const double u = t + 1 - width; const double v = u - std::floor(u); return (t < width ? 1.f : -1.f) + blep(t, inc) - blep(v, inc); }
        }
    }
    void end(const float* in, float* out) override {
        if (in[Sync] > 0 && last <= 0) ph = 0;
        last = in[Sync];
        ph += inc; if (ph >= 1) ph -= 1;
        double t = ph + in[Phase]; t -= std::floor(t);
        const float s = std::min(2.999f, std::max(0.f, shape)); const int i = int(s); const float f = s - float(i);
        const float x = wave(i, t);
        out[0] = f > 0 ? x + (wave(i + 1, t) - x) * f : x;
    }
};
struct Noise : Unit {
    enum { Colour, Rate_ };
    Dice d; float lp = 0, k = 1, held = 0; double at = 0, inc = 1;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { lp = held = 0; at = 0; }
    void start(const NoteOn& n) override { if (!n.slur) d.s = n.seed * 2654435761u | 1u; }
    void control(const Block& c) override { k = float(1 - s88m::exp(-2 * PI * 60 * s88m::pow(400.0, double(c.in[Colour])) / sr)); inc = c.in[Rate_] >= 20000 ? 1 : c.in[Rate_] / sr; }
    void end(const float*, float* out) override {
        at += inc; if (at >= 1) { at -= std::floor(at); held = d.bi(); }
        lp += (held - lp) * k; out[0] = lp * (1 + 2 * (1 - k));
    }
};
struct Envelope : Unit {
    enum { A, D_, S, R, Touch };
    float v = 0, vel = 1, sus = 1; double kA = 1, kD = 0, kR = 0; int st = 0;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { v = 0; st = 0; }
    void start(const NoteOn& n) override { vel = n.vel; st = n.slur && v > 0 ? 2 : 1; }
    void control(const Block& c) override {
        kA = 1 / (std::max(.0005f, c.in[A]) * sr); kD = 1 - s88m::exp(-4.6 / (std::max(.001f, c.in[D_]) * sr)); kR = 1 - s88m::exp(-4.6 / (std::max(.001f, c.in[R]) * sr)); sus = c.in[S];
        if (!c.held && st != 0) st = 3;
        top = 1 - c.in[Touch] * (1 - vel);
    }
    float top = 1;
    void end(const float*, float* out) override {
        if (st == 1) { v += float(kA); if (v >= 1) { v = 1; st = 2; } }
        else if (st == 2) v += (sus - v) * float(kD);
        else if (st == 3) { v -= v * float(kR); if (v < 1e-5f) { v = 0; st = 0; } }
        out[0] = v * top;
    }
    bool done() const override { return v < 1e-4f && st != 1; }
};
struct Lfo : Unit {
    enum { Hz, Shape, Fade };
    double ph = 0, inc = 0, age = 0, fade = 0; float shape = 0, a = 0, b = 0; Dice d;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { ph = age = 0; a = b = 0; }
    void start(const NoteOn& n) override { if (!n.slur) { age = 0; ph = 0; d.s = n.seed * 40503u | 1u; a = d.bi(); b = d.bi(); } }
    void control(const Block& c) override { inc = c.in[Hz] / sr; shape = c.in[Shape]; fade = c.in[Fade] * sr; }
    void end(const float*, float* out) override {
        ph += inc; if (ph >= 1) { ph -= std::floor(ph); a = b; b = d.bi(); }
        age += 1;
        const float t = float(ph), g = fade > 1 ? float(std::min(1.0, age / fade)) : 1.f;
        const float w[5] = { turnSine(ph), t < .5f ? 4 * t - 1 : 3 - 4 * t, 1 - 2 * t, t < .5f ? 1.f : -1.f, a + (b - a) * t * t * (3 - 2 * t) };
        const float s = std::min(3.999f, std::max(0.f, shape)); const int i = int(s);
        out[0] = (w[i] + (w[i + 1] - w[i]) * (s - float(i))) * g;
    }
};
struct Filter : Unit {
    enum { InA, Cut, Res, Mode, Track };
    double a = 0, b = 0, g = 0, k = 1; float mode = 0;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { a = b = 0; }
    void start(const NoteOn&) override {}
    double base = 0, hzc = 0;
    void control(const Block& c) override {
        base = s88m::exp2(double(c.in[Track]) * s88m::log2(std::max(8.0, c.hz) / 261.63));
        k = 2 - 1.98 * c.in[Res]; mode = c.in[Mode]; hzc = -1;
        if (std::fabs(a) < 1e-18) a = 0;
        if (std::fabs(b) < 1e-18) b = 0;
    }
    void end(const float* in, float* out) override {
        const double hz = in[Cut] * base;
        if (hz != hzc) { hzc = hz; g = tanPi(std::min(.46, std::max(1e-5, hz / sr))); }
        const double x = in[InA], hp = (x - (k + g) * a - b) / (1 + g * (g + k)), bp = a + g * hp, lp = b + g * bp;
        a = bp + g * hp; b = lp + g * bp;
        if (!(std::fabs(a) < 1e6) || !(std::fabs(b) < 1e6)) a = b = 0;
        out[0] = float(mode <= 1 ? lp + (bp * k - lp) * mode : bp * k + (hp - bp * k) * std::min(1.f, mode - 1));
    }
};
struct Drive : Unit {
    enum { InA, Amount, Bias };
    float dcx = 0, dcy = 0;
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override { dcx = dcy = 0; }
    void start(const NoteOn&) override {}
    void control(const Block&) override {}
    void end(const float* in, float* out) override {
        const float g = 1 + in[Amount] * in[Amount] * 40, y = s88m::tanh(in[InA] * g + in[Bias]) / (1 + in[Amount] * 1.5f);
        dcy = y - dcx + .9995f * dcy; dcx = y; if (std::fabs(dcy) < 1e-18f) dcy = 0;
        out[0] = dcy;
    }
};
struct Gain : Unit {
    enum { InA, Level, Ring };
    bool prepare(const Json&, std::string*) { return true; }
    void reset() override {}
    void start(const NoteOn&) override {}
    void control(const Block&) override {}
    void end(const float* in, float* out) override { out[0] = in[InA] * in[Level] * (1 - std::fabs(in[Ring]) + in[Ring]); }
};
struct Delay : Unit {
    enum { InA, Time, Back, Mix };
    std::vector<float> m; int w = 0; double at = 0, to = 0; float lp = 0;
    bool prepare(const Json& c, std::string*) { int n = 1; const double want = std::min(4.0, std::max(.02, c["most"].num(1))) * sr; while (n < want + 8) n *= 2; m.assign(size_t(n), 0.f); return true; }
    void reset() override { std::fill(m.begin(), m.end(), 0.f); w = 0; at = 0; lp = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& c) override { to = std::min(double(m.size() - 4), std::max(2.0, c.in[Time] * sr)); if (at == 0) at = to; }
    void end(const float* in, float* out) override {
        at += (to - at) * .0006;
        const int mask = int(m.size()) - 1, i = int(at); const float f = float(at - i), a = m[size_t((w - i) & mask)], b = m[size_t((w - i - 1) & mask)], y = a + (b - a) * f;
        lp += (y - lp) * .5f;
        float x = in[InA] + lp * in[Back]; if (!(std::fabs(x) < 8)) x = std::isfinite(x) ? (x > 0 ? 8.f : -8.f) : 0; if (std::fabs(x) < 1e-18f) x = 0;
        m[size_t(w)] = x; w = (w + 1) & mask;
        out[0] = in[InA] + (y - in[InA]) * in[Mix];
        peak = std::max(std::fabs(x), peak * .9999f);
    }
    float peak = 0;
    bool done() const override { return peak < 1e-4f; }
};

const In audioIn(const char* n, float lo, float hi, float d, const char* tip) { return { n, "", lo, hi, d, Rate::Audio, Curve::Lin, tip }; }
const In tuneIn() { return { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" }; }

} // namespace

#define S88_HEARD true
#define S88_SIGNAL(fn, T, slots, tip, ...) const Decl& fn() { static const Decl d { #fn, tip, __VA_ARGS__, {}, { slots, 1, true, S88_HEARD }, Life::Note, makeOf<T> }; return d; }
#define L(...) { __VA_ARGS__ }
S88_SIGNAL(osc, Osc, 1, "An oscillator: sine, triangle, saw, pulse and what is between", L(audioIn("phase", -4, 4, 0, "Turns added to its phase"), tuneIn(),
    { "shape", "", 0, 3, 2, Rate::Control, Curve::Lin, "Sine, triangle, saw, pulse" }, { "width", "", .02f, .98f, .5f, Rate::Control, Curve::Lin, "The pulse's" }, audioIn("sync", -1, 1, 0, "Starts again as this rises through nothing")), L({ "out" }))
S88_SIGNAL(noise, Noise, 1, "Noise, dark to white, and slower to crackle", L({ "colour", "", 0, 1, 1, Rate::Control, Curve::Lin, "Dark to white" },
    { "rate", "Hz", 1, 24000, 24000, Rate::Control, Curve::Log, "How often it moves" }), L({ "out" }))
#undef S88_HEARD
#define S88_HEARD false
S88_SIGNAL(envelope, Envelope, 1, "An envelope the key opens", L({ "attack", "s", .0005f, 20, .005f, Rate::Control, Curve::Log, "" }, { "decay", "s", .001f, 30, .4f, Rate::Control, Curve::Log, "" },
    { "sustain", "", 0, 1, .7f, Rate::Control, Curve::Lin, "" }, { "release", "s", .001f, 30, .2f, Rate::Control, Curve::Log, "" }, { "touch", "", 0, 1, .7f, Rate::Control, Curve::Lin, "How far velocity sets its height" }), L({ "out" }))
S88_SIGNAL(lfo, Lfo, 1, "A slow wave", L({ "rate", "Hz", .01f, 200, 5, Rate::Control, Curve::Log, "" }, { "shape", "", 0, 4, 0, Rate::Control, Curve::Lin, "Sine, triangle, ramp, square, wandering" },
    { "fade", "s", 0, 5, 0, Rate::Control, Curve::Lin, "How long it takes to arrive" }), L({ "out" }))
#undef S88_HEARD
#define S88_HEARD true
S88_SIGNAL(filter, Filter, 1, "A filter: low, band, high", L(audioIn("in", -1, 1, 0, "What it filters"), { "cutoff", "Hz", 16, 20000, 2000, Rate::Audio, Curve::Log, "" },
    { "resonance", "", 0, 1, .2f, Rate::Control, Curve::Lin, "" }, { "mode", "", 0, 2, 0, Rate::Control, Curve::Lin, "Low, band, high" }, { "follow", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How far the keys move it" }), L({ "out" }))
S88_SIGNAL(drive, Drive, 1, "A drive that folds loud into bright", L(audioIn("in", -1, 1, 0, "What it drives"), audioIn("amount", 0, 1, .3f, "How hard"), audioIn("bias", -1, 1, 0, "Leaning to one side")), L({ "out" }))
S88_SIGNAL(gain, Gain, 1, "A gain, opened by whatever reaches level", L(audioIn("in", -1, 1, 0, "What it passes"), audioIn("level", 0, 1, 1, "How much"), audioIn("ring", -1, 1, 0, "Multiplied by this")), L({ "out" }))
S88_SIGNAL(delay, Delay, 1, "A delay. config: most, the seconds it can hold", L(audioIn("in", -1, 1, 0, "What it repeats"), { "time", "s", .0005f, 4, .02f, Rate::Control, Curve::Log, "" },
    audioIn("feedback", -.98f, .98f, .3f, ""), audioIn("mix", 0, 1, .5f, "")), L({ "out" }))
#undef S88_SIGNAL
#undef S88_HEARD
#undef L
S88_UNIT(osc)
S88_UNIT(noise)
S88_UNIT(envelope)
S88_UNIT(lfo)
S88_UNIT(filter)
S88_UNIT(drive)
S88_UNIT(gain)
S88_UNIT(delay)

} // namespace unit
} // namespace s88
