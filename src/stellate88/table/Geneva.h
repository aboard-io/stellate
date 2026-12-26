// The Geneva wheel (ui/table/things/geneva). In C++ and not in SPL because where it is comes from another wheel within the same sixteen
// samples, and the bars it brings under its hammer are the engine's measured ones (Played.h).
//
//   the crank  goes round with the gear. Once in a turn, or twice, its pin enters a slot of the star and takes it a sixth further. The
//              star starts and stops at rest, and between two steps the crank's own round shoulder holds it still. That is all a Geneva
//              wheel is: something that always turns makes something that waits, and then goes on
//   the cage   on the star's shaft has six bars, each cut to a note of its own. So one round of pegs plays the first note, then the
//              second, and after six steps the first again
//   the hammer is lifted by the pegs of the gear, as the peg wheel's is, and falls on whatever bar is on top. If the cage is on its way
//              it falls on a bar's edge, which is dull
#pragma once
#include "Board.h"
#include "Pins.h"
#include "Played.h"

namespace s88 {
namespace tabletop {

class Geneva : public Thing {
    using D = dials::geneva;
    static constexpr int BARS = 6;
    static constexpr double EARLY = 0.075; // of a turn: so much before the first peg's place the star has gone half its way
    struct Body { pins::Shaft shaft; float hit = 0, shake = 0, wet = 0, side = 0, face = 0; int blows = 0, at = 0, last = 0; bool fresh = true; } b;
    struct Due { int at = -1, bar = 0; float force = 0, off = 0; uint32_t n = 0; } due[8];
    Played bars;
    Board frame;
    float loud = 0, thud = 0, clack = 0;
    int lasted = STEP;
    bool sounding = false;
    double sr = 48000;

    // where the cage stands after so many turns of the gear, in bars: 0.5 when the first is flat on top
    static double cage(double turns, double pins) {
        const double u = (turns + EARLY) * pins, i = std::floor(u + 0.5), a = (u - i) * 6.283185307 / pins, third = 1.0471975512;
        if (a <= -third) return i - 0.5;
        if (a >= third) return i + 0.5;
        const double s = std::sin(a) * 0.5, c = 1 - std::cos(a) * 0.5;
        return i + std::atan2(s, c) / third;
    }
    static float noteOf(const World& w, int bar) { return w.degree(int(w.dial(D::ONE + bar)) - 1, int(w.dial(D::OCTAVE))); }
    void fall(World& w, int at, float force, uint32_t n) {
        const int bar = ((b.at % BARS) + BARS) % BARS;
        const float off = b.face; // (-0.5..0.5: how far that bar is from lying flat)
        if (std::fabs(off) > 0.3f) force *= 0.45f; // (between two of them)
        b.hit = std::max(b.hit, force); b.last = bar; ++b.blows;
        w.hit(int(noteOf(w, bar) + 0.5f), force, float(at));
        if (!w.unheard(at)) for (Due& q : due) if (q.at < 0) { q = { at, bar, force, off, n }; return; }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double rate) override { sr = rate; bars.prepare(rate, BARS * 2); frame.prepare(rate, 128, 1.10, 22, 700); reset(); }
    void reset() override { bars.rest(); frame.rest(); for (Due& q : due) q = {}; loud = thud = clack = 0; lasted = STEP; sounding = false; }
    void begin(World&) override { b = Body(); }
    void seam(World&) override {}
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }
    void step(World& w) override {
        for (Due& q : due) if (q.at >= 0) q.at = std::max(0, q.at - lasted);
        lasted = w.span;
        const float dt = float(w.span / w.sr);
        b.shaft.step(w);
        b.hit *= 1 - std::min(1.f, dt * 8); World::settle(b.hit);
        b.shake *= 1 - std::min(1.f, dt * 8); World::settle(b.shake);
        b.wet *= 1 - dt * 0.04f; World::settle(b.wet);
        const double c = cage(b.shaft.at / double(w.me().steps()), double(w.dial(D::PINS))), i = std::floor(c);
        const int now = int(int64_t(i) % (BARS * 1000));
        const float face = float(c - i) - 0.5f;
        // (the slot's end meets the pin as the star comes to rest: a small knock of the frame's own wood)
        if (!b.fresh && std::fabs(b.face) > 0.02f && std::fabs(face) <= 0.02f && !w.unheard(0)) clack = 1;
        b.at = now; b.face = face; b.fresh = false;
        if (w.dial(D::HAMMER) > 0) pins::pass(w, 1, 0, [&](const pins::Passed& q) {
            b.side = q.own(2);
            fall(w, q.at, std::clamp(q.high * q.lift * (1 + 0.16f * q.own(1) + 0.10f * (World::some(q.n) * 2 - 1)), 0.03f, 1.f), q.n);
        });
    }
    void knocked(World& w, float how) override { b.shake = std::min(1.f, b.shake + how); if (how > 0.3f && w.dial(D::HAMMER) > 0) fall(w, 0, how * 0.6f, uint32_t(w.now) * 31u + uint32_t(w.self)); }
    void wetted(World&, float grams) override { b.wet = std::min(1.f, b.wet + grams * 0.02f); }

    void play(World& w, const Sound&, Sound& out, int n) override {
        if (w.into == 0) bars.block();
        const kind::Model* const MADE[3] = { &kind::STRUCK_MARIMBA, &kind::STRUCK_VIBES, &kind::STRUCK_GLOCK };
        static constexpr float LOUD[3] = { 0.9f, 0.8f, 0.8f }, SOFT[3] = { 0, -0.08f, -0.2f };
        const int made = std::clamp(int(w.dial(D::MADE)), 0, 2);
        const float level = w.dial(D::LEVEL) * 0.01f, gain = level * level, knock = 60 * float(sr / 48000);
        float peak = 0;
        for (int x = 0; x < n; ++x) {
            for (Due& q : due) if (q.at >= 0 && q.at <= w.into + x) {
                Played::Blow how;
                const float edge = std::min(1.f, std::fabs(q.off) * 2.2f);
                how.hard = std::clamp(0.15f + 0.6f * w.dial(D::HARD) * 0.01f + SOFT[made] - 0.2f * edge, 0.f, 1.f); how.place = 0.5f + 0.45f * edge;
                how.ring = w.dial(D::RING) * (1 - (made ? 0.4f : 0.7f) * b.wet) * (1 - 0.5f * edge); how.set = 45; how.gain = LOUD[made]; how.loose = 2;
                bars.strike(*MADE[made], q.bar, noteOf(w, q.bar), 0.22f + 0.74f * q.force, how, q.n);
                thud += q.force * (0.5f + edge);
                q.at = -1;
            }
            float v = 0;
            bars.tick([&](int, float s) { v += s; });
            v += 0.10f * frame.tick((thud + 0.35f * clack) * knock);
            thud = clack = 0;
            v *= gain;
            peak = std::max(peak, std::fabs(v));
            out.l[0][x] = out.r[0][x] = v;
        }
        loud = std::max(peak, loud * (1 - 0.0008f * float(n)));
        if (w.into + n >= w.span) frame.still();
        sounding = !bars.still() || loud > 2e-6f;
        if (!sounding) frame.rest();
    }
    bool quiet() const override { for (const Due& q : due) if (q.at >= 0) return false; return !sounding && b.shaft.still(); }
    // where its rim is and how fast it goes by; the last blow, the shaking; to which side the hammer fell, and on which bar
    int tell(float* to) const override { b.shaft.tell(to); to[2] = b.hit; to[3] = b.shake; to[4] = b.side; to[5] = float(b.last); to[6] = b.wet; return 7; }
};

} // namespace tabletop
} // namespace s88
