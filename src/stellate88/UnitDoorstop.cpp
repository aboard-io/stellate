// THE EXAMPLE of docs/MODELLER-GUIDE.md: a whole model in one file. A door stop: a stiff coil that sinks in pitch as it
// swings further, so a hard blow starts low and climbs as it dies. One mode, one port, one audio input.
#include "Unit.h"
#include "Maths.h"
#include <cmath>

namespace s88 {
namespace unit {
namespace {

struct Doorstop : Unit {
    enum { Push, Tune, Decay, Sag };                 // the inputs, in the declaration's order
    double p = 0, q = 0, a = 0, s = 0, D = 1, b = 5; // sqrt(m) v, sqrt(k) x (ModeBank.h has the method)
    double pm = 0, hz = 60, sag = 0, src = 0, heat = 0;
    void reset() override { p = q = pm = src = heat = 0; effort[0] = 0; }
    void start(const NoteOn&) override {}
    void control(const Block& c) override {
        hz = c.hz * s88m::exp2(c.in[Tune] / 12.0);
        s = 6.91 / (c.in[Decay] * sr); sag = c.in[Sag];
    }
    void begin(const float* in) override {
        const double low = 1 / (1 + sag * 40 * (p * p + q * q));       // the further it swings the lower it goes
        a = tanPi(std::min(.45, hz * low / sr)); D = 1 / (1 + s + a * a); // (energy is p and q: this cannot add any)
        pm = D * (p - a * q);
        line[0].Y = b * b * D / (2 * sr);
        line[0].f0 = b * pm + line[0].Y * in[Push];
        lineMoved = true;                                                // Y moved, so the joints are solved anew
    }
    void end(const float* in, float* out) override {
        const double e = effort[0] + in[Push];
        pm += D * b * e / (2 * sr);
        src += in[Push] * b * pm / sr; heat += 2 * s * pm * pm;
        q += 2 * a * pm; p = 2 * pm - p;
        out[0] = float(pm * 2);
    }
    double nominalY(int) const override { return .05; }
    double energy() const override { return .5 * (p * p + q * q); }
    double work() const override { return src; }
    double lost() const override { return heat; }
    bool done() const override { return p * p + q * q < 1e-10; }
};

} // namespace

const Decl& doorstop() {
    static const Decl d { "doorstop", "A door stop: a coil that sinks as it swings and climbs as it dies",
        { { "push", "N", -20, 20, 0, Rate::Audio, Curve::Lin, "A force on its end" },
          { "tune", "semitones", -48, 48, -24, Rate::Control, Curve::Lin, "From the note" },
          { "decay", "s", .05f, 10, 1.5f, Rate::Control, Curve::Log, "How long it swings" },
          { "sag", "", 0, 1, .3f, Rate::Control, Curve::Lin, "How far a big swing lowers it" } },
        { { "sound", "The coil on the wall" } },
        { { "end", Domain::Mech, Role::Line, "The end you kick" } },
        { 1, 1, true }, Life::Note,
        [](const Decl& decl, const Json&, double sr, std::string*) -> std::unique_ptr<Unit> {
            auto u = std::make_unique<Doorstop>(); u->decl = &decl; u->sr = sr; return u;
        } };
    return d;
}

S88_UNIT(doorstop)

} // namespace unit
} // namespace s88
