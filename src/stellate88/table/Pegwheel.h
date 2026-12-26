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
//   no two      blows are alike: how hard and where comes from the peg and the lap, so a take is the same twice
#pragma once
#include "World.h"
#include "../Beaten.h"

namespace s88 {
namespace tabletop {

class Pegwheel : public Thing {
    using D = dials::pegwheel;
    struct Body {
        double own = 0;              // where its rim is when nothing but a belt turns it
        double at = 0;               // where its rim is now, in steps
        float belt = 0, rev = 0, pace = 0, hit = 0, wet = 0, shake = 0;
        int blows = 0;
    } b;
    struct Due { int at = -1; float force = 0; uint32_t n = 0; } due[8];
    beaten::Body body_;
    int lasted = STEP;
    double sr = 48000;
    float loud = 0;

    static constexpr double EDGE = 1e-6; // (a peg just where two steps of sixteen samples meet always belongs to the second, however the blocks fall)
    static float gearOf(float k) {
        static constexpr float OF[8] = { 0.25f, 1 / 3.f, 0.5f, 2 / 3.f, 0.75f, 1, 1.5f, 2 };
        return OF[std::clamp(int(k), 0, 7)];
    }
    void fall(World& w, int at, float force, uint32_t n) {
        const beaten::Object& o = beaten::objectOf(int(w.dial(D::STRIKES)));
        b.hit = std::max(b.hit, force);
        ++b.blows;
        w.hit(o.note, force, float(at));
        if (o.floor > 0) w.knock(o.floor * force);
        if (w.silent) return;
        for (Due& q : due) if (q.at < 0) { q = { at, force, n }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; body_.sr = rate; }
    void reset() override { body_.reset(); for (Due& q : due) q = {}; lasted = STEP; loud = 0; }
    void begin(World&) override { b = Body(); }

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
        const double count = double(p.steps()), gear = double(gearOf(w.dial(D::GEAR)));
        const double f = w.rim[w.self].from * gear, t = w.rim[w.self].to * gear;
        const bool back = t < f;
        const double lo = (back ? t : f) - EDGE, hi = (back ? f : t) - EDGE;
        const float worn = w.dial(D::WORN) * 0.01f;
        b.at = w.rim[w.self].to;
        const float rev = float((t - f) / count * w.sr / w.span);
        b.rev += (rev - b.rev) * std::min(1.f, w.dt * 30);
        b.pace += (float((w.rim[w.self].to - w.rim[w.self].from) * w.sr / w.span) - b.pace) * std::min(1.f, w.dt * 30);
        b.hit *= 1 - std::min(1.f, w.dt * 10);
        b.wet *= 1 - w.dt * 0.05f;
        b.shake *= 1 - std::min(1.f, w.dt * 8);
        if (!(hi > lo) || hi - lo > count || w.dial(D::HAMMER) <= 0) return;
        for (int i = 0; i < p.pins; ++i) {
            const double at = double(p.pin[i][0]);
            if (at >= count) continue;
            const double place = at + double(worn * worn * 0.24f * w.dice(uint32_t(at * 100) + 977u));
            const double lap = back ? std::floor((hi - place) / count) : std::ceil((lo - place) / count), x = place + lap * count;
            if (back ? !(x > lo && x <= hi) : !(x >= lo && x < hi)) continue;
            double gap = count; // (to the peg before it: how long the nose has had to come down)
            for (int k = 0; k < p.pins; ++k) if (k != i && double(p.pin[k][0]) < count) {
                double d = back ? double(p.pin[k][0]) - at : at - double(p.pin[k][0]);
                if (d <= 0) d += count;
                gap = std::min(gap, d);
            }
            const uint32_t n = uint32_t(int64_t(std::floor(x * 16 + 0.5))) * 73u + uint32_t(w.self) * 7919u + w.seed * 104729u;
            const float lift = std::sqrt(std::clamp(float(gap) / 0.6f, 0.12f, 1.f)) * (back ? 0.6f : 1.f);
            const float force = std::clamp(p.pin[i][1] * lift * (1 + (0.05f + 0.12f * worn) * (World::some(n) * 2 - 1)), 0.03f, 1.f);
            const double when = back ? (hi - x) / (hi - lo) : (x - lo) / (hi - lo);
            fall(w, int(when * w.span), force, n);
        }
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
                body_.strike(o, q.force, w.dial(D::TUNE) - (o.skinned ? 3 * b.wet : 0), w.dial(D::RING) * 0.01f, w.dial(D::HARD) * 0.01f, q.n);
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
    // where its rim is, in steps, and how many go by in a second; the last blow, dying; how many there were; water; the shaking
    int tell(float* to) const override {
        to[0] = float(std::fmod(b.at, 65536.)); to[1] = b.pace; to[2] = b.hit; to[3] = float(b.blows % 4096); to[4] = b.wet; to[5] = b.shake;
        return 6;
    }
};

} // namespace tabletop
} // namespace s88
