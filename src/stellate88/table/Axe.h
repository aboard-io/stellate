// An axe on a crank (ui/table/things/axe). In C++ and not in SPL because it strikes another thing, in the step its wheel says.
// A cam lifts it, a latch lets go, and every time it has come down a pawl moves it out along its rail by a little. At the end of the rail
// the pawl turns over, and it comes back.
#pragma once
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Axe : public Thing {
    using D = dials::axe;
    static constexpr float RAIL = 22, GRAMS = 1500, BLADE = 11, HALF = 3.2f, OVER = 7.5f, UP = 1.15f; // (HALF: from its edge to its middle. OVER: its hinge over what it hits. UP: how far it is lifted)
    struct Body { machine::Works works; float along = 0; Swing arm; } b;
    machine::Clatter iron;
    static float along(int n, float step) { const float u = std::fmod(float(std::max(0, n)) * step, 2 * RAIL); return (u < RAIL ? u : 2 * RAIL - u) - RAIL / 2; }

    Swing::Aim aim(const World& w, float along_) const {
        const Vec at = machine::before(w.me(), w.dial(D::REACH) + along_, 0, 0);
        Vec from = machine::before(w.me(), along_, 0, OVER);
        return Swing::down(w, from, at, machine::Works::joint(w, at, OVER), HALF, UP);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 2); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); b.along = -RAIL / 2; }
    void seam(World&) override { b.works.seam(); b.arm = {}; }
    void builds(World& w) override { b.arm.rests(w, w.me().kind->form[0], GRAMS, aim(w, b.along)); }
    bool met(World& w, const Strike& s) override { if (s.body == b.arm.body && !s.rub) b.works.roof = s.at.z; b.arm.met(w, s); return false; }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::LOOSE) * 0.01f); b.works.knocked(how, w.dial(D::WAITS) > 0, 0.5f); }
    void step(World& w) override {
        iron.step(w);
        b.along += (along(b.works.strokes, w.dial(D::STEP)) - b.along) * std::min(1.f, w.dt * std::max(4.f, b.works.whole > 0 ? 14 / b.works.whole : 0.f)); // (it is there before the axe is let go)
        const auto falls = [&](int n, double left) {
            const float speed = w.dial(D::FORCE) * (0.94f + 0.12f * w.dice(uint32_t(n) * 13u + 3u)) * (1 - 0.4f * w.dial(D::LOOSE) * 0.01f * w.dice(uint32_t(n) * 37u + 1u));
            const bool was = b.arm.flies();
            b.arm.comes(w, uint32_t(n), left, speed, [&] { return aim(w, along(n, w.dial(D::STEP))); });
            if (!was && b.arm.flies()) { w.bodies->hits(b.arm.body, { true, 1, BLADE, w.me().turn, STEEL, uint32_t(n) * 7919u + w.seed }); iron.click(w, 0.2f, 0.6f); } // (its latch)
        };
        b.arm.step(w);
        b.works.step(w, machine::every(4, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) { falls(n, at / w.sr); });
        if (b.works.left >= 0) falls(b.works.strokes, double(b.works.left) + w.span / w.sr);
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.12f * how, 0.8f); });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.along; to[8] = b.arm.at.z; return 9; } // and where on its rail it is, and how high its hinge
};

} // namespace tabletop
} // namespace s88
