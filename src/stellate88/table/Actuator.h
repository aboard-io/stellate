// SPL supplies reach and mass. The hand delivers its blow inside a Room step.
#pragma once
#include "PartsPlayer.h"

namespace s88::tabletop {
template<class P>
class Actuator : public PartsPlayer<1> {
public:
    void key(World& w, int note, float force) override {
        if (left(0) <= 0) return;
        b.note = note; b.travel = 1;
        Blow q;
        q.at = w.me().place({ float(P::x), float(P::y), float(P::z) });
        q.grams = float(P::grams); q.with = P::with;
        q.speed = float(P::speed) * force * left(0) * w.dial(0);
        q.n = ++b.hits;
        w.blow(q);
    }
    void step(World& w) override { b.travel = std::max(0.f, b.travel - 6*w.dt); }
};
}
