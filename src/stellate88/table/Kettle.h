// Chipmunk. The track hands its voice to SingingBody outside SPL.
#pragma once
#include "SingingBody.h"
#include "Rough.h"

namespace s88::tabletop {
class Kettle final : public Vessel<dials::kettle> {
    static constexpr SingingProfile shell = {
        { { 584.f, 0.170f, 0.025f, 0.35f },
          { 1230.f, 0.131f, 0.020f, 0.30f },
          { 2170.f, 0.092f, 0.015f, 0.25f } },
        3, 3.0f, 58.f, 0.f, 1900.f, 23.f, 1.f
    };
    const SingingProfile& profile() const override { return shell; }

    // The boot dents the pot. The lid goes up on edge and rolls on its rim.
    static constexpr float end = 1.3f;
    bool shed(World& w, uint8_t fault, const Blow& q, float force) override {
        if (fault != FAULT_CRACK) return false;
        b.lid = { .0001f, 24.f, 106*force, 0, 112*force };
        b.crackTimer = b.gaspTimer = b.missTimer = 0;
        whistle = flow = 0;
        if (!w.unheard(int(q.when))) {
            floor.contact(.075f*force, .47f, .18f, .88f, q.n, int(q.when));
            floor.rattle(.021f*force, .22f, 3, q.n);
        }
        return true;
    }

    void step(World& w) override {
        SingingBody::step(w);
        auto& l = b.lid;
        if (l.age == 0 || l.age >= end) return;
        const float dt = w.dt;
        l.age = std::min(end, l.age + dt);
        const float lean = unit((1.08f-l.age)*2);
        l.tilt = 1.52f*std::min(unit(4*l.age), lean);
        l.speed = std::max(0.f, l.speed-104*dt);
        l.along += dt*l.speed;
        const float before = l.spin;
        l.spin += dt*(l.speed/9 + 65*(1-lean)*unit(lean*6));
        const float low = 9*s88m::sin(l.tilt);
        l.rise -= 981*dt;
        l.height += l.rise*dt;
        if (l.height <= low) {
            l.height = low;
            if (l.rise < -24) {
                if (!w.silent) floor.contact(.043f*unit(-l.rise/190), 2.4f,
                    .86f, .34f, uint32_t(w.now));
                l.rise *= -.34f;
            } else l.rise = 0;
            // Four high spots on the rim. Closer and lighter as it falls flat.
            if (!w.silent && int(before/1.5708f) != int(l.spin/1.5708f))
                floor.contact(.016f*(.38f+lean), 2.8f, .74f, .21f, uint32_t(w.now));
        }
    }

    int more(uint8_t* to, int most) const override {
        const auto& l = b.lid;
        if (l.age == 0 || most<4) return 0;
        to[0] = uint8_t(1+4*l.along);
        to[1] = uint8_t(6*l.height);
        to[2] = uint8_t(160*l.tilt);
        to[3] = uint8_t(8*l.spin);
        return 4;
    }

    Rough<36> floor;
    float whistle = 0, flow = 0;

    void provision(double rate) override {
        floor.provision(rate, .16f);
        SingingBody::provision(rate);
    }
    void reset() override {
        SingingBody::reset();
        whistle = flow = 0;
        floor.reset();
    }
    bool quiet() const override {
        return (b.lid.age == 0 || b.lid.age >= end) && floor.quiet() && SingingBody::quiet();
    }

    void play(World& w, const Sound& in, Sound& out, int n) override {
        SingingBody::play(w,in,out,n);
        const float age = b.lid.age;
        if (age > 0 && age < .61f) {
            // A little of the sung vowel stays in the spout.
            // As the pressure falls the resonance slides down with it.
            const float dt = 1.f/float(w.sr);
            for (int i=0; i<n; ++i) {
                const float t = age+(float(w.into+i))*dt;
                float& v = out.l[0][i];
                const float air = unit(1-t/.45f);
                const float k = dt*(1640+1780*air);
                flow += dt*(v*95*unit(1-10*t) - 9*flow) - k*whistle;
                whistle += k*flow;
                v *= 1-unit(7*t)*unit((.6f-t)*6);
                v += air*whistle;
                out.r[0][i] = v;
            }
        }
        floor.play(out.l[0],out.r[0],n,1,1);
    }
};
} // namespace s88::tabletop
