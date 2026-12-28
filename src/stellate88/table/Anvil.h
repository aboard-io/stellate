// An anvil on a rope (ui/table/things/anvil). In C++ and not in SPL because it falls on another thing. A drum winds it up over a pulley,
// a pawl clicking at each tooth and slower as it nears the top, and then the pawl is knocked out. How hard it lands is how high it
// hung: v = sqrt(2 g h), and it leaves the pulley as long before the beat as it takes to fall.
#pragma once
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Anvil : public Thing {
    using D = dials::anvil;
    struct Body { machine::Works works; float up = 0; int teeth = 0; float rope = 0, weight = 0; Drop drop; } b; // (weight: that it was made for)
    machine::Clatter iron;

    // iron, as large as it is heavy; and how high the wheel is that its rope comes over
    static float big(float kilos) { return 5.2f * std::cbrt(kilos); }
    float jib(const World& w) const { return std::max(103.f, b.works.roof + w.dial(D::HIGH) + big(w.dial(D::WEIGHT)) + 2.6f) + 2.6f; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 1.6f); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.works.seam(); b.drop = {}; }
    void builds(World& w) override {
        const float kilos = w.dial(D::WEIGHT), size = big(kilos);
        const Vec at = machine::before(w.me(), w.dial(D::REACH), 0, 0);
        b.works.looks(w, at);
        const float top = jib(w);
        b.drop.hangs(w, w.me().kind->form[0], kilos * 1000, size, { at.x, at.y, top }, b.works.roof + size * 0.5f + w.dial(D::HIGH) * b.up + 0.2f);
        if (b.drop.body >= 0) b.drop.looks(w, top - size * 0.6f);
        b.weight = kilos;
    }
    bool met(World&, const Strike& s) override { if (s.body == b.drop.body && !s.rub && b.drop.falls) b.up = 0; return false; }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    static float falls(float high) { return std::sqrt(2 * high / 981); }
    // how far up it is wound, so many seconds after it lay, of so many between two; and how far it is when it is let go
    static float wound(float since, float whole, float fall) { return std::clamp((since - 0.25f) / std::max(0.2f, 0.8f * whole - fall - 0.25f), 0.f, 1.f); }
    static float most(float whole, float fall) { return whole > 0 ? wound(whole - fall, whole, fall) : 1; }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::LOOSE) * 0.01f); b.works.knocked(how, w.dial(D::WAITS) > 0, falls(w.dial(D::HIGH))); }
    void step(World& w) override {
        iron.step(w);
        const float high = w.dial(D::HIGH);
        const bool waits = w.dial(D::WAITS) > 0;
        const float whole_ = b.works.whole;
        const auto drops = [&](int n, double left) {
            const float from = high * std::max(0.02f, waits ? b.up : most(whole_, falls(high))); // (from as high as it was: a drum that has no time for it winds it half way)
            const bool was = b.drop.falls;
            b.drop.comes(w, uint32_t(n), left, from);
            if (!was && b.drop.falls) { w.bodies->hits(b.drop.body, { true, 0.15f, 9, w.me().turn + 1.5708f, STEEL, uint32_t(n) * 4099u + w.seed }); iron.click(w, 0.4f, 0.6f); } // (its pawl)
        };
        b.drop.step(w);
        b.works.step(w, machine::every(16, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, waits, [&](int n, int at) { drops(n, at / w.sr); b.up = 0; });
        if (b.works.left >= 0) drops(b.works.strokes, double(b.works.left) + w.span / w.sr);
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.12f * how, 0.8f); });
        // wound up again, from when it lay until it is let go
        const float fall = falls(high), left = b.works.left, whole = b.works.whole;
        if (waits) { if (b.works.sprung <= 0) b.up = std::min(1.f, b.up + w.dt / 1.4f); }
        else if (left >= 0 && whole > 0) b.up = std::min(wound(whole - left, whole, fall), most(whole, fall));
        if (!b.drop.falls && w.now % 16 == 0) {
            const Vec at = machine::before(w.me(), w.dial(D::REACH), 0, 0);
            if (b.weight != w.dial(D::WEIGHT) || std::fabs(at.x - b.drop.top.x) + std::fabs(at.y - b.drop.top.y) > 0.05f) { if (b.drop.tile >= 0) w.bodies->take(b.drop.tile); w.bodies->take(b.drop.body); builds(w); }
            else if (w.now % 256 == 0) { b.works.looks(w, at); b.drop.looks(w, jib(w) - big(b.weight) * 0.6f); } // (whoever listens or not: it is how far it falls)
            if (b.up > 0.01f) b.drop.winds(w, b.drop.land + high * b.up);
        }
        const int teeth = int(b.up * 18);
        if (teeth > b.teeth) iron.click(w, 0.10f + 0.05f * b.up, 0.8f);
        b.teeth = teeth;
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.up; return 8; } // and how far up it is wound
};

} // namespace tabletop
} // namespace s88
