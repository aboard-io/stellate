// Radiation from loose instruments and their parts. Contact work drives
// modal velocities, independent of pickup gain or the player's dynamics.
#pragma once
#include "Wreck.h"

namespace s88::tabletop {
class Crash {
    Wreck wreck;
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
    struct Cluster { double time = -1, first = -1; float work = 0; } recent[MOST_BODIES];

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
            // The resonator has two open ends after separation.
            const float l = 2 * s.half.z, r = s.radius, ri = std::max(0.f, r - .1f);
            const float f = 3.5608f * speed * .5f * std::sqrt(r*r + ri*ri) / (l*l);
            const float air = 17150 / (l + 1.22f * r);
            excite(at, delay, amp, {{f,24,1},{2.7565f*f,39,.73f},{5.404f*f,55,.57f},{8.933f*f,72,.38f},
                {air,46,.19f},{2*air,60,.12f},{154,58,.48f},{83,41,.4f}}, .056f);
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

    void frame(const Kind& k, Vec at, int delay, float amp, float hard, bool bearing) {
        const auto is = [&](const char* name) { return !std::strcmp(k.id,name); };
        const bool brass = is("saxophone") || is("trombone");
        const bool drum = is("kick") || is("snare");
        const bool grand = is("piano");
        const bool box = is("guitar") || is("cello") || is("marimba");
        const float support = bearing ? 1.f : .66f;
        const float f = brass ? 172.f : drum ? 105.f : 130.f;
        // Contact damps the shell and splits the nearly degenerate pairs.
        // The floor takes the slow part of the impulse, regardless of key.
        wreck.crush(at,amp * (grand ? .39f : box ? 1.72f : 1.49f),delay,box || is("kick"),is("cello"));
        // A shell against another solid loses energy through the contact
        // patch. A spreading dent also lengthens the initial impulse.
        amp *= is("cello") ? .43f : box ? .61f : drum ? .79f : .94f;
        excite(at,delay,amp,{{38,19,.68f},{54,22,.7f},{76,28,.6f},{88,34,.46f},
            {f,49,.55f},{1.73f*f,67,.49f},{2.9f*f,73,.5f},{5.1f*f,85,.4f}},.41f);
        for (int band = 0; band < (brass || drum ? 3 : 2); ++band) {
            const float base = (brass ? 490.f : drum ? 320.f : 230.f) * (1 + .63f * float(band));
            const float d = (brass ? 28.f : 48.f) * support + float(band)*9;
            excite(at,delay + int(rate * .005f * float(band)),amp * hard * (brass ? .73f : .56f),
                {{base,d,.62f},{1.24f*base,d,.56f},{1.89f*base,d,.52f},{2.68f*base,d,.5f},
                 {3.45f*base,d*1.3f,.43f},{4.73f*base,d*1.6f,.39f},{6.51f*base,d*2,.38f},{8.9f*base,d*2,.29f}},.47f);
        }
    }
public:
    void reset(float sr) {
        rate = sr; count = 0; wreck.setup(sr);
        for (auto& v : voices) v.peak = 0;
        for (auto& q : recent) q = {};
    }
    void listen(const Vec* mic) { wreck.listen(mic); ears[0] = mic[0]; ears[1] = mic[1]; }
    bool quiet() const { if (!wreck.quiet()) return false; for (auto& v : voices) if (v.peak > 0) return false; return true; }
    void advance(int span) { wreck.advance(span); }
    void fracture(Vec at, float strain) {
        wreck.release(at, strain);
        for (int j = 0; j < 6; ++j) {
            const float f = 740 + 413 * float(j);
            excite(at,int(rate * .007f * float(j)),.21f * strain,
                {{f,42,.48f},{1.18f*f,52,.39f},{1.57f*f,48,.4f},{1.91f*f,73,.32f},
                 {2.38f*f,64,.32f},{3.1f*f,88,.28f},{3.63f*f,96,.25f},{4.21f*f,110,.24f}},.31f);
        }
    }
    void scrape(int id, Vec at, float speed, float load) {
        wreck.rub(id,at,speed,load);
    }
    void rolling(int id, const Moving& m, Vec at, float speed) {
        if (!m.like || !m.like->parts) return;
        const auto& part_ = m.like->part[0];
        if (part_.of != Of::ALUMINIUM || !part_.solid.pipe()) return;
        const float len = 2 * part_.solid.half.z, r = m.rim, inner = std::max(0.f,r-.1f);
        const auto stock = made(part_.of);
        const float f = 1.7804f * std::sqrt(stock.stiff * 1e10f / stock.dense) * std::sqrt(r*r + inner*inner) / (len*len);
        wreck.rub(id,at,speed,m.grams*.00981f,f,17150/(len+1.22f*r));
    }
    void collision(const World& w, const Strike& s, const Moving& m, const Moving& o, float work) {
        const bool clink = m.rim > 0 && o.rim > 0;
        if (!(work > (clink ? .0003f : .012f)) || s.speed < 16 || m.flung || o.flung) return;
        const double time = (double(w.now) * STEP + s.when) / rate;
        const auto side = [&](const Moving& body, int id, int index, Of material, Of other) {
            if (id < 0 || body.slot < 0 || !body.on) return;
            const Kind* k = w.put[body.slot].kind;
            if (!k || !(body.piece || body.whole)) return;
            auto& last = recent[id];
            if (last.first < 0 || time < last.time) last.first = time;
            if (time < last.time || time - last.time > .052) {
                last.time = time;
                last.work = 0;
            }
            if (last.work >= work) return;
            const float added = work - last.work;
            last.work = work;
            const float kg = std::max(.001f, body.grams * .001f);
            const float stiffness = std::sqrt(made(other).stiff / std::max(.2f,made(material).stiff));
            const float coupling = std::sqrt(2 * stiffness / (1 + stiffness));
            const int when = int(s.when);
            if (body.piece) {
                if (body.like && index >= 0 && index < body.like->parts && (clink || work > .037f))
                    part(body.like->part[index], s.at, when, (body.rim > 0 ? .64f : .07f) *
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
            // A guitar flat on the slab radiates from its top alone.
            const float guitar = s.other < 0 && s.slot < 0 ? 51.f : 70.f;
            const float span = is("saxophone") ? 13.4f : is("trombone") ? 24.f :
                is("snare") ? 49.f : is("cello") ? 72.f : is("guitar") ? guitar :
                is("kick") ? 15.f : is("piano") ? 154.f : is("marimba") ? .75f * area : .66f * area;
            const float aperture = span / 41 * std::sqrt(3000 / (1400 + kg * 600));
            // A head or thin panel squeezed between other objects
            // loses energy into deformation of both surfaces.
            const bool squeezed = s.other >= 0 && (is("guitar") || is("kick"));
            const float yield = squeezed ? std::max(1.f, work / 7) : 1.f;
            const float energy = std::sqrt(added) / std::sqrt(yield + std::sqrt(work / 12));
            const float a = .43f * coupling * radiation * energy * aperture / std::sqrt(1 + kg / 41);
            // A stripped frame has less radiating surface. Estimate it
            // from the remaining mass at constant sheet thickness.
            const float fraction = std::min(1.f, body.grams / std::max(1.f,k->grams));
            const float exposed = w.bodies->level(body.slot) >= BROKEN ? .36f * std::sqrt(fraction) : 1.f;
            // A frame already down on a bearing has a smaller free span.
            const float free = body.supported && s.other >= 0 && !is("piano") ? .79f : 1.f;
            // After a thin soundbox has settled, both faces are loaded
            // when another body falls on it.
            const float faces = squeezed && time - last.first > .5 ? .61f : 1.f;
            frame(*k, s.at, when, a * exposed * free * faces, .75f + .25f * coupling, body.supported || s.other < 0);
        };
        side(m,s.body,s.part,s.of,s.stuff);
        side(o,s.other,s.on,s.stuff,s.of);
    }
    template<class Sum> void play(float* l, float* r, int n, bool end, Sum sum) {
        wreck.play(l,r,n);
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
