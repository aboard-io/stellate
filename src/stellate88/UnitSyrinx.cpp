// SYRINX (docs/WILD.md): a bird. Two sides that each sing, moved by a loop of two muscles, breath and pull, whose phase alone
// makes a syllable rise, fall, arch or dip (Syrinx.cpp has the physics and where it comes from). The windpipe is a real
// one with a beak on the end that can be held to a string. The two muscles are also outputs: they can move anything.
#include "UnitThroat.h"

namespace s88 {
namespace unit {
namespace {
constexpr double PI = 3.14159265358979323846;
inline float cosT(double x) { return s88m::cos(float((x - std::floor(x)) * 2 * PI)); }

struct Syrinx : Unit {
    enum { Push, Breath, Tune, Pull, Shape, Sweep, Rate_, Second, Tone, Size, Air, Vary };
    struct Side { double ph = 0, hz = 0, dHz = 0; float amp = 0, want = 0, dWant = 0, r = 0; };
    Throat t; Side s[2]; uint32_t rng = 1;
    double gest = 0, len = 1, turn = 0, wide = 1, lift = 0; float vel = 1, muscle = 0, press = 0, dPress = 0, pull = 0, dPull = 0, vary = 0, air = 0, hiss = 0; bool held = false, sung = false, rest_ = true;
    float bi() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return float(int32_t(rng)) * (1.f / 2147483648.f); }
    void syllable() { // (each its own, as far as VARY says)
        turn = .5 * vary * bi(); wide = 1 + .7 * vary * bi(); lift = .45 * vary * bi(); len = 1 + .45 * vary * bi();
    }
    double nominalY(int) const override { return t.nominalY(); }
    void reset() override { t.rest(); for (auto& v : s) v = Side {}; gest = 0; muscle = press = dPress = pull = dPull = hiss = 0; held = sung = false; rest_ = true; effort[0] = 0; line[0] = { 0, 1e-7 }; }
    void start(const NoteOn& n) override { vel = n.vel; held = true; if (!n.slur) { rng = n.seed * 2654435761u | 1u; for (int i = 0; i < 4; ++i) bi(); gest = 0; turn = lift = 0; wide = len = 1; rest_ = true; } }
    void control(const Block& c) override {
        t.bank.still();
        held = c.held; vary = c.in[Vary]; air = c.in[Air];
        const double rate = c.in[Rate_], dt = c.n / sr;
        gest += dt * rate / len; if (gest >= 1) { gest -= std::floor(gest); syllable(); }
        const bool one = rate < .06; // (one gesture, held at its middle)
        if (one) gest = std::min(.5, gest + dt * 6);
        const float up = -cosT(gest);
        float p = c.in[Breath] * (.6f + .4f * vel) * 1.6f - .42f + .62f * (one ? std::min(1.f, up + .4f) : up);
        if (!held) p = -1;
        const double shape = c.in[Shape] + turn, loop = one ? -cosT(shape - .25) * (1 - 2 * gest) : cosT(gest + shape) - cosT(.5 + shape);
        const double oct = c.in[Sweep] / 12 * wide * loop * .5 + lift * std::min(1.f, c.in[Sweep] / 6) + c.in[Pull] / 12;
        const float pTo = std::max(0.f, p), lTo = float(loop * .5);
        dPress = (pTo - press) / float(c.n); dPull = (lTo - pull) / float(c.n); if (rest_) { pull = lTo; dPull = 0; }
        const double base = c.hz * s88m::exp2(c.in[Tune] / 12.0), two = c.in[Second];
        for (int i = 0; i < 2; ++i) {
            Side& v = s[i];
            const double hz = std::min(.32 * sr, std::max(20.0, base * s88m::exp2(i ? oct * (1 - .13 * two) + two / 12 : oct)));
            if (rest_) v.hz = hz;
            v.dHz = (hz - v.hz) / c.n;
            const float to = p > 0 && (i == 0 || two > .01) ? std::sqrt(std::min(p, 1.4f)) : 0.f;
            v.dWant = (to - v.want) / float(c.n);
            v.r = std::min(.97f * std::sqrt(c.in[Tone]) * (1 - .18f * std::min(1.f, pTo)), float(s88m::exp(-6.9 * hz / (.5 * sr)))); // (its harmonics end where hearing does)
        }
        rest_ = false; sung = sung || p > 0;
        // the windpipe and the beak: the first resonance follows the song, as a singing bird's does
        const double step = 345 / (2 * c.in[Size] * .01), pipe = step * .5;
        t.hz[0] = std::max(200.0, s[0].hz * 1.04); t.wide[0] = std::max(260.0, .5 * s[0].hz);
        t.hz[1] = std::max(t.hz[0] * 1.5, pipe * (1 + 2 * std::floor(std::max(1.0, t.hz[0] / step + .5)))); t.wide[1] = 250 + .12 * t.hz[1];
        t.shape(2, std::max(step, .6 * t.hz[1])); // (many resonances crowded above the song, with none under them, would be a gain no pipe has)
        line[0].Y = t.Y(); lineMoved = true;
    }
    void begin(const float* in) override {
        const float push = std::min(6.f, std::max(-6.f, in[Push]));
        muscle += (push - muscle) * .09f; press += dPress; pull += dPull;
        float y = 0, blown = 0; const float was[2] = { s[0].amp, s[1].amp };
        for (int i = 0; i < 2; ++i) {
            Side& v = s[i];
            v.hz += v.dHz; v.want += v.dWant;
            const float want = std::max(0.f, v.want + (v.want > .001f ? .35f : i ? 0.f : .12f) * muscle);
            if (want < 1e-4f && v.amp < 1e-4f) { v.amp = 0; continue; }
            const double f = v.hz / sr;
            v.amp += std::min(1.f, std::max(-1.f, want - v.amp)) * float(std::min(.5, .22 * f)); // (the swing grows over a few of its own cycles)
            v.ph += f * (1 + .1 * std::min(3.f, std::max(-3.f, muscle))); v.ph -= std::floor(v.ph);
            const float c = cosT(v.ph), w = (c - v.r) / (1 - 2 * v.r * c + v.r * v.r) * (1 - v.r * v.r) * (1 + 1.2f * v.r * v.r);
            y += w * std::min(v.amp, 1.5f) * (1 - .3f * was[1 - i] * (.5f + .5f * cosT(s[1 - i].ph))); blown += v.amp; // (one breath between them)
        }
        const float white = bi(); hiss += (white - hiss) * .3f;
        y += air * blown * (white - hiss) * .5f;
        line[0].f0 = t.free(y * 1.5e-5 * 2200 / std::max(500.0, s[0].hz));
    }
    void end(const float*, float* out) override {
        const float p = t.speak(effort[0], books);
        out[0] = p * 24; out[1] = press; out[2] = pull;
    }
    double energy() const override { return t.energy(); }
    double work() const override { return t.src; }
    double lost() const override { return t.bank.lost; }
    bool done() const override { return !held && s[0].amp + s[1].amp < 1e-4f; }
};
} // namespace

const Decl& syrinx() {
    static const Decl d { "syrinx", "A bird: two voices on one breath, and a beak that can be held to things",
        { { "push", "", -4, 4, 0, Rate::Audio, Curve::Lin, "On the breath" },
          { "breath", "", 0, 1.5f, .8f, Rate::Control, Curve::Lin, "The pressure behind it. Low, a syllable breaks up" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "pull", "semitones", -24, 24, 0, Rate::Control, Curve::Lin, "The muscle that sets the pitch, moved from outside" },
          { "shape", "turns", 0, 1, .5f, Rate::Control, Curve::Lin, "Dips, rises, arches, falls" },
          { "sweep", "semitones", 0, 24, 5, Rate::Control, Curve::Lin, "How far a syllable goes" },
          { "rate", "Hz", .05f, 60, 6, Rate::Control, Curve::Log, "Syllables a second. At the bottom, one, held" },
          { "second", "semitones", 0, 19, 0, Rate::Control, Curve::Lin, "The other side, this far above" },
          { "tone", "", 0, 1, .1f, Rate::Control, Curve::Lin, "A whistle to a rasp" },
          { "size", "cm", 1, 120, 4, Rate::Control, Curve::Log, "The windpipe: a wren's to a crane's" },
          { "air", "", 0, 1, .06f, Rate::Control, Curve::Lin, "The breath heard in it" },
          { "vary", "", 0, 1, 0, Rate::Control, Curve::Lin, "How unlike each other the syllables are" } },
        { { "sound", "What it gives the air" }, { "breath", "Its breath, 0 to 1 and over" }, { "pull", "Its other muscle, -1 to 1" } },
        { { "beak", Domain::Acoustic, Role::Line, "The open end" } },
        { 4, 1, true }, Life::Player,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Syrinx>(); u->decl = &decl; u->sr = sr; u->t.prepare(sr, 1.2 * 345 / 3e-5); u->reset(); return u; } };
    return d;
}

S88_UNIT(syrinx)

} // namespace unit
} // namespace s88
