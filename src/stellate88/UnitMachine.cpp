// PRESS and GEARS (docs/WILD.md): machines as players. A press is a mass thrown at whatever it is joined to, again and again;
// gears push on what holds them as their teeth meet. Neither has a sound of its own: a press on a bell, on a throat, on
// a cello's bridge is that thing struck by a machine. (Machine.cpp has the whole machines, with their own bodies.)
#include "Unit.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88 {
namespace unit {
namespace {
constexpr double PI = 3.14159265358979323846;
const In rateIn(float d) { return { "rate", "Hz", .1f, 60, d, Rate::Control, Curve::Log, "Strokes a second" }; }
template <class T> std::unique_ptr<Unit> makeOf(const Decl& d, const Json&, double sr, std::string*) { auto u = std::make_unique<T>(); u->decl = &d; u->sr = sr; u->reset(); return u; }

// ---------------------------------------------------------------- a press: a ram on a spring of a face, F = K c + R c' while it touches
struct Press : Unit {
    enum { Clock, Rate_, Speed, Hard, Mass, Rattle };
    double M = .02, K = 1e6, R = 1, c = -1, v = 0, xs = 0, src = 0, waste = 0, turn = 1, F = 0; float last = 0, vel = 1; uint32_t rng = 1; bool held = false, flying = false; int bounces = 0;
    double uni() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return rng * (1.0 / 4294967296.0); }
    double nominalY(int) const override { return .24; }
    double energy() const override { return flying ? .5 * M * v * v + (c > 0 ? .5 * K * c * c : 0) : 0; }
    void reset() override { c = -1; v = src = waste = F = 0; turn = 1; last = 0; held = flying = false; effort[0] = 0; }
    void start(const NoteOn& n) override { vel = n.vel; held = true; if (!n.slur) { rng = n.seed * 2654435761u | 1u; turn = 1; } }
    double inc = 0, speed = 3, rattle = 0;
    void control(const Block& b) override {
        const double was = energy();
        held = b.held; inc = b.in[Rate_] / sr; speed = b.in[Speed] * (.1 + .9 * vel); rattle = b.in[Rattle]; M = b.in[Mass] * 1e-3; K = b.in[Hard]; R = .15 * std::sqrt(K * M);
        src += energy() - was;
    }
    void blow(double s) { waste += energy(); flying = true; c = -s * 1.5 / sr; v = s; src += .5 * M * s * s; }
    double law(int, Line d) override {
        if (inc > .11 / sr) turn += inc; // (at the bottom only the clock throws it)
        if (held && turn >= 1) { turn -= std::floor(turn); bounces = rattle > 0 ? 3 : 0; blow(speed * (.96 + .08 * uni())); }
        if (!flying) return F = 0;
        // the squeeze c by the midpoint: its spring is energy exactly, its loss is heat, and it never pulls
        const double dt = 1 / sr, B = d.Y + dt / (2 * M), r0 = v - d.f0;
        double r = r0; F = 0;
        if (c > 0 || c + dt * r0 > 0) {
            const double lead = c > 0 ? K * c : 0, k = .5 * K * dt + R; // F = K (c + r dt / 2) + R r
            r = (r0 - B * lead) / (1 + B * k); F = lead + k * r;
            if (F <= 0) { F = 0; r = r0; }
        }
        const double c1 = c + dt * r, v1 = v - dt * F / M, e0 = energy();
        c = c1; v = v1;
        waste += e0 - energy() - F * (d.f0 + d.Y * F) * dt; // (what neither the ram keeps nor the body took)
        if (c < 0 && r < 0 && F == 0 && c < -2e-4) {
            waste += energy(); flying = false;
            if (bounces > 0) { --bounces; blow(speed * rattle * (.12 + .3 * uni())); }
        }
        return F;
    }
    void begin(const float* in) override { if (in[Clock] > .5f && last <= .5f) { turn = 1; } last = in[Clock]; }
    void end(const float*, float* out) override { out[0] = float(F * .02); out[1] = float(1 - 2 * std::min(1.0, turn)); }
    double work() const override { return src; }
    double lost() const override { return waste; }
    bool done() const override { return !held && !flying; }
};

// ---------------------------------------------------------------- gears: teeth that lean on what holds the shaft
// A tooth's error is a movement; the shaft's stiffness turns it into a push, F = R (movement's speed - the body's). The
// teeth are whole in number, so the turn's own sidebands stand exactly a turn apart, and the wear is on the teeth.
struct Gears : Unit {
    enum { Load, Tune, Turn, Wear, Tap, Grip, Up };
    double at = 0, inc = 0, dInc = 0, teeth = 30, bear = 0, next = 1, was = 0, R = 1, F = 0, src = 0, waste = 0, run = 0; float tooth[64], err = 0, load = 0, wear = 0, tapped = 0, tap = 0, vel = 1; uint32_t rng = 7; bool held = false;
    float bi() { rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5; return float(int32_t(rng)) * (1.f / 2147483648.f); }
    double nominalY(int) const override { return .24; }
    void reset() override { rng = 0x6A09E667u; for (auto& t : tooth) t = bi(); at = bear = was = F = src = waste = run = 0; inc = dInc = 0; err = tapped = 0; next = .4; held = false; effort[0] = 0; }
    void start(const NoteOn& n) override { vel = n.vel; held = true; if (!n.slur) run = 0; }
    void control(const Block& c) override {
        held = c.held;
        const double hz = std::min(.2 * sr, c.hz * s88m::exp2(c.in[Tune] / 12.0)), up = c.in[Up];
        teeth = std::max(3.0, std::floor(hz / c.in[Turn] + .5));
        run += ((held ? 1 : 0) - run) * (1 - s88m::exp(-c.n / (sr * std::max(.004, up * (held ? .4 : .5)))));
        dInc = (hz * run / sr - inc) / c.n;
        load = c.in[Load] * (.4f + .6f * vel); wear = c.in[Wear]; tap = c.in[Tap]; R = c.in[Grip];
    }
    double law(int, Line d) override {
        inc += dInc; at += inc; bear += inc / teeth * 3.58;
        const long k = long(at); const float ph = float(at - double(k)); const double turn = at / teeth; const float lean = s88m::sin(float((turn - std::floor(turn)) * 2 * PI));
        err += (tooth[(k % long(teeth)) & 63] - err) * .1f;
        const float r = std::min(.12f + .55f * load, float(s88m::exp(-13.8 * inc))), c = s88m::cos(float(ph * 2 * PI));
        if (bear >= next) { bear = 0; next = 1 + .03 * bi(); tapped = 1; }
        tapped *= .86f;
        const double ve = run * ((c - r) / (1 - 2 * r * c + r * r) * (1 - r * r) * (.2 + .8 * load) * (1 + (.1 + .6 * wear) * lean + .6 * wear * err) + 3 * tap * tapped + .5 * wear * bi() * load) * 1.5;
        F = R * (ve - d.f0) / (1 + R * d.Y);
        const double f = d.f0 + d.Y * F;
        src += F * ve / sr; waste += F * (ve - f) / sr;
        return F;
    }
    void end(const float*, float* out) override { out[0] = float(F * .3); const double t = at / teeth; out[1] = float(2 * (t - std::floor(t)) - 1); }
    double work() const override { return src; }
    double lost() const override { return waste; }
    bool done() const override { return !held && run < 1e-3; }
};
} // namespace

const Decl& press() {
    static const Decl d { "press", "A stamping press: a mass thrown again and again at what it is joined to",
        { { "clock", "", -1, 1, -1, Rate::Audio, Curve::Lin, "Strikes as this rises past half" }, rateIn(2),
          { "speed", "m/s", .05f, 12, 2, Rate::Control, Curve::Log, "How fast it comes down" },
          { "hardness", "N/m", 1e3f, 1e8f, 6e5f, Rate::Control, Curve::Log, "Its face: rubber to steel" },
          { "mass", "g", .3f, 3000, 8, Rate::Control, Curve::Log, "What it weighs" },
          { "rattle", "", 0, 1, 0, Rate::Control, Curve::Lin, "How far it bounces after" } },
        { { "force", "The blow" }, { "turn", "A ramp down for each stroke" } }, { { "head", Domain::Mech, Role::Law, "What it strikes" } },
        { 1, 1, true, false }, Life::Note, makeOf<Press> };
    return d;
}
const Decl& gears() {
    static const Decl d { "gears", "Gears that shake what holds them: their teeth meet at the note",
        { { "load", "", 0, 1, .6f, Rate::Control, Curve::Lin, "How hard they work" },
          { "tune", "semitones", -48, 48, 0, Rate::Control, Curve::Lin, "From the note" },
          { "turn", "Hz", .1f, 60, 4, Rate::Control, Curve::Log, "Turns of the shaft a second" },
          { "wear", "", 0, 1, .2f, Rate::Control, Curve::Lin, "Every tooth a little wrong, the same each turn" },
          { "bearing", "", 0, 1, 0, Rate::Control, Curve::Lin, "A flaw its balls run over" },
          { "grip", "kg/s", .01f, 50, 1, Rate::Control, Curve::Log, "How stiffly it is held to the body" },
          { "spin", "s", .003f, 10, .02f, Rate::Control, Curve::Log, "How long it takes to run up, and down" } },
        { { "force", "The push of the teeth" }, { "turn", "A ramp for each turn" } }, { { "shaft", Domain::Mech, Role::Law, "What holds the bearing" } },
        { 1, 1, true, false }, Life::Player, makeOf<Gears> };
    return d;
}

S88_UNIT(press)
S88_UNIT(gears)

} // namespace unit
} // namespace s88
