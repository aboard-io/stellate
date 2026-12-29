// A player's reflex lasts a fraction of a second. Regaining the beat
// takes longer. Only the movement clock advances either of them.
#pragma once
#include "../Maths.h"
#include <algorithm>
#include <cmath>

namespace s88::tabletop {
struct Nerves {
    float age=0, bar=0, strength=0, side=0, wine=0, surprise=0;
    float shock=0, late=0, haste=0, aim=0, hold=0, look=0, unsteady=0;
    float lag=0, hiccup=0, next=0;
    double previous=0;
    int strokes=0;
    bool first=false, tick=false, skip=false;
    static float unit(float x) { return std::clamp(x,0.f,1.f); }
    static float startle(float energy, float sensitivity) {
        return unit(std::sqrt(energy*sensitivity));
    }
    static float rush(float behind, float daring) {
        return 1+unit((behind-.02f)*9)*.48f*daring;
    }
    static float wander(float drink, float drift) { return drink*drift; }

    bool hit(float force, float direction, float dice, float drink, float seconds) {
        // Do not take a run of diminishing bounces for a fresh fright.
        if (force<.025f || (age<.18f && force<strength*1.25f) ||
            force<.78f*unsteady) return false;
        if (age<bar*.4f && force<.9f*strength) return false;
        strength=force;
        side=direction;
        bar=seconds;
        wine=drink;
        surprise=.82f+.36f*dice;
        age=0;
        strokes=0;
        skip=force>.58f;
        next=.026f*surprise;
        return true;
    }
    bool step(float dt) {
        first=age==0;
        age+=dt;
        const float bars=age/bar;
        if (bars>=1.6f) { *this={}; return false; }
        unsteady=strength*unit(1-bars/1.6f);
        shock=strength*unit(1-age*2.8f/surprise);
        late=.17f*shock;
        haste=unit((age-.16f)*6)*unit(1-bars)*strength;
        look=side*unsteady*unit(age*14)*unit(1.4f-2*bars);
        const float sway=wine*unsteady*s88m::sin(9*bars*surprise);
        aim=side*(shock+.22f*haste)+sway;
        hold=.32f*haste+.5f*std::fabs(sway);
        hiccup=strength*unit(1-std::fabs(age-bar)*14);
        tick=age>=next && strokes<4;
        if (tick) { ++strokes; next+=.029f*surprise; }
        return true;
    }
    // A missed beat, an overconfident return, then one small afterthought.
    bool shaken() const { return strength>.32f; }
    bool waits(float beats=1) const { return shaken() && age<bar*.25f*beats; }
    float returnStroke() const {
        return shaken() ? 1+strength*.6f*unit(2-age*4/bar) : 1;
    }
    bool after(float dt) const {
        const float at=bar*(.58f+.08f*surprise);
        return shaken() && age>=at && age-dt<at;
    }
    float yelp() const {
        return 7*strength*unit((.143f*surprise-age)*24)-3*hiccup;
    }
    float swallow() const {
        return strength*unit((age-.105f)*25)*unit((.39f-age)*13);
    }
    bool missesTooth() {
        const bool missed=skip;
        skip=false;
        return missed;
    }
    float push() const { return 1+.36f*haste; }
    // Lose part of a tooth and make it up without ever reversing the train.
    void slip(double& from, double& to, float dt) {
        // Some shafts take yesterday's output as today's input.
        const double d=to-from;
        if (from==previous) to+=lag;
        else from-=lag;
        if (shock>.04f) lag+=float(d)*.72f*shock;
        else lag-=std::clamp(lag,-.16f*float(std::fabs(d)),.16f*float(std::fabs(d)));
        to-=lag;
        previous=to;
        if (d != 0 && shock<.04f) {
            const float behind=float(std::fabs(lag/d));
            haste=std::max(haste,unit(behind*dt*9));
        }
    }
};
} // namespace s88::tabletop
