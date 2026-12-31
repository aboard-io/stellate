// Run with the object files from wasm/build.sh. Direct inputs let us compare
// the stored samples independently of the track fader and master limiter.
#include "Insert.h"
#include "Looplab.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace s88;
    Looplab lab(1);
    InsertSlot s;
    s.type = INS_LOOPLAB;
    s.mix = 100;
    for (int k=0;k<52;++k) s.p[k]=insertUnset(INS_LOOPLAB,k);
    Clock c;
    c.running=true;
    c.inc16=c.bpm/(15*c.sr);
    float wet=1, l[6000], r[6000];
    LoopPicture pic;
    auto pass=[&](int mode,float value){
        s.p[0]=float(mode);
        std::fill_n(l,6000,value);
        std::fill_n(r,6000,value/2);
        lab.process(s,c,l,r,6000,wet);
        lab.picture(pic);
        // Recording alone monitors the original dry samples.
        for (float v:l) assert(mode==1 ? v==value : std::abs(v)<=1);
    };
    s.p[1]=1;
    s.p[5]=100;
    pass(1,2);
    auto original=pic.rings[0];
    assert(original[0] && (original[0]&255)>(original[0]>>8));
    pass(2,0);
    assert(l[100]>.99f && l[100]<1 && pic.hot>1.99f);
    pass(3,2);
    assert(pic.rings[0]!=original);
    s.p[5]=10;
    pass(2,0);
    assert(std::abs(l[100]-.4)<.001 && std::abs(r[100]-.2)<.001);
    s.p[11]=1;
    pass(2,0);
    assert(pic.rings[0]==original && std::abs(l[100]-.2)<.001);
    const float a=l[100], b=r[100];
    s.p[48]=-100;
    pass(2,0);
    assert(r[100]==0 && std::abs(l[100]-a*std::sqrt(2.))<.00001);
    s.p[48]=100;
    pass(2,0);
    assert(l[100]==0 && std::abs(r[100]-b*std::sqrt(2.))<.00001);
    pass(0,0);
    assert(pic.rings[0]==LoopPicture::Ring{});
    puts("ok   hot take, ceiling, dub headroom, undo, stereo peaks, pan, clear");
}
