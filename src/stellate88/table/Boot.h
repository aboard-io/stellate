// A boot on a clockwork leg (ui/table/things/boot). In C++ and not in SPL because it kicks another thing. It taps its toe in time, as
// anybody does who likes the tune, and every so many bars it likes it too much: the same leg, the same spring, and a kick at what
// stands before it, low down, from the side. The boot hangs beside its post, on a leg that turns at a hip: how far out its toe is says how
// high it is by then, and where the boot meets something it stops (look.js draws it so).
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Boot : public Thing {
    using D = dials::boot;
    static constexpr float HIP = 52, SOLE = 6.2f, FROM = 18.2f, ASIDE = 7, HALF = 4.5f; // cm: its hip and its sole over the table; its toe when it hangs still; how far beside the post it is, and half as wide
    // the toe, so far out, is so high
    static float high(float out) { const float l = HIP - SOLE, s = std::clamp((out - FROM) / l, 0.f, 0.9f); return SOLE + 2.5f + l * (1 - std::sqrt(1 - s * s)); }
    // what it comes to first, on its whole width, and how far out: its reach, if nothing is in the way
    float meets(const World& w, Vec& at, Met* what = nullptr) const {
        const float reach = std::max(FROM, w.dial(D::REACH)), begin = FROM - 4;
        float best = reach; int one = 0;
        for (int i = -1; i <= 1; ++i) {
            const Vec from = machine::before(w.me(), begin, ASIDE + float(i) * HALF, high(reach));
            const Met m = w.meet(from, machine::ahead(w.me()), reach - begin);
            if (!m.on) continue;
            const float d = begin + dot(m.at - from, machine::ahead(w.me()));
            if (d < best - 0.01f || (i == 0 && d < best + 0.01f)) { best = d; one = i; if (what) *what = m; }
        }
        at = machine::before(w.me(), begin, ASIDE + float(one) * HALF, high(reach));
        return best;
    }
    struct Body { machine::Works works; float tap = 0; } b;
    machine::Clatter sole;
    machine::Looks looks;

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sole.provision(rate, 2.6f); }
    void reset() override { sole.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.works.seam(); }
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
        if (looks.now(w, 1024)) { Vec at; b.works.roof = meets(w, at); } // (for the picture: how far out it comes)
        b.works.step(w, machine::every(16, w.dial(D::EVERY), w.dial(D::THREES)), w.dial(D::AT) * 0.01f, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) {
            Blow o;
            const float far = meets(w, o.at, &o.met);
            o.way = machine::ahead(w.me()); o.reach = std::max(FROM, w.dial(D::REACH)) - FROM + 4; b.works.roof = far; // (as far as it swings, and no farther)
            o.grams = 1100; o.speed = w.dial(D::FORCE) * (0.92f + 0.16f * w.dice(uint32_t(n) * 19u)) * (1 - 0.4f * w.dial(D::LOOSE) * 0.01f * w.dice(uint32_t(n) * 37u + 1u)); o.wide = 8; o.with = RUBBER;
            o.n = uint32_t(n) * 3571u + w.seed; o.when = float(at);
            w.blow(o);
            sole.click(w, 0.6f, 0.12f, at);
        });
        b.works.runsDown(w, [&](float how) { sole.click(w, 0.12f * how, 0.8f); });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { sole.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && sole.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.tap; return 8; } // and its toe
};

} // namespace tabletop
} // namespace s88
