// A row of mallets on a drum of pins (ui/table/things/mallets). In C++ and not in SPL because where its drum is comes from another
// wheel within the same sixteen samples, and what it hits is another thing: it asks that one where its note is (World::spot).
//
//   the drum    is the music box's (Comb.h): a pin's place round it is when, and how near the middle is which mallet
//   a mallet    has a note of the song's scale, looks for the place of it on whatever stands before it, and hits that. What has no
//               notes is hit where the mallet hangs. A pin that comes soon after another finds the arm not yet all the way up
#pragma once
#include "Swing.h"

namespace s88 {
namespace tabletop {

class Mallets : public Thing {
    using D = dials::mallets;
    static constexpr int MOST = 8;
    static constexpr float OVER = 5.5f; // (its rail over what it hits: look.js)
    struct Due { float when = 0, speed = 0; int note = -1; uint32_t n = 0; bool on = false; }; // where the rim is then; the note it was found by
    static constexpr int WAIT = 3;
    static constexpr float UP = 0.45f, SOON = 0.25f; // how far one is lifted; and how long before, in seconds, it is known which pin comes
    static constexpr float GRAMS[5] = { 9, 11, 10, 16, 20 }, WIDE[5] = { 2.4f, 1.8f, 1.6f, 1.4f, 1.2f };
    struct Body { machine::Works works; Swing arm[MOST]; Due due[MOST][WAIT]; int note[MOST] = {}; double seen = 0; bool fresh = true; int many = 0, with = 0, slot = -1; } b;
    float glance=0;
    machine::Clatter iron;

    static float note(const World& w, int k) { return w.degree(int(w.dial(D::DEGREE)) - 1 + k, int(w.dial(D::OCTAVE))); }
    int many(const World& w) const { return int(w.dial(D::TEETH)); }
    // where mallet k comes down: over its own place, or on its note if that is no farther than its arm turns
    Vec place(const World& w, int k, bool* found = nullptr) const {
        const Vec own = machine::before(w.me(), w.dial(D::REACH), (float(k) - float(many(w) - 1) / 2) * 2.6f, 1);
        Vec at = own;
        if (!w.spot(int(note(w, k) + 0.5f), own, at)) return own;
        const float dx = at.x - own.x, dy = at.y - own.y;
        const bool near = dx * dx + dy * dy < 34 * 34;
        if (found) *found = near;
        return near ? Vec { at.x, at.y, 1 } : own;
    }

public:
    int playing() const override { return b.slot; }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 1.2f); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.works.seam(); b.slot=-1; b.fresh = true; for (Swing& q : b.arm) q = {}; for (auto& l : b.due) for (Due& q : l) q = {}; }
    Swing::Aim aim(const World& w, int k, Vec at) const { return Swing::down(w, machine::before(w.me(), 4, (float(k) - float(b.many - 1) / 2) * 2.6f, OVER), at, machine::Works::joint(w, at, OVER), WIDE[b.with] * 0.5f, UP); }
    void builds(World& w) override {
        b.many = many(w); b.with = int(w.dial(D::HEADS));
        for (int k = 0; k < b.many; ++k) b.arm[k].rests(w, w.me().kind->form[b.with], GRAMS[b.with], aim(w, k, place(w, k)));
    }
    bool met(World& w, const Strike& s) override {
        for (int k = 0; k < b.many; ++k) if (s.body == b.arm[k].body && !s.rub) {
            if (b.arm[k].flies() && s.slot>=0) b.slot=s.slot;
            if (b.arm[k].flies() && b.note[k] >= 0) w.hit(b.note[k], std::clamp(s.speed / 420, 0.05f, 1.f), s.when);
            b.arm[k].met(w, s);
        }
        return false;
    }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::WORN) * 0.01f); }
    void step(World& w) override {
        glance=w.reflex().look;
        iron.step(w);
        b.works.shaft.step(w);
        const World::Rim real = w.rim[w.self];
        w.rim[w.self] = b.works.slips(w); b.works.shaft.at = w.rim[w.self].to;
        strikes(w);
        w.rim[w.self] = real;
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.10f * how, 0.8f); });
    }
    void strikes(World& w) {
        if (b.with != int(w.dial(D::HEADS)) || b.many != many(w)) { w.bodies->gather(w.self); for (Swing& q : b.arm) q = {}; builds(w); }
        for (int k = 0; k < b.many; ++k) b.arm[k].step(w);
        World::Rim& rim = w.rim[w.self];
        const World::Rim r = rim;
        const double pace = (r.to - r.from) / double(w.dt), gear = double(pins::gearOf(w.dial(D::GEAR)));
        if (w.dial(D::HAMMER) <= 0 || !(pace > 1e-3)) { b.seen = r.to; b.fresh = false; for (auto& l : b.due) for (Due& q : l) q.on = false; return; }
        // which pins come next: the drum is looked at a little ahead of where it is
        const double soon = std::min(double(SOON) * pace, 0.8 * double(w.me().steps()) / gear - (r.to - r.from));
        if (b.fresh || b.seen < r.from - 1e-6 || b.seen > r.to + 2 * soon + 1) b.seen = r.from;
        b.fresh = false;
        const float worn = w.dial(D::WORN) * 0.01f;
        const double from = b.seen, to = r.to + soon;
        if (to > from) {
            rim.from = from; rim.to = to;
            pins::pass(w, gear, worn, [&](const pins::Passed& q) {
                const int k = std::clamp(int(q.high * float(b.many) - 0.005f), 0, b.many - 1);
                const bool beat = std::fabs(std::fmod(q.step, 4.f)) < 0.3f;
                const float how = (beat ? 1.f : 0.84f) * q.lift * (1 + (0.14f + 0.1f * worn) * q.own(1) + 0.05f * (World::some(q.n) * 2 - 1));
                for (Due& d : b.due[k]) if (!d.on) { d = { float(from + q.when * (to - from) - r.from), w.dial(D::FORCE) * how, 0, q.n, true }; break; }
            });
            rim = r;
            b.seen = to;
        }
        for (int k = 0; k < b.many; ++k) {
            Due* next = nullptr;
            for (Due& d : b.due[k]) if (d.on && (!next || d.when < next->when)) next = &d;
            if (next) {
                bool found = false;
                const bool was = b.arm[k].flies();
                b.arm[k].comes(w, next->n, double(next->when) / pace, next->speed*w.reflex().push(), [&] {
                    const float away=w.reflex().aim;
                    const int reach=std::clamp(k+(away>.4f?1:away<-.4f?-1:0),0,b.many-1);
                    Vec at = place(w, reach, &found);
                    b.note[k] = found ? int(note(w, reach) + 0.5f) : -1;
                    // (no two strokes land quite alike)
                    at.x += 0.5f * (World::some(next->n + 1) - 0.5f); at.y += 0.35f * (World::some(next->n + 2) - 0.5f);
                    return aim(w, k, at);
                });
                if (b.arm[k].stroke == next->n) {
                    if (!was) { w.bodies->hits(b.arm[k].body, { true, 0, WIDE[b.with], 0, b.with, next->n }); iron.click(w, 0.10f + 0.10f * next->speed / std::max(1.f, w.dial(D::FORCE)), 0.72f); } // (the pin lets go of it)
                    next->on = false;
                }
            }
            for (Due& d : b.due[k]) d.when -= float(r.to - r.from);
        }
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    // the rim, and how fast; and for each mallet where its joint is, over the table. The mallets themselves are bodies
    int tell(float* to) const override { to[11]=glance; b.works.shaft.tell(to); for (int k = 0; k < MOST; ++k) to[2 + k] = k < b.many ? b.arm[k].at.z : 0; return 2 + MOST; }
};

} // namespace tabletop
} // namespace s88
