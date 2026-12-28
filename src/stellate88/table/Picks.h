// A wheel of picks for a guitar (ui/table/things/picks). It stands across the strings, runs along to the one that is next, and turns by one
// pick: that takes the string with it until it slips off. In C++ and not in SPL because it plays another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Picks : public Player {
    using D = dials::picks;
    struct Body {
        Clockwork c;
        int asked = -1, sounds = -1; double off = 0; float ago = 9;
        Vec at; int turns = 0;                       // where the wheel is, seen from the machine; by how many picks it has turned
    } b;
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole ROLLS[] = { { 0, 14, 0.7f, 45 }, { 2, 8, 0.45f, 57 }, { 4, 8, 0.5f, 60 }, { 6, 8, 0.5f, 64 }, { 8, 6, 0.6f, 52 }, { 10, 6, 0.45f, 60 }, { 12, 4, 0.5f, 57 }, { 14, 2, 0.4f, 52 } };
        static constexpr Hole OPEN[] = { { 0, 14, 0.7f, 40 }, { 2, 10, 0.45f, 55 }, { 4, 10, 0.5f, 59 }, { 6, 8, 0.5f, 64 }, { 8, 6, 0.55f, 45 }, { 10, 6, 0.45f, 59 }, { 12, 4, 0.5f, 55 }, { 14, 2, 0.4f, 50 } };
        static constexpr Hole TREM[] = { { 0, 4, 0.7f, 45 }, { 1, 1, 0.4f, 64 }, { 2, 1, 0.45f, 64 }, { 3, 1, 0.4f, 64 }, { 4, 4, 0.55f, 57 }, { 5, 1, 0.4f, 64 }, { 6, 1, 0.45f, 64 }, { 7, 1, 0.4f, 64 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { ROLLS, 8, 16 };
        if (n == 1) return { OPEN, 8, 16 };
        return { TREM, 8, 8 };
    }
    int gives(World& w, int key) const {
        const int slot = b.c.slot;
        if (!w.holds(slot, STOPS) || w.limbs[slot].stops[key >> 5] >> (key & 31) & 1) return key;
        Vec at; float open = float(key);
        return w.thing[slot]->grip(w, slot, STOPS, key, at, open) ? int(open + 0.5f) : key;
    }
    Vec place(const World& w, int key) const { Vec at; float to = 0; w.thing[b.c.slot]->grip(w, b.c.slot, PICK, key, at, to); return w.me().local(at); }
    void picks(World& w, int key, float how, int when, double off, bool live, long n) {
        const float o = beside(w, n);
        if (std::fabs(o) > 0.45f) key = std::clamp(key + (o > 0 ? 5 : -5), 40, 127); // (the string next to it)
        b.asked = key; b.sounds = gives(w, key); b.off = off; b.ago = 0; ++b.turns;
        b.at = place(w, b.sounds);
        down(w, b.c.slot, b.sounds, std::min(1.f, how * w.dial(D::HARD) * 0.02f * force(w, n)), when, off, live);
        made(w, how * 0.5f, when, 0.9f);
        if (breaks(w, n, 0.2f)) { Blow q; q.at = b.c.at - machine::ahead(w.me()) * 10; q.way = machine::ahead(w.me()); q.reach = 30; q.grams = 260; q.speed = 380; q.with = STEEL; q.sharp = 0.8f; q.wide = 1; q.when = float(when); q.n = uint32_t(n) * 811u + w.seed; w.blow(q); }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int note, float how) override { if (b.c.slot >= 0) picks(w, note, how, w.into, 0, true, 100000 + b.c.strokes); }
    void step(World& w) override {
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, PICK, b.sounds, 70);
        const World::Rim r = turns_(w);
        gone = worn(w); b.ago = std::min(9.f, b.ago + w.dt);
        const int slot = b.c.slot;
        if (slot >= 0) lifts(w, slot, r);
        notes(w, r, [&](const Event& e, int when) { if (slot >= 0) picks(w, e.key, e.how, when, e.at + double(e.len), false, e.n); });
        if (slot < 0) return;
        // the wheel runs along to the next string
        if (Event e; b.ago > 0.03f && w.now % 4 == 0 && ahead(w, e)) { const Vec to = place(w, e.key); b.at = b.at + (to - b.at) * std::min(1.f, w.dt * 4 * 26); }
        w.hold(slot, PICK, 0, 0);
    }
    int tell(float* to) const override { Player::tell(to); to[8] = float(b.turns % 6000); return 9; }
    int more(uint8_t* to, int) const override { uint8_t* p = put(put(to, b.at), b.c.here); return int(p - to); }
};

} // namespace tabletop
} // namespace s88
