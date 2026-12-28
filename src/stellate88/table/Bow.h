// A crank that draws a bow (ui/table/things/bow). A wheel turns to and fro under a rocker, and the rocker has the bow by its frog. Each note
// that does not hang on to the last one is a new stroke, the other way; a long one gets as much hair as it needs, and where the hair ends the
// crank turns round, as a player's arm would. Between the notes it goes back to where the next stroke begins. In C++ and not in SPL because it plays another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Bow : public Player {
    using D = dials::bow;
    static constexpr float HAIR = 23;                // cm to either end
    struct Body {
        Clockwork c;
        float x = -18, v = 0, way = 1, should = 0;   // where it is on the hair, how fast; which way this stroke goes, and how fast it is meant to
        int asked = -1, sounds = -1; float hard = 1; // the note that was asked, and what the string gives for it; how hard it leans on it
        double off = 0;
    } b;
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole SONG[] = { { 0, 7.6f, 0.55f, 48 }, { 8, 3.7f, 0.5f, 52 }, { 12, 3.7f, 0.55f, 55 }, { 16, 11.6f, 0.6f, 57 }, { 28, 3.7f, 0.5f, 55 }, { 32, 7.6f, 0.55f, 53 }, { 40, 3.7f, 0.5f, 52 }, { 44, 3.7f, 0.5f, 50 }, { 48, 15.4f, 0.55f, 48 } };
        static constexpr Hole LONG[] = { { 0, 31, 0.5f, 43 }, { 32, 31, 0.55f, 48 } };
        static constexpr Hole SAW[] = { { 0, 0.85f, 0.7f, 43 }, { 1, 0.85f, 0.45f, 43 }, { 2, 0.85f, 0.5f, 50 }, { 3, 0.85f, 0.45f, 43 }, { 4, 0.85f, 0.65f, 43 }, { 5, 0.85f, 0.45f, 43 }, { 6, 0.85f, 0.5f, 51 }, { 7, 0.85f, 0.45f, 43 } };
        static constexpr Hole SLOW[] = { { 0, 5.6f, 0.6f, 36 }, { 6, 1.6f, 0.45f, 43 }, { 8, 7.4f, 0.6f, 41 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { SONG, 9, 64 };
        if (n == 1) return { LONG, 2, 64 };
        if (n == 2) return { SAW, 8, 8 };
        return { SLOW, 3, 16 };
    }
    // what the string gives for a note, where another machine has the fingers: that note if one lies there, and if not the open string
    int gives(World& w, int key) const {
        const int slot = b.c.slot;
        if (!w.holds(slot, STOPS) || w.limbs[slot].stops[key >> 5] >> (key & 31) & 1) return key;
        Vec at; float open = float(key);
        return w.thing[slot]->grip(w, slot, STOPS, key, at, open) ? int(open + 0.5f) : key;
    }
    void draws(World& w, int key, float how, float secs, bool slur, int when, double off, bool live) {
        const int slot = b.c.slot;
        const long n = b.c.strokes;
        if (!slur) b.way = -b.way;
        const float want = (10 + 24 * how) * w.dial(D::SPEED) * 0.02f, room = HAIR - b.x * b.way;
        if (!slur && room < 5) b.way = -b.way; // (there is no hair left that way: a player would have come back)
        b.should = want;
        if (const float left = HAIR - b.x * b.way; want * secs > left) b.should = std::max(left / std::max(0.05f, secs), 0.45f * want);
        b.v = b.way * b.should;
        b.hard = (0.8f + 0.4f * w.dial(D::PRESS) * 0.01f) * force(w, n) + (worn(w) > 0.5f ? 1.2f * (worn(w) - 0.5f) : 0);
        w.hold(slot, BOW, b.x, b.v, b.hard);
        b.asked = key; b.sounds = gives(w, key); b.off = off;
        const int before = slur ? last() : -1;
        for (auto& q : b.c.down) if (q.key >= 0 && q.key != before) { w.lift(slot, q.key, when); q.key = -1; }
        down(w, slot, b.sounds, how, when, off, live);
        if (before >= 0 && before != b.sounds) up(w, slot, before, when); // (the bow stays on it)
        made(w, how * 0.6f, when, 0.2f);
        if (breaks(w, n, 0.25f)) { // (the stick comes down on the front)
            Blow o; o.at = b.c.at - machine::ahead(w.me()) * 10; o.way = machine::ahead(w.me()); o.reach = 40; o.at.z = 40; o.grams = 300; o.speed = 420; o.with = WOOD; o.sharp = 0.7f; o.wide = 2; o.when = float(when); o.n = uint32_t(n) * 733u + w.seed;
            w.blow(o);
        }
    }
    int last() const { for (const auto& q : b.c.down) if (q.key >= 0) return q.key; return -1; }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int note, float how) override { if (b.c.slot >= 0) draws(w, note, how, 1, last() >= 0, w.into, 0, true); }
    void step(World& w) override {
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, BOW, b.sounds, 70);
        const World::Rim r = turns_(w);
        gone = worn(w);
        const int slot = b.c.slot;
        const float pace = std::max(0.5f, b.c.works.shaft.pace);
        notes(w, r, [&](const Event& e, int when) { if (slot >= 0) draws(w, e.key, e.how, e.len / pace, last() >= 0 && b.off > e.at + 0.02, when, e.at + double(e.len), false); });
        if (slot >= 0) lifts(w, slot, r);
        const bool on = last() >= 0;
        // a finger that came late: the string finds its note while the bow is on it
        if (on && b.sounds != b.asked) if (const int now = gives(w, b.asked); now != b.sounds) { const int was = last(); down(w, slot, now, 0.5f, 0, b.off); up(w, slot, was, 0); b.sounds = now; }
        const float dt = float(w.span / w.sr);
        if (on) {
            if (HAIR - b.x * b.way < 0.3f) { b.way = -b.way; ++b.c.strokes; }
            b.v += (b.way * b.should*w.reflex().push() - b.v) * std::min(1.f, dt * 60);
        } else { // to where the next one begins
            Event e; float to = -b.way > 0 ? -16.f : 16.f;
            if (ahead(w, e)) to = b.way * std::min(19.f, 0.5f * (10 + 24 * e.how) * w.dial(D::SPEED) * 0.02f * e.len / pace);
            b.v = std::clamp((to - b.x) * 9, -90.f, 90.f);
        }
        b.x = std::clamp(b.x + b.v * dt, -HAIR, HAIR);
        if (slot >= 0) w.hold(slot, BOW, b.x + gone * 0.6f * s88m::sin(float(w.now % 100000) * w.dt * 47), on ? (b.v == 0 ? b.way * 0.1f : b.v) : 0, b.hard);
    }
    int tell(float* to) const override { Player::tell(to); to[8] = b.x; to[9] = b.v; to[10] = b.hard; return 11; }
    int more(uint8_t* to, int) const override { uint8_t* p = put(to, b.c.here); return int(p - to); }
};

} // namespace tabletop
} // namespace s88
