// The clarinet (ui/table/things/clarinet). In C++ and not in SPL because it is the engine's own reed and pipe (Reed.cpp), given what has been
// done to it as lengths and openings (Deeds.h), and the water that stands in its holes is solved with it.
//
//   the pipe    stands on its bell in a glass jar. The water in the jar stands as high outside as in, and comes in at every open hole
//   a note      sounds as long as the pipe is down to its first open hole. While that hole is in the air the water does nothing. When it is
//               under, the pipe ends in water there; whoever blows hard enough pushes it down to the hole and out, in bubbles
//   the fingers eight of them on arms, one a hole. What is under the open hole is open, what is over it is shut
#pragma once
#include "Blown.h"
#include "Rung.h"

namespace s88 {
namespace tabletop {

class Clarinet : public Thing {
    using D = dials::clarinet;
    enum Takes { HOLE, MARBLE, RAG };
    enum Parts { WHOLE, NO_BELL, UPPER, MOUTHPIECE };
    static constexpr Rung::Shape SHAPE[8] = { { 310, 0.14f, 1, 1 }, { 610, 0.11f, 0.8f, 2 }, { 1180, 0.08f, 0.7f, 3 }, { 1730, 0.07f, 0.6f, 4 }, { 2460, 0.05f, 0.5f, 5 },
        { 3300, 0.04f, 0.4f, 6 }, { 4350, 0.03f, 0.3f, 7 }, { 5900, 0.02f, 0.2f, 8 } };
public:
    static constexpr int FINGERS = 8;
    static constexpr float LONG = 58.4f; // cm from the reed to the bell, look.js has the same
    // how many semitones over its lowest note the pipe is fingered for a note, and how high over the bell its first open hole is then
    static int fingering(int note) { int d = note - 50; while (d < 0) d += 12; while (d >= 19) d -= d >= 38 ? 12 : 19; return d; }
    static float hole(float semis) { return LONG * (1 - s88m::exp2(-semis / 12)); }
    static constexpr float AT[FINGERS] = { 2.5f, 4, 6, 7.5f, 9.5f, 11.5f, 14, 16.5f }; // the holes, by the note that opens them

private:
    struct Body {
        float level = -6;                 // the water, cm over the bell's end
        float in = 0;                     // how far over the open hole it stands inside
        float vent = 0, air = 0;
        float finger[FINGERS] = { 1, 1, 1, 1, 1, 1, 1, 1 };
        uint32_t bubbles = 0, blows = 0;
        float bubble = 1;
    } b;
    Blown horn;
    Deeds deeds;
    Rung wood;
    Fizz fizz;
    float shake[STEP] = {}, tone = 0, loud = 0, open = 0;
    int clock = 0, parts = 0;
    uint32_t heard = 0;

    void hit(World& w, float grams, float speed, float place, float soft, float when) {
        ++b.blows;
        if (!w.unheard(int(when))) wood.hit(Rung::force(grams, speed, 300), place, soft, when, b.blows * 7919u + w.seed);
    }
    void water(World& w) {
        b.level += std::clamp(w.dial(D::WATER) - b.level, -30 * w.dt, 30 * w.dt);
        const float down = parts == NO_BELL ? 11 : parts == UPPER ? 33 : parts == MOUTHPIECE ? 50 : 0; // (what is left is held where it was)
        const float over = b.level - std::max(down, hole(float(fingering(horn.note)))), push = 22 + 46 * horn.vel * std::max(0.3f, horn.breath);
        const float want = over <= 0 ? 0 : horn.on && horn.held ? std::max(0.f, over - push) : over;
        b.in += (want - b.in) * std::min(1.f, 9 * w.dt);
        b.vent *= 1 - std::min(1.f, 30 * w.dt);
        World::settle(b.vent); World::settle(b.in);
        deeds.stuck = over >= push;
        if (over > 0 && horn.on && horn.held && over < push) {
            b.air += (0.25f + 0.5f * horn.vel) * (1 - over / push) * w.dt;
            if (b.air > 0.012f + 0.02f * w.dice(b.bubbles * 3u + 1u)) { b.air = 0; ++b.bubbles; b.vent = 1; b.bubble = 0.4f + 1.1f * w.dice(b.bubbles * 5u + 2u); }
        }
        deeds.deep = std::max(0.f, b.level); deeds.shorter = b.in;
        deeds.shut = std::clamp(over / 0.8f, 0.f, 1.f) * (1 - 0.7f * b.vent);
    }
    void done(World& w) {
        const Put& p = w.me();
        deeds.keep = parts == NO_BELL ? 0.81f : parts == UPPER ? 0.44f : parts == MOUTHPIECE ? 0.15f : 1;
        deeds.spots = 0;
        for (int i = 0; i < p.laid; ++i) {
            const auto& q = p.lies[i];
            Deeds::Spot& s = deeds.spot[deeds.spots++];
            if (q.what == HOLE) s = Deeds::hole(q.at, q.key * 0.5f, 7.3f, 6);
            else if (q.what == RAG) s = Deeds::squeeze(q.at, q.key, 0.4f, std::min(0.45f, 0.06f + 0.03f * q.key));
            else s = Deeds::squeeze(q.at, q.key * 1.2f, 0.5f, std::min(0.4f, 0.02f * q.key)); // (marbles: the air goes round each)
        }
    }

public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::CLARINET;
        horn.op.type = OP_WIND; horn.op.wave = 8;
        horn.op.env = Env(24, 300, 100, 165);
        horn.op.cons = 55; horn.op.breath = 8; horn.z = 36 / 127.f;
        horn.deeds = &deeds; horn.provision(sr);
        deeds.shake = shake; deeds.clock = &clock;
        wood.provision(sr, SHAPE, 8);
    }
    void reset() override { horn.rest(); wood.rest(); fizz.rest(); std::fill_n(shake, STEP, 0.f); tone = loud = open = 0; heard = b.bubbles; }
    void begin(World& w) override { b = {}; b.level = w.dial(D::WATER); heard = 0; }
    void seam(World&) override {}
    void key(World& w, int note, float how) override { if (!w.silent) horn.key(w, note, how); }
    void step(World& w) override {
        parts = std::clamp(int(w.dial(D::PARTS) + 0.5f), 0, 3);
        horn.breath = w.dial(D::BREATH) * 0.01f; horn.lip = w.dial(D::LIPS) * 0.01f;
        horn.op.damp = w.dial(D::REED); horn.op.snap = w.dial(D::HUM);
        water(w); done(w);
        if (!w.silent) horn.step(w, w.chosen == w.self);
        const float f = horn.on && horn.held ? float(fingering(horn.note)) : -1;
        for (int i = 0; i < FINGERS; ++i) { const float to = f >= 0 && AT[i] > f + 0.5f ? 0.f : 1.f; b.finger[i] += (to - b.finger[i]) * std::min(1.f, 45 * w.dt); }
        wood.tuned(std::clamp(b.level / 20, 0.f, 2.f), 1 - 0.25f * std::clamp(b.level / 50, 0.f, 1.f));
        wood.step();
    }
    // ---- struck
    void hand(World& w, Touch what, int, float at, float how) override { if (what == HIT) hit(w, 120, 30 + 370 * how * how, 1 - at, 0.16f, 0); }
    bool struck(World& w, const Blow& q) override {
        if (q.with != WRENCH) hit(w, q.grams, q.speed, w.me().local(q.at).z / 90, Rung::softOf(q.with), q.when);
        return true;
    }
    void knocked(World& w, float how) override { if (!w.silent) hit(w, 30, 160 * how, 0, 0.7f, 0); }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD);
        if (heard != b.bubbles) { heard = b.bubbles; if (!w.silent) fizz.pop(b.bubble, horn.sr); }
        for (int i = 0; i < n; ++i) {
            const int at = std::min(STEP - 1, w.into + i);
            const float knock = wood.tick(at);
            shake[at] = 0.9f * wood.jolt; clock = at;
            const float y = horn.tick(0.5f * (in.l[0][i] + in.r[0][i]) * 2);
            tone += (std::fabs(y) - tone) * 0.0008f;
            const float z = 0.75f * y + 0.5f * knock + fizz.tick();
            loud = std::max(loud * 0.9997f, std::fabs(z));
            out.l[0][i] = out.r[0][i] = Blown::top(z * gain);
        }
        wood.settle();
        open = horn.on ? kind::reedOf(horn.st) : 1;
        if (!horn.on && loud < 1e-6f) loud = tone = 0;
    }
    bool quiet() const override { return !horn.on && wood.quiet() && fizz.quiet(); }
    int tell(float* to) const override {
        uint32_t shut = 0; for (int i = 0; i < FINGERS; ++i) shut |= uint32_t(b.finger[i] < 0.5f) << i; // (which fingers are down: bits)
        to[0] = float(shut); to[1] = std::clamp(open, 0.f, 2.f); to[2] = horn.on && horn.held ? 0.3f + 0.7f * horn.vel : 0; to[3] = b.level; to[4] = b.in;
        to[5] = b.vent; to[6] = std::clamp(wood.jolt * 2, -3.f, 3.f); to[7] = float(b.bubbles % 1000); to[8] = std::min(1.f, tone * 2);
        return 9;
    }
};

} // namespace tabletop
} // namespace s88
