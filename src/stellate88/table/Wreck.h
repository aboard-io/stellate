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
        if (kind == DEBRIS) {
            // The larger pieces carry more momentum and flex more slowly.
            // Scale the broken span by the section that came loose. A
            // fitting rings longer than a splinter across the grain.
            const float size = std::min(1.f,a);
            const float span = std::clamp((extent.x + extent.y) / 300, .4f, 1.f);
            const float length = (.73f + .36f*random()) * (.8f + .2f*span + .35f*size);
            const float f = (heavy ? 88.f : wood ? 890.f : 2580.f) / (length*length);
            const float loss = (heavy ? 46.f : wood ? 510.f : 210.f) + f*(wood ? .46f : .09f);
            g->body.set(sr,f,loss,.94f);
            g->edge.set(sr,f*(2.2f+.8f*random()),1.6f*loss,.67f);
            g->air.set(sr,f*5.4f,3*loss,.45f);
            g->body.x = a*(heavy ? 1.76f : 2.1f);
            g->edge.x = a*.89f;
            g->air.x = a*.61f;
            const float tear = random();
            g->force = a*(heavy ? .58f : .58f + 1.6f*tear*tear);
            g->decay = s88m::exp(-(heavy ? 31 : 135 + 260*tear)/sr);
            g->grit = heavy ? .29f : wood ? 1.8f + 3.6f*tear*tear*tear*tear : 1.36f;
            g->life = int(sr*std::max(.032f,7/loss));
            return;
        }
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
        if (kind == JOINT) {
            g->body.set(sr,flex,88,.95f);
            g->body.x = 1.3f*a;
            g->edge.set(sr,flex*3.73f,179,.76f);
            g->grit = 1.4f;
            g->force *= .37f + 1.8f*random()*random();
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
            scattering = 2.41f + 1.75f*strain;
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
    float rub(int id, Vec p, float speed, float load, float bending = 0, float bore = 0, float rotation = 0) {
        const bool tube = bending > 0;
        Contact* g = surface;
        for (auto& q : surface) {
            if (q.life && q.id == id) { g = &q; break; }
            if (q.life < g->life) g = &q;
        }
        if (!g->life || g->id != id) {
            if (g->life > int(.024f*sr)) return 0;
            *g = {};
            g->id = id;
            g->seed = ++dice;
            g->body.set(sr,63 + 86*random(),105,.8f);
            g->edge.set(sr,tube ? bore : 320 + 400*random(),tube ? 43.f : 240.f,.76f);
            g->air.set(sr,tube ? bending : 1300 + 2300*random(),tube ? 33.f : 260.f,tube ? (bending < .43f*sr ? .69f : 0.f) : .44f);
            g->grit = tube ? 1.3f : 1.1f;
            g->decay = s88m::exp(-130 / sr);
        }
        locate(*g,p);
        // Frictional power proportional to normal force times slip speed.
        if (tube) {
            // Integrate distance in turns. A dent or a seam loads the
            // lip briefly. The bore and bending modes coast between taps.
            const float a = .009f * std::sqrt(speed*load/(load+2));
            g->force = std::max(g->force, a*(.21f+.58f*random()));
            g->life = int(.21f*sr);
            g->turn -= rotation;
            if (g->turn <= 0) {
                g->turn += .084f + 1.29f*random()*random();
                const float lip = random();
                const float tap = a*(.22f + 3.4f*lip*lip*lip);
                g->body.x += 1.75f*tap;
                g->edge.x += .6f*tap;
                if (bending < .43f*sr) g->air.x += .8f*tap;
                g->force += 2.55f*tap;
                return tap;
            }
            return 0;
        }
        const float a = .004f * std::sqrt(std::min(800.f,load * speed * .01f));
        const float rough = random();
        g->force = std::max(g->force, a * (.23f + rough*rough));
        g->life = int(.052f*sr);
        if (random() < speed * .00011f) g->force = (g->force + 1.35f*a)*.4f;
        return 0;
    }
    // Stick-slip as a loaded timber joint pulls open. Repeated slips
    // excite the same flexing span with uneven force and timing.
    void creak(Vec p, float load) {
        const float f = 102 + 148*random();
        float at = 0;
        const int slips = 3 + int(7*random());
        for (int i = 0; i < slips; ++i) {
            const float force = random();
            const float a = load*(.14f + 1.32f*force*force);
            grain(p,a,true,false,int(sr*at),JOINT,f*(.94f+.14f*random()));
            at += .002f + .068f*random()*random();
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
                const float loose = std::clamp((energy-.043f)*8,0.f,1.f);
                grain(p,loose*loose*(.45f + 1.21f*size*size)*std::sqrt(power)*(.46f + .54f*falling), random()<.77f, size>.72f, 0,DEBRIS);
                wait += sr * (.042f + 2.47f*random()*random()) / (107 * energy + 1);
            }
            energy *= 1 - float(span) / (sr*scattering);
            if (energy < .043f) energy = falling = 0;
        }
        if (split > 0) {
            interval -= float(span);
            if (interval <= 0) {
                // Truncated power law for crack size. Fracture runs along
                // fibres quickly, pausing at knots and glued joints.
                const float size = .08f / (.075f + random());
                grain(source,1.55f*size*std::sqrt(split),true,false,0,DEBRIS);
                interval += sr * (.002f + .057f * random()*random()) / std::sqrt(split);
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
