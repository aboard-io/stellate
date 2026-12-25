#pragma once
#include "Kinds.h"
#include "Maths.h"
#include "Model.h"
#include <algorithm>
#include <cmath>

namespace s88::strings {
inline float lane(const kind::Ctl& c, int id, float base) {
    return c.lanes && c.lanes[id] >= 0 ? c.lanes[id]/127.f : base;
}

// One mechanical port. The moving string pushes back on the felt, pick and
// bow. Impacts are edge-triggered, so a sustained step never machine-guns.
struct Contact {
    float hammer, compression, pick, travel, load, lastHit, lastPick;
    float pressure, speed, point, mute, hard, dt;
    void prepare(const kind::Ctl& c, float hardness, float position,
                 float hit=0, float pluck=0, float bow=0, float velocity=.68f) {
        dt = float(1/c.sr);
        hard = lane(c, LD_HARDNESS, hardness);
        point = lane(c, LD_CONTACT, position);
        mute = lane(c, LD_DAMPING, 0);
        pressure = c.held ? lane(c, LD_BOW_FORCE, bow) : 0;
        speed = c.held ? (127*lane(c, LD_BOW_SPEED, (64+64*velocity)/127)-64)/64 : 0;
        if (!c.held) return;
        const float h = lane(c, LD_HAMMER, hit);
        const float p = lane(c, LD_PLUCK, pluck);
        if (h>0 && lastHit<=0) { hammer=h*(.19f+.46f*c.vel); compression=0; }
        if (p>0 && lastPick<=0) { pick=p*(.25f+.75f*c.vel); travel=load=0; }
        lastHit=h;
        lastPick=p;
    }
    static float friction(float slip, float force) {
        const float x=std::abs((slip+.001f)*(5-3.5f*force))+.75f;
        const float x2=x*x;
        return slip*kind::clip(1/(x2*x2),.01f,.98f)*kind::clip(5*force,0,1);
    }
    // A light touch absorbs motion locally. Pressing into the string
    // increases the width of the contact and damps the remaining nodes.
    static float loss(float pressure,float weight){
        const float p2=pressure*pressure;
        return p2*(45*weight*weight+210*p2);
    }
    // Integrate one impact step. Felt pushes only under compression.
    // A compliant pick pulls the string up to its release displacement.
    float impact(float port, float interval, float duration=.5f, float nonlinear=.5f) {
        float impulse=0;
        if (hammer>0 || compression>0) {
            const float k=std::min(.45f,(900+13500*hard*hard)*interval/(.75f+duration));
            compression=kind::clip(compression+k*(hammer-port),0,2);
            impulse=k*compression*(1+nonlinear*compression);
            hammer-=impulse;
            if (compression==0 && hammer<0) hammer=0;
        }
        if (pick>0) {
            const float step=std::min(1-travel,interval/(.00055f+.0026f*(1-hard)));
            travel+=step;
            load=kind::clip(load+step*(pick-port),0,1);
            impulse-=step*load*(1.35f+hard);
            if (travel>=1) pick=0;
        }
        return impulse;
    }
};

// Piano and guitar keep their fitted partials, polarizations and unisons.
// Project the first modes onto one contact, then distribute the impulse
// back through the same weights. Work at the native 16-frame chunk boundary.
struct Modal {
    float bridgeDrive[16];
    Contact contact;
    float weights[32], previousPoint, norm, scale;
    int count;
    bool active;
    void prepare(const kind::Ctl& c) {
        contact.prepare(c,c.pos,c.posY);
        active=contact.pressure>0 || contact.mute>0 || contact.hammer>0 ||
               contact.compression>0 || contact.pick>0;
    }
    static float lossRate(float mute,float w,int j) {
        return Contact::loss(mute,w)+.75f*float(j)*mute*mute;
    }
    template<class Note> void drive(Note& n,int modes,int chunk) {
        if (!active || modes<=0) return;
        auto& p=contact;
        const int size=std::min(32,modes);
        if (count!=size || previousPoint!=p.point) {
            count=size;
            previousPoint=p.point;
            norm=.05f;
            scale=0;
            for(int j=0;j<size;++j) {
                const double angle=s88m::atan2(double(n.pi[j]),double(n.pr[j]));
                const double partial=angle*n.sr/(6.283185307179586*n.hz0*n.bend);
                const float w=partial>0 ? float(s88m::sin(3.141592653589793*partial*(.04+.42*p.point))
                                               /std::sqrt(std::max(1.,partial))) : 0;
                weights[j]=w;
                norm+=w*w;
                scale+=std::abs(n.zr[j])+std::abs(n.zi[j]);
            }
            scale=kind::clip(scale,.04f,.8f);
        }
        const float step=p.dt*float(chunk);
        float port=0;
        for(int j=0;j<size;++j) port+=weights[j]*n.zr[j];
        port/=scale;
        float kick=step*2000*Contact::friction(.2f*p.speed-port,p.pressure);
        // Resolve short hard contacts at the audio rate even though the
        // partial bank consumes the integrated impulse once per chunk.
        for(int i=0;i<chunk && (p.hammer>0 || p.compression>0 || p.pick>0);++i)
            kick+=p.impact(port+kick,p.dt);
        const float push=kind::clip(kick,-.5f,.5f)*scale/norm;
        for(int j=0;j<size;++j)n.zr[j]+=push*weights[j];
        if(p.mute>0) {
            for(int j=0;j<modes;++j){
                const float w=j<size ? weights[j] : 0;
                const float loss=1/(1+step*lossRate(p.mute,w,j));
                n.zr[j]*=loss;
                n.zi[j]*=loss;
            }
        }
    }
};
static_assert(sizeof(Modal)<=kind::stateBytes);
} // namespace s88::strings
