// A row of mallets on a drum of pins (ui/table/things/mallets). In C++ and not in SPL because where its drum is comes from another
// wheel within the same sixteen samples, and what it hits is another thing: it asks that one where its note is (World::spot).
//
//   the drum    is the music box's (Comb.h): a pin's place round it is when, and how near the middle is which mallet
//   a mallet    has a note of the song's scale, looks for the place of it on whatever stands before it, and hits that. What has no
//               notes is hit where the mallet hangs. A pin that comes soon after another finds the arm not yet all the way up
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Mallets : public Thing {
    using D = dials::mallets;
    static constexpr int MOST = 8;
    static constexpr float OVER = 5.5f; // (its rail over what it hits: look.js)
    struct Body { machine::Works works; float swing[MOST] = {}, x[MOST] = {}, y[MOST] = {}; } b;
    machine::Clatter iron;

    static float note(const World& w, int k) { return w.degree(int(w.dial(D::DEGREE)) - 1 + k, int(w.dial(D::OCTAVE))); }
    int many(const World& w) const { return int(w.dial(D::TEETH)); }
    // where mallet k comes down: over its own place, or on its note if that is no farther than its arm turns
    Vec place(const World& w, int k) const {
        const Vec own = machine::before(w.me(), w.dial(D::REACH), (float(k) - float(many(w) - 1) / 2) * 2.6f, 1);
        Vec at = own;
        if (!w.spot(int(note(w, k) + 0.5f), own, at)) return own;
        const float dx = at.x - own.x, dy = at.y - own.y;
        return dx * dx + dy * dy < 34 * 34 ? Vec { at.x, at.y, 1 } : own;
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 1.2f); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void step(World& w) override {
        iron.step(w);
        b.works.shaft.step(w);
        const float dt = float(w.span / w.sr);
        for (float& v : b.swing) { v *= 1 - std::min(1.f, dt * 7); World::settle(v); }
        const int n = many(w);
        if ((w.now & 255) == 0) { // (for the picture)
            for (int k = 0; k < n; ++k) { const Vec p = w.me().local(place(w, k)); b.x[k] = p.x; b.y[k] = p.y; }
            const Vec mid = place(w, n / 2);
            b.works.looks(w, mid, machine::Works::joint(w, mid, OVER));
        }
        if (w.dial(D::HAMMER) <= 0) return;
        const float worn = w.dial(D::WORN) * 0.01f;
        const int with = int(w.dial(D::HEADS));
        static constexpr float GRAMS[5] = { 9, 11, 10, 16, 20 }, WIDE[5] = { 2.4f, 1.8f, 1.6f, 1.4f, 1.2f };
        pins::pass(w, pins::gearOf(w.dial(D::GEAR)), worn, [&](const pins::Passed& q) {
            const int k = std::clamp(int(q.high * float(n) - 0.005f), 0, n - 1);
            const bool beat = std::fabs(std::fmod(q.step, 4.f)) < 0.3f;
            const float how = (beat ? 1.f : 0.84f) * q.lift * (1 + (0.14f + 0.1f * worn) * q.own(1) + 0.05f * (World::some(q.n) * 2 - 1));
            b.swing[k] = 1;
            Blow o;
            o.at = place(w, k);
            const Vec p = w.me().local(o.at); b.x[k] = p.x; b.y[k] = p.y;
            // (no two strokes land quite alike)
            o.at.x += 0.5f * (World::some(q.n + 1) - 0.5f); o.at.y += 0.35f * (World::some(q.n + 2) - 0.5f);
            o.grams = GRAMS[with]; o.wide = WIDE[with]; o.with = with; o.speed = w.dial(D::FORCE) * how; o.n = q.n; o.when = float(q.at); o.high = machine::Works::joint(w, o.at, OVER);
            w.hit(int(note(w, k) + 0.5f), std::clamp(o.speed / 420, 0.05f, 1.f), float(q.at));
            w.blow(o);
            iron.click(w, 0.10f + 0.10f * how, 0.72f, q.at);
        });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.shaft.still() && iron.quiet(); }
    // the rim, and how fast; how high what they hit stands; then for each mallet, in one number: how far it is still down 0..63, and where it lands, out and aside
    int tell(float* to) const override {
        b.works.shaft.tell(to); to[2] = b.works.roof;
        for (int k = 0; k < MOST; ++k) to[3 + k] = float(int(std::clamp(b.swing[k], 0.f, 1.f) * 63) | int(std::clamp(b.x[k], 0.f, 127.f) * 2) << 6 | int(std::clamp(b.y[k] + 64, 0.f, 127.f) * 2) << 14);
        return 11;
    }
};

} // namespace tabletop
} // namespace s88
