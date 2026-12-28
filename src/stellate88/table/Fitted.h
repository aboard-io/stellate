// SPL supplies the measures. Drive the engine's fitted operators at the Room clock.
#pragma once
#include "PartsPlayer.h"
#include "../Kinds.h"
#include "../Model.h"
#include "../Wood.h"

namespace s88::tabletop {
template<class P>
class Fitted : public PartsPlayer<std::size(P::voices)> {
    static constexpr int count = std::size(P::voices);
    using Base = PartsPlayer<count>;
    using Base::b;
    using Base::left;
    static constexpr bool bowed = P::type == OP_PHYS && kind::bowedOf(P::model) >= 0;
    struct Voice {
        alignas(16) unsigned char state[kind::stateBytes];
        float line[kind::memLen];
        Op op;
        kind::Ctl c;
        int part = 0;
        float gain = 0, age = 0;
        bool on = false;
        kind::Mem mem() { return { line, state }; }
    } voices[6];
    const kind::Model& model = kind::defOf(P::type)->models[P::model];
    struct Box { wood::Voicing wood; wood::State rings; };
    struct Bare {};
    std::conditional_t<bowed, Box, Bare> box;
    int next = 0;

    static int index(int note) {
        int i = count-1;
        while (i && P::voices[i].note > note) --i;
        return i;
    }
public:
    void provision(double sr) override {
        if constexpr (bowed) wood::make(box.wood, kind::bowedOf(P::model), sr);
        for (auto& v : voices) {
            v.op.type = P::type; v.op.wave = P::model;
            v.op.env = Env(float(P::env[0]), float(P::env[1]), float(P::env[2]), float(P::env[3]));
        }
        reset();
    }
    void reset() override {
        next = 0;
        for (auto& v : voices) v.on = false;
        if constexpr (bowed) { box.rings.rest(); box.rings.model = kind::bowedOf(P::model); }
    }
    bool timedLifts() const override { return true; }
    void keyUp(int note, int) override {
        for (auto& v : voices) if (v.on && v.c.note == note) v.c.held = false;
    }
    void key(World& w, int note, float force) override {
        if (note < 0 || note > 127) return;
        const int i = index(note);
        b.note = note; b.travel = left(i); ++b.hits;
        if (w.silent || !b.travel) return;
        auto& v = voices[next];
        next = (next + 1) % std::size(voices);
        v.on = true; v.part = i; v.age = 0; v.gain = left(i);
        std::memset(v.state, 0, sizeof v.state);
        std::fill_n(v.line, kind::memLen, 0.f);
        const auto& p = P::voices[i];
        v.op.dens = float(p.body);
        v.op.damp = float(p.damp); v.op.snap = float(p.snap);
        v.op.cons = float(p.cons); v.op.breath = float(p.breath);
        auto& c = v.c;
        c = {}; c.op = &v.op; c.sr = w.sr; c.note = note; c.wave = P::model;
        c.hz = c.key = World::hertz(float(note)) * p.ratio;
        c.pos = float(p.x/127); c.posY = float(p.y/127); c.posZ = float(p.z/127);
        c.damping = float(p.damp/100); c.vel = force; c.env = 1;
        c.seed = c.who = c.dice = (w.seed + b.hits * 7919u) | 1u;
        model.start(v.mem(), c);
        c.n = STEP;
        model.block(v.mem(), c);
    }
    void hand(World& w, Touch what, int, float at, float force) override {
        if (what != HIT && what != PLUCK) return;
        const int i = std::clamp(int(at * count), 0, count-1);
        key(w, P::voices[i].note ? P::voices[i].note : 64, force);
        keyUp(b.note, 0);
    }
    bool struck(World& w, const Blow& q) override {
        if (q.with == WRENCH) return false;
        const float at = .5f + w.me().local(q.met.at).x / w.me().kind->w;
        hand(w, HIT, 0, at, std::min(1.f, q.pushes() / 9000));
        return true;
    }
    void step(World& w) override {
        if (w.silent) return;
        bool held = false;
        for (auto& v : voices) if (v.on) {
            auto& c = v.c;
            held |= c.held && c.note == b.note;
            v.age += w.dt;
            if ((model.done && model.done(v.mem())) || v.gain < .00001f) { v.on = false; continue; }
            c.clock += w.dt; c.now += STEP; c.struck = false;
            model.block(v.mem(), c);
        }
        if (!held || P::type == OP_STRUCK || (P::type == OP_PHYS && !bowed))
            b.travel = std::max(0.f, b.travel - 6*w.dt);
    }
    void play(World& w, const Sound&, Sound& out, int n) override {
        float dry[STEP] {};
        for (auto& v : voices) if (v.on) {
            // A released bow stops driving. A struck head keeps ringing.
            const bool fade = bowed ? !v.c.held : v.age > 5;
            const float target = !model.done && fade ? 0 : left(v.part);
            for (int i = 0; i < n; ++i) {
                v.gain += (target - v.gain) * .001f;
                dry[i] += model.tick(v.mem(), 0) * v.gain;
            }
        }
        float l[STEP] {}, r[STEP] {};
        if constexpr (bowed) {
            const auto& p = P::voices[0];
            box.rings.run(box.wood, dry, l, r, n, float(p.body/50), float(p.breath*p.breath/2500), 0, w.sr);
        }
        const float gain = w.dial(0);
        for (int i = 0; i < n; ++i) {
            out.l[0][i] = gain * (bowed ? l[i] : dry[i]);
            out.r[0][i] = gain * (bowed ? r[i] : dry[i]);
        }
    }
    bool quiet() const override {
        for (const auto& v : voices) if (v.on) return false;
        if constexpr (bowed) return !box.rings.ringing();
        return true;
    }
};
}
