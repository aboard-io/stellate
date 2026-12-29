#pragma once
#include <array>
#include "LabBlocks.h"
#include "Shaper.h"
#include "Furnace.h"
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
    double previous=0, gate=0, coupling=0, collector=0, supply=0, flux=0, field=0;
    double treble=0, air=0, bass=0, growl=0, charge=0;
    static double knee(double x) { return x/std::sqrt(1+x*x); }
    double run(int kind,double x,double g,double b,double dt) {
        const double u=x*g;
        auto pole=[dt](double& z,double a,double rate) {
            return z=clean(z+(1-s88m::exp(-dt*rate))*(a-z));
        };
        switch (kind) {
        case 15: { // starved supply, with a closing threshold
            const double level=std::abs(x);
            pole(gate,level,level>gate?1800:38);
            const double open=std::clamp((gate-.003)*60.,0.,1.);
            const double rail=.16+.62*open;
            // Integral of the moving asymmetric clip at this step's rails.
            auto clip=[&](double t){ return std::clamp(t,-rail,.72*rail); };
            auto area=[&](double t){ double v=clip(t);return v*(t-.5*v); };
            const double a=previous*g+b, z=u+b;
            previous=x;
            return open*((std::abs(z-a)<1e-6 ? clip(.5*(a+z)) : (area(z)-area(a))/(z-a))-clip(b));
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
    Return* older=nullptr; // control thread reclaims detached buffers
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
        x=x.flush();
        if (ring.empty() || feedback == 0 || delay<1 || delay+1>double(ring.size())) { reset(); return x; }
        auto read=[&](int n) -> Stereo {
            if (n>valid) return {};
            auto q=ring[at>=n?at-n:at-n+int(ring.size())];
            return {q.l,q.r};
        };
        const int n=int(delay);
        auto limit=[](double a) { return std::clamp(a,-.25,.25); };
        const Stereo echo=blend(read(n),read(n+1),delay-n)*feedback;
        Stereo y=x+Stereo{limit(echo.l),limit(echo.r)};
        if (!std::isfinite(y.l) || !std::isfinite(y.r)) { reset(); return x; }
        auto store=[](double a) { return float(std::abs(a)<1e-8 ? 0 : std::clamp(a,-2.,2.)); };
        ring[at]={store(y.l),store(y.r)};
        if (ring[at].l != 0 || ring[at].r != 0) tail=int(ring.size());
        else if (tail) --tail;
        valid=std::min(valid+1,int(ring.size()));
        if (++at==int(ring.size())) at=0;
        return y;
    }
};

// Estimate once from the base settings, never from the sound, Touch or a
// moving local route. Each sign of each measured music quantile has equal
// weight. Keep the intended losses of cuts and gates out of the correction.
struct Even {
    double gain=1, target=1, glide=0;
    void prepare(double sr) { glide=1-s88m::exp(-1/(sr*.03)); }
    void reset() { gain=target=1; }
    double run() { return gain+=(target-gain)*glide; }

    struct Profile {
        double samples[32], ref=0;
        void start(double weight,double input) {
            const double rms=furnace::USUAL*std::sqrt(weight);
            int i=0;
            for (double x:furnace::LOUD) {
                const double a=rms*x;
                ref+=2*a*a;
                samples[i++]=a*input;
                samples[i++]=-a*input;
            }
        }
        double power() const {
            double sum=0;
            for (double x:samples) sum+=x*x;
            return sum;
        }
        void bend(int kind,double amount,double bias,double mix) {
            const double g=db(amount);
            double mean=0;
            for (auto& x:samples) {
                double y;
                if (kind<=13) {
                    // The noise multiplier is uniform over 1 +/- depth.
                    const double d=std::max(0.,amount/48);
                    const double v=kind==11 ? x*std::sqrt(1+d*d/3) : x;
                    y=furnace::shape(kind-1,amount,bias,v);
                } else {
                    // Short fixed excitation of a private circuit. Start with
                    // the gate open so silence never earns make-up gain.
                    Drive probe;
                    probe.gate=.1;
                    for (int j=0;j<8;++j) y=probe.run(kind,x,g,bias,1./192000);
                }
                x+=mix*(y-x);
                mean+=x;
            }
            for (auto& x:samples) x-=mean/32; // DC servo at rest
        }
    };
};
}
