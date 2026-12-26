// The peg wheel (ui/table/things/pegwheel). In C++ and not in SPL because where it is comes from another wheel within the same
// sixteen samples, and what it strikes is the engine's own struck model (Struck.h), a sample at a time.
//
//   the wheel   lies flat, COUNT steps round, turned by what touches its teeth, by a belt, or by nothing. Its pegs ride on a
//               plate that a gear inside may turn slower or faster than the teeth (GEAR)
//   a peg       is a ramp and then a cliff. The hammer's nose rides up it and falls off, and its head falls as far on what
//               stands beyond the rim. A higher peg lets it fall farther. The cliff stands as much before the peg's own
//               place as the hammer takes to fall, so it is heard where the peg is
//   too near    a nose that has had no time to come down is not lifted as far: the second of two close pegs is softer
//   worn        pegs that have been knocked about: each stands a little late by its own amount, and always by the same one
//   its own     faults has every peg: a little too high or too low, and askew, so that the head always falls from it on the same
//               place, off the middle. That is what one learns to know in a machine. The lap adds a very little to it
#pragma once
#include "Pins.h"
#include "../Beaten.h"

namespace s88 {
namespace tabletop {

class Pegwheel : public Thing {
    using D = dials::pegwheel;
    struct Body {
        double own = 0;              // where its rim is when nothing but a belt turns it
        double at = 0;               // where its rim is now, in steps
        float belt = 0, rev = 0, pace = 0, hit = 0, wet = 0, shake = 0, side = 0;
        int blows = 0;
    } b;
    struct Due { int at = -1; float force = 0; uint32_t n = 0; beaten::Fall how; } due[8];
    beaten::Body body_;
    int lasted = STEP;
    double sr = 48000;
    float loud = 0;

    void fall(World& w, int at, float force, uint32_t n, const beaten::Fall& how = {}) {
        const beaten::Object& o = beaten::objectOf(int(w.dial(D::STRIKES)));
        b.hit = std::max(b.hit, force);
        ++b.blows;
        b.side = how.where;
        w.hit(o.note, force, float(at));
        if (o.floor > 0) w.knock(o.floor * force);
        if (w.unheard(at)) return;
        for (Due& q : due) if (q.at < 0) { q = { at, force, n, how }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; body_.ready(rate); }
    void reset() override { body_.reset(); for (Due& q : due) q = {}; lasted = STEP; loud = 0; }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.wet = 0; }

    void turned(World&, float rev) override { b.belt = rev; }
    void drive(World& w, double& from, double& to) override {
        from = b.own;
        b.own += double(b.belt) * double(w.me().steps()) * w.span / w.sr;
        to = b.own;
        b.belt = 0;
    }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const Put& p = w.me();
        const double count = double(p.steps()), gear = pins::gearOf(w.dial(D::GEAR));
        const double f = w.rim[w.self].from * gear, t = w.rim[w.self].to * gear;
        const float worn = w.dial(D::WORN) * 0.01f;
        b.at = b.own = w.rim[w.self].to; // (taken out of the others' teeth it stays as it is)
        const float rev = float((t - f) / count * w.sr / w.span);
        b.rev += (rev - b.rev) * std::min(1.f, w.dt * 30); World::settle(b.rev);
        b.pace += (float((w.rim[w.self].to - w.rim[w.self].from) * w.sr / w.span) - b.pace) * std::min(1.f, w.dt * 30); World::settle(b.pace);
        b.hit *= 1 - std::min(1.f, w.dt * 10); World::settle(b.hit);
        b.wet *= 1 - w.dt * 0.05f; World::settle(b.wet);
        b.shake *= 1 - std::min(1.f, w.dt * 8); World::settle(b.shake);
        if (w.dial(D::HAMMER) <= 0) return;
        pins::pass(w, gear, worn, [&](const pins::Passed& q) { fall(w, q.at, std::clamp(q.high * q.lift * (1 + (0.20f + 0.14f * worn) * q.own(1) + 0.08f * (World::some(q.n) * 2 - 1)), 0.03f, 1.f), q.n, { q.own(2), q.own(3), q.own(4) }); });
    }
    // a fist on the table: the hammer jumps and falls back
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        if (how > 0.3f && w.dial(D::HAMMER) > 0) fall(w, 0, how * 0.6f, uint32_t(w.now) * 31u + uint32_t(w.self));
    }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }
    float turns() const override { return b.rev; }

    void play(World& w, const Sound&, Sound& out, int n) override {
        const beaten::Object& o = beaten::objectOf(int(w.dial(D::STRIKES)));
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 1.6f;
        float most = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                body_.strike(o, q.force, w.dial(D::TUNE) - (o.skinned ? 3 * b.wet : 0), w.dial(D::RING) * 0.01f, w.dial(D::HARD) * 0.01f, q.n, q.how);
                q.at = -1;
            }
            const float v = body_.tick() * gain;
            most = std::max(most, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(most, loud * (1 - 0.002f * float(n)));
    }
    bool quiet() const override {
        for (const Due& q : due) if (q.at >= 0) return false;
        return body_.still() && std::fabs(b.rev) < 1e-4f && std::fabs(b.belt) < 1e-6f;
    }
    // where its rim is, in steps, and how many go by in a second; the last blow, dying; how many there were; water; the shaking; to which side it fell
    int tell(float* to) const override {
        to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.pace; to[2] = b.hit; to[3] = float(b.blows % 4096); to[4] = b.wet; to[5] = b.shake; to[6] = b.side;
        return 7;
    }
};

} // namespace tabletop
} // namespace s88
