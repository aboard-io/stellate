// Direct Loop Lab output at block boundaries, independent of downstream limiting.
#include "Insert.h"
#include "Looplab.h"
#include <cstdio>
using namespace s88;
int main() {
    int errors=0;
    auto check=[&](bool ok,const char* name) {
        std::printf("%s %s\n",ok?"ok":"FAIL",name);
        errors+=!ok;
    };
    Looplab lab(1);
    Clock clock;
    clock.running=true;
    clock.inc16=clock.bpm/(15*clock.sr);
    InsertSlot slot;
    slot.type=INS_LOOPLAB;
    slot.mix=100;
    for(int i=0;i<52;++i) slot.p[i]=insertUnset(INS_LOOPLAB,i);
    slot.p[1]=1; slot.p[5]=100;
    float wet=1, l[6000], r[6000], last=0;
    auto block=[&](int mode,int n,float dry=0.f) {
        slot.p[0]=float(mode);
        std::fill_n(l,n,dry); std::fill_n(r,n,dry);
        lab.process(slot,clock,l,r,n,wet);
        float jump=std::abs(l[0]-last);
        for(int i=1;i<n;++i) jump=std::max(jump,std::abs(l[i]-l[i-1]));
        last=l[n-1];
        return jump;
    };
    block(1,6000,1.25f);
    check(l[500]==1.25f,"6 dry recording");
    block(0,256);
    block(1,6000,.4f);
    check(block(2,256,.4f)<.012f,"5 record seam");
    slot.p[48]=100;
    check(block(2,256)<.012f && last==0,"4 pan");
    slot.p[48]=0;
    block(2,256);
    slot.p[5]=25;
    check(block(2,256)<.012f && std::abs(last-.1f)<.001f,"4 level");
    check(block(4,256)<.012f && last==0,"5 stop");
    check(block(2,256)<.012f && last>.09f,"5 resume");
    block(3,6000,.4f);
    slot.p[11]=1;
    check(block(2,256)<.012f,"5 undo");
    block(3,6000,.4f);
    slot.p[8]=1;
    check(block(2,256)<.012f,"5 restore");
    check(block(0,256)<.012f && last==0,"5 clear");
    block(1,6000,.4f);
    slot.mix=0;
    for(int i=0;i<12;++i) block(2,6000,1.25f);
    check(wet==0 && last==1.25f,"6 dry after wet");
    return errors;
}
