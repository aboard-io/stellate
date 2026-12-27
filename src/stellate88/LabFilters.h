// Stereo adapters for the analogue kernels used by the instruments.
// The insert has its own drive, pitch and envelope, without a voice's oscillator or VCA.
#pragma once
#include "Monos.h"
#include "SynthParts.h"
#include "LabBlocks.h"

namespace s88::lab {
struct Circuits {
    analog::FilterChip chip, shortChip;
    analog::TransistorLadder transistor;
    analog::DiodeLadder diode;
    analog::StateFilter state, bank[4];
    mono::PairLow low;
    mono::PairHigh high;
    mono::RingFilter logic;
    port::LadderFilter ladder;
    port::SvfFilter svf;
    double peaks[4]{};
    void prepare(double sr) {
        ladder.prepare(sr); svf.prepare(sr);
        diode.fb[0].set(0,97.5,sr);
        diode.fb[1].set(0,38.5,sr);
        diode.fb[2].set(0,20,sr);
        diode.fb[3].set(0,578.1,sr);
        diode.fb[4].set(46.5,7.41,sr);
        for (int j=0;j<4;++j) peaks[j]=s88m::tan(3.141592653589793*(250<<j)/sr);
    }
    void reset() {
        ladder.prepare(ladder.sr); svf.prepare(svf.sr);
        chip.reset(); shortChip.reset(); transistor.reset(); diode.reset(); state.reset();
        low.reset(); high.reset(); logic.reset();
        for (auto& b:bank) b.reset();
    }
    double run(int id,double x,double g,double res,double shape) {
        const auto y=solve(id,x,g,res,std::clamp(shape,0.,1.));
        if (!(std::abs(y)<128)) { reset(); return 0; }
        return clean(y);
    }
    double solve(int id,double x,double g,double res,double shape) {
        using namespace analog;
        constexpr Chip chips[]{CHIP_CLEAN,CHIP_ROUND,CHIP_POLES,
            {2.9,.02,1e9,3,1,.02,.3}, {3,.015,1e9,3.5,1.1,.03,0}, {3.5,.01,1e9,1e9,1,0,0}};
        if (id<=46) {
            // Keep both feedback topologies warm. Each has a linear tap mixer.
            double pos=shape*14;
            int i=std::min(13,int(pos));
            Shape taps[2]{};
            taps[1].first=true;
            for (int j=0;j<2;j++) {
                auto& p=POLES[i+j];
                for(int t=0;t<5;t++) taps[p.first].mix[t]+=p.mix[t]*(j?pos-i:1-(pos-i));
            }
            double y=chip.run(x,g,4*res,chips[id-41],taps[1])
                    +shortChip.run(x,g,4*res,chips[id-41],taps[0]);
            chip.sane(); shortChip.sane();
            return y;
        }
        switch (id) {
        case 47: { auto y=transistor.run(x,g,4*res); transistor.sane(); return y; }
        case 48: state.run(x,g,StateFilter::damping(res)); state.sane(); return state.at(shape);
        case 49: case 50: {
            const double k=res<.9 ? 2*s88m::pow(res/.9,.55) : 2+3.2*(res-.9);
            auto y=id==49 ? low.run(x,g,k) : high.run(x,g,k);
            low.sane(); high.sane(); return y;
        }
        case 51: case 54:
            logic.gain=id==51 ? 300 : 30;
            logic.room=id==51 ? 2.2 : 1;
            logic.run(x,g,1.6*(1-res)*(1-res)+.004);
            logic.sane(); return logic.low*(1-shape)+logic.high*shape;
        case 52: case 53: {
            double feed=0;
            auto y=diode.run(x,g,16.2*res*(id==53 ? 2.2 : 1),feed);
            diode.sane();
            for (auto& pole:diode.fb) pole.s=clean(pole.s);
            return y;
        }
        case 55: {
            ladder.cutoff=g; ladder.res=res; ladder.drive=.5+shape*1.4;
            ladder.subCnt=15; ladder.keyTrack=0;
            double y=ladder.run(x);
            for(auto& v:ladder.s) v=clean(v);
            return y;
        }
        case 56: {
            // State B without the voice's wide-open shortcut. Interpolate taps
            // of the same continuously running integrators.
            double w=port::LadderFilter::fastTan(3.141592653589793*g/svf.sr);
            double k=2-1.92*std::min(.98,res);
            double band=(svf.ic1+w*(x-svf.ic2))/(1+w*(w+k));
            double lp=svf.ic2+w*band;
            svf.ic1=clean(2*band-svf.ic1);
            svf.ic2=clean(2*lp-svf.ic2);
            double taps[]={lp,band,x-k*band-lp,x-k*band};
            int i=std::min(2,int(3*shape));
            return taps[i]+(3*shape-i)*(taps[i+1]-taps[i]);
        }
        default: {
            double y=0;
            for (int j=0;j<4;++j) {
                bank[j].run(x,peaks[j],.5-.4*res);
                bank[j].sane();
                y+=bank[j].band*(j<2 ? 1-shape : shape);
            }
            return .5*y;
        }
        }
    }
};
}
