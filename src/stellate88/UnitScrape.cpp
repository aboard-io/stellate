// SCRAPE (docs/WILD.md): a point drawn over ridges, or a ball rolled over them, on whatever it is joined to. The ridges pass
// at the note. The point follows them while the hand's weight holds it down and flies when it cannot: it never pulls.
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
double bump(int64_t i) { uint32_t x = uint32_t(i) * 0x9E3779B9u; x ^= x >> 15; x *= 0x85EBCA6Bu; x ^= x >> 13; x *= 0xC2B2AE35u; x ^= x >> 16; return double(x >> 8) * (2.0 / 16777216.0) - 1; }

struct Scrape : Unit {
    enum { Weight, Speed, Tune, Rough, Depth, Grip, Attack, Release };
    double at = 0, inc = 0, dInc = 0, was = 0, F = 0, src = 0, waste = 0, g = 0, kUp = 1, kDn = 1, R = 1, rough = 0, depth = 0; bool held = false, first = true; uint32_t seed = 1;
    double nominalY(int) const override { return .24; }
    void reset() override { at = inc = dInc = was = F = src = waste = g = 0; held = false; first = true; effort[0] = 0; }
    void start(const NoteOn& n) override { held = true; if (!n.slur) { at = n.seed % 4096; first = true; } }
    void control(const Block& c) override {
        held = c.held;
        const double to = std::min(.2, c.hz * s88m::exp2(c.in[Tune] / 12.0) * c.in[Speed] / sr);
        rough = c.in[Rough]; depth = c.in[Depth] * 1e-3; R = c.in[Grip];
        if (first) { inc = to; dInc = 0; was = height(at); first = false; } else dInc = (to - inc) / c.n;
        kUp = 1 - s88m::exp(-3 / (c.in[Attack] * sr)); kDn = 1 - s88m::exp(-3 / (c.in[Release] * sr));
    }
    double height(double p) const { // (always the same patch of the same surface)
        const int64_t i = int64_t(std::floor(p)); const double u = p - double(i), a = 1 - rough * (.5 + .5 * bump(i)), w = std::min(1.0, std::max(0.0, u + .3 * rough * bump(i + 77777) * u * (1 - u) * 4));
        return a * 16 * w * w * (1 - w) * (1 - w);
    }
    double law(int, Line d) override {
        g += ((held ? 1 : 0) - g) * (held ? kUp : kDn);
        inc += dInc; at += inc; if (at > 1e9) at -= 1e9;
        const double h = height(at), ve = (h - was) * depth * sr * g, N = std::max(0.f, weight) * g; was = h;
        F = R * (ve - d.f0) / (1 + R * d.Y);
        if (F < -N) F = -N; // (off the surface: the weight alone brings it back)
        const double f = d.f0 + d.Y * F;
        src += F * ve / sr; waste += F * (ve - f) / sr;
        return F;
    }
    float weight = 1;
    void begin(const float* in) override { weight = in[Weight]; }
    void end(const float*, float* out) override { out[0] = float(F * .3); }
    double work() const override { return src; }
    double lost() const override { return waste; }
    bool done() const override { return !held && g < 1e-4; }
};
} // namespace

const Decl& scrape() {
    static const Decl d { "scrape", "A point drawn over ridges, on what it is joined to: a comb to a stone on concrete",
        { { "weight", "N", 0, 10, 1.5f, Rate::Audio, Curve::Lin, "The hand on it. Light, it skips" },
          { "speed", "times", .02f, 8, 1, Rate::Control, Curve::Log, "Of the hand. At 1 the ridges pass at the note" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "rough", "", 0, 1, .15f, Rate::Control, Curve::Lin, "Even ridges to a broken surface" },
          { "depth", "mm", .001f, 2, .4f, Rate::Control, Curve::Log, "How tall the ridges are" },
          { "grip", "kg/s", .01f, 50, 1, Rate::Control, Curve::Log, "How stiff the point is" },
          { "attack", "s", .001f, 5, .02f, Rate::Control, Curve::Log, "How long the hand takes to arrive" },
          { "release", "s", .002f, 5, .06f, Rate::Control, Curve::Log, "How long it takes to leave" } },
        { { "force", "Its push" } }, { { "point", Domain::Mech, Role::Law, "What it is drawn over" } },
        { 1, 1, true, false }, Life::Player,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> { auto u = std::make_unique<Scrape>(); u->decl = &decl; u->sr = sr; u->reset(); return u; } };
    return d;
}

S88_UNIT(scrape)

} // namespace unit
} // namespace s88
