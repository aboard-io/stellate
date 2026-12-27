// A foot for a drum (ui/table/things/foot). A cam lifts a leg and lets it go; the shoe treads on a board, the board pulls a chain round half a
// sprocket, and on that sprocket's axle sits a beater. A spring brings it back. Buried, the shoe stays down and the beater in the skin.
// A second stroke that comes before the spring has it back goes from where the beater is by then, and so is softer. In C++ and not in SPL because it hits another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Foot : public Player {
    using D = dials::foot;
public:
    static constexpr float AXLE = 31, UP = 11, LONG = 17.6f, BACK = 0.85f; // cm ahead of its post and high: the beater's axle; how long that is, and how far back it hangs, radians
private:
    struct Body { Clockwork c; double off = -1; float gap = 9, meets = 4, in = 0; } b; // until where in the song it stays in; seconds since the last stroke; how far over the axle what it hits is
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
    // the beater swings from its own axle, and meets what is there at the height it has by then
    bool finds(const World& w, Blow& o, float aside) const {
        const float high = UP + LONG - 0.5f;
        o.at = machine::before(w.me(), AXLE - 13, aside, high); o.way = machine::ahead(w.me()); o.reach = 13 + LONG * 0.75f;
        o.met = w.meet(o.at, o.way, o.reach);
        return o.met.on;
    }
    void stroke(World& w, float how, int when, long n) {
        const float full = 0.05f + 0.15f * (1 - w.dial(D::SPRING) * 0.01f), back = std::clamp(b.gap / full, 0.15f, 1.f); // (how far the spring has it back)
        Blow o;
        const bool on = finds(w, o, 5 * beside(w, n));
        b.c.slot = on ? o.met.slot : -1;
        b.meets = on ? dot(o.met.at - o.at, o.way) - 13 : LONG * 0.75f;
        o.grams = 90; o.speed = 560 * w.dial(D::FORCE) * 0.02f * how * std::sqrt(back) * force(w, n) * (0.96f + 0.08f * w.dice(uint32_t(n) * 19u));
        o.with = w.dial(D::HEAD) > 50 ? WOOD : FELT; o.wide = 5; o.when = float(when); o.n = uint32_t(n) * 2971u + w.seed;
        if (breaks(w, n, 0.16f)) { o.with = STEEL; o.sharp = 0.8f; o.grams = 260; } // (the felt is gone, and what it sat on comes through)
        w.blow(o);
        b.gap = float(when) / float(w.sr);
        made(w, how, when, 0.12f);
        if (worn(w) > 0.5f) iron.click(w, 0.5f * worn(w), 0.6f, std::min(w.span - 1, when + 5));
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int, float how) override { stroke(w, how, w.into, long(b.c.strokes) + 100000); b.off = -2; }
    void step(World& w) override {
        const World::Rim r = turns_(w);
        gone = worn(w);
        b.gap = std::min(9.f, b.gap + w.dt);
        notes(w, r, [&](const Event& e, int when) { stroke(w, e.how, when, e.n); b.off = e.at + double(e.len); });
        const bool stays = w.dial(D::BURY) > 0 && b.gap < 2 && ((w.running && b.off > r.to) || (b.off == -2 && w.chosen == w.self && (w.down[0] | w.down[1] | w.down[2] | w.down[3])));
        if (stays && b.c.slot >= 0) w.hold(b.c.slot, DRUMHEAD, w.dial(D::BURY) * 0.01f);
        b.in = stays ? 1 : 0;
        if (looks.now(w, 512)) { Blow o; b.meets = finds(w, o, 0) ? dot(o.met.at - o.at, o.way) - 13 : LONG * 0.75f; }
    }
    int tell(float* to) const override { Player::tell(to); to[8] = b.meets; to[9] = b.in; return 10; }
};

} // namespace tabletop
} // namespace s88
