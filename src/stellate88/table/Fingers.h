// Ten rods with pads (ui/table/things/fingers), for strings that want stopping and keys that want closing. Each note gets the finger that is
// nearest, which sets off early and lies there before the note comes. Where another machine has the bow or the picks, these only
// stop the strings; everywhere else they press the note themselves. In C++ and not in SPL because it plays another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Fingers : public Player {
    using D = dials::fingers;
    static constexpr int TEN = 10;
    struct Finger { int key = -1; bool lies = false; float in = 0; double from = 0, off = 0; Vec at; }; // (at: seen from the machine; in: how far down it is)
    struct Body { Clockwork c; Finger f[TEN]; float aside = 0; bool only = false; } b; // only: another has the bow
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; for (int i = 0; i < TEN; ++i) b.f[i].at = { 34, 3.f * (float(i) - 4.5f), 78 }; }
    Figure figure(const World& w) const override {
        static constexpr Hole CHORDS[] = { { 0, 14, 0.5f, 45 }, { 2, 8, 0.4f, 57 }, { 4, 8, 0.45f, 60 }, { 6, 8, 0.45f, 64 }, { 8, 6, 0.5f, 52 }, { 10, 6, 0.4f, 60 }, { 12, 4, 0.45f, 57 }, { 14, 2, 0.4f, 52 } };
        static constexpr Hole SCALE[] = { { 0, 1.9f, 0.6f, 60 }, { 2, 1.9f, 0.5f, 62 }, { 4, 1.9f, 0.55f, 64 }, { 6, 1.9f, 0.5f, 65 }, { 8, 1.9f, 0.6f, 67 }, { 10, 1.9f, 0.5f, 69 }, { 12, 1.9f, 0.55f, 71 }, { 14, 1.9f, 0.55f, 72 },
            { 16, 1.9f, 0.6f, 72 }, { 18, 1.9f, 0.5f, 71 }, { 20, 1.9f, 0.55f, 69 }, { 22, 1.9f, 0.5f, 67 }, { 24, 1.9f, 0.55f, 65 }, { 26, 1.9f, 0.5f, 64 }, { 28, 1.9f, 0.5f, 62 }, { 30, 1.9f, 0.5f, 60 } };
        static constexpr Hole SONG[] = { { 0, 7.6f, 0.55f, 48 }, { 8, 3.7f, 0.5f, 52 }, { 12, 3.7f, 0.55f, 55 }, { 16, 11.6f, 0.6f, 57 }, { 28, 3.7f, 0.5f, 55 }, { 32, 7.6f, 0.55f, 53 }, { 40, 3.7f, 0.5f, 52 }, { 44, 3.7f, 0.5f, 50 }, { 48, 15.4f, 0.55f, 48 } }; // (the bow's own: Bow.h)
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { CHORDS, 8, 16 };
        if (n == 1) return { SCALE, 16, 32 };
        return { SONG, 9, 64 };
    }
    Vec place(const World& w, int key) const { Vec at; float to = 0; w.thing[b.c.slot]->grip(w, b.c.slot, STOPS, key, at, to); return w.me().local(at); }
    Finger* has(int key, double from) { for (Finger& q : b.f) if (q.key == key && std::fabs(q.from - from) < 1e-6) return &q; return nullptr; }
    Finger& takes(const World& w, int key, double from, double off) {
        const Vec at = place(w, key);
        Finger* to = nullptr; float near = 1e9f;
        for (Finger& q : b.f) { const float d = (q.key >= 0 ? 1e6f : 0) + std::hypot(q.at.x - at.x, q.at.y - at.y, q.at.z - at.z); if (d < near) { near = d; to = &q; } }
        *to = { key, false, 0, from, off, to->at };
        return *to;
    }
    void stops(World& w, int key, bool yes) { uint32_t& q = w.limbs[b.c.slot].stops[key >> 5]; const uint32_t bit = 1u << (key & 31); if (yes) q |= bit; else q &= ~bit; }
    void presses(World& w, int key, float how, int when, double off, bool live, long n) {
        const int slot = b.c.slot;
        b.aside = 0.75f * beside(w, n);
        const bool keys = !w.holds(slot, BOW) && !w.holds(slot, PICK);
        int hit = key;
        if (const float o = beside(w, n); keys && std::fabs(o) > 0.35f) hit = std::clamp(key + (o > 0 ? 1 : -1), 21, 108); // (a pad that has worked loose lands on the next one)
        if (keys) down(w, slot, hit, std::min(1.f, how * w.dial(D::HARD) * 0.02f * force(w, n)), when, off, live);
        made(w, how * 0.5f, when, 0.15f);
        if (breaks(w, n, 0.14f)) { Vec to; float open; w.thing[slot]->grip(w, slot, STOPS, key, to, open); Blow o; o.at = to; o.at.z -= 2; o.high = to.z + 6; o.grams = 700; o.speed = 480; o.with = BRASS; o.sharp = 0.6f; o.wide = 2; o.when = float(when); o.n = uint32_t(n) * 877u + w.seed; w.blow(o); }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int note, float how) override {
        if (b.c.slot < 0) return;
        Finger& q = takes(w, note, -1 - double(b.c.strokes), 0); q.lies = true; q.at = place(w, note);
        stops(w, note, true);
        presses(w, note, how, w.into, 0, true, 100000 + b.c.strokes);
    }
    void step(World& w) override {
        const int had = b.c.slot;
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, STOPS, -1, 110);
        if (b.c.slot != had) for (Finger& q : b.f) q.key = -1;
        const World::Rim r = turns_(w);
        gone = worn(w);
        const int slot = b.c.slot;
        if (slot < 0) return;
        lifts(w, slot, r);
        // what comes next, up to a beat before it
        const double pace = std::max(0.5, (r.to - r.from) * w.sr / w.span), early = 0.12 * pace;
        Event e;
        if (r.to > r.from) for (long n = b.c.first; n < b.c.first + 16 && event(w, n, e) && e.at - r.to < early; ++n) if (e.at + double(e.len) > r.to && !has(e.key, e.at)) takes(w, e.key, e.at, e.at + double(e.len));
        const float dt = float(w.span / w.sr);
        for (Finger& q : b.f) if (q.key >= 0) {
            const bool live = q.from < 0;
            if (live ? !(w.chosen == w.self && w.down[q.key >> 5] >> (q.key & 31) & 1) : (!w.running || q.off <= r.to)) { if (q.lies) stops(w, q.key, false); q.key = -1; continue; }
            // (it lies there a fortieth of a second before the note; worn, that much after it)
            Event own; own.n = b.c.first + 17 * q.key;
            const double lands = live ? -1e9 : q.from + late(w, own) * 1.4 - 0.025 * pace;
            if (!q.lies && r.to >= lands) { q.lies = true; stops(w, q.key, true); }
            const Vec at = place(w, q.key);
            q.at = q.at + (at - q.at) * std::min(1.f, dt * (q.lies ? 90 : 34));
            q.in += ((q.lies ? 1.f : 0.f) - q.in) * std::min(1.f, dt * 120);
        } else { q.in *= 1 - std::min(1.f, dt * 25); World::settle(q.in); }
        notes(w, r, [&](const Event& q, int when) { presses(w, q.key, q.how, when, q.at + double(q.len), false, q.n); });
        w.hold(slot, STOPS, b.aside+.5f*w.reflex().aim, 0);
    }
    int tell(float* to) const override { Player::tell(to); int n = 0; for (const Finger& q : b.f) n += q.lies && q.key >= 0; to[8] = float(n); return 9; }
    int more(uint8_t* to, int) const override { uint8_t* p = put(to, b.c.here); for (const Finger& q : b.f) { p = put(p, q.at); *p++ = uint8_t(std::clamp(q.in, 0.f, 1.f) * 200); *p++ = q.key < 0 ? 0 : 1; } return int(p - to); }
};

} // namespace tabletop
} // namespace s88
