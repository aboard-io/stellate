// An arm for a trombone's slide, and lungs (ui/table/things/slide). A rack hangs down to the slide's brace, and a pinion runs it to the place of
// each note. It knows what comes next, so it leaves early enough to be there; where there is not the time for that it is late, and one hears the
// way. Loose, it runs past and has to find the place again. A crank pumps a bellows, and a valve lets it go to the lips: a long note empties it.
// In C++ and not in SPL because it plays another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Slide : public Player {
    using D = dials::slide;
    struct Body {
        Clockwork c;
        long to = -1;                                // the note it is on its way to, or at
        float from = 0, goal = 0, at = 0, went = 9, takes = 1; // semitones: where it left, where to, where it is now; how long ago it left, and how long that takes, s
        float off = 0, way = 0, was = 0;             // how far it swings past that, how fast; how fast it should go
        float air = 1; bool begun = false, live = false; Vec lips;
    } b;
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole WALK[] = { { 0, 3.6f, 0.7f, 46 }, { 4, 1.7f, 0.55f, 50 }, { 6, 1.7f, 0.55f, 53 }, { 8, 3.6f, 0.75f, 55 }, { 12, 1.7f, 0.6f, 53 }, { 14, 1.7f, 0.55f, 50 }, { 16, 3.6f, 0.7f, 51 }, { 20, 1.7f, 0.55f, 55 }, { 22, 1.7f, 0.6f, 58 }, { 24, 7, 0.7f, 53 } };
        static constexpr Hole LONG[] = { { 0, 14, 0.6f, 46 }, { 16, 14, 0.65f, 52 }, { 32, 14, 0.6f, 50 }, { 48, 14, 0.7f, 41 } };
        static constexpr Hole MAD[] = { { 0, 0.9f, 0.7f, 46 }, { 1, 0.9f, 0.5f, 52 }, { 2, 0.9f, 0.6f, 46 }, { 3, 0.9f, 0.5f, 52 }, { 4, 0.9f, 0.7f, 47 }, { 5, 0.9f, 0.5f, 53 }, { 6, 0.9f, 0.6f, 48 }, { 7, 0.9f, 0.5f, 54 }, { 8, 5, 0.8f, 46 }, { 14, 1.8f, 0.6f, 40 } };
        static constexpr Hole SMEAR[] = { { 0, 6.1f, 0.7f, 46 }, { 6, 6, 0.75f, 41 }, { 16, 6.1f, 0.7f, 53 }, { 22, 6, 0.75f, 47 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { WALK, 10, 32 };
        if (n == 1) return { LONG, 4, 64 };
        if (n == 2) return { MAD, 10, 16 };
        return { SMEAR, 4, 32 };
    }
    static float out(float s) { return 137 * (s88m::exp2(s / 12) - 1); } // cm of slide to so many semitones (Trombone.h)
    float place(const World& w, int key) const { Vec at; float to = 0; return b.c.slot >= 0 && w.thing[b.c.slot]->grip(w, b.c.slot, SLIDE, key, at, to) ? to : 0; }
    float needs(const World& w, float goal) const { return 0.045f + std::fabs(out(goal) - out(b.at)) / w.dial(D::QUICK); }
    void goes(const World& w, long n, float goal) {
        b.takes = needs(w, goal); b.from = b.goal = b.at - b.off; b.goal = std::clamp(goal + 0.8f * beside(w, n), 0.f, 6.f); b.went = 0; b.to = n;
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int note, float how) override {
        if (b.c.slot < 0) return;
        goes(w, 100000 + b.c.strokes, place(w, note)); b.live = true;
        down(w, b.c.slot, note, how, w.into, 0, true);
        made(w, how, w.into, 0.3f);
    }
    void step(World& w) override {
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, SLIDE, -1, 70);
        const World::Rim r = turns_(w);
        gone = worn(w);
        const int slot = b.c.slot;
        lifts(w, slot, r);
        bool sounds = false;
        for (const auto& q : b.c.down) sounds = sounds || q.key >= 0;
        // the next note: off it goes, as soon as it must
        Event e;
        const double pace = (r.to - r.from) * w.sr / w.span;
        if (slot >= 0 && !b.live && (w.now % 4 == 0 || !b.begun) && ahead(w, e) && e.n != b.to) {
            const float goal = place(w, e.key);
            if (!b.begun) { b.at = goal; goes(w, e.n, goal); b.went = 9; }
            else if (pace > 0.01 && double(needs(w, goal)) * pace >= e.at - r.to && (!sounds || e.at - r.to < 0.07 * pace)) goes(w, e.n, goal); // (not while the last one sounds, but for its very end)
        }
        if (slot >= 0) b.begun = true;
        notes(w, r, [&](const Event& q, int when) {
            if (slot < 0) return;
            if (q.n != b.to) goes(w, q.n, place(w, q.key)); // (there was no time to leave before)
            down(w, slot, q.key, q.how * std::min(1.4f, force(w, q.n)), when, q.at + double(q.len)); b.live = false;
            made(w, q.how, when, 0.3f);
            if (breaks(w, q.n, 0.2f)) { // (the pinion has lost its teeth: the rack falls on the brace)
                Blow o; o.at = b.c.at + Vec { 0, 0, 3 }; o.way = { 0, 0, -1 }; o.high = b.c.at.z + 8; o.grams = 2600; o.speed = 480; o.with = BRASS; o.wide = 3; o.when = float(when); o.n = uint32_t(q.n) * 613u + w.seed;
                o.met.on = true; o.met.at = b.c.at; o.met.slot = slot; o.met.normal = { 0, 0, 1 }; o.met.solid = 12;
                w.blow(o, slot);
            }
        });
        // the way there: evenly off and evenly up to it; and loose, what the rack does by its own weight
        b.went = std::min(9.f, b.went + w.dt);
        const float u = std::clamp(b.went / b.takes, 0.f, 1.f), loose = std::min(1.f, w.dial(D::LOOSE) * 0.01f + 0.6f * gone);
        const float on = u >= 1 ? b.goal : b.from + (b.goal - b.from) * u * u * u * (10 - 15 * u + 6 * u * u), should = u >= 1 ? 0 : (b.goal - b.from) * 30 * u * u * (1 - u) * (1 - u) / b.takes;
        if (loose > 0) {
            const float a = 2 * 3.14159265f * 6.5f;
            b.way += loose * (b.was - should) + (-a * a * b.off - 2 * a * (0.75f - 0.6f * loose) * b.way) * w.dt;
            b.off = std::clamp(b.off + b.way * w.dt, -1.5f, 1.5f); World::settle(b.off); World::settle(b.way);
        } else b.off = b.way = 0;
        b.was = should;
        b.at = on + b.off + .7f*w.reflex().aim;
        if (b.at < 0) { if (b.way < -4) iron.click(w, std::min(1.f, -0.04f * b.way), 0.35f); b.off -= b.at; b.at = 0; b.way = std::fabs(b.way) * 0.3f; } // (it is against its stop)
        // the bellows
        b.air = std::clamp(b.air + w.dt * (w.running ? (sounds ? -0.16f : 0.7f) : 0.f), 0.f, 1.f);
        if (slot < 0) return;
        w.hold(slot, SLIDE, b.at, 0);
        const float leak = gone * (0.25f + 0.15f * s88m::sin(float(w.now % 100000) * w.dt * 31));
        w.hold(slot, MOUTH, w.dial(D::BREATH) * 0.01f * (0.86f + 0.14f * b.air) * (1 - leak)*w.reflex().push());
        if (looks.now(w, 256)) { float to; Vec at; if (w.thing[slot]->grip(w, slot, MOUTH, -1, at, to)) b.lips = w.me().local(at); }
        if (looks_(w)) { float to; w.thing[slot]->grip(w, slot, SLIDE, -1, b.c.at, to); b.c.here = w.me().local(b.c.at); }
    }
    static bool looks_(const World& w) { return !w.silent || w.now % 16 == 0; }
    int tell(float* to) const override { Player::tell(to); to[8] = out(b.at); to[9] = b.air; to[10] = b.went < b.takes ? 1 : 0; return 11; }
    int more(uint8_t* to, int) const override { uint8_t* p = put(put(to, b.c.here), b.lips); return int(p - to); }
};

} // namespace tabletop
} // namespace s88
