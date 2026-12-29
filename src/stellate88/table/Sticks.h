// Two arms with a stick each, for a drum (ui/table/things/sticks), and a third that throws the wires off. Each stick is a body of the engine's on a
// hinge (Swing.h): thrown in time for its note, and then it bounces as it will. How hard its fulcrum is pressed is how soon the skin has it again. A long
// note is a roll, left and right, each stroke with its bounces. A key under 36, held, throws the lever. In C++ and not in SPL because it hits another thing.
#pragma once
#include "Player.h"
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Sticks : public Player {
    using D = dials::sticks;
    static constexpr float FAR = 38, APART = 9; // cm: its drum's middle, ahead; its two shoulders, either side
    static constexpr float BEAD = 0.55f, HIGH = 92, GRAMS = 46, BACK = 0.66f, LIES = 45, LEANS = 0.35f; // BACK: what a tight skin gives back of its speed; LIES: slower than that, cm a second, it bounces no more
    struct Stroke { long n = -1; double at = 0; float how = 0; int hand = 0; bool rim = false, roll = false; }; // at: in sixteenths
    struct Arm { Swing stick; float how = 0; bool roll = false, first = false, loose = false; float since = 9, pull = 0; }; // first: it has not landed yet; loose: it bounces; since: seconds since it landed; pull: how fast the finger turns it down again, radians a second squared
    struct Body {
        Clockwork c;
        Arm arm[2];
        float ago[2] = { 9, 9 }, how[2] = {}; Vec at[2]; // seconds since each hand's last blow, how hard, and where
        double lever = -1; bool off = false; int live = 0;
        Vec wires;
    } b;
    static_assert(sizeof(Body) <= 1024);
    Clockwork& c() override { return b.c; }
    void clean() override { b = {}; }
    Figure figure(const World& w) const override {
        static constexpr Hole BACKBEAT[] = { { 4, 1, 0.8f, 38 }, { 7, 1, 0.2f, 38 }, { 9, 1, 0.18f, 38 }, { 12, 1, 0.84f, 38 }, { 15, 1, 0.24f, 38 } };
        static constexpr Hole MARCH[] = { { 0, 1, 0.8f, 38 }, { 2, 1, 0.4f, 38 }, { 3, 1, 0.42f, 38 }, { 4, 1, 0.75f, 38 }, { 6, 1, 0.4f, 38 }, { 7, 1, 0.42f, 38 }, { 8, 1, 0.8f, 38 }, { 10, 1, 0.45f, 38 }, { 12, 3.5f, 0.5f, 38 } };
        static constexpr Hole ROLL[] = { { 0, 15, 0.45f, 38 }, { 16, 1, 0.9f, 38 }, { 20, 1, 0.5f, 38 }, { 24, 1, 0.6f, 38 }, { 28, 3.5f, 0.55f, 38 } };
        static constexpr Hole SWING[] = { { 0, 1, 0.5f, 38 }, { 4, 1, 0.6f, 37 }, { 6.67f, 1, 0.24f, 38 }, { 8, 1, 0.5f, 38 }, { 12, 1, 0.64f, 37 }, { 14.67f, 1, 0.3f, 38 } };
        const int n = int(w.dial(D::TUNE) + 0.5f);
        if (n == 0) return { BACKBEAT, 5, 16 };
        if (n == 1) return { MARCH, 9, 16 };
        if (n == 2) return { ROLL, 5, 32 };
        return { SWING, 6, 16 };
    }
    // a hand's shoulder, and where its stick comes down
    Swing::Aim aim(const World& w, int hand, bool rim, long n) const {
        const Vec m = b.c.slot >= 0 ? b.c.at : machine::before(w.me(), FAR, 0, 75);
        const float side = hand ? 1.f : -1.f, out = rim ? 17.f : w.dial(D::PLACE) * 0.13f, lean = n < 0 ? 0 : 0.5f * (2 * w.dice(uint32_t(n) * 13u) - 1) + 9 * beside(w, n);
        const Vec way = machine::ahead(w.me()), left { -way.y, way.x, 0 };
        return Swing::down(w, machine::before(w.me(), 6.5f, side * APART, std::max(6.f, HIGH + 2 - m.z)), m + way * (-out * 0.75f + lean) + left * (side * (1.6f + 0.35f * out) + 0.7f * lean), m.z + 16, BEAD, 0.14f + 0.0046f * w.dial(D::HEIGHT));
    }
    void comes(World& w, const Stroke& q, double left) {
        Arm& a = b.arm[q.hand];
        const uint32_t last = a.stick.stroke;
        a.stick.comes(w, uint32_t(q.n), left, 620 * q.how * w.dial(D::HEIGHT) * 0.02f * force(w, q.n) * (0.95f + 0.1f * w.dice(uint32_t(q.n) * 17u)), [&] { return aim(w, q.hand, q.rim, q.n); });
        if (a.stick.stroke == last) return;
        const bool split = breaks(w, q.n, 0.1f);
        w.bodies->hits(a.stick.body, { true, split ? 0.8f : 0.f, split ? 3.f : 1.2f, 0, WOOD, uint32_t(q.n) * 4451u + w.seed });
        a.how = q.how; a.roll = q.roll; a.first = true; a.loose = false;
    }
    // the skin throws the whole stick back about its hinge, from the moment of the blow. (The engine throws back the bead alone, and what is left of the
    // arm's own turn brings that down again)
    void bounces(World& w, Arm& a, const Strike& s) {
        const Swing& q = a.stick;
        const Vec arm = Swing::about_(q.arm, q.axis, q.to);
        const float out = -BACK * dot(cross(q.axis, arm), s.v) / dot(arm, arm), at = q.to - 0.0005f + (out + 0.5f * a.pull * s.ago) * s.ago, goes = out + a.pull * s.ago;
        if (out < 0) w.bodies->flies(w, q.body, q.pose(at), cross(q.axis * goes, Swing::about_(q.arm, q.axis, at)), q.axis * goes);
    }
    void taken(World& w, Arm& a) { a.loose = false; a.stick.settles(w); w.bodies->springs(a.stick.body, 6, 1, -a.stick.zero, -0.3f - a.stick.zero); } // (the hand has it up again)
    // the strokes of the sheet that are near: a long note is many of them, some fourteen a second, and an even number to the beat
    template <class F> void strokes(const World& w, const World::Rim& r, double pace, F&& f) const {
        Event e;
        for (long n = std::max(0L, b.c.first - 2); event(w, n, e) && e.at < r.to + 0.45 * pace; ++n) {
            if (e.key < 36 || misses(w, e)) continue;
            const bool roll = e.len >= 2;
            const double each = 4 / std::max(1.0, std::floor(4 / pace * 14 / 2 + 0.5) * 2), lag = late(w, e);
            const int many = roll ? std::max(1, int(std::ceil((double(e.len) - 0.2) / each))) : 1;
            for (int k = std::max(0, int((r.from - lag - e.at) / each) - 1); k < many; ++k) {
                const double at = e.at + lag + k * each;
                if (at >= r.to + 0.45 * pace) break;
                if (at >= r.from - pins::EDGE) f(Stroke { e.n * 64 + k, at, e.how * (k ? 0.9f + 0.1f * float(k % 4 == 0) : 1.f), int((e.n + k) & 1), e.key == 37, roll });
            }
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void builds(World& w) override {
        reaches(w, DRUMHEAD, -1, 60);
        for (int h = 0; h < 2; ++h) { b.arm[h].stick.rests(w, w.me().kind->form[0], GRAMS, aim(w, h, false, -1)); taken(w, b.arm[h]); w.bodies->sleeps(b.arm[h].stick.body); }
    }
    void key(World& w, int note, float how) override { if (note >= 36) { const int k = b.live++; comes(w, { 0x40000000L + k, 0, how, k & 1, note == 37, false }, w.into / w.sr); } }
    bool met(World& w, const Strike& s) override {
        for (int h = 0; h < 2; ++h) if (Arm& a = b.arm[h]; s.body == a.stick.body && !s.rub && s.slot >= 0) {
            const float press = w.dial(D::PRESS) * 0.01f, hard = std::min(1.f, s.speed / std::max(60.f, 6.2f * w.dial(D::HEIGHT) * 2));
            b.ago[h] = 0; b.how[h] = hard; b.at[h] = w.me().local(s.at);
            if (!a.first) { if (a.loose) { if (s.speed < LIES) taken(w, a); else bounces(w, a, s); } continue; }
            a.first = false; a.since = 0; a.stick.state = Swing::RESTS;
            made(w, a.how, int(s.when), 0.7f);
            if (a.loose = a.roll || press > 0.02f; a.loose) { // (the finger leans on it)
                const float hertz = (a.roll ? 4 : 2.2f) + 3 * press;
                a.pull = 39.478f * hertz * hertz * LEANS;
                w.bodies->springs(a.stick.body, hertz, 0.02f, a.stick.to + LEANS - a.stick.zero);
            }
            else { a.pull = 0; taken(w, a); }
            bounces(w, a, s);
        }
        return false;
    }
    void step(World& w) override {
        if (w.now % 16 == 0 || b.c.was < -1e8) reaches(w, DRUMHEAD, -1, 60);
        const World::Rim r = turns_(w);
        gone = worn(w);
        const float press = w.dial(D::PRESS) * 0.01f;
        for (float& a : b.ago) a = std::min(9.f, a + w.dt);
        for (Arm& a : b.arm) {
            a.since = std::min(9.f, a.since + w.dt);
            const bool flew = a.stick.flies();
            a.stick.step(w);
            if (flew && !a.stick.flies()) { a.first = false; taken(w, a); } // (there was nothing)
            if (a.loose && a.since > (a.roll ? 0.075f : 0.1f + 0.3f * press)) taken(w, a);
        }
        if (const auto& j=w.reflex(); j.tick && j.strength>.38f && w.running && j.strokes<=2)
            comes(w,{0x40000000L+b.live++,0,.8f*j.shock,j.strokes-1,j.strokes==1,false},0);
        notes(w, r, [&](const Event& e, int) { if (e.key < 36) b.lever = e.at + double(e.len); });
        const double pace = (r.to - r.from) / double(w.dt);
        if (w.running && pace > 1e-3 && !w.reflex().waits()) {
            Stroke next[2];
            strokes(w, r, pace, [&](const Stroke& q) { Stroke& o = next[q.hand]; if (uint32_t(q.n) != b.arm[q.hand].stick.stroke && (o.n < 0 || q.at < o.at)) o = q; });
            for (const Stroke& q : next) if (q.n >= 0) comes(w, q, std::max(0., (q.at - r.from) / pace));
        }
        // the lever: for as long as its key is held, or in the last bar of every so many
        const int every = int(w.dial(D::LEVER) + 0.5f), bar = int(std::floor((r.to + pins::EDGE) / 16));
        const bool off = w.running && (b.lever > r.to || (every > 0 && r.to >= 0 && bar % every == every - 1));
        if (off != b.off) { b.off = off; iron.click(w, 0.8f, 0.75f, 0); }
        if (w.now % 16 == 0) { float to = 0; Vec wires; if (w.offers(WIRES, -1, { w.me().x, w.me().y, 0 }, 70, wires, to) >= 0) b.wires = w.me().local(wires); else b.wires = {}; }
        if (off && b.c.slot >= 0) w.hold(b.c.slot, WIRES, 0);
    }
    int tell(float* to) const override { Player::tell(to); to[8] = b.ago[0]; to[9] = b.ago[1]; to[10] = b.off ? 1 : 0; return 11; }
    int more(uint8_t* to, int) const override { uint8_t* p = to; for (int i = 0; i < 2; ++i) { p = put(p, b.at[i]); p = put(p, b.how[i]); } p = put(p, b.c.here); p = put(p, b.wires); return int(p - to); }
};

} // namespace tabletop
} // namespace s88
