// Glass in its mount. SPL cannot strike the measured glockenspiel bars with the material change in Deeds, or take a train's rim.
// The first three controls are common to all the mounts. The rest go to the picture, including what a cam, lane or LFO moved.
#pragma once
#include "Pins.h"
#include "Played.h"
#include "Materials.h"

namespace s88 {
namespace tabletop {
class Glass : public Thing {
    enum { PITCH, RING, HARD, LIGHT };
    struct Body {
        pins::Shaft shaft;
        uint32_t hits = 0;
        float light[MOST_TOLD - 3] = {};
        int count = 0;
    } b;
    Played bars;
    Deeds glass;

    void tap(World& w, float force, float place, float hard, float when, float key = 0) {
        const auto seed = ++b.hits * 7919u + w.seed;
        if (force < .01f || w.unheard(int(when))) return;
        Played::Blow q;
        q.deeds = &glass;
        q.place = std::clamp(place, 0.f, 1.f);
        q.hard = .5f * hard + .005f * w.dial(HARD);
        q.ring = w.dial(RING);
        q.when = when;
        q.gain = .34f;
        q.set = 42;
        bars.strike(kind::STRUCK_GLOCK, 0, w.dial(PITCH) + key, std::min(1.f, force), q, seed);
    }
public:
    void provision(double sr) override {
        bars.prepare(sr, 2);
        using namespace stuff;
        const auto &a = OF[SPRING_STEEL], &g = OF[GLASS];
        glass.other = { speed(GLASS) / speed(SPRING_STEEL), g.density / a.density,
                        a.loss, a.slope, g.loss, g.slope, 1, true };
    }
    void reset() override { bars.rest(); }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World&) override { b = {}; }
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }
    void step(World& w) override {
        if (w.me().steps() > 0) b.shaft.step(w);
        b.count = std::min(w.me().kind->many - LIGHT, MOST_TOLD - 3);
        for (int i = 0; i < b.count; ++i) b.light[i] = w.dial(LIGHT + i);
    }
    int tell(float* to) const override {
        b.shaft.tell(to);
        to[2] = float(b.count);
        std::copy_n(b.light, b.count, to + 3);
        return 3 + b.count;
    }
    void key(World& w, int n, float how) override { tap(w, how, .45f, .55f, 0, float(std::clamp(n - 60, -24, 24))); }
    void hand(World& w, Touch what, int, float at, float how) override {
        if (what == HIT) tap(w, how, at, .35f, 0);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return false;
        const auto p = w.me().local(q.met.at);
        tap(w, std::sqrt(12 * q.joules()), .5f + p.x * .024f, .24f * float(q.with), q.when);
        return true;
    }
    bool meets(World& w, Loose& q) override {
        tap(w, length(q.v) * std::sqrt(q.grams * 6e-7f), .5f, .8f, 0);
        return false; // let the room bounce it
    }
    void knocked(World& w, float how) override { tap(w, .18f * how, .12f, .1f, 0); }
    bool quiet() const override { return bars.still() && b.shaft.still(); }
    void play(World& w, const Sound&, Sound& out, int n) override {
        if (!w.into) bars.block();
        for (int i = 0; i < n; ++i) {
            float sample = 0;
            bars.tick([&](int, float s) { sample += s; });
            out.l[0][i] = out.r[0][i] = sample;
        }
    }
};
} // namespace tabletop
} // namespace s88
