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
        float turn = 0, l = 0, r = 0, force = 0, decay = 0, grit = 0, low = 0;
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
    float sr = 48000, scattering = 0, energy = 0, split = 0, wait = 0, interval = 0, falling = 0;
    uint32_t dice = 13579;
    Vec source, extent, mic[2];
    float random() { return World::some(++dice); }
    void locate(Contact& g, Vec p, bool slab = false) {
        const auto gain = [&](Vec ear) { const float r2 = dot(p-ear,p-ear);
            return slab ? 1170 / std::sqrt(810000 + r2) : 235 / std::sqrt(22500 + r2); };
        g.l = gain(mic[0]); g.r = gain(mic[1]);
    }
    enum ContactKind { PANEL, SLAB, DEBRIS, JOINT };
    void grain(Vec p, float a, bool wood, bool heavy, int delay, ContactKind kind = PANEL, float flex = 0) {
        Contact* g = grains;
        for (auto& q : grains) {
            if (!q.life) { g = &q; break; }
            if (q.force < g->force) g = &q;
        }
        // A quiet secondary contact must not erase a louder recoil
        // that has yet to reach the other side of the board.
        if (g->life && g->force > a) return;
        *g = {};
        locate(*g,p,kind == SLAB);
        g->delay = delay;
        g->seed = ++dice;
        const float f = heavy ? 51 + 8 * random() : wood ? 430 + 660 * random() : 3600 + 1400 * random();
        const float loss = heavy ? 72 + 16*random() : wood ? 650 + 840*random() : 95 + 180*random();
        // Individual shards span different lengths. A large piece can
        // rock against the floor with very little sliding friction.
        const float scale = kind == DEBRIS ? .58f + .98f*random() : 1.f;
        g->body.set(sr,f*scale,loss*scale,1);
        g->edge.set(sr,heavy ? 164.f*scale : f*(1.7f + 1.6f*random()),loss*1.75f,.76f);
        g->air.set(sr,heavy ? 380 + 200*random() : 2900 + random()*5600,loss*3,heavy ? .63f : .56f);
        g->grit = heavy ? .46f : wood ? 4.7f : 2.2f;
        // Initial compression gives way to many asperities as
        // the two surfaces skid apart.
        g->body.x = a * (heavy ? 1.9f : wood ? 2.5f : 1.15f);
        g->edge.x = a*.6f;
        g->air.x = .5f*a;
        g->force = a * (heavy ? .72f : wood ? 1.1f : .5f);
        g->decay = s88m::exp(-(heavy ? 28.f : wood ? 185.f : 980.f) / sr);
        if (kind == DEBRIS) {
            // The sharpest split is short. Leave space between those
            // few full-depth fractures for the beam to ring.
            const float torn = random();
            g->force *= heavy ? .5f : .28f + 4.9f*torn*torn*torn*torn;
            if (wood && !heavy) g->decay = s88m::exp(-(240 + 310*torn)/sr);
        }
        if (kind == JOINT) {
            g->body.set(sr,flex,92,.8f);
            g->edge.set(sr,flex*2.64f,130,.85f);
            g->grit = 1.15f;
        }
        g->life = int(sr * (kind == JOINT ? .11f : heavy ? .23f : wood ? .039f : .094f));
    }
public:
    void setup(float rate) { *this = {}; sr = rate; }
    void listen(const Vec* ears) { mic[0] = ears[0]; mic[1] = ears[1]; }
    void release(Vec p, float strain, Vec size, bool splinters) {
        extent = size;
        source = p;
        if (!splinters) {
            energy = std::min(1.f,energy + strain*strain);
            // More work scatters a load farther, lengthening the fall.
            scattering = 2.05f + 2.f*strain;
        } else if (energy > 0) energy = std::min(1.f,energy + .12f*strain*strain);
        split = std::min(1.f,split + strain*strain);
        wait = interval = 0;
    }
    void crush(Vec p, float a, int delay, float span, float bright, bool floor) {
        const float across = std::clamp(.0008f * span, .035f, .095f);
        for (int i = 0; i < 7; ++i) {
            const float force = a*(.26f + .21f*random());
            // Opposite edges recoil in succession. Larger frames take
            // longer to bring the far edge back against the surface.
            const bool wood = random() >= bright;
            if (floor) {
                // Compression waves in the slab outrun the flexing panel.
                grain(p,force,false,true,delay + int(sr*random()*.038f),SLAB);
                grain(p,.9f*force,false,true,delay + int(sr*(.045f + random()*.044f)),SLAB);
                grain(p,.25f*force,false,false,delay + int(sr*.038f*random()),SLAB);
                continue;
            }
            grain(p,.7f*force,wood,i<4,delay + int(sr*random()*.086f));
            grain(p,.65f*force,wood,i<5,delay + int(sr*(across + .086f*random())));
            grain(p,.5f*force,wood,i<4,delay + int(sr*(2*across + .067f*random())));
        }
    }
    void rub(int id, Vec p, float speed, float load, float bending = 0, float bore = 0, float rotation = 0) {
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
            g->edge.set(sr,tube ? bore : 320 + 400*random(),tube ? 48.f : 240.f,.76f);
            g->air.set(sr,tube ? bending : 1300 + 2300*random(),tube ? 68.f : 260.f,tube ? (bending < .43f*sr ? .69f : 0.f) : .44f);
            g->grit = tube ? .68f : 1.1f;
            g->decay = s88m::exp(-130 / sr);
        }
        locate(*g,p);
        // Frictional power proportional to normal force times slip speed.
        // A rolling rim samples new asperities per cm of travel.
        const float a = tube ? .00155f * speed * std::sqrt(load / (load + 5)) :
            .004f * std::sqrt(std::min(800.f,load * speed * .01f));
        // A slightly eccentric rim bears hardest once per revolution.
        // Integrate travelled angle, including deceleration and stops.
        g->turn += rotation;
        if (g->turn >= 1) {
            g->turn -= 1;
            g->body.x += a;
            g->edge.x += a*(.7f + 2*random());
            if (tube && bending < .43f*sr) g->air.x += 1.7f*a;
            g->turn += .35f*(random()-.5f);
        }
        const float rough = random();
        g->force = std::max(g->force, a * (.23f + rough*rough) * (tube ? .2f + 1.4f*g->turn*g->turn : 1.f));
        g->life = int(.052f*sr);
        if (random() < speed * (tube ? .00033f : .00011f)) {
            g->force += 1.35f*a;
            if (tube) {
                g->edge.x += 2.6f*a;
                if (bending < .43f*sr) g->air.x += 2.5f*a;
            }
            else g->force *= .4f;
        }
    }
    // Stick-slip as a loaded timber joint pulls open. Each slip
    // shortens the next hold and excites the same flexing span.
    void creak(Vec p, float load) {
        const float f = 165 + 295*random();
        float at = 0;
        for (int i = 0; i < 6; ++i) {
            const float a = load*(.16f + .4f*random());
            grain(p,a,true,false,int(sr*at),JOINT,f*(1+.012f*float(i)));
            at += (.009f + .022f*random()) * (1 - .1f*float(i));
        }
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
                Vec p = source + Vec{extent.x*(random()-.5f),extent.y*(random()-.5f),0};
                const float loose = std::clamp((energy-.035f)*8,0.f,1.f);
                grain(p,loose*loose*(.32f + 1.04f*size*size)*std::sqrt(power)*(.46f + .54f*falling), random()<.77f, size>.72f, 0,DEBRIS);
                wait += sr * (.08f + 2.1f*random()*random()) / (67 * energy + 1);
            }
            energy *= 1 - float(span) / (sr*scattering);
            if (energy < .035f) energy = falling = 0;
        }
        if (split > 0) {
            interval -= float(span);
            if (interval <= 0) {
                // Truncated power law for crack size. Fracture runs along
                // fibres quickly, pausing at knots and glued joints.
                const float size = .08f / (.075f + random());
                grain(source,1.55f*size*std::sqrt(split),true,false,0,DEBRIS);
                interval += sr * (.002f + .041f * random()*random()) / std::sqrt(split);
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
