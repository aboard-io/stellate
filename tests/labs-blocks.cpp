// Link with s88_musl_math. The independent reference is the all-pass of a single Butterworth section.
#include "../src/stellate88/LabBlocks.h"
#include <cassert>
using namespace s88::lab;
int main() {
    Tree tree, reference;
    Split::Pole all[3];
    double g[]{.01,.07,.28};
    for (int n=0;n<48000;++n) {
        Stereo x{sin(n*.02),cos(n*.17)}, y=x, bands[4], dry[4], sum{};
        tree.run(x,g,3,bands);
        reference.run(x,g,3,dry);
        for (int i=0;i<4;++i) {
            assert(bands[i].l == dry[i].l && bands[i].r == dry[i].r);
            sum = sum+bands[i];
            if (i<3) {
                Stereo low,high;
                all[i].run(y,g[i],low,high);
                y = (low+high)*2-y;
            }
        }
        if (n<24000) assert(std::abs(sum.l-y.l)+std::abs(sum.r-y.r)<1e-10);
        else g[0]=.02+.013*sin(.003*n);
        assert(blend(x,sum,0).l==x.l);
    }
    Movement a,b;
    float controls[18]{}, rows[96]{};
    bool steps[]{false,true};
    double v[]{50,50};
    controls[2]=25;
    a.tick(controls,48000,.3,true);
    rows[93]=1; rows[95]=60;
    b.route(rows,v,2,steps);
    assert(v[0]==50);
    a.route(rows,v,2,steps);
    assert(v[0]==70 && a.src[5]>0 && a.src[6]>0 && a.src[7]>0);
    rows[94]=1;
    a.route(rows,v,2,steps);
    assert(v[1]==50);
    Change c;
    for (int i=0;i<150;++i) c.advance(true,48000);
    assert(c.wet==0);
}
