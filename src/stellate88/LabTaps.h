#pragma once
#include "LabBlocks.h"
#include "Reverb.h"
#include "Grains.h"

namespace s88::lab {
// One writer. Only the nominated reader, after level, before pan, is
// recirculated. Linear interpolation, convex fades and each colour
// have peak gain <= 1, so even a moving reader loses at least 5% per trip.
struct TapBank {
    Echo line;
    // A cloud reads this bank's history, never a second copy of the audio.
    // Latch pitch, reach and duration on each onset so moving the controls
    // doesn't cut an existing grain short. Bound work even at maximum scatter.
    struct Cloud {
        struct Reader {
            double age=0, rate=0, phase=1, increment=0;
        } readers[6];
        kind::Rng dice;
        double wait=0, mix=0, speed=1;
        bool enabled=false;

        Stereo render(const TapBank& bank, double delay, Stereo dry) {
            if(!enabled && mix==0) return dry;
            mix=std::clamp(mix+(enabled?1:-1)*200/bank.sr,0.,1.);
            if(mix==0) {
                for(auto& r:readers) r.phase=1;
                wait=0;
                return dry;
            }
            if(wait<=0) {
                for(auto& r:readers) if(r.phase>=1) {
                    const double length=bank.grainLength;
                    const double drift=1-speed;
                    // At either pitch extreme both ends must stay in history.
                    const double reach=drift*length;
                    const double age=delay+bank.scatter*length*dice.bi()-.5*reach;
                    r={std::clamp(age,1.-std::min(0.,reach),6.*bank.sr-std::max(0.,reach)),
                       drift,0.,1./length};
                    break;
                }
                wait+=bank.period*grain::wait(bank.scatter,dice);
            }
            --wait;
            double weight=0;
            Stereo sum;
            for(auto& r:readers) if(r.phase<1) {
                const double w=grain::Window{}.at(float(r.phase));
                sum=sum+bank.read(r.age)*w;
                weight+=w;
                r.age+=r.rate;
                r.phase+=r.increment;
            }
            // A convex sum keeps the feedback tap stable, even when all six
            // readers land on the same sample. Leave gaps at low density.
            return blend(dry,sum*(1./std::max(1.,weight)),mix);
        }
    };
    double grainLength=1,period=1;
    float scatter=0;
    struct Tap {
        Cloud cloud;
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
    } colour[4], tapColour[16];
    int writer=0,tail=0,valid=0;
    double sr=48000,tone=1,feedback=0,duck=0,env=0;
    TempoStand tempo;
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
        for(auto& c:tapColour) c={};
        if(keep) return;
        tempo.reset();
        for(auto& t:tap) t={};
        tail=valid=0; env=0; heard=low={};
    }
    void set(const double* v,const float* extra,double bpm,const int* order,const double* grains) {
        grainLength=sr*scale(grains[0],.010,.200);
        period=grainLength/(.5+3.5*norm(grains[1]));
        scatter=float(norm(grains[2]));
        const double time=scale(v[0],.0625,4);
        glide=v[4]>=50;
        // Control runs every 16 samples. Hold pitch between head changes
        // on a tempo ramp. Tape follows the moving clock continuously.
        tempo.aim(bpm,16,sr);
        if(!glide) bpm=tempo.now;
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
            auto& local=tapColour[i];
            auto q=v+9+5*i;
            t.want=std::clamp(sr*60/bpm*time*q[2]/18.75,1.,6*sr);
            if(t.now == 0 || (t.a == 0 && t.b == 0 && t.send == 0 && t.fade==1)) t.now=t.want;
            double pan=(q[1]-50)*.02;
            const int mode=int(norm(q[0])*3+.5);
            // Clear a muted tap's old filter/diffuser history once it fades out.
            const bool silent=t.a==0 && t.b==0 && t.send==0;
            t.level=mode?norm(q[3]):0;
            if(silent && t.level==0) {
                if(local.id || local.target) local={};
            } else {
                local.target=int(norm(extra[5+i])*6+.5);
                if(silent || !valid) local.id=local.target;
            }
            t.cloud.enabled=mode==1;
            if(!valid) {
                t.cloud.dice.s=0x9e3779b9u*unsigned(i+1);
                t.cloud.mix=t.cloud.enabled?1:0;
            }
            t.l=t.level*std::min(1.,1-pan);
            t.r=t.level*std::min(1.,1+pan);
            if(!valid) {t.a=t.l;t.b=t.r;t.send=i==writer?t.level:0;}
            // Reverse traverses the same two windows backwards. Both
            // readers stay behind the writer, even at twice the speed.
            if(mode) {
                const double speed=s88m::exp2((q[4]-50)/50);
                t.cloud.speed=speed;
                t.window=sr*(mode==2?.016:.023);
                t.step=(1-(mode==2?-speed:speed))/t.window;
            }
        }
    }
    Stereo read(double d) const {
        if(d>=valid+1) return {};
        // At the leading edge the older neighbour can belong to a previous song.
        const double age=std::min(d,double(valid));
        return Stereo{line.dl[0].tap(age),line.dl[1].tap(age)}*std::min(1.,valid+1-d);
    }
    void add(int i,double beat) {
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
        const bool cloudOnly=t.cloud.enabled && t.cloud.mix==1;
        auto y=cloudOnly?Stereo{}:pitched(t.now);
        if(t.fade<1) {
            t.fade=std::min(1.,t.fade+1/(.024*sr));
            if(!cloudOnly) y=blend(y,pitched(t.next),t.fade);
            if(t.fade==1) t.now=t.next;
        }
        y=t.cloud.render(*this, t.fade<1?t.next:t.now, y);
        t.phase+=t.step;
        t.phase-=std::floor(t.phase);
        again=again+y*t.send; sends+=t.send;
        // Each trip through Swap mirrors this tap about the centre.
        Stereo out{y.l*t.a,y.r*t.b};
        if(bounce != 0) out=blend(out,{out.l+y.r*t.b,y.r*t.a+y.l*t.b},bounce);
        // Only the audible branch is coloured. The writer still feeds the
        // shared loop before pan, so changing one tap never colours a sibling.
        auto& local=tapColour[i];
        if(local.id || local.target) out=local.run(out,beat,sr);
        answer=answer+out;
    }
    Stereo finish(Stereo x,double key,double beat) {
        if(tempo.two()) tempo.old();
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
