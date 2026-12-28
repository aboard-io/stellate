// Glass in its mount. SPL cannot strike the measured glockenspiel bars with the material change in Deeds, or take a train's rim.
// The pane is a body of twenty four shards, and breaks as the engine has it (Bonds.h): some stay in their clips, and what falls rings as it lands.
// The glass in the kaleidoscope's end cell is sixteen bodies in a turning drum. Nothing here says how any of it moves.
// The first three controls are common to all the mounts. The rest go to the picture, including what a cam, lane or LFO moved.
#pragma once
#include "Pins.h"
#include "Played.h"
#include "Materials.h"

namespace s88 {
namespace tabletop {
class Glass : public Thing {
    enum { PITCH, RING, HARD, LIGHT };
    static constexpr int CHIPS = 16;
    static constexpr float LEANS = 0.306f, DEEP = 23, TURNS = 0.25f, FASTEST = 9; // how the tube looks up; how far down it the cell is; its turns for one of the wheel's; radians a second
    struct Body {
        pins::Shaft shaft;
        uint32_t hits = 0;
        float light[MOST_TOLD - 3] = {};
        int count = 0;
        int pane = -1; uint32_t parts = ~0u; Pose at;                                  // parts: which shards are still in the clips
        int cell = -1, chips = 0, chip[CHIPS]; float turn = 0, slip = -1; Pose is;
    } b;
    Played bars;
    Deeds glass;

    static bool pane(const World& w) { return w.me().kind->form == forms::pane::LIST; }
    static bool tube(const World& w) { return w.me().kind->form == forms::kaleidoscope::LIST; }
    float left(const World& w) const { // how much of the pane still stands
        float all = 0, is = 0; const Form& f = forms::pane::LIST[0];
        for (int i = 0; i < f.parts; ++i) { const float v = f.part[i].solid.volume(); all += v; if (b.parts >> i & 1) is += v; }
        return pane(w) ? is / all : 1;
    }

    // ---- the cell: where it is, turned so far
    Pose cell(const World& w, float turn) const {
        const Pose p = w.bodies->stood(w, w.self);
        const Turn looks = after(p.turn, about({ 1, 0, 0 }, LEANS));
        return { p.at + along(p.turn, { 0, 14, 27 }) + along(looks, { 0, -DEEP, 0 }), after(looks, about({ 0, -1, 0 }, turn)) };
    }
    float asked(const World& w) const { return float(std::fmod(b.shaft.at, double(w.me().steps()) / double(TURNS)) / double(w.me().steps())) * 6.2831853f * TURNS * w.me().way + w.dial(dials::kaleidoscope::TURN) * 0.01745329f; }
    void chips(World& w) {
        const int many = std::clamp(int(w.dial(dials::kaleidoscope::BITS) + 0.5f), 0, CHIPS);
        while (b.chips > many) w.bodies->take(b.chip[--b.chips]);
        const Pose at = cell(w, 0);
        for (; b.chips < many; ++b.chips) {
            const float* q = LIES[b.chips];
            const int n = b.chip[b.chips] = w.bodies->put(w, forms::kaleidoscope::LIST[forms::kaleidoscope::CHIP], { at.at + along(at.turn, { q[0], -0.2f, q[1] }), after(at.turn, about({ 0, -1, 0 }, q[2])) }, Held::FREE, {}, {}, 0, big(b.chips));
            if (n < 0) return;
            w.bodies->sleeps(n);
        }
    }
    void tumbles(World& w) {
        const float slip = w.dial(dials::kaleidoscope::SLIP) * 0.01f;
        if (b.cell >= 0 && slip != b.slip) { b.slip = slip; w.bodies->grips(b.cell, 1.6f * (1 - slip) * (1 - slip) + 0.02f); }
        // (the wheel begins again at every round, and the hand's dial jumps: the shorter way round, and no faster than glass can follow)
        float more = asked(w) - b.turn; more -= 6.2831853f * std::floor(more / 6.2831853f + 0.5f);
        b.turn += std::clamp(more, -FASTEST * w.dt, FASTEST * w.dt);
        const Pose to = cell(w, b.turn);
        if (b.cell >= 0 && (std::fabs(more) > 1e-5f || length(to.at - b.is.at) > 1e-3f || std::fabs(to.turn.z - b.is.turn.z) > 1e-5f)) {
            if (std::fabs(more) > 1e-3f || length(to.at - b.is.at) > 1e-2f) for (int i = 0; i < b.chips; ++i) if (!w.bodies->of(b.chip[i]).awake) { const Moving m = w.bodies->of(b.chip[i]); w.bodies->sends(b.chip[i], m.v, m.spin); }
            w.bodies->lead(b.cell, to); b.is = to;
        }
        chips(w);
    }

    void tap(World& w, float force, float place, float hard, float when, float key = 0) {
        const auto seed = ++b.hits * 7919u + w.seed;
        if (const float is = left(w); is < 0.999f) { if (is < 0.01f) return; key += std::min(24.f, -17.31f * s88m::log(is)); force *= std::sqrt(is); } // (half as large, it rings an octave higher)
        if (force < .01f || w.unheard(int(when))) return;
        Played::Blow q;
        q.deeds = &glass;
        q.place = std::clamp(place, 0.f, 1.f);
        q.hard = .5f * hard + .005f * w.dial(HARD);
        q.ring = w.dial(RING);
        q.when = when;
        q.gain = .34f;
        q.set = 42;
        bars.strike(kind::STRUCK_GLOCK, 0, w.dial(PITCH) + key, std::min(1.f, force), q, seed);
    }
public:
    void provision(double sr) override {
        bars.prepare(sr, 2);
        using namespace stuff;
        const auto &a = OF[SPRING_STEEL], &g = OF[GLASS];
        glass.other = { speed(GLASS) / speed(SPRING_STEEL), g.density / a.density,
                        a.loss, a.slope, g.loss, g.slope, 1, true };
    }
    void reset() override { bars.rest(); }
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void begin(World&) override { b = {}; }
    static float big(int i) { return 0.707f + 0.441f * (0.5f + 0.5f * s88m::sin(float(i) * 3.71f)); }
    // where a chip lies as a round begins, along and up from the cell's middle, and turned so far: as they came to rest when they were let fall (tests/table/glass.test.mjs)
    static constexpr float LIES[CHIPS][3] = {
        { 1.376f, -6.243f, 1.377f },
        { 3.204f, -5.372f, 1.164f },
        { -1.763f, -6.185f, 0.898f },
        { 4.307f, -4.778f, -0.006f },
        { -2.987f, -5.497f, 0.058f },
        { 1.953f, -5.021f, 0.244f },
        { -0.610f, -5.763f, -0.261f },
        { -1.007f, -4.145f, 0.984f },
        { 1.958f, -3.646f, 1.307f },
        { 4.419f, -3.490f, 1.059f },
        { -3.242f, -4.150f, 1.133f },
        { -4.732f, -4.082f, 2.317f },
        { 0.544f, -3.519f, 0.300f },
        { -0.803f, -2.032f, 0.984f },
        { 3.107f, -3.008f, 0.202f },
        { -2.161f, -3.431f, 2.049f },
    };
    void builds(World& w) override {
        b.pane = b.cell = -1; b.chips = 0; b.slip = -1; b.parts = ~0u;
        if (pane(w)) {
            b.at = w.bodies->stood(w, w.self);
            if ((b.pane = w.bodies->put(w, forms::pane::LIST[0], b.at, Held::LED)) >= 0) w.bodies->faces(b.pane);
        }
        if (tube(w)) {
            b.turn = asked(w); b.is = cell(w, b.turn);
            b.cell = w.bodies->put(w, forms::kaleidoscope::LIST[forms::kaleidoscope::CELL], b.is, Held::LED);
            chips(w);
        }
    }
    // (a pane twice as thick stands four times as much)
    float frail(const World& w) const override { if (!pane(w)) return 1; const float d = 1.06f / std::max(0.2f, w.dial(dials::pane::THICK)); return d * d; }
    void turned(World&, float rev) override { b.shaft.belt = rev; }
    float turns() const override { return b.shaft.rev; }
    void drive(World& w, double& from, double& to) override { b.shaft.drive(w, from, to); }
    void step(World& w) override {
        if (w.me().steps() > 0) b.shaft.step(w);
        if (b.pane >= 0) {
            b.parts = w.bodies->parts(w.self, 0);
            const Pose to = w.bodies->stood(w, w.self);
            if (length(to.at - b.at.at) > 1e-3f || std::fabs(to.turn.z - b.at.turn.z) > 1e-5f) { b.at = to; w.bodies->lead(b.pane, to); }
        }
        if (tube(w)) tumbles(w);
        b.count = std::min(w.me().kind->many - LIGHT, MOST_TOLD - 3);
        for (int i = 0; i < b.count; ++i) b.light[i] = w.dial(LIGHT + i);
    }
    int tell(float* to) const override {
        b.shaft.tell(to);
        to[2] = float(b.count);
        std::copy_n(b.light, b.count, to + 3);
        if (b.pane < 0) return 3 + b.count;
        to[3 + b.count] = float(b.parts & 0xffffffu);
        return 4 + b.count;
    }
    void key(World& w, int n, float how) override { tap(w, how, .45f, .55f, 0, float(std::clamp(n - 60, -24, 24))); }
    void hand(World& w, Touch what, int, float at, float how) override {
        if (what == HIT) tap(w, how, at, .35f, 0);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return false;
        const auto p = w.me().local(q.met.at);
        tap(w, std::sqrt(12 * q.joules()), .5f + p.x * .024f, .24f * float(q.with), q.when);
        return true;
    }
    bool meets(World& w, Loose& q) override {
        tap(w, length(q.v) * std::sqrt(q.grams * 6e-7f), .5f, .8f, 0);
        return false; // let the room bounce it
    }
    void knocked(World& w, float how) override { tap(w, .18f * how, .12f, .1f, 0); }
    bool quiet() const override { return bars.still() && b.shaft.still(); }
    void play(World& w, const Sound&, Sound& out, int n) override {
        if (!w.into) bars.block();
        for (int i = 0; i < n; ++i) {
            float sample = 0;
            bars.tick([&](int, float s) { sample += s; });
            out.l[0][i] = out.r[0][i] = sample;
        }
    }
};
} // namespace tabletop
} // namespace s88
