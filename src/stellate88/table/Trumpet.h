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
    using D = typename P::Dials;
    static constexpr bool bagged = P::volume > 0;
    std::conditional_t<bagged, parts::Bag<P::drones>, parts::Lungs> supply;
    struct Body {
        Mouth player;
        float fingers[4] {};
        bool manual[4] {};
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
    float port = 1;
    float shake[STEP] {};
    // Estimated bending modes. Scale as thickness times wave speed / radius².
    static constexpr Rung::Shape modes[] = {
        { 376, .74f, .72f, 1 }, { 810, .65f, .65f, 2 },
        { 1320, .46f, 1, 3 }, { 1920, .36f, .8f, 4 },
        { 2650, .26f, .66f, 5 }, { 3480, .22f, .54f, 6 },
        { 4450, .18f, .42f, 7 }, { 5610, .14f, .32f, 8 }
    };

    // Longitudinal bending of a wooden body, with shorter decays.
    static constexpr Rung::Shape wood[] = {
        { 310, .21f, 1, 1 }, { 853, .15f, .75f, 2 },
        { 1675, .11f, .48f, 3 }, { 2769, .08f, .31f, 4 }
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

    void controls(World& w, bool moving = false) {
        const auto& p = w.me();
        const auto& m = b.player;
        const int mask = parts::fingering(P::model, m.note, P::valves);
        float grip = 0;
        horn.z = 0;
        for (int i = 0; i < P::valves; ++i) {
            const float hand = w.dial(P::keys[i]);
            if (P::steps[i] > 0)
                grip = std::max(grip, std::min(1.f, 8 * std::abs(hand)));
            float v = parts::finger(hand, mask & (1 << i));
            if (moving && (hand != 0 || b.manual[i])) {
                const float travel = 80 * w.dt;
                v = std::clamp(v, b.fingers[i] - travel, b.fingers[i] + travel);
            }
            b.manual[i] = hand != 0 || v != float(bool(mask & (1 << i)));
            b.fingers[i] = v;
            horn.z = std::max(horn.z, 4 * v * (1 - v));
        }
        const double scale = P::slide < 0 ? 1 : w.dial(P::slide) / 100.;
        map.length = parts::lengthRatio<P>(mask, b.fingers, scale, grip);
        if constexpr (P::player) {
            horn.lip = w.dial(D::LIPS) * .01f;
            float ask = w.dial(D::BREATH) * .01f;
            // The double horn saturates at full pressure. Ease the last
            // fifth of the bellows stroke into the player's upper range.
            if constexpr (P::steps[3] < 0)
                if (ask > .8f) ask -= 2.5f * (ask - .8f) * (ask - .8f);
            const float rise = 9 * w.dt;
            horn.breath = bagged ? b.pressure : moving ?
                std::clamp(ask, horn.breath - rise, horn.breath + rise) : ask;
        }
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
        const float pitch = float(P::ring);
        metal.tuned(d.shut * 6 + (b.broken ? 4 : 0), pitch);
    }
public:
    void* body() override { return &b; }
    size_t bodySize() const override { return sizeof b; }
    void provision(double sr) override {
        constexpr const kind::Model* models[] = {
            &kind::BRASS_TRUMPET, &kind::BRASS_FLUGEL, &kind::BRASS_TROMBONE,
            &kind::BRASS_HORN, &kind::BRASS_TUBA, &kind::BRASS_CORNETT
        };
        horn.model = models[P::model];
        horn.op.type = OP_BRASS;
        horn.fed = bagged;
        horn.op.wave = P::model;
        horn.op.env = Env(35, 400, 100, 150);
        horn.op.damp = 50;
        horn.op.snap = horn.op.breath = 0;
        horn.z = 0;
        horn.deeds = &d;
        horn.provision(sr);
        horn.bore.provision(sr,20);
        openBore();
        d.shake = shake;
        d.clock = &clock;
        d.horn = &map;
        map.rim = P::rim / parts::fittedRim(P::model);
        map.loss = P::loss;
        map.pop = P::pop;
        map.width = P::width;
        if constexpr (P::metal) metal.provision(sr, modes, std::size(modes), true);
        else metal.provision(sr, wood, std::size(wood));
    }
    void openBore() {
        horn.bore.tune({},171.5/P::open,1,1,1200,Blown::GIVES);
        horn.bore.trip = horn.bore.to;
    }
    void reset() override {
        openBore();
        horn.rest();
        metal.rest();
        supply.rest();
        port = 1;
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
        if (!P::player || note < 0 || note > 127) return;
        b.player.key(w, note, how);
        controls(w);
        if (!w.silent) horn.begin(w, b.player);
    }
    void step(World& w) override {
        auto& m = b.player;
        float air = 0;
        if constexpr (P::player || bagged) air = w.dial(D::BREATH) * .01f;
        const bool other = m.step(w, P::player && w.self == w.chosen, bagged ? b.pressure : air, bagged);
        if constexpr (bagged) {
            // A non-return valve admits breath even with the tongue
            // shut. On the stored air only the reeds and lips draw.
            const float in = w.self == w.chosen && w.breath >= 0 ? w.breath : air;
            // The open lips draw even at the bottom of the register.
            const float flow = m.air * (.09f + std::clamp(float(m.note-52)*.016f, 0.f, .7f));
            const float dt = std::min(.4f, w.dt * float(.021 / P::volume));
            const float feed = std::max(0.f, in - b.pressure);
            const float leak = .06f * (P::drones + 1) * b.pressure; // reeds and seams
            b.pressure += (feed - leak - flow) * dt;
            if (b.broken || b.pressure < .00001f) b.pressure = 0;
            if (!w.silent) for (int i = 0; i < P::drones; ++i)
                supply.pipes[i].step(w.sr, P::drone[i], b.pressure, i);
        }
        controls(w, true);
        if (!w.silent && !horn.bore.quiet())
            horn.bore.tune(d,171.5/P::open,1,d.keep,1200,Blown::GIVES);
        if (!w.silent) horn.step(w, m, other);
        metal.step();
    }
    void hand(World& w, Touch what, int, float at, float how) override {
        if (what != HIT) return;
        dent(at, 3.6f * how * how);
        hit(w, at, how, 0, 0);
    }
    void knocked(World& w, float how) override { hit(w, .5f, how * .15f, .5f, 0); }
    void transmitted(World&, const Blow& q, float dv) override { horn.bore.jar(q,dv); }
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
            // Less escapes through a pinched port. Ease the aperture
            // between control steps while the two paths crossfade.
            port += .012f * (1 - .65f * horn.z - port);
            if (port > .99999f) port = 1;
            if (!horn.bore.quiet()) w.conduct(i,.48f*horn.bore.tick(0));
            const float y = port * horn.tick() + .18f * ring + supply.tick();
            out.l[0][i] = out.r[0][i] = Blown::top(gain * y);
        }
        if (w.ends(n)) metal.settle();
    }
    bool quiet() const override { return !horn.on() && horn.bore.quiet() && metal.quiet() && !supply.on(); }
    int tell(float* to) const override {
        std::copy_n(b.fingers, 3, to);
        to[3] = horn.st() ? kind::lipsOf(horn.st()) : 0;
        to[4] = b.pressure;
        to[5] = float(b.broken);
        for (int i = 0; i < 3; ++i) {
            to[6 + 2*i] = b.dents[i].at;
            to[7 + 2*i] = b.dents[i].depth;
        }
        to[12] = b.fingers[3];
        if constexpr (P::holes)
            to[13] = b.player.held ? float(P::holes - (b.player.note + 3) % 12 / 2) : 0;
        return P::holes ? 14 : 13;
    }
};
}
