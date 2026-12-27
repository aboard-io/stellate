// c++ -std=c++17 -O3 -ffp-contract=off tests/labs-drive.cpp build/mine/native/libs88_musl_math.a -o build/mine/drive
#include "../src/stellate88/LabDrive.h"
#include <cassert>
#include <cstdio>
using namespace s88;
using namespace s88::lab;

int main() {
    Match match;
    Near path;
    path.calm();
    for (int i=0;i<4096;++i) {
        const double x=i==0?1.:i<32?0.:.3*std::sin(i*2.79);
        const double y=path.circuit(x,[](double v){return v;});
        assert(std::abs(match.run({x,0}).l-y)<1e-10);
    }
    for (int sr:{44100,48000,96000,192000}) {
        Return loop;
        loop.prepare(sr);
        for (bool reverse:{true,false}) {
            loop.reset(); loop.tune(sr,220,100,reverse);
            const double period=sr/(reverse?440.:220.);
            double total=0, moment=0;
            for (int i=0;i<sr;++i) {
                const double y=loop.run({i==0?.1:0.,0}).l;
                if (i && i<period*1.5) { total+=y; moment+=i*y; }
                assert(std::abs(y)<=.1);
                if (i>.95*sr) assert(std::abs(y)<1e-5);
            }
            assert(std::abs(moment/total-period)<1e-8 && (total<0)==reverse);
            loop.tune(sr,1,100,false);
            for (int i=0;i<sr+2;++i) {
                const double x=i==0?6.:0.;
                assert(std::abs(loop.run({x,0}).l-x)<=.25);
            }
            // Sweep the fractional read under a sustained overload at
            // maximum feedback, then let it die at the shortest period.
            for (int i=0;i<sr;++i) {
                if (!(i%16)) loop.tune(sr,scale(100.*i/sr,1,1000),100,reverse);
                auto y=loop.run({4,-4});
                assert(std::abs(y.l-4)<=.25 && std::abs(y.r+4)<=.25);
            }
            loop.tune(sr,1000,100,reverse);
            for (int i=0;i<2*sr;++i) {
                auto y=loop.run({});
                if (i>sr/2) assert(std::abs(y.l)+std::abs(y.r)<1e-6);
            }
            assert(!loop.tail);
            loop.tune(sr,500,0,false);
            assert(loop.run({}).l==0 && !loop.tail);
        }
    }
    double signatures[7]{};
    for (int kind=15;kind<=21;++kind) {
        Drive a,b;
        auto tick=[&](Drive& c,double x){ return c.run(kind,x,4,.2,1./192000); };
        for (int i=0;i<1000;++i) signatures[kind-15]+=tick(a,.24*std::sin(.01*i));
        assert(std::abs(tick(a,.04)-tick(b,.04))>1e-6);
        for (int j=15;j<kind;++j) assert(std::abs(signatures[kind-15]-signatures[j-15])>.001);
        for (int i=0;i<192000;i++) assert(std::abs(tick(a,0))<3);
        assert(std::abs(tick(a,0))<1e-6);
    }
    std::puts("ok   converter null, fractional tuning, polarity, decay, seven independent memories");
}
