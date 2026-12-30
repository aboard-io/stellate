#pragma once
#include "LabBlocks.h"
#include "Insert.h"
#include "TruePeak.h"

namespace s88::lab {
struct Dynamics {
    int hold=0,holdTime=0;
    bool open=true;
    double floorGain=0,decay=0;
    double threshold=1, ratio=1, up=1, down=1;
    double detector=0, gain=1, makeupMix=-1;
    Stereo low;
    double mean=0, meanRate=0, reduction=0, makeup=0, knee=0;
    double attack=0, sustain=0, slow=0, release=0, fast=0;
    double slopes[5]{}, trim=1;
    double a1=0,a2=0,r1=0,r2=0;
    void set(const double* v,const double* part,double sr) {
        knee=.6*v[0]-60+.48*(part[2]-50);
        threshold=db(knee);
        floorGain=db(-.8*v[1]);
        decay=s88m::exp(-100/sr);
        holdTime=int(.015*sr);
        ratio=std::clamp(scale(v[1],1,16)*scale(part[3],.25,4),1.,64.);
        const double time=scale(part[4],.25,4)*sr*.001;
        meanRate=1-s88m::exp(-200/sr);
        makeup=dyn::makeupDb(float(knee),float(ratio));
        attack=dyn::transientAmount(float(v[0]));
        sustain=dyn::transientAmount(float(v[1]));
        trim=db(dyn::outputDb(float(v[3])));
        constexpr double times[]={1,25,60,15,250};
        for(int i=0;i<5;i++) slopes[i]=1-s88m::exp(-1/(time*times[i]*dyn::transientSpeed(float(v[2]))));
        up=1-s88m::exp(-1/std::max(1.,time*v[2]));
        down=1-s88m::exp(-1/std::max(1.,time*10*v[3]));
    }
    Stereo run(int kind,Stereo x,double key,double beat,double high,bool keyed=false) {
        auto peak=[](Stereo a){return std::max(std::abs(a.l),std::abs(a.r));};
        double level=peak(x);
        if(kind==1) {
            detector=std::max(keyed?key:level,clean(detector*decay));
            if(detector>threshold) { open=true; hold=holdTime; }
            else if(detector<threshold*.707946) {
                if(hold) --hold;
                else open=false;
            }
            gain+=((open?1:floorGain)-gain)*(open?up:down);
            return x*gain;
        }
        if(kind==2) {
            // Stereo-linked soft knee. Average the peak and RMS in dB.
            if(keyed) level=std::min(16.,key);
            detector=clean(std::max(level,detector+down*(level-detector)));
            const double power=keyed ? level*level : (x.l*x.l+x.r*x.r)*.5;
            mean=clean(mean+meanRate*(power-mean));
            const double pk=detector+1e-9;
            const double levelDb=1.50514998*s88m::log2(pk*pk*(mean+1e-12));
            const double want=dyn::compGainDb(float(levelDb),float(knee),float(ratio));
            reduction=clean(reduction+(want-reduction)*(want<reduction?up:down));
            // Listens disables auto makeup. Glide that gain as the key
            // changes, including when the output is on a delayed path.
            const double mix=keyed ? 0 : 1;
            if (makeupMix<0) makeupMix=mix;
            makeupMix+=std::clamp(mix-makeupMix,-1./PDC_FADE,1./PDC_FADE);
            gain=db(reduction+makeupMix*makeup);
            return x*gain;
        }
        if(kind==3) {
            auto follow=[&](double& e,int rise,int fall) {
                e=clean(e+(level-e)*slopes[level>e?rise:fall]);
            };
            follow(a1,0,2); follow(a2,1,2);
            follow(r1,0,3); follow(r2,0,4);
            auto difference=[](double u,double v) {
                return std::max(0.,20*s88m::log10((u+1e-6)/(v+1e-6)));
            };
            gain=trim*db(std::clamp(attack*difference(a1,a2)+sustain*difference(r2,r1),-18.,18.));
            return x*gain;
        }
        if(kind==4) {
            low=(low+(x-low)*high).flush();
            level=peak(x-low);
        }
        if(kind==5) level=key;
        if(kind==6) level=1-(beat-std::floor(beat));
        detector=clean(detector+(level-detector)*(level>detector?up:down));
        double target=1;
        switch(kind) {


        case 7: target=std::min(1.,detector/threshold); target*=target; break;
        default: if(detector>threshold) target=s88m::pow(threshold/detector,1-1/ratio);
        }
        gain=clean(gain+(target-gain)*(target<gain?up:down));
        return kind==4 ? low+(x-low)*gain : x*gain;
    }
};

// Linked look-ahead. Every sample contributing to a reconstructed peak
// is still in the queue when the final tap of its window arrives.
struct Ceiling {
    TruePeak::Line hist[2];
    Stereo wet[32],dry[32];
    double gain=1, release=0, top=1;
    int at=0;
    // A change in gain can uncover a peak cancelled in the input.
    // Bound each sinc dot product at every possible end of a prefix.
    // By summation by parts the output is bounded by this peak times
    // (first gain + twice the sum of positive gain increments).
    static double bound(const float* x,const TruePeak::Taps& taps) {
        double most=0;
        for(int i=0;i<TruePeak::LEN;i++) most=std::max(most,std::abs(double(x[i])));
        for(auto& phase:taps.t) {
            double sum=0;
            for(int i=0;i<TruePeak::LEN;i++) {
                sum+=double(x[i])*phase[i];
                most=std::max(most,std::abs(sum));
            }
        }
        return most;
    }
    void run(Stereo& x,Stereo& reference) {
        auto& taps=TruePeak::taps();
        auto l=hist[0].push(float(x.l)),r=hist[1].push(float(x.r));
        const double loud=std::max(hist[0].loudest(),hist[1].loudest());
        double peak=loud*taps.most;
        const double target=.98*top;
        if(peak>target) peak=std::max(bound(l,taps),bound(r,taps));
        std::swap(x,wet[at]);
        std::swap(reference,dry[at]);
        at=(at+1)%32;
        x=x*gain;
        // The first member of this window comes out next sample. Over 31
        // more steps, 2*((1+.00025)^31-1) fits inside the 2% reserve.
        double up=std::min(1-gain,gain)*std::min(.00025,release);
        gain=std::min(gain+up,target/std::max(peak,target));
    }
};
}
