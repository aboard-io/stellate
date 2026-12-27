#pragma once
#include <array>
#include "LabBlocks.h"
#include "Shaper.h"
#include "KFilter.h"
#include <vector>

namespace s88::lab {
// A dry trip through the same interpolation, midpoint and reconstruction.
// Collapse the linear path into one short FIR, sampled once in prepare().
struct Match {
    Stereo z[9]{};
    static const auto& taps() {
        static const auto kernel=[] {
            Near path;
            auto wire=[](double x){ return x; };
            path.circuit(0,wire);
            std::array<double,9> h{};
            for (int i=0;i<9;++i) h[i]=path.circuit(i==0,wire);
            return h;
        }();
        return kernel;
    }
    Stereo run(Stereo x) {
        const auto& h=taps();
        Stereo sum=x*h[0];
        for (int i=8;i>0;--i) { z[i]=z[i-1]; sum=sum+z[i]*h[i]; }
        z[0]=x;
        return sum;
    }
};

// Per channel and stage, at four times the input rate. The plan is reset on
// circuit changes. All capacitors and followers approach bounded targets.
struct Drive {
    double gate=0, coupling=0, collector=0, supply=0, flux=0, field=0;
    double treble=0, air=0, bass=0, growl=0, charge=0;
    static double knee(double x) { return x/std::sqrt(1+x*x); }
    double run(int kind,double x,double g,double b,double dt) {
        const double u=x*g;
        auto pole=[dt](double& z,double a,double rate) {
            return z=clean(z+std::min(1.,dt*rate)*(a-z));
        };
        switch (kind) {
        case 15: { // starved supply, with a closing threshold
            const double level=std::abs(x);
            pole(gate,level,level>gate?1800:38);
            const double open=std::clamp((gate-.003)*60.,0.,1.);
            const double rail=.16+.62*open;
            return open*(std::clamp(u+b,-rail,.72*rail)-std::clamp(b,-rail,.72*rail));
        }
        case 16: { // two junctions with AC coupling and collector feedback
            const double a=knee(u+b-.16*collector)-knee(b);
            pole(coupling,a,420);
            pole(collector,knee(2.6*(a-coupling)-.35*b)+knee(.35*b),52000);
            return collector;
        }
        case 17: { // asymmetric input into a push-pull stage with sag
            const double a=s88m::tanh(u+b+.26)-s88m::tanh(b+.26);
            pole(supply,std::abs(a),std::abs(a)>supply?96:8);
            const double rail=1/(1+1.7*supply);
            return rail*knee(1.8*a/rail);
        }
        case 18: { // magnetic lag, different slopes on reversal
            const double h=knee(u+b)-knee(b);
            const double change=std::abs(h-field);
            field=h;
            return pole(flux,h,17000+130000*change/(.04+change));
        }
        case 19: { // re-filter the generated high partials before adding
            const double hi=x-pole(treble,x,16500);
            const double y=knee(hi*g+b)-knee(b);
            return x+.48*(y-pole(air,y,13200));
        }
        case 20: { // low-band asymmetric residual in parallel
            const double low=pole(bass,x,1130);
            const double y=knee(low*g+b+.5)-knee(b+.5);
            return x+.6*pole(growl,y-low,6400);
        }
        default: { // resistive feed, capacitor, unequal antiparallel shunts
            const double a=u+b;
            const double target=a/(1+std::abs(a)*(a>0?1.5:.8))-b/(1+std::abs(b)*(b>0?1.5:.8));
            return pole(charge,target,34000+68000*std::abs(target-charge));
        }
        }
    }
};

// The return surrounds a wire after the sum. No active circuit, gain or
// independent noise is in its feedback path. Linear interpolation has norm 1.
struct Return {
    struct Frame { float l,r; };
    std::vector<Frame> ring;
    int at=0, valid=0, tail=0;
    double delay=1, feedback=0;
    void prepare(double sr) { ring.resize(size_t(std::ceil(sr))+2); }
    void reset() { at=valid=tail=0; }
    void tune(double sr,double hz,double amount,bool negative) {
        delay=sr/hz*(negative?.5:1.);
        feedback=(negative?-.95:.95)*norm(amount)/1.01;
    }
    Stereo run(Stereo x) {
        if (!feedback || delay<1) { reset(); return x; }
        auto read=[&](int n) -> Stereo {
            if (n>valid) return {};
            auto q=ring[at>=n?at-n:at-n+int(ring.size())];
            return {q.l,q.r};
        };
        const int n=int(delay);
        auto limit=[](double a) { return std::clamp(a,-.25,.25); };
        const Stereo echo=blend(read(n),read(n+1),delay-n)*feedback;
        Stereo y=x+Stereo{limit(echo.l),limit(echo.r)};
        auto store=[](double a) { return float(std::abs(a)<1e-8 ? 0 : std::clamp(a,-2.,2.)); };
        ring[at]={store(y.l),store(y.r)};
        if (ring[at].l || ring[at].r) tail=int(ring.size());
        else if (tail) --tail;
        valid=std::min(valid+1,int(ring.size()));
        if (++at==int(ring.size())) at=0;
        return y;
    }
};

// One linked correction before Output. Measure the whole path over a long
// window, holding through silence. Keep the attack of a new sound intact.
struct Even {
    KFilter a,b,c,d;
    double input=0, output=0, gain=1, target=1, glide=0;
    int frames=0;
    void prepare(double sr) {
        a=b=c=d=KFilter(sr);
        glide=1-s88m::exp(-1/(sr*.03));
    }
    void reset() {
        for (auto* f:{&a,&b,&c,&d}) for (auto& z:f->z) z[0]=z[1]=0;
        input=output=0; gain=target=1; frames=0;
    }
    double run(Stereo x,Stereo y,double sr,double initial) {
        auto square=[](double v){ return v*v; };
        if (!frames) gain=target=initial;
        input+=square(a.run(x.l))+square(b.run(x.r));
        output+=square(c.run(y.l))+square(d.run(y.r));
        if (++frames%256==0 && frames>=.08*sr) {
            if (input>1e-6*frames && output>1e-8*frames)
                target=std::clamp(std::sqrt(input/output),.251188643,3.981071706);
            if (frames>=sr*2) { frames/=2; input*=.5; output*=.5; }
        }
        return gain+=(target-gain)*glide;
    }
};
}
