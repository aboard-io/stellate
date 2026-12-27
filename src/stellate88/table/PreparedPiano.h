// The prepared piano (ui/table/things/piano). In C++ and not in SPL because each of its hundred and thirty strings is kept
// moving partial by partial, and a hammer, a hand and a bolt are solved against them inside the same sample. That is
// src/stellate88/PreparedStrings.h, and why it is as it is stands there. Here is where it stands on the table: which key
// lies where, what a ball does that falls on it, and what its picture is told.
#pragma once
#include "World.h"
#include "../PreparedStrings.h"

namespace s88 {
namespace tabletop {

class PreparedPiano : public Thing {
    using D = dials::piano;
    static constexpr int LOW = prepared::LOW, KEYS = prepared::KEYS;
    static_assert(MOST_LAID == prepared::MOST_OBJECTS && MOST_MORE >= KEYS + MOST_LAID);
    prepared::Strings s;
    struct Body { float wet = 0; } b;

public:
    // where its strings lie, in cm from its middle: x along them from the keys, y across from the bass (look.js has the same)
    static constexpr float HEAD = -33, APART = 1.37f, OVER = 21.4f;
    static float length(float key) { return 15 + 69 * s88m::pow(std::clamp((LOW + KEYS - 1 - key) / float(KEYS - 1), 0.f, 1.f), 1.25f); }

    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override { s.provision(sr); }
    void reset() override { s.reset(); }
    void begin(World&) override { b = {}; }
    void seam(World&) override {}

    void step(World& w) override {
        s.step();
        b.wet *= 1 - w.dt / 20;
        World::settle(b.wet);
        prepared::Laid list[MOST_LAID];
        const Put& p = w.me();
        const bool mine = w.chosen == w.self; // (the track's notes and pedals are its own)
        for (int i = 0; i < p.laid; ++i) list[i] = { p.lies[i].what, p.lies[i].key, p.lies[i].at };
        s.lay(list, p.laid);
        s.action(std::clamp(w.dial(D::HAMMER) * 0.01f - 0.4f * b.wet, 0.f, 1.f), std::max(w.dial(D::SOFT) * 0.01f, mine ? w.soft : 0.f));
        const uint32_t none[4] = {};
        s.keys(mine ? w.down : none, std::max(w.dial(D::PEDAL) * 0.01f, mine ? w.pedal : 0.f));
    }
    void key(World& w, int note, float how) override { if (!w.silent) s.strike(note, how); }
    void hand(World&, Touch what, int note, float at, float how) override { if (what == PLUCK) s.pluck(note, at, how); else s.finger(0, note, at, how); }

    void knocked(World& w, float how) override { if (!w.silent && how > 0.02f) s.shake(how); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams / 40); }
    // what falls on it falls on its strings, if it falls there
    bool meets(World& w, Loose& q) override {
        const Vec p = w.me().local(q.at);
        const float key = 60 + p.y / APART, at = (p.x - HEAD) / length(key);
        if (!w.silent && q.v.z < -25 && at > 0.02f && at < 0.98f && key > LOW - 0.5f && key < LOW + KEYS - 0.5f) s.drop(int(key + 0.5f), at, q.grams, -q.v.z * 0.01f);
        return false;
    }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        float hears[STEP] = {}, loud = w.dial(D::LOUD);
        for (int i = 0; i < n; ++i) hears[i] = 0.5f * (in.l[0][i] + in.r[0][i]);
        s.play(out.l[0], out.r[0], n, hears);
        for (int i = 0; i < n; ++i) { out.l[0][i] *= loud; out.r[0][i] *= loud; }
    }
    bool quiet() const override { return s.quiet(); }
    int tell(float* to) const override { to[0] = float(s.sounding()); return 1; }
    // a key: how far its strings swing, 0..63, 64 if it is down, 128 if its damper is up. Then what lies there: how high it is, half millimetres
    int more(uint8_t* to, int most) const override {
        if (most < KEYS + MOST_LAID) return 0;
        for (int i = 0; i < KEYS; ++i) to[i] = uint8_t(int(s.level(LOW + i) * 63) | (s.down(LOW + i) ? 64 : 0) | (s.lifted(LOW + i) > 0.5f ? 128 : 0));
        for (int i = 0; i < MOST_LAID; ++i) to[KEYS + i] = uint8_t(std::clamp(s.height(i) * 20, 0.f, 255.f));
        return KEYS + MOST_LAID;
    }
};

} // namespace tabletop
} // namespace s88
