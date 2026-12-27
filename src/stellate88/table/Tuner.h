// A clockwork that tunes (ui/table/things/tuner). In C++ and not in SPL because it reaches into another thing. It puts its wrench on a
// pin, turns it, plucks the string to hear, and is satisfied one turn too late. It has no ear, only a cam.
// The pins are the instrument's own (World::pins): it goes along them one by one. Where there are none it turns the air at even places.
#pragma once
#include "Machine.h"

namespace s88 {
namespace tabletop {

class Tuner : public Thing {
    using D = dials::tuner;
    static constexpr float RAIL = 26, OVER = 6, ARM = 8; // (ARM: how much farther out or in than it is set its beam will go for a pin)
    static constexpr int MOST = 96;
    struct Body { machine::Works works; float along = 0, out = 0; } b;
    machine::Clatter iron;
    machine::Looks looks;
    float next = 0, angle = 0; // (for the picture)
    struct Row { Pin pin[MOST]; Vec at[MOST]; int many = 0; } row; // the pins under its rail, from one end to the other, and where they are for it
    void look(const World& w) {
        const Put& p = w.me();
        const float out = w.dial(D::REACH);
        Pin all[MOST];
        const int n = w.pins(machine::before(p, out, 0, 1), RAIL / 2 + 3, all, MOST);
        row.many = 0;
        for (int i = 0; i < n; ++i) {
            const Vec q = p.local(all[i].at);
            if (std::fabs(q.y) > RAIL / 2 || std::fabs(q.x - out) > ARM) continue;
            int k = row.many++;
            for (; k > 0 && row.at[k - 1].y > q.y; --k) { row.at[k] = row.at[k - 1]; row.pin[k] = row.pin[k - 1]; }
            row.at[k] = { q.x, q.y, all[i].at.z }; row.pin[k] = all[i];
        }
    }
    // it goes back and forth over its row, so many strokes to a string. pin: which that is, or -1
    Vec place(const World& w, int n, int& pin) const {
        const int many = row.many > 1 ? row.many : int(RAIL / 1.318f) + 1, k = (std::max(0, n) / int(w.dial(D::EACH))) % (2 * many - 2), i = k < many ? k : 2 * many - 2 - k;
        pin = row.many > 1 ? i : -1;
        return pin >= 0 ? row.at[i] : Vec { w.dial(D::REACH), (float(i) - float(many - 1) / 2) * 1.318f, 1 };
    }
    // how far round it has gone before stroke n, in quarters, and how much that one is: never quite the same
    static float round(const World& w, int n) { return w.dial(D::TWIST) * (float(n % 4096) + 0.2f * w.dice(uint32_t(n) * 17u)); }
    static float twist(const World& w, int n) { return round(w, n + 1) - round(w, n); }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { iron.provision(rate, 0.8f); }
    void reset() override { iron.reset(); }
    void begin(World& w) override { b = Body(); look(w); int pin; const Vec at = place(w, 0, pin); b.along = at.y; b.out = at.x; }
    void seam(World&) override { b.works.seam(); }
    void turned(World&, float rev) override { b.works.turned(rev); }
    float turns() const override { return b.works.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.works.drive(w, from, to); }
    void knocked(World& w, float how) override { b.works.jarred(w, how, w.dial(D::LOOSE) * 0.01f); b.works.knocked(how, w.dial(D::WAITS) > 0, 0.3f); }
    void step(World& w) override {
        iron.step(w);
        const float whole = b.works.whole;
        next = twist(w, b.works.strokes); angle = std::fmod(round(w, b.works.strokes) * 0.25f, 1.f);
        if (looks.now(w, 256)) { look(w); const Vec at = machine::before(w.me(), b.out, b.along, 1); b.works.looks(w, at, machine::Works::joint(w, at, OVER)); if (row.many > 1) b.works.roof = row.at[0].z; }
        if (b.works.left < 0 || whole - b.works.left > std::min(0.25f, whole * 0.25f)) { // (once its wrench is off the last one)
            int pin; const Vec to = place(w, b.works.strokes, pin);
            const float k = std::min(1.f, w.dt * std::max(9.f, whole > 0 ? 24 / whole : 0.f));
            b.along += (to.y - b.along) * k; b.out += (to.x - b.out) * k;
        }
        b.works.step(w, machine::every(2, w.dial(D::EVERY), w.dial(D::THREES)), 0, w.dial(D::LOOSE) * 0.01f, w.dial(D::WAITS) > 0, [&](int n, int at) {
            Blow o;
            int pin;
            look(w);
            const Vec to = place(w, n, pin);
            o.at = machine::before(w.me(), to.x, to.y, 1);
            if (pin >= 0) { o.key = row.pin[pin].key; o.string = row.pin[pin].string; }
            o.high = machine::Works::joint(w, o.at, OVER);
            o.with = WRENCH; o.twist = twist(w, n); o.grams = 90; o.speed = 30;
            o.n = uint32_t(n) * 6151u + w.seed; o.when = float(at);
            w.blow(o);
            iron.click(w, 0.16f, 0.85f, at); iron.click(w, 0.10f, 0.95f, at + int(0.06 * w.sr));
        });
        b.works.runsDown(w, [&](float how) { iron.click(w, 0.12f * how, 0.8f); });
    }
    void play(World& w, const Sound&, Sound& out, int n) override { iron.play(w, out, n, w.dial(D::NOISE) * 0.01f); }
    bool quiet() const override { return b.works.still() && iron.quiet(); }
    int tell(float* to) const override { b.works.tell(to); to[7] = b.along; to[8] = angle; to[9] = next; to[10] = b.out; return 11; } // and where on its rail it is; how far round its wrench stands, in turns; how far it will turn, in quarters; how far out its beam is
};

} // namespace tabletop
} // namespace s88
