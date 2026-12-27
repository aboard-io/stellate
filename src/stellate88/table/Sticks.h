// Two arms with a stick each, for a drum (ui/table/things/sticks), and a third that throws the wires off. A stick is let fall, and it bounces: from how
// high it comes is how loud it is, and how hard its fulcrum is pressed is how often it comes back. A long note is a roll, left and right, each
// stroke with its bounces. A key under 36, held, throws the lever. In C++ and not in SPL because it hits another thing.
#pragma once
#include "Player.h"

namespace s88 {
namespace tabletop {

class Sticks : public Player {
    using D = dials::sticks;
    static constexpr float FAR = 38, APART = 9; // cm: its drum's middle, ahead; its two shoulders, either side
    static constexpr int TAPS = 12;
    struct Tap { float in = -1, how = 0; int hand = 0, rim = 0; long n = 0; }; // a bounce that is still to come, in seconds
    struct Body {
        Clockwork c;
        Tap tap[TAPS];
        double rollOff = -1, rollAt = 0; float rollHow = 0; int rollRim = 0;
        int hand = 0; float ago[2] = { 9, 9 }, how[2] = {}; Vec at[2]; // which is next; seconds since each hand's last, how hard, and where
        double lever = -1; bool off = false;
        Vec wires;
    } b;
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole BACK[] = { { 4, 1, 0.8f, 38 }, { 7, 1, 0.2f, 38 }, { 9, 1, 0.18f, 38 }, { 12, 1, 0.84f, 38 }, { 15, 1, 0.24f, 38 } };
        static constexpr Hole MARCH[] = { { 0, 1, 0.8f, 38 }, { 2, 1, 0.4f, 38 }, { 3, 1, 0.42f, 38 }, { 4, 1, 0.75f, 38 }, { 6, 1, 0.4f, 38 }, { 7, 1, 0.42f, 38 }, { 8, 1, 0.8f, 38 }, { 10, 1, 0.45f, 38 }, { 12, 3.5f, 0.5f, 38 } };
        static constexpr Hole ROLL[] = { { 0, 15, 0.45f, 38 }, { 16, 1, 0.9f, 38 }, { 20, 1, 0.5f, 38 }, { 24, 1, 0.6f, 38 }, { 28, 3.5f, 0.55f, 38 } };
        static constexpr Hole SWING[] = { { 0, 1, 0.5f, 38 }, { 4, 1, 0.6f, 37 }, { 6.67f, 1, 0.24f, 38 }, { 8, 1, 0.5f, 38 }, { 12, 1, 0.64f, 37 }, { 14.67f, 1, 0.3f, 38 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { BACK, 5, 16 };
        if (n == 1) return { MARCH, 9, 16 };
        if (n == 2) return { ROLL, 5, 32 };
        return { SWING, 6, 16 };
    }
    void hits(World& w, float how, int hand, int rim, float when, long n) {
        const Vec m = b.c.slot >= 0 ? b.c.at : machine::before(w.me(), FAR, 0, 75);
        const float side = hand ? 1.f : -1.f, out = rim ? 17.f : w.dial(D::PLACE) * 0.13f, lean = 0.5f * (2 * w.dice(uint32_t(n) * 13u) - 1) + 9 * beside(w, n);
        const Vec way = machine::ahead(w.me()), left { -way.y, way.x, 0 };
        Blow o;
        o.at = m + way * (-out * 0.75f + lean) + left * (side * (1.6f + 0.35f * out) + 0.7f * lean);
        o.high = m.z + 34; o.at.z = m.z - 12; // (it goes no lower than its arm does)
        o.grams = 46; o.speed = 620 * how * w.dial(D::HEIGHT) * 0.02f * force(w, n) * (0.95f + 0.1f * w.dice(uint32_t(n) * 17u)); o.with = WOOD; o.wide = 1.2f; o.when = when; o.n = uint32_t(n) * 4451u + w.seed;
        if (breaks(w, n, 0.1f)) { o.sharp = 0.8f; o.speed = std::max(o.speed, 600.f); o.wide = 3; } // (a stick that has split)
        Met met;
        w.blow(o, -2, &met);
        b.ago[hand] = 0; b.how[hand] = how; b.at[hand] = w.me().local(met.on ? met.at : o.at);
    }
    // one stroke, and what the skin gives back of it
    void stroke(World& w, float how, int rim, int when, long n, bool roll) {
        const int hand = b.hand; b.hand ^= 1;
        hits(w, how, hand, rim, float(when), n);
        const float press = w.dial(D::PRESS) * 0.01f;
        const int many = rim ? 0 : roll ? 2 + int(4 * press) : int(5 * press + 0.2f);
        float t = float(when) / float(w.sr), gap = (roll ? 0.034f : 0.075f - 0.035f * press) * (0.92f + 0.16f * w.dice(uint32_t(n) * 23u)), v = how;
        for (Tap& q : b.tap) if (q.in >= 0 && q.hand == hand) q.in = -1; // (the hand has taken it up again)
        for (int i = 0, k = 0; i < many && k < TAPS; ++i) {
            v *= roll ? 0.74f : 0.46f + 0.2f * press; t += gap; gap *= roll ? 0.86f : 0.74f;
            while (k < TAPS && b.tap[k].in >= 0) ++k;
            if (k < TAPS) b.tap[k] = { t, v * (0.9f + 0.2f * w.dice(uint32_t(n) * 29u + uint32_t(i))), hand, rim, n * 8 + i + 1 };
        }
        made(w, how, when, 0.7f);
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void key(World& w, int note, float how) override { if (note >= 36) stroke(w, how, note == 37, w.into, long(b.c.strokes) + 100000, false); }
    void step(World& w) override {
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, DRUMHEAD, -1, 60);
        const World::Rim r = turns_(w);
        gone = worn(w);
        for (float& a : b.ago) a = std::min(9.f, a + w.dt);
        const float dt = float(w.span / w.sr);
        for (Tap& q : b.tap) if (q.in >= 0) { if (q.in < dt) { hits(w, q.how, q.hand, q.rim, std::min(float(w.span - 1), q.in * float(w.sr)), q.n); q.in = -1; } else q.in -= dt; }
        notes(w, r, [&](const Event& e, int when) {
            if (e.key < 36) { b.lever = e.at + double(e.len); return; }
            b.rollOff = -1;
            stroke(w, e.how, e.key == 37, when, e.n * 64, e.len >= 2);
            if (e.len >= 2) { b.rollOff = e.at + double(e.len) - 0.2; b.rollAt = e.at; b.rollHow = e.how; b.rollRim = e.key == 37; }
        });
        // left, right, left, right, some fourteen a second, and an even number of them to the beat
        if (w.running && b.rollOff > r.from && r.to > r.from) {
            const double pace = (r.to - r.from) / double(dt), each = 4 / std::max(1.0, std::floor(4 / pace * 14 / 2 + 0.5) * 2), k = std::floor((r.to - pins::EDGE - b.rollAt) / each), at = b.rollAt + k * each;
            if (k >= 1 && at >= r.from - pins::EDGE && at < b.rollOff) stroke(w, b.rollHow * (0.9f + 0.1f * float(int(k) % 4 == 0)), b.rollRim, std::clamp(int((at - r.from) / (r.to - r.from) * w.span), 0, w.span - 1), b.c.first * 64 + 1 + long(k), true);
        }
        // the lever: for as long as its key is held, or in the last bar of every so many
        const int every = int(w.dial(D::LEVER) + 0.5f), bar = int(std::floor((r.to + pins::EDGE) / 16));
        const bool off = w.running && (b.lever > r.to || (every > 0 && r.to >= 0 && bar % every == every - 1));
        if (off != b.off) { b.off = off; iron.click(w, 0.8f, 0.75f, 0); }
        if (w.now % 16 == 0) { float to = 0; Vec wires; if (w.offers(WIRES, -1, { w.me().x, w.me().y, 0 }, 70, wires, to) >= 0) b.wires = w.me().local(wires); else b.wires = {}; }
        if (off && b.c.slot >= 0) w.hold(b.c.slot, WIRES, 0);
    }
    bool quiet() const override { for (const Tap& q : b.tap) if (q.in >= 0) return false; return Player::quiet(); }
    int tell(float* to) const override { Player::tell(to); to[8] = b.ago[0]; to[9] = b.ago[1]; to[10] = b.off ? 1 : 0; to[11] = float(b.hand); return 12; }
    int more(uint8_t* to, int) const override { uint8_t* p = to; for (int i = 0; i < 2; ++i) { p = put(p, b.at[i]); p = put(p, b.how[i]); } p = put(p, b.c.here); p = put(p, b.wires); return int(p - to); }
};

} // namespace tabletop
} // namespace s88
