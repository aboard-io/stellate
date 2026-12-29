// Radiation from loose instruments and their parts. Contact work drives
// modal velocities, independent of pickup gain or the player's dynamics.
#pragma once
#include "Wreck.h"

namespace s88::tabletop {
class Crash {
    Wreck wreck, floorWave;
    static constexpr int N = 8;
    struct Voice {
        float re[N] = {}, im[N] = {}, c[N] = {}, s[N] = {};
        float left = 0, right = 0, peak = 0;
        int delay = 0;
    } voices[48];
    struct Mode { float hz, rate, weight; }; // amplitude loss in nepers/s
    float rate = 48000, drive = 0, recovery = 0, bearing = 0, knee = 1;
    Vec ears[2];
    uint32_t count = 0;
    struct Cluster { double time = -1, first = -1; float work = 0; bool slab = false; } recent[MOST_BODIES];

    void excite(Vec at, int delay, float a, const Mode (&modes)[N], float spread = .02f) {
        if (!(a > .0001f)) return;
        Voice* v = voices;
        for (auto& q : voices) {
            if (q.peak == 0) { v = &q; break; }
            if (q.peak < v->peak) v = &q;
        }
        if (v->peak > a) return;
        *v = {};
        v->delay = std::max(0, delay);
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
            // The side strike bends the wall, only partly pumping
            // the bore. Both lips drive the short floor response.
            excite(at,delay,2.15f*amp,{{f,13,.92f},{2.7565f*f,21,.77f},
                {5.404f*f,32,.48f},{8.933f*f,51,.33f},{air,24,.39f},
                {2*air,38,.29f},{124,38,1.18f},{257,45,1.07f}},.007f);
        } else if (p.of == Of::ROSEWOOD && s.shape == Solid::BOX) {
            // The undercuts tune the 36..21 cm blanks over three octaves.
            const float f = 130.813f * s88m::exp2((36 - 2*s.half.y) * .2f);
            excite(at, delay, amp, {{f,14,1},{4*f,34,.55f},{9.8f*f,68,.35f},{132,36,.4f}});
        } else {
            const float l = 2 * std::max({s.half.x,s.half.y,s.half.z,s.radius,1.f});
            const float t = 2 * (s.radius > 0 ? s.radius : std::min({s.half.x,s.half.y,s.half.z}));
            const float f = 1.028f * t * speed / (l*l);
            // A fractured board loses energy on every flexure. A constant
            // time loss here turned short plywood staves into chimes.
            const float eta = int(p.of) < stuff::MANY ? stuff::loss(int(p.of),f) : stock.loses;
            const float d = 9 + 3.14159265f * f * (eta + (stock.across < .9f ? .014f : .003f));
            const float corner = stock.across < .9f ? 390.f : 6500.f;
            const float edge = corner / (corner + f);
            excite(at, delay, amp, {{f,d,edge},{2.76f*f,2*d,.6f*edge},{5.4f*f,3*d,.4f*edge},{7600/l,45,.6f},
                {97,23,.68f},{233,44,.37f},{781,73,.2f}}, .14f);
        }
    }

    void frame(const Kind& k, Vec at, int delay, float amp, float hard, bool supported, bool floor, bool normal) {
        // Effective panel span and wave impedance of the assembly.
        // Weight by solid volume so a thin metal fitting does not turn
        // the entire wooden enclosure into a bell.
        float volume = 0, density = 0, loss = 0, modulus = 0;
        for (int i = 0; i < k.parts; ++i) {
            const float v = k.solids[i].volume();
            const auto stock = made(k.madeOf(i));
            volume += v;
            density += v * stock.dense;
            loss += v * stock.loses;
            modulus += v * stock.stiff;
        }
        const auto stock = made(k.madeOf(0));
        density = volume > 0 ? density / volume : stock.dense;
        loss = volume > 0 ? loss / volume : stock.loses;
        modulus = volume > 0 ? modulus / volume : stock.stiff;
        const float span = std::sqrt(std::max(1.f, (k.w*k.d + k.h*(k.w+k.d))/3));
        const float bright = std::clamp((density - .7f)/4, 0.f, 1.f);
        const float support = supported ? 1.f : .66f;
        const float wave = std::sqrt(std::max(.01f,modulus) / density);
        const float f = std::clamp(1050 * wave / span, 88.f, 280.f);
        // Contact damps the shell and splits the nearly degenerate pairs.
        // The floor takes the slow part of the impulse, regardless of key.
        (normal ? floorWave : wreck).crush(at,amp * 1.45f,delay,span,bright,floor);
        amp *= floor ? .11f : .72f;
        excite(at,delay,amp,{{38,19,.68f},{54,22,.7f},{76,28,.6f},{88,34,.46f},
            {f,49,.55f},{1.73f*f,67,.49f},{2.9f*f,73,.5f},{5.1f*f,85,.4f}},.41f);
        for (int band = 0; band < 3; ++band) {
            const float base = (1.95f*f + 175*bright) * (1 + .63f * float(band));
            const float d = (28 + std::min(28.f,loss*1700)) * support + float(band)*9;
            excite(at,delay + int(rate * .005f * float(band)),amp * hard * (.56f + .17f*bright),
                {{base,d,.62f},{1.24f*base,d,.56f},{1.89f*base,d,.52f},{2.68f*base,d,.5f},
                 {3.45f*base,d*1.3f,.43f},{4.73f*base,d*1.6f,.39f},{6.51f*base,d*2,.38f},{8.9f*base,d*2,.29f}},.47f);
        }
    }
public:
    void forget(int id) { recent[id] = {}; }
    void newRound() { for (auto& q : recent) q = {}; }
    void reset(float sr) {
        rate = sr; count = 0; drive = bearing = 0;
        recovery = s88m::exp(-.8f/sr);
        floorWave.setup(sr);
        wreck.setup(sr);
        for (auto& v : voices) v.peak = 0;
        newRound();
    }
    // Input transformer of the frame pickup only. Its overload follows
    // contact pressure. The room and the mechanical pickup stay separate.
    void pickup(float* l, float* r, int n, float knocks, float* transfer) {
        const float gain = 25 * knocks;
        float slabL[STEP] = {}, slabR[STEP] = {};
        if (!floorWave.quiet()) floorWave.play(slabL,slabR,n);
        const float direct = gain / std::sqrt(1 + gain*gain);
        for (int i = 0; i < n; ++i) {
            drive *= recovery;
            bearing *= recovery;
            if (drive < 1e-20f) drive = 0;
            if (bearing < 1e-20f) bearing = 0;
            // Under full compression most energy goes straight through the
            // slab. Recover bridge radiation as the pressure comes off.
            const float release = std::clamp((.82f-bearing)*6,0.f,1.f);
            transfer[i] = direct * release*release;
            if (l[i] == 0 && r[i] == 0 && slabL[i] == 0 && slabR[i] == 0) continue;
            const float input = gain * drive;
            const float trim = gain / std::sqrt(1 + input*input);
            // The first compression wave travels through the floor.
            // Keep it separate from the later, incoherent returns so
            // splinters cannot steal the attack or set its gain.
            const float contact = bearing / (.04f + bearing);
            const auto output = [&](float v, float slab) {
                const float a = trim * v, b = direct * slab;
                return (1 - .98f * contact) * a / std::sqrt(1 + .46f * a*a)
                     + b / std::sqrt(1 + knee * b*b);
            };
            l[i] = output(l[i],slabL[i]);
            r[i] = output(r[i],slabR[i]);
        }
    }
    void listen(const Vec* mic) { wreck.listen(mic); floorWave.listen(mic); ears[0] = mic[0]; ears[1] = mic[1]; }
    bool quiet() const { if (!wreck.quiet() || !floorWave.quiet()) return false; for (auto& v : voices) if (v.peak > 0) return false; return true; }
    void advance(int span) { wreck.advance(span); }
    void crush(Vec at, float load) { wreck.crush(at,load*1.8f,0,98,.74f,false); }
    void fracture(Vec at, float strain, Vec size = {}, bool splinters = false) {
        wreck.release(at,strain,size,splinters);
        for (int j = 0; j < 6; ++j) {
            const float f = (180 + 225 * float(j)) * (.65f + .65f*World::some(count));
            excite(at,int(rate * .014f * float(j) * World::some(count+13)),.51f*strain,
                {{f,42,.48f},{1.18f*f,52,.39f},{1.57f*f,48,.4f},{1.91f*f,73,.32f},
                 {2.38f*f,64,.32f},{3.1f*f,88,.28f},{3.63f*f,96,.25f},{4.21f*f,110,.24f}},.31f);
        }
    }
    void creak(Vec at, float load) { wreck.creak(at,load); }
    void tear(Vec p, float force, bool action) { wreck.tear(p,force,action); }
    void scrape(int id, Vec at, float speed, float load, bool iron, float dt) {
        if (iron) wreck.rub(id+MOST_BODIES,at,speed,load,0,0,speed*dt,true);
        else wreck.rub(id,at,speed,load);
    }
    void rolling(int id, const Moving& m, Vec at, float speed, float dt) {
        if (!m.like || !m.parts || __builtin_ctz(m.parts) >= m.like->parts || !(m.rim > 0)) return;
        const auto& part_ = m.like->part[__builtin_ctz(m.parts)];
        if (part_.of != Of::ALUMINIUM || !part_.solid.pipe()) return;
        const float len = 2 * part_.solid.half.z, r = m.rim, inner = std::max(0.f,r-.1f);
        const auto stock = made(part_.of);
        const float f = 1.7804f * std::sqrt(stock.stiff * 1e10f / stock.dense) * std::sqrt(r*r + inner*inner) / (len*len);
        const float tilt = std::fabs(along(m.is.turn,{0,0,1}).z);
        const float bore = 17150/(len+1.22f*r);
        const float tap = wreck.rub(id,at,speed,m.grams*.00981f*(1-tilt),f,bore,
                                    speed * dt / (6.2831853f*r));
        if (tap > .024f) {
            excite(at,0,1.17f*tap,{{f,26,.53f},{2.7565f*f,23,.69f},
                {5.404f*f,42,.48f},{8.933f*f,67,.36f},{2*bore,45,.23f},
                {3*bore,56,.22f},{168,51,.81f},{381,72,.61f}},.008f);
        }
    }
    void collision(const World& w, const Strike& s, const Moving& m, const Moving& o, float work) {
        const bool clink = m.rim > 0 && o.rim > 0;
        const bool tube = (m.rim > 0 && s.of == Of::ALUMINIUM) ||
                          (o.rim > 0 && s.stuff == Of::ALUMINIUM);
        if (!(work > (clink || tube ? .0003f : .012f)) || s.speed < (tube ? 6 : 16) || m.flung || o.flung) return;
        const double time = (double(w.now) * STEP + s.when) / rate;
        const auto side = [&](const Moving& body, int id, int index, Of material, Of other) {
            if (id < 0 || body.slot < 0 || !body.on) return;
            const Kind* k = w.put[body.slot].kind;
            if (!k || !(body.piece || body.whole)) return;
            const float kg = std::max(.001f, body.grams * .001f);
            // Contacts split among several feet have a single incoming
            // normal velocity, independent of the solver's impulse split.
            const bool floor = body.whole && s.other < 0 && s.slot < 0 && s.normal.z > .6f;
            const float incident = floor ? .5e-4f * kg * s.v.z*s.v.z : 0;
            const float slide = std::min(1.f, (s.v.x*s.v.x + s.v.y*s.v.y) / 160000);
            const float joules = incident > 0 ? incident : work;
            auto& last = recent[id];
            if (last.first < 0 || time < last.time) last.first = time;
            if (time < last.time - .01 || time - last.time > (tube ? .024 : last.slab ? .30 : .052)) {
                last.time = time;
                last.slab = floor;
                last.work = 0;
            }
            if (last.work >= joules) return;
            const float added = joules - last.work;
            last.work = joules;
            const float stiffness = std::sqrt(made(other).stiff / std::max(.2f,made(material).stiff));
            const float coupling = std::sqrt(2 * stiffness / (1 + stiffness));
            const int when = int(s.when);
            if (body.piece) {
                if (w.thing[body.slot])
                    w.thing[body.slot]->detached(body.form,body.parts,std::sqrt(added));
                if (body.like && index >= 0 && index < body.like->parts && (clink || tube || work > .037f))
                    part(body.like->part[index], s.at, when, (body.rim > 0 && material == Of::ALUMINIUM ? (clink ? 2.1f : 1.15f) : .07f) *
                         coupling * std::sqrt(added * kg / ((kg + 1) * (1 + work / 4))));
                return;
            }
            const float pressure = std::sqrt(added);
            const float share = std::sqrt(joules);
            const float area = k->w*k->d;
            // A light, broad panel radiates efficiently on contact.
            const float gain = std::clamp(area/(kg*720), .97f, 2.f) * (time - last.first > .5 ? .12f : 1.f);
            const float sweep = 1 + std::min(.60f,s.speed*s.speed / 360000);
            const bool normal = floor && slide < .1f && time == last.first;
            // At glancing incidence the separated edges also take
            // opposing impulses. The bending moment grows with span.
            const float lever = 1 + slide*std::clamp((std::sqrt(area)-75)/100,0.f,.55f);
            const float a = normal ? .16f * pressure / std::sqrt(1 + share/10) : floor ? (.059f + .36f * slide) * pressure / std::sqrt(1 + share/13) :
                .335f * gain * sweep * pressure / std::sqrt(1 + share/2);
            drive = std::max(drive, share/(1.f + share));
            // Only the first landing can load the slab directly. A
            // different frame starts with its own contact energy.
            if (time == last.first) bearing = normal ? 1.f : 0.f;
            // The floor carries progressively more of a heavy impact
            // as the feet bottom out and the entire case bears on it.
            if (normal) knee = 1 + 3 / (1 + incident / 15000);
            const Vec centre = {body.is.at.x, body.is.at.y, s.at.z};
            // The first hard contact on a falling rack jars the pipes
            // against the rail before the straps part. Sample along
            // both rows. The bending wave reaches the far end last.
            if (body.launched && work > 8 && time-last.first < .18) {
                for (int row = 0; row < k->forms; ++row) {
                    const Form& rack = k->form[row];
                    if (rack.parts < 2 || rack.part[0].of != Of::ALUMINIUM) continue;
                    for (int j = 0; j < rack.parts; j += 3) {
                        const Part& pipe = rack.part[j];
                        if (!pipe.solid.pipe()) continue;
                        const Vec at = point(body.is,pipe.solid.centre);
                        const float distance = length(at-s.at);
                        part(pipe,at,when+int(rate*distance/3200),
                            .38f*pressure/std::sqrt(1+distance/24));
                    }
                }
            }
            frame(*k, floor ? centre : s.at, when, lever*a, .75f + .25f * coupling, body.supported || floor, floor && slide < .1f, normal);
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
