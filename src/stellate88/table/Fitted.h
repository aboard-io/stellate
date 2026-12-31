// SPL supplies the measures. Drive the engine's fitted operators at the Room clock.
#pragma once
#include "PartsPlayer.h"
#include "Strung.h"
#include "Under.h"
#include "../StruckKeys.h"
#include "../Guitar.h"
#include "../Piano.h"
#include "../Kinds.h"
#include "../Built.h"
#include "../Net.h"
#include <tuple>
#include "../Model.h"
#include "../Wood.h"

namespace s88::tabletop {
template<class P, class = void> struct HasMutePull : std::false_type {};
template<class P> struct HasMutePull<P, std::void_t<decltype(P::mutePull)>> : std::true_type {};
template<class P, class = void> struct Courses : std::false_type {};
template<class P> struct Courses<P, std::void_t<decltype(P::gauges)>> : std::true_type {};
template<class P, class = void> struct IsLayer : std::false_type {};
template<class P> struct IsLayer<P, std::void_t<decltype(P::multiple)>> : std::true_type {};
template<class P, class = void> struct HasSub : std::false_type {};
template<class P> struct HasSub<P, std::void_t<decltype(P::sub)>> : std::true_type {};
template<class P, class = void> struct HasHook : std::false_type {};
template<class P> struct HasHook<P, std::void_t<decltype(P::hookDial)>> : std::true_type {};
template<class P, class = void> struct HasTurn : std::false_type {};
template<class P> struct HasTurn<P, std::void_t<decltype(P::turnDial)>> : std::true_type {};
template<class P, class = void> struct Layers { using type = std::tuple<>; };
template<class P> struct Layers<P, std::void_t<typename P::More>> { using type = typename P::More; };

template<class P, class L = typename Layers<P>::type> class Fitted;
template<class P>
class Fitted<P, std::tuple<>> : public PartsPlayer<std::size(P::voices)> {
    static constexpr int count = std::size(P::voices);
    using Base = PartsPlayer<count>;
    using Base::b;
    using Base::left;
    static constexpr bool upright = P::type == OP_PIANO && P::model == piano::UprightWave;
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
        void stop() {
            if constexpr (P::type == OP_BUILT) if (on) {
                kind::Play play;
                play.st = state;
                play.opType = OP_BUILT;
                kind::dropBuilt(play);
            }
            on = false;
        }
    } voices[6];
    // Piano waves select profiles within a single playing model.
    static constexpr int modelIndex = P::type == OP_PIANO ? 0 : P::model;
    const kind::Model& model = kind::defOf(P::type)->models[modelIndex];
    struct Box { wood::Voicing wood; wood::State rings; };
    struct Bare {};
    static constexpr bool strings = Courses<P>::value || P::type == OP_PIANO;
    static constexpr bool bars = P::type == OP_STRUCK;
    static constexpr int modes = bars ? 8 : count > 12 ? 4 : 12;
    std::conditional_t<strings || bars, Strung<count, modes>, Bare> sympathetic;
    int finger = -1;
    std::conditional_t<bowed, Box, Bare> box;
    int next = 0;
    // Continuous angular travel for a pair of driven rotors and their arm.
    struct Rotation { double arm = 0, rotor = 0, speed = 0; };
    static constexpr bool rotating = P::type == OP_WILD && P::model == 14;
    std::conditional_t<rotating, Rotation, Bare> rotation;
    // Graph effects consume the voices' bus in whole control blocks.
    // A host callback can split a Room step at any sample.
    struct Network {
        std::shared_ptr<graph::Use> use;
        float l[STEP] {}, r[STEP] {};
        int at = 0;
        graph::Shared* shared() const { return use ? use->pool->sharedOf(0,0) : nullptr; }
        void reset() {
            at = 0;
            std::fill_n(l, STEP, 0.f);
            std::fill_n(r, STEP, 0.f);
            if (auto* side = shared()) {
                side->run.reset();
                for (auto& bus : side->bus) bus = {};
                for (auto& feed : side->feed) feed = {};
                side->here = side->were = {};
                side->newest = nullptr;
            }
        }
        void mix(uint64_t now, float* left, float* right, int n) {
            auto* side = shared();
            if (!side) return;
            for (int i = 0; i < n; ++i) {
                left[i] = l[at]; right[i] = r[at];
                l[at] = r[at] = 0;
                if (++at != STEP) continue;
                at = 0;
                graph::Context c;
                c.num = use->numbers(); c.n = STEP; c.now = now + i + 1 - STEP; c.held = true;
                std::copy_n(side->moved, 3, c.knob);
                side->render(c,l,r,STEP);
            }
        }
    };
    std::conditional_t<P::type == OP_NET, Network, Bare> network;

    static int index(int note) {
        int i = count-1;
        while (i && P::voices[i].note > note) --i;
        return i;
    }
public:
    void provision(double sr) override {
        if constexpr (strings || bars) sympathetic.provision(sr);
        if constexpr (bowed) wood::make(box.wood, kind::bowedOf(P::model), sr);
        if constexpr (P::type == OP_NET)
            network.use = graph::roomUse(P::net, P::model, sr, int(std::size(voices)));
        for (auto& v : voices) {
            if constexpr (P::type == OP_NET) v.op.netUse = network.use;
            v.op.type = P::type; v.op.wave = P::model;
            if constexpr (upright) {
                v.op.detune = 0;
                v.op.vel = 0;
            }
            if constexpr (P::type == OP_BUILT) {
                v.stop();
                v.op.inst = P::inst;
                v.op.built = built::roomVoice(built::descOf(v.op.inst, P::model), sr);
            }
            v.op.env = Env(float(P::env[0]), float(P::env[1]), float(P::env[2]), float(P::env[3]));
        }
        if constexpr (bars) {
            // Ask the playing model for the modes of every bar and its
            // resonator. No hammer, envelope or voice allocation on impact.
            auto& v = voices[0];
            for (int i = 0; i < count; ++i) {
                const auto& p = P::voices[i];
                v.op.damp = float(p.damp); v.op.snap = float(p.snap);
                kind::Ctl c {};
                c.op = &v.op; c.sr = sr; c.wave = P::model; c.note = p.note;
                c.hz = c.key = World::hertz(float(p.note))*p.ratio;
                c.pos = float(p.x/127); c.posY = float(p.y/127); c.posZ = float(p.z/127);
                c.held = true; c.vel = .5f;
                model.start(v.mem(),c);
                const int j = i*modes;
                struckkeys::freeModes(v.mem(),modes,sympathetic.cr+j,sympathetic.ci+j,sympathetic.in+j);
                sympathetic.line[i].hz = -1;
            }
        }
        reset();
    }
    void reset() override {
        finger = -1;
        if constexpr (strings || bars) sympathetic.rest();
        next = 0;
        if constexpr (rotating) rotation = {};
        if constexpr (P::type == OP_NET)
            network.reset();
        for (auto& v : voices) v.stop();
        if constexpr (bowed) { box.rings.rest(); box.rings.model = kind::bowedOf(P::model); }
    }
    int tell(float* to) const override {
        const int n = Base::tell(to);
        if constexpr (P::type == OP_WILD) {
            // Time the mechanism from its attack, independent of camera time.
            const auto& last = voices[(next + std::size(voices) - 1) % std::size(voices)];
            to[n] = last.on ? last.age : 0;
            to[n+1] = last.on && last.c.held ? 1.f : 0.f;
            if constexpr (rotating) {
                to[n+2] = float(rotation.arm);
                to[n+3] = float(rotation.rotor);
                to[n+4] = float(rotation.speed);
                return n + 5;
            }
            return n + 2;
        }
        return n;
    }
    bool timedLifts() const override { return true; }
    void keyUp(int note, int) override {
        for (auto& v : voices) if (v.on && v.c.note == note) v.c.held = false;
    }
    void key(World& w, int note, float force) override {
        if (note < 0 || note > 127) return;
        if constexpr (HasHook<P>::value)
            if (w.dial(P::hookDial) > 0.05f) return;
        const int i = index(note);
        b.note = note;
        b.travel = P::type == OP_WILD ? left(i) * std::clamp(force, 0.15f, 1.f) : left(i);
        ++b.hits;
        if (w.silent || b.travel == 0) return;
        auto& v = voices[next];
        next = int((next + 1) % std::size(voices));
        v.stop();
        v.on = true; v.part = i; v.age = 0; v.gain = left(i);
        std::memset(v.state, 0, sizeof v.state);
        std::fill_n(v.line, kind::memLen, 0.f);
        const auto& p = P::voices[i];
        if constexpr (upright) {
            // Room sums the raw voices without a track fader. Leave
            // headroom for the long bass excursion and the short
            // treble impulses. Set the level once, before the blow.
            const float bass = std::clamp(float(55 - note) / 10.f, 0.f, 1.f);
            const float top = std::clamp(float(note - 76) / 22.f, 0.f, 1.f);
            const float loud = .5f - .26f * bass - .15f * top;
            const float speed = force * std::sqrt(std::max(0.f, force));
            const float trim = loud / std::max(.33f, speed);
            v.op.level = 100 * std::min(.94f - .41f * top, trim);
        }
        v.op.dens = float(p.body);
        v.op.damp = float(p.damp); v.op.snap = float(p.snap);
        v.op.cons = float(p.cons); v.op.breath = float(p.breath);
        if constexpr (HasSub<P>::value) v.op.sub = float(P::sub);
        auto& c = v.c;
        c = {}; c.op = &v.op; c.sr = w.sr; c.note = note; c.wave = P::model;
        c.hz = c.key = World::hertz(float(note)) * p.ratio;
        if constexpr (IsLayer<P>::value)
            c.hz = c.key = c.hz * RATIOS[P::multiple] * s88m::pow(2., P::cents/1200);
        if constexpr (P::type == OP_NET) { c.track = 0; c.now = w.next; }
        c.pos = float(p.x/127); c.posY = float(p.y/127); c.posZ = float(p.z/127);
        if constexpr (HasTurn<P>::value) {
            const float a = w.dial(P::turnDial) * 0.0174532925f;
            if (a != 0.f) c.posZ += 0.5f * (1.f - std::cos(a)) * (1.f - c.posZ);
        }
        if constexpr (P::type == OP_BUILT) {
            c.drum = true;
            if constexpr (P::hard >= 0) c.pos = std::min(1.f, c.pos * w.dial(P::hard));
        }
        c.damping = float(p.damp/100); c.vel = force; c.env = 1;
        c.seed = c.who = c.dice = (w.seed + b.hits * 7919u) | 1u;
        if constexpr (HasMutePull<P>::value) c.brassMute = w.dial(int(P::mutePull[0])) >= .8f ? 0.f : -1.f;
        model.start(v.mem(), c);
        c.n = STEP;
        model.block(v.mem(), c);
    }
    void hand(World& w, Touch what, int, float at, float force) override {
        if constexpr (strings || bars) if (what == FINGER) {
            finger = force > 0 ? std::clamp(int(count*at),0,count-1) : -1;
            return;
        }
        if (what != HIT && what != PLUCK) return;
        const int i = std::clamp(int(at * count), 0, count-1);
        key(w, P::voices[i].note ? P::voices[i].note : 64, force);
        keyUp(b.note, 0);
    }
    void transmitted(World& w, const Blow& q, float dv) override {
        if constexpr (strings || bars) {
            const float at = .5f + w.me().local(q.at).x / w.me().kind->w;
            for (int i = 0; i < count; ++i) {
                const auto& p = P::voices[i];
                if constexpr (bars) {
                    sympathetic.line[i].reach = .65f*(1-b.wear[i]);
                    continue;
                }
                const double hz = World::hertz(float(p.note))*p.ratio;
                auto& line = sympathetic.line[i];
                line.reach = 1-b.wear[i];
                if constexpr (P::type == OP_GUITAR || P::type == OP_PIANO) {
                    if (line.hz == hz) continue;
                    sympathetic.contact(i,0);
                    line.hz = hz;
                    for (int k = 1; k <= modes; ++k) {
                        double f, loss;
                        if constexpr (P::type == OP_GUITAR) {
                            const auto& fit = guitar::profOf(P::model);
                            const auto course = guitar::courseOf(fit,guitar::placeOf(fit,p.note,0),p.note);
                            f = hz*guitar::ratioOf(fit,p.note,k);
                            loss = guitar::openLoss(fit,course,f);
                        } else {
                            const int profile = piano::profileOfModel(P::model);
                            const auto mode = piano::stringMode(p.note, k, profile);
                            f = hz*mode.ratio;
                            loss = mode.loss;
                        }
                        sympathetic.one(i*modes+k-1,f,float(loss),float(loss),0);
                    }
                } else if constexpr (Courses<P>::value) {
                    const float secs = 6*std::sqrt(float(P::gauges[i])*1000)/(1+float(hz)/500);
                    sympathetic.string(i,hz,1,secs,0,line.reach,{});
                }
            }
            sympathetic.jar(q,dv,at,0);
        }
    }
    void contacts(World& w) {
        const auto& kind = *w.me().kind;
        int n = 0;
        for (int j = 0; j < kind.parts && n < count; ++j) {
            const auto& solid = kind.solids[j];
            const auto of = kind.madeOf(j);
            if (solid.shape != Solid::BOX ||
                (of != Of::GUT && of != Of::NYLON && of != Of::SPRING_STEEL && of != Of::ALUMINIUM)) continue;
            const Vec p = solid.centre, size = solid.half + Vec{.7f,.7f,.7f};
            const bool held = padded(w,p,size,1.5f);
            sympathetic.contact(n,finger == n ? 100.f : held ? 2.f : 0.f);
            ++n;
        }
        for (; n < count; ++n) sympathetic.contact(n,finger == n ? 100.f : 0.f);
    }
    bool struck(World& w, const Blow& q) override {
        if constexpr (strings || bars) if (w.thrown()) return true;
        if (q.with == WRENCH) return false;
        const float at = .5f + w.me().local(q.met.at).x / w.me().kind->w;
        hand(w, HIT, 0, at, std::min(1.f, q.pushes() / 9000));
        return true;
    }
    void step(World& w) override {
        if (w.silent && !w.picture) return;
        bool lifted = false;
        if constexpr (HasHook<P>::value) lifted = w.dial(P::hookDial) > 0.05f;
        if constexpr (strings || bars)
            if (sympathetic.driven && ((w.now+w.self)&31) == 0) contacts(w);
        bool held = w.picture && w.player[w.self].held();
        for (auto& v : voices) if (v.on) {
            auto& c = v.c;
            if (lifted) c.held = false;
            if constexpr (HasTurn<P>::value) {
                const float a = w.dial(P::turnDial) * 0.0174532925f;
                const float z0 = float(P::voices[v.part].z / 127);
                c.posZ = a == 0.f ? z0 : z0 + 0.5f * (1.f - std::cos(a)) * (1.f - z0);
            }
            held |= c.held && c.note == b.note;
            v.age += w.dt;
            if ((model.done && model.done(v.mem())) || v.gain < .00001f) { v.stop(); continue; }
            c.clock += w.dt; c.now += STEP; c.struck = false;
            if constexpr (P::type == OP_NET) c.now = w.next;
            if constexpr (HasMutePull<P>::value) c.brassMute = w.dial(int(P::mutePull[0])) >= .8f ? 0.f : -1.f;
            model.block(v.mem(), c);
        }
        if constexpr (rotating) {
            auto& r = rotation;
            const auto& v = voices[(next + std::size(voices) - 1) % std::size(voices)];
            const double target = held && left(0) > 0 ? 1 : 0;
            r.speed += (target-r.speed) * std::min(1., w.dt * 6.);
            if (target == 0 && r.speed < .001) r.speed = 0;
            if (r.speed > 0) {
                r.arm += w.dt * r.speed * (.05 + .13 * v.c.posZ);
                r.rotor += w.dt * r.speed * std::clamp(double(v.c.hz), 8., 6000.) / 48.;
                r.arm -= std::floor(r.arm);
                r.rotor -= std::floor(r.rotor);
            }
        }
        if (!held || P::type == OP_BUILT || P::type == OP_STRUCK || (P::type == OP_PHYS && !bowed))
            b.travel = std::max(0.f, b.travel - (P::type == OP_WILD && P::model == 19 ? 1.f : 6.f)*w.dt);
    }
    void play(World& w, const Sound&, Sound& out, int n) override {
        static constexpr bool wildHeld = P::type == OP_WILD && (P::model == 3 || P::model == 13 || P::model == 14);
        float dry[STEP] {};
        if constexpr (strings || bars) if (!sympathetic.quiet()) {
            float silence[STEP] {}, reply[STEP] {};
            sympathetic.run(silence,reply,n,w.ends(n));
            for (int i = 0; i < n; ++i) {
                w.conduct(i,reply[i]);
                if constexpr (bowed) dry[i] = reply[i];
            }
        }
        for (auto& v : voices) if (v.on) {
            // A released bow stops driving. A struck head keeps ringing.
            const bool fade = (bowed || wildHeld) ? !v.c.held : v.age > 5;
            const float target = !model.done && fade ? 0 : left(v.part);
            float volume = 1;
            if constexpr (upright) volume = .01f * v.op.level;
            for (int i = 0; i < n; ++i) {
                v.gain += (target - v.gain) * .001f;
                dry[i] += model.tick(v.mem(), 0) * v.gain * volume;
            }
        }
        float l[STEP] {}, r[STEP] {};
        if constexpr (bowed) {
            const auto& p = P::voices[0];
            box.rings.run(box.wood, dry, l, r, n, float(p.body/50), float(p.breath*p.breath/2500), 0, w.sr);
        }
        if constexpr (P::type == OP_NET) network.mix(w.next,l,r,n);
        float gain = w.dial(0);
        if constexpr (HasTurn<P>::value) {
            const float a = w.dial(P::turnDial) * 0.0174532925f;
            if (a != 0.f) gain *= 0.28f + 0.72f * 0.5f * (1.f + std::cos(a));
        }
        for (int i = 0; i < n; ++i) {
            out.l[0][i] = gain * (bowed ? l[i] : dry[i]);
            out.r[0][i] = gain * (bowed ? r[i] : dry[i]);
            if constexpr (P::type == OP_NET) {
                out.l[0][i] += gain*l[i];
                out.r[0][i] += gain*r[i];
            }
        }
    }
    void mix(World& w, const Sound& in, Sound& out, int n) {
        Sound layer {};
        play(w, in, layer, n);
        for (int i = 0; i < n; ++i) {
            out.l[0][i] += P::level * layer.l[0][i];
            out.r[0][i] += P::level * layer.r[0][i];
        }
    }
    bool quiet() const override {
        if constexpr (strings || bars) if (!sympathetic.quiet()) return false;
        for (const auto& v : voices) if (v.on) return false;
        if constexpr (P::type == OP_NET)
            if (auto* side = network.shared()) return !side->sounding();
        if constexpr (bowed) return !box.rings.ringing();
        return true;
    }
};

// Layered presets keep separate model states. The first layer owns the
// public motion and wear, which the others read before each attack/block.
template<class P, class... More>
class Fitted<P, std::tuple<More...>> : public Fitted<P, std::tuple<>> {
    using First = Fitted<P, std::tuple<>>;
    std::tuple<Fitted<More>...> layers;
    template<class F> void each(F f) { std::apply([&](auto&... x) { (f(x), ...); }, layers); }
    void sync(Thing& layer) { std::memcpy(layer.body(), First::body(), First::bodySize()); }
public:
    void provision(double sr) override {
        First::provision(sr);
        each([&](auto& q) { q.provision(sr); });
    }
    void reset() override { First::reset(); each([](auto& q) { q.reset(); }); }
    void key(World& w, int note, float force) override {
        each([&](auto& q) { sync(q); q.key(w,note,force); });
        First::key(w,note,force);
    }
    void keyUp(int note, int at) override {
        First::keyUp(note,at);
        each([&](auto& q) { q.keyUp(note,at); });
    }
    void step(World& w) override {
        First::step(w);
        each([&](auto& q) { sync(q); q.step(w); });
    }
    void play(World& w, const Sound& in, Sound& out, int n) override {
        First::play(w,in,out,n);
        for (int i = 0; i < n; ++i) { out.l[0][i] *= P::level; out.r[0][i] *= P::level; }
        each([&](auto& q) { q.mix(w,in,out,n); });
    }
    bool quiet() const override {
        return First::quiet() && std::apply([](const auto&... q) { return (q.quiet() && ...); }, layers);
    }
};
}
