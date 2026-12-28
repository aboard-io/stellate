// SPL joins the parts. The fitted lips and the returning wave must
// meet in the same sample, so the player runs here beside Brass.cpp.
#pragma once
#include "Blown.h"
#include "Rung.h"
#include "../../../parts/valve/sound.h"
#include "../../../parts/tube/hurt.h"
#include "../../../parts/bag/sound.h"

namespace s88::tabletop {
template<class P>
class Trumpet : public Thing {
    using D = dials::trumpet;
    static constexpr bool bagged = P::drone[0] > 0;
    std::conditional_t<bagged, parts::Bag, parts::Lungs> supply;
    struct Body {
        Mouth player;
        float fingers[3] {};
        float pressure = 0;
        parts::Dent dents[3];
        int broken = 0;
        uint32_t hits = 0;
    } b;
    Blown horn;
    Rung metal;
    Deeds d;
    Deeds::Horn map;
    int clock = 0;
    float shake[STEP] {};
    // Estimated bending modes. Scale as thickness times wave speed / radius².
    static constexpr Rung::Shape modes[] = {
        { 376, .74f, .72f, 1 }, { 810, .65f, .65f, 2 },
        { 1320, .46f, 1, 3 }, { 1920, .36f, .8f, 4 },
        { 2650, .26f, .66f, 5 }, { 3480, .22f, .54f, 6 },
        { 4450, .18f, .42f, 7 }, { 5610, .14f, .32f, 8 }
    };

    void dent(float at, float work) {
        if (work < .15f) return;
        auto* mark = &b.dents[0];
        for (auto& q : b.dents) {
            if (q.depth <= 0 || std::abs(q.at - at) < .035f) { mark = &q; break; }
            if (q.depth < mark->depth) mark = &q;
        }
        const float crush = float(12 * work / (P::wall * P::wall * P::stiffness));
        if (std::abs(mark->at - at) >= .035f) {
            if (mark->depth > crush) return;
            mark->depth = 0;
        }
        mark->at = at;
        mark->depth = std::min(92.f, mark->depth + crush);
    }
    void hit(World& w, float at, float force, float soft, float when) {
        ++b.hits;
        if (!w.unheard(int(when))) metal.hit(force, at, soft, when, w.seed + b.hits);
    }

    void controls(World& w) {
        const auto& p = w.me();
        const auto& m = b.player;
        const int mask = parts::trumpetValves(m.note);
        for (int i = 0; i < 3; ++i) {
            const float hand = w.dial(D::FIRST + i);
            const bool automatic = std::abs(hand) < .02f;
            b.fingers[i] = automatic ? float((mask >> i) & 1) :
                std::clamp(.5f + .5f * hand, 0.f, 1.f);
        }
        map.length = parts::lengthRatio<P>(mask, b.fingers, w.dial(D::LENGTH) / 100.);
        horn.lip = w.dial(D::LIPS) * .01f;
        horn.breath = bagged ? b.pressure : w.dial(D::BREATH) * .01f;
        d.spots = 0;
        for (const auto& q : b.dents) q.apply(d, P::bore);
        for (int i = 0; i < p.laid; ++i) {
            const auto& q = p.lies[i];
            parts::Dent { q.at, q.key }.apply(d, P::bore);
        }
        d.keep = b.broken == CRUSHED ? .12f : b.broken ? float(P::start) : 1.f;
        d.mouth = b.broken ? float(50 * P::bore) : 0;
        d.shut = 0;
        const auto& rim = P::path[std::size(P::path)-1];
        for (int i = 0; i < p.rested; ++i) {
            const auto& r = p.rests[i];
            if (std::abs(r.x - rim[0]) < r.a + P::rim * 100 &&
                std::abs(r.y - rim[2]) < r.b + P::rim * 100) d.shut = .72f;
        }
        const float pitch = float(P::ring / (map.rim * map.rim));
        metal.tuned(d.shut * 6 + (b.broken ? 4 : 0), pitch);
    }
public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        horn.model = &kind::BRASS_TRUMPET;
        horn.op.type = OP_BRASS;
        horn.fed = bagged;
        horn.op.wave = 0;
        horn.op.env = Env(35, 400, 100, 150);
        horn.op.damp = 50;
        horn.op.snap = horn.op.breath = 0;
        horn.z = 0;
        horn.deeds = &d;
        horn.provision(sr);
        d.shake = shake;
        d.clock = &clock;
        d.horn = &map;
        map.rim = P::rim / parts::trumpetRim();
        map.loss = P::loss;
        map.pop = P::pop;
        map.width = P::width;
        metal.provision(sr, modes, 8, true);
    }
    void reset() override {
        horn.rest();
        metal.rest();
        supply.rest();
        std::fill_n(shake, STEP, 0.f);
    }
    void begin(World& w) override {
        b = {};
        seam(w);
        controls(w);
    }
    // Same order as WORN in ui/os/core/tabletop.js. Positions are
    // percentages of the tube, independent of the pose of a fallen horn.
    enum { DENT = 23, JOINT = 24 };
    void seam(World& w) override {
        b.broken = 0;
        b.hits = 0;
        for (auto& q : b.dents) q = {};
        const Put& p = w.me();
        int n = 0;
        for (int i = 0; i < p.wears; ++i) {
            const auto& q = p.worn[i];
            if (q.what == JOINT) b.broken = q.how == 4 ? CRUSHED : BROKEN;
            if (q.what == DENT && n < 3)
                b.dents[n++] = { float(std::clamp(q.which, 0, 100)) * .01f,
                    std::clamp(q.how, .1f, 95.f) };
        }
    }
    int worn(float* out, int most) const override {
        int n = 0;
        if (b.broken && most > 0) {
            out[0] = JOINT;
            out[1] = 0;
            out[2] = float(b.broken);
            ++n;
        }
        for (const auto& q : b.dents) if (q.depth > 0 && n < most) {
            out[3*n] = DENT;
            out[3*n+1] = std::round(100*q.at);
            out[3*n+2] = q.depth;
            ++n;
        }
        return n;
    }
    // Releases must arrive before a simultaneous attack, even mid-block.
    bool timedLifts() const override { return true; }
    void key(World& w, int note, float how) override {
        if (note < 0 || note > 127) return;
        b.player.key(w, note, how);
        controls(w);
        if (!w.silent) horn.begin(w, b.player);
    }
    void step(World& w) override {
        auto& m = b.player;
        const float air = w.dial(D::BREATH) * .01f;
        const bool other = m.step(w, w.self == w.chosen, air);
        if constexpr (bagged) {
            // Inflow follows the arm. Two reeds draw steadily and the
            // lips draw harder on the high slots. The skin stores the rest.
            const float load = .12f + m.air * std::clamp(float(m.note-52)*.028f, 0.f, 1.f);
            const float in = m.held ? (w.breath >= 0 ? w.breath : air) : 0;
            const float rate = float(.021 / P::volume);
            const float dt = std::min(.4f, w.dt * rate);
            b.pressure += (in - (1 + load)*b.pressure) * dt;
            World::settle(b.pressure);
            if (!w.silent) for (int i = 0; i < 2; ++i)
                supply.pipes[i].step(w.sr, P::drone[i], b.pressure, i);
        }
        controls(w);
        if (!w.silent) horn.step(w, m, other);
        metal.step();
    }
    void hand(World& w, Touch what, int, float at, float how) override {
        if (what != HIT) return;
        dent(at, 3.6f * how * how);
        hit(w, at, how, 0, 0);
    }
    void knocked(World& w, float how) override { hit(w, .5f, how * .15f, .5f, 0); }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return true;
        const float at = parts::along<P>(w.me().local(q.met.at));
        const float soft = Rung::softOf(q.with);
        dent(at, q.joules() * (1 - .92f * soft));
        hit(w, at, Rung::force(q.grams, q.speed, float(P::mass)), soft, q.when);
        return true;
    }
    void fails(World& w, const Blow& q, int level) override {
        b.broken = level;
        const float at = parts::along<P>(w.me().local(q.at));
        dent(at, q.joules());
        hit(w, at, 1, .05f, q.when);
    }
    void play(World& w, const Sound&, Sound& out, int n) override {
        const float gain = w.dial(D::LOUD);
        for (int i = 0; i < n; ++i) {
            clock = std::min(STEP - 1, w.into + i);
            const float ring = metal.tick(clock);
            shake[clock] = .12f * ring + metal.jolt;
            const float y = horn.tick() + .18f * ring + supply.tick();
            out.l[0][i] = out.r[0][i] = Blown::top(gain * y);
        }
        if (w.ends(n)) metal.settle();
    }
    bool quiet() const override { return !horn.on() && metal.quiet() && !supply.on(); }
    int tell(float* to) const override {
        std::copy_n(b.fingers, 3, to);
        to[3] = horn.st() ? kind::lipsOf(horn.st()) : 0;
        to[4] = b.pressure;
        to[5] = float(b.broken);
        for (int i = 0; i < 3; ++i) {
            to[6 + 2*i] = b.dents[i].at;
            to[7 + 2*i] = b.dents[i].depth;
        }
        return 12;
    }
};
}
