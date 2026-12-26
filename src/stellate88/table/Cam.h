// The cam and lever (ui/table/things/cam). In C++ and not in SPL because it moves a dial of another thing, and where it is comes
// from a third within the same sixteen samples.
//
//   the cam     is a wheel that is not round. Which profile it has says how a finger that rests on it goes up and down in a turn
//   the finger  is held down on it by a spring. Where the cam falls away faster than the spring can follow, the finger is in the
//               air, and lands with a knock
//   the lever   carries that on to whatever stands at its end, and moves the dial that thing is played by (Tabletop.cpp, lean)
#pragma once
#include "Pins.h"
#include "../Beaten.h"

namespace s88 {
namespace tabletop {

class Cam : public Thing {
    using D = dials::cam;
    struct Body { pins::Shaft shaft; float y = 0, v = 0, was = 0, shake = 0; int lands = 0; bool fresh = true; } b;
    struct Due { int at = -1; float force = 0; uint32_t n = 0; } due[2];
    beaten::Body tap;

    // how high the finger rests, 0..1, at this part of a turn
    static float high(int what, double u) {
        const float x = float(u - std::floor(u)), two = 6.2831853f;
        const auto ramp = [](float t) { t = std::clamp(t, 0.f, 1.f); return t * t * (3 - 2 * t); };
        switch (what) {
        case 1: return x < 0.95f ? ramp(x / 0.95f) : 1 - ramp((x - 0.95f) / 0.05f);
        case 2: return 0.5f - 0.5f * s88m::cos(two * 2 * x);
        case 3: return 0.5f - 0.5f * s88m::cos(two * 4 * x);
        case 4: return x < 0.5f ? ramp(x / 0.07f) : 1 - ramp((x - 0.5f) / 0.07f);
        default: { const float c = 0.5f - 0.5f * s88m::cos(two * x); return c * c; }
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { tap.ready(rate); }
    void reset() override { tap.reset(); for (Due& q : due) q = {}; }
    void begin(World& w) override { b = Body(); b.y = b.was = high(int(w.dial(D::SHAPE)), w.dial(D::PLACE) * 0.01); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = 0;
        b.shaft.step(w);
        b.shake *= 1 - std::min(1.f, w.dt * 8); World::settle(b.shake);
        const float dt = float(w.span / w.sr), c = high(int(w.dial(D::SHAPE)), b.shaft.at / double(w.me().steps()) + w.dial(D::PLACE) * 0.01), up = (c - b.was) / dt;
        if (b.fresh) { b.fresh = false; b.y = b.was = c; b.v = 0; return; } // (begun in the middle of a turn it lies on the cam already)
        b.was = c;
        b.v -= w.dial(D::SPRING) * dt;
        b.y += b.v * dt;
        if (b.y <= c) {
            const float hard = std::min(1.f, (up - b.v) / 30);
            if (hard > 0.12f) {
                ++b.lands;
                w.hit(77, hard, 0);
                if (!w.unheard(0)) for (Due& q : due) if (q.at < 0) { q = { 0, hard, uint32_t(b.lands) * 73u + uint32_t(w.self) * 7919u + w.seed }; break; }
            }
            b.y = c;
            b.v = std::clamp(up, -60.f, 60.f);
        }
        if (b.y > 1.15f) { b.y = 1.15f; b.v = std::min(b.v, 0.f); } // (as far as the guide lets it)
    }
    float leans(const World& w) const override { return b.y * w.dial(D::THROW); }
    void knocked(World&, float how) override { b.shake = std::min(1.f, b.shake + how); b.v += how * 6; }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 1.2f;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) { tap.strike(beaten::objectOf(beaten::BLOCK), 0.3f + 0.5f * q.force, -7, 0.35f, 0.25f, q.n); q.at = -1; }
            out.l[0][x] = out.r[0][x] = tap.tick() * gain;
        }
    }
    bool quiet() const override { return tap.still() && b.shaft.still() && std::fabs(b.v) < 0.5f; }
    // where its rim is and how fast it goes by; how high the finger is; the shaking
    int tell(float* to) const override { b.shaft.tell(to); to[2] = b.y; to[3] = b.shake; return 4; }
};

} // namespace tabletop
} // namespace s88
