// Unresolved contacts. A plate releases a finite supply of loose hardware
// and broken wood. The solver still handles the large pieces individually.
#pragma once
#include "World.h"

namespace s88::tabletop {
class Wreck {
    struct Pole {
        float x = 0, y = 0, c = 0, s = 0, gain = 0;
        void set(float rate, float hz, float loss, float level) {
            const float a = 6.2831853f * std::min(.43f, hz / rate);
            const float r = s88m::exp(-loss / rate);
            c = r * s88m::cos(a); s = r * s88m::sin(a);
            gain = level * std::sqrt(12 * loss / rate);
        }
        float sample(float force) {
            const float next = x*c - y*s + gain*force;
            y = x*s + y*c;
            x = next;
            return y;
        }
    };
    static float noise(uint32_t& state) {
        state ^= state << 13; state ^= state >> 17; state ^= state << 5;
        return float(state >> 8) * (1.f / 8388608.f) - 1;
    }
    struct Contact {
        Pole body, edge, air;
        uint32_t seed = 0;
        float l = 0, r = 0, force = 0, decay = 0, grit = 0, low = 0;
        int life = 0, delay = 0, id = -1;
        void play(float* left, float* right, int n) {
            const int start = std::min(delay,n);
            delay -= start;
            const int count = std::min(n - start, life);
            life -= count;
            for (int i = start; i < start + count; ++i) {
                const float f = force * noise(seed);
                force *= decay;
                low += .57f * (f - low);
                const float v = body.sample(f) + edge.sample(f) + air.sample(f) + grit * low;
                left[i] += l * v;
                right[i] += r * v;
            }
        }
    } grains[48], surface[16];
    float sr = 48000, energy = 0, split = 0, wait = 0, interval = 0, falling = 0;
    uint32_t dice = 13579;
    Vec source, mic[2];
    float random() { return World::some(++dice); }
    void locate(Contact& g, Vec p) {
        const auto gain = [&](Vec ear) { return 235 / std::sqrt(22500 + dot(p-ear,p-ear)); };
        g.l = gain(mic[0]); g.r = gain(mic[1]);
    }
    void grain(Vec p, float a, bool wood, bool heavy, int delay) {
        Contact* g = grains;
        for (auto& q : grains) {
            if (!q.life) { g = &q; break; }
            if (q.life < g->life) g = &q;
        }
        *g = {};
        locate(*g,p);
        g->delay = delay;
        g->seed = ++dice;
        const float f = heavy ? 51 + 8 * random() : wood ? 430 + 660 * random() : 3600 + 1400 * random();
        const float loss = heavy ? 72 + 16*random() : wood ? 650 + 840*random() : 95 + 180*random();
        g->body.set(sr,f,loss,1);
        g->edge.set(sr,heavy ? 164.f : f*(1.7f + 1.6f*random()),loss*1.75f,.76f);
        g->air.set(sr,heavy ? 380 + 200*random() : 2900 + random()*5600,loss*3,heavy ? .63f : .56f);
        g->grit = heavy ? .46f : wood ? 4.7f : 2.2f;
        // Initial compression gives way to many asperities as
        // the two surfaces skid apart.
        g->body.x = a * (heavy ? 1.9f : wood ? 2.5f : 1.15f);
        g->edge.x = a*.6f;
        g->air.x = .5f*a;
        g->force = a * (heavy ? .72f : wood ? 1.1f : .5f);
        g->decay = s88m::exp(-(heavy ? 28.f : wood ? 185.f : 980.f) / sr);
        g->life = int(sr * (heavy ? .23f : wood ? .039f : .094f));
    }
public:
    void setup(float rate) { *this = {}; sr = rate; }
    void listen(const Vec* ears) { mic[0] = ears[0]; mic[1] = ears[1]; }
    void release(Vec p, float strain) {
        source = p;
        energy = std::min(1.f,energy + strain*strain);
        split = std::min(1.f,split + strain*strain);
        wait = interval = 0;
    }
    void crush(Vec p, float a, int delay, bool broad, bool hollow) {
        for (int i = 0; i < 7; ++i) {
            const float force = a*(.26f + .21f*random());
            // A broad board flexes and returns against the floor. Split
            // work between first contact and the returns of its far edges.
            const float travel = random();
            grain(p,hollow ? .49f*force : broad ? .7f*force : force,true,i<4,delay + int(sr*travel*.086f));
            if (broad) {
                const auto saved = dice;
                dice ^= 0xcaf3a37u;
                grain(p,(hollow ? .8f : .65f)*force,true,i<5,delay + int(sr*((hollow ? .087f : .055f) + .086f*random())));
                grain(p,(hollow ? .83f : .5f)*force,true,i<4,delay + int(sr*((hollow ? .168f : .126f) + .067f*random())));
                dice = saved;
            }
        }
    }
    void rub(int id, Vec p, float speed, float load, float bending = 0, float bore = 0) {
        const bool tube = bending > 0;
        Contact* g = surface;
        for (auto& q : surface) {
            if (q.life && q.id == id) { g = &q; break; }
            if (q.life < g->life) g = &q;
        }
        if (!g->life || g->id != id) {
            if (g->life > int(.024f*sr)) return;
            *g = {};
            g->id = id;
            g->seed = ++dice;
            g->body.set(sr,63 + 86*random(),105,.8f);
            g->edge.set(sr,tube ? bending : 320 + 400*random(),tube ? 175.f : 240.f,.76f);
            g->air.set(sr,tube ? 2.7565f*bending : 1300 + 2300*random(),260,.44f);
            g->grit = tube ? 1.0f : 1.1f;
            g->decay = s88m::exp(-130 / sr);
        }
        locate(*g,p);
        // Frictional power proportional to normal force times slip speed.
        // A rolling rim samples new asperities per cm of travel.
        const float a = tube ? .00105f * speed * std::sqrt(load / (load + 5)) :
            .009f * std::sqrt(std::min(800.f,load * speed * .01f));
        const float rough = random();
        g->force = std::max(g->force, a * (.23f + rough*rough));
        g->life = int(.052f*sr);
        if (random() < speed * .00011f) {
            g->force += 1.35f*a;
            if (tube) grain(p, .29f*a, false, false, int(.006f*sr));
            else g->force *= .4f;
        }
        if (tube && bore > 0 && rough < .006f) g->air.set(sr,bore,130,.13f);
        else if (tube && rough > .97f) g->air.set(sr,2.7565f*bending,260,.44f);
    }
    void advance(int span) {
        if (energy > 0) {
            // The nearest splinters arrive at once. More of the action
            // reaches the floor as it falls through the depth of the case.
            falling += (1 - falling) * float(span) / (.087f * sr);
            wait -= float(span);
            if (wait <= 0) {
                // The number still falling and typical impact energy both
                // decline. Masses range from screws to sections of lid.
                const float size = random(), power = std::sqrt(energy);
                Vec p = source + Vec{190*random()-95,150*random()-75,0};
                grain(p,(.247f + .38f*size*size)*std::sqrt(power)*(.46f + .54f*falling), random()<.77f, size>.72f, 0);
                wait += sr * (.08f + 2.1f*random()*random()) / (215 * energy + 3);
            }
            energy *= 1 - float(span) / (sr*3.22f);
            if (energy < .035f) energy = falling = 0;
        }
        if (split > 0) {
            interval -= float(span);
            if (interval <= 0) {
                // Truncated power law for crack size. Fracture runs along
                // fibres quickly, pausing at knots and glued joints.
                const float size = .08f / (.075f + random());
                grain(source,.91f*size*std::sqrt(split),true,false,0);
                interval += sr * (.0005f + .016f * random()*random()) / std::sqrt(split);
            }
            split *= 1 - float(span) / (sr*.35f);
            if (split < .008f) split = 0;
        }
    }
    bool quiet() const {
        if (energy > 0 || split > 0) return false;
        for (auto& q : surface) if (q.life) return false;
        for (auto& q : grains) if (q.life) return false;
        return true;
    }
    void play(float* l, float* r, int n) {
        for (auto& q : surface) if (q.life) q.play(l,r,n);
        for (auto& q : grains) if (q.life) q.play(l,r,n);
    }
};
}
