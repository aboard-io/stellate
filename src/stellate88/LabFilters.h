// Stereo adapters for the analogue kernels used by the instruments.
// The insert has its own drive, pitch and envelope, without a voice's oscillator or VCA.
#pragma once
#include "Monos.h"
#include "SynthParts.h"
#include "LabBlocks.h"

namespace s88::lab {
struct Circuits {
    analog::FilterChip chip;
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
        chip.reset(); transistor.reset(); diode.reset(); state.reset();
        low.reset(); high.reset(); logic.reset();
        for (auto& b:bank) b.reset();
    }
    double run(int id,double x,double g,double res,double shape) {
        using namespace analog;
        constexpr Chip chips[]{CHIP_CLEAN,CHIP_ROUND,CHIP_POLES,
            {2.9,.02,1e9,3,1,.02,.3}, {3,.015,1e9,3.5,1.1,.03,0}, {3.5,.01,1e9,1e9,1,0,0}};
        if (id<=46) return chip.run(x,g,4*res,chips[id-41],POLES[int(shape*14+.5)]);
        switch (id) {
        case 47: return transistor.run(x,g,4*res);
        case 48: state.run(x,g,StateFilter::damping(res)); return state.at(shape);
        case 49: case 50: {
            const double k=res<.9 ? 2*s88m::pow(res/.9,.55) : 2+3.2*(res-.9);
            return id==49 ? low.run(x,g,k) : high.run(x,g,k);
        }
        case 51: case 54:
            logic.gain=id==51 ? 300 : 30;
            logic.room=id==51 ? 2.2 : 1;
            logic.run(x,g,1.6*(1-res)*(1-res)+.004);
            return logic.low*(1-shape)+logic.high*shape;
        case 52: case 53: {
            double feed=0;
            return diode.run(x,g,16.2*res*(id==53 ? 2.2 : 1),feed);
        }
        case 55: ladder.cutoff=g; ladder.res=res; ladder.drive=.5+shape*1.4; return ladder.run(x);
        case 56: svf.cutoff=g; svf.res=res; svf.mode=shape*3; return svf.run(x);
        default: {
            double y=0;
            for (int j=0;j<4;++j) {
                bank[j].run(x,peaks[j],.5-.4*res);
                y+=bank[j].band*(j<2 ? 1-shape : shape);
            }
            return .5*y;
        }
        }
    }
};
}
