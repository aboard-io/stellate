// A clockwork that tunes (ui/table/things/tuner). In C++ and not in SPL because it reaches into another thing. It puts its wrench on a
// pin, turns it, plucks the string to hear, and is satisfied one turn too late. It has no ear, only a cam.
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Tuner : public Thing {
    using D = dials::tuner;
    static constexpr float RAIL = 26, OVER = 6;
    struct Body { machine::Works works; float along = 0; } b;
    machine::Clatter iron;
    // it goes back and forth over its row, so many strokes to a string
    static float along(const World& w, int n) {
        const int each = int(w.dial(D::EACH)), row = int(RAIL / 1.318f) + 1, k = (n / each) % (2 * row - 2);
        return (float(k < row ? k : 2 * row - 2 - k) - float(row - 1) / 2) * 1.318f;
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 0.8f); }
    void reset() override { iron.reset(); }
    void begin(World& w) override { b = Body(); b.along = along(w, 0); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.knocked(how, w.dial(D::WAITS) > 0, 0.3f); }
    void step(World& w) override {
        iron.step(w);
        b.along += (along(w, b.works.strokes) - b.along) * std::min(1.f, w.dt * 9);
        if ((w.now & 255) == 0) { const Vec at = machine::before(w.me(), w.dial(D::REACH), b.along, 1); b.works.looks(w, at, machine::Works::joint(w, at, OVER)); }
        b.works.step(w, machine::every(2, w.dial(D::EVERY), w.dial(D::THREES)), 0, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) {
            Blow o;
            o.at = machine::before(w.me(), w.dial(D::REACH), along(w, n), 1);
            o.high = machine::Works::joint(w, o.at, OVER);
            o.with = WRENCH; o.twist = w.dial(D::TWIST) * (0.8f + 0.4f * w.dice(uint32_t(n) * 17u)); o.grams = 90; o.speed = 30;
            o.n = uint32_t(n) * 6151u + w.seed; o.when = float(at);
            w.blow(o);
            iron.click(w, 0.16f, 0.85f, at); iron.click(w, 0.10f, 0.95f, at + int(0.06 * w.sr));
        });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.along; to[8] = std::fmod(float(b.works.strokes % 1024) * 0.37f, 1.f); return 9; } // and where on its rail it is; how far round its wrench stands
};

} // namespace tabletop
} // namespace s88
