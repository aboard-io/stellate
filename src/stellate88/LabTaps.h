#pragma once
#include "LabBlocks.h"
#include "Reverb.h"

namespace s88::lab {
// One writer. Only the nominated reader, after level, before pan, is
// recirculated. Linear interpolation, convex fades and each colour
// have peak gain <= 1, so even a moving reader loses at least 5% per trip.
struct TapBank {
    Echo line;
    struct Tap {
        double now=0, next=0, want=0, phase=0, step=0, fade=1;
        double window=1,shifted=0,l=0,r=0,level=0,a=0,b=0,send=0;
    } tap[16];
    struct Colour {
        int id=0, target=0;
        double amount=1;
        Stereo last, memory[257];
        int at=0;
        Stereo run(Stereo x,double beat,double sampleRate) {
            if(id!=target) {
                amount=std::max(0.,amount-200/sampleRate);
                if(amount == 0) {id=target; last={}; at=0; if(id==6) for(auto& y:memory)y={};}
            } else amount=std::min(1.,amount+200/sampleRate);
            return blend(x,apply(x,beat),amount);
        }
        Stereo apply(Stereo x,double beat) {
            switch(id) {
            case 1: return last=blend(last,x,.12).flush();
            case 2: return {s88m::tanh(3*x.l)/3,s88m::tanh(3*x.r)/3};
            case 3:
                at=(at+1)%4; if(!at) last=blend(last,x,.62).flush();
                return last;
            case 4: return {x.r,x.l};
            case 5: return x*(.72+.28*s88m::sin(beat*9.42477796));
            case 6: {
                auto y=blend(x,memory[at],.47);
                memory[at]=y.flush();
                at=(at+1)%257;
                return y;
            }
            }
            return x;
        }
    } colour[4];
    int writer=0,tail=0,valid=0;
    double sr=48000,tone=1,feedback=0,duck=0,env=0;
    bool glide=false;
    double bounce=0, target=0;
    Stereo heard,low,answer,again;
    double sends=0;
    void prepare(double rate) {
        sr=rate;
        line.prepare(sr,6.1);
    }
    void reset(bool keep) {
        for(auto& c:colour) c={};
        if(keep) return;
        for(auto& t:tap) t={};
        tail=valid=0; env=0; heard=low={};
    }
    void set(const double* v,const float* extra,double bpm,const int* order) {
        const double time=scale(v[0],.0625,4);
        glide=v[4]>=50;
        tone=1-s88m::exp(-6.283185307*scale(v[2],200,20000)/sr);
        duck=norm(v[3]);
        feedback=.95*norm(v[1]);
        writer=int(norm(extra[1])*15+.5);
        target=0;
        for(int i=0;i<4;i++) {
            auto& c=colour[i];
            c.target=int(norm(v[5+order[i]])*6+.5);
            if(c.target==4) target=1;
            if(!valid) c.id=c.target;
        }
        if(!valid) bounce=target;
        for(int i=0;i<16;i++) {
            auto& t=tap[i];
            auto q=v+9+5*i;
            t.want=std::clamp(sr*60/bpm*time*q[2]/18.75,1.,6*sr);
            if(t.now == 0 || (t.a == 0 && t.b == 0 && t.send == 0 && t.fade==1)) t.now=t.want;
            double pan=(q[1]-50)*.02;
            t.level=q[0]>=25?norm(q[3]):0;
            t.l=t.level*std::min(1.,1-pan);
            t.r=t.level*std::min(1.,1+pan);
            if(!valid) {t.a=t.l;t.b=t.r;t.send=i==writer?t.level:0;}
            // Reverse traverses the same two windows backwards. Both
            // readers stay behind the writer, even at twice the speed.
            if(q[0]>=25) {
                double speed=s88m::exp2((q[4]-50)/50);
                t.window=sr*(q[0]<75?.016:.023);
                t.step=(1-(q[0]<75?-speed:speed))/t.window;
            }
        }
    }
    Stereo read(double d) const {
        if(d>=valid+1) return {};
        // At the leading edge the older neighbour can belong to a previous song.
        const double age=std::min(d,double(valid));
        return Stereo{line.dl[0].tap(age),line.dl[1].tap(age)}*std::min(1.,valid+1-d);
    }
    void add(int i) {
        auto& t=tap[i];
        if((t.level == 0 && t.a == 0 && t.b == 0 && t.send == 0)) return;
        auto move=[&](double& x,double goal){x+=std::clamp(goal-x,-100/sr,100/sr);};
        move(t.a,t.l); move(t.b,t.r);
        move(t.send,i==writer?t.level:0);
        move(t.shifted,t.step != 0?1:0);
        auto pitched=[&](double d) {
            if(t.shifted == 0) return read(d);
            double phase=t.phase;
            return blend(read(d),blend(read(d+t.window*phase),read(d+t.window*(phase<.5?phase+.5:phase-.5)),
                         std::abs(2*phase-1)),t.shifted);
        };
        if(t.fade>=1 && std::abs(t.now-t.want)>1e-5) {
            if(glide) t.now+=std::clamp((t.want-t.now)*(125/sr),-.95,.95);
            else { t.next=t.want; t.fade=0; }
        }
        auto y=pitched(t.now);
        if(t.fade<1) {
            t.fade=std::min(1.,t.fade+1/(.024*sr));
            y=blend(y,pitched(t.next),t.fade);
            if(t.fade==1) t.now=t.next;
        }
        t.phase+=t.step;
        t.phase-=std::floor(t.phase);
        again=again+y*t.send; sends+=t.send;
        // Each trip through Swap mirrors this tap about the centre.
        Stereo out{y.l*t.a,y.r*t.b};
        if(bounce != 0) out=blend(out,{out.l+y.r*t.b,y.r*t.a+y.l*t.b},bounce);
        answer=answer+out;
    }
    Stereo finish(Stereo x,double key,double beat) {
        auto y=answer;
        // Tone also colours the first answer, even with no return.
        y=heard=blend(heard,y,tone).flush();
        low=blend(low,again*(1/std::max(1.,sends)),tone).flush();
        auto feedbackTap=low;
        for(auto& c:colour) feedbackTap=c.run(feedbackTap,beat,sr);
        // Feed the centre to one side. Even a mono source travels.
        bounce+=std::clamp(target-bounce,-200/sr,200/sr);
        x=blend(x,{(x.l+x.r)*.5,0},bounce);
        auto z=(x+feedbackTap*feedback).flush();
        auto write=[](double u){return std::abs(u)<1e-20?0.f:float(std::clamp(u,-8.,8.));};
        line.dl[0].push(write(z.l)); line.dl[1].push(write(z.r));
        if(valid<int(line.dl[0].buf.size())) ++valid;
        if(std::max(std::abs(z.l),std::abs(z.r))>1e-8) tail=int(sr*6.05);
        if(tail) --tail;
        answer=again={}; sends=0;
        env=clean(env+(key-env)*(key>env?500.:6.)/sr);
        return y*(1-duck*std::min(1.,env*12));
    }
};
}
