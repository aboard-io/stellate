// A boot on a clockwork leg (ui/table/things/boot). In C++ and not in SPL because it kicks another thing. It taps its toe in time, as
// anybody does who likes the tune, and every so many bars it likes it too much: the same leg, the same spring, and a kick at what
// stands before it, low down, from the side.
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Boot : public Thing {
    using D = dials::boot;
    struct Body { machine::Works works; float tap = 0; } b;
    machine::Clatter sole;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sole.provision(rate, 2.6f); }
    void reset() override { sole.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.knocked(how, w.dial(D::WAITS) > 0, 0.35f); }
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
        if ((w.now & 255) == 0) b.works.looks(w, machine::before(w.me(), w.dial(D::REACH), 0, 1));
        b.works.step(w, machine::every(16, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) {
            Blow o;
            o.at = machine::before(w.me(), w.dial(D::REACH), 0, 6.5f); o.way = machine::ahead(w.me());
            o.grams = 1100; o.speed = w.dial(D::FORCE) * (0.92f + 0.16f * w.dice(uint32_t(n) * 19u)); o.wide = 8; o.with = RUBBER;
            o.n = uint32_t(n) * 3571u + w.seed; o.when = float(at);
            w.blow(o);
            sole.click(w, 0.6f, 0.12f, at);
        });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { sole.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && sole.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.tap; return 8; } // and its toe
};

} // namespace tabletop
} // namespace s88
