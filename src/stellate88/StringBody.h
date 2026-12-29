#pragma once
#include "BowedModels.h"
#include "Model.h"
#include "Guitar.h"
#include "Maths.h"
#include <algorithm>
#include <cmath>

namespace s88::strings {
// A track owns one plate. Two bridge coordinates (translation and rocking)
// give the different string notches different participation in each mode.
// Voice rendering is batched. Sum all incident waves before advancing the
// plate, and return them exactly 16 samples later, independent of host size.
struct Body {
    static constexpr int span=16;
    struct Frame {
        float sum=0, torque=0, weight=0;
        float centre=0, rock=0;
    } frames[span];
    struct Mode { float re=0, im=0, a=0, b=0, loss=0; } modes[6];
    int family=0, at=0, start=0, tail=0;
    double rate=0;

    static int profile(const Op& o) {
        if(o.type==OP_PHYS && kind::bowedOf(o.wave)>=0)return kind::bowedLike(kind::bowedOf(o.wave))+1;
        if (o.type == OP_GUITAR) {
            // (a pickup hears no wood; the fretless bass sounds better with it, and the pedal steel has its own)
            if (o.wave <= 18 && o.wave != 16 && guitar::profOf(o.wave).pickupM > 0) return 0;
            return 5;
        }
        return o.type == OP_PIANO ? 6 : 0;
    }
    static int profile(const Patch& p,const Op& o) {
        if(o.type==OP_PHYS && o.wave==material::ModelIndex && p.body.mix[4]>0)
            return p.body.mix[material::Pluck]>p.body.mix[0] ? 5 : p.body.mix[1]>p.body.mix[0] ? 6 : 3;
        return profile(o);
    }
    void prepare(int selected,double sr) {
        if(selected==family && rate==sr)return;
        *this=Body{};
        family=selected; rate=sr;
        if(!family)return;
        // Approximate air, plate, corpus and bridge frequencies in Hz.
        static constexpr double hz[][6]={
            {286,460,510,593,1120,2776}, {264,347,426,560,980,2809},
            {96,171,192,310,470,1377}, {66,79,106,175,295,608},
            {98,185,222,286,405,725}, {57,92,137,212,330,540}
        };
        static constexpr double decay[]={.036,.026,.021,.016,.010,.003};
        for(int k=0;k<6;k++){
            auto& m=modes[k];
            const double phase=6.283185307179586*hz[family-1][k]/sr;
            const double r=s88m::exp(-1/(sr*decay[k]));
            m.a=float(r*s88m::cos(phase));m.b=float(r*s88m::sin(phase));
            m.loss=float(1-r);
        }
    }
    static float notch(int family,int key) {
        if(family<1 || family>6)return 0.f;
        static constexpr int low[]={0,55,48,36,28,40,21};
        if(family<=4)return float(std::clamp((key-low[family])/(family==4?5:7),0,3))*(2.f/3)-1;
        return std::clamp(2.f*(float(key-low[family]))/(family==5?25:87)-1,-1.f,1.f);
    }
    Frame& frame(int sample) {return frames[(at+sample-start)&(span-1)];}
    void couple(int sample, float force, float position, float weight = 1.f) {
        if(!(weight>0.f) || !std::isfinite(force) || !std::isfinite(weight))return;
        const float n=std::clamp(position,-1.f,1.f);
        Frame& f=frame(sample);
        f.sum+=force;
        f.torque+=n*force;
        f.weight+=weight;
    }
    void finish(int count){
        for(int i=0;i<count;++i){
            Frame& f=frames[at];
            at=(at+1)&(span-1);
            // Only bridge feedback remains after the last voice closes.
            if(f.weight>0 && std::isfinite(f.weight))tail=int(rate*.65);
            if(!tail){ f={}; continue; }
            const float scale=1/std::max(1.f,std::max(0.f,f.weight));
            const float sum=std::isfinite(f.sum)?f.sum:0.f;
            const float torque=std::isfinite(f.torque)?f.torque:0.f;
            float centre=0, rock=0;
            for(int k=0;k<6;k++){
                auto& m=modes[k];
                const float drive=(k&1 ? torque : sum)*scale;
                const float re=m.a*m.re-m.b*m.im+m.loss*drive;
                m.im=m.b*m.re+m.a*m.im;
                m.re=re;
                (k&1 ? rock : centre)+=re;
            }
            f={};
            f.centre=centre/6; f.rock=rock/6;
            if(--tail==0) {
                for(auto& m:modes)m.re=m.im=0;
            }
        }
    }
};
}
