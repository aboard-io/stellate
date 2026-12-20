#include "AcousticMode.h"
#include "Model.h"
#include <cmath>

namespace s88::kind {
namespace {
// Reduced self-excited tongue. Flow supplies negative damping until the
// tongue crosses its slot. A pair of banks share one compliant air chamber.
struct Tongue {
    float x, v, a, b;
    double frequency;
    void tune(double hz,double sr) {
        if (frequency == hz) return;
        frequency = hz;
        const double w = 6.283185307179586 * hz/sr;
        a = float(s88m::cos(w));
        b = float(s88m::sin(w));
    }
    float step(float drive,float gap,float rate,float kick) {
        const float resistance = .14f + .82f*x*x/(gap*gap);
        v += rate*((drive-resistance)*v+kick);
        const float next = a*x + b*v;
        v = snap0(clip(a*v - b*x,-2,2));
        x = snap0(clip(next,-2,2));
        const float slit = clip(gap+.8f*x,0,1.5f);
        return drive*(slit-gap);
    }
};
struct Bank {
    Tongue reeds[2];
    AcousticMode chamber[2];
    float target, pressure, load, direction, mix, gap, rate, drag, opening;
    Rng noise;
};
void controlBank(Mem m,const Ctl& c) {
    auto& s=state<Bank>(m);
    const bool harp=c.wave==14, organ=c.wave==15;
    const float bend=harp ? .115f : .012f;
    const double hz=clip(float(c.hz),20,float(.375*c.sr));
    s.reeds[0].tune(hz*(1-bend*(c.posY-.5f)),c.sr);
    s.reeds[1].tune(hz*(harp ? 1.12 : organ ? 1.001 : 1.005),c.sr);
    s.target=c.held ? c.pos*(.5f+.65f*c.vel) : 0;
    s.gap=.38f+.57f*c.posY;
    s.direction=c.posZ*2-1;
    s.rate=float(330/c.sr);
    s.drag=.13f*c.damping;
}
void startBank(Mem m,const Ctl& c) {
    auto& s=state<Bank>(m);
    s.noise.s=c.seed|1;
    s.chamber[0].tune(c.wave==14?850:c.wave==15?320:480,c.sr,.003);
    s.chamber[1].tune(c.wave==14?2200:c.wave==15?1240:1650,c.sr,.001);
    controlBank(m,c);
    s.mix=s.direction;
    s.opening=s.gap;
    for(auto& r:s.reeds)r.v=.012f;
}
float stepBank(Mem m,float pm) {
    auto& s=state<Bank>(m);
    s.mix+=(s.direction-s.mix)*s.rate;
    s.opening+=(s.gap-s.opening)*s.rate;
    s.pressure+=(s.target-s.pressure-.14f*s.load)*s.rate*.24f;
    const float p=clip(s.pressure,0,1);
    const float kick=p*(.012f*s.noise.bi()+.08f*pm);
    const float a=s.reeds[0].step(clip(p*(.77f+.23f*s.mix)-s.drag,0,1),s.opening,s.rate,kick);
    const float b=s.reeds[1].step(clip(p*(.77f-.23f*s.mix)-s.drag,0,1),s.opening,s.rate,-kick);
    const float flow=(.5f+.5f*s.mix)*a + (.5f-.5f*s.mix)*b;
    s.load+=(std::abs(flow)-s.load)*s.rate;
    return .56f*(flow+.6f*s.chamber[0].driven(flow)+.45f*s.chamber[1].driven(flow));
}
}
const Model ACCORDION={"ACCORDION",startBank,controlBank,stepBank};
const Model HARMONICA={"HARMONICA",startBank,controlBank,stepBank};
const Model REED_ORGAN={"REED ORGAN",startBank,controlBank,stepBank};
}
