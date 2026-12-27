// An axe on a crank (ui/table/things/axe). In C++ and not in SPL because it strikes another thing, in the step its wheel says.
// A cam lifts it, a latch lets go, and every time it has come down a pawl moves it out along its rail by a little. At the end of the rail
// the pawl turns over, and it comes back.
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Axe : public Thing {
    using D = dials::axe;
    static constexpr float RAIL = 22, GRAMS = 1500, BLADE = 11, OVER = 7.5f; // (OVER: its hinge over what it hits)
    struct Body { machine::Works works; float along = 0; } b;
    machine::Clatter iron;
    machine::Looks looks;
    float hinge = 0; // (for the picture: how high it is, to swing over what lies between)
    static float along(int n, float step) { const float u = std::fmod(float(std::max(0, n)) * step, 2 * RAIL); return (u < RAIL ? u : 2 * RAIL - u) - RAIL / 2; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 2); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); b.along = -RAIL / 2; }
    void seam(World&) override { b.works.seam(); }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::LOOSE) * 0.01f); b.works.knocked(how, w.dial(D::WAITS) > 0, 0.5f); }
    void step(World& w) override {
        iron.step(w);
        b.along += (along(b.works.strokes, w.dial(D::STEP)) - b.along) * std::min(1.f, w.dt * std::max(4.f, b.works.whole > 0 ? 14 / b.works.whole : 0.f)); // (it is there before the axe is let go)
        if (looks.now(w, 256)) { const Vec at = machine::before(w.me(), w.dial(D::REACH) + b.along, 0, 1); b.works.looks(w, at, machine::Works::joint(w, at, OVER)); hinge = machine::Works::clears(w, machine::before(w.me(), b.along, 0, 0), { at.x, at.y, 0 }, b.works.roof, 5.5f, OVER); }
        b.works.step(w, machine::every(4, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) {
            Blow o;
            o.at = machine::before(w.me(), w.dial(D::REACH) + along(n, w.dial(D::STEP)), 0, 1);
            o.high = machine::Works::joint(w, o.at, OVER);
            o.grams = GRAMS; o.speed = w.dial(D::FORCE) * (0.94f + 0.12f * w.dice(uint32_t(n) * 13u + 3u)) * (1 - 0.4f * w.dial(D::LOOSE) * 0.01f * w.dice(uint32_t(n) * 37u + 1u)); o.sharp = 1; o.wide = BLADE; o.lies = w.me().turn; o.with = STEEL;
            o.n = uint32_t(n) * 7919u + w.seed; o.when = float(at);
            w.blow(o);
            iron.click(w, 0.5f, 0.35f, at);
        });
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.12f * how, 0.8f); });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.along; to[8] = hinge; return 9; } // and where on its rail it is, and how high its hinge
};

} // namespace tabletop
} // namespace s88
