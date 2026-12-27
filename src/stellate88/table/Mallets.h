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
    struct Body { machine::Works works; float swing[MOST] = {}, x[MOST] = {}, y[MOST] = {}, z[MOST] = {}; } b;
    machine::Clatter iron;
    machine::Looks looks;
    float rail = 0, rails[MOST] = {}; // (for the picture: how high it is, for all of them to pass over what lies between)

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
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 1.2f); }
    void reset() override { iron.reset(); }
    void begin(World&) override { b = Body(); }
    void seam(World&) override { b.works.seam(); }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::WORN) * 0.01f); }
    void step(World& w) override {
        iron.step(w);
        b.works.shaft.step(w);
        const World::Rim real = w.rim[w.self];
        w.rim[w.self] = b.works.slips(w); b.works.shaft.at = w.rim[w.self].to;
        strikes(w);
        w.rim[w.self] = real;
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.10f * how, 0.8f); });
    }
    void strikes(World& w) {
        const float dt = float(w.span / w.sr);
        for (float& v : b.swing) { v *= 1 - std::min(1.f, dt * 7); World::settle(v); }
        const int n = many(w);
        if (const bool all = looks.missed; looks.now(w, 256)) { // (for the picture, one after the other: each lands as high as what is under it)
            const int one = int((w.now >> 8) % n);
            for (int k = all ? 0 : one; k <= (all ? n - 1 : one); ++k) {
                const Vec at = place(w, k), p = w.me().local(at);
                Blow o; o.at = { at.x, at.y, 0 }; o.high = machine::Works::joint(w, at, OVER);
                const Met m = w.meet(o);
                b.x[k] = p.x; b.y[k] = p.y; b.z[k] = m.on ? m.at.z : 0;
                rails[k] = machine::Works::clears(w, machine::before(w.me(), 4, (float(k) - float(n - 1) / 2) * 2.6f, 0), { at.x, at.y, 0 }, b.z[k], 1.6f, OVER);
            }
            b.works.roof = *std::max_element(b.z, b.z + n);
            rail = *std::max_element(rails, rails + n);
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
            bool found = false;
            o.at = place(w, k, &found);
            const Vec p = w.me().local(o.at); b.x[k] = p.x; b.y[k] = p.y;
            // (no two strokes land quite alike)
            o.at.x += 0.5f * (World::some(q.n + 1) - 0.5f); o.at.y += 0.35f * (World::some(q.n + 2) - 0.5f);
            o.grams = GRAMS[with]; o.wide = WIDE[with]; o.with = with; o.speed = w.dial(D::FORCE) * how; o.n = q.n; o.when = float(q.at); o.high = machine::Works::joint(w, o.at, OVER);
            if (found) w.hit(int(note(w, k) + 0.5f), std::clamp(o.speed / 420, 0.05f, 1.f), float(q.at));
            w.blow(o);
            iron.click(w, 0.10f + 0.10f * how, 0.72f, q.at);
        });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    // how much lower than the highest of them one lands, in three bits: cm (look.js has them too)
    static constexpr float LOWER[8] = { 0, 0.5f, 1, 1.75f, 3, 5, 9, 16 };
    // the rim, and how fast; in one number how high the highest of what they hit stands, and their rail; then for each mallet, in one number: how far it is still down 0..63, and where it
    // lands, out and aside; and all their heights in one more
    int tell(float* to) const override {
        b.works.shaft.tell(to); to[2] = float(int(std::clamp(b.works.roof, 0.f, 127.f) * 32) + 4096 * int(std::clamp(rail, 0.f, 500.f) * 4));
        for (int k = 0; k < MOST; ++k) to[3 + k] = float(int(std::clamp(b.swing[k], 0.f, 1.f) * 63) | int(std::clamp(b.x[k], 0.f, 127.f) * 2) << 6 | int(std::clamp(b.y[k] + 64, 0.f, 127.f) * 2) << 14);
        int low = 0;
        for (int k = 0; k < MOST; ++k) { int i = 0; while (i < 7 && b.works.roof - b.z[k] > (LOWER[i] + LOWER[i + 1]) / 2) ++i; low |= i << (3 * k); }
        to[3 + MOST] = float(low);
        return 4 + MOST;
    }
};

} // namespace tabletop
} // namespace s88
