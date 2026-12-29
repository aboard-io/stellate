// Radiation from loose instruments and their parts. Contact work drives
// modal velocities, independent of pickup gain or the player's dynamics.
#pragma once
#include "World.h"

namespace s88::tabletop {
class Crash {
    static constexpr int N = 8;
    struct Voice {
        float re[N] = {}, im[N] = {}, c[N] = {}, s[N] = {};
        float left = 0, right = 0, peak = 0;
        int delay = 0;
    } voices[48];
    struct Mode { float hz, rate, weight; }; // amplitude loss in nepers/s
    float rate = 48000;
    Vec ears[2];
    uint32_t count = 0;
    struct Cluster { double time = -1; float work = 0; } recent[MOST_BODIES];

    void excite(Vec at, int delay, float a, const Mode (&modes)[N], float spread = .02f) {
        if (!(a > .0001f)) return;
        Voice* v = voices;
        for (auto& q : voices) {
            if (q.peak == 0) { v = &q; break; }
            if (q.peak < v->peak) v = &q;
        }
        if (v->peak > a) return;
        *v = {};
        v->delay = delay;
        const auto distance = [&](Vec mic) { return 235 / std::sqrt(22500 + dot(at - mic, at - mic)); };
        v->left = distance(ears[0]); v->right = distance(ears[1]);
        const uint32_t seed = ++count * 7919u;
        for (int k = 0; k < N; ++k) {
            const Mode& m = modes[k];
            if (!(m.hz > 20 && m.hz < .44f * rate)) continue;
            const float u = World::some(seed + uint32_t(k) * 31u);
            const float angle = 6.2831853f * m.hz * (1 + spread * (u - .5f)) / rate;
            const float r = s88m::exp(-m.rate / rate);
            v->c[k] = s88m::cos(angle) * r;
            v->s[k] = s88m::sin(angle) * r;
            v->re[k] = a * m.weight * (u > .5f ? 1.f : -1.f);
            v->peak = std::max(v->peak, std::fabs(v->re[k]));
        }
    }

    void part(const Part& p, Vec at, int delay, float amp) {
        const Solid& s = p.solid;
        const Stuff stock = made(p.of);
        const float speed = std::sqrt(stock.stiff * 1e10f / stock.dense);
        if (s.pipe() && p.of == Of::ALUMINIUM) {
            // Free-free Euler-Bernoulli modes. I/A = (Ro² + Ri²)/4.
            // The resonator has one stopped end and one open mouth.
            const float l = 2 * s.half.z, r = s.radius, ri = std::max(0.f, r - .1f);
            const float f = 3.5608f * speed * .5f * std::sqrt(r*r + ri*ri) / (l*l);
            const float air = 8575 / (l + .61f * r);
            excite(at, delay, amp, {{f,5,1},{2.7565f*f,9,.53f},{5.404f*f,15,.27f},{8.933f*f,22,.18f},
                {air,14,.65f},{3*air,30,.25f},{154,38,.48f},{83,21,.4f}}, .002f);
        } else if (p.of == Of::ROSEWOOD && s.shape == Solid::BOX) {
            // The undercuts tune the 36..21 cm blanks over three octaves.
            const float f = 130.813f * s88m::exp2((36 - 2*s.half.y) * .2f);
            excite(at, delay, amp, {{f,14,1},{4*f,34,.55f},{9.8f*f,68,.35f},{132,36,.4f}});
        } else {
            const float l = 2 * std::max({s.half.x,s.half.y,s.half.z,s.radius,1.f});
            const float t = 2 * (s.radius > 0 ? s.radius : std::min({s.half.x,s.half.y,s.half.z}));
            const float f = 1.028f * t * speed / (l*l);
            const float d = 6 + 500 * stock.loses;
            excite(at, delay, amp, {{f,d,1},{2.76f*f,2*d,.6f},{5.4f*f,3*d,.4f},{7600/l,28,.6f},
                {97,23,.68f},{233,44,.37f},{781,73,.2f}}, .14f);
        }
    }

    void frame(const Kind& k, Vec at, int delay, float amp, float hard) {
        const auto is = [&](const char* name) { return !std::strcmp(k.id,name); };
        if (is("piano")) {
            // Distributed load over the plate, rim, two bridge spans and floor.
            excite(at, delay, amp, {{34,1.6f,1.24f},{49,1.9f,1.3f},{63,3,.8f},{88,8,.62f},
                {124,9,.56f},{189,12,.46f},{323,24,.42f},{531,41,.28f}}, .1f);
            excite(at, delay, amp, {{45,.17f,.14f},{71,.22f,.14f},{117,.27f,.15f},{176,.34f,.13f},
                {256,.44f,.11f},{391,.56f,.09f},{742,.8f,.06f},{1321,1.3f,.05f}}, .055f);
        } else if (is("kick") || is("snare")) {
            const float f = is("kick") ? 51.f : 144.f;
            if (is("snare"))
                excite(at, delay, amp, {{326,26,.54f},{470,38,.48f},{817,27,.54f},{1043,34,.48f},
                    {1722,52,.57f},{2140,50,.49f},{3539,47,.43f},{4571,62,.36f}}, .2f);
            excite(at, delay, amp, {{f,5,1},{f*1.59f,8,.81f},{f*2.14f,11,.55f},{f*2.3f,16,.4f},
                {91,17,.65f},{482,26,.3f},{863,33,.29f},{1920,62,.23f}});
        } else if (is("saxophone") || is("trombone")) {
            const float f = is("saxophone") ? 119.f : 86.f;
            excite(at, delay, amp, {{613,7,.34f},{636,4,.34f},{942,8,.32f},{1542,7,.32f},
                {1766,8,.3f},{2382,16,.23f},{3277,25,.19f},{4335,37,.15f}}, .26f);
            excite(at, delay, amp, {{f,6,.89f},{f*2.12f,7,.58f},{f*3.79f,5,.44f},{f*5.65f,4,.46f},
                {f*9.12f,3,.31f},{f*13.4f,6,.28f},{f*17.77f,9,.22f},{f*23.3f,11,.13f}}, .036f);
        } else if (is("guitar") || is("cello")) {
            const float f = is("guitar") ? 102.f : 73.f;
            excite(at, delay, amp, {{f,6,1},{1.51f*f,9,.81f},{2.3f*f,13,.67f},{3.41f*f,22,.54f},
                {421,25,.44f},{891,43,.34f},{1480,59,.33f},{2217,76,.26f}}, .08f);
            if (is("guitar")) excite(at, delay, amp, {{82.4f,2,.32f},{110,2.1f,.29f},{146.83f,2.4f,.28f},
                {196,2.8f,.24f},{247,3,.22f},{329.63f,3.8f,.2f},{659,5,.14f},{980,8,.11f}}, .08f);
            else excite(at, delay, amp, {{65.41f,1.8f,.42f},{98,2,.36f},{146.83f,2.5f,.29f},{220,3,.26f},
                {294,4,.2f},{441,5,.16f},{661,6,.15f},{881,8,.1f}}, .06f);
        } else {
            const float f = 8700 / std::max(20.f, k.h);
            excite(at, delay, amp, {{f,7,1},{1.45f*f,9,.86f},{2.31f*f,11,.54f},{3.9f*f,15,.5f},
                {5.33f*f,16,.36f},{8.12f*f,22,.32f},{12.03f*f,25,.29f},{19.1f*f,28,.23f}}, .12f);
        }
        // Split across the grain. Short bending waves reach the
        // adjacent joints after traversing the case. Each interface
        // sheds some of the energy into a different set of modes.
        if (!is("saxophone") && !is("trombone")) {
            const float span = .01f * std::max(k.h,k.w);
            const float crossing = span / 220; // group velocity, m/s
            for (int joint = 1; joint <= 3; ++joint) {
                const float path = float(joint);
                const float f = (357 + 261 * World::some(count * 73u)) / std::sqrt(span);
                excite(at, delay + int(rate * path * crossing), amp * hard * .64f / path,
                    {{f,58,.68f},{f*1.65f,67,.64f},{f*2.77f,77,.7f},{f*3.56f,92,.59f},
                    {f*5.26f,104,.6f},{f*7.69f,128,.43f},{f*9.91f,160,.37f},{f*14.62f,213,.3f}}, .33f);
            }
        }
        // Fast local deformation at the joint. Short modes give the
        // split an edge without a noise source.
        excite(at, delay, amp * hard, {{131,37,.55f},{289,46,.61f},{397,65,.55f},{691,76,.49f},
            {1034,92,.44f},{1970,122,.43f},{2641,158,.33f},{3876,217,.25f}}, .35f);
    }
public:
    void reset(float sr) {
        rate = sr; count = 0;
        for (auto& v : voices) v.peak = 0;
        for (auto& q : recent) q = {};
    }
    void listen(const Vec* mic) { ears[0] = mic[0]; ears[1] = mic[1]; }
    bool quiet() const { for (auto& v : voices) if (v.peak > 0) return false; return true; }
    void rolling(const Moving& m, Vec at, float speed) {
        const float a = .0023f * speed * std::sqrt(m.grams / (1000 + m.grams));
        excite(at, 0, a, {{47,11,.7f},{68,14,.68f},{89,21,.62f},{126,28,.34f},
            {158,37,.27f},{204,43,.2f},{417,65,.13f},{1183,67,.15f}}, .24f);
    }
    void collision(const World& w, const Strike& s, const Moving& m, const Moving& o, float work) {
        if (!(work > .012f) || s.speed < 16 || m.flung || o.flung) return;
        const double time = (double(w.now) * STEP + s.when) / rate;
        const auto side = [&](const Moving& body, int id, int index, Of material, Of other) {
            if (id < 0 || body.slot < 0 || !body.on) return;
            const Kind* k = w.put[body.slot].kind;
            if (!k || !(body.piece || body.whole)) return;
            auto& last = recent[id];
            if (time < last.time || time - last.time > .052) last = { time, 0 };
            if (last.work >= work) return;
            const float added = work - last.work;
            last.work = work;
            const float kg = std::max(.001f, body.grams * .001f);
            const float stiffness = std::sqrt(made(other).stiff / std::max(.2f,made(material).stiff));
            const float coupling = std::sqrt(2 * stiffness / (1 + stiffness));
            const int when = int(s.when);
            if (body.piece) {
                if (body.like && index >= 0 && index < body.like->parts && work > .037f)
                    part(body.like->part[index], s.at, when, (body.rim > 0 ? .42f : .07f) *
                         coupling * std::sqrt(added * kg / ((kg + 1) * (1 + work / 4))));
                return;
            }
            const float area = std::sqrt(k->w * k->d);
            const float radiation = std::sqrt(area / (area + 30));
            // A bell radiates from the flare, a drum or soundboard
            // from its whole face. A broken frame loses the air spring.
            const auto is = [&](const char* name) { return !std::strcmp(k->id, name); };
            // Approximate radiating spans in cm. The two faces of
            // an open case and a pair of heads act in parallel.
            const float span = is("saxophone") ? 12.f : is("trombone") ? 25.f :
                is("snare") ? 44.f : is("cello") ? 55.f : is("guitar") ? 42.f :
                is("kick") ? 28.f : is("piano") ? 154.f : .66f * area;
            const float aperture = span / 41 * std::sqrt(3000 / (1400 + kg * 600));
            const float energy = std::sqrt(added) / std::sqrt(1 + std::sqrt(work / 12));
            const float a = .43f * coupling * radiation * energy * aperture / std::sqrt(1 + kg / 41);
            // A stripped frame has less radiating surface. Estimate it
            // from the remaining mass at constant sheet thickness.
            const float fraction = std::min(1.f, body.grams / std::max(1.f,k->grams));
            const float exposed = w.bodies->level(body.slot) >= BROKEN ? .36f * std::sqrt(fraction) : 1.f;
            frame(*k, s.at, when, a * exposed, .75f + .25f * coupling);
        };
        side(m,s.body,s.part,s.of,s.stuff);
        side(o,s.other,s.on,s.stuff,s.of);
    }
    template<class Sum> void play(float* l, float* r, int n, bool end, Sum sum) {
        for (auto& v : voices) if (v.peak > 0) {
            const int from = std::min(n, v.delay);
            v.delay -= from;
            if (from == n) continue;
            float out[STEP];
            const float peak = sum(v.re,v.im,v.c,v.s,N,out,n-from,end);
            for (int i = from; i < n; ++i) {
                l[i] += v.left * out[i-from];
                r[i] += v.right * out[i-from];
            }
            if (end) v.peak = peak < 1.e-6f ? 0 : peak;
        }
    }
};
}
