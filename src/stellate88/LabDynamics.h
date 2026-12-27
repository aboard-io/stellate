#pragma once
#include "LabBlocks.h"
#include "TruePeak.h"

namespace s88::lab {
struct Dynamics {
    double threshold=1, ratio=1, up=1, down=1;
    double detector=0, gain=1;
    Stereo low;
    void set(const double* v,const double* part,double sr) {
        threshold=db(.6*v[0]-60+.48*(part[2]-50));
        ratio=std::clamp(scale(v[1],1,16)*scale(part[3],.25,4),1.,64.);
        const double time=scale(part[4],.25,4)*sr*.001;
        up=1-s88m::exp(-1/std::max(1.,time*v[2]));
        down=1-s88m::exp(-1/std::max(1.,time*10*v[3]));
    }
    Stereo run(int kind,Stereo x,double key,double beat,double high) {
        auto peak=[](Stereo a){return std::max(std::abs(a.l),std::abs(a.r));};
        double level=peak(x);
        if(kind==4) {
            low=(low+(x-low)*high).flush();
            level=peak(x-low);
        }
        if(kind==5) level=key;
        if(kind==6) level=1-(beat-std::floor(beat));
        detector=clean(detector+(level-detector)*(level>detector?up:down));
        double target=1;
        switch(kind) {
        case 1: target=std::min(1.,detector/threshold); break;
        case 3: target=1+std::clamp(level/(threshold+detector)-1.,0.,2.)*(1-1/ratio); break;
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
