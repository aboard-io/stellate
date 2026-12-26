// The pendulum (ui/table/things/pendulum). In C++ and not in SPL because where it hangs is where the song is, to the sample, and
// what it strikes are the engine's own struck bodies (Beaten.h).
//
//   it swings   once there and back in 2 pi sqrt(l / g), and a little more slowly when it swings wide. Set to the song, it takes
//               so many steps from side to side, and its bob is where on the rod it would have to be
//   it strikes  what hangs on either side of it, at the end of its way
//   it is pulled by the table: each knock that comes through the wood while it hangs free moves it towards striking then.
//               So two of them on one table, nearly alike, come to strike together, as Huygens saw in 1665
#pragma once
#include "World.h"
#include "../Beaten.h"

namespace s88 {
namespace tabletop {

class Pendulum : public Thing {
    using D = dials::pendulum;
    struct Body { double turn = 0; float wide = 0, rate = 0, hit[2] = {}, shake = 0; int blows = 0; } b; // half turns: whole ones are strikes, right first
    struct Due { int at = -1, side = 0; float force = 0; uint32_t n = 0; } due[4];
    beaten::Body body_[2];
    int lasted = STEP;
    float loud = 0;

    static double steps(const World& w) { static constexpr double S[] = { 0, 1, 2, 3, 4, 6, 8, 12, 16 }; return S[std::clamp(int(w.dial(D::KEEPS)), 0, 8)]; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { for (auto& q : body_) q.ready(rate); }
    void reset() override { for (auto& q : body_) q.reset(); for (Due& q : due) q = {}; lasted = STEP; loud = 0; }
    void begin(World& w) override { b = Body(); b.wide = w.dial(D::SWING) * 0.01f; if (const double s = steps(w); s > 0) b.turn = w.pos16 / s + w.dial(D::LATE) * 0.01; else b.turn = w.dial(D::LATE) * 0.01 + 1e-6; }
    void seam(World&) override {}
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        const double s = steps(w), was = b.turn;
        b.wide += (w.dial(D::SWING) * 0.01f - b.wide) * std::min(1.f, dt * 1.6f);
        const bool goes = b.wide > 0.02f;
        double from = was, to = was;
        if (s > 0) { from = w.pos16 / s + w.dial(D::LATE) * 0.01; to = w.running || w.inc16 > 0 ? (w.pos16 + w.inc16 * w.span) / s + w.dial(D::LATE) * 0.01 : from; }
        else to = was + double(2 * dt / w.dial(D::LENGTH)) * (1 - 0.06 * double(b.wide * b.wide));
        b.turn = to;
        b.rate += (float((to - from) / dt) - b.rate) * std::min(1.f, dt * 30); World::settle(b.rate);
        for (float& h : b.hit) h *= 1 - std::min(1.f, dt * 7);
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        const double lo = from - 1e-6, hi = to - 1e-6, k = std::ceil(lo);
        if (!goes || !(hi > lo) || k >= hi || hi - lo > 1) return;
        const int side = int64_t(k) & 1;
        const int what = int(w.dial(side ? D::OTHER : D::STRIKES));
        if (what >= beaten::WHATS) return;
        const uint32_t n = uint32_t(int64_t(k)) * 73u + uint32_t(w.self) * 7919u + w.seed * 104729u;
        const float force = std::clamp((0.25f + 0.7f * b.wide) * (0.9f + 0.2f * World::some(n)), 0.05f, 1.f);
        const float when = float((k - lo) / (hi - lo)) * float(w.span);
        const beaten::Object& o = beaten::objectOf(what);
        b.hit[side] = force; ++b.blows;
        w.hit(o.note, force, when);
        w.knock(0.045f * force + o.floor * force);
        if (!w.unheard(int(when))) for (Due& q : due) if (q.at < 0) { q = { int(when), side, force, n }; break; }
    }
    void knocked(World& w, float how) override {
        b.shake = std::min(1.f, b.shake + how);
        if (steps(w) > 0) return;
        double off = b.turn - std::floor(b.turn + 0.5); // (since its own last strike, or before its next)
        b.turn -= off * double(std::min(0.4f, how * 9 * w.dial(D::PULLED) * 0.01f));
        if (off < 0) b.turn -= 1e-5; // (it still strikes)
    }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level * 1.5f;
        float most = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                const beaten::Object& o = beaten::objectOf(int(w.dial(q.side ? D::OTHER : D::STRIKES)));
                body_[q.side].strike(o, q.force, w.dial(q.side ? D::TUNE2 : D::TUNE), w.dial(D::RING) * 0.01f, 0.5f, q.n);
                q.at = -1;
            }
            const float r = body_[0].tick() * gain, l = body_[1].tick() * gain, v = r + l;
            most = std::max(most, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(most, loud * (1 - 0.002f * float(n)));
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return body_[0].still() && body_[1].still() && std::fabs(b.rate) < 1e-4f; }
    // where it is in half turns, and how many go by in a second; how wide it swings; the last blows on its right and its left; the shaking
    int tell(float* to) const override { to[0] = float(std::fmod(b.turn * 0.5, 1.0)); to[1] = b.rate * 0.5f; to[2] = b.wide; to[3] = b.hit[0]; to[4] = b.hit[1]; to[5] = b.shake; return 6; }
};

} // namespace tabletop
} // namespace s88
