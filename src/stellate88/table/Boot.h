// A boot on a clockwork leg (ui/table/things/boot). In C++ and not in SPL because it kicks another thing. It taps its toe in time, as
// anybody does who likes the tune, and every so many bars it likes it too much: the same leg, the same spring, and a kick at what
// stands before it, low down, from the side. The boot hangs beside its post, on a leg that turns at a hip: how far out its toe is says how
// high it is by then, and where the boot meets something it stops (look.js draws it so).
#pragma once
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Boot : public Thing {
    using D = dials::boot;
    static constexpr float HIP = 52, FROM = 18.2f, ASIDE = 7, LEG = 42.3f, TOE = 47.4f; // cm: its hip over the table; its toe when it hangs still; how far beside the post it is; from the hip to the boot's middle, and to its toe
    static constexpr float FAST = LEG / TOE; // (the dial is the toe's speed)
    Swing::Aim aim(const World& w) const {
        Swing::Aim a;
        const Vec on = machine::ahead(w.me());
        a.at = machine::before(w.me(), 0, ASIDE, HIP); a.axis = { on.y, -on.x, 0 };
        a.arm = on * 6.2f + Vec { 0, 0, -41.8f }; a.turn = about({ 0, 0, 1 }, w.me().turn);
        // (its toe is so far out: as far as the dial says, and no farther)
        const float reach = std::clamp(w.dial(D::REACH) / TOE, 0.f, 0.97f), rests = FROM / TOE;
        a.most = std::max(0.02f, s88m::asin(reach) - s88m::asin(rests));
        // what it comes to: whoever knows its own surface has a tile there
        const float far = w.dial(D::REACH), high = 14;
        a.met = w.meet(machine::before(w.me(), 14, ASIDE, high), on, far - 14);
        a.past = knows(w, a.met, machine::before(w.me(), 14, ASIDE, high), on, far - 14);
        return a;
    }
    struct Body { machine::Works works; float tap = 0; Swing leg; } b;
    machine::Clatter sole;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sole.provision(rate, 2.6f); }
    void reset() override { sole.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.works.seam(); b.leg = {}; }
    void builds(World& w) override { b.leg.rests(w, w.me().kind->form[0], 1100, aim(w)); }
    bool met(World& w, const Strike& s) override { if (s.body == b.leg.body && !s.rub) b.works.roof = dot(s.at - machine::before(w.me(), 0, 0, s.at.z), machine::ahead(w.me())); b.leg.met(w, s); return false; }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::LOOSE) * 0.01f); b.works.knocked(how, w.dial(D::WAITS) > 0, 0.35f); }
    void step(World& w) override {
        sole.step(w);
        const World::Rim r = w.rim[w.self];
        // the toe, once a beat
        const double beat = double(w.dial(D::BEAT)), k = std::floor((r.to - pins::EDGE) / beat);
        b.tap *= 1 - std::min(1.f, w.dt * 9); World::settle(b.tap);
        if (r.to > r.from && k * beat >= r.from - pins::EDGE && k >= 0 && w.dial(D::TOE) > 0) {
            const int at = std::clamp(int((k * beat - r.from) / (r.to - r.from) * w.span), 0, w.span - 1);
            const float how = w.dial(D::TOE) * 0.01f * (0.8f + 0.4f * w.dice(uint32_t(int64_t(k)) * 7u));
            b.tap = 1;
            sole.click(w, 0.35f * how, 0.25f, at);
            if (!w.silent) w.thump += 0.05f * how; // (felt in the wood, but it sets nothing off)
        }
        const auto kicks = [&](int n, double left) {
            const float speed = w.dial(D::FORCE) * (0.92f + 0.16f * w.dice(uint32_t(n) * 19u)) * (1 - 0.4f * w.dial(D::LOOSE) * 0.01f * w.dice(uint32_t(n) * 37u + 1u));
            const bool was = b.leg.flies();
            b.leg.comes(w, uint32_t(n), left, speed * FAST, [&] { return aim(w); });
            if (!was && b.leg.flies()) { w.bodies->hits(b.leg.body, { true, 0, 8, 0, RUBBER, uint32_t(n) * 3571u + w.seed }); sole.click(w, 0.25f, 0.6f); } // (its latch)
        };
        b.leg.step(w);
        b.works.step(w, machine::every(16, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) { kicks(n, at / w.sr); });
        if (b.works.left >= 0) kicks(b.works.strokes, double(b.works.left) + w.span / w.sr);
        if (!b.leg.flies()) { // the snail draws the leg back against its spring, in the last half of the time that it has
            const float left = b.works.left, whole = b.works.whole;
            b.leg.draws(w, left >= 0 && whole > 0 ? -0.5f * std::clamp(2 * (whole - left) / whole - 1, 0.f, 1.f) : w.dial(D::WAITS) > 0 && b.works.wound <= 0 ? -0.5f : 0.f);
        }
        b.works.runsDown(w, [&](float how) { sole.click(w, 0.12f * how, 0.8f); });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { sole.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && sole.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.tap; return 8; } // and its toe. The leg itself is a body
};

} // namespace tabletop
} // namespace s88
