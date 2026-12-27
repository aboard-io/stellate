// Render each choice through the actual insert host, including the last short block.
#include "../src/stellate88/FxLib.h"
#include <cassert>
#include <cmath>
#include <cstdio>

using namespace s88;
using Params = std::array<float,insertCapacity>;
static Params start(int type) {
    Params p{};
    for (int i=0;i<insertKnobs(type);++i) p[i]=lab::start(type,i);
    return p;
}
int main() {
    float l[256],r[256],a[256],b[256],u[256],v[256];
    for (int i=0;i<256;++i) {
        l[i]=float(.11*sin(i*.13));
        r[i]=float(.09*sin(i*.17));
    }
    for (int type:{INS_FUZZLAB,INS_FILTERLAB}) {
        auto host=fxl::makeLab(type);
        const int last=type==INS_FUZZLAB?28:57;
        for (int sr:{44100,48000,96000,192000}) {
            host->prepare(sr);
            for (int k=1;k<=last;++k) {
                Params p=start(type);
                p[9]=std::round(100.f*k/last);
                p[16]=0;
                if (type==INS_FUZZLAB) p[11]=25;
                host->reset();
                double energy=0;
                for (int n:{1,16,63,128,256,256,256,256,256,256,256,256,256,256}) {
                    host->process(p.data(),l,r,a,b,n,{});
                    for (int j=0;j<n;++j) {
                        assert(std::abs(a[j])<=1 && std::abs(b[j])<=1);
                        energy+=a[j]*a[j]+b[j]*b[j];
                    }
                }
                if (!(energy>0)) std::fprintf(stderr,"Silent choice %d at %d\n",k,sr);
                assert(energy>0);
            }
        }
        std::printf("ok   %d choices at four rates\n",last);
    }
    auto edited=fxl::makeLab(INS_FUZZLAB), reference=fxl::makeLab(INS_FUZZLAB);
    edited->prepare(48000); reference->prepare(48000);
    Params p=start(INS_FUZZLAB), heavy=p;
    for (int k=9;k<37;k+=7) heavy[k]=46;
    assert(lab::cost(INS_FUZZLAB,heavy.data())>1536);
    for (int n=0;n<60;++n) {
        edited->process((n<10?p:heavy).data(),l,r,a,b,128,{});
        reference->process(p.data(),l,r,u,v,128,{});
        for (int j=0;j<128;++j) assert(a[j]==u[j] && b[j]==v[j]);
    }
    std::puts("ok   last admitted sound continues sample for sample");
}
