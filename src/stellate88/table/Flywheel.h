// The flywheel (ui/table/things/flywheel). In C++ and not in SPL because every wheel that touches it takes its place from here
// within the same sixteen samples, as from the spring drive (Mainspring.h).
//
//   the cord    is wound round its axle. Pulled faster than the wheel goes it takes the wheel with it, a heavy one more slowly;
//               let back it slips on its pawl and does nothing. HAND is how much of it is out, in steps of the rim
//   it runs on  and loses speed as it goes: to air, a part of what it has, and to its bearing, the same always
//   a treadle   keeps it from going slower than SPEED, where that is set
//   the beat    near a quarter, half, once or twice the song's speed a small spring to the song's clock pulls it in, so that
//               what is thrown by hand comes to be in time. Far from all of them it goes as it likes
#pragma once
#include "World.h"

namespace s88 {
namespace tabletop {

class Flywheel : public Thing {
    using D = dials::flywheel;
    struct Body { double at = 0; float v = 0, hand = 0, shown = 0, in = 0; } b; // steps; steps a second; the cord; what is told

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World& w) override { b = Body(); b.hand = w.dial(D::HAND); b.v = w.dial(D::SPEED) / 15; }
    void seam(World&) override {}
    float turns() const override { return b.v / 14; }
    void drive(World& w, double& from, double& to) override {
        const float dt = float(w.span / w.sr), hand = w.dial(D::HAND), pull = (hand - b.hand) / dt, heavy = w.dial(D::WEIGHT), least = w.dial(D::BRAKE) > 0 ? 0 : w.dial(D::SPEED) / 15;
        b.hand = hand;
        if (pull > b.v) b.v += (std::min(pull, 40.f) - b.v) * std::min(1.f, dt * 26 / std::sqrt(heavy));
        else if (b.v > least) b.v -= std::min(b.v - least, std::min(b.v, (b.v * 0.55f + 0.35f) / heavy * dt));
        if (b.v < least) b.v += (least - b.v) * std::min(1.f, dt * 2.5f);
        const float beat = float(w.inc16 * w.sr);
        b.in = 0;
        if (w.running && w.dial(D::BEAT) > 0 && beat > 0 && b.v > 0.05f) {
            float best = 9, rate = 1;
            for (const float r : { 0.25f, 0.5f, 1.f, 2.f }) if (const float off = std::fabs(s88m::log2(b.v / (beat * r))); off < best) { best = off; rate = r; }
            if (best < 0.34f) {
                double off = b.at - w.pos16 * double(rate); // (how far before the song's own steps it is)
                off -= std::floor(off + 0.5);
                b.v += ((beat * rate - b.v) * 4 - float(off) * 9) * dt;
                b.in = 1;
            }
        }
        if (w.dial(D::BRAKE) > 0) { b.v *= 1 - std::min(1.f, dt * 14); if (b.v < 0.02f) b.v = 0; }
        from = b.at;
        b.at += double(b.v) * dt;
        to = b.at;
    }
    void step(World& w) override { b.shown += (b.v - b.shown) * std::min(1.f, w.dt * 30); World::settle(b.shown); }
    bool quiet() const override { return b.v <= 0; }
    // where its rim is, and how fast it goes by; the cord; whether the song has hold of it
    int tell(float* to) const override { to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.shown; to[2] = b.hand; to[3] = b.in; return 4; }
};

} // namespace tabletop
} // namespace s88
