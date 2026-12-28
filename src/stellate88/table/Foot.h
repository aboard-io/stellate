// A foot for a drum (ui/table/things/foot). A cam lifts a leg and lets it go; the shoe treads on a board, the board pulls a chain round half a
// sprocket, and on that sprocket's axle sits a beater. The beater is a body of the engine's on a hinge (Swing.h): it is thrown in time for the note,
// what it meets it hits as hard as it goes, and a spring brings it back. Buried, the shoe stays down and presses it in. A second stroke that comes
// before the spring has it back has less of a way to gather speed on. In C++ and not in SPL because it hits another thing.
#pragma once
#include "Player.h"
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Foot : public Player {
    using D = dials::foot;
public:
    static constexpr float AXLE = 31, UP = 11, LONG = 17.6f, BACK = 0.85f; // cm ahead of its post and high: the beater's axle; how long that is, and how far back it hangs, radians
private:
    struct Body { Clockwork c; Swing beater; double off = -1; float how = 0; bool in = false; int live = 0; } b; // until where in the song it stays in; how hard the stroke is that is on its way; whether it is held in; keys played by hand
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole FOUR[] = { { 0, 1, 0.8f, 36 }, { 4, 1, 0.72f, 36 }, { 8, 1, 0.78f, 36 }, { 12, 1, 0.72f, 36 } };
        static constexpr Hole ROCK[] = { { 0, 2, 0.85f, 36 }, { 7, 1, 0.5f, 36 }, { 8, 2, 0.8f, 36 }, { 10, 1, 0.62f, 36 }, { 16, 2, 0.84f, 36 }, { 23, 1, 0.55f, 36 }, { 26, 2, 0.78f, 36 }, { 31, 1, 0.45f, 36 } };
        static constexpr Hole WALTZ[] = { { 0, 2, 0.8f, 36 } };
        static constexpr Hole TWO[] = { { 0, 1, 0.8f, 36 }, { 8, 1, 0.7f, 36 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { FOUR, 4, 16 };
        if (n == 1) return { ROCK, 8, 32 };
        if (n == 2) return { TWO, 2, 16 };
        return { WALTZ, 1, 12 };
    }
    // it stands back at rest, and comes over the top. aside: its axle has worked loose
    Swing::Aim aim(const World& w, float aside = 0) const {
        const Vec on = machine::ahead(w.me());
        Swing::Aim a;
        a.at = machine::before(w.me(), AXLE, aside, UP); a.axis = { -on.y, on.x, 0 };
        a.arm = Swing::about_({ 0, 0, LONG }, a.axis, -BACK); a.turn = after(about(a.axis, -BACK), about({ 0, 0, 1 }, w.me().turn));
        a.most = BACK + 0.75f;
        const Vec from = machine::before(w.me(), AXLE - 13, aside, UP + LONG - 0.5f);
        a.met = w.meet(from, on, 13 + LONG * 0.75f);
        a.past = knows(w, a.met, from, on, 13 + LONG * 0.75f);
        return a;
    }
    void springs(World& w) { // back to its rest, or into the skin
        Swing& q = b.beater;
        if (q.body < 0 || q.flies()) return;
        if (b.in) w.bodies->springs(q.body, 9, 1, q.to + 0.05f - q.zero, -0.12f - q.zero);
        else w.bodies->springs(q.body, 2.5f + 0.055f * w.dial(D::SPRING), 0.9f, -q.zero, -0.12f - q.zero);
    }
    void comes(World& w, long n, double left, float how) {
        Swing& q = b.beater;
        const float way = q.to > 0.1f ? std::clamp((q.to - q.angle(w)) / q.to, 0.04f, 1.f) : 1; // (the same pull over a shorter way)
        const bool was = q.flies(); const uint32_t last = q.stroke;
        q.comes(w, uint32_t(n), left, 560 * w.dial(D::FORCE) * 0.02f * how * std::sqrt(way) * force(w, n) * (0.96f + 0.08f * w.dice(uint32_t(n) * 19u)), [&] { return aim(w, 5 * beside(w, n)); });
        if (q.stroke == last || (was && !q.flies())) return;
        const bool bare = breaks(w, n, 0.16f); // (the felt is gone, and what it sat on comes through)
        w.bodies->hits(q.body, { true, bare ? 0.8f : 0.f, 5, 0, bare ? STEEL : w.dial(D::HEAD) > 50 ? WOOD : FELT, uint32_t(n) * 2971u + w.seed });
        b.how = how; b.in = false;
        if (worn(w) > 0.5f) iron.click(w, 0.5f * worn(w), 0.6f, 5);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void builds(World& w) override { b.beater.rests(w, w.me().kind->form[w.dial(D::HEAD) > 50], 90, aim(w)); springs(w); }
    void key(World& w, int, float how) override { comes(w, 0x40000000L + b.live++, w.into / w.sr, how); b.off = -2; }
    bool met(World& w, const Strike& s) override {
        if (s.body == b.beater.body && !s.rub && b.beater.flies() && s.slot >= 0) { b.c.slot = s.slot; made(w, b.how, int(s.when), 0.12f); }
        b.beater.met(w, s); springs(w);
        return false;
    }
    void step(World& w) override {
        const World::Rim r = turns_(w);
        gone = worn(w);
        const bool flew = b.beater.flies();
        b.beater.step(w);
        if (flew && !b.beater.flies()) { b.c.slot = -1; springs(w); } // (there was nothing)
        if (const auto& j=w.reflex(); j.tick && j.strokes==2 && w.running && j.strength>.38f)
            comes(w,0x40000000L+b.live++,0,.86f*j.shock);
        // it has to set off before its note
        Event e;
        const double pace = (r.to - r.from) / double(w.dt);
        if (pace > 1e-3) for (int k = 0; k < 2 && ahead(w, e, k); ++k) if (uint32_t(e.n) != b.beater.stroke) {
            const double left = (e.at + late(w, e) - r.from) / pace;
            if (left > double(w.span / w.sr) && left < 1 && !misses(w, e)) comes(w, e.n, left, e.how);
            break;
        }
        notes(w, r, [&](const Event& q, int when) { comes(w, q.n, when / w.sr, q.how); b.off = q.at + double(q.len); });
        const bool stays = w.dial(D::BURY) > 0 && !b.beater.flies() && b.c.slot >= 0 && b.c.ago < 2 && ((w.running && b.off > r.to) || (b.off == -2 && w.chosen == w.self && (w.down[0] | w.down[1] | w.down[2] | w.down[3])));
        if (stays) w.hold(b.c.slot, DRUMHEAD, w.dial(D::BURY) * 0.01f);
        if (stays != b.in) { b.in = stays; springs(w); }
    }
    int tell(float* to) const override { Player::tell(to); to[8] = b.in; return 9; }
};

} // namespace tabletop
} // namespace s88
