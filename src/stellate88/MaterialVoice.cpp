// One mechanical port per note. All contact laws see the same velocity, and
// their total force moves one set of modes. No corner audio enters this model.
#include "Kinds.h"
#include "StringContact.h"
#include "Model.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88::kind {
namespace {
constexpr int N=12;
constexpr float pi=3.14159265f;
struct Mode {
    float v, x, a, b, port, ear, pickup, pairV, pairX, pairA, pairB;
};
struct Voice {
    Mode modes[N];
    float params[material::Count], mix[material::MixCount];
    strings::Contact touch;
    float dt, key, pressure, low, resistance, coupling, exchange;
    float strike, bow, wind, tongue, drive, bowSpeed, duration, aperture;
    float feedback, nonlinear, radiation, color, slope, sustain, release;
    float readout[4];
    Rng rng;
};
static_assert(sizeof(Voice)<=stateBytes);

void prepare(Voice& s,const Ctl& c,bool first) {
    using namespace material;
    const float follow=first?1.f:float(1-s88m::exp(-double(c.n)/(.012*c.sr)));
    const bool patch=c.material && c.material->physical;
    for(int i=0;i<Count;++i){
        const float target=patch?c.material->values[size_t(i)]*.01f:.5f;
        s.params[i]+=(target-s.params[i])*follow;
    }
    for(int i=0;i<MixCount;++i){
        const float target=patch?c.material->mix[size_t(i)] : (i==0||i==4||i==9 ? 1.f:0.f);
        s.mix[i]+=(target-s.mix[i])*follow;
    }
    auto* p=s.params;
    auto* w=s.mix;
    const auto lane=[&](int id,float base){
        return c.lanes && c.lanes[id]>=0 ? c.lanes[id]/127.f : base;
    };
    const float depth=p[Depth],damp=lane(LD_DAMPING,p[Damping]);
    const float point=.04f+.42f*lane(LD_CONTACT,p[Position]);
    const float pickup=.035f+.465f*lane(LD_PICKUP,w[PickupPoint]);
    const float force=p[Force]*(.25f+.85f*c.vel);
    s.dt=float(1/c.sr);
    s.drive=force;
    s.strike=w[1]*lane(LD_STRIKE,1);
    s.touch.prepare(c,p[Hardness],p[Position],s.strike*p[Force],w[Pluck]*p[Force],w[0]*p[Force]);
    s.bow=s.touch.pressure;
    s.bowSpeed=.26f*s.touch.speed*c.bowMotion;
    s.exchange=w[4]*p[Sympathy]*p[Coupling]*float(16/c.sr);
    s.wind=w[2]*lane(LD_BREATH,c.air);
    s.tongue=w[3]*lane(LD_BREATH,c.air);
    s.aperture=.28f+.55f*(1-lane(LD_LIP,p[Width]));
    s.duration=s.dt/(.004f+.11f*p[Duration]*p[Duration]);
    s.coupling=.25f+1.25f*p[Coupling];
    s.feedback=p[Feedback];
    s.nonlinear=p[Nonlinearity];
    s.radiation=.35f+1.6f*p[Radiation];
    s.color=float(1-s88m::exp(-6.283185*(350+5400*p[Openness])/c.sr));
    s.slope=.4f+1.4f*p[Hardness];
    s.sustain=c.held?1.f:0.f;
    s.release=float(1-s88m::exp(-65./c.sr));
    for(int j=0;j<4;++j)s.readout[j]=w[9+j];

    // Interpolate the eigenfrequencies before computing the rotation. Keep
    // the lowest mode at the played pitch. Length and material set dispersion.
    constexpr float skin[N]={1,1.594f,2.136f,2.296f,2.653f,2.918f,3.156f,3.5f,3.65f,4.06f,4.3f,4.61f};
    constexpr float bell[N]={1,2,2.4f,3,4,5.02f,6.02f,8.36f,9.2f,10.1f,12.4f,14.3f};
    const float spread=.0008f*p[Stiffness]/(.35f+p[Length]+p[Density]);
    const double hz=std::clamp(c.hz,16.,.39*c.sr)*
        s88m::exp2(.026*lane(LD_VIBRATO,0)*s88m::sin(33.3*double(c.now)/c.sr));
    float norm=0;
    for(int i=0;i<N;++i){
        auto& m=s.modes[i];
        const float j=float(i),n=j+1;
        const float string=n*std::sqrt(1+spread*j*j);
        const float pipe=n+.005f*j*(1-p[Openness]);
        const float bar=(n+.5f)*(n+.5f)/2.25f;
        const float ratio=w[4]*string+w[5]*skin[i]+w[6]*bar+w[7]*bell[i]+w[8]*pipe;
        const double freq=hz*(ratio+.004f*j*(p[Shape]-.5f));
        const double angle=6.283185307179586*std::min(.47,freq/c.sr);
        const float contact=s88m::sin(pi*n*point);
        const float loss=(1.4f+24*damp*damp+(.28f+.95f*(1-p[Openness]))*j*j)
            *(1-.62f*p[Sympathy])*(1-.35f*depth)+(c.held?0.f:35.f)
            +w[4]*strings::Contact::loss(damp,contact);
        const double r=s88m::exp(-loss/c.sr);
        m.a=float(r*s88m::cos(angle));m.b=float(r*s88m::sin(angle));
        // A second, slightly detuned course exchanges energy with the first
        // through the bridge. The two rotations share the same passive loss.
        const double pairAngle=angle*(1+.0025*p[Width]);
        m.pairA=float(r*s88m::cos(pairAngle));m.pairB=float(r*s88m::sin(pairAngle));
        const float band=clip(float((.46*c.sr-freq)/(.08*c.sr)),0,1);
        const float spatial=contact*(1-w[8])+w[8]*s88m::cos(pi*.5f*n*point);
        m.port=band*(i==0 ? .8f+.2f*spatial : spatial/(1+.3f*j));
        m.ear=band*(1+depth*.6f*s88m::cos(n*pi*p[Width]))/(1+j*(.17f-.12f*p[Hardness]));
        m.pickup=band*s88m::sin(n*pi*pickup)*1.7f/(1+.065f*j);
        norm+=m.port*m.port;
    }
    s.resistance=1/(.05f+norm);
}

void start(Mem m,const Ctl& c){
    auto& s=state<Voice>(m);
    prepare(s,c,true);
    s.key=1;
    s.rng.s=c.seed|1;
}
void block(Mem m,const Ctl& c){prepare(state<Voice>(m),c,false);}
float tick(Mem m,float input){
    auto& s=state<Voice>(m);
    float port=0;
    for(const auto& mode:s.modes)port+=mode.v*mode.port;
    if(m.incident)*m.incident=port*s.mix[4];
    input+=s.mix[4]*m.returning;
    s.key+=(s.sustain-s.key)*s.release;
    s.pressure+=(s.key*s.drive-s.pressure)*s.duration;

    const float impulse=s.touch.impact(port,s.dt,s.params[material::Duration],s.nonlinear);
    const float friction=strings::Contact::friction(s.bowSpeed*s.key-port,s.bow);
    const float air=s.wind+s.tongue;
    const float flow=air*s.pressure;
    // The lowest resonance sets the valve's impedance. The whole body
    // pushes back at the port, including any energy from a recent strike.
    const float root=s.modes[0].v;
    const float opening=clip(s.aperture+2.4f*port,0,1);
    const float valve=opening*(.75f+.9f*s.wind)+s.tongue*(1-opening);
    const float drive=flow*(.75f+1.15f*s.feedback);
    const float aero=drive*(root*valve+.08f*port)-air*port*(.15f+4.f*port*port);
    const float grain=(flow+s.bow*s.key*std::abs(s.bowSpeed))*s.rng.bi()*.018f;
    const float force=(1.2f+2*s.drive)*friction*s.key+aero+grain+.04f*input;
    const float step=std::min(.4f,2700*s.dt);
    const float kick=impulse+step*(force/(1+std::abs(force)*(.6f+s.nonlinear)));
    const float push=clip(kick*s.coupling*s.resistance,-.35f,.35f);
    float signal=0, pickup=0;
    for(auto& mode:s.modes){
        const float transfer=s.exchange*(mode.v-mode.pairV);
        const float v=mode.v+mode.port*push-transfer;
        const float pair=mode.pairV+transfer;
        const float pairV=mode.pairA*pair-mode.pairB*mode.pairX;
        mode.pairX=snap0(mode.pairB*pair+mode.pairA*mode.pairX);
        mode.pairV=snap0(pairV);
        const float next=mode.a*v-mode.b*mode.x;
        mode.x=snap0(mode.b*v+mode.a*mode.x);
        mode.v=snap0(next);
        signal+=mode.ear*(mode.v+.75f*mode.pairV);
        pickup+=mode.pickup*mode.v;
    }
    s.low+=s.color*(signal-s.low);
    const float y=s.readout[0]*(.68f*signal+.32f*s.low)+s.readout[1]*s.low+
        s.readout[2]*(.45f*signal+2.5f*(signal-s.low))+s.readout[3]*pickup;
    const float out=y*s.radiation*s.slope*(.85f+.68f*s.strike);
    return out/(1+std::abs(out));
}
}
const Model MATERIAL_VOICE={"MATERIAL",start,block,tick};
}
